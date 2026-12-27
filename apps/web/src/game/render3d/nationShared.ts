import type { NationId, UnitTypeId } from '@shadow-front/shared-types';
import {
  AMBER, BLACK, BRASS, CONCRETE, DARK, FURNACE, GLASS, ICE, IRON, Kit, PAINT, PAINT_DARK, PAINT_LIGHT, RUBBER, SAND, STEEL, TEAM, TEAM_DARK, WHITE, YELLOW,
} from './kit';
import { CROSS, GREEN, LAMP, RED, hull, mirror, missile, pod, raft, rotor, turret, type XZ } from './forces';
import { LEAFY, block, cant, col, hullLights, remoteGun, roundel, smoke } from './nationForces';
import { gun, hatch, tracks, wheels } from './vehicles';
import type { Model } from './models';

/**
 * v0.28: units every nation can build under the same name still look like that nation's own equipment. The shape
 * follows the real thing each nation uses (or used); size, weapon position and role stay readable.
 */

type Make = (k: Kit) => void;
type Spec = [radius: number, make: Make];

/** Antenna carrying the national flag. */
const pennant = (k: Kit, x: number, y: number, z: number, h = 0.34, size = 0.2) => k.cyl(STEEL, 0.007, 0.005, h, x, y, z, 5).banner(x, y + h, z, size);

/** Box hull through three heights: [y, rear, front, half width]. */
const shell = (k: Kit, rows: [number, number, number, number][], c = 0.04, mat = PAINT) => k.loft(mat, rows.map(([y, x0, x1, w]) => ({ y, x0, x1, z0: -w, z1: w, c })));

// ------------------------------------------------------------------------------------------- scouts
const RECON: Partial<Record<NationId, Spec>> = {
  // Humvee: very wide and flat, four doors, gun ring with shields.
  usa: [0.44, (k) => {
    wheels(k, [-0.28, 0.3], 0.13, 0.27, 0.11);
    shell(k, [[0.12, -0.44, 0.46, 0.21], [0.24, -0.46, 0.48, 0.26], [0.27, -0.46, 0.44, 0.26]], 0.02);
    shell(k, [[0.27, -0.26, 0.16, 0.24], [0.42, -0.24, 0.08, 0.2]], 0.015);
    k.tilt(0.13, 0.345, 0, 30, () => { for (const z of [-0.1, 0.1]) k.box(GLASS, 0.012, 0.1, 0.17, 0, -0.05, z, 0); });
    for (const s of [-1, 1]) for (const x of [-0.16, 0.02]) k.box(GLASS, 0.11, 0.08, 0.012, x, 0.31, s * 0.226, 0);
    k.box(TEAM, 0.2, 0.012, 0.36, 0.32, 0.268, 0, 0).box(DARK, 0.012, 0.09, 0.26, 0.482, 0.14, 0, 0).box(SAND, 0.16, 0.09, 0.4, -0.36, 0.27, 0, 0.02);
    hullLights(k, 0.485, 0.18, 0.2);
    k.on('turret', -0.08, 0.42, 0, () => k.cyl(IRON, 0.1, 0.1, 0.03, -0.08, 0.42, 0, 12).box(PAINT_LIGHT, 0.02, 0.13, 0.24, 0.02, 0.44, 0, 0).box(PAINT_LIGHT, 0.18, 0.11, 0.02, -0.08, 0.44, 0.11, 0).box(PAINT_LIGHT, 0.18, 0.11, 0.02, -0.08, 0.44, -0.11, 0).rod(DARK, 'x', 0.018, 0.014, 0.34, 0.16, 0.51, 0, 7));
    pennant(k, -0.42, 0.3, 0.2);
  }],
  // BRDM: boat-shaped nose, cone turret.
  russia: [0.42, (k) => {
    wheels(k, [-0.26, 0.26], 0.14, 0.22, 0.1);
    shell(k, [[0.12, -0.36, 0.26, 0.14], [0.25, -0.44, 0.5, 0.23], [0.38, -0.4, 0.1, 0.15]], 0.05);
    k.box(TEAM, 0.24, 0.012, 0.22, -0.24, 0.378, 0, 0).box(BLACK, 0.012, 0.035, 0.18, 0.2, 0.335, 0, 0).plate(PAINT_DARK, [[0.46, -0.16], [0.52, -0.1], [0.52, 0.1], [0.46, 0.16]], 0.26, 0.02);
    hullLights(k, 0.4, 0.29, 0.15);
    k.on('turret', 0, 0.38, 0, () => k.cyl(PAINT, 0.13, 0.07, 0.12, 0, 0.375, 0, 14).rod(STEEL, 'x', 0.018, 0.014, 0.36, 0.24, 0.44, 0.012, 7).rod(DARK, 'x', 0.01, 0.01, 0.2, 0.18, 0.44, -0.03, 6));
    pennant(k, -0.36, 0.34, -0.1);
  }],
  // Mengshi: tall cab with upright windscreen, roof rack, missile tubes.
  china: [0.43, (k) => {
    wheels(k, [-0.29, 0.29], 0.13, 0.25, 0.11);
    shell(k, [[0.13, -0.44, 0.46, 0.2], [0.28, -0.46, 0.46, 0.24], [0.32, -0.46, 0.4, 0.23]], 0.02);
    shell(k, [[0.31, -0.3, 0.16, 0.23], [0.47, -0.3, 0.12, 0.21]], 0.012);
    k.box(GLASS, 0.012, 0.1, 0.36, 0.146, 0.345, 0, 0).box(TEAM, 0.44, 0.012, 0.4, -0.09, 0.468, 0, 0).box(RED, 0.012, 0.03, 0.05, 0.468, 0.22, 0, 0);
    for (const s of [-1, 1]) k.box(GLASS, 0.32, 0.08, 0.012, -0.08, 0.36, s * 0.226, 0).rod(RUBBER, 'z', 0.09, 0.09, 0.05, -0.4, 0.38, s * 0.12, 12);
    hullLights(k, 0.468, 0.24, 0.17);
    k.on('turret', -0.1, 0.47, 0, () => {
      k.cyl(IRON, 0.05, 0.05, 0.06, -0.1, 0.47, 0, 8).box(PAINT_DARK, 0.12, 0.07, 0.08, -0.1, 0.52, 0, 0.01).rod(DARK, 'x', 0.016, 0.013, 0.28, 0.1, 0.56, 0, 6);
      for (const s of [-1, 1]) for (const y of [0.53, 0.59]) k.rod(PAINT_LIGHT, 'x', 0.026, 0.026, 0.32, -0.04, y, s * 0.09, 8);
    });
    pennant(k, -0.44, 0.32, 0.2);
  }],
  // Six-wheeled armoured scout with a 40 mm turret.
  france: [0.48, (k) => {
    wheels(k, [-0.36, -0.02, 0.32], 0.135, 0.24, 0.1);
    shell(k, [[0.13, -0.46, 0.38, 0.17], [0.29, -0.5, 0.52, 0.24], [0.38, -0.48, 0.2, 0.2]], 0.05);
    k.tilt(0.3, 0.36, 0, 56, () => k.box(GLASS, 0.012, 0.13, 0.3, 0, -0.06, 0, 0)).box(TEAM, 0.18, 0.014, 0.3, -0.34, 0.378, 0, 0);
    hullLights(k, 0.5, 0.27, 0.17);
    k.on('turret', -0.06, 0.38, 0, () => {
      block(k, PAINT, [0.38, [[0.14, 0.06], [0.08, 0.15], [-0.22, 0.17], [-0.28, 0.1]]], [0.52, [[0.04, 0.05], [0, 0.1], [-0.18, 0.12], [-0.24, 0.07]]]);
      k.box(TEAM, 0.12, 0.012, 0.12, -0.1, 0.518, 0, 0).cyl(IRON, 0.035, 0.035, 0.07, -0.16, 0.52, 0.05, 8).box(PAINT_DARK, 0.2, 0.08, 0.06, -0.1, 0.42, -0.18, 0.01);
      gun(k, 0.08, 0.45, 0, 0.36, 0.022);
    });
    pennant(k, -0.44, 0.38, 0.14);
  }],
  // Open field car with a heavy machine gun and leaves on it.
  vietnam: [0.4, (k) => {
    wheels(k, [-0.25, 0.27], 0.12, 0.2, 0.09);
    shell(k, [[0.12, -0.38, 0.42, 0.17], [0.27, -0.4, 0.42, 0.19]], 0.03);
    shell(k, [[0.26, 0.14, 0.42, 0.14], [0.33, 0.14, 0.38, 0.1]], 0.03);
    k.box(DARK, 0.4, 0.012, 0.3, -0.16, 0.265, 0, 0).tilt(0.12, 0.27, 0, 14, () => k.box(PAINT_DARK, 0.016, 0.16, 0.34, 0, 0, 0, 0).box(GLASS, 0.02, 0.11, 0.28, 0, 0.03, 0, 0));
    for (const s of [-1, 1]) k.box(LEAFY, 0.09, 0.05, 0.1, 0.02, 0.27, s * 0.08, 0.012).box(LEAFY, 0.025, 0.1, 0.1, -0.05, 0.28, s * 0.08, 0.01).rod(LAMP, 'x', 0.026, 0.026, 0.015, 0.425, 0.24, s * 0.12, 8).box(PAINT_DARK, 0.2, 0.025, 0.09, 0.27, 0.26, s * 0.2, 0.01);
    k.box(TEAM, 0.18, 0.012, 0.18, 0.27, 0.332, 0, 0).box(TEAM, 0.14, 0.07, 0.36, -0.33, 0.26, 0, 0.015).rod(RUBBER, 'x', 0.09, 0.09, 0.05, -0.42, 0.24, 0, 12);
    k.on('turret', -0.2, 0.3, 0, () => k.cyl(IRON, 0.02, 0.016, 0.24, -0.2, 0.28, 0, 6).box(DARK, 0.18, 0.05, 0.05, -0.18, 0.51, 0, 0.01).rod(DARK, 'x', 0.016, 0.012, 0.36, 0.08, 0.54, 0, 6).box(PAINT_LIGHT, 0.014, 0.13, 0.17, -0.06, 0.48, 0, 0).box(LEAFY, 0.08, 0.07, 0.06, -0.18, 0.48, 0.06, 0.01));
    for (let i = 0; i < 5; i++) k.bar(LEAFY, 0.013, [-0.36, 0.3, -0.14 + i * 0.07], [-0.42 + (i % 2) * 0.06, 0.48, -0.2 + i * 0.1], 3);
    pennant(k, 0.4, 0.3, -0.16, 0.3, 0.18);
  }],
};

// ------------------------------------------------------------------------------------------- troop carriers
const APC: Record<NationId, Spec> = {
  // Stryker: eight wheels, cage of slat armour all around.
  usa: [0.5, (k) => {
    wheels(k, [-0.39, -0.14, 0.13, 0.38], 0.115, 0.23, 0.1);
    shell(k, [[0.12, -0.48, 0.4, 0.17], [0.27, -0.5, 0.55, 0.23], [0.42, -0.5, 0.24, 0.2]], 0.03);
    for (const y of [0.2, 0.25, 0.3, 0.35, 0.4]) {
      for (const s of [-1, 1]) k.box(PAINT_DARK, 0.96, 0.014, 0.014, -0.04, y, s * 0.31, 0);
      k.box(PAINT_DARK, 0.014, 0.014, 0.62, -0.53, y, 0, 0);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(PAINT_DARK, 0.016, 0.24, 0.016, -0.5 + i * 0.185, 0.19, s * 0.31, 0).bar(IRON, 0.008, [-0.5 + i * 0.185, 0.3, s * 0.31], [-0.5 + i * 0.185, 0.3, s * 0.22], 4);
    k.box(TEAM, 0.3, 0.014, 0.3, -0.3, 0.42, 0, 0);
    hullLights(k, 0.53, 0.27, 0.17);
    k.on('turret', 0.04, 0.42, 0, () => { k.cyl(IRON, 0.08, 0.08, 0.03, 0.04, 0.42, 0, 12); remoteGun(k, 0.04, 0.44, 0); k.box(PAINT, 0.14, 0.08, 0.06, 0.02, 0.48, 0.07, 0.01).rod(DARK, 'x', 0.017, 0.014, 0.34, 0.2, 0.51, 0, 7); });
    pennant(k, -0.44, 0.42, 0.14);
  }],
  // BTR-82: long, low and boat shaped, tiny turret near the front.
  russia: [0.52, (k) => {
    wheels(k, [-0.4, -0.15, 0.13, 0.38], 0.12, 0.24, 0.1);
    shell(k, [[0.12, -0.46, 0.36, 0.14], [0.27, -0.56, 0.6, 0.25], [0.4, -0.5, 0.24, 0.16]], 0.07);
    k.box(TEAM, 0.4, 0.014, 0.24, -0.22, 0.398, 0, 0).box(BLACK, 0.012, 0.035, 0.2, 0.34, 0.355, 0, 0).plate(PAINT_DARK, [[0.54, -0.2], [0.63, -0.12], [0.63, 0.12], [0.54, 0.2]], 0.27, 0.018);
    for (const s of [-1, 1]) k.rod(IRON, 'x', 0.035, 0.035, 0.24, -0.4, 0.38, s * 0.17, 8).box(BLACK, 0.2, 0.08, 0.012, -0.01, 0.23, s * 0.245, 0);
    hullLights(k, 0.5, 0.31, 0.18);
    k.on('turret', 0.12, 0.4, 0, () => k.cyl(PAINT, 0.12, 0.08, 0.1, 0.12, 0.395, 0, 14).rod(STEEL, 'x', 0.02, 0.016, 0.42, 0.4, 0.46, 0.012, 8).rod(DARK, 'x', 0.026, 0.026, 0.05, 0.6, 0.46, 0.012, 8).cyl(IRON, 0.02, 0.02, 0.07, 0.08, 0.49, -0.05, 6));
    pennant(k, -0.5, 0.36, -0.1);
  }],
  // Tracked infantry carrier with two guns side by side and a sharply sloped bow.
  china: [0.5, (k) => {
    tracks(k, -0.52, 0.5, 0.2, 0.13, 0.29, 6);
    shell(k, [[0.11, -0.48, 0.42, 0.16], [0.27, -0.52, 0.6, 0.26], [0.36, -0.5, 0.16, 0.23]], 0.03);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(i % 2 ? PAINT_LIGHT : PAINT_DARK, 0.16, 0.1, 0.02, -0.38 + i * 0.18, 0.17, s * 0.3, 0);
    k.box(TEAM, 0.24, 0.014, 0.36, -0.36, 0.36, 0, 0);
    hullLights(k, 0.55, 0.28, 0.2);
    k.on('turret', 0, 0.36, 0, () => {
      block(k, PAINT, [0.36, [[0.2, 0.05], [0.08, 0.17], [-0.18, 0.17], [-0.26, 0.09]]], [0.5, [[0.08, 0.04], [0.02, 0.11], [-0.14, 0.12], [-0.2, 0.06]]]);
      gun(k, 0.12, 0.43, 0.02, 0.5, 0.032);
      k.rod(DARK, 'x', 0.014, 0.012, 0.4, 0.34, 0.44, -0.05, 6).box(TEAM, 0.12, 0.012, 0.1, -0.08, 0.5, 0, 0).cyl(IRON, 0.03, 0.03, 0.06, -0.1, 0.5, 0.07, 8);
      smoke(k, 0.08, 0.41, 0.13, 3);
    });
    pennant(k, -0.46, 0.36, 0.16);
  }],
  // Boxer: tall slab-sided 8×8 with a separate mission module.
  uk: [0.52, (k) => {
    wheels(k, [-0.4, -0.13, 0.14, 0.4], 0.125, 0.24, 0.11);
    shell(k, [[0.13, -0.5, 0.44, 0.18], [0.27, -0.54, 0.56, 0.26], [0.36, -0.54, 0.4, 0.26]], 0.025);
    shell(k, [[0.36, -0.52, 0.12, 0.27], [0.5, -0.5, 0.08, 0.23]], 0.03, PAINT_LIGHT);
    k.box(DARK, 0.012, 0.22, 0.52, 0.135, 0.28, 0, 0).box(TEAM, 0.44, 0.014, 0.36, -0.22, 0.498, 0, 0).tilt(0.44, 0.36, 0, 50, () => k.box(GLASS, 0.012, 0.08, 0.16, 0, -0.05, -0.1, 0));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(PAINT, 0.19, 0.12, 0.03, -0.4 + i * 0.21, 0.31, s * 0.27, 0.01);
    hullLights(k, 0.55, 0.27, 0.2);
    k.on('turret', -0.02, 0.5, 0, () => { k.cyl(IRON, 0.07, 0.07, 0.02, -0.02, 0.5, 0, 10).box(PAINT_DARK, 0.16, 0.12, 0.14, -0.04, 0.52, 0, 0.02).rod(DARK, 'x', 0.02, 0.016, 0.34, 0.2, 0.59, 0, 7).box(GLASS, 0.012, 0.05, 0.05, 0.045, 0.56, 0.05, 0); });
    pennant(k, -0.46, 0.5, 0.18);
  }],
  // Griffon: six wheels, truck-like with big windscreen and side cameras.
  france: [0.5, (k) => {
    wheels(k, [-0.36, -0.06, 0.34], 0.135, 0.24, 0.11);
    shell(k, [[0.14, -0.5, 0.48, 0.2], [0.3, -0.52, 0.54, 0.26], [0.36, -0.52, 0.5, 0.26]], 0.03);
    shell(k, [[0.35, -0.52, 0.42, 0.26], [0.55, -0.5, 0.24, 0.21]], 0.03);
    k.tilt(0.34, 0.45, 0, 42, () => { for (const z of [-0.105, 0.105]) k.box(GLASS, 0.012, 0.16, 0.18, 0, -0.08, z, 0); });
    for (const s of [-1, 1]) k.box(GLASS, 0.12, 0.09, 0.012, 0.18, 0.4, s * 0.245, 0).box(PAINT_DARK, 0.4, 0.14, 0.02, -0.26, 0.38, s * 0.25, 0.01).cyl(BLACK, 0.02, 0.02, 0.14, 0.26, 0.5, s * 0.2, 6);
    k.box(TEAM, 0.44, 0.014, 0.34, -0.24, 0.548, 0, 0).box(DARK, 0.012, 0.08, 0.3, 0.54, 0.2, 0, 0);
    hullLights(k, 0.545, 0.29, 0.21);
    k.on('turret', 0.02, 0.55, 0, () => { k.cyl(IRON, 0.05, 0.05, 0.03, 0.02, 0.55, 0, 10).box(PAINT_DARK, 0.14, 0.08, 0.08, 0.02, 0.58, 0, 0.01).rod(DARK, 'x', 0.016, 0.013, 0.3, 0.22, 0.62, 0, 6).ball(IRON, 0.035, 0, 0.7, 0); });
    pennant(k, -0.46, 0.55, 0.16, 0.3);
  }],
  // Boxy tracked carrier with open gun shields, sandbags and branches.
  vietnam: [0.46, (k) => {
    tracks(k, -0.46, 0.44, 0.19, 0.13, 0.27, 5, null);
    shell(k, [[0.09, -0.44, 0.36, 0.14], [0.2, -0.46, 0.46, 0.23], [0.42, -0.46, 0.3, 0.22]], 0.012);
    k.tilt(0.4, 0.3, 0, -54, () => k.box(PAINT_LIGHT, 0.2, 0.02, 0.4, 0, 0, 0, 0));
    k.box(TEAM, 0.3, 0.014, 0.3, -0.28, 0.42, 0, 0).sacks(0.18, 0, 0.34, 90, 0.42);
    for (const s of [-1, 1]) k.box(PAINT_DARK, 0.3, 0.1, 0.02, -0.22, 0.27, s * 0.232, 0).rod(SAND, 'x', 0.035, 0.035, 0.3, -0.24, 0.41, s * 0.235, 7);
    hullLights(k, 0.45, 0.25, 0.18);
    k.on('turret', 0.02, 0.42, 0, () => k.cyl(IRON, 0.1, 0.1, 0.03, 0.02, 0.42, 0, 12).box(PAINT_LIGHT, 0.016, 0.14, 0.22, 0.12, 0.45, 0, 0).rod(DARK, 'x', 0.02, 0.015, 0.36, 0.24, 0.53, 0, 7).box(LEAFY, 0.1, 0.08, 0.06, 0.02, 0.48, 0.06, 0.01));
    for (let i = 0; i < 6; i++) k.bar(LEAFY, 0.014, [-0.4, 0.42, -0.16 + i * 0.064], [-0.46 + (i % 3) * 0.06, 0.6 - (i % 2) * 0.05, -0.22 + i * 0.09], 3);
    pennant(k, -0.12, 0.42, -0.16);
  }],
};

// ------------------------------------------------------------------------------------------- heavy tanks
const HEAVY: Record<NationId, Spec> = {
  // Long hull with an unmanned narrow turret between armoured shoulders.
  usa: [0.66, (k) => {
    tracks(k, -0.7, 0.68, 0.27, 0.2, 0.42, 7);
    shell(k, [[0.12, -0.64, 0.54, 0.22], [0.32, -0.7, 0.74, 0.32], [0.41, -0.66, 0.34, 0.3]], 0.04);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(i % 2 ? PAINT : PAINT_LIGHT, 0.2, 0.2, 0.03, -0.52 + i * 0.21, 0.13, s * 0.44, 0.008);
    k.box(TEAM, 0.2, 0.014, 0.44, 0.42, 0.38, 0, 0).vent(-0.5, 0.4, 0, 0.24, 0.44);
    hullLights(k, 0.72, 0.31, 0.25);
    k.on('turret', -0.04, 0.42, 0, () => {
      k.cyl(IRON, 0.29, 0.29, 0.03, -0.04, 0.41, 0, 20);
      block(k, PAINT, [0.44, [[0.42, 0.1], [0.34, 0.3], [-0.42, 0.32], [-0.5, 0.28]]], [0.62, [[0.2, 0.08], [0.14, 0.24], [-0.4, 0.27], [-0.48, 0.24]]]);
      k.box(TEAM, 0.12, 0.17, 0.62, -0.42, 0.45, 0, 0.015).box(TEAM, 0.24, 0.014, 0.22, -0.12, 0.618, 0, 0);
      remoteGun(k, -0.06, 0.62, 0.15);
      smoke(k, 0.12, 0.56, 0.26);
      gun(k, 0.3, 0.53, 0, 0.92, 0.055);
      pennant(k, -0.44, 0.62, 0.2, 0.4, 0.26);
    });
  }],
  // Rocket-armed giant: low wide turret with two guns and brick armour everywhere.
  russia: [0.66, (k) => {
    tracks(k, -0.68, 0.68, 0.27, 0.21, 0.44, 7);
    shell(k, [[0.12, -0.62, 0.5, 0.22], [0.3, -0.68, 0.74, 0.32], [0.38, -0.64, 0.26, 0.3]], 0.03);
    k.tilt(0.5, 0.36, 0, -13, () => { for (let i = 0; i < 6; i++) for (const x of [-0.12, 0, 0.12]) k.box(PAINT_LIGHT, 0.105, 0.035, 0.09, x, 0, -0.25 + i * 0.1, 0.01); });
    for (const s of [-1, 1]) k.rod(PAINT_DARK, 'z', 0.075, 0.075, 0.24, -0.74, 0.34, s * 0.15, 12).box(TEAM, 0.4, 0.13, 0.02, 0.36, 0.13, s * 0.45, 0);
    hullLights(k, 0.72, 0.3, 0.28);
    k.on('turret', -0.02, 0.4, 0, () => {
      k.cyl(PAINT, 0.38, 0.36, 0.1, -0.02, 0.4, 0, 24).cyl(PAINT, 0.36, 0.2, 0.12, -0.02, 0.5, 0, 24).box(TEAM, 0.2, 0.014, 0.2, -0.08, 0.615, 0, 0);
      for (let i = -4; i <= 4; i++) if (i) k.at(-0.02, 0.45, 0, i * 19, () => k.tilt(0.39, 0, 0, -24, () => k.box(PAINT_LIGHT, 0.05, 0.12, 0.11, 0, -0.03, 0, 0.012)));
      for (const z of [-0.085, 0.085]) gun(k, 0.3, 0.51, z, 0.76, 0.045);
      hatch(k, -0.12, 0.62, 0.12, 0.06);
      k.box(BLACK, 0.06, 0.08, 0.09, 0.22, 0.56, -0.2, 0.01).box(['glow', 3, 0.25, 0.1], 0.012, 0.05, 0.06, 0.252, 0.575, -0.2, 0).box(SAND, 0.14, 0.12, 0.44, -0.42, 0.44, 0, 0.02);
      pennant(k, -0.3, 0.56, -0.16, 0.42, 0.26);
    });
  }],
  // Arrow-shaped turret front, tall sensor mast, missile box on each side.
  china: [0.66, (k) => {
    tracks(k, -0.68, 0.68, 0.27, 0.2, 0.42, 6);
    shell(k, [[0.12, -0.62, 0.52, 0.22], [0.31, -0.68, 0.74, 0.31], [0.4, -0.64, 0.3, 0.29]], 0.06);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box([PAINT_LIGHT, PAINT_DARK, PAINT][i % 3], 0.24, 0.16, 0.026, -0.5 + i * 0.25, 0.15, s * 0.435, 0);
    k.box(TEAM, 0.18, 0.014, 0.4, 0.4, 0.375, 0, 0).vent(-0.5, 0.39, 0, 0.22, 0.4);
    hullLights(k, 0.72, 0.3, 0.24);
    k.on('turret', -0.04, 0.41, 0, () => {
      k.cyl(IRON, 0.3, 0.3, 0.03, -0.04, 0.4, 0, 20);
      block(k, PAINT, [0.43, [[0.5, 0.07], [0.16, 0.35], [-0.34, 0.33], [-0.46, 0.22]]], [0.54, [[0.46, 0.07], [0.14, 0.34], [-0.34, 0.32], [-0.46, 0.22]]], [0.64, [[0.16, 0.06], [0.04, 0.2], [-0.28, 0.21], [-0.38, 0.15]]]);
      k.box(TEAM, 0.2, 0.014, 0.2, -0.12, 0.638, 0, 0).cyl(IRON, 0.045, 0.04, 0.14, -0.2, 0.64, -0.1, 10).box(ICE, 0.012, 0.05, 0.05, -0.155, 0.71, -0.1, 0);
      for (const s of [-1, 1]) k.box(PAINT_DARK, 0.34, 0.14, 0.1, -0.1, 0.58, s * 0.33, 0.012).box(BLACK, 0.012, 0.11, 0.08, 0.074, 0.595, s * 0.33, 0).box(TEAM, 0.06, 0.15, 0.105, -0.2, 0.577, s * 0.33, 0);
      gun(k, 0.34, 0.52, 0, 0.9, 0.055);
      pennant(k, -0.36, 0.6, 0.14, 0.42, 0.26);
    });
  }],
  // Conqueror's heir: long flat-sided cast turret with a deep bustle and very long gun.
  uk: [0.66, (k) => {
    tracks(k, -0.72, 0.66, 0.25, 0.19, 0.4, 8);
    shell(k, [[0.12, -0.66, 0.5, 0.2], [0.3, -0.72, 0.72, 0.3], [0.38, -0.7, 0.32, 0.28]], 0.03);
    for (const s of [-1, 1]) k.box(PAINT, 1.2, 0.18, 0.03, -0.04, 0.12, s * 0.42, 0.01).box(PAINT_LIGHT, 0.5, 0.15, 0.05, 0.36, 0.14, s * 0.44, 0.015).box(SAND, 0.26, 0.09, 0.1, -0.44, 0.33, s * 0.35, 0.012);
    k.box(TEAM, 0.16, 0.014, 0.36, 0.42, 0.355, 0, 0).vent(-0.54, 0.37, 0, 0.24, 0.4);
    hullLights(k, 0.7, 0.3, 0.22);
    k.on('turret', -0.02, 0.39, 0, () => {
      k.cyl(IRON, 0.27, 0.27, 0.03, -0.02, 0.38, 0, 20);
      block(k, PAINT, [0.41, [[0.44, 0.09], [0.24, 0.24], [-0.4, 0.27], [-0.6, 0.22]]], [0.56, [[0.3, 0.07], [0.14, 0.21], [-0.42, 0.25], [-0.6, 0.21]]], [0.62, [[0.1, 0.06], [0.02, 0.15], [-0.36, 0.18], [-0.5, 0.15]]]);
      for (const s of [-1, 1]) k.box(PAINT_LIGHT, 0.46, 0.13, 0.035, -0.08, 0.43, s * 0.28, 0.012);
      k.box(TEAM, 0.18, 0.014, 0.2, -0.2, 0.618, 0, 0).box(PAINT_DARK, 0.1, 0.13, 0.44, -0.64, 0.42, 0, 0.012);
      hatch(k, -0.18, 0.62, 0.11, 0.055);
      k.box(BLACK, 0.08, 0.08, 0.09, 0, 0.61, -0.1, 0.01).box(GLASS, 0.012, 0.05, 0.06, 0.042, 0.625, -0.1, 0);
      gun(k, 0.32, 0.5, 0, 0.98, 0.048);
      k.rod(PAINT_DARK, 'x', 0.075, 0.075, 0.16, 0.8, 0.5, 0, 12);
      pennant(k, -0.54, 0.6, -0.14, 0.42, 0.26);
    });
  }],
  // Rounded pike-nose hull; oscillating turret in two parts with an autoloader behind.
  france: [0.65, (k) => {
    tracks(k, -0.66, 0.66, 0.27, 0.19, 0.42, 9);
    k.solid(PAINT, ([[0.12, 0.5, 0.2], [0.31, 0.78, 0.31], [0.4, 0.3, 0.29]] as const).map(([y, x, w]): [number, number, number][] => [[x, y, 0], [x - 0.24, y, w], [-0.66, y, w], [-0.66, y, -w], [x - 0.24, y, -w]]));
    k.box(TEAM, 0.18, 0.014, 0.4, -0.24, 0.4, 0, 0).vent(-0.52, 0.39, 0, 0.2, 0.42);
    for (const s of [-1, 1]) k.box(LAMP, 0.02, 0.04, 0.05, 0.62, 0.31, s * 0.18, 0).box(PAINT_LIGHT, 1.0, 0.07, 0.03, -0.05, 0.24, s * 0.425, 0.01);
    k.on('turret', 0.02, 0.41, 0, () => {
      k.cyl(PAINT_DARK, 0.27, 0.23, 0.1, 0.02, 0.4, 0, 22);
      k.body(PAINT, [{ x: -0.5, y0: 0.5, y1: 0.64, z0: -0.2, z1: 0.2, c: 0.05 }, { x: -0.1, y0: 0.47, y1: 0.7, z0: -0.25, z1: 0.25, c: 0.1 }, { x: 0.2, y0: 0.48, y1: 0.66, z0: -0.17, z1: 0.17, c: 0.08 }, { x: 0.42, y0: 0.52, y1: 0.61, z0: -0.07, z1: 0.07, c: 0.03 }]);
      k.dome(PAINT_LIGHT, 0.09, -0.06, 0.69, 0.1, 0.7, 14).box(TEAM, 0.16, 0.014, 0.2, -0.28, 0.672, 0, 0).box(TEAM, 0.05, 0.12, 0.42, -0.42, 0.51, 0, 0.012);
      gun(k, 0.34, 0.565, 0, 0.9, 0.05);
      k.box(IRON, 0.08, 0.1, 0.12, 1.24, 0.515, 0, 0.02);
      pennant(k, -0.44, 0.64, -0.1, 0.4, 0.26);
    });
  }],
  // Heavy breakthrough tank of the older school: domed turret, drums, logs and foliage, one short thick gun.
  vietnam: [0.64, (k) => {
    tracks(k, -0.66, 0.64, 0.27, 0.21, 0.42, 6, null);
    shell(k, [[0.12, -0.6, 0.44, 0.21], [0.24, -0.64, 0.7, 0.24], [0.37, -0.6, 0.26, 0.24]], 0.03);
    for (const s of [-1, 1]) {
      k.box(PAINT, 1.24, 0.025, 0.21, -0.01, 0.27, s * 0.33, 0);
      for (const x of [-0.42, -0.14]) k.rod(PAINT_DARK, 'x', 0.065, 0.065, 0.24, x, 0.35, s * 0.36, 10);
      k.box(TEAM, 0.2, 0.07, 0.13, 0.2, 0.28, s * 0.35, 0.012);
    }
    k.rod(col(0x6e4a2c), 'z', 0.055, 0.055, 0.6, -0.68, 0.26, 0, 9).vent(-0.44, 0.36, 0, 0.2, 0.36);
    hullLights(k, 0.6, 0.32, 0.18);
    k.on('turret', 0.02, 0.38, 0, () => {
      k.cyl(PAINT, 0.3, 0.33, 0.09, 0.02, 0.37, 0, 22).dome(PAINT, 0.33, 0.02, 0.46, 0, 0.66, 22).box(TEAM, 0.18, 0.014, 0.18, -0.06, 0.672, 0, 0).box(TEAM, 0.1, 0.07, 0.34, -0.3, 0.44, 0, 0.012);
      hatch(k, -0.04, 0.67, 0.12, 0.06);
      gun(k, 0.24, 0.5, 0, 0.64, 0.066);
      k.box(DARK, 0.1, 0.1, 0.15, 0.9, 0.45, 0, 0.02).cyl(IRON, 0.02, 0.02, 0.09, 0.08, 0.66, -0.1, 6).rod(DARK, 'x', 0.017, 0.013, 0.36, 0.2, 0.75, -0.1, 6);
      for (let j = 0; j < 9; j++) k.at(0.02, 0.5, 0, 70 + j * 27, () => k.bar(LEAFY, 0.017, [0.27, 0, 0], [0.34, 0.2 - (j % 2) * 0.05, 0.04], 3).bar(LEAFY, 0.014, [0.27, 0, 0], [0.4, 0.1, -0.05], 3));
      pennant(k, -0.24, 0.6, 0, 0.42, 0.28);
    });
  }],
};

// ------------------------------------------------------------------------------------------- howitzers (USA, UK)
const HOWITZER: Partial<Record<NationId, Spec>> = {
  // Paladin: aluminium box turret set far back, spade, travel lock.
  usa: [0.55, (k) => {
    tracks(k, -0.56, 0.52, 0.2, 0.14, 0.31, 7, null);
    shell(k, [[0.1, -0.52, 0.42, 0.16], [0.22, -0.55, 0.56, 0.29], [0.33, -0.55, 0.24, 0.28]], 0.02);
    k.box(TEAM, 0.18, 0.014, 0.4, 0.14, 0.33, 0, 0).bar(IRON, 0.014, [0.42, 0.25, 0.08], [0.52, 0.42, 0]).bar(IRON, 0.014, [0.42, 0.25, -0.08], [0.52, 0.42, 0]);
    hullLights(k, 0.5, 0.26, 0.22);
    k.on('turret', -0.24, 0.33, 0, () => {
      block(k, PAINT, [0.33, [[0.1, 0.2], [0.02, 0.27], [-0.56, 0.27]]], [0.5, [[0.1, 0.2], [0.02, 0.27], [-0.6, 0.27]]], [0.58, [[-0.02, 0.16], [-0.06, 0.22], [-0.58, 0.22]]]);
      k.box(PAINT_DARK, 0.1, 0.16, 0.48, -0.63, 0.38, 0, 0.012).box(TEAM, 0.24, 0.014, 0.24, -0.3, 0.578, 0, 0);
      hatch(k, -0.14, 0.58, 0.12);
      for (const s of [-1, 1]) k.box(SAND, 0.2, 0.08, 0.05, -0.36, 0.42, s * 0.29, 0.012);
      k.tilt(0, 0.45, 0, 12, () => k.rod(PAINT_DARK, 'x', 0.09, 0.075, 0.22, 0.14, 0, 0)).recoiling(() => k.tilt(0, 0.45, 0, 12, () => k.rod(STEEL, 'x', 0.045, 0.036, 0.84, 0.62, 0, 0).rod(DARK, 'x', 0.065, 0.065, 0.12, 1.04, 0, 0)));
      pennant(k, -0.52, 0.58, -0.16);
    });
  }],
  // AS-90: tall flat-roofed turret in the middle, heavily armoured, long 52-calibre barrel.
  uk: [0.56, (k) => {
    tracks(k, -0.58, 0.56, 0.22, 0.15, 0.33, 7);
    shell(k, [[0.11, -0.54, 0.46, 0.17], [0.28, -0.58, 0.6, 0.29], [0.34, -0.56, 0.36, 0.28]], 0.02);
    k.box(TEAM, 0.14, 0.014, 0.44, 0.34, 0.34, 0, 0);
    hullLights(k, 0.58, 0.27, 0.22);
    k.on('turret', -0.14, 0.34, 0, () => {
      block(k, PAINT, [0.34, [[0.28, 0.13], [0.16, 0.28], [-0.36, 0.3], [-0.44, 0.24]]], [0.6, [[0.12, 0.11], [0.04, 0.24], [-0.36, 0.26], [-0.42, 0.2]]]);
      k.box(TEAM, 0.12, 0.2, 0.58, -0.28, 0.37, 0, 0.012).box(PAINT_LIGHT, 0.2, 0.014, 0.3, -0.12, 0.598, 0, 0).rod(PAINT_DARK, 'z', 0.05, 0.05, 0.4, -0.48, 0.5, 0, 9);
      hatch(k, -0.1, 0.61, 0.12);
      smoke(k, 0.14, 0.5, 0.2, 3);
      k.tilt(0.12, 0.47, 0, 16, () => k.rod(PAINT_DARK, 'x', 0.1, 0.08, 0.2, 0.08, 0, 0)).recoiling(() => k.tilt(0.12, 0.47, 0, 16, () => k.rod(STEEL, 'x', 0.05, 0.04, 1.0, 0.62, 0, 0).rod(PAINT_DARK, 'x', 0.062, 0.062, 0.12, 0.7, 0, 0).rod(DARK, 'x', 0.075, 0.075, 0.14, 1.14, 0, 0)));
      pennant(k, -0.36, 0.6, -0.18);
    });
  }],
};

// ------------------------------------------------------------------------------------------- trucks
/** Cab of a heavy truck, `x` = front edge, on a frame at height `y`. */
function truckCab(k: Kit, n: NationId, x: number, y: number, w: number): void {
  const h = w / 2;
  if (n === 'usa') {
    // Flat, low and square, with a brush guard.
    shell(k, [[y, x - 0.34, x, h], [y + 0.16, x - 0.34, x, h], [y + 0.3, x - 0.34, x - 0.05, h - 0.02]], 0.01);
    k.box(GLASS, 0.014, 0.11, w * 0.42, x - 0.026, y + 0.17, w * 0.23, 0).box(GLASS, 0.014, 0.11, w * 0.42, x - 0.026, y + 0.17, -w * 0.23, 0).box(IRON, 0.04, 0.1, w * 1.06, x + 0.02, y - 0.05, 0, 0);
    for (let i = 0; i < 5; i++) k.box(IRON, 0.012, 0.16, 0.012, x + 0.04, y, -h * 0.8 + (i * h * 1.6) / 4, 0);
  } else if (n === 'russia') {
    // Two separate low cabs with the engine between them.
    for (const s of [-1, 1]) {
      k.loft(PAINT, [{ y, x0: x - 0.32, x1: x, z0: s * h * 0.68 - h * 0.34, z1: s * h * 0.68 + h * 0.34, c: 0.02 }, { y: y + 0.24, x0: x - 0.3, x1: x - 0.08, z0: s * h * 0.68 - h * 0.3, z1: s * h * 0.68 + h * 0.3, c: 0.02 }]);
      k.tilt(x - 0.045, y + 0.13, s * h * 0.68, 18, () => k.box(GLASS, 0.014, 0.09, h * 0.5, 0, 0, 0, 0));
    }
    k.box(PAINT_DARK, 0.3, 0.1, h * 0.66, x - 0.17, y, 0, 0.01).vent(x - 0.17, y + 0.1, 0, 0.2, h * 0.5);
  } else if (n === 'china') {
    // Tall upright cab with roof lights.
    shell(k, [[y, x - 0.32, x, h], [y + 0.36, x - 0.32, x - 0.03, h - 0.01]], 0.03);
    k.box(GLASS, 0.014, 0.14, w * 0.86, x - 0.012, y + 0.18, 0, 0).box(PAINT_LIGHT, 0.02, 0.07, w * 0.8, x + 0.002, y + 0.05, 0, 0);
    for (let i = 0; i < 4; i++) k.box(LAMP, 0.03, 0.025, 0.04, x - 0.06, y + 0.36, -h * 0.6 + i * h * 0.4, 0);
  } else if (n === 'uk') {
    // Sharp-edged armoured cab: small windows, sloped both ways.
    shell(k, [[y, x - 0.34, x - 0.04, h], [y + 0.12, x - 0.36, x + 0.02, h + 0.01], [y + 0.34, x - 0.32, x - 0.12, h - 0.06]], 0.02);
    k.tilt(x - 0.05, y + 0.22, 0, 32, () => { for (const s of [-1, 1]) k.box(GLASS, 0.014, 0.1, w * 0.3, 0, 0, s * w * 0.18, 0); });
  } else if (n === 'france') {
    // Rounded cab with a snorkel at the corner.
    k.loft(PAINT, [{ y, x0: x - 0.34, x1: x, z0: -h, z1: h, c: 0.06 }, { y: y + 0.2, x0: x - 0.34, x1: x, z0: -h, z1: h, c: 0.06 }, { y: y + 0.34, x0: x - 0.32, x1: x - 0.08, z0: -h + 0.03, z1: h - 0.03, c: 0.06 }]);
    k.tilt(x - 0.035, y + 0.2, 0, 26, () => k.box(GLASS, 0.014, 0.11, w * 0.7, 0, 0, 0, 0)).cyl(BLACK, 0.022, 0.022, 0.34, x - 0.3, y + 0.1, h + 0.02, 8).box(BLACK, 0.06, 0.05, 0.05, x - 0.29, y + 0.43, h + 0.02, 0.01);
  } else {
    // Bonnet in front, small cab behind it.
    shell(k, [[y, x - 0.2, x, h * 0.62], [y + 0.12, x - 0.2, x, h * 0.6], [y + 0.17, x - 0.2, x - 0.04, h * 0.42]], 0.03);
    shell(k, [[y, x - 0.42, x - 0.18, h], [y + 0.32, x - 0.42, x - 0.22, h - 0.03]], 0.03);
    for (const s of [-1, 1]) k.box(PAINT_DARK, 0.26, 0.03, h * 0.5, x - 0.1, y + 0.04, s * h * 0.8, 0.01).box(GLASS, 0.014, 0.09, h * 0.7, x - 0.194, y + 0.19, s * h * 0.42, 0);
  }
  k.box(TEAM, 0.14, 0.02, w * 0.6, x - (n === 'vietnam' ? 0.32 : 0.2), y + { usa: 0.3, russia: 0.24, china: 0.36, uk: 0.34, france: 0.34, vietnam: 0.32 }[n], 0, 0);
  for (const s of [-1, 1]) k.box(LAMP, 0.02, 0.035, 0.05, x + 0.012, y + 0.03, s * h * (n === 'vietnam' ? 0.5 : 0.72), 0);
}

const MISSILES: Record<NationId, Spec> = {
  // HIMARS: one box of six on a short truck.
  usa: [0.52, (k) => {
    wheels(k, [-0.42, -0.16, 0.36], 0.125, 0.23, 0.1);
    k.box(IRON, 1.06, 0.09, 0.34, -0.02, 0.13, 0);
    truckCab(k, 'usa', 0.56, 0.18, 0.46);
    k.box(PAINT_DARK, 0.7, 0.05, 0.44, -0.24, 0.22, 0);
    k.on('turret', -0.26, 0.27, 0, () => k.box(IRON, 0.24, 0.1, 0.3, -0.26, 0.27, 0).tilt(-0.4, 0.42, 0, 24, () => {
      k.box(PAINT, 0.78, 0.26, 0.4, 0.24, -0.1, 0, 0.01).box(TEAM, 0.08, 0.27, 0.41, 0.02, -0.105, 0, 0).box(PAINT_DARK, 0.03, 0.28, 0.42, 0.5, -0.11, 0, 0);
      for (const y of [-0.03, 0.09]) for (const z of [-0.12, 0, 0.12]) k.rod(BLACK, 'x', 0.05, 0.05, 0.012, 0.632, y, z, 12).rod(WHITE, 'x', 0.032, 0.006, 0.05, 0.65, y, z, 10);
    }));
    pennant(k, 0.24, 0.47, -0.2);
  }],
  // Iskander: long eight-wheeler, two bare ballistic missiles in an open bay.
  russia: [0.62, (k) => {
    wheels(k, [-0.5, -0.24, 0.16, 0.42], 0.14, 0.26, 0.12);
    shell(k, [[0.15, -0.66, 0.36, 0.2], [0.3, -0.68, 0.32, 0.27], [0.34, -0.68, 0.32, 0.27]], 0.03);
    truckCab(k, 'russia', 0.66, 0.2, 0.52);
    k.box(DARK, 0.86, 0.012, 0.36, -0.2, 0.342, 0, 0).box(TEAM, 0.1, 0.015, 0.54, 0.26, 0.342, 0, 0);
    k.on('turret', -0.3, 0.34, 0, () => { for (const z of [-0.12, 0.12]) k.tilt(-0.56, 0.42, z, 26, () => k.box(IRON, 0.7, 0.03, 0.1, 0.3, -0.1, 0, 0).rod(LEAFY, 'x', 0.08, 0.085, 0.62, 0.3, 0, 0, 14).rod(TEAM, 'x', 0.088, 0.088, 0.07, 0.1, 0, 0, 14).rod(WHITE, 'x', 0.085, 0.045, 0.2, 0.7, 0, 0, 14).rod(CROSS, 'x', 0.045, 0.005, 0.16, 0.88, 0, 0, 12).box(DARK, 0.1, 0.012, 0.24, 0.02, 0, 0, 0)); });
    pennant(k, 0.3, 0.34, 0.24);
  }],
  // Hypersonic glider: one missile with a flat wedge head on a very long carrier.
  china: [0.64, (k) => {
    wheels(k, [-0.54, -0.3, -0.06, 0.2, 0.46], 0.125, 0.25, 0.11);
    k.box(IRON, 1.32, 0.1, 0.36, -0.02, 0.14, 0);
    truckCab(k, 'china', 0.68, 0.2, 0.5);
    k.box(PAINT, 0.94, 0.07, 0.48, -0.2, 0.22, 0, 0.01);
    for (const s of [-1, 1]) k.box(PAINT_LIGHT, 0.24, 0.1, 0.06, 0.12, 0.28, s * 0.2, 0.01);
    k.on('turret', -0.3, 0.3, 0, () => k.tilt(-0.62, 0.42, 0, 22, () => {
      k.box(IRON, 0.9, 0.04, 0.16, 0.36, -0.15, 0, 0).rod(WHITE, 'x', 0.12, 0.12, 0.74, 0.36, 0, 0, 18).rod(TEAM, 'x', 0.123, 0.123, 0.08, 0.14, 0, 0, 18).rod(BLACK, 'x', 0.123, 0.123, 0.03, 0.56, 0, 0, 18);
      k.body(col(0x2c3136), [{ x: 0.72, y0: -0.08, y1: 0.08, z0: -0.12, z1: 0.12, c: 0.03 }, { x: 0.92, y0: -0.06, y1: 0.01, z0: -0.07, z1: 0.07, c: 0.02 }, { x: 1.1, y0: -0.05, y1: -0.035, z0: -0.01, z1: 0.01 }]);
      k.plate(CROSS, [[0.74, -0.18], [0.84, -0.09], [0.84, 0.09], [0.74, 0.18]], -0.04, 0.015);
    }));
    pennant(k, 0.32, 0.36, 0.24);
  }],
  // Tracked launcher with two heavy six-packs side by side.
  uk: [0.54, (k) => {
    tracks(k, -0.58, 0.5, 0.21, 0.15, 0.31, 6);
    shell(k, [[0.11, -0.54, 0.44, 0.17], [0.26, -0.58, 0.54, 0.28], [0.3, -0.58, 0.5, 0.28]], 0.02);
    truckCab(k, 'uk', 0.52, 0.27, 0.5);
    k.on('turret', -0.24, 0.31, 0, () => k.box(IRON, 0.3, 0.08, 0.36, -0.24, 0.3, 0).tilt(-0.44, 0.46, 0, 30, () => { for (const z of [-0.15, 0.15]) { k.box(PAINT_LIGHT, 0.68, 0.24, 0.27, 0.26, -0.1, z, 0.01).box(TEAM, 0.09, 0.25, 0.275, 0.06, -0.105, z, 0); for (const y of [-0.04, 0.08]) for (const o of [-0.08, 0, 0.08]) k.rod(BLACK, 'x', 0.034, 0.034, 0.012, 0.604, y, z + o, 10); } }));
    pennant(k, 0.14, 0.32, 0.24, 0.4);
  }],
  // Slender cruise missiles in four round tubes around a radar.
  france: [0.54, (k) => {
    wheels(k, [-0.42, -0.14, 0.38], 0.13, 0.24, 0.1);
    k.box(IRON, 1.08, 0.09, 0.34, -0.02, 0.14, 0);
    truckCab(k, 'france', 0.58, 0.19, 0.48);
    k.box(PAINT, 0.72, 0.1, 0.46, -0.24, 0.22, 0, 0.02);
    k.on('turret', -0.24, 0.32, 0, () => {
      k.cyl(IRON, 0.15, 0.13, 0.12, -0.24, 0.32, 0, 14).cyl(PAINT_LIGHT, 0.1, 0.09, 0.2, -0.24, 0.44, 0, 14).dome(WHITE, 0.09, -0.24, 0.64, 0, 1, 14);
      for (const s of [-1, 1]) k.tilt(-0.34, 0.5, s * 0.2, 18, () => { for (const y of [-0.075, 0.075]) k.rod(PAINT_LIGHT, 'x', 0.066, 0.066, 0.68, 0.14, y, 0, 14).rod(TEAM, 'x', 0.07, 0.07, 0.06, -0.06, y, 0, 14).rod(col(0x1f3f8f), 'x', 0.05, 0.008, 0.12, 0.53, y, 0, 12); });
    });
    pennant(k, 0.22, 0.52, -0.2, 0.3);
  }],
  // Old bonneted truck towing up a pair of long finned missiles on a rail.
  vietnam: [0.56, (k) => {
    wheels(k, [-0.44, -0.2, 0.42], 0.13, 0.22, 0.1);
    k.box(IRON, 1.1, 0.08, 0.3, -0.02, 0.14, 0);
    truckCab(k, 'vietnam', 0.62, 0.18, 0.46);
    k.box(PAINT_DARK, 0.72, 0.05, 0.4, -0.26, 0.21, 0);
    k.on('turret', -0.26, 0.26, 0, () => k.cyl(IRON, 0.15, 0.13, 0.1, -0.26, 0.26, 0, 14).tilt(-0.36, 0.42, 0, 32, () => {
      for (const z of [-0.14, 0.14]) {
        k.box(LEAFY, 0.84, 0.03, 0.05, 0.12, -0.08, z, 0).rod(WHITE, 'x', 0.055, 0.055, 0.8, 0.16, 0, z, 12).rod(CROSS, 'x', 0.055, 0.004, 0.2, 0.66, 0, z, 12).rod(TEAM, 'x', 0.058, 0.058, 0.08, 0.02, 0, z, 12).rod(IRON, 'x', 0.075, 0.075, 0.2, -0.32, 0, z, 12);
        for (const x of [-0.36, 0.34]) k.box(STEEL, 0.12, 0.01, 0.24, x, 0, z, 0).box(STEEL, 0.12, 0.24, 0.01, x, -0.12, z, 0);
      }
    }));
    for (let i = 0; i < 4; i++) k.bar(LEAFY, 0.014, [0.2, 0.48, -0.14 + i * 0.09], [0.15, 0.64, -0.2 + i * 0.13], 3);
    pennant(k, 0.06, 0.26, 0.19, 0.44);
  }],
};

const MCV = (n: NationId): Spec => [0.64, (k) => {
  if (n === 'usa' || n === 'china' || n === 'france') wheels(k, n === 'france' ? [-0.48, -0.14, 0.46] : [-0.56, -0.28, 0.2, 0.48], 0.15, 0.28, 0.13);
  else if (n === 'vietnam') wheels(k, [-0.52, -0.22, 0.48], 0.15, 0.27, 0.13);
  else tracks(k, -0.7, n === 'uk' ? 0.62 : 0.3, 0.25, 0.17, 0.37, n === 'uk' ? 7 : 5);
  if (n === 'russia') wheels(k, [0.5], 0.15, 0.28, 0.14);
  k.box(IRON, 1.34, 0.12, 0.42, -0.02, 0.16, 0);
  truckCab(k, n, 0.72, 0.24, 0.54);
  // What each nation carries: containers, brick-red crates, a folded hall, a masonry kit …
  if (n === 'usa') {
    for (const x of [-0.5, -0.02]) k.box(x < -0.2 ? PAINT : PAINT_LIGHT, 0.44, 0.36, 0.6, x, 0.28, 0, 0.01).box(TEAM, 0.05, 0.37, 0.61, x + 0.1, 0.277, 0, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.box(PAINT_DARK, 0.012, 0.3, 0.012, -0.68 + i * 0.1, 0.31, s * 0.302, 0);
    k.cyl(WHITE, 0.14, 0.14, 0.04, -0.5, 0.64, 0, 16).dome(WHITE, 0.13, -0.5, 0.68, 0, 0.8, 14);
  } else if (n === 'russia') {
    shell(k, [[0.27, -0.7, 0.3, 0.32], [0.5, -0.7, 0.28, 0.32], [0.64, -0.6, 0.2, 0.2]], 0.04);
    for (const x of [-0.56, -0.2, 0.16]) k.box(TEAM, 0.06, 0.24, 0.66, x, 0.28, 0, 0);
    k.cyl(LEAFY, 0.13, 0.13, 0.1, -0.24, 0.62, 0, 14).tilt(-0.24, 0.8, 0, -46, () => k.cyl(STEEL, 0.05, 0.2, 0.09, 0, 0, 0, 16).ball(AMBER, 0.02, 0, 0.15, 0));
  } else if (n === 'china') {
    k.box(PAINT, 1.02, 0.3, 0.62, -0.2, 0.28, 0, 0.02).box(CROSS, 1.04, 0.05, 0.64, -0.2, 0.54, 0, 0).loft(col(0xd1902a), [{ y: 0.59, x0: -0.76, x1: 0.36, z0: -0.38, z1: 0.38 }, { y: 0.62, x0: -0.76, x1: 0.36, z0: -0.38, z1: 0.38 }, { y: 0.78, x0: -0.6, x1: 0.2, z0: -0.03, z1: 0.03 }]).box(TEAM, 0.12, 0.31, 0.63, -0.5, 0.277, 0, 0);
    k.windows(ICE, 'x', 4, [-0.12, 0.36, 0.315], 0.14).windows(ICE, 'x', 4, [-0.12, 0.36, -0.315], 0.14);
  } else if (n === 'uk') {
    k.box(col(0x7d4a35), 0.94, 0.3, 0.6, -0.24, 0.28, 0, 0.01).box(TEAM, 0.96, 0.05, 0.62, -0.24, 0.42, 0, 0).loft(col(0x43485a), [{ y: 0.58, x0: -0.72, x1: 0.24, z0: -0.33, z1: 0.33 }, { y: 0.78, x0: -0.72, x1: 0.24, z0: -0.012, z1: 0.012 }]);
    k.windows(ICE, 'x', 4, [-0.24, 0.34, 0.304], 0.18).windows(ICE, 'x', 4, [-0.24, 0.34, -0.304], 0.18);
  } else if (n === 'france') {
    k.loft(PAINT_LIGHT, [0, 0.4, 0.75, 1].map((t) => ({ y: 0.4 + 0.3 * t, x0: -0.72, x1: 0.28, z0: -0.33 * Math.sqrt(1 - t * t * 0.97), z1: 0.33 * Math.sqrt(1 - t * t * 0.97) }))).box(PAINT_LIGHT, 1.0, 0.14, 0.66, -0.22, 0.27, 0, 0);
    for (const x of [-0.58, -0.22, 0.14]) k.loft(TEAM, [0, 0.4, 0.75, 1].map((t) => ({ y: 0.4 + 0.315 * t, x0: x - 0.03, x1: x + 0.03, z0: -0.345 * Math.sqrt(1 - t * t * 0.97), z1: 0.345 * Math.sqrt(1 - t * t * 0.97) })));
  } else {
    // Open bed: timber, bamboo bundles, tarpaulin and leaves.
    k.box(col(0x6e4a2c), 0.94, 0.04, 0.6, -0.26, 0.26, 0, 0);
    for (const s of [-1, 1]) k.box(col(0x6e4a2c), 0.94, 0.12, 0.03, -0.26, 0.3, s * 0.29, 0);
    for (let i = 0; i < 9; i++) k.rod(i % 2 ? col(0x9c9a4a) : col(0x7f8f3f), 'x', 0.04, 0.04, 0.84, -0.2, 0.34 + Math.floor(i / 5) * 0.07, -0.2 + (i % 5) * 0.08 + Math.floor(i / 5) * 0.04, 7);
    k.loft(LEAFY, [{ y: 0.46, x0: -0.74, x1: -0.1, z0: -0.31, z1: 0.31, c: 0.04 }, { y: 0.6, x0: -0.7, x1: -0.14, z0: -0.22, z1: 0.22, c: 0.04 }]).box(TEAM, 0.1, 0.05, 0.5, -0.42, 0.57, 0, 0.01);
    for (let i = 0; i < 6; i++) k.bar(LEAFY, 0.016, [-0.62 + i * 0.08, 0.6, 0], [-0.66 + i * 0.09, 0.76, (i % 2 ? 0.1 : -0.1)], 3);
  }
  // Folded crane.
  k.cyl(YELLOW, 0.06, 0.05, 0.1, 0.22, 0.3, 0.22, 8).bar(YELLOW, 0.026, [0.22, 0.4, 0.22], [0.2, 0.86, 0.22], 6).bar(YELLOW, 0.022, [0.2, 0.86, 0.22], [-0.4, 0.84, 0.22], 6);
  k.on('spin', -0.66, 0.6, -0.22, () => k.box(IRON, 0.03, 0.08, 0.2, -0.66, 0.72, -0.22, 0.01)).cyl(STEEL, 0.015, 0.015, 0.44, -0.66, 0.28, -0.22, 6);
  pennant(k, 0.26, 0.6, -0.24, 0.42, 0.28);
}];

// ------------------------------------------------------------------------------------------- aircraft
/** Single-rotor transport helicopter. */
interface Lifter {
  len: number;
  /** Half width and height of the cabin. */
  w: number;
  h: number;
  blades: number;
  r: number;
  /** Round nose glazing, one bubble, or stepped cockpit. */
  nose: 'glass' | 'round' | 'sharp';
  sponson: boolean;
  ramp: boolean;
  engines: 2 | 3;
}
const LIFTERS: Partial<Record<NationId, Lifter>> = {
  russia: { len: 0.78, w: 0.22, h: 0.2, blades: 8, r: 0.98, nose: 'round', sponson: false, ramp: true, engines: 2 },
  china: { len: 0.72, w: 0.18, h: 0.17, blades: 6, r: 0.86, nose: 'glass', sponson: true, ramp: true, engines: 3 },
  uk: { len: 0.7, w: 0.19, h: 0.18, blades: 5, r: 0.84, nose: 'sharp', sponson: true, ramp: true, engines: 3 },
  france: { len: 0.58, w: 0.2, h: 0.15, blades: 4, r: 0.76, nose: 'glass', sponson: false, ramp: false, engines: 2 },
  vietnam: { len: 0.64, w: 0.17, h: 0.17, blades: 5, r: 0.86, nose: 'round', sponson: false, ramp: false, engines: 2 },
};

function lifter(k: Kit, n: NationId, l: Lifter): void {
  const { len: L, w, h } = l;
  const f = l.nose === 'sharp' ? 0.4 : 0.65;
  k.body(PAINT, [
    { x: -L * 0.85, y0: -h * 0.3, y1: h * 0.7, z0: -w * 0.6, z1: w * 0.6, c: 0.04 },
    { x: -L * 0.45, y0: -h, y1: h * 0.85, z0: -w, z1: w, c: 0.06 },
    { x: L * 0.55, y0: -h, y1: h * 0.85, z0: -w, z1: w, c: 0.06 },
    { x: L * 0.95, y0: -h * 0.85, y1: h * 0.05, z0: -w * f, z1: w * f, c: 0.05 },
  ]);
  if (l.nose === 'round') k.ball(GLASS, w * 0.72, L * 0.72, h * 0.1, 0).ball(PAINT_DARK, w * 0.34, L * 0.98, -h * 0.55, 0);
  else if (l.nose === 'glass') k.body(GLASS, [{ x: L * 0.52, y0: 0, y1: h * 0.9, z0: -w * 0.88, z1: w * 0.88, c: 0.04 }, { x: L * 0.94, y0: -h * 0.4, y1: h * 0.12, z0: -w * 0.68, z1: w * 0.68, c: 0.04 }]).box(PAINT, L * 0.4, 0.02, 0.025, L * 0.75, h * 0.42, 0, 0);
  else k.body(GLASS, [{ x: L * 0.55, y0: h * 0.2, y1: h * 0.9, z0: -w * 0.8, z1: w * 0.8, c: 0.03 }, { x: L * 0.8, y0: h * 0.12, y1: h * 0.34, z0: -w * 0.6, z1: w * 0.6, c: 0.03 }]).body(PAINT_LIGHT, [{ x: L * 0.9, y0: -h * 0.7, y1: 0, z0: -w * 0.4, z1: w * 0.4, c: 0.03 }, { x: L * 1.1, y0: -h * 0.5, y1: -h * 0.25, z0: -w * 0.12, z1: w * 0.12, c: 0.02 }]);
  // Engines above the cabin, tail boom, fin with the tail rotor.
  k.body(PAINT_DARK, [{ x: -L * 0.4, y0: h * 0.8, y1: h * 1.25, z0: -w * 0.7, z1: w * 0.7, c: 0.04 }, { x: L * 0.4, y0: h * 0.8, y1: h * 1.2, z0: -w * 0.6, z1: w * 0.6, c: 0.04 }]);
  for (let i = 0; i < l.engines; i++) {
    const z = l.engines === 2 ? (i ? 1 : -1) * w * 0.36 : (i - 1) * w * 0.44;
    const up = l.engines === 3 && i === 1 ? 0.045 : 0;
    k.rod(IRON, 'x', 0.05, 0.045, L * 0.5, L * 0.28, h * 1.08 + up, z, 10).rod(BLACK, 'x', 0.036, 0.036, 0.012, L * 0.535, h * 1.08 + up, z, 10);
  }
  const t = L * 0.85;
  k.body(PAINT, [{ x: -t - 0.5, y0: h * 0.4, y1: h * 0.72, z0: -0.026, z1: 0.026, c: 0.01 }, { x: -t + 0.04, y0: -h * 0.1, y1: h * 0.72, z0: -w * 0.5, z1: w * 0.5, c: 0.03 }]);
  k.fin(TEAM, [[-t - 0.64, h * 0.6 + 0.3], [-t - 0.52, h * 0.6 + 0.3], [-t - 0.32, h * 0.6], [-t - 0.5, h * 0.4]], 0, 0.034).plate(PAINT, [[-t - 0.5, -0.18], [-t - 0.38, -0.18], [-t - 0.38, 0.18], [-t - 0.5, 0.18]], h * 0.55, 0.02);
  k.rod(DARK, 'z', 0.15, 0.15, 0.01, -t - 0.56, h * 0.6 + 0.24, 0.04, 12).rod(STEEL, 'z', 0.03, 0.03, 0.05, -t - 0.56, h * 0.6 + 0.24, 0.035, 8);
  if (l.ramp) k.box(DARK, 0.02, h * 0.7, w * 0.9, -L * 0.8, -h * 0.4, 0, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) k.rod(BLACK, 'z', 0.032, 0.032, 0.012, -L * 0.36 + i * L * 0.2, h * 0.2, s * w, 8);
    k.box(TEAM, 0.12, h * 1.2, 0.016, L * 0.42, -h * 0.7, s * w, 0);
    if (l.sponson) k.body(PAINT_DARK, [{ x: -L * 0.5, y0: -h, y1: -h * 0.3, z0: s * w * 1.15 - 0.05, z1: s * w * 1.15 + 0.05, c: 0.02 }, { x: L * 0.2, y0: -h, y1: -h * 0.4, z0: s * w * 1.15 - 0.05, z1: s * w * 1.15 + 0.05, c: 0.03 }]);
    else if (n === 'vietnam') { pod(k, 0, -h * 0.6, s * (w + 0.12), 0.05, 0.24); pod(k, 0, -h * 0.6, s * (w + 0.25), 0.05, 0.24); k.bar(IRON, 0.014, [0, -h * 0.2, s * w], [0, -h * 0.4, s * (w + 0.28)]); }
    else k.rod(PAINT_LIGHT, 'x', 0.05, 0.05, L * 0.6, -L * 0.1, -h * 0.75, s * (w + 0.03), 10);
    for (const x of [-L * 0.3, L * 0.6]) k.bar(IRON, 0.012, [x, -h * 0.8, s * w * 0.8], [x, -h - 0.07, s * w * 0.95], 5).rod(RUBBER, 'z', 0.048, 0.048, 0.05, x, -h - 0.07, s * w * 0.95, 10);
  }
  roundel(k, n, -t - 0.02, h * 0.71, 0, 0.05);
  rotor(k, 'rotor', 0, h * 1.25 + 0.08, 0, l.r, l.blades);
  k.ball(RED, 0.016, -t - 0.58, h * 0.6 + 0.32, 0);
}

interface Plane {
  skin?: ReturnType<typeof col>;
  body: [x: number, y0: number, y1: number, w: number][];
  glass: [x0: number, x1: number, y: number, w: number];
  wing: XZ[];
  wingY: number;
  tail: XZ[] | null;
  fin: XZ[];
  /** Fins at ±z, or one in the middle. */
  finZ?: number;
  /** Engines: position, half length, radius; `pair` puts two into one block. */
  engines: [x: number, y: number, z: number, len: number, r: number][];
  square?: boolean;
  mark: [number, number];
}
const BOMBERS: Partial<Record<NationId, Plane>> = {
  // White swan: slim, swept wings, four engines in two blocks.
  russia: {
    skin: col(0xdde2e6),
    body: [[-0.95, 0.1, 0.17, 0.03], [-0.4, 0.04, 0.22, 0.09], [0.3, 0.05, 0.22, 0.09], [0.75, 0.07, 0.18, 0.055], [1.1, 0.1, 0.13, 0.012]],
    glass: [0.6, 0.8, 0.17, 0.045],
    wing: [[0.42, 0.06], [0.05, 0.24], [-0.36, 0.98], [-0.48, 0.98], [-0.36, 0.22], [-0.42, 0.06]],
    wingY: 0.12,
    tail: [[-0.72, 0.02], [-0.92, 0.4], [-1.02, 0.4], [-0.96, 0.02]],
    fin: [[-1.08, 0.56], [-0.92, 0.56], [-0.62, 0.2], [-0.95, 0.16]],
    engines: [[-0.28, 0.06, 0.18, 0.34, 0.06], [-0.28, 0.06, 0.3, 0.34, 0.06]],
    square: true,
    mark: [-0.24, 0.66],
  },
  // Long straight-backed bomber with fat intakes at the wing roots and missiles underneath.
  china: {
    body: [[-0.95, 0.12, 0.2, 0.04], [-0.4, 0.02, 0.23, 0.11], [0.5, 0.02, 0.23, 0.11], [0.76, 0.04, 0.2, 0.09], [0.9, 0.08, 0.15, 0.04]],
    glass: [0.58, 0.78, 0.21, 0.07],
    wing: [[0.24, 0.1], [-0.24, 1.0], [-0.42, 1.0], [-0.24, 0.1]],
    wingY: 0.13,
    tail: [[-0.72, 0.02], [-0.92, 0.38], [-1.04, 0.38], [-0.94, 0.02]],
    fin: [[-1.08, 0.6], [-0.92, 0.6], [-0.66, 0.2], [-0.98, 0.17]],
    engines: [[0, 0.11, 0.17, 0.42, 0.085]],
    mark: [-0.16, 0.6],
  },
  // Great delta: the wing is the aircraft.
  uk: {
    body: [[-0.75, 0.1, 0.18, 0.05], [-0.2, 0.05, 0.22, 0.09], [0.55, 0.06, 0.2, 0.075], [0.88, 0.1, 0.14, 0.02]],
    glass: [0.52, 0.68, 0.2, 0.05],
    wing: [[0.5, 0.05], [0.18, 0.36], [-0.34, 0.98], [-0.5, 0.98], [-0.56, 0.05]],
    wingY: 0.12,
    tail: null,
    fin: [[-0.88, 0.52], [-0.7, 0.52], [-0.4, 0.2], [-0.72, 0.17]],
    engines: [[-0.36, 0.13, 0.16, 0.44, 0.05], [-0.36, 0.13, 0.27, 0.44, 0.05]],
    mark: [-0.16, 0.6],
  },
  // Needle-nosed tailless strike aircraft.
  france: {
    skin: col(0x8c97a3),
    body: [[-0.62, 0.05, 0.19, 0.12], [0.1, 0.03, 0.2, 0.12], [0.5, 0.05, 0.17, 0.06], [0.98, 0.1, 0.12, 0.008]],
    glass: [0.36, 0.62, 0.19, 0.045],
    wing: [[0.3, 0.1], [-0.46, 0.78], [-0.56, 0.78], [-0.5, 0.1]],
    wingY: 0.08,
    tail: null,
    fin: [[-0.78, 0.6], [-0.64, 0.6], [-0.2, 0.2], [-0.62, 0.17]],
    engines: [[-0.38, 0.12, 0.07, 0.3, 0.066]],
    mark: [-0.28, 0.42],
  },
  // Straight wings with a large engine under each: the first jet bomber of the country.
  vietnam: {
    body: [[-0.85, 0.12, 0.2, 0.05], [-0.35, 0.04, 0.23, 0.11], [0.4, 0.04, 0.23, 0.11], [0.72, 0.07, 0.18, 0.07]],
    glass: [0.3, 0.52, 0.23, 0.05],
    wing: [[0.14, 0.1], [0.04, 0.95], [-0.1, 0.95], [-0.24, 0.1]],
    wingY: 0.17,
    tail: [[-0.62, 0.02], [-0.84, 0.4], [-0.96, 0.4], [-0.88, 0.02]],
    fin: [[-1.0, 0.56], [-0.86, 0.56], [-0.56, 0.2], [-0.88, 0.17]],
    engines: [[0.06, 0.1, 0.4, 0.62, 0.095]],
    mark: [-0.04, 0.72],
  },
};

function bomber(k: Kit, n: NationId, p: Plane): void {
  const skin = p.skin ?? PAINT;
  k.body(skin, p.body.map(([x, y0, y1, w]) => ({ x, y0, y1, z0: -w, z1: w, c: Math.min(w, y1 - y0) * 0.4 })));
  const [g0, g1, gy, gw] = p.glass;
  k.body(GLASS, [{ x: g0, y0: gy - 0.06, y1: gy + 0.035, z0: -gw, z1: gw, c: gw * 0.4 }, { x: g1, y0: gy - 0.06, y1: gy - 0.02, z0: -gw * 0.8, z1: gw * 0.8, c: gw * 0.3 }]);
  k.box(BLACK, 0.42, 0.012, 0.12, -0.04, p.body[1][1] - 0.012, 0, 0);
  const span = Math.max(...p.wing.map((q) => q[1]));
  const tip = p.wing.filter((q) => q[1] === span).map((q) => q[0]);
  for (const s of [-1, 1]) {
    k.plate(skin, mirror(p.wing, s), p.wingY, 0.035).plate(TEAM, mirror([[Math.max(...tip) + 0.09, span - 0.12], [Math.max(...tip), span], [Math.min(...tip), span], [Math.min(...tip) + 0.03, span - 0.12]], s), p.wingY - 0.004, 0.043);
    if (p.tail) k.plate(skin, mirror(p.tail, s), 0.17, 0.024);
    if (p.finZ) cant(k, TEAM, p.fin, s * p.finZ, s * 0.2);
    for (const [x, y, z, len, r] of p.engines) {
      if (p.square) k.box(PAINT_DARK, len, r * 1.9, r * 2, x + 0.04, y - r * 0.95, s * z, 0.012).box(BLACK, 0.012, r * 1.5, r * 1.6, x + 0.04 + len / 2, y - r * 0.75, s * z, 0);
      else k.rod(PAINT_DARK, 'x', r * 0.85, r, len, x, y, s * z, 14).rod(BLACK, 'x', r * 0.8, r * 0.8, 0.012, x + len / 2, y, s * z, 12);
      k.rod(IRON, 'x', r * 0.8, r * 0.95, 0.08, x - len / 2 - 0.03, y, s * z, 12).rod(FURNACE, 'x', r * 0.7, r * 0.7, 0.012, x - len / 2 - 0.074, y, s * z, 10);
    }
    if (n === 'china') missile(k, 0.02, 0.04, s * 0.5, 0.42, 0.035);
    if (n === 'france') missile(k, -0.12, 0.02, s * 0.36, 0.3, 0.024);
    if (n === 'uk') k.box(PAINT_DARK, 0.2, 0.05, 0.14, 0.22, 0.11, s * 0.2, 0).box(BLACK, 0.012, 0.04, 0.12, 0.325, 0.115, s * 0.2, 0);
    roundel(k, n, p.mark[0], p.wingY + 0.034, s * p.mark[1], 0.06);
    k.ball(s > 0 ? GREEN : RED, 0.016, Math.max(...tip) - 0.03, p.wingY + 0.02, s * (span + 0.01));
  }
  if (!p.finZ) k.fin(TEAM, p.fin, 0, 0.034);
}

const DRONES: Record<NationId, Spec> = {
  // Reaper: bulged head, long thin wings, V-tail, pusher propeller.
  usa: [0.4, (k) => {
    k.body(PAINT_LIGHT, [{ x: -0.34, y0: 0.06, y1: 0.12, z0: -0.035, z1: 0.035, c: 0.015 }, { x: 0.12, y0: 0.04, y1: 0.13, z0: -0.045, z1: 0.045, c: 0.02 }, { x: 0.28, y0: 0.05, y1: 0.18, z0: -0.05, z1: 0.05, c: 0.025 }, { x: 0.4, y0: 0.07, y1: 0.12, z0: -0.02, z1: 0.02, c: 0.01 }]);
    k.plate(PAINT_LIGHT, [[0.08, 0], [0.02, 0.72], [-0.04, 0.72], [-0.08, 0], [-0.04, -0.72], [0.02, -0.72]], 0.1, 0.016).ball(BLACK, 0.035, 0.28, 0.035, 0);
    for (const s of [-1, 1]) { cant(k, TEAM, [[-0.36, 0.26], [-0.28, 0.26], [-0.18, 0.1], [-0.3, 0.1]], s * 0.03, s * 0.9, 0.014); k.plate(TEAM, mirror([[0.045, 0.52], [0.022, 0.72], [-0.04, 0.72], [-0.052, 0.52]], s), 0.097, 0.022); missile(k, 0, 0.05, s * 0.24, 0.16, 0.014); }
    k.bar(DARK, 0.008, [-0.37, 0.0, 0.05], [-0.37, 0.18, -0.05]);
    roundel(k, 'usa', -0.02, 0.114, 0.4, 0.03);
  }],
  // Orlan: small high-wing plane with the propeller in front.
  russia: [0.32, (k) => {
    k.body(PAINT, [{ x: -0.34, y0: 0.06, y1: 0.1, z0: -0.02, z1: 0.02, c: 0.01 }, { x: -0.06, y0: 0, y1: 0.12, z0: -0.05, z1: 0.05, c: 0.02 }, { x: 0.24, y0: 0.02, y1: 0.11, z0: -0.045, z1: 0.045, c: 0.02 }]);
    k.box(PAINT, 0.15, 0.022, 0.98, 0.02, 0.12, 0, 0.008).box(TEAM, 0.152, 0.026, 0.16, 0.02, 0.118, 0.4, 0).box(TEAM, 0.152, 0.026, 0.16, 0.02, 0.118, -0.4, 0);
    k.fin(TEAM, [[-0.4, 0.26], [-0.3, 0.26], [-0.22, 0.1], [-0.36, 0.08]], 0, 0.016).box(PAINT, 0.09, 0.014, 0.34, -0.33, 0.09, 0, 0).rod(IRON, 'x', 0.03, 0.015, 0.05, 0.265, 0.065, 0, 8).bar(DARK, 0.009, [0.29, -0.06, 0.03], [0.29, 0.19, -0.03]).ball(BLACK, 0.035, 0.06, -0.01, 0);
  }],
  // Stealthy little flying wing.
  china: [0.4, (k) => {
    for (const s of [-1, 1]) k.plate(col(0x5c6870), mirror([[0.32, 0], [-0.22, 0.62], [-0.32, 0.6], [-0.18, 0.24], [-0.28, 0]], s), 0.07, 0.026).plate(TEAM, mirror([[-0.1, 0.48], [-0.22, 0.62], [-0.32, 0.6], [-0.26, 0.45]], s), 0.067, 0.032);
    k.body(col(0x49535a), [{ x: -0.24, y0: 0.06, y1: 0.11, z0: -0.05, z1: 0.05, c: 0.015 }, { x: 0.04, y0: 0.04, y1: 0.17, z0: -0.08, z1: 0.08, c: 0.03 }, { x: 0.28, y0: 0.06, y1: 0.1, z0: -0.02, z1: 0.02, c: 0.01 }]).box(BLACK, 0.012, 0.045, 0.1, 0.085, 0.11, 0, 0).box(FURNACE, 0.012, 0.02, 0.06, -0.245, 0.075, 0, 0).ball(IRON, 0.03, 0.12, 0.03, 0);
    roundel(k, 'china', -0.1, 0.095, 0.32, 0.03);
  }],
  // Watchkeeper: slab body, straight wing, twin tail on a boom.
  uk: [0.38, (k) => {
    k.body(PAINT_LIGHT, [{ x: -0.22, y0: 0.02, y1: 0.13, z0: -0.045, z1: 0.045, c: 0.02 }, { x: 0.2, y0: 0.02, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.025 }, { x: 0.36, y0: 0.05, y1: 0.1, z0: -0.02, z1: 0.02, c: 0.01 }]).box(PAINT_LIGHT, 0.12, 0.018, 1.2, 0, 0.13, 0, 0).cyl(WHITE, 0.05, 0.05, 0.05, 0.06, -0.03, 0, 14).cyl(BLACK, 0.035, 0.03, 0.04, 0.2, -0.02, 0, 10);
    for (const s of [-1, 1]) k.rod(PAINT, 'x', 0.012, 0.012, 0.42, -0.22, 0.12, s * 0.15, 6).fin(TEAM, [[-0.48, 0.28], [-0.4, 0.28], [-0.34, 0.1], [-0.44, 0.1]], s * 0.15, 0.014).box(TEAM, 0.122, 0.022, 0.14, 0, 0.128, s * 0.5, 0);
    k.box(PAINT, 0.08, 0.012, 0.32, -0.42, 0.14, 0, 0).bar(DARK, 0.008, [-0.25, 0.0, 0.07], [-0.25, 0.16, -0.07]);
    roundel(k, 'uk', 0, 0.147, 0.34, 0.03);
  }],
  // Glider-like patroller with drooping tail and wing tip fins.
  france: [0.4, (k) => {
    k.body(WHITE, [{ x: -0.42, y0: 0.09, y1: 0.12, z0: -0.015, z1: 0.015 }, { x: -0.08, y0: 0.02, y1: 0.15, z0: -0.055, z1: 0.055, c: 0.025 }, { x: 0.22, y0: 0.02, y1: 0.14, z0: -0.05, z1: 0.05, c: 0.025 }, { x: 0.36, y0: 0.06, y1: 0.09, z0: -0.015, z1: 0.015 }]);
    for (const s of [-1, 1]) k.solid(WHITE, [0, 0.016].map((o) => [[0.06, 0.13 + o, 0], [0.03, 0.19 + o, s * 0.7], [-0.04, 0.19 + o, s * 0.7], [-0.08, 0.13 + o, 0]] as [number, number, number][])).fin(TEAM, [[-0.06, 0.29], [-0.02, 0.29], [0.03, 0.18], [-0.04, 0.18]], s * 0.7, 0.012).rod(PAINT_DARK, 'x', 0.026, 0.026, 0.16, 0, 0.09, s * 0.2, 8);
    k.fin(TEAM, [[-0.52, 0.32], [-0.44, 0.32], [-0.32, 0.11], [-0.42, 0.09]], 0, 0.016).box(WHITE, 0.08, 0.012, 0.3, -0.47, 0.31, 0, 0).ball(BLACK, 0.04, 0.16, 0.0, 0).bar(DARK, 0.008, [0.37, -0.03, 0.03], [0.37, 0.18, -0.03]);
    roundel(k, 'france', 0, 0.185, 0.45, 0.03);
  }],
  // Six-rotor scout with a camera on a gimbal.
  vietnam: [0.32, (k) => {
    k.cyl(PAINT_DARK, 0.1, 0.09, 0.06, 0, 0.06, 0, 6).dome(TEAM, 0.08, 0, 0.12, 0, 0.6, 10).ball(IRON, 0.045, 0.08, 0.02, 0).ball(['glow', 0.3, 1.6, 2.4], 0.022, 0.12, 0.015, 0);
    for (let i = 0; i < 6; i++) k.at(0, 0, 0, i * 60 + 30, () => k.bar(IRON, 0.012, [0.08, 0.09, 0], [0.3, 0.1, 0], 5).cyl(i % 2 ? TEAM : DARK, 0.025, 0.025, 0.05, 0.3, 0.09, 0, 8).cyl(DARK, 0.11, 0.11, 0.006, 0.3, 0.15, 0, 12).box(YELLOW, 0.22, 0.008, 0.018, 0.3, 0.153, 0, 0));
    for (const s of [-1, 1]) k.bar(IRON, 0.008, [0, 0.06, s * 0.05], [0, -0.06, s * 0.13], 4).box(IRON, 0.22, 0.01, 0.012, 0, -0.065, s * 0.13, 0);
    k.antenna(-0.06, 0.12, 0, 0.12);
  }],
};

const KAMIKAZE: Record<NationId, Spec> = {
  // Tube-launched: slim body, two pairs of folding wings.
  usa: [0.32, (k) => {
    k.rod(PAINT_LIGHT, 'x', 0.045, 0.045, 0.6, 0, 0.08, 0, 10).rod(BLACK, 'x', 0.045, 0.02, 0.07, 0.33, 0.08, 0, 10).rod(TEAM, 'x', 0.047, 0.047, 0.07, 0.2, 0.08, 0, 10);
    for (const [x, y] of [[0.12, 0.11], [-0.2, 0.05]]) k.box(PAINT, 0.09, 0.012, 0.66, x, y, 0, 0).box(TEAM, 0.092, 0.016, 0.1, x, y - 0.002, 0.28, 0).box(TEAM, 0.092, 0.016, 0.1, x, y - 0.002, -0.28, 0);
    for (const s of [-1, 1]) k.fin(PAINT, [[-0.3, 0.2], [-0.24, 0.2], [-0.2, 0.09], [-0.3, 0.09]], s * 0.04, 0.01);
    k.bar(DARK, 0.007, [-0.32, 0.0, 0.05], [-0.32, 0.16, -0.05]);
  }],
  // Big delta with a noisy pusher engine.
  russia: [0.36, (k) => {
    k.body(col(0x2b2e30), [{ x: -0.32, y0: 0.03, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.02 }, { x: 0.16, y0: 0.02, y1: 0.13, z0: -0.055, z1: 0.055, c: 0.025 }, { x: 0.42, y0: 0.05, y1: 0.09, z0: -0.015, z1: 0.015 }]).plate(col(0x34383a), [[0.3, 0], [-0.22, -0.44], [-0.34, -0.44], [-0.34, 0.44], [-0.22, 0.44]], 0.055, 0.03);
    for (const s of [-1, 1]) k.fin(TEAM, [[-0.38, 0.19], [-0.28, 0.19], [-0.2, -0.04], [-0.36, -0.04]], s * 0.44, 0.018).plate(TEAM, mirror([[-0.24, 0.24], [-0.04, 0.24], [-0.2, 0.39], [-0.24, 0.39]], s), 0.052, 0.036);
    k.rod(IRON, 'x', 0.05, 0.05, 0.1, -0.37, 0.08, 0, 10).bar(DARK, 0.009, [-0.43, -0.03, 0.05], [-0.43, 0.19, -0.05]);
  }],
  // X-wing munition.
  china: [0.32, (k) => {
    k.rod(WHITE, 'x', 0.05, 0.05, 0.52, -0.02, 0.08, 0, 12).rod(CROSS, 'x', 0.05, 0.008, 0.16, 0.32, 0.08, 0, 12).rod(TEAM, 'x', 0.052, 0.052, 0.08, 0.1, 0.08, 0, 12);
    for (const x of [0.02, -0.22]) for (const a of [-1, 1]) for (const s of [-1, 1]) k.solid(PAINT_LIGHT, [0, 0.012].map((o) => [[x + 0.07, 0.08 + o, s * 0.03], [x - 0.05, 0.08 + a * 0.13 + o, s * 0.28], [x - 0.1, 0.08 + a * 0.13 + o, s * 0.28], [x - 0.06, 0.08 + o, s * 0.03]] as [number, number, number][]));
    k.rod(FURNACE, 'x', 0.03, 0.03, 0.012, -0.286, 0.08, 0, 8);
  }],
  // Slender missile with a straight pop-out wing and air intake.
  uk: [0.32, (k) => {
    k.body(PAINT, [{ x: -0.32, y0: 0.03, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.01 }, { x: 0.22, y0: 0.03, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.01 }, { x: 0.38, y0: 0.06, y1: 0.09, z0: -0.015, z1: 0.015 }]).box(TEAM, 0.1, 0.108, 0.106, 0.08, 0.026, 0, 0).plate(PAINT_LIGHT, [[0.06, 0], [-0.08, 0.46], [-0.13, 0.46], [-0.05, 0], [-0.13, -0.46], [-0.08, -0.46]], 0.13, 0.014).box(BLACK, 0.08, 0.04, 0.06, -0.12, -0.005, 0, 0);
    for (const s of [-1, 1]) k.plate(TEAM, mirror([[-0.24, 0.04], [-0.3, 0.18], [-0.35, 0.18], [-0.32, 0.04]], s), 0.08, 0.012);
    k.fin(TEAM, [[-0.36, 0.26], [-0.3, 0.26], [-0.22, 0.12], [-0.32, 0.12]], 0, 0.014);
  }],
  // Canard-delta with a ducted fan.
  france: [0.34, (k) => {
    k.body(PAINT_LIGHT, [{ x: -0.2, y0: 0.03, y1: 0.13, z0: -0.05, z1: 0.05, c: 0.025 }, { x: 0.2, y0: 0.03, y1: 0.12, z0: -0.045, z1: 0.045, c: 0.025 }, { x: 0.38, y0: 0.06, y1: 0.09, z0: -0.012, z1: 0.012 }]).plate(PAINT_LIGHT, [[0.0, 0], [-0.24, 0.4], [-0.32, 0.4], [-0.24, 0], [-0.32, -0.4], [-0.24, -0.4]], 0.07, 0.02).plate(TEAM, [[0.3, 0], [0.18, 0.18], [0.13, 0.18], [0.16, 0], [0.13, -0.18], [0.18, -0.18]], 0.1, 0.014);
    k.rod(TEAM, 'x', 0.11, 0.1, 0.08, -0.28, 0.08, 0, 16).rod(DARK, 'x', 0.09, 0.09, 0.086, -0.28, 0.08, 0, 14);
  }],
  // First-person drone: four props and a rocket warhead strapped under it.
  vietnam: [0.28, (k) => {
    k.box(DARK, 0.2, 0.03, 0.09, 0, 0.09, 0, 0.008).box(LEAFY, 0.14, 0.05, 0.08, -0.01, 0.12, 0, 0.012).box(TEAM, 0.04, 0.055, 0.085, 0, 0.118, 0, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar(DARK, 0.014, [x * 0.05, 0.1, z * 0.03], [x * 0.17, 0.1, z * 0.17], 5).cyl(TEAM, 0.022, 0.022, 0.04, x * 0.17, 0.09, z * 0.17, 8).cyl(DARK, 0.1, 0.1, 0.006, x * 0.17, 0.14, z * 0.17, 12).box(CROSS, 0.2, 0.008, 0.016, x * 0.17, 0.143, z * 0.17, 0);
    k.rod(LEAFY, 'x', 0.045, 0.045, 0.16, 0.06, 0.03, 0, 10).rod(BRASS, 'x', 0.045, 0.006, 0.14, 0.21, 0.03, 0, 10).rod(IRON, 'x', 0.02, 0.02, 0.2, -0.12, 0.03, 0, 8).box(BLACK, 0.03, 0.04, 0.04, 0.11, 0.1, 0, 0.006);
  }],
};

// ------------------------------------------------------------------------------------------- ships
const box = (k: Kit, x0: number, x1: number, w: number, y: number, h: number, lean = 0.03, mat = PAINT) =>
  k.loft(mat, [{ y, x0, x1, z0: -w, z1: w, c: 0.03 }, { y: y + h, x0: x0 + lean, x1: x1 - lean * 1.5, z0: -w + lean * 0.5, z1: w - lean * 0.5, c: 0.03 }]);
const cells = (k: Kit, x: number, y: number, rows: number, cols: number, mat = DARK) => {
  k.box(IRON, rows * 0.075 + 0.04, 0.03, cols * 0.075 + 0.04, x, y, 0, 0.006);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) k.box((i + j) % 3 ? mat : STEEL, 0.058, 0.01, 0.058, x + (i - (rows - 1) / 2) * 0.075, y + 0.028, (j - (cols - 1) / 2) * 0.075, 0);
};
const pad = (k: Kit, x: number, y: number) => k.cyl(DARK, 0.17, 0.17, 0.012, x, y, 0, 18).hoop(WHITE, 0.13, 0.008, x, y + 0.013, 0).box(WHITE, 0.12, 0.006, 0.022, x, y + 0.012, 0, 0);
const spinBar = (k: Kit, x: number, y: number, w: number) => k.on('spin', x, y, 0, () => k.box(IRON, 0.035, 0.07, w, x, y, 0, 0.01)).cyl(STEEL, 0.018, 0.018, 0.05, x, y - 0.05, 0, 6);

const DESTROYER: Record<NationId, Spec> = {
  // Raked mast, two funnels, radar plates on a faceted bridge.
  usa: [0.98, (k) => {
    hull(k, -1.2, 1.28, 0.28, 0.17, 0.8);
    k.on('turret', 0.72, 0.18, 0, () => turret(k, 0.72, 0.18, 0, 0.95, 1));
    cells(k, 0.44, 0.18, 2, 4);
    box(k, -0.06, 0.32, 0.23, 0.18, 0.24, 0.05);
    for (const s of [-1, 1]) k.at(0.24, 0.24, s * 0.16, -s * 45, () => k.cyl(PAINT_LIGHT, 0.075, 0.075, 0.02, 0.05, 0, 0, 8).box(DARK, 0.012, 0.13, 0.13, 0.07, 0, 0, 0));
    box(k, 0, 0.24, 0.17, 0.42, 0.11, 0.03, PAINT_LIGHT);
    k.box(GLASS, 0.02, 0.045, 0.26, 0.225, 0.46, 0, 0).box(TEAM, 0.18, 0.02, 0.28, 0.1, 0.53, 0, 0);
    k.bar(STEEL, 0.02, [0.08, 0.54, 0], [-0.12, 0.98, 0]).bar(STEEL, 0.012, [-0.1, 0.54, 0.07], [-0.08, 0.86, 0]).bar(STEEL, 0.012, [-0.1, 0.54, -0.07], [-0.08, 0.86, 0]).box(STEEL, 0.02, 0.014, 0.36, -0.04, 0.8, 0, 0);
    for (const x of [-0.2, -0.56]) { box(k, x - 0.12, x + 0.12, 0.13, 0.18, 0.3, 0.04); k.box(TEAM, 0.17, 0.05, 0.225, x, 0.4, 0, 0).box(BLACK, 0.12, 0.012, 0.14, x - 0.01, 0.48, 0, 0); }
    pad(k, -0.98, 0.18);
    pennant(k, -1.16, 0.18, 0, 0.36, 0.3);
  }],
  // Cruiser with rows of huge angled tubes along both sides.
  russia: [1.0, (k) => {
    hull(k, -1.22, 1.3, 0.3, 0.18, 0.75);
    k.on('turret', 0.74, 0.19, 0, () => turret(k, 0.74, 0.19, 0, 1.15, 2));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.tilt(-0.24 + i * 0.2, 0.28, s * 0.235, 14, () => k.rod(LEAFY, 'x', 0.052, 0.052, 0.3, 0, 0, 0, 12).rod(CROSS, 'x', 0.053, 0.03, 0.03, 0.165, 0, 0, 12).rod(TEAM, 'x', 0.055, 0.055, 0.04, -0.08, 0, 0, 12));
    box(k, -0.16, 0.36, 0.15, 0.19, 0.28, 0.04);
    box(k, 0.04, 0.32, 0.14, 0.47, 0.12, 0.03, PAINT_LIGHT);
    k.box(GLASS, 0.02, 0.045, 0.22, 0.3, 0.52, 0, 0).box(TEAM, 0.2, 0.02, 0.24, 0.15, 0.59, 0, 0);
    k.wedge(PAINT, 0.2, 0.2, 0.08, 0.08, 0.5, 0.0, 0.46, 0);
    spinBar(k, 0, 1.04, 0.34);
    box(k, -0.62, -0.34, 0.14, 0.19, 0.32, 0.04);
    k.box(TEAM, 0.2, 0.06, 0.24, -0.48, 0.42, 0, 0).box(BLACK, 0.14, 0.012, 0.16, -0.48, 0.51, 0, 0).ball(WHITE, 0.09, -0.76, 0.3, 0).cyl(IRON, 0.07, 0.06, 0.06, -0.76, 0.18, 0, 10);
    pad(k, -1.02, 0.19);
    pennant(k, -1.18, 0.19, 0, 0.38, 0.3);
  }],
  // Smooth, big and clean: one integrated pyramid mast, 112 cells.
  china: [1.02, (k) => {
    hull(k, -1.24, 1.32, 0.3, 0.19, 0.7);
    k.on('turret', 0.84, 0.2, 0, () => turret(k, 0.84, 0.2, 0, 1, 1));
    cells(k, 0.52, 0.2, 4, 4, CROSS);
    box(k, -0.2, 0.34, 0.27, 0.2, 0.24, 0.06);
    box(k, -0.06, 0.26, 0.2, 0.44, 0.13, 0.03, PAINT_LIGHT);
    k.box(GLASS, 0.02, 0.05, 0.3, 0.245, 0.49, 0, 0).box(TEAM, 0.24, 0.02, 0.34, 0.1, 0.57, 0, 0).wedge(PAINT, 0.24, 0.24, 0.09, 0.09, 0.42, 0.06, 0.57, 0, 0, 0);
    for (const a of [45, 135, 225, 315]) k.at(0.06, 0.62, 0, a, () => k.box(DARK, 0.012, 0.13, 0.12, 0.105, 0, 0, 0));
    k.ball(RED, 0.018, 0.06, 1.02, 0);
    box(k, -0.66, -0.36, 0.17, 0.2, 0.25, 0.05);
    k.box(TEAM, 0.2, 0.05, 0.3, -0.51, 0.38, 0, 0).box(BLACK, 0.14, 0.012, 0.2, -0.51, 0.45, 0, 0);
    pad(k, -1.0, 0.2);
    pennant(k, -1.2, 0.2, 0, 0.38, 0.3);
  }],
  // Daring: a very tall mast carrying a white radar ball.
  uk: [0.98, (k) => {
    hull(k, -1.2, 1.26, 0.28, 0.18, 0.75);
    k.on('turret', 0.74, 0.19, 0, () => turret(k, 0.74, 0.19, 0, 0.95, 1));
    cells(k, 0.46, 0.19, 2, 4);
    box(k, -0.1, 0.32, 0.25, 0.19, 0.26, 0.05);
    k.box(GLASS, 0.02, 0.05, 0.3, 0.29, 0.38, 0, 0).wedge(PAINT, 0.26, 0.26, 0.13, 0.13, 0.56, 0.12, 0.45, 0, 0, 0).box(TEAM, 0.23, 0.05, 0.23, 0.12, 0.6, 0, 0).ball(WHITE, 0.13, 0.12, 1.1, 0);
    box(k, -0.42, -0.2, 0.15, 0.19, 0.3, 0.04);
    k.box(TEAM, 0.16, 0.05, 0.26, -0.31, 0.41, 0, 0).box(BLACK, 0.1, 0.012, 0.16, -0.31, 0.49, 0, 0).wedge(PAINT, 0.14, 0.14, 0.09, 0.09, 0.34, -0.56, 0.19, 0, 0, 0);
    k.on('spin', -0.56, 0.58, 0, () => k.box(BLACK, 0.06, 0.12, 0.42, -0.56, 0.55, 0, 0.01));
    pad(k, -0.96, 0.19);
    pennant(k, -1.16, 0.19, 0, 0.36, 0.3);
  }],
  // Inverted bow, flat sides, one slab tower with radar faces.
  france: [0.96, (k) => {
    k.solid(TEAM_DARK, ([[-0.16, 1.24, 0.17], [0.03, 1.2, 0.27]] as const).map(([y, x, w]): [number, number, number][] => [[x, y, 0], [x - 0.6, y, w], [-1.14, y, w * 0.9], [-1.14, y, -w * 0.9], [x - 0.6, y, -w]]));
    k.solid(PAINT, ([[0.03, 1.2, 0.27], [0.2, 1.0, 0.27]] as const).map(([y, x, w]): [number, number, number][] => [[x, y, 0], [x - 0.6, y, w], [-1.14, y, w * 0.9], [-1.14, y, -w * 0.9], [x - 0.6, y, -w]]));
    k.box(TEAM, 1.4, 0.03, 0.532, -0.4, 0.13, 0, 0);
    k.on('turret', 0.6, 0.21, 0, () => turret(k, 0.6, 0.21, 0, 0.9, 1));
    cells(k, 0.36, 0.2, 2, 4);
    box(k, -0.5, 0.26, 0.25, 0.2, 0.22, 0.05);
    k.box(GLASS, 0.02, 0.05, 0.36, 0.215, 0.33, 0, 0).wedge(PAINT_LIGHT, 0.26, 0.26, 0.16, 0.16, 0.42, 0.02, 0.42, 0, 0, 0).box(TEAM, 0.22, 0.03, 0.22, 0.02, 0.6, 0, 0).box(PAINT_LIGHT, 0.2, 0.1, 0.2, 0.02, 0.84, 0, 0.02);
    for (const a of [0, 90, 180, 270]) k.at(0.02, 0.64, 0, a, () => k.box(DARK, 0.012, 0.14, 0.12, 0.105, 0, 0, 0));
    k.box(IRON, 0.2, 0.12, 0.26, -0.36, 0.42, 0, 0.02).box(BLACK, 0.12, 0.012, 0.16, -0.36, 0.54, 0, 0);
    pad(k, -0.88, 0.2);
    pennant(k, -1.1, 0.2, 0, 0.36, 0.3);
  }],
  // Compact missile frigate: quad launchers amidships, lattice mast.
  vietnam: [0.88, (k) => {
    hull(k, -1.02, 1.1, 0.25, 0.16, 0.62);
    k.on('turret', 0.56, 0.17, 0, () => turret(k, 0.56, 0.17, 0, 0.95, 1));
    box(k, -0.04, 0.32, 0.2, 0.17, 0.22, 0.05);
    k.box(GLASS, 0.02, 0.045, 0.24, 0.28, 0.33, 0, 0).box(TEAM, 0.2, 0.02, 0.28, 0.12, 0.39, 0, 0);
    for (const [x, z] of [[-0.02, -0.07], [-0.02, 0.07], [0.12, -0.07], [0.12, 0.07]]) k.bar(STEEL, 0.012, [x, 0.4, z], [0.05, 0.84, 0], 5);
    for (const y of [0.52, 0.66]) k.box(STEEL, 0.1, 0.012, 0.1, 0.05, y, 0, 0);
    spinBar(k, 0.05, 0.88, 0.28);
    for (const s of [-1, 1]) for (const x of [-0.16, -0.4]) k.at(x, 0.2, s * 0.14, -s * 60, () => k.tilt(0, 0.05, 0, 16, () => { for (const y of [0, 0.075]) for (const z of [-0.04, 0.04]) k.rod(LEAFY, 'x', 0.036, 0.036, 0.26, 0, y, z, 10).rod(CROSS, 'x', 0.03, 0.01, 0.025, 0.14, y, z, 8); }));
    box(k, -0.4, -0.18, 0.09, 0.17, 0.28, 0.03);
    k.box(TEAM, 0.14, 0.05, 0.16, -0.29, 0.38, 0, 0).box(BLACK, 0.1, 0.012, 0.1, -0.29, 0.45, 0, 0);
    pad(k, -0.8, 0.17);
    pennant(k, -0.98, 0.17, 0, 0.4, 0.32);
  }],
};

const PATROL: Record<NationId, Spec> = {
  usa: [0.6, (k) => {
    // Angular stealthy craft.
    hull(k, -0.58, 0.68, 0.18, 0.12, 0.6);
    block(k, PAINT_LIGHT, [0.12, [[0.22, 0.05], [0.02, 0.15], [-0.4, 0.15]]], [0.3, [[-0.02, 0.03], [-0.08, 0.09], [-0.34, 0.1]]]);
    k.tilt(0.07, 0.24, 0, 54, () => k.box(GLASS, 0.012, 0.08, 0.14, 0, -0.04, 0, 0)).box(TEAM, 0.16, 0.014, 0.14, -0.2, 0.3, 0, 0);
    k.on('turret', 0.34, 0.13, 0, () => { k.cyl(IRON, 0.06, 0.06, 0.02, 0.34, 0.13, 0, 10); remoteGun(k, 0.34, 0.14, 0); k.rod(DARK, 'x', 0.018, 0.015, 0.3, 0.5, 0.21, 0, 6); });
    spinBar(k, -0.24, 0.38, 0.14);
    pennant(k, -0.5, 0.13, 0, 0.3, 0.22);
  }],
  russia: [0.6, (k) => {
    // Missile boat: two fat tubes each side behind a gun ball.
    hull(k, -0.6, 0.64, 0.21, 0.13, 0.42);
    k.on('turret', 0.3, 0.14, 0, () => k.cyl(IRON, 0.08, 0.08, 0.02, 0.3, 0.14, 0, 12).dome(PAINT_LIGHT, 0.08, 0.3, 0.16, 0, 1, 12).rod(STEEL, 'x', 0.014, 0.012, 0.24, 0.46, 0.2, 0.02, 6).rod(STEEL, 'x', 0.014, 0.012, 0.24, 0.46, 0.2, -0.02, 6));
    box(k, -0.16, 0.16, 0.11, 0.14, 0.17, 0.03);
    k.box(GLASS, 0.02, 0.04, 0.16, 0.13, 0.24, 0, 0).box(TEAM, 0.16, 0.014, 0.14, 0, 0.31, 0, 0);
    for (const s of [-1, 1]) for (const x of [-0.42, -0.12]) k.tilt(x, 0.2, s * 0.16, 14, () => k.rod(LEAFY, 'x', 0.05, 0.05, 0.27, 0, 0, 0, 12).rod(CROSS, 'x', 0.045, 0.02, 0.03, 0.15, 0, 0, 10));
    k.ball(WHITE, 0.05, -0.08, 0.42, 0).cyl(STEEL, 0.03, 0.02, 0.09, -0.08, 0.31, 0, 8);
    pennant(k, -0.54, 0.14, 0, 0.32, 0.22);
  }],
  china: [0.6, (k) => {
    // Catamaran missile boat with a dazzle-shaped cabin.
    for (const s of [-1, 1]) k.loft(TEAM_DARK, [{ y: -0.12, x0: -0.54, x1: 0.44, z0: s * 0.17 - 0.03, z1: s * 0.17 + 0.03 }, { y: 0.06, x0: -0.58, x1: 0.62, z0: s * 0.17 - 0.06, z1: s * 0.17 + 0.06, c: 0.03 }]);
    block(k, PAINT, [0.05, [[0.5, 0.1], [0.3, 0.24], [-0.58, 0.24]]], [0.13, [[0.52, 0.1], [0.32, 0.25], [-0.58, 0.25]]]);
    box(k, -0.4, 0.2, 0.18, 0.13, 0.16, 0.05);
    k.box(GLASS, 0.02, 0.05, 0.24, 0.16, 0.2, 0, 0).box(TEAM, 0.2, 0.014, 0.24, -0.02, 0.29, 0, 0);
    for (const s of [-1, 1]) k.box(PAINT_LIGHT, 0.26, 0.1, 0.13, -0.34, 0.27, s * 0.1, 0.012).box(BLACK, 0.012, 0.07, 0.1, -0.208, 0.285, s * 0.1, 0);
    k.on('turret', 0.34, 0.13, 0, () => k.cyl(IRON, 0.05, 0.05, 0.05, 0.34, 0.13, 0, 10).box(PAINT_LIGHT, 0.1, 0.07, 0.09, 0.33, 0.17, 0, 0.012).rod(DARK, 'x', 0.02, 0.018, 0.24, 0.48, 0.2, 0, 8));
    k.wedge(PAINT, 0.1, 0.1, 0.03, 0.03, 0.2, -0.06, 0.29, 0, 0, 0);
    spinBar(k, -0.06, 0.54, 0.16);
    pennant(k, -0.54, 0.14, 0.14, 0.3, 0.22);
  }],
  uk: [0.58, (k) => {
    // River patrol boat: high bow, tall white-topped bridge.
    hull(k, -0.56, 0.64, 0.19, 0.15, 0.46);
    k.on('turret', 0.28, 0.16, 0, () => turret(k, 0.28, 0.16, 0, 0.62, 1));
    box(k, -0.26, 0.12, 0.14, 0.16, 0.13, 0.02);
    box(k, -0.14, 0.09, 0.12, 0.29, 0.1, 0.02, WHITE);
    k.box(GLASS, 0.02, 0.05, 0.19, 0.07, 0.32, 0, 0).box(TEAM, 0.14, 0.014, 0.18, -0.03, 0.39, 0, 0).cyl(BRASS, 0.05, 0.045, 0.14, -0.24, 0.29, 0, 10).cyl(BLACK, 0.045, 0.045, 0.02, -0.24, 0.43, 0, 10).bar(STEEL, 0.012, [-0.08, 0.4, 0], [-0.1, 0.62, 0]);
    spinBar(k, -0.1, 0.66, 0.16);
    for (const s of [-1, 1]) raft(k, -0.38, 0.2, s * 0.13);
    pennant(k, -0.52, 0.16, 0, 0.32, 0.22);
  }],
  france: [0.58, (k) => {
    // Sleek interceptor with a reversed bow and long glazed bridge.
    k.solid(TEAM_DARK, ([[-0.13, 0.68, 0.1], [0.02, 0.64, 0.19]] as const).map(([y, x, w]): [number, number, number][] => [[x, y, 0], [x - 0.38, y, w], [-0.56, y, w], [-0.56, y, -w], [x - 0.38, y, -w]])).solid(PAINT, ([[0.02, 0.64, 0.19], [0.13, 0.52, 0.19]] as const).map(([y, x, w]): [number, number, number][] => [[x, y, 0], [x - 0.38, y, w], [-0.56, y, w], [-0.56, y, -w], [x - 0.38, y, -w]]));
    k.box(TEAM, 0.8, 0.02, 0.384, -0.16, 0.08, 0, 0);
    box(k, -0.34, 0.14, 0.14, 0.13, 0.15, 0.05, PAINT_LIGHT);
    for (const s of [-1, 1]) k.box(GLASS, 0.32, 0.045, 0.012, -0.1, 0.21, s * 0.128, 0);
    k.box(GLASS, 0.02, 0.05, 0.2, 0.085, 0.2, 0, 0).box(TEAM, 0.2, 0.014, 0.18, -0.12, 0.28, 0, 0);
    k.on('turret', 0.3, 0.13, 0, () => k.cyl(IRON, 0.05, 0.05, 0.05, 0.3, 0.13, 0, 10).rod(DARK, 'x', 0.02, 0.016, 0.28, 0.44, 0.2, 0, 7).box(PAINT, 0.1, 0.06, 0.08, 0.29, 0.17, 0, 0.012));
    k.cyl(PAINT, 0.03, 0.02, 0.14, -0.2, 0.28, 0, 8).ball(WHITE, 0.045, -0.2, 0.46, 0);
    pennant(k, -0.5, 0.14, 0, 0.3, 0.22);
  }],
  vietnam: [0.54, (k) => {
    // Torpedo boat: open bridge, tubes at the sides, gun fore and aft.
    hull(k, -0.52, 0.58, 0.18, 0.11, 0.4);
    k.on('turret', 0.24, 0.12, 0, () => k.cyl(IRON, 0.07, 0.07, 0.04, 0.24, 0.12, 0, 12).box(PAINT_LIGHT, 0.014, 0.12, 0.16, 0.28, 0.16, 0, 0).rod(DARK, 'x', 0.015, 0.012, 0.28, 0.4, 0.22, 0.03, 6).rod(DARK, 'x', 0.015, 0.012, 0.28, 0.4, 0.22, -0.03, 6));
    box(k, -0.18, 0.08, 0.1, 0.12, 0.12, 0.02);
    k.box(GLASS, 0.014, 0.05, 0.16, 0.06, 0.24, 0, 0).box(TEAM, 0.16, 0.014, 0.16, -0.06, 0.24, 0, 0);
    for (const s of [-1, 1]) k.rod(IRON, 'x', 0.036, 0.036, 0.44, 0.02, 0.17, s * 0.14, 10).rod(CROSS, 'x', 0.034, 0.014, 0.05, 0.265, 0.17, s * 0.14, 10);
    k.cyl(IRON, 0.06, 0.06, 0.04, -0.36, 0.12, 0, 12).rod(DARK, 'x', 0.014, 0.012, 0.24, -0.46, 0.2, 0, 6).bar(STEEL, 0.012, [-0.12, 0.24, 0], [-0.16, 0.54, 0]);
    pennant(k, -0.16, 0.3, 0, 0.3, 0.26);
  }],
};

const LANDING: Partial<Record<NationId, Spec>> = {
  // Hovercraft with two ducted propellers at the stern.
  usa: [0.64, (k) => hover(k, 2)],
  // The biggest of them: three propellers on pylons.
  russia: [0.68, (k) => hover(k, 3)],
  // Flat barge with a bow bridge that folds out.
  china: [0.64, (k) => {
    barge(k, PAINT);
    k.loft(PAINT_LIGHT, [{ y: 0.05, x0: -0.62, x1: -0.38, z0: -0.3, z1: 0.3, c: 0.03 }, { y: 0.34, x0: -0.6, x1: -0.42, z0: -0.27, z1: 0.27, c: 0.03 }]).box(GLASS, 0.02, 0.07, 0.46, -0.4, 0.24, 0, 0).box(TEAM, 0.16, 0.014, 0.5, -0.51, 0.34, 0, 0);
    for (const s of [-1, 1]) k.bar(YELLOW, 0.022, [0.3, 0.24, s * 0.3], [0.5, 0.62, s * 0.27]).bar(YELLOW, 0.02, [0.5, 0.62, s * 0.27], [0.86, 0.34, s * 0.22]);
    k.tilt(0.6, 0.08, 0, 30, () => k.box(PAINT_DARK, 0.4, 0.035, 0.5, 0.2, 0, 0, 0.01).box(YELLOW, 0.03, 0.012, 0.46, 0.36, 0.035, 0, 0));
    pennant(k, -0.5, 0.35, 0, 0.34, 0.24);
  }],
  // Well-deck boat, wheelhouse on the starboard side.
  uk: [0.62, (k) => {
    barge(k, PAINT_DARK);
    k.loft(PAINT_LIGHT, [{ y: 0.05, x0: -0.62, x1: -0.26, z0: 0.08, z1: 0.36, c: 0.03 }, { y: 0.42, x0: -0.58, x1: -0.32, z0: 0.1, z1: 0.33, c: 0.03 }]).box(GLASS, 0.02, 0.07, 0.2, -0.296, 0.3, 0.215, 0).box(TEAM, 0.22, 0.014, 0.2, -0.45, 0.42, 0.215, 0).cyl(IRON, 0.05, 0.045, 0.2, -0.5, 0.06, -0.2, 10);
    k.tilt(0.6, 0.06, 0, 70, () => k.box(PAINT, 0.34, 0.04, 0.54, 0.17, 0, 0, 0.01));
    pennant(k, -0.56, 0.42, 0.2, 0.32, 0.24);
  }],
  // Catamaran with a hull-spanning bridge.
  france: [0.64, (k) => {
    for (const s of [-1, 1]) k.loft(TEAM_DARK, [{ y: -0.14, x0: -0.6, x1: 0.46, z0: s * 0.3 - 0.05, z1: s * 0.3 + 0.05, c: 0.02 }, { y: 0.1, x0: -0.64, x1: 0.64, z0: s * 0.3 - 0.09, z1: s * 0.3 + 0.09, c: 0.04 }]).box(PAINT, 1.2, 0.14, 0.12, -0.04, 0.1, s * 0.33, 0.02).box(TEAM, 0.9, 0.02, 0.122, -0.1, 0.19, s * 0.33, 0);
    k.box(CONCRETE, 1.22, 0.05, 0.5, -0.02, 0.04, 0, 0).box(PAINT_LIGHT, 0.2, 0.09, 0.78, -0.46, 0.38, 0, 0.02).box(GLASS, 0.014, 0.05, 0.66, -0.356, 0.4, 0, 0).box(TEAM, 0.14, 0.014, 0.6, -0.46, 0.47, 0, 0);
    for (const s of [-1, 1]) k.box(PAINT_LIGHT, 0.16, 0.18, 0.1, -0.46, 0.22, s * 0.34, 0.01);
    k.tilt(0.58, 0.06, 0, 40, () => k.box(PAINT_DARK, 0.32, 0.035, 0.46, 0.16, 0, 0, 0.01));
    pennant(k, -0.46, 0.48, 0, 0.32, 0.24);
  }],
  // Old bow-ramp boat: open well, tarpaulin wheelhouse, sandbags, twin guns.
  vietnam: [0.6, (k) => {
    barge(k, PAINT);
    k.box(col(0x6e4a2c), 0.24, 0.24, 0.4, -0.48, 0.05, 0, 0.01).loft(LEAFY, [{ y: 0.29, x0: -0.64, x1: -0.3, z0: -0.26, z1: 0.26 }, { y: 0.4, x0: -0.6, x1: -0.34, z0: -0.02, z1: 0.02 }]).box(TEAM, 0.25, 0.04, 0.41, -0.48, 0.2, 0, 0);
    for (const s of [-1, 1]) k.sacks(-0.1, s * 0.31, 0.4, 0, 0.22).rod(RUBBER, 'x', 0.06, 0.06, 0.04, 0.3, 0.08, s * 0.4, 10).rod(DARK, 'x', 0.013, 0.013, 0.22, 0, 0.36, s * 0.31, 6);
    k.tilt(0.6, 0.06, 0, 56, () => k.box(PAINT_DARK, 0.3, 0.035, 0.52, 0.15, 0, 0, 0.01));
    pennant(k, -0.6, 0.3, -0.2, 0.4, 0.28);
  }],
};

function barge(k: Kit, side: typeof PAINT): void {
  k.loft(TEAM_DARK, [{ y: -0.14, x0: -0.6, x1: 0.42, z0: -0.28, z1: 0.28, c: 0.04 }, { y: 0.03, x0: -0.66, x1: 0.62, z0: -0.36, z1: 0.36, c: 0.05 }]).box(CONCRETE, 1.22, 0.04, 0.64, -0.02, 0.02, 0, 0);
  for (const s of [-1, 1]) k.box(side, 1.24, 0.2, 0.07, -0.02, 0.02, s * 0.335, 0.015).box(TEAM, 0.9, 0.03, 0.075, -0.1, 0.17, s * 0.335, 0);
}

function hover(k: Kit, fans: 2 | 3): void {
  const w = fans === 3 ? 0.42 : 0.38;
  // Rubber skirt, deck, side cabins, bow ramp.
  k.loft(RUBBER, [{ y: -0.05, x0: -0.6, x1: 0.62, z0: -w - 0.02, z1: w + 0.02, c: 0.16 }, { y: 0.06, x0: -0.66, x1: 0.68, z0: -w - 0.07, z1: w + 0.07, c: 0.18 }, { y: 0.12, x0: -0.62, x1: 0.64, z0: -w, z1: w, c: 0.14 }]).box(CONCRETE, 1.1, 0.02, 0.4, 0.02, 0.12, 0, 0);
  for (const s of [-1, 1]) k.box(PAINT, 0.86, 0.13, 0.13, -0.04, 0.12, s * (w - 0.08), 0.02).box(TEAM, 0.7, 0.014, 0.12, -0.08, 0.25, s * (w - 0.08), 0);
  k.box(PAINT_LIGHT, 0.18, 0.14, 0.16, 0.24, 0.25, w - 0.09, 0.02).box(GLASS, 0.012, 0.07, 0.13, 0.334, 0.3, w - 0.09, 0).box(PAINT_DARK, 0.2, 0.03, 0.44, 0.6, 0.13, 0, 0.01);
  for (let i = 0; i < fans; i++) {
    const z = (i - (fans - 1) / 2) * (fans === 3 ? 0.29 : 0.38);
    k.bar(IRON, 0.026, [-0.52, 0.12, z], [-0.52, 0.42, z]).rod(TEAM, 'x', 0.155, 0.145, 0.12, -0.52, 0.42, z, 18).rod(DARK, 'x', 0.13, 0.13, 0.125, -0.52, 0.42, z, 16);
    for (const a of [0, 60, 120]) k.bar(STEEL, 0.012, [-0.45, 0.42 + Math.cos(a / 57.3) * 0.12, z + Math.sin(a / 57.3) * 0.12], [-0.45, 0.42 - Math.cos(a / 57.3) * 0.12, z - Math.sin(a / 57.3) * 0.12], 4);
  }
  pennant(k, 0.18, 0.39, w - 0.09, 0.3, 0.24);
}

/** Submarines differ in length, sail, planes and tail. */
const SUBS: Record<NationId, { len: number; r: number; sail: [x: number, len: number, h: number]; bow: boolean; hump?: boolean; x?: boolean; tiles?: ReturnType<typeof col> }> = {
  usa: { len: 1.0, r: 0.15, sail: [0.2, 0.22, 0.2], bow: true },
  russia: { len: 1.06, r: 0.19, sail: [-0.02, 0.44, 0.17], bow: true, tiles: col(0x1e2224) },
  china: { len: 1.0, r: 0.155, sail: [0.16, 0.24, 0.21], bow: false, hump: true },
  uk: { len: 0.92, r: 0.17, sail: [0.14, 0.2, 0.18], bow: true, tiles: col(0x2b3236) },
  france: { len: 0.86, r: 0.14, sail: [0.12, 0.2, 0.2], bow: false, x: true },
  vietnam: { len: 0.72, r: 0.16, sail: [0.02, 0.34, 0.17], bow: true, tiles: col(0x33422f) },
};
function submarine(k: Kit, n: NationId): void {
  const s = SUBS[n];
  const skin = s.tiles ?? PAINT_DARK;
  const a = -s.len / 2;
  const b = s.len / 2 - s.r;
  k.rod(skin, 'x', s.r, s.r, b - a, (a + b) / 2, 0, 0, 16).rod(skin, 'x', 0.03, s.r, 0.36, a - 0.18, 0, 0, 16).add(skin, k.nose(s.r, 0.26, b, 0));
  k.rod(TEAM, 'x', s.r + 0.003, s.r + 0.003, 0.06, b - 0.08, 0, 0, 16).rod(TEAM, 'x', s.r + 0.003, s.r + 0.003, 0.05, a + 0.08, 0, 0, 16).box(IRON, (b - a) * 0.8, 0.02, 0.09, (a + b) / 2, s.r - 0.012, 0, 0.006);
  if (s.hump) k.body(skin, [{ x: a + 0.02, y0: 0.05, y1: s.r, z0: -0.07, z1: 0.07, c: 0.02 }, { x: a + 0.12, y0: 0.05, y1: s.r + 0.06, z0: -0.09, z1: 0.09, c: 0.03 }, { x: 0.02, y0: 0.05, y1: s.r + 0.06, z0: -0.09, z1: 0.09, c: 0.03 }]);
  if (n === 'russia') for (const z of [-0.12, 0.12]) k.rod(skin, 'x', 0.1, 0.1, 0.7, 0.02, 0.02, z, 12);
  const [sx, sl, sh] = s.sail;
  k.body(skin, [{ x: sx - sl * 0.6, y0: s.r * 0.6, y1: s.r + sh * 0.8, z0: -0.02, z1: 0.02 }, { x: sx - sl * 0.1, y0: s.r * 0.6, y1: s.r + sh, z0: -0.055, z1: 0.055, c: 0.02 }, { x: sx + sl * 0.35, y0: s.r * 0.6, y1: s.r + sh, z0: -0.05, z1: 0.05, c: 0.02 }, { x: sx + sl * 0.55, y0: s.r * 0.6, y1: s.r + sh * 0.6, z0: -0.012, z1: 0.012 }]);
  k.box(TEAM, sl * 0.5, 0.05, 0.116, sx + sl * 0.08, s.r + sh * 0.5, 0, 0.008).bar(STEEL, 0.012, [sx, s.r + sh, 0], [sx, s.r + sh + 0.15, 0]).bar(STEEL, 0.008, [sx - 0.05, s.r + sh, 0], [sx - 0.05, s.r + sh + 0.1, 0]);
  const px = s.bow ? b - 0.02 : sx;
  const py = s.bow ? 0.04 : s.r + sh * 0.55;
  k.plate(skin, [[px - 0.05, -s.r - 0.12], [px + 0.04, -s.r - 0.12], [px + 0.06, s.r + 0.12 - s.r * 2 - 0.12], [px + 0.04, s.r + 0.12], [px - 0.05, s.r + 0.12]], py, 0.02);
  if (s.x) for (const d of [45, 135]) { const c = Math.cos(d / 57.3) * 0.24; const e = Math.sin(d / 57.3) * 0.24; k.solid(TEAM, [0, 0.02].map((o) => [[a - 0.34 + o, e, c], [a - 0.24 + o, e, c], [a - 0.16 + o, 0, 0], [a - 0.24 + o, -e, -c], [a - 0.34 + o, -e, -c]] as [number, number, number][])); }
  else k.fin(TEAM, [[a - 0.34, 0.2], [a - 0.24, 0.2], [a - 0.12, 0.02], [a - 0.3, 0]], 0, 0.026).plate(skin, [[a - 0.34, -0.2], [a - 0.24, -0.2], [a - 0.16, 0], [a - 0.24, 0.2], [a - 0.34, 0.2]], -0.012, 0.022);
  k.rod(BRASS, 'x', 0.085, 0.085, 0.02, a - 0.38, 0, 0, 7);
  k.cyl(STEEL, 0.006, 0.005, 0.24, sx - sl * 0.4, s.r + sh * 0.8, 0, 5).banner(sx - sl * 0.4, s.r + sh * 0.8 + 0.24, 0, 0.22);
}

const LIST: Partial<Record<UnitTypeId, Partial<Record<NationId, Spec>>>> = {
  'recon-vehicle': RECON,
  apc: APC,
  'heavy-tank': HEAVY,
  'mobile-artillery': HOWITZER,
  'missile-system': MISSILES,
  'recon-drone': DRONES,
  'kamikaze-drone': KAMIKAZE,
  destroyer: DESTROYER,
  'patrol-boat': PATROL,
  'landing-craft': LANDING,
};

/** The nation's own look of a unit everybody has; null = it has none. */
export function nationShared(type: UnitTypeId, n: NationId): Model | null {
  const k = new Kit();
  const spec = type === 'mcv' ? MCV(n) : LIST[type]?.[n];
  if (spec) {
    spec[1](k);
    return k.build(spec[0]);
  }
  if (type === 'transport-helicopter' && LIFTERS[n]) {
    lifter(k, n, LIFTERS[n]);
    return k.build(0.6);
  }
  if (type === 'bomber' && BOMBERS[n]) {
    bomber(k, n, BOMBERS[n]);
    return k.build(0.78);
  }
  if (type === 'submarine') {
    submarine(k, n);
    return k.build(0.72);
  }
  return null;
}
