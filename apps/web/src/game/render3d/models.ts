import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { UNITS, UNIT_IDS, isNation } from '@shadow-front/game-data';
import { fleetShip, shrunk } from './fleet';
import type { BuildingTypeId, FactionId, NationId, UnitTypeId } from '@shadow-front/shared-types';
import { structure } from './structures';
import { extra, force } from './forces';
import { oreTruck, vehicle } from './vehicles';
import { nationStructure } from './nationBuildings';
import { nationForce } from './nationForces';
import { nationShared } from './nationShared';
import { nationSoldier } from './nationSoldiers';
import modelsUrl from './assets/models.glb?url';

/**
 * Models of the 3D battlefield. Buildings (structures.ts), ground vehicles (vehicles.ts), soldiers, aircraft and
 * ships (forces.ts) are made in code; some scenery and the walls are ready-made models, in one file built by tools/models/build.mjs (authors and
 * licences: assets/credits.json).
 *
 * Axes: +X forward, +Y up, +Z right-hand side; 1 unit = 1 tile. A model is split into parts so one InstancedMesh per
 * part can draw every unit of a type in one call:
 * - pivot: `hull` follows the body, `turret` turns with the weapon, `rotor` / `spin` rotate on their own,
 *          `gun` is a turret's barrels (they recoil), `rotor2` turns the other way,
 *          machinery (v0.30): `belt` slides along its slope, `wheel` turns around z, `kiln` around its long axis, `dig` swings,
 *          `thigh…` / `shin…` are a soldier's legs (the shin hangs on its thigh);
 * - tint:  `paint` is multiplied by the faction camouflage, `team` by the player colour, `fixed` keeps its colours,
 *          `glow` is unlit (windows, lights — bright at night so bloom picks them up).
 */
export type Pivot = 'hull' | 'turret' | 'gun' | 'rotor' | 'rotor2' | 'spin' | 'belt' | 'wheel' | 'kiln' | 'dig' | 'thighL' | 'thighR' | 'shinL' | 'shinR';
export type Tint = 'paint' | 'team' | 'fixed' | 'glow';

export interface ModelPart {
  pivot: Pivot;
  tint: Tint;
  /** Pivot position relative to the model origin (shins: relative to the hip). */
  origin: THREE.Vector3;
  /** Legs: how far the section leans forward in the model's own pose (radians). Belts and kilns: their slope. */
  rest: number;
  geometry: THREE.BufferGeometry;
}

/** Top of a flag pole; `turret` = the point the flag turns around with the turret. */
export interface FlagMount {
  x: number;
  y: number;
  z: number;
  size: number;
  turret?: THREE.Vector3;
}

export interface Model {
  /** Name of the model: things with the same key are drawn together. */
  key: string;
  flags?: FlagMount[];
  parts: ModelPart[];
  /** Footprint radius (team ring under units). */
  radius: number;
  /** End of the gun: distance ahead and height. */
  muzzle?: [number, number];
  /** Mouths of smoking chimneys. */
  chimneys?: [number, number, number][];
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
          // Flat faces: every triangle gets its own corners.
          const geometry = (child as THREE.Mesh).geometry.toNonIndexed();
          geometry.computeVertexNormals();
          return { pivot, tint, origin: child.position.clone(), rest: (child.userData.rest as number) ?? 0, geometry };
        });
        const hips = new Map(parts.filter((p) => p.pivot.startsWith('thigh')).map((p) => [p.pivot.slice(-1), p.origin]));
        for (const p of parts) if (p.pivot.startsWith('shin')) p.origin.sub(hips.get(p.pivot.slice(-1))!);
        const id = node.userData.id as string;
        const m: Model = { key: id, parts, radius: (node.userData.radius as number) ?? 0.5 };
        models.set(id, m);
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

/** Models made in code are built when they are first needed. */
function made(id: string, build: () => Model | null): Model {
  let m = built.get(id);
  if (!m) {
    m = build() ?? model(id);
    m.key = id;
    built.set(id, m);
  }
  return m;
}
const built = new Map<string, Model>();

/** Finds the end of the barrels. */
function armed(m: Model | null): Model | null {
  if (!m) return null;
  const guns = m.parts.filter((p) => p.pivot === 'gun');
  const from = guns.length ? guns : m.parts.filter((p) => p.pivot === 'turret');
  for (const p of from) {
    const pos = p.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + p.origin.x;
      if (!m.muzzle || x > m.muzzle[0]) m.muzzle = [x, pos.getY(i) + p.origin.y];
    }
  }
  return m;
}

/** Unit as `faction` builds it: nations have their own vehicles, aircraft, ships and uniforms. */
export function unitModel(type: UnitTypeId, faction?: FactionId, loaded = true): Model {
  if (type === 'ore-truck') return made(loaded ? 'u:ore-truck' : 'u:ore-truck:empty', () => oreTruck(loaded));
  const own = UNITS[type].faction ?? faction;
  const n: NationId | null = own && isNation(own) ? own : null;
  if (type === 'carrier-jet') {
    const jet = UNIT_IDS.find((u) => n && UNITS[u].faction === n && UNITS[u].replaces === 'fighter-jet') ?? 'fighter-jet';
    return made(`u:${type}:${n ?? ''}`, () => shrunk(unitModel(jet, faction)));
  }
  return made(n ? `u:${type}:${n}` : `u:${type}`, () =>
    armed((fleetShip(type, n) ?? (n && (nationForce(type) ?? nationSoldier(type, n) ?? nationShared(type, n)))) || (vehicle(type) ?? force(type))),
  );
}
/** Models of things that are not units: parachute, transport plane. */
export const extraModel = (name: Parameters<typeof extra>[0]): Model => made(`x:${name}`, () => extra(name));
export function buildingModel(type: BuildingTypeId, faction?: FactionId): Model {
  const n = faction && isNation(faction) ? faction : null;
  return made(n ? `b:${type}:${n}` : `b:${type}`, () => (n && nationStructure(type, n)) || structure(type));
}
/** Scenery with a single part, 1 tile high: pine, rock, crystal, city0…city4. */
export const propGeometry = (name: string): THREE.BufferGeometry => model(`p:${name}`).parts[0].geometry;
