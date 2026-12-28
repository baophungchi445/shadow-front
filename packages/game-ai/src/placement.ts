import { hypot } from '@shadow-front/game-data';
import type { BuildingTypeId, PlayerId } from '@shadow-front/shared-types';
import { BUILDINGS } from '@shadow-front/game-data';
import { footprint, type Building, type World } from '@shadow-front/game-core';

/**
 * Keeps a one-tile walkable border around new buildings so the AI never walls in its own units.
 */
function hasClearBorder(world: World, tx: number, ty: number, w: number, h: number): boolean {
  for (let j = ty - 1; j <= ty + h; j++)
    for (let i = tx - 1; i <= tx + w; i++) {
      const edge = i === tx - 1 || i === tx + w || j === ty - 1 || j === ty + h;
      if (!edge) continue;
      if (!world.grid.inBounds(i, j)) return false;
      if (world.grid.occupantAt(i, j) !== 0) return false;
    }
  return true;
}

/**
 * Nearest first. Equally near spots are taken from the map-centre side, mirrored per corner like `findPlacement`:
 * the plain scan order gave the bases in opposite corners different ore and shore sites on a symmetric map (v0.32).
 */
export function byDistance(world: World, home: { x: number; y: number }) {
  const sx = home.x < world.map.width / 2 ? 1 : -1;
  const sy = home.y < world.map.height / 2 ? 1 : -1;
  return (a: { x: number; y: number; d: number }, b: { x: number; y: number; d: number }): number =>
    a.d - b.d || (b.x - a.x) * sx || (b.y - a.y) * sy;
}

/** Spiral search for a valid footprint position around (cx, cy). */
export function findPlacement(
  world: World,
  player: PlayerId,
  type: BuildingTypeId,
  cx: number,
  cy: number,
  maxRadius = 12,
  facing = 0,
): { tx: number; ty: number } | null {
  const def = footprint(BUILDINGS[type], facing);
  const W = world.map.width;
  const H = world.map.height;
  // The ring is scanned from the map-centre side first, mirrored per quadrant, so every spawn corner gets the same
  // layout. (A fixed top-left-first scan pushed the north-west base into its corner and gave the south-east spawn a
  // large edge in AI-vs-AI matches — v0.16.)
  const sx = cx < W / 2 ? -1 : 1;
  const sy = cy < H / 2 ? -1 : 1;
  // The origin is rounded in the mirrored frame too: floor() of a mirrored coordinate is one tile off (v0.18).
  const ox = sx < 0 ? Math.floor(cx - def.w / 2) : W - def.w - Math.floor(W - cx - def.w / 2);
  const oy = sy < 0 ? Math.floor(cy - def.h / 2) : H - def.h - Math.floor(H - cy - def.h / 2);
  for (let r = 0; r <= maxRadius; r++) {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const tx = ox + i * sx;
        const ty = oy + j * sy;
        // AI commanders keep their base together.
        if (!world.nearBase(player, tx + def.w / 2, ty + def.h / 2)) continue;
        if (world.placementError(player, type, tx, ty, false, facing)) continue;
        if (!hasClearBorder(world, tx, ty, def.w, def.h)) continue;
        return { tx, ty };
      }
  }
  return null;
}

/** Finds an extractor site: ore with remaining credits, near own base, not already covered by an extractor. */
export function findExtractorSite(
  world: World,
  player: PlayerId,
  base: Building,
): { tx: number; ty: number } | null {
  const covered = new Set<number>();
  for (const b of world.buildings())
    // Closer together than their full reach: a big field feeds several extractors at once.
    if (b.type === 'resource-extractor') for (const i of world.oreTilesNear(b.x, b.y, 3.5)) covered.add(i);
  const candidates: { x: number; y: number; d: number }[] = [];
  const W = world.map.width;
  for (let i = 0; i < world.oreRemaining.length; i++) {
    if (world.oreRemaining[i] <= 0 || covered.has(i)) continue;
    const x = (i % W) + 0.5;
    const y = Math.floor(i / W) + 0.5;
    const d = hypot(x - base.x, y - base.y);
    if (d < 18) candidates.push({ x, y, d });
  }
  candidates.sort(byDistance(world, base));
  for (const c of candidates.slice(0, 12)) {
    const spot = findPlacement(world, player, 'resource-extractor', c.x, c.y, 3);
    if (spot) return spot;
  }
  return null;
}

/** v0.13: a Naval Yard site on the shore near our base (facing the water), or null on dry maps. */
export function findShoreSite(
  world: World,
  player: PlayerId,
  base: Building,
): { tx: number; ty: number; facing: number } | null {
  const W = world.map.width;
  const candidates: { x: number; y: number; d: number }[] = [];
  world.map.tiles.forEach((t, i) => {
    if (t !== 'water') return;
    const x = (i % W) + 0.5;
    const y = Math.floor(i / W) + 0.5;
    const d = hypot(x - base.x, y - base.y);
    if (d < 16) candidates.push({ x, y, d });
  });
  candidates.sort(byDistance(world, base));
  for (const c of candidates.slice(0, 16)) {
    const spot = findPlacement(world, player, 'naval-yard', c.x, c.y, 3);
    if (spot) return { ...spot, facing: world.shoreFacing(spot.tx, spot.ty, 3, 3) };
  }
  return null;
}
