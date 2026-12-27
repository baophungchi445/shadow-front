import * as THREE from 'three';
import type { UnitTypeId } from '@shadow-front/shared-types';
import {
  AMBER, BLACK, BRASS, CONCRETE, DARK, FURNACE, GLASS, IRON, Kit, PAINT, PAINT_DARK, PAINT_LIGHT, RUBBER, SAND, STEEL, TEAM, TEAM_DARK, WHITE, YELLOW,
  type Mat,
} from './kit';
import type { Model } from './models';

/** Soldiers, aircraft and ships. +X = front, +Z = right-hand side; ships float at y = 0. */

export const SKIN: Mat = ['fixed', 0.52, 0.28, 0.17];
export const VEST: Mat = ['fixed', 0.1, 0.11, 0.055];
export const LEATHER: Mat = ['fixed', 0.09, 0.05, 0.028];
export const CROSS: Mat = ['fixed', 0.7, 0.02, 0.02];
export const LAMP: Mat = ['glow', 2.2, 1.9, 1.3];
export const RED: Mat = ['glow', 3, 0.2, 0.1];
export const GREEN: Mat = ['glow', 0.2, 2.4, 0.5];

// ------------------------------------------------------------------------------------------- soldiers
const HIP = 0.31;
const KNEE = 0.165;

/** Legs, coat, belt and head without headgear. Broad shoulders and big boots keep the figure readable from above. */
export function body(k: Kit, vest: Mat): void {
  for (const s of [-1, 1]) {
    const x = s * 0.03;
    const z = s * 0.062;
    k.on(s > 0 ? 'thighR' : 'thighL', x, HIP, z, () => k.box(PAINT_DARK, 0.1, 0.17, 0.09, x, KNEE - 0.01, z, 0.02));
    k.on(s > 0 ? 'shinR' : 'shinL', x, KNEE, z, () => {
      k.box(PAINT_DARK, 0.08, 0.12, 0.078, x, 0.06, z, 0.015).box(LEATHER, 0.095, 0.1, 0.09, x, 0, z, 0.015).box(LEATHER, 0.15, 0.05, 0.088, x + 0.028, 0, z, 0.015);
      k.box(IRON, 0.03, 0.055, 0.07, x + 0.04, 0.135, z, 0.01);
    });
  }
  k.wedge(PAINT, 0.15, 0.2, 0.13, 0.18, 0.08, 0, HIP - 0.03, 0, 0, 0.03);
  k.loft(PAINT, [
    { y: 0.34, x0: -0.06, x1: 0.07, z0: -0.085, z1: 0.085, c: 0.025 },
    { y: 0.48, x0: -0.075, x1: 0.085, z0: -0.125, z1: 0.125, c: 0.035 },
    { y: 0.545, x0: -0.05, x1: 0.05, z0: -0.075, z1: 0.075, c: 0.025 },
  ]);
  k.box(LEATHER, 0.165, 0.035, 0.205, 0.003, 0.335, 0, 0.012).box(vest, 0.185, 0.12, 0.19, 0.006, 0.38, 0, 0.025);
  for (const z of [-0.06, 0, 0.06]) k.box(LEATHER, 0.03, 0.055, 0.045, 0.1, 0.375, z, 0.01);
  for (const s of [-1, 1]) k.box(TEAM, 0.12, 0.05, 0.085, 0, 0.485, s * 0.125, 0.02);
  k.cyl(SKIN, 0.035, 0.035, 0.04, 0.005, 0.535, 0, 8).box(SKIN, 0.105, 0.1, 0.098, 0.014, 0.56, 0, 0.026);
}

/** Arms holding something in front of the chest: `front` = left hand, `back` = right hand. */
export function arms(k: Kit, front: [number, number, number], back: [number, number, number]): void {
  const limb = (z: number, hand: [number, number, number]) => {
    const elbow: [number, number, number] = [0.05, 0.385, z * 1.2];
    k.bar(PAINT, 0.04, [0, 0.49, z], elbow, 6).bar(PAINT, 0.034, elbow, hand, 6).box(LEATHER, 0.055, 0.05, 0.05, hand[0], hand[1] - 0.025, hand[2], 0.012);
  };
  limb(-0.13, front);
  limb(0.13, back);
}

function helmet(k: Kit, mat: Mat, band: Mat | null = TEAM): void {
  k.dome(mat, 0.079, 0.004, 0.615, 0, 0.95, 10).cyl(mat, 0.09, 0.08, 0.022, 0.004, 0.6, 0, 10);
  if (band) k.cyl(band, 0.083, 0.081, 0.02, 0.004, 0.622, 0, 10);
}

export function pack(k: Kit, mat: Mat): void {
  k.box(mat, 0.09, 0.17, 0.17, -0.12, 0.36, 0, 0.025).rod(SAND, 'z', 0.032, 0.032, 0.2, -0.115, 0.55, 0, 8);
}

function rifle(k: Kit, len: number, scope: boolean): void {
  const y = 0.43;
  const z = 0.07;
  k.box(DARK, 0.2, 0.05, 0.034, 0.1, y - 0.02, z, 0.008).box(LEATHER, 0.12, 0.055, 0.032, -0.03, y - 0.035, z, 0.01).box(IRON, 0.032, 0.085, 0.026, 0.12, y - 0.1, z, 0.006);
  k.on('gun', 0, 0, 0, () => k.rod(IRON, 'x', 0.013, 0.012, len, 0.18 + len / 2, y + 0.008, z, 6).rod(DARK, 'x', 0.02, 0.02, 0.05, 0.18 + len, y + 0.008, z, 6));
  if (scope) k.rod(BLACK, 'x', 0.017, 0.02, 0.12, 0.08, y + 0.055, z, 8);
}

const SOLDIERS: Partial<Record<UnitTypeId, (k: Kit) => void>> = {
  rifleman: (k) => {
    body(k, VEST);
    helmet(k, PAINT);
    pack(k, VEST);
    arms(k, [0.22, 0.42, 0.03], [0.07, 0.4, 0.08]);
    rifle(k, 0.2, false);
  },
  'at-soldier': (k) => {
    body(k, VEST);
    helmet(k, PAINT);
    // Launcher on the shoulder, spare rockets on the back.
    k.rod(PAINT_LIGHT, 'x', 0.05, 0.05, 0.5, 0.06, 0.59, 0.125, 10).rod(IRON, 'x', 0.075, 0.05, 0.08, -0.22, 0.59, 0.125, 10).rod(TEAM, 'x', 0.055, 0.055, 0.05, 0.16, 0.59, 0.125, 10);
    k.on('gun', 0, 0, 0, () => k.rod(CROSS, 'x', 0.055, 0.008, 0.13, 0.37, 0.59, 0.125, 8)).box(DARK, 0.09, 0.06, 0.04, 0.12, 0.62, 0.07, 0.01);
    for (const z of [-0.055, 0.02]) k.cyl(IRON, 0.03, 0.03, 0.22, -0.12, 0.36, z, 8).cyl(CROSS, 0.03, 0.004, 0.06, -0.12, 0.58, z, 8);
    arms(k, [0.2, 0.54, 0.06], [0.05, 0.52, 0.13]);
  },
  sniper: (k) => {
    body(k, SAND);
    // Hood and ragged cape.
    k.dome(PAINT_DARK, 0.085, -0.004, 0.6, 0, 1.05, 8).wedge(PAINT_DARK, 0.1, 0.27, 0.06, 0.16, 0.3, -0.095, 0.26, 0, 0.03, 0.03).box(TEAM, 0.05, 0.03, 0.2, -0.1, 0.5, 0, 0.01).box(GREEN, 0.012, 0.018, 0.06, 0.07, 0.615, 0, 0);
    arms(k, [0.25, 0.42, 0.03], [0.07, 0.4, 0.08]);
    rifle(k, 0.38, true);
  },
  medic: (k) => {
    body(k, WHITE);
    helmet(k, WHITE, null);
    k.box(CROSS, 0.09, 0.012, 0.03, 0.004, 0.686, 0, 0).box(CROSS, 0.03, 0.013, 0.09, 0.004, 0.686, 0, 0);
    k.box(WHITE, 0.11, 0.2, 0.2, -0.13, 0.35, 0, 0.025).box(CROSS, 0.012, 0.12, 0.04, -0.187, 0.39, 0, 0).box(CROSS, 0.012, 0.04, 0.12, -0.187, 0.43, 0, 0);
    arms(k, [0.16, 0.36, -0.06], [0.06, 0.24, 0.17]);
    k.box(WHITE, 0.17, 0.12, 0.07, 0.06, 0.1, 0.18, 0.015).box(CROSS, 0.08, 0.03, 0.074, 0.06, 0.145, 0.18, 0).box(CROSS, 0.03, 0.08, 0.074, 0.06, 0.12, 0.18, 0);
  },
  engineer: (k) => {
    body(k, ['fixed', 0.75, 0.22, 0.02]);
    helmet(k, YELLOW, null);
    k.box(YELLOW, 0.07, 0.015, 0.1, 0.09, 0.605, 0, 0).box(LAMP, 0.02, 0.03, 0.035, 0.085, 0.635, 0, 0);
    // Gas bottles and a cutter.
    for (const z of [-0.045, 0.045]) k.cyl(z < 0 ? CROSS : STEEL, 0.042, 0.042, 0.18, -0.12, 0.35, z, 8).dome(BRASS, 0.04, -0.12, 0.53, z, 0.7, 8);
    arms(k, [0.18, 0.4, -0.04], [0.07, 0.25, 0.17]);
    k.box(CROSS, 0.2, 0.09, 0.08, 0.07, 0.11, 0.18, 0.015).box(STEEL, 0.1, 0.02, 0.02, 0.07, 0.215, 0.18, 0);
    k.bar(STEEL, 0.016, [0.14, 0.33, -0.04], [0.26, 0.5, -0.04]).box(STEEL, 0.07, 0.04, 0.03, 0.265, 0.49, -0.04, 0.008);
  },
  ranger: (k) => {
    body(k, ['fixed', 0.045, 0.05, 0.06]);
    // Beret, goggles and radio.
    k.cyl(TEAM, 0.07, 0.088, 0.035, -0.002, 0.64, 0.012, 10).cyl(TEAM_DARK, 0.088, 0.05, 0.022, -0.006, 0.672, 0.014, 10).box(BLACK, 0.02, 0.03, 0.1, 0.065, 0.61, 0, 0.006).box(AMBER, 0.006, 0.014, 0.08, 0.077, 0.618, 0, 0);
    pack(k, ['fixed', 0.045, 0.05, 0.06]);
    k.bar(STEEL, 0.006, [-0.13, 0.5, 0.07], [-0.17, 0.8, 0.07], 4);
    arms(k, [0.2, 0.42, 0.03], [0.07, 0.4, 0.08]);
    rifle(k, 0.14, false);
    k.rod(IRON, 'x', 0.024, 0.024, 0.1, 0.22, 0.4, 0.07, 6);
  },
};

// ------------------------------------------------------------------------------------------- aircraft
export type XZ = [number, number];
export const mirror = (pts: XZ[], s: number): XZ[] => pts.map(([x, z]) => [x, z * s]);

/** Main rotor: mast, hub and blades turning around (x, z). */
export function rotor(k: Kit, pivot: 'rotor' | 'rotor2', x: number, y: number, z: number, r: number, blades: number): void {
  k.cyl(IRON, 0.035, 0.03, 0.07, x, y - 0.06, z, 8);
  k.on(pivot, x, y, z, () => {
    k.cyl(STEEL, 0.06, 0.045, 0.035, x, y, z, 10);
    for (let i = 0; i < blades; i++)
      k.at(x, y + 0.016, z, (360 / blades) * i, () => k.box(DARK, r * 0.84, 0.012, 0.055, r * 0.47, 0, 0, 0).box(YELLOW, r * 0.09, 0.013, 0.056, r * 0.935, 0, 0, 0));
  });
}

/** Rocket pod under a wing. */
export function pod(k: Kit, x: number, y: number, z: number, r = 0.055, len = 0.24): void {
  k.rod(PAINT_DARK, 'x', r, r, len, x, y, z, 10).rod(TEAM, 'x', r * 1.06, r * 1.06, len * 0.2, x, y, z, 10).rod(BLACK, 'x', r * 0.8, r * 0.8, 0.012, x + len / 2, y, z, 8);
}

export function missile(k: Kit, x: number, y: number, z: number, len: number, r: number): void {
  k.rod(WHITE, 'x', r, r, len, x, y, z, 8).rod(CROSS, 'x', r, r * 0.1, len * 0.22, x + len * 0.61, y, z, 8).box(IRON, len * 0.16, 0.012, r * 4.5, x - len * 0.42, y - 0.006, z, 0).box(IRON, len * 0.16, r * 4.5, 0.012, x - len * 0.42, y - r * 2.2, z, 0);
}

const AIRCRAFT: Partial<Record<UnitTypeId, [number, (k: Kit) => void]>> = {
  'attack-helicopter': [0.45, (k) => {
    // Narrow gunship with two cockpits in steps.
    k.body(PAINT, [
      { x: -0.3, y0: -0.05, y1: 0.12, z0: -0.09, z1: 0.09, c: 0.03 },
      { x: 0.1, y0: -0.12, y1: 0.15, z0: -0.13, z1: 0.13, c: 0.04 },
      { x: 0.42, y0: -0.11, y1: 0.06, z0: -0.1, z1: 0.1, c: 0.04 },
      { x: 0.58, y0: -0.07, y1: 0, z0: -0.05, z1: 0.05, c: 0.02 },
    ]);
    k.body(GLASS, [{ x: 0.16, y0: 0.08, y1: 0.2, z0: -0.08, z1: 0.08, c: 0.03 }, { x: 0.29, y0: 0.05, y1: 0.12, z0: -0.075, z1: 0.075, c: 0.03 }]);
    k.body(GLASS, [{ x: 0.3, y0: 0.03, y1: 0.14, z0: -0.075, z1: 0.075, c: 0.03 }, { x: 0.45, y0: 0, y1: 0.05, z0: -0.06, z1: 0.06, c: 0.02 }]);
    k.body(PAINT, [{ x: -0.72, y0: 0.05, y1: 0.11, z0: -0.025, z1: 0.025 }, { x: -0.26, y0: -0.01, y1: 0.12, z0: -0.06, z1: 0.06, c: 0.02 }]);
    k.fin(TEAM, [[-0.78, 0.32], [-0.68, 0.32], [-0.56, 0.08], [-0.72, 0.05]], 0, 0.03).plate(PAINT_DARK, [[-0.72, -0.17], [-0.6, -0.17], [-0.6, 0.17], [-0.72, 0.17]], 0.1, 0.018);
    k.rod(DARK, 'z', 0.11, 0.11, 0.012, -0.7, 0.22, 0.035, 10).rod(STEEL, 'z', 0.03, 0.03, 0.05, -0.7, 0.22, 0.03, 8);
    for (const s of [-1, 1]) {
      k.rod(IRON, 'x', 0.065, 0.055, 0.32, -0.08, 0.16, s * 0.12, 10).rod(BLACK, 'x', 0.045, 0.045, 0.012, 0.085, 0.16, s * 0.12, 8).rod(FURNACE, 'x', 0.035, 0.035, 0.01, -0.243, 0.16, s * 0.12, 8);
      k.plate(PAINT, mirror([[-0.13, 0.1], [0.13, 0.1], [0.08, 0.4], [-0.08, 0.4]], s), 0, 0.03).box(TEAM, 0.17, 0.05, 0.04, 0, -0.01, s * 0.41, 0.01);
      pod(k, 0.02, -0.06, s * 0.24);
      missile(k, 0.02, -0.05, s * 0.36, 0.26, 0.022);
      k.box(TEAM, 0.16, 0.05, 0.012, -0.12, 0.02, s * 0.125, 0).bar(IRON, 0.014, [0.12, -0.1, s * 0.1], [0.16, -0.2, s * 0.14]).rod(RUBBER, 'z', 0.04, 0.04, 0.035, 0.16, -0.2, s * 0.14, 8);
    }
    k.on('turret', 0.42, -0.13, 0, () => k.ball(IRON, 0.05, 0.42, -0.13, 0));
    k.on('gun', 0.42, -0.13, 0, () => k.rod(DARK, 'x', 0.018, 0.015, 0.24, 0.55, -0.14, 0, 6));
    rotor(k, 'rotor', 0.02, 0.27, 0, 0.72, 4);
    k.ball(RED, 0.018, -0.74, 0.33, 0);
  }],
  gunship: [0.5, (k) => {
    // Fat assault helicopter with two rotors above each other.
    k.body(PAINT, [
      { x: -0.4, y0: -0.06, y1: 0.12, z0: -0.13, z1: 0.13, c: 0.05 },
      { x: -0.1, y0: -0.16, y1: 0.18, z0: -0.2, z1: 0.2, c: 0.07 },
      { x: 0.32, y0: -0.16, y1: 0.16, z0: -0.19, z1: 0.19, c: 0.07 },
      { x: 0.56, y0: -0.12, y1: 0.02, z0: -0.12, z1: 0.12, c: 0.05 },
    ]);
    k.body(GLASS, [{ x: 0.28, y0: 0.04, y1: 0.19, z0: -0.14, z1: 0.14, c: 0.04 }, { x: 0.5, y0: 0, y1: 0.07, z0: -0.11, z1: 0.11, c: 0.03 }]);
    k.box(PAINT_LIGHT, 0.02, 0.13, 0.02, 0.4, 0.04, 0, 0);
    k.body(PAINT, [{ x: -0.85, y0: 0.05, y1: 0.12, z0: -0.04, z1: 0.04, c: 0.01 }, { x: -0.34, y0: -0.03, y1: 0.12, z0: -0.09, z1: 0.09, c: 0.03 }]);
    k.plate(PAINT, [[-0.88, -0.26], [-0.74, -0.26], [-0.74, 0.26], [-0.88, 0.26]], 0.09, 0.022);
    for (const s of [-1, 1]) {
      k.fin(TEAM, [[-0.92, 0.27], [-0.8, 0.27], [-0.7, 0.02], [-0.86, 0.02]], s * 0.26, 0.028);
      k.rod(IRON, 'x', 0.085, 0.07, 0.4, -0.08, 0.2, s * 0.13, 10).rod(BLACK, 'x', 0.06, 0.06, 0.012, 0.125, 0.2, s * 0.13, 10).rod(FURNACE, 'x', 0.045, 0.045, 0.01, -0.283, 0.2, s * 0.13, 8);
      k.plate(PAINT, mirror([[-0.2, 0.16], [0.12, 0.16], [0.06, 0.55], [-0.12, 0.55]], s), 0, 0.04).box(TEAM, 0.24, 0.12, 0.05, -0.03, -0.04, s * 0.56, 0.015);
      pod(k, -0.02, -0.08, s * 0.3, 0.075, 0.32);
      pod(k, -0.02, -0.08, s * 0.46, 0.065, 0.3);
      k.box(BLACK, 0.2, 0.17, 0.02, 0.06, -0.1, s * 0.198, 0).box(TEAM, 0.05, 0.22, 0.025, -0.1, -0.1, s * 0.198, 0).rod(DARK, 'z', 0.02, 0.018, 0.16, 0.06, -0.03, s * 0.26, 6);
      k.box(LAMP, 0.02, 0.03, 0.04, 0.55, -0.07, s * 0.07, 0);
    }
    k.on('turret', 0.44, -0.18, 0, () => k.cyl(IRON, 0.06, 0.075, 0.06, 0.44, -0.2, 0, 10));
    k.on('gun', 0.44, -0.18, 0, () => k.rod(DARK, 'x', 0.022, 0.018, 0.28, 0.6, -0.18, 0.025, 6).rod(DARK, 'x', 0.022, 0.018, 0.28, 0.6, -0.18, -0.025, 6));
    rotor(k, 'rotor', -0.02, 0.33, 0, 0.8, 3);
    k.cyl(STEEL, 0.025, 0.025, 0.12, -0.02, 0.34, 0, 8);
    rotor(k, 'rotor2', -0.02, 0.44, 0, 0.8, 3);
  }],
  'transport-helicopter': [0.6, (k) => {
    // Two rotors in line, long hold with a rear ramp.
    k.body(PAINT, [
      { x: -0.7, y0: -0.08, y1: 0.15, z0: -0.15, z1: 0.15, c: 0.05 },
      { x: -0.5, y0: -0.2, y1: 0.17, z0: -0.2, z1: 0.2, c: 0.06 },
      { x: 0.5, y0: -0.2, y1: 0.15, z0: -0.2, z1: 0.2, c: 0.06 },
      { x: 0.76, y0: -0.16, y1: 0.02, z0: -0.13, z1: 0.13, c: 0.05 },
    ]);
    k.body(GLASS, [{ x: 0.5, y0: 0.03, y1: 0.17, z0: -0.16, z1: 0.16, c: 0.04 }, { x: 0.71, y0: -0.02, y1: 0.06, z0: -0.12, z1: 0.12, c: 0.04 }]);
    k.wedge(PAINT, 0.34, 0.22, 0.2, 0.13, 0.13, 0.4, 0.14, 0, -0.04).wedge(TEAM, 0.42, 0.18, 0.24, 0.1, 0.26, -0.5, 0.14, 0, -0.08);
    k.box(TEAM, 0.14, 0.025, 0.36, -0.05, 0.158, 0, 0.01).vent(0.12, 0.15, 0, 0.16, 0.2);
    for (const s of [-1, 1]) {
      k.rod(IRON, 'x', 0.075, 0.06, 0.3, -0.52, 0.22, s * 0.17, 10).rod(BLACK, 'x', 0.055, 0.055, 0.012, -0.365, 0.22, s * 0.17, 8);
      k.box(PAINT_DARK, 0.7, 0.13, 0.08, 0, -0.18, s * 0.22, 0.025).box(TEAM, 0.1, 0.24, 0.02, 0.28, -0.1, s * 0.2, 0);
      for (let i = 0; i < 4; i++) k.rod(BLACK, 'z', 0.035, 0.035, 0.012, -0.32 + i * 0.15, 0.04, s * 0.2, 8);
      for (const x of [-0.42, 0.42]) k.rod(RUBBER, 'z', 0.055, 0.055, 0.05, x, -0.23, s * 0.17, 8);
      k.box(LAMP, 0.02, 0.03, 0.05, 0.755, -0.1, s * 0.07, 0);
    }
    rotor(k, 'rotor', 0.42, 0.34, 0, 0.62, 3);
    rotor(k, 'rotor2', -0.56, 0.46, 0, 0.62, 3);
  }],
  'recon-drone': [0.34, (k) => {
    // Flat body between two ducted fans.
    k.body(PAINT_LIGHT, [{ x: -0.3, y0: 0.06, y1: 0.12, z0: -0.05, z1: 0.05, c: 0.015 }, { x: 0, y0: 0.02, y1: 0.18, z0: -0.1, z1: 0.1, c: 0.03 }, { x: 0.3, y0: 0.05, y1: 0.12, z0: -0.05, z1: 0.05, c: 0.02 }]);
    k.box(TEAM, 0.16, 0.02, 0.12, -0.06, 0.175, 0, 0.006).ball(IRON, 0.055, 0.2, 0.02, 0).ball(['glow', 0.3, 1.6, 2.4], 0.026, 0.245, 0.01, 0).antenna(-0.18, 0.13, 0, 0.16);
    for (const s of [-1, 1]) {
      const z = s * 0.29;
      k.box(IRON, 0.07, 0.03, 0.12, 0, 0.09, s * 0.12, 0).hoop(PAINT, 0.18, 0.028, 0, 0.1, z).hoop(TEAM, 0.18, 0.012, 0, 0.13, z).box(DARK, 0.34, 0.012, 0.025, 0, 0.08, z, 0);
      k.on(s > 0 ? 'rotor' : 'rotor2', 0, 0.1, z, () => {
        for (const a of [0, 60, 120]) k.at(0, 0.1, z, a, () => k.box(DARK, 0.32, 0.01, 0.035, 0, 0, 0, 0));
      });
      k.fin(TEAM, [[-0.36, 0.2], [-0.29, 0.2], [-0.2, 0.09], [-0.32, 0.08]], s * 0.045, 0.014);
    }
  }],
  // Delta wing with a pusher propeller, like the one-way attack drones of today.
  'kamikaze-drone': [0.34, (k) => {
    k.body(PAINT_LIGHT, [{ x: -0.3, y0: 0.03, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.02 }, { x: 0.16, y0: 0.02, y1: 0.13, z0: -0.055, z1: 0.055, c: 0.025 }, { x: 0.4, y0: 0.05, y1: 0.09, z0: -0.015, z1: 0.015 }]);
    k.body(TEAM, [{ x: 0.26, y0: 0.03, y1: 0.118, z0: -0.042, z1: 0.042, c: 0.02 }, { x: 0.41, y0: 0.058, y1: 0.082, z0: -0.01, z1: 0.01 }]);
    k.plate(PAINT, [[0.26, 0], [-0.2, -0.4], [-0.32, -0.4], [-0.32, 0.4], [-0.2, 0.4]], 0.055, 0.026);
    for (const s of [-1, 1]) {
      k.fin(TEAM, [[-0.36, 0.17], [-0.28, 0.17], [-0.18, -0.02], [-0.34, -0.02]], s * 0.4, 0.016);
      k.plate(TEAM, mirror([[-0.24, 0.26], [-0.06, 0.26], [-0.17, 0.37], [-0.24, 0.37]], s), 0.052, 0.034);
    }
    k.rod(IRON, 'x', 0.045, 0.045, 0.09, -0.34, 0.08, 0, 10).rod(DARK, 'x', 0.02, 0.02, 0.04, -0.4, 0.08, 0, 8);
    for (const a of [0, 60, 120]) k.at(-0.405, 0.08, 0, 0, () => k.bar(DARK, 0.007, [0, Math.cos((a * Math.PI) / 180) * 0.11, Math.sin((a * Math.PI) / 180) * 0.11], [0, -Math.cos((a * Math.PI) / 180) * 0.11, -Math.sin((a * Math.PI) / 180) * 0.11]));
    k.ball(RED, 0.014, 0.05, 0.14, 0);
  }],
  'fighter-jet': [0.52, (k) => {
    k.body(PAINT, [
      { x: -0.52, y0: 0.02, y1: 0.16, z0: -0.13, z1: 0.13, c: 0.03 },
      { x: 0.02, y0: 0, y1: 0.18, z0: -0.13, z1: 0.13, c: 0.04 },
      { x: 0.32, y0: 0.03, y1: 0.16, z0: -0.07, z1: 0.07, c: 0.03 },
      { x: 0.68, y0: 0.07, y1: 0.1, z0: -0.015, z1: 0.015 },
    ]);
    k.body(TEAM, [{ x: 0.5, y0: 0.052, y1: 0.128, z0: -0.043, z1: 0.043, c: 0.015 }, { x: 0.71, y0: 0.08, y1: 0.095, z0: -0.008, z1: 0.008 }]);
    k.body(GLASS, [{ x: 0.06, y0: 0.14, y1: 0.19, z0: -0.05, z1: 0.05, c: 0.015 }, { x: 0.18, y0: 0.13, y1: 0.24, z0: -0.055, z1: 0.055, c: 0.025 }, { x: 0.38, y0: 0.11, y1: 0.15, z0: -0.035, z1: 0.035, c: 0.015 }]);
    k.box(PAINT_DARK, 0.4, 0.03, 0.05, -0.18, 0.17, 0, 0.012);
    for (const s of [-1, 1]) {
      k.body(PAINT_DARK, [{ x: -0.3, y0: 0, y1: 0.13, z0: s * 0.16 - 0.05, z1: s * 0.16 + 0.05, c: 0.02 }, { x: 0.2, y0: 0, y1: 0.13, z0: s * 0.145 - 0.05, z1: s * 0.145 + 0.05, c: 0.01 }]).box(BLACK, 0.012, 0.1, 0.075, 0.2, 0.015, s * 0.145, 0);
      k.plate(PAINT, mirror([[-0.42, 0.12], [0.2, 0.12], [-0.16, 0.58], [-0.36, 0.58]], s), 0.075, 0.028);
      k.plate(TEAM, mirror([[-0.375, 0.42], [-0.036, 0.42], [-0.11, 0.51], [-0.367, 0.51]], s), 0.072, 0.035);
      k.plate(PAINT, mirror([[-0.66, 0.1], [-0.4, 0.1], [-0.56, 0.32], [-0.68, 0.32]], s), 0.07, 0.022);
      k.fin(TEAM, [[-0.66, 0.38], [-0.54, 0.38], [-0.34, 0.14], [-0.56, 0.14]], s * 0.12, 0.024);
      k.rod(IRON, 'x', 0.06, 0.07, 0.14, -0.56, 0.09, s * 0.068, 12).rod(FURNACE, 'x', 0.045, 0.045, 0.012, -0.634, 0.09, s * 0.068, 10);
      missile(k, -0.1, 0.03, s * 0.36, 0.28, 0.02);
      missile(k, -0.24, 0.07, s * 0.6, 0.26, 0.018);
    }
  }],
  bomber: [0.75, (k) => {
    k.body(PAINT, [
      { x: -0.85, y0: 0.1, y1: 0.2, z0: -0.04, z1: 0.04, c: 0.02 },
      { x: -0.4, y0: 0.01, y1: 0.22, z0: -0.12, z1: 0.12, c: 0.05 },
      { x: 0.45, y0: 0, y1: 0.23, z0: -0.13, z1: 0.13, c: 0.05 },
      { x: 0.74, y0: 0.04, y1: 0.15, z0: -0.08, z1: 0.08, c: 0.03 },
      { x: 0.84, y0: 0.07, y1: 0.12, z0: -0.03, z1: 0.03, c: 0.01 },
    ]);
    k.body(GLASS, [{ x: 0.46, y0: 0.14, y1: 0.26, z0: -0.085, z1: 0.085, c: 0.03 }, { x: 0.68, y0: 0.1, y1: 0.17, z0: -0.06, z1: 0.06, c: 0.02 }]);
    k.box(TEAM, 0.12, 0.025, 0.2, 0.24, 0.222, 0, 0.01).box(BLACK, 0.5, 0.012, 0.15, 0, -0.006, 0, 0).cyl(IRON, 0.05, 0.04, 0.04, -0.2, 0.215, 0, 10);
    k.fin(TEAM, [[-0.92, 0.5], [-0.76, 0.5], [-0.5, 0.2], [-0.84, 0.18]], 0, 0.035).rod(DARK, 'x', 0.014, 0.014, 0.16, -0.92, 0.15, 0, 6);
    for (const s of [-1, 1]) {
      k.plate(PAINT, mirror([[-0.24, 0.1], [0.26, 0.1], [-0.18, 0.95], [-0.36, 0.95]], s), 0.13, 0.04);
      k.plate(TEAM, mirror([[-0.33, 0.78], [-0.08, 0.78], [-0.155, 0.9], [-0.35, 0.9]], s), 0.127, 0.047);
      k.plate(PAINT, mirror([[-0.88, 0.02], [-0.64, 0.02], [-0.8, 0.36], [-0.92, 0.36]], s), 0.15, 0.025);
      for (const [x, z] of [[0.08, 0.32], [-0.06, 0.58]]) {
        k.rod(PAINT_DARK, 'x', 0.06, 0.075, 0.34, x, 0.09, s * z, 12).rod(TEAM, 'x', 0.079, 0.079, 0.05, x + 0.1, 0.09, s * z, 12).rod(BLACK, 'x', 0.055, 0.055, 0.012, x + 0.17, 0.09, s * z, 10).rod(FURNACE, 'x', 0.042, 0.042, 0.012, x - 0.172, 0.09, s * z, 8);
      }
      k.ball(s > 0 ? GREEN : RED, 0.02, -0.26, 0.15, s * 0.96);
    }
  }],
};

// ------------------------------------------------------------------------------------------- ships
/** Hull with a pointed bow from `x0` (stern) to `x1`, deck at `y`, half width `w`. */
export function hull(k: Kit, x0: number, x1: number, w: number, y: number, bow: number): void {
  const deck = (i: number, yy: number, up = 0): [number, number, number][] => [
    [x1 - i * 1.6, yy + up, 0], [x1 - bow * 0.45 - i, yy + up * 0.6, w * 0.62 - i], [x1 - bow - i * 0.5, yy, w - i], [x0 + i, yy, w * 0.88 - i],
    [x0 + i, yy, -w * 0.88 + i], [x1 - bow - i * 0.5, yy, -w + i], [x1 - bow * 0.45 - i, yy + up * 0.6, -w * 0.62 + i],
  ];
  k.solid(TEAM_DARK, [deck(w * 0.42, -0.16), deck(w * 0.2, 0.015)]).solid(PAINT, [deck(w * 0.2, 0.015), deck(0, y, 0.05)]);
  k.solid(TEAM, [deck(-0.004, y - 0.035, 0.05), deck(-0.006, y - 0.008, 0.05)]).solid(CONCRETE, [deck(w * 0.14, y - 0.02), deck(w * 0.14, y + 0.012)]);
}

/** Naval gun turret at (x, z) with one or two barrels. */
export function turret(k: Kit, x: number, y: number, z: number, s: number, barrels: number): void {
  k.cyl(IRON, 0.15 * s, 0.15 * s, 0.03, x, y, z, 14).loft(PAINT_LIGHT, [
    { y: y + 0.03, x0: x - 0.16 * s, x1: x + 0.12 * s, z0: z - 0.12 * s, z1: z + 0.12 * s, c: 0.04 * s },
    { y: y + 0.03 + 0.09 * s, x0: x - 0.16 * s, x1: x + 0.14 * s, z0: z - 0.13 * s, z1: z + 0.13 * s, c: 0.05 * s },
    { y: y + 0.03 + 0.15 * s, x0: x - 0.12 * s, x1: x + 0.04 * s, z0: z - 0.08 * s, z1: z + 0.08 * s, c: 0.03 * s },
  ]).box(TEAM, 0.09 * s, 0.012, 0.12 * s, x - 0.04 * s, y + 0.03 + 0.148 * s, z, 0);
  k.recoiling(() => {
    for (let i = 0; i < barrels; i++) {
      const bz = z + (i - (barrels - 1) / 2) * 0.1 * s;
      k.rod(STEEL, 'x', 0.022 * s, 0.018 * s, 0.4 * s, x + 0.32 * s, y + 0.03 + 0.085 * s, bz, 8).rod(DARK, 'x', 0.028 * s, 0.028 * s, 0.05 * s, x + 0.52 * s, y + 0.03 + 0.085 * s, bz, 8);
    }
  });
}

export function raft(k: Kit, x: number, y: number, z: number): void {
  k.rod(['fixed', 0.8, 0.2, 0.03], 'x', 0.028, 0.028, 0.1, x, y, z, 6);
}

const SHIPS: Partial<Record<UnitTypeId, [number, (k: Kit) => void]>> = {
  'patrol-boat': [0.58, (k) => {
    hull(k, -0.56, 0.62, 0.2, 0.12, 0.42);
    k.on('turret', 0.2, 0.13, 0, () => turret(k, 0.2, 0.13, 0, 0.75, 2));
    k.loft(PAINT, [{ y: 0.13, x0: -0.3, x1: 0.02, z0: -0.13, z1: 0.13, c: 0.03 }, { y: 0.26, x0: -0.28, x1: -0.02, z0: -0.115, z1: 0.115, c: 0.03 }, { y: 0.29, x0: -0.26, x1: -0.06, z0: -0.09, z1: 0.09, c: 0.03 }]);
    k.box(GLASS, 0.03, 0.055, 0.17, -0.002, 0.185, 0, 0).box(TEAM, 0.12, 0.02, 0.14, -0.18, 0.285, 0, 0.006);
    k.bar(STEEL, 0.012, [-0.24, 0.28, 0], [-0.28, 0.52, 0]).box(STEEL, 0.02, 0.015, 0.16, -0.265, 0.42, 0, 0).ball(RED, 0.015, -0.28, 0.53, 0);
    k.on('spin', -0.14, 0.33, 0, () => k.box(IRON, 0.03, 0.03, 0.15, -0.14, 0.33, 0, 0.006)).cyl(STEEL, 0.015, 0.015, 0.05, -0.14, 0.29, 0, 6);
    for (const s of [-1, 1]) {
      k.rod(IRON, 'x', 0.038, 0.038, 0.24, -0.4, 0.17, s * 0.12, 8).rod(TEAM, 'x', 0.041, 0.041, 0.04, -0.33, 0.17, s * 0.12, 8).box(BLACK, 0.07, 0.1, 0.08, -0.6, -0.02, s * 0.09, 0.015);
      k.box(LAMP, 0.015, 0.02, 0.02, -0.04, 0.295, s * 0.06, 0);
    }
    k.vent(-0.42, 0.13, 0, 0.14, 0.12);
  }],
  destroyer: [0.98, (k) => {
    hull(k, -1.18, 1.26, 0.28, 0.17, 0.8);
    k.on('turret', 0.6, 0.18, 0, () => turret(k, 0.6, 0.18, 0, 1.1, 2));
    // Bridge.
    k.loft(PAINT, [{ y: 0.18, x0: -0.2, x1: 0.34, z0: -0.21, z1: 0.21, c: 0.06 }, { y: 0.34, x0: -0.18, x1: 0.28, z0: -0.19, z1: 0.19, c: 0.06 }]);
    k.loft(PAINT_LIGHT, [{ y: 0.34, x0: -0.02, x1: 0.24, z0: -0.17, z1: 0.17, c: 0.05 }, { y: 0.47, x0: -0.01, x1: 0.2, z0: -0.15, z1: 0.15, c: 0.05 }]).box(GLASS, 0.03, 0.05, 0.24, 0.212, 0.39, 0, 0).box(TEAM, 0.24, 0.025, 0.34, 0.09, 0.465, 0, 0.01);
    // Mast with a turning radar.
    for (const z of [-0.06, 0.06]) k.bar(STEEL, 0.014, [0, 0.48, z], [-0.04, 0.8, 0]);
    k.bar(STEEL, 0.014, [0.08, 0.48, 0], [-0.04, 0.8, 0]).box(STEEL, 0.02, 0.016, 0.24, -0.03, 0.68, 0, 0).ball(RED, 0.02, -0.04, 0.82, 0);
    k.on('spin', 0.12, 0.56, 0, () => k.box(IRON, 0.035, 0.08, 0.24, 0.12, 0.53, 0, 0.012)).cyl(STEEL, 0.02, 0.02, 0.06, 0.12, 0.485, 0, 6);
    // Funnels.
    for (const x of [-0.12, -0.36]) k.wedge(PAINT, 0.18, 0.17, 0.14, 0.13, 0.26, x - 0.06, x < -0.2 ? 0.18 : 0.33, 0, -0.03).box(TEAM, 0.155, 0.05, 0.146, x - 0.085, (x < -0.2 ? 0.18 : 0.33) + 0.16, 0, 0.01).box(BLACK, 0.1, 0.012, 0.09, x - 0.09, (x < -0.2 ? 0.18 : 0.33) + 0.256, 0, 0);
    // Missile cells, rear gun, landing pad.
    k.box(IRON, 0.22, 0.05, 0.3, -0.62, 0.18, 0, 0.01);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) k.box(j % 2 ? CROSS : DARK, 0.07, 0.012, 0.05, -0.67 + i * 0.1, 0.228, -0.105 + j * 0.07, 0);
    k.cyl(DARK, 0.18, 0.18, 0.012, -0.94, 0.18, 0, 18).hoop(YELLOW, 0.14, 0.008, -0.94, 0.193, 0).box(YELLOW, 0.12, 0.006, 0.025, -0.94, 0.192, 0, 0);
    for (const s of [-1, 1]) {
      for (const x of [-0.24, -0.06, 0.12]) raft(k, x, 0.215, s * 0.235);
      k.cyl(IRON, 0.045, 0.04, 0.05, -0.44, 0.18, s * 0.2, 8).rod(DARK, 'x', 0.012, 0.012, 0.18, -0.36, 0.225, s * 0.2, 6).box(TEAM, 0.16, 0.07, 0.015, 0.05, 0.22, s * 0.207, 0);
    }
  }],
  'landing-craft': [0.62, (k) => {
    k.loft(TEAM_DARK, [{ y: -0.14, x0: -0.6, x1: 0.42, z0: -0.27, z1: 0.27, c: 0.05 }, { y: 0.02, x0: -0.66, x1: 0.62, z0: -0.33, z1: 0.33, c: 0.05 }]);
    k.box(CONCRETE, 1.2, 0.05, 0.6, -0.02, 0.02, 0, 0);
    for (let i = 0; i < 6; i++) k.box(IRON, 0.02, 0.012, 0.46, -0.24 + i * 0.13, 0.07, 0, 0);
    for (const s of [-1, 1]) {
      k.box(PAINT, 1.22, 0.24, 0.09, -0.04, 0.0, s * 0.31, 0.02).box(TEAM, 1.0, 0.035, 0.1, -0.1, 0.2, s * 0.31, 0.01).box(STEEL, 0.03, 0.3, 0.1, 0.55, 0.02, s * 0.31, 0.01);
      for (let i = 0; i < 4; i++) k.at(-0.4 + i * 0.26, 0.09, s * 0.365, 0, () => k.rod(RUBBER, 'z', 0.055, 0.055, 0.03, 0, 0, 0, 8));
      k.bar(DARK, 0.01, [0.55, 0.3, s * 0.31], [0.78, 0.16, s * 0.27]);
    }
    // Ramp, half raised.
    k.tilt(0.6, 0.06, 0, 52, () => k.box(PAINT_DARK, 0.3, 0.035, 0.54, 0.15, 0, 0, 0.01).box(YELLOW, 0.03, 0.012, 0.5, 0.27, 0.035, 0, 0));
    // Wheelhouse and guns.
    k.loft(PAINT, [{ y: 0.05, x0: -0.62, x1: -0.34, z0: -0.17, z1: 0.17, c: 0.04 }, { y: 0.36, x0: -0.6, x1: -0.38, z0: -0.15, z1: 0.15, c: 0.04 }]).box(GLASS, 0.03, 0.06, 0.24, -0.374, 0.25, 0, 0).box(TEAM, 0.2, 0.025, 0.28, -0.49, 0.355, 0, 0.01).antenna(-0.55, 0.37, 0.08, 0.24);
    for (const s of [-1, 1]) k.cyl(IRON, 0.05, 0.045, 0.06, -0.52, 0.2, s * 0.26, 8).rod(DARK, 'x', 0.013, 0.013, 0.18, -0.42, 0.26, s * 0.26, 6);
  }],
  submarine: [0.72, (k) => {
    const y = 0;
    k.rod(PAINT_DARK, 'x', 0.15, 0.15, 0.9, 0, y, 0, 14).rod(PAINT_DARK, 'x', 0.03, 0.15, 0.36, -0.63, y, 0, 14).add(PAINT_DARK, k.nose(0.15, 0.26, 0.45, y));
    k.rod(TEAM, 'x', 0.154, 0.154, 0.06, 0.34, y, 0, 14).rod(TEAM, 'x', 0.154, 0.154, 0.06, -0.38, y, 0, 14).box(IRON, 0.8, 0.03, 0.1, 0, 0.13, 0, 0.01);
    k.body(PAINT, [{ x: -0.12, y0: 0.1, y1: 0.34, z0: -0.03, z1: 0.03 }, { x: 0.02, y0: 0.1, y1: 0.36, z0: -0.06, z1: 0.06, c: 0.02 }, { x: 0.17, y0: 0.1, y1: 0.34, z0: -0.05, z1: 0.05, c: 0.02 }, { x: 0.23, y0: 0.1, y1: 0.3, z0: -0.015, z1: 0.015 }]);
    k.box(TEAM, 0.14, 0.07, 0.126, 0.05, 0.25, 0, 0.01).plate(PAINT, [[0.02, -0.17], [0.12, -0.17], [0.12, 0.17], [0.02, 0.17]], 0.22, 0.02).bar(STEEL, 0.012, [0.04, 0.35, 0], [0.04, 0.5, 0]).box(STEEL, 0.05, 0.025, 0.025, 0.055, 0.49, 0, 0).bar(STEEL, 0.008, [-0.03, 0.35, 0], [-0.03, 0.56, 0]).ball(RED, 0.014, -0.03, 0.57, 0);
    for (const x of [-0.26, 0.42]) k.cyl(IRON, 0.045, 0.04, 0.02, x, 0.15, 0, 10);
    k.fin(TEAM, [[-0.8, 0.2], [-0.7, 0.2], [-0.58, 0.02], [-0.76, 0]], 0, 0.028).plate(PAINT, [[-0.8, -0.2], [-0.7, -0.2], [-0.62, 0], [-0.7, 0.2], [-0.8, 0.2]], -0.012, 0.024);
    k.rod(BRASS, 'x', 0.09, 0.09, 0.02, -0.83, y, 0, 6);
  }],
};

/** Things that are not units: the transport plane of a paradrop, and a parachute (the soldier hangs at its origin). */
export function extra(name: 'cargo-plane' | 'parachute'): Model {
  const k = new Kit();
  if (name === 'parachute') {
    k.add(TEAM, new THREE.SphereGeometry(0.42, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2.3).scale(1, 0.75, 1).translate(0, 0.72, 0));
    k.hoop(WHITE, 0.41, 0.014, 0, 0.79, 0).ball(WHITE, 0.05, 0, 1.03, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      k.bar(WHITE, 0.006, [Math.cos(a) * 0.4, 0.79, Math.sin(a) * 0.4], [Math.cos(a) * 0.04, 0.34, Math.sin(a) * 0.04], 3);
    }
    return k.build(0.4);
  }
  k.body(PAINT, [
    { x: -1.5, y0: 0.24, y1: 0.36, z0: -0.05, z1: 0.05, c: 0.02 },
    { x: -0.75, y0: 0.0, y1: 0.4, z0: -0.2, z1: 0.2, c: 0.08 },
    { x: 0.75, y0: -0.04, y1: 0.4, z0: -0.22, z1: 0.22, c: 0.09 },
    { x: 1.12, y0: 0.0, y1: 0.28, z0: -0.15, z1: 0.15, c: 0.07 },
    { x: 1.28, y0: 0.06, y1: 0.18, z0: -0.06, z1: 0.06, c: 0.03 },
  ]);
  k.body(GLASS, [{ x: 0.8, y0: 0.26, y1: 0.42, z0: -0.16, z1: 0.16, c: 0.05 }, { x: 1.1, y0: 0.2, y1: 0.3, z0: -0.12, z1: 0.12, c: 0.04 }]);
  k.plate(PAINT, [[0.4, 0], [0.12, 1.75], [-0.08, 1.75], [-0.15, 0], [-0.08, -1.75], [0.12, -1.75]], 0.4, 0.05);
  k.fin(TEAM, [[-1.55, 0.95], [-1.3, 0.95], [-0.95, 0.38], [-1.5, 0.32]], 0, 0.05).plate(PAINT, [[-1.2, 0], [-1.4, 0.6], [-1.55, 0.6], [-1.5, 0], [-1.55, -0.6], [-1.4, -0.6]], 0.34, 0.03).box(TEAM, 0.2, 0.03, 0.3, 0.1, 0.45, 0, 0.01);
  let n = 0;
  for (const s of [-1, 1]) {
    k.plate(TEAM, mirror([[-0.09, 1.3], [0.2, 1.3], [0.13, 1.72], [-0.08, 1.72]], s), 0.395, 0.06);
    k.box(PAINT_DARK, 0.7, 0.12, 0.1, -0.05, -0.05, s * 0.24, 0.03);
    for (const z of [0.55, 1.05]) {
      k.rod(PAINT_DARK, 'x', 0.09, 0.1, 0.5, 0.28, 0.38, s * z, 12).cyl(TEAM, 0.02, 0.02, 0.01, 0.2, 0.48, s * z);
      const a = n++ * 25;
      for (const b of [a, a + 90]) k.bar(DARK, 0.014, [0.56, 0.38 + Math.cos((b * Math.PI) / 180) * 0.24, s * z + Math.sin((b * Math.PI) / 180) * 0.24], [0.56, 0.38 - Math.cos((b * Math.PI) / 180) * 0.24, s * z - Math.sin((b * Math.PI) / 180) * 0.24]);
    }
  }
  return k.build(1.2);
}

/** Model made in code, or null when `type` is a ground vehicle. */
export function force(type: UnitTypeId): Model | null {
  const soldier = SOLDIERS[type];
  const k = new Kit();
  if (soldier) {
    soldier(k);
    const m = k.build(0.21);
    // A shin hangs on its thigh.
    for (const p of m.parts) if (p.pivot.startsWith('shin')) p.origin.sub(m.parts.find((t) => t.pivot === `thigh${p.pivot.slice(-1)}`)!.origin);
    return m;
  }
  const spec = AIRCRAFT[type] ?? SHIPS[type];
  if (!spec) return null;
  spec[1](k);
  return k.build(spec[0]);
}
