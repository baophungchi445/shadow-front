import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BuildingTypeId, UnitTypeId } from '@shadow-front/shared-types';
import modelsUrl from './assets/models.glb?url';

/**
 * Ready-made models of the 3D battlefield (v0.21), all in one file built by tools/models/build.mjs (authors and
 * licences: assets/credits.json).
 *
 * Axes: +X forward, +Y up, +Z right-hand side; 1 unit = 1 tile. A model is split into parts so one InstancedMesh per
 * part can draw every unit of a type in one call:
 * - pivot: `hull` follows the body, `turret` turns with the weapon, `rotor` / `spin` rotate on their own,
 *          `thigh…` / `shin…` are a soldier's legs (the shin hangs on its thigh);
 * - tint:  `paint` is multiplied by the faction camouflage, `team` by the player colour, `fixed` keeps its colours,
 *          `glow` is unlit (windows, lights — bright at night so bloom picks them up).
 */
export type Pivot = 'hull' | 'turret' | 'rotor' | 'spin' | 'thighL' | 'thighR' | 'shinL' | 'shinR';
export type Tint = 'paint' | 'team' | 'fixed' | 'glow';

export interface ModelPart {
  pivot: Pivot;
  tint: Tint;
  /** Pivot position relative to the model origin (shins: relative to the hip). */
  origin: THREE.Vector3;
  /** Legs: how far the section leans forward in the model's own pose (radians). */
  rest: number;
  geometry: THREE.BufferGeometry;
}

export interface Model {
  parts: ModelPart[];
  /** Footprint radius (team ring under units). */
  radius: number;
}

const models = new Map<string, Model>();
let loading: Promise<void> | null = null;

/** Downloads the models once; must finish before a battlefield is created. */
export function loadModels(): Promise<void> {
  loading ??= new GLTFLoader().loadAsync(modelsUrl).then(
    (gltf) => {
      for (const node of gltf.scene.children) {
        const parts: ModelPart[] = node.children.map((child) => {
          const [pivot, tint] = (child.userData.part as string).split('|') as [Pivot, Tint];
          const geometry = (child as THREE.Mesh).geometry;
          geometry.computeVertexNormals();
          return { pivot, tint, origin: child.position.clone(), rest: (child.userData.rest as number) ?? 0, geometry };
        });
        const hips = new Map(parts.filter((p) => p.pivot.startsWith('thigh')).map((p) => [p.pivot.slice(-1), p.origin]));
        for (const p of parts) if (p.pivot.startsWith('shin')) p.origin.sub(hips.get(p.pivot.slice(-1))!);
        models.set(node.userData.id as string, { parts, radius: (node.userData.radius as number) ?? 0.5 });
      }
    },
    (e) => {
      // Let the next match try again.
      loading = null;
      throw e;
    },
  );
  return loading;
}

function model(id: string): Model {
  const m = models.get(id);
  if (!m) throw new Error(`No 3D model for ${id}`);
  return m;
}

export const unitModel = (type: UnitTypeId): Model => model(`u:${type}`);
export const buildingModel = (type: BuildingTypeId): Model => model(`b:${type}`);
/** Scenery with a single part, 1 tile high: pine, rock, crystal, city0…city4. */
export const propGeometry = (name: string): THREE.BufferGeometry => model(`p:${name}`).parts[0].geometry;
