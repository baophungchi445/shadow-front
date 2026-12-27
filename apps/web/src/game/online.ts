import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import type {
  ChatLine,
  LobbyAck,
  LobbyErrorCode,
  MapMark,
  MarkKind,
  MatchStart,
  OnlineOrder,
  OnlineTurn,
  RoomState,
  RoomSummary,
} from '@shadow-front/shared-types';
import { TICKS_PER_TURN, onlineConfig } from '@shadow-front/game-ai';
import { useApp } from '../stores/appStore';

/** v0.30: online play. The server hands out the orders of all players in turns; see docs/MULTIPLAYER_DESIGN.md. */

const TOKEN_KEY = 'shadow-front.online';
/** This tab is in a room: after a reload it goes back there. */
const ROOM_KEY = 'shadow-front.online.room';

/** What the player reads when something is refused. */
export const ONLINE_ERRORS: Record<LobbyErrorCode, string> = {
  ROOM_NOT_FOUND: 'There is no room with this code',
  ROOM_FULL: 'The room is full',
  BAD_PASSWORD: 'Wrong password',
  NOT_HOST: 'Only the host can do that',
  INVALID_PAYLOAD: 'The server did not accept that',
  NOT_IN_ROOM: 'You are not in a room',
  NOT_ALL_READY: 'Not everyone is ready',
  NO_ENEMY: 'At least two teams are needed',
  IN_MATCH: 'This room is in a match',
  TOO_MANY_FOR_MAP: 'Too many commanders for this mission',
};

/** The match as the network sees it: turns come in here, orders go out. */
export class OnlineMatch {
  /** Turns with orders, by number. */
  private readonly turns = new Map<number, OnlineTurn>();
  /** Turns received. */
  count = 0;
  private outbox: OnlineOrder[] = [];
  private loaded = false;
  /** performance.now() of the last turn. */
  heard = performance.now();
  /** The players' worlds differ. */
  desync = false;
  /** Called for every turn that arrives (a hidden tab plays on this instead of on frames). */
  onTurn: (() => void) | null = null;
  /** A teammate (or this player) shows a place. */
  onMark: ((m: MapMark) => void) | null = null;

  constructor(
    readonly start: MatchStart,
    private readonly socket: Socket,
  ) {
    this.catchUp(start);
  }

  get seat(): number {
    return this.start.seat;
  }

  get connected(): boolean {
    return this.socket.connected;
  }

  /** After a lost connection: the turns that were missed. */
  catchUp(start: MatchStart): void {
    for (const t of start.turns) this.turns.set(t.n, t);
    this.count = Math.max(this.count, start.count);
    this.heard = performance.now();
    // The server may have been waiting for this player.
    if (this.loaded) this.socket.emit('match:loaded');
  }

  receive(t: OnlineTurn): void {
    if (t.orders.length) this.turns.set(t.n, t);
    this.count = Math.max(this.count, t.n + 1);
    this.heard = performance.now();
    this.onTurn?.();
  }

  turn(n: number): OnlineTurn | undefined {
    return this.turns.get(n);
  }

  /** Simulation ticks that can be played, given the ones already done. */
  ready(tick: number): number {
    return this.count * TICKS_PER_TURN - tick;
  }

  setLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.socket.emit('match:loaded');
  }

  /** Orders given in the same moment travel together. Without a connection they are lost rather than carried out late. */
  send(order: OnlineOrder): void {
    this.outbox.push(order);
    if (this.outbox.length > 1) return;
    queueMicrotask(() => {
      if (this.socket.connected) this.socket.emit('match:orders', this.outbox);
      this.outbox = [];
    });
  }

  sendHash(n: number, hash: number): void {
    if (this.socket.connected) this.socket.emit('match:hash', { n, hash });
  }

  /** Shows a place to the teammates. */
  mark(x: number, y: number, kind: MarkKind): void {
    if (this.socket.connected) this.socket.emit('match:mark', { x, y, kind });
  }

  over(): void {
    this.socket.emit('match:over');
  }
}

/** A line of the chat as shown; `time`: performance.now(). */
export interface ChatEntry extends ChatLine {
  id: number;
  time: number;
}

let nextLine = 1;

type Link = 'off' | 'connecting' | 'on' | 'lost';

interface OnlineState {
  link: Link;
  you: string | null;
  /** The server's address in the local network, when it serves the game. */
  address: string | null;
  room: RoomState | null;
  rooms: RoomSummary[];
  match: OnlineMatch | null;
  chat: ChatEntry[];
  say: (text: string, team: boolean) => void;
  error: string | null;
  connect: () => void;
  disconnect: () => void;
  /** Sends a request; returns false (and sets `error`) if it was refused. */
  ask: (event: string, body?: object) => Promise<boolean>;
  leave: () => void;
  /** Leaves the room and closes the connection. */
  quit: () => void;
  clearError: () => void;
}

let socket: Socket | null = null;

/** Random id that also works without https, where `crypto.randomUUID` is missing. */
function token(): string {
  const make = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    let t = sessionStorage.getItem(TOKEN_KEY);
    if (!t) sessionStorage.setItem(TOKEN_KEY, (t = make()));
    return t;
  } catch {
    return make();
  }
}

function remember(room: string | null): void {
  try {
    if (room) sessionStorage.setItem(ROOM_KEY, room);
    else sessionStorage.removeItem(ROOM_KEY);
  } catch {
    // Storage unavailable: a reload simply leaves the room.
  }
}

/** This tab was in a room before it was reloaded. */
export function wasOnline(): boolean {
  try {
    return !!sessionStorage.getItem(ROOM_KEY);
  } catch {
    return false;
  }
}

/** Room code of an invitation link (`?room=ABCDE`). */
export function invitedRoom(): string | null {
  return new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? null;
}

/** This page was opened on the machine itself, under a name that means nothing to others. */
export const isLocal = (): boolean => /^(localhost|127\.|\[::1\])/.test(window.location.hostname);

/** The link friends open to join; `address`: the server's own idea of where it is. */
export const inviteLink = (room: string, address: string | null): string =>
  isLocal() && address ? `${address}/?room=${room}` : `${window.location.origin}${window.location.pathname}?room=${room}`;

export const useOnline = create<OnlineState>((set, get) => {
  const setRoom = (room: RoomState | null) => {
    remember(room?.id ?? null);
    set(room?.id === get().room?.id ? { room } : { room, chat: [] });
  };

  const enter = (start: MatchStart) => {
    const running = get().match;
    if (running?.start.matchId === start.matchId) return running.catchUp(start);
    const match = new OnlineMatch(start, socket!);
    set({ match });
    useApp.getState().startOnline(onlineConfig(start.room, start.seed));
  };

  return {
    link: 'off',
    you: null,
    address: null,
    room: null,
    rooms: [],
    match: null,
    chat: [],
    say: (text, team) => {
      if (text.trim() && socket?.connected) socket.emit('chat', { text, team });
    },
    error: null,
    clearError: () => set({ error: null }),
    connect: () => {
      if (socket) return;
      set({ link: 'connecting', error: null });
      const s = io('/lobby', { auth: { token: token() }, reconnectionDelayMax: 3000 });
      socket = s;
      let known = false;
      s.on('hello', ({ you, address }: { you: string; address: string | null }) => {
        const back = known;
        known = true;
        set({ link: 'on', you, address });
        // The server says which room this player is in right after this; if it does not, there is none any more.
        const had = get().room;
        let told = false;
        const heard = () => (told = true);
        s.once('room:state', heard);
        setTimeout(() => {
          s.off('room:state', heard);
          if (told || (!had && !wasOnline())) return;
          if (get().room === had) {
            setRoom(null);
            if (back && get().match && useApp.getState().screen === 'game') set({ error: 'The room is closed' });
          }
        }, 1500);
      });
      s.on('disconnect', (why) => {
        // Taken over by another window with the same session: do not fight for it.
        if (why === 'io server disconnect') {
          set({ error: 'The server closed the connection' });
          get().disconnect();
        } else set({ link: 'lost' });
      });
      s.on('connect_error', () => set({ link: known ? 'lost' : 'connecting', error: known ? null : 'NO_SERVER' }));
      s.on('connect', () => set({ error: null }));
      s.on('room:state', (room: RoomState) => setRoom(room));
      s.on('room:kicked', () => {
        setRoom(null);
        set({ error: 'The host has removed you from the room' });
      });
      s.on('match:start', enter);
      s.on('match:turn', (t: OnlineTurn) => get().match?.receive(t));
      s.on('match:mark', (m: MapMark) => get().match?.onMark?.(m));
      s.on('chat', (line: ChatLine) =>
        set({ chat: [...get().chat.slice(-49), { ...line, id: nextLine++, time: performance.now() }] }),
      );
      s.on('match:desync', () => {
        const m = get().match;
        if (m) m.desync = true;
      });
    },
    quit: () => {
      // The server acts on this before it sees the connection close.
      if (get().room) socket?.emit('room:leave');
      const s = socket;
      socket = null;
      setTimeout(() => s?.disconnect(), 300);
      s?.off();
      remember(null);
      set({ link: 'off', room: null, match: null, rooms: [], chat: [], error: null });
    },
    disconnect: () => {
      socket?.disconnect();
      socket = null;
      remember(null);
      set({ link: 'off', room: null, match: null, rooms: [], chat: [] });
    },
    ask: async (event, body = {}) => {
      if (!socket?.connected) return false;
      try {
        const r = (await socket.timeout(5000).emitWithAck(event, body)) as LobbyAck;
        if (!r.ok) {
          set({ error: ONLINE_ERRORS[r.error] });
          return false;
        }
        if (r.rooms) set({ rooms: r.rooms });
        if (r.room) setRoom(r.room);
        return true;
      } catch {
        set({ error: 'The server does not answer' });
        return false;
      }
    },
    leave: () => {
      void get().ask('room:leave');
      setRoom(null);
      set({ match: null });
    },
  };
});
