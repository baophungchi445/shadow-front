import type { OnlineOrder, OnlineTurn } from '@shadow-front/shared-types';
import { cleanOrder } from './options';

/** Time between turns; a turn is two simulation ticks. */
export const TURN_MS = 100;
/** The match starts without players who have not loaded it by then. */
const LOAD_TIMEOUT = 60_000;
/** Orders a player may give per second (a long wall is one order per section). */
const ORDERS_PER_SECOND = 400;
/** The room opens again this long after the first player has seen the end. */
const OVER_TIMEOUT = 30_000;

/**
 * An online match as the server sees it (v0.30): it puts the players' orders in one order and hands them out in
 * turns. The simulation runs on the players' machines, from the same seed and the same orders.
 */
export class MatchHost {
  /** Turns handed out. */
  count = 0;
  /** The ones with orders, kept for players who come back. */
  readonly turns: OnlineTurn[] = [];
  private pending: OnlineOrder[] = [];
  private startedAt: number | null = null;
  private readonly loaded = new Set<number>();
  private readonly over = new Set<number>();
  private overAt: number | null = null;
  /** Seats the computer plays. */
  private readonly ai = new Set<number>();
  private readonly hashes = new Map<number, Map<number, number>>();
  /** The machines disagree about the world. */
  desync = false;
  private readonly rate = new Map<number, { t: number; n: number }>();

  constructor(
    readonly id: string,
    readonly seed: number,
    /** Player ids by slot. */
    readonly seats: string[],
    private readonly createdAt: number,
  ) {}

  seatOf(playerId: string): number {
    return this.seats.indexOf(playerId);
  }

  setLoaded(seat: number): void {
    if (seat >= 0) this.loaded.add(seat);
  }

  /** Takes a player's orders; returns how many were accepted. */
  give(seat: number, raw: unknown, now: number): number {
    if (seat < 0 || !Array.isArray(raw) || this.startedAt === null) return 0;
    let r = this.rate.get(seat);
    if (!r || now - r.t >= 1000) this.rate.set(seat, (r = { t: now, n: 0 }));
    let n = 0;
    for (const o of raw) {
      if (r.n >= ORDERS_PER_SECOND) break;
      const order = cleanOrder(o, seat);
      if (!order) continue;
      r.n++;
      n++;
      this.pending.push(order);
    }
    return n;
  }

  /** The computer takes over a seat, or gives it back. */
  setAi(seat: number, ai: boolean): void {
    if (seat < 0 || this.ai.has(seat) === ai) return;
    if (ai) this.ai.add(seat);
    else this.ai.delete(seat);
    this.pending.push({ type: 'seat', player: seat, ai });
  }

  setOver(seat: number, now: number): void {
    if (seat < 0) return;
    this.over.add(seat);
    this.overAt ??= now;
  }

  /** Every player who is still here has seen the end. */
  finished(here: number[], now: number): boolean {
    return this.overAt !== null && (here.every((s) => this.over.has(s)) || now - this.overAt > OVER_TIMEOUT);
  }

  /** Compares a machine's world with the others'. Returns true when they turn out to differ for the first time. */
  setHash(seat: number, n: unknown, hash: unknown): boolean {
    if (seat < 0 || !Number.isInteger(n) || !Number.isInteger(hash) || (n as number) > this.count) return false;
    let at = this.hashes.get(n as number);
    if (!at) {
      this.hashes.set(n as number, (at = new Map()));
      if (this.hashes.size > 200) this.hashes.delete(this.hashes.keys().next().value as number);
    }
    at.set(seat, hash as number);
    if (this.desync || new Set(at.values()).size < 2) return false;
    this.desync = true;
    return true;
  }

  /** Waits for the players to load, then returns the turns that are due. `here`: seats with a connected player. */
  run(here: number[], now: number): OnlineTurn[] {
    if (this.startedAt === null) {
      if (!here.every((s) => this.loaded.has(s)) && now - this.createdAt < LOAD_TIMEOUT) return [];
      this.startedAt = now;
    }
    const out: OnlineTurn[] = [];
    let due = Math.floor((now - this.startedAt) / TURN_MS) + 1 - this.count;
    // After a stall of the server the match goes on from there instead of racing to catch up.
    if (due > 10) {
      this.startedAt += (due - 1) * TURN_MS;
      due = 1;
    }
    for (; due > 0; due--) {
      const turn = { n: this.count++, orders: this.pending };
      this.pending = [];
      if (turn.orders.length) this.turns.push(turn);
      out.push(turn);
    }
    return out;
  }
}
