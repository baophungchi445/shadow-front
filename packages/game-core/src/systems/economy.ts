import { tileOf } from '../grid';
import { hypot } from '@shadow-front/game-data';
import { BALANCE, BUILDINGS, HAUL, RESEARCH_EFFECTS, TICK_RATE, UNITS } from '@shadow-front/game-data';
import type { BuildingTypeId } from '@shadow-front/shared-types';
import type { World } from '../world';
import type { Building, Unit } from '../types';
import { orderMove } from './movement';
import { canLand, deliver, isPlane, rollOut } from './flight';
import { frontOf } from '../front';

/** Recomputes power produced/used per player from completed buildings. */
export function updatePower(world: World): void {
  for (const p of world.players) {
    p.powerProduced = 0;
    p.powerUsed = 0;
  }
  for (const b of world.buildings()) {
    if (!b.complete) continue;
    const p = world.players[b.owner];
    if (b.def.power > 0) p.powerProduced += b.def.power * (b.level >= 2 ? (b.def.upgrade?.power ?? 1) : 1);
    else p.powerUsed += -b.def.power;
  }
}

/** Advances buildings under construction. HP rises with progress. */
export function updateConstruction(world: World): void {
  for (const b of world.buildings()) {
    if (b.complete) continue;
    const step = world.powerFactor(b.owner) / b.def.buildTime;
    b.progress = Math.min(1, b.progress + step);
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * step);
    if (b.progress >= 1) {
      b.complete = true;
      world.players[b.owner].stats.buildingsBuilt++;
      if (b.def.needsOre) b.oreTiles = world.oreTilesNear(b.x, b.y);
      world.emit({ type: 'built', id: b.id, player: b.owner });
    }
  }
}

/** v0.30: how much faster a player's producers (or extractors) of this type work because there are several of them. */
export function productionSpeed(world: World, player: number, type: BuildingTypeId): number {
  let n = 0;
  for (const b of world.playerBuildings(player)) if (b.type === type && b.complete) n++;
  const bonus = BUILDINGS[type].needsOre ? BALANCE.extractorBonus : BALANCE.producerBonus;
  return 1 + bonus * Math.max(0, Math.min(BALANCE.producerMax, n) - 1);
}

/** Advances production queues and spawns finished units at the producer's exit. */
export function updateProduction(world: World): void {
  for (const b of world.buildings()) {
    if (!b.complete || b.queue.length === 0) continue;
    const type = b.queue[0];
    const def = UNITS[type];
    let step = Math.min(def.buildTime - b.queueProgress, world.powerFactor(b.owner) * productionSpeed(world, b.owner, b.type));
    // Not paid for at the order: pay for each bit of work, as far as the money goes.
    const paying = b.unpaid === b.queue.length;
    if (paying && step > 0) {
      const p = world.players[b.owner];
      const rate = world.unitCost(b.owner, type) / def.buildTime;
      if (p.credits < rate * step) step = Math.max(0, p.credits) / rate;
      const pay = Math.min(p.credits, rate * step);
      p.credits -= pay;
      p.stats.creditsSpent += pay;
      b.paidIn = (b.paidIn ?? 0) + pay;
    }
    b.queueProgress += step;
    // Many small steps do not add up to the exact time.
    if (def.buildTime - b.queueProgress < 1e-6) b.queueProgress = def.buildTime;
    if (b.queueProgress < def.buildTime) continue;

    const exit = frontOf(b, 0.5);
    let sx = exit.x;
    let sy = exit.y;
    const runway = canLand(def) ? rollOut(world, b) : null;
    if (canLand(def)) {
      // One aircraft at a time on the runway.
      if (!runway) continue;
      sx = runway.x;
      sy = runway.y;
    } else if (def.category === 'naval') {
      // Ships launch into the water the yard stands on (front side first).
      const t =
        world.water.nearestWalkable(...tileOf(world.grid, exit.x, exit.y), 3) ??
        world.water.nearestWalkable(...tileOf(world.grid, b.x, b.y), 5);
      if (!t) continue;
      sx = t.x + 0.5;
      sy = t.y + 0.5;
    } else if (def.category !== 'air') {
      // Exit through the building's front edge (see Building.facing).
      const t = world.grid.nearestWalkable(...tileOf(world.grid, exit.x, exit.y), 6);
      if (!t) continue; // Exit blocked; retry next tick.
      sx = t.x + 0.5;
      sy = t.y + 0.5;
    }
    b.queue.shift();
    b.queueProgress = 0;
    if (paying) {
      b.unpaid!--;
      b.paidIn = 0;
    }
    const u = world.createUnit(b.owner, type, sx, sy);
    world.players[b.owner].stats.unitsBuilt++;
    world.unitStat(b.owner, type).built++;
    world.emit({ type: 'produced', id: u.id, player: b.owner });
    // Jets only take off for a rally point away from the airfield; otherwise they taxi straight to a stand.
    if (!isPlane(def) || hypot(b.rallyX - b.x, b.rallyY - b.y) > Math.max(b.w, b.h) / 2 + 4.5) {
      const at = def.category === 'air' ? { x: b.rallyX, y: b.rallyY } : freeSpot(world, u, b.rallyX, b.rallyY);
      orderMove(world, [u], at.x, at.y, true);
    }
    if (runway) deliver(world, b, u, runway);
  }
}

/** The rally point, or the nearest place beside it that no unit stands on or is heading for. */
function freeSpot(world: World, u: Unit, x: number, y: number): { x: number; y: number } {
  const others = world
    .playerUnits(u.owner)
    .filter((o) => o !== u && !o.air)
    .map((o) => (o.moving && o.pathGoal ? o.pathGoal : o));
  const free = (p: { x: number; y: number }) => others.every((o) => hypot(o.x - p.x, o.y - p.y) > 0.8);
  if (free({ x, y })) return { x, y };
  const spots = world.navFor(u).spreadTiles(...tileOf(world.grid, x, y), 40);
  const t = spots.find((s) => free({ x: s.x + 0.5, y: s.y + 0.5 }));
  return t ? { x: t.x + 0.5, y: t.y + 0.5 } : { x, y };
}

/** Credits per second of a building with enough ore. */
function fullIncome(world: World, b: Building): number {
  const research = b.def.needsOre && world.hasResearch(b.owner, 'efficient-extraction') ? RESEARCH_EFFECTS.extraction : 1;
  return (b.def.income ?? 0) * world.powerFactor(b.owner) * research;
}

/** v0.30: credits per second a building brings in right now. */
export function buildingIncome(world: World, b: Building): number {
  if (!b.complete) return 0;
  const together = b.def.needsOre ? productionSpeed(world, b.owner, b.type) : 1;
  return fullIncome(world, b) * (b.dry ? BALANCE.deepMining : 1) * together;
}

/** v0.30: credits per second of a player: buildings and strategic points. */
export function playerIncome(world: World, player: number): number {
  const buildings = world.playerBuildings(player).reduce((s, b) => s + buildingIncome(world, b), 0);
  return buildings + world.points.filter((p) => p.player === player).length * BALANCE.pointIncome;
}

/** Credits income: HQ trickle and Resource Extractors draining finite ore, then deep mining. */
export function updateEconomy(world: World): void {
  for (const b of world.buildings()) {
    if (!b.complete || !b.def.income) continue;
    const byTruck = world.oreTrucks && b.def.needsOre;
    // Nobody has taken the ore away: the machines stop.
    if (byTruck && (b.stock ?? 0) >= HAUL.stock) continue;
    const p = world.players[b.owner];
    let amount = fullIncome(world, b) / TICK_RATE;
    if (b.def.needsOre) {
      let need = amount;
      let got = 0;
      for (const idx of b.oreTiles) {
        if (need <= 0) break;
        const take = Math.min(need, world.oreRemaining[idx]);
        if (take <= 0) continue;
        world.oreRemaining[idx] -= take;
        need -= take;
        got += take;
      }
      if (need > 0 && !b.dry) {
        b.dry = true;
        world.emit({ type: 'oreDry', id: b.id, player: b.owner });
      }
      // Deep mining: slower, but it never stops.
      amount = Math.max(got, amount * BALANCE.deepMining) * productionSpeed(world, b.owner, b.type);
    }
    if (byTruck) {
      b.stock = (b.stock ?? 0) + amount;
      continue;
    }
    p.credits += amount;
    p.stats.creditsEarned += amount;
  }
  // Strategic points pay their controller.
  for (const pt of world.points) {
    if (pt.player === null) continue;
    const p = world.players[pt.player];
    const amount = BALANCE.pointIncome / TICK_RATE;
    p.credits += amount;
    p.stats.creditsEarned += amount;
  }
}
