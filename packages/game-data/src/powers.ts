import type { BuildingTypeId, PowerId, WeaponDef } from '@shadow-front/shared-types';

/** Commander powers: free of charge, aimed at the map, recharged over time while their building stands. */
export interface PowerDef {
  id: PowerId;
  name: string;
  /** A completed building of this type unlocks (and charges) the power. */
  requires: BuildingTypeId;
  /** Ticks to charge from empty. */
  cooldown: number;
  /** Ticks between the order and the first impact (0 = immediate). */
  delay: number;
  /** Radius shown while aiming (tiles). */
  radius: number;
  /** Charging pauses while the base is short of power. */
  needsPower: boolean;
  description: string;
}

export const POWERS: Record<PowerId, PowerDef> = {
  'recon-scan': {
    id: 'recon-scan',
    name: 'Recon Scan',
    requires: 'radar-station',
    cooldown: 20 * 75,
    delay: 0,
    radius: 8,
    needsPower: true,
    description: 'Reveals an area anywhere on the map for 12 seconds.',
  },
  airstrike: {
    id: 'airstrike',
    name: 'Airstrike',
    requires: 'airfield',
    cooldown: 20 * 150,
    delay: 20 * 3,
    radius: 3.5,
    needsPower: false,
    description: 'Three bombers drop a carpet of bombs on an explored area.',
  },
  'missile-strike': {
    id: 'missile-strike',
    name: 'Ballistic Missile',
    requires: 'missile-silo',
    cooldown: 20 * 360,
    delay: 20 * 6,
    radius: 5,
    needsPower: true,
    description: 'Superweapon: a huge blast on an explored area. Everyone is warned of the launch.',
  },
};

export const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** How long a Recon Scan keeps the area in sight (ticks). */
export const SCAN_TICKS = 20 * 12;

/** Airstrike: bombs dropped along the flight line, their spacing (tiles) and interval (ticks). */
export const AIRSTRIKE = { bombs: 9, spacing: 0.8, interval: 3, scatter: 0.6 } as const;

const GROUND = { range: 0, cooldown: 0, projectileSpeed: 1, canTargetGround: true, canTargetAir: false } as const;

export const STRIKE_WEAPONS: Record<Exclude<PowerId, 'recon-scan'>, WeaponDef> = {
  airstrike: { type: 'artillery', damage: 150, splash: 1.7, ...GROUND },
  'missile-strike': { type: 'artillery', damage: 2400, splash: 5, ...GROUND },
};
