import { describe, expect, it } from 'vitest';
import type { Difficulty, FactionId, MatchConfig } from '@shadow-front/shared-types';
import { POWERS, powersOf } from '@shadow-front/game-data';
import { World } from '@shadow-front/game-core';
import { AICommander } from './commander';

const config = (difficulty: Difficulty, faction: FactionId): MatchConfig => ({
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 3,
  slots: [
    { kind: 'human', name: 'P1', faction: 'western', team: 0 },
    { kind: 'ai', name: 'AI', faction, team: 1, difficulty, personality: 'warlord' },
  ],
});

function setup(difficulty: Difficulty, faction: FactionId = 'eastern') {
  const w = new World(config(difficulty, faction));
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
  return { w, ai, run };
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

  it.each(['usa', 'russia', 'china', 'france', 'uk', 'vietnam'] as const)('%s uses its own weapon', (nation) => {
    const { w, ai, run } = setup('hard', nation);
    const own = powersOf(nation).find((id) => POWERS[id].nation)!;
    run(200);
    const hq = w.playerBuildings(1)[0];
    let used = false;
    if (!POWERS[own].levels[0].troops)
      for (let i = 0; i < 4; i++) w.createUnit(0, 'main-battle-tank', hq.x - 9, hq.y - 7 + i).stunnedUntil = 1e6;
    else {
      // Troops support an attack that has reached its target.
      const foe = w.playerBuildings(0)[0];
      w.fog.revealAll(1);
      const tanks = Array.from({ length: 12 }, (_, i) => w.createUnit(1, 'main-battle-tank', foe.x + 7 + (i % 4), foe.y + 7 + Math.floor(i / 4)));
      (ai as unknown as { launchAttack(u: unknown[], t: unknown, joined: boolean): void }).launchAttack(tanks, foe, false);
    }
    for (let i = 0; i < 60 && !used; i++) {
      w.players[1].powers[own] = POWERS[own].levels[0].cooldown;
      run(20);
      used = w.players[1].powers[own]! < 100;
    }
    expect(used).toBe(true);
  });

  it('easy commanders leave the tree alone', () => {
    const { w, run } = setup('easy');
    run(200);
    expect(w.players[1].tree).toEqual({});
  });
});
