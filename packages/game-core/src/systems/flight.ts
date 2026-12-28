import { tileOf } from '../grid';
import { atan2, BALANCE, cos, hypot, sin } from '@shadow-front/game-data';
import type { FactionId, UnitDef } from '@shadow-front/shared-types';
import { isAir } from '../combat';
import { findPath } from '../pathfinding';
import type { PathPoint } from '../pathfinding';
import type { Building, Flight, Unit } from '../types';
import type { World } from '../world';
import { clearPath, pathTo, turnToward } from './movement';
import { flyFromDeck } from './wing';

/*
 * v0.29: aircraft rest on the ground. Jets and bombers stand next to an airfield, taxi to its runway, roll and climb;
 * without orders they come back, land and taxi to a stand. Helicopters rise and land wherever there is room.
 * Drones stay in the air. A jet whose player has no airfield keeps circling.
 */

/** Altitude gained or lost per tick (1 = cruising). */
const CLIMB = 1 / 30;
const TAXI_SPEED = 0.13;
const ROLL_ACCEL = 0.008;
const FINAL_SPEED = 0.15;
/** Length of the final approach (tiles). */
const GLIDE = 5;
/** Ticks without anything to do before a jet flies home / a helicopter comes down. */
const JET_WAIT = 60;
const HELI_WAIT = 30;
/** Turn rate of a jet in the air. */
export const JET_TURN = 0.175;
/** Jets circle this tightly while they wait (radians per tick). */
const LOITER = 0.1;
/** How far past its target a jet flies before it turns in again (tiles). */
const OVERSHOOT = 5;
/** Runs over a spot on the ground that was ordered to be bombed. */
const GROUND_RUNS = 3;
/** Half the length of the runway used. */
const halfOf = (b: Building): number => Math.max(b.w, b.h) / 2 - 0.4;
/** Distance from the middle of the airfield at which taxiing starts, outside the footprint. */
const apronOf = (b: Building): number => halfOf(b) + 1;

/** Side of the airfield the runway is painted on, by the nation that built it. */
const RUNWAY_SIDE: Partial<Record<FactionId, number>> = { russia: -0.72, uk: -0.72, vietnam: -0.72, usa: 0.72, china: 0.72, france: 0.72 };
/** Direction of a building's length axis, by `Building.facing` (matches the 3D models). */
const AXIS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export const isPlane = (def: UnitDef): boolean => ['fighter-jet', 'bomber', 'carrier-jet'].includes(def.replaces ?? def.id);

export const isBomber = (def: UnitDef): boolean => (def.replaces ?? def.id) === 'bomber';

/** All bombs are gone: nothing but flying until it has taken on fuel and bombs at an airfield. */
export const needsRearm = (u: Unit): boolean => !!u.flight?.load && !u.volley && !u.salvo;

/** Cannot attack before it has been at an airfield: no bombs left, or too badly damaged. */
export const unfit = (u: Unit): boolean => needsRearm(u) || (!!u.flight?.mend && !u.volley && !u.salvo);

/** Badly damaged jets break off; whoever lands with damage stays down until it is repaired. */
function checkDamage(world: World, u: Unit, f: Flight): void {
  if (u.hp >= u.maxHp) {
    f.mend = false;
    return;
  }
  const down = f.phase === 'parked' || f.phase === 'rollout' || (f.phase === 'taxi' && !f.out);
  if (down && nearestAirfield(world, u, 9)) f.mend = true;
  else if (f.mend || (f.phase === 'air' && u.hp < u.maxHp * BALANCE.jetRetreat)) f.mend = !!nearestAirfield(world, u);
}

/** The bombs leave the bomber: it has to rearm. */
export function spendLoad(u: Unit): void {
  if (u.flight && isBomber(u.def)) u.flight.load = BALANCE.bomberRearm;
}

/** Aircraft that rest on the ground; drones never do. */
export const canLand = (def: UnitDef): boolean => def.category === 'air' && !def.kamikaze && def.id !== 'recon-drone';

export const newFlight = (alt: number): Flight => ({
  phase: alt > 0 ? 'air' : 'parked',
  alt,
  prevAlt: alt,
  speed: 0,
  run: 0,
  field: null,
  dir: 1,
  out: false,
  hot: false,
  stand: null,
  route: [],
  wait: 0,
});

/** High enough to use its weapons. */
export const canFight = (u: Unit): boolean => !u.flight || (u.flight.phase === 'air' && u.flight.alt >= 0.5);

/** Point on the runway line: `along` tiles from the middle, positive towards the model's front. */
function onRunway(b: Building, along: number): PathPoint {
  const [ax, ay] = AXIS[b.facing];
  const side = RUNWAY_SIDE[b.builder] ?? 0.62;
  return { x: b.x + ax * along - ay * side, y: b.y + ay * along + ax * side };
}

const heading = (b: Building, dir: number): number => atan2(AXIS[b.facing][1] * dir, AXIS[b.facing][0] * dir);

function airfield(world: World, u: Unit, id = u.flight!.field): Building | null {
  const b = world.get(id);
  return b?.kind === 'building' && b.owner === u.owner && b.complete && b.type === 'airfield' ? b : null;
}

function nearestAirfield(world: World, u: Unit, within = Infinity): Building | null {
  let best: Building | null = null;
  let bestD = within;
  for (const b of world.playerBuildings(u.owner)) {
    if (b.type !== 'airfield' || !b.complete) continue;
    const d = hypot(b.x - u.x, b.y - u.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Someone else is on the runway or about to touch down. */
function runwayBusy(world: World, b: Building, me: Unit | null): boolean {
  return world.units().some((o) => o !== me && !!o.flight?.hot && o.flight.field === b.id);
}

/** Tiles between the end of the runway and the edge of the map, up to the length of the final approach. */
function roomBeyond(world: World, b: Building, dir: number): number {
  let n = 0;
  while (n < GLIDE) {
    const p = onRunway(b, dir * (halfOf(b) + n + 1));
    if (p.x < 0.5 || p.y < 0.5 || p.x > world.map.width - 0.5 || p.y > world.map.height - 0.5) break;
    n++;
  }
  return n;
}

/** Take-off direction: away from the edge of the map and from buildings, towards the goal when both ends are free. */
function takeoffDir(world: World, b: Building, goal: PathPoint | null): 1 | -1 {
  const score = (dir: number) => {
    let s = roomBeyond(world, b, dir) * 2;
    for (let i = 1; i <= 3; i++) {
      const p = onRunway(b, dir * (halfOf(b) + i));
      if (world.grid.inBounds(Math.floor(p.x), Math.floor(p.y)) && !world.grid.walkable(Math.floor(p.x), Math.floor(p.y))) s -= 1;
    }
    if (goal) {
      const a = heading(b, dir);
      if ((goal.x - b.x) * cos(a) + (goal.y - b.y) * sin(a) > 0) s += 1.5;
    }
    return s;
  };
  return score(1) >= score(-1) ? 1 : -1;
}

/** No other aircraft stands, or is going to stand, within `gap` of the spot. */
function unclaimed(world: World, u: Unit, x: number, y: number, gap: number): boolean {
  return !world.units().some((o) => {
    if (o === u || !o.flight) return false;
    const at = o.flight.stand ?? (o.flight.alt < 0.9 ? o : null);
    return !!at && hypot(at.x - x, at.y - y) < gap;
  });
}

/** Free place next to the airfield for one jet. */
function findStand(world: World, u: Unit, b: Building): PathPoint {
  const [ax, ay] = AXIS[b.facing];
  const open = (x: number, y: number) =>
    [
      [0, 0],
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
    ].every(([i, j]) => world.grid.walkable(Math.floor(x + i), Math.floor(y + j)));
  // The runway side first: a shorter way to taxi.
  const near = Math.sign(RUNWAY_SIDE[b.builder] ?? 1);
  for (const row of [2.5 * near, 4.3 * near, -2.5 * near, -4.3 * near])
    for (const along of [0, 1.8, -1.8, 3.6, -3.6, 5.4, -5.4]) {
      const x = b.x + ax * along - ay * row;
      const y = b.y + ay * along + ax * row;
      if (open(x, y) && unclaimed(world, u, x, y, 1.6)) return { x, y };
    }
  const tiles = world.grid.spreadTiles(...tileOf(world.grid, b.x, b.y), 60).map((t) => ({ x: t.x + 0.5, y: t.y + 0.5 }));
  return tiles.find((t) => unclaimed(world, u, t.x, t.y, 1.6)) ?? tiles[0] ?? { x: u.x, y: u.y };
}

/** Way over the ground, around buildings where possible. */
function taxiRoute(world: World, from: PathPoint, to: PathPoint): PathPoint[] {
  return findPath(world.grid, from.x, from.y, to.x, to.y) ?? [to];
}

/** Something to do up there. */
function hasWork(u: Unit): boolean {
  // Attacks have to wait until the aircraft is ready again; the order is kept.
  if (unfit(u)) return !['idle', 'hold', 'attack', 'attackGround', 'ability'].includes(u.order.type);
  return (u.order.type !== 'idle' && u.order.type !== 'hold') || u.targetId !== null || u.salvo !== null;
}

function goalOf(world: World, u: Unit): PathPoint | null {
  const o = u.order;
  if ('x' in o) return { x: o.x, y: o.y };
  return world.get(u.targetId) ?? null;
}

function leaveStand(world: World, u: Unit, f: Flight): void {
  const b = nearestAirfield(world, u, 9);
  f.out = true;
  f.stand = null;
  f.hot = false;
  f.field = b?.id ?? null;
  // No runway left: use whatever ground is ahead.
  if (!b) return startRoll(f);
  f.dir = takeoffDir(world, b, goalOf(world, u));
  f.phase = 'taxi';
  const start = onRunway(b, -f.dir * apronOf(b));
  f.route = [...taxiRoute(world, u, start), start, onRunway(b, -f.dir * halfOf(b))];
}

function goToStand(world: World, u: Unit, f: Flight, b: Building): void {
  f.out = false;
  f.hot = false;
  f.field = b.id;
  f.stand = findStand(world, u, b);
  f.phase = 'taxi';
  // From the runway: leave the footprint at the nearer end first.
  const inside = Math.abs(u.x - b.x) < b.w / 2 && Math.abs(u.y - b.y) < b.h / 2;
  const [ax, ay] = AXIS[b.facing];
  const end = onRunway(b, ((u.x - b.x) * ax + (u.y - b.y) * ay >= 0 ? 1 : -1) * apronOf(b));
  f.route = inside ? [end, ...taxiRoute(world, end, f.stand), f.stand] : [...taxiRoute(world, u, f.stand), f.stand];
}

function startRoll(f: Flight): void {
  f.phase = 'roll';
  f.speed = 0;
  f.run = 0;
  f.route = [];
}

function park(u: Unit, f: Flight): void {
  f.phase = 'parked';
  f.home = false;
  f.hot = false;
  f.out = false;
  f.route = [];
  f.stand = { x: u.x, y: u.y };
  u.anchorX = u.x;
  u.anchorY = u.y;
  clearPath(u);
}

function advance(world: World, u: Unit, angle: number, dist: number): void {
  u.x = Math.max(0.3, Math.min(world.map.width - 0.3, u.x + cos(angle) * dist));
  u.y = Math.max(0.3, Math.min(world.map.height - 0.3, u.y + sin(angle) * dist));
}

/** Curved flight towards a point. Returns the distance left. */
export function steer(world: World, u: Unit, x: number, y: number, speed: number): number {
  u.facing = turnToward(u.facing, atan2(y - u.y, x - u.x), JET_TURN);
  advance(world, u, u.facing, speed);
  return hypot(x - u.x, y - u.y);
}

/** Drives to the next point of the route. Returns true once the route is done. */
function taxi(world: World, u: Unit, f: Flight): boolean {
  const p = f.route[0];
  if (!p) return true;
  const dx = p.x - u.x;
  const dy = p.y - u.y;
  const d = hypot(dx, dy);
  if (d <= TAXI_SPEED) {
    u.x = p.x;
    u.y = p.y;
    f.route.shift();
    return !f.route.length;
  }
  const a = atan2(dy, dx);
  u.facing = turnToward(u.facing, a, 0.16);
  // Sharp corners: turn on the spot.
  if (Math.abs(turnToward(u.facing, a, 10) - u.facing) < 0.5) advance(world, u, a, TAXI_SPEED);
  return false;
}

/** What a jet is attacking right now. */
function victim(world: World, u: Unit): PathPoint | null {
  if (unfit(u)) return null;
  if (u.order.type === 'attackGround') return u.order;
  if (u.order.type === 'hold' || u.order.type === 'ability' || u.salvo) return null;
  return world.get(u.targetId) ?? null;
}

function loiter(world: World, u: Unit): void {
  // Turn towards the middle when the edge of the map is near.
  const x = u.x + cos(u.facing) * 4;
  const y = u.y + sin(u.facing) * 4;
  if (x < 0 || y < 0 || x > world.map.width || y > world.map.height) {
    steer(world, u, world.map.width / 2, world.map.height / 2, u.speed * 0.8);
    return;
  }
  u.facing += LOITER;
  if (u.facing > Math.PI) u.facing -= Math.PI * 2;
  advance(world, u, u.facing, u.speed * 0.8);
}

/** Attack runs: over the target, on for a few tiles, around and in again. */
export function attackRun(world: World, u: Unit, f: Flight, t: PathPoint): void {
  const speed = u.speed * (world.buffOf(u)?.speed ?? 1);
  if (u.moving) clearPath(u);
  if (!f.away) {
    const before = hypot(t.x - u.x, t.y - u.y);
    const d = steer(world, u, t.x, t.y, speed);
    if (d < 0.7 || (d < 2.2 && d > before)) {
      f.away = true;
      f.runs = (f.runs ?? 0) + 1;
      // A bomber goes home as soon as its load is gone (see `updateVolley`).
      if (!isBomber(u.def) && u.order.type === 'attackGround' && f.runs >= GROUND_RUNS) {
        u.order = { type: 'idle' };
        goHome(u);
      }
    }
    return;
  }
  const x = u.x + cos(u.facing) * 2;
  const y = u.y + sin(u.facing) * 2;
  const edge = x < 0 || y < 0 || x > world.map.width || y > world.map.height;
  if (edge || hypot(t.x - u.x, t.y - u.y) > OVERSHOOT) {
    f.away = false;
    steer(world, u, t.x, t.y, speed);
  } else advance(world, u, u.facing, speed);
}

/** The attack that was ordered is finished. */
export function goHome(u: Unit): void {
  if (!u.flight || !isPlane(u.def)) return;
  u.targetId = null;
  u.flight.home = true;
  u.flight.away = false;
  u.flight.runs = 0;
}

/** A jet or bomber. Returns true when it flies freely (normal movement applies). */
function flyPlane(world: World, u: Unit, f: Flight): boolean {
  checkDamage(world, u, f);
  const work = hasWork(u);
  const empty = unfit(u);
  const b = airfield(world, u);
  if (u.order.type !== 'idle') f.home = false;
  // Raiders of a mission come from a base beyond the map: theirs are filled up on the way.
  if (needsRearm(u) && !world.playerBuildings(u.owner).length) f.load!--;
  switch (f.phase) {
    case 'parked': {
      f.alt = 0;
      const served = empty && !!nearestAirfield(world, u, 9);
      // Under repair nothing takes off, whatever the order.
      if (work && !(f.mend && served)) leaveStand(world, u, f);
      else if (served) {
        if (f.load) f.load--;
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp / BALANCE.jetRepair);
      }
      // Its airfield is gone: on to another one.
      else if (empty && nearestAirfield(world, u)) leaveStand(world, u, f);
      else {
        if (u.moving) clearPath(u);
        // Something was built on the stand: move over.
        if (!world.grid.walkable(Math.floor(u.x), Math.floor(u.y))) {
          const home = nearestAirfield(world, u, 9);
          if (home) goToStand(world, u, f, home);
        }
      }
      return false;
    }
    case 'taxi': {
      f.alt = 0;
      if (!b) {
        if (work) startRoll(f);
        else park(u, f);
        return false;
      }
      if (work && !f.out && !f.mend) leaveStand(world, u, f);
      else if (!work && f.out) goToStand(world, u, f, b);
      if (f.phase !== 'taxi') return false;
      if (f.out && f.route.length <= 1 && !f.hot) {
        // Hold short of the runway until it is free.
        if (runwayBusy(world, b, u)) return false;
        f.hot = true;
      }
      if (!taxi(world, u, f)) return false;
      if (!f.out) {
        park(u, f);
        return false;
      }
      const a = heading(b, f.dir);
      u.facing = turnToward(u.facing, a, 0.16);
      if (Math.abs(turnToward(u.facing, a, 10) - u.facing) < 1e-6) startRoll(f);
      return false;
    }
    case 'roll': {
      f.speed = Math.min(Math.max(u.speed, FINAL_SPEED), f.speed + ROLL_ACCEL);
      f.run += f.speed;
      advance(world, u, u.facing, f.speed);
      // Off the ground just before the end of the runway.
      if (f.run >= (b ? halfOf(b) * 2 - 0.3 : 1.9)) f.alt = Math.min(1, f.alt + CLIMB);
      if (f.alt > 0.2) f.hot = false;
      if (f.alt >= 0.5) {
        f.phase = 'air';
        f.hot = false;
        f.wait = 0;
      }
      return false;
    }
    case 'air': {
      f.alt = Math.min(1, f.alt + CLIMB);
      f.stand = null;
      const t = victim(world, u);
      if (t) {
        f.wait = 0;
        attackRun(world, u, f, t);
        return false;
      }
      f.away = false;
      f.runs = 0;
      if (u.moving || (work && u.order.type !== 'attack')) {
        f.wait = 0;
        return true;
      }
      // Nothing to do yet: circle, then fly home.
      if (u.order.type === 'hold') f.wait = 0;
      const home = u.order.type === 'hold' || (!f.home && !empty && ++f.wait < JET_WAIT) ? null : nearestAirfield(world, u);
      if (!home) {
        if (f.wait >= JET_WAIT || u.order.type === 'hold') f.home = false;
        loiter(world, u);
        return false;
      }
      f.field = home.id;
      // Come in over the side with more room.
      f.dir = roomBeyond(world, home, -1) >= roomBeyond(world, home, 1) ? 1 : -1;
      f.phase = 'approach';
      return false;
    }
    case 'approach':
    case 'final': {
      if (work || !b || u.order.type === 'hold') {
        // Go around.
        f.phase = 'air';
        f.hot = false;
        f.wait = 0;
        return true;
      }
      const room = Math.max(1, roomBeyond(world, b, -f.dir));
      const touch = onRunway(b, -f.dir * halfOf(b));
      if (f.phase === 'approach') {
        f.alt = Math.min(1, f.alt + CLIMB);
        const gate = onRunway(b, -f.dir * (halfOf(b) + room));
        const d = steer(world, u, gate.x, gate.y, u.speed);
        // Waiting jets keep circling around the gate.
        if (d < 1.3 && !runwayBusy(world, b, u)) {
          f.phase = 'final';
          f.hot = true;
          f.run = Math.max(1, hypot(touch.x - u.x, touch.y - u.y));
        }
        return false;
      }
      const d = hypot(touch.x - u.x, touch.y - u.y);
      u.facing = turnToward(u.facing, heading(b, f.dir), JET_TURN);
      if (d <= FINAL_SPEED) {
        u.x = touch.x;
        u.y = touch.y;
        f.alt = 0;
        f.phase = 'rollout';
        f.speed = FINAL_SPEED;
        f.run = 0;
        return false;
      }
      advance(world, u, atan2(touch.y - u.y, touch.x - u.x), FINAL_SPEED);
      f.alt = Math.min(f.alt, d / f.run);
      return false;
    }
    case 'rollout': {
      f.alt = 0;
      const half = b ? halfOf(b) : 1.1;
      f.speed = Math.max(0.05, f.speed - 0.0044 / half);
      f.run += f.speed;
      if (b) u.facing = turnToward(u.facing, heading(b, f.dir), JET_TURN);
      advance(world, u, u.facing, f.speed);
      if (f.run < half * 2) return false;
      if (b) goToStand(world, u, f, b);
      else park(u, f);
      return false;
    }
  }
}

/** A helicopter: straight up and down. */
function flyHelicopter(world: World, u: Unit, f: Flight): boolean {
  const work = hasWork(u);
  const open = world.grid.walkable(Math.floor(u.x), Math.floor(u.y));
  if (f.alt === 0 && !work && (open || u.order.type === 'hold')) {
    f.phase = 'parked';
    if (u.moving) clearPath(u);
    return false;
  }
  f.phase = 'air';
  if (work || u.moving || u.order.type === 'hold') {
    f.wait = 0;
    f.stand = null;
    f.alt = Math.min(1, f.alt + CLIMB);
    return f.alt >= 0.5;
  }
  if (++f.wait < HELI_WAIT) {
    f.alt = Math.min(1, f.alt + CLIMB);
    return true;
  }
  if (!f.stand) {
    const gap = u.radius * 2 + 0.3;
    if (open && unclaimed(world, u, u.x, u.y, gap)) f.stand = { x: u.x, y: u.y };
    else {
      const t = world.grid
        .spreadTiles(...tileOf(world.grid, u.x, u.y), 24)
        .find((s) => unclaimed(world, u, s.x + 0.5, s.y + 0.5, gap));
      // Nowhere to land (open water): keep hovering.
      if (!t) return true;
      if (hypot(t.x + 0.5 - u.x, t.y + 0.5 - u.y) > 0.1) {
        pathTo(world, u, t.x + 0.5, t.y + 0.5);
        f.wait = HELI_WAIT;
        return true;
      }
      f.stand = { x: u.x, y: u.y };
    }
  }
  f.alt = Math.max(0, f.alt - CLIMB);
  if (f.alt === 0) {
    u.anchorX = u.x;
    u.anchorY = u.y;
  }
  return false;
}

/** Take-off, landing and taxiing. Returns true when the unit may move along its path. */
export function updateFlight(world: World, u: Unit): boolean {
  const f = u.flight;
  if (!f) return true;
  f.prevAlt = f.alt;
  if (f.deck != null) {
    const c = world.get(f.deck);
    if (c?.kind === 'unit') {
      if (!world.isStunned(u)) flyFromDeck(world, u, f, c);
      u.turretFacing = u.facing;
      return false;
    }
    f.deck = null;
  }
  if (world.isStunned(u)) return false;
  const free = isPlane(u.def) ? flyPlane(world, u, f) : flyHelicopter(world, u, f);
  // Guns look ahead while the pilot is busy.
  if (!free) u.turretFacing = u.facing;
  return free;
}

/** Where the airfield puts a new aircraft, or null while the runway is in use. */
export function rollOut(world: World, b: Building): { x: number; y: number; facing: number; dir: 1 | -1 } | null {
  if (runwayBusy(world, b, null)) return null;
  const dir = takeoffDir(world, b, { x: b.rallyX, y: b.rallyY });
  return { ...onRunway(b, -dir * halfOf(b)), facing: heading(b, dir), dir };
}

/** A new aircraft stands on the runway: it takes off when it has somewhere to go, a jet without orders taxies to its stand. */
export function deliver(world: World, b: Building, u: Unit, at: { facing: number; dir: 1 | -1 }): void {
  const f = (u.flight = newFlight(0));
  u.facing = u.turretFacing = at.facing;
  if (!isPlane(u.def)) return;
  if (hasWork(u)) Object.assign(f, { phase: 'taxi', out: true, hot: true, field: b.id, dir: at.dir });
  else goToStand(world, u, f, b);
}

/** Aircraft on the ground are part of the crowd there, but nobody pushes them. */
export const grounded = (u: Unit): boolean => !!u.flight && !isAir(u);
