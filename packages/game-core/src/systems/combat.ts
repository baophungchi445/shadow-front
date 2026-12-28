import { atan2, cos, hypot, sin } from '@shadow-front/game-data';
import type { WeaponDef } from '@shadow-front/shared-types';
import { BALANCE } from '@shadow-front/game-data';
import { canTarget, computeDamage, damageFactor, edgeDistance, inWeaponRange, isAir, targetScore } from '../combat';
import type { Building, Entity, Projectile, Unit } from '../types';
import type { World } from '../world';
import { damageBridges } from './bridges';
import { canFight, goHome, isBomber, isPlane, spendLoad, unfit } from './flight';
import { clearPath, pathTo, turnToward } from './movement';
import { sendJet } from './wing';

type Shooter = Unit | Building;

/** Best visible enemy within `radius` that `weapon` can damage. */
export function acquireTarget(world: World, s: Shooter, weapon: WeaponDef, radius: number): Entity | null {
  let best: Entity | null = null;
  let bestScore = -Infinity;
  world.spatial.query(s.x, s.y, radius + 2, (e) => {
    if (e.dead || !world.areEnemies(s.team, e.team)) return;
    if (!canTarget(weapon, e)) return;
    if (hypot(e.x - s.x, e.y - s.y) > radius + (e.kind === 'building' ? e.w / 2 : 0)) return;
    if (!world.isVisibleTo(s.team, e)) return;
    if (s.kind === 'unit' && s.def.kamikaze && doomed(world, s, weapon, e)) return;
    const sc = targetScore(weapon, s.damageMul, s.x, s.y, e);
    if (sc > bestScore) {
      bestScore = sc;
      best = e;
    }
  });
  return best;
}

/** Enough other drones of the team are already diving on `e`: one more would be wasted. */
function doomed(world: World, s: Unit, weapon: WeaponDef, e: Entity): boolean {
  let hp = e.hp;
  for (const o of world.entities.values())
    if (o.kind === 'unit' && !o.dead && o !== s && o.def.kamikaze && o.team === s.team && o.targetId === e.id)
      hp -= computeDamage(weapon, o.damageMul, e);
  return hp <= 0;
}

function validTarget(world: World, s: Shooter, weapon: WeaponDef, id: number | null): Entity | null {
  const t = world.get(id);
  if (!t || !world.areEnemies(s.team, t.team) || !canTarget(weapon, t)) return null;
  if (!world.isVisibleTo(s.team, t)) return null;
  return t;
}

/**
 * Where a ballistic shell must land to meet `t`: its position after the flight time, assuming it keeps its current
 * velocity (two refinement passes, since the flight time depends on the aim point).
 */
export function leadPoint(s: { x: number; y: number }, t: Entity, speed: number): { x: number; y: number } {
  if (t.kind !== 'unit' || !t.moving) return { x: t.x, y: t.y };
  const vx = t.x - t.prevX;
  const vy = t.y - t.prevY;
  let px = t.x;
  let py = t.y;
  for (let i = 0; i < 2; i++) {
    const flight = hypot(px - s.x, py - s.y) / speed;
    px = t.x + vx * flight;
    py = t.y + vy * flight;
  }
  return { x: px, y: py };
}

/** One-way drones blow up where they are. */
function detonate(world: World, u: Unit, weapon: WeaponDef, x: number, y: number, target: number | null): void {
  const mul = u.damageMul * world.damageBonus(u.owner) * world.rankBonus(u);
  // The blast first, so that its kills are credited to the drone.
  impact(world, u.owner, u.team, weapon, mul, x, y, target, u.id);
  world.destroy(u);
}

function fire(world: World, s: Shooter, weapon: WeaponDef, t: Entity): void {
  if (s.kind === 'unit' && s.def.wing) return sendJet(world, s, weapon, t, t.x, t.y);
  if (s.kind === 'unit' && s.def.kamikaze) return detonate(world, s, weapon, t.x, t.y, t.id);
  if (s.kind === 'unit' && weapon.volley) return startVolley(world, s, weapon, t.x, t.y, t);
  let homing = weapon.type !== 'artillery';
  let tx = t.x;
  let ty = t.y;
  let apex = 0;
  // Direct fire from low ground at a target on a hill sometimes misses: the round lands next to it.
  if (
    homing &&
    !(s.kind === 'unit' && s.air) &&
    !isAir(t) &&
    world.onHill(t) &&
    !world.onHill(s) &&
    world.rng() < BALANCE.hillMissChance
  ) {
    homing = false;
    const a = world.rng() * Math.PI * 2;
    const off = (t.kind === 'building' ? Math.max(t.w, t.h) / 2 + 0.6 : t.radius + 0.8) + 0.2;
    tx = t.x + cos(a) * off;
    ty = t.y + sin(a) * off;
  }
  if (!homing) {
    // Ballistic: lead the target, then scatter around the aim point (wider at long range).
    const aim = leadPoint(s, t, weapon.projectileSpeed);
    const dist = hypot(aim.x - s.x, aim.y - s.y);
    const spread = BALANCE.artilleryScatterBase + dist * BALANCE.artilleryScatterPerTile;
    tx = aim.x + (world.rng() - 0.5) * 2 * spread;
    ty = aim.y + (world.rng() - 0.5) * 2 * spread;
    // Aircraft drop bombs (no arc); guns lob shells.
    apex = s.kind === 'unit' && s.air ? 0 : dist * BALANCE.ballisticApexRatio;
  }
  launch(world, s, weapon, { tx, ty, targetId: t.id, homing, apex, air: isAir(t) });
  world.emit({ type: 'shot', from: s.id, x: s.x, y: s.y, tx: t.x, ty: t.y, weapon: weapon.type });
}

/** Force fire: one round at a spot. Nothing is tracked, so it lands there whoever is around. */
function fireAtGround(world: World, u: Unit, weapon: WeaponDef, x: number, y: number): void {
  if (u.def.kamikaze) return detonate(world, u, weapon, x, y, null);
  if (u.def.wing) return sendJet(world, u, weapon, null, x, y);
  if (weapon.volley) return startVolley(world, u, weapon, x, y, null);
  const dist = hypot(x - u.x, y - u.y);
  const lobbed = weapon.type === 'artillery';
  const spread = lobbed
    ? BALANCE.artilleryScatterBase + dist * BALANCE.artilleryScatterPerTile
    : BALANCE.forceFireScatter;
  launch(world, u, weapon, {
    tx: x + (world.rng() - 0.5) * 2 * spread,
    ty: y + (world.rng() - 0.5) * 2 * spread,
    targetId: null,
    homing: false,
    apex: lobbed && !u.air ? dist * BALANCE.ballisticApexRatio : 0,
    air: false,
  });
  world.emit({ type: 'shot', from: u.id, x: u.x, y: u.y, tx: x, ty: y, weapon: weapon.type });
}

/** The first rocket leaves at once, the others follow one after another. */
function startVolley(world: World, u: Unit, weapon: WeaponDef, x: number, y: number, t: Entity | null): void {
  u.volley = { x, y, target: t?.id ?? null, left: weapon.volley!.shots, next: world.tick };
  spendLoad(u);
  updateVolley(world, u, weapon);
}

/** Next rocket of a volley, somewhere in the circle around the target. The reload runs from the first one. */
function updateVolley(world: World, u: Unit, weapon: WeaponDef): void {
  const v = u.volley!;
  if (world.tick < v.next) return;
  const t = world.get(v.target);
  if (t && world.isVisibleTo(u.team, t)) {
    const aim = leadPoint(u, t, weapon.projectileSpeed);
    v.x = aim.x;
    v.y = aim.y;
  }
  const a = world.rng() * Math.PI * 2;
  const r = Math.sqrt(world.rng()) * weapon.volley!.spread;
  const reload = v.left === weapon.volley!.shots ? weapon.cooldown : u.cooldown;
  fireSalvo(world, u, weapon, { x: v.x + cos(a) * r, y: v.y + sin(a) * r }, null);
  u.cooldown = reload;
  v.next = world.tick + weapon.volley!.interval;
  if (--v.left > 0) return;
  u.volley = null;
  if (!isBomber(u.def)) return;
  // The whole load is gone, whether the target still stands or not.
  u.order = { type: 'idle' };
  goHome(u);
}

/** A bomber without bombs or a damaged jet flies home; an attack ordered meanwhile is kept until it is ready. */
function waitUntilFit(world: World, u: Unit): void {
  const o = u.order;
  u.targetId = null;
  if (o.type === 'attack' && !world.get(o.target)) u.order = { type: 'idle' };
  if (u.moving && ['idle', 'attack', 'attackGround'].includes(o.type)) clearPath(u);
}

/** One round of a special ability: homing on `t`, or at a spot. */
export function fireSalvo(
  world: World,
  u: Unit,
  weapon: WeaponDef,
  at: { x: number; y: number },
  t: Entity | null,
): void {
  const dist = hypot(at.x - u.x, at.y - u.y);
  launch(world, u, weapon, {
    tx: at.x,
    ty: at.y,
    targetId: t?.id ?? null,
    homing: !!t,
    apex: weapon.type === 'artillery' && !u.air ? dist * BALANCE.ballisticApexRatio : 0,
    air: !!t && isAir(t),
  });
  world.emit({ type: 'shot', from: u.id, x: u.x, y: u.y, tx: at.x, ty: at.y, weapon: weapon.type });
}

/** Puts a round in the air and starts the reload. */
function launch(
  world: World,
  s: Shooter,
  weapon: WeaponDef,
  aim: Pick<Projectile, 'tx' | 'ty' | 'targetId' | 'homing' | 'apex' | 'air'>,
): void {
  world.projectiles.push({
    ...aim,
    id: world.allocId(),
    owner: s.owner,
    team: s.team,
    sourceId: s.id,
    x: s.x,
    y: s.y,
    startX: s.x,
    startY: s.y,
    weapon,
    damageMul:
      s.damageMul *
      world.damageBonus(s.owner) *
      world.rankBonus(s) *
      (s.kind === 'building' && s.def.garrison ? s.passengers.length : 1),
    crit: world.rng() < BALANCE.critChance + (s.kind === 'unit' ? s.rank * BALANCE.critPerRank : 0),
  });
  s.cooldown = weapon.cooldown;
  s.lastFiredTick = world.tick;
}

const ahead = (u: Unit, weapon: WeaponDef, desired: number): boolean =>
  weapon.range <= 2 || Math.abs(turnToward(u.facing, desired, 10) - u.facing) < (weapon.type === 'bullet' ? 0.5 : 1.3);

/** Aims and fires if possible. Returns true if the target is in range. */
function tryShoot(world: World, s: Shooter, weapon: WeaponDef, t: Entity): boolean {
  // Aircraft have to take off first.
  if (s.kind === 'unit' && !canFight(s)) return false;
  const desired = atan2(t.y - s.y, t.x - s.x);
  if (s.kind === 'unit' && s.flight && isPlane(s.def)) {
    // Jets keep flying: they shoot at what lies ahead, and bomb what is below.
    if (!inWeaponRange(weapon, s.x, s.y, t, world.rangeBonus(s))) return false;
    if (s.cooldown <= 0 && ahead(s, weapon, desired)) fire(world, s, weapon, t);
    return true;
  }
  s.turretFacing = turnToward(s.turretFacing, desired, 0.25);
  if (!inWeaponRange(weapon, s.x, s.y, t, world.rangeBonus(s))) return false;
  if (s.kind === 'unit' && (s.def.category === 'infantry' || s.air)) s.facing = s.turretFacing;
  if (s.cooldown <= 0 && Math.abs(turnToward(s.turretFacing, desired, 10) - s.turretFacing) < 0.35)
    fire(world, s, weapon, t);
  return true;
}

/** Moves a unit toward its target, re-pathing at most every 15 ticks. */
function chase(world: World, u: Unit, t: Entity): void {
  const goal = u.pathGoal;
  const moved = !goal || hypot(goal.x - t.x, goal.y - t.y) > 1.5;
  if ((!u.moving || moved) && world.tick - u.pathTick >= 15) pathTo(world, u, t.x, t.y);
}

/** Force fire: get the spot into range (backing off when it is too close), then keep shooting at it. */
function shootGround(world: World, u: Unit, weapon: WeaponDef, x: number, y: number): void {
  if (!canFight(u)) return;
  const dx = x - u.x;
  const dy = y - u.y;
  const dist = hypot(dx, dy);
  const desired = atan2(dy, dx);
  if (u.flight && isPlane(u.def)) {
    if (dist <= weapon.range + world.rangeBonus(u) && u.cooldown <= 0 && ahead(u, weapon, desired)) fireAtGround(world, u, weapon, x, y);
    return;
  }
  u.turretFacing = turnToward(u.turretFacing, desired, 0.25);
  const min = weapon.minRange ?? 0;
  if (dist > weapon.range + world.rangeBonus(u) || dist < min) {
    if (u.moving || world.tick - u.pathTick < 15) return;
    if (dist >= min) pathTo(world, u, x, y);
    else {
      const away = dist > 1e-3 ? desired + Math.PI : u.facing + Math.PI;
      pathTo(world, u, x + cos(away) * (min + 0.7), y + sin(away) * (min + 0.7));
    }
    return;
  }
  // Backing off: finish the short walk so the unit does not stop right on the limit.
  if (u.moving && (min === 0 || dist >= min + 0.5)) clearPath(u);
  if (u.def.category === 'infantry' || u.air) u.facing = u.turretFacing;
  if (u.cooldown <= 0 && Math.abs(turnToward(u.turretFacing, desired, 10) - u.turretFacing) < 0.35)
    fireAtGround(world, u, weapon, x, y);
}

/** v0.30: vehicles and ships driving somewhere shoot at what comes into range, without stopping. */
function shootOnTheMove(world: World, u: Unit, weapon: WeaponDef): void {
  if (u.def.category === 'infantry' || u.air || u.def.kamikaze || weapon.minRange || weapon.volley) return;
  // Sneaking units do not give themselves away.
  if (world.buffOf(u)?.cloak || u.def.submarine) return;
  const range = weapon.range + world.rangeBonus(u);
  let t = validTarget(world, u, weapon, u.targetId);
  if (t && !inWeaponRange(weapon, u.x, u.y, t, world.rangeBonus(u))) t = null;
  if (!t || (world.tick + u.id) % 10 === 0) t = acquireTarget(world, u, weapon, range) ?? t;
  u.targetId = t ? t.id : null;
  if (t) tryShoot(world, u, weapon, t);
  else u.turretFacing = turnToward(u.turretFacing, u.facing, 0.1);
}

/** The attacker a friend nearby called for help against, while it is worth going after. */
function alarmTarget(world: World, u: Unit, weapon: WeaponDef): Entity | null {
  if (!u.alarm) return null;
  const foe = world.get(u.alarm.id);
  if (
    foe &&
    world.tick < u.alarm.until &&
    canTarget(weapon, foe) &&
    hypot(foe.x - u.anchorX, foe.y - u.anchorY) <= BALANCE.helpLeash
  )
    return foe;
  u.alarm = null;
  if (u.targetId === null && hypot(u.anchorX - u.x, u.anchorY - u.y) > 2) pathTo(world, u, u.anchorX, u.anchorY);
  return null;
}

/** v0.30: a one-way drone flying past or waiting near an enemy dives on it. Returns true once it has picked one. */
function autoDive(world: World, u: Unit, weapon: WeaponDef): boolean {
  const { type } = u.order;
  if (type !== 'idle' && (type !== 'move' || (u.order.type === 'move' && u.order.attackMove))) return false;
  const t = acquireTarget(world, u, weapon, BALANCE.kamikazeRadius);
  if (!t) return false;
  u.order = { type: 'attack', target: t.id };
  u.targetId = t.id;
  return true;
}

function updateUnit(world: World, u: Unit, weapon: WeaponDef): void {
  if (u.def.kamikaze && !u.expiresTick) autoDive(world, u, weapon);
  const order = u.order;
  // Jets of a carrier only do what the ship tells them.
  if (u.flight?.deck != null && order.type === 'idle') {
    u.targetId = null;
    return;
  }
  if (order.type !== 'idle' && order.type !== 'attack') u.hunt = null;
  switch (order.type) {
    case 'retreat':
    case 'board':
    case 'capture':
    case 'ability':
      return;
    case 'move':
      if (!order.attackMove) return shootOnTheMove(world, u, weapon);
      break;
  }

  if (order.type === 'attack') {
    const t = validTarget(world, u, weapon, order.target);
    // A building does not run away: keep going although it is out of sight.
    const goal = world.get(order.target);
    if (!t && !u.air && goal?.kind === 'building' && world.areEnemies(u.team, goal.team) && canTarget(weapon, goal)) {
      u.targetId = null;
      chase(world, u, goal);
      return;
    }
    if (!t) {
      u.order = { type: 'idle' };
      u.targetId = null;
      u.anchorX = u.x;
      u.anchorY = u.y;
      clearPath(u);
      goHome(u);
      return;
    }
    u.targetId = t.id;
    u.hunt = u.air || u.def.kamikaze ? null : { x: t.x, y: t.y };
    if (tryShoot(world, u, weapon, t)) clearPath(u);
    else chase(world, u, t);
    return;
  }

  if (order.type === 'attackGround') {
    shootGround(world, u, weapon, order.x, order.y);
    return;
  }

  // A drone standing by only takes what comes close (see autoDive); one from a swarm looks for something to hit until its
  // fuel is gone.
  if (u.def.kamikaze && order.type !== 'move' && !u.expiresTick) return;
  // A jet that is done flies home.
  if (u.flight?.home) return;
  const buff = world.buffOf(u);
  const hold = order.type === 'hold' || !!buff?.rooted;
  const idle = order.type === 'idle' && !hold && !u.air;
  // v0.30: idle units also go for enemies that others of the team see.
  const scanRadius = hold
    ? weapon.range + world.rangeBonus(u)
    : Math.max(world.visionOf(u), idle && !u.guard ? BALANCE.chaseLeash : 0, u.def.wing ? weapon.range : 0);
  const foe = idle ? alarmTarget(world, u, weapon) : null;
  let t = validTarget(world, u, weapon, u.targetId);
  if (t && hold && !inWeaponRange(weapon, u.x, u.y, t, world.rangeBonus(u))) t = null;
  if (!t || (world.tick + u.id) % 10 === 0) {
    const better = acquireTarget(world, u, weapon, scanRadius);
    if (better && (!t || better !== t)) t = better;
    if (!t && idle && u.hunt && (world.tick + u.id) % 10 === 0) {
      t = acquireTarget(world, u, weapon, BALANCE.huntRadius);
      // The post moves along with the hunt.
      if (t) {
        u.anchorX = u.x;
        u.anchorY = u.y;
      }
    }
  }
  if (!t && foe) {
    if (!world.isVisibleTo(u.team, foe)) {
      u.targetId = null;
      chase(world, u, foe);
      return;
    }
    t = foe;
  }

  // Nothing in sight: on to where the last target stood (artillery stays back).
  if (!t && idle && u.hunt) {
    const { x, y } = u.hunt;
    u.targetId = null;
    if (weapon.minRange || u.def.wing || hypot(x - u.x, y - u.y) < 1) u.hunt = null;
    else if (!u.moving && world.tick - u.pathTick >= 15) {
      u.anchorX = x;
      u.anchorY = y;
      pathTo(world, u, x, y);
      if (!u.moving) u.hunt = null;
    }
    if (u.hunt) return;
    clearPath(u);
    u.anchorX = u.x;
    u.anchorY = u.y;
  }

  if (!t) {
    if (u.targetId !== null) {
      u.targetId = null;
      // Target lost: attack-movers resume their route; idle units return to their post.
      if (order.type === 'move') pathTo(world, u, order.x, order.y);
      else if (order.type === 'idle' && hypot(u.anchorX - u.x, u.anchorY - u.y) > 2)
        pathTo(world, u, u.anchorX, u.anchorY);
    }
    if (!u.moving) u.turretFacing = turnToward(u.turretFacing, u.facing, 0.1);
    return;
  }

  // Leash: idle units do not chase forever.
  const leash = u.def.wing ? weapon.range + 2 : foe ? BALANCE.helpLeash : u.hunt ? BALANCE.huntRadius + 4 : BALANCE.chaseLeash;
  if (order.type === 'idle' && hypot(t.x - u.anchorX, t.y - u.anchorY) > leash) {
    u.targetId = null;
    if (hypot(u.anchorX - u.x, u.anchorY - u.y) > 1) pathTo(world, u, u.anchorX, u.anchorY);
    return;
  }
  u.targetId = t.id;
  if (idle && u.hunt) u.hunt = { x: t.x, y: t.y };
  if (tryShoot(world, u, weapon, t)) {
    if (u.moving) clearPath(u);
  } else if (!hold) {
    chase(world, u, t);
  }
}

function updateBuilding(world: World, b: Building, weapon: WeaponDef): void {
  if (b.def.garrison && b.passengers.length === 0) {
    b.targetId = null;
    return;
  }
  let t = validTarget(world, b, weapon, b.targetId);
  const bonus = world.rangeBonus(b);
  if (t && !inWeaponRange(weapon, b.x, b.y, t, bonus)) t = null;
  if (!t || (world.tick + b.id) % 10 === 0) t = acquireTarget(world, b, weapon, weapon.range + bonus) ?? t;
  b.targetId = t ? t.id : null;
  if (t) tryShoot(world, b, weapon, t);
}

export function updateCombat(world: World): void {
  for (const e of world.entities.values()) {
    if (e.dead) continue;
    const weapon = e.def.weapon;
    if (!weapon || world.isStunned(e)) continue;
    if (e.kind === 'building') {
      if (!e.complete) continue;
      const rate = world.isLowPower(e.owner) ? BALANCE.lowPowerFireRate : 1;
      e.cooldown = Math.max(0, e.cooldown - rate);
      updateBuilding(world, e, weapon);
    } else {
      const buff = world.buffOf(e);
      e.cooldown = Math.max(0, e.cooldown - (world.isSuppressed(e) ? BALANCE.suppressedFireRate : 1) * (buff?.reload ?? 1));
      if (e.salvo) e.volley = null;
      if (e.salvo || buff?.silent) continue;
      if (e.volley) {
        updateVolley(world, e, weapon);
        continue;
      }
      if (unfit(e)) waitUntilFit(world, e);
      else updateUnit(world, e, weapon);
    }
  }
}

export function updateProjectiles(world: World): void {
  const keep = [];
  for (const p of world.projectiles) {
    if (p.homing) {
      const t = world.get(p.targetId);
      if (t) {
        p.tx = t.x;
        p.ty = t.y;
      }
    }
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = hypot(dx, dy);
    if (d > p.weapon.projectileSpeed) {
      p.x += (dx / d) * p.weapon.projectileSpeed;
      p.y += (dy / d) * p.weapon.projectileSpeed;
      keep.push(p);
      continue;
    }
    p.x = p.tx;
    p.y = p.ty;
    if (p.crit) world.emit({ type: 'crit', x: p.x, y: p.y });
    impact(
      world,
      p.owner,
      p.team,
      p.weapon,
      p.damageMul * (p.crit ? BALANCE.critMultiplier : 1),
      p.x,
      p.y,
      p.targetId,
      p.sourceId,
    );
  }
  world.projectiles = keep;
}

/** The enemy standing where an unaimed (force-fired) round lands, if any. */
function enemyAt(world: World, team: number, weapon: WeaponDef, x: number, y: number): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  world.spatial.query(x, y, 3, (e) => {
    if (e.dead || !world.areEnemies(team, e.team) || !canTarget(weapon, e)) return;
    const d = edgeDistance(x, y, e);
    if (d <= 0.4 && d < bestD) {
      bestD = d;
      best = e;
    }
  });
  return best;
}

export function impact(
  world: World,
  owner: number,
  team: number,
  weapon: WeaponDef,
  damageMul: number,
  x: number,
  y: number,
  targetId: number | null,
  sourceId: number,
): void {
  const splash = weapon.splash ?? 0;
  // Only fire aimed at the spot itself brings a bridge down, not every fight on it.
  if (targetId === null && weapon.type !== 'bullet')
    damageBridges(world, x, y, splash, weapon.damage * damageMul * damageFactor(weapon, 'building'), owner);
  world.emit({ type: 'hit', x, y, weapon: weapon.type, splash });
  if (splash > 0) {
    // Explosions also wreck woods and city blocks (tank shells only when sent there on purpose).
    if (weapon.type !== 'shell' || targetId === null)
      world.damageTerrain(x, y, splash, weapon.damage * damageMul * damageFactor(weapon, 'building'));
    const victims: Entity[] = [];
    world.spatial.query(x, y, splash + 2, (e) => {
      if (e.dead || !world.areEnemies(team, e.team) || !canTarget(weapon, e)) return;
      const r = e.kind === 'building' ? Math.min(e.w, e.h) / 2 : e.radius;
      if (hypot(e.x - x, e.y - y) <= splash + r) victims.push(e);
    });
    // v0.30: a tank shell strikes its target in full; the blast around it is weaker.
    const aimed = targetId === null ? enemyAt(world, team, weapon, x, y) : world.get(targetId);
    const reach = !aimed ? 0 : aimed.kind === 'building' ? Math.max(aimed.w, aimed.h) / 2 + 0.5 : aimed.radius + 0.5;
    const direct = weapon.type === 'shell' && aimed && hypot(aimed.x - x, aimed.y - y) <= reach ? aimed.id : null;
    for (const e of victims) {
      const falloff = e.id === direct ? 1 : 1 - 0.5 * Math.min(1, hypot(e.x - x, e.y - y) / (splash + 0.01));
      const dmg = computeDamage(weapon, damageMul, e) * falloff;
      world.damage(e, dmg, owner, sourceId);
      world.applyHitEffects(e, weapon, dmg, owner);
    }
    return;
  }
  // Tank shells and rockets sent into woods or city blocks on purpose chew through them.
  if (targetId === null && weapon.type !== 'bullet')
    world.damageTerrain(x, y, 0.2, weapon.damage * damageMul * damageFactor(weapon, 'building'));
  const t = targetId === null ? enemyAt(world, team, weapon, x, y) : world.get(targetId);
  if (!t) return;
  const r = t.kind === 'building' ? Math.max(t.w, t.h) / 2 + 0.5 : t.radius + 0.5;
  if (hypot(t.x - x, t.y - y) <= r) {
    const dmg = computeDamage(weapon, damageMul, t);
    world.damage(t, dmg, owner, sourceId);
    world.applyHitEffects(t, weapon, dmg, owner);
  }
}
