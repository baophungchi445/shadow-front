/**
 * How every unit and building is assembled (units: tiles, +X forward, +Y up).
 *
 * part: src (sources.mjs id) · turn [x, y, z] degrees · fit { x | y | z: size } or box [x, y, z] · at [x, y, z] ·
 * legs (rigged soldiers: separate thighs and shins, for the walk) · keep(face) · color(rgb) · paint 0xRRGGBB (this colour becomes the faction paint) · tint / pivot for the whole part ·
 * offset [x, y, z] moves the assembled model ·
 * turret / rotor / spin (face) => true for the moving pieces. bands: team colour stripes [axis, from, to, pivot].
 */
import { box, cylinder, hexColor, lum } from './lib.mjs';

const CONCRETE = 0x9a9a92;
const TRUCK = 'jHwRymyg2C';
/** Rotor blades: long, flat pieces. */
const blade = ({ piece: p }) => p.max[1] - p.min[1] < 0.03 && Math.max(p.max[0] - p.min[0], p.max[2] - p.min[2]) > 0.3;
const slab = (w, d = w) => box(CONCRETE, [w - 0.06, 0.08, d - 0.06], [0, 0.04, 0]);
const flag = (x, z, h) => [
  ...cylinder(0x6c7076, 0.012, h, [x, 0, z], 'fixed', 6),
  ...box(0xffffff, [0.24, 0.15, 0.012], [x + 0.13, h - 0.08, z], 'team'),
];
/** Greys out a colourful source model, keeping its shades; `k` = brightness. */
const mono = (hex, k = 1) => (c) => hexColor(hex).map((v) => Math.min(1, (v * lum(c) * k) / lum(hexColor(hex))));
/** Replaces one colour family. */
const swap = (test, hex) => (c) => (test(c) ? hexColor(hex) : c);
const reddish = (c) => c[0] > 2 * c[1] && c[0] > 2 * c[2];

const lighter = (c, f) => {
  if (f.mesh.startsWith('M4')) return c;
  // The source leaves the face white.
  return c[0] > 0.7 ? hexColor(0xc79a76) : c.map((v) => Math.min(1, v * 1.5 + 0.02));
};

const soldier = (extra = [], o = {}) => ({
  tris: 620,
  radius: 0.2,
  bands: [['y', 0.3, 0.37]],
  // The rifle sticks out in front: stand on the feet, not on the middle of the whole figure.
  offset: [0.09, 0, 0],
  // Slightly lighter than the source: soldiers are small on screen.
  parts: [{ src: 'XT8jgwSesV', turn: [0, 90, 0], fit: { y: 0.56 }, paint: 0x7a7050, color: lighter, legs: true, ...o }, ...extra],
});
const noGun = (f) => !f.mesh.startsWith('M4');
const helmet = (hex) => (c, f) => {
  if (!f.p.every((p) => p[1] > 0.49)) return lighter(c, f);
  f.tint = 'fixed';
  return hexColor(hex);
};
/** Level gun barrel from x0 to x1 that turns with the turret. */
const barrel = (x0, x1, y, r = 0.03) =>
  [...box(0x34372f, [x1 - x0, r * 2, r * 2], [(x0 + x1) / 2, y, 0]), ...box(0x24261f, [0.1, r * 3, r * 3], [x1, y, 0])].map((f) => ({ ...f, pivot: 'turret' }));

/** Canvas cover of the truck bed: removed, the weapon stands there. */
const cover = (p) => p.max[1] > 3.2 && p.min[0] > -2.2;

const truck = (cargo, o = {}) => ({
  tris: 1500,
  radius: 0.45,
  bands: [['x', 0.24, 0.3]],
  parts: [{ src: TRUCK, turn: [0, 180, 0], fit: { x: 1.05 }, keep: (f) => !cover(f.piece), paint: 0x86885d, ...o }, ...cargo],
});

const UNITS = {
  rifleman: soldier(),
  ranger: soldier([], { color: helmet(0x2f3a2a) }),
  medic: soldier([box(0xf0f0ec, [0.03, 0.1, 0.1], [-0.12, 0.36, 0]), box(0xd02a20, [0.034, 0.07, 0.024], [-0.122, 0.36, 0]), box(0xd02a20, [0.034, 0.024, 0.07], [-0.122, 0.36, 0])], { color: helmet(0xf0f0ec) }),
  engineer: soldier([box(0x6d5a35, [0.07, 0.13, 0.12], [-0.13, 0.36, 0])], { color: helmet(0xe3b437) }),
  sniper: soldier([{ src: 'ZkwSIy3JOV', turn: [0, 90, 0], fit: { x: 0.42 }, at: [0.13, 0.4, 0.02] }], { keep: noGun }),
  'at-soldier': soldier([{ src: '2qqg9SbrsZ', turn: [0, 90, 0], fit: { x: 0.42 }, at: [0.06, 0.45, 0.06] }], { keep: noGun }),
  'recon-vehicle': {
    tris: 1700,
    radius: 0.42,
    bands: [['x', -0.16, -0.08]],
    parts: [
      { src: 'Ebryot9iKM', turn: [0, 0, 0], fit: { x: 0.85 }, paint: 0xa59680 },
      { src: 'ekTQhbJId7', turn: [0, 90, 0], fit: { x: 0.34 }, at: [-0.02, 0.33, 0], keep: (f) => f.mesh.endsWith('Top'), pivot: 'turret', paint: 0x8b8b8b },
    ],
  },
  apc: {
    tris: 1400,
    radius: 0.45,
    bands: [['x', -0.3, -0.22]],
    parts: [{ src: '1jJ50vLGCk', fit: { x: 1.0 }, paint: 0x633227, turret: (f) => f.p.every((p) => p[1] > 0.33) }],
  },
  ifv: {
    tris: 1900,
    radius: 0.45,
    bands: [['x', -0.34, -0.27]],
    parts: [{ src: 'jWS1CLA0RO', turn: [0, 180, 0], fit: { x: 1.0 }, paint: 0x69765b, turret: (f) => /Turret|Gun/.test(f.mesh) }],
  },
  'light-tank': {
    tris: 1700,
    radius: 0.42,
    bands: [['x', -0.36, -0.28]],
    parts: [{ src: 'S1jUTRmAjD', turn: [0, 90, 0], fit: { x: 0.95 }, color: swap((c) => c[1] > c[0] * 1.5, 0xaf9000), paint: 0xaf9000, turret: ({ piece: p }) => p.min[1] >= 0.195 && p.max[1] > 0.3 }],
    pivots: { turret: [0, 0.2, 0] },
  },
  'main-battle-tank': {
    tris: 760,
    radius: 0.48,
    bands: [['x', -0.22, -0.14, 'turret']],
    parts: [{ src: 'egcLMSGiuA', turn: [0, 180, 0], fit: { x: 1.25 }, paint: 0x686948, turret: ({ piece: p }) => p.min[1] >= 0.19 && p.max[0] > -0.5 }],
    pivots: { turret: [-0.17, 0.2, 0] },
  },
  'heavy-tank': {
    tris: 1900,
    radius: 0.55,
    bands: [['x', -0.3, -0.2, 'turret']],
    parts: [{ src: '7GG1xDtc8l', turn: [0, 90, 0], fit: { x: 1.4 }, paint: 0x365b13, turret: ({ piece: p }) => p.min[1] >= 0.225 && p.max[1] > 0.32 }],
    pivots: { turret: [-0.07, 0.23, 0] },
  },
  'mobile-artillery': {
    tris: 1900,
    radius: 0.5,
    bands: [['x', -0.4, -0.32]],
    parts: [
      { src: 'cW3zvvkMOM', turn: [0, 180, 0], fit: { x: 1.0 }, paint: 0x8c8a56, turret: (f) => /Turret|Gun/.test(f.mesh) },
      barrel(0.1, 0.95, 0.4, 0.035),
    ],
  },
  'rocket-launcher': truck([{ src: 'RqnAj5N9fL', turn: [0, 0, 0], fit: { x: 0.42 }, at: [-0.2, 0.26, 0], pivot: 'turret', paint: 0xaf7a00 }]),
  'missile-system': truck([
    { src: '1Xid2Qhqn2s', turn: [0, 0, -72], fit: { x: 0.68 }, at: [-0.16, 0.34, -0.1], pivot: 'turret' },
    { src: '1Xid2Qhqn2s', turn: [0, 0, -72], fit: { x: 0.68 }, at: [-0.16, 0.34, 0.1], pivot: 'turret' },
  ]),
  mcv: {
    tris: 2300,
    radius: 0.55,
    bands: [['x', -0.2, -0.1]],
    parts: [
      { src: '3XAD5t0Djqv', turn: [0, 90, 0], fit: { x: 1.3 }, paint: 0xb1ab9b },
      { src: 'V7XQDxF8JC', fit: { y: 0.28 }, at: [-0.35, 0.58, 0], pivot: 'spin' },
    ],
  },
  'attack-helicopter': {
    tris: 1088,
    radius: 0.45,
    bands: [['x', -0.42, -0.34]],
    parts: [{ src: 'hG2Qr0A3zR', turn: [0, 90, 0], fit: { x: 1.35 }, at: [0, -0.15, 0], paint: 0x4c500f, rotor: blade }],
    pivots: { rotor: [0.06, 0.18, 0] },
  },
  gunship: {
    tris: 1094,
    radius: 0.5,
    bands: [['x', -0.45, -0.35]],
    parts: [{ src: 'EQJ2MECUbx', turn: [0, 90, 0], fit: { x: 1.4 }, at: [0, -0.15, 0], color: (c, f) => hexColor({ 'Material.001': 0x6d696b, 'Material.002': 0x2a2b2c, 'Material.003': 0x8a8688, 'Material.004': 0x26333b }[f.mat] ?? 0x6d696b), paint: 0x6d696b, rotor: blade }],
    pivots: { rotor: [0.22, 0.24, 0] },
  },
  'transport-helicopter': {
    tris: 1041,
    radius: 0.55,
    bands: [['x', -0.4, -0.28]],
    parts: [{ src: 'cTzINMr0WdS', turn: [0, -90, 0], fit: { x: 1.4 }, at: [0, -0.2, 0], color: swap((c) => c[0] > 0.3, 0xd5c342), paint: 0xd5c342, rotor: blade }],
  },
  'recon-drone': {
    tris: 434,
    radius: 0.32,
    bands: [['z', 0.2, 0.28], ['z', -0.28, -0.2]],
    parts: [{ src: '3Eio09miiAF', turn: [0, 90, 0], fit: { z: 0.85 }, paint: 0xffffff }],
  },
  'fighter-jet': {
    tris: 1434,
    radius: 0.5,
    bands: [['z', 0.28, 0.35], ['z', -0.35, -0.28]],
    parts: [{ src: '6fyLMORhgGK', turn: [0, 90, 0], fit: { x: 1.2 }, color: swap((c) => c[2] > 0.08 && c[2] < 0.2, 0x687c88), paint: 0x79909e }],
  },
  bomber: {
    tris: 1512,
    radius: 0.7,
    bands: [['z', 0.42, 0.52], ['z', -0.52, -0.42]],
    parts: [{ src: 'dukcCKsLDrS', turn: [0, 90, 0], fit: { z: 1.7 }, paint: 0x404c72 }],
  },
  'patrol-boat': {
    tris: 868,
    radius: 0.55,
    bands: [['x', -0.2, -0.1]],
    parts: [{ src: 'wouBxOe3CD', turn: [0, 90, 0], fit: { x: 1.1 }, at: [0, -0.12, 0], color: swap(reddish, 0x6f7a80), paint: 0x6f7a80 }],
  },
  destroyer: {
    tris: 3200,
    radius: 0.95,
    bands: [['x', 0.55, 0.65]],
    parts: [{ src: 'cqV6mUkn7Ow', turn: [0, -90, 0], fit: { x: 2.4 }, at: [0, -0.02, 0], paint: 0xb6b6b6 }],
  },
  'landing-craft': {
    tris: 1100,
    radius: 0.55,
    bands: [['x', -0.3, -0.2]],
    parts: [
      { src: 'wouBxOe3CD', turn: [0, 90, 0], box: [1.35, 0.3, 0.72], at: [0, -0.1, 0], keep: (f) => /Black_Boat|Red_Boat/.test(f.mat) && f.piece.max[2] - f.piece.min[2] > 10, color: swap(reddish, 0x6f7a80), paint: 0x6f7a80 },
      box(0x6f7a80, [0.06, 0.26, 0.5], [0.62, 0.16, 0]),
      box(0x86929a, [0.2, 0.3, 0.3], [-0.5, 0.25, 0]),
      box(0x26333b, [0.02, 0.09, 0.24], [-0.4, 0.33, 0]),
    ],
  },
  submarine: {
    tris: 1348,
    radius: 0.65,
    bands: [['x', -0.45, -0.35]],
    parts: [{ src: 'dfSQmeuuYt3', turn: [0, 90, 0], fit: { x: 1.5 }, at: [0, -0.16, 0], paint: 0x456573 }],
  },
};

const crate = (x, z, s = 0.16, y = 0.08) => ({ src: '3OEFd1AWfa', fit: { y: s }, at: [x, y, z] });
const sacks = (x, z, len, turn = 0) => ({ src: 'LW3jwpPfiN', turn: [0, turn, 0], fit: turn % 180 ? { z: len } : { x: len }, at: [x, 0.08, z] });
const container = (x, z, turn = 0, src = 'h5RUr3vlcS', y = 0.08) => ({ src, turn: [0, turn, 0], fit: turn % 180 ? { z: 0.62 } : { x: 0.62 }, at: [x, y, z] });

const BUILDINGS = {
  headquarters: {
    tris: 4200,
    bands: [['y', 0.8, 0.86]],
    parts: [
      slab(3),
      { src: 'ppwtREejXg', turn: [0, 90, 0], box: [1.3, 1.25, 2.0], at: [-0.45, 0.08, 0], paint: 0xc4c4c4 },
      { src: 'eWEYV9ppUjv', fit: { y: 1.5 }, at: [0.85, 0.08, -0.95] },
      { src: 'V7XQDxF8JC', fit: { y: 0.45 }, at: [-0.45, 1.32, 0.5], pivot: 'spin' },
      box(0x3e3f3c, [0.95, 0.02, 0.95], [0.85, 0.09, 0.2]),
      box(0xe9ebe6, [0.1, 0.025, 0.5], [0.7, 0.092, 0.2]),
      box(0xe9ebe6, [0.1, 0.025, 0.5], [1.0, 0.092, 0.2]),
      box(0xe9ebe6, [0.3, 0.025, 0.1], [0.85, 0.092, 0.2]),
      sacks(0.85, 1.25, 0.8),
      flag(0.35, 1.25, 1.1),
    ],
  },
  'power-plant': {
    tris: 2600,
    bands: [['y', 0.3, 0.36]],
    parts: [
      slab(2),
      { src: '2J7L2oILiwP', fit: { x: 1.75 }, at: [-0.05, 0.08, 0.05], color: swap(reddish, 0x5d6468), paint: 0xebdcb7 },
      { src: 'K58RQ63qR5', fit: { x: 0.6 }, at: [-0.55, 0.08, 0.75] },
    ],
  },
  'resource-extractor': {
    tris: 3200,
    bands: [['y', 0.4, 0.46]],
    parts: [slab(2), { src: 'ilWoURnbZW', fit: { x: 1.3 }, at: [-0.2, 0.08, -0.15], paint: 0x3b4b8c }, container(0.62, 0.6, 90), crate(-0.6, 0.75), crate(-0.4, 0.78, 0.2)],
  },
  'oil-derrick': {
    tris: 2200,
    parts: [
      slab(2),
      { src: 'fZykGFywa5D', fit: { x: 1.3 }, at: [0, 0.08, -0.3] },
      { src: '5c41ysnNFio', fit: { y: 1.5 }, at: [0.6, 0.08, 0.55] },
      container(-0.4, 0.65),
      flag(-0.85, 0.2, 0.9),
    ],
  },
  barracks: {
    tris: 3600,
    clip: 0.98,
    bands: [['y', 0.42, 0.48]],
    parts: [
      slab(2),
      { src: 'vQANVbSE0v', turn: [0, 90, 0], fit: { y: 0.75 }, at: [0, 0.08, -0.35], paint: 0x686948 },
      { src: '5Q7qIrfDxA', turn: [0, 90, 0], fit: { y: 0.5 }, at: [-0.4, 0.08, 0.55], paint: 0x524d32 },
      sacks(0.55, 0.8, 0.6),
      crate(0.75, 0.45),
      flag(0.35, 0.55, 1.0),
    ],
  },
  'war-factory': {
    tris: 3200,
    bands: [['y', 0.62, 0.7]],
    parts: [
      slab(3),
      { src: 'aMjE4LE65Ae', turn: [0, 0, 0], box: [2.3, 1.3, 2.1], at: [-0.2, 0.08, -0.2], color: swap((c) => c[0] > 2 * c[2] && c[0] > c[1] * 1.8, 0xa0a49c), paint: 0xa0a49c },
      box(0x2c2e2b, [0.02, 0.6, 1.1], [0.96, 0.38, -0.2]),
      box(0xffc777, [0.03, 0.04, 1.1], [0.97, 0.72, -0.2], 'glow'),
      { src: 'DTQBuenKJY', turn: [0, 90, 0], fit: { x: 0.4 }, at: [1.15, 0.08, 1.1] },
      container(-0.9, 1.15),
      crate(0.3, 1.15, 0.22),
      crate(0.55, 1.2),
    ],
  },
  'repair-bay': {
    tris: 3400,
    parts: [
      slab(2),
      box(0x3e3f3c, [1.2, 0.02, 1.2], [0.2, 0.09, 0.1]),
      { src: 'aZFdGwasy60', turn: [0, -90, 0], fit: { y: 1.25 }, at: [0.1, 0.08, -0.35], paint: 0xc8cbd8 },
      { src: 'DTQBuenKJY', turn: [0, 90, 0], fit: { x: 0.4 }, at: [0.5, 0.1, 0.65] },
      container(0.4, -0.75, 0, 'vzzCNUB6Zn'),
      crate(-0.75, 0.7, 0.2),
      flag(0.85, 0.85, 0.9),
    ],
  },
  airfield: {
    tris: 3800,
    bands: [['y', 0.5, 0.56]],
    parts: [
      slab(3),
      box(0x3e3f3c, [2.86, 0.03, 1.3], [0, 0.1, 0.55]),
      ...[-1.1, -0.45, 0.2, 0.85].map((x) => box(0xe9ebe6, [0.3, 0.036, 0.05], [x, 0.1, 0.55])),
      ...[-1.3, -0.65, 0, 0.65, 1.3].map((x) => box(0x7fd0ff, [0.04, 0.05, 0.04], [x, 0.12, 1.25], 'glow')),
      { src: 'aMjE4LE65Ae', turn: [0, 90, 0], box: [1.1, 0.8, 1.05], at: [-0.75, 0.08, -0.85], color: swap((c) => c[0] > 2 * c[2] && c[0] > c[1] * 1.8, 0xa0a49c), paint: 0xa0a49c },
      { src: 'obYD8hWLTZ', box: [0.42, 1.25, 0.42], at: [0.95, 0.08, -0.95], paint: 0xc4c4c4 },
      { src: 'V7XQDxF8JC', fit: { y: 0.32 }, at: [0.3, 0.08, -0.9], pivot: 'spin' },
      { src: '6fyLMORhgGK', turn: [0, 90, 0], fit: { x: 0.8 }, at: [0.5, 0.12, 0.55] },
    ],
  },
  'naval-yard': {
    tris: 4200,
    parts: [
      box(0x6f6d66, [2.9, 0.14, 2.9], [0, 0.07, 0]),
      { src: 'aZFdGwasy60', turn: [0, -90, 0], fit: { y: 1.8 }, at: [0.9, 0.14, 0.4], paint: 0xc8cbd8 },
      container(-0.9, 0.9, 0, 'h5RUr3vlcS', 0.14),
      container(-0.9, 1.2, 0, 'vzzCNUB6Zn', 0.14),
      container(-0.9, 1.05, 0, 'h5RUr3vlcS', 0.42),
      { src: 'gyjF60t7CG', turn: [0, 90, 0], fit: { z: 1.5 }, at: [-0.8, 0.14, -0.55], paint: 0xc4c4c4 },
      flag(1.25, -1.25, 1.1),
    ],
    bands: [['y', 0.5, 0.56]],
  },
  'research-center': {
    tris: 3400,
    bands: [['y', 0.38, 0.44]],
    parts: [
      slab(2),
      { src: 'gyjF60t7CG', turn: [0, 0, 0], box: [1.75, 0.95, 1.1], at: [0, 0.08, 0.3], paint: 0xc4c4c4 },
      { src: '5iVbfDhRnN7', fit: { y: 0.95 }, at: [-0.4, 0.08, -0.55], pivot: 'spin' },
    ],
  },
  'radar-station': {
    tris: 3000,
    bands: [['y', 0.3, 0.35]],
    parts: [
      slab(2),
      { src: '0A3nGf2__Mt', fit: { y: 1.35 }, at: [0.15, 0.08, -0.1], color: mono(0xc4c8c4), pivot: 'spin' },
      { ...container(-0.55, 0.7), paint: 0x506329 },
      { src: 'K58RQ63qR5', fit: { x: 0.5 }, at: [0.6, 0.08, 0.75] },
      flag(-0.85, -0.8, 0.9),
    ],
  },
  'defense-turret': {
    tris: 1318,
    parts: [{ src: 'mNJ6poH7Cp', turn: [0, 90, 0], fit: { z: 0.95 }, turret: (f) => f.mesh.endsWith('Top'), paint: 0x8b8b8b }],
    bands: [['y', 0.32, 0.38, 'turret']],
  },
  bastion: {
    tris: 2600,
    parts: [
      slab(2),
      { src: 'hThPXDCbwl', turn: [0, 90, 0], fit: { z: 1.45 }, at: [0, 0.08, 0], turret: (f) => f.mesh.endsWith('Top'), paint: 0x8b8b8b },
      sacks(0, 0.85, 0.9),
      sacks(0, -0.85, 0.9),
    ],
    bands: [['y', 0.5, 0.58, 'turret']],
  },
  howitzer: {
    tris: 2400,
    parts: [
      slab(2),
      { src: 'mNJ6poH7Cp', turn: [0, 90, 0], fit: { z: 1.3 }, at: [0, 0.08, 0], turret: (f) => f.mesh.endsWith('Top'), paint: 0x8b8b8b },
      barrel(0.3, 1.15, 0.6, 0.045),
      sacks(0, 0.85, 0.9),
      crate(-0.7, 0.7, 0.22),
      crate(-0.7, -0.7, 0.22),
    ],
    bands: [['y', 0.5, 0.57, 'turret']],
  },
  'sam-site': {
    tris: 1504,
    parts: [{ src: 'RqnAj5N9fL', fit: { z: 0.85 }, turret: (f) => /Guns|Head|Middle/.test(f.mesh), paint: 0xaf7a00 }],
    bands: [['x', -0.12, -0.04, 'turret']],
  },
  'missile-launcher': {
    tris: 1900,
    parts: [
      slab(1),
      cylinder(CONCRETE, 0.36, 0.1, [0, 0.08, 0]),
      ...[-0.15, 0.15].map((z) => ({ src: '1Xid2Qhqn2s', turn: [0, 0, -55], fit: { x: 0.75 }, at: [0, 0.2, z], pivot: 'turret' })),
      Object.assign(box(0xffffff, [0.3, 0.12, 0.5], [0, 0.24, 0], 'team'), {}).map((f) => ({ ...f, pivot: 'turret' })),
    ],
  },
  wall: { tris: 24, parts: [box(0xa29f95, [0.98, 0.42, 0.98], [0, 0.21, 0]), box(0x8a877e, [1, 0.05, 1], [0, 0.44, 0])] },
  bunker: {
    tris: 3200,
    parts: [
      slab(2),
      box(0x9a978c, [1.35, 0.42, 1.35], [0, 0.29, 0]),
      box(0x7f7c72, [1.5, 0.08, 1.5], [0, 0.54, 0]),
      box(0x111111, [0.02, 0.08, 0.9], [0.68, 0.38, 0]),
      box(0x111111, [0.9, 0.08, 0.02], [0, 0.38, 0.68]),
      box(0xffffff, [0.5, 0.02, 0.5], [0, 0.59, 0], 'team'),
      sacks(0.86, 0, 1.3, 90),
      sacks(0, 0.86, 1.3),
    ],
  },
  'field-hospital': {
    tris: 3600,
    clip: 0.98,
    parts: [
      slab(2),
      { src: 'vQANVbSE0v', turn: [0, 90, 0], fit: { y: 0.8 }, at: [-0.05, 0.08, -0.4], color: (c, f) => (f.mat === 'Material.001' || f.mat === 'Material.005' ? hexColor(0xe4e2d8) : c) },
      box(0xd02a20, [0.34, 0.02, 0.1], [-0.05, 0.9, -0.4]),
      box(0xd02a20, [0.1, 0.02, 0.34], [-0.05, 0.9, -0.4]),
      { src: '4JxDoxLnRd', turn: [0, 90, 0], fit: { x: 0.8 }, at: [0.25, 0.08, 0.62], paint: 0x7d9143 },
      flag(-0.8, 0.7, 0.95),
    ],
  },
};

const PROPS = {
  pine: { tris: 132, parts: [{ src: '7y-42gTB94n', fit: { y: 1 }, color: swap((c) => c[1] > c[0] * 2, 0x4a7a33) }] },
  rock: { tris: 160, parts: [{ src: 'RtLRqYjfMs', fit: { y: 1 }, color: () => [0.75, 0.75, 0.75] }] },
  crystal: { tris: 90, parts: [{ src: 'WzWPKHFMkL', fit: { y: 1 }, color: mono(0xe0b040, 2.2) }] },
  ...Object.fromEntries(
    ['JgGLJH2iXj', 'yKo7F36Qk2', '1bt4yYKmuK', 'obYD8hWLTZ', 'XST1j6kYsL'].map((src, i) => [`city${i}`, { tris: 560, parts: [{ src, box: [1, 1, 1], color: swap((c) => c[1] > c[0] * 1.8, 0x8a8f96) }] }]),
  ),
};

const named = (prefix, set) => Object.fromEntries(Object.entries(set).map(([k, v]) => [`${prefix}:${k}`, v]));
export const MODELS = { ...named('u', UNITS), ...named('b', BUILDINGS), ...named('p', PROPS) };
