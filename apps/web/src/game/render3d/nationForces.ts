import * as THREE from 'three';
import type { NationId, UnitTypeId } from '@shadow-front/shared-types';
import {
  AMBER, BLACK, BRASS, DARK, FURNACE, GLASS, IRON, Kit, PAINT, PAINT_DARK, PAINT_LIGHT, RUBBER, SAND, STEEL, TEAM, WHITE,
  type Mat,
} from './kit';
import { mirror, missile, pod, rotor, type XZ } from './forces';
import { bricks, cab, gun, hatch, stowage, tracks, wheels } from './vehicles';
import type { Model } from './models';

/** v0.28: the real tanks, aircraft and artillery of the five nations. +X = front, +Z = right-hand side. */

export const col = (hex: number, k = 1): Mat => {
  const c = new THREE.Color(hex);
  return ['fixed', c.r * k, c.g * k, c.b * k];
};
export const LEAFY = col(0x3d5a26);
const RED = col(0xc8202a);
const BLUE = col(0x1f3f8f);
const GOLD = col(0xf0c030);
const LAMP: Mat = ['glow', 2.2, 1.9, 1.3];

export function star(k: Kit, mat: Mat, x: number, y: number, z: number, r: number, h = 0.006): void {
  // Five thin kites around the centre.
  for (let i = 0; i < 5; i++)
    k.at(x, y, z, i * 72, () => k.plate(mat, [[r, 0], [r * 0.31, r * 0.225], [0, 0], [r * 0.31, -r * 0.225]], 0, h));
}

/** Air force marking lying on a wing. */
export function roundel(k: Kit, n: NationId, x: number, y: number, z: number, r: number): void {
  const disc = (mat: Mat, f: number, i: number) => k.cyl(mat, r * f, r * f, 0.004 + i * 0.003, x, y, z, 16);
  if (n === 'uk') { disc(BLUE, 1, 0); disc(WHITE, 0.68, 1); disc(RED, 0.36, 2); }
  else if (n === 'france') { disc(RED, 1, 0); disc(WHITE, 0.68, 1); disc(BLUE, 0.36, 2); }
  else if (n === 'usa') { k.box(WHITE, r * 0.62, 0.005, r * 3.2, x, y, z, 0); disc(BLUE, 1, 1); star(k, WHITE, x, y + 0.004, z, r * 0.92); }
  else if (n === 'vietnam') { disc(RED, 1, 0); star(k, GOLD, x, y + 0.002, z, r * 0.85); k.box(GOLD, r * 0.5, 0.005, r * 0.5, x, y, z + r * 1.25, 0); k.box(GOLD, r * 0.5, 0.005, r * 0.5, x, y, z - r * 1.25, 0); }
  else if (n === 'china') { k.box(RED, r * 0.5, 0.005, r * 3.2, x, y, z, 0); star(k, GOLD, x, y, z, r * 1.25); star(k, RED, x, y + 0.003, z, r * 1.05); }
  else { star(k, WHITE, x, y, z, r * 1.3); star(k, RED, x, y + 0.003, z, r * 1.08); }
}

/** Armoured block through outlines at several heights; the outline is given for one side ([x, z], front to back). */
export function block(k: Kit, mat: Mat, ...layers: [y: number, half: XZ[]][]): void {
  k.solid(mat, layers.map(([y, half]) => [...half, ...[...half].reverse().map(([x, z]): XZ => [x, -z])].map(([x, z]): [number, number, number] => [x, y, z])));
}

/** Tail fin leaning outwards by `lean` per unit of height. */
export function cant(k: Kit, mat: Mat, pts: XZ[], z: number, lean: number, d = 0.022): void {
  const y0 = Math.min(...pts.map((p) => p[1]));
  k.solid(mat, [-d / 2, d / 2].map((o) => pts.map(([x, y]): [number, number, number] => [x, y, z + (y - y0) * lean + o])));
}

export function hullLights(k: Kit, x: number, y: number, z: number): void {
  for (const s of [-1, 1]) k.box(LAMP, 0.02, 0.035, 0.05, x, y, s * z, 0);
}

export function smoke(k: Kit, x: number, y: number, z: number, n = 4): void {
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) k.rod(DARK, 'x', 0.016, 0.016, 0.07, x - i * 0.035, y, s * (z + i * 0.012), 6);
}

/** Machine gun in a small remote-controlled mount. */
export function remoteGun(k: Kit, x: number, y: number, z: number): void {
  k.cyl(IRON, 0.035, 0.03, 0.05, x, y, z, 8).box(PAINT_DARK, 0.09, 0.05, 0.05, x, y + 0.045, z, 0.01).rod(DARK, 'x', 0.011, 0.01, 0.18, x + 0.12, y + 0.07, z, 6).box(GLASS, 0.012, 0.03, 0.03, x + 0.05, y + 0.055, z + 0.035, 0);
}

type Spec = [radius: number, make: (k: Kit) => void];

const TANKS: Partial<Record<UnitTypeId, Spec>> = {
  'm1a2-abrams': [0.56, (k) => {
    // Long, flat hull; broad faceted turret with a bustle rack; no visible exhausts, only the turbine grille.
    tracks(k, -0.6, 0.6, 0.23, 0.17, 0.36, 7);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.55, x1: 0.46, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.25, x0: -0.6, x1: 0.64, z0: -0.26, z1: 0.26, c: 0.04 },
      { y: 0.32, x0: -0.58, x1: 0.3, z0: -0.24, z1: 0.24, c: 0.04 },
    ]);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(i ? PAINT : TEAM, 0.185, 0.17, 0.025, 0.46 - i * 0.19, 0.12, s * 0.375, 0.008);
    k.vent(-0.5, 0.31, 0, 0.16, 0.4).box(BLACK, 0.012, 0.08, 0.34, -0.605, 0.19, 0, 0);
    hullLights(k, 0.61, 0.24, 0.2);
    k.on('turret', -0.04, 0.32, 0, () => {
      k.cyl(IRON, 0.25, 0.25, 0.03, -0.04, 0.315, 0, 18);
      block(k, PAINT, [0.34, [[0.24, 0.1], [0.12, 0.29], [-0.4, 0.28]]], [0.44, [[0.3, 0.1], [0.14, 0.31], [-0.44, 0.29]]], [0.52, [[0.1, 0.09], [0, 0.24], [-0.4, 0.24]]]);
      k.box(TEAM, 0.2, 0.012, 0.2, -0.24, 0.518, 0, 0).box(IRON, 0.12, 0.015, 0.54, -0.49, 0.38, 0, 0).box(IRON, 0.015, 0.1, 0.54, -0.55, 0.38, 0, 0);
      for (const z of [-0.16, 0.02, 0.17]) k.box(SAND, 0.09, 0.08, 0.13, -0.49, 0.395, z, 0.02);
      // Independent thermal viewer, two hatches with machine guns.
      k.cyl(PAINT_DARK, 0.045, 0.045, 0.1, 0.03, 0.5, -0.14, 10).box(GLASS, 0.012, 0.05, 0.05, 0.075, 0.53, -0.14, 0);
      hatch(k, -0.12, 0.52, 0.12);
      hatch(k, -0.12, 0.52, -0.12, 0.045);
      remoteGun(k, -0.05, 0.53, 0.12);
      smoke(k, 0.12, 0.45, 0.28, 3);
      k.box(IRON, 0.1, 0.12, 0.2, 0.26, 0.37, 0, 0.02);
      gun(k, 0.28, 0.43, 0, 0.62, 0.038);
      k.antenna(-0.4, 0.5, 0.2, 0.3).antenna(-0.4, 0.5, -0.2, 0.3).banner(-0.4, 0.8, 0.2, 0.17);
    });
  }],
  't90m-proryv': [0.52, (k) => {
    // Low and short; round turret wrapped in reactive armour wedges, cage at the back, fuel drums on the tail.
    tracks(k, -0.52, 0.54, 0.22, 0.16, 0.34, 6);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.48, x1: 0.4, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.22, x0: -0.53, x1: 0.58, z0: -0.25, z1: 0.25, c: 0.05 },
      { y: 0.29, x0: -0.5, x1: 0.24, z0: -0.23, z1: 0.23, c: 0.05 },
    ]);
    for (let i = 0; i < 5; i++) k.tilt(0.4, 0.25, 0, -18, () => k.box(PAINT_LIGHT, 0.13, 0.03, 0.085, 0, 0, -0.18 + i * 0.09, 0.01));
    for (const s of [-1, 1]) {
      bricks(k, 0.02, 0.13, s * 0.355, 6);
      bricks(k, 0.02, 0.19, s * 0.355, 6);
      for (let i = 0; i < 6; i++) k.box(IRON, 0.012, 0.13, 0.012, -0.48 + i * 0.07, 0.12, s * 0.36, 0);
      k.box(IRON, 0.4, 0.012, 0.012, -0.3, 0.24, s * 0.36, 0).box(IRON, 0.4, 0.012, 0.012, -0.3, 0.17, s * 0.36, 0);
    }
    k.rod(PAINT_DARK, 'z', 0.065, 0.065, 0.2, -0.58, 0.3, 0.13, 12).rod(PAINT_DARK, 'z', 0.065, 0.065, 0.2, -0.58, 0.3, -0.13, 12).rod(SAND, 'z', 0.035, 0.035, 0.5, -0.58, 0.18, 0, 8);
    hullLights(k, 0.53, 0.23, 0.17);
    k.on('turret', 0, 0.29, 0, () => {
      k.cyl(PAINT, 0.24, 0.25, 0.06, 0, 0.29, 0, 18).cyl(PAINT, 0.25, 0.16, 0.12, 0, 0.35, 0, 18);
      // Relikt wedges pointing forward.
      for (const s of [-1, 1]) {
        k.solid(PAINT_LIGHT, [0.31, 0.44].map((y, i) => [[0.34 - i * 0.12, y, s * 0.06], [0.16 - i * 0.05, y, s * (0.3 - i * 0.04)], [0.02, y, s * (0.29 - i * 0.05)], [0.08, y, s * 0.06]] as [number, number, number][]));
        bricks(k, -0.16, 0.34, s * 0.25, 3);
      }
      k.box(PAINT_DARK, 0.18, 0.13, 0.4, -0.32, 0.31, 0, 0.02).box(TEAM, 0.12, 0.012, 0.3, -0.32, 0.44, 0, 0);
      for (let i = 0; i < 7; i++) k.box(IRON, 0.012, 0.15, 0.012, -0.44, 0.29, -0.21 + i * 0.07, 0);
      for (const y of [0.31, 0.37, 0.43]) k.box(IRON, 0.012, 0.012, 0.44, -0.44, y, 0, 0);
      k.box(TEAM, 0.1, 0.012, 0.12, -0.08, 0.472, -0.02, 0);
      hatch(k, -0.04, 0.47, 0.1);
      remoteGun(k, 0, 0.48, 0.1);
      k.box(BLACK, 0.07, 0.07, 0.08, 0.12, 0.44, -0.1, 0.01).box(GLASS, 0.012, 0.05, 0.06, 0.157, 0.45, -0.1, 0);
      smoke(k, 0.06, 0.42, 0.24, 4);
      gun(k, 0.2, 0.39, 0, 0.7, 0.036);
      k.antenna(-0.3, 0.44, -0.14, 0.3).banner(-0.3, 0.74, -0.14, 0.17);
    });
  }],
  'type-99a': [0.55, (k) => {
    // Arrow-shaped add-on armour in front of the turret, high engine deck, digital optics.
    tracks(k, -0.6, 0.58, 0.23, 0.165, 0.35, 6);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.56, x1: 0.44, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.26, x0: -0.62, x1: 0.61, z0: -0.26, z1: 0.26, c: 0.05 },
      { y: 0.32, x0: -0.6, x1: 0.28, z0: -0.24, z1: 0.24, c: 0.05 },
    ]);
    k.wedge(PAINT_DARK, 0.3, 0.44, 0.26, 0.38, 0.05, -0.45, 0.32, 0).vent(-0.45, 0.36, 0, 0.2, 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.wedge(i % 2 ? PAINT : PAINT_DARK, 0.21, 0.025, 0.21, 0.02, 0.17, 0.46 - i * 0.22, 0.11, s * 0.37, 0, 0);
    for (const s of [-1, 1]) k.box(RED, 0.05, 0.05, 0.004, -0.3, 0.17, s * 0.386, 0);
    hullLights(k, 0.58, 0.25, 0.18);
    k.on('turret', -0.02, 0.32, 0, () => {
      k.cyl(IRON, 0.25, 0.25, 0.03, -0.02, 0.315, 0, 18);
      block(k, PAINT, [0.34, [[0.12, 0.22], [0, 0.27], [-0.38, 0.25]]], [0.45, [[0.14, 0.22], [0, 0.28], [-0.42, 0.26]]], [0.53, [[0.02, 0.16], [-0.04, 0.2], [-0.36, 0.2]]]);
      for (const s of [-1, 1])
        k.solid(PAINT_LIGHT, [[0.35, 0], [0.42, 0.02], [0.49, -0.05]].map(([y, o]) => [[0.38 + o, y, s * 0.07], [0.1, y, s * 0.3], [0.04, y, s * 0.27], [0.1, y, s * 0.07]] as [number, number, number][]));
      k.box(PAINT_DARK, 0.14, 0.11, 0.48, -0.5, 0.36, 0, 0.02).box(IRON, 0.15, 0.012, 0.5, -0.5, 0.42, 0, 0).box(TEAM, 0.16, 0.012, 0.24, -0.26, 0.527, 0, 0);
      // Laser dazzler ball and commander's sight.
      k.cyl(IRON, 0.04, 0.035, 0.05, -0.14, 0.52, -0.12, 8).ball(['glow', 0.4, 2.2, 0.9], 0.03, -0.13, 0.59, -0.12).box(PAINT_DARK, 0.08, 0.08, 0.08, 0, 0.51, 0.13, 0.012).box(GLASS, 0.012, 0.05, 0.05, 0.042, 0.525, 0.13, 0);
      hatch(k, -0.14, 0.53, 0.09);
      remoteGun(k, -0.1, 0.55, 0.09);
      smoke(k, -0.02, 0.44, 0.28, 5);
      gun(k, 0.22, 0.42, 0, 0.7, 0.04);
      k.antenna(-0.4, 0.5, 0.18, 0.32).banner(-0.4, 0.82, 0.18, 0.17);
    });
  }],
  'challenger-3': [0.58, (k) => {
    // Heavy slab-sided tank with a long, sloped turret and boxes all over.
    tracks(k, -0.62, 0.62, 0.25, 0.18, 0.38, 6);
    k.loft(PAINT, [
      { y: 0.11, x0: -0.58, x1: 0.46, z0: -0.19, z1: 0.19, c: 0.02 },
      { y: 0.29, x0: -0.63, x1: 0.65, z0: -0.28, z1: 0.28, c: 0.04 },
      { y: 0.36, x0: -0.6, x1: 0.34, z0: -0.25, z1: 0.25, c: 0.04 },
    ]);
    for (const s of [-1, 1]) {
      k.box(PAINT, 0.74, 0.21, 0.055, 0.2, 0.12, s * 0.39, 0.015).box(PAINT_DARK, 0.4, 0.17, 0.03, -0.4, 0.14, s * 0.385, 0.01).box(TEAM, 0.12, 0.212, 0.057, 0.46, 0.12, s * 0.39, 0.015);
      for (const x of [0.32, 0.06]) k.box(IRON, 0.012, 0.21, 0.058, x, 0.12, s * 0.39, 0);
      k.rod(PAINT_DARK, 'z', 0.07, 0.07, 0.2, -0.68, 0.33, s * 0.13, 12);
    }
    k.vent(-0.46, 0.35, 0, 0.2, 0.36);
    hullLights(k, 0.62, 0.28, 0.21);
    k.on('turret', -0.06, 0.36, 0, () => {
      k.cyl(IRON, 0.26, 0.26, 0.03, -0.06, 0.355, 0, 18);
      block(k, PAINT, [0.38, [[0.24, 0.17], [0.1, 0.3], [-0.46, 0.29]]], [0.46, [[0.3, 0.16], [0.12, 0.31], [-0.5, 0.3]]], [0.6, [[-0.04, 0.14], [-0.1, 0.22], [-0.46, 0.24]]]);
      for (const s of [-1, 1]) { k.box(PAINT_DARK, 0.3, 0.12, 0.08, -0.28, 0.4, s * 0.33, 0.015); stowage(k, -0.3, 0.52, s * 0.3); }
      k.box(TEAM, 0.18, 0.012, 0.22, -0.32, 0.598, 0, 0).box(IRON, 0.1, 0.13, 0.44, -0.55, 0.4, 0, 0.02).fan(-0.55, 0.53, 0.1, 0.05);
      k.box(PAINT_DARK, 0.1, 0.09, 0.1, -0.06, 0.56, -0.13, 0.012).box(GLASS, 0.012, 0.05, 0.07, -0.007, 0.58, -0.13, 0);
      k.cyl(PAINT_DARK, 0.04, 0.04, 0.1, -0.12, 0.58, 0.13, 10).box(GLASS, 0.012, 0.04, 0.04, -0.08, 0.62, 0.13, 0);
      hatch(k, -0.24, 0.6, 0.1);
      remoteGun(k, -0.22, 0.61, -0.12);
      smoke(k, 0.14, 0.47, 0.26, 5);
      gun(k, 0.22, 0.47, 0, 0.72, 0.042);
      k.antenna(-0.44, 0.59, 0.2, 0.32).antenna(-0.44, 0.59, -0.2, 0.32).banner(-0.44, 0.9, 0.2, 0.18);
    });
  }],
  'leclerc-xlr': [0.52, (k) => {
    // Compact hull; narrow, long turret made of armour modules, tall sight box on the left.
    tracks(k, -0.54, 0.54, 0.22, 0.155, 0.34, 6);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.5, x1: 0.4, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.25, x0: -0.55, x1: 0.57, z0: -0.25, z1: 0.25, c: 0.05 },
      { y: 0.31, x0: -0.52, x1: 0.26, z0: -0.23, z1: 0.23, c: 0.05 },
    ]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) k.wedge(PAINT_DARK, 0.17, 0.06, 0.16, 0.04, 0.15, 0.42 - i * 0.18, 0.13, s * 0.365);
      k.box(PAINT, 0.5, 0.13, 0.02, -0.28, 0.14, s * 0.35, 0.006);
      for (let i = 0; i < 6; i++) k.box(IRON, 0.012, 0.14, 0.012, -0.5 + i * 0.09, 0.135, s * 0.365, 0);
    }
    k.rod(PAINT_DARK, 'z', 0.06, 0.06, 0.18, -0.59, 0.28, 0.13, 12).rod(PAINT_DARK, 'z', 0.06, 0.06, 0.18, -0.59, 0.28, -0.13, 12).vent(-0.4, 0.3, 0, 0.18, 0.32);
    hullLights(k, 0.54, 0.24, 0.18);
    k.on('turret', -0.02, 0.31, 0, () => {
      k.cyl(IRON, 0.23, 0.23, 0.03, -0.02, 0.305, 0, 18);
      block(k, PAINT, [0.33, [[0.22, 0.13], [0.12, 0.22], [-0.44, 0.2]]], [0.42, [[0.26, 0.13], [0.14, 0.24], [-0.5, 0.21]]], [0.53, [[0.12, 0.12], [0.04, 0.19], [-0.46, 0.18]]]);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(i === 1 ? TEAM : PAINT_LIGHT, 0.15, 0.13, 0.035, 0.02 - i * 0.165, 0.36, s * (0.245 - i * 0.008), 0.01);
      k.box(PAINT_DARK, 0.12, 0.09, 0.09, 0.02, 0.53, -0.1, 0.012).box(GLASS, 0.012, 0.055, 0.06, 0.083, 0.545, -0.1, 0);
      k.cyl(PAINT_DARK, 0.045, 0.04, 0.11, -0.1, 0.53, 0.08, 10).box(GLASS, 0.012, 0.045, 0.045, -0.055, 0.575, 0.08, 0);
      hatch(k, -0.22, 0.53, 0.08, 0.05);
      remoteGun(k, -0.24, 0.53, -0.07);
      k.box(SAND, 0.08, 0.09, 0.32, -0.53, 0.36, 0, 0.02);
      smoke(k, -0.3, 0.47, 0.2, 4);
      gun(k, 0.2, 0.43, 0, 0.72, 0.036);
      k.antenna(-0.46, 0.52, 0.14, 0.32).banner(-0.46, 0.84, 0.14, 0.17);
    });
  }],
  t54m3: [0.5, (k) => {
    // Five big road wheels, low hull and the round, egg-shaped turret, with modern add-ons.
    tracks(k, -0.52, 0.5, 0.23, 0.15, 0.32, 5, null);
    for (const s of [-1, 1]) k.box(PAINT, 1.0, 0.025, 0.16, -0.01, 0.225, s * 0.25, 0).box(PAINT_DARK, 0.2, 0.06, 0.12, -0.24, 0.25, s * 0.25, 0.012).box(PAINT_DARK, 0.18, 0.06, 0.12, 0, 0.25, s * 0.25, 0.012);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.48, x1: 0.36, z0: -0.17, z1: 0.17, c: 0.02 },
      { y: 0.18, x0: -0.5, x1: 0.52, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.27, x0: -0.48, x1: 0.28, z0: -0.18, z1: 0.18, c: 0.02 },
    ]);
    k.tilt(0.4, 0.23, 0, -36, () => { for (let i = 0; i < 4; i++) for (const x of [-0.06, 0.04]) k.box(PAINT_LIGHT, 0.085, 0.03, 0.08, x, 0, -0.135 + i * 0.09, 0.01); });
    k.rod(PAINT_DARK, 'z', 0.06, 0.06, 0.17, -0.55, 0.27, 0.11, 12).rod(PAINT_DARK, 'z', 0.06, 0.06, 0.17, -0.55, 0.27, -0.11, 12).vent(-0.38, 0.265, 0, 0.14, 0.26);
    hullLights(k, 0.46, 0.24, 0.12);
    k.on('turret', 0, 0.27, 0, () => {
      k.cyl(PAINT, 0.22, 0.23, 0.07, 0, 0.27, 0, 20).dome(PAINT, 0.23, 0, 0.34, 0, 0.72, 20).box(TEAM, 0.14, 0.012, 0.12, -0.06, 0.5, 0, 0);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) k.at(0, 0.32, 0, -s * (28 + i * 21), () => k.box(PAINT_LIGHT, 0.045, 0.09, 0.08, 0.235, 0, 0, 0.012));
        k.box(SAND, 0.14, 0.07, 0.05, -0.16, 0.33, s * 0.2, 0.012);
      }
      hatch(k, -0.05, 0.5, 0.09);
      k.box(BLACK, 0.06, 0.06, 0.07, 0.08, 0.48, -0.08, 0.01).box(GLASS, 0.012, 0.04, 0.05, 0.112, 0.49, -0.08, 0);
      // Heavy machine gun of the loader.
      k.cyl(IRON, 0.02, 0.02, 0.08, 0, 0.51, 0.1, 6).rod(DARK, 'x', 0.016, 0.013, 0.32, 0.1, 0.6, 0.1, 6).box(LEAFY, 0.08, 0.06, 0.05, -0.05, 0.57, 0.14, 0.01);
      gun(k, 0.18, 0.37, 0, 0.62, 0.03);
      k.box(IRON, 0.05, 0.05, 0.05, 0.75, 0.345, 0, 0.012);
      // Branches as camouflage.
      for (const [x, z] of [[-0.18, -0.08], [-0.22, 0.05], [-0.12, 0.17]]) for (let i = 0; i < 4; i++) k.bar(LEAFY, 0.014, [x, 0.42, z], [x - 0.05 + i * 0.035, 0.58 - (i % 2) * 0.04, z + (i - 1.5) * 0.05], 3);
      k.antenna(-0.2, 0.44, -0.12, 0.34).banner(-0.2, 0.8, -0.12, 0.2);
    });
  }],
  'bm21-grad': [0.52, (k) => {
    wheels(k, [-0.42, -0.18, 0.34], 0.12, 0.22, 0.1);
    k.box(IRON, 1.02, 0.08, 0.3, -0.02, 0.14, 0);
    // Truck with a round bonnet in front of the cab.
    k.loft(PAINT, [{ y: 0.17, x0: 0.24, x1: 0.56, z0: -0.15, z1: 0.15, c: 0.05 }, { y: 0.3, x0: 0.24, x1: 0.55, z0: -0.14, z1: 0.14, c: 0.05 }, { y: 0.35, x0: 0.24, x1: 0.5, z0: -0.1, z1: 0.1, c: 0.04 }]);
    for (const s of [-1, 1]) k.box(PAINT_DARK, 0.28, 0.04, 0.1, 0.36, 0.25, s * 0.2, 0.015).rod(LAMP, 'x', 0.03, 0.03, 0.02, 0.55, 0.27, s * 0.16, 10);
    k.box(DARK, 0.012, 0.09, 0.16, 0.562, 0.19, 0, 0).box(PAINT, 0.2, 0.2, 0.42, 0.14, 0.2, 0, 0.02).box(PAINT, 0.17, 0.12, 0.38, 0.13, 0.4, 0, 0.02).box(GLASS, 0.012, 0.09, 0.32, 0.218, 0.415, 0, 0).box(TEAM, 0.18, 0.02, 0.36, 0.13, 0.52, 0, 0);
    k.box(PAINT_DARK, 0.56, 0.05, 0.42, -0.28, 0.2, 0);
    k.on('turret', -0.28, 0.26, 0, () => {
      k.cyl(IRON, 0.13, 0.11, 0.1, -0.28, 0.25, 0).tilt(-0.36, 0.42, 0, 20, () => {
        // Bundle of thin tubes, four rows of ten.
        for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) k.rod(PAINT, 'x', 0.021, 0.021, 0.74, 0.12, i * 0.046, -0.207 + j * 0.046, 6).rod(BLACK, 'x', 0.017, 0.017, 0.01, 0.493, i * 0.046, -0.207 + j * 0.046, 6);
        for (const x of [-0.12, 0.3]) k.box(TEAM, 0.04, 0.21, 0.49, x, -0.035, 0, 0.01);
      });
    });
    k.banner(0.06, 0.86, 0.19, 0.2).cyl(STEEL, 0.008, 0.006, 0.36, 0.06, 0.52, 0.19, 5);
  }],
  'tos1a-solntsepyok': [0.54, (k) => {
    tracks(k, -0.54, 0.54, 0.22, 0.16, 0.34, 6);
    k.loft(PAINT, [
      { y: 0.1, x0: -0.5, x1: 0.42, z0: -0.18, z1: 0.18, c: 0.02 },
      { y: 0.24, x0: -0.54, x1: 0.57, z0: -0.25, z1: 0.25, c: 0.05 },
      { y: 0.31, x0: -0.5, x1: 0.24, z0: -0.23, z1: 0.23, c: 0.05 },
    ]);
    for (const s of [-1, 1]) bricks(k, 0, 0.17, s * 0.355, 6);
    k.rod(PAINT_DARK, 'z', 0.06, 0.06, 0.5, -0.58, 0.27, 0, 12).box(TEAM, 0.12, 0.02, 0.36, 0.34, 0.265, 0);
    hullLights(k, 0.53, 0.24, 0.17);
    hatch(k, 0.16, 0.31, 0.1);
    k.on('turret', -0.1, 0.31, 0, () => {
      k.cyl(IRON, 0.22, 0.2, 0.06, -0.1, 0.31, 0, 16).box(PAINT_DARK, 0.4, 0.06, 0.1, -0.1, 0.37, 0.22).box(PAINT_DARK, 0.4, 0.06, 0.1, -0.1, 0.37, -0.22);
      k.tilt(-0.3, 0.44, 0, 12, () => {
        k.box(PAINT, 0.74, 0.34, 0.52, 0.2, -0.04, 0, 0.02).box(TEAM, 0.08, 0.345, 0.525, 0.02, -0.042, 0, 0.01).box(IRON, 0.06, 0.35, 0.54, 0.55, -0.045, 0, 0.01);
        // Twenty-four barrels.
        for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) k.rod(BLACK, 'x', 0.028, 0.028, 0.012, 0.585, 0.02 + i * 0.105, -0.217 + j * 0.062, 8).rod(BRASS, 'x', 0.018, 0.004, 0.03, 0.6, 0.02 + i * 0.105, -0.217 + j * 0.062, 6);
      });
      k.box(BLACK, 0.06, 0.09, 0.07, 0.1, 0.38, 0.27, 0.01).banner(-0.36, 0.86, 0, 0.18).cyl(STEEL, 0.008, 0.006, 0.36, -0.36, 0.7, 0, 5);
    });
  }],
  'phl16-mlrs': [0.62, (k) => {
    wheels(k, [-0.52, -0.28, 0.18, 0.44], 0.125, 0.25, 0.11);
    k.box(IRON, 1.24, 0.09, 0.36, -0.04, 0.14, 0);
    // Flat-nosed cab in front of the wheels.
    k.loft(PAINT, [
      { y: 0.14, x0: 0.36, x1: 0.66, z0: -0.25, z1: 0.25, c: 0.03 },
      { y: 0.34, x0: 0.36, x1: 0.68, z0: -0.25, z1: 0.25, c: 0.03 },
      { y: 0.47, x0: 0.37, x1: 0.6, z0: -0.22, z1: 0.22, c: 0.03 },
    ]);
    k.tilt(0.645, 0.4, 0, 32, () => k.box(GLASS, 0.012, 0.12, 0.42, 0, -0.06, 0, 0)).box(TEAM, 0.18, 0.02, 0.4, 0.48, 0.468, 0).box(IRON, 0.04, 0.06, 0.5, 0.68, 0.15, 0).box(RED, 0.012, 0.035, 0.08, 0.683, 0.27, 0, 0);
    hullLights(k, 0.68, 0.23, 0.18);
    k.box(PAINT_DARK, 0.18, 0.22, 0.46, 0.24, 0.2, 0, 0.02).vent(0.24, 0.41, 0, 0.12, 0.3).box(PAINT_DARK, 0.8, 0.05, 0.46, -0.28, 0.23, 0);
    for (const s of [-1, 1]) k.box(STEEL, 0.05, 0.2, 0.05, -0.64, 0.02, s * 0.19, 0.01).box(STEEL, 0.05, 0.2, 0.05, 0.08, 0.02, s * 0.24, 0.01);
    k.on('turret', -0.32, 0.28, 0, () => {
      k.cyl(IRON, 0.18, 0.16, 0.08, -0.32, 0.28, 0).tilt(-0.52, 0.42, 0, 22, () => {
        // Two pods of four heavy rockets.
        for (const z of [-0.14, 0.14]) {
          k.box(PAINT, 0.86, 0.27, 0.26, 0.28, -0.04, z, 0.02).box(TEAM, 0.06, 0.275, 0.265, 0.1, -0.042, z, 0.01).box(IRON, 0.04, 0.28, 0.27, 0.69, -0.045, z, 0.01);
          for (const y of [0.03, 0.155]) for (const dz of [-0.062, 0.062]) k.rod(BLACK, 'x', 0.052, 0.052, 0.012, 0.715, y, z + dz, 10).rod(WHITE, 'x', 0.036, 0.004, 0.06, 0.74, y, z + dz, 8);
        }
      });
    });
    k.antenna(0.24, 0.42, -0.18, 0.3).banner(0.24, 0.72, -0.18, 0.18);
  }],
  'caesar-howitzer': [0.56, (k) => {
    wheels(k, [-0.42, -0.16, 0.42], 0.13, 0.24, 0.11);
    k.box(IRON, 1.12, 0.09, 0.34, 0, 0.15, 0);
    cab(k, 0.42, 0.19, 0.46);
    k.box(PAINT, 0.16, 0.28, 0.44, 0.16, 0.2, 0, 0.02).box(TEAM, 0.1, 0.02, 0.36, 0.16, 0.48, 0).box(PAINT_DARK, 0.62, 0.05, 0.44, -0.26, 0.23, 0);
    for (const s of [-1, 1]) k.box(PAINT, 0.36, 0.1, 0.09, -0.16, 0.28, s * 0.2, 0.015).box(SAND, 0.12, 0.05, 0.08, -0.1, 0.38, s * 0.2, 0.012);
    // Spade in the ground behind.
    k.box(IRON, 0.06, 0.22, 0.42, -0.62, 0.03, 0).bar(IRON, 0.025, [-0.5, 0.2, 0.14], [-0.62, 0.1, 0.14]).bar(IRON, 0.025, [-0.5, 0.2, -0.14], [-0.62, 0.1, -0.14]);
    k.on('turret', -0.4, 0.28, 0, () => {
      k.cyl(IRON, 0.15, 0.13, 0.08, -0.4, 0.28, 0).box(PAINT_DARK, 0.3, 0.16, 0.06, -0.4, 0.36, 0.11, 0.015).box(PAINT_DARK, 0.3, 0.16, 0.06, -0.4, 0.36, -0.11, 0.015);
      k.tilt(-0.42, 0.46, 0, 14, () => k.rod(PAINT, 'x', 0.075, 0.065, 0.34, 0.02, 0, 0).box(IRON, 0.16, 0.13, 0.13, -0.16, -0.065, 0).rod(BRASS, 'x', 0.025, 0.025, 0.44, 0.18, 0.09, 0));
      k.recoiling(() => k.tilt(-0.42, 0.46, 0, 14, () => k.rod(STEEL, 'x', 0.045, 0.034, 1.05, 0.68, 0, 0).rod(DARK, 'x', 0.06, 0.06, 0.12, 1.22, 0, 0).rod(PAINT_DARK, 'x', 0.05, 0.05, 0.12, 0.5, 0, 0)));
    });
    k.antenna(0.16, 0.48, 0.18, 0.3).banner(0.16, 0.78, 0.18, 0.18);
  }],
  ajax: [0.48, (k) => {
    tracks(k, -0.5, 0.5, 0.21, 0.14, 0.31, 7);
    k.loft(PAINT, [
      { y: 0.11, x0: -0.46, x1: 0.42, z0: -0.17, z1: 0.17, c: 0.02 },
      { y: 0.26, x0: -0.51, x1: 0.55, z0: -0.27, z1: 0.27, c: 0.05 },
      { y: 0.39, x0: -0.5, x1: 0.2, z0: -0.24, z1: 0.24, c: 0.04 },
    ]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(i ? PAINT_DARK : TEAM, 0.23, 0.14, 0.03, 0.36 - i * 0.24, 0.14, s * 0.32, 0.01);
    k.box(IRON, 0.06, 0.12, 0.34, -0.53, 0.2, 0, 0.02);
    hullLights(k, 0.52, 0.25, 0.19);
    k.on('turret', 0, 0.39, 0, () => {
      block(k, PAINT, [0.4, [[0.18, 0.1], [0.1, 0.21], [-0.28, 0.2]]], [0.47, [[0.24, 0.09], [0.12, 0.22], [-0.3, 0.2]]], [0.56, [[0.06, 0.09], [0, 0.16], [-0.26, 0.16]]]);
      k.box(TEAM, 0.14, 0.012, 0.18, -0.16, 0.558, 0, 0).cyl(PAINT_DARK, 0.05, 0.045, 0.12, -0.02, 0.56, 0.06, 10).box(GLASS, 0.012, 0.05, 0.05, 0.03, 0.6, 0.06, 0);
      remoteGun(k, -0.14, 0.56, -0.09);
      smoke(k, 0.08, 0.5, 0.19, 4);
      gun(k, 0.16, 0.47, 0, 0.46, 0.026);
      k.antenna(-0.26, 0.55, 0.14, 0.3).banner(-0.26, 0.85, 0.14, 0.17);
    });
  }],
};

// ------------------------------------------------------------------------------------------- helicopters
const SKY: Record<NationId, [light: Mat, dark: Mat]> = {
  usa: [col(0x77828c), col(0x4b545c)],
  russia: [col(0x7e97ac), col(0x46586a)],
  china: [col(0x59636d), col(0x343c44)],
  uk: [col(0x9ba6ad), col(0x67727a)],
  france: [col(0x84919f), col(0x4d5966)],
  vietnam: [col(0x7fa0b0), col(0x4f7a6a)],
};

export function tailRotor(k: Kit, x: number, y: number, z: number, r = 0.11): void {
  k.rod(DARK, 'z', r, r, 0.012, x, y, z, 10).rod(STEEL, 'z', 0.03, 0.03, 0.05, x, y, z, 8);
}

export function chinGun(k: Kit, x: number, y: number, len = 0.24): void {
  k.on('turret', x, y, 0, () => k.ball(IRON, 0.045, x, y, 0));
  k.on('gun', x, y, 0, () => k.rod(DARK, 'x', 0.018, 0.015, len, x + len / 2 + 0.02, y - 0.01, 0, 6));
}

export function wheel(k: Kit, x: number, y: number, z: number, top: number): void {
  k.bar(IRON, 0.013, [x - 0.03, top, z * 0.75], [x, y, z]).rod(RUBBER, 'z', 0.04, 0.04, 0.035, x, y, z, 8);
}

const HELIS: Partial<Record<UnitTypeId, Spec>> = {
  'ah64-apache': [0.47, (k) => {
    k.body(PAINT, [
      { x: -0.3, y0: -0.04, y1: 0.12, z0: -0.08, z1: 0.08, c: 0.02 },
      { x: 0.12, y0: -0.12, y1: 0.14, z0: -0.11, z1: 0.11, c: 0.03 },
      { x: 0.46, y0: -0.12, y1: 0.03, z0: -0.08, z1: 0.08, c: 0.02 },
      { x: 0.6, y0: -0.09, y1: 0, z0: -0.06, z1: 0.06, c: 0.02 },
    ]);
    // Two flat-paned cockpits in steps, black gimbals in the nose.
    k.body(GLASS, [{ x: 0.12, y0: 0.08, y1: 0.24, z0: -0.075, z1: 0.075, c: 0.015 }, { x: 0.28, y0: 0.04, y1: 0.18, z0: -0.07, z1: 0.07, c: 0.015 }]);
    k.body(GLASS, [{ x: 0.29, y0: 0.02, y1: 0.16, z0: -0.07, z1: 0.07, c: 0.015 }, { x: 0.48, y0: -0.02, y1: 0.05, z0: -0.055, z1: 0.055, c: 0.015 }]);
    k.cyl(BLACK, 0.045, 0.045, 0.1, 0.6, -0.09, 0, 10).ball(BLACK, 0.035, 0.61, 0.04, 0);
    k.body(PAINT, [{ x: -0.78, y0: 0.04, y1: 0.1, z0: -0.025, z1: 0.025 }, { x: -0.26, y0: -0.02, y1: 0.12, z0: -0.055, z1: 0.055, c: 0.02 }]);
    k.fin(PAINT_DARK, [[-0.86, 0.36], [-0.76, 0.36], [-0.62, 0.08], [-0.78, 0.04]], 0, 0.03).plate(TEAM, [[-0.84, -0.18], [-0.74, -0.18], [-0.74, 0.18], [-0.84, 0.18]], 0.04, 0.018);
    tailRotor(k, -0.8, 0.26, 0.04, 0.12);
    wheel(k, -0.72, -0.05, 0, 0.05);
    for (const s of [-1, 1]) {
      k.body(PAINT_DARK, [{ x: -0.28, y0: 0.1, y1: 0.2, z0: s * 0.15 - 0.05, z1: s * 0.15 + 0.05, c: 0.02 }, { x: 0.08, y0: 0.08, y1: 0.23, z0: s * 0.15 - 0.07, z1: s * 0.15 + 0.07, c: 0.025 }]);
      k.box(BLACK, 0.012, 0.1, 0.1, 0.085, 0.105, s * 0.15, 0).rod(FURNACE, 'x', 0.035, 0.035, 0.01, -0.285, 0.15, s * 0.15, 8);
      k.plate(PAINT, mirror([[-0.1, 0.1], [0.1, 0.1], [0.07, 0.44], [-0.07, 0.44]], s), 0, 0.028).box(TEAM, 0.16, 0.035, 0.03, 0, -0.005, s * 0.45, 0.008);
      pod(k, 0.02, -0.06, s * 0.24, 0.055, 0.22);
      // Hellfires, four to a rail.
      for (const y of [-0.05, -0.1]) for (const dz of [-0.025, 0.025]) k.rod(BLACK, 'x', 0.017, 0.017, 0.2, 0.02, y, s * 0.38 + dz, 6).rod(GLASS, 'x', 0.017, 0.006, 0.03, 0.135, y, s * 0.38 + dz, 6);
      wheel(k, 0.2, -0.22, s * 0.15, -0.08);
    }
    chinGun(k, 0.42, -0.16);
    rotor(k, 'rotor', 0, 0.3, 0, 0.74, 4);
    // Longbow radar on the mast.
    k.cyl(PAINT_DARK, 0.03, 0.03, 0.06, 0, 0.34, 0, 8).cyl(PAINT_LIGHT, 0.1, 0.09, 0.055, 0, 0.39, 0, 14).cyl(PAINT_LIGHT, 0.09, 0.05, 0.02, 0, 0.445, 0, 14);
    roundel(k, 'usa', -0.42, 0.095, 0, 0.035);
  }],
  'ka52-alligator': [0.5, (k) => {
    // Broad nose with two seats side by side; no tail rotor, two main rotors turning against each other.
    k.body(PAINT, [
      { x: -0.34, y0: -0.04, y1: 0.13, z0: -0.1, z1: 0.1, c: 0.03 },
      { x: 0.1, y0: -0.14, y1: 0.17, z0: -0.17, z1: 0.17, c: 0.05 },
      { x: 0.42, y0: -0.13, y1: 0.06, z0: -0.15, z1: 0.15, c: 0.05 },
      { x: 0.62, y0: -0.08, y1: 0, z0: -0.07, z1: 0.07, c: 0.03 },
    ]);
    k.body(GLASS, [{ x: 0.1, y0: 0.08, y1: 0.23, z0: -0.14, z1: 0.14, c: 0.04 }, { x: 0.3, y0: 0.04, y1: 0.19, z0: -0.14, z1: 0.14, c: 0.04 }, { x: 0.46, y0: 0, y1: 0.06, z0: -0.11, z1: 0.11, c: 0.03 }]);
    k.box(PAINT, 0.2, 0.02, 0.02, 0.26, 0.2, 0, 0).ball(BLACK, 0.05, 0.56, -0.09, 0).ball(BLACK, 0.035, 0.42, 0.09, 0);
    k.body(PAINT, [{ x: -0.84, y0: 0.05, y1: 0.12, z0: -0.03, z1: 0.03, c: 0.01 }, { x: -0.3, y0: -0.03, y1: 0.13, z0: -0.08, z1: 0.08, c: 0.03 }]);
    k.fin(PAINT_DARK, [[-0.94, 0.34], [-0.84, 0.34], [-0.66, 0.08], [-0.88, 0.04]], 0, 0.03).plate(PAINT, [[-0.82, -0.28], [-0.68, -0.28], [-0.68, 0.28], [-0.82, 0.28]], 0.09, 0.02);
    for (const s of [-1, 1]) {
      k.fin(TEAM, [[-0.86, 0.2], [-0.76, 0.2], [-0.64, 0.04], [-0.8, 0.02]], s * 0.28, 0.02);
      k.rod(PAINT_DARK, 'x', 0.075, 0.065, 0.42, -0.1, 0.18, s * 0.16, 10).rod(BLACK, 'x', 0.055, 0.055, 0.012, 0.115, 0.18, s * 0.16, 10).rod(FURNACE, 'x', 0.045, 0.045, 0.01, -0.315, 0.18, s * 0.16, 8);
      k.plate(PAINT, mirror([[-0.16, 0.12], [0.1, 0.12], [0.05, 0.6], [-0.1, 0.6]], s), 0.01, 0.035).box(TEAM, 0.2, 0.06, 0.04, -0.02, 0, s * 0.62, 0.012);
      pod(k, 0, -0.05, s * 0.3, 0.06, 0.28);
      for (const y of [-0.03, -0.08]) for (const dz of [-0.035, 0, 0.035]) k.rod(DARK, 'x', 0.016, 0.016, 0.3, 0, y, s * 0.47 + dz, 6);
      wheel(k, -0.06, -0.24, s * 0.2, -0.08);
    }
    wheel(k, 0.42, -0.24, 0, -0.1);
    k.on('gun', 0.24, -0.1, 0.19, () => k.rod(DARK, 'x', 0.022, 0.018, 0.34, 0.38, -0.1, 0.19, 6)).box(IRON, 0.16, 0.06, 0.06, 0.16, -0.13, 0.19, 0.01);
    rotor(k, 'rotor', -0.04, 0.34, 0, 0.74, 3);
    k.cyl(STEEL, 0.03, 0.028, 0.16, -0.04, 0.35, 0, 8);
    rotor(k, 'rotor2', -0.04, 0.48, 0, 0.74, 3);
    roundel(k, 'russia', -0.5, 0.105, 0, 0.04);
  }],
  'z10-thunderbolt': [0.44, (k) => {
    // Slim, faceted fuselage, five blades and a tail rotor with crossed blades.
    k.body(PAINT, [
      { x: -0.28, y0: -0.03, y1: 0.11, z0: -0.07, z1: 0.07, c: 0.035 },
      { x: 0.08, y0: -0.12, y1: 0.12, z0: -0.1, z1: 0.1, c: 0.05 },
      { x: 0.44, y0: -0.1, y1: 0.02, z0: -0.075, z1: 0.075, c: 0.035 },
      { x: 0.62, y0: -0.05, y1: -0.01, z0: -0.025, z1: 0.025, c: 0.01 },
    ]);
    k.body(GLASS, [{ x: 0.06, y0: 0.06, y1: 0.2, z0: -0.06, z1: 0.06, c: 0.03 }, { x: 0.24, y0: 0.03, y1: 0.16, z0: -0.06, z1: 0.06, c: 0.03 }]);
    k.body(GLASS, [{ x: 0.26, y0: 0.01, y1: 0.14, z0: -0.06, z1: 0.06, c: 0.03 }, { x: 0.46, y0: -0.02, y1: 0.03, z0: -0.05, z1: 0.05, c: 0.02 }]);
    k.ball(BLACK, 0.045, 0.52, -0.09, 0);
    k.body(PAINT, [{ x: -0.74, y0: 0.05, y1: 0.09, z0: -0.02, z1: 0.02 }, { x: -0.24, y0: -0.01, y1: 0.11, z0: -0.05, z1: 0.05, c: 0.025 }]);
    k.fin(TEAM, [[-0.84, 0.34], [-0.75, 0.34], [-0.58, 0.08], [-0.72, 0.04]], 0, 0.026).fin(PAINT_DARK, [[-0.78, -0.04], [-0.7, -0.04], [-0.6, 0.05], [-0.7, 0.05]], 0, 0.024).plate(PAINT, [[-0.68, -0.17], [-0.56, -0.17], [-0.56, 0.17], [-0.68, 0.17]], 0.06, 0.016);
    tailRotor(k, -0.77, 0.25, 0.035, 0.11);
    for (const s of [-1, 1]) {
      k.body(PAINT_DARK, [{ x: -0.26, y0: 0.1, y1: 0.18, z0: s * 0.11 - 0.035, z1: s * 0.11 + 0.035, c: 0.015 }, { x: 0.06, y0: 0.08, y1: 0.19, z0: s * 0.11 - 0.05, z1: s * 0.11 + 0.05, c: 0.02 }]).box(BLACK, 0.012, 0.07, 0.07, 0.065, 0.1, s * 0.11, 0);
      k.bar(FURNACE, 0.02, [-0.24, 0.16, s * 0.12], [-0.28, 0.18, s * 0.15]);
      k.plate(PAINT, mirror([[-0.12, 0.08], [0.08, 0.08], [0.03, 0.4], [-0.08, 0.4]], s), 0.02, 0.024).box(TEAM, 0.14, 0.03, 0.02, -0.02, 0.01, s * 0.41, 0.006);
      for (const y of [-0.03, -0.07]) for (const dz of [-0.025, 0.025]) k.rod(WHITE, 'x', 0.016, 0.016, 0.24, 0, y, s * 0.34 + dz, 6);
      pod(k, 0, -0.03, s * 0.21, 0.045, 0.2);
      wheel(k, 0.12, -0.2, s * 0.13, -0.07);
    }
    chinGun(k, 0.36, -0.14, 0.2);
    rotor(k, 'rotor', -0.02, 0.26, 0, 0.68, 5);
    roundel(k, 'china', -0.42, 0.085, 0, 0.03);
  }],
  'aw159-wildcat': [0.46, (k) => {
    // Short, round cabin with a big windscreen; engines on the roof; boxes of light missiles.
    k.body(PAINT, [
      { x: -0.32, y0: -0.08, y1: 0.13, z0: -0.13, z1: 0.13, c: 0.05 },
      { x: 0.1, y0: -0.16, y1: 0.14, z0: -0.17, z1: 0.17, c: 0.06 },
      { x: 0.36, y0: -0.16, y1: 0.05, z0: -0.15, z1: 0.15, c: 0.06 },
      { x: 0.54, y0: -0.12, y1: -0.03, z0: -0.08, z1: 0.08, c: 0.03 },
    ]);
    k.body(GLASS, [{ x: 0.14, y0: 0, y1: 0.16, z0: -0.155, z1: 0.155, c: 0.05 }, { x: 0.42, y0: -0.05, y1: 0.02, z0: -0.13, z1: 0.13, c: 0.04 }]);
    k.body(PAINT_DARK, [{ x: -0.34, y0: 0.12, y1: 0.2, z0: -0.1, z1: 0.1, c: 0.03 }, { x: 0.08, y0: 0.12, y1: 0.24, z0: -0.12, z1: 0.12, c: 0.04 }]);
    k.body(PAINT, [{ x: -0.76, y0: 0.06, y1: 0.13, z0: -0.03, z1: 0.03, c: 0.01 }, { x: -0.28, y0: -0.04, y1: 0.13, z0: -0.09, z1: 0.09, c: 0.035 }]);
    k.fin(PAINT_DARK, [[-0.88, 0.36], [-0.77, 0.36], [-0.6, 0.1], [-0.76, 0.06]], 0, 0.03).plate(TEAM, [[-0.86, -0.02], [-0.76, -0.02], [-0.78, 0.26], [-0.86, 0.26]], 0.34, 0.018).box(TEAM, 0.1, 0.03, 0.1, -0.52, 0.12, 0, 0.01);
    tailRotor(k, -0.81, 0.27, -0.04, 0.12);
    // Radar under the chin and the sensor ball on the nose.
    k.cyl(PAINT_LIGHT, 0.09, 0.1, 0.05, 0.36, -0.21, 0, 14).ball(BLACK, 0.055, 0.53, 0, 0);
    for (const s of [-1, 1]) {
      k.box(BLACK, 0.012, 0.07, 0.07, 0.085, 0.14, s * 0.06, 0).rod(FURNACE, 'x', 0.035, 0.035, 0.01, -0.345, 0.16, s * 0.05, 8);
      k.box(GLASS, 0.14, 0.09, 0.012, -0.08, 0, s * 0.165, 0).box(IRON, 0.012, 0.22, 0.012, 0.03, -0.12, s * 0.172, 0);
      k.box(IRON, 0.05, 0.03, 0.14, 0, -0.1, s * 0.22, 0).box(PAINT_DARK, 0.26, 0.13, 0.13, 0.02, -0.15, s * 0.32, 0.015).box(TEAM, 0.05, 0.132, 0.132, -0.04, -0.151, s * 0.32, 0.012);
      for (const y of [-0.115, -0.055]) for (const dz of [-0.035, 0.005, 0.04]) k.rod(BLACK, 'x', 0.017, 0.017, 0.01, 0.152, y, s * 0.32 + dz, 6);
      wheel(k, -0.22, -0.26, s * 0.16, -0.08);
    }
    wheel(k, 0.36, -0.26, 0, -0.16);
    k.on('gun', 0.16, -0.06, 0.2, () => k.rod(DARK, 'x', 0.015, 0.013, 0.24, 0.24, -0.06, 0.2, 6));
    rotor(k, 'rotor', -0.06, 0.34, 0, 0.68, 4);
    roundel(k, 'uk', -0.36, 0.125, 0, 0.04);
  }],
  'mi24-hind': [0.54, (k) => {
    // Two round glass bubbles, long cabin for soldiers, drooping wings.
    k.body(PAINT, [
      { x: -0.4, y0: -0.06, y1: 0.12, z0: -0.1, z1: 0.1, c: 0.04 },
      { x: -0.05, y0: -0.17, y1: 0.15, z0: -0.15, z1: 0.15, c: 0.05 },
      { x: 0.3, y0: -0.17, y1: 0.1, z0: -0.13, z1: 0.13, c: 0.05 },
      { x: 0.66, y0: -0.14, y1: -0.02, z0: -0.07, z1: 0.07, c: 0.03 },
    ]);
    k.ball(GLASS, 0.1, 0.34, 0.1, 0).ball(GLASS, 0.09, 0.54, 0.01, 0).ball(BLACK, 0.035, 0.68, -0.1, 0.04).bar(STEEL, 0.006, [0.62, 0.02, 0.05], [0.84, 0.03, 0.05], 4);
    k.body(PAINT, [{ x: -0.95, y0: 0.06, y1: 0.12, z0: -0.028, z1: 0.028, c: 0.01 }, { x: -0.36, y0: -0.05, y1: 0.12, z0: -0.09, z1: 0.09, c: 0.035 }]);
    k.fin(TEAM, [[-1.06, 0.38], [-0.95, 0.38], [-0.76, 0.1], [-0.94, 0.06]], 0, 0.032).plate(PAINT, [[-0.88, -0.24], [-0.76, -0.24], [-0.76, 0.24], [-0.88, 0.24]], 0.08, 0.018);
    tailRotor(k, -0.99, 0.3, -0.04, 0.14);
    for (const s of [-1, 1]) {
      k.rod(PAINT_DARK, 'x', 0.065, 0.06, 0.44, -0.04, 0.2, s * 0.075, 10).rod(BLACK, 'x', 0.045, 0.045, 0.012, 0.184, 0.2, s * 0.075, 10).rod(FURNACE, 'x', 0.035, 0.035, 0.01, -0.264, 0.2, s * 0.075, 8);
      for (const x of [-0.12, 0.02, 0.16]) k.box(GLASS, 0.08, 0.07, 0.012, x, 0, s * 0.146, 0);
      k.solid(PAINT, [0, 0.03].map((h) => [[-0.2, 0.02 + h, s * 0.12], [0.04, 0.02 + h, s * 0.12], [-0.02, -0.08 + h, s * 0.52], [-0.17, -0.08 + h, s * 0.52]] as [number, number, number][])).fin(PAINT_DARK, [[-0.18, -0.05], [-0.02, -0.05], [-0.05, -0.2], [-0.15, -0.2]], s * 0.52, 0.02);
      pod(k, -0.08, -0.1, s * 0.27, 0.062, 0.28);
      pod(k, -0.08, -0.13, s * 0.4, 0.062, 0.28);
      for (const y of [-0.16, -0.2]) missile(k, -0.08, y, s * 0.55, 0.26, 0.013);
      wheel(k, -0.24, -0.26, s * 0.15, -0.1);
    }
    wheel(k, 0.42, -0.26, 0, -0.14);
    chinGun(k, 0.6, -0.17, 0.2);
    rotor(k, 'rotor', -0.04, 0.32, 0, 0.8, 5);
    roundel(k, 'vietnam', -0.5, 0.115, 0, 0.045);
  }],
  'tiger-had': [0.45, (k) => {
    // Narrow, straight-lined; end plates on the tailplane, sight above the cockpit.
    k.body(PAINT, [
      { x: -0.32, y0: -0.05, y1: 0.12, z0: -0.08, z1: 0.08, c: 0.025 },
      { x: 0.08, y0: -0.13, y1: 0.13, z0: -0.1, z1: 0.1, c: 0.03 },
      { x: 0.46, y0: -0.12, y1: 0, z0: -0.075, z1: 0.075, c: 0.025 },
      { x: 0.62, y0: -0.08, y1: -0.03, z0: -0.035, z1: 0.035, c: 0.015 },
    ]);
    k.body(GLASS, [{ x: 0.08, y0: 0.06, y1: 0.2, z0: -0.065, z1: 0.065, c: 0.025 }, { x: 0.26, y0: 0.02, y1: 0.17, z0: -0.065, z1: 0.065, c: 0.025 }, { x: 0.52, y0: -0.05, y1: 0.02, z0: -0.05, z1: 0.05, c: 0.02 }]);
    k.box(PAINT, 0.02, 0.15, 0.135, 0.27, 0.02, 0, 0).cyl(IRON, 0.02, 0.02, 0.05, 0.12, 0.2, 0, 6).ball(BLACK, 0.045, 0.12, 0.27, 0);
    k.body(PAINT, [{ x: -0.78, y0: 0.05, y1: 0.1, z0: -0.025, z1: 0.025, c: 0.008 }, { x: -0.28, y0: -0.03, y1: 0.12, z0: -0.055, z1: 0.055, c: 0.02 }]);
    k.fin(TEAM, [[-0.88, 0.34], [-0.78, 0.34], [-0.62, 0.08], [-0.78, 0.04]], 0, 0.028).plate(PAINT, [[-0.8, -0.24], [-0.69, -0.24], [-0.69, 0.24], [-0.8, 0.24]], 0.07, 0.018);
    tailRotor(k, -0.81, 0.25, 0.035, 0.115);
    for (const s of [-1, 1]) {
      k.fin(PAINT_DARK, [[-0.86, 0.17], [-0.77, 0.17], [-0.67, 0], [-0.78, 0]], s * 0.24, 0.018);
      k.rod(PAINT_DARK, 'x', 0.065, 0.055, 0.34, -0.12, 0.16, s * 0.1, 10).rod(BLACK, 'x', 0.045, 0.045, 0.012, 0.055, 0.16, s * 0.1, 8).bar(FURNACE, 0.025, [-0.27, 0.18, s * 0.1], [-0.3, 0.21, s * 0.13]);
      // Wings drooping a little.
      k.solid(PAINT, [0, 0.024].map((h) => [[-0.1, 0.03 + h, s * 0.09], [0.08, 0.03 + h, s * 0.09], [0.04, -0.03 + h, s * 0.42], [-0.07, -0.03 + h, s * 0.42]] as [number, number, number][])).box(TEAM, 0.14, 0.03, 0.02, -0.01, -0.03, s * 0.43, 0.006);
      pod(k, 0.02, -0.06, s * 0.23, 0.06, 0.24);
      missile(k, 0, -0.08, s * 0.33, 0.24, 0.017);
      missile(k, 0, -0.07, s * 0.4, 0.24, 0.017);
      wheel(k, 0.14, -0.22, s * 0.13, -0.08);
    }
    wheel(k, -0.66, -0.06, 0, 0.05);
    chinGun(k, 0.5, -0.13, 0.22);
    rotor(k, 'rotor', -0.04, 0.29, 0, 0.7, 4);
    roundel(k, 'france', -0.44, 0.092, 0, 0.035);
  }],
};

// ------------------------------------------------------------------------------------------- fighters
interface Jet {
  nation: NationId;
  /** Fuselage sections: x, bottom, top, half width. */
  body: [number, number, number, number][];
  canopy: [x0: number, x1: number, y: number, w: number];
  wing: XZ[];
  wingY: number;
  tail?: XZ[];
  canard?: XZ[];
  /** Fin outline, distance from the centre line (0 = one fin) and lean. */
  fin: [XZ[], number, number];
  /** Air intakes: x, y, z, size. */
  intake: [number, number, number, number];
  engines: number[];
  square?: boolean;
  mark: [x: number, z: number];
  tip?: boolean;
}

function jet(k: Kit, j: Jet): void {
  const [light, dark] = SKY[j.nation];
  k.body(light, j.body.map(([x, y0, y1, w]) => ({ x, y0, y1, z0: -w, z1: w, c: Math.min(w * 0.4, (y1 - y0) * 0.35) })));
  const nose = j.body[j.body.length - 1];
  k.body(DARK, [{ x: nose[0] - 0.09, y0: nose[1] - 0.018, y1: nose[2] + 0.018, z0: -nose[3] - 0.018, z1: nose[3] + 0.018, c: 0.01 }, { x: nose[0] + 0.05, y0: (nose[1] + nose[2]) / 2 - 0.005, y1: (nose[1] + nose[2]) / 2 + 0.005, z0: -0.005, z1: 0.005 }]);
  const [c0, c1, cy, cw] = j.canopy;
  k.body(GLASS, [
    { x: c0, y0: cy - 0.03, y1: cy + 0.02, z0: -cw, z1: cw, c: cw * 0.4 },
    { x: c0 + (c1 - c0) * 0.45, y0: cy - 0.04, y1: cy + 0.08, z0: -cw, z1: cw, c: cw * 0.5 },
    { x: c1, y0: cy - 0.05, y1: cy - 0.01, z0: -cw * 0.6, z1: cw * 0.6, c: cw * 0.25 },
  ]);
  const [ix, iy, iz, is] = j.intake;
  for (const s of [-1, 1]) {
    k.plate(light, mirror(j.wing, s), j.wingY, 0.026);
    // Player colour along the outer part of the wing.
    const tip = j.wing.map(([x, z]): XZ => [x, z]);
    const [a, b, c, d] = tip;
    const cut = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    k.plate(TEAM, mirror([cut(a, d, 0.8), cut(b, c, 0.8), cut(b, c, 0.95), cut(a, d, 0.95)], s), j.wingY - 0.003, 0.032);
    if (j.tail) k.plate(dark, mirror(j.tail, s), j.wingY, 0.018);
    if (j.canard) k.plate(dark, mirror(j.canard, s), j.wingY + 0.05, 0.016);
    if (j.fin[1]) { cant(k, dark, j.fin[0], s * j.fin[1], s * j.fin[2]); cant(k, TEAM, topOf(j.fin[0]), s * j.fin[1] + s * j.fin[2] * 0.0, s * j.fin[2], 0.028); }
    if (iz || s > 0) k.body(dark, [{ x: ix - 0.34, y0: iy - is * 0.6, y1: iy + is * 0.6, z0: s * iz - is * 0.5, z1: s * iz + is * 0.5, c: is * 0.2 }, { x: ix, y0: iy - is * 0.7, y1: iy + is * 0.7, z0: s * iz - is * 0.6, z1: s * iz + is * 0.6, c: is * 0.15 }]).box(BLACK, 0.01, is * 1.1, is * 0.95, ix + 0.002, iy - is * 0.55, s * iz, 0);
    if (j.tip) missile(k, (j.wing[1][0] + j.wing[2][0]) / 2, j.wingY + 0.012, s * (Math.max(...j.wing.map((p) => p[1])) + 0.015), 0.28, 0.014);
    missile(k, j.mark[0] + 0.02, j.wingY - 0.045, s * j.mark[1] * 1.15, 0.26, 0.016);
    roundel(k, j.nation, j.mark[0], j.wingY + 0.025, s * j.mark[1], 0.055);
  }
  if (!j.fin[1]) k.fin(dark, j.fin[0], 0, 0.026).fin(TEAM, topOf(j.fin[0]), 0, 0.032);
  const back = j.body[0];
  const y = (back[1] + back[2]) / 2;
  for (const z of j.engines) {
    if (j.square) k.box(IRON, 0.12, 0.08, 0.09, back[0] - 0.05, y - 0.04, z, 0.01).box(FURNACE, 0.01, 0.045, 0.07, back[0] - 0.112, y - 0.022, z, 0);
    else k.rod(IRON, 'x', 0.05, 0.062, 0.13, back[0] - 0.05, y, z, 12).rod(FURNACE, 'x', 0.042, 0.042, 0.012, back[0] - 0.118, y, z, 10);
  }
}

/** Upper band of a tail fin, slightly thicker than the fin. Corners: top back, top front, bottom front, bottom back. */
function topOf([a, b, c, d]: XZ[]): XZ[] {
  const at = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  return [at(a, d, 0.05), at(b, c, 0.05), at(b, c, 0.3), at(a, d, 0.3)];
}

const JETS: Partial<Record<UnitTypeId, Jet>> = {
  // Diamond wings and tail, two fins leaning out, flat nozzles.
  'f22-raptor': {
    nation: 'usa',
    body: [[-0.5, 0.03, 0.14, 0.14], [0, 0.01, 0.16, 0.16], [0.3, 0.03, 0.15, 0.09], [0.66, 0.07, 0.1, 0.02]],
    canopy: [0.12, 0.42, 0.15, 0.05],
    wing: [[0.16, 0.12], [-0.22, 0.6], [-0.34, 0.6], [-0.44, 0.12]],
    wingY: 0.08,
    tail: [[-0.4, 0.12], [-0.58, 0.34], [-0.7, 0.34], [-0.72, 0.16]],
    fin: [[[-0.62, 0.36], [-0.5, 0.36], [-0.3, 0.13], [-0.56, 0.13]], 0.15, 0.5],
    intake: [0.2, 0.08, 0.14, 0.09],
    engines: [-0.07, 0.07],
    square: true,
    mark: [-0.2, 0.32],
  },
  // Flat, wide body between two engines set apart; big wing roots, small fins.
  'su57-felon': {
    nation: 'russia',
    body: [[-0.52, 0.04, 0.12, 0.09], [-0.05, 0.02, 0.15, 0.15], [0.3, 0.03, 0.15, 0.08], [0.72, 0.07, 0.1, 0.02]],
    canopy: [0.16, 0.46, 0.15, 0.048],
    wing: [[0.26, 0.1], [-0.2, 0.62], [-0.33, 0.6], [-0.42, 0.14]],
    wingY: 0.085,
    tail: [[-0.42, 0.16], [-0.62, 0.38], [-0.72, 0.36], [-0.66, 0.16]],
    fin: [[[-0.66, 0.31], [-0.55, 0.31], [-0.36, 0.11], [-0.58, 0.11]], 0.19, 0.45],
    intake: [0.14, 0.04, 0.15, 0.1],
    engines: [-0.15, 0.15],
    mark: [-0.17, 0.36],
  },
  // Long body, canards ahead of a wing set far back.
  'j20-dragon': {
    nation: 'china',
    body: [[-0.58, 0.03, 0.14, 0.12], [-0.05, 0.01, 0.17, 0.15], [0.34, 0.03, 0.16, 0.085], [0.76, 0.07, 0.1, 0.02]],
    canopy: [0.2, 0.52, 0.155, 0.05],
    wing: [[0, 0.12], [-0.36, 0.56], [-0.46, 0.56], [-0.5, 0.12]],
    wingY: 0.08,
    canard: [[0.24, 0.12], [0.06, 0.38], [-0.02, 0.38], [0.04, 0.12]],
    fin: [[[-0.68, 0.36], [-0.57, 0.36], [-0.38, 0.13], [-0.62, 0.13]], 0.14, 0.5],
    intake: [0.24, 0.08, 0.13, 0.095],
    engines: [-0.065, 0.065],
    mark: [-0.3, 0.32],
  },
  // Pure delta, canards right behind the nose, intake under the chin, one tall fin.
  'eurofighter-typhoon': {
    nation: 'uk',
    body: [[-0.5, 0.04, 0.15, 0.11], [-0.05, 0.02, 0.17, 0.11], [0.32, 0.05, 0.16, 0.07], [0.64, 0.08, 0.11, 0.018]],
    canopy: [0.16, 0.44, 0.155, 0.046],
    wing: [[0.2, 0.1], [-0.38, 0.55], [-0.46, 0.55], [-0.44, 0.1]],
    wingY: 0.06,
    canard: [[0.5, 0.05], [0.36, 0.26], [0.3, 0.26], [0.36, 0.05]],
    fin: [[[-0.6, 0.5], [-0.48, 0.5], [-0.16, 0.16], [-0.5, 0.15]], 0, 0],
    intake: [0.2, 0, 0, 0.14],
    engines: [-0.06, 0.06],
    mark: [-0.26, 0.28],
    tip: true,
  },
  // Large twin-tailed fighter with a long humped nose and two seats.
  su30mk2v: {
    nation: 'vietnam',
    body: [[-0.54, 0.04, 0.13, 0.08], [-0.05, 0.03, 0.17, 0.12], [0.34, 0.06, 0.2, 0.075], [0.8, 0.04, 0.1, 0.03]],
    canopy: [0.2, 0.6, 0.19, 0.05],
    wing: [[0.12, 0.1], [-0.26, 0.62], [-0.38, 0.62], [-0.36, 0.1]],
    wingY: 0.085,
    tail: [[-0.46, 0.18], [-0.68, 0.42], [-0.78, 0.42], [-0.72, 0.16]],
    fin: [[[-0.72, 0.48], [-0.6, 0.48], [-0.38, 0.12], [-0.64, 0.12]], 0.2, 0.02],
    intake: [0.1, 0.01, 0.13, 0.1],
    engines: [-0.13, 0.13],
    mark: [-0.2, 0.38],
    tip: true,
  },
  // Rounded delta with canards close to the wing, intakes beside the body, missiles on the wing tips.
  'rafale-f4': {
    nation: 'france',
    body: [[-0.5, 0.03, 0.14, 0.11], [-0.05, 0, 0.17, 0.12], [0.28, 0.02, 0.17, 0.08], [0.6, 0.06, 0.11, 0.022]],
    canopy: [0.14, 0.42, 0.165, 0.046],
    wing: [[0.12, 0.1], [-0.28, 0.5], [-0.42, 0.52], [-0.44, 0.1]],
    wingY: 0.07,
    canard: [[0.3, 0.1], [0.14, 0.32], [0.06, 0.32], [0.12, 0.1]],
    fin: [[[-0.6, 0.46], [-0.5, 0.46], [-0.2, 0.16], [-0.5, 0.14]], 0, 0],
    intake: [0.16, 0.04, 0.12, 0.09],
    engines: [-0.055, 0.055],
    mark: [-0.25, 0.27],
    tip: true,
  },
};

function spirit(k: Kit): void {
  const HIDE = col(0x3f454c);
  const EDGE = col(0x2c3136);
  // Flying wing: one centre body, two swept panels, saw-toothed trailing edge.
  for (const s of [-1, 1]) {
    k.plate(HIDE, mirror([[0.5, 0], [0.14, 0.3], [-0.18, 0.46], [-0.42, 0.24], [-0.26, 0]], s), 0.06, 0.05);
    k.plate(HIDE, mirror([[0.16, 0.28], [-0.36, 1.08], [-0.5, 1.02], [-0.18, 0.46]], s), 0.07, 0.03);
    k.plate(TEAM, mirror([[-0.24, 0.9], [-0.34, 1.05], [-0.47, 1], [-0.36, 0.84]], s), 0.067, 0.037);
    k.body(EDGE, [{ x: -0.24, y0: 0.1, y1: 0.12, z0: s * 0.2 - 0.05, z1: s * 0.2 + 0.05, c: 0.01 }, { x: 0.02, y0: 0.1, y1: 0.17, z0: s * 0.19 - 0.06, z1: s * 0.19 + 0.06, c: 0.02 }, { x: 0.12, y0: 0.1, y1: 0.15, z0: s * 0.18 - 0.05, z1: s * 0.18 + 0.05, c: 0.01 }]);
    k.box(BLACK, 0.012, 0.035, 0.09, 0.122, 0.11, s * 0.18, 0).box(FURNACE, 0.02, 0.008, 0.07, -0.25, 0.115, s * 0.2, 0);
    roundel(k, 'usa', -0.12, 0.098, s * 0.58, 0.05);
  }
  k.plate(HIDE, [[-0.24, -0.14], [-0.24, 0.14], [-0.46, 0]], 0.065, 0.035);
  k.body(HIDE, [{ x: -0.28, y0: 0.06, y1: 0.13, z0: -0.08, z1: 0.08, c: 0.03 }, { x: 0.1, y0: 0.04, y1: 0.2, z0: -0.12, z1: 0.12, c: 0.05 }, { x: 0.4, y0: 0.05, y1: 0.14, z0: -0.07, z1: 0.07, c: 0.03 }, { x: 0.52, y0: 0.07, y1: 0.1, z0: -0.02, z1: 0.02 }]);
  k.body(GLASS, [{ x: 0.2, y0: 0.13, y1: 0.19, z0: -0.09, z1: 0.09, c: 0.03 }, { x: 0.35, y0: 0.11, y1: 0.16, z0: -0.07, z1: 0.07, c: 0.02 }]);
  k.box(BLACK, 0.3, 0.012, 0.16, 0, 0.034, 0, 0).box(TEAM, 0.05, 0.01, 0.12, -0.12, 0.165, 0, 0).ball(AMBER, 0.014, -0.3, 0.12, 0);
}

export function nationForce(type: UnitTypeId): Model | null {
  const k = new Kit();
  const j = JETS[type];
  if (j) {
    jet(k, j);
    return k.build(0.52);
  }
  if (type === 'b2-spirit') {
    spirit(k);
    return k.build(0.8);
  }
  const spec = TANKS[type] ?? HELIS[type];
  if (!spec) return null;
  spec[1](k);
  return k.build(spec[0]);
}
