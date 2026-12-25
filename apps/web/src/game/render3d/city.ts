import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DARK, IRON, Kit, STEEL, WHITE, type Mat } from './kit';

/** Town houses, 1 × 1 tile and 1 high (scaled by the terrain): brick and plaster, white trim, rows of windows. */
const col = (hex: number): Mat => {
  const c = new THREE.Color(hex);
  return ['fixed', c.r, c.g, c.b];
};
const BRICK = col(0x8f4530);
const BRICK_DARK = col(0x6b3627);
const PLASTER = col(0xc8b48c);
const STONE = col(0x9b9384);
const SLATE = col(0x4a4c52);
const TILES = col(0x9c4a2c);
const PANE = col(0x26343f);

/** Windows on all four sides of a block with half size `r`. */
function rows(k: Kit, r: number, floors: number, y0: number, y1: number, n: number, trim: Mat): void {
  const step = (y1 - y0) / floors;
  for (let f = 0; f < floors; f++)
    for (const a of [0, 90, 180, 270])
      k.at(0, 0, 0, a, () => {
        for (let i = 0; i < n; i++) {
          const z = ((i + 0.5) / n - 0.5) * r * 1.8;
          const w = (r * 1.8) / n;
          k.box(trim, 0.02, step * 0.7, w * 0.66, r, y0 + step * (f + 0.15), z, 0).box(PANE, 0.03, step * 0.56, w * 0.46, r, y0 + step * (f + 0.22), z, 0);
        }
      });
}

const HOUSES: ((k: Kit) => void)[] = [
  (k) => {
    // Brick terrace with a tiled hip roof.
    k.box(STONE, 0.98, 0.1, 0.98, 0, 0, 0, 0).box(BRICK, 0.9, 0.62, 0.9, 0, 0.1, 0, 0).box(WHITE, 0.97, 0.05, 0.97, 0, 0.72, 0, 0);
    k.wedge(TILES, 1.0, 1.0, 0.34, 0.34, 0.24, 0, 0.77, 0, 0, 0).box(BRICK_DARK, 0.1, 0.26, 0.14, 0.24, 0.8, 0.2, 0);
    rows(k, 0.45, 2, 0.1, 0.72, 4, WHITE);
  },
  (k) => {
    // Plaster corner house with a flat roof.
    k.box(STONE, 0.96, 0.24, 0.96, 0, 0, 0, 0).box(PLASTER, 0.88, 0.62, 0.88, 0, 0.24, 0, 0).box(WHITE, 0.98, 0.05, 0.98, 0, 0.86, 0, 0).box(SLATE, 0.84, 0.03, 0.84, 0, 0.9, 0, 0);
    k.box(IRON, 0.2, 0.08, 0.16, 0.2, 0.92, -0.2, 0).box(BRICK_DARK, 0.12, 0.1, 0.2, -0.25, 0.92, 0.2, 0);
    rows(k, 0.44, 2, 0.26, 0.86, 4, WHITE);
  },
  (k) => {
    // Dark brick works with a gable roof.
    k.box(BRICK_DARK, 0.94, 0.66, 0.86, 0, 0, 0, 0).box(STONE, 0.98, 0.04, 0.9, 0, 0.36, 0, 0);
    k.loft(SLATE, [{ y: 0.66, x0: -0.5, x1: 0.5, z0: -0.49, z1: 0.49 }, { y: 0.96, x0: -0.5, x1: 0.5, z0: -0.03, z1: 0.03 }]).cyl(BRICK, 0.07, 0.05, 0.36, 0.3, 0.64, 0.26, 8);
    rows(k, 0.44, 2, 0.02, 0.64, 5, STONE);
  },
  (k) => {
    // Brick tower block with a stone crown.
    k.box(STONE, 0.94, 0.14, 0.94, 0, 0, 0, 0).box(BRICK, 0.82, 0.7, 0.82, 0, 0.14, 0, 0).box(WHITE, 0.9, 0.025, 0.9, 0, 0.83, 0, 0).box(STONE, 0.7, 0.09, 0.7, 0, 0.85, 0, 0).box(SLATE, 0.62, 0.06, 0.62, 0, 0.93, 0, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(WHITE, 0.07, 0.72, 0.07, x * 0.4, 0.14, z * 0.4, 0);
    rows(k, 0.41, 5, 0.14, 0.83, 4, WHITE);
  },
  (k) => {
    // Concrete office block with ribs.
    k.box(DARK, 0.86, 0.1, 0.86, 0, 0, 0, 0).box(STONE, 0.84, 0.8, 0.84, 0, 0.1, 0, 0).box(PLASTER, 0.92, 0.05, 0.92, 0, 0.9, 0, 0).box(STEEL, 0.24, 0.06, 0.24, 0.12, 0.94, 0.1, 0);
    rows(k, 0.42, 6, 0.1, 0.88, 5, PLASTER);
  },
];

export const HOUSE_KINDS = HOUSES.length;

export function houseGeometry(kind: number): THREE.BufferGeometry {
  const k = new Kit();
  HOUSES[kind](k);
  return mergeGeometries(k.build().parts.map((p) => p.geometry));
}
