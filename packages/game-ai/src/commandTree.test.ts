import { describe, expect, it } from 'vitest';
import type { Difficulty, MatchConfig } from '@shadow-front/shared-types';
import { POWERS } from '@shadow-front/game-data';
import { World } from '@shadow-front/game-core';
import { AICommander } from './commander';

const config = (difficulty: Difficulty): MatchConfig => ({
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 3,
  slots: [
    { kind: 'human', name: 'P1', faction: 'western', team: 0 },
    { kind: 'ai', name: 'AI', faction: 'eastern', team: 1, difficulty, personality: 'warlord' },
  ],
});

function setup(difficulty: Difficulty) {
  const w = new World(config(difficulty));
  const hq = w.playerBuildings(1)[0];
  w.createBuilding(1, 'war-factory', hq.tx - 5, hq.ty, true);
  w.createBuilding(1, 'research-center', hq.tx, hq.ty - 5, true);
  for (let i = 0; i < 3; i++) w.createBuilding(1, 'power-plant', hq.tx - 5 + i * 3, hq.ty + 5, true);
  w.players[1].commandPoints = 2;
  const ai = new AICommander(w, 1);
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      ai.update();
      w.step();
    }
  };
  return { w, run };
}

describe('AI and the command tree', () => {
  it('spends its points on powers it can charge', () => {
    const { w, run } = setup('hard');
    run(200);
    expect(w.players[1].tree).toMatchObject({ 'drone-swarm': 1, 'cruise-missile': 1 });
    expect(w.players[1].commandPoints).toBe(0);
  });

  it('launches drones at enemies it sees', () => {
    const { w, run } = setup('hard');
    run(200);
    w.players[1].powers['drone-swarm'] = POWERS['drone-swarm'].levels[0].cooldown;
    const hq = w.playerBuildings(1)[0];
    for (let i = 0; i < 3; i++) w.createUnit(0, 'main-battle-tank', hq.x - 9, hq.y - 7 + i);
    run(120);
    expect(w.playerUnits(1).some((u) => u.type === 'kamikaze-drone') || w.players[1].powers['drone-swarm']! < 1000).toBe(true);
  });

  it('easy commanders leave the tree alone', () => {
    const { w, run } = setup('easy');
    run(200);
    expect(w.players[1].tree).toEqual({});
  });
});
