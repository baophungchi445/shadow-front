import { expect, it } from 'vitest';
import { World } from '@shadow-front/game-core';
import { AICommander } from './commander';

const setup = (difficulty: 'easy' | 'hard') => {
  const w = new World({
    mapId: 'desert-storm',
    mission: 'annihilation',
    startingCredits: 5000,
    seed: 3,
    slots: [
      { kind: 'human', name: 'A', faction: 'western', team: 0 },
      { kind: 'ai', name: 'B', faction: 'eastern', team: 1, difficulty, personality: 'warlord' },
    ],
  });
  const hq = w.playerBuildings(1)[0];
  // A column of tanks in front of the AI base, within reach of its artillery.
  for (let i = 0; i < 4; i++) w.createUnit(0, 'main-battle-tank', hq.x + (i % 2), hq.y - 8 + Math.floor(i / 2));
  const guns = [w.createUnit(1, 'mobile-artillery', hq.x, hq.y + 2), w.createUnit(1, 'main-battle-tank', hq.x + 1, hq.y - 3)];
  const ai = new AICommander(w, 1);
  const used: string[] = [];
  for (let i = 0; i < 200; i++) {
    ai.update();
    w.step();
    for (const e of w.drainEvents()) if (e.type === 'ability') used.push(e.unit);
  }
  return { used, guns };
};

it('a hard commander uses the abilities of its units in a fight', () => {
  const { used } = setup('hard');
  expect(used).toContain('mobile-artillery');
  expect(used).toContain('main-battle-tank');
});

it('an easy commander leaves them alone', () => {
  expect(setup('easy').used).toEqual([]);
});
