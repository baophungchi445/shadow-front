import type { BuildingTypeId, NationId } from '@shadow-front/shared-types';
import {
  AMBER, BLACK, BRASS, CONCRETE, DARK, FURNACE, GLASS, ICE, IRON, Kit, LIME, RUST, SAND, STEEL, TEAM, WHITE, WINDOW, YELLOW,
  type Mat,
} from './kit';
import { col } from './nationForces';
import { plinth } from './structures';
import type { Model } from './models';

/**
 * v0.28: every nation builds in its own style. Doors face +X. What a building does stays readable (gates, chimneys,
 * runways, radars, launchers); walls, roofs, plan and landmark are the nation's own.
 */

interface Style {
  wall: Mat;
  wall2: Mat;
  trim: Mat;
  roof: Mat;
  ground: Mat;
  glow: Mat;
  /** Roof over a block: centre, size, height it starts at, and how high it is. */
  top: (k: Kit, x: number, z: number, w: number, d: number, y: number, h: number) => void;
}

const GOLD = col(0xe0a92a);
const RED = col(0xb3202a);
const GREY = col(0x8d8f8c);
const LEAF = col(0x3f7a5a);
const PANEL = col(0x16295c);
const OLIVE = col(0x56603c);

const STYLES: Record<NationId, Style> = {
  // Pale modern blocks with flat roofs, glass bands, air conditioning and solar panels.
  usa: {
    wall: col(0xc3b699),
    wall2: col(0xe2ded2),
    trim: col(0x8c8069),
    roof: col(0xb8b2a4),
    ground: col(0xa59b86),
    glow: ICE,
    top(k, x, z, w, d, y) {
      k.box(this.wall2, w + 0.05, 0.07, d + 0.05, x, y, z, 0).box(this.roof, w - 0.05, 0.012, d - 0.05, x, y + 0.064, z, 0).box(TEAM, w + 0.06, 0.025, d + 0.06, x, y - 0.012, z, 0);
      const n = Math.max(1, Math.round(d / 0.34));
      for (let i = 0; i < n; i++) k.tilt(x + w * 0.16, y + 0.12, z - d / 2 + (d / n) * (i + 0.5), -16, () => k.box(PANEL, w * 0.42, 0.014, (d / n) * 0.78, 0, 0, 0, 0).box(STEEL, w * 0.43, 0.006, 0.012, 0, 0.013, 0, 0));
      if (w > 0.45 && d > 0.45) k.fan(x - w * 0.28, y + 0.07, z - d * 0.22, Math.min(0.09, w * 0.13)).box(STEEL, w * 0.18, 0.1, d * 0.2, x - w * 0.28, y + 0.07, z + d * 0.22, 0.012);
    },
  },
  // Massive blocks in brick red and grey with green sheet-metal hip roofs.
  russia: {
    wall: col(0x8f3f33),
    wall2: col(0xb9b3a4),
    trim: col(0xd8d2c0),
    roof: col(0x3d6b52),
    ground: col(0x77766f),
    glow: WINDOW,
    top(k, x, z, w, d, y, h) {
      k.box(this.trim, w + 0.07, 0.05, d + 0.07, x, y, z, 0).box(TEAM, w + 0.075, 0.03, d + 0.075, x, y - 0.035, z, 0);
      const m = Math.min(w, d) * 0.42;
      k.loft(this.roof, [{ y: y + 0.05, x0: x - w / 2 - 0.02, x1: x + w / 2 + 0.02, z0: z - d / 2 - 0.02, z1: z + d / 2 + 0.02 }, { y: y + 0.05 + h, x0: x - w / 2 + m, x1: x + w / 2 - m, z0: z - d / 2 + m, z1: z + d / 2 - m }]);
    },
  },
  // Red walls and columns under golden roofs with raised corners.
  china: {
    wall: col(0xa52a22),
    wall2: col(0xd9cfb8),
    trim: col(0x3a7d6a),
    roof: col(0xd1902a),
    ground: col(0xa9a294),
    glow: WINDOW,
    top(k, x, z, w, d, y, h) {
      const r = (yy: number, o: number, c = 0) => ({ y: yy, x0: x - w / 2 - o, x1: x + w / 2 + o, z0: z - d / 2 - o, z1: z + d / 2 + o, c });
      const m = Math.min(w, d);
      const e = Math.min(0.15, m * 0.2);
      k.loft(this.trim, [r(y, 0.01), r(y + 0.05, e * 0.7)]).box(TEAM, w + 0.03, 0.03, d + 0.03, x, y - 0.03, z, 0);
      k.loft(this.roof, [r(y + 0.045, e), r(y + 0.07, e), r(y + 0.05 + h * 0.36, -m * 0.12), r(y + 0.05 + h, -m * 0.4)]);
      // Ridge and upturned corners.
      const lx = Math.max(0.06, w - m * 0.8);
      const lz = Math.max(0.06, d - m * 0.8);
      k.box(GOLD, lx + 0.05, 0.035, lz + 0.05, x, y + 0.04 + h, z, 0.008);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.bar(GOLD, 0.014, [x + sx * (w / 2 - m * 0.12), y + 0.06 + h * 0.36, z + sz * (d / 2 - m * 0.12)], [x + sx * (w / 2 + e), y + 0.075, z + sz * (d / 2 + e)]).bar(GOLD, 0.016, [x + sx * (w / 2 + e), y + 0.07, z + sz * (d / 2 + e)], [x + sx * (w / 2 + e * 1.35), y + 0.07 + e * 0.7, z + sz * (d / 2 + e * 1.35)]);
    },
  },
  // Brown brick, white stone trim, slate gables and rows of chimney pots.
  uk: {
    wall: col(0x7d4a35),
    wall2: col(0xa06a48),
    trim: col(0xd9d3c4),
    roof: col(0x43485a),
    ground: col(0x86827a),
    glow: WINDOW,
    top(k, x, z, w, d, y, h) {
      const [a, b] = w >= d ? [0, 1] : [1, 0];
      k.box(this.trim, w + 0.05, 0.035, d + 0.05, x, y, z, 0).box(TEAM, w + 0.055, 0.025, d + 0.055, x, y - 0.03, z, 0);
      k.loft(this.roof, [{ y: y + 0.03, x0: x - w / 2 - 0.02 * b, x1: x + w / 2 + 0.02 * b, z0: z - d / 2 - 0.02, z1: z + d / 2 + 0.02 }, { y: y + 0.03 + h, x0: x - (a ? 0.015 : w / 2), x1: x + (a ? 0.015 : w / 2), z0: z - (b ? 0.015 : d / 2), z1: z + (b ? 0.015 : d / 2) }]);
      // Brick stacks standing at both ends of the ridge.
      for (const s of [-1, 1]) {
        const cx = x + (a ? 0 : s * (w / 2 - 0.09));
        const cz = z + (b ? 0 : s * (d / 2 - 0.09));
        k.box(this.wall, 0.1, h + 0.13, 0.13, cx, y + 0.02, cz, 0).box(this.trim, 0.12, 0.02, 0.15, cx, y + h + 0.14, cz, 0);
        for (const o of [-0.035, 0.035]) k.cyl(RUST, 0.02, 0.016, 0.05, cx, y + h + 0.16, cz + o, 6);
      }
    },
  },
  // Cream limestone under steep blue-grey mansard roofs with dormer windows.
  france: {
    wall: col(0xd3c4a0),
    wall2: col(0xe5dcc4),
    trim: col(0xf0eadb),
    roof: col(0x4c5f78),
    ground: col(0xb0a88f),
    glow: WINDOW,
    top(k, x, z, w, d, y, h) {
      const r = (yy: number, o: number) => ({ y: yy, x0: x - w / 2 + o, x1: x + w / 2 - o, z0: z - d / 2 + o, z1: z + d / 2 - o });
      const i = Math.min(0.09, Math.min(w, d) * 0.16);
      k.box(this.trim, w + 0.07, 0.04, d + 0.07, x, y, z, 0).box(TEAM, w + 0.075, 0.025, d + 0.075, x, y - 0.028, z, 0);
      k.loft(this.roof, [r(y + 0.04, 0), r(y + 0.04 + h * 0.75, i), r(y + 0.04 + h, Math.min(w, d) * 0.42)]).box(STEEL, Math.max(0.05, w - 2 * i + 0.02), 0.018, Math.max(0.05, d - 2 * i + 0.02), x, y + 0.035 + h * 0.75, z, 0);
      const dormer = (dx: number, dz: number, turn: number) => k.at(dx, y + 0.05, dz, turn, () => k.box(this.trim, 0.05, h * 0.5, 0.09, 0, 0, 0, 0).box(this.glow, 0.055, h * 0.3, 0.05, 0, h * 0.08, 0, 0));
      for (let n = Math.floor(d / 0.26), j = 0; j < n; j++) for (const s of [-1, 1]) dormer(x + s * (w / 2 - i * 0.5), z + (j - (n - 1) / 2) * 0.24, s > 0 ? 0 : 180);
      for (let n = Math.floor(w / 0.26), j = 0; j < n; j++) for (const s of [-1, 1]) dormer(x + (j - (n - 1) / 2) * 0.24, z + s * (d / 2 - i * 0.5), s > 0 ? -90 : 90);
    },
  },
  // Ochre walls with green shutters under curved terracotta roofs; bamboo, palms and thatch around them.
  vietnam: {
    wall: col(0xdba63c),
    wall2: col(0xead9a8),
    trim: col(0xf2e7c4),
    roof: col(0x9e4326),
    ground: col(0x9a8a66),
    glow: WINDOW,
    top(k, x, z, w, d, y, h) {
      const r = (yy: number, o: number, c = 0) => ({ y: yy, x0: x - w / 2 - o, x1: x + w / 2 + o, z0: z - d / 2 - o, z1: z + d / 2 + o, c });
      const m = Math.min(w, d);
      const long = w >= d;
      k.box(TEAM, w + 0.03, 0.028, d + 0.03, x, y - 0.03, z, 0).loft(this.roof, [r(y, 0.09), r(y + 0.02, 0.09), r(y + h * 0.45, -m * 0.2), { y: y + h, x0: x - (long ? w / 2 - m * 0.3 : 0.012), x1: x + (long ? w / 2 - m * 0.3 : 0.012), z0: z - (long ? 0.012 : d / 2 - m * 0.3), z1: z + (long ? 0.012 : d / 2 - m * 0.3) }]);
      // Ridge with curled ends.
      const e = (long ? w : d) / 2 - m * 0.3;
      const at = (t: number, yy: number): [number, number, number] => (long ? [x + t, yy, z] : [x, yy, z + t]);
      k.bar(this.trim, 0.02, at(-e, y + h), at(e, y + h));
      for (const s of [-1, 1]) k.bar(this.trim, 0.016, at(s * e, y + h), at(s * (e + 0.07), y + h + 0.07));
    },
  },
};

/** Coconut palm. */
function palm(k: Kit, x: number, z: number, h: number): void {
  const top: [number, number, number] = [x + 0.06, 0.08 + h, z + 0.03];
  k.bar(col(0x7a6242), 0.022, [x, 0.08, z], top, 6);
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const mid: [number, number, number] = [top[0] + Math.cos(a) * 0.13, top[1] + 0.04, top[2] + Math.sin(a) * 0.13];
    k.bar(col(0x4a7a2c), 0.02, top, mid, 3).bar(col(0x3d6a26), 0.014, mid, [top[0] + Math.cos(a) * 0.25, top[1] - 0.06, top[2] + Math.sin(a) * 0.25], 3);
  }
}

/** Wooden house on stilts with a high thatched roof, ladder at the front (+X). */
function stilts(k: Kit, x: number, z: number, w: number, d: number, turn = 0): void {
  const wood = col(0x6e4a2c);
  const straw = col(0xa88a4e);
  k.at(x, 0, z, turn, () => {
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) k.cyl(wood, 0.022, 0.022, 0.24, a * w * 0.44, 0.08, b * d * 0.42, 6);
    k.box(wood, w + 0.08, 0.03, d + 0.08, 0, 0.3, 0, 0).box(col(0x8d6238), w * 0.94, 0.18, d * 0.86, 0, 0.33, 0, 0).box(TEAM, w * 0.96, 0.025, d * 0.88, 0, 0.48, 0, 0);
    for (const e of [-1, 1]) for (const o of [-0.22, 0.22]) k.box(BLACK, 0.1, 0.08, 0.012, o * w, 0.38, e * d * 0.435, 0);
    k.loft(straw, [{ y: 0.47, x0: -w * 0.6, x1: w * 0.6, z0: -d * 0.66, z1: d * 0.66, c: 0.04 }, { y: 0.6, x0: -w * 0.54, x1: w * 0.54, z0: -d * 0.42, z1: d * 0.42, c: 0.03 }, { y: 0.8, x0: -w * 0.44, x1: w * 0.44, z0: -0.025, z1: 0.025 }]).box(wood, w * 0.9, 0.03, 0.05, 0, 0.79, 0, 0);
    for (const e of [-0.05, 0.05]) k.bar(wood, 0.012, [w * 0.5, 0.32, e], [w * 0.5 + 0.18, 0.08, e], 4);
    for (const s of [0.25, 0.5, 0.75]) k.box(wood, 0.03, 0.012, 0.12, w * 0.5 + 0.18 * s, 0.32 - 0.24 * s, 0, 0);
  });
}

/** Fence of sharpened bamboo along x. */
function bamboo(k: Kit, x: number, z: number, len: number, turn = 0, y = 0.08, h = 0.4): void {
  k.at(x, y, z, turn, () => {
    const n = Math.round(len / 0.07);
    for (let i = 0; i < n; i++) {
      const q = -len / 2 + (len / n) * (i + 0.5);
      const t = h * (0.86 + ((i * 37) % 10) * 0.02);
      k.cyl(i % 3 ? col(0x9c9a4a) : col(0x7f8f3f), 0.027, 0.025, t, q, 0, 0, 6).cyl(col(0xd8cf96), 0.025, 0.004, 0.06, q, t, 0, 6);
    }
    k.box(col(0x6e4a2c), len, 0.025, 0.07, 0, h * 0.35, 0, 0).box(col(0x6e4a2c), len, 0.025, 0.07, 0, h * 0.7, 0, 0);
  });
}

interface Mass {
  y?: number;
  floors?: number;
  /** Height of the roof; 0 = none. */
  roof?: number;
  mat?: Mat;
  windows?: boolean;
}

/** A house in the nation's style: plinth, walls with windows on all sides, roof. */
function mass(k: Kit, s: Style, x: number, z: number, w: number, d: number, h: number, o: Mass = {}): void {
  const { y = 0.08, floors = Math.max(1, Math.round(h / 0.24)), roof = 0.2, mat = s.wall, windows = true } = o;
  k.box(s.trim, w + 0.05, 0.05, d + 0.05, x, y, z, 0).box(mat, w, h, d, x, y, z, 0);
  const step = (h - 0.06) / floors;
  if (windows)
    for (let f = 0; f < floors; f++) {
      const wy = y + 0.07 + step * f + step * 0.2;
      const wh = step * 0.5;
      const band = s === STYLES.usa;
      for (const e of [-1, 1]) {
        if (band) k.box(GLASS, w * 0.86, wh, 0.02, x, wy, z + e * (d / 2 + 0.002), 0).box(GLASS, 0.02, wh, d * 0.86, x + e * (w / 2 + 0.002), wy, z, 0);
        const nx = Math.max(1, Math.round(w / 0.17));
        const nz = Math.max(1, Math.round(d / 0.17));
        for (let i = 0; i < nx; i++) {
          const wx = x + ((i + 0.5) / nx - 0.5) * w * 0.94;
          if (!band) k.box(s.trim, 0.09, wh + 0.03, 0.014, wx, wy - 0.015, z + e * (d / 2 + 0.003), 0);
          k.box((i * 7 + f * 3 + (e > 0 ? 1 : 0)) % 3 ? s.glow : GLASS, band ? 0.1 : 0.06, wh, 0.014, wx, wy, z + e * (d / 2 + 0.01), 0);
        }
        for (let i = 0; i < nz; i++) {
          const wz = z + ((i + 0.5) / nz - 0.5) * d * 0.94;
          if (!band) k.box(s.trim, 0.014, wh + 0.03, 0.09, x + e * (w / 2 + 0.003), wy - 0.015, wz, 0);
          k.box((i * 5 + f * 2) % 3 ? s.glow : GLASS, 0.014, wh, band ? 0.1 : 0.06, x + e * (w / 2 + 0.01), wy, wz, 0);
        }
      }
    }
  if (roof) s.top(k, x, z, w, d, y + h, roof);
}

/** Flag pole with the waving national flag. */
function pole(k: Kit, x: number, z: number, h: number, size: number, y = 0.08): void {
  k.cyl(CONCRETE, 0.045, 0.035, 0.04, x, y, z, 8).cyl(STEEL, 0.014, 0.01, h, x, y, z, 6).ball(GOLD, 0.022, x, y + h + 0.01, z).banner(x, y + h - 0.02, z, size);
}

/** Five-pointed star standing upright, facing ±X. */
function star(k: Kit, mat: Mat, x: number, y: number, z: number, r: number): void {
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const p = (t: number, q: number): [number, number, number] => [x, y + Math.sin(a + t) * r * q, z + Math.cos(a + t) * r * q];
    k.solid(mat, [-0.012, 0.012].map((o) => [p(0, 1), p(0.63, 0.38), [x, y, z] as [number, number, number], p(-0.63, 0.38)].map(([px, py, pz]): [number, number, number] => [px + o, py, pz])));
  }
}

/** Cooling tower. */
function cooling(k: Kit, x: number, z: number, r: number, h: number): void {
  const p = [1, 0.84, 0.72, 0.66, 0.68, 0.74];
  for (let i = 0; i < 5; i++) k.cyl(i % 2 ? CONCRETE : GREY, r * p[i], r * p[i + 1], h / 5, x, 0.12 + (h / 5) * i, z, 20);
  for (let i = 0; i < 8; i++) k.at(x, 0.08, z, i * 45, () => k.box(DARK, 0.03, 0.06, 0.05, r * 0.95, 0, 0, 0));
  k.cyl(BLACK, r * 0.66, r * 0.66, 0.012, x, 0.115 + h, z, 20).cyl(TEAM, r * 0.755, r * 0.755, 0.03, x, 0.09 + h, z, 20);
  k.chimneys.push([x, 0.15 + h, z]);
}

/** Tall chimney with red and white rings. */
function striped(k: Kit, x: number, z: number, h: number, r: number, a: Mat = RED, b: Mat = WHITE): void {
  for (let i = 0; i < 6; i++) k.cyl(i % 2 ? a : b, r * (1.2 - i * 0.07), r * (1.13 - i * 0.07), h / 6, x, 0.08 + (h / 6) * i, z, 12);
  k.cyl(FURNACE, r * 0.6, r * 0.6, 0.012, x, 0.08 + h, z, 10);
  k.chimneys.push([x, 0.1 + h, z]);
}

/** Onion dome with a golden tip. */
function onion(k: Kit, mat: Mat, x: number, y: number, z: number, r: number): void {
  k.cyl(mat, r * 0.7, r, r * 0.45, x, y, z, 14).cyl(mat, r, r * 0.86, r * 0.45, x, y + r * 0.45, z, 14).cyl(mat, r * 0.86, r * 0.35, r * 0.6, x, y + r * 0.9, z, 14).cyl(mat, r * 0.35, 0.008, r * 0.75, x, y + r * 1.5, z, 14).ball(GOLD, r * 0.12, x, y + r * 2.3, z);
}

/** Tower with a tented roof. */
function tent(k: Kit, s: Style, x: number, z: number, w: number, h: number, th: number, y = 0.08): void {
  k.box(s.wall, w, h, w, x, y, z, 0).box(s.trim, w + 0.05, 0.05, w + 0.05, x, y + h, z, 0);
  for (const o of [-1, 0, 1]) for (const e of [-1, 1]) k.box(s.wall, w * 0.2, 0.06, 0.03, x + o * w * 0.38, y + h + 0.05, z + e * w * 0.48, 0).box(s.wall, 0.03, 0.06, w * 0.2, x + e * w * 0.48, y + h + 0.05, z + o * w * 0.38, 0);
  k.wedge(s.roof, w * 0.86, w * 0.86, 0.02, 0.02, th, x, y + h + 0.05, z, 0, 0).box(s.glow, w * 0.3, h * 0.2, w + 0.012, x, y + h * 0.6, z, 0).box(s.glow, w + 0.012, h * 0.2, w * 0.3, x, y + h * 0.6, z, 0);
}

/** Half-round hall along x. */
function vault(k: Kit, mat: Mat, x0: number, x1: number, z: number, r: number, h: number, y = 0.08): void {
  k.loft(mat, [0, 0.35, 0.62, 0.83, 0.95, 1].map((t) => ({ y: y + h * t, x0, x1, z0: z - r * Math.sqrt(1 - t * t * 0.985), z1: z + r * Math.sqrt(1 - t * t * 0.985) })));
}

/** Lattice mast narrowing towards the top. */
function lattice(k: Kit, mat: Mat, x: number, z: number, w: number, h: number, curve = 1, y = 0.08, bays = 6): void {
  const f = (t: number) => (w / 2) * (1 - t) ** curve + 0.018;
  const p = (sx: number, sz: number, t: number): [number, number, number] => [x + sx * f(t), y + h * t, z + sz * f(t)];
  for (let i = 0; i < bays; i++) {
    const [a, b] = [i / bays, (i + 1) / bays];
    for (const [s1, s2, t1, t2] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]] as const) {
      k.bar(mat, 0.02, p(s1, s2, a), p(s1, s2, b), 4).bar(mat, 0.011, p(s1, s2, a), p(t1, t2, b), 4).bar(mat, 0.011, p(t1, t2, a), p(s1, s2, b), 4);
    }
  }
}

function hedge(k: Kit, x: number, z: number, w: number, d: number): void {
  k.box(col(0x3f5a2c), w, 0.08, d, x, 0.08, z, 0.02);
}

/** Launcher tubes: `rows` × `cols` around z = 0, raised by `angle`. */
interface Tubes {
  rows: number;
  cols: number;
  r: number;
  len: number;
  angle: number;
  gap?: number;
  skin: Mat;
  box?: boolean;
  tip: Mat;
}
function tubes(k: Kit, x: number, y: number, z: number, t: Tubes): void {
  const g = t.r * 2.25 + (t.gap ?? 0);
  k.tilt(x, y, z, t.angle, () => {
    if (t.box) k.box(t.skin, t.len, g * t.rows + 0.02, g * t.cols + 0.02, t.len * 0.3, -(g * t.rows) / 2 - 0.01, 0, 0.012).box(TEAM, t.len * 0.1, g * t.rows + 0.03, g * t.cols + 0.03, 0, -(g * t.rows) / 2 - 0.015, 0, 0.012);
    for (let i = 0; i < t.rows; i++)
      for (let j = 0; j < t.cols; j++) {
        const ty = (i - (t.rows - 1) / 2) * g;
        const tz = (j - (t.cols - 1) / 2) * g;
        if (!t.box) k.rod(t.skin, 'x', t.r, t.r, t.len, t.len * 0.3, ty, tz, 12).rod(TEAM, 'x', t.r * 1.07, t.r * 1.07, t.len * 0.09, t.len * 0.1, ty, tz, 12).rod(IRON, 'x', t.r * 1.05, t.r * 1.05, t.len * 0.05, t.len * 0.76, ty, tz, 12);
        k.rod(BLACK, 'x', t.r * 0.86, t.r * 0.86, 0.012, t.len * 0.8 + 0.004, ty, tz, 10).rod(t.tip, 'x', t.r * 0.66, t.r * 0.08, t.r * 1.5, t.len * 0.8 + t.r * 0.7, ty, tz, 10);
      }
  });
}

/** Foundation of a one-tile defence in the nation's shape. */
function pad(k: Kit, n: NationId, s: Style): void {
  if (n === 'usa') {
    k.box(s.ground, 0.92, 0.12, 0.92, 0, -0.04, 0, 0.02);
    for (const a of [0, 90, 180, 270]) k.at(0, 0, 0, a, () => { for (const z of [-0.29, 0, 0.29]) k.box(SAND, 0.13, 0.17, 0.27, 0.39, 0.08, z, 0.02).box(IRON, 0.135, 0.012, 0.275, 0.39, 0.16, z, 0); });
  } else if (n === 'russia') {
    k.wedge(GREY, 0.94, 0.94, 0.62, 0.62, 0.24, 0, -0.04, 0, 0, 0.03);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.bar(RUST, 0.02, [x * 0.46, 0.02, z * 0.34], [x * 0.3, 0.22, z * 0.46]).bar(RUST, 0.02, [x * 0.46, 0.2, z * 0.46], [x * 0.3, 0.02, z * 0.36]);
  } else if (n === 'china') {
    k.box(s.wall2, 0.92, 0.12, 0.92, 0, -0.04, 0, 0).box(s.wall, 0.76, 0.16, 0.76, 0, 0.08, 0, 0).box(GOLD, 0.8, 0.025, 0.8, 0, 0.23, 0, 0);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.cyl(s.wall, 0.045, 0.045, 0.28, x * 0.4, 0.06, z * 0.4, 8).ball(GOLD, 0.045, x * 0.4, 0.37, z * 0.4);
  } else if (n === 'vietnam') {
    // Round earthwork held by bamboo.
    k.cyl(col(0x7a6844), 0.47, 0.42, 0.24, 0, -0.04, 0, 16).cyl(col(0x5a7a34), 0.42, 0.4, 0.03, 0, 0.2, 0, 16);
    for (let i = 0; i < 26; i++) k.at(0, 0, 0, (i * 360) / 26, () => k.cyl(i % 3 ? col(0x9c9a4a) : col(0x7f8f3f), 0.03, 0.028, 0.26 + ((i * 7) % 5) * 0.012, 0.45, 0, 0, 6));
    k.hoop(col(0x6e4a2c), 0.475, 0.012, 0, 0.16, 0);
  } else if (n === 'uk') {
    k.cyl(s.trim, 0.48, 0.48, 0.1, 0, -0.04, 0, 6).cyl(s.wall, 0.44, 0.42, 0.2, 0, 0.06, 0, 6).cyl(s.trim, 0.45, 0.45, 0.03, 0, 0.24, 0, 6);
  } else {
    k.cyl(s.wall2, 0.48, 0.45, 0.12, 0, -0.04, 0, 20).cyl(s.wall, 0.42, 0.38, 0.18, 0, 0.08, 0, 20);
    for (let i = 0; i < 8; i++) k.at(0, 0.25, 0, i * 45, () => k.box(s.wall, 0.06, 0.06, 0.13, 0.36, 0, 0, 0));
  }
}

type Make = (k: Kit, s: Style, n: NationId) => void;
type PerNation = Record<NationId, Make>;

/** Yard of the war factory and the hall's gate. */
function yard(k: Kit, x: number): void {
  k.box(DARK, 1.42 - x, 0.02, 1.36, (1.4 + x) / 2, 0.086, 0, 0).hazard(1.38, 0, 0.08, 1.3, 0.09).lamp(1.38, 0.08, 0.85).lamp(1.38, 0.08, -0.85);
}

function runway(k: Kit, z: number): void {
  k.box(DARK, 5.76, 0.02, 1.2, 0, 0.084, z, 0);
  for (let i = 0; i < 10; i++) k.box(WHITE, 0.3, 0.012, 0.05, -2.25 + i * 0.5, 0.1, z, 0);
  for (const e of [-0.56, 0.56]) {
    k.box(TEAM, 5.76, 0.012, 0.04, 0, 0.1, z + e, 0);
    for (let i = 0; i < 14; i++) k.ball(ICE, 0.024, -2.795 + i * 0.43, 0.12, z + e);
  }
  for (const x of [-2.74, 2.74]) for (let i = 0; i < 5; i++) k.box(WHITE, 0.16, 0.012, 0.07, x, 0.1, z - 0.36 + i * 0.18, 0);
}

/** The other half of an airfield beside its runway at `z`: two shelters, marked parking places and fuel tanks. */
function flightLine(k: Kit, s: Style, z: number): void {
  const back = -Math.sign(z);
  k.box(DARK, 2.7, 0.012, 1.24, 1.44, 0.082, back * 0.72, 0);
  for (const x of [0.6, 1.5]) {
    k.at(x, 0, back * 0.82, back * 90, () => {
      vault(k, s.wall2, -0.44, 0.3, 0, 0.38, 0.46);
      k.gate(0.32, 0, 0.56, 0.28);
    });
    k.box(TEAM, 0.28, 0.02, 0.44, x, 0.535, back * 0.88, 0).box(YELLOW, 0.03, 0.012, 0.34, x, 0.096, back * 0.26, 0);
  }
  for (const e of [0.42, 0.98]) k.cyl(WHITE, 0.17, 0.17, 0.3, 2.42, 0.08, back * e, 16).cyl(TEAM, 0.175, 0.175, 0.04, 2.42, 0.26, back * e, 16);
}

function crane(k: Kit, x: number, z: number, h: number, reach: number): void {
  k.box(IRON, 0.2, 0.06, 0.2, x, 0.08, z);
  lattice(k, YELLOW, x, z, 0.14, h, 0.2, 0.12, 6);
  k.box(YELLOW, reach, 0.05, 0.06, x + reach * 0.32, h + 0.1, z, 0).box(IRON, 0.14, 0.12, 0.12, x - reach * 0.16, h + 0.02, z).bar(DARK, 0.007, [x + reach * 0.7, h + 0.1, z], [x + reach * 0.7, h * 0.55, z]).box(TEAM, 0.14, 0.09, 0.14, x + reach * 0.7, h * 0.46, z);
}

const cross = (k: Kit, x: number, y: number, z: number, r: number) => k.box(RED, r * 2, 0.012, r * 0.62, x, y, z, 0).box(RED, r * 0.62, 0.013, r * 2, x, y, z, 0);

const HEADQUARTERS: PerNation = {
  usa(k, s) {
    // Five-sided ring of offices around a white dome, landing pad in front.
    const [cx, cz] = [-0.32, 0];
    for (let i = 0; i < 5; i++)
      k.at(cx, 0, cz, i * 72, () => {
        for (const [r, w, h] of [[0.86, 1.36, 0.5], [0.56, 0.92, 0.62]] as const) {
          k.box(s.wall, 0.24, h, w, r - 0.12, 0.08, 0, 0).box(s.wall2, 0.28, 0.05, w + 0.03, r - 0.12, 0.08 + h, 0, 0).box(TEAM, 0.1, 0.012, w * 0.8, r - 0.12, 0.13 + h, 0, 0);
          for (const y of [0.2, 0.38]) k.box(GLASS, 0.02, 0.08, w * 0.86, r + 0.002, y, 0, 0).box(ICE, 0.024, 0.05, w * 0.3, r + 0.002, y + 0.015, w * 0.18, 0);
        }
      });
    k.cyl(WHITE, 0.3, 0.3, 0.72, cx, 0.08, cz, 20).cyl(s.trim, 0.33, 0.33, 0.04, cx, 0.8, cz, 20);
    for (let i = 0; i < 12; i++) k.at(cx, 0.84, cz, i * 30, () => k.cyl(WHITE, 0.022, 0.022, 0.2, 0.26, 0, 0, 6));
    k.cyl(WHITE, 0.2, 0.2, 0.22, cx, 0.84, cz, 16).cyl(WHITE, 0.3, 0.3, 0.035, cx, 1.04, cz, 20).dome(WHITE, 0.27, cx, 1.07, cz, 1.05, 20).cyl(WHITE, 0.06, 0.05, 0.12, cx, 1.34, cz, 10).dome(TEAM, 0.06, cx, 1.46, cz, 1, 10);
    k.cyl(DARK, 0.42, 0.42, 0.02, 0.98, 0.085, 0, 26).hoop(YELLOW, 0.38, 0.018, 0.98, 0.1, 0);
    for (const z of [-0.12, 0.12]) k.box(WHITE, 0.32, 0.012, 0.06, 0.98, 0.1, z, 0);
    k.box(WHITE, 0.06, 0.012, 0.2, 0.98, 0.1, 0, 0);
    pole(k, 1.2, -1.15, 1.55, 0.62);
    k.antenna(-1.25, 0.08, 1.2, 1.2).silo(s.wall2, 1.15, 1.12, 0.17, 0.3);
    hedge(k, 0.75, 1.25, 0.5, 0.1);
  },
  russia(k, s) {
    // Red fortress: walls with swallow-tail battlements, green tent roofs, a tall gate tower and a golden dome.
    for (const e of [-1, 1]) {
      k.box(s.wall, 2.4, 0.42, 0.14, 0, 0.08, e * 1.2, 0).box(s.trim, 2.4, 0.025, 0.16, 0, 0.4, e * 1.2, 0).box(s.wall, 0.14, 0.42, 2.4, e * 1.2, 0.08, 0, 0).box(s.trim, 0.16, 0.025, 2.4, e * 1.2, 0.4, 0, 0);
      for (let i = 0; i < 11; i++) k.box(s.wall, 0.1, 0.1, 0.08, -1 + i * 0.2, 0.5, e * 1.2, 0).box(s.wall, 0.08, 0.1, 0.1, e * 1.2, 0.5, -1 + i * 0.2, 0);
      tent(k, s, 1.2, e * 1.2, 0.34, 0.66, 0.42);
      tent(k, s, -1.2, e * 1.2, 0.34, 0.66, 0.42);
    }
    // Gate tower with clock, spire and star.
    k.box(s.wall, 0.5, 1.0, 0.5, 1.12, 0.08, 0, 0).box(DARK, 0.02, 0.34, 0.24, 1.372, 0.08, 0, 0).box(s.trim, 0.55, 0.05, 0.55, 1.12, 1.08, 0, 0).box(s.wall, 0.36, 0.3, 0.36, 1.12, 1.13, 0, 0).rod(WHITE, 'x', 0.12, 0.12, 0.38, 1.12, 1.28, 0, 16).rod(GOLD, 'x', 0.135, 0.135, 0.36, 1.12, 1.28, 0, 16);
    k.box(s.trim, 0.4, 0.04, 0.4, 1.12, 1.43, 0, 0).wedge(s.roof, 0.34, 0.34, 0.03, 0.03, 0.5, 1.12, 1.47, 0, 0, 0);
    star(k, ['glow', 2.6, 0.25, 0.15], 1.12, 2.06, 0, 0.12);
    // Senate block with its dome, white cathedral with onion domes.
    mass(k, s, -0.36, -0.4, 1.1, 0.9, 0.62, { mat: STYLES.russia.wall2, roof: 0.18 });
    k.cyl(s.wall2, 0.24, 0.24, 0.16, -0.36, 0.84, -0.4, 18).dome(s.roof, 0.24, -0.36, 1, -0.4, 0.8, 18).cyl(STEEL, 0.012, 0.008, 0.3, -0.36, 1.18, -0.4, 6).box(TEAM, 0.18, 0.1, 0.012, -0.27, 1.36, -0.4, 0);
    k.box(WHITE, 0.5, 0.6, 0.46, -0.3, 0.08, 0.62, 0).box(TEAM, 0.52, 0.03, 0.48, -0.3, 0.62, 0.62, 0);
    for (const [x, z, r] of [[0, 0, 0.15], [0.17, 0.15, 0.085], [-0.17, 0.15, 0.085], [0.17, -0.15, 0.085], [-0.17, -0.15, 0.085]]) { k.cyl(WHITE, r * 0.72, r * 0.72, r * 1.5, -0.3 + x, 0.66, 0.62 + z, 12); onion(k, GOLD, -0.3 + x, 0.66 + r * 1.5, 0.62 + z, r); }
    pole(k, 0.62, -0.95, 1.55, 0.62);
    k.antenna(-1.0, 0.08, 0, 1.3);
  },
  china(k, s) {
    // Gate of a palace: red terrace with arches, marble stairs, two storeys of golden roofs.
    k.box(WHITE, 2.1, 0.08, 2.5, -0.3, 0.08, 0, 0).box(s.wall, 1.5, 0.5, 2.3, -0.46, 0.12, 0, 0).box(GOLD, 1.56, 0.05, 2.36, -0.46, 0.6, 0, 0);
    for (const z of [-0.8, -0.4, 0, 0.4, 0.8]) k.box(BLACK, 0.02, z ? 0.24 : 0.32, z ? 0.16 : 0.22, 0.295, 0.16, z, 0).rod(BLACK, 'x', z ? 0.08 : 0.11, z ? 0.08 : 0.11, 0.02, 0.295, z ? 0.4 : 0.48, z, 12);
    for (let i = 0; i < 12; i++) k.box(WHITE, 0.03, 0.09, 0.03, 0.28, 0.65, -1.1 + i * 0.2, 0);
    k.box(WHITE, 0.03, 0.02, 2.3, 0.28, 0.73, 0, 0);
    mass(k, s, -0.5, 0, 1.0, 1.75, 0.3, { y: 0.65, floors: 1, roof: 0.26 });
    for (const z of [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8]) k.cyl(RED, 0.035, 0.035, 0.32, 0.07, 0.65, z, 8);
    mass(k, s, -0.5, 0, 0.62, 1.2, 0.2, { y: 1.14, floors: 1, roof: 0.34 });
    // Stairs and square, lanterns, bronze lions.
    for (let i = 0; i < 4; i++) k.box(WHITE, 0.1, 0.02 + (3 - i) * 0.02, 0.6, 0.66 + i * 0.08, 0.08, 0, 0);
    k.box(s.ground, 0.62, 0.02, 1.9, 1.08, 0.085, 0, 0);
    for (const z of [-0.5, 0.5]) {
      k.box(WHITE, 0.14, 0.1, 0.14, 0.9, 0.08, z, 0).box(BRASS, 0.12, 0.09, 0.08, 0.9, 0.18, z, 0.02).ball(BRASS, 0.06, 0.95, 0.31, z);
      k.cyl(WHITE, 0.05, 0.045, 0.85, 1.2, 0.08, z * 1.7, 8).box(WHITE, 0.05, 0.06, 0.3, 1.2, 0.72, z * 1.7, 0).ball(GOLD, 0.05, 1.2, 0.97, z * 1.7);
    }
    for (const z of [-1.18, 1.18]) k.bar(DARK, 0.008, [0.28, 0.62, z * 0.9], [0.44, 0.6, z * 0.9]).ball(['glow', 2.6, 0.35, 0.15], 0.06, 0.44, 0.52, z * 0.9);
    pole(k, 1.18, 0, 1.6, 0.64);
    k.antenna(-1.32, 0.08, 1.25, 1.35).silo(TEAM, -1.28, -1.24, 0.14, 0.3);
  },
  uk(k, s) {
    // Long parliament hall with pinnacles and the clock tower.
    const stone = col(0xc2a878);
    const hall: Style = { ...s, wall: stone, wall2: stone };
    mass(k, hall, -0.62, 0.1, 0.9, 2.2, 0.72, { roof: 0.34 });
    for (let i = 0; i < 9; i++) for (const x of [-1.08, -0.16]) k.box(stone, 0.06, 0.86, 0.05, x, 0.08, -0.96 + i * 0.265, 0).wedge(stone, 0.05, 0.05, 0.005, 0.005, 0.14, x, 0.94, -0.96 + i * 0.265, 0, 0);
    k.box(stone, 0.5, 1.2, 0.5, -0.66, 0.08, 1.05, 0).box(s.trim, 0.54, 0.04, 0.54, -0.66, 1.28, 1.05, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(stone, 0.08, 0.2, 0.08, -0.66 + x * 0.22, 1.28, 1.05 + z * 0.22, 0).wedge(s.roof, 0.09, 0.09, 0.005, 0.005, 0.16, -0.66 + x * 0.22, 1.48, 1.05 + z * 0.22, 0, 0);
    // Clock tower.
    const [tx, tz] = [0.36, -1.0];
    k.box(stone, 0.36, 1.35, 0.36, tx, 0.08, tz, 0);
    for (const o of [-0.12, 0, 0.12]) for (const y of [0.2, 0.58, 0.96]) k.box(DARK, 0.03, 0.3, 0.37, tx + o, y, tz, 0).box(DARK, 0.37, 0.3, 0.03, tx, y, tz + o, 0);
    k.box(stone, 0.44, 0.4, 0.44, tx, 1.43, tz, 0).box(GOLD, 0.46, 0.03, 0.46, tx, 1.43, tz, 0).box(GOLD, 0.46, 0.03, 0.46, tx, 1.8, tz, 0);
    for (const a of ['x', 'z'] as const) k.rod(DARK, a, 0.17, 0.17, 0.445, tx, 1.63, tz, 18).rod(['glow', 1.7, 1.6, 1.2], a, 0.15, 0.15, 0.452, tx, 1.63, tz, 18);
    for (const e of [-1, 1]) k.box(BLACK, 0.012, 0.13, 0.016, tx + e * 0.23, 1.63, tz, 0).box(BLACK, 0.012, 0.016, 0.09, tx + e * 0.23, 1.63, tz + 0.045, 0).box(BLACK, 0.016, 0.13, 0.012, tx, 1.63, tz + e * 0.23, 0).box(BLACK, 0.09, 0.016, 0.012, tx + 0.045, 1.63, tz + e * 0.23, 0);
    k.wedge(s.roof, 0.42, 0.42, 0.2, 0.2, 0.2, tx, 1.83, tz, 0, 0).box(GOLD, 0.22, 0.1, 0.22, tx, 2.03, tz, 0).wedge(s.roof, 0.2, 0.2, 0.01, 0.01, 0.3, tx, 2.13, tz, 0, 0).ball(GOLD, 0.03, tx, 2.46, tz);
    // Forecourt: lawn, arch, red phone boxes.
    k.box(col(0x5f7f3f), 0.72, 0.025, 1.1, 0.9, 0.085, 0.25, 0).hoop(s.trim, 0.2, 0.02, 0.9, 0.11, 0.25);
    k.box(stone, 0.1, 0.5, 0.14, 1.3, 0.08, 0.04, 0).box(stone, 0.1, 0.5, 0.14, 1.3, 0.08, 0.46, 0).box(stone, 0.13, 0.14, 0.62, 1.3, 0.56, 0.25, 0).box(TEAM, 0.14, 0.04, 0.5, 1.3, 0.62, 0.25, 0);
    for (const z of [-0.45, 1.15]) k.box(RED, 0.1, 0.2, 0.1, 1.28, 0.08, z, 0.01).box(GLASS, 0.104, 0.12, 0.06, 1.28, 0.12, z, 0);
    pole(k, 0.9, 1.2, 1.55, 0.62);
    k.antenna(-1.3, 0.08, -1.28, 1.2);
  },
  france(k, s) {
    // Palace around a court of honour, with the iron tower rising out of it.
    mass(k, s, -1.0, 0, 0.6, 2.4, 0.56, { roof: 0.26 });
    for (const e of [-1, 1]) mass(k, s, -0.1, e * 1.0, 1.24, 0.46, 0.46, { roof: 0.24 });
    mass(k, s, -1.0, 0, 0.7, 0.7, 0.74, { roof: 0.38 });
    k.cyl(s.roof, 0.05, 0.02, 0.2, -1.0, 1.2, 0, 8);
    const iron = col(0x6b4c36);
    const [x, z] = [0.1, 0];
    // Four legs with arches, two platforms, spire.
    lattice(k, iron, x, z, 0.86, 2.3, 2.1, 0.08, 11);
    for (const [w, y] of [[0.62, 0.42], [0.34, 0.86]]) k.box(iron, w, 0.05, w, x, y, z, 0).box(TEAM, w + 0.03, 0.022, w + 0.03, x, y + 0.045, z, 0).box(['glow', 2.2, 1.5, 0.5], w * 0.96, 0.012, w * 0.96, x, y + 0.07, z, 0);
    k.box(iron, 0.12, 0.05, 0.12, x, 2.2, z, 0).cyl(STEEL, 0.016, 0.006, 0.26, x, 2.25, z, 6).ball(['glow', 3, 2.4, 1.4], 0.035, x, 2.53, z);
    // Garden, gate and lanterns.
    for (const e of [-1, 1]) {
      hedge(k, 0.98, e * 0.42, 0.5, 0.2);
      k.box(s.trim, 0.1, 0.32, 0.1, 1.32, 0.08, e * 0.2, 0).ball(GOLD, 0.05, 1.32, 0.44, e * 0.2).box(DARK, 0.02, 0.18, 0.9, 1.32, 0.1, e * 0.72, 0).box(GOLD, 0.024, 0.02, 0.9, 1.32, 0.28, e * 0.72, 0);
    }
    k.cyl(s.trim, 0.13, 0.13, 0.04, 0.98, 0.08, 0, 16).cyl(ICE, 0.1, 0.1, 0.012, 0.98, 0.115, 0, 16);
    pole(k, 0.92, -1.1, 1.55, 0.62);
    k.antenna(0.95, 0.08, 1.2, 0.9);
  },
  vietnam(k, s) {
    // Flag tower of the old citadel, long ochre hall, lotus pond and palms.
    const brick = col(0x8a5a3c);
    const [x, z] = [0.62, -0.55];
    for (const [w, y, h] of [[1.3, 0.08, 0.3], [0.98, 0.38, 0.28], [0.68, 0.66, 0.26]] as const) {
      k.wedge(brick, w, w, w - 0.06, w - 0.06, h, x, y, z, 0, 0).box(s.trim, w, 0.03, w, x, y + h - 0.015, z, 0);
      for (let i = 0; i < 7; i++) for (const e of [-1, 1]) k.box(brick, 0.06, 0.06, 0.03, x + (i / 6 - 0.5) * (w - 0.1), y + h, z + e * (w / 2 - 0.03), 0).box(brick, 0.03, 0.06, 0.06, x + e * (w / 2 - 0.03), y + h, z + (i / 6 - 0.5) * (w - 0.1), 0);
    }
    k.box(BLACK, 0.02, 0.18, 0.16, x + 0.64, 0.08, z, 0).box(BLACK, 0.02, 0.15, 0.13, x + 0.48, 0.4, z, 0).rod(BLACK, 'x', 0.08, 0.08, 0.02, x + 0.64, 0.26, z, 12);
    k.cyl(brick, 0.21, 0.15, 0.78, x, 0.92, z, 8).cyl(s.trim, 0.2, 0.2, 0.035, x, 1.7, z, 8).cyl(brick, 0.19, 0.17, 0.2, x, 1.73, z, 8).cyl(s.trim, 0.21, 0.21, 0.03, x, 1.93, z, 8).cyl(s.roof, 0.21, 0.05, 0.1, x, 1.96, z, 8);
    for (let i = 0; i < 8; i++) k.at(x, 1.77, z, i * 45, () => k.box(WINDOW, 0.012, 0.1, 0.06, 0.18, 0, 0, 0));
    pole(k, x, z, 0.92, 0.82, 2.02);
    // Government hall: raised middle, arcade with columns.
    mass(k, s, -0.78, 0, 0.82, 2.3, 0.5, { roof: 0.3 });
    mass(k, s, -0.74, 0, 0.95, 0.72, 0.68, { roof: 0.34 });
    for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 1) k.cyl(s.trim, 0.03, 0.03, 0.46, -0.3, 0.08, -1.04 + i * 0.26, 8);
    k.box(DARK, 0.02, 0.26, 0.2, -0.255, 0.08, 0, 0);
    // Pond with the pagoda on one pillar.
    k.cyl(s.trim, 0.46, 0.46, 0.04, 0.72, 0.08, 0.72, 20).cyl(col(0x3a6a6a), 0.41, 0.41, 0.012, 0.72, 0.115, 0.72, 20).cyl(s.wall2, 0.07, 0.07, 0.2, 0.72, 0.1, 0.72, 12).box(col(0x6e4a2c), 0.34, 0.03, 0.34, 0.72, 0.3, 0.72, 0);
    mass(k, s, 0.72, 0.72, 0.26, 0.26, 0.13, { y: 0.33, floors: 1, roof: 0.2 });
    for (const [a, b] of [[0.48, 0.9], [0.95, 0.96], [0.98, 0.52], [0.5, 0.5]]) k.cyl(col(0x4a8a4a), 0.05, 0.05, 0.008, a, 0.128, b, 8).cyl(col(0xe58aa8), 0.022, 0.03, 0.03, a, 0.134, b, 6);
    palm(k, 1.28, 0.2, 0.7);
    palm(k, 0.14, 1.24, 0.8);
    palm(k, -0.12, -1.26, 0.75);
    k.antenna(-1.28, 0.08, 1.26, 1.2);
  },
};

const POWER: PerNation = {
  usa(k, s) {
    // Clean gas turbine block next to a field of solar panels.
    mass(k, s, -0.5, -0.42, 0.72, 0.9, 0.42);
    for (const z of [-0.72, -0.42, -0.12]) { k.cyl(STEEL, 0.07, 0.06, 1.15, 0.02, 0.08, z, 12).cyl(TEAM, 0.074, 0.072, 0.08, 0.02, 1.0, z, 12).cyl(BLACK, 0.045, 0.045, 0.012, 0.02, 1.225, z, 10); k.chimneys.push([0.02, 1.26, z]); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const [x, z] = [-0.55 + i * 0.55, 0.36 + j * 0.42];
      k.cyl(IRON, 0.02, 0.02, 0.16, x, 0.08, z, 6).tilt(x, 0.28, z, -28, () => { k.box(PANEL, 0.36, 0.02, 0.36, 0, 0, 0, 0).box(STEEL, 0.38, 0.012, 0.38, 0, -0.012, 0, 0); for (const o of [-0.09, 0, 0.09]) k.box(ICE, 0.35, 0.004, 0.006, 0, 0.02, o, 0); });
    }
    for (const z of [-0.7, -0.36]) k.box(WHITE, 0.46, 0.2, 0.24, 0.56, 0.08, z, 0.01).box(TEAM, 0.47, 0.03, 0.245, 0.56, 0.2, z, 0).box(LIME, 0.012, 0.04, 0.04, 0.795, 0.16, z, 0);
    pole(k, 0.84, 0.08, 0.95, 0.36);
  },
  russia(k, s) {
    cooling(k, -0.44, -0.42, 0.44, 1.15);
    cooling(k, 0.5, -0.46, 0.38, 0.98);
    mass(k, s, -0.2, 0.55, 1.2, 0.5, 0.42, { roof: 0.16 });
    striped(k, 0.72, 0.42, 1.45, 0.09);
    k.pipe(RUST, 0.04, [-0.4, 0.3, 0], [-0.4, 0.3, 0.2], [-0.2, 0.3, 0.34]);
    pole(k, 0.72, 0.84, 0.95, 0.36);
  },
  china(k, s) {
    // White reactor with a golden belt, red hall, one very tall chimney.
    k.cyl(WHITE, 0.42, 0.4, 0.62, -0.38, 0.08, -0.36, 24).cyl(GOLD, 0.415, 0.415, 0.05, -0.38, 0.6, -0.36, 24).dome(WHITE, 0.4, -0.38, 0.7, -0.36, 0.75, 24).cyl(TEAM, 0.09, 0.07, 0.06, -0.38, 0.98, -0.36, 12);
    for (let i = 0; i < 8; i++) k.at(-0.38, 0.08, -0.36, i * 45, () => k.box(RED, 0.05, 0.5, 0.05, 0.42, 0, 0, 0));
    mass(k, s, 0.42, -0.4, 0.55, 0.7, 0.3, { roof: 0.22 });
    mass(k, s, -0.3, 0.52, 0.95, 0.42, 0.3, { roof: 0.2 });
    striped(k, 0.48, 0.42, 1.6, 0.1, RED, col(0xe8d9b0));
    k.pipe(BRASS, 0.035, [-0.1, 0.4, -0.2], [0.14, 0.4, -0.2], [0.2, 0.3, -0.3]);
    pole(k, 0.82, 0.8, 0.95, 0.36);
  },
  uk(k, s) {
    // Brick power station with a white chimney on every corner.
    mass(k, s, 0, 0, 1.1, 1.0, 0.6, { roof: 0.1, floors: 2 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.box(s.wall, 0.36, 0.82, 0.36, x * 0.55, 0.08, z * 0.52, 0).box(s.trim, 0.39, 0.035, 0.39, x * 0.55, 0.88, z * 0.52, 0).box(s.wall2, 0.28, 0.1, 0.28, x * 0.55, 0.9, z * 0.52, 0);
      k.cyl(col(0xe8e2d2), 0.105, 0.075, 0.75, x * 0.55, 1.0, z * 0.52, 14).cyl(TEAM, 0.088, 0.086, 0.05, x * 0.55, 1.6, z * 0.52, 14).cyl(BLACK, 0.055, 0.055, 0.012, x * 0.55, 1.745, z * 0.52, 10);
      k.chimneys.push([x * 0.55, 1.78, z * 0.52]);
    }
    for (let i = 0; i < 5; i++) k.box(s.wall2, 0.04, 0.6, 0.06, 0.56, 0.08, -0.28 + i * 0.14, 0);
    pole(k, 0.86, -0.86, 0.9, 0.36);
  },
  france(k, s) {
    // Two reactor buildings with shallow domes and one big cooling tower.
    cooling(k, -0.4, -0.4, 0.5, 1.3);
    for (const z of [-0.5, 0.2]) k.cyl(s.wall2, 0.25, 0.25, 0.55, 0.45, 0.08, z, 20).cyl(TEAM, 0.255, 0.255, 0.04, 0.45, 0.56, z, 20).dome(s.trim, 0.25, 0.45, 0.63, z, 0.5, 20).cyl(FURNACE, 0.252, 0.252, 0.016, 0.45, 0.3, z, 20);
    mass(k, s, -0.36, 0.56, 0.95, 0.46, 0.3, { roof: 0.18 });
    k.pipe(STEEL, 0.035, [0.45, 0.4, -0.2], [0.1, 0.4, -0.2], [-0.05, 0.25, -0.2]);
    pole(k, 0.5, 0.76, 0.95, 0.36);
  },
  vietnam(k, s) {
    // Hydroelectric dam: curved wall, open spillway, water in front.
    const rock = col(0x6d6a58);
    k.box(col(0x2f6f86), 0.72, 0.04, 1.6, -0.5, 0.08, 0, 0).loft(CONCRETE, [{ y: 0.08, x0: -0.28, x1: 0.34, z0: -0.8, z1: 0.8 }, { y: 0.8, x0: -0.28, x1: -0.08, z0: -0.8, z1: 0.8 }]).box(col(0x2f7f96), 0.62, 0.6, 1.5, -0.56, 0.1, 0, 0).box(s.trim, 0.26, 0.05, 1.66, -0.18, 0.8, 0, 0).box(TEAM, 0.27, 0.03, 1.67, -0.18, 0.77, 0, 0);
    for (let i = 0; i < 6; i++) k.box(CONCRETE, 0.24, 0.2, 0.05, -0.18, 0.84, -0.7 + i * 0.28, 0).box(YELLOW, 0.05, 0.14, 0.2, -0.14, 0.84, -0.56 + Math.min(i, 4) * 0.28, 0);
    // Falling water and foam.
    for (const z of [-0.42, -0.14, 0.14]) k.solid(col(0xcfe6ee), [z - 0.09, z + 0.09].map((o) => [[-0.08, 0.83, o], [0.36, 0.1, o], [0.42, 0.1, o], [-0.05, 0.86, o]] as [number, number, number][])).box(WHITE, 0.2, 0.05, 0.22, 0.44, 0.1, z, 0.02);
    k.box(col(0x3d8aa0), 0.42, 0.025, 1.0, 0.62, 0.085, -0.14, 0);
    mass(k, s, 0.52, 0.62, 0.6, 0.36, 0.28, { floors: 1, roof: 0.2 });
    for (const e of [-1, 1]) k.wedge(rock, 0.6, 0.22, 0.34, 0.1, 0.66, -0.1, 0.08, e * 0.84, 0, 0.05);
    lattice(k, STEEL, 0.78, -0.78, 0.2, 1.1, 0.8, 0.08, 5);
    for (const y of [0.85, 1.05]) k.box(STEEL, 0.02, 0.02, 0.42, 0.78, y, -0.78, 0);
    k.ball(FURNACE, 0.02, 0.78, 1.2, -0.78);
    pole(k, 0.84, 0.32, 0.95, 0.38);
  },
};

/** Lumps of ore lying on a conveyor; they travel along it. */
export function lumps(k: Kit, n: number): void {
  for (let i = 0; i < n; i++) k.ball(BRASS, 0.05 + (i % 2) * 0.012, i * 0.16, 0.075, i % 2 ? 0.025 : -0.025);
}

/** Small excavator that swings between the heap and the conveyor. */
function digger(k: Kit, x: number, z: number): void {
  k.box(DARK, 0.24, 0.06, 0.2, x, 0.08, z, 0.02);
  k.on('dig', x, 0.14, z, () =>
    k.box(YELLOW, 0.2, 0.12, 0.16, x, 0.14, z - 0.02, 0.02).box(GLASS, 0.07, 0.08, 0.06, x + 0.05, 0.25, z, 0).bar(YELLOW, 0.022, [x, 0.22, z + 0.04], [x, 0.46, z + 0.2], 6).bar(YELLOW, 0.018, [x, 0.46, z + 0.2], [x, 0.26, z + 0.33], 6).wedge(IRON, 0.1, 0.12, 0.12, 0.14, 0.09, x, 0.2, z + 0.34),
  );
}

function pit(k: Kit, x: number, z: number, turn: number, own = false): void {
  if (!own) digger(k, x + 0.42, z - 0.34);
  k.on('belt', 0, 0, 0, () => k.at(x, 0.08, z, turn, () => k.tilt(-0.3, 0.02, 0, 24, () => lumps(k, 5))), (156 * Math.PI) / 180);
  k.at(x, 0.08, z, turn, () => {
    k.tilt(-0.3, 0.02, 0, 24, () => k.box(IRON, 0.95, 0.04, 0.2, 0.4, 0, 0, 0).box(YELLOW, 0.95, 0.07, 0.025, 0.4, -0.01, 0.11, 0).box(YELLOW, 0.95, 0.07, 0.025, 0.4, -0.01, -0.11, 0).box(BRASS, 0.8, 0.02, 0.12, 0.4, 0.04, 0, 0));
    k.cyl(BRASS, 0.2, 0.04, 0.14, -0.4, 0, 0, 7);
  });
}

/** Winding tower with its wheel over a mine shaft. */
function headframe(k: Kit, mat: Mat, x: number, z: number, h: number): void {
  for (const e of [-0.14, 0.14]) {
    k.bar(mat, 0.03, [x - 0.14, 0.08, z + e], [x, h, z + e * 0.5]).bar(mat, 0.03, [x + 0.42, 0.08, z + e], [x, h, z + e * 0.5]).bar(mat, 0.02, [x - 0.08, h * 0.5, z + e * 0.8], [x + 0.21, h * 0.5, z + e * 0.8]);
  }
  k.on('wheel', x, h + 0.04, z, () => {
    k.rod(DARK, 'z', 0.19, 0.19, 0.03, x, h + 0.04, z, 18).rod(TEAM, 'z', 0.15, 0.15, 0.04, x, h + 0.04, z, 18);
    // Spokes show that it turns.
    k.box(YELLOW, 0.32, 0.035, 0.05, x, h + 0.0225, z, 0).box(YELLOW, 0.035, 0.32, 0.05, x, h - 0.12, z, 0);
  });
  k.rod(DARK, 'z', 0.03, 0.03, 0.2, x, h + 0.04, z, 8).box(DARK, 0.26, 0.1, 0.26, x - 0.02, 0.08, z);
  k.bar(DARK, 0.008, [x - 0.14, h, z], [x - 0.08, 0.12, z]);
}

const EXTRACTOR: PerNation = {
  usa(k, s) {
    mass(k, s, -0.42, -0.45, 0.8, 0.7, 0.5);
    for (const x of [0.28, 0.62]) k.silo(STEEL, x, -0.62, 0.16, 0.72);
    k.pipe(STEEL, 0.03, [0.28, 0.95, -0.62], [0, 0.95, -0.55], [-0.2, 0.72, -0.5]);
    pit(k, 0.2, 0.35, 180);
    k.box(YELLOW, 0.36, 0.16, 0.24, 0.6, 0.14, 0.72, 0.02).box(YELLOW, 0.14, 0.2, 0.22, 0.44, 0.2, 0.72, 0.02).rod(DARK, 'z', 0.09, 0.09, 0.28, 0.5, 0.16, 0.72, 10).rod(DARK, 'z', 0.09, 0.09, 0.28, 0.74, 0.16, 0.72, 10);
    k.stack(-0.75, 0.05, 0.95, 0.07);
    pole(k, -0.8, 0.8, 0.85, 0.32);
  },
  russia(k, s) {
    headframe(k, RUST, -0.3, -0.36, 1.35);
    mass(k, s, 0.5, -0.5, 0.6, 0.6, 0.42, { roof: 0.18 });
    pit(k, 0.1, 0.42, 180);
    striped(k, -0.76, -0.74, 1.3, 0.08);
    k.cyl(RUST, 0.4, 0.06, 0.26, -0.55, 0.08, 0.55, 9);
    pole(k, 0.8, 0.8, 0.85, 0.32);
  },
  china(k, s) {
    // Turning kiln on piers.
    mass(k, s, -0.55, -0.5, 0.6, 0.62, 0.42, { roof: 0.22 });
    k.on('kiln', -0.2, 0.42, 0.1, () => k.tilt(-0.2, 0.42, 0.1, -9, () => k.rod(RUST, 'x', 0.13, 0.13, 1.1, 0.4, 0, 0, 16).rod(STEEL, 'x', 0.15, 0.15, 0.05, 0.1, 0, 0, 16).rod(STEEL, 'x', 0.15, 0.15, 0.05, 0.7, 0, 0, 16).rod(FURNACE, 'x', 0.1, 0.1, 0.02, 0.955, 0, 0, 14).box(YELLOW, 1.0, 0.03, 0.06, 0.4, 0.12, 0, 0).box(YELLOW, 1.0, 0.03, 0.06, 0.4, -0.15, 0, 0)), (-9 * Math.PI) / 180);
    for (const x of [-0.08, 0.5]) k.box(CONCRETE, 0.12, 0.2, 0.3, x, 0.08, 0.1, 0);
    k.silo(WHITE, 0.5, -0.6, 0.17, 0.5).silo(TEAM, 0.8, -0.36, 0.12, 0.36);
    pit(k, 0.1, 0.62, 180);
    striped(k, -0.78, 0.1, 1.2, 0.07);
    pole(k, 0.82, 0.8, 0.85, 0.32);
  },
  uk(k, s) {
    headframe(k, s.wall2, 0.1, -0.5, 1.1);
    mass(k, s, -0.55, -0.45, 0.6, 0.8, 0.4, { roof: 0.24 });
    k.cyl(s.wall, 0.11, 0.075, 1.35, -0.72, 0.08, 0.32, 10).cyl(s.trim, 0.09, 0.09, 0.05, -0.72, 1.4, 0.32, 10);
    k.chimneys.push([-0.72, 1.48, 0.32]);
    pit(k, 0.2, 0.42, 180);
    k.cyl(DARK, 0.3, 0.05, 0.2, 0.68, 0.08, -0.6, 9);
    pole(k, 0.82, 0.82, 0.85, 0.32);
  },
  france(k, s) {
    // Blast stoves: a row of steel cylinders with domes beside the works.
    for (const z of [-0.66, -0.36, -0.06]) k.cyl(STEEL, 0.13, 0.13, 0.75, 0.05, 0.08, z, 14).dome(s.roof, 0.13, 0.05, 0.83, z, 1, 14).cyl(TEAM, 0.135, 0.135, 0.06, 0.05, 0.6, z, 14);
    k.pipe(STEEL, 0.04, [0.05, 0.98, -0.66], [0.05, 1.06, -0.36], [0.05, 0.98, -0.06]);
    mass(k, s, -0.55, -0.42, 0.6, 0.8, 0.42, { roof: 0.24 });
    k.wedge(IRON, 0.44, 0.44, 0.24, 0.24, 0.7, 0.56, 0.08, -0.4).cyl(FURNACE, 0.1, 0.1, 0.02, 0.56, 0.78, -0.4).box(FURNACE, 0.02, 0.1, 0.16, 0.79, 0.12, -0.4, 0);
    k.chimneys.push([0.56, 0.85, -0.4]);
    pit(k, 0.1, 0.45, 180);
    pole(k, 0.82, 0.8, 0.85, 0.32);
  },
  vietnam(k) {
    // Open-cast mine: terraces in red earth, a bucket excavator, sheds on stilts.
    const earth = col(0x9a5a34);
    k.cyl(earth, 0.56, 0.5, 0.08, -0.32, 0.08, -0.3, 18).cyl(col(0x84492a), 0.42, 0.36, 0.09, -0.32, 0.15, -0.3, 18).cyl(col(0x6d3c22), 0.28, 0.2, 0.1, -0.32, 0.23, -0.3, 18).ball(BRASS, 0.07, -0.32, 0.34, -0.3);
    k.box(DARK, 0.4, 0.09, 0.32, 0.36, 0.08, -0.42, 0.02);
    k.on('dig', 0.4, 0.18, -0.42, () => {
    k.box(YELLOW, 0.34, 0.2, 0.28, 0.4, 0.18, -0.42, 0.02).box(GLASS, 0.012, 0.1, 0.12, 0.225, 0.24, -0.5, 0).box(TEAM, 0.35, 0.03, 0.29, 0.4, 0.3, -0.42, 0);
    k.bar(YELLOW, 0.035, [0.26, 0.3, -0.4], [0.02, 0.76, -0.38], 6).bar(YELLOW, 0.028, [0.02, 0.76, -0.38], [-0.2, 0.44, -0.36], 6).wedge(IRON, 0.12, 0.16, 0.16, 0.18, 0.12, -0.21, 0.34, -0.36);
    });
    pit(k, 0.18, 0.42, 180, true);
    stilts(k, -0.6, 0.58, 0.42, 0.42);
    k.cyl(col(0x6e4a2c), 0.1, 0.07, 1.0, 0.74, 0.08, 0.05, 10).cyl(TEAM, 0.085, 0.085, 0.06, 0.74, 0.9, 0.05, 10);
    k.chimneys.push([0.74, 1.12, 0.05]);
    palm(k, 0.02, 0.82, 0.6);
    pole(k, 0.82, 0.8, 0.85, 0.34);
  },
};

const BARRACKS: PerNation = {
  usa(k, s) {
    // Modern block with two field tents in front.
    mass(k, s, -0.55, 0, 0.55, 1.6, 0.52);
    for (const z of [-0.45, 0.35]) {
      k.loft(SAND, [{ y: 0.08, x0: -0.12, x1: 0.62, z0: z - 0.3, z1: z + 0.3 }, { y: 0.26, x0: -0.12, x1: 0.62, z0: z - 0.27, z1: z + 0.27 }, { y: 0.44, x0: -0.12, x1: 0.62, z0: z - 0.03, z1: z + 0.03 }]);
      k.box(DARK, 0.012, 0.22, 0.16, 0.624, 0.08, z, 0).box(TEAM, 0.12, 0.03, 0.4, 0.25, 0.34, z, 0);
      for (const x of [-0.08, 0.58]) for (const e of [-1, 1]) k.bar(DARK, 0.005, [x, 0.3, z + e * 0.22], [x, 0.08, z + e * 0.4], 3);
    }
    k.box(s.ground, 0.2, 0.02, 1.5, 0.78, 0.085, 0, 0);
    for (const z of [-0.8, -0.62]) k.box(SAND, 0.16, 0.16, 0.16, 0.8, 0.08, z, 0.02);
    pole(k, 0.8, 0.82, 1.1, 0.42);
  },
  russia(k, s) {
    // Tall panel block with a red star over the door and a parade ground.
    mass(k, s, -0.4, -0.05, 0.62, 1.55, 0.86, { mat: s.wall2, roof: 0.1, floors: 4 });
    k.box(s.wall, 0.1, 0.92, 0.34, -0.1, 0.08, -0.05, 0).box(DARK, 0.02, 0.2, 0.18, -0.045, 0.08, -0.05, 0);
    star(k, RED, -0.03, 0.72, -0.05, 0.13);
    k.box(s.ground, 0.8, 0.015, 1.5, 0.46, 0.086, 0, 0);
    for (const z of [-0.7, 0.62]) mass(k, s, 0.45, z, 0.5, 0.3, 0.22, { roof: 0.12, floors: 1 });
    for (const z of [-0.24, 0, 0.24]) k.bar(RUST, 0.018, [0.72, 0.09, z - 0.07], [0.86, 0.24, z + 0.07]).bar(RUST, 0.018, [0.86, 0.09, z - 0.07], [0.72, 0.24, z + 0.07]).bar(RUST, 0.018, [0.72, 0.24, z - 0.07], [0.86, 0.09, z + 0.07]);
    pole(k, 0.3, 0.2, 1.1, 0.42);
  },
  china(k, s) {
    // Courtyard: hall at the back, two wings, moon gate in front.
    mass(k, s, -0.62, 0, 0.42, 1.3, 0.36, { roof: 0.24, floors: 1 });
    for (const z of [-0.66, 0.66]) mass(k, s, 0.12, z, 0.72, 0.3, 0.26, { roof: 0.18, floors: 1 });
    k.box(s.wall2, 0.07, 0.3, 1.0, 0.72, 0.08, 0, 0).rod(BLACK, 'x', 0.13, 0.13, 0.08, 0.72, 0.21, 0, 18).rod(RED, 'x', 0.155, 0.155, 0.074, 0.72, 0.21, 0, 18).box(s.roof, 0.16, 0.04, 1.06, 0.72, 0.38, 0, 0.01);
    k.box(s.ground, 0.8, 0.015, 0.9, 0.12, 0.086, 0, 0).hoop(WHITE, 0.2, 0.012, 0.12, 0.1, 0);
    for (const z of [-0.36, 0.36]) k.ball(['glow', 2.6, 0.35, 0.15], 0.05, 0.8, 0.3, z);
    pole(k, 0.12, 0, 1.1, 0.42);
  },
  uk(k, s) {
    // Two brick terraces with a gate arch between them; sentry boxes.
    for (const z of [-0.56, 0.56]) mass(k, s, -0.12, z, 1.3, 0.46, 0.42, { roof: 0.3 });
    k.box(s.wall, 0.14, 0.5, 0.18, 0.5, 0.08, -0.24, 0).box(s.wall, 0.14, 0.5, 0.18, 0.5, 0.08, 0.24, 0).box(s.trim, 0.16, 0.14, 0.68, 0.5, 0.54, 0, 0).wedge(s.roof, 0.16, 0.5, 0.05, 0.05, 0.16, 0.5, 0.68, 0, 0, 0).box(TEAM, 0.17, 0.05, 0.4, 0.5, 0.58, 0, 0);
    k.box(col(0x5f7f3f), 0.9, 0.02, 0.4, -0.2, 0.085, 0, 0);
    for (const z of [-0.3, 0.3]) k.box(RED, 0.11, 0.24, 0.11, 0.76, 0.08, z, 0).wedge(RED, 0.13, 0.13, 0.01, 0.01, 0.08, 0.76, 0.32, z, 0, 0).box(BLACK, 0.012, 0.18, 0.07, 0.817, 0.09, z, 0);
    pole(k, 0.84, 0.82, 1.1, 0.42);
  },
  france(k, s) {
    // Desert fort of the Legion: white walls with battlements, round towers, arched gate.
    const white = s.trim;
    for (const e of [-1, 1]) k.box(white, 1.4, 0.4, 0.1, 0, 0.08, e * 0.72, 0).box(white, 0.1, 0.4, 1.44, e * 0.72, 0.08, 0, 0);
    for (let i = 0; i < 8; i++) for (const e of [-1, 1]) k.box(white, 0.09, 0.07, 0.1, -0.63 + i * 0.18, 0.48, e * 0.72, 0).box(white, 0.1, 0.07, 0.09, e * 0.72, 0.48, -0.63 + i * 0.18, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(white, 0.17, 0.15, 0.56, x * 0.72, 0.08, z * 0.72, 12).cyl(TEAM, 0.165, 0.165, 0.035, x * 0.72, 0.62, z * 0.72, 12).cyl(s.roof, 0.18, 0.01, 0.2, x * 0.72, 0.655, z * 0.72, 12);
    k.box(white, 0.18, 0.62, 0.42, 0.74, 0.08, 0, 0).box(BLACK, 0.012, 0.24, 0.2, 0.834, 0.08, 0, 0).rod(BLACK, 'x', 0.1, 0.1, 0.012, 0.834, 0.32, 0, 14).box(TEAM, 0.2, 0.04, 0.44, 0.74, 0.68, 0, 0);
    mass(k, s, -0.36, 0, 0.42, 0.95, 0.3, { roof: 0.2, floors: 1 });
    pole(k, 0.22, 0, 1.15, 0.42);
  },
  vietnam(k) {
    // Camp in the forest: houses on stilts around a yard, bamboo fence, watch tower.
    stilts(k, -0.48, -0.5, 0.72, 0.5, 90);
    stilts(k, -0.48, 0.44, 0.72, 0.5, 90);
    stilts(k, 0.22, -0.56, 0.5, 0.42, 90);
    k.cyl(col(0x8a7448), 0.34, 0.34, 0.012, 0.36, 0.086, 0.12, 18);
    // Watch tower.
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar(col(0x7f8f3f), 0.02, [0.42 + x * 0.17, 0.08, 0.62 + z * 0.17], [0.42 + x * 0.11, 0.82, 0.62 + z * 0.11], 5);
    k.box(col(0x6e4a2c), 0.34, 0.03, 0.34, 0.42, 0.62, 0.62, 0).box(col(0x9c9a4a), 0.34, 0.1, 0.34, 0.42, 0.64, 0.62, 0).box(TEAM, 0.35, 0.03, 0.35, 0.42, 0.7, 0.62, 0).cyl(col(0xa88a4e), 0.28, 0.02, 0.2, 0.42, 0.84, 0.62, 10);
    bamboo(k, 0.8, -0.5, 0.6, 90);
    bamboo(k, 0.8, 0.62, 0.4, 90);
    k.cyl(DARK, 0.05, 0.05, 0.02, 0.36, 0.09, 0.12, 8).ball(FURNACE, 0.035, 0.36, 0.13, 0.12);
    palm(k, -0.04, -0.12, 0.75);
    palm(k, -0.84, 0, 0.65);
    pole(k, 0.72, 0.12, 1.15, 0.46);
  },
};

const FACTORY: PerNation = {
  usa(k, s) {
    mass(k, s, -0.25, 0, 1.9, 2.3, 0.72, { floors: 1 });
    // Glazed front above the gate, containers along the side.
    k.box(GLASS, 0.03, 0.14, 2.0, 0.71, 0.66, 0, 0).box(ICE, 0.034, 0.05, 1.7, 0.71, 0.7, 0, 0).gate(0.72, 0, 1.15, 0.52);
    for (const [x, z, m] of [[0.98, 1.2, TEAM], [1.2, -1.2, STEEL], [0.75, -1.24, RED]] as const) k.box(m, 0.42, 0.18, 0.18, x, 0.08, z, 0.006);
    k.box(STEEL, 0.3, 0.12, 1.5, -0.95, 0.88, 0, 0.02).fan(-0.95, 1, -0.45, 0.13).fan(-0.95, 1, 0, 0.13).fan(-0.95, 1, 0.45, 0.13);
    yard(k, 0.76);
    pole(k, 1.2, 1.28, 1.15, 0.46);
  },
  russia(k, s) {
    // Brick works with a saw-tooth roof.
    k.box(s.trim, 1.95, 0.06, 2.2, -0.28, 0.08, 0, 0).box(s.wall, 1.9, 0.62, 2.15, -0.28, 0.08, 0, 0).box(TEAM, 1.93, 0.05, 2.18, -0.28, 0.66, 0, 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.23 + i * 0.475;
      k.solid(s.roof, [-1.08, 1.08].map((z) => [[x, 0.7, z], [x + 0.47, 0.7, z], [x + 0.47, 1.02, z], [x + 0.42, 1.04, z]] as [number, number, number][])).box(WINDOW, 0.014, 0.2, 1.9, x + 0.478, 0.76, 0, 0);
      for (let j = 0; j < 7; j++) k.box(IRON, 0.02, 0.24, 0.025, x + 0.48, 0.74, -0.9 + j * 0.3, 0);
    }
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s.trim, 0.2, 0.32, 0.014, -1.08 + i * 0.31, 0.22, e * 1.08, 0).box(FURNACE, 0.14, 0.26, 0.02, -1.08 + i * 0.31, 0.25, e * 1.08, 0);
    k.gate(0.68, 0, 1.15, 0.5);
    star(k, RED, 0.72, 0.86, 0, 0.13);
    striped(k, -1.2, -1.24, 1.9, 0.1);
    striped(k, -0.86, -1.28, 1.55, 0.085);
    for (const z of [-0.85, 0.85]) k.bar(RUST, 0.03, [1.1, 0.08, z], [1.1, 0.92, z]).box(RUST, 0.08, 0.07, 0.1, 1.1, 0.08, z);
    k.box(YELLOW, 0.12, 0.1, 1.86, 1.1, 0.9, 0, 0).box(TEAM, 0.18, 0.12, 0.2, 1.1, 0.8, 0.4);
    yard(k, 0.72);
    pole(k, 0.8, 1.28, 1.15, 0.46);
  },
  china(k, s) {
    // Great hall: red columns along the front, two tiers of roof.
    mass(k, s, -0.36, 0, 1.6, 2.1, 0.56, { floors: 1, roof: 0.34 });
    mass(k, s, -0.36, 0, 0.8, 1.3, 0.18, { y: 0.86, floors: 1, roof: 0.3 });
    k.gate(0.46, 0, 1.1, 0.46);
    for (const z of [-0.95, -0.7, 0.7, 0.95]) k.cyl(RED, 0.05, 0.05, 0.56, 0.56, 0.08, z, 10).cyl(GOLD, 0.06, 0.06, 0.03, 0.56, 0.6, z, 10);
    k.box(col(0x1f3a5a), 0.03, 0.12, 0.5, 0.64, 0.62, 0, 0).box(GOLD, 0.034, 0.05, 0.36, 0.64, 0.655, 0, 0);
    striped(k, -1.22, 1.2, 1.6, 0.09);
    crane(k, 0.95, -1.18, 1.2, 0.9);
    yard(k, 0.52);
    pole(k, 0.95, 1.2, 1.15, 0.46);
  },
  uk(k, s) {
    // Three gabled brick sheds side by side.
    for (const z of [-0.74, 0, 0.74]) {
      k.box(s.trim, 1.95, 0.05, 0.76, -0.28, 0.08, z, 0).box(s.wall, 1.9, 0.6, 0.72, -0.28, 0.08, z, 0);
      k.loft(s.roof, [{ y: 0.67, x0: -1.22, x1: 0.64, z0: z - 0.38, z1: z + 0.38 }, { y: 1.02, x0: -1.22, x1: 0.64, z0: z - 0.012, z1: z + 0.012 }]);
      k.solid(s.wall, [0.63, 0.68].map((x) => [[x, 0.67, z - 0.37], [x, 0.67, z + 0.37], [x, 1.05, z]] as [number, number, number][])).rod(s.trim, 'x', 0.09, 0.09, 0.03, 0.685, 0.8, z, 14).rod(WINDOW, 'x', 0.065, 0.065, 0.036, 0.685, 0.8, z, 14);
      k.box(TEAM, 1.9, 0.03, 0.06, -0.28, 1.0, z, 0);
      for (const x of [-0.9, -0.3, 0.3]) k.tilt(x, 0.86, z, 0, () => k.box(GLASS, 0.26, 0.012, 0.32, 0, 0.02, 0, 0));
    }
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s.trim, 0.18, 0.34, 0.014, -1.05 + i * 0.3, 0.2, e * 1.105, 0).box(WINDOW, 0.12, 0.28, 0.02, -1.05 + i * 0.3, 0.23, e * 1.105, 0);
    k.gate(0.7, 0, 1.12, 0.5);
    for (const [x, z, h] of [[-1.25, -1.26, 1.75], [-1.25, 1.26, 1.5]]) { k.box(s.wall, 0.26, 0.3, 0.26, x, 0.08, z, 0).cyl(s.wall, 0.11, 0.075, h - 0.3, x, 0.38, z, 10).cyl(s.trim, 0.095, 0.095, 0.05, x, h + 0.04, z, 10); k.chimneys.push([x, h + 0.12, z]); }
    yard(k, 0.75);
    pole(k, 0.95, 1.26, 1.15, 0.46);
  },
  france(k, s) {
    // Exhibition hall of glass and iron between two stone pavilions.
    const glass = col(0x7fa3b5);
    k.box(s.wall, 1.8, 0.42, 1.7, -0.36, 0.08, 0, 0).box(s.trim, 1.84, 0.04, 1.74, -0.36, 0.48, 0, 0);
    vault(k, glass, -1.24, 0.52, 0, 0.82, 0.6, 0.5);
    for (let i = 0; i < 7; i++) vault(k, LEAF, -1.25 + i * 0.29, -1.22 + i * 0.29, 0, 0.84, 0.63, 0.5);
    k.box(LEAF, 1.78, 0.04, 0.1, -0.36, 1.11, 0, 0).box(TEAM, 1.2, 0.04, 0.16, -0.36, 1.13, 0, 0);
    for (const e of [-1, 1]) {
      mass(k, s, 0.4, e * 1.02, 0.5, 0.5, 0.6, { roof: 0.34 });
      for (let i = 0; i < 5; i++) k.box(s.trim, 0.16, 0.26, 0.014, -1.1 + i * 0.27, 0.16, e * 0.855, 0).box(WINDOW, 0.11, 0.2, 0.02, -1.1 + i * 0.27, 0.19, e * 0.855, 0);
    }
    k.gate(0.56, 0, 1.12, 0.46);
    k.stack(-1.24, 1.15, 1.3, 0.08).silo(s.wall2, -1.18, -1.15, 0.18, 0.4);
    yard(k, 0.62);
    pole(k, 0.98, -1.2, 1.15, 0.46);
  },
  vietnam(k, s) {
    // Long ochre works with a stepped tile roof, open louvres and green netting over the yard.
    k.box(s.trim, 1.85, 0.05, 2.1, -0.33, 0.08, 0, 0).box(s.wall, 1.8, 0.56, 2.05, -0.33, 0.08, 0, 0).box(TEAM, 1.82, 0.04, 2.07, -0.33, 0.6, 0, 0);
    k.loft(s.roof, [{ y: 0.64, x0: -1.32, x1: 0.66, z0: -1.16, z1: 1.16 }, { y: 0.67, x0: -1.32, x1: 0.66, z0: -1.16, z1: 1.16 }, { y: 0.88, x0: -1.26, x1: 0.6, z0: -0.46, z1: 0.46 }]).box(s.wall2, 1.75, 0.14, 0.84, -0.33, 0.87, 0, 0);
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) k.box(BLACK, 0.12, 0.09, 0.012, -1.1 + i * 0.19, 0.895, e * 0.424, 0);
    k.loft(s.roof, [{ y: 1.0, x0: -1.3, x1: 0.64, z0: -0.54, z1: 0.54 }, { y: 1.22, x0: -1.24, x1: 0.58, z0: -0.015, z1: 0.015 }]).bar(s.trim, 0.02, [-1.24, 1.22, 0], [0.58, 1.22, 0]);
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) k.box(LEAF, 0.18, 0.28, 0.014, -1.06 + i * 0.29, 0.2, e * 1.03, 0).box(WINDOW, 0.08, 0.24, 0.02, -1.06 + i * 0.29, 0.22, e * 1.03, 0);
    k.gate(0.58, 0, 1.12, 0.44);
    star(k, GOLD, 0.62, 0.76, 0, 0.12);
    // Camouflage net on poles, leaves on it.
    for (const x of [0.78, 1.32]) for (const z of [0.78, 1.32]) k.cyl(col(0x7f8f3f), 0.018, 0.018, 0.42, x, 0.08, z, 5);
    k.wedge(col(0x4a6a30), 0.7, 0.7, 0.3, 0.3, 0.1, 1.05, 0.48, 1.05, 0, 0.05).crate(1.0, 1.0, 0.2, 14);
    for (let i = 0; i < 9; i++) k.box(col(0x5f7f38), 0.1, 0.05, 0.09, 0.8 + (i % 3) * 0.25, 0.53, 0.8 + Math.floor(i / 3) * 0.25, 0.015);
    k.cyl(s.wall2, 0.13, 0.085, 1.4, -1.2, 0.08, -1.24, 10).cyl(RED, 0.105, 0.1, 0.1, -1.2, 1.2, -1.24, 10);
    k.chimneys.push([-1.2, 1.52, -1.24]);
    palm(k, 0.92, -1.22, 0.85);
    palm(k, -0.7, 1.28, 0.8);
    yard(k, 0.64);
    pole(k, 0.7, -1.28, 1.2, 0.5);
  },
};

function towerTop(k: Kit, x: number, y: number, z: number, r: number, cap: Mat, seg: number): void {
  k.cyl(STEEL, r * 0.8, r * 1.15, 0.07, x, y, z, seg).cyl(ICE, r * 1.05, r * 1.15, 0.12, x, y + 0.07, z, seg).cyl(cap, r * 1.3, r * 1.05, 0.06, x, y + 0.19, z, seg).cyl(TEAM, r * 1.32, r * 1.32, 0.02, x, y + 0.185, z, seg);
}

const spinRadar = (k: Kit, x: number, z: number, y = 0.08) =>
  k.on('spin', x, y, z, () => k.cyl(IRON, 0.08, 0.05, 0.36, x, y, z).box(TEAM, 0.05, 0.16, 0.46, x, y + 0.38, z).box(STEEL, 0.03, 0.1, 0.38, x + 0.04, y + 0.41, z));

const AIRFIELD: PerNation = {
  usa(k, s) {
    for (const x of [-0.95, -0.12]) {
      k.at(x, 0, -0.75, -90, () => { vault(k, s.wall2, -0.5, 0.36, 0, 0.38, 0.52); k.gate(0.38, 0, 0.56, 0.3); });
      k.box(TEAM, 0.3, 0.02, 0.5, x, 0.595, -0.8, 0);
    }
    k.cyl(s.wall2, 0.14, 0.11, 0.95, 0.65, 0.08, -0.95, 14);
    towerTop(k, 0.65, 1.03, -0.95, 0.2, s.wall2, 14);
    k.antenna(0.65, 1.28, -0.95, 0.35);
    mass(k, s, 0.65, -0.5, 0.5, 0.36, 0.24, { floors: 1 });
    spinRadar(k, 1.2, -0.62);
    pole(k, 1.25, -1.25, 1.2, 0.46);
  },
  russia(k, s) {
    // Runway in the north, hardened shelters covered with earth.
    const earth = col(0x6a6a42);
    for (const x of [-0.92, -0.05, 0.82])
      k.at(x, 0, 0.82, 90, () => { vault(k, earth, -0.5, 0.42, 0, 0.42, 0.44); vault(k, GREY, 0.36, 0.5, 0, 0.36, 0.38); k.box(IRON, 0.03, 0.26, 0.5, 0.5, 0.08, 0, 0).box(TEAM, 0.034, 0.05, 0.4, 0.5, 0.36, 0, 0); });
    k.box(s.wall, 0.26, 0.95, 0.26, 1.24, 0.08, 0.3, 0).box(s.trim, 0.3, 0.04, 0.3, 1.24, 1.0, 0.3, 0);
    towerTop(k, 1.24, 1.03, 0.3, 0.17, s.roof, 8);
    k.dome(s.roof, 0.16, 1.24, 1.26, 0.3, 0.8, 12);
    spinRadar(k, -1.28, 0.28);
    pole(k, 0.42, 0.2, 1.15, 0.46);
  },
  china(k, s) {
    mass(k, s, -0.7, -0.85, 1.2, 0.8, 0.36, { floors: 1, roof: 0.28 });
    k.at(-0.7, 0, -0.44, -90, () => k.gate(0, 0, 0.8, 0.28));
    // Control tower shaped like a pagoda.
    for (let i = 0; i < 3; i++) mass(k, s, 0.5, -0.9, 0.36 - i * 0.05, 0.36 - i * 0.05, 0.26, { y: 0.08 + i * 0.36, floors: 1, roof: 0.1 });
    k.cyl(ICE, 0.13, 0.15, 0.12, 0.5, 1.16, -0.9, 8).cyl(s.roof, 0.24, 0.02, 0.16, 0.5, 1.28, -0.9, 8).ball(GOLD, 0.035, 0.5, 1.47, -0.9);
    spinRadar(k, 1.1, -0.55);
    pole(k, 1.22, -1.2, 1.2, 0.46);
  },
  uk(k, s) {
    // Black tin hangar of the wartime airfields and a brick watch office.
    const tin = col(0x3b4238);
    k.box(tin, 1.5, 0.34, 0.9, -0.55, 0.08, 0.82, 0).loft(tin, [{ y: 0.42, x0: -1.32, x1: 0.22, z0: 0.35, z1: 1.29 }, { y: 0.68, x0: -1.32, x1: 0.22, z0: 0.8, z1: 0.84 }]).box(TEAM, 1.54, 0.03, 0.08, -0.55, 0.66, 0.82, 0);
    for (let i = 0; i < 9; i++) k.box(DARK, 0.03, 0.34, 0.92, -1.2 + i * 0.165, 0.082, 0.82, 0);
    k.at(-0.55, 0, 0.36, 90, () => k.gate(0, 0, 1.0, 0.27));
    mass(k, { ...s, wall: s.trim }, 0.78, 0.86, 0.5, 0.5, 0.52, { roof: 0 });
    k.box(s.wall2, 0.56, 0.04, 0.56, 0.78, 0.6, 0.86, 0).box(ICE, 0.32, 0.14, 0.32, 0.78, 0.64, 0.86, 0).box(TEAM, 0.38, 0.04, 0.38, 0.78, 0.78, 0.86, 0).antenna(0.78, 0.82, 0.86, 0.4);
    for (let i = 0; i < 6; i++) for (const e of [-1, 1]) k.box(WHITE, 0.01, 0.08, 0.01, 0.51 + i * 0.108, 0.64, 0.86 + e * 0.27, 0);
    spinRadar(k, 1.24, 0.4);
    k.cyl(WHITE, 0.012, 0.012, 0.4, 0.4, 0.08, 0.36, 6).tilt(0.4, 0.46, 0.36, -10, () => k.rod(RED, 'x', 0.045, 0.02, 0.2, 0.1, 0, 0, 8));
    pole(k, 1.25, 1.25, 1.2, 0.46);
  },
  france(k, s) {
    // Two thin concrete shells and a mushroom tower.
    for (const x of [-0.98, -0.22]) k.at(x, 0, -0.8, -90, () => { vault(k, s.trim, -0.46, 0.4, 0, 0.36, 0.6); vault(k, GLASS, 0.36, 0.42, 0, 0.3, 0.5); k.box(TEAM, 0.86, 0.02, 0.1, -0.03, 0.675, 0, 0).box(DARK, 0.02, 0.24, 0.44, 0.42, 0.08, 0, 0); });
    k.cyl(s.wall2, 0.1, 0.07, 1.0, 0.52, 0.08, -0.92, 12).cyl(s.wall2, 0.07, 0.24, 0.16, 0.52, 1.08, -0.92, 18).cyl(ICE, 0.22, 0.25, 0.11, 0.52, 1.24, -0.92, 18).cyl(s.roof, 0.28, 0.1, 0.09, 0.52, 1.35, -0.92, 18).cyl(TEAM, 0.285, 0.285, 0.02, 0.52, 1.34, -0.92, 18).antenna(0.52, 1.42, -0.92, 0.3);
    mass(k, s, 0.98, -0.46, 0.42, 0.34, 0.22, { floors: 1, roof: 0.16 });
    spinRadar(k, 1.22, -1.0);
    pole(k, 0.2, -1.25, 1.15, 0.46);
  },
  vietnam(k, s) {
    // Runway among earth walls; aircraft stands under netting, yellow terminal with a tile roof.
    const earth = col(0x7a6844);
    for (const x of [-0.92, -0.1]) {
      for (const e of [-1, 1]) k.wedge(earth, 0.14, 0.9, 0.05, 0.84, 0.32, x + e * 0.36, 0.08, 0.82, 0, 0).box(col(0x5a7a34), 0.07, 0.02, 0.84, x + e * 0.36, 0.4, 0.82, 0);
      k.wedge(earth, 0.8, 0.14, 0.74, 0.05, 0.32, x, 0.08, 1.22, 0, 0);
      k.box(s.ground, 0.56, 0.015, 0.9, x, 0.085, 0.72, 0).wedge(col(0x4a6a30), 0.78, 0.6, 0.4, 0.3, 0.08, x, 0.42, 0.9, 0, 0.05).box(TEAM, 0.2, 0.02, 0.16, x, 0.5, 0.9, 0);
    }
    mass(k, s, 0.95, 0.78, 0.72, 0.6, 0.32, { floors: 1, roof: 0.24 });
    k.box(s.wall, 0.24, 0.74, 0.24, 0.95, 0.08, 1.16, 0);
    towerTop(k, 0.95, 0.82, 1.16, 0.15, s.trim, 8);
    k.cyl(s.roof, 0.24, 0.02, 0.18, 0.95, 1.07, 1.16, 8);
    star(k, RED, 1.33, 0.32, 0.78, 0.07);
    spinRadar(k, 0.45, 0.3);
    palm(k, 1.3, 0.24, 0.7);
    pole(k, 0.48, 1.26, 1.2, 0.5);
  },
};

function atom(k: Kit, x: number, y: number, z: number, r: number, glow: Mat): void {
  k.on('spin', x, y, z, () => {
    k.ball(glow, r * 0.45, x, y, z);
    for (const a of [0, 60, 120]) k.at(x, y, z, a, () => k.tilt(0, 0, 0, 55, () => k.hoop(BRASS, r, 0.012, 0, 0, 0)));
  });
}

const RESEARCH: PerNation = {
  usa(k, s) {
    // Glass cube and white geodesic domes.
    k.box(s.wall2, 0.8, 0.06, 0.8, -0.4, 0.08, -0.4, 0).box(GLASS, 0.72, 0.78, 0.72, -0.4, 0.12, -0.4, 0.01);
    for (const y of [0.3, 0.52, 0.74]) k.box(STEEL, 0.735, 0.018, 0.735, -0.4, y, -0.4, 0).box(ICE, 0.73, 0.06, 0.5, -0.4, y + 0.05, -0.36, 0);
    for (const o of [-0.24, 0, 0.24]) k.box(STEEL, 0.018, 0.78, 0.735, -0.4 + o, 0.12, -0.4, 0).box(STEEL, 0.735, 0.78, 0.018, -0.4, 0.12, -0.4 + o, 0);
    k.box(TEAM, 0.76, 0.04, 0.76, -0.4, 0.9, -0.4, 0);
    atom(k, -0.4, 1.18, -0.4, 0.16, ICE);
    for (const [x, z, r] of [[0.42, -0.45, 0.32], [0.48, 0.32, 0.26], [-0.28, 0.5, 0.3]]) k.cyl(s.trim, r * 1.06, r * 1.06, 0.08, x, 0.08, z, 18).dome(WHITE, r, x, 0.16, z, 0.95, 10).hoop(TEAM, r * 1.02, 0.018, x, 0.18, z);
    pole(k, 0.84, 0.82, 0.95, 0.36);
  },
  russia(k, s) {
    // Institute with columns; a rocket on its monument.
    mass(k, s, -0.36, 0, 0.7, 1.4, 0.56, { mat: s.wall2, roof: 0.18 });
    k.box(s.trim, 0.14, 0.06, 0.8, 0.06, 0.6, 0, 0).solid(s.trim, [0, 0.12].map((o) => [[o, 0.66, -0.4], [o, 0.66, 0.4], [o, 0.84, 0]] as [number, number, number][]));
    for (let i = 0; i < 5; i++) k.cyl(s.trim, 0.035, 0.03, 0.52, 0.08, 0.08, -0.32 + i * 0.16, 8);
    k.cyl(s.wall2, 0.2, 0.2, 0.12, -0.4, 0.86, 0, 16).dome(STEEL, 0.2, -0.4, 0.98, 0, 0.9, 16).box(BLACK, 0.2, 0.18, 0.05, -0.3, 1.0, 0, 0);
    k.bar(STEEL, 0.05, [0.3, 0.08, 0.6], [0.56, 0.75, 0.6], 6).cyl(WHITE, 0.07, 0.07, 0.36, 0.6, 0.72, 0.6, 12).cyl(RED, 0.07, 0.005, 0.2, 0.6, 1.08, 0.6, 12);
    for (const a of [0, 90, 180, 270]) k.at(0.6, 0.66, 0.6, a, () => k.box(RED, 0.08, 0.14, 0.014, 0.09, 0, 0, 0));
    atom(k, 0.58, 0.55, -0.56, 0.16, AMBER);
    k.cyl(s.trim, 0.12, 0.08, 0.28, 0.58, 0.08, -0.56, 8);
    pole(k, 0.84, 0, 0.95, 0.36);
  },
  china(k, s) {
    // Seven-storey pagoda full of antennas, laboratory halls beside it.
    for (let i = 0; i < 5; i++) mass(k, s, -0.36, -0.36, 0.66 - i * 0.09, 0.66 - i * 0.09, 0.17, { y: 0.08 + i * 0.27, floors: 1, roof: 0.1 });
    k.cyl(GOLD, 0.03, 0.01, 0.3, -0.36, 1.5, -0.36, 8);
    atom(k, -0.36, 1.66, -0.36, 0.13, ICE);
    mass(k, s, 0.5, -0.4, 0.5, 0.7, 0.26, { floors: 1, roof: 0.2 });
    k.cyl(WHITE, 0.26, 0.26, 0.2, -0.38, 0.08, 0.5, 20).dome(WHITE, 0.26, -0.38, 0.28, 0.5, 0.8, 20).hoop(GOLD, 0.265, 0.016, -0.38, 0.28, 0.5);
    k.silo(TEAM, 0.24, 0.55, 0.14, 0.32).pipe(BRASS, 0.026, [-0.14, 0.24, 0.5], [0, 0.24, 0.52], [0.12, 0.24, 0.55]);
    pole(k, 0.78, 0.72, 0.95, 0.36);
  },
  uk(k, s) {
    // Observatory with a copper dome and a greenhouse laboratory.
    k.cyl(s.trim, 0.44, 0.44, 0.06, -0.38, 0.08, -0.34, 20).cyl(s.wall, 0.4, 0.4, 0.5, -0.38, 0.1, -0.34, 20).cyl(s.trim, 0.43, 0.43, 0.04, -0.38, 0.6, -0.34, 20).dome(LEAF, 0.39, -0.38, 0.64, -0.34, 0.95, 20).box(BLACK, 0.34, 0.26, 0.09, -0.2, 0.72, -0.34, 0).tilt(-0.2, 0.86, -0.34, 38, () => k.rod(WHITE, 'x', 0.05, 0.06, 0.4, 0.12, 0, 0, 12));
    for (let i = 0; i < 8; i++) k.at(-0.38, 0.22, -0.34, i * 45, () => k.box(s.trim, 0.014, 0.24, 0.1, 0.4, 0, 0, 0).box(WINDOW, 0.02, 0.18, 0.06, 0.4, 0.03, 0, 0));
    k.at(0.42, 0, 0.5, 0, () => { vault(k, col(0x8fb5a5), -0.75, 0.38, 0, 0.26, 0.4); for (let i = 0; i < 6; i++) vault(k, WHITE, -0.76 + i * 0.226, -0.745 + i * 0.226, 0, 0.268, 0.415); k.box(LIME, 1.0, 0.03, 0.3, -0.18, 0.12, 0, 0); });
    mass(k, s, 0.5, -0.42, 0.52, 0.6, 0.32, { roof: 0.24, floors: 1 });
    k.cyl(s.trim, 0.06, 0.05, 0.2, 0.08, 0.08, 0.02, 8);
    atom(k, 0.08, 0.46, 0.02, 0.13, ICE);
    pole(k, 0.84, 0.05, 0.95, 0.36);
  },
  france(k, s) {
    // Glass pyramid in the court of a mansard wing.
    mass(k, s, -0.62, 0, 0.42, 1.6, 0.44, { roof: 0.24 });
    k.wedge(col(0x86aec0), 0.72, 0.72, 0.01, 0.01, 0.62, 0.18, 0.09, 0, 0, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar(WHITE, 0.012, [0.18 + x * 0.36, 0.09, z * 0.36], [0.18, 0.71, 0]);
    for (const t of [0.25, 0.5, 0.75]) for (const e of [-1, 1]) k.bar(WHITE, 0.007, [0.18 + e * 0.36 * (1 - t), 0.09 + 0.62 * t, -0.36 * (1 - t)], [0.18 + e * 0.36 * (1 - t), 0.09 + 0.62 * t, 0.36 * (1 - t)]).bar(WHITE, 0.007, [0.18 - 0.36 * (1 - t), 0.09 + 0.62 * t, e * 0.36 * (1 - t)], [0.18 + 0.36 * (1 - t), 0.09 + 0.62 * t, e * 0.36 * (1 - t)]);
    k.box(ICE, 0.4, 0.012, 0.4, 0.18, 0.1, 0, 0);
    atom(k, 0.18, 0.92, 0, 0.13, ICE);
    for (const z of [-0.68, 0.68]) k.cyl(s.trim, 0.17, 0.17, 0.05, 0.3, 0.08, z, 18).cyl(ICE, 0.13, 0.13, 0.012, 0.3, 0.125, z, 18);
    k.cyl(s.wall2, 0.14, 0.14, 0.44, 0.76, 0.08, -0.72, 14).dome(s.roof, 0.14, 0.76, 0.52, -0.72, 1, 14).box(TEAM, 0.02, 0.05, 0.2, 0.62, 0.08, 0, 0);
    pole(k, 0.82, 0.78, 0.95, 0.36);
  },
  vietnam(k, s) {
    // Pavilion of the constellation of literature: four white pillars, round windows, two roofs.
    k.box(s.wall2, 0.84, 0.08, 0.84, -0.34, 0.08, -0.3, 0).box(s.trim, 0.9, 0.03, 0.9, -0.34, 0.08, -0.3, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(WHITE, 0.12, 0.44, 0.12, -0.34 + x * 0.27, 0.16, -0.3 + z * 0.27, 0);
    k.box(s.roof, 0.7, 0.05, 0.7, -0.34, 0.58, -0.3, 0).box(col(0x8a2a1e), 0.52, 0.3, 0.52, -0.34, 0.62, -0.3, 0);
    for (const e of [-1, 1]) {
      k.rod(GOLD, 'x', 0.12, 0.12, 0.02, -0.34 + e * 0.265, 0.77, -0.3, 18).rod(WINDOW, 'x', 0.085, 0.085, 0.026, -0.34 + e * 0.265, 0.77, -0.3, 18).rod(GOLD, 'z', 0.12, 0.12, 0.02, -0.34, 0.77, -0.3 + e * 0.265, 18).rod(WINDOW, 'z', 0.085, 0.085, 0.026, -0.34, 0.77, -0.3 + e * 0.265, 18);
      for (let i = 0; i < 6; i++) k.at(-0.34 + e * 0.268, 0.77, -0.3, 0, () => k.bar(GOLD, 0.006, [0, Math.sin(i * 1.047) * 0.085, Math.cos(i * 1.047) * 0.085], [0, Math.sin(i * 1.047) * 0.12, Math.cos(i * 1.047) * 0.12], 3));
    }
    s.top(k, -0.34, -0.3, 0.56, 0.56, 0.92, 0.16);
    s.top(k, -0.34, -0.3, 0.32, 0.32, 1.09, 0.2);
    atom(k, -0.34, 1.5, -0.3, 0.13, ICE);
    // Laboratory shaped like a lotus, stone tablets, pond.
    k.cyl(s.trim, 0.3, 0.3, 0.05, 0.5, 0.08, 0.42, 20);
    for (let i = 0; i < 9; i++) k.at(0.5, 0.12, 0.42, i * 40, () => k.wedge(i % 2 ? col(0xe9a3b8) : col(0xf3d3da), 0.05, 0.18, 0.03, 0.03, 0.3, 0.2, 0, 0, 0.09, 0));
    k.cyl(s.wall2, 0.17, 0.17, 0.26, 0.5, 0.12, 0.42, 16).dome(ICE, 0.16, 0.5, 0.38, 0.42, 0.8, 16).hoop(TEAM, 0.3, 0.014, 0.5, 0.13, 0.42);
    k.box(col(0x3a6a6a), 0.46, 0.015, 0.4, -0.4, 0.088, 0.6, 0).box(TEAM, 0.1, 0.09, 0.32, 0.4, 0.08, -0.55, 0);
    for (let i = 0; i < 5; i++) k.box(GREY, 0.03, 0.14, 0.08, 0.4, 0.08, -0.8 + i * 0.13, 0.01).box(col(0x6f7a5a), 0.09, 0.03, 0.1, 0.4, 0.08, -0.8 + i * 0.13, 0.01);
    palm(k, 0.8, -0.3, 0.7);
    pole(k, 0.8, -0.78, 0.95, 0.4);
  },
};

const RADAR: PerNation = {
  usa(k, s) {
    // White radome on a steel frame.
    mass(k, s, -0.35, -0.3, 0.8, 0.8, 0.36);
    lattice(k, STEEL, -0.35, -0.3, 0.42, 0.42, 0.1, 0.5, 2);
    k.cyl(s.wall2, 0.24, 0.24, 0.05, -0.35, 0.9, -0.3, 18).ball(WHITE, 0.34, -0.35, 1.22, -0.3).hoop(TEAM, 0.345, 0.014, -0.35, 1.22, -0.3);
    k.cyl(s.trim, 0.2, 0.2, 0.05, 0.5, 0.08, 0.5, 16).dome(WHITE, 0.19, 0.5, 0.13, 0.5, 1, 12);
    k.on('spin', 0.55, 0.08, -0.4, () => k.cyl(IRON, 0.06, 0.04, 0.4, 0.55, 0.08, -0.4).box(STEEL, 0.06, 0.14, 0.62, 0.55, 0.48, -0.4).box(TEAM, 0.02, 0.05, 0.56, 0.59, 0.52, -0.4));
    k.antenna(-0.7, 0.08, 0.66, 1.1);
    pole(k, 0.05, 0.75, 0.95, 0.36);
  },
  russia(k, s) {
    // Curtain of masts and wires, the great over-the-horizon array.
    for (let i = 0; i < 5; i++) {
      const z = -0.76 + i * 0.38;
      k.bar(RUST, 0.022, [-0.5, 0.08, z], [-0.5, 1.45, z]).bar(RUST, 0.014, [-0.85, 0.08, z], [-0.5, 1.2, z]).ball(['glow', 3, 0.15, 0.1], 0.02, -0.5, 1.48, z);
      for (let j = 0; j < 6; j++) k.rod(TEAM, 'x', 0.018, 0.018, 0.16, -0.4, 0.3 + j * 0.21, z, 6);
    }
    for (let j = 0; j < 7; j++) k.bar(STEEL, 0.008, [-0.5, 0.24 + j * 0.2, -0.8], [-0.5, 0.24 + j * 0.2, 0.8], 4);
    mass(k, s, 0.35, -0.42, 0.6, 0.6, 0.36, { roof: 0.14 });
    k.on('spin', 0.38, 0.12, 0.45, () => {
      k.cyl(GREY, 0.16, 0.12, 0.3, 0.38, 0.12, 0.45).tilt(0.4, 0.62, 0.45, -60, () => k.cyl(STEEL, 0.05, 0.3, 0.12, 0, 0, 0, 18).cyl(WHITE, 0.27, 0.27, 0.01, 0, 0.115, 0, 18).bar(DARK, 0.01, [0, 0.1, 0], [0, 0.32, 0]).ball(AMBER, 0.025, 0, 0.33, 0));
    });
    pole(k, 0.84, -0.84, 0.95, 0.36);
  },
  china(k, s) {
    // Red tower with flat phased-array faces that turn.
    mass(k, s, -0.3, -0.25, 0.8, 0.8, 0.3, { roof: 0.16, floors: 1 });
    k.cyl(s.wall, 0.2, 0.17, 0.42, -0.3, 0.44, -0.25, 8).cyl(GOLD, 0.2, 0.2, 0.03, -0.3, 0.86, -0.25, 8);
    k.on('spin', -0.3, 0.9, -0.25, () => {
      for (const a of [0, 180]) k.at(-0.3, 0.92, -0.25, a, () => k.tilt(0.1, 0, 0, 14, () => k.box(col(0x4b555c), 0.07, 0.5, 0.62, 0, 0, 0, 0.012).box(LIME, 0.012, 0.42, 0.54, 0.036, 0.04, 0, 0).box(TEAM, 0.08, 0.04, 0.64, 0, 0.47, 0, 0)));
      k.box(IRON, 0.14, 0.44, 0.2, -0.3, 0.9, -0.25);
    });
    k.cyl(WHITE, 0.17, 0.17, 0.16, 0.5, 0.08, 0.45, 16).dome(WHITE, 0.17, 0.5, 0.24, 0.45, 1, 16);
    lattice(k, RED, 0.55, -0.5, 0.26, 1.3, 1, 0.08, 6);
    k.ball(['glow', 3, 0.15, 0.1], 0.025, 0.55, 1.42, -0.5);
    pole(k, -0.1, 0.72, 0.95, 0.36);
  },
  uk(k, s) {
    // Brick tower with a turning bar, and lattice masts like the first radar chain.
    k.box(s.wall, 0.44, 0.78, 0.44, -0.4, 0.08, -0.3, 0).box(s.trim, 0.48, 0.04, 0.48, -0.4, 0.86, -0.3, 0).box(WINDOW, 0.446, 0.14, 0.1, -0.4, 0.5, -0.3, 0).box(WINDOW, 0.1, 0.14, 0.446, -0.4, 0.5, -0.3, 0).box(TEAM, 0.45, 0.05, 0.45, -0.4, 0.76, -0.3, 0);
    k.on('spin', -0.4, 0.9, -0.3, () => {
      k.cyl(IRON, 0.1, 0.07, 0.2, -0.4, 0.9, -0.3).box(STEEL, 0.1, 0.2, 0.95, -0.4, 1.1, -0.3, 0.02);
      for (let i = 0; i < 8; i++) k.box(DARK, 0.012, 0.16, 0.02, -0.345, 1.12, -0.72 + i * 0.12, 0);
      k.box(TEAM, 0.05, 0.03, 0.9, -0.4, 1.3, -0.3, 0);
    });
    for (const z of [-0.6, 0.1]) { lattice(k, STEEL, 0.5, z, 0.26, 1.35, 0.8, 0.08, 6); k.box(STEEL, 0.02, 0.02, 0.3, 0.5, 1.1, z, 0); }
    k.bar(DARK, 0.006, [0.5, 1.4, -0.6], [0.5, 1.4, 0.1], 3).bar(DARK, 0.006, [0.5, 1.15, -0.6], [0.5, 1.15, 0.1], 3);
    mass(k, s, -0.3, 0.56, 0.8, 0.4, 0.26, { roof: 0.22, floors: 1 });
    pole(k, 0.8, 0.8, 0.95, 0.36);
  },
  france(k, s) {
    // One very large dish on a round stone drum.
    k.cyl(s.wall2, 0.52, 0.52, 0.1, -0.2, 0.08, -0.15, 24).cyl(s.wall, 0.42, 0.38, 0.34, -0.2, 0.16, -0.15, 24).cyl(s.trim, 0.42, 0.42, 0.04, -0.2, 0.5, -0.15, 24).cyl(TEAM, 0.425, 0.425, 0.03, -0.2, 0.47, -0.15, 24);
    for (let i = 0; i < 10; i++) k.at(-0.2, 0.24, -0.15, i * 36, () => k.box(WINDOW, 0.014, 0.14, 0.07, 0.405, 0, 0, 0));
    k.on('spin', -0.2, 0.54, -0.15, () => {
      k.box(IRON, 0.3, 0.2, 0.34, -0.2, 0.54, -0.15).tilt(-0.12, 0.86, -0.15, -42, () => {
        k.cyl(s.trim, 0.12, 0.42, 0.13, 0, 0, 0, 24).cyl(s.trim, 0.42, 0.6, 0.1, 0, 0.13, 0, 24).cyl(WHITE, 0.55, 0.55, 0.01, 0, 0.222, 0, 24).hoop(TEAM, 0.6, 0.018, 0, 0.23, 0);
        for (const a of [0, 120, 240]) k.at(0, 0.22, 0, a, () => k.bar(DARK, 0.01, [0.4, 0, 0], [0, 0.36, 0]));
        k.cyl(STEEL, 0.05, 0.03, 0.08, 0, 0.56, 0, 10);
      });
    });
    mass(k, s, 0.58, 0.55, 0.42, 0.5, 0.26, { roof: 0.16, floors: 1 });
    k.antenna(0.7, 0.08, -0.7, 1.1);
    pole(k, -0.72, 0.78, 0.95, 0.36);
  },
  vietnam(k, s) {
    // Turning array of old-school aerials on a truck, dug in behind earth walls.
    const earth = col(0x7a6844);
    for (const z of [-0.78, 0.5]) k.wedge(earth, 1.3, 0.16, 1.2, 0.05, 0.26, -0.1, 0.08, z, 0, 0);
    k.wedge(earth, 0.16, 1.4, 0.05, 1.3, 0.26, -0.8, 0.08, -0.14, 0, 0);
    k.box(OLIVE, 0.9, 0.14, 0.34, -0.2, 0.16, -0.16, 0.02).box(OLIVE, 0.2, 0.26, 0.34, 0.34, 0.16, -0.16, 0.03).box(GLASS, 0.012, 0.09, 0.28, 0.442, 0.3, -0.16, 0);
    for (const x of [-0.5, -0.25, 0.3]) for (const e of [-1, 1]) k.rod(DARK, 'z', 0.08, 0.08, 0.07, x, 0.16, -0.16 + e * 0.18, 12);
    k.on('spin', -0.24, 0.3, -0.16, () => {
      k.cyl(IRON, 0.05, 0.035, 0.62, -0.24, 0.3, -0.16, 10);
      for (const y of [0.78, 1.12]) {
        k.box(STEEL, 0.03, 0.03, 1.1, -0.24, y, -0.16, 0);
        // Yagi aerials: a boom with crossbars.
        for (let i = 0; i < 6; i++) {
          const z = -0.66 + i * 0.2;
          k.box(TEAM, 0.5, 0.014, 0.014, -0.06, y + 0.015, z, 0);
          for (let j = 0; j < 5; j++) k.box(STEEL, 0.01, 0.16 - j * 0.014, 0.01, -0.28 + j * 0.115, y - 0.06 + j * 0.007, z, 0);
        }
      }
      for (const z of [-0.5, 0.18]) k.box(STEEL, 0.02, 0.36, 0.02, -0.24, 0.78, z, 0);
    });
    mass(k, s, 0.5, 0.52, 0.5, 0.42, 0.26, { floors: 1, roof: 0.2 });
    palm(k, 0.72, -0.6, 0.75);
    k.antenna(-0.66, 0.08, 0.76, 1.0);
    pole(k, 0.12, 0.78, 0.95, 0.4);
  },
};

const NAVAL: Make = (k, s, n) => {
  const r = (y: number, i: number) => ({ y, x0: -1.42 + i, x1: 1.42 - i, z0: -1.42 + i, z1: 1.42 - i, c: 0.2 });
  k.loft(CONCRETE, [r(-0.5, 0), r(0.1, 0), r(0.14, 0.04)]).loft(s.ground, [r(0.139, 0.1), r(0.15, 0.1)]);
  const f = n === 'russia' || n === 'uk' || n === 'vietnam' ? -1 : 1;
  if (n === 'vietnam') { palm(k, 1.2, 0.05, 0.8); palm(k, -1.25, -0.4, 0.75); }
  // Hull on the slip.
  k.box(DARK, 1.9, 0.02, 1.0, 0.42, 0.15, f * 0.6, 0).hazard(1.3, f * 0.6, 0.09, 1.0, 0.16);
  k.loft(STEEL, [{ y: 0.22, x0: -0.35, x1: 0.95, z0: f * 0.6 - 0.12, z1: f * 0.6 + 0.12, c: 0.05 }, { y: 0.44, x0: -0.42, x1: 1.2, z0: f * 0.6 - 0.22, z1: f * 0.6 + 0.22, c: 0.18 }]).box(TEAM, 0.34, 0.16, 0.24, 0.05, 0.44, f * 0.6);
  for (const x of [-0.1, 0.4, 0.8]) k.box(RUST, 0.06, 0.12, 0.5, x, 0.15, f * 0.6, 0);
  // Workshop in the nation's style, then its kind of crane.
  mass(k, s, -0.35, -f * 0.85, 1.7, 0.75, 0.5, { y: 0.14, roof: 0.28 });
  if (n === 'usa' || n === 'china') {
    const c = n === 'usa' ? STEEL : RED;
    for (const z of [0.02, 1.18]) for (const x of [0.1, 0.7]) k.bar(c, 0.035, [x, 0.14, f * z], [x, 1.45, f * z]);
    for (const z of [0.02, 1.18]) k.box(c, 0.72, 0.07, 0.07, 0.4, 1.4, f * z, 0);
    k.box(c, 0.16, 0.14, 1.5, 0.4, 1.46, f * 0.6, 0).box(TEAM, 0.26, 0.16, 0.24, 0.4, 1.36, f * 0.8).bar(DARK, 0.01, [0.4, 1.4, f * 0.8], [0.4, 0.75, f * 0.8]);
  } else {
    // Hammerhead crane.
    lattice(k, n === 'uk' ? col(0x4a6a7a) : n === 'russia' ? RUST : YELLOW, -0.72, f * 0.6, 0.34, 1.35, 0.25, 0.14, 6);
    k.box(n === 'uk' ? col(0x4a6a7a) : YELLOW, 1.7, 0.09, 0.14, -0.25, 1.5, f * 0.6, 0).box(IRON, 0.24, 0.2, 0.2, -0.98, 1.42, f * 0.6).box(TEAM, 0.18, 0.12, 0.18, 0.4, 1.4, f * 0.6).bar(DARK, 0.01, [0.4, 1.4, f * 0.6], [0.4, 0.75, f * 0.6]);
  }
  // Harbour light.
  k.cyl(n === 'usa' ? WHITE : s.wall2, 0.12, 0.085, 0.7, 1.1, 0.14, -f * 1.05, 12).cyl(TEAM, 0.112, 0.105, 0.14, 1.1, 0.34, -f * 1.05, 12).cyl(AMBER, 0.06, 0.06, 0.1, 1.1, 0.84, -f * 1.05, 10).cyl(s.roof, 0.11, 0.01, 0.12, 1.1, 0.94, -f * 1.05, 12);
  k.silo(TEAM, -1.15, f * 0.1, 0.15, 0.3, 0.14).crate(-1.1, f * 1.2, 0.22, 10, 0.14);
  pole(k, 0.75, -f * 0.55, 1.15, 0.46, 0.14);
};

const TURRET: PerNation = {
  usa(k) {
    // White dome over a rotary cannon.
    k.on('turret', 0, 0.3, 0, () => {
      k.cyl(STEEL, 0.22, 0.18, 0.12, 0, 0.12, 0, 16).box(WHITE, 0.24, 0.28, 0.12, -0.04, 0.22, 0.13, 0.02).box(WHITE, 0.24, 0.28, 0.12, -0.04, 0.22, -0.13, 0.02).cyl(WHITE, 0.13, 0.13, 0.28, -0.04, 0.46, 0, 16).dome(WHITE, 0.13, -0.04, 0.74, 0, 1, 16).cyl(TEAM, 0.135, 0.135, 0.05, -0.04, 0.56, 0, 16);
      k.rod(IRON, 'x', 0.07, 0.06, 0.18, 0.12, 0.4, 0, 12);
      for (let i = 0; i < 6; i++) k.rod(STEEL, 'x', 0.014, 0.014, 0.48, 0.42, 0.4 + Math.sin(i * 1.047) * 0.035, Math.cos(i * 1.047) * 0.035, 6);
      k.rod(DARK, 'x', 0.055, 0.055, 0.04, 0.6, 0.4, 0, 12);
    });
  },
  russia(k) {
    // Gun and missile turret: two cannons below, rocket tubes at the sides, radar plate on top.
    k.on('turret', 0, 0.26, 0, () => {
      k.cyl(IRON, 0.22, 0.2, 0.06, 0, 0.2, 0, 16).loft(LEAF, [{ y: 0.26, x0: -0.24, x1: 0.2, z0: -0.17, z1: 0.17, c: 0.04 }, { y: 0.5, x0: -0.2, x1: 0.08, z0: -0.13, z1: 0.13, c: 0.04 }]).box(TEAM, 0.2, 0.02, 0.2, -0.06, 0.5, 0, 0);
      for (const e of [-1, 1]) {
        k.rod(IRON, 'x', 0.03, 0.026, 0.6, 0.38, 0.34, e * 0.2).rod(DARK, 'x', 0.036, 0.036, 0.08, 0.68, 0.34, e * 0.2);
        k.tilt(0, 0.48, e * 0.25, 16, () => { for (const y of [0, 0.075]) for (const z of [-0.035, 0.035]) k.rod(GREY, 'x', 0.032, 0.032, 0.46, 0.08, y, z, 8).rod(RED, 'x', 0.026, 0.004, 0.05, 0.33, y, z, 8); });
      }
      k.box(IRON, 0.04, 0.24, 0.26, -0.18, 0.54, 0, 0.01).box(LIME, 0.012, 0.16, 0.18, -0.156, 0.58, 0, 0);
    });
  },
  china(k) {
    // Faceted grey turret with two multi-barrel guns.
    k.on('turret', 0, 0.28, 0, () => {
      k.cyl(GOLD, 0.24, 0.24, 0.03, 0, 0.25, 0, 8).loft(col(0x6d7a80), [{ y: 0.28, x0: -0.28, x1: 0.24, z0: -0.26, z1: 0.26, c: 0.08 }, { y: 0.44, x0: -0.3, x1: 0.3, z0: -0.22, z1: 0.22, c: 0.1 }, { y: 0.62, x0: -0.2, x1: 0.06, z0: -0.12, z1: 0.12, c: 0.05 }]).box(TEAM, 0.2, 0.02, 0.18, -0.08, 0.618, 0, 0);
      for (const z of [-0.14, 0.14]) k.rod(DARK, 'x', 0.05, 0.045, 0.16, 0.32, 0.42, z, 10).rod(STEEL, 'x', 0.034, 0.03, 0.4, 0.54, 0.42, z, 10).rod(DARK, 'x', 0.042, 0.042, 0.05, 0.75, 0.42, z, 10);
      star(k, RED, 0.18, 0.55, 0, 0.05);
      k.cyl(IRON, 0.03, 0.03, 0.08, -0.14, 0.63, 0.06, 8).ball(['glow', 0.4, 2.2, 0.9], 0.03, -0.14, 0.73, 0.06);
    });
  },
  uk(k, s) {
    // One long naval gun in an angular shield.
    k.on('turret', 0, 0.28, 0, () => {
      k.cyl(IRON, 0.26, 0.26, 0.03, 0, 0.26, 0, 18).loft(col(0x93a0a6), [{ y: 0.29, x0: -0.3, x1: 0.24, z0: -0.22, z1: 0.22, c: 0.04 }, { y: 0.4, x0: -0.3, x1: 0.28, z0: -0.22, z1: 0.22, c: 0.07 }, { y: 0.66, x0: -0.22, x1: 0.02, z0: -0.11, z1: 0.11, c: 0.03 }]).box(TEAM, 0.18, 0.02, 0.16, -0.1, 0.658, 0, 0);
      k.rod(IRON, 'x', 0.07, 0.055, 0.2, 0.3, 0.45, 0).rod(STEEL, 'x', 0.042, 0.034, 0.62, 0.64, 0.45, 0).rod(DARK, 'x', 0.05, 0.05, 0.09, 0.95, 0.45, 0).rod(s.trim, 'x', 0.047, 0.047, 0.05, 0.6, 0.45, 0);
      k.antenna(-0.22, 0.6, 0.12, 0.26);
    });
  },
  france(k, s) {
    // Steel cupola of a fortress line with twin guns.
    k.on('turret', 0, 0.24, 0, () => {
      k.cyl(STEEL, 0.32, 0.3, 0.12, 0, 0.24, 0, 20).dome(col(0x7d868c), 0.29, 0, 0.36, 0, 0.75, 20).hoop(TEAM, 0.31, 0.025, 0, 0.34, 0).cyl(TEAM, 0.08, 0.06, 0.04, 0, 0.56, 0, 10);
      for (const z of [-0.09, 0.09]) k.box(IRON, 0.1, 0.1, 0.09, 0.24, 0.36, z, 0.015).rod(STEEL, 'x', 0.032, 0.028, 0.48, 0.52, 0.41, z).rod(DARK, 'x', 0.042, 0.042, 0.07, 0.77, 0.41, z);
      k.cyl(s.roof, 0.03, 0.03, 0.1, -0.14, 0.52, 0.1, 8).box(GLASS, 0.012, 0.04, 0.05, -0.105, 0.57, 0.1, 0);
    });
  },
  vietnam(k) {
    // Open twin gun with crew seat and branches.
    k.on('turret', 0, 0.26, 0, () => {
      k.cyl(IRON, 0.2, 0.2, 0.04, 0, 0.22, 0, 14).box(OLIVE, 0.2, 0.16, 0.3, -0.02, 0.26, 0, 0.02).box(OLIVE, 0.02, 0.24, 0.5, 0.12, 0.3, 0, 0).box(TEAM, 0.024, 0.06, 0.5, 0.12, 0.48, 0, 0).box(LEAF, 0.1, 0.03, 0.14, -0.22, 0.34, 0.1, 0.01);
      k.tilt(0, 0.44, 0, 16, () => {
        for (const z of [-0.09, 0.09]) k.rod(IRON, 'x', 0.04, 0.035, 0.3, 0.02, 0, z).rod(STEEL, 'x', 0.024, 0.02, 0.66, 0.46, 0, z).rod(DARK, 'x', 0.036, 0.03, 0.09, 0.8, 0, z).box(OLIVE, 0.14, 0.12, 0.07, -0.02, -0.02, z * 2.1, 0.015);
      });
      for (const z of [-0.2, 0.2]) for (let i = 0; i < 4; i++) k.bar(col(0x3d5a26), 0.014, [0.1, 0.5, z], [0.06 + i * 0.03, 0.7 - (i % 2) * 0.05, z + (i - 1.5) * 0.05], 3);
    });
  },
};

const launcher = (list: Record<NationId, Tubes & { y: number; x: number }>): Make => (k, s, n) => {
  const t = list[n];
  k.on('turret', 0, 0.26, 0, () => {
    k.cyl(IRON, 0.22, 0.18, 0.08, 0, 0.22, 0, 14).box(n === 'usa' ? s.wall : IRON, 0.26, 0.1, 0.22, -0.06, 0.28, 0);
    tubes(k, t.x, t.y, 0, t);
  });
};

const SAM = launcher({
  // Patriot: one big box, S-400: four upright tubes, HQ-9: four sloping tubes, Sky Sabre: eight small cells, SAMP/T: 2 × 4 steep.
  usa: { rows: 2, cols: 2, r: 0.085, len: 0.72, angle: 38, skin: col(0xb3a582), box: true, tip: WHITE, x: -0.04, y: 0.52 },
  russia: { rows: 2, cols: 2, r: 0.075, len: 0.78, angle: 86, gap: 0.01, skin: LEAF, tip: WHITE, x: 0, y: 0.5 },
  china: { rows: 2, cols: 2, r: 0.07, len: 0.8, angle: 62, gap: 0.02, skin: col(0x74804e), tip: RED, x: -0.06, y: 0.5 },
  uk: { rows: 2, cols: 4, r: 0.045, len: 0.6, angle: 80, skin: col(0x4c5a42), box: true, tip: WHITE, x: 0, y: 0.52 },
  france: { rows: 2, cols: 4, r: 0.05, len: 0.66, angle: 66, skin: col(0xc8b98e), box: true, tip: col(0x1f3f8f), x: -0.05, y: 0.52 },
  // Three missiles ready on open rails.
  vietnam: { rows: 1, cols: 3, r: 0.055, len: 0.95, angle: 48, gap: 0.05, skin: WHITE, tip: RED, x: -0.12, y: 0.46 },
});
const MISSILES = launcher({
  usa: { rows: 2, cols: 3, r: 0.065, len: 0.76, angle: 32, skin: col(0xb3a582), box: true, tip: WHITE, x: -0.12, y: 0.46 },
  russia: { rows: 1, cols: 2, r: 0.095, len: 0.92, angle: 58, gap: 0.05, skin: OLIVE, tip: RED, x: -0.14, y: 0.42 },
  china: { rows: 1, cols: 2, r: 0.105, len: 0.84, angle: 44, gap: 0.03, skin: col(0x74804e), tip: WHITE, x: -0.14, y: 0.44 },
  uk: { rows: 3, cols: 4, r: 0.04, len: 0.62, angle: 36, skin: col(0x4c5a42), box: true, tip: YELLOW, x: -0.08, y: 0.46 },
  france: { rows: 2, cols: 2, r: 0.075, len: 0.74, angle: 26, gap: 0.05, skin: col(0xaab4ba), box: false, tip: RED, x: -0.12, y: 0.48 },
  vietnam: { rows: 4, cols: 5, r: 0.03, len: 0.78, angle: 34, skin: col(0x4c6338), tip: YELLOW, x: -0.14, y: 0.46 },
});
const DEFENSE: Record<NationId, Tubes> = {
  usa: { rows: 2, cols: 4, r: 0.065, len: 0.95, angle: 62, skin: col(0xb3a582), box: true, tip: WHITE },
  russia: { rows: 1, cols: 4, r: 0.1, len: 1.1, angle: 84, gap: 0.03, skin: LEAF, tip: WHITE },
  china: { rows: 2, cols: 3, r: 0.085, len: 1.0, angle: 72, gap: 0.02, skin: col(0x74804e), tip: RED },
  uk: { rows: 3, cols: 4, r: 0.055, len: 0.8, angle: 78, skin: col(0x4c5a42), box: true, tip: WHITE },
  france: { rows: 2, cols: 4, r: 0.07, len: 0.95, angle: 52, skin: col(0xc8b98e), box: true, tip: col(0x1f3f8f) },
  vietnam: { rows: 2, cols: 2, r: 0.1, len: 1.05, angle: 82, gap: 0.03, skin: col(0x4c6338), tip: WHITE },
};

const BUNKER: PerNation = {
  usa(k, s) {
    // Observation post behind gabions, roofed with sandbags.
    for (const a of [0, 90, 180, 270]) k.at(0, 0, 0, a, () => { for (let i = 0; i < 6; i++) k.box(SAND, 0.24, 0.3, 0.25, 0.74, 0.08, -0.62 + i * 0.25, 0.02).box(IRON, 0.245, 0.012, 0.255, 0.74, 0.22, -0.62 + i * 0.25, 0); });
    k.box(s.wall, 1.0, 0.42, 1.0, 0, 0.08, 0, 0);
    for (const a of [0, 90, 180, 270]) k.at(0, 0, 0, a, () => k.box(BLACK, 0.02, 0.08, 0.6, 0.5, 0.4, 0, 0).rod(DARK, 'x', 0.02, 0.02, 0.24, 0.6, 0.44, 0.1, 6).box(TEAM, 0.03, 0.04, 0.9, 0.51, 0.5, 0, 0));
    k.box(s.trim, 1.16, 0.06, 1.16, 0, 0.5, 0, 0);
    for (const e of [-1, 1]) k.sacks(0, e * 0.5, 1.0, 0, 0.56).sacks(e * 0.5, 0, 0.9, 90, 0.56);
    k.antenna(-0.3, 0.56, -0.3, 0.5);
    pole(k, 0.25, 0.25, 0.55, 0.3, 0.56);
  },
  russia(k) {
    // Concrete dome half buried in the ground.
    k.cyl(col(0x6a6a42), 0.86, 0.66, 0.16, 0, 0.08, 0, 18).cyl(GREY, 0.6, 0.58, 0.24, 0, 0.12, 0, 18).dome(GREY, 0.58, 0, 0.36, 0, 0.6, 14).hoop(TEAM, 0.59, 0.03, 0, 0.38, 0);
    for (const a of [0, 60, 120, 180, 240, 300]) k.at(0, 0, 0, a, () => k.box(DARK, 0.03, 0.08, 0.26, 0.595, 0.24, 0, 0).rod(IRON, 'x', 0.02, 0.02, 0.22, 0.68, 0.28, 0, 6));
    k.cyl(IRON, 0.12, 0.1, 0.1, 0, 0.7, 0, 10);
    for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [-0.8, -0.8]]) k.bar(RUST, 0.02, [x - 0.08, 0.09, z - 0.08], [x + 0.08, 0.27, z + 0.08]).bar(RUST, 0.02, [x + 0.08, 0.09, z - 0.08], [x - 0.08, 0.27, z + 0.08]);
    pole(k, 0.8, -0.8, 0.95, 0.32);
  },
  china(k, s) {
    // Watch tower of the Great Wall.
    const stone = col(0x9c8f78);
    k.box(stone, 1.5, 0.14, 1.5, 0, 0.08, 0, 0).wedge(stone, 1.24, 1.24, 1.12, 1.12, 0.5, 0, 0.2, 0, 0, 0).box(s.wall2, 1.2, 0.04, 1.2, 0, 0.68, 0, 0);
    for (const a of [0, 90, 180, 270])
      k.at(0, 0, 0, a, () => {
        for (let i = 0; i < 5; i++) k.box(stone, 0.09, 0.14, 0.15, 0.55, 0.72, -0.48 + i * 0.24, 0);
        for (const z of [-0.32, 0, 0.32]) k.box(BLACK, 0.04, 0.18, 0.11, 0.59, 0.36, z, 0).rod(DARK, 'x', 0.018, 0.018, 0.2, 0.66, 0.42, z, 6);
        k.box(TEAM, 0.02, 0.05, 1.0, 0.585, 0.6, 0, 0);
      });
    mass(k, s, 0, 0, 0.5, 0.5, 0.2, { y: 0.72, floors: 1, roof: 0.18 });
    pole(k, 0.42, 0.42, 0.6, 0.32, 0.72);
  },
  uk(k, s) {
    // Hexagonal brick pillbox.
    k.cyl(s.trim, 0.82, 0.82, 0.08, 0, 0.08, 0, 6).cyl(s.wall, 0.76, 0.74, 0.4, 0, 0.14, 0, 6).cyl(CONCRETE, 0.84, 0.82, 0.1, 0, 0.54, 0, 6).cyl(TEAM, 0.845, 0.845, 0.025, 0, 0.53, 0, 6).cyl(col(0x5f7f3f), 0.7, 0.66, 0.05, 0, 0.64, 0, 6);
    for (let i = 0; i < 6; i++) k.at(0, 0, 0, i * 60, () => k.box(s.trim, 0.04, 0.12, 0.42, 0.645, 0.32, 0, 0).box(BLACK, 0.05, 0.06, 0.34, 0.65, 0.35, 0, 0).rod(DARK, 'x', 0.018, 0.018, 0.2, 0.74, 0.38, 0, 6));
    k.box(s.wall, 0.16, 0.24, 0.2, -0.3, 0.66, 0.2, 0);
    k.sacks(0.8, 0.62, 0.4, 50);
    pole(k, 0, 0, 0.6, 0.32, 0.66);
  },
  france(k) {
    // Block of the Maginot line with steel bells.
    k.wedge(col(0x5f7f3f), 1.66, 1.66, 1.3, 1.3, 0.2, 0, 0.08, 0, 0, 0.3).box(CONCRETE, 1.1, 0.34, 1.0, 0.08, 0.14, 0, 0.04).box(TEAM, 1.12, 0.03, 1.02, 0.08, 0.42, 0, 0);
    for (const [x, z, r] of [[0.25, -0.24, 0.2], [0.25, 0.26, 0.16], [-0.28, 0, 0.18]]) {
      k.cyl(IRON, r, r, 0.12, x, 0.46, z, 14).dome(STEEL, r, x, 0.58, z, 0.9, 14);
      for (const a of [0, 120, 240]) k.at(x, 0.52, z, a, () => k.box(BLACK, 0.012, 0.035, r * 0.8, r * 0.98, 0, 0, 0).rod(DARK, 'x', 0.014, 0.014, 0.16, r + 0.06, 0.018, 0, 6));
    }
    k.box(BLACK, 0.02, 0.1, 0.5, 0.63, 0.24, 0, 0).rod(IRON, 'x', 0.026, 0.024, 0.3, 0.72, 0.29, 0.1, 8).rod(IRON, 'x', 0.026, 0.024, 0.3, 0.72, 0.29, -0.1, 8);
    pole(k, -0.7, -0.7, 0.95, 0.32);
  },
  vietnam(k) {
    // Tunnel mound: grass, hidden firing slits, thatched lookout and sharpened stakes.
    const grass = col(0x55752f);
    k.cyl(col(0x7a6844), 0.86, 0.72, 0.16, 0, 0.08, 0, 14).cyl(grass, 0.74, 0.5, 0.26, 0, 0.22, 0, 14).cyl(grass, 0.5, 0.2, 0.12, 0, 0.48, 0, 14);
    for (const a of [0, 60, 120, 180, 240, 300]) k.at(0, 0, 0, a, () => { k.box(col(0x6e4a2c), 0.14, 0.05, 0.4, 0.64, 0.38, 0, 0).box(BLACK, 0.12, 0.08, 0.3, 0.655, 0.3, 0, 0).rod(DARK, 'x', 0.018, 0.018, 0.22, 0.76, 0.34, 0, 6); for (let i = 0; i < 3; i++) k.bar(col(0x3d5a26), 0.014, [0.5, 0.42, -0.1 + i * 0.1], [0.53, 0.56, -0.14 + i * 0.14], 3); });
    k.hoop(TEAM, 0.5, 0.022, 0, 0.48, 0);
    for (let i = 0; i < 4; i++) k.cyl(col(0x7f8f3f), 0.016, 0.016, 0.26, Math.cos(i * 1.57 + 0.78) * 0.16, 0.56, Math.sin(i * 1.57 + 0.78) * 0.16, 5);
    k.cyl(col(0xa88a4e), 0.32, 0.02, 0.2, 0, 0.8, 0, 12);
    for (const [x, z] of [[0.82, 0.82], [-0.82, 0.82], [0.82, -0.82]]) for (let i = 0; i < 3; i++) k.bar(col(0xb8ae66), 0.014, [x, 0.08, z], [x + (i - 1) * 0.08, 0.3, z + ((i * 2) % 3 - 1) * 0.06], 4);
    pole(k, -0.78, -0.78, 1.0, 0.36);
  },
};

const WALL: PerNation = {
  usa(k) {
    // Row of tall concrete barriers.
    const c = col(0xb5b0a4);
    for (const x of [-0.33, 0, 0.33]) for (const z of [-0.33, 0, 0.33]) if (!x || !z) k.wedge(c, 0.3, 0.3, 0.2, 0.2, 0.14, x, -0.04, z, 0, 0).box(c, 0.28, 0.56, 0.28, x, 0.06, z, 0.02);
    k.box(TEAM, 0.18, 0.02, 0.18, 0, 0.62, 0, 0).box(YELLOW, 0.3, 0.03, 0.3, 0, 0.36, 0, 0);
  },
  russia(k) {
    // Grey panels with raised diamonds between posts.
    const c = col(0x9a9c98);
    k.box(GREY, 0.98, 0.14, 0.3, 0, -0.04, 0, 0).box(GREY, 0.3, 0.14, 0.98, 0, -0.04, 0, 0).box(c, 1, 0.5, 0.12, 0, 0.08, 0, 0).box(c, 0.12, 0.5, 1, 0, 0.08, 0, 0).box(GREY, 0.2, 0.62, 0.2, 0, 0.06, 0, 0);
    for (const x of [-0.3, 0.3]) for (const y of [0.13, 0.33]) for (const e of [-1, 1]) k.box(GREY, 0.2, 0.15, 0.03, x, y, e * 0.065, 0.014).box(GREY, 0.03, 0.15, 0.2, e * 0.065, y, x, 0.014);
    k.box(TEAM, 0.22, 0.03, 0.22, 0, 0.68, 0, 0);
    for (const y of [0.62, 0.68]) k.bar(DARK, 0.007, [-0.5, y, 0], [0.5, y, 0], 3).bar(DARK, 0.007, [0, y, -0.5], [0, y, 0.5], 3);
  },
  china(k) {
    // Stone rampart with battlements on both sides.
    const c = col(0x9c8f78);
    const d = col(0x857a66);
    k.wedge(c, 1, 0.66, 1, 0.54, 0.46, 0, -0.04, 0, 0, 0).wedge(c, 0.66, 1, 0.54, 1, 0.46, 0, -0.04, 0, 0, 0).box(d, 1, 0.02, 0.38, 0, 0.42, 0, 0).box(d, 0.38, 0.02, 1, 0, 0.42, 0, 0);
    for (const a of [-0.4, 0.4]) for (const b of [-0.24, 0.24]) k.box(c, 0.16, 0.13, 0.07, a, 0.42, b, 0).box(c, 0.07, 0.13, 0.16, b, 0.42, a, 0);
    k.box(TEAM, 0.16, 0.05, 0.16, 0, 0.43, 0, 0);
  },
  uk(k, s) {
    // Brick wall with a stone coping and a pier.
    k.box(s.trim, 1, 0.1, 0.34, 0, -0.04, 0, 0).box(s.trim, 0.34, 0.1, 1, 0, -0.04, 0, 0).box(s.wall, 1, 0.42, 0.24, 0, 0.06, 0, 0).box(s.wall, 0.24, 0.42, 1, 0, 0.06, 0, 0).box(s.trim, 1, 0.05, 0.3, 0, 0.48, 0, 0).box(s.trim, 0.3, 0.05, 1, 0, 0.48, 0, 0);
    k.box(s.wall2, 0.36, 0.56, 0.36, 0, 0.04, 0, 0).box(s.trim, 0.42, 0.05, 0.42, 0, 0.6, 0, 0).wedge(TEAM, 0.3, 0.3, 0.04, 0.04, 0.1, 0, 0.65, 0, 0, 0);
  },
  france(k, s) {
    // Limestone with a round bastion post and iron spikes.
    k.box(s.wall, 1, 0.42, 0.28, 0, -0.04, 0, 0).box(s.wall, 0.28, 0.42, 1, 0, -0.04, 0, 0).box(s.trim, 1, 0.04, 0.34, 0, 0.38, 0, 0).box(s.trim, 0.34, 0.04, 1, 0, 0.38, 0, 0);
    for (const t of [-0.42, -0.3, 0.3, 0.42]) k.cyl(DARK, 0.012, 0.012, 0.16, t, 0.42, 0, 4).cyl(GOLD, 0.02, 0.002, 0.05, t, 0.58, 0, 4).cyl(DARK, 0.012, 0.012, 0.16, 0, 0.42, t, 4).cyl(GOLD, 0.02, 0.002, 0.05, 0, 0.58, t, 4);
    k.cyl(s.wall2, 0.2, 0.18, 0.6, 0, -0.04, 0, 14).cyl(TEAM, 0.2, 0.2, 0.03, 0, 0.55, 0, 14).cyl(s.roof, 0.22, 0.01, 0.18, 0, 0.58, 0, 14);
  },
  vietnam(k) {
    // Village rampart: bank of earth with a palisade of sharpened bamboo.
    const earth = col(0x7a6844);
    k.wedge(earth, 1, 0.5, 1, 0.24, 0.22, 0, -0.04, 0, 0, 0).wedge(earth, 0.5, 1, 0.24, 1, 0.22, 0, -0.04, 0, 0, 0);
    bamboo(k, 0, 0, 1, 0, 0.14, 0.46);
    bamboo(k, 0, 0, 1, 90, 0.14, 0.46);
    k.box(TEAM, 0.18, 0.05, 0.18, 0, 0.52, 0, 0.01);
    for (const [x, z] of [[0.24, 0.2], [-0.26, 0.2], [0.2, -0.25]]) k.bar(col(0xb8ae66), 0.013, [x * 0.7, 0.12, z * 0.7], [x * 1.4, 0.3, z * 1.4], 4);
  },
};

const SILO: Make = (k, s, n) => {
  const warhead = { usa: WHITE, russia: OLIVE, china: WHITE, uk: col(0x3a4046), france: col(0x26282c), vietnam: col(0x4c6338) }[n];
  const tip = { usa: col(0x2c3136), russia: RED, china: RED, uk: WHITE, france: col(0x1f3f8f), vietnam: GOLD }[n];
  const [x, z] = [0.3, 0];
  // Shaft: square slab, round or many-cornered rim depending on the nation.
  const seg = { usa: 4, russia: 28, china: 8, uk: 6, france: 20, vietnam: 12 }[n];
  k.at(x, 0, z, n === 'usa' ? 45 : 0, () => k.cyl(s.ground, 1.08, 0.98, 0.24, 0, 0.08, 0, seg).cyl(s.trim, 0.94, 0.94, 0.05, 0, 0.32, 0, seg).cyl(TEAM, 0.86, 0.86, 0.02, 0, 0.365, 0, seg)).cyl(IRON, 0.62, 0.62, 0.05, x, 0.36, z, 26).cyl(BLACK, 0.48, 0.48, 0.03, x, 0.4, z, 26);
  k.cyl(warhead, 0.23, 0.23, 0.68, x, 0.4, z, 18).cyl(TEAM, 0.235, 0.235, 0.08, x, 0.84, z, 18).cyl(warhead, 0.23, 0.13, 0.24, x, 1.08, z, 18).cyl(tip, 0.13, 0.01, 0.26, x, 1.32, z, 18);
  for (let i = 0; i < 4; i++) k.at(x, 0, z, i * 90 + 45, () => k.box(DARK, 0.18, 0.24, 0.03, 0.29, 0.42, 0, 0));
  // Lid: two halves, one round lid on a hinge, or a sliding slab.
  if (n === 'usa' || n === 'uk') k.box(s.wall2, 0.9, 0.16, 1.1, x, 0.38, z + 1.05 * (n === 'uk' ? -1 : 1), 0.04).hazard(x, z + 0.5 * (n === 'uk' ? -1 : 1), 0.8, 0.1, 0.38);
  else if (n === 'russia') k.tilt(x - 0.72, 0.42, z, 74, () => k.rod(GREY, 'z', 0.02, 0.02, 0.4, 0, 0, 0).cyl(GREY, 0.6, 0.55, 0.12, 0.6, 0, 0, 24).cyl(TEAM, 0.3, 0.3, 0.02, 0.6, 0.12, 0, 20));
  else for (const e of [-1, 1]) k.wedge(n === 'china' ? s.wall : s.wall2, 1.1, 0.1, 0.9, 0.08, 0.56, x, 0.36, e * 0.8).box(TEAM, 0.8, 0.07, 0.04, x, 0.76, e * 0.86, 0);
  if (n !== 'russia') { lattice(k, n === 'china' ? RED : n === 'france' ? col(0x6b4c36) : STEEL, -0.62, 0, 0.34, 1.6, 0.2, 0.08, 7); k.box(YELLOW, 0.6, 0.05, 0.08, -0.3, 1.05, 0, 0); }
  mass(k, s, -1.02, -0.9, 0.6, 0.8, 0.42, { roof: 0.24 });
  k.silo(STEEL, -1.12, 0.6, 0.18, 0.5).silo(STEEL, -1.12, 1.06, 0.18, 0.5).pipe(BRASS, 0.035, [-0.95, 0.4, 0.6], [-0.6, 0.4, 0.62], [-0.5, 0.2, 0.4]);
  for (const [lx, lz] of [[1.3, 1.3], [1.3, -1.3]]) k.lamp(lx, 0.08, lz);
  pole(k, -0.42, -1.24, 1.2, 0.46);
};

const missileDefense: Make = (k, s, n) => {
  k.cyl(s.ground, 0.52, 0.46, 0.14, 0.2, 0.08, 0.1, n === 'uk' ? 6 : n === 'china' ? 8 : 20).hoop(TEAM, 0.48, 0.025, 0.2, 0.2, 0.1);
  k.on('turret', 0.2, 0.24, 0.1, () => {
    k.box(IRON, 0.5, 0.1, 0.56, 0.2, 0.22, 0.1).box(DARK, 0.2, 0.2, 0.24, 0.1, 0.3, 0.1);
    tubes(k, 0.12, 0.56, 0.1, DEFENSE[n]);
  });
  mass(k, s, -0.6, -0.6, 0.48, 0.46, 0.3, { roof: 0.16, floors: 1 });
  k.bar(IRON, 0.035, [-0.62, 0.08, 0.5], [-0.62, 0.62, 0.5]);
  if (n === 'uk' || n === 'russia' || n === 'vietnam') k.ball(WHITE, 0.22, -0.62, 0.78, 0.5).hoop(TEAM, 0.223, 0.012, -0.62, 0.78, 0.5);
  else k.tilt(-0.6, 0.66, 0.5, -18, () => k.box(s.wall2, 0.06, 0.44, n === 'china' ? 0.44 : 0.62, 0, -0.12, 0, 0.01).box(n === 'china' ? LIME : ICE, 0.012, 0.34, n === 'china' ? 0.34 : 0.5, 0.036, -0.07, 0, 0));
  pole(k, 0.8, -0.8, 0.95, 0.34);
};

/** Special buildings: each is the business of one bloc, so only its nation has an own version. */
const SPECIAL: Partial<Record<NationId, Partial<Record<BuildingTypeId, Make>>>> = {
  usa: {
    'field-hospital'(k, s) {
      // Field tents in a cross, with a landing pad.
      for (const [x, z, a] of [[-0.42, -0.3, 0], [-0.42, -0.3, 90]] as const)
        k.at(x, 0, z, a, () => k.loft(WHITE, [{ y: 0.08, x0: -0.5, x1: 0.5, z0: -0.22, z1: 0.22 }, { y: 0.28, x0: -0.5, x1: 0.5, z0: -0.2, z1: 0.2 }, { y: 0.44, x0: -0.5, x1: 0.5, z0: -0.02, z1: 0.02 }]).box(DARK, 0.012, 0.22, 0.13, 0.505, 0.08, 0, 0));
      k.box(WHITE, 0.4, 0.4, 0.4, -0.42, 0.08, -0.3, 0).box(TEAM, 0.42, 0.03, 0.42, -0.42, 0.46, -0.3, 0);
      cross(k, -0.42, 0.49, -0.3, 0.15);
      k.cyl(DARK, 0.36, 0.36, 0.02, 0.5, 0.085, 0.48, 24).hoop(WHITE, 0.33, 0.014, 0.5, 0.1, 0.48);
      cross(k, 0.5, 0.1, 0.48, 0.2);
      mass(k, s, 0.56, -0.5, 0.46, 0.6, 0.28, { floors: 1 });
      k.box(WHITE, 0.3, 0.16, 0.16, -0.3, 0.12, 0.6, 0.02).box(RED, 0.31, 0.025, 0.165, -0.3, 0.19, 0.6, 0);
      pole(k, 0.04, 0.8, 0.95, 0.36);
    },
  },
  russia: {
    howitzer(k) {
      // Railway gun on a turntable.
      k.cyl(GREY, 0.84, 0.8, 0.12, 0, 0.08, 0, 26).cyl(DARK, 0.66, 0.66, 0.02, 0, 0.19, 0, 26).hoop(TEAM, 0.74, 0.03, 0, 0.2, 0);
      for (const [x, z] of [[0.82, 0.82], [-0.82, 0.82], [-0.82, -0.82]]) k.bar(RUST, 0.02, [x - 0.08, 0.09, z - 0.08], [x + 0.08, 0.27, z + 0.08]).bar(RUST, 0.02, [x + 0.08, 0.09, z - 0.08], [x - 0.08, 0.27, z + 0.08]);
      k.on('turret', 0, 0.24, 0, () => {
        k.box(IRON, 1.2, 0.07, 0.36, -0.05, 0.2, 0);
        for (const x of [-0.5, -0.3, 0.25, 0.45]) for (const e of [-1, 1]) k.rod(DARK, 'z', 0.07, 0.07, 0.05, x, 0.24, e * 0.2, 12);
        for (const e of [-1, 1]) k.solid(LEAF, [e * 0.17 - 0.03, e * 0.17 + 0.03].map((z) => [[-0.45, 0.27, z], [0.42, 0.27, z], [0.16, 0.62, z], [-0.2, 0.62, z]] as [number, number, number][]));
        k.box(TEAM, 0.24, 0.04, 0.42, -0.02, 0.6, 0, 0).tilt(-0.02, 0.6, 0, 38, () => k.rod(LEAF, 'x', 0.16, 0.13, 0.5, -0.05, 0, 0).rod(STEEL, 'x', 0.09, 0.065, 1.2, 0.75, 0, 0).rod(DARK, 'x', 0.09, 0.09, 0.14, 1.34, 0, 0));
        star(k, RED, 0.38, 0.4, 0, 0.09);
      });
      k.crate(-0.84, -0.4, 0.18, 10);
      pole(k, 0.82, -0.82, 0.95, 0.36);
    },
  },
  china: {
    'repair-bay'(k, s) {
      // Open pavilion over the pad.
      k.box(DARK, 1.2, 0.02, 1.3, 0.2, 0.085, 0, 0).cyl(LIME, 0.42, 0.42, 0.012, 0.2, 0.1, 0, 24).cyl(DARK, 0.37, 0.37, 0.014, 0.2, 0.1, 0, 24);
      for (const x of [-0.32, 0.72]) for (const z of [-0.56, 0.56]) k.cyl(RED, 0.05, 0.05, 0.75, x, 0.08, z, 10).box(WHITE, 0.14, 0.06, 0.14, x, 0.08, z, 0);
      k.box(s.trim, 1.16, 0.06, 0.08, 0.2, 0.78, -0.56, 0).box(s.trim, 1.16, 0.06, 0.08, 0.2, 0.78, 0.56, 0);
      // Roof only over the rear half, so the vehicle stays visible.
      s.top(k, -0.24, 0, 0.44, 1.2, 0.82, 0.22);
      mass(k, s, -0.68, 0, 0.36, 1.3, 0.34, { roof: 0, floors: 1 });
      for (const e of [-1, 1]) k.cyl(IRON, 0.1, 0.08, 0.1, 0.3, 0.08, e * 0.76).bar(YELLOW, 0.04, [0.3, 0.18, e * 0.76], [0.5, 0.58, e * 0.6], 7).ball(IRON, 0.055, 0.5, 0.58, e * 0.6).bar(YELLOW, 0.03, [0.5, 0.58, e * 0.6], [0.3, 0.38, e * 0.24], 7).ball(ICE, 0.03, 0.3, 0.36, e * 0.23);
      pole(k, 0.84, 0.84, 0.95, 0.36);
    },
  },
  uk: {
    bastion(k, s) {
      // Round keep with battlements; twin guns in a steel turret.
      const stone = col(0xb0a68f);
      k.cyl(stone, 0.86, 0.78, 0.36, 0, 0.08, 0, 20).cyl(s.trim, 0.82, 0.82, 0.04, 0, 0.42, 0, 20);
      for (let i = 0; i < 14; i++) k.at(0, 0.46, 0, (i * 360) / 14, () => k.box(stone, 0.1, 0.12, 0.17, 0.75, 0, 0, 0));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.cyl(stone, 0.2, 0.18, 0.62, x * 0.7, 0.08, z * 0.7, 12).cyl(TEAM, 0.2, 0.2, 0.03, x * 0.7, 0.66, z * 0.7, 12).cyl(s.roof, 0.22, 0.01, 0.24, x * 0.7, 0.69, z * 0.7, 12);
      for (let i = 0; i < 6; i++) k.at(0, 0.2, 0, i * 60 + 30, () => k.box(BLACK, 0.02, 0.12, 0.03, 0.835, 0, 0, 0));
      k.on('turret', 0, 0.5, 0, () => {
        k.cyl(IRON, 0.46, 0.44, 0.08, 0, 0.44, 0, 20).loft(col(0x93a0a6), [{ y: 0.52, x0: -0.5, x1: 0.36, z0: -0.38, z1: 0.38, c: 0.14 }, { y: 0.68, x0: -0.52, x1: 0.42, z0: -0.4, z1: 0.4, c: 0.14 }, { y: 0.86, x0: -0.4, x1: 0.1, z0: -0.26, z1: 0.26, c: 0.1 }]).box(TEAM, 0.3, 0.03, 0.36, -0.16, 0.855, 0, 0);
        for (const z of [-0.17, 0.17]) k.rod(IRON, 'x', 0.085, 0.075, 0.26, 0.46, 0.7, z).rod(STEEL, 'x', 0.052, 0.045, 0.66, 0.84, 0.7, z).rod(DARK, 'x', 0.065, 0.065, 0.1, 1.17, 0.7, z);
        k.box(IRON, 0.08, 0.08, 0.6, -0.28, 0.88, 0, 0.02);
      });
      pole(k, -0.7, 0.7, 1.25, 0.36);
    },
  },
  france: {
    'oil-derrick'(k, s) {
      // Two nodding pumps and a storage tank.
      for (const z of [-0.5, 0.1]) {
        k.box(IRON, 0.9, 0.05, 0.22, -0.2, 0.08, z);
        for (const e of [-0.08, 0.08]) k.bar(TEAM, 0.028, [-0.42, 0.1, z + e], [-0.24, 0.66, z + e * 0.4]).bar(TEAM, 0.028, [-0.06, 0.1, z + e], [-0.24, 0.66, z + e * 0.4]);
        k.tilt(-0.24, 0.7, z, z < 0 ? 12 : -10, () => k.box(YELLOW, 0.95, 0.08, 0.09, -0.02, -0.04, 0, 0.01).solid(YELLOW, [-0.045, 0.045].map((o) => [[-0.5, 0.16, o], [-0.38, 0.1, o], [-0.4, -0.14, o], [-0.52, -0.2, o]] as [number, number, number][])).box(DARK, 0.16, 0.2, 0.14, 0.4, -0.12, 0, 0.02));
        k.cyl(STEEL, 0.03, 0.03, 0.3, -0.72, 0.08, z, 8).bar(DARK, 0.007, [-0.73, 0.36, z], [-0.73, 0.62, z], 3).rod(DARK, 'z', 0.14, 0.14, 0.05, 0.16, 0.26, z + 0.11, 14);
      }
      k.silo(s.wall2, 0.56, -0.44, 0.28, 0.42).pipe(BRASS, 0.035, [-0.72, 0.2, 0.1], [-0.3, 0.16, 0.4], [0.5, 0.2, 0.3], [0.56, 0.3, -0.18]);
      mass(k, s, 0.1, 0.68, 0.7, 0.34, 0.24, { roof: 0.18, floors: 1 });
      pole(k, 0.8, 0.72, 0.95, 0.36);
    },
  },
  vietnam: {
    howitzer(k, s) {
      // Long 130 mm field gun in a ring of earth, hidden under branches.
      const earth = col(0x7a6844);
      for (let i = 0; i < 9; i++) k.at(0, 0.08, 0, i * 36 + 36, () => k.wedge(earth, 0.18, 0.5, 0.07, 0.42, 0.24, 0.74, 0, 0, 0, 0).box(i % 2 ? TEAM : col(0x55752f), 0.09, 0.02, 0.4, 0.74, 0.24, 0, 0));
      k.cyl(s.ground, 0.62, 0.62, 0.015, 0, 0.086, 0, 20);
      k.on('turret', 0, 0.24, 0, () => {
        // Split trail, wheels, shield, very long barrel.
        for (const e of [-1, 1]) k.bar(OLIVE, 0.035, [-0.05, 0.22, e * 0.1], [-0.62, 0.12, e * 0.34]).rod(DARK, 'z', 0.15, 0.15, 0.08, 0, 0.24, e * 0.28, 16).rod(TEAM, 'z', 0.07, 0.07, 0.09, 0, 0.24, e * 0.28, 12);
        k.box(OLIVE, 0.02, 0.34, 0.5, 0.12, 0.24, 0, 0).box(OLIVE, 0.3, 0.12, 0.18, -0.06, 0.28, 0, 0.02).tilt(-0.05, 0.46, 0, 30, () => k.rod(OLIVE, 'x', 0.08, 0.07, 0.4, 0, 0, 0).rod(STEEL, 'x', 0.055, 0.04, 1.3, 0.75, 0, 0).rod(DARK, 'x', 0.065, 0.065, 0.14, 1.42, 0, 0));
        for (const z of [-0.2, 0.2]) for (let i = 0; i < 4; i++) k.bar(col(0x3d5a26), 0.014, [0.1, 0.56, z], [0.04 + i * 0.04, 0.76 - (i % 2) * 0.05, z + (i - 1.5) * 0.05], 3);
      });
      palm(k, -0.8, -0.8, 0.8);
      k.crate(-0.8, 0.78, 0.16, 10).crate(-0.62, 0.84, 0.14, 30);
      pole(k, 0.82, -0.82, 1.0, 0.4);
    },
  },
};

const onPlinth = (size: number, make: Make): Make => (k, s, n) => {
  plinth(k, size);
  k.box(s.ground, size - 0.42, 0.012, size - 0.42, 0, 0.08, 0, 0);
  make(k, s, n);
};
const airfield: Make = (k, s, n) => {
  // Runway on the side the aircraft use (see `RUNWAY_SIDE` in the game core).
  const z = n === 'russia' || n === 'uk' || n === 'vietnam' ? -0.72 : 0.72;
  plinth(k, 6, 3);
  k.box(s.ground, 5.58, 0.012, 2.58, 0, 0.08, 0, 0);
  runway(k, z);
  k.shift(-1.44, () => AIRFIELD[n](k, s, n));
  flightLine(k, s, z);
};
const onPad = (make: Make): Make => (k, s, n) => {
  pad(k, n, s);
  make(k, s, n);
};
const by = (list: PerNation): Make => (k, s, n) => list[n](k, s, n);

const MAKE: Partial<Record<BuildingTypeId, Make>> = {
  headquarters: onPlinth(3, by(HEADQUARTERS)),
  'power-plant': onPlinth(2, by(POWER)),
  'resource-extractor': onPlinth(2, by(EXTRACTOR)),
  barracks: onPlinth(2, by(BARRACKS)),
  'war-factory': onPlinth(3, by(FACTORY)),
  airfield,
  'research-center': onPlinth(2, by(RESEARCH)),
  'radar-station': onPlinth(2, by(RADAR)),
  'naval-yard': NAVAL,
  'defense-turret': onPad(by(TURRET)),
  'sam-site': onPad(SAM),
  'missile-launcher': onPad(MISSILES),
  'missile-defense': onPlinth(2, missileDefense),
  'missile-silo': onPlinth(3, SILO),
  bunker: onPlinth(2, by(BUNKER)),
  wall: by(WALL),
};

/** The nation's own version of a building; null = it has none (captured special buildings). */
export function nationStructure(type: BuildingTypeId, nation: NationId): Model | null {
  const special = SPECIAL[nation]?.[type];
  const make = special ? onPlinth(2, special) : MAKE[type];
  if (!make) return null;
  const k = new Kit();
  make(k, STYLES[nation], nation);
  return k.build();
}
