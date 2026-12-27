import type { GameEvent, MatchConfig, OnlineOrder, PlayerId, TeamId } from '@shadow-front/shared-types';
import { World, getMission, type MissionDef } from '@shadow-front/game-core';
import { AICommander } from './commander';
import { applyOrder, worldHash } from './online';

/**
 * v0.32: a match can be watched again. The simulation is deterministic, so the players' orders and the ticks they were
 * given at are all that has to be kept; the AI commanders decide the same things once more.
 */

/** What changes a match from outside: the players' orders, and a campaign mission declared won or lost. */
export type ReplayOrder = OnlineOrder | { type: 'finish'; team: TeamId };

export interface ReplayLog {
  format: 1;
  config: MatchConfig;
  /** Slot of the player who recorded it. */
  seat: PlayerId;
  /** [tick, order], in the order they were carried out before that tick. */
  orders: [number, ReplayOrder][];
  /** [tick, worldHash]: tells whether the battle shown is still the one that was fought. */
  checks: [number, number][];
  /** Ticks played. */
  end: number;
}

/** Ticks between two checks (one minute). */
export const CHECK_EVERY = 1200;

/** The match a config describes, ready for its first tick. */
export function startMatch(config: MatchConfig, seat: PlayerId): { world: World; ais: AICommander[] } {
  const world = new World(config);
  const mission = getMission(config.campaignMission);
  // v0.17: campaign missions that start differently (e.g. a convoy without a base) set the world up first.
  mission?.setup?.(world, seat);
  // The Survival wave attacker is driven by the simulation's wave system, not an AI Commander,
  // and the tutorial outpost is passive (its units only defend themselves).
  const ais =
    config.mission === 'tutorial' || mission?.passive
      ? []
      : world.players.filter((p) => p.isAI && !p.raider).map((p) => new AICommander(world, p.id, { remembered: config.aiMemory }));
  return { world, ais };
}

/** One tick of a match with everything that belongs to it; returns what happened. */
export function playTick(world: World, ais: AICommander[], seat: PlayerId, mission: MissionDef | null = null): GameEvent[] {
  // Once it is decided nothing may change any more: the last check of a replay compares this very moment.
  if (world.winningTeam === null) for (const ai of ais) ai.update();
  world.step();
  if (world.winningTeam === null) mission?.script?.(world, seat);
  return world.drainEvents();
}

/** Writes down a match while it is played. */
export class Recorder {
  readonly log: ReplayLog;

  constructor(config: MatchConfig, seat: PlayerId, before?: ReplayLog) {
    this.log = before ?? { format: 1, config, seat, orders: [], checks: [], end: 0 };
  }

  /** An order about to be carried out. The order is copied: the simulation may keep the original. */
  order(world: World, o: ReplayOrder): void {
    this.log.orders.push([world.tick, structuredClone(o)]);
  }

  /** To be called before every tick, after its orders. */
  tick(world: World): void {
    if (world.tick % CHECK_EVERY === 0) this.log.checks.push([world.tick, worldHash(world)]);
  }

  /** The match is over. */
  close(world: World): ReplayLog {
    this.log.end = world.tick;
    this.log.checks.push([world.tick, worldHash(world)]);
    return this.log;
  }
}

/** Gives the recorded orders again. */
export class Playback {
  private nextOrder = 0;
  private nextCheck = 0;
  /** Tick at which the battle was found to differ from the recorded one (another version of the game). */
  differs: number | null = null;

  constructor(
    readonly log: ReplayLog,
    /** First tick to be played (when starting from a snapshot). */
    tick = 0,
  ) {
    this.nextOrder = firstFrom(log.orders, tick);
    this.nextCheck = firstFrom(log.checks, tick);
  }

  /** To be called before every tick. */
  before(world: World, ais: AICommander[]): void {
    const { orders } = this.log;
    while (this.nextOrder < orders.length && orders[this.nextOrder][0] <= world.tick) {
      const o = structuredClone(orders[this.nextOrder++][1]);
      if (o.type === 'finish') world.finish(o.team);
      else applyOrder(world, ais, o);
    }
    this.check(world);
  }

  /** Compares the battle with the recorded one; to be called once more at the end. */
  check(world: World): void {
    const { checks } = this.log;
    while (this.nextCheck < checks.length && checks[this.nextCheck][0] <= world.tick) {
      const [tick, hash] = checks[this.nextCheck++];
      if (tick === world.tick && hash !== worldHash(world)) this.differs ??= tick;
    }
  }
}

function firstFrom(list: readonly [number, unknown][], tick: number): number {
  const i = list.findIndex(([t]) => t >= tick);
  return i < 0 ? list.length : i;
}
