import { Injectable, Logger } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import type {
  Difficulty,
  FactionId,
  LobbyBot,
  LobbyErrorCode,
  ChatLine,
  MapMark,
  MatchStart,
  OnlineTurn,
  Personality,
  RoomSettings,
  RoomState,
  RoomSummary,
} from '@shadow-front/shared-types';
import { MatchHost } from './match';
import { DEFAULT_SETTINGS, DIFFICULTIES, FACTIONS, PERSONALITIES, SETTING_OK, TEAMS, slotsFor } from './options';

/** A lost connection is forgiven this long: in the room, and in a match before the computer takes over. */
export const LOBBY_GRACE = 15_000;
export const MATCH_GRACE = 10_000;
/** A room nobody is connected to closes after this. */
export const EMPTY_ROOM = 120_000;
/** Rooms at the same time (a small server for friends). */
const MAX_ROOMS = 200;

export class LobbyError extends Error {
  constructor(readonly code: LobbyErrorCode) {
    super(code);
  }
}

interface RoomRecord {
  state: RoomState;
  password: string | null;
  match: MatchHost | null;
  /** The setup the running match started from. */
  setup: MatchStart['room'] | null;
  /** Since when a player's connection is lost. */
  gone: Map<string, number>;
}

/** What has to be told to the players of a room after a sweep. */
export interface RoomNews {
  roomId: string;
  turns: OnlineTurn[];
  /** The room itself changed. */
  changed: boolean;
}

const text = (v: unknown, max = 32): string | null =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max ? v.trim() : null;

const MARKS: MapMark['kind'][] = ['look', 'attack', 'help'];
/** Messages and marks a player may send per five seconds. */
const TALK_LIMIT = 10;

/** In-memory room registry; rooms live as long as the server. `now` is a parameter so that tests set the clock. */
@Injectable()
export class RoomsService {
  private readonly logger = new Logger(RoomsService.name);
  private readonly rooms = new Map<string, RoomRecord>();
  /** playerId → roomId */
  private readonly membership = new Map<string, string>();
  private readonly talk = new Map<string, { t: number; n: number }>();

  count(): number {
    return this.rooms.size;
  }

  list(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter((r) => !r.state.isPrivate)
      .map(({ state }) => ({
        id: state.id,
        name: state.name,
        players: state.players.length + state.bots.length,
        maxPlayers: state.settings.maxPlayers,
        mapId: state.settings.mapId,
        status: state.status,
      }));
  }

  get(roomId: string): RoomState {
    const r = this.rooms.get(roomId);
    if (!r) throw new LobbyError('ROOM_NOT_FOUND');
    return r.state;
  }

  roomOf(playerId: string): RoomState | null {
    return this.record(playerId)?.state ?? null;
  }

  private record(playerId: string): RoomRecord | null {
    const id = this.membership.get(playerId);
    return id ? (this.rooms.get(id) ?? null) : null;
  }

  create(
    playerId: string,
    input: { name?: unknown; playerName?: unknown; faction?: unknown; isPrivate?: unknown; password?: unknown },
  ): RoomState {
    const name = text(input.name, 40);
    const playerName = text(input.playerName, 20);
    if (!name || !playerName || this.rooms.size >= MAX_ROOMS) throw new LobbyError('INVALID_PAYLOAD');
    this.leave(playerId);
    // Short, because friends type it; without letters and digits that look alike.
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let id: string;
    do id = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
    while (this.rooms.has(id));
    const isPrivate = input.isPrivate === true;
    const state: RoomState = {
      id,
      name,
      hostId: playerId,
      isPrivate,
      status: 'lobby',
      settings: { ...DEFAULT_SETTINGS, mapSeed: randomInt(1, 1_000_000) },
      players: [this.newPlayer(playerId, playerName, input.faction)],
      bots: [],
    };
    this.rooms.set(id, { state, password: text(input.password, 64), match: null, setup: null, gone: new Map() });
    this.membership.set(playerId, id);
    this.logger.log(`room ${id} created`);
    return state;
  }

  private newPlayer(id: string, name: string, faction: unknown) {
    return {
      id,
      name,
      faction: FACTIONS.includes(faction as FactionId) ? (faction as FactionId) : 'western',
      ready: false,
      team: 0,
      connected: true,
    };
  }

  join(
    playerId: string,
    input: { roomId?: unknown; playerName?: unknown; faction?: unknown; password?: unknown },
  ): RoomState {
    const id = text(input.roomId, 64)?.toUpperCase();
    const playerName = text(input.playerName, 20);
    if (!id || !playerName) throw new LobbyError('INVALID_PAYLOAD');
    const rec = this.rooms.get(id);
    if (!rec) throw new LobbyError('ROOM_NOT_FOUND');
    const s = rec.state;
    if (s.players.some((p) => p.id === playerId)) return s;
    if (rec.password !== null && rec.password !== input.password) throw new LobbyError('BAD_PASSWORD');
    if (s.status !== 'lobby') throw new LobbyError('IN_MATCH');
    if (s.players.length + s.bots.length >= s.settings.maxPlayers) throw new LobbyError('ROOM_FULL');
    this.leave(playerId);
    s.players.push(this.newPlayer(playerId, playerName, input.faction));
    this.membership.set(playerId, s.id);
    return s;
  }

  /** Removes the player; migrates host or deletes the room when empty. Returns the updated room, if any. */
  leave(playerId: string): RoomState | null {
    const rec = this.record(playerId);
    this.membership.delete(playerId);
    this.talk.delete(playerId);
    if (!rec) return null;
    const s = rec.state;
    s.players = s.players.filter((p) => p.id !== playerId);
    rec.gone.delete(playerId);
    // In a match the computer plays on for them.
    rec.match?.setAi(rec.match.seatOf(playerId), true);
    if (s.players.length === 0) {
      this.rooms.delete(s.id);
      this.logger.log(`room ${s.id} closed`);
      return null;
    }
    if (s.hostId === playerId) s.hostId = (s.players.find((p) => p.connected) ?? s.players[0]).id;
    return s;
  }

  /** The host sends a player away. */
  kick(playerId: string, target: unknown): RoomState {
    const s = this.hosted(playerId);
    if (typeof target !== 'string' || target === playerId || !s.players.some((p) => p.id === target))
      throw new LobbyError('INVALID_PAYLOAD');
    this.leave(target);
    return s;
  }

  /** A player's connection was lost; they keep their place for a while. */
  disconnect(playerId: string, now: number): RoomState | null {
    const rec = this.record(playerId);
    if (!rec) return null;
    rec.state.players.find((p) => p.id === playerId)!.connected = false;
    rec.gone.set(playerId, now);
    return rec.state;
  }

  reconnect(playerId: string): RoomState | null {
    const rec = this.record(playerId);
    if (!rec) return null;
    rec.state.players.find((p) => p.id === playerId)!.connected = true;
    rec.gone.delete(playerId);
    rec.match?.setAi(rec.match.seatOf(playerId), false);
    return rec.state;
  }

  private mine(playerId: string): RoomState {
    const s = this.roomOf(playerId);
    if (!s) throw new LobbyError('NOT_IN_ROOM');
    return s;
  }

  /** The player's room, as long as its match has not started. */
  private open(playerId: string): RoomState {
    const s = this.mine(playerId);
    if (s.status !== 'lobby') throw new LobbyError('IN_MATCH');
    return s;
  }

  private hosted(playerId: string): RoomState {
    const s = this.open(playerId);
    if (s.hostId !== playerId) throw new LobbyError('NOT_HOST');
    return s;
  }

  setReady(playerId: string, ready: unknown): RoomState {
    const s = this.open(playerId);
    s.players.find((x) => x.id === playerId)!.ready = ready === true;
    return s;
  }

  setFaction(playerId: string, faction: unknown): RoomState {
    if (!FACTIONS.includes(faction as FactionId)) throw new LobbyError('INVALID_PAYLOAD');
    const s = this.open(playerId);
    s.players.find((x) => x.id === playerId)!.faction = faction as FactionId;
    return s;
  }

  setTeam(playerId: string, team: unknown): RoomState {
    if (!TEAMS.includes(team as number)) throw new LobbyError('INVALID_PAYLOAD');
    const s = this.open(playerId);
    s.players.find((x) => x.id === playerId)!.team = team as number;
    return s;
  }

  updateSettings(playerId: string, patch: Partial<Record<keyof RoomSettings, unknown>>): RoomState {
    const s = this.hosted(playerId);
    const next: Record<string, unknown> = { ...s.settings };
    for (const [k, ok] of Object.entries(SETTING_OK)) {
      const v = patch[k as keyof RoomSettings];
      if (v === undefined) continue;
      if (!ok(v)) throw new LobbyError('INVALID_PAYLOAD');
      next[k] = v;
    }
    const settings = next as unknown as RoomSettings;
    settings.maxPlayers = slotsFor(settings.mission);
    if (s.players.length + s.bots.length > settings.maxPlayers) throw new LobbyError('TOO_MANY_FOR_MAP');
    // Nobody starts a match other than the one they said yes to.
    if (JSON.stringify(settings) !== JSON.stringify(s.settings)) for (const p of s.players) p.ready = false;
    s.settings = settings;
    return s;
  }

  private static bot(
    base: LobbyBot,
    input: { faction?: unknown; difficulty?: unknown; personality?: unknown; team?: unknown },
  ): LobbyBot {
    const pick = <T>(list: readonly T[], v: unknown, or: T): T => (list.includes(v as T) ? (v as T) : or);
    return {
      id: base.id,
      faction: pick(FACTIONS, input.faction, base.faction),
      difficulty: pick<Difficulty>(DIFFICULTIES, input.difficulty, base.difficulty),
      personality: pick<Personality>(PERSONALITIES, input.personality, base.personality),
      team: pick(TEAMS, input.team, base.team),
    };
  }

  addBot(playerId: string, input: Parameters<typeof RoomsService.bot>[1]): RoomState {
    const s = this.hosted(playerId);
    if (s.players.length + s.bots.length >= s.settings.maxPlayers) throw new LobbyError('ROOM_FULL');
    const id = `bot-${randomUUID().slice(0, 6)}`;
    s.bots.push(
      RoomsService.bot({ id, faction: 'eastern', difficulty: 'normal', personality: 'warlord', team: 1 }, input),
    );
    return s;
  }

  updateBot(playerId: string, input: { botId?: unknown } & Parameters<typeof RoomsService.bot>[1]): RoomState {
    const s = this.hosted(playerId);
    s.bots = s.bots.map((b) => (b.id === input.botId ? RoomsService.bot(b, input) : b));
    return s;
  }

  removeBot(playerId: string, botId: unknown): RoomState {
    const s = this.hosted(playerId);
    s.bots = s.bots.filter((b) => b.id !== botId);
    return s;
  }

  /** Host starts the match once every human is here and ready and an enemy team exists. */
  start(playerId: string, now: number): RoomState {
    const s = this.hosted(playerId);
    if (!s.players.every((p) => p.connected && (p.ready || p.id === s.hostId))) throw new LobbyError('NOT_ALL_READY');
    const teams = new Set([...s.players.map((p) => p.team), ...s.bots.map((b) => b.team)]);
    if (s.settings.mission !== 'survival' && teams.size < 2) throw new LobbyError('NO_ENEMY');
    const rec = this.rooms.get(s.id)!;
    rec.match = new MatchHost(randomUUID(), randomInt(1, 1_000_000_000), s.players.map((p) => p.id), now);
    rec.setup = structuredClone({ settings: s.settings, players: s.players, bots: s.bots });
    s.status = 'in-match';
    this.logger.log(`room ${s.id}: match started`);
    return s;
  }

  // ------------------------------------------------------------------ talking

  private mayTalk(playerId: string, now: number): boolean {
    let r = this.talk.get(playerId);
    if (!r || now - r.t >= 5000) this.talk.set(playerId, (r = { t: now, n: 0 }));
    return ++r.n <= TALK_LIMIT;
  }

  /** The players on the same side: by the setup of the running match, else by the room. */
  private teammates(rec: RoomRecord, playerId: string): string[] {
    const { players, settings } = rec.setup ?? rec.state;
    const team = players.find((p) => p.id === playerId)?.team;
    return players.filter((p) => settings.mission === 'survival' || p.team === team).map((p) => p.id);
  }

  /** What a player says and who hears it; null when there is nothing to pass on. */
  chat(playerId: string, body: { text?: unknown; team?: unknown }, now: number): { to: string[]; line: ChatLine } | null {
    const rec = this.record(playerId);
    if (!rec || typeof body.text !== 'string') return null;
    // One line of ordinary text.
    const said = body.text.slice(0, 1000).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, 200);
    if (!said || !this.mayTalk(playerId, now)) return null;
    const team = body.team === true;
    const seat = rec.match?.seatOf(playerId) ?? -1;
    return {
      to: team ? this.teammates(rec, playerId) : rec.state.players.map((p) => p.id),
      line: {
        from: playerId,
        name: rec.state.players.find((p) => p.id === playerId)!.name,
        text: said,
        team,
        seat: seat >= 0 ? seat : null,
      },
    };
  }

  /** A place on the map shown to the teammates. */
  mark(playerId: string, body: { x?: unknown; y?: unknown; kind?: unknown }, now: number): { to: string[]; mark: MapMark } | null {
    const m = this.matchOf(playerId);
    const { x, y, kind } = body;
    const at = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 256;
    if (!m || !at(x) || !at(y) || !MARKS.includes(kind as MapMark['kind']) || !this.mayTalk(playerId, now)) return null;
    return { to: this.teammates(this.record(playerId)!, playerId), mark: { seat: m.seat, x, y, kind: kind as MapMark['kind'] } };
  }

  // ------------------------------------------------------------------ match

  /** The running match of the player's room and their slot in it. */
  matchOf(playerId: string): { match: MatchHost; seat: number } | null {
    const match = this.record(playerId)?.match;
    const seat = match?.seatOf(playerId) ?? -1;
    return match && seat >= 0 ? { match, seat } : null;
  }

  /** What a player needs to enter the match, from the start or after a lost connection. */
  matchStart(playerId: string): MatchStart | null {
    const m = this.matchOf(playerId);
    if (!m) return null;
    const { match, seat } = m;
    return {
      matchId: match.id,
      seed: match.seed,
      seat,
      room: this.record(playerId)!.setup!,
      count: match.count,
      turns: match.turns,
    };
  }

  /** Lets time pass: hands out turns, gives seats of missing players to the computer, closes what is over. */
  sweep(now: number): RoomNews[] {
    const news: RoomNews[] = [];
    for (const rec of [...this.rooms.values()]) {
      const s = rec.state;
      let changed = false;
      for (const [pid, since] of [...rec.gone]) {
        if (rec.match) {
          if (now - since > MATCH_GRACE) rec.match.setAi(rec.match.seatOf(pid), true);
        } else if (now - since > LOBBY_GRACE) {
          this.leave(pid);
          changed = true;
        }
      }
      if (!this.rooms.has(s.id)) continue;
      const here = s.players.filter((p) => p.connected);
      if (!here.length) {
        if (now - Math.max(...rec.gone.values()) > EMPTY_ROOM) for (const p of [...s.players]) this.leave(p.id);
        // Nobody is watching: the match waits.
        if (rec.match) continue;
      }
      let turns: OnlineTurn[] = [];
      if (rec.match) {
        const seats = here.map((p) => rec.match!.seatOf(p.id));
        if (rec.match.finished(seats, now)) {
          rec.match = null;
          rec.setup = null;
          s.status = 'lobby';
          for (const p of s.players) p.ready = false;
          changed = true;
        } else turns = rec.match.run(seats, now);
      }
      if (changed || turns.length) news.push({ roomId: s.id, turns, changed });
    }
    return news;
  }
}
