import { describe, expect, it } from 'vitest';
import type { Command, MatchConfig } from '@shadow-front/shared-types';
import { SPECTATOR, getMission, missionTracker, restoreWorld, saveWorld, type World } from '@shadow-front/game-core';
import { CHECK_EVERY, Playback, Recorder, playTick, startMatch, type ReplayLog, type ReplayOrder } from './replay';
import { applyOrder, worldHash } from './online';
import { restoreAIs, saveAIs } from './save';

const skirmish: MatchConfig = {
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 8000,
  seed: 5,
  aiMemory: ['air'],
  slots: [
    { kind: 'human', name: 'P', faction: 'vietnam', team: 0 },
    { kind: 'ai', name: 'Ally', faction: 'usa', team: 0, difficulty: 'normal', personality: 'warlord' },
    { kind: 'ai', name: 'Foe', faction: 'russia', team: 1, difficulty: 'hard', personality: 'rush' },
  ],
};

/** Orders of a player who builds, trains and wanders about; many of them are refused, which must not matter. */
function* orders(w: World): Generator<Command> {
  if (w.tick % 40 !== 7) return;
  const n = w.tick / 40;
  const hq = w.playerBuildings(0)[0];
  if (!hq) return;
  const at = { tx: Math.round(hq.x + Math.cos(n) * 6), ty: Math.round(hq.y + Math.sin(n) * 6) };
  yield { type: 'build', player: 0, building: (['power-plant', 'barracks', 'resource-extractor'] as const)[Math.floor(n) % 3], ...at };
  for (const b of w.playerBuildings(0)) if (b.type === 'barracks') yield { type: 'produce', player: 0, producer: b.id, unit: 'rifleman', wait: true };
  const units = w.playerUnits(0).map((u) => u.id);
  if (units.length) yield { type: 'move', player: 0, units, x: hq.x + Math.cos(n * 2) * 9, y: hq.y + 5, attackMove: true };
}

/** Plays a match the way the game does and returns its recording and its last state. */
function record(config: MatchConfig, ticks: number, late: (w: World) => ReplayOrder | null = () => null) {
  const { world, ais } = startMatch(config, 0);
  const rec = new Recorder(config, 0);
  const mission = getMission(config.campaignMission) ?? null;
  const give = (o: ReplayOrder) => {
    rec.order(world, o);
    if (o.type === 'finish') world.finish(o.team);
    else applyOrder(world, ais, o);
  };
  while (world.tick < ticks && world.winningTeam === null) {
    for (const o of orders(world)) give(o);
    const last = late(world);
    if (last) give(last);
    rec.tick(world);
    playTick(world, ais, 0, mission);
  }
  return { log: JSON.parse(JSON.stringify(rec.close(world))) as ReplayLog, world };
}

function watch(log: ReplayLog, until = log.end) {
  const { world, ais } = startMatch(log.config, log.seat);
  const p = new Playback(log);
  const mission = getMission(log.config.campaignMission) ?? null;
  while (world.tick < until && world.winningTeam === null) {
    p.before(world, ais);
    playTick(world, ais, log.seat, mission);
  }
  p.check(world);
  return { world, ais, p };
}

describe('replays', () => {
  it('fight the same battle again, also from a snapshot in the middle', () => {
    const { log, world } = record(skirmish, 6000);
    expect(world.players[0].stats.unitsBuilt).toBeGreaterThan(3);
    expect(log.checks.length).toBe(6);
    const again = watch(log);
    expect(again.p.differs).toBeNull();
    expect(worldHash(again.world)).toBe(worldHash(world));

    const half = watch(log, 2 * CHECK_EVERY);
    const copy = restoreWorld(log.config, structuredClone(saveWorld(half.world)));
    const ais = restoreAIs(copy, structuredClone(saveAIs(half.world, half.ais)));
    const p = new Playback(log, copy.tick);
    while (copy.tick < log.end) {
      p.before(copy, ais);
      playTick(copy, ais, log.seat);
    }
    expect(p.differs).toBeNull();
    expect(worldHash(copy)).toBe(worldHash(world));
  });

  it('end like the match did: surrender, and missions decided by their objectives', () => {
    const lost = record(skirmish, 3000, (w) => (w.tick === 1500 ? { type: 'surrender', player: 0 } : null));
    expect(watch(lost.log).world.players[0].defeated).toBe(true);
    expect(watch(lost.log).p.differs).toBeNull();

    const config = getMission('vn-night-raid')!.config('T', 3);
    const won = record(config, 3000, (w) => (w.tick === 2000 ? { type: 'finish', team: 0 } : null));
    expect(won.log.end).toBe(2000);
    expect(watch(won.log).p.differs).toBeNull();
    expect(missionTracker(getMission('vn-night-raid')!).finished).toBe(false);
  });

  it('notice that the battle is another one', () => {
    const { log } = record(skirmish, 2600);
    log.config.startingCredits += 1;
    expect(watch(log).p.differs).toBe(0);
  });

  it('a spectator sees everything and changes nothing', () => {
    const { world } = startMatch(skirmish, 0);
    const foe = world.playerBuildings(2)[0];
    expect(world.isVisibleTo(0, foe)).toBe(false);
    expect(world.isVisibleTo(SPECTATOR, foe)).toBe(true);
    expect(world.fog.isVisible(SPECTATOR, foe.x, foe.y)).toBe(true);
    expect(world.fog.visibleGrid(SPECTATOR)?.every(Boolean)).toBe(true);
    expect(world.fog.isVisible(0, foe.x, foe.y)).toBe(false);
  });
});
