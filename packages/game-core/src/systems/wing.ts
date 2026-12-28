import { tileOf } from '../grid';
import { atan2, cos, hypot, sin } from '@shadow-front/game-data';
import type { WeaponDef } from '@shadow-front/shared-types';
import { computeDamage } from '../combat';
import type { Entity, Flight, Unit } from '../types';
import type { World } from '../world';
import { attackRun, newFlight, steer } from './flight';
import { clearPath, pathTo, turnToward } from './movement';

/*
 * v0.30 aircraft carriers. A carrier fights with its jets: attacking something sends them off all together, each flies
 * two attack runs, lands on the deck again and is rearmed. Jets on the deck cannot be hit; lost ones are replaced over time.
 * While on the deck a jet has a `spot`: x along the ship (bow positive), y across (starboard positive).
 *
 * Escorts: warships told to escort a carrier keep their place around it, fight what comes near and come back.
 */

const SLOTS = [
  [1.25, 0.27],
  [0.62, 0.27],
  [-0.78, 0.27],
  [-1.38, 0.27],
];
const SLOT_TURN = -0.45;
const LAST = SLOTS.length - 1;
/** Where the jet of the last slot leaves the lane; until it is parked nobody lands behind it. */
const TURN_OFF = -1;
/** The lane for landing, beside the middle. */
const LANE = -0.2;
/** Where the jet of each slot starts from. Far enough apart for all of them to start at the same moment. */
const STARTS = [
  [1.25, 0.27],
  [0.95, LANE],
  [-0.3, LANE],
  [-0.9, LANE],
];
const LIFT_OFF = 1.15;
const LIFT_SPEED = 0.1;
const BOW = 1.9;
const TOUCH = -1.6;
const STOP = 0.2;
const TAXI = 0.04;
const FINAL = 0.17;
const GLIDE = 5;
const CLIMB = 0.04;
/** Attack runs per sortie, ticks to rearm, and how far beyond the range of the ship jets follow a target. */
const RUNS = 2;
const REARM = 100;
const FOLLOW = 10;
/** Rough number of missiles a jet fires in one sortie. */
const SORTIE_SHOTS = 4;

/** Places of escorts around the ship. */
const STATIONS = [
  [2.9, 0],
  [0.6, 2.3],
  [0.6, -2.3],
  [-3.1, 0],
  [-1.7, 2.6],
  [-1.7, -2.6],
  [3.4, 2.3],
  [3.4, -2.3],
];

export const wingOf = (world: World, carrier: Unit): Unit[] => world.units().filter((u) => u.flight?.deck === carrier.id);
export const jetReady = (u: Unit): boolean => u.flight?.phase === 'parked' && u.flight.wait <= 0 && u.order.type === 'idle';
export const escortsOf = (world: World, carrier: Unit): Unit[] => world.units().filter((u) => u.escort === carrier.id);
/** Warships that can escort a carrier. */
export const canEscort = (u: Unit): boolean => u.naval && !!u.def.weapon && !u.def.wing;

function toWorld(c: Unit, x: number, y: number): { x: number; y: number } {
  const c1 = cos(c.facing);
  const s1 = sin(c.facing);
  return { x: c.x + c1 * x - s1 * y, y: c.y + s1 * x + c1 * y };
}

const inside = (world: World, p: { x: number; y: number }) => ({
  x: Math.max(1, Math.min(world.map.width - 1, p.x)),
  y: Math.max(1, Math.min(world.map.height - 1, p.y)),
});

/** Moves a jet over the deck. Returns true once it is there. */
function roll(spot: NonNullable<Flight['spot']>, x: number, y: number): boolean {
  const dx = x - spot.x;
  const dy = y - spot.y;
  const d = hypot(dx, dy);
  if (d <= TAXI) {
    spot.x = x;
    spot.y = y;
    return true;
  }
  spot.turn = turnToward(spot.turn, atan2(dy, dx), 0.14);
  spot.x += (dx / d) * TAXI;
  spot.y += (dy / d) * TAXI;
  return false;
}

/** One tick of a jet that belongs to a carrier. */
export function flyFromDeck(world: World, u: Unit, f: Flight, c: Unit): void {
  const work = u.order.type === 'attack' || u.order.type === 'attackGround';
  const others = () => wingOf(world, c).filter((o) => o !== u);
  const laneFree = () => !others().some((o) => o.flight!.hot);
  if (u.moving) clearPath(u);
  const spot = f.spot;
  switch (f.phase) {
    case 'parked':
      f.alt = 0;
      f.wait = Math.max(0, f.wait - (world.buffOf(c)?.reload ?? 1));
      u.hp = Math.min(u.maxHp, u.hp + u.maxHp / 300);
      // Jets start together, but not while one is landing or taxiing back.
      if (!work || world.isStunned(c) || others().some((o) => isComingIn(o.flight!))) return;
      Object.assign(f, { phase: 'taxi', out: true, hot: true });
      return;
    case 'taxi': {
      if (f.out && !work) f.out = false;
      if (f.out) {
        const [x, y] = STARTS[f.slot ?? 0];
        if (!roll(spot!, x, y)) return;
        spot!.turn = turnToward(spot!.turn, 0, 0.14);
        // The last one in position gives the signal for all.
        const starting = [u, ...others().filter((o) => o.flight!.phase === 'taxi' && o.flight!.out)];
        if (starting.every((o) => inPosition(o.flight!))) for (const o of starting) Object.assign(o.flight!, { phase: 'roll', speed: 0 });
        return;
      }
      // To the last slot along the lane, around the jet parked in front of it.
      if (f.slot === LAST && spot!.x > TURN_OFF) {
        roll(spot!, TURN_OFF - 0.1, LANE);
        return;
      }
      const [x, y] = SLOTS[f.slot ?? 0];
      if (!roll(spot!, x, y)) return;
      spot!.turn = turnToward(spot!.turn, SLOT_TURN, 0.14);
      if (spot!.turn === SLOT_TURN) Object.assign(f, { phase: 'parked', hot: false, wait: REARM });
      return;
    }
    case 'roll':
      f.speed = Math.min(u.speed, f.speed + 0.014);
      spot!.x += f.speed;
      if (spot!.x > LIFT_OFF && f.speed > LIFT_SPEED) f.alt = Math.min(1, f.alt + CLIMB);
      if (spot!.x > BOW) f.hot = false;
      if (f.alt >= 0.5) Object.assign(f, { phase: 'air', spot: null, hot: false, home: false, away: false, runs: 0 });
      return;
    case 'air': {
      f.alt = Math.min(1, f.alt + CLIMB);
      const o = u.order;
      const t = o.type === 'attackGround' ? o : o.type === 'attack' ? world.get(o.target) : null;
      if (t && hypot(u.x - c.x, u.y - c.y) < c.def.weapon!.range + FOLLOW && (o.type === 'attackGround' || (f.runs ?? 0) < RUNS)) {
        attackRun(world, u, f, t);
        return;
      }
      u.order = { type: 'idle' };
      u.targetId = null;
      f.phase = 'approach';
      return;
    }
    case 'approach': {
      f.alt = Math.min(1, f.alt + CLIMB);
      const gate = inside(world, toWorld(c, TOUCH - GLIDE, LANE));
      if (steer(world, u, gate.x, gate.y, u.speed) > 1.3 || !laneFree()) return;
      const p = toWorld(c, TOUCH, LANE);
      Object.assign(f, { phase: 'final', hot: true, run: Math.max(1, hypot(p.x - u.x, p.y - u.y)) });
      return;
    }
    case 'final': {
      const p = toWorld(c, TOUCH, LANE);
      const d = hypot(p.x - u.x, p.y - u.y);
      if (d <= FINAL) {
        Object.assign(f, { phase: 'rollout', alt: 0, speed: 0.13, spot: { x: TOUCH, y: LANE, turn: 0 } });
        return;
      }
      const a = atan2(p.y - u.y, p.x - u.x);
      u.facing = turnToward(u.facing, d < 2 ? c.facing : a, 0.175);
      u.x += cos(a) * FINAL;
      u.y += sin(a) * FINAL;
      f.alt = Math.min(f.alt, d / f.run);
      return;
    }
    case 'rollout':
      f.speed = Math.max(0.04, f.speed - 0.005);
      spot!.x += f.speed;
      if (spot!.x >= STOP) Object.assign(f, { phase: 'taxi', out: false, hot: f.slot === LAST });
  }
}

/** Landing, or on the way from the lane to its slot. */
const isComingIn = (f: Flight): boolean => f.phase === 'final' || f.phase === 'rollout' || (f.phase === 'taxi' && !f.out);

/** At its starting place, nose to the bow. */
function inPosition(f: Flight): boolean {
  const [x, y] = STARTS[f.slot ?? 0];
  return f.spot!.x === x && f.spot!.y === y && f.spot!.turn === 0;
}

/** The carrier "fires": all jets that are ready go for the target together, as many as it needs. */
export function sendJet(world: World, c: Unit, weapon: WeaponDef, target: Entity | null, x: number, y: number): void {
  c.cooldown = 10;
  const wing = wingOf(world, c);
  const ready = wing.filter(jetReady);
  if (!ready.length) return;
  // Wait for jets being rearmed, or for most of the wing coming home, so that the next strike is a joint one again.
  const back = wing.filter((o) => o.order.type === 'idle' && !jetReady(o));
  if (back.length >= ready.length || back.some((o) => o.flight!.spot)) return;
  // Not the whole wing for one soldier.
  let sent = target ? wing.filter((o) => o.order.type === 'attack' && o.order.target === target.id).length : 0;
  for (const jet of ready) {
    if (target) {
      if (sent * SORTIE_SHOTS * computeDamage(jet.def.weapon!, jet.damageMul, target) >= target.hp) return;
      sent++;
      jet.order = { type: 'attack', target: target.id };
      jet.targetId = target.id;
    } else jet.order = { type: 'attackGround', x, y };
    jet.flight!.home = false;
    c.cooldown = weapon.cooldown;
  }
}

/** Jets on a sinking carrier go down with it, the others become ordinary jets. */
export function abandonDeck(world: World, c: Unit): void {
  for (const u of wingOf(world, c)) {
    const f = u.flight!;
    f.deck = null;
    if (f.spot) world.destroy(u);
    else Object.assign(f, { phase: 'air', hot: false, field: null, wait: 0 });
  }
}

function addJet(world: World, c: Unit, taken: Unit[]): Unit {
  const slot = SLOTS.findIndex((_, i) => !taken.some((o) => o.flight!.slot === i));
  const u = world.createUnit(c.owner, c.def.wing!.unit, c.x, c.y);
  const [x, y] = SLOTS[slot];
  u.flight = { ...newFlight(0), deck: c.id, slot, spot: { x, y, turn: SLOT_TURN } };
  return u;
}

/** Replaces lost jets and keeps those on deck where they stand while the ship moves. Runs after all movement. */
export function updateCarriers(world: World): void {
  for (const c of world.units()) {
    if (!c.def.wing) continue;
    const wing = wingOf(world, c);
    if (c.newJet === undefined) {
      while (wing.length < c.def.wing.size) wing.push(addJet(world, c, wing));
      c.newJet = 0;
    } else if (wing.length < c.def.wing.size) {
      c.newJet += world.buffOf(c)?.reload ?? 1;
      if (c.newJet >= c.def.wing.rebuild) {
        wing.push(addJet(world, c, wing));
        c.newJet = 0;
      }
    } else c.newJet = 0;
    for (const u of wing) {
      const s = u.flight!.spot;
      if (!s) continue;
      const p = toWorld(c, s.x, s.y);
      u.x = u.anchorX = p.x;
      u.y = u.anchorY = p.y;
      u.facing = u.turretFacing = c.facing + s.turn;
    }
  }
}

/** Escorts without anything else to do go to their place beside the carrier. */
export function updateEscorts(world: World): void {
  if (world.tick % 10) return;
  const places = new Map<number, number>();
  for (const u of world.units()) {
    if (u.escort === undefined) continue;
    const c = world.get(u.escort);
    if (c?.kind !== 'unit' || c.owner !== u.owner) {
      u.escort = undefined;
      continue;
    }
    const n = places.get(c.id) ?? 0;
    places.set(c.id, n + 1);
    if (u.order.type !== 'idle') continue;
    const [a, b] = STATIONS[n % STATIONS.length];
    const far = 1 + Math.floor(n / STATIONS.length) * 0.6;
    const want = inside(world, toWorld(c, a * far, b * far));
    const nav = world.navFor(u);
    let p = want;
    if (!nav.walkable(Math.floor(p.x), Math.floor(p.y))) {
      const t = nav.nearestWalkable(...tileOf(world.grid, p.x, p.y), 6);
      if (!t) continue;
      p = { x: t.x + 0.5, y: t.y + 0.5 };
    }
    u.anchorX = p.x;
    u.anchorY = p.y;
    u.hunt = null;
    const d = hypot(p.x - u.x, p.y - u.y);
    // Fights near its place; left behind it breaks off and catches up.
    if (u.targetId !== null && d < 6) continue;
    if (d < 1) continue;
    u.targetId = null;
    const g = u.pathGoal;
    if (!u.moving || !g || hypot(g.x - p.x, g.y - p.y) > 0.8) pathTo(world, u, p.x, p.y);
  }
}
