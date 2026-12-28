import { describe, expect, it } from 'vitest';
import type { MatchConfig } from '@shadow-front/shared-types';
import { BALANCE, BUILDINGS } from '@shadow-front/game-data';
import { planWall, wallTiles, type Tile } from './walls';
import { World } from './world';

const config: MatchConfig = {
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 1,
  slots: [
    { kind: 'human', name: 'P1', faction: 'western', team: 0 },
    { kind: 'ai', name: 'AI', faction: 'eastern', team: 1, difficulty: 'normal' },
  ],
};

function setup() {
  const w = new World(config);
  const hq = w.playerBuildings(0)[0];
  w.createBuilding(0, 'barracks', hq.tx + 4, hq.ty, true);
  w.fog.reveal(0, hq.x, hq.y, 30);
  return { w, start: { tx: hq.tx, ty: hq.ty + 5 } };
}

/** Builds the planned line the way the game does; returns how many sections were refused. */
function build(w: World, from: Tile, to: Tile): number {
  return planWall(w, 0, from, to)
    .filter((t) => !t.error)
    .filter((t) => !w.issue({ type: 'build', player: 0, building: 'wall', tx: t.tx, ty: t.ty }).ok).length;
}

const walls = (w: World) => w.playerBuildings(0).filter((b) => b.type === 'wall').length;

describe('walls from end to end', () => {
  it('run straight, or round one corner, without gaps', () => {
    expect(wallTiles({ tx: 3, ty: 3 }, { tx: 3, ty: 3 })).toEqual([{ tx: 3, ty: 3 }]);
    expect(wallTiles({ tx: 3, ty: 3 }, { tx: 1, ty: 3 }).map((t) => t.tx)).toEqual([3, 2, 1]);
    const l = wallTiles({ tx: 0, ty: 0 }, { tx: -2, ty: 5 });
    expect(l).toHaveLength(8);
    expect(l[l.length - 1]).toEqual({ tx: -2, ty: 5 });
    l.slice(1).forEach((t, i) => expect(Math.abs(t.tx - l[i].tx) + Math.abs(t.ty - l[i].ty)).toBe(1));
  });

  it('build every free section and charge for each', () => {
    const { w, start } = setup();
    const before = w.players[0].credits;
    expect(build(w, start, { tx: start.tx + 4, ty: start.ty })).toBe(0);
    expect(walls(w)).toBe(5);
    expect(before - w.players[0].credits).toBe(5 * BUILDINGS.wall.cost);
  });

  it('go on past obstacles and join walls that already stand', () => {
    const { w, start } = setup();
    w.createBuilding(0, 'wall', start.tx + 1, start.ty, true);
    w.createBuilding(0, 'defense-turret', start.tx + 3, start.ty, true);
    const plan = planWall(w, 0, start, { tx: start.tx + 5, ty: start.ty });
    expect(plan.some((t) => t.tx === start.tx + 1)).toBe(false);
    expect(plan.find((t) => t.tx === start.tx + 3)?.error).toBe('Blocked terrain');
    expect(build(w, start, { tx: start.tx + 5, ty: start.ty })).toBe(0);
    expect(walls(w)).toBeGreaterThanOrEqual(3);
  });

  it('stop when the money runs out', () => {
    const { w, start } = setup();
    w.players[0].credits = 2 * BUILDINGS.wall.cost;
    const to = { tx: start.tx + 4, ty: start.ty };
    expect(planWall(w, 0, start, to).filter((t) => t.error === 'Insufficient credits')).toHaveLength(3);
    expect(build(w, start, to)).toBe(0);
    expect(walls(w)).toBe(2);
  });

  it('reach up to an enemy base, as the sections extend the own one', () => {
    const { w, start } = setup();
    const to = { tx: start.tx, ty: start.ty + BALANCE.buildRadius + 5 };
    // Clear ground all the way.
    for (const t of wallTiles(start, to)) w.grid.setTerrain(t.tx, t.ty, 'sand');
    w.createBuilding(1, 'wall', to.tx + 3, to.ty, true);
    expect(w.placementError(0, 'wall', to.tx, to.ty)).toBe('Too close to the enemy base');
    expect(planWall(w, 0, start, to).every((t) => !t.error)).toBe(true);
    expect(build(w, start, to)).toBe(0);
    expect(walls(w)).toBe(BALANCE.buildRadius + 6);
  });
});
