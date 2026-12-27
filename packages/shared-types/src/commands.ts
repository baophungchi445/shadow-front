import type { AiTactic, BuildingTypeId, EntityId, PlayerId, PowerId, ResearchId, TeamId, UnitTypeId } from './ids';
import type { TileKind, WeaponType } from './definitions';

/** Group move formation. `spread` = loose blob (default); the others keep shape and move at the slowest unit's speed. */
export type Formation = 'spread' | 'line' | 'column' | 'wedge';

export type Command =
  | {
      type: 'move';
      player: PlayerId;
      units: EntityId[];
      x: number;
      y: number;
      attackMove?: boolean;
      formation?: Formation;
    }
  | { type: 'attack'; player: PlayerId; units: EntityId[]; target: EntityId }
  /** Force fire: keep shooting at the spot (x, y) until another order is given. */
  | { type: 'attackGround'; player: PlayerId; units: EntityId[]; x: number; y: number }
  | { type: 'stop'; player: PlayerId; units: EntityId[] }
  | { type: 'hold'; player: PlayerId; units: EntityId[] }
  | { type: 'retreat'; player: PlayerId; units: EntityId[] }
  /** `facing` (v0.12): side of the front (exit / rally side): 0 = +y, 1 = +x, 2 = −y, 3 = −x; default 0. */
  | { type: 'build'; player: PlayerId; building: BuildingTypeId; tx: number; ty: number; facing?: number }
  /** `wait` (v0.30): without enough credits the unit is queued unpaid and paid for bit by bit while it is built; the work stops while there is no money. */
  | { type: 'produce'; player: PlayerId; producer: EntityId; unit: UnitTypeId; wait?: boolean }
  /** Takes the last queued unit out, or the last one of type `unit` (v0.30); refunded in full. */
  | { type: 'cancel'; player: PlayerId; producer: EntityId; unit?: UnitTypeId }
  | { type: 'cancelBuild'; player: PlayerId; building: EntityId }
  | { type: 'rally'; player: PlayerId; producer: EntityId; x: number; y: number }
  | { type: 'research'; player: PlayerId; building: EntityId; research: ResearchId }
  | { type: 'cancelResearch'; player: PlayerId; building: EntityId }
  | { type: 'repair'; player: PlayerId; building: EntityId; on: boolean }
  /** v0.30: have a damaged or destroyed bridge repaired for credits (`on: false` stops). */
  | { type: 'repairBridge'; player: PlayerId; bridge: number; on: boolean }
  /** Attack-move back and forth between each unit's current position and (x, y). */
  | { type: 'patrol'; player: PlayerId; units: EntityId[]; x: number; y: number }
  /** Infantry board a friendly transport or garrison a bunker. */
  | { type: 'load'; player: PlayerId; units: EntityId[]; carrier: EntityId }
  /** v0.30: warships sail with an aircraft carrier and protect it. */
  | { type: 'escort'; player: PlayerId; units: EntityId[]; carrier: EntityId }
  /** Everyone inside the carrier gets out next to it. */
  | { type: 'unload'; player: PlayerId; carrier: EntityId }
  /** Send credits to a teammate. */
  | { type: 'transfer'; player: PlayerId; to: PlayerId; amount: number }
  /** Start the level-2 upgrade of a building. */
  | { type: 'upgrade'; player: PlayerId; building: EntityId }
  /** Upgrade every unit of `unit` (produced by this building): +HP, +damage. */
  | { type: 'upgradeUnit'; player: PlayerId; building: EntityId; unit: UnitTypeId }
  | { type: 'cancelUnitUpgrade'; player: PlayerId; building: EntityId }
  /** Sell a completed building (not the HQ) for part of its price. */
  | { type: 'sell'; player: PlayerId; building: EntityId }
  /** Turn a deployable vehicle (Mobile Command Vehicle) into its building where it stands. */
  | { type: 'deploy'; player: PlayerId; unit: EntityId }
  /** The nearest ready grenadier among `units` throws a smoke grenade at (x, y). */
  | { type: 'smoke'; player: PlayerId; units: EntityId[]; x: number; y: number }
  /** Engineers take over an enemy building (they are used up). */
  | { type: 'capture'; player: PlayerId; units: EntityId[]; target: EntityId }
  /** v0.25: units of one type use their special ability (at (x, y) / on `target` when it is aimed). */
  | { type: 'ability'; player: PlayerId; units: EntityId[]; x?: number; y?: number; target?: EntityId }
  /** Commander power aimed at (x, y). */
  | { type: 'power'; player: PlayerId; power: PowerId; x: number; y: number }
  /** v0.26: spend command points on the next level of a power. */
  | { type: 'learn'; player: PlayerId; power: PowerId };

export type CommandResult = { ok: true } | { ok: false; reason: string };

export type GameEvent =
  | { type: 'shot'; from: EntityId; x: number; y: number; tx: number; ty: number; weapon: WeaponType }
  | { type: 'hit'; x: number; y: number; weapon: WeaponType; splash: number }
  | { type: 'destroyed'; id: EntityId; x: number; y: number; kind: 'unit' | 'building'; big: boolean }
  | { type: 'built'; id: EntityId; player: PlayerId }
  | { type: 'produced'; id: EntityId; player: PlayerId }
  /** v0.30: the ore in reach of an extractor is used up; it goes on at a lower rate. */
  | { type: 'oreDry'; id: EntityId; player: PlayerId }
  /** v0.30: a truck has unloaded, or `player` has shot a loaded one. */
  | { type: 'oreDelivered'; player: PlayerId; x: number; y: number; amount: number; looted?: boolean }
  | { type: 'underAttack'; player: PlayerId; x: number; y: number; building: boolean }
  | { type: 'playerDefeated'; player: PlayerId }
  | { type: 'gameOver'; winningTeam: number }
  | { type: 'pointCaptured'; point: number; team: TeamId; previousTeam: TeamId | null }
  | { type: 'pointNeutralized'; point: number; previousTeam: TeamId }
  | { type: 'researchComplete'; player: PlayerId; research: ResearchId }
  /** A unit gained a veterancy rank (1 Veteran, 2 Elite, 3 Heroic). */
  | { type: 'promoted'; id: EntityId; player: PlayerId; rank: number }
  | { type: 'sold'; id: EntityId; player: PlayerId; refund: number; x: number; y: number }
  | { type: 'boarded'; id: EntityId; carrier: EntityId; player: PlayerId }
  | { type: 'upgraded'; id: EntityId; player: PlayerId }
  /** A unit-type upgrade finished. */
  | { type: 'unitUpgraded'; player: PlayerId; unit: UnitTypeId }
  | { type: 'creditsSent'; from: PlayerId; to: PlayerId; amount: number }
  /** Capture the Flag (`team` = owner of the flag). */
  | { type: 'flagTaken'; team: TeamId; by: TeamId; x: number; y: number }
  | { type: 'flagDropped'; team: TeamId; x: number; y: number }
  | { type: 'flagReturned'; team: TeamId }
  | { type: 'flagCaptured'; team: TeamId; flagTeam: TeamId }
  | { type: 'unloaded'; carrier: EntityId; player: PlayerId; count: number }
  /** A smoke screen appeared. */
  | { type: 'smoke'; x: number; y: number; player: PlayerId }
  /** Destructible terrain (v0.12): a forest / city tile was destroyed and is now `kind`. */
  | { type: 'terrainDestroyed'; tx: number; ty: number; was: TileKind; kind: TileKind }
  /** v0.30: a bridge collapsed (`down`) or can be crossed again. */
  | { type: 'bridge'; id: number; x: number; y: number; down: boolean }
  /** A critical hit. */
  | { type: 'crit'; x: number; y: number }
  /** A Mobile Command Vehicle became building `building`. */
  | { type: 'deployed'; unit: EntityId; building: EntityId; player: PlayerId; x: number; y: number }
  /** Survival: a wave will arrive at (x, y) in `inTicks` ticks. */
  | { type: 'waveIncoming'; wave: number; x: number; y: number; inTicks: number }
  /** Survival: a wave has entered the map. */
  | { type: 'waveSpawned'; wave: number; x: number; y: number; count: number }
  /** v0.17: an AI commander changed its tactics (learned from the match). */
  | { type: 'aiAdapted'; player: PlayerId; tactic: AiTactic; remembered?: boolean }
  /** v0.30: a radio message of a campaign mission. */
  | { type: 'radio'; text: string }
  /** An engineer took over a building. */
  | { type: 'captured'; id: EntityId; player: PlayerId; from: PlayerId; x: number; y: number }
  /** A unit at (x, y) used its special ability on (tx, ty). */
  | { type: 'ability'; id: EntityId; unit: UnitTypeId; player: PlayerId; x: number; y: number; tx: number; ty: number }
  /** A commander power was ordered; it hits (x, y) in `inTicks` ticks. */
  | { type: 'power'; power: PowerId; player: PlayerId; x: number; y: number; inTicks: number }
  /** v0.26: a commander earned a point for the command tree. */
  | { type: 'commandPoint'; player: PlayerId }
  /** Missile Defense Battery `id` of `player` shot down a missile of `by` above (x, y). */
  | { type: 'intercepted'; id: EntityId; player: PlayerId; by: PlayerId; power: PowerId; x: number; y: number }
  /** A paratrooper touched down. */
  | { type: 'landed'; id: EntityId; player: PlayerId; x: number; y: number };
