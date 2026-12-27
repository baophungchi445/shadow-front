import { tileOf } from '../grid';
import { hypot } from '@shadow-front/game-data';
import { BALANCE, HAUL } from '@shadow-front/game-data';
import type { World } from '../world';
import type { Building, Unit } from '../types';
import { clearPath, pathTo } from './movement';

/**
 * v0.30 ore trucks (`MatchConfig.oreTrucks`). What an extractor mines waits there (`Building.stock`) until its truck
 * takes it to the nearest Headquarters; only then it is money. A lost truck is replaced for free after a while.
 */

/** Where the ore goes: the nearest Headquarters, without one the nearest other finished building with a crew. */
export function depotOf(world: World, mine: Building): Building | null {
  const own = world.playerBuildings(mine.owner).filter((b) => b.complete && b !== mine);
  const hqs = own.filter((b) => b.type === 'headquarters');
  let best: Building | null = null;
  let bd = Infinity;
  for (const b of hqs.length ? hqs : own.filter((o) => o.def.produces)) {
    const d = hypot(b.x - mine.x, b.y - mine.y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

/** Close enough to load or unload. */
const beside = (u: Unit, b: Building) => Math.abs(u.x - b.x) < b.w / 2 + 1.2 && Math.abs(u.y - b.y) < b.h / 2 + 1.2;

/**
 * Spot at the side of `b` that faces `from`. Trucks used to stop at the front edge, which is the far side for a base
 * in the south of the map (v0.32).
 */
function sideTowards(b: Building, from: { x: number; y: number }): { x: number; y: number } {
  const dx = from.x - b.x;
  const dy = from.y - b.y;
  const along = (d: number, size: number) => Math.max(0.5 - size / 2, Math.min(size / 2 - 0.5, d));
  if (Math.abs(dx) * b.h >= Math.abs(dy) * b.w) return { x: b.x + Math.sign(dx) * (b.w / 2 + 0.5), y: b.y + along(dy, b.h) };
  return { x: b.x + along(dx, b.w), y: b.y + Math.sign(dy) * (b.h / 2 + 0.5) };
}

function drive(world: World, u: Unit, to: Building): void {
  const side = sideTowards(to, u);
  const t = world.grid.nearestWalkable(...tileOf(world.grid, side.x, side.y), 6);
  if (!t) return;
  u.order = { type: 'move', x: t.x + 0.5, y: t.y + 0.5, attackMove: false };
  pathTo(world, u, t.x + 0.5, t.y + 0.5);
}

function spawn(world: World, mine: Building): void {
  const f = sideTowards(mine, depotOf(world, mine) ?? { x: world.map.width / 2, y: world.map.height / 2 });
  const t = world.grid.nearestWalkable(...tileOf(world.grid, f.x, f.y), 6);
  if (!t) return;
  const u = world.createUnit(mine.owner, 'ore-truck', t.x + 0.5, t.y + 0.5);
  u.haul = { mine: mine.id, load: 0, back: false, wait: 0, tries: 0 };
  mine.truck = u.id;
  mine.truckAt = undefined;
}

export function updateHaul(world: World): void {
  if (!world.oreTrucks) return;
  for (const b of world.buildings()) {
    if (!b.def.needsOre || !b.complete) continue;
    const truck = world.get(b.truck ?? null);
    if (truck && truck.owner === b.owner) continue;
    if (b.truck !== undefined && b.truckAt === undefined) b.truckAt = world.tick + HAUL.replace;
    if (world.tick >= (b.truckAt ?? 0)) spawn(world, b);
  }
  for (const u of world.units()) {
    const h = u.haul;
    if (!h || u.dead || world.isStunned(u)) continue;
    const at = world.get(h.mine);
    const mine = at?.kind === 'building' && at.owner === u.owner ? at : null;
    // Its extractor is gone: bring in what is on board, then leave.
    if (!mine && !h.load) {
      world.retire(u);
      continue;
    }
    if (h.wait > 0) {
      h.wait--;
      continue;
    }
    if (!h.back) {
      if (!beside(u, mine!)) {
        if (!u.moving) go(world, u, mine!);
        continue;
      }
      clearPath(u);
      u.order = { type: 'idle' };
      h.idle = (h.idle ?? 0) + 1;
      const stock = mine!.stock ?? 0;
      if (stock < 1 || (stock < HAUL.minLoad && h.idle < HAUL.patience)) continue;
      h.load = Math.min(HAUL.capacity, stock);
      mine!.stock = stock - h.load;
      h.back = true;
      h.idle = 0;
      h.tries = 0;
      h.wait = HAUL.loading;
      continue;
    }
    const depot = mine ? depotOf(world, mine) : nearestHq(world, u);
    if (!depot) continue;
    // No way there (an island, a broken bridge): after a few tries it is flown out, slowly.
    if (!beside(u, depot) && h.tries < HAUL.tries) {
      if (!u.moving) go(world, u, depot);
      continue;
    }
    const p = world.players[u.owner];
    p.credits += h.load;
    p.stats.creditsEarned += h.load;
    world.emit({ type: 'oreDelivered', player: u.owner, x: u.x, y: u.y, amount: Math.round(h.load) });
    clearPath(u);
    h.load = 0;
    h.back = false;
    h.tries = 0;
    h.wait = HAUL.unloading;
  }
}

function nearestHq(world: World, u: Unit): Building | null {
  return world.playerBuildings(u.owner).find((b) => b.complete && b.type === 'headquarters') ?? null;
}

/** Sets off; when it stands still again without having arrived, it waits a little before the next try. */
function go(world: World, u: Unit, to: Building): void {
  u.haul!.tries++;
  if (u.haul!.tries > 1) u.haul!.wait = 40;
  drive(world, u, to);
}

/** Who shoots a loaded truck gets part of the load. */
export function lootTruck(world: World, u: Unit, attacker: number): void {
  if (!u.haul?.load || !world.areEnemies(world.players[attacker].team, u.team)) return;
  const amount = Math.round(u.haul.load * BALANCE.truckLoot);
  const p = world.players[attacker];
  p.credits += amount;
  p.stats.creditsEarned += amount;
  world.emit({ type: 'oreDelivered', player: attacker, x: u.x, y: u.y, amount, looted: true });
}
