import type { ArmorClass, UnitTypeId, Weather, WeaponType } from '@shadow-front/shared-types';

/** Simulation ticks per second. All per-tick values in game-data assume this rate. */
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

/** Damage multiplier: weapon type × armor class. Encodes the unit counter system. */
export const DAMAGE_TABLE: Record<WeaponType, Record<ArmorClass, number>> = {
  bullet: { infantry: 1.0, light: 0.4, heavy: 0.15, air: 0.5, building: 0.2 },
  shell: { infantry: 0.5, light: 1.0, heavy: 1.0, air: 0, building: 0.8 },
  rocket: { infantry: 0.3, light: 1.2, heavy: 1.4, air: 0.8, building: 0.9 },
  artillery: { infantry: 1.2, light: 0.9, heavy: 0.7, air: 0, building: 1.2 },
  missile: { infantry: 0.2, light: 0.6, heavy: 0.6, air: 1.8, building: 0.2 },
};

export const BALANCE = {
  /** Ticks a bomber stands at an airfield to take on fuel and bombs. */
  bomberRearm: 200,
  /** Ticks to repair a jet from nothing to full at an airfield or on a carrier, and the share of HP at which it breaks off and flies home. */
  jetRepair: 300,
  jetRetreat: 0.3,
  /** Production/construction speed multiplier while power is insufficient. */
  lowPowerSpeed: 0.5,
  /** Defense fire-rate multiplier while power is insufficient. */
  lowPowerFireRate: 0.5,
  /** Tiles around own buildings that count as the base: new buildings go up there even with the enemy next door. */
  buildRadius: 8,
  /** Away from the base, new buildings keep this many tiles from the enemy's. */
  enemyGap: 12,
  /** Ore extraction radius (tiles) around a Resource Extractor centre. */
  extractorRadius: 5,
  /** v0.30: share of its normal income an extractor keeps once the ore in reach is used up. */
  deepMining: 0.4,
  /** v0.30: every further finished producer of the same type makes all of them this much faster, counting up to `producerMax`. */
  producerBonus: 0.3,
  producerMax: 5,
  /** v0.30: the same for the income of extractors; the extra credits use up no ore. */
  extractorBonus: 0.15,
  /** v0.30: share of a truck's load that goes to whoever destroys it. */
  truckLoot: 0.5,
  /** v0.30: kamikaze drones dive by themselves on enemies this close, and speed up over the last tiles. */
  kamikazeRadius: 6,
  diveDistance: 4,
  diveSpeed: 1.6,
  /** v0.30: anti-air vehicles stay this far behind when their group attacks something on the ground. */
  escortDistance: 7,
  /** Max items per production queue. */
  maxQueue: 20,
  /** Ticks between fog-of-war recomputation. */
  fogInterval: 5,
  /** Distance a unit may chase from its anchor before returning (aggressive stance). */
  chaseLeash: 10,
  /** v0.30: idle units this close to a friend under fire go after the attacker, up to `helpLeash` from their post. */
  helpRadius: 12,
  helpLeash: 22,
  /** Ticks a call for help lasts after the last hit. */
  helpTicks: 200,
  /** v0.30: bridges; a repair from zero takes hp / rate ticks and costs this many credits. */
  bridgeHp: 1500,
  bridgeRepairRate: 5,
  bridgeRepairCost: 500,
  /** v0.30: after destroying the target it was ordered to attack, a unit goes on to other enemies in sight this close. */
  huntRadius: 16,
  defaultStartingCredits: 5000,
  /** Refund ratio when cancelling a building under construction. */
  buildingCancelRefund: 1,
  /** Strategic control points. */
  pointRadius: 3,
  /** Ticks for one ground unit to capture a neutral point (more units capture faster, up to 3×). */
  pointCaptureTicks: 240,
  /** Credits per second per owned point. */
  pointIncome: 6,
  /** Vision radius granted around an owned point. */
  pointVision: 7,
  /** Repair: full 0 → max HP repair takes this many ticks… */
  repairTicks: 500,
  /** …and costs this fraction of the building's price. */
  repairCostRatio: 0.5,
  /** Capture the Flag: pick-up / capture radius (tiles) and captures needed to win. */
  flagRadius: 1.2,
  ctfCaptures: 3,
  /** Flag carriers move at this fraction of their speed (gives defenders time to intercept). */
  flagCarrierSpeed: 0.6,
  /** Domination: score per owned point per second, and the score that wins. */
  dominationRate: 1,
  dominationTarget: 1500,
  /** Selling returns this fraction of the price, scaled by remaining HP. */
  sellRefund: 0.5,
  /** Veterancy: XP needed for ranks 1..3, as multiples of the unit's own cost. XP = cost of what it destroyed. */
  veterancyThresholds: [1, 2.5, 5],
  /** Per rank: +damage and +max HP. */
  veterancyDamage: 0.1,
  veterancyHp: 0.1,
  /** Heroic (rank 3) units regenerate this fraction of max HP per second. */
  heroicRegen: 0.01,
  /** Suppression: infantry hit by bullets / artillery gain suppression = damage taken (capped); above the
   *  threshold they move and fire slower. It decays every tick. */
  suppressionThreshold: 40,
  suppressionMax: 120,
  suppressionDecay: 0.6,
  suppressedSpeed: 0.55,
  suppressedFireRate: 0.6,
  /** Smoke grenades: throw range, cloud radius and lifetime, per-unit cooldown (ticks). Units inside a cloud are
   *  hidden from enemies that are not within `smokeSpotRange` of them. */
  smokeRange: 7,
  smokeRadius: 2.5,
  smokeTicks: 400,
  smokeCooldown: 600,
  smokeSpotRange: 2,
  /** Critical hits: base chance, extra chance per veterancy rank, damage multiplier. */
  critChance: 0.08,
  critPerRank: 0.03,
  critMultiplier: 1.5,
  /** Ballistic artillery (v0.11): arc peak = distance × apexRatio (tiles); gunners lead moving targets by their
   *  current velocity over the flight time; landing scatter grows with distance. */
  ballisticApexRatio: 0.35,
  artilleryScatterBase: 0.35,
  artilleryScatterPerTile: 0.025,
  /** Force fire at the ground: scatter (tiles) of direct-fire weapons. */
  forceFireScatter: 0.3,
  /** v0.24: ticks an engineer works on an enemy building before it changes hands; a Headquarters must first be
   *  worn down to this share of its health. */
  captureTicks: 60,
  captureHqHealth: 0.5,
  /** High ground (v0.12): ground units / buildings standing on a hill tile see further and shoot further; direct
   *  fire from below at a target on a hill misses this often (artillery and aircraft are unaffected). */
  hillVision: 2,
  hillRange: 1,
  hillMissChance: 0.25,
  /** v0.13: a Naval Yard needs at least this many water tiles along its edges. */
  shoreWaterTiles: 2,
  /** v0.14: seats a vehicle takes in a Landing Craft (infantry take 1). */
  vehicleSeats: 3,
  /** v0.14: a ship unloads only when open ground lies within this many tiles. */
  beachReach: 2.5,
  /** v0.15 submarines: hidden from enemies unless one of their sub hunters (weapon with `antiSub`) is within
   *  `sonarRange`, anything else of theirs within `subSpotRange`, or it fired in the last `subRevealTicks`. */
  sonarRange: 7,
  /** v0.15: water bodies at least this large count as open sea (AI navy, map editor harbour check). */
  navalSeaMin: 300,
  subSpotRange: 2,
  subRevealTicks: 40,
  /** Destructible terrain (v0.12): hit points of forest / city tiles against splash weapons (× the weapon's damage
   *  multiplier against buildings). */
  forestHp: 260,
  urbanHp: 700,
} as const;

/** Per-unit-type upgrade (v0.11), bought at the producing building: every unit of that type, existing and future,
 *  gains max HP and damage. Cost = unit cost × costRatio (rounded to 50, at least minCost). */
export const UNIT_UPGRADE = {
  hp: 1.2,
  damage: 1.15,
  /** Ticks. */
  time: 500,
  costRatio: 1.5,
  minCost: 300,
} as const;

/** v0.30 ore trucks: credits per trip, and waiting times in ticks. */
export const HAUL = {
  capacity: 600,
  /** The truck leaves with this much, or with less after `patience`. */
  minLoad: 150,
  patience: 160,
  loading: 16,
  unloading: 16,
  /** An extractor stops when this much waits for a truck. */
  stock: 900,
  /** A destroyed truck is replaced after this time. */
  replace: 600,
  tries: 6,
} as const;

/** Population cost of each unit (population cap). Heavier units take more room. */
export const UNIT_SUPPLY: Record<UnitTypeId, number> = {
  rifleman: 1,
  'at-soldier': 1,
  'recon-drone': 1,
  'recon-vehicle': 2,
  apc: 2,
  'main-battle-tank': 3,
  'mobile-artillery': 3,
  'attack-helicopter': 3,
  'heavy-tank': 4,
  sniper: 1,
  medic: 1,
  engineer: 1,
  ranger: 1,
  'rocket-launcher': 3,
  gunship: 3,
  'light-tank': 2,
  ifv: 3,
  'transport-helicopter': 3,
  'fighter-jet': 3,
  bomber: 4,
  mcv: 4,
  'missile-system': 4,
  'sam-vehicle': 3,
  'escort-frigate': 3,
  'aircraft-carrier': 6,
  'carrier-jet': 0,
  'ore-truck': 0,
  'patrol-boat': 2,
  destroyer: 4,
  'landing-craft': 2,
  submarine: 3,
  'kamikaze-drone': 1,
  'm1a2-abrams': 3, 'f22-raptor': 3, 'ah64-apache': 3, 'b2-spirit': 5, 'navy-seal': 1,
  't90m-proryv': 3, 'su57-felon': 3, 'ka52-alligator': 3, 'tos1a-solntsepyok': 3, spetsnaz: 1,
  'type-99a': 3, 'j20-dragon': 3, 'z10-thunderbolt': 3, 'phl16-mlrs': 3, 'sea-dragon': 1,
  'challenger-3': 3, 'eurofighter-typhoon': 3, 'aw159-wildcat': 3, ajax: 2, 'sas-trooper': 1,
  'leclerc-xlr': 3, 'rafale-f4': 3, 'tiger-had': 3, 'caesar-howitzer': 3, legionnaire: 1,
  t54m3: 2, su30mk2v: 3, 'mi24-hind': 3, 'bm21-grad': 3, 'dac-cong': 1,
};

/** Population cap options offered in match setup (0 = unlimited) and the default. */
export const UNIT_CAP_OPTIONS = [100, 150, 200, 0] as const;
export const DEFAULT_UNIT_CAP = 150;

/** Weather effects (v0.11): vision multiplier for everyone, speed multipliers for ground vehicles / infantry.
 *  Aircraft are not slowed. */
export const WEATHER: Record<Weather, { vision: number; vehicleSpeed: number; infantrySpeed: number }> = {
  clear: { vision: 1, vehicleSpeed: 1, infantrySpeed: 1 },
  rain: { vision: 0.85, vehicleSpeed: 0.85, infantrySpeed: 1 },
  sandstorm: { vision: 0.65, vehicleSpeed: 0.95, infantrySpeed: 0.9 },
  snow: { vision: 0.9, vehicleSpeed: 0.9, infantrySpeed: 0.85 },
};

export const WEATHER_IDS = Object.keys(WEATHER) as Weather[];

/** Day / night: vision at full night, and the cycle (ticks): day, dusk, night, dawn. */
export const DAY_NIGHT = {
  nightVision: 0.7,
  dayTicks: 20 * 60 * 5,
  duskTicks: 20 * 30,
  nightTicks: 20 * 60 * 2,
  dawnTicks: 20 * 30,
  /** Vision radius never drops below this (tiles). */
  minVision: 2.5,
} as const;
