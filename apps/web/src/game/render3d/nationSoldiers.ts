import type { NationId, UnitTypeId } from '@shadow-front/shared-types';
import { AMBER, BLACK, BRASS, DARK, GLASS, IRON, Kit, PAINT, PAINT_DARK, SAND, STEEL, TEAM, WHITE, YELLOW, type Mat } from './kit';
import { CROSS, GREEN, LAMP, SKIN, arms, body, pack } from './forces';
import { LEAFY, col } from './nationForces';
import type { Model } from './models';

/** v0.28: soldiers of the nations: own headgear, vest, pack and rifle, and one special force each. */

const WOOD = col(0x8a4f24);
const X = 0.004;

/** Headgear in the nation's shape; `mat` replaces the usual colour (medics white, engineers yellow). */
const HEAD: Record<NationId, (k: Kit, mat?: Mat) => void> = {
  // High-cut helmet with ear protection and goggles pushed up.
  usa(k, mat = col(0xa08c66)) {
    k.dome(mat, 0.082, X, 0.618, 0, 0.95, 12).box(mat, 0.13, 0.03, 0.14, X - 0.012, 0.6, 0, 0.02).box(BLACK, 0.03, 0.03, 0.115, 0.068, 0.65, 0, 0.008).box(AMBER, 0.006, 0.018, 0.09, 0.085, 0.656, 0, 0);
    for (const s of [-1, 1]) k.rod(DARK, 'z', 0.03, 0.03, 0.025, X, 0.6, s * 0.072, 8);
    k.box(TEAM, 0.05, 0.012, 0.06, -0.03, 0.69, 0, 0);
  },
  // Round helmet over a balaclava.
  russia(k, mat = col(0x4d5a35)) {
    k.dome(mat, 0.09, X, 0.6, 0, 1.08, 12).cyl(mat, 0.09, 0.092, 0.02, X, 0.59, 0, 12).box(BLACK, 0.112, 0.06, 0.106, 0.014, 0.553, 0, 0.02).box(SKIN, 0.01, 0.02, 0.07, 0.068, 0.598, 0, 0);
    k.cyl(TEAM, 0.092, 0.091, 0.016, X, 0.612, 0, 12);
  },
  // Helmet with a flared rim at the back and sides, red star.
  china(k, mat = col(0x4f6f63)) {
    k.dome(mat, 0.08, X, 0.622, 0, 0.92, 12).cyl(mat, 0.108, 0.08, 0.034, X - 0.008, 0.592, 0, 12).cyl(TEAM, 0.082, 0.081, 0.014, X, 0.626, 0, 12).rod(CROSS, 'x', 0.02, 0.02, 0.012, 0.083, 0.652, 0, 5);
  },
  // Cloth-covered helmet with a brim and leaves in the band.
  uk(k, mat = col(0x6f6a45)) {
    k.dome(mat, 0.086, X, 0.61, 0, 0.86, 10).cyl(mat, 0.102, 0.088, 0.016, X, 0.602, 0, 10).cyl(TEAM, 0.09, 0.089, 0.016, X, 0.618, 0, 10);
    if (mat[1] < 0.4) for (const a of [40, 110, 170, 230, 310]) k.at(X, 0.63, 0, a, () => k.box(LEAFY, 0.02, 0.035, 0.03, 0.082, 0, 0, 0.006));
  },
  // Tall narrow helmet with a crest line, scarf at the neck.
  france(k, mat = col(0x4d5a66)) {
    k.dome(mat, 0.078, X, 0.612, 0, 1.2, 12).cyl(mat, 0.092, 0.08, 0.02, X, 0.598, 0, 12).box(mat, 0.13, 0.02, 0.018, X, 0.695, 0, 0.006).cyl(TEAM, 0.082, 0.081, 0.018, X, 0.616, 0, 12).cyl(SAND, 0.06, 0.05, 0.035, X, 0.53, 0, 9);
  },
  // The pith helmet: wide sloping brim, gold star on red.
  vietnam(k, mat = col(0x47662f)) {
    k.cyl(mat, 0.155, 0.088, 0.034, X, 0.6, 0, 14).cyl(mat, 0.088, 0.078, 0.03, X, 0.632, 0, 14).dome(mat, 0.078, X, 0.662, 0, 0.62, 14).cyl(TEAM, 0.09, 0.088, 0.014, X, 0.63, 0, 14).rod(CROSS, 'x', 0.02, 0.02, 0.012, 0.084, 0.655, 0, 10).rod(BRASS, 'x', 0.012, 0.012, 0.016, 0.085, 0.655, 0, 5);
  },
};

const VESTS: Record<NationId, Mat> = {
  usa: col(0x8a7650), russia: col(0x353d28), china: col(0x2f4a44), uk: col(0x5d5434), france: col(0x343f4a), vietnam: col(0x5e5a2c),
};

function rifle(k: Kit, n: NationId, extra = 0, scope = false): void {
  const y = 0.43;
  const z = 0.07;
  const barrel = (x: number, len: number, r = 0.012) => k.on('gun', 0, 0, 0, () => k.rod(IRON, 'x', r, r, len, x + len / 2, y + 0.008, z, 6).rod(DARK, 'x', r * 1.6, r * 1.6, 0.04, x + len, y + 0.008, z, 6));
  const mag = (mat: Mat, x: number, tilt = 0) => k.tilt(x, y - 0.03, z, tilt, () => k.box(mat, 0.034, 0.09, 0.026, 0, -0.08, 0, 0.006));
  if (n === 'russia' || n === 'vietnam') {
    // Wooden furniture and the curved magazine.
    k.box(DARK, 0.16, 0.045, 0.034, 0.08, y - 0.018, z, 0.008).box(WOOD, 0.13, 0.05, 0.03, -0.05, y - 0.045, z, 0.01).box(WOOD, 0.09, 0.034, 0.036, 0.19, y - 0.012, z, 0.008);
    mag(n === 'russia' ? BLACK : IRON, 0.11, 14);
    k.tilt(0.135, y - 0.1, z, 38, () => k.box(n === 'russia' ? BLACK : IRON, 0.032, 0.05, 0.026, 0, -0.03, 0, 0.006));
    barrel(0.23, 0.17 + extra);
    if (n === 'russia') k.box(BLACK, 0.05, 0.03, 0.022, 0.06, y + 0.03, z, 0.004);
  } else if (n === 'usa') {
    k.box(DARK, 0.18, 0.05, 0.034, 0.09, y - 0.02, z, 0.008).box(SAND, 0.09, 0.05, 0.03, -0.06, y - 0.03, z, 0.01).box(SAND, 0.12, 0.036, 0.04, 0.22, y - 0.01, z, 0.006);
    mag(SAND, 0.12);
    barrel(0.28, 0.1 + extra);
    k.box(BLACK, 0.06, 0.035, 0.026, 0.09, y + 0.03, z, 0.006);
  } else if (n === 'france') {
    // Bullpup with the long carrying handle.
    k.box(DARK, 0.3, 0.05, 0.036, 0.07, y - 0.02, z, 0.01).box(BLACK, 0.2, 0.016, 0.02, 0.1, y + 0.06, z, 0.004).box(BLACK, 0.016, 0.05, 0.02, 0.01, y + 0.02, z, 0).box(BLACK, 0.016, 0.05, 0.02, 0.19, y + 0.02, z, 0);
    mag(BLACK, -0.03);
    barrel(0.22, 0.12 + extra);
  } else {
    // Bullpups: green with a big sight (UK), black with a drum (China).
    const mat = n === 'uk' ? col(0x5a5f44) : BLACK;
    k.box(mat, 0.28, 0.058, 0.038, 0.05, y - 0.028, z, 0.01).box(DARK, 0.1, 0.03, 0.04, 0.22, y - 0.008, z, 0.006);
    if (n === 'uk') { k.rod(BLACK, 'x', 0.018, 0.022, 0.12, 0.1, y + 0.05, z, 8); mag(BLACK, -0.02); }
    else k.rod(DARK, 'z', 0.042, 0.042, 0.04, -0.01, y - 0.07, z, 12).box(BLACK, 0.12, 0.014, 0.018, 0.1, y + 0.045, z, 0);
    barrel(0.26, 0.12 + extra);
  }
  if (scope) k.rod(BLACK, 'x', 0.018, 0.024, 0.14, 0.08, y + 0.07, z, 8).bar(DARK, 0.007, [0.3, y, z], [0.33, y - 0.13, z - 0.05]).bar(DARK, 0.007, [0.3, y, z], [0.33, y - 0.13, z + 0.05]);
}

const KIT_PACK: Record<NationId, (k: Kit) => void> = {
  usa: (k) => { pack(k, col(0x9a8560)); k.bar(DARK, 0.006, [-0.14, 0.5, 0.07], [-0.16, 0.78, 0.07], 4); },
  russia: (k) => { k.box(col(0x3f4a2c), 0.08, 0.13, 0.16, -0.115, 0.4, 0, 0.025).rod(LEAFY, 'z', 0.036, 0.036, 0.22, -0.11, 0.35, 0, 8).rod(IRON, 'x', 0.035, 0.035, 0.012, -0.16, 0.46, 0, 10); },
  china: (k) => { k.box(col(0x3f5f55), 0.1, 0.2, 0.16, -0.125, 0.35, 0, 0.04).box(CROSS, 0.02, 0.035, 0.06, -0.172, 0.46, 0, 0); },
  uk: (k) => { k.box(col(0x6a6340), 0.12, 0.23, 0.2, -0.135, 0.34, 0, 0.03).rod(SAND, 'z', 0.035, 0.035, 0.2, -0.13, 0.3, 0, 8); },
  france: (k) => { k.box(col(0x46525e), 0.09, 0.18, 0.15, -0.12, 0.36, 0, 0.03).rod(col(0x2e3944), 'z', 0.034, 0.034, 0.19, -0.115, 0.56, 0, 8); },
  // Rice roll across the chest, canteen, branches on the back.
  vietnam: (k) => {
    k.box(col(0x5a6b34), 0.09, 0.15, 0.17, -0.12, 0.37, 0, 0.03).bar(SAND, 0.028, [0.09, 0.5, -0.09], [0.1, 0.35, 0.1], 7).cyl(LEAFY, 0.03, 0.03, 0.07, -0.02, 0.27, -0.125, 8);
    for (const z of [-0.05, 0, 0.05]) k.bar(LEAFY, 0.013, [-0.14, 0.5, z], [-0.18, 0.64, z * 2.1], 3);
  },
};

const LAUNCH: Record<NationId, (k: Kit) => void> = {
  // Javelin: thick tube with end caps and a square sight.
  usa: (k) => { k.rod(col(0x5b6040), 'x', 0.06, 0.06, 0.44, 0.04, 0.6, 0.13, 12).box(BLACK, 0.11, 0.11, 0.08, 0.1, 0.56, 0.06, 0.012).box(GLASS, 0.012, 0.05, 0.04, 0.158, 0.6, 0.06, 0); for (const x of [-0.18, 0.26]) k.rod(BLACK, 'x', 0.074, 0.074, 0.05, x, 0.6, 0.13, 12); k.on('gun', 0, 0, 0, () => k.rod(DARK, 'x', 0.05, 0.05, 0.02, 0.29, 0.6, 0.13, 10)); },
  // Kornet: long green tube with bipod.
  russia: (k) => { k.rod(LEAFY, 'x', 0.052, 0.052, 0.6, 0.06, 0.6, 0.13, 12).rod(CROSS, 'x', 0.054, 0.054, 0.03, 0.28, 0.6, 0.13, 12).rod(IRON, 'x', 0.07, 0.05, 0.08, -0.26, 0.6, 0.13, 10).box(DARK, 0.12, 0.05, 0.05, 0.08, 0.53, 0.08, 0.01); k.on('gun', 0, 0, 0, () => k.rod(DARK, 'x', 0.045, 0.045, 0.02, 0.37, 0.6, 0.13, 10)); },
  china: (k) => { k.box(col(0x3f5f55), 0.46, 0.1, 0.1, 0.05, 0.55, 0.13, 0.014).box(BLACK, 0.012, 0.075, 0.075, 0.284, 0.56, 0.13, 0).box(BLACK, 0.07, 0.07, 0.05, 0.12, 0.64, 0.09, 0.01).box(YELLOW, 0.03, 0.103, 0.103, -0.1, 0.549, 0.13, 0); k.on('gun', 0, 0, 0, () => k.rod(CROSS, 'x', 0.03, 0.01, 0.04, 0.3, 0.6, 0.13, 8)); },
  uk: (k) => { k.rod(col(0x6a6340), 'x', 0.05, 0.05, 0.4, 0.02, 0.6, 0.13, 8).rod(col(0x6a6340), 'x', 0.085, 0.085, 0.09, 0.25, 0.6, 0.13, 8).rod(col(0x6a6340), 'x', 0.085, 0.085, 0.07, -0.2, 0.6, 0.13, 8).box(BLACK, 0.08, 0.06, 0.04, 0.06, 0.65, 0.09, 0.01); k.on('gun', 0, 0, 0, () => k.rod(DARK, 'x', 0.06, 0.06, 0.02, 0.3, 0.6, 0.13, 8)); },
  france: (k) => { k.rod(col(0x46525e), 'x', 0.055, 0.055, 0.34, 0.12, 0.6, 0.13, 12).rod(BLACK, 'x', 0.04, 0.04, 0.24, -0.16, 0.6, 0.13, 12).box(BLACK, 0.12, 0.09, 0.07, 0.12, 0.63, 0.08, 0.012); k.on('gun', 0, 0, 0, () => k.rod(col(0x1f3f8f), 'x', 0.05, 0.012, 0.08, 0.33, 0.6, 0.13, 10)); },
  // B41: thin pipe, wooden sleeve and the big pointed grenade.
  vietnam: (k) => { k.rod(IRON, 'x', 0.028, 0.028, 0.56, 0, 0.6, 0.13, 10).rod(WOOD, 'x', 0.042, 0.042, 0.16, -0.06, 0.6, 0.13, 10).rod(IRON, 'x', 0.06, 0.028, 0.09, -0.3, 0.6, 0.13, 10).box(DARK, 0.03, 0.07, 0.025, 0.08, 0.52, 0.13, 0.006); k.on('gun', 0, 0, 0, () => k.rod(LEAFY, 'x', 0.03, 0.062, 0.09, 0.31, 0.6, 0.13, 10).rod(LEAFY, 'x', 0.062, 0.006, 0.15, 0.43, 0.6, 0.13, 10)); },
};

const hold = (k: Kit) => arms(k, [0.2, 0.42, 0.03], [0.07, 0.4, 0.08]);

const COMMON: Partial<Record<UnitTypeId, (k: Kit, n: NationId) => void>> = {
  rifleman(k, n) {
    body(k, VESTS[n]);
    HEAD[n](k);
    KIT_PACK[n](k);
    hold(k);
    rifle(k, n);
  },
  'at-soldier'(k, n) {
    body(k, VESTS[n]);
    HEAD[n](k);
    LAUNCH[n](k);
    for (const z of [-0.055, 0.02]) k.cyl(n === 'usa' ? SAND : LEAFY, 0.03, 0.03, 0.22, -0.12, 0.36, z, 8).cyl(n === 'vietnam' ? BRASS : CROSS, 0.03, 0.004, 0.06, -0.12, 0.58, z, 8);
    arms(k, [0.2, 0.54, 0.06], [0.05, 0.52, 0.13]);
  },
  sniper(k, n) {
    body(k, VESTS[n]);
    // Camouflage cape of the local ground; Vietnam: conical hat and palm leaves.
    const cape = { usa: col(0xa8956a), russia: col(0x4a5530), china: col(0x4a6a5a), uk: col(0x5f6a34), france: col(0x7b6f52), vietnam: col(0x3f6b2a) }[n];
    if (n === 'vietnam') k.cyl(col(0xc9b06a), 0.16, 0.008, 0.1, X, 0.62, 0, 16).cyl(TEAM, 0.105, 0.09, 0.012, X, 0.658, 0, 16);
    else k.dome(cape, 0.09, -0.004, 0.6, 0, 1.05, 8);
    k.wedge(cape, 0.1, 0.27, 0.06, 0.16, 0.3, -0.095, 0.26, 0, 0.03, 0.03).box(TEAM, 0.05, 0.03, 0.2, -0.1, 0.5, 0, 0.01);
    for (let i = 0; i < 7; i++) k.bar(cape, 0.013, [-0.1, 0.42 + (i % 3) * 0.05, -0.1 + i * 0.033], [-0.17, 0.4 + (i % 2) * 0.12, -0.14 + i * 0.047], 3);
    arms(k, [0.25, 0.42, 0.03], [0.07, 0.4, 0.08]);
    rifle(k, n, 0.2, true);
  },
  medic(k, n) {
    body(k, WHITE);
    HEAD[n](k, WHITE);
    k.box(CROSS, 0.012, 0.024, 0.07, 0.083, 0.625, 0, 0).box(CROSS, 0.012, 0.06, 0.024, 0.083, 0.607, 0, 0);
    k.box(n === 'vietnam' ? col(0x6d7a42) : n === 'russia' ? col(0x4d5a35) : WHITE, 0.11, 0.2, 0.2, -0.13, 0.35, 0, 0.025).box(WHITE, 0.012, 0.14, 0.14, -0.183, 0.38, 0, 0).box(CROSS, 0.014, 0.12, 0.04, -0.187, 0.39, 0, 0).box(CROSS, 0.014, 0.04, 0.12, -0.187, 0.43, 0, 0);
    arms(k, [0.16, 0.36, -0.06], [0.06, 0.24, 0.17]);
    k.box(WHITE, 0.17, 0.12, 0.07, 0.06, 0.1, 0.18, 0.015).box(CROSS, 0.08, 0.03, 0.074, 0.06, 0.145, 0.18, 0).box(CROSS, 0.03, 0.08, 0.074, 0.06, 0.12, 0.18, 0);
  },
  engineer(k, n) {
    body(k, { usa: col(0xe07a1c), russia: col(0xc9601a), china: col(0xd8a01c), uk: col(0xc8d81f), france: col(0x2456a8), vietnam: col(0x4a6fa0) }[n]);
    HEAD[n](k, n === 'uk' ? WHITE : n === 'vietnam' ? undefined : YELLOW);
    k.box(LAMP, 0.02, 0.03, 0.035, 0.088, 0.64, 0, 0);
    if (n === 'vietnam') {
      // Shovel and a basket of earth.
      k.cyl(SAND, 0.06, 0.09, 0.14, -0.14, 0.36, 0, 10).bar(WOOD, 0.013, [0.2, 0.02, -0.06], [0.14, 0.62, -0.06], 6).box(STEEL, 0.012, 0.12, 0.08, 0.2, 0, -0.06, 0.004);
      arms(k, [0.17, 0.4, -0.05], [0.07, 0.25, 0.17]);
    } else {
      for (const z of [-0.045, 0.045]) k.cyl(z < 0 ? CROSS : STEEL, 0.042, 0.042, 0.18, -0.12, 0.35, z, 8).dome(BRASS, 0.04, -0.12, 0.53, z, 0.7, 8);
      arms(k, [0.18, 0.4, -0.04], [0.07, 0.25, 0.17]);
      k.bar(STEEL, 0.016, [0.14, 0.33, -0.04], [0.26, 0.5, -0.04]).box(STEEL, 0.07, 0.04, 0.03, 0.265, 0.49, -0.04, 0.008);
    }
    k.box(n === 'france' ? col(0x1f3f8f) : CROSS, 0.2, 0.09, 0.08, 0.07, 0.11, 0.18, 0.015).box(STEEL, 0.1, 0.02, 0.02, 0.07, 0.215, 0.18, 0);
  },
};

const NAVY = col(0x1d2a38);
const SPECIAL: Partial<Record<UnitTypeId, (k: Kit) => void>> = {
  // Four green eyes, diving tanks.
  'navy-seal'(k) {
    body(k, NAVY);
    HEAD.usa(k, col(0x2b3440));
    k.box(BLACK, 0.05, 0.03, 0.1, 0.1, 0.61, 0, 0.006);
    for (const z of [-0.042, -0.015, 0.015, 0.042]) k.rod(GREEN, 'x', 0.013, 0.013, 0.012, 0.13, 0.624, z, 8);
    for (const z of [-0.042, 0.042]) k.cyl(STEEL, 0.038, 0.038, 0.2, -0.12, 0.35, z, 10).dome(BLACK, 0.036, -0.12, 0.55, z, 0.7, 10);
    hold(k);
    rifle(k, 'usa', 0.04, true);
  },
  // Steel visor, heavy plates.
  spetsnaz(k) {
    body(k, col(0x22261f));
    k.dome(col(0x3a4038), 0.092, X, 0.6, 0, 1.1, 12).box(col(0x3a4038), 0.05, 0.12, 0.13, 0.06, 0.555, 0, 0.018).box(GLASS, 0.012, 0.028, 0.1, 0.088, 0.62, 0, 0).cyl(TEAM, 0.094, 0.093, 0.016, X, 0.655, 0, 12);
    for (const s of [-1, 1]) k.box(col(0x2b3028), 0.13, 0.09, 0.07, 0, 0.47, s * 0.14, 0.02);
    k.box(col(0x2b3028), 0.06, 0.17, 0.18, 0.09, 0.36, 0, 0.02);
    KIT_PACK.russia(k);
    hold(k);
    rifle(k, 'russia');
    k.rod(BLACK, 'x', 0.024, 0.024, 0.13, 0.42, 0.438, 0.07, 8);
  },
  // Blue-grey marines with goggles and fins on the back.
  'sea-dragon'(k) {
    body(k, col(0x27485e));
    HEAD.china(k, col(0x3f6680));
    k.box(BLACK, 0.03, 0.04, 0.11, 0.07, 0.6, 0, 0.008).box(['glow', 0.3, 1.4, 2.4], 0.008, 0.022, 0.09, 0.088, 0.608, 0, 0);
    for (const z of [-0.045, 0.045]) k.box(BLACK, 0.02, 0.24, 0.075, -0.13, 0.36, z, 0.008).box(CROSS, 0.022, 0.05, 0.076, -0.13, 0.36, z, 0);
    hold(k);
    rifle(k, 'china', 0.05);
  },
  // Black kit, gas mask, sand beret.
  'sas-trooper'(k) {
    body(k, BLACK);
    k.cyl(SAND, 0.07, 0.092, 0.034, -0.002, 0.645, 0.012, 12).cyl(SAND, 0.092, 0.05, 0.022, -0.008, 0.678, 0.016, 12).box(TEAM, 0.012, 0.03, 0.03, 0.078, 0.66, -0.03, 0);
    k.box(BLACK, 0.07, 0.085, 0.1, 0.04, 0.56, 0, 0.02).rod(DARK, 'x', 0.034, 0.03, 0.05, 0.095, 0.572, 0, 10);
    for (const s of [-1, 1]) k.rod(AMBER, 'x', 0.021, 0.021, 0.012, 0.078, 0.618, s * 0.026, 10);
    k.box(DARK, 0.09, 0.16, 0.16, -0.12, 0.37, 0, 0.02).hoop(SAND, 0.05, 0.012, -0.12, 0.55, 0);
    hold(k);
    rifle(k, 'usa', 0.02);
    k.rod(BLACK, 'x', 0.022, 0.022, 0.12, 0.42, 0.438, 0.07, 8);
  },
  // White kepi, green and red epaulettes, blue sash.
  legionnaire(k) {
    body(k, col(0x6b6a4a));
    k.cyl(WHITE, 0.078, 0.074, 0.085, X, 0.625, 0, 14).cyl(WHITE, 0.074, 0.074, 0.008, X, 0.71, 0, 14).box(BLACK, 0.06, 0.012, 0.11, 0.09, 0.622, 0, 0.004).cyl(BRASS, 0.08, 0.08, 0.01, X, 0.632, 0, 14);
    for (const s of [-1, 1]) k.box(col(0x1f6a34), 0.12, 0.022, 0.09, 0, 0.537, s * 0.115, 0.008).box(CROSS, 0.125, 0.03, 0.03, 0, 0.51, s * 0.17, 0.008);
    k.cyl(col(0x1f3f8f), 0.1, 0.1, 0.05, 0, 0.335, 0, 10);
    KIT_PACK.france(k);
    hold(k);
    rifle(k, 'france', 0.04);
  },
  // Chequered scarf, dark cloth, satchel charges; no helmet.
  'dac-cong'(k) {
    body(k, col(0x2c3a24));
    k.dome(BLACK, 0.066, X, 0.632, 0, 0.8, 10).cyl(WHITE, 0.07, 0.068, 0.026, X, 0.628, 0, 12);
    for (let i = 0; i < 8; i++) k.at(X, 0.63, 0, i * 45, () => k.box(BLACK, 0.006, 0.022, 0.024, 0.07, 0, 0, 0));
    k.cyl(WHITE, 0.066, 0.052, 0.04, X, 0.528, 0, 10).box(BLACK, 0.05, 0.12, 0.05, 0.075, 0.41, -0.05, 0.01).box(WHITE, 0.052, 0.02, 0.052, 0.076, 0.44, -0.05, 0);
    for (const z of [-0.05, 0.05]) k.box(col(0x7a6a3a), 0.09, 0.11, 0.085, -0.115, 0.36, z, 0.014).box(BLACK, 0.094, 0.014, 0.09, -0.115, 0.41, z, 0);
    for (let i = 0; i < 5; i++) k.bar(LEAFY, 0.012, [-0.1, 0.47, -0.08 + i * 0.04], [-0.15, 0.62 - (i % 2) * 0.05, -0.12 + i * 0.06], 3);
    hold(k);
    rifle(k, 'vietnam', -0.04);
    k.box(PAINT_DARK, 0.02, 0.1, 0.02, 0.02, 0.24, -0.12, 0.004).box(PAINT, 0.02, 0.05, 0.026, 0.02, 0.32, -0.12, 0.004);
  },
};

/** Soldier in the nation's uniform, or null when `type` is not a soldier with one. */
export function nationSoldier(type: UnitTypeId, n: NationId): Model | null {
  const make = SPECIAL[type] ?? COMMON[type];
  if (!make) return null;
  const k = new Kit();
  make(k, n);
  const m = k.build(0.21);
  // A shin hangs on its thigh.
  for (const p of m.parts) if (p.pivot.startsWith('shin')) p.origin.sub(m.parts.find((t) => t.pivot === `thigh${p.pivot.slice(-1)}`)!.origin);
  return m;
}
