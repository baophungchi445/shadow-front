import { atan2, cos, hypot, sin } from '@shadow-front/game-data';
import { ABILITIES, BALANCE } from '@shadow-front/game-data';
import type { AbilityDef, EntityId, StunDef } from '@shadow-front/shared-types';
import { canTarget } from '../combat';
import type { Entity, Unit } from '../types';
import type { World } from '../world';
import { fireSalvo } from './combat';
import { canFight, needsRearm, spendLoad, unfit } from './flight';
import { clearPath, pathTo, turnToward } from './movement';

/** Ticks until the ability of `u` can be used again. */
export const abilityWait = (world: World, u: Unit): number => Math.max(0, u.abilityReadyTick - world.tick);

/** Whether a stun of this kind works on `e` (aircraft would fall out of the sky, so they are immune). */
export function stunnable(who: StunDef['who'], e: Entity): boolean {
  if (e.kind === 'building') return who === 'mechanical' && !!e.def.weapon && !e.def.garrison;
  if (e.air) return false;
  return (e.def.category === 'infantry') === (who === 'infantry');
}

/**
 * Orders `units` (all of one type) to use their special ability. Aimed abilities send units that are too far away
 * closer first. Returns an error message or null.
 */
export function useAbility(
  world: World,
  units: Unit[],
  at: { x: number; y: number; target?: EntityId } | null,
): string | null {
  if (!units.length) return 'No units';
  const type = units[0].type;
  units = units.filter((u) => u.type === type);
  const def = ABILITIES[type];
  let ready = units.filter((u) => !abilityWait(world, u) && !world.isStunned(u) && !u.salvo);
  if (!ready.length) return `${def.name} is not ready`;
  const empty = ready.some(needsRearm);
  ready = ready.filter((u) => !unfit(u));
  if (!ready.length) return empty ? 'No bombs left: rearm at the airfield first' : 'Damaged: repair at the airfield first';
  if (def.target === 'self') {
    if (def.solo) ready = ready.slice(0, 1);
    if (def.heal) ready = pickHealers(world, ready, def);
    if (!ready.length) return 'Nobody here needs help';
    for (const u of ready) cast(world, u, def, u.x, u.y);
    return null;
  }
  if (!at || !world.grid.inBounds(Math.floor(at.x), Math.floor(at.y))) return 'Bad target';
  const team = units[0].team;
  const target = world.get(at.target);
  const aimed = target && world.areEnemies(team, target.team) && world.isVisibleTo(team, target) ? target : null;
  if (aimed && def.barrage && !canTarget(def.barrage.weapon, aimed)) return 'Selected units cannot attack that target';
  const x = aimed?.x ?? at.x;
  const y = aimed?.y ?? at.y;
  const dist = (u: Unit) => hypot(u.x - x, u.y - y);
  if (def.minRange) {
    ready = ready.filter((u) => dist(u) >= def.minRange!);
    if (!ready.length) return 'Target too close';
  }
  ready.sort((a, b) => dist(a) - dist(b));
  if (def.solo) ready = ready.slice(0, 1);
  for (const u of ready) {
    u.order = { type: 'ability', x, y, target: aimed?.id ?? null };
    u.targetId = null;
    clearPath(u);
  }
  return null;
}

/** Medics and engineers standing together do not all spend their aid on the same wounded. */
function pickHealers(world: World, ready: Unit[], def: AbilityDef): Unit[] {
  const helped = new Set<EntityId>();
  return ready.filter((u) => {
    const fresh = wounded(world, u, def).filter((e) => !helped.has(e.id));
    fresh.forEach((e) => helped.add(e.id));
    return fresh.length > 0;
  });
}

/** Friendly entities the healing pulse of `u` would help. */
export function wounded(world: World, u: Unit, def: AbilityDef = ABILITIES[u.type]): Entity[] {
  const out: Entity[] = [];
  if (!def.heal || !def.radius) return out;
  const r = def.radius;
  const who = def.heal.who;
  world.spatial.query(u.x, u.y, r + 2, (e) => {
    if (e.dead || e.team !== u.team || (e.hp >= e.maxHp && !e.burn)) return;
    if (e.kind === 'building' ? who !== 'mechanical' || !e.complete : (e.def.category === 'infantry') !== (who === 'infantry')) return;
    if (hypot(e.x - u.x, e.y - u.y) <= r + (e.kind === 'building' ? Math.min(e.w, e.h) / 2 : 0)) out.push(e);
  });
  return out;
}

function cast(world: World, u: Unit, def: AbilityDef, x: number, y: number): void {
  u.abilityReadyTick = world.tick + def.cooldown;
  world.emit({ type: 'ability', id: u.id, unit: u.type, player: u.owner, x: u.x, y: u.y, tx: x, ty: y });
  if (def.buff) {
    u.abilityUntil = world.tick + (def.duration ?? 0);
    if (def.buff.rooted) {
      clearPath(u);
      if (u.order.type !== 'hold' && u.order.type !== 'attackGround') u.order = { type: 'idle' };
      u.anchorX = u.x;
      u.anchorY = u.y;
    }
  }
  if (def.heal)
    for (const e of wounded(world, u, def)) {
      e.hp = Math.min(e.maxHp, e.hp + def.heal.amount);
      e.burn = null;
      if (e.kind === 'unit') e.suppression = 0;
    }
  if (def.smoke) world.addSmoke(x, y, u.owner);
  if (def.scan) {
    world.scans.push({ team: u.team, x, y, radius: def.radius ?? 5, until: world.tick + def.scan.ticks });
    world.updateFog();
  }
  if (def.mark || def.depth) {
    const r = def.radius ?? 3;
    const hit: Entity[] = [];
    world.spatial.query(x, y, r + 2, (e) => {
      if (e.dead || !world.areEnemies(u.team, e.team)) return;
      const sub = e.kind === 'unit' && !!e.def.submarine;
      if (def.depth ? !sub : sub) return;
      if (hypot(e.x - x, e.y - y) <= r + (e.kind === 'building' ? Math.min(e.w, e.h) / 2 : e.radius)) hit.push(e);
    });
    for (const e of hit) {
      if (def.mark) e.markedUntil = world.tick + def.mark.ticks;
      if (def.depth) world.damage(e, def.depth.damage * u.damageMul, u.owner, u.id);
    }
  }
}

/** Where shot `i` of a salvo lands. */
function spot(world: World, def: AbilityDef, s: NonNullable<Unit['salvo']>, i: number): { x: number; y: number } {
  const b = def.barrage!;
  if (b.line) {
    const along = (i - (b.shots - 1) / 2) * b.line;
    return { x: s.x + cos(s.angle) * along, y: s.y + sin(s.angle) * along };
  }
  if (b.shots === 1) return { x: s.x, y: s.y };
  // Spread evenly over the circle.
  const a = world.rng() * Math.PI * 2;
  const r = Math.sqrt((i + 0.5) / b.shots) * (def.radius ?? 1) * 0.8;
  return { x: s.x + cos(a) * r, y: s.y + sin(a) * r };
}

/** Units on their way to use an aimed ability, and salvos being fired. */
export function updateAbilities(world: World): void {
  for (const u of world.units()) {
    const def = ABILITIES[u.type];
    // A dug-in unit that drives off gives up its position.
    if (u.moving && def.buff?.rooted && u.abilityUntil > world.tick) u.abilityUntil = world.tick;
    if (world.isStunned(u)) {
      u.salvo = null;
      continue;
    }
    if (u.salvo) {
      const s = u.salvo;
      const b = def.barrage!;
      if (world.tick < s.next) continue;
      const p = spot(world, def, s, s.shot);
      const t = b.homing ? world.get(s.target) : undefined;
      fireSalvo(world, u, b.weapon, t ?? p, t ?? null);
      s.next = world.tick + b.interval;
      if (++s.shot >= b.shots) u.salvo = null;
      continue;
    }
    const o = u.order;
    if (o.type !== 'ability' || !canFight(u)) continue;
    const t = world.get(o.target);
    if (t && world.isVisibleTo(u.team, t)) {
      o.x = t.x;
      o.y = t.y;
    }
    const d = hypot(o.x - u.x, o.y - u.y) - (t?.kind === 'building' ? Math.min(t.w, t.h) / 2 : 0);
    if (d > (def.range ?? 0) + (world.onHill(u) ? BALANCE.hillRange : 0)) {
      if (!u.moving && world.tick - u.pathTick >= 15) {
        pathTo(world, u, o.x, o.y);
        if (!u.moving) stand(u);
      }
      continue;
    }
    const angle = atan2(o.y - u.y, o.x - u.x);
    u.turretFacing = turnToward(u.turretFacing, angle, 0.25);
    if (Math.abs(turnToward(u.turretFacing, angle, 10) - u.turretFacing) > 0.3) {
      if (u.moving && !u.air) clearPath(u);
      continue;
    }
    if (u.def.category === 'infantry' || u.air) u.facing = u.turretFacing;
    cast(world, u, def, o.x, o.y);
    const { x, y } = o;
    stand(u);
    if (!def.barrage) continue;
    u.salvo = { x, y, angle, shot: 0, next: world.tick, target: t?.id ?? null };
    spendLoad(u);
    if (def.barrage.line) {
      // The bomber keeps flying over the target while its load falls.
      const past = 5;
      const gx = Math.max(0.5, Math.min(world.map.width - 0.5, x + cos(angle) * past));
      const gy = Math.max(0.5, Math.min(world.map.height - 0.5, y + sin(angle) * past));
      u.order = { type: 'move', x: gx, y: gy, attackMove: false };
      pathTo(world, u, gx, gy);
    }
  }
}

function stand(u: Unit): void {
  u.order = { type: 'idle' };
  u.anchorX = u.x;
  u.anchorY = u.y;
  clearPath(u);
}
