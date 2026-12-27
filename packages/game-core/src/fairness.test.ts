import { describe, expect, it } from 'vitest';
import type { MapId } from '@shadow-front/shared-types';
import { World } from './world';

/** Two players in opposite corners of a point-symmetric map must get the same (v0.32). */
const match = (mapId: MapId) =>
  new World({
    mapId,
    mission: 'annihilation',
    startingCredits: 5000,
    seed: 3,
    oreTrucks: true,
    slots: [0, 1].map((team) => ({ kind: 'human', name: `P${team}`, faction: 'usa', team })),
  });

describe('fair corners', () => {
  it.each(['coastal-front', 'desert-storm'] as MapId[])('extractors dig the same ore and trucks drive the same way on %s', (mapId) => {
    const w = match(mapId);
    const W = w.map.width;
    const size = w.oreRemaining.length;
    // The free spot next to the ore nearest to the first base, and its mirror image for the second one.
    const hq = w.playerBuildings(0).find((b) => b.type === 'headquarters')!;
    let site: { tx: number; ty: number; d: number } | null = null;
    for (let ty = 0; ty < W; ty++)
      for (let tx = 0; tx < W; tx++) {
        const d = Math.hypot(tx + 1 - hq.x, ty + 1 - hq.y);
        if ((!site || d < site.d) && w.placementError(0, 'resource-extractor', tx, ty) === null) site = { tx, ty, d };
      }
    const a = w.createBuilding(0, 'resource-extractor', site!.tx, site!.ty, true);
    w.createBuilding(1, 'resource-extractor', W - a.w - a.tx, W - a.h - a.ty, true);
    for (let t = 0; t < 4000; t++) w.step();
    const dug = [...w.oreRemaining.keys()].filter((i) => w.map.tiles[i] === 'ore' && w.oreRemaining[i] < w.map.oreAmount);
    expect(dug.length).toBeGreaterThan(1);
    for (const i of dug) expect(w.oreRemaining[size - 1 - i]).toBeCloseTo(w.oreRemaining[i], 3);
    expect(w.players[1].stats.creditsEarned).toBeCloseTo(w.players[0].stats.creditsEarned, 3);
  });

  it('sees equally far from a building in either corner', () => {
    const w = match('coastal-front');
    const W = w.map.width;
    w.createBuilding(0, 'power-plant', 12, 12, true);
    w.createBuilding(1, 'power-plant', W - 14, W - 14, true);
    w.updateFog();
    const [one, two] = [w.fog.visibleGrid(0)!, w.fog.visibleGrid(1)!];
    expect([...two].reverse()).toEqual([...one]);
  });
});
