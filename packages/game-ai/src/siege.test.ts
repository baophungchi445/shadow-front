import { describe, expect, it } from 'vitest';
import { World } from '@shadow-front/game-core';
import { AICommander } from './commander';

const match = (players: number) =>
  new World({
    mapId: 'desert-storm',
    mapSize: 96,
    mission: 'annihilation',
    startingCredits: 5000,
    seed: 3,
    slots: Array.from({ length: players }, (_, i) => ({
      kind: 'ai' as const,
      name: `P${i}`,
      faction: 'western' as const,
      team: i,
      difficulty: 'hard' as const,
      personality: 'warlord' as const,
    })),
  });

type Inside = {
  foe: number | null;
  known: Map<number, { id: number; x: number; y: number; type: string; owner: number }>;
  foeArmy: Map<number, number>;
  chooseFoe(): void;
  pickTarget(from: { x: number; y: number }): { x: number; y: number } | null;
  launchAttack(home: unknown[], target: { x: number; y: number }, joined: boolean): void;
};

describe('attacks on large maps (v0.30)', () => {
  it('of several enemies it goes for the weaker one and stays with it', () => {
    const w = match(3);
    const ai = new AICommander(w, 0) as unknown as Inside;
    const hq = [1, 2].map((p) => w.playerBuildings(p)[0]);
    for (const b of hq) ai.known.set(b.id, { id: b.id, x: b.x, y: b.y, type: b.type, owner: b.owner });
    ai.foeArmy.set(1, 12000);
    ai.chooseFoe();
    expect(ai.foe).toBe(2);
    expect(ai.pickTarget(w.playerBuildings(0)[0])).toEqual({ x: hq[1].x, y: hq[1].y });
  });

  it('fast units wait for slow ones on a long way', () => {
    const w = match(2);
    const ai = new AICommander(w, 0);
    const hq = w.playerBuildings(0)[0];
    const foe = w.playerBuildings(1)[0];
    const dx = Math.sign(foe.x - hq.x);
    const dy = Math.sign(foe.y - hq.y);
    const group = [0, 1, 2, 3, 4, 5].map((i) =>
      w.createUnit(0, i < 3 ? 'recon-vehicle' : 'mobile-artillery', hq.x + dx * (5 + (i % 3)), hq.y + dy * 6),
    );
    (ai as unknown as Inside).launchAttack(group, foe, false);
    let waited = false;
    for (let i = 0; i < 20 * 40; i++) {
      ai.update();
      w.step();
      if (ai.lastDecision === 'regroup') waited = true;
    }
    expect(waited).toBe(true);
  });

  it('a commander without buildings and with hardly any units gives up after a minute', () => {
    const w = match(2);
    w.step();
    for (let i = 0; i < 40; i++) w.step();
    w.createUnit(1, 'attack-helicopter', 48, 48);
    for (const u of w.playerUnits(1).slice(0, -1)) w.destroy(u);
    for (const b of w.playerBuildings(1)) w.destroy(b);
    for (let i = 0; i < 1100; i++) w.step();
    expect(w.winningTeam).toBeNull();
    for (let i = 0; i < 200; i++) w.step();
    expect(w.winningTeam).toBe(0);
  });
});
