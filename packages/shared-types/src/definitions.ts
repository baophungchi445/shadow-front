import type { BuildingTypeId, FactionId, MapId, ResearchId, UnitTypeId } from './ids';

export type ArmorClass = 'infantry' | 'light' | 'heavy' | 'air' | 'building';
export type WeaponType = 'bullet' | 'shell' | 'rocket' | 'artillery' | 'missile';
export type UnitCategory = 'infantry' | 'armored' | 'artillery' | 'air' | 'naval';

export interface WeaponDef {
  type: WeaponType;
  damage: number;
  /** Range in tiles. */
  range: number;
  minRange?: number;
  /** Ticks between shots. */
  cooldown: number;
  /** Projectile speed in tiles per tick. */
  projectileSpeed: number;
  /** v0.30: damage multipliers of this weapon that replace those of its type (see DAMAGE_TABLE). */
  vs?: Partial<Record<ArmorClass, number>>;
  /** Splash radius in tiles (0 = single target). */
  splash?: number;
  canTargetGround: boolean;
  /** v0.30: only missiles and guided rockets of buildings, aircraft, the Mobile SAM and Escort Frigates. */
  canTargetAir: boolean;
  /** Incendiary: targets hit keep burning (damage per second for `seconds`). */
  burn?: { dps: number; seconds: number };
  /** v0.25: units hit neither move nor shoot for a while. */
  stun?: StunDef;
  /** v0.15: can hit submerged submarines, with this damage multiplier against them. */
  antiSub?: number;
  /** v0.15: torpedoes — only ships (naval units) can be hit. */
  navalOnly?: boolean;
  /** v0.29: rocket launchers fire a whole salvo each time: rounds, ticks between them, radius they are spread over. */
  volley?: { shots: number; interval: number; spread: number };
}

export interface StunDef {
  who: 'infantry' | 'mechanical';
  seconds: number;
}

/** Temporary changes to a unit while its ability lasts. */
export interface AbilityBuff {
  /** Multipliers: movement speed, reload speed, damage taken. */
  speed?: number;
  reload?: number;
  taken?: number;
  /** Extra weapon range (tiles). */
  range?: number;
  /** The unit stands still; moving ends the effect. */
  rooted?: boolean;
  /** Invisible to enemies that are not right beside it. */
  cloak?: boolean;
  /** Submarine: not even sonar finds it, but its weapons are locked. */
  silent?: boolean;
}

/** What the AI looks for before using an ability. */
export type AbilityUse =
  | 'fight'
  | 'close'
  | 'hurt'
  | 'escape'
  | 'heal'
  | 'cluster'
  | 'armor'
  | 'infantry'
  | 'mechanical'
  | 'subs'
  | 'scout';

/** v0.25: special ability of a unit type (one each). Times are in ticks, distances in tiles. */
export interface AbilityDef {
  name: string;
  description: string;
  target: 'self' | 'point';
  cooldown: number;
  /** How long `buff` lasts. */
  duration?: number;
  range?: number;
  minRange?: number;
  /** Area shown while aiming, and reached by healing, marking and depth charges. */
  radius?: number;
  /** Only one of the selected units uses it per order. */
  solo?: boolean;
  buff?: AbilityBuff;
  heal?: { who: 'infantry' | 'mechanical'; amount: number };
  /** Shots spread over the area (or along a `line` with this spacing). */
  barrage?: { weapon: WeaponDef; shots: number; interval: number; line?: number; homing?: boolean };
  /** Enemies in the area take more damage. */
  mark?: { ticks: number };
  scan?: { ticks: number };
  smoke?: boolean;
  depth?: { damage: number };
  ai: AbilityUse;
}

export interface UnitDef {
  /** v0.26: flies into its target and blows up with it. Attacks only on orders (or attack-move). */
  kamikaze?: boolean;
  /** Can take over enemy buildings (v0.24). */
  captures?: boolean;
  id: UnitTypeId;
  name: string;
  category: UnitCategory;
  armor: ArmorClass;
  cost: number;
  /** Build time in ticks. */
  buildTime: number;
  hp: number;
  /** Tiles per tick. */
  speed: number;
  /** Vision radius in tiles. */
  vision: number;
  /** Collision radius in tiles. */
  radius: number;
  weapon: WeaponDef | null;
  producedBy: BuildingTypeId;
  requires: BuildingTypeId[];
  hotkey: string;
  description: string;
  /** Only this faction can produce the unit (faction-specific roster). */
  faction?: FactionId;
  /** v0.28: takes the place of this common unit for `faction`. */
  replaces?: UnitTypeId;
  /** Unit whose model / icon is reused for rendering (placeholder art). */
  look?: UnitTypeId;
  /** Unarmed support: heals / repairs nearby friendlies automatically. */
  support?: SupportDef;
  /** Carries infantry (APC, transport helicopter). Capacity is in seats: infantry take 1, vehicles 3 (v0.14). */
  transport?: { capacity: number; /** v0.14: also carries ground vehicles (Landing Craft). */ vehicles?: boolean };
  /** v0.30: aircraft carrier: its own jets do the fighting. `rebuild` = ticks until a lost one is replaced. */
  wing?: { unit: UnitTypeId; size: number; rebuild: number };
  /** v0.30: comes with something else and cannot be bought. */
  notForSale?: boolean;
  /** Can deploy into this building where it stands (Mobile Command Vehicle). */
  deploysTo?: BuildingTypeId;
  /** Carries smoke grenades (ability, see BALANCE.smoke*). */
  smoke?: boolean;
  /** v0.15: sails submerged — hidden from enemies except at sonar / close range or right after firing. */
  submarine?: boolean;
}

export interface SupportDef {
  /** What it can heal: infantry (medic) or vehicles + buildings (engineer). */
  heals: 'infantry' | 'mechanical';
  /** HP restored per second to one target. */
  rate: number;
  /** Range in tiles. */
  range: number;
}

export interface BuildingDef {
  /** v0.26: shoots down missiles aimed within `range`; `reload` ticks per interceptor. */
  interceptor?: { range: number; magazine: number; reload: number };
  /** At most one per commander. */
  unique?: boolean;
  id: BuildingTypeId;
  name: string;
  cost: number;
  buildTime: number;
  hp: number;
  /** Footprint in tiles. */
  w: number;
  h: number;
  /** A long building that turns with its front: `w` is its length towards the front (see `footprint`). */
  turns?: boolean;
  /** Positive = produces power, negative = consumes. */
  power: number;
  vision: number;
  /** Visual height (screen pixels) for the isometric prism placeholder. */
  height: number;
  requires: BuildingTypeId[];
  weapon: WeaponDef | null;
  /** Credits per second while powered (extractor, HQ trickle). */
  income?: number;
  /** Must be placed touching ore tiles. */
  needsOre?: boolean;
  /** v0.13: must be placed on the shore (touching water); produced ships launch into that water. */
  needsWater?: boolean;
  produces?: boolean;
  /** v0.30: its team sees the whole map while it is complete, powered and not stunned. */
  fullVision?: boolean;
  /** Infantry can garrison inside; the weapon only fires while occupied (damage × occupants). */
  garrison?: { capacity: number };
  /** Optional level-2 upgrade. */
  upgrade?: UpgradeDef;
  /** Only this faction can build it. */
  faction?: FactionId;
  /** Heals / repairs every eligible friendly in range (while powered). */
  support?: SupportDef;
  hotkey: string;
  description: string;
}

export interface FactionDef {
  id: FactionId;
  /** v0.28: nations share the special building and technology of this faction. */
  bloc?: FactionId;
  name: string;
  style: string;
  color: number;
  /** Multipliers applied on top of base definitions. */
  modifiers: {
    unitHp: number;
    buildingHp: number;
    speed: number;
    vehicleSpeed: number;
    damage: Partial<Record<'infantry' | 'armored' | 'artillery' | 'air' | 'defense', number>>;
    vision: number;
    airCost: number;
  };
}

export interface ResearchDef {
  id: ResearchId;
  name: string;
  cost: number;
  /** Research time in ticks. */
  time: number;
  description: string;
  /** Only this faction can research it. */
  faction?: FactionId;
}

/** Level-2 upgrade of a building. */
export interface UpgradeDef {
  cost: number;
  /** Ticks. */
  time: number;
  /** Max HP multiplier. */
  hp: number;
  /** Weapon damage multiplier. */
  damage?: number;
  /** Power output multiplier (power plants). */
  power?: number;
}

export type TileKind =
  | 'sand'
  | 'grass'
  | 'road'
  | 'rock'
  | 'water'
  | 'urban'
  | 'ore'
  | 'concrete'
  /** v0.7: walkable snow and impassable forest. */
  | 'snow'
  | 'forest'
  /** v0.12: walkable high ground (vision / range bonus, harder to hit from below). */
  | 'hill';

export interface MapSpawn {
  /** Top-left tile for the Headquarters. */
  tx: number;
  ty: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  description: string;
  width: number;
  height: number;
  /** Row-major tile kinds, length = width * height. */
  tiles: TileKind[];
  /** Credits stored in each ore tile. */
  oreAmount: number;
  spawns: MapSpawn[];
  strategicPoints: { x: number; y: number; name: string }[];
}
