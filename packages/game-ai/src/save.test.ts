import { describe, expect, it } from 'vitest';
import type { MatchConfig } from '@shadow-front/shared-types';
import { World, restoreWorld, saveWorld } from '@shadow-front/game-core';
import { UNITS } from '@shadow-front/game-data';
import { AICommander } from './commander';
import { restoreAIs, saveAIs } from './save';

interface Match {
  world: World;
  ais: AICommander[];
}

function start(config: MatchConfig): Match {
  const world = new World(config);
  return { world, ais: world.players.filter((p) => p.isAI && !p.raider).map((p) => new AICommander(world, p.id)) };
}

function run({ world, ais }: Match, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    ais.forEach((a) => a.update());
    world.step();
    world.drainEvents();
  }
}

/** Saves and loads the way the game does: one copy, so that shared objects stay shared. */
function reload({ world, ais }: Match, config: MatchConfig): Match {
  const s = structuredClone({ world: saveWorld(world), ais: saveAIs(world, ais) });
  const restored = restoreWorld(config, s.world);
  return { world: restored, ais: restoreAIs(restored, s.ais) };
}

const state = (m: Match) => ({ world: saveWorld(m.world), ais: saveAIs(m.world, m.ais) });

const base: MatchConfig = {
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 11,
  dayTime: 'cycle',
  weather: 'rain',
  unitCap: 150,
  slots: [
    { kind: 'ai', name: 'A', faction: 'western', team: 0, difficulty: 'insane', personality: 'rush' },
    { kind: 'ai', name: 'B', faction: 'eastern', team: 1, difficulty: 'hard', personality: 'eagle' },
    { kind: 'ai', name: 'C', faction: 'iron', team: 1, difficulty: 'hard', personality: 'warlord' },
  ],
};

const matches: [string, MatchConfig, number][] = [
  ['skirmish with allied commanders', base, 5000],
  ['naval map', { ...base, mapId: 'coastal-front', slots: base.slots.slice(0, 2) }, 7000],
  ['random map', { ...base, mapId: 'random', mapSeed: 5 }, 3000],
  ['capture the flag', { ...base, mission: 'ctf' }, 5000],
  [
    'survival',
    {
      ...base,
      mission: 'survival',
      slots: [{ ...base.slots[0], personality: 'fortress' }],
      survival: { waves: 5, difficulty: 'easy' },
    },
    6000,
  ],
];

describe('saved games', () => {
  it.each(matches)(
    'carry on exactly as if never interrupted: %s',
    (_, config, ticks) => {
      const original = start(config);
      run(original, ticks);
      expect(original.world.winningTeam).toBeNull();
      const loaded = reload(original, config);
      expect(state(loaded)).toEqual(state(original));
      run(original, 1500);
      run(loaded, 1500);
      expect(loaded.world.tick).toBe(ticks + 1500);
      expect(state(loaded)).toEqual(state(original));
    },
    120_000,
  );

  it('are independent of the match they were taken from', () => {
    const original = start(base);
    run(original, 200);
    const loaded = reload(original, base);
    const before = structuredClone(saveWorld(loaded.world));
    run(original, 400);
    expect(saveWorld(loaded.world)).toEqual(before);
  });

  it('keep passengers, wrecked terrain and the game’s own definitions', () => {
    const m = start(base);
    const { world } = m;
    const hq = world.playerBuildings(0)[0];
    const apc = world.createUnit(0, 'apc', hq.x + 4, hq.y + 4);
    const rider = world.createUnit(0, 'rifleman', hq.x + 4.5, hq.y + 4);
    world.entities.delete(rider.id);
    apc.passengers.push(rider);
    const forest = world.map.tiles.findIndex((t) => t === 'forest' || t === 'urban');
    if (forest >= 0)
      world.damageTerrain((forest % world.map.width) + 0.5, Math.floor(forest / world.map.width) + 0.5, 1, 1e6);
    world.drainEvents();
    const loaded = reload(m, base).world;
    const copy = loaded.get(apc.id);
    if (copy?.kind !== 'unit') throw new Error('APC lost');
    expect(copy.def).toBe(UNITS.apc);
    expect(copy.passengers[0].def).toBe(UNITS.rifleman);
    expect(loaded.map.tiles).toEqual(world.map.tiles);
    expect(loaded.grid.tiles).toEqual(world.grid.tiles);
  });
});
