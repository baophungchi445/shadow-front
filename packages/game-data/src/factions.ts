import type { FactionDef, FactionId, NationId } from '@shadow-front/shared-types';

/**
 * MVP factions share the roster and differ by balanced +/- modifiers (master doc §2.2).
 * No faction may be strictly stronger: every bonus is paired with a drawback.
 */
export const FACTIONS: Record<FactionId, FactionDef> = {
  western: {
    id: 'western',
    name: 'Western Alliance',
    style: 'Balanced Warfare',
    color: 0x3d7bd9,
    modifiers: { unitHp: 1.05, buildingHp: 1, speed: 1, vehicleSpeed: 1, damage: {}, vision: 1, airCost: 1 },
  },
  eastern: {
    id: 'eastern',
    name: 'Eastern Legion',
    style: 'Heavy Firepower',
    color: 0xd23c3c,
    modifiers: {
      unitHp: 1,
      buildingHp: 1,
      speed: 1,
      vehicleSpeed: 0.9,
      damage: { armored: 1.15, artillery: 1.15 },
      vision: 1,
      airCost: 1.05,
    },
  },
  pacific: {
    id: 'pacific',
    name: 'Pacific Technology',
    style: 'Advanced Technology',
    color: 0x27b5a8,
    modifiers: {
      unitHp: 0.95,
      buildingHp: 1,
      speed: 1,
      vehicleSpeed: 1,
      damage: {},
      vision: 1.25,
      airCost: 0.9,
    },
  },
  desert: {
    id: 'desert',
    name: 'Desert Corps',
    style: 'Rapid Assault',
    color: 0xe0a030,
    modifiers: {
      unitHp: 0.9,
      buildingHp: 1,
      speed: 1.05,
      vehicleSpeed: 1.2,
      damage: {},
      vision: 1,
      airCost: 1,
    },
  },
  iron: {
    id: 'iron',
    name: 'Iron Republic',
    style: 'Defensive Warfare',
    color: 0x8a8f98,
    modifiers: {
      unitHp: 1,
      buildingHp: 1.3,
      speed: 0.95,
      vehicleSpeed: 0.95,
      damage: { defense: 1.2 },
      vision: 1,
      airCost: 1.05,
    },
  },
  // ---------------------------------------------------------------- v0.28 nations
  usa: {
    id: 'usa',
    bloc: 'western',
    name: 'United States',
    style: 'Air Supremacy',
    color: 0x3f6fc4,
    modifiers: { unitHp: 1, buildingHp: 0.99, speed: 1, vehicleSpeed: 1, damage: { infantry: 1.02 }, vision: 1.05, airCost: 0.92 },
  },
  russia: {
    id: 'russia',
    bloc: 'eastern',
    name: 'Russia',
    style: 'Massed Armor',
    color: 0xc4372f,
    modifiers: { unitHp: 0.98, buildingHp: 0.98, speed: 1, vehicleSpeed: 0.96, damage: { armored: 1.02 }, vision: 0.95, airCost: 1 },
  },
  china: {
    id: 'china',
    bloc: 'pacific',
    name: 'China',
    style: 'Long-range Firepower',
    color: 0xe0b020,
    modifiers: { unitHp: 1, buildingHp: 1, speed: 1, vehicleSpeed: 1, damage: { artillery: 1.02 }, vision: 1, airCost: 1 },
  },
  uk: {
    id: 'uk',
    bloc: 'iron',
    name: 'United Kingdom',
    style: 'Unbreakable Defense',
    color: 0x7a4fb0,
    modifiers: { unitHp: 1.08, buildingHp: 1.12, speed: 1, vehicleSpeed: 1, damage: { infantry: 1.05, armored: 1.05, defense: 1.08 }, vision: 1, airCost: 1.03 },
  },
  france: {
    id: 'france',
    bloc: 'desert',
    name: 'France',
    style: 'Fast Expedition',
    color: 0x35a7d6,
    modifiers: { unitHp: 0.99, buildingHp: 0.97, speed: 1.05, vehicleSpeed: 1.04, damage: {}, vision: 1, airCost: 1.03 },
  },
  vietnam: {
    id: 'vietnam',
    bloc: 'eastern',
    name: 'Vietnam',
    style: 'People\'s War',
    color: 0x2f9e4f,
    modifiers: { unitHp: 1.08, buildingHp: 1.06, speed: 1.06, vehicleSpeed: 1, damage: { infantry: 1.08 }, vision: 1, airCost: 1.05 },
  },
};

export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];
export const NATION_IDS = FACTION_IDS.filter((f) => FACTIONS[f].bloc) as NationId[];
/** Is it a real nation (own flag, buildings, soldiers and weapons)? */
export const isNation = (f: FactionId | undefined): f is NationId => !!f && !!FACTIONS[f]?.bloc;
/** May `faction` use what belongs to `owner`? Nations share the building and technology of their bloc. */
export const sharesWith = (faction: FactionId, owner: FactionId | undefined): boolean =>
  !owner || owner === faction || owner === FACTIONS[faction].bloc;

/** Distinct team colours used when two players pick the same faction. */
export const PLAYER_COLORS = [0x3d7bd9, 0xd23c3c, 0x27b5a8, 0xe0a030, 0x9b59d0, 0x5fbf4a, 0xe06fa8, 0xdddddd];
