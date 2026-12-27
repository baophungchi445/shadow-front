import type { NationId, UnitTypeId } from '@shadow-front/shared-types';
import { BLACK, DARK, GLASS, IRON, Kit, PAINT, PAINT_DARK, PAINT_LIGHT, STEEL, TEAM, TEAM_DARK, WHITE, YELLOW, type Mat } from './kit';
import { RED, hull, turret } from './forces';
import { col, roundel } from './nationForces';
import type { Model } from './models';

/** v0.30 carrier group: aircraft carriers and escort frigates, each nation with its own shape. */

/** Top of the flight deck above the water line of the model. */
export const DECK = 0.29;
/** The bow ramp of carriers without catapults: where it starts, where the deck ends, how high it gets. */
const RAMP = { from: 1.3, to: 1.92, h: 0.17 };
const RAMPED: ReadonlySet<string> = new Set(['russia', 'uk', 'vietnam']);

/** Height of the deck `x` tiles ahead of the middle. */
export function deckHeight(x: number, faction: string): number {
  if (!RAMPED.has(faction)) return DECK;
  const t = Math.min(1, Math.max(0, (x - RAMP.from) / (RAMP.to - RAMP.from)));
  return DECK + RAMP.h * t * t;
}

const FLOOR: Mat = col(0x3d4348);
const FLOOR_LIGHT: Mat = col(0x4b5258);

/** Block from x0 to x1 around z, narrowing upwards. */
const block = (k: Kit, mat: Mat, x0: number, x1: number, z: number, w: number, y: number, h: number, lean = 0.02) =>
  k.loft(mat, [
    { y, x0, x1, z0: z - w, z1: z + w, c: 0.03 },
    { y: y + h, x0: x0 + lean, x1: x1 - lean, z0: z - w + lean, z1: z + w - lean, c: 0.03 },
  ]);
const mast = (k: Kit, x: number, y: number, z: number, h: number) =>
  k.bar(STEEL, 0.013, [x, y, z], [x, y + h, z]).box(STEEL, 0.014, 0.012, 0.16, x, y + h * 0.65, z, 0).ball(RED, 0.016, x, y + h, z);
const radar = (k: Kit, x: number, y: number, z: number, w: number, mat: Mat = IRON) =>
  k.on('spin', x, y, z, () => k.box(mat, 0.03, 0.08, w, x, y, z, 0.008)).cyl(STEEL, 0.015, 0.015, 0.05, x, y - 0.05, z, 6);
const ensign = (k: Kit, x: number, y: number, z: number, h = 0.3, size = 0.3) => k.cyl(STEEL, 0.008, 0.006, h, x, y, z, 5).banner(x, y + h, z, size);

function carrier(k: Kit, n: NationId | null): void {
  hull(k, -1.82, 1.86, 0.38, 0.2, 0.9);
  // Flight deck, wider than the hull, with a band in the colour of the player.
  const deck = (s: number): [number, number][] => [
    [1.92, -0.2], [1.92, 0.22], [1.15, 0.45], [-1.6, 0.5], [-1.88, 0.4], [-1.88, -0.32], [-1.5, -0.52], [0.5, -0.56],
  ].map(([x, z]) => [x * s, z * s] as [number, number]);
  k.plate(PAINT, deck(0.96), 0.14, 0.09).plate(TEAM, deck(1.006), 0.215, 0.035).plate(FLOOR, deck(1), 0.24, DECK - 0.24);
  const y = DECK + 0.001;
  // Lane with a centre line and edges, catapult tracks, landing threshold and arrester wires.
  k.box(FLOOR_LIGHT, 3.3, 0.003, 0.36, -0.1, y, -0.2, 0);
  for (let i = 0; i < 11; i++) k.box(WHITE, 0.16, 0.004, 0.014, -1.6 + i * 0.29, y + 0.002, -0.2, 0);
  for (const z of [-0.385, -0.015]) k.box(YELLOW, 3.3, 0.004, 0.012, -0.1, y + 0.001, z, 0);
  for (let i = 0; i < 6; i++) k.box(WHITE, 0.12, 0.004, 0.022, -1.68, y + 0.002, -0.34 + i * 0.056, 0);
  for (let i = 0; i < 3; i++) k.box(BLACK, 0.012, 0.01, 0.34, -1.3 + i * 0.13, y, -0.2, 0);
  // Lifts and parking spots.
  for (const x of [0.94, -1.06]) k.box(IRON, 0.24, 0.004, 0.2, x, y, 0.36, 0).box(YELLOW, 0.24, 0.005, 0.01, x, y, 0.25, 0);
  const ramp = !!n && RAMPED.has(n);
  if (ramp) {
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const at = (j: number) => RAMP.from + ((RAMP.to - RAMP.from) * j) / steps;
      const h = (j: number) => deckHeight(at(j), n!);
      const w = (j: number) => 0.4 - 0.19 * (j / steps);
      k.solid(FLOOR_LIGHT, [
        [[at(i), DECK - 0.02, -w(i)], [at(i), DECK - 0.02, w(i)], [at(i), h(i) + 0.002, w(i)], [at(i), h(i) + 0.002, -w(i)]],
        [[at(i + 1), DECK - 0.02, -w(i + 1)], [at(i + 1), DECK - 0.02, w(i + 1)], [at(i + 1), h(i + 1) + 0.002, w(i + 1)], [at(i + 1), h(i + 1) + 0.002, -w(i + 1)]],
      ]);
    }
    k.box(TEAM, 0.03, RAMP.h, 0.42, RAMP.to, DECK - 0.02, 0, 0);
  } else for (const z of [-0.27, -0.13]) k.box(BLACK, 1.1, 0.005, 0.012, 1.25, y + 0.001, z, 0);
  // Close-in guns and life rafts in the side galleries.
  for (const [x, z] of [[1.05, -0.5], [-1.6, 0.5], [-1.6, -0.52]]) k.cyl(WHITE, 0.035, 0.03, 0.09, x, 0.24, z, 8).rod(DARK, 'x', 0.01, 0.01, 0.1, x + 0.05, 0.3, z, 6);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(BLACK, 0.16, 0.05, 0.012, -1.2 + i * 0.44, 0.08, s * 0.372, 0);

  // The island on the starboard side.
  const z = 0.4;
  const island = (x0: number, x1: number, h: number, top = 0.12) => {
    block(k, PAINT, x0, x1, z, 0.085, DECK, h);
    block(k, PAINT_LIGHT, x0 + 0.03, x1 - 0.03, z, 0.07, DECK + h, top);
    k.box(GLASS, x1 - x0 - 0.1, 0.04, 0.15, (x0 + x1) / 2, DECK + h + 0.035, z, 0).box(TEAM, x1 - x0 - 0.04, 0.03, 0.172, (x0 + x1) / 2, DECK + h * 0.45, z, 0);
    return DECK + h + top;
  };
  switch (n) {
    case 'usa': {
      const t = island(-0.42, 0, 0.2);
      mast(k, -0.2, t, z, 0.4);
      radar(k, -0.34, t + 0.07, z, 0.22);
      for (const s of [-1, 1]) k.box(DARK, 0.09, 0.09, 0.008, -0.1, DECK + 0.07, z + s * 0.086, 0);
      break;
    }
    case 'russia': {
      const t = island(-0.52, 0.12, 0.24, 0.13);
      k.cyl(PAINT, 0.07, 0.07, 0.12, -0.14, t, z, 12).cyl(PAINT_LIGHT, 0.085, 0.085, 0.05, -0.14, t + 0.1, z, 12);
      mast(k, -0.14, t + 0.15, z, 0.24);
      k.wedge(PAINT_DARK, 0.18, 0.13, 0.13, 0.1, 0.16, -0.4, t - 0.05, z, -0.03).box(BLACK, 0.09, 0.01, 0.07, -0.43, t + 0.11, z, 0);
      break;
    }
    case 'china': {
      const t = island(-0.34, 0.1, 0.22);
      k.wedge(PAINT, 0.2, 0.14, 0.09, 0.09, 0.24, -0.1, t, z);
      for (const a of [0, 90, 180, 270]) k.at(-0.1, t + 0.04, z, a, () => k.box(DARK, 0.008, 0.08, 0.07, 0.075, 0, 0, 0));
      mast(k, -0.1, t + 0.22, z, 0.18);
      break;
    }
    case 'uk': {
      const a = island(0.02, 0.32, 0.2);
      const b = island(-0.66, -0.36, 0.2);
      k.ball(WHITE, 0.065, 0.14, a + 0.05, z);
      mast(k, 0.26, a, z, 0.26);
      mast(k, -0.44, b, z, 0.26);
      radar(k, -0.58, b + 0.07, z, 0.24, BLACK);
      break;
    }
    case 'france': {
      const t = island(0.02, 0.44, 0.22);
      k.cyl(WHITE, 0.055, 0.055, 0.05, 0.14, t, z, 12).dome(WHITE, 0.055, 0.14, t + 0.05, z, 1, 12);
      mast(k, 0.3, t, z, 0.36);
      radar(k, 0.38, t + 0.07, z, 0.2);
      break;
    }
    case 'vietnam': {
      const t = island(-0.3, 0.04, 0.17, 0.1);
      for (const [x, dz] of [[-0.2, -0.05], [-0.2, 0.05], [-0.06, -0.05], [-0.06, 0.05]]) k.bar(STEEL, 0.01, [x, t, z + dz], [-0.13, t + 0.32, z], 4);
      radar(k, -0.13, t + 0.36, z, 0.24);
      break;
    }
    default: {
      const t = island(-0.38, 0.06, 0.2);
      mast(k, -0.1, t, z, 0.34);
      radar(k, -0.28, t + 0.07, z, 0.22);
    }
  }
  if (n) {
    roundel(k, n, 0.42, y + 0.003, -0.2, 0.12);
    ensign(k, -1.8, DECK, 0.34, 0.34, 0.34);
  }
}

/** One double launcher or a row of cells, a gun, a hangar and the radar mast the nation is known for. */
function frigate(k: Kit, n: NationId | null): void {
  hull(k, -0.94, 1.0, 0.23, 0.15, 0.62);
  const y = 0.16;
  k.on('turret', 0.52, y, 0, () => turret(k, 0.52, y, 0, 0.8, 1));
  // Missile cells ahead of the bridge.
  k.box(IRON, 0.17, 0.05, 0.22, 0.27, y, 0, 0.01);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) k.box(j % 2 ? WHITE : DARK, 0.055, 0.01, 0.05, 0.235 + i * 0.075, y + 0.05, -0.07 + j * 0.07, 0);
  block(k, PAINT, -0.14, 0.17, 0, 0.18, y, 0.17, 0.04);
  k.box(GLASS, 0.02, 0.04, 0.2, 0.125, y + 0.115, 0, 0).box(TEAM, 0.16, 0.02, 0.22, 0.0, y + 0.165, 0, 0);
  const t = y + 0.17;
  if (n === 'uk') k.wedge(PAINT, 0.18, 0.18, 0.1, 0.1, 0.3, 0, t, 0).ball(WHITE, 0.09, 0, t + 0.36, 0);
  else if (n === 'china' || n === 'france') {
    k.wedge(n === 'china' ? PAINT : PAINT_LIGHT, 0.2, 0.2, 0.09, 0.09, 0.34, 0, t, 0);
    for (const a of [0, 90, 180, 270]) k.at(0, t + 0.09, 0, a, () => k.box(DARK, 0.01, 0.1, 0.09, 0.08, 0, 0, 0));
    k.ball(RED, 0.015, 0, t + 0.36, 0);
  } else {
    for (const [x, z] of [[-0.07, -0.05], [-0.07, 0.05], [0.07, -0.05], [0.07, 0.05]]) k.bar(STEEL, 0.011, [x, t, z], [0, t + 0.36, 0], 4);
    radar(k, 0, t + 0.42, 0, n === 'russia' ? 0.32 : 0.24);
  }
  // Funnel, hangar with a landing pad, torpedo tubes for submarines.
  block(k, PAINT, -0.38, -0.2, 0, 0.09, y, 0.22, 0.03);
  k.box(TEAM, 0.14, 0.04, 0.165, -0.29, y + 0.13, 0, 0).box(BLACK, 0.09, 0.01, 0.1, -0.29, y + 0.22, 0, 0);
  block(k, PAINT_LIGHT, -0.56, -0.42, 0, 0.16, y, 0.13, 0.02);
  k.cyl(DARK, 0.14, 0.14, 0.01, -0.74, y, 0, 18).hoop(WHITE, 0.11, 0.007, -0.74, y + 0.012, 0);
  for (const s of [-1, 1]) {
    for (const h of [0.03, 0.07]) k.rod(STEEL, 'x', 0.02, 0.02, 0.2, -0.26, y + h, s * 0.16, 8);
    // Side launchers: heavier on the ships of Russia and Vietnam.
    if (n === 'russia' || n === 'vietnam' || !n) k.tilt(-0.04, y + 0.06, 0, 16, () => { for (const h of [0, 0.065]) k.rod(TEAM_DARK, 'x', 0.032, 0.032, 0.28, 0, h, s * 0.205, 10).rod(WHITE, 'x', 0.026, 0.008, 0.03, 0.15, h, s * 0.205, 8); });
  }
  if (n) ensign(k, -0.9, y, 0, 0.32, 0.26);
}

export function fleetShip(type: UnitTypeId, n: NationId | null): Model | null {
  if (type !== 'aircraft-carrier' && type !== 'escort-frigate') return null;
  const k = new Kit();
  if (type === 'aircraft-carrier') {
    carrier(k, n);
    return k.build(1.5);
  }
  frigate(k, n);
  return k.build(0.78);
}

/** Size of the jets of a carrier next to the same jets of an airfield. */
const JET_SCALE = 0.42;
/** A smaller copy of a model. */
export function shrunk(m: Model): Model {
  const s = JET_SCALE;
  return {
    ...m,
    radius: m.radius * s,
    parts: m.parts.map((p) => ({ ...p, origin: p.origin.clone().multiplyScalar(s), geometry: p.geometry.clone().scale(s, s, s) })),
    flags: m.flags?.map((f) => ({ ...f, x: f.x * s, y: f.y * s, z: f.z * s, size: f.size * s, turret: f.turret?.clone().multiplyScalar(s) })),
    muzzle: m.muzzle && [m.muzzle[0] * s, m.muzzle[1] * s],
    chimneys: undefined,
  };
}
