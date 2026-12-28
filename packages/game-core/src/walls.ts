import { hypot } from '@shadow-front/game-data';
import type { PlayerId } from '@shadow-front/shared-types';
import { BALANCE, BUILDINGS } from '@shadow-front/game-data';
import type { World } from './world';

export interface Tile {
  tx: number;
  ty: number;
}

/**
 * Tiles of a wall from one end to the other: straight along an axis, otherwise the longer side first and then round
 * the corner. Neighbouring tiles always share an edge, so nothing slips through.
 */
export function wallTiles(from: Tile, to: Tile): Tile[] {
  const out: Tile[] = [{ ...from }];
  const at = { ...from };
  const walk = (axis: 'tx' | 'ty') => {
    const step = Math.sign(to[axis] - at[axis]);
    while (at[axis] !== to[axis]) {
      at[axis] += step;
      out.push({ ...at });
    }
  };
  const wide = Math.abs(to.tx - from.tx) >= Math.abs(to.ty - from.ty);
  walk(wide ? 'tx' : 'ty');
  walk(wide ? 'ty' : 'tx');
  return out;
}

/** True when the player's own wall stands there: a new line may start on it or run through it. */
export function ownWallAt(world: World, pid: PlayerId, tx: number, ty: number): boolean {
  const b = world.get(world.grid.occupantAt(tx, ty));
  return b?.kind === 'building' && b.type === 'wall' && b.owner === pid;
}

/**
 * What building a wall between two ends would do, tile by tile in building order. Each new section counts
 * as part of the base like any building; tiles that cannot be built on or paid for carry the reason. Own walls already
 * standing in the line are left out.
 */
export function planWall(world: World, pid: PlayerId, from: Tile, to: Tile): (Tile & { error: string | null })[] {
  let credits = world.players[pid].credits;
  let last: Tile | null = null;
  const out: (Tile & { error: string | null })[] = [];
  for (const t of wallTiles(from, to)) {
    if (ownWallAt(world, pid, t.tx, t.ty)) continue;
    let error = world.placementError(pid, 'wall', t.tx, t.ty);
    if (error === 'Too close to the enemy base' && last && hypot(t.tx - last.tx, t.ty - last.ty) <= BALANCE.buildRadius)
      error = null;
    if (!error && credits < BUILDINGS.wall.cost) error = 'Insufficient credits';
    if (!error) {
      credits -= BUILDINGS.wall.cost;
      last = t;
    }
    out.push({ ...t, error });
  }
  return out;
}
