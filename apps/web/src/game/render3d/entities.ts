import * as THREE from 'three';
import { deckHeight } from './fleet';
import { isPlane, type Building, type Entity, type Unit, type World } from '@shadow-front/game-core';
import type { EntityId, FactionId, UnitTypeId } from '@shadow-front/shared-types';
import { POWERS, UNITS, isNation } from '@shadow-front/game-data';
import type { LastSeen } from '../GameController';
import { buildingModel, extraModel, unitModel, type Model, type ModelPart } from './models';
import { NationFlags } from './nationCloth';
import type { FogOfWarLayer } from './fow';
import { armour } from './surface';
import { WATER_Y, type Terrain } from './terrain';

/** Flight altitude (tiles) of air units. */
const ALTITUDE: Partial<Record<UnitTypeId, number>> = {
  'attack-helicopter': 2.2,
  gunship: 2.5,
  'transport-helicopter': 2.3,
  'recon-drone': 3.0,
  'kamikaze-drone': 2.4,
  'fighter-jet': 3.8,
  'carrier-jet': 3.4,
  bomber: 3.5,
  'aw159-wildcat': 2.4,
  'ka52-alligator': 2.4,
  'mi24-hind': 2.4,
};

/** Faction camouflage (multiplied into `paint` parts). */
const CAMO: Record<FactionId, number> = {
  western: 0x7d8a4e,
  eastern: 0x66785e,
  pacific: 0x71848f,
  desert: 0xb39a6a,
  iron: 0x5b5d60,
  usa: 0xb59d6c,
  russia: 0x4f6138,
  china: 0x5d8078,
  uk: 0x6f6a42,
  france: 0x7a7458,
  vietnam: 0x47702f,
};
/** Ships are navy grey whatever the faction. */
const NAVY = new THREE.Color(0x8b959c);
const BUILDING_PAINT: Record<FactionId, number> = {
  western: 0x7d8a5c,
  eastern: 0x74845c,
  pacific: 0x8a9aa6,
  desert: 0xb8a078,
  iron: 0x7c7f86,
  usa: 0xb8a988,
  russia: 0x7a7b72,
  china: 0xa59a86,
  uk: 0x857a6c,
  france: 0xb5aa8c,
  vietnam: 0x9a8b62,
};

/** Vehicle paint: faction camouflage; the player's colour comes from the panels. */
export const unitPaint = (faction: FactionId, color: number) =>
  new THREE.Color(CAMO[faction] ?? CAMO.western).lerp(new THREE.Color(color), 0.06);
/** Uniforms: camouflage with a clear touch of the player's colour, as soldiers are small on screen (nations: their own cloth). */
export const uniformPaint = (faction: FactionId, color: number) =>
  new THREE.Color(CAMO[faction] ?? CAMO.western).lerp(new THREE.Color(color), isNation(faction) ? 0.05 : 0.22);
export const buildingPaint = (faction: FactionId, color: number) =>
  new THREE.Color(BUILDING_PAINT[faction] ?? BUILDING_PAINT.western).lerp(new THREE.Color(color), 0.05);

export interface EntityPos {
  x: number;
  y: number;
  /** World Y (height). */
  h: number;
}

const WHITE = new THREE.Color(1, 1, 1);
const WRECK = new THREE.Color(0.13, 0.12, 0.11);
const _m = new THREE.Matrix4();
const _p = new THREE.Matrix4();
/** Placement of the entity being drawn. */
const _base = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** Largest forward / backward swing of a walking leg (radians). */
const STRIDE = 0.6;
/** Tiles covered by one full walk cycle (two steps). */
const CYCLE = 0.62;

/** Walk of one soldier: `phase` advances with the distance covered, `weight` blends from standing (0) to walking (1). */
interface Gait {
  x: number;
  y: number;
  phase: number;
  weight: number;
}

class PartBatch {
  mesh: THREE.InstancedMesh;
  count = 0;

  constructor(
    readonly part: ModelPart,
    private readonly material: THREE.Material,
    private readonly parent: THREE.Object3D,
    private capacity = 16,
    shadows = true,
  ) {
    this.mesh = this.make(shadows);
  }

  private make(shadows: boolean): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(this.part.geometry, this.material, this.capacity);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, WHITE);
    im.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.castShadow = shadows && this.part.tint !== 'glow';
    im.receiveShadow = this.part.tint !== 'glow';
    im.count = 0;
    this.parent.add(im);
    return im;
  }

  push(matrix: THREE.Matrix4, color: THREE.Color): void {
    if (this.count >= this.capacity) {
      const old = this.mesh;
      this.capacity *= 2;
      this.mesh = this.make(old.castShadow || old.receiveShadow);
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      this.mesh.instanceColor!.array.set(old.instanceColor!.array);
      this.parent.remove(old);
      old.dispose();
    }
    this.mesh.setMatrixAt(this.count, matrix);
    this.mesh.setColorAt(this.count, color);
    this.count++;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.count = 0;
  }
}

/**
 * Copy of a model for the outline pass. Flat-shaded parts have one normal per face, which would tear the grown hull
 * apart at the edges: `aSmooth` is the average of all normals meeting at a corner.
 */
function outlineModel(model: Model): Model {
  const parts = model.parts.map((p) => {
    const src = p.geometry;
    const pos = src.getAttribute('position');
    const nor = src.getAttribute('normal');
    const sums = new Map<string, THREE.Vector3>();
    const key = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 2000)).join();
    for (let i = 0; i < pos.count; i++) {
      const k = key(i);
      const n = new THREE.Vector3().fromBufferAttribute(nor, i);
      const sum = sums.get(k);
      if (sum) sum.add(n);
      else sums.set(k, n);
    }
    for (const n of sums.values()) n.normalize();
    const smooth = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) sums.get(key(i))!.toArray(smooth, i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(src.getIndex());
    geometry.setAttribute('position', pos);
    geometry.setAttribute('aSmooth', new THREE.BufferAttribute(smooth, 3));
    return { ...p, geometry };
  });
  return { ...model, parts };
}

/** Distance between the lumps on a conveyor (they move on by one, then start again). */
const LUMPS = 0.16;

/** Pose of a moving part of a mine, into `_p`. */
function machinery(p: ModelPart, t: number): void {
  _p.identity();
  if (p.pivot === 'belt') {
    const d = (t * 0.07) % LUMPS;
    _p.makeTranslation(Math.cos(p.rest) * d, Math.sin(p.rest) * d, 0);
  } else if (p.pivot === 'wheel') _p.makeRotationZ(t * 0.9);
  else if (p.pivot === 'kiln') _p.makeRotationAxis(_axis.set(Math.cos(p.rest), Math.sin(p.rest), 0), t * 0.5);
  // Over the heap, a short stop at both ends, back again.
  else _p.makeRotationY(0.65 * Math.max(-1, Math.min(1, 1.5 * Math.sin(t * 0.4))));
  _p.setPosition(p.origin.x + _p.elements[12], p.origin.y + _p.elements[13], p.origin.z);
}
const _axis = new THREE.Vector3();

class ModelBatch {
  readonly parts: PartBatch[];
  constructor(model: Model, mats: Record<ModelPart['tint'], THREE.Material>, parent: THREE.Object3D, shadows = true) {
    this.parts = model.parts.map((p) => new PartBatch(p, mats[p.tint], parent, 16, shadows));
  }

  /**
   * `base` places the model; turret parts turn by `turret` (relative yaw), rotors by `rotor`.
   * `kick` moves the barrels back. `colors` = paint / team / fixed colour (wrecks pass dark colours).
   */
  push(base: THREE.Matrix4, turret: number, rotor: number, paint: THREE.Color, team: THREE.Color, fixed: THREE.Color, glow: THREE.Color, gait?: Gait, kick = 0): void {
    for (const pb of this.parts) {
      const p = pb.part;
      let m = base;
      if (p.pivot.startsWith('thigh') || p.pivot.startsWith('shin')) m = this.leg(base, p, gait);
      else if (p.pivot !== 'hull') {
        const a = p.pivot === 'turret' || p.pivot === 'gun' ? turret : p.pivot === 'spin' ? rotor * 0.08 : p.pivot === 'rotor2' ? -rotor : rotor;
        if (p.pivot === 'belt' || p.pivot === 'wheel' || p.pivot === 'kiln' || p.pivot === 'dig') machinery(p, rotor);
        else _p.compose(p.origin, _q.setFromAxisAngle(Y, a), _s);
        m = _m.multiplyMatrices(base, _p);
        if (kick && p.pivot === 'gun') m.multiply(_p.makeTranslation(-kick, 0, 0));
      }
      pb.push(m, p.tint === 'paint' ? paint : p.tint === 'team' ? team : p.tint === 'glow' ? glow : fixed);
    }
  }

  /** Leg section of a walking (or, without `gait`, standing) soldier. */
  private leg(base: THREE.Matrix4, part: ModelPart, gait?: Gait): THREE.Matrix4 {
    const right = part.pivot.endsWith('R');
    const thigh = part.pivot.startsWith('thigh') ? part : this.parts.find((b) => b.part.pivot === (right ? 'thighR' : 'thighL'))!.part;
    const w = gait?.weight ?? 0;
    const phase = (gait?.phase ?? 0) + (right ? Math.PI : 0);
    const swing = STRIDE * Math.sin(phase);
    const hip = w * (swing - thigh.rest);
    _p.compose(thigh.origin, _q.setFromAxisAngle(Z, hip), _s);
    _m.multiplyMatrices(base, _p);
    if (part === thigh || part.pivot === thigh.pivot) return _m;
    // The knee bends while the leg swings forward and is almost straight while it carries the body.
    const bend = 0.12 + 0.85 * Math.max(0, Math.cos(phase));
    const knee = w * (swing - bend - part.rest) - hip;
    _p.compose(part.origin, _q.setFromAxisAngle(Z, knee), _s);
    return _m.multiply(_p);
  }

  end(): void {
    for (const p of this.parts) p.end();
  }
}

/** Soft round light falling off from the middle. */
function poolTexture(): THREE.Texture {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (let i = 0; i <= 8; i++) {
    const v = Math.round(255 * Math.cos((i / 8) * (Math.PI / 2)) ** 2);
    g.addColorStop(i / 8, `rgb(${v},${v},${v})`);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

/** Building yaw from its front side (walls only turn half way round). */
export function buildingYaw(w: number, h: number, facing: number): number {
  if (w === h || Math.min(w, h) > 1) return [Math.PI / 2, 0, -Math.PI / 2, Math.PI][facing] ?? 0;
  return facing >= 2 ? Math.PI : 0;
}

interface Wreck {
  model: Model;
  x: number;
  h: number;
  y: number;
  yaw: number;
  turret: number;
  until: number;
  tilt: number;
}

/** Draws units, buildings, wrecks, team rings and health bars. */
/** Flight height of an airstrike (tiles). */
export const STRIKE_HEIGHT = 4.2;
/** Height at which paratroopers jump. */
const DROP_HEIGHT = 5;

export class EntityRenderer {
  readonly group = new THREE.Group();
  private batches = new Map<string, ModelBatch>();
  private readonly mats: Record<ModelPart['tint'], THREE.Material>;
  private rings: PartBatch;
  private barBg: PartBatch;
  private barFg: PartBatch;
  /** Bright rim around selected units and buildings: the model again, slightly larger, inside out. */
  private outlines = new Map<string, ModelBatch>();
  private readonly outlineMat: THREE.MeshBasicMaterial;
  private readonly outlineWidth = { value: 0.03 };
  /** Outline colour of an entity, or null for none. */
  highlight: (e: Entity) => THREE.Color | null = () => null;
  /** Units that carry a selection mark. */
  marked: (u: Unit) => boolean = () => false;
  /** Pools of light on the ground around finished buildings. */
  private readonly pools: PartBatch;
  private readonly poolColors: THREE.Color[] = [];
  /** Strength of the light pools (stronger at night). */
  poolLight = 0.2;
  private readonly nationFlags: NationFlags;
  /** Who built a building: a captured one keeps its style and only changes the flag. */
  private readonly builders = new Map<EntityId, FactionId>();
  private wrecks: Wreck[] = [];
  private teamColors: THREE.Color[] = [];
  private paints: THREE.Color[] = [];
  private bPaints: THREE.Color[] = [];
  private uniforms: THREE.Color[] = [];
  readonly glow = new THREE.Color(1, 1, 1);
  /** Ground units hidden by the fog are skipped when fog is on. */
  viewTeam = 0;
  /** Positions of entities drawn this frame (effects use them for muzzle flashes). */
  readonly positions = new Map<number, EntityPos>();
  /** Units and buildings on screen this frame, as far as the viewing team knows (picking, overlays). */
  readonly shown = new Set<EntityId>();
  /** Draw health bars here (the game draws its own, with selection and production state). */
  bars = true;
  /** Enemy buildings as last seen (the game shares the controller's, which is part of saved games). */
  seen = new Map<EntityId, LastSeen>();
  private readonly gaits = new Map<EntityId, Gait>();
  private lastTime = 0;
  /** When a unit last fired. */
  private readonly shots = new Map<EntityId, number>();

  fired(id: EntityId, time: number): void {
    if (this.shots.size > 2000) this.shots.clear();
    this.shots.set(id, time);
  }

  constructor(
    private readonly world: World,
    private readonly terrain: Terrain,
    private readonly fow: FogOfWarLayer,
  ) {
    this.nationFlags = new NationFlags(this.group, fow);
    const lit = (o: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(o);
      fow.patch(m, armour);
      return m;
    };
    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    fow.patch(glowMat);
    this.mats = {
      paint: lit({ vertexColors: true, roughness: 0.5, metalness: 0.25 }),
      team: lit({ vertexColors: true, roughness: 0.42, metalness: 0.12 }),
      fixed: lit({ vertexColors: true, roughness: 0.48, metalness: 0.4 }),
      glow: glowMat,
    };
    for (const p of world.players) {
      this.teamColors[p.id] = new THREE.Color(p.color);
      // Lamps are warm; a share of the team colour tells whose base it is.
      this.poolColors[p.id] = new THREE.Color(0xffb060).lerp(this.teamColors[p.id], 0.3);
      this.uniforms[p.id] = uniformPaint(p.faction, p.color);
      this.paints[p.id] = unitPaint(p.faction, p.color);
      this.bPaints[p.id] = buildingPaint(p.faction, p.color);
    }
    this.outlineMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: false, fog: false });
    this.outlineMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWidth = this.outlineWidth;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;\nuniform float uWidth;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aSmooth * uWidth;');
    };
    this.outlineMat.customProgramCacheKey = () => 'outline';
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTexture(),
      transparent: true,
      depthWrite: false,
      // Light multiplies the ground (ground × (1 + light)): its texture stays visible and overlaps do not burn out.
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.OneFactor,
      toneMapped: false,
      fog: false,
    });
    // Without post-processing the ground on screen is already sRGB: the same light is then a smaller factor.
    fow.patch(poolMat, (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <colorspace_fragment>',
        'gl_FragColor.rgb = linearToOutputTexel(vec4(0.18 * (1.0 + gl_FragColor.rgb), 1.0)).rgb / linearToOutputTexel(vec4(vec3(0.18), 1.0)).rgb - 1.0;',
      );
    });
    const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.pools = new PartBatch({ pivot: 'hull', tint: 'glow', origin: new THREE.Vector3(), rest: 0, geometry: poolGeo }, poolMat, this.group, 64, false);
    this.pools.mesh.renderOrder = 1.5;
    // Team ring under units: flat ring, unlit, drawn over the ground.
    const ringGeo = new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
    fow.patch(ringMat);
    this.rings = new PartBatch({ pivot: 'hull', tint: 'team', origin: new THREE.Vector3(), rest: 0, geometry: ringGeo }, ringMat, this.group, 64, false);
    this.rings.mesh.receiveShadow = false;
    this.rings.mesh.renderOrder = 2;
    const barGeo = new THREE.PlaneGeometry(1, 1);
    const barMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false });
    this.barBg = new PartBatch({ pivot: 'hull', tint: 'fixed', origin: new THREE.Vector3(), rest: 0, geometry: barGeo }, barMat, this.group, 32, false);
    this.barFg = new PartBatch({ pivot: 'hull', tint: 'fixed', origin: new THREE.Vector3(), rest: 0, geometry: barGeo }, barMat, this.group, 32, false);
    this.barBg.mesh.receiveShadow = this.barFg.mesh.receiveShadow = false;
    this.barBg.mesh.renderOrder = 10;
    this.barFg.mesh.renderOrder = 11;
  }

  private batch(model: Model): ModelBatch {
    let b = this.batches.get(model.key);
    if (!b) {
      b = new ModelBatch(model, this.mats, this.group);
      this.batches.set(model.key, b);
    }
    return b;
  }

  /** Draws the rim of one entity; same placement as its model. */
  private outline(model: Model, e: Entity, turret: number, rotor: number, gait?: Gait, kick = 0): void {
    const color = this.highlight(e);
    if (!color) return;
    let b = this.outlines.get(model.key);
    if (!b) {
      const m = this.outlineMat;
      b = new ModelBatch(outlineModel(model), { paint: m, team: m, fixed: m, glow: m }, this.group, false);
      this.outlines.set(model.key, b);
    }
    b.push(_base, turret, rotor, color, color, color, color, gait, kick);
  }

  /** Units drawn recently (destroyed units are already gone from the world when the event arrives). */
  private readonly lastUnits = new Map<number, Unit>();

  addWreck(id: number, time: number): void {
    const u = this.lastUnits.get(id);
    this.lastUnits.delete(id);
    if (!u || u.air || u.def.category === 'infantry' || u.naval || (this.fow.enabled && !this.world.fog.isVisible(this.viewTeam, u.x, u.y))) return;
    const p = this.positions.get(u.id);
    this.wrecks.push({
      model: this.modelOf(u),
      x: u.x,
      y: u.y,
      h: p?.h ?? this.terrain.heightAt(u.x, u.y),
      yaw: u.facing,
      turret: u.turretFacing - u.facing + 0.6,
      until: time + 14,
      tilt: (Math.random() - 0.5) * 0.25,
    });
    if (this.wrecks.length > 80) this.wrecks.shift();
  }

  private factionOf(e: Entity): FactionId {
    return this.world.players[e.owner].faction;
  }

  /** Model of a unit or building as its nation builds it. */
  modelOf(e: Entity): Model {
    if (e.kind === 'unit') return unitModel(e.type, this.factionOf(e), !e.haul || !!e.haul.load);
    let f = this.builders.get(e.id);
    if (!f) this.builders.set(e.id, (f = this.factionOf(e)));
    return buildingModel(e.type, f);
  }

  get activeWrecks(): readonly Wreck[] {
    return this.wrecks;
  }

  altitude(u: Unit): number {
    const h = u.air ? (ALTITUDE[u.type] ?? ALTITUDE[u.def.replaces ?? u.type] ?? 2.5) : 0;
    return u.def.kamikaze ? h * this.dive(u) : h;
  }

  /** Kamikaze drones come down on their target over the last tiles: 1 = cruising, 0.15 = about to hit. */
  private dive(u: Unit): number {
    const o = u.order;
    const t = this.world.get(u.targetId);
    const at = o.type === 'attackGround' ? o : t;
    if (!at) return 1;
    // Down to the edge of a building, not to its middle inside the walls.
    const edge = t?.kind === 'building' && at === t ? Math.min(t.w, t.h) / 2 : 0;
    return Math.min(1, Math.max(0.15, (Math.hypot(at.x - u.x, at.y - u.y) - edge - 0.5) / 3.5));
  }

  update(alpha: number, time: number, camera: THREE.Camera): void {
    const w = this.world;
    const fogOn = this.fow.enabled;
    this.positions.clear();
    this.shown.clear();
    const dt = Math.max(0, time - this.lastTime);
    this.lastTime = time;
    if (this.gaits.size > 1000) this.gaits.clear();
    if (this.lastUnits.size > 4000) this.lastUnits.clear();
    const barQ = camera.quaternion;
    // About two pixels wide at every zoom level.
    this.outlineWidth.value = Math.min(0.05, 0.0008 * camera.position.distanceTo(_v.set(camera.position.x, 0, camera.position.z)));
    for (const e of w.entities.values()) {
      if (e.dead) continue;
      const visible = !fogOn || e.team === this.viewTeam || this.isVisible(e);
      if (e.kind === 'unit') {
        const u = e;
        const x = u.prevX + (u.x - u.prevX) * alpha;
        const y = u.prevY + (u.y - u.prevY) * alpha;
        let h: number;
        let pitch = 0;
        let roll = 0;
        let lift = 1;
        let gait: Gait | undefined;
        const moving = u.x !== u.prevX || u.y !== u.prevY;
        if (u.air) {
          const f = u.flight;
          const share = f ? f.prevAlt + (f.alt - f.prevAlt) * alpha : 1;
          // Leaves and meets the ground gently.
          lift = share * share * (3 - 2 * share);
          const stand = lift < 1 ? this.belly(this.modelOf(u)) + this.apron(u, x, y) + this.deck(u, x, y) : 0;
          h = Math.max(0, this.terrain.heightAt(x, y)) + stand * (1 - lift) + (this.altitude(u) + Math.sin(time * 1.7 + u.id) * 0.06) * lift;
          if (u.def.kamikaze) pitch = -0.9 * Math.min(1, (1 - this.dive(u)) * 4);
          else if (isPlane(u.def)) {
            // Nose up while climbing and just before touching down.
            if (f && f.alt > 0 && f.alt < 1) pitch = f.phase === 'final' ? 0.1 : 0.32 * Math.sin(Math.PI * Math.min(1, share * 1.1));
          } else if (moving) pitch = -0.18 * lift;
          if (isPlane(u.def)) roll = (Math.sin(time * 0.8 + u.id) * 0.06 + this.bank(u, dt)) * lift;
        } else if (u.naval) {
          h = WATER_Y + (u.def.submarine ? -0.08 : 0.02) + Math.sin(time * 1.4 + u.id * 1.3) * 0.02;
          roll = Math.sin(time * 1.1 + u.id) * (u.def.wing ? 0.006 : 0.04);
        } else {
          h = this.terrain.heightAt(x, y);
          // Tilt with the slope.
          const ahead = this.terrain.heightAt(x + Math.cos(u.facing) * 0.4, y + Math.sin(u.facing) * 0.4);
          pitch = Math.atan2(ahead - h, 0.4);
          if (u.def.category === 'infantry') {
            gait = this.walk(u, x, y, dt);
            // The body is highest when a leg is upright under it, and lowest in mid-stride.
            h -= gait.weight * 0.018 * Math.sin(gait.phase) ** 2;
            pitch = -0.05 * gait.weight;
          }
        }
        this.positions.set(u.id, { x, y, h });
        this.lastUnits.set(u.id, u);
        if (!visible) continue;
        this.shown.add(u.id);
        _q.setFromEuler(new THREE.Euler(roll, -u.facing, pitch, 'YXZ'));
        _m.compose(_v.set(x, h, y), _q, _s);
        const rotor = u.def.category === 'air' ? this.spin(u, lift, dt) : time;
        const glow = this.glow;
        // Barrels jump back in an instant and slide forward again.
        const since = time - (this.shots.get(u.id) ?? -9);
        const kick = since >= 0 && since < 0.45 ? (u.def.category === 'infantry' ? 0.03 : u.def.weapon?.type === 'bullet' ? 0.035 : 0.13) * (1 - since / 0.45) ** 2 : 0;
        _base.copy(_m);
        const model = this.modelOf(u);
        const nation = this.factionOf(u);
        if (isNation(nation)) this.nationFlags.push(nation, model, _base, -(u.turretFacing - u.facing));
        this.outline(model, u, -(u.turretFacing - u.facing), rotor, gait, kick);
        this.batch(model).push(
          _base,
          -(u.turretFacing - u.facing),
          rotor,
          u.naval ? NAVY : u.def.category === 'infantry' ? this.uniforms[u.owner] : this.paints[u.owner],
          this.teamColors[u.owner],
          WHITE,
          glow,
          gait,
          kick,
        );
        const r = model.radius;
        // Under the aircraft itself, not far below it on the ground. The selection mark takes its place.
        const gh = u.air ? Math.max(this.terrain.heightAt(x, y), WATER_Y, h - 0.15) : u.naval ? WATER_Y : h;
        if (!this.marked(u) && !u.flight?.spot) this.rings.push(_m.compose(_v.set(x, gh + 0.03, y), _q.identity(), _s.set(r, 1, r)), this.teamColors[u.owner]);
        _s.set(1, 1, 1);
        if (this.bars && u.hp < u.maxHp && !u.flight?.spot) this.bar(x, h + (u.air ? 0.5 : u.def.category === 'infantry' ? 0.6 : 0.75), y, Math.max(0.4, r * 1.6), u.hp / u.maxHp, barQ);
      } else {
        const b = e as Building;
        this.positions.set(b.id, { x: b.x, y: b.y, h: this.terrain.heightAt(b.x, b.y) });
        let state: LastSeen = { b, progress: b.progress, complete: b.complete, turret: b.turretFacing };
        if (fogOn && b.team !== this.viewTeam) {
          if (visible) this.seen.set(b.id, state);
          else {
            const last = this.seen.get(b.id);
            if (!last) continue;
            state = last;
          }
        }
        this.shown.add(b.id);
        this.drawBuilding(state, time);
        if (this.bars && b.hp < b.maxHp && b.complete && visible)
          this.bar(b.x, this.terrain.heightAt(b.x, b.y) + 1.6, b.y, Math.min(2, b.w * 0.6), b.hp / b.maxHp, barQ);
      }
    }
    // Destroyed out of sight: the last known state stays until the place is seen again.
    for (const [id, last] of this.seen) {
      if (!last.b.dead && w.entities.has(id)) continue;
      if (w.fog.isVisible(this.viewTeam, last.b.x, last.b.y)) this.seen.delete(id);
      else if (fogOn) this.drawBuilding(last, time);
    }
    // Bombers of an airstrike fly over their target and away.
    for (const s of w.strikes) {
      const faction = w.players[s.owner].faction;
      const style = POWERS[s.power].style;
      if (style === 'troops') this.drawDrop(s, w.tick - 1 + alpha, time);
      if (style !== 'bombs') continue;
      const guided = s.power === 'guided-bombs';
      const t = w.tick - 1 + alpha - (s.impact + 6);
      if (t < -70) continue;
      const dx = Math.cos(s.angle);
      const dy = Math.sin(s.angle);
      for (const [back, side] of guided ? [[0, 1.2], [1.4, -1.2]] : [[0, 0], [1.6, 1.7], [1.6, -1.7]]) {
        const along = t * 0.3 - back;
        const x = s.x + dx * along - dy * side;
        const y = s.y + dy * along + dx * side;
        if (fogOn && !w.fog.isVisible(this.viewTeam, x, y)) continue;
        _q.setFromEuler(new THREE.Euler(Math.sin(time * 1.3 + side) * 0.05, -s.angle, 0, 'YXZ'));
        _m.compose(_v.set(x, STRIKE_HEIGHT, y), _q, _s);
        this.batch(unitModel(guided ? 'rafale-f4' : faction === 'usa' ? 'b2-spirit' : 'bomber', faction)).push(_m.clone(), 0, time * 28, this.paints[s.owner], this.teamColors[s.owner], WHITE, this.glow);
      }
    }
    // Wrecks: burnt-out hulls that sink into the ground before they disappear.
    this.wrecks = this.wrecks.filter((wk) => wk.until > time);
    for (const wk of this.wrecks) {
      // Fallen off a bridge: down to the river bed.
      if (this.terrain.isWater(wk.x, wk.y)) wk.h += (this.terrain.heightAt(wk.x, wk.y) - 0.25 - wk.h) * 0.03;
      const sink = Math.max(0, 2 - (wk.until - time)) * 0.12;
      _q.setFromEuler(new THREE.Euler(wk.tilt, -wk.yaw, wk.tilt * 0.5, 'YXZ'));
      _m.compose(_v.set(wk.x, wk.h - sink, wk.y), _q, _s);
      this.batch(wk.model).push(_m.clone(), wk.turret, 0, WRECK, WRECK, WRECK, WRECK);
    }
    for (const b of this.batches.values()) b.end();
    for (const b of this.outlines.values()) b.end();
    this.nationFlags.end(time);
    this.pools.end();
    this.rings.end();
    this.barBg.end();
    this.barFg.end();
  }

  /** How far the body of an aircraft has to be raised so that it stands on the ground. */
  private readonly bellies = new Map<string, number>();
  private belly(model: Model): number {
    let b = this.bellies.get(model.key);
    if (b === undefined) {
      let low = Infinity;
      for (const p of model.parts) {
        p.geometry.computeBoundingBox();
        low = Math.min(low, p.origin.y + p.geometry.boundingBox!.min.y);
      }
      this.bellies.set(model.key, (b = -low + 0.02));
    }
    return b;
  }

  private readonly rotors = new Map<EntityId, number>();
  /** Rotor angle: the blades stop while a helicopter is parked. */
  private spin(u: Unit, lift: number, dt: number): number {
    if (this.rotors.size > 1000) this.rotors.clear();
    const a = (this.rotors.get(u.id) ?? u.id) + dt * 28 * Math.min(1, lift * 4);
    this.rotors.set(u.id, a);
    return a;
  }

  /** Height of the deck a carrier jet stands on, starts from or lands on. */
  private deck(u: Unit, x: number, y: number): number {
    if (u.flight?.deck == null) return 0;
    return WATER_Y + 0.04 + deckHeight(u.flight.spot?.x ?? 0, this.factionOf(u)) - Math.max(0, this.terrain.heightAt(x, y));
  }

  /** Aprons of airfields lie a little above the ground. */
  private apron(u: Unit, x: number, y: number): number {
    const b = u.flight?.field ? this.world.get(u.flight.field) : null;
    if (b?.kind !== 'building') return 0;
    const out = Math.max(Math.abs(x - b.x) - b.w / 2, Math.abs(y - b.y) - b.h / 2);
    return 0.1 * Math.min(1, Math.max(0, 1 - out / 0.3));
  }

  private walk(u: Unit, x: number, y: number, dt: number): Gait {
    let g = this.gaits.get(u.id);
    if (!g) this.gaits.set(u.id, (g = { x, y, phase: u.id * 1.7, weight: 0 }));
    const dx = x - g.x;
    const dy = y - g.y;
    // Negative when walking backwards (aiming at something behind).
    const forward = dx * Math.cos(u.facing) + dy * Math.sin(u.facing);
    const dist = Math.hypot(dx, dy);
    // A jump (left a transport, back in view) is not a walk.
    if (dist < 0.5) g.phase += ((forward < 0 ? -dist : dist) / CYCLE) * Math.PI * 2;
    const walking = u.x !== u.prevX || u.y !== u.prevY;
    g.weight += ((walking ? 1 : 0) - g.weight) * Math.min(1, dt * 9);
    g.x = x;
    g.y = y;
    return g;
  }

  private readonly banks = new Map<EntityId, { facing: number; roll: number }>();
  /** Jets lean into their turns. */
  private bank(u: Unit, dt: number): number {
    if (this.banks.size > 1000) this.banks.clear();
    let b = this.banks.get(u.id);
    if (!b) this.banks.set(u.id, (b = { facing: u.facing, roll: 0 }));
    const turn = Math.atan2(Math.sin(u.facing - b.facing), Math.cos(u.facing - b.facing));
    if (dt > 0) {
      const want = Math.max(-0.7, Math.min(0.7, (turn / dt) * 0.35));
      b.roll += (want - b.roll) * Math.min(1, dt * 4);
      b.facing = u.facing;
    }
    return b.roll;
  }

  private readonly cleared = new Set<EntityId>();

  /** Paradrop: the plane passes over the target, the soldiers float down behind it. */
  private drawDrop(s: World['strikes'][number], now: number, time: number): void {
    const seen = (x: number, y: number) => !this.fow.enabled || this.world.fog.isVisible(this.viewTeam, x, y);
    const along = (now - (s.impact - 48)) * 0.26;
    const x = s.x + Math.cos(s.angle) * along;
    const y = s.y + Math.sin(s.angle) * along;
    if (along > -26 && along < 30 && seen(x, y)) {
      _q.setFromEuler(new THREE.Euler(Math.sin(time) * 0.03, -s.angle, 0, 'YXZ'));
      _m.compose(_v.set(x, DROP_HEIGHT + 0.4, y), _q, _s);
      this.batch(extraModel('cargo-plane')).push(_m.clone(), 0, 0, this.paints[s.owner], this.teamColors[s.owner], WHITE, this.glow);
    }
    for (const b of s.blasts) {
      const left = b.tick - now;
      if (left <= 0 || left > 48 || !seen(b.x, b.y)) continue;
      const t = left / 48;
      // They leave the plane in line and drift to their landing spots.
      const jump = (b.tick - s.impact) * 0.26;
      const px = b.x + (s.x + Math.cos(s.angle) * jump - b.x) * t * t;
      const py = b.y + (s.y + Math.sin(s.angle) * jump - b.y) * t * t;
      const h = this.terrain.heightAt(b.x, b.y) + t * DROP_HEIGHT;
      _q.setFromEuler(new THREE.Euler(Math.sin(time * 1.6 + b.x) * 0.12, b.x * 3, Math.cos(time * 1.4 + b.y) * 0.12, 'YXZ'));
      const soldier = UNITS[b.unit!].category === 'infantry';
      _m.compose(_v.set(px, h, py), _q, _s);
      this.batch(unitModel(b.unit!, this.world.players[s.owner].faction)).push(_m.clone(), 0, 0, soldier ? this.uniforms[s.owner] : this.paints[s.owner], this.teamColors[s.owner], WHITE, this.glow);
      const size = soldier ? 1 : 1.9;
      _m.compose(_v.set(px, h + (soldier ? 0.1 : -0.15), py), _q, _s.set(size, size, size).multiplyScalar(Math.min(1, (1 - t) * 6)));
      this.batch(extraModel('parachute')).push(_m.clone(), 0, 0, WHITE, this.teamColors[s.owner], WHITE, this.glow);
      _s.set(1, 1, 1);
    }
  }

  private drawBuilding(s: LastSeen, time: number): void {
    const b = s.b;
    if (!this.cleared.has(b.id)) {
      this.cleared.add(b.id);
      this.terrain.clear(b.x, b.y, b.w, b.h);
    }
    const yaw = buildingYaw(b.w, b.h, b.facing);
    const grow = s.complete ? 1 : Math.max(0.08, s.progress);
    _q.setFromAxisAngle(Y, -yaw);
    _m.compose(_v.set(b.x, this.terrain.heightAt(b.x, b.y), b.y), _q, _s.set(b.def.turns ? Math.max(b.w, b.h) / b.def.w : 1, grow, 1));
    _s.set(1, 1, 1);
    _base.copy(_m);
    // Walls carry no lamps (a long one would add up to a glaring strip).
    if (s.complete && b.type !== 'wall') {
      const size = Math.max(b.w, b.h) + 3.2;
      const h = this.terrain.heightAt(b.x, b.y) + 0.05;
      _c.copy(this.poolColors[b.owner]).multiplyScalar(this.poolLight);
      this.pools.push(_m.compose(_v.set(b.x, h, b.y), _q.identity(), _s.set(size, 1, size)), _c);
      _s.set(1, 1, 1);
    }
    const model = this.modelOf(b);
    const nation = this.factionOf(b);
    if (s.complete && isNation(nation)) this.nationFlags.push(nation, model, _base);
    // Mines run slower without power and once their ore is used up.
    const rate = b.def.needsOre ? (b.dry ? 0.45 : 1) * (this.world.isLowPower(b.owner) ? 0.5 : 1) : 1;
    const turn = s.complete ? time * 3 * rate : 0;
    this.outline(model, b, -(s.turret - yaw), turn);
    this.batch(model).push(
      _base,
      -(s.turret - yaw),
      turn,
      this.bPaints[b.owner],
      // Construction sites are bare concrete: no team markings yet.
      s.complete ? this.teamColors[b.owner] : this.bPaints[b.owner],
      WHITE,
      s.complete ? this.glow : WRECK,
    );
  }

  private bar(x: number, h: number, y: number, w: number, frac: number, q: THREE.Quaternion): void {
    const bg = _c.setRGB(0.02, 0.02, 0.02);
    this.barBg.push(_m.compose(_v.set(x, h, y), q, _s.set(w + 0.04, 0.09, 1)), bg);
    _c.setRGB(frac < 0.5 ? 1 : 2 * (1 - frac), frac < 0.5 ? frac * 2 : 1, 0.15).multiplyScalar(0.9);
    // Left-anchored fill: shift along the camera's right vector.
    const right = _v.set(1, 0, 0).applyQuaternion(q).multiplyScalar(-(w * (1 - frac)) / 2);
    this.barFg.push(_m.compose(right.add(new THREE.Vector3(x, h, y)), q, _s.set(w * frac, 0.06, 1)), _c);
    _s.set(1, 1, 1);
  }

  private isVisible(e: Entity): boolean {
    return this.world.isVisibleTo(this.viewTeam, e);
  }

  /** Number of draw calls used by entity batches (for the stats panel). */
  get batchCount(): number {
    let n = 0;
    for (const b of this.batches.values()) n += b.parts.filter((p) => p.mesh.count > 0).length;
    return n;
  }
}
