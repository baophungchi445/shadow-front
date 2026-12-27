import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { randomUUID } from 'node:crypto';
import type { Namespace, Socket } from 'socket.io';
import type { LobbyAck, RoomState } from '@shadow-front/shared-types';
import { hasGame, networkAddresses } from '../network';
import { LobbyError, RoomsService } from './rooms.service';

type Payload = Record<string, unknown>;

const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',');

/** Players are remembered this long after their last connection. */
const FORGET = 60 * 60_000;

/**
 * Socket.IO namespace `/lobby`: rooms and online matches. Every event replies through the acknowledgement callback.
 * A browser tab proves who it is with a secret token of its own, so that it can come back after a lost connection.
 */
@WebSocketGateway({ namespace: '/lobby', cors: { origin: corsOrigins }, maxHttpBufferSize: 200_000, pingInterval: 5000, pingTimeout: 8000 })
export class LobbyGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Namespace;
  private readonly logger = new Logger(LobbyGateway.name);
  /** Simple per-socket rate limit: max events per second. */
  private readonly rate = new Map<string, { t: number; n: number }>();
  /** Secret token → public player id and the connection in use. */
  private readonly players = new Map<string, { id: string; socket: string | null; seen: number }>();
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly rooms: RoomsService) {}

  afterInit(): void {
    this.timer = setInterval(() => this.sweep(), 25);
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private sweep(): void {
    const now = Date.now();
    try {
      for (const { roomId, turns, changed } of this.rooms.sweep(now)) {
        for (const t of turns) this.server.to(roomId).emit('match:turn', t);
        if (changed) this.broadcast(roomId);
      }
    } catch (e) {
      this.logger.error(e);
    }
    for (const [token, p] of this.players)
      if (!p.socket && now - p.seen > FORGET && !this.rooms.roomOf(p.id)) this.players.delete(token);
  }

  handleConnection(client: Socket): void {
    const token: unknown = client.handshake.auth?.token;
    if (typeof token !== 'string' || token.length < 16 || token.length > 100) {
      client.disconnect(true);
      return;
    }
    let p = this.players.get(token);
    if (!p) this.players.set(token, (p = { id: randomUUID().slice(0, 8), socket: null, seen: 0 }));
    const old = p.socket;
    p.socket = client.id;
    p.seen = Date.now();
    client.data.pid = p.id;
    client.data.token = token;
    // The newest connection counts (a second window with the same token, or one the server has not missed yet).
    if (old && old !== client.id) this.server.sockets.get(old)?.disconnect(true);
    client.emit('hello', { you: p.id, address: hasGame() ? (networkAddresses()[0] ?? null) : null });
    const room = this.rooms.reconnect(p.id);
    if (!room) return;
    void client.join(room.id);
    this.broadcast(room.id);
    const start = this.rooms.matchStart(p.id);
    if (start) client.emit('match:start', start);
  }

  handleDisconnect(client: Socket): void {
    this.rate.delete(client.id);
    const p = this.players.get(client.data.token as string);
    if (!p || p.socket !== client.id) return;
    p.socket = null;
    p.seen = Date.now();
    const room = this.rooms.disconnect(p.id, p.seen);
    if (room) this.broadcast(room.id);
  }

  private pid(client: Socket): string {
    return client.data.pid as string;
  }

  /** The connection a player uses now. */
  private socketOf(playerId: string): Socket | undefined {
    for (const p of this.players.values()) if (p.id === playerId) return p.socket ? this.server.sockets.get(p.socket) : undefined;
    return undefined;
  }

  private run(client: Socket, fn: (pid: string) => RoomState | null): LobbyAck {
    const pid = this.pid(client);
    if (!pid) return { ok: false, error: 'INVALID_PAYLOAD' };
    const now = Date.now();
    const r = this.rate.get(client.id) ?? { t: now, n: 0 };
    if (now - r.t > 1000) {
      r.t = now;
      r.n = 0;
    }
    r.n++;
    this.rate.set(client.id, r);
    if (r.n > 30) return { ok: false, error: 'INVALID_PAYLOAD' };
    const before = this.rooms.roomOf(pid)?.id;
    try {
      const room = fn(pid);
      const after = this.rooms.roomOf(pid)?.id;
      if (before && before !== after) {
        void client.leave(before);
        this.broadcast(before);
      }
      if (room) {
        void client.join(room.id);
        this.server.to(room.id).emit('room:state', room);
      }
      return { ok: true, you: pid, room: room ?? undefined };
    } catch (e) {
      if (e instanceof LobbyError) return { ok: false, error: e.code };
      this.logger.error(e);
      return { ok: false, error: 'INVALID_PAYLOAD' };
    }
  }

  private broadcast(roomId: string): void {
    try {
      this.server.to(roomId).emit('room:state', this.rooms.get(roomId));
    } catch {
      // Room closed.
    }
  }

  @SubscribeMessage('room:list')
  list(): LobbyAck {
    return { ok: true, rooms: this.rooms.list() };
  }

  @SubscribeMessage('room:create')
  create(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.create(p, body ?? {}));
  }

  @SubscribeMessage('room:join')
  join(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.join(p, body ?? {}));
  }

  @SubscribeMessage('room:leave')
  leave(@ConnectedSocket() c: Socket): LobbyAck {
    return this.run(c, (p) => {
      this.rooms.leave(p);
      return null;
    });
  }

  @SubscribeMessage('room:kick')
  kick(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => {
      const room = this.rooms.kick(p, body?.playerId);
      const s = this.socketOf(body.playerId as string);
      if (s) {
        void s.leave(room.id);
        s.emit('room:kicked');
      }
      return room;
    });
  }

  @SubscribeMessage('player:ready')
  ready(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.setReady(p, body?.ready));
  }

  @SubscribeMessage('player:faction')
  faction(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.setFaction(p, body?.faction));
  }

  @SubscribeMessage('player:team')
  team(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.setTeam(p, body?.team));
  }

  @SubscribeMessage('room:settings')
  settings(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.updateSettings(p, body ?? {}));
  }

  @SubscribeMessage('room:addBot')
  addBot(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.addBot(p, body ?? {}));
  }

  @SubscribeMessage('room:updateBot')
  updateBot(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.updateBot(p, body ?? {}));
  }

  @SubscribeMessage('room:removeBot')
  removeBot(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): LobbyAck {
    return this.run(c, (p) => this.rooms.removeBot(p, body?.botId));
  }

  @SubscribeMessage('room:start')
  start(@ConnectedSocket() c: Socket): LobbyAck {
    const ack = this.run(c, (p) => this.rooms.start(p, Date.now()));
    if (ack.ok)
      for (const p of ack.room!.players) this.socketOf(p.id)?.emit('match:start', this.rooms.matchStart(p.id));
    return ack;
  }

  // ------------------------------------------------------------------ talking (no replies)

  @SubscribeMessage('chat')
  chat(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): void {
    const said = this.rooms.chat(this.pid(c), body ?? {}, Date.now());
    for (const id of said?.to ?? []) this.socketOf(id)?.emit('chat', said!.line);
  }

  @SubscribeMessage('match:mark')
  mark(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): void {
    const m = this.rooms.mark(this.pid(c), body ?? {}, Date.now());
    for (const id of m?.to ?? []) this.socketOf(id)?.emit('match:mark', m!.mark);
  }

  // ------------------------------------------------------------------ match (no replies)

  @SubscribeMessage('match:loaded')
  loaded(@ConnectedSocket() c: Socket): void {
    const m = this.rooms.matchOf(this.pid(c));
    m?.match.setLoaded(m.seat);
  }

  @SubscribeMessage('match:orders')
  orders(@ConnectedSocket() c: Socket, @MessageBody() body: unknown): void {
    const m = this.rooms.matchOf(this.pid(c));
    m?.match.give(m.seat, body, Date.now());
  }

  @SubscribeMessage('match:hash')
  hash(@ConnectedSocket() c: Socket, @MessageBody() body: Payload): void {
    const pid = this.pid(c);
    const m = this.rooms.matchOf(pid);
    if (!m?.match.setHash(m.seat, body?.n, body?.hash)) return;
    this.logger.warn(`match ${m.match.id}: the players' worlds differ at turn ${String(body.n)}`);
    this.server.to(this.rooms.roomOf(pid)!.id).emit('match:desync');
  }

  @SubscribeMessage('match:over')
  over(@ConnectedSocket() c: Socket): void {
    const m = this.rooms.matchOf(this.pid(c));
    m?.match.setOver(m.seat, Date.now());
  }
}
