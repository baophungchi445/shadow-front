import { tileOf } from './grid';
import { hypot } from '@shadow-front/game-data';
import type { Command, CommandResult, EntityId, PlayerId } from '@shadow-front/shared-types';
import {
  BALANCE,
  BUILDABLE,
  BUILDINGS,
  RESEARCH,
  UNITS,
  availableTo,
  buildingAvailableTo,
  researchAvailableTo,
  unitUpgradeCost,
} from '@shadow-front/game-data';
import type { World } from './world';
import { canTarget } from './combat';
import { bridgeRepairError } from './systems/bridges';
import { captureError } from './systems/capture';
import { useAbility } from './systems/abilities';
import { canEscort } from './systems/wing';
import { learnPower, usePower } from './systems/powers';
import type { Building, Unit } from './types';
import {
  orderMove,
  orderAttack,
  orderAttackGround,
  orderStop,
  orderHold,
  orderPatrol,
  orderFormation,
  pathTo,
} from './systems/movement';

const ok: CommandResult = { ok: true };
const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** Resolves and filters unit ids to living units owned by `player`. */
function ownedUnits(world: World, player: PlayerId, ids: EntityId[]): Unit[] {
  const out: Unit[] = [];
  for (const id of ids) {
    const e = world.get(id);
    // Jets of a carrier and ore trucks take no orders from outside.
    if (e && e.kind === 'unit' && e.owner === player && e.flight?.deck == null && !e.haul) out.push(e);
  }
  return out;
}

/** Same, for orders that take ships away from the carrier they escort. When the carrier gets the order they just follow it. */
function orderedUnits(world: World, player: PlayerId, ids: EntityId[]): Unit[] {
  const units = ownedUnits(world, player, ids);
  const carriers = new Set(units.filter((u) => u.def.wing).map((u) => u.id));
  return units.filter((u) => {
    if (u.escort === undefined) return true;
    if (carriers.has(u.escort)) return false;
    u.escort = undefined;
    return true;
  });
}

function ownedBuilding(world: World, player: PlayerId, id: EntityId): Building | null {
  const e = world.get(id);
  return e && e.kind === 'building' && e.owner === player ? e : null;
}

/** Validates and applies a command. Every player action (human or AI) goes through here. */
/** What the owner gets for a building: queued units and running research are refunded in full, like a cancel. */
export function saleValue(world: World, b: Building): number {
  let refund = Math.round(b.def.cost * BALANCE.sellRefund * (b.hp / b.maxHp));
  for (const u of b.queue.slice(0, b.queue.length - (b.unpaid ?? 0))) refund += world.unitCost(b.owner, u);
  refund += Math.floor(b.paidIn ?? 0);
  if (b.research) refund += RESEARCH[b.research.id].cost;
  if (b.upgrading !== null) refund += b.def.upgrade?.cost ?? 0;
  if (b.unitUpgrade) refund += unitUpgradeCost(b.unitUpgrade.unit);
  return refund;
}

export function executeCommand(world: World, cmd: Command): CommandResult {
  switch (cmd.type) {
    case 'move': {
      const units = orderedUnits(world, cmd.player, cmd.units);
      if (!units.length) return fail('No units');
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return fail('Bad target');
      if (cmd.formation && cmd.formation !== 'spread' && units.length > 1)
        orderFormation(world, units, cmd.x, cmd.y, cmd.attackMove ?? false, cmd.formation);
      else orderMove(world, units, cmd.x, cmd.y, cmd.attackMove ?? false);
      return ok;
    }
    case 'attack': {
      const units = ownedUnits(world, cmd.player, cmd.units).filter((u) => u.def.weapon);
      let target = world.get(cmd.target);
      // A jet on deck: the ship is what can be hit.
      if (target?.kind === 'unit' && target.flight?.spot) target = world.get(target.flight.deck);
      if (!units.length) return fail('No armed units');
      if (!target) return fail('Invalid target');
      const team = world.players[cmd.player].team;
      if (!world.areEnemies(team, target.team)) return fail('Cannot attack allies');
      if (!world.isVisibleTo(team, target)) return fail('Target not visible');
      // Units whose weapon cannot hit this target (e.g. tanks vs aircraft) attack-move toward it instead.
      const able = units.filter((u) => canTarget(u.def.weapon!, target));
      if (!able.length) return fail('Selected units cannot attack that target');
      orderAttack(world, able, target);
      const rest = units.filter((u) => !able.includes(u));
      // Anti-air vehicles follow at a distance instead of driving into what they cannot shoot at.
      const escort = rest.filter((u) => !u.air && !u.def.weapon!.canTargetGround);
      const others = rest.filter((u) => !escort.includes(u));
      if (others.length) orderMove(world, others, target.x, target.y, true);
      if (escort.length) {
        const dx = target.x - escort.reduce((s, u) => s + u.x, 0) / escort.length;
        const dy = target.y - escort.reduce((s, u) => s + u.y, 0) / escort.length;
        const d = hypot(dx, dy);
        const share = d > 0 ? Math.min(d, BALANCE.escortDistance) / d : 0;
        orderMove(world, escort, target.x - dx * share, target.y - dy * share, true);
      }
      return ok;
    }
    case 'attackGround': {
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return fail('Bad target');
      const tile = world.grid.tile(Math.floor(cmd.x), Math.floor(cmd.y));
      if (!tile) return fail('Bad target');
      const units = ownedUnits(world, cmd.player, cmd.units).filter((u) => u.def.weapon);
      if (!units.length) return fail('No armed units');
      // Anti-air guns cannot aim at the ground; torpedoes only run in water.
      const able = units.filter(
        (u) => u.def.weapon!.canTargetGround && (!u.def.weapon!.navalOnly || tile === 'water'),
      );
      if (!able.length) return fail('Selected units cannot fire at the ground');
      orderAttackGround(able, cmd.x, cmd.y);
      return ok;
    }
    case 'stop': {
      orderStop(orderedUnits(world, cmd.player, cmd.units));
      return ok;
    }
    case 'hold': {
      orderHold(orderedUnits(world, cmd.player, cmd.units));
      return ok;
    }
    case 'retreat': {
      const units = orderedUnits(world, cmd.player, cmd.units);
      const hq =
        world.playerBuildings(cmd.player).find((b) => b.type === 'headquarters') ??
        world.playerBuildings(cmd.player)[0];
      if (!hq) return fail('No base to retreat to');
      orderMove(world, units, hq.x, hq.y + hq.h / 2 + 1.5, false, true);
      return ok;
    }
    case 'build': {
      if (!BUILDABLE.includes(cmd.building)) return fail('Not buildable');
      const def = BUILDINGS[cmd.building];
      const p = world.players[cmd.player];
      if (!buildingAvailableTo(cmd.building, p.faction))
        return fail(`${def.name} is not available to your faction`);
      if (!Number.isInteger(cmd.tx) || !Number.isInteger(cmd.ty)) return fail('Bad position');
      if (!world.requirementsMet(cmd.player, def.requires)) return fail('Requirements not met');
      if (def.unique && world.playerBuildings(cmd.player).some((b) => b.type === cmd.building))
        return fail('Only one can be built');
      if (p.credits < def.cost) return fail('Insufficient credits');
      const err = world.placementError(cmd.player, cmd.building, cmd.tx, cmd.ty, false, cmd.facing);
      if (err) return fail(err);
      p.credits -= def.cost;
      p.stats.creditsSpent += def.cost;
      world.createBuilding(cmd.player, cmd.building, cmd.tx, cmd.ty, false, cmd.facing ?? 0);
      return ok;
    }
    case 'patrol': {
      const units = orderedUnits(world, cmd.player, cmd.units).filter((u) => u.def.weapon);
      if (!units.length) return fail('No armed units');
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return fail('Bad target');
      orderPatrol(world, units, cmd.x, cmd.y);
      return ok;
    }
    case 'load': {
      const carrier = world.get(cmd.carrier);
      if (!carrier || carrier.owner !== cmd.player) return fail('Invalid transport');
      const cap = world.capacityOf(carrier);
      if (!cap) return fail('Cannot carry units');
      let free = cap - world.seatsUsed(carrier);
      if (free <= 0) return fail('Transport is full');
      const units = ownedUnits(world, cmd.player, cmd.units).filter((u) => world.canCarry(carrier, u));
      if (!units.length)
        return fail(carrier.kind === 'unit' && carrier.def.transport?.vehicles ? 'Only ground units can get in' : 'Only infantry can get in');
      // Seats are handed out in selection order; units that no longer fit stay where they are.
      const riders: typeof units = [];
      for (const u of units) {
        const s = world.seatsOf(u);
        if (s > free) continue;
        free -= s;
        riders.push(u);
      }
      if (!riders.length) return fail('Transport is full');
      for (const u of riders) {
        u.order = { type: 'board', carrier: carrier.id };
        u.targetId = null;
        pathTo(world, u, carrier.x, carrier.y);
      }
      return ok;
    }
    case 'escort': {
      const carrier = world.get(cmd.carrier);
      if (carrier?.kind !== 'unit' || carrier.owner !== cmd.player || !carrier.def.wing) return fail('Not an aircraft carrier');
      const ships = ownedUnits(world, cmd.player, cmd.units).filter(canEscort);
      if (!ships.length) return fail('No warships to escort with');
      orderStop(ships);
      for (const u of ships) u.escort = carrier.id;
      return ok;
    }
    case 'unload': {
      const carrier = world.get(cmd.carrier);
      if (!carrier || carrier.owner !== cmd.player) return fail('Invalid transport');
      if (!carrier.passengers.length) return fail('Nobody inside');
      if (carrier.kind === 'unit' && carrier.naval) {
        const t = world.grid.nearestWalkable(...tileOf(world.grid, carrier.x, carrier.y), 4);
        if (!t || hypot(t.x + 0.5 - carrier.x, t.y + 0.5 - carrier.y) > BALANCE.beachReach)
          return fail('Move closer to the shore to unload');
      }
      if (carrier.kind === 'unit' && carrier.air) {
        const t = world.grid.nearestWalkable(...tileOf(world.grid, carrier.x, carrier.y));
        if (!t || hypot(t.x + 0.5 - carrier.x, t.y + 0.5 - carrier.y) > 2)
          return fail('No open ground below to unload');
      }
      world.unloadAll(carrier);
      return ok;
    }
    case 'smoke': {
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return fail('Bad target');
      const grenadiers = ownedUnits(world, cmd.player, cmd.units).filter((u) => u.def.smoke);
      if (!grenadiers.length) return fail('No selected unit carries smoke grenades');
      const ready = grenadiers
        .filter((u) => world.tick >= u.smokeReadyTick)
        .sort((a, b) => hypot(a.x - cmd.x, a.y - cmd.y) - hypot(b.x - cmd.x, b.y - cmd.y));
      if (!ready.length) return fail('Smoke grenade not ready');
      const err = world.throwSmoke(ready[0], cmd.x, cmd.y);
      return err ? fail(err) : ok;
    }
    case 'capture': {
      const units = ownedUnits(world, cmd.player, cmd.units).filter((u) => u.def.captures);
      if (!units.length) return fail('Only engineers can capture buildings');
      const b = world.get(cmd.target);
      const err = captureError(world, cmd.player, b);
      if (err || !b) return fail(err ?? 'Invalid target');
      if (!world.isVisibleTo(world.players[cmd.player].team, b)) return fail('Target not visible');
      for (const u of units) {
        u.order = { type: 'capture', target: b.id, work: 0 };
        u.targetId = null;
        pathTo(world, u, b.x, b.y);
      }
      return ok;
    }
    case 'ability': {
      const at = cmd.x === undefined || cmd.y === undefined ? null : { x: cmd.x, y: cmd.y, target: cmd.target };
      if (at && (!Number.isFinite(at.x) || !Number.isFinite(at.y))) return fail('Bad target');
      const err = useAbility(world, ownedUnits(world, cmd.player, cmd.units), at);
      return err ? fail(err) : ok;
    }
    case 'power': {
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return fail('Bad target');
      const err = usePower(world, cmd.player, cmd.power, cmd.x, cmd.y);
      return err ? fail(err) : ok;
    }
    case 'learn': {
      const err = learnPower(world, cmd.player, cmd.power);
      return err ? fail(err) : ok;
    }
    case 'deploy': {
      const u = world.get(cmd.unit);
      if (!u || u.kind !== 'unit' || u.owner !== cmd.player) return fail('Invalid unit');
      if (!u.def.deploysTo) return fail(`${u.def.name} cannot deploy`);
      if (u.air) return fail('Cannot deploy in the air');
      const r = world.deploy(u);
      return typeof r === 'string' ? fail(r) : ok;
    }
    case 'transfer': {
      const from = world.players[cmd.player];
      const to = world.players[cmd.to];
      if (!to || to.id === from.id || to.raider) return fail('Invalid recipient');
      if (to.team !== from.team) return fail('Credits can only be sent to teammates');
      if (to.defeated) return fail('That commander has been eliminated');
      const amount = Math.floor(cmd.amount);
      if (!(amount > 0)) return fail('Invalid amount');
      if (from.credits < amount) return fail('Insufficient credits');
      from.credits -= amount;
      to.credits += amount;
      world.emit({ type: 'creditsSent', from: from.id, to: to.id, amount });
      return ok;
    }
    case 'upgrade': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b) return fail('Invalid building');
      const up = b.def.upgrade;
      if (!up) return fail('This building cannot be upgraded');
      if (!b.complete) return fail('Building under construction');
      if (b.level >= 2) return fail('Already upgraded');
      if (b.upgrading !== null) return fail('Upgrade in progress');
      const p = world.players[cmd.player];
      if (p.credits < up.cost) return fail('Insufficient credits');
      p.credits -= up.cost;
      p.stats.creditsSpent += up.cost;
      b.upgrading = 0;
      return ok;
    }
    case 'upgradeUnit': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      const def = UNITS[cmd.unit];
      if (!b || !def || def.producedBy !== b.type) return fail('This building does not train that unit');
      if (!b.complete) return fail('Building under construction');
      const p = world.players[cmd.player];
      if (!availableTo(cmd.unit, p.faction)) return fail(`${def.name} is not available to your faction`);
      if (world.hasUnitUpgrade(cmd.player, cmd.unit)) return fail('Already upgraded');
      if (b.unitUpgrade) return fail('Upgrade in progress');
      if (world.playerBuildings(cmd.player).some((o) => o.unitUpgrade?.unit === cmd.unit))
        return fail('Already in progress');
      const cost = unitUpgradeCost(cmd.unit);
      if (p.credits < cost) return fail('Insufficient credits');
      p.credits -= cost;
      p.stats.creditsSpent += cost;
      b.unitUpgrade = { unit: cmd.unit, progress: 0 };
      return ok;
    }
    case 'cancelUnitUpgrade': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b || !b.unitUpgrade) return fail('Nothing to cancel');
      const cost = unitUpgradeCost(b.unitUpgrade.unit);
      world.players[cmd.player].credits += cost;
      world.players[cmd.player].stats.creditsSpent -= cost;
      b.unitUpgrade = null;
      return ok;
    }
    case 'sell': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b) return fail('Invalid building');
      if (!b.complete) return fail('Building under construction');
      if (b.type === 'headquarters') return fail('The Headquarters cannot be sold');
      const p = world.players[cmd.player];
      const refund = saleValue(world, b);
      p.credits += refund;
      world.unloadAll(b);
      world.removeBuilding(b);
      world.emit({ type: 'sold', id: b.id, player: cmd.player, refund, x: b.x, y: b.y });
      return ok;
    }
    case 'cancelBuild': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b || b.complete) return fail('Nothing to cancel');
      // A deploying Headquarters was paid for as a vehicle: it cannot be cancelled for the building price.
      if (b.type === 'headquarters') return fail('A deploying Headquarters cannot be cancelled');
      world.players[cmd.player].credits += Math.round(b.def.cost * BALANCE.buildingCancelRefund);
      world.players[cmd.player].stats.creditsSpent -= b.def.cost;
      world.removeBuilding(b);
      return ok;
    }
    case 'produce': {
      const b = ownedBuilding(world, cmd.player, cmd.producer);
      const def = UNITS[cmd.unit];
      if (!b || !def) return fail('Invalid producer');
      if (!b.complete) return fail('Building under construction');
      if (def.producedBy !== b.type) return fail(`${def.name} is not produced here`);
      if (!availableTo(cmd.unit, world.players[cmd.player].faction))
        return fail(`${def.name} is not available to your faction`);
      if (!world.requirementsMet(cmd.player, def.requires)) return fail('Requirements not met');
      if (b.queue.length >= BALANCE.maxQueue) return fail('Queue full');
      if (world.overCap(cmd.player, cmd.unit)) return fail(`Unit limit reached (${world.unitCap})`);
      const cost = world.unitCost(cmd.player, cmd.unit);
      const p = world.players[cmd.player];
      // Behind units that wait for money it waits too, so the order stays.
      if (b.unpaid || p.credits < cost) {
        if (!cmd.wait) return fail('Insufficient credits');
        b.unpaid = (b.unpaid ?? 0) + 1;
      } else {
        p.credits -= cost;
        p.stats.creditsSpent += cost;
      }
      b.queue.push(cmd.unit);
      return ok;
    }
    case 'cancel': {
      const b = ownedBuilding(world, cmd.player, cmd.producer);
      if (!b || b.queue.length === 0) return fail('Queue empty');
      const at = cmd.unit ? b.queue.lastIndexOf(cmd.unit) : b.queue.length - 1;
      if (at < 0) return fail('Queue empty');
      const paid = b.queue.length - (b.unpaid ?? 0);
      const [unit] = b.queue.splice(at, 1);
      if (at === 0) b.queueProgress = 0;
      if (at >= paid) {
        b.unpaid!--;
        // The first one may be half paid.
        if (at === 0 && b.paidIn) {
          world.players[cmd.player].credits += b.paidIn;
          world.players[cmd.player].stats.creditsSpent -= b.paidIn;
          b.paidIn = 0;
        }
        return ok;
      }
      const cost = world.unitCost(cmd.player, unit);
      world.players[cmd.player].credits += cost;
      world.players[cmd.player].stats.creditsSpent -= cost;
      return ok;
    }
    case 'rally': {
      const b = ownedBuilding(world, cmd.player, cmd.producer);
      if (!b) return fail('Invalid building');
      b.rallySet = true;
      // The console builds in whichever factory is free: those without a point of their own follow this one.
      for (const o of world.playerBuildings(cmd.player))
        if (o === b || (o.type === b.type && !o.rallySet)) {
          o.rallyX = cmd.x;
          o.rallyY = cmd.y;
        }
      return ok;
    }
    case 'research': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      const def = RESEARCH[cmd.research];
      if (!b || b.type !== 'research-center' || !def) return fail('Research requires a Research Center');
      if (!b.complete) return fail('Building under construction');
      if (b.research) return fail('Already researching');
      if (world.hasResearch(cmd.player, cmd.research)) return fail('Already researched');
      if (!researchAvailableTo(cmd.research, world.players[cmd.player].faction))
        return fail(`${def.name} is not available to your faction`);
      if (world.playerBuildings(cmd.player).some((o) => o.research?.id === cmd.research))
        return fail('Already in progress');
      const p = world.players[cmd.player];
      if (p.credits < def.cost) return fail('Insufficient credits');
      p.credits -= def.cost;
      p.stats.creditsSpent += def.cost;
      b.research = { id: cmd.research, progress: 0 };
      return ok;
    }
    case 'cancelResearch': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b || !b.research) return fail('Nothing to cancel');
      const cost = RESEARCH[b.research.id].cost;
      world.players[cmd.player].credits += cost;
      world.players[cmd.player].stats.creditsSpent -= cost;
      b.research = null;
      return ok;
    }
    case 'repairBridge': {
      const b = world.bridges[cmd.bridge];
      if (!cmd.on && b?.repair === cmd.player) {
        b.repair = null;
        return ok;
      }
      const err = bridgeRepairError(world, cmd.player, b);
      if (err) return fail(err);
      b.repair = cmd.player;
      return ok;
    }
    case 'repair': {
      const b = ownedBuilding(world, cmd.player, cmd.building);
      if (!b || !b.complete) return fail('Invalid building');
      if (cmd.on && b.hp >= b.maxHp) return fail('Building is not damaged');
      b.repairing = cmd.on;
      return ok;
    }
  }
}
