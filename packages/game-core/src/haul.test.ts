import { describe, expect, it } from 'vitest';
import type { MatchConfig } from '@shadow-front/shared-types';
import { HAUL } from '@shadow-front/game-data';
import { World } from './world';
import { restoreWorld, saveWorld } from './save';
import type { Building } from './types';

const config: MatchConfig = {
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 0,
  seed: 4,
  oreTrucks: true,
  slots: [
    { kind: 'human', name: 'A', faction: 'western', team: 0 },
    { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
  ],
};

/** A finished extractor on the ore nearest to the base of player 0. */
function setup(c: MatchConfig = config): { w: World; mine: Building } {
  const w = new World(c);
  const hq = w.playerBuildings(0)[0];
  const W = w.map.width;
  let at = { d: Infinity, x: 0, y: 0 };
  for (let y = 0; y < w.map.height; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 1 - hq.x, y + 1 - hq.y);
      if (d < at.d && d > 5 && w.oreTilesNear(x + 1, y + 1).length > 8 && w.placementError(0, 'resource-extractor', x, y, true) === null) at = { d, x, y };
    }
  w.createBuilding(0, 'power-plant', hq.tx, hq.ty - 5, true);
  const mine = w.createBuilding(0, 'resource-extractor', at.x, at.y, true);
  mine.oreTiles = w.oreTilesNear(mine.x, mine.y);
  return { w, mine };
}
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};
const truckOf = (w: World, mine: Building) => w.units().find((u) => u.haul?.mine === mine.id);

describe('ore trucks (v0.30)', () => {
  it('bring in as much as an extractor without trucks earns', () => {
    const sum = (oreTrucks: boolean) => {
      const { w } = setup({ ...config, oreTrucks });
      run(w, 20 * 180);
      return w.players[0].stats.creditsEarned;
    };
    const direct = sum(false);
    const hauled = sum(true);
    expect(direct).toBeGreaterThan(2000);
    expect(hauled).toBeGreaterThan(direct * 0.85);
    expect(hauled).toBeLessThanOrEqual(direct + 1);
  });

  it('without a truck the ore waits, up to a limit; the next truck comes for free', () => {
    const { w, mine } = setup();
    run(w, 5);
    w.destroy(truckOf(w, mine)!);
    const lost = w.tick;
    run(w, HAUL.replace - 20);
    expect(truckOf(w, mine)).toBeUndefined();
    expect(mine.stock).toBeGreaterThan(300);
    expect(mine.stock).toBeLessThan(HAUL.stock + 5);
    run(w, 40);
    expect(w.tick - lost).toBeGreaterThan(HAUL.replace);
    expect(truckOf(w, mine)).toBeDefined();
  });

  it('whoever destroys a loaded truck gets half of the load; an empty one gives nothing', () => {
    const { w, mine } = setup();
    for (let i = 0; i < 600 && !truckOf(w, mine)?.haul?.load; i++) w.step();
    const u = truckOf(w, mine)!;
    const load = u.haul!.load;
    const before = w.players[1].credits;
    w.damage(u, 9999, 1);
    expect(load).toBeGreaterThan(0);
    expect(w.players[1].credits - before).toBe(Math.round(load / 2));
  });

  it('takes no orders and leaves with its extractor', () => {
    const { w, mine } = setup();
    run(w, 5);
    const u = truckOf(w, mine)!;
    expect(w.issue({ type: 'move', player: 0, units: [u.id], x: 30, y: 30 }).ok).toBe(false);
    w.removeBuilding(mine);
    run(w, 800);
    expect(w.units().some((o) => o.haul)).toBe(false);
    expect(w.players[0].stats.unitsLost).toBe(0);
  });

  it('carries on after loading a saved game', () => {
    const { w } = setup();
    run(w, 300);
    const copy = restoreWorld(config, structuredClone(saveWorld(w)));
    run(w, 900);
    run(copy, 900);
    expect(copy.players[0].credits).toBe(w.players[0].credits);
    expect(copy.units().map((u) => [u.x, u.y])).toEqual(w.units().map((u) => [u.x, u.y]));
  });

  it('are off unless the match asks for them', () => {
    const { w } = setup({ ...config, oreTrucks: undefined });
    run(w, 100);
    expect(w.units().some((u) => u.haul)).toBe(false);
  });
});
