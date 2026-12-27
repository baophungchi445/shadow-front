import { hypot } from './det';
import type { MapDef, TileKind } from '@shadow-front/shared-types';
import { mulberry32 } from './rng';

/** v0.30: sizes (tiles per side) every built-in map can be played in; the first is the drawn size. */
export const MAP_SIZES = [64, 96, 128] as const;
export const MAP_SIZE_NAMES: Record<number, string> = { 64: 'Normal', 96: 'Large', 128: 'Huge' };

/** Around each base the ground keeps its scale up to this distance: home ore and building room stay as drawn. */
const HOME = 13;
/** Ground that single trees or rocks may grow on in the wider country. */
const SCATTER: Partial<Record<TileKind, TileKind>> = { grass: 'forest', snow: 'forest', sand: 'rock' };

const OBSTACLES: ReadonlySet<TileKind> = new Set(['rock', 'water', 'urban', 'forest']);

/**
 * The same map with `size` tiles per side: same layout, longer ways, wider seas and valleys, more ore between the
 * bases. Every tile takes the kind that weighs most among the four nearest tiles of the original (smooth shores).
 */
export function enlargeMap(m: MapDef, size: number): MapDef {
  const f = size / m.width;
  if (f <= 1) return m;
  const W = size;
  const H = Math.round(m.height * f);
  const spawns = m.spawns.map((s) => ({ ...s, tx: Math.round((s.tx + 1.5) * f - 1.5), ty: Math.round((s.ty + 1.5) * f - 1.5) }));
  const at = (x: number, y: number): TileKind =>
    m.tiles[Math.min(m.height - 1, Math.max(0, y)) * m.width + Math.min(m.width - 1, Math.max(0, x))];
  // From HOME to `far` tiles the scale goes from that of the base to that of the country.
  const homes = spawns.map((s, i) => {
    const gap = Math.min(...spawns.map((o, j) => (i === j ? Infinity : hypot(s.tx - o.tx, s.ty - o.ty))));
    return { x: s.tx + 1.5, y: s.ty + 1.5, sx: m.spawns[i].tx + 1.5, sy: m.spawns[i].ty + 1.5, far: Math.max(HOME * f + 1, Math.min(HOME * f * 1.55, gap / 2)) };
  });
  const source = (x: number, y: number): [number, number] => {
    for (const h of homes) {
      const d = hypot(x - h.x, y - h.y);
      if (d >= h.far) continue;
      const near = d <= HOME ? d : HOME + ((d - HOME) * (h.far / f - HOME)) / (h.far - HOME);
      const k = d ? near / d : 1;
      return [h.sx + (x - h.x) * k, h.sy + (y - h.y) * k];
    }
    return [x / f, y / f];
  };
  const tiles: TileKind[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [sx, sy] = source(x + 0.5, y + 0.5);
      const x0 = Math.floor(sx - 0.5);
      const y0 = Math.floor(sy - 0.5);
      const u = sx - 0.5 - x0;
      const v = sy - 0.5 - y0;
      const weight = new Map<TileKind, number>();
      let best = at(Math.floor(sx), Math.floor(sy));
      for (const [i, j, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]] as const) {
        const k = at(x0 + i, y0 + j);
        weight.set(k, (weight.get(k) ?? 0) + w);
      }
      for (const [k, w] of weight) if (w > (weight.get(best) ?? 0) + 1e-6) best = k;
      tiles.push(best);
    }
  // The way back of `source`: where a place of the original lies now.
  const place = (x: number, y: number): [number, number] => {
    for (const h of homes) {
      const d = hypot(x - h.sx, y - h.sy);
      if (d >= h.far / f) continue;
      const wide = d <= HOME ? d : HOME + ((d - HOME) * (h.far - HOME)) / (h.far / f - HOME);
      const k = d ? wide / d : 1;
      return [h.x + (x - h.sx) * k, h.y + (y - h.sy) * k];
    }
    return [x * f, y * f];
  };
  const points = m.strategicPoints.map((p) => {
    const [x, y] = place(p.x + 0.5, p.y + 0.5).map(Math.floor);
    // Open ground around the flag, as on the original.
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) if (OBSTACLES.has(tiles[(y + j) * W + x + i])) tiles[(y + j) * W + x + i] = at(p.x, p.y);
    return { ...p, x, y };
  });

  // Small woods and rocks so the wider country is not empty: mirrored, never near bases, points, roads or ore.
  const rnd = mulberry32(W * 31 + m.tiles.length);
  const original = tiles.slice();
  const clear = (x: number, y: number) => {
    const ground = original[y * W + x];
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (original[(y + j) * W + x + i] !== ground) return null;
    if (homes.some((h) => hypot(x - h.x, y - h.y) < HOME + 5) || points.some((p) => hypot(x - p.x, y - p.y) < 6)) return null;
    return SCATTER[ground] ?? null;
  };
  for (let n = Math.round((W * H) / 130); n > 0; n--) {
    const x = 4 + Math.floor(rnd() * (W - 8));
    const y = 4 + Math.floor(rnd() * (H / 2 - 4));
    const more = [rnd() < 0.6, rnd() < 0.5, rnd() < 0.3];
    const kind = clear(x, y);
    if (!kind) continue;
    for (const [i, j, on] of [[0, 0, true], [1, 0, more[0]], [0, 1, more[1]], [1, 1, more[2]]] as const) {
      if (!on) continue;
      tiles[(y + j) * W + x + i] = kind;
      const a = W - 1 - x - i;
      const b = H - 1 - y - j;
      if (clear(a, b) === kind) tiles[b * W + a] = kind;
    }
  }
  return { ...m, width: W, height: H, tiles, spawns, strategicPoints: points };
}
