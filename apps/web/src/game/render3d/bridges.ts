import * as THREE from 'three';
import type { Bridge } from '@shadow-front/game-core';
import type { FogOfWarLayer } from './fow';
import { CONCRETE, DARK, IRON, Kit, STEEL, YELLOW } from './kit';

/** Road surface of a bridge above the plain (tiles). */
export const DECK_H = 0.07;
/** How far the deck reaches onto the banks. */
export const DECK_OVER = 0.75;

/** Standing bridge along +x: slab on piers, kerbs, railings, a pylon at each corner. */
function whole(L: number, W: number): Kit {
  const k = new Kit();
  const half = L / 2;
  k.box(CONCRETE, L, 0.16, W + 0.12, 0, DECK_H - 0.17, 0, 0.02).box(DARK, L - 0.02, 0.012, W - 0.3, 0, DECK_H - 0.012, 0, 0);
  for (let x = -half + 0.3; x < half - 0.2; x += 0.6) k.box(YELLOW, 0.28, 0.004, 0.04, x, DECK_H, 0, 0);
  for (const z of [-W / 2 + 0.06, W / 2 - 0.06]) {
    k.box(CONCRETE, L, 0.05, 0.16, 0, DECK_H - 0.01, z, 0.01);
    for (const y of [0.13, 0.22]) k.box(STEEL, L - 0.1, 0.025, 0.025, 0, DECK_H + y, z, 0);
    const n = Math.max(2, Math.round(L / 0.45));
    for (let i = 0; i <= n; i++) k.box(IRON, 0.04, 0.24, 0.04, -half + 0.08 + ((L - 0.16) * i) / n, DECK_H, z, 0);
    for (const x of [-half + 0.1, half - 0.1]) k.box(CONCRETE, 0.2, 0.42, 0.2, x, DECK_H - 0.05, z, 0.02).lamp(x, DECK_H + 0.37, z, 0.14);
  }
  const over = L - 2 * DECK_OVER;
  const piers = Math.max(1, Math.round(over / 1.8));
  for (let i = 0; i < piers; i++) {
    const x = -over / 2 + (over * (i + 0.5)) / piers;
    k.box(CONCRETE, 0.26, 0.62, W - 0.1, x, -0.68, 0, 0.04).box(CONCRETE, 0.4, 0.08, W + 0.06, x, DECK_H - 0.25, 0, 0.02);
  }
  return k;
}

/** What is left of it: a torn stub at each bank, broken piers and slabs in the water. */
function broken(L: number, W: number): Kit {
  const k = new Kit();
  const half = L / 2;
  for (const turn of [0, 180])
    k.at(0, 0, 0, turn, () => {
      k.box(CONCRETE, DECK_OVER, 0.16, W + 0.12, -half + DECK_OVER / 2, DECK_H - 0.17, 0, 0.02).box(DARK, DECK_OVER - 0.03, 0.012, W - 0.3, -half + DECK_OVER / 2, DECK_H - 0.012, 0, 0);
      for (const z of [-W / 2 + 0.06, W / 2 - 0.06]) k.box(CONCRETE, 0.2, 0.42, 0.2, -half + 0.1, DECK_H - 0.05, z, 0.02).box(STEEL, 0.5, 0.025, 0.025, -half + 0.4, DECK_H + 0.2, z, 0);
      // The next slab hangs down into the river, with bent rails.
      k.tilt(-half + DECK_OVER, DECK_H - 0.09, 0, -38, () => {
        k.box(CONCRETE, 0.62, 0.14, W - 0.25, 0.28, -0.06, -0.08, 0.02).box(DARK, 0.56, 0.012, W - 0.6, 0.27, 0.08, -0.08, 0);
        for (const z of [-0.5, -0.1, 0.35]) k.bar(IRON, 0.012, [0.55, 0, z], [0.8, 0.12, z + 0.05]);
      });
    });
  k.at(0.1, -0.36, 0.25, 28, () => k.tilt(0, 0, 0, 16, () => k.box(CONCRETE, 0.7, 0.14, W * 0.42, 0, 0, 0, 0.02).box(DARK, 0.62, 0.012, W * 0.32, 0, 0.14, 0, 0)));
  k.at(-0.2, -0.34, -W * 0.3, -35, () => k.tilt(0, 0, 0, -20, () => k.box(CONCRETE, 0.5, 0.13, 0.5, 0, 0, 0, 0.02)));
  k.box(CONCRETE, 0.24, 0.5, W * 0.3, 0.05, -0.62, -W * 0.12, 0.04);
  return k;
}

/** The bridges of the map: standing or in ruins. */
export class Bridges {
  readonly group = new THREE.Group();
  private readonly models: { bridge: Bridge; whole: THREE.Group; broken: THREE.Group }[] = [];

  constructor(bridges: readonly Bridge[], fow: FogOfWarLayer) {
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    fow.patch(solid);
    fow.patch(glow);
    for (const bridge of bridges) {
      const [length, width] = bridge.along === 'x' ? [bridge.w, bridge.h] : [bridge.h, bridge.w];
      const make = (kit: Kit) => {
        const g = new THREE.Group();
        for (const p of kit.build().parts) {
          const mesh = new THREE.Mesh(p.geometry, p.tint === 'glow' ? glow : solid);
          mesh.castShadow = mesh.receiveShadow = p.tint !== 'glow';
          g.add(mesh);
        }
        g.position.set(bridge.tx + bridge.w / 2, 0, bridge.ty + bridge.h / 2);
        if (bridge.along === 'y') g.rotation.y = Math.PI / 2;
        this.group.add(g);
        return g;
      };
      this.models.push({ bridge, whole: make(whole(length + 2 * DECK_OVER, width)), broken: make(broken(length + 2 * DECK_OVER, width)) });
    }
    this.update();
  }

  update(): void {
    for (const m of this.models) {
      m.whole.visible = !m.bridge.down;
      m.broken.visible = m.bridge.down;
    }
  }
}
