import { escortsOf, jetReady, wingOf, abilityWait, buildingIncome, learnError, pointCost, powerCharge, powerLevel, playerIncome, powerStats, productionSpeed, saleValue, wounded, type Building, type Flight } from '@shadow-front/game-core';
import type { PowerId, BuildingTypeId, EntityId, ResearchId, UnitTypeId } from '@shadow-front/shared-types';
import {
  ABILITIES,
  BALANCE,
  COMMAND,
  BUILDABLE,
  buildingAvailableTo,
  BUILDINGS,
  POWERS,
  POWER_IDS,
  powersOf,
  FACTIONS,
  RESEARCH,
  RESEARCH_IDS,
  TICK_RATE,
  UNITS,
  availableTo,
  researchAvailableTo,
  UNIT_UPGRADE,
  unitUpgradeCost,
} from '@shadow-front/game-data';
import type { GameController } from './GameController';

export interface BuildOption {
  type: BuildingTypeId;
  name: string;
  cost: number;
  power: number;
  available: boolean;
  reason: string | null;
  constructing: number | null;
  /** Listed under defenses in the build menu. */
  defense: boolean;
}

export interface UnitOption {
  type: UnitTypeId;
  name: string;
  cost: number;
  available: boolean;
  reason: string | null;
  queued: number;
}

export interface ResearchOption {
  id: ResearchId;
  name: string;
  cost: number;
  description: string;
  done: boolean;
  /** 0..1 when being researched at the selected building, else null. */
  progress: number | null;
  available: boolean;
  reason: string | null;
}

/** Per-unit-type upgrade offered at a producer (v0.11). */
export interface UnitUpgradeOption {
  type: UnitTypeId;
  name: string;
  cost: number;
  done: boolean;
  /** 0..1 while upgrading at the selected building, else null. */
  progress: number | null;
  available: boolean;
  reason: string | null;
}

/** Everything one kind of producer can train, whatever is selected. */
export interface ProductionTab {
  producer: 'barracks' | 'war-factory' | 'airfield' | 'naval-yard';
  /** Finished producers and how much faster they work together. */
  count: number;
  speed: number;
  options: UnitOption[];
  /** Queues of all these producers, one after the other; `progress` > 0 = being built now. */
  queue: { type: UnitTypeId; progress: number; building: EntityId; waiting: boolean }[];
}

const PRODUCERS: ProductionTab['producer'][] = ['barracks', 'war-factory', 'airfield', 'naval-yard'];

function productionTabs(c: GameController): ProductionTab[] {
  const w = c.world;
  const pid = c.humanId;
  const me = c.human;
  return PRODUCERS.map((producer) => {
    const all = w.playerBuildings(pid).filter((b) => b.type === producer);
    const ready = all.filter((b) => b.complete);
    const options = (Object.keys(UNITS) as UnitTypeId[])
      .filter((t) => UNITS[t].producedBy === producer && availableTo(t, me.faction))
      .map((t): UnitOption => {
        const def = UNITS[t];
        const cost = w.unitCost(pid, t);
        const reason = !all.length
          ? `Requires ${BUILDINGS[producer].name}`
          : !ready.length
            ? 'Under construction'
            : !w.requirementsMet(pid, def.requires)
              ? `Requires ${def.requires.map((r) => BUILDINGS[r].name).join(', ')}`
              : ready.every((b) => b.queue.length >= BALANCE.maxQueue)
                ? 'Queue full'
                : w.overCap(pid, t)
                  ? `Unit limit (${w.unitCap})`
                  : null;
        const queued = ready.reduce((n, b) => n + b.queue.filter((q) => q === t).length, 0);
        return { type: t, name: def.name, cost, available: reason === null, reason, queued };
      });
    const queue = ready.flatMap((b) =>
      b.queue.map((type, i) => ({ type, progress: i ? 0 : b.queueProgress / UNITS[type].buildTime, building: b.id, waiting: waits(c, b, i) })),
    );
    return { producer, count: ready.length, speed: productionSpeed(w, pid, producer), options, queue };
  });
}

/** Not paid for yet; the first one is being paid for, so it only waits while there is no money. */
const waits = (c: GameController, b: Building, i: number): boolean =>
  i >= b.queue.length - (b.unpaid ?? 0) && (i > 0 || c.world.players[b.owner].credits < 1);

export interface QueueItem {
  type: UnitTypeId;
  progress: number;
  /** v0.30: queued without money; paid for while it is built. */
  waiting: boolean;
}

export type SelectionInfo =
  | { kind: 'none' }
  | {
      kind: 'units';
      own: boolean;
      groups: { type: UnitTypeId; name: string; count: number; hp: number }[];
      single: {
        id: EntityId;
        name: string;
        owner: string;
        hp: number;
        maxHp: number;
        order: string;
        rank: number;
        /** Transports: passengers inside / capacity (null when it cannot carry). */
        cargo: { count: number; capacity: number; vehicles?: boolean } | null;
        /** v0.30: own aircraft carrier: jets ready / there / at most, and ships escorting it. */
        wing: { ready: number; count: number; size: number; escorts: number } | null;
        /** Own ore truck: credits on board. */
        ore: number | null;
        /** Own Mobile Command Vehicle: name of the building it deploys into. */
        deploysTo: string | null;
        /** Own grenadier: seconds until the smoke grenade is ready (0 = ready), null = none. */
        smokeIn: number | null;
        weapon: string;
        description: string;
      } | null;
    }
  | {
      kind: 'building';
      id: EntityId;
      type: BuildingTypeId;
      name: string;
      owner: string;
      own: boolean;
      hp: number;
      maxHp: number;
      complete: boolean;
      progress: number;
      description: string;
      queue: QueueItem[];
      options: UnitOption[];
      unitUpgrades: UnitUpgradeOption[];
      research: ResearchOption[];
      repairing: boolean;
      damaged: boolean;
      /** v0.30: extractors: credits per minute and ore left in reach. */
      mining: { waiting: { stock: number; truck: boolean } | null; perMinute: number; ore: number; speed: number } | null;
      /** Credits returned if sold now (null when it cannot be sold). */
      sellValue: number | null;
      /** Bunkers: garrison / capacity. */
      /** Missile Defense Battery: interceptors loaded. */
      interceptors: { ready: number; of: number } | null;
      cargo: { count: number; capacity: number; vehicles?: boolean } | null;
      level: number;
      /** Level-2 upgrade: cost and progress (null = not upgrading); null when not upgradable / done. */
      upgrade: { cost: number; progress: number | null; affordable: boolean } | null;
    };

export interface HudSnapshot {
  /** v0.25: special abilities of the selected unit types; `ready` of `count` units can use it, `next` = the hotkey acts on it. */
  abilities: {
    unit: UnitTypeId;
    name: string;
    description: string;
    count: number;
    ready: number;
    seconds: number;
    charge: number;
    lasting: boolean;
    active: boolean;
    next: boolean;
  }[];
  /** Commander powers (v0.24): charge 0..1, seconds left; `reason` = why it is not available at all. */
  powers: { id: PowerId; /** F key. */ slot: number; level: number; name: string; description: string; charge: number; seconds: number; ready: boolean; active: boolean; reason: string | null }[];
  /** Every superweapon standing on the map, ours and theirs (public, like the original genre rule). */
  /** v0.26: command tree. */
  tree: {
    open: boolean;
    points: number;
    /** 0..1 toward the next point. */
    progress: number;
    powers: {
      id: PowerId;
      name: string;
      description: string;
      branch: 'recon' | 'air' | 'strategic' | 'nation';
      requires: string;
      level: number;
      levels: { cost: number; note: string }[];
      /** Why the next level cannot be learned. */
      error: string | null;
    }[];
  };
  superweapons: { power: string; player: number; name: string; color: number; seconds: number }[];
  credits: number;
  /** v0.30: credits per minute right now. */
  income: number;
  powerProduced: number;
  powerUsed: number;
  time: number;
  /** Weather and light (v0.11): daylight 0 (night) .. 1 (day), vision multiplier. */
  conditions: { weather: string; dayTime: string; phase: string; daylight: number; vision: number };
  mission: string;
  /** v0.30: played over the network: no pause, no speed. */
  online: boolean;
  /** v0.30: a campaign mission with its own rules. */
  scripted: boolean;
  mapName: string;
  paused: boolean;
  speed: number;
  placing: BuildingTypeId | null;
  /** Wall being drawn: null until its first end is set. */
  wall: { count: number; cost: number } | null;
  commandMode: string;
  /** v0.30: own buildings that need a repair. */
  damaged: number;
  selection: SelectionInfo;
  build: BuildOption[];
  production: ProductionTab[];
  army: { units: number; buildings: number };
  points: { owned: number; total: number };
  /** Capture the Flag only. */
  ctf: { mine: number; enemy: number; target: number; ownFlag: 'home' | 'taken' | 'dropped' } | null;
  /** Domination only: our team's score, the best enemy score and the target. */
  domination: { mine: number; enemy: number; target: number } | null;
  /** Population used / cap (cap 0 = unlimited). */
  supply: { used: number; cap: number };
  /** Survival only. `nextIn` is seconds until the next wave (null once all waves are out). */
  survival: { wave: number; total: number; nextIn: number | null; hostiles: number } | null;
  /** Tutorial / campaign only. `index` = first unfinished objective (=== steps.length when all done). */
  objectives: {
    title: string;
    ordered: boolean;
    index: number;
    steps: { title: string; hint: string; done: boolean; progress: string | null }[];
  } | null;
  players: {
    name: string;
    team: number;
    color: number;
    faction: string;
    defeated: boolean;
    isAI: boolean;
    raider: boolean;
    you: boolean;
    id: number;
    /** A living teammate who can receive credits. */
    ally: boolean;
  }[];
}

/** What an aircraft on or near the ground is doing. */
const FLIGHT_LABEL: Partial<Record<Flight['phase'], string>> = {
  parked: 'On the ground',
  taxi: 'Taxiing',
  roll: 'Taking off',
  approach: 'Returning to land',
  final: 'Landing',
  rollout: 'Landing',
};
const isPlaneBusy = (f: Flight): boolean => f.phase !== 'air';

function orderLabel(o: { type: string; attackMove?: boolean; patrol?: unknown }, flight?: Flight): string {
  if (flight?.load && flight.phase === 'parked') return 'Refuelling and rearming';
  if (flight?.mend && flight.phase === 'parked') return 'Under repair';
  if (flight?.mend && flight.phase === 'air' && ['idle', 'attack', 'attackGround'].includes(o.type)) return 'Damaged: returning';
  if (flight?.load && flight.phase === 'air' && ['idle', 'attack', 'attackGround'].includes(o.type)) return 'Out of bombs: returning';
  if (flight && isPlaneBusy(flight)) return FLIGHT_LABEL[flight.phase]!;
  switch (o.type) {
    case 'move':
      return o.patrol ? 'Patrolling' : o.attackMove ? 'Attack-moving' : 'Moving';
    case 'attack':
      return 'Attacking';
    case 'attackGround':
      return 'Firing at the ground';
    case 'hold':
      return 'Holding position';
    case 'retreat':
      return 'Retreating';
    case 'board':
      return 'Getting in';
    case 'capture':
      return 'Capturing';
    case 'ability':
      return 'Using its ability';
    default:
      return 'Idle';
  }
}

export function snapshotHud(c: GameController): HudSnapshot {
  const w = c.world;
  const me = c.human;
  const pid = c.humanId;

  const constructing = new Map<BuildingTypeId, number>();
  for (const b of w.playerBuildings(pid)) if (!b.complete) constructing.set(b.type, b.progress);
  const build: BuildOption[] = BUILDABLE.filter((type) => buildingAvailableTo(type, me.faction)).map(
    (type) => {
      const def = BUILDINGS[type];
      const reqOk = w.requirementsMet(pid, def.requires);
      const reason = !reqOk
        ? `Requires ${def.requires.map((r) => BUILDINGS[r].name).join(', ')}`
        : def.unique && w.playerBuildings(pid).some((b) => b.type === type)
          ? 'Only one can be built'
          : me.credits < def.cost
            ? 'Insufficient credits'
            : null;
      return {
        type,
        name: def.name,
        cost: def.cost,
        power: def.power,
        available: reason === null,
        reason,
        constructing: constructing.get(type) ?? null,
        defense: def.weapon !== null || type === 'wall' || !!def.unique || !!def.interceptor,
      };
    },
  );

  let selection: SelectionInfo = { kind: 'none' };
  const sel = c.selected();
  if (sel.length) {
    const first = sel[0];
    if (first.kind === 'building' && sel.length === 1) {
      const b = first;
      const own = b.owner === pid;
      const options: UnitOption[] = b.def.produces
        ? (Object.keys(UNITS) as UnitTypeId[])
            .filter((t) => UNITS[t].producedBy === b.type && availableTo(t, me.faction))
            .map((t) => {
              const def = UNITS[t];
              const cost = w.unitCost(pid, t);
              const reqOk = w.requirementsMet(pid, def.requires);
              const reason = !b.complete
                ? 'Under construction'
                : !reqOk
                  ? `Requires ${def.requires.map((r) => BUILDINGS[r].name).join(', ')}`
                  : b.queue.length >= BALANCE.maxQueue
                    ? 'Queue full'
                    : w.overCap(pid, t)
                      ? `Unit limit (${w.unitCap})`
                      : null;
              return {
                type: t,
                name: def.name,
                cost,
                available: reason === null,
                reason,
                queued: b.queue.filter((q) => q === t).length,
              };
            })
        : [];
      selection = {
        kind: 'building',
        id: b.id,
        type: b.type,
        name: b.def.name,
        owner: w.players[b.owner].name,
        own,
        hp: Math.ceil(b.hp),
        maxHp: b.maxHp,
        complete: b.complete,
        progress: b.progress,
        description: b.def.description,
        queue: own
          ? b.queue.map((t, i) => ({ type: t, progress: i === 0 ? b.queueProgress / UNITS[t].buildTime : 0, waiting: waits(c, b, i) }))
          : [],
        options: own ? options : [],
        unitUpgrades:
          own && b.def.produces
            ? options.map((o) => {
                const cost = unitUpgradeCost(o.type);
                const done = w.hasUnitUpgrade(pid, o.type);
                const elsewhere = w
                  .playerBuildings(pid)
                  .some((x) => x !== b && x.unitUpgrade?.unit === o.type);
                const reason = done
                  ? 'Upgraded'
                  : !b.complete
                    ? 'Under construction'
                    : b.unitUpgrade
                      ? b.unitUpgrade.unit === o.type
                        ? 'In progress'
                        : 'Upgrade in progress'
                      : elsewhere
                        ? 'In progress elsewhere'
                        : me.credits < cost
                          ? 'Insufficient credits'
                          : null;
                return {
                  type: o.type,
                  name: o.name,
                  cost,
                  done,
                  progress:
                    b.unitUpgrade?.unit === o.type ? b.unitUpgrade.progress / UNIT_UPGRADE.time : null,
                  available: reason === null,
                  reason,
                };
              })
            : [],
        research:
          own && b.type === 'research-center'
            ? RESEARCH_IDS.filter((id) => researchAvailableTo(id, me.faction)).map((id) => {
                const def = RESEARCH[id];
                const done = w.hasResearch(pid, id);
                const elsewhere = w.playerBuildings(pid).some((o) => o !== b && o.research?.id === id);
                const reason = done
                  ? 'Researched'
                  : !b.complete
                    ? 'Under construction'
                    : b.research
                      ? b.research.id === id
                        ? 'In progress'
                        : 'Research Center busy'
                      : elsewhere
                        ? 'In progress elsewhere'
                        : me.credits < def.cost
                          ? 'Insufficient credits'
                          : null;
                return {
                  id,
                  name: def.name,
                  cost: def.cost,
                  description: def.description,
                  done,
                  progress: b.research?.id === id ? b.research.progress / def.time : null,
                  available: reason === null,
                  reason,
                };
              })
            : [],
        repairing: b.repairing,
        damaged: b.complete && b.hp < b.maxHp,
        interceptors: b.def.interceptor && b.complete ? { ready: b.interceptors, of: b.def.interceptor.magazine } : null,
        cargo: b.def.garrison ? { count: b.passengers.length, capacity: b.def.garrison.capacity } : null,
        mining:
          own && b.complete && b.def.needsOre
            ? {
                perMinute: Math.round(buildingIncome(w, b) * 60),
                speed: productionSpeed(w, b.owner, b.type),
                waiting: w.oreTrucks ? { stock: Math.round(b.stock ?? 0), truck: !!w.get(b.truck ?? null) } : null,
                ore: Math.round(b.oreTiles.reduce((s, i) => s + w.oreRemaining[i], 0)),
              }
            : null,
        level: b.level,
        upgrade:
          own && b.complete && b.def.upgrade && b.level < 2
            ? {
                cost: b.def.upgrade.cost,
                progress: b.upgrading === null ? null : b.upgrading / b.def.upgrade.time,
                affordable: me.credits >= b.def.upgrade.cost,
              }
            : null,
        sellValue:
          own && b.complete && b.type !== 'headquarters'
            ? saleValue(c.world, b)
            : null,
      };
    } else {
      const units = sel.filter((e) => e.kind === 'unit');
      const groups = new Map<UnitTypeId, { type: UnitTypeId; name: string; count: number; hp: number }>();
      for (const u of units) {
        if (u.kind !== 'unit') continue;
        const g = groups.get(u.type) ?? { type: u.type, name: u.def.name, count: 0, hp: 0 };
        g.count++;
        g.hp += u.hp / u.maxHp;
        groups.set(u.type, g);
      }
      const one = units.length === 1 && units[0].kind === 'unit' ? units[0] : null;
      selection = {
        kind: 'units',
        own: units.some((u) => u.owner === pid),
        groups: [...groups.values()].map((g) => ({ ...g, hp: g.hp / g.count })),
        single: one
          ? {
              id: one.id,
              name: one.def.name,
              owner: w.players[one.owner].name,
              hp: Math.ceil(one.hp),
              maxHp: one.maxHp,
              order: w.isStunned(one) ? 'Stunned' : w.isSuppressed(one) ? 'Suppressed' : one.escort !== undefined && one.order.type === 'idle' ? 'Escorting the carrier' : orderLabel(one.order, one.flight),
              rank: one.rank,
              cargo: one.def.transport
                ? {
                    count: w.seatsUsed(one),
                    capacity: one.def.transport.capacity,
                    vehicles: !!one.def.transport.vehicles,
                  }
                : null,
              ore: one.haul && one.owner === pid ? Math.round(one.haul.load) : null,
              wing: one.def.wing && one.owner === pid
                ? { ready: wingOf(w, one).filter(jetReady).length, count: wingOf(w, one).length, size: one.def.wing.size, escorts: escortsOf(w, one).length }
                : null,
              deploysTo: one.def.deploysTo && one.owner === pid ? BUILDINGS[one.def.deploysTo].name : null,
              smokeIn:
                one.def.smoke && one.owner === pid
                  ? Math.max(0, Math.ceil((one.smokeReadyTick - w.tick) / TICK_RATE))
                  : null,
              weapon: one.def.weapon
                ? `${one.def.weapon.type} · ${one.def.weapon.volley ? `${one.def.weapon.volley.shots} × ` : ''}${one.def.weapon.damage} dmg${one.def.weapon.splash ? ` · blast ${one.def.weapon.splash}` : ''} · range ${one.def.weapon.range}`
                : 'Unarmed',
              description: one.def.description,
            }
          : null,
      };
    }
  }

  const left = (id: PowerId, p: number) => Math.ceil(((1 - powerCharge(w, p, id)) * powerStats(w.players[p], id).cooldown) / TICK_RATE);
  const groups = c.abilityGroups();
  const aiming = c.commandMode === 'ability' ? c.aimingUnit : null;
  const next = groups.find((g) => g.ready.length && (!ABILITIES[g.type].heal || g.ready.some((u) => wounded(w, u).length)))?.type;
  return {
    abilities: groups.map(({ type, units, ready }) => {
      const def = ABILITIES[type];
      const wait = Math.min(...units.map((u) => abilityWait(w, u)));
      return {
        unit: type,
        name: def.name,
        description: def.description,
        count: units.length,
        ready: ready.length,
        seconds: Math.ceil(wait / TICK_RATE),
        charge: 1 - wait / def.cooldown,
        lasting: units.some((u) => w.buffOf(u)),
        active: aiming === type,
        next: next === type,
      };
    }),
    tree: {
      open: c.treeOpen,
      points: me.commandPoints,
      progress: me.commandEarned >= COMMAND.max ? 1 : Math.min(1, me.commandXp / pointCost(me)),
      powers: powersOf(me.faction).map((id) => ({
        id,
        name: POWERS[id].name,
        description: POWERS[id].description,
        branch: POWERS[id].branch,
        requires: BUILDINGS[POWERS[id].requires].name,
        level: powerLevel(me, id),
        levels: POWERS[id].levels,
        error: learnError(me, id),
      })),
    },
    powers: powersOf(me.faction).filter((id) => powerLevel(me, id) > 0).map((id) => {
      const def = POWERS[id];
      const have = w.hasCompleted(pid, def.requires);
      return {
        id,
        slot: powersOf(me.faction).indexOf(id) + 1,
        level: powerLevel(me, id),
        name: def.name,
        description: def.description,
        charge: powerCharge(w, pid, id),
        seconds: left(id, pid),
        ready: have && powerCharge(w, pid, id) >= 1,
        active: c.commandMode === 'power' && c.aiming === id,
        reason: have ? null : `Requires ${BUILDINGS[def.requires].name}`,
      };
    }),
    superweapons: w.players
      .filter((p) => !p.defeated)
      .flatMap((p) =>
        POWER_IDS.filter((id) => POWERS[id].superweapon && powerLevel(p, id) > 0 && w.hasCompleted(p.id, POWERS[id].requires)).map((id) => ({
          player: p.id,
          name: p.name,
          color: p.color,
          power: POWERS[id].name,
          seconds: left(id, p.id),
        })),
      ),
    credits: Math.floor(me.credits),
    income: Math.round(playerIncome(w, pid) * 60),
    powerProduced: me.powerProduced,
    powerUsed: me.powerUsed,
    time: Math.floor(w.tick / TICK_RATE),
    conditions: { weather: w.weather, dayTime: w.dayTime, phase: w.dayPhase(), daylight: w.daylight(), vision: w.visionMul() },
    mission: w.mission,
    online: !!c.net,
    scripted: w.scripted,
    mapName: w.map.name,
    paused: c.paused,
    speed: c.speed,
    placing: c.placing,
    wall: c.wallStart ? { count: c.wallCount, cost: c.wallCount * BUILDINGS.wall.cost } : null,
    commandMode: c.commandMode,
    damaged: c.damagedBuildings().length,
    selection,
    build,
    production: productionTabs(c),
    army: { units: w.playerUnits(pid).length, buildings: w.playerBuildings(pid).length },
    supply: { used: w.supplyUsed(pid), cap: w.unitCap },
    ctf:
      w.mission === 'ctf'
        ? {
            mine: w.captures.get(me.team) ?? 0,
            enemy: Math.max(0, ...[...w.captures].filter(([t]) => t !== me.team).map(([, v]) => v)),
            target: BALANCE.ctfCaptures,
            ownFlag: ((f) => (!f || f.atHome ? 'home' : f.carrier !== null ? 'taken' : 'dropped'))(
              w.flags.find((f) => f.team === me.team),
            ),
          }
        : null,
    domination:
      w.mission === 'domination'
        ? {
            mine: Math.floor(w.scores.get(me.team) ?? 0),
            enemy: Math.floor(Math.max(0, ...[...w.scores].filter(([t]) => t !== me.team).map(([, v]) => v))),
            target: BALANCE.dominationTarget,
          }
        : null,
    points: { owned: w.points.filter((p) => p.team === me.team).length, total: w.points.length },
    survival: w.survival
      ? {
          wave: w.survival.wave,
          total: w.survival.total,
          nextIn:
            w.survival.wave < w.survival.total
              ? Math.max(0, Math.ceil((w.survival.nextWaveTick - w.tick) / TICK_RATE))
              : null,
          hostiles: w.playerUnits(w.survival.raider).length,
        }
      : null,
    objectives: c.objectives
      ? {
          title: c.objectivesTitle,
          ordered: c.objectives.ordered,
          index: c.objectives.index,
          steps: c.objectives.steps.map((s, i) => ({
            title: s.title,
            hint: s.hint,
            done: c.objectives!.done[i],
            progress: c.objectives!.done[i] ? null : (s.progress?.(w, c.seat) ?? null),
          })),
        }
      : null,
    players: w.players.map((p) => ({
      name: p.name,
      team: p.team,
      color: p.color,
      faction: FACTIONS[p.faction].name,
      defeated: p.defeated,
      isAI: p.isAI,
      raider: p.raider,
      you: p.id === pid,
      id: p.id,
      ally: p.id !== pid && p.team === me.team && !p.defeated && !p.raider,
    })),
  };
}
