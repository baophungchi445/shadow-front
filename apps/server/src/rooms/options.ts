import type {
  DayTime,
  Difficulty,
  FactionId,
  MapId,
  MissionType,
  OnlineOrder,
  Personality,
  RoomSettings,
  Weather,
} from '@shadow-front/shared-types';

/**
 * What a room may be set to. The server does not run the game, so it keeps its own copy of these lists;
 * `packages/game-ai/src/online.test.ts` compares them with the game data.
 */
export const FACTIONS: FactionId[] = [
  'western', 'eastern', 'pacific', 'desert', 'iron', 'usa', 'russia', 'china', 'uk', 'france', 'vietnam',
];
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'insane'];
export const PERSONALITIES: Personality[] = ['rush', 'fortress', 'eagle', 'shadow', 'warlord'];
export const MAPS: MapId[] = [
  'desert-storm', 'urban-conflict', 'river-crossing', 'highland-pass', 'snowfield', 'forest-warfare', 'island-conflict',
  'industrial-zone', 'coastal-front', 'strait-crossing', 'random',
];
export const MAP_SIZES = [64, 96, 128];
export const MISSIONS: MissionType[] = ['annihilation', 'decapitation', 'survival', 'domination', 'ctf'];
export const UNIT_CAPS = [100, 150, 200, 0];
export const WEATHERS: Weather[] = ['clear', 'rain', 'sandstorm', 'snow'];
export const DAY_TIMES: DayTime[] = ['day', 'night', 'cycle'];
export const WAVES = [5, 10, 15];
export const TEAMS = [0, 1, 2, 3];
/** Every map has four spawns; in Survival one stays free for the waves. */
export const MAX_SLOTS = 4;
export const slotsFor = (mission: MissionType): number => (mission === 'survival' ? MAX_SLOTS - 1 : MAX_SLOTS);

export const DEFAULT_SETTINGS: RoomSettings = {
  mapId: 'desert-storm',
  mapSize: 96,
  mapSeed: 1,
  mapSea: false,
  mission: 'annihilation',
  startingCredits: 5000,
  maxPlayers: MAX_SLOTS,
  unitCap: 150,
  oreTrucks: true,
  weather: 'clear',
  dayTime: 'day',
  waveDifficulty: 'normal',
  waves: 10,
};

const oneOf =
  <T>(list: readonly T[]) =>
  (v: unknown): boolean =>
    list.includes(v as T);
const bool = (v: unknown): boolean => typeof v === 'boolean';
const int =
  (min: number, max: number) =>
  (v: unknown): boolean =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Checks of the settings the host may change. */
export const SETTING_OK: Record<Exclude<keyof RoomSettings, 'maxPlayers'>, (v: unknown) => boolean> = {
  mapId: oneOf(MAPS),
  mapSize: oneOf(MAP_SIZES),
  mapSeed: int(1, 1e9),
  mapSea: bool,
  mission: oneOf(MISSIONS),
  startingCredits: int(1000, 50000),
  unitCap: oneOf(UNIT_CAPS),
  oreTrucks: bool,
  weather: oneOf(WEATHERS),
  dayTime: oneOf(DAY_TIMES),
  waveDifficulty: oneOf(DIFFICULTIES),
  waves: oneOf(WAVES),
};

/** Orders players may send. A new command must be added here (checked against the game by the compiler). */
const ORDERS: Record<Exclude<OnlineOrder['type'], 'seat'>, true> = {
  move: true, attack: true, attackGround: true, stop: true, hold: true, retreat: true, build: true, produce: true,
  cancel: true, cancelBuild: true, rally: true, research: true, cancelResearch: true, repair: true, repairBridge: true,
  patrol: true, load: true, escort: true, unload: true, transfer: true, upgrade: true, upgradeUnit: true,
  cancelUnitUpgrade: true, sell: true, deploy: true, smoke: true, capture: true, ability: true, power: true, learn: true,
  surrender: true,
};

/** An order as it arrives from a player, given to `seat`; null when it does not even look like one. The game checks the rest. */
export function cleanOrder(raw: unknown, seat: number): OnlineOrder | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const type = (raw as { type?: unknown }).type;
  if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(ORDERS, type)) return null;
  const out: Record<string, unknown> = {};
  const entries = Object.entries(raw);
  if (entries.length > 10) return null;
  for (const [k, v] of entries) {
    if (k === '__proto__') return null;
    const ok =
      typeof v === 'boolean' ||
      (typeof v === 'number' && Number.isFinite(v)) ||
      (typeof v === 'string' && v.length <= 40) ||
      (Array.isArray(v) && v.length <= 1000 && v.every((n) => Number.isInteger(n)));
    if (!ok) return null;
    out[k] = v;
  }
  out.player = seat;
  return out as unknown as OnlineOrder;
}
