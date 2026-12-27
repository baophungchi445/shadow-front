import { atan2, cos, hypot, sin } from '@shadow-front/game-data';
import {
  AIRSTRIKE,
  BUILDINGS,
  COMMAND,
  INTERCEPT_COST,
  INTERCEPT_TICKS,
  POWERS,
  POWER_IDS,
  POWER_MAX,
  STRIKE_WEAPONS,
  SWARM,
  startLevel,
  type PowerLevel,
} from '@shadow-front/game-data';
import type { PlayerId, PowerId, StrikePowerId, UnitTypeId } from '@shadow-front/shared-types';
import type { Building, Entity, Player, Strike } from '../types';
import type { World } from '../world';
import { impact } from './combat';
import { pathTo } from './movement';

/** Level 0..3 a commander has learned a power to. */
export const powerLevel = (p: Player, id: PowerId): number => (hasPower(p, id) ? (p.tree[id] ?? startLevel(id)) : 0);

/** Signature weapons belong to one nation (v0.30). */
const hasPower = (p: Player, id: PowerId): boolean => !POWERS[id]?.nation || POWERS[id].nation === p.faction;

/** What the power does at the commander's level (level 1 when it is not learned yet). */
export const powerStats = (p: Player, id: PowerId): PowerLevel => POWERS[id].levels[Math.max(1, powerLevel(p, id)) - 1];

/** Fraction 0..1 a power is charged. */
export function powerCharge(world: World, pid: PlayerId, id: PowerId): number {
  const p = world.players[pid];
  return Math.min(1, (p.powers[id] ?? 0) / powerStats(p, id).cooldown);
}

// ---------------------------------------------------------------- command tree

/** Experience needed for the next command point. */
export const pointCost = (p: Player): number => COMMAND.base + COMMAND.step * p.commandEarned;

/** Command experience for a destroyed enemy, or over time. */
export function addCommandXp(world: World, pid: PlayerId, xp: number): void {
  const p = world.players[pid];
  if (p.raider || p.defeated) return;
  p.commandXp += xp;
  while (p.commandEarned < COMMAND.max && p.commandXp >= pointCost(p)) {
    p.commandXp -= pointCost(p);
    p.commandEarned++;
    p.commandPoints++;
    world.emit({ type: 'commandPoint', player: pid });
  }
}

/** Why the next level of a power cannot be learned now, or null. */
export function learnError(p: Player, id: PowerId): string | null {
  const def = POWERS[id];
  if (!def || !hasPower(p, id)) return 'Unknown power';
  const level = powerLevel(p, id);
  if (level >= POWER_MAX) return 'Already at the highest level';
  if (def.after && powerLevel(p, def.after.power) < def.after.level)
    return `Requires ${POWERS[def.after.power].name} level ${def.after.level}`;
  if (p.commandPoints < def.levels[level].cost) return 'Not enough command points';
  return null;
}

/** Spends command points on the next level of a power. */
export function learnPower(world: World, pid: PlayerId, id: PowerId): string | null {
  const p = world.players[pid];
  const err = learnError(p, id);
  if (err) return err;
  const level = powerLevel(p, id);
  p.commandPoints -= POWERS[id].levels[level].cost;
  p.tree[id] = level + 1;
  // A shorter cooldown must not leave the power charged beyond full.
  if (p.powers[id]) p.powers[id] = Math.min(p.powers[id]!, powerStats(p, id).cooldown);
  return null;
}

// ---------------------------------------------------------------- using a power

/** Orders a power at (x, y). Returns an error message or null. */
export function usePower(world: World, pid: PlayerId, id: PowerId, x: number, y: number): string | null {
  const def = POWERS[id];
  const p = world.players[pid];
  if (!def || !hasPower(p, id)) return 'Unknown power';
  if (!world.grid.inBounds(Math.floor(x), Math.floor(y))) return 'Bad target';
  if (powerLevel(p, id) < 1) return `${def.name} has not been learned`;
  if (!world.hasCompleted(pid, def.requires)) return `Requires ${BUILDINGS[def.requires].name}`;
  if (powerCharge(world, pid, id) < 1) return `${def.name} is not ready`;
  if (!def.anywhere && !world.fog.isExplored(p.team, Math.floor(x), Math.floor(y))) return 'Unexplored area';
  const stats = powerStats(p, id);
  if (id === 'recon-scan') {
    world.scans.push({ team: p.team, x, y, radius: stats.radius, until: world.tick + stats.ticks! });
    world.updateFog();
    if (stats.marks)
      world.spatial.query(x, y, stats.radius, (e) => {
        if (!e.dead && world.areEnemies(p.team, e.team) && hypot(e.x - x, e.y - y) <= stats.radius && world.isVisibleTo(p.team, e))
          e.markedUntil = Math.max(e.markedUntil, world.tick + stats.ticks!);
      });
  } else if (id === 'drone-swarm') launchSwarm(world, p, stats, x, y);
  else {
    const strike = plan(world, p, id, stats, x, y);
    if (!strike.blasts.length)
      return stats.troops && world.overCap(pid, stats.troops[0]) ? `Unit limit reached (${world.unitCap})` : 'Troops cannot land there';
    world.strikes.push(strike);
  }
  p.powers[id] = 0;
  world.emit({ type: 'power', power: id, player: pid, x, y, inTicks: def.delay });
  return null;
}

const homeOf = (world: World, pid: PlayerId, id: PowerId): Building | undefined =>
  world.playerBuildings(pid).find((b) => b.complete && b.type === POWERS[id].requires);

function launchSwarm(world: World, p: Player, stats: PowerLevel, x: number, y: number): void {
  const home = homeOf(world, p.id, 'drone-swarm')!;
  const angle = atan2(y - home.y, x - home.x);
  const n = stats.count!;
  for (let i = 0; i < n; i++) {
    // They leave in a loose column and spread out over the target.
    const back = (i * SWARM.interval) / 20;
    const side = ((i % 3) - 1) * 0.7;
    const u = world.createUnit(
      p.id,
      SWARM.unit,
      clamp(home.x - cos(angle) * back - sin(angle) * side, world.map.width),
      clamp(home.y - sin(angle) * back + cos(angle) * side, world.map.height),
    );
    u.facing = u.turretFacing = angle;
    u.expiresTick = world.tick + SWARM.fuel;
    const a = (i / n) * Math.PI * 2;
    const tx = clamp(x + cos(a) * stats.radius * 0.4, world.map.width);
    const ty = clamp(y + sin(a) * stats.radius * 0.4, world.map.height);
    u.order = { type: 'move', x: tx, y: ty, attackMove: true };
    pathTo(world, u, tx, ty);
  }
}

const clamp = (v: number, size: number): number => Math.max(0.5, Math.min(size - 0.5, v));

/** Free land tiles for `troops` around (x, y), nearest first. */
function landingSpots(world: World, x: number, y: number, r: number, n: number): { x: number; y: number }[] {
  const spots: { x: number; y: number; d: number }[] = [];
  for (let ty = Math.floor(y - r); ty <= y + r; ty++)
    for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      const d = hypot(tx + 0.5 - x, ty + 0.5 - y);
      if (d <= r && world.grid.walkable(tx, ty)) spots.push({ x: tx + 0.5, y: ty + 0.5, d });
    }
  return spots.sort((a, b) => a.d - b.d).slice(0, n);
}

function plan(world: World, p: Player, power: StrikePowerId, stats: PowerLevel, x: number, y: number): Strike {
  // The planes and the missiles come from the owner's base.
  const home = homeOf(world, p.id, power);
  const angle = home ? atan2(y - home.y, x - home.x) : 0;
  const at = world.tick + POWERS[power].delay;
  const n = stats.count ?? 1;
  const blasts: Strike['blasts'] = [];
  const off = (along: number, side: number, tick: number, unit?: UnitTypeId) =>
    blasts.push({
      x: x + cos(angle) * along - sin(angle) * side,
      y: y + sin(angle) * along + cos(angle) * side,
      tick,
      unit,
    });
  switch (power) {
    case 'missile-strike':
      off(0, 0, at);
      break;
    case 'cruise-missile':
      for (let i = 0; i < n; i++) off(0, 0, at + i * 14);
      break;
    case 'hypersonic-missile':
      for (let i = 0; i < n; i++) off(0, 0, at + i * 12);
      break;
    case 'tomahawk-salvo':
      // One in the middle, the others in a ring.
      off(0, 0, at);
      for (let i = 1; i < n; i++) {
        const a = (i / (n - 1)) * Math.PI * 2;
        off(cos(a) * stats.radius * 0.6, sin(a) * stats.radius * 0.6, at + i * 6);
      }
      break;
    case 'thermobaric-barrage':
      for (let i = 0; i < n; i++) {
        const a = world.rng() * Math.PI * 2;
        const r = Math.sqrt(world.rng()) * stats.radius;
        off(cos(a) * r, sin(a) * r, at + i * 3);
      }
      break;
    case 'guided-bombs':
      for (let i = 0; i < n; i++) off((i - (n - 1) / 2) * 0.9, i % 2 ? 1.2 : -1.2, at + i * 4);
      break;
    case 'icbm':
      // One warhead in the middle, the others around it.
      off(0, 0, at);
      for (let i = 1; i < n; i++) {
        const a = (i / (n - 1)) * Math.PI * 2;
        off(cos(a) * stats.radius * 0.55, sin(a) * stats.radius * 0.55, at + i * 5);
      }
      break;
    case 'airstrike':
      for (let i = 0; i < n; i++)
        off(
          (i - (n - 1) / 2) * AIRSTRIKE.spacing,
          ((i % 3) - 1) * 0.9 + (world.rng() - 0.5) * AIRSTRIKE.scatter,
          at + i * AIRSTRIKE.interval,
        );
      break;
    case 'sas-raid':
    case 'tunnel-ambush':
    case 'paradrop': {
      let room = world.unitCap > 0 ? world.unitCap - world.supplyUsed(p.id) : Infinity;
      const troops = stats.troops!.filter((t) => (room -= world.supplyOf(t)) >= 0);
      landingSpots(world, x, y, stats.radius, troops.length).forEach((s, i) =>
        blasts.push({ x: s.x, y: s.y, tick: at + i * 3, unit: troops[i] }),
      );
      break;
    }
  }
  return {
    id: world.allocId(),
    power,
    owner: p.id,
    team: p.team,
    x,
    y,
    fromX: home?.x ?? x,
    fromY: home?.y ?? y,
    angle,
    start: world.tick,
    impact: at,
    end: blasts.reduce((m, b) => Math.max(m, b.tick), at),
    damage: stats.damage ?? 1,
    blasts,
  };
}

/** A transport drops `troops` near (x, y) without anybody having paid or aimed for it (campaign). */
export function airlift(world: World, pid: PlayerId, at: { x: number; y: number }, troops: UnitTypeId[]): void {
  const strike = plan(world, world.players[pid], 'paradrop', { ...POWERS.paradrop.levels[0], troops }, at.x, at.y);
  if (strike.blasts.length) world.strikes.push(strike);
}

/** v0.32: a strike that belongs to the story of a campaign mission. */
export function storyStrike(world: World, pid: PlayerId, power: 'cruise-missile' | 'thermobaric-barrage', at: { x: number; y: number }, blasts: number): void {
  world.strikes.push(plan(world, world.players[pid], power, { ...POWERS[power].levels[0], count: blasts }, at.x, at.y));
}

// ---------------------------------------------------------------- every tick

/** Charges every power whose building stands, and lets the strikes under way hit. */
export function updatePowers(world: World): void {
  for (const p of world.players) {
    if (p.defeated || p.raider) continue;
    if (world.tick % 20 === 0) addCommandXp(world, p.id, COMMAND.perSecond);
    for (const id of POWER_IDS) {
      const def = POWERS[id];
      if (powerLevel(p, id) < 1 || !world.hasCompleted(p.id, def.requires)) p.powers[id] = 0;
      else if (!def.needsPower || !world.isLowPower(p.id))
        p.powers[id] = Math.min(powerStats(p, id).cooldown, (p.powers[id] ?? 0) + 1);
    }
  }
  if (world.scans.length) world.scans = world.scans.filter((s) => s.until > world.tick);
  for (const e of world.entities.values()) {
    if (e.dead) continue;
    if (e.kind === 'unit') {
      // A drone out of fuel falls down.
      if (e.expiresTick && world.tick >= e.expiresTick) world.destroy(e);
    } else if (e.def.interceptor && e.complete && e.interceptors < e.def.interceptor.magazine && armed(world, e)) {
      if (++e.interceptorTicks >= e.def.interceptor.reload) {
        e.interceptorTicks = 0;
        e.interceptors++;
      }
    }
  }
  if (!world.strikes.length) return;
  for (const s of world.strikes) {
    if (s.power === 'guided-bombs') guide(world, s);
    const cost = INTERCEPT_COST[s.power];
    if (cost) s.blasts = s.blasts.filter((b) => b.tick - world.tick !== INTERCEPT_TICKS || !intercept(world, s, b, cost));
    for (const b of s.blasts) {
      if (b.tick !== world.tick) continue;
      if (b.unit) land(world, s, b);
      else impact(world, s.owner, s.team, STRIKE_WEAPONS[s.power as keyof typeof STRIKE_WEAPONS], s.damage, b.x, b.y, null, -1);
    }
  }
  // Kept a moment longer so the planes can be seen leaving.
  world.strikes = world.strikes.filter((s) => s.end + 60 > world.tick);
}

/** Ticks before the first bomb falls at which every guided bomb gets its enemy. */
const LOCK_TICKS = 20;

/** Guided bombs: the most valuable enemies in sight get one each, then again from the top; the bombs follow them. */
function guide(world: World, s: Strike): void {
  if (world.tick === s.impact - LOCK_TICKS) {
    const r = powerStats(world.players[s.owner], s.power).radius;
    const found: Entity[] = [];
    world.spatial.query(s.x, s.y, r, (e) => {
      if (e.dead || !world.areEnemies(s.team, e.team) || hypot(e.x - s.x, e.y - s.y) > r || !world.isVisibleTo(s.team, e)) return;
      if (e.kind === 'unit' ? e.air || e.def.submarine : e.type === 'wall') return;
      found.push(e);
    });
    found.sort((a, b) => b.def.cost - a.def.cost || a.id - b.id);
    if (found.length) s.blasts.forEach((b, i) => (b.target = found[i % found.length].id));
  }
  for (const b of s.blasts) {
    const e = b.target === undefined || b.tick < world.tick ? null : world.get(b.target);
    if (e) [b.x, b.y] = [e.x, e.y];
  }
}

const armed = (world: World, b: Building): boolean => !world.isLowPower(b.owner) && !world.isStunned(b);

/** A Missile Defense Battery under the flight path shoots the missile down if it has enough interceptors left. */
function intercept(world: World, s: Strike, b: Strike['blasts'][number], cost: number): boolean {
  let best: Building | null = null;
  world.spatial.query(b.x, b.y, 14, (e: Entity) => {
    if (e.dead || e.kind !== 'building' || !e.complete || !e.def.interceptor || !world.areEnemies(s.team, e.team)) return;
    if (e.interceptors < cost || hypot(e.x - b.x, e.y - b.y) > e.def.interceptor.range || !armed(world, e)) return;
    if (!best || e.interceptors > best.interceptors) best = e;
  });
  if (!best) return false;
  const battery: Building = best;
  battery.interceptors -= cost;
  battery.lastFiredTick = world.tick;
  world.emit({ type: 'intercepted', id: battery.id, player: battery.owner, by: s.owner, power: s.power, x: b.x, y: b.y });
  return true;
}

/** A paratrooper touches down (on the nearest free tile if something was built there meanwhile). */
function land(world: World, s: Strike, b: Strike['blasts'][number]): void {
  if (world.players[s.owner].defeated) return;
  const at = world.grid.walkable(Math.floor(b.x), Math.floor(b.y)) ? b : landingSpots(world, b.x, b.y, 4, 1)[0];
  if (!at) return;
  const u = world.createUnit(s.owner, b.unit!, at.x, at.y);
  u.facing = u.turretFacing = s.angle;
  // Special forces come under cover of smoke, and are no recruits.
  if (s.power !== 'paradrop') {
    if (b.tick === s.impact) world.addSmoke(s.x, s.y, s.owner);
    if (s.power === 'sas-raid') world.promote(u);
  }
  world.emit({ type: 'landed', id: u.id, player: s.owner, x: at.x, y: at.y });
}
