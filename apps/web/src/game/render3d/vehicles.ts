import type { UnitTypeId } from '@shadow-front/shared-types';
import { AMBER, BLACK, BRASS, DARK, GLASS, ICE, IRON, Kit, PAINT, PAINT_DARK, PAINT_LIGHT, RUBBER, SAND, STEEL, TEAM, WHITE, YELLOW, type Mat } from './kit';
import type { Model } from './models';

/** Ground vehicles: chunky hulls, wide tracks, big guns. +X = front. */

/** A pair of tracks: `x0..x1` long, `h` high, `w` wide, outer edge at `z`. */
export function tracks(k: Kit, x0: number, x1: number, h: number, w: number, z: number, wheels: number, skirt: Mat | null = PAINT): void {
  for (const s of [-1, 1]) {
    const c = s * (z - w / 2);
    const r = (y: number, a: number, b: number) => ({ y, x0: x0 + a, x1: x1 - b, z0: c - w / 2, z1: c + w / 2 });
    k.loft(RUBBER, [r(0, h * 0.5, h * 0.6), r(h * 0.3, h * 0.12, h * 0.16), r(h * 0.62, 0, 0), r(h * 0.86, h * 0.08, h * 0.08), r(h, h * 0.35, h * 0.35)]);
    // Track links.
    const n = Math.round((x1 - x0 - h * 0.8) / 0.065);
    for (let i = 0; i <= n; i++) k.box(IRON, 0.028, 0.018, w * 1.02, x0 + h * 0.4 + ((x1 - x0 - h * 0.8) / n) * i, h - 0.004, c, 0);
    for (let i = 0; i < 4; i++) for (const e of [0, 1]) k.box(IRON, 0.03, 0.03, w * 1.02, e ? x1 - h * (0.42 - i * 0.12) - 0.01 : x0 + h * (0.42 - i * 0.12), h * (0.12 + i * 0.16), c, 0);
    for (let i = 0; i < wheels; i++) {
      const x = x0 + h * 0.62 + ((x1 - x0 - h * 1.3) / (wheels - 1)) * i;
      const outer = s * (z + 0.004);
      k.rod(STEEL, 'z', h * 0.36, h * 0.36, 0.03, x, h * 0.4, outer, 12).rod(TEAM, 'z', h * 0.16, h * 0.16, 0.045, x, h * 0.4, outer, 8);
    }
    if (skirt) k.box(skirt, x1 - x0 - h * 0.5, h * 0.3, w * 1.12, (x0 + x1) / 2, h * 0.84, c, 0.02);
  }
}

export function wheels(k: Kit, xs: number[], r: number, z: number, w = 0.1): void {
  for (const x of xs)
    for (const s of [-1, 1]) {
      k.rod(RUBBER, 'z', r, r, w, x, r, s * z, 14).rod(STEEL, 'z', r * 0.58, r * 0.5, 0.02, x, r, s * (z + w / 2 + 0.006), 10).rod(TEAM, 'z', r * 0.25, r * 0.2, 0.03, x, r, s * (z + w / 2 + 0.014), 8);
    }
}

export function gun(k: Kit, x: number, y: number, z: number, len: number, r: number): void {
  k.rod(IRON, 'x', r * 1.9, r * 1.6, len * 0.22, x + len * 0.1, y, z).recoiling(() => barrel(k, x, y, z, len, r));
}

function barrel(k: Kit, x: number, y: number, z: number, len: number, r: number): void {
  k.rod(STEEL, 'x', r * 1.1, r, len * 0.8, x + len * 0.58, y, z);
  k.rod(PAINT_DARK, 'x', r * 1.35, r * 1.35, len * 0.16, x + len * 0.55, y, z).rod(DARK, 'x', r * 1.6, r * 1.6, len * 0.12, x + len, y, z);
}

/** Kit carried outside: tool boxes, rolled canvas, jerrycans, a tow cable. */
export function stowage(k: Kit, x: number, y: number, z: number): void {
  k.box(SAND, 0.13, 0.07, 0.08, x, y, z, 0.012).box(IRON, 0.135, 0.014, 0.084, x, y + 0.03, z, 0).rod(SAND, 'x', 0.03, 0.03, 0.16, x + 0.17, y + 0.03, z, 7).box(PAINT_DARK, 0.05, 0.08, 0.06, x - 0.11, y, z, 0.01);
}

/** Commander's hatch with periscopes. */
export function hatch(k: Kit, x: number, y: number, z: number, r = 0.055): void {
  k.cyl(PAINT_DARK, r, r * 0.9, 0.025, x, y, z, 10).cyl(IRON, r * 0.6, r * 0.6, 0.012, x, y + 0.024, z, 8);
  for (const a of [0, 120, 240]) k.at(x, y + 0.012, z, a, () => k.box(GLASS, 0.018, 0.022, 0.022, r, 0, 0, 0));
}

/** Row of add-on armour bricks along x. */
export function bricks(k: Kit, x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) k.box(PAINT_LIGHT, 0.072, 0.06, 0.03, x + i * 0.08, y, z, 0.01);
}

/** Truck cab at the front of a vehicle. */
export function cab(k: Kit, x: number, y: number, w: number): void {
  k.loft(PAINT, [
    { y, x0: x - 0.17, x1: x + 0.2, z0: -w / 2, z1: w / 2, c: 0.03 },
    { y: y + 0.17, x0: x - 0.17, x1: x + 0.18, z0: -w / 2, z1: w / 2, c: 0.03 },
    { y: y + 0.32, x0: x - 0.16, x1: x + 0.06, z0: -w / 2 + 0.03, z1: w / 2 - 0.03, c: 0.03 },
  ]);
  k.tilt(x + 0.128, y + 0.245, 0, 38, () => k.box(GLASS, 0.012, 0.12, w * 0.78, 0, -0.06, 0, 0)).box(TEAM, 0.18, 0.03, w * 0.8, x - 0.06, y + 0.315, 0);
  k.box(IRON, 0.05, 0.08, w * 1.02, x + 0.2, y - 0.03, 0);
  for (const s of [-1, 1]) k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.04, 0.06, x + 0.2, y + 0.07, s * w * 0.36, 0);
}

/** Launch tubes for anti-air missiles, pointing up at `deg`: `rows` × `cols` around the point. */
export function samPod(k: Kit, x: number, y: number, z: number, rows: number, cols: number, r: number, len: number, deg: number, mat: Mat = PAINT_LIGHT): void {
  k.tilt(x, y, 0, deg, () => {
    const d = r * 2.15;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const py = (i - (rows - 1) / 2) * d;
        const pz = z + (j - (cols - 1) / 2) * d;
        k.rod(mat, 'x', r, r, len, len * 0.12, py, pz, 10).rod(DARK, 'x', r * 0.86, r * 0.86, 0.012, len * 0.62, py, pz, 10).rod(WHITE, 'x', r * 0.55, r * 0.08, r * 1.6, len * 0.62 + r * 0.8, py, pz, 8);
      }
    for (const a of [-0.2, 0.42]) k.box(TEAM, 0.035, rows * d + 0.02, cols * d + 0.02, len * a, -(rows * d) / 2 - 0.01, z, 0);
  });
}

/** Search radar turning on a mast. */
export function radarBar(k: Kit, x: number, y: number, w: number): void {
  k.on('spin', x, y, 0, () => k.cyl(STEEL, 0.02, 0.02, 0.09, x, y, 0, 8).box(IRON, 0.035, 0.1, w, x, y + 0.08, 0, 0.01).box(PAINT_LIGHT, 0.012, 0.075, w * 0.92, x + 0.022, y + 0.092, 0, 0));
}

type Spec = [radius: number, make: (k: Kit) => void];

/** v0.30: dump truck of the extractors, with or without ore in its bed. */
export function oreTruck(loaded: boolean): Model {
  const k = new Kit();
  wheels(k, [-0.33, -0.08, 0.32], 0.12, 0.23, 0.11);
  k.box(IRON, 0.92, 0.06, 0.24, 0, 0.13, 0).box(IRON, 0.05, 0.09, 0.44, 0.52, 0.12, 0);
  // Cab: engine cover, windows on every side, roof in the colour of the player.
  k.loft(PAINT, [
    { y: 0.17, x0: 0.16, x1: 0.53, z0: -0.22, z1: 0.22, c: 0.03 },
    { y: 0.32, x0: 0.16, x1: 0.52, z0: -0.22, z1: 0.22, c: 0.03 },
    { y: 0.35, x0: 0.16, x1: 0.44, z0: -0.21, z1: 0.21, c: 0.03 },
  ]).loft(GLASS, [
    { y: 0.35, x0: 0.18, x1: 0.42, z0: -0.2, z1: 0.2, c: 0.03 },
    { y: 0.47, x0: 0.18, x1: 0.35, z0: -0.18, z1: 0.18, c: 0.03 },
  ]).box(TEAM, 0.24, 0.035, 0.42, 0.26, 0.47, 0, 0.012);
  for (const s of [-1, 1]) {
    k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.035, 0.06, 0.53, 0.22, s * 0.15, 0).box(DARK, 0.03, 0.07, 0.02, 0.4, 0.38, s * 0.25, 0);
    k.box(PAINT, 0.03, 0.13, 0.02, 0.3, 0.35, s * 0.2, 0);
  }
  k.box(BLACK, 0.012, 0.06, 0.24, 0.525, 0.2, 0, 0).cyl(STEEL, 0.02, 0.02, 0.3, 0.14, 0.24, -0.2, 7).ball(AMBER, 0.022, 0.26, 0.52, 0);
  // Bed: floor and sloping sides with ribs.
  k.box(PAINT_DARK, 0.6, 0.03, 0.4, -0.2, 0.22, 0, 0);
  k.solid(PAINT_DARK, [
    [[-0.5, 0.22, -0.2], [0.1, 0.22, -0.2], [0.12, 0.46, -0.27], [-0.56, 0.42, -0.27]],
    [[-0.5, 0.22, -0.17], [0.1, 0.22, -0.17], [0.12, 0.46, -0.24], [-0.56, 0.42, -0.24]],
  ]).solid(PAINT_DARK, [
    [[-0.5, 0.22, 0.17], [0.1, 0.22, 0.17], [0.12, 0.46, 0.24], [-0.56, 0.42, 0.24]],
    [[-0.5, 0.22, 0.2], [0.1, 0.22, 0.2], [0.12, 0.46, 0.27], [-0.56, 0.42, 0.27]],
  ]);
  k.box(PAINT_DARK, 0.03, 0.27, 0.5, 0.1, 0.22, 0, 0).tilt(-0.53, 0.32, 0, -14, () => k.box(PAINT_DARK, 0.03, 0.2, 0.46, 0, -0.1, 0, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) k.bar(TEAM, 0.013, [-0.46 + i * 0.17, 0.23, s * 0.21], [-0.48 + i * 0.175, 0.44, s * 0.275]);
    k.bar(YELLOW, 0.014, [-0.56, 0.43, s * 0.258], [0.12, 0.465, s * 0.258]);
  }
  if (loaded) {
    // A heap of ore with glinting lumps.
    k.loft(SAND, [
      { y: 0.3, x0: -0.52, x1: 0.08, z0: -0.22, z1: 0.22, c: 0.05 },
      { y: 0.44, x0: -0.5, x1: 0.07, z0: -0.22, z1: 0.22, c: 0.08 },
      { y: 0.54, x0: -0.34, x1: -0.06, z0: -0.09, z1: 0.09, c: 0.05 },
    ]);
    for (const [x, y, z] of [[-0.4, 0.47, 0.08], [-0.3, 0.53, -0.07], [-0.16, 0.55, 0.05], [-0.05, 0.49, -0.1], [-0.02, 0.47, 0.1], [-0.42, 0.46, -0.1], [-0.2, 0.52, -0.11], [-0.27, 0.51, 0.12]])
      k.at(x, y, z, x * 700, () => k.box(x < -0.2 ? BRASS : AMBER, 0.07, 0.06, 0.06, 0, -0.03, 0, 0.012));
  }
  return k.build(0.48);
}

const V: Partial<Record<UnitTypeId, Spec>> = {
  'recon-vehicle': [0.42, (k) => {
    wheels(k, [-0.27, 0.28], 0.13, 0.24, 0.11);
    k.loft(PAINT, [
      { y: 0.11, x0: -0.4, x1: 0.42, z0: -0.18, z1: 0.18, c: 0.04 },
      { y: 0.24, x0: -0.43, x1: 0.46, z0: -0.22, z1: 0.22, c: 0.05 },
      { y: 0.3, x0: -0.4, x1: 0.2, z0: -0.2, z1: 0.2, c: 0.05 },
    ]);
    k.loft(PAINT_DARK, [
      { y: 0.29, x0: -0.24, x1: 0.18, z0: -0.18, z1: 0.18, c: 0.03 },
      { y: 0.42, x0: -0.22, x1: 0.04, z0: -0.14, z1: 0.14, c: 0.03 },
    ]).tilt(0.12, 0.355, 0, 46, () => k.box(GLASS, 0.012, 0.12, 0.26, 0, -0.06, 0, 0));
    k.box(TEAM, 0.22, 0.025, 0.24, 0.32, 0.25, 0).box(TEAM, 0.14, 0.06, 0.4, -0.34, 0.28, 0).box(IRON, 0.06, 0.08, 0.36, 0.45, 0.12, 0).rod(RUBBER, 'x', 0.09, 0.09, 0.06, -0.45, 0.26, 0);
    for (const s of [-1, 1]) k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.035, 0.05, 0.45, 0.21, s * 0.14, 0);
    k.antenna(-0.36, 0.33, 0.15, 0.32);
    k.on('turret', -0.08, 0.42, 0, () => k.cyl(IRON, 0.08, 0.07, 0.05, -0.08, 0.41, 0).box(TEAM, 0.12, 0.09, 0.1, -0.08, 0.46, 0).rod(DARK, 'x', 0.022, 0.018, 0.34, 0.13, 0.51, 0.025, 8).rod(DARK, 'x', 0.022, 0.018, 0.34, 0.13, 0.51, -0.025, 8));
  }],
  apc: [0.47, (k) => {
    wheels(k, [-0.36, -0.12, 0.12, 0.36], 0.115, 0.25, 0.1);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.46, x1: 0.38, z0: -0.2, z1: 0.2, c: 0.03 },
      { y: 0.24, x0: -0.52, x1: 0.56, z0: -0.27, z1: 0.27, c: 0.06 },
      { y: 0.42, x0: -0.48, x1: 0.24, z0: -0.2, z1: 0.2, c: 0.05 },
    ]);
    k.box(TEAM, 0.34, 0.03, 0.3, -0.26, 0.415, 0).box(TEAM, 0.12, 0.05, 0.57, 0.28, 0.235, 0).box(BLACK, 0.03, 0.035, 0.22, 0.31, 0.36, 0, 0);
    k.box(IRON, 0.5, 0.05, 0.06, -0.1, 0.25, 0.28).box(IRON, 0.5, 0.05, 0.06, -0.1, 0.25, -0.28);
    for (const s of [-1, 1]) k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.035, 0.05, 0.55, 0.24, s * 0.17, 0);
    k.on('turret', 0.04, 0.42, 0, () => k.cyl(IRON, 0.13, 0.12, 0.03, 0.04, 0.42, 0).wedge(PAINT_LIGHT, 0.26, 0.24, 0.18, 0.16, 0.11, 0.03, 0.45, 0).rod(STEEL, 'x', 0.022, 0.02, 0.34, 0.3, 0.51, 0.03, 8).rod(DARK, 'x', 0.015, 0.015, 0.24, 0.26, 0.51, -0.04, 8));
    k.antenna(-0.42, 0.42, 0.14, 0.3);
    hatch(k, -0.3, 0.44, -0.08);
    stowage(k, -0.2, 0.29, 0.26);
    stowage(k, -0.2, 0.29, -0.26);
  }],
  ifv: [0.48, (k) => {
    tracks(k, -0.5, 0.5, 0.2, 0.13, 0.29, 5);
    k.loft(PAINT, [
      { y: 0.12, x0: -0.46, x1: 0.44, z0: -0.17, z1: 0.17, c: 0.03 },
      { y: 0.26, x0: -0.5, x1: 0.52, z0: -0.27, z1: 0.27, c: 0.06 },
      { y: 0.36, x0: -0.46, x1: 0.22, z0: -0.22, z1: 0.22, c: 0.05 },
    ]).box(TEAM, 0.2, 0.025, 0.36, 0.33, 0.285, 0).vent(-0.36, 0.35, 0, 0.16, 0.28);
    for (const s of [-1, 1]) {
      bricks(k, -0.2, 0.19, s * 0.3, 5);
      k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.03, 0.045, 0.515, 0.25, s * 0.18, 0);
    }
    k.on('turret', 0, 0.36, 0, () => {
      k.wedge(PAINT, 0.4, 0.34, 0.26, 0.24, 0.15, -0.02, 0.36, 0, 0, 0.07).box(TEAM, 0.16, 0.025, 0.18, -0.05, 0.505, 0);
      gun(k, 0.16, 0.44, 0, 0.42, 0.022);
      k.box(IRON, 0.24, 0.11, 0.09, -0.02, 0.4, 0.21).box(IRON, 0.24, 0.11, 0.09, -0.02, 0.4, -0.21).box(['glow', 2, 0.4, 0.1], 0.012, 0.05, 0.05, 0.105, 0.43, 0.21, 0).box(['glow', 2, 0.4, 0.1], 0.012, 0.05, 0.05, 0.105, 0.43, -0.21, 0);
    });
  }],
  'light-tank': [0.46, (k) => {
    tracks(k, -0.46, 0.48, 0.2, 0.14, 0.28, 5);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.42, x1: 0.38, z0: -0.15, z1: 0.15, c: 0.02 },
      { y: 0.24, x0: -0.45, x1: 0.48, z0: -0.2, z1: 0.2, c: 0.04 },
      { y: 0.31, x0: -0.42, x1: 0.2, z0: -0.18, z1: 0.18, c: 0.04 },
    ]).box(TEAM, 0.16, 0.025, 0.28, 0.33, 0.25, 0).rod(IRON, 'z', 0.05, 0.05, 0.3, -0.44, 0.28, 0);
    k.on('turret', -0.02, 0.31, 0, () => {
      k.cyl(PAINT, 0.21, 0.13, 0.15, -0.02, 0.31, 0, 14).cyl(TEAM, 0.09, 0.08, 0.04, -0.05, 0.455, 0.02, 10);
      k.box(PAINT_DARK, 0.1, 0.09, 0.24, -0.22, 0.34, 0, 0.02);
      hatch(k, -0.05, 0.49, 0.02, 0.045);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.rod(DARK, 'x', 0.014, 0.014, 0.06, 0.06 - i * 0.03, 0.42, s * (0.16 + i * 0.015), 6);
      gun(k, 0.12, 0.39, 0, 0.44, 0.028);
      k.antenna(-0.14, 0.4, -0.08, 0.28);
    });
  }],
  'main-battle-tank': [0.54, (k) => {
    tracks(k, -0.56, 0.58, 0.24, 0.17, 0.35, 6);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.52, x1: 0.44, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.28, x0: -0.55, x1: 0.58, z0: -0.25, z1: 0.25, c: 0.05 },
      { y: 0.36, x0: -0.52, x1: 0.26, z0: -0.22, z1: 0.22, c: 0.05 },
    ]).box(TEAM, 0.2, 0.03, 0.34, 0.4, 0.3, 0).vent(-0.4, 0.35, 0, 0.2, 0.32).rod(IRON, 'x', 0.04, 0.045, 0.14, -0.58, 0.3, 0.14).rod(IRON, 'x', 0.04, 0.045, 0.14, -0.58, 0.3, -0.14);
    for (const s of [-1, 1]) k.box(TEAM, 0.26, 0.05, 0.19, 0.28, 0.27, s * 0.265).box(['glow', 2.2, 1.9, 1.3], 0.02, 0.035, 0.05, 0.56, 0.27, s * 0.2, 0);
    k.on('turret', -0.06, 0.36, 0, () => {
      k.cyl(IRON, 0.24, 0.24, 0.03, -0.06, 0.355, 0, 18).loft(PAINT, [
        { y: 0.38, x0: -0.34, x1: 0.2, z0: -0.23, z1: 0.23, c: 0.08 },
        { y: 0.47, x0: -0.4, x1: 0.26, z0: -0.27, z1: 0.27, c: 0.1 },
        { y: 0.58, x0: -0.3, x1: 0.06, z0: -0.16, z1: 0.16, c: 0.06 },
      ]);
      k.box(TEAM, 0.1, 0.09, 0.56, -0.3, 0.43, 0).box(TEAM, 0.16, 0.025, 0.2, -0.1, 0.575, 0).cyl(IRON, 0.07, 0.06, 0.05, -0.14, 0.59, 0.07, 10);
      hatch(k, -0.14, 0.635, 0.07);
      for (const s of [-1, 1]) {
        bricks(k, -0.14, 0.4, s * 0.265, 4);
        for (let i = 0; i < 3; i++) k.rod(DARK, 'x', 0.016, 0.016, 0.07, 0.16 - i * 0.035, 0.52, s * (0.17 + i * 0.018), 6);
      }
      k.box(SAND, 0.1, 0.08, 0.36, -0.42, 0.44, 0, 0.02).box(IRON, 0.11, 0.015, 0.38, -0.42, 0.47, 0, 0);
      gun(k, 0.2, 0.47, 0, 0.62, 0.04);
      k.antenna(-0.32, 0.54, -0.14, 0.3).rod(DARK, 'x', 0.012, 0.012, 0.2, -0.02, 0.65, 0.07, 6);
    });
  }],
  'heavy-tank': [0.64, (k) => {
    // Four short tracks, twin guns and rocket pods.
    tracks(k, 0.06, 0.68, 0.28, 0.21, 0.43, 3, TEAM);
    tracks(k, -0.68, -0.08, 0.28, 0.21, 0.43, 3, PAINT);
    k.loft(PAINT, [
      { y: 0.12, x0: -0.6, x1: 0.52, z0: -0.22, z1: 0.22, c: 0.03 },
      { y: 0.33, x0: -0.66, x1: 0.7, z0: -0.3, z1: 0.3, c: 0.07 },
      { y: 0.42, x0: -0.6, x1: 0.32, z0: -0.27, z1: 0.27, c: 0.06 },
    ]).vent(-0.48, 0.41, 0, 0.22, 0.4).box(IRON, 0.08, 0.1, 0.5, 0.68, 0.2, 0);
    for (const s of [-1, 1]) k.stack(-0.62, s * 0.2, 0.34, 0.04, 0.36).box(['glow', 2.2, 1.9, 1.3], 0.02, 0.04, 0.06, 0.69, 0.31, s * 0.22, 0);
    k.on('turret', -0.04, 0.42, 0, () => {
      k.cyl(IRON, 0.31, 0.31, 0.035, -0.04, 0.415, 0, 20).loft(PAINT, [
        { y: 0.445, x0: -0.4, x1: 0.26, z0: -0.3, z1: 0.3, c: 0.1 },
        { y: 0.55, x0: -0.48, x1: 0.34, z0: -0.35, z1: 0.35, c: 0.13 },
        { y: 0.7, x0: -0.34, x1: 0.1, z0: -0.21, z1: 0.21, c: 0.08 },
      ]);
      k.box(TEAM, 0.12, 0.12, 0.72, -0.36, 0.49, 0).box(TEAM, 0.22, 0.03, 0.26, -0.1, 0.695, 0).cyl(IRON, 0.08, 0.07, 0.06, -0.18, 0.71, 0.1, 10).ball(['glow', 3, 0.3, 0.1], 0.025, -0.02, 0.73, -0.1);
      hatch(k, -0.18, 0.765, 0.1, 0.06);
      for (const s of [-1, 1]) bricks(k, 0.06, 0.47, s * 0.345, 3);
      k.rod(DARK, 'x', 0.014, 0.012, 0.26, 0, 0.82, 0.1, 6).box(IRON, 0.08, 0.04, 0.03, -0.14, 0.8, 0.1, 0.008).box(SAND, 0.09, 0.1, 0.4, -0.48, 0.5, 0, 0.02);
      for (const z of [-0.13, 0.13]) gun(k, 0.26, 0.56, z, 0.74, 0.05);
      for (const z of [-0.41, 0.41]) k.box(TEAM, 0.26, 0.14, 0.11, -0.1, 0.55, z).box(BLACK, 0.012, 0.1, 0.08, 0.032, 0.57, z, 0);
      k.antenna(-0.4, 0.62, -0.18, 0.34);
    });
  }],
  'mobile-artillery': [0.54, (k) => {
    tracks(k, -0.56, 0.5, 0.21, 0.15, 0.31, 6);
    k.loft(PAINT, [
      { y: 0.11, x0: -0.52, x1: 0.42, z0: -0.17, z1: 0.17, c: 0.02 },
      { y: 0.27, x0: -0.55, x1: 0.52, z0: -0.28, z1: 0.28, c: 0.05 },
      { y: 0.33, x0: -0.5, x1: 0.3, z0: -0.24, z1: 0.24, c: 0.04 },
    ]).box(TEAM, 0.16, 0.025, 0.4, 0.38, 0.285, 0).box(IRON, 0.08, 0.2, 0.5, -0.6, 0.08, 0);
    k.on('turret', -0.2, 0.33, 0, () => {
      k.loft(PAINT, [
        { y: 0.33, x0: -0.5, x1: 0.08, z0: -0.25, z1: 0.25, c: 0.05 },
        { y: 0.52, x0: -0.5, x1: 0.12, z0: -0.25, z1: 0.25, c: 0.05 },
        { y: 0.62, x0: -0.46, x1: -0.04, z0: -0.18, z1: 0.18, c: 0.05 },
      ]).box(TEAM, 0.12, 0.2, 0.52, -0.36, 0.36, 0).box(TEAM, 0.2, 0.025, 0.22, -0.22, 0.615, 0);
      hatch(k, -0.3, 0.62, 0.08);
      stowage(k, -0.32, 0.34, 0.28);
      stowage(k, -0.32, 0.34, -0.28);
      k.tilt(0, 0.5, 0, 14, () => k.rod(PAINT_DARK, 'x', 0.085, 0.07, 0.26, 0.12, 0, 0)).recoiling(() => k.tilt(0, 0.5, 0, 14, () => k.rod(STEEL, 'x', 0.05, 0.042, 0.85, 0.6, 0, 0).rod(DARK, 'x', 0.07, 0.07, 0.13, 1.02, 0, 0).rod(BRASS, 'x', 0.022, 0.022, 0.4, 0.3, 0.085, 0)));
    });
  }],
  'rocket-launcher': [0.5, (k) => {
    wheels(k, [-0.4, -0.16, 0.36], 0.12, 0.23, 0.1);
    k.box(IRON, 1.0, 0.09, 0.34, -0.02, 0.13, 0);
    cab(k, 0.36, 0.17, 0.42);
    k.box(PAINT_DARK, 0.66, 0.05, 0.44, -0.2, 0.22, 0);
    for (const s of [-1, 1]) k.box(IRON, 0.2, 0.09, 0.08, 0.1, 0.12, s * 0.2, 0.015).rod(BRASS, 'x', 0.04, 0.04, 0.14, 0.1, 0.24, s * 0.2, 8);
    k.on('turret', -0.2, 0.27, 0, () => {
      k.cyl(IRON, 0.16, 0.14, 0.08, -0.2, 0.27, 0).tilt(-0.28, 0.42, 0, 16, () => {
        k.box(TEAM, 0.56, 0.24, 0.42, 0.06, -0.06, 0).box(PAINT, 0.4, 0.26, 0.44, 0.02, -0.07, 0);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) k.rod(BLACK, 'x', 0.03, 0.03, 0.012, 0.344, -0.02 + i * 0.078, -0.16 + j * 0.08, 8);
      });
    });
  }],
  'missile-system': [0.52, (k) => {
    wheels(k, [-0.44, -0.2, 0.1, 0.4], 0.12, 0.23, 0.1);
    k.box(IRON, 1.12, 0.09, 0.34, -0.02, 0.13, 0);
    cab(k, 0.42, 0.17, 0.42);
    k.box(PAINT_DARK, 0.8, 0.05, 0.44, -0.2, 0.22, 0).box(PAINT, 0.16, 0.16, 0.4, 0.13, 0.26, 0).vent(0.13, 0.415, 0, 0.12, 0.26);
    for (const s of [-1, 1]) k.box(IRON, 0.14, 0.09, 0.08, -0.05, 0.12, s * 0.2, 0.015).box(STEEL, 0.05, 0.2, 0.05, -0.56, 0.02, s * 0.17, 0.01);
    k.on('turret', -0.22, 0.27, 0, () => {
      k.box(IRON, 0.3, 0.1, 0.3, -0.24, 0.27, 0).tilt(-0.42, 0.42, 0, 20, () => {
        for (const z of [-0.12, 0.12]) k.rod(PAINT_LIGHT, 'x', 0.095, 0.095, 0.72, 0.26, 0, z, 12).rod(TEAM, 'x', 0.1, 0.1, 0.09, 0.02, 0, z, 12).rod(TEAM, 'x', 0.1, 0.1, 0.09, 0.44, 0, z, 12).rod(WHITE, 'x', 0.075, 0.01, 0.14, 0.68, 0, z, 10);
        k.box(IRON, 0.5, 0.04, 0.34, 0.2, -0.12, 0);
      });
    });
  }],
  'sam-vehicle': [0.5, (k) => {
    wheels(k, [-0.38, -0.12, 0.14, 0.4], 0.12, 0.24, 0.1);
    k.loft(PAINT, [
      { y: 0.12, x0: -0.46, x1: 0.4, z0: -0.18, z1: 0.18, c: 0.03 },
      { y: 0.25, x0: -0.52, x1: 0.54, z0: -0.25, z1: 0.25, c: 0.05 },
      { y: 0.36, x0: -0.5, x1: 0.26, z0: -0.21, z1: 0.21, c: 0.05 },
    ]).box(TEAM, 0.12, 0.03, 0.4, 0.34, 0.27, 0).box(BLACK, 0.03, 0.035, 0.24, 0.3, 0.31, 0, 0);
    for (const s of [-1, 1]) k.box(['glow', 2.2, 1.9, 1.3], 0.02, 0.035, 0.05, 0.53, 0.24, s * 0.16, 0);
    k.on('turret', -0.14, 0.36, 0, () => {
      k.cyl(IRON, 0.15, 0.13, 0.05, -0.14, 0.36, 0).box(PAINT, 0.26, 0.17, 0.16, -0.14, 0.4, 0).box(GLASS, 0.02, 0.06, 0.08, 0, 0.47, 0, 0);
      for (const s of [-1, 1]) samPod(k, -0.16, 0.52, s * 0.18, 2, 2, 0.038, 0.46, 24);
    });
    radarBar(k, -0.14, 0.57, 0.3);
  }],
  mcv: [0.62, (k) => {
    tracks(k, -0.68, 0.02, 0.24, 0.17, 0.36, 4, TEAM);
    wheels(k, [0.24, 0.5], 0.14, 0.27, 0.13);
    k.box(IRON, 1.3, 0.12, 0.4, -0.02, 0.15, 0);
    cab(k, 0.5, 0.22, 0.5);
    k.loft(PAINT, [
      { y: 0.24, x0: -0.68, x1: 0.28, z0: -0.32, z1: 0.32, c: 0.05 },
      { y: 0.52, x0: -0.66, x1: 0.26, z0: -0.32, z1: 0.32, c: 0.05 },
      { y: 0.62, x0: -0.58, x1: 0.18, z0: -0.22, z1: 0.22, c: 0.05 },
    ]).box(TEAM, 0.1, 0.32, 0.68, -0.5, 0.26, 0).box(TEAM, 0.1, 0.32, 0.68, 0.06, 0.26, 0).vent(-0.42, 0.62, 0, 0.22, 0.3);
    k.windows(ICE, 'x', 3, [-0.36, 0.4, 0.325], 0.14).windows(ICE, 'x', 3, [-0.36, 0.4, -0.325], 0.14);
    // Folded crane.
    k.cyl(YELLOW, 0.07, 0.06, 0.12, 0.08, 0.62, 0.14, 8).bar(YELLOW, 0.03, [0.08, 0.74, 0.14], [-0.6, 0.7, 0.14], 6);
    k.on('spin', -0.06, 0.62, -0.12, () => k.cyl(IRON, 0.05, 0.04, 0.12, -0.06, 0.62, -0.12).tilt(-0.06, 0.78, -0.12, -50, () => k.cyl(STEEL, 0.03, 0.15, 0.06, 0, 0, 0).ball(AMBER, 0.02, 0, 0.1, 0)));
  }],
};

/** Model made in code, or null when `type` is not a ground vehicle. */
export function vehicle(type: UnitTypeId): Model | null {
  const s = V[type];
  if (!s) return null;
  const k = new Kit();
  s[1](k);
  return k.build(s[0]);
}
