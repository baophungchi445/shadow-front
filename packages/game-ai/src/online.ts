import type {
  CommandResult,
  LobbyBot,
  LobbyPlayer,
  MatchConfig,
  MatchSlot,
  OnlineOrder,
  OnlineTurn,
  RoomSettings,
} from '@shadow-front/shared-types';
import { PERSONALITIES } from '@shadow-front/game-data';
import type { World } from '@shadow-front/game-core';
import { AICommander } from './commander';

/**
 * v0.30: online matches run in lockstep. The server only puts the players' orders in one order and hands them out in
 * turns; every machine runs the same simulation (AI commanders included), so all of this must be deterministic.
 */

/** Simulation ticks per turn (the server hands one out every 100 ms). */
export const TICKS_PER_TURN = 2;
/** The machines compare their worlds every this many turns (5 s). */
export const HASH_EVERY = 50;

/** The match all players of a room build from its settings. Slots: the players in order, then the bots. */
export function onlineConfig(
  room: { settings: RoomSettings; players: Pick<LobbyPlayer, 'name' | 'faction' | 'team'>[]; bots: LobbyBot[] },
  seed: number,
): MatchConfig {
  const s = room.settings;
  const survival = s.mission === 'survival';
  const slots: MatchSlot[] = [
    ...room.players.map((p) => ({ kind: 'human' as const, name: p.name, faction: p.faction, team: survival ? 0 : p.team })),
    ...room.bots.map((b, i) => ({
      kind: 'ai' as const,
      name: `${PERSONALITIES[b.personality].name} ${i + 1}`,
      faction: b.faction,
      team: survival ? 0 : b.team,
      difficulty: b.difficulty,
      personality: b.personality,
    })),
  ];
  return {
    mapId: s.mapId,
    mission: s.mission,
    startingCredits: s.startingCredits,
    seed,
    slots,
    survival: survival ? { difficulty: s.waveDifficulty, waves: s.waves } : undefined,
    unitCap: s.unitCap,
    mapSeed: s.mapId === 'random' ? s.mapSeed : undefined,
    mapSea: s.mapId === 'random' && s.mapSea ? true : undefined,
    mapSize: s.mapSize,
    oreTrucks: s.oreTrucks,
    weather: s.weather,
    dayTime: s.dayTime,
  };
}

/** Carries out one order. A broken one never stops the match: it fails the same way on every machine. */
export function applyOrder(world: World, ais: AICommander[], o: OnlineOrder): CommandResult {
  const p = world.players[o.player];
  if (!p) return { ok: false, reason: 'Unknown player' };
  if (o.type === 'surrender') {
    for (const e of [...world.playerBuildings(p.id), ...world.playerUnits(p.id)]) world.destroy(e);
    return { ok: true };
  }
  if (o.type === 'seat') {
    // The computer takes over from a player who is gone, and hands back when they return.
    const at = ais.findIndex((a) => a.playerId === p.id);
    p.isAI = o.ai;
    if (o.ai && at < 0) {
      ais.push(new AICommander(world, p.id));
      ais.sort((a, b) => a.playerId - b.playerId);
    } else if (!o.ai && at >= 0) ais.splice(at, 1);
    return { ok: true };
  }
  try {
    return world.issue(o);
  } catch {
    return { ok: false, reason: 'Invalid order' };
  }
}

/** Carries out a turn's orders; to be called before its first tick. */
export function applyTurn(
  world: World,
  ais: AICommander[],
  turn: OnlineTurn | undefined,
  report?: (order: OnlineOrder, result: CommandResult) => void,
): void {
  for (const o of turn?.orders ?? []) {
    const r = applyOrder(world, ais, o);
    report?.(o, r);
  }
}

const buffer = new Float64Array(1);
const words = new Uint32Array(buffer.buffer);

/** A number that differs when two worlds differ in anything that matters. */
export function worldHash(world: World): number {
  let h = 0x811c9dc5;
  const add = (v: number) => {
    buffer[0] = v;
    h = Math.imul(h ^ words[0], 0x01000193);
    h = Math.imul(h ^ words[1], 0x01000193);
  };
  add(world.tick);
  for (const p of world.players) add(p.credits);
  for (const e of world.entities.values()) {
    add(e.id);
    add(e.owner);
    add(e.x);
    add(e.y);
    add(e.hp);
  }
  return h >>> 0;
}
