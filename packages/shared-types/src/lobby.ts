import type { Difficulty, FactionId, MapId, MissionType, Personality, PlayStyle } from './ids';
import type { MapDef } from './definitions';
import type { Command } from './commands';

export type RoomStatus = 'lobby' | 'in-match';

export interface RoomSettings {
  mapId: MapId;
  /** Tiles per side (64, 96, 128). */
  mapSize: number;
  /** Seed and inland sea of the random map. */
  mapSeed: number;
  mapSea: boolean;
  mission: MissionType;
  startingCredits: number;
  /** Humans and bots together; follows the map and the mission. */
  maxPlayers: number;
  /** Population per commander, 0 = unlimited. */
  unitCap: number;
  oreTrucks: boolean;
  weather: Weather;
  dayTime: DayTime;
  /** Survival only. */
  waveDifficulty: Difficulty;
  waves: number;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  faction: FactionId;
  ready: boolean;
  team: number;
  /** False while the connection is lost. */
  connected: boolean;
}

export interface LobbyBot {
  id: string;
  faction: FactionId;
  difficulty: Difficulty;
  personality: Personality;
  team: number;
}

export interface RoomState {
  id: string;
  name: string;
  hostId: string;
  isPrivate: boolean;
  status: RoomStatus;
  settings: RoomSettings;
  players: LobbyPlayer[];
  bots: LobbyBot[];
}

export interface RoomSummary {
  id: string;
  name: string;
  players: number;
  maxPlayers: number;
  mapId: MapId;
  status: RoomStatus;
}

/** One order of an online match: a command, giving up, or the computer taking over a seat (sent by the server only). */
export type OnlineOrder =
  | Command
  | { type: 'surrender'; player: number }
  | { type: 'seat'; player: number; ai: boolean };

/** Orders to carry out before the first tick of turn `n`. */
export interface OnlineTurn {
  n: number;
  orders: OnlineOrder[];
}

/** Everything a player needs to play the match from its start, or to carry on after a lost connection. */
export interface MatchStart {
  matchId: string;
  seed: number;
  /** Own slot. */
  seat: number;
  room: Pick<RoomState, 'settings' | 'players' | 'bots'>;
  /** Turns handed out so far; the ones without orders are left out of `turns`. */
  count: number;
  turns: OnlineTurn[];
}

/** v0.31: something a player says, in the room or during the match. */
export interface ChatLine {
  /** Player id of the speaker. */
  from: string;
  name: string;
  text: string;
  /** Only their team reads it. */
  team: boolean;
  /** Their slot in the running match. */
  seat: number | null;
}

export type MarkKind = 'look' | 'attack' | 'help';

/** v0.31: a place shown to the teammates. It is not an order: the simulation knows nothing of it. */
export interface MapMark {
  seat: number;
  x: number;
  y: number;
  kind: MarkKind;
}

export type LobbyAck =
  { ok: true; you?: string; room?: RoomState; rooms?: RoomSummary[] } | { ok: false; error: LobbyErrorCode };

export type LobbyErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'BAD_PASSWORD'
  | 'NOT_HOST'
  | 'INVALID_PAYLOAD'
  | 'NOT_IN_ROOM'
  | 'NOT_ALL_READY'
  | 'NO_ENEMY'
  | 'IN_MATCH'
  | 'TOO_MANY_FOR_MAP';

/** Match setup used by both offline skirmish and online rooms. */
export interface MatchSlot {
  kind: 'human' | 'ai';
  name: string;
  faction: FactionId;
  team: number;
  difficulty?: Difficulty;
  personality?: Personality;
  /** Army colour (0xRRGGBB); defaults to the faction colour. Ignored if already taken. */
  color?: number;
}

export interface SurvivalSettings {
  /** Scales the size of every wave. */
  difficulty: Difficulty;
  /** Number of waves to survive. */
  waves: number;
}

/** Match weather (v0.11). */
export type Weather = 'clear' | 'rain' | 'sandstorm' | 'snow';
/** Time of day: always day, always night, or a day / night cycle. */
export type DayTime = 'day' | 'night' | 'cycle';

export interface MatchConfig {
  mapId: MapId;
  mission: MissionType;
  startingCredits: number;
  seed: number;
  slots: MatchSlot[];
  /** Required when mission === 'survival'. All slots must be on team 0. */
  survival?: SurvivalSettings;
  /** Population cap per player (sum of unit supply, queued units included). 0 or missing = unlimited. */
  unitCap?: number;
  /** Seed for `mapId: 'random'` (defaults to `seed`). */
  mapSeed?: number;
  /** v0.16: random map with an inland sea. */
  mapSea?: boolean;
  /** v0.30: tiles per side of a built-in map (missing = as drawn, 64). */
  mapSize?: number;
  /** v0.30: ore becomes money only when a truck has brought it to the Headquarters. */
  oreTrucks?: boolean;
  /** Campaign mission id when this match is a campaign mission (offline). */
  campaignMission?: string;
  /** v0.30: the campaign mission decides who wins; only losing every unit and building ends it otherwise. */
  scripted?: boolean;
  /** Required when `mapId: 'custom'`: a player-made map (validated by the World). */
  customMap?: MapDef;
  /** Weather (missing = clear). */
  weather?: Weather;
  /** Time of day (missing = day). */
  dayTime?: DayTime;
  /**
   * v0.17: the human player's habits remembered from earlier matches (offline profile). Hard / Insane AI commanders
   * opposing a human prepare their answers from the start. Missing = no memory.
   */
  aiMemory?: PlayStyle[];
}
