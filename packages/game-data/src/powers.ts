import type { BuildingTypeId, FactionId, NationId, PowerId, StrikePowerId, UnitTypeId, WeaponDef } from '@shadow-front/shared-types';

/** What a power can do at one level of the command tree. */
export interface PowerLevel {
  /** Command points this level costs (0 = every commander starts with it). */
  cost: number;
  /** What the level brings. */
  note: string;
  /** Ticks to charge from empty. */
  cooldown: number;
  /** Radius shown while aiming (tiles). */
  radius: number;
  /** Bombs, missiles, warheads or drones. */
  count?: number;
  /** Damage multiplier of the strike weapon. */
  damage?: number;
  /** Recon Scan: how long the area stays in sight, and whether the enemies found are painted. */
  ticks?: number;
  marks?: boolean;
  /** Troops dropped by parachute. */
  troops?: UnitTypeId[];
}

/** Commander powers: free of charge, aimed at the map, recharged over time while their building stands. */
export interface PowerDef {
  id: PowerId;
  name: string;
  /** A completed building of this type charges the power. */
  requires: BuildingTypeId;
  /** Ticks between the order and the first impact (0 = immediate). */
  delay: number;
  /** Charging pauses while the base is short of power. */
  needsPower: boolean;
  /** Can be aimed at places the team has never seen. */
  anywhere?: boolean;
  /** The launch is announced to everyone, and so is the countdown. */
  superweapon?: boolean;
  description: string;
  /** v0.30: signature weapon that only this nation has. */
  nation?: NationId;
  /** How a strike arrives (for the renderers and the landing of troops). */
  style?: 'bombs' | 'cruise' | 'ballistic' | 'rockets' | 'troops' | 'tunnel';
  /** Command tree (v0.26): branch, and the power (at this level) that has to be learned first. */
  branch: 'recon' | 'air' | 'strategic' | 'nation';
  after?: { power: PowerId; level: number };
  levels: [PowerLevel, PowerLevel, PowerLevel];
}

const S = 20;

export const POWERS: Record<PowerId, PowerDef> = {
  'recon-scan': {
    id: 'recon-scan',
    name: 'Recon Scan',
    requires: 'war-factory',
    delay: 0,
    needsPower: true,
    anywhere: true,
    description: 'Reveals an area anywhere on the map for a while.',
    branch: 'recon',
    levels: [
      { cost: 0, note: '12 seconds, radius 8', cooldown: 75 * S, radius: 8, ticks: 12 * S },
      { cost: 1, note: '20 seconds, radius 11', cooldown: 65 * S, radius: 11, ticks: 20 * S },
      { cost: 1, note: 'Also paints every enemy found: +30% damage', cooldown: 60 * S, radius: 12, ticks: 20 * S, marks: true },
    ],
  },
  airstrike: {
    id: 'airstrike',
    name: 'Airstrike',
    requires: 'airfield',
    delay: 3 * S,
    needsPower: false,
    style: 'bombs',
    description: 'Three bombers drop a carpet of bombs on an explored area.',
    branch: 'air',
    levels: [
      { cost: 0, note: '9 bombs', cooldown: 150 * S, radius: 3.5, count: 9 },
      { cost: 1, note: '13 bombs', cooldown: 140 * S, radius: 4.8, count: 13 },
      { cost: 2, note: '15 bombs, +25% damage', cooldown: 120 * S, radius: 5.5, count: 15, damage: 1.25 },
    ],
  },
  'missile-strike': {
    id: 'missile-strike',
    name: 'Ballistic Missile',
    style: 'ballistic',
    requires: 'missile-silo',
    delay: 6 * S,
    needsPower: true,
    superweapon: true,
    description: 'Superweapon: a huge blast on an explored area. Everyone is warned of the launch.',
    branch: 'strategic',
    levels: [
      { cost: 0, note: 'Every 6 minutes', cooldown: 360 * S, radius: 5 },
      { cost: 1, note: 'Every 5 minutes', cooldown: 300 * S, radius: 5 },
      { cost: 2, note: 'Every 5 minutes, +30% damage', cooldown: 300 * S, radius: 5, damage: 1.3 },
    ],
  },
  paradrop: {
    id: 'paradrop',
    name: 'Paradrop',
    style: 'troops',
    requires: 'airfield',
    delay: 5 * S,
    needsPower: false,
    description: 'A transport plane drops troops by parachute on an explored area. Counts toward the unit limit.',
    branch: 'air',
    after: { power: 'airstrike', level: 1 },
    levels: [
      { cost: 1, note: '5 riflemen, 2 AT soldiers', cooldown: 180 * S, radius: 3, troops: squad(5, 2, 0) },
      { cost: 1, note: '6 riflemen, 3 AT soldiers, 1 medic', cooldown: 170 * S, radius: 3, troops: squad(6, 3, 1) },
      {
        cost: 2,
        note: 'Also drops 2 armored recon vehicles',
        cooldown: 160 * S,
        radius: 3.5,
        troops: [...squad(6, 4, 1), 'recon-vehicle', 'recon-vehicle'],
      },
    ],
  },
  'drone-swarm': {
    id: 'drone-swarm',
    name: 'Drone Swarm',
    requires: 'war-factory',
    delay: 0,
    needsPower: false,
    description: 'Launches kamikaze drones that fly to an explored area and dive on the enemies there. Air defenses can shoot them down.',
    branch: 'recon',
    after: { power: 'recon-scan', level: 1 },
    levels: [
      { cost: 1, note: '5 drones', cooldown: 150 * S, radius: 5, count: 5 },
      { cost: 1, note: '8 drones', cooldown: 150 * S, radius: 5, count: 8 },
      { cost: 2, note: '12 drones', cooldown: 140 * S, radius: 6, count: 12 },
    ],
  },
  'cruise-missile': {
    id: 'cruise-missile',
    name: 'Cruise Missile',
    style: 'cruise',
    requires: 'research-center',
    delay: 5 * S,
    needsPower: true,
    description: 'Flies low over the ground and hits one spot in an explored area very precisely.',
    branch: 'strategic',
    levels: [
      { cost: 1, note: '1 missile', cooldown: 150 * S, radius: 1.8, count: 1 },
      { cost: 1, note: '2 missiles', cooldown: 150 * S, radius: 1.8, count: 2 },
      { cost: 2, note: '3 missiles', cooldown: 140 * S, radius: 1.8, count: 3 },
    ],
  },
  icbm: {
    id: 'icbm',
    name: 'ICBM',
    style: 'ballistic',
    requires: 'missile-silo',
    delay: 12 * S,
    needsPower: true,
    anywhere: true,
    superweapon: true,
    description:
      'Superweapon: an intercontinental missile whose warheads separate over the target. Reaches any place on the map, seen or not.',
    branch: 'strategic',
    after: { power: 'cruise-missile', level: 2 },
    levels: [
      { cost: 2, note: '3 warheads', cooldown: 540 * S, radius: 7, count: 3 },
      { cost: 2, note: '4 warheads', cooldown: 540 * S, radius: 7.5, count: 4 },
      { cost: 3, note: '6 warheads', cooldown: 480 * S, radius: 8, count: 6 },
    ],
  },
  // ---------------------------------------------------------- signature weapons of the nations (v0.30)
  'tomahawk-salvo': {
    id: 'tomahawk-salvo',
    name: 'Tomahawk Salvo',
    nation: 'usa',
    style: 'cruise',
    requires: 'research-center',
    delay: 5 * S,
    needsPower: true,
    description: 'USA. A salvo of cruise missiles, each at its own spot in an explored area. Missile defenses can stop them one by one.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '5 missiles', cooldown: 240 * S, radius: 4.5, count: 5 },
      { cost: 1, note: '7 missiles', cooldown: 230 * S, radius: 5, count: 7 },
      { cost: 2, note: '9 missiles', cooldown: 210 * S, radius: 5.5, count: 9 },
    ],
  },
  'thermobaric-barrage': {
    id: 'thermobaric-barrage',
    name: 'Thermobaric Barrage',
    nation: 'russia',
    style: 'rockets',
    requires: 'research-center',
    delay: 4 * S,
    needsPower: false,
    description: 'Russia. Dozens of fire rockets burn down an explored area; whatever they hit keeps burning.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '18 rockets', cooldown: 240 * S, radius: 5, count: 18 },
      { cost: 1, note: '24 rockets', cooldown: 230 * S, radius: 5.5, count: 24 },
      { cost: 2, note: '32 rockets', cooldown: 210 * S, radius: 6, count: 32 },
    ],
  },
  'hypersonic-missile': {
    id: 'hypersonic-missile',
    name: 'Hypersonic Missile',
    nation: 'china',
    style: 'ballistic',
    requires: 'research-center',
    delay: 2.5 * S,
    needsPower: true,
    description: 'China. Strikes an explored area within seconds, too fast for any missile defense.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '1 missile', cooldown: 240 * S, radius: 2.8, count: 1 },
      { cost: 1, note: '1 missile, +35% damage', cooldown: 220 * S, radius: 2.8, count: 1, damage: 1.35 },
      { cost: 2, note: '2 missiles, +35% damage', cooldown: 220 * S, radius: 2.8, count: 2, damage: 1.35 },
    ],
  },
  'sas-raid': {
    id: 'sas-raid',
    name: 'SAS Raid',
    nation: 'uk',
    style: 'troops',
    requires: 'research-center',
    delay: 3.5 * S,
    needsPower: false,
    description: 'United Kingdom. SAS troopers parachute into an explored area under cover of smoke, already veterans. Counts toward the unit limit.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '7 SAS troopers', cooldown: 195 * S, radius: 3, troops: Array<UnitTypeId>(7).fill('sas-trooper') },
      { cost: 1, note: '10 SAS troopers, 1 medic', cooldown: 185 * S, radius: 3, troops: [...Array<UnitTypeId>(10).fill('sas-trooper'), 'medic'] },
      { cost: 2, note: '13 SAS troopers, 1 medic', cooldown: 170 * S, radius: 3.5, troops: [...Array<UnitTypeId>(13).fill('sas-trooper'), 'medic'] },
    ],
  },
  'guided-bombs': {
    id: 'guided-bombs',
    name: 'Rafale Precision Strike',
    nation: 'france',
    style: 'bombs',
    requires: 'research-center',
    delay: 3.5 * S,
    needsPower: false,
    description: 'France. Two Rafales release guided bombs: each one picks an enemy in the area, the most valuable first, and follows it.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '6 guided bombs', cooldown: 240 * S, radius: 6, count: 6 },
      { cost: 1, note: '8 guided bombs', cooldown: 230 * S, radius: 6.5, count: 8 },
      { cost: 2, note: '11 guided bombs', cooldown: 210 * S, radius: 7, count: 11 },
    ],
  },
  'tunnel-ambush': {
    id: 'tunnel-ambush',
    name: 'Tunnel Ambush',
    nation: 'vietnam',
    style: 'tunnel',
    requires: 'research-center',
    delay: 2 * S,
    needsPower: false,
    description: 'Vietnam. Dac Cong commandos climb out of hidden tunnels anywhere in an explored area, under cover of smoke. The enemy gets no warning. Counts toward the unit limit.',
    branch: 'nation',
    levels: [
      { cost: 0, note: '6 commandos, 2 AT soldiers', cooldown: 240 * S, radius: 3, troops: ambush(6, 2) },
      { cost: 1, note: '8 commandos, 3 AT soldiers', cooldown: 230 * S, radius: 3, troops: ambush(8, 3) },
      { cost: 2, note: '10 commandos, 5 AT soldiers', cooldown: 210 * S, radius: 3.5, troops: ambush(10, 5) },
    ],
  },
};

function squad(rifles: number, rockets: number, medics: number): UnitTypeId[] {
  return [
    ...Array<UnitTypeId>(rifles).fill('rifleman'),
    ...Array<UnitTypeId>(rockets).fill('at-soldier'),
    ...Array<UnitTypeId>(medics).fill('medic'),
  ];
}

function ambush(commandos: number, rockets: number): UnitTypeId[] {
  return [...Array<UnitTypeId>(commandos).fill('dac-cong'), ...Array<UnitTypeId>(rockets).fill('at-soldier')];
}

export const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** Powers a faction can have, in the order of their keys (F1 …): the common ones, then the nation's own. */
export const powersOf = (faction: FactionId): PowerId[] => POWER_IDS.filter((id) => !POWERS[id].nation || POWERS[id].nation === faction);

/** Highest level of every power. */
export const POWER_MAX = 3;

/** Level a commander starts with: 1 for the powers that cost nothing. */
export const startLevel = (id: PowerId): number => (POWERS[id].levels[0].cost ? 0 : 1);

/**
 * Command points (v0.26): experience is the price of what a commander destroys (buildings count half) plus a trickle over
 * time; the n-th point takes `base + step · (n − 1)` more.
 */
export const COMMAND = { base: 1200, step: 350, perSecond: 5, max: 18 } as const;

/** Airstrike: spacing of the bombs along the flight line (tiles), interval (ticks) and scatter. */
export const AIRSTRIKE = { spacing: 0.8, interval: 3, scatter: 0.6 } as const;

/** Drones of a swarm: the unit, how long its fuel lasts (ticks), and the gap between launches. */
export const SWARM = { unit: 'kamikaze-drone', fuel: 45 * S, interval: 6 } as const satisfies {
  unit: UnitTypeId;
  fuel: number;
  interval: number;
};

/** Ticks before impact at which a Missile Defense Battery meets an incoming missile. */
export const INTERCEPT_TICKS = 16;

const GROUND = { range: 0, cooldown: 0, projectileSpeed: 1, canTargetGround: true, canTargetAir: false } as const;

/** Weapons of the powers that blow something up. */
export const STRIKE_WEAPONS: Record<Exclude<StrikePowerId, 'paradrop' | 'sas-raid' | 'tunnel-ambush'>, WeaponDef> = {
  airstrike: { type: 'artillery', damage: 150, splash: 1.7, ...GROUND },
  'missile-strike': { type: 'artillery', damage: 2400, splash: 5, ...GROUND },
  'cruise-missile': { type: 'artillery', damage: 900, splash: 1.8, ...GROUND },
  icbm: { type: 'artillery', damage: 1500, splash: 4, ...GROUND },
  'tomahawk-salvo': { type: 'artillery', damage: 420, splash: 1.7, ...GROUND },
  'thermobaric-barrage': { type: 'artillery', damage: 72, splash: 1.8, burn: { dps: 14, seconds: 6 }, ...GROUND },
  'hypersonic-missile': { type: 'artillery', damage: 1200, splash: 2.8, ...GROUND },
  'guided-bombs': { type: 'artillery', damage: 410, splash: 0.9, ...GROUND },
};

/** Interceptors needed to stop one incoming missile or warhead (bombs and paratroopers cannot be intercepted). */
export const INTERCEPT_COST: Partial<Record<PowerId, number>> = { 'cruise-missile': 1, 'missile-strike': 2, icbm: 1, 'tomahawk-salvo': 1 };
