import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameEvent, PowerId, UnitTypeId, Weather, WeaponType } from '@shadow-front/shared-types';
import { ABILITIES, INTERCEPT_TICKS, POWERS } from '@shadow-front/game-data';
import { isPlane, type Unit, type World } from '@shadow-front/game-core';
import { STRIKE_HEIGHT, buildingYaw, type EntityRenderer } from './entities';
import type { FogOfWarLayer } from './fow';
import type { Terrain } from './terrain';

// ------------------------------------------------------------------------------------------- particles
/**
 * CPU-simulated point sprites in one draw call. Additive systems (fire, sparks, flashes) use HDR colours above 1 so
 * the bloom pass picks them up; the alpha system draws smoke and dust.
 */
class Particles {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly s0: Float32Array;
  private readonly s1: Float32Array;
  private readonly c0: Float32Array;
  private readonly c1: Float32Array;
  private readonly drag: Float32Array;
  private readonly grav: Float32Array;
  private readonly turn: Float32Array;
  private n = 0;

  constructor(
    readonly max: number,
    additive: boolean,
    texture: THREE.Texture,
  ) {
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 4);
    this.c1 = new Float32Array(max * 4);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    // Every puff has its own angle, so a cloud does not show one picture many times.
    this.turn = Float32Array.from({ length: max }, () => Math.random() * 6.283);
    g.setAttribute('aTurn', new THREE.BufferAttribute(this.turn, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: texture }, uScale: { value: 600 } },
      vertexShader: `
        attribute vec4 aColor;
        attribute float aSize;
        attribute float aTurn;
        uniform float uScale;
        varying vec4 vColor;
        varying vec2 vTurn;
        void main() {
          vTurn = vec2(cos(aTurn), sin(aTurn));
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec4 vColor;
        varying vec2 vTurn;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          vec4 t = texture2D(uTex, mat2(vTurn.x, vTurn.y, -vTurn.y, vTurn.x) * p + 0.5);
          gl_FragColor = vec4(vColor.rgb * t.rgb, vColor.a * t.a);
          if (gl_FragColor.a < 0.004) discard;
        }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
  }

  get count(): number {
    return this.n;
  }

  set scale(v: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = v;
  }

  /** Adds one particle; colours are [r, g, b, a] at birth and death. */
  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size0: number,
    size1: number,
    c0: readonly number[],
    c1: readonly number[],
    drag = 1,
    grav = 0,
  ): void {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.life[i] = life;
    this.maxLife[i] = life;
    this.s0[i] = size0;
    this.s1[i] = size1;
    this.c0.set(c0, i * 4);
    this.c1.set(c1, i * 4);
    this.drag[i] = drag;
    this.grav[i] = grav;
  }

  update(dt: number): void {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.kill(i);
        continue;
      }
      const t = 1 - this.life[i] / this.maxLife[i];
      const d = Math.pow(this.drag[i], dt);
      this.vel[i * 3] *= d;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.grav[i] > 0 && this.pos[i * 3 + 1] < -0.1) this.life[i] = 0;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    for (const a of ['position', 'aColor', 'aSize', 'aTurn']) (g.getAttribute(a) as THREE.BufferAttribute).needsUpdate = true;
  }

  private kill(i: number): void {
    const j = --this.n;
    if (i === j) return;
    const mv = (arr: Float32Array, k: number) => arr.copyWithin(i * k, j * k, j * k + k);
    mv(this.pos, 3);
    mv(this.vel, 3);
    mv(this.col, 4);
    mv(this.c0, 4);
    mv(this.c1, 4);
    for (const a of [this.life, this.maxLife, this.s0, this.s1, this.drag, this.grav, this.size, this.turn]) a[i] = a[j];
  }
}

function blobTexture(soft: number): THREE.Texture {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const dx = (i + 0.5) / S - 0.5;
      const dy = (j + 0.5) / S - 0.5;
      const d = Math.hypot(dx, dy) * 2;
      const v = Math.max(0, 1 - d);
      const k = (j * S + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(255 * Math.pow(v, soft));
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Billowing puff: many small lit balls inside a round cloud. */
function puffTexture(contrast: number, glowing = false): THREE.Texture {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt((90 - i) / 90) * S * 0.3;
    const x = S / 2 + Math.cos(a) * d;
    const y = S / 2 + Math.sin(a) * d;
    const r = S * (0.09 + 0.09 * Math.abs(Math.sin(i * 7.3)));
    const v = 1 - contrast * (0.35 + 0.65 * Math.abs(Math.sin(i * 3.1)));
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
    const hi = Math.round(255 * v);
    const lo = Math.round(255 * v * (1 - contrast * 0.6));
    g.addColorStop(0, `rgba(${hi}, ${hi}, ${hi}, 0.55)`);
    g.addColorStop(0.6, `rgba(${lo}, ${lo}, ${lo}, 0.3)`);
    g.addColorStop(1, `rgba(${lo}, ${lo}, ${lo}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(cv);
  // Fire is multiplied as it is: decoded from sRGB its rolls would come out nearly black.
  if (!glowing) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Rocket in flight: white body, red tip, four fins; or a plain shell. */
function roundGeometry(kind: 'rocket' | 'shell'): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => {
    const out = g.index ? g.toNonIndexed() : g;
    out.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: out.getAttribute('position').count }, () => [r, gr, b]).flat(), 3));
    return out;
  };
  const rod = (r0: number, r1: number, len: number, x: number) => new THREE.CylinderGeometry(r1, r0, len, 8).rotateZ(-Math.PI / 2).translate(x, 0, 0);
  if (kind === 'shell') return mergeGeometries([paint(rod(0.04, 0.04, 0.12, -0.05), 0.35, 0.22, 0.07), paint(rod(0.04, 0.008, 0.11, 0.065), 0.1, 0.1, 0.1)]);
  return mergeGeometries([
    paint(rod(0.032, 0.032, 0.26, 0), 0.8, 0.78, 0.72),
    paint(rod(0.032, 0.004, 0.09, 0.175), 0.7, 0.04, 0.03),
    paint(new THREE.BoxGeometry(0.08, 0.012, 0.16).translate(-0.1, 0, 0), 0.12, 0.12, 0.13),
    paint(new THREE.BoxGeometry(0.08, 0.16, 0.012).translate(-0.1, 0, 0), 0.12, 0.12, 0.13),
  ]);
}

function scorchTexture(): THREE.Texture {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const dx = (i + 0.5) / S - 0.5;
      const dy = (j + 0.5) / S - 0.5;
      const a = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy) * 2 * (1 + 0.1 * Math.sin(a * 5) * Math.sin(a * 3 + 1));
      const v = Math.max(0, 1 - d);
      const k = (j * S + i) * 4;
      img.data[k] = 18;
      img.data[k + 1] = 15;
      img.data[k + 2] = 12;
      img.data[k + 3] = Math.round(190 * Math.pow(Math.min(1, v * 1.6), 1.4));
    }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

/** Thin bright ring with a soft inner side. */
function waveTexture(): THREE.Texture {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#000');
  g.addColorStop(0.55, '#0a0a0a');
  g.addColorStop(0.86, '#999');
  g.addColorStop(0.92, '#fff');
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

// ------------------------------------------------------------------------------------------- effects
export interface EffectQuality {
  particles: number;
  lights: number;
  /** Keep 1 of every N optional particles. */
  keepEvery: number;
}

const FIRE0 = [6, 2.5, 0.5, 1];
const FIRE1 = [1.3, 0.2, 0.03, 0];
const FLASH0 = [6, 4.2, 2.1, 1];
const FLASH1 = [3, 1.5, 0.4, 0];
const SPARK0 = [7, 5, 2, 1];
const SPARK1 = [2, 0.6, 0.1, 0];

/** Warheads fall this many tiles per tick. */
const FALL = 0.5;

/** Where a cruise missile is: it climbs out of the base, hugs the ground and dives at the end. `h` = height above ground. */
function cruiseAt(
  s: World['strikes'][number],
  b: { x: number; y: number; tick: number },
  now: number,
): { x: number; y: number; h: number; pitch: number; t: number } | null {
  // Missiles of a volley leave one after the other and need the same time.
  const t = 1 - (b.tick - now) / (s.impact - s.start);
  if (t < 0 || t > 1) return null;
  const climb = Math.min(1, t / 0.12);
  const dive = Math.min(1, (1 - t) / 0.08);
  return {
    x: s.fromX + (b.x - s.fromX) * t,
    y: s.fromY + (b.y - s.fromY) * t,
    h: 0.3 + 1.7 * climb * dive,
    pitch: climb < 1 ? 0.6 : dive < 1 ? -0.7 : 0,
    t,
  };
}

export class Effects {
  readonly group = new THREE.Group();
  private add: Particles;
  private fire: Particles;
  private smoke: Particles;
  private lights: { light: THREE.PointLight; life: number; max: number; power: number }[] = [];
  private proj: THREE.InstancedMesh;
  private readonly rockets: THREE.InstancedMesh;
  private readonly shells: THREE.InstancedMesh;
  /** Burning pieces thrown out by large explosions, each drawing a trail of smoke. */
  private chunks: { x: number; y: number; h: number; vx: number; vy: number; vh: number; left: number }[] = [];
  private projPrev = new Map<number, { x: number; y: number }>();
  private decals: THREE.InstancedMesh;
  private decalList: { x: number; y: number; h: number; s: number; r: number; until: number }[] = [];
  /** Pressure waves of large explosions, running out over the ground. */
  private waves: THREE.InstancedMesh;
  private waveList: { x: number; y: number; h: number; size: number; age: number }[] = [];
  /** Follow-up blasts of collapsing buildings. */
  private pending: { x: number; y: number; size: number; wait: number }[] = [];
  /** Smoke that follows the fireballs. */
  private late: { x: number; y: number; size: number; wait: number }[] = [];
  /** Burning patches left on the ground. */
  private fires: { x: number; y: number; h: number; r: number; left: number }[] = [];
  private optional = 0;
  /** Recent large events the camera may follow. */
  hotspot: { x: number; y: number; t: number } | null = null;
  shake = 0;
  /** Snow throws so much light back that flashes are dimmed on it. */
  private readonly bright: number;
  private weather: THREE.LineSegments | THREE.Points | null = null;
  private weatherKind: Weather = 'clear';
  private weatherVel = new Float32Array(0);

  constructor(
    private readonly world: World,
    private readonly terrain: Terrain,
    private readonly entities: EntityRenderer,
    private readonly fow: FogOfWarLayer,
    private q: EffectQuality,
  ) {
    this.bright = terrain.snowy ? 0.35 : 1;
    this.add = new Particles(q.particles, true, blobTexture(1.6));
    this.fire = new Particles(q.particles / 2, false, puffTexture(0.75, true));
    this.smoke = new Particles(q.particles, false, puffTexture(0.45));
    // Opaque puffs brighter than white: the rolls of the fireball stay visible where many overlap.
    this.fire.points.renderOrder = 5.5;
    this.group.add(this.add.points, this.fire.points, this.smoke.points);
    const metal = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.rockets = this.rounds(roundGeometry('rocket'), metal);
    this.shells = this.rounds(roundGeometry('shell'), metal);
    for (let i = 0; i < 8; i++) {
      const light = new THREE.PointLight(0xffa860, 0, 7, 2);
      this.lights.push({ light, life: 0, max: 1, power: 0 });
      this.group.add(light);
    }
    this.setLightCount(q.lights);
    const pg = new THREE.CapsuleGeometry(0.03, 0.22, 2, 4).rotateZ(Math.PI / 2);
    this.proj = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff }), 512);
    this.proj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.proj.frustumCulled = false;
    this.proj.count = 0;
    this.proj.setColorAt(0, new THREE.Color());
    this.group.add(this.proj);
    const dm = new THREE.MeshStandardMaterial({
      map: scorchTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    fow.patch(dm);
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dm, 160);
    this.decals.frustumCulled = false;
    this.decals.receiveShadow = true;
    this.decals.count = 0;
    this.decals.renderOrder = 1;
    this.group.add(this.decals);
    const wm = new THREE.MeshBasicMaterial({
      map: waveTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.waves = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wm, 24);
    this.waves.setColorAt(0, new THREE.Color());
    this.waves.frustumCulled = false;
    this.waves.count = 0;
    this.waves.renderOrder = 4;
    this.group.add(this.waves);
  }

  private rounds(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(geometry, material, 256);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.castShadow = true;
    im.count = 0;
    this.group.add(im);
    return im;
  }

  setQuality(q: EffectQuality): void {
    this.q = q;
    this.setLightCount(q.lights);
  }

  /** Light count is fixed per quality (changing it would recompile every shader); unused lights stay at 0. */
  private setLightCount(n: number): void {
    this.lights.forEach((l, i) => (l.light.visible = i < n));
  }

  get particleCount(): number {
    return this.add.count + this.fire.count + this.smoke.count;
  }

  set pointScale(v: number) {
    this.add.scale = v;
    this.fire.scale = v;
    this.smoke.scale = v;
  }

  private keep(): boolean {
    return this.optional++ % this.q.keepEvery === 0;
  }

  private visible(x: number, y: number): boolean {
    return !this.fow.enabled || this.world.fog.isVisible(this.entities.viewTeam, x, y);
  }

  private flashLight(x: number, h: number, y: number, power: number, life: number, color = 0xffa860): void {
    const n = this.q.lights;
    if (!n) return;
    let best = this.lights[0];
    for (let i = 0; i < n; i++) if (this.lights[i].life <= 0 || this.lights[i].power * this.lights[i].life < best.power * best.life) best = this.lights[i];
    best.light.position.set(x, h, y);
    best.light.color.setHex(color);
    best.life = life;
    best.max = life;
    best.power = power;
  }

  /** Remembers projectile positions before a simulation tick (for smooth interpolation). */
  snapshot(): void {
    this.projPrev.clear();
    for (const p of this.world.projectiles) this.projPrev.set(p.id, { x: p.x, y: p.y });
  }

  // ------------------------------------------------------------------ events
  handle(events: GameEvent[], time: number): void {
    for (const e of events) {
      switch (e.type) {
        case 'shot':
          this.entities.fired(e.from, time);
          this.muzzle(e.from, e.tx, e.ty, e.weapon);
          break;
        case 'hit':
          if (this.visible(e.x, e.y)) this.impact(e.x, e.y, e.weapon, e.splash);
          break;
        case 'destroyed': {
          if (e.kind === 'unit') this.entities.addWreck(e.id, time);
          if (!this.visible(e.x, e.y)) break;
          this.explosion(e.x, e.y, e.big ? (e.kind === 'building' ? 2.2 : 1.4) : 0.6, time);
          // A building goes up in a chain of blasts.
          if (e.kind === 'building')
            for (let i = 1; i <= (e.big ? 5 : 2); i++)
              this.pending.push({
                x: e.x + (Math.random() - 0.5) * (e.big ? 2.4 : 0.8),
                y: e.y + (Math.random() - 0.5) * (e.big ? 2.4 : 0.8),
                size: 0.7 + Math.random() * 0.6,
                wait: i * 0.16 + Math.random() * 0.12,
              });
          break;
        }
        case 'bridge': {
          if (!e.down || !this.visible(e.x, e.y)) break;
          const b = this.world.bridges[e.id];
          for (let i = 0; i < 7; i++)
            this.pending.push({ x: b.tx + Math.random() * b.w, y: b.ty + Math.random() * b.h, size: 0.8 + Math.random() * 0.8, wait: i * 0.09 });
          break;
        }
        case 'terrainDestroyed': {
          if (e.was === 'water' || e.kind === 'water') break;
          const x = e.tx + 0.5;
          const y = e.ty + 0.5;
          if (!this.visible(x, y)) break;
          const h = this.terrain.heightAt(x, y);
          for (let i = 0; i < 6; i++)
            this.smoke.emit(x, h + 0.3, y, (Math.random() - 0.5) * 0.8, 0.4, (Math.random() - 0.5) * 0.8, 1.6 + Math.random(), 0.5, 1.6, [0.35, 0.31, 0.26, 0.6], [0.4, 0.37, 0.33, 0], 0.5);
          if (e.was === 'forest')
            for (let i = 0; i < 6; i++) this.flame(x + (Math.random() - 0.5) * 0.6, h + 0.3, y + (Math.random() - 0.5) * 0.6);
          break;
        }
        case 'ability':
          if (this.visible(e.x, e.y)) this.ability(e.id, e.unit, e.player, e.tx, e.ty);
          break;
        case 'intercepted':
          this.intercept(e.id, e.power, e.by, e.x, e.y);
          break;
        case 'landed': {
          if (!this.visible(e.x, e.y)) break;
          const h = this.terrain.heightAt(e.x, e.y);
          for (let i = 0; i < 8; i++) this.smoke.emit(e.x, h + 0.05, e.y, (Math.random() - 0.5) * 1.2, 0.2, (Math.random() - 0.5) * 1.2, 0.8, 0.15, 0.6, [0.5, 0.42, 0.3, 0.45], [0.5, 0.44, 0.34, 0], 0.2);
          break;
        }
        case 'smoke':
          if (!this.visible(e.x, e.y)) break;
          for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 2;
            const x = e.x + Math.cos(a) * r;
            const y = e.y + Math.sin(a) * r;
            this.smoke.emit(x, this.terrain.heightAt(x, y) + 0.2, y, 0, 0.05, 0, 9 + Math.random() * 4, 1.2, 2.6, [0.8, 0.82, 0.8, 0.7], [0.75, 0.75, 0.75, 0], 0.9);
          }
          break;
      }
    }
  }

  /** What an ability looks like at the moment it is used (its shots, smoke and lasting state are drawn elsewhere). */
  private ability(id: number, type: UnitTypeId, player: number, tx: number, ty: number): void {
    const p = this.entities.positions.get(id);
    if (!p) return;
    const def = ABILITIES[type];
    const ring = (x: number, y: number, h: number, r: number, c: readonly number[]) => {
      const n = Math.round(14 + r * 7);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        this.add.emit(x, h, y, Math.cos(a) * r * 1.6, 0.25, Math.sin(a) * r * 1.6, 0.7, 0.2, 0.1, [...c, 1], [...c, 0], 0.35);
      }
    };
    const rnd = (k: number) => (Math.random() - 0.5) * k;
    if (def.heal) {
      ring(p.x, p.y, p.h + 0.15, def.radius!, def.heal.who === 'infantry' ? [0.3, 1.4, 0.4] : [0.4, 0.9, 1.6]);
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * 6.283;
        const r = Math.random() * def.radius!;
        this.add.emit(p.x + Math.cos(a) * r, p.h + 0.1, p.y + Math.sin(a) * r, 0, 0.8, 0, 1, 0.12, 0.04, [0.4, 1.3, 0.5, 0.9], [0.3, 1, 0.4, 0], 0.8);
      }
    } else if (def.mark || def.scan) {
      const h = Math.max(0, this.terrain.heightAt(tx, ty)) + 0.15;
      ring(tx, ty, h, def.radius!, def.mark ? [1.8, 0.25, 0.2] : [0.4, 1, 1.8]);
    } else if (def.depth) {
      // Columns of water around the boat.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.283 + rnd(0.6);
        const x = p.x + Math.cos(a) * (1.4 + Math.random() * 1.6);
        const y = p.y + Math.sin(a) * (1.4 + Math.random() * 1.6);
        if (this.terrain.isWater(x, y)) this.pending.push({ x, y, size: 0.8, wait: k * 0.08 });
      }
    } else if (def.buff && !def.buff.cloak && !def.buff.silent) {
      ring(p.x, p.y, p.h + 0.2, 0.9, [1.6, 1.1, 0.3]);
      if (type === 'transport-helicopter')
        for (let i = 0; i < 16; i++) this.add.emit(p.x, p.h, p.y, rnd(6), 1 + Math.random() * 1.5, rnd(6), 1.3, 0.28, 0.12, [3, 2.4, 1.4, 1], [1.5, 0.6, 0.2, 0], 0.4, 2.5);
      else if (def.buff.speed && def.buff.speed > 1)
        for (let i = 0; i < 8; i++) this.fire.emit(p.x + rnd(0.2), p.h + 0.15, p.y + rnd(0.2), rnd(1.4), 0.4, rnd(1.4), 0.35, 0.35, 0.1, FIRE0, FIRE1, 0.3);
      else if (def.buff.rooted)
        for (let i = 0; i < 10; i++) this.smoke.emit(p.x + rnd(0.5), p.h + 0.05, p.y + rnd(0.5), rnd(1.6), 0.3, rnd(1.6), 1, 0.2, 0.8, [0.5, 0.42, 0.3, 0.5], [0.5, 0.44, 0.34, 0], 0.2);
    } else if (def.buff && this.world.players[player].team === this.entities.viewTeam) ring(p.x, p.y, p.h + 0.2, 0.7, [0.5, 0.7, 0.9]);
  }

  /** An interceptor races up from its battery and meets the missile above (x, y). */
  private intercept(id: number, power: PowerId, by: number, x: number, y: number): void {
    const from = this.entities.positions.get(id);
    let h = 0.2 + INTERCEPT_TICKS * FALL;
    if (POWERS[power].style === 'cruise') {
      const s = this.world.strikes.find((o) => o.owner === by && o.power === power && o.x === x && o.y === y);
      const c = s && cruiseAt(s, { x, y, tick: this.world.tick + INTERCEPT_TICKS }, this.world.tick);
      if (c) [x, y, h] = [c.x, c.y, Math.max(0, this.terrain.heightAt(c.x, c.y)) + c.h];
    }
    if (from && this.visible(from.x, from.y)) {
      this.add.emit(from.x, from.h + 0.9, from.y, 0, 0, 0, 0.12, 1, 1.4, FLASH0, FLASH1);
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const r = () => (Math.random() - 0.5) * 0.14;
        this.smoke.emit(from.x + (x - from.x) * t + r(), from.h + 0.8 + (h - from.h - 0.8) * t + r(), from.y + (y - from.y) * t + r(), r(), 0.08, r(), 1 + t * 1.2, 0.18, 0.55, [0.92, 0.92, 0.92, 0.75], [0.8, 0.8, 0.8, 0], 0.5);
      }
    }
    if (!this.visible(x, y)) return;
    const rnd = (k: number) => (Math.random() - 0.5) * k;
    this.add.emit(x, h, y, 0, 0, 0, 0.14, 2.6, 4, FLASH0, FLASH1);
    for (let i = 0; i < 16; i++) this.fire.emit(x, h, y, rnd(4), rnd(4), rnd(4), 0.4 + Math.random() * 0.3, 0.7, 1.5, FIRE0, FIRE1, 0.1);
    for (let i = 0; i < 24; i++) this.add.emit(x, h, y, rnd(12), rnd(10), rnd(12), 0.8 + Math.random() * 0.6, 0.12, 0.04, SPARK0, SPARK1, 0.6, 6);
    for (let i = 0; i < 12; i++) this.smoke.emit(x + rnd(0.6), h + rnd(0.6), y + rnd(0.6), rnd(1), rnd(0.6), rnd(1), 2 + Math.random(), 0.7, 1.9, [0.4, 0.38, 0.36, 0.7], [0.45, 0.45, 0.45, 0], 0.5);
    this.flashLight(x, h, y, 8 * this.bright, 0.4);
  }

  private flame(x: number, h: number, y: number): void {
    this.fire.emit(x, h, y, 0, 0.8, 0, 0.5, 0.55, 0.16, FIRE0, FIRE1);
  }

  private muzzle(from: number, tx: number, ty: number, weapon: WeaponType): void {
    const p = this.entities.positions.get(from);
    const ent = this.world.entities.get(from);
    if (!p || !ent || !this.visible(p.x, p.y)) return;
    const a = Math.atan2(ty - p.y, tx - p.x);
    const air = ent.kind === 'unit' && ent.air;
    const soldier = ent.kind === 'unit' && ent.def.category === 'infantry';
    const tip = ent.kind === 'unit' ? this.entities.modelOf(ent).muzzle : undefined;
    const reach = tip?.[0] ?? (ent.kind === 'building' ? 0.9 : soldier ? 0.18 : 0.5);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const x = p.x + dx * reach;
    const y = p.y + dy * reach;
    const h = p.h + (tip?.[1] ?? (air ? -0.05 : ent.kind === 'building' ? 0.55 : 0.4));
    const rnd = (k: number) => (Math.random() - 0.5) * k;
    if (weapon === 'bullet') {
      const s = soldier ? 0.17 : 0.27;
      this.add.emit(x, h, y, 0, 0, 0, 0.05, s, s * 1.2, FLASH0, FLASH1);
      for (let i = 1; i <= 2; i++) this.add.emit(x + dx * s * 0.42 * i, h, y + dy * s * 0.42 * i, 0, 0, 0, 0.045, s * (0.75 - i * 0.2), s * 0.2, FLASH0, FLASH1);
      if (this.keep()) this.smoke.emit(x, h, y, dx * 0.3, 0.25, dy * 0.3, 0.6, 0.08, 0.32, [0.6, 0.58, 0.55, 0.3], [0.6, 0.6, 0.6, 0], 0.3);
      return;
    }
    const big = weapon === 'shell' || weapon === 'artillery';
    const s = weapon === 'artillery' ? 1 : big ? (reach > 0.75 ? 0.9 : 0.68) : 0.4;
    // Tongue of fire along the barrel, with two side jets from the muzzle brake.
    this.add.emit(x, h, y, 0, 0, 0, 0.07, s * 0.8, s * 1.3, FLASH0, FLASH1);
    for (let i = 0; i < (big ? 5 : 2); i++) {
      const k = i * 0.17 * s;
      this.fire.emit(x + dx * k, h, y + dy * k, dx * 2.2 * s, 0.1, dy * 2.2 * s, 0.11 + i * 0.015, s * (0.52 - i * 0.07), s * 0.3, FIRE0, FIRE1, 0.02);
    }
    if (big) {
      for (const side of [-1, 1]) this.fire.emit(x - dy * side * 0.12 * s, h, y + dx * side * 0.12 * s, -dy * side * 2 * s, 0, dx * side * 2 * s, 0.09, 0.3 * s, 0.2 * s, FIRE0, FIRE1, 0.02);
      for (let i = 0; i < 4; i++)
        if (this.keep()) this.add.emit(x, h, y, dx * 5 + rnd(2), 0.6 + rnd(1.4), dy * 5 + rnd(2), 0.25, 0.05, 0.02, SPARK0, SPARK1, 0.2, 5);
    }
    for (let i = 0; i < (big ? 8 : 4); i++)
      if (this.keep()) this.smoke.emit(x, h, y, dx * (0.5 + Math.random() * 1.6) * s + rnd(0.4), 0.2 + Math.random() * 0.3, dy * (0.5 + Math.random() * 1.6) * s + rnd(0.4), 1.1 + Math.random(), 0.22 * s + 0.08, big ? 1.1 * s : 0.6, [0.62, 0.59, 0.55, 0.5], [0.52, 0.51, 0.5, 0], 0.25);
    // Backblast of rockets; dust shaken off the ground by big guns.
    if (!big && !air)
      for (let i = 0; i < 4; i++)
        if (this.keep()) this.smoke.emit(p.x - dx * 0.35, h, p.y - dy * 0.35, -dx * (1 + Math.random() * 2) + rnd(0.5), 0.1, -dy * (1 + Math.random() * 2) + rnd(0.5), 0.9, 0.16, 0.75, [0.72, 0.7, 0.66, 0.5], [0.65, 0.63, 0.6, 0], 0.15);
    if (big && !air && !(ent.kind === 'unit' && ent.naval)) {
      const n = Math.round(9 * s);
      for (let i = 0; i < n; i++) {
        if (!this.keep()) continue;
        const b = (i / n) * 6.283 + rnd(0.5);
        this.smoke.emit(p.x + Math.cos(b) * 0.45, p.h + 0.06, p.y + Math.sin(b) * 0.45, Math.cos(b) * 1.5 * s, 0.12, Math.sin(b) * 1.5 * s, 0.9, 0.18, 0.75 * s, [0.5, 0.42, 0.3, 0.38], [0.5, 0.44, 0.34, 0], 0.08);
      }
    }
    this.flashLight(x, h + 0.3, y, big ? 3.4 : 1.6, 0.1, 0xffb070);
  }

  private impact(x: number, y: number, weapon: WeaponType, splash: number): void {
    const g = Math.max(0, this.terrain.heightAt(x, y));
    if (weapon === 'bullet') {
      for (let i = 0; i < 3; i++)
        this.add.emit(x, g + 0.2, y, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.2, 0.08, 0.02, SPARK0, SPARK1, 0.5, 4);
      if (this.keep()) this.smoke.emit(x, g + 0.1, y, 0, 0.25, 0, 0.7, 0.15, 0.45, [0.55, 0.5, 0.42, 0.5], [0.55, 0.5, 0.42, 0], 0.5);
      return;
    }
    if (splash >= 4) {
      this.missileBlast(x, y, splash);
      return;
    }
    this.explosion(x, y, Math.max(0.35, Math.min(1.2, 0.35 + splash * 0.5)), -1);
  }

  /** Rising column of smoke, left leaning by the wind. */
  private column(x: number, y: number, size: number): void {
    const water = this.terrain.isWater(x, y);
    const g = water ? -0.1 : Math.max(0, this.terrain.heightAt(x, y));
    const sn = Math.round(9 * size);
    for (let i = 0; i < sn; i++)
      if (this.keep()) {
        const a = Math.random() * Math.PI * 2;
        const v = Math.random() * 0.6 * size;
        const c = water ? [0.85, 0.9, 0.92, 0.7] : [0.5, 0.36, 0.25, 0.6];
        this.smoke.emit(x, g + (0.3 + Math.random() * 0.4) * size, y, Math.cos(a) * v + 0.1, (0.5 + Math.random() * 0.9) * size, Math.sin(a) * v, 2 + Math.random() * 2.2, 0.55 * size, 2.1 * size, c, water ? [0.9, 0.92, 0.95, 0] : [0.24, 0.22, 0.2, 0], 0.5);
      }
  }

  /** Superweapon: one huge blast, a ring of smaller ones running outwards, and a mushroom cloud. */
  private missileBlast(x: number, y: number, r: number): void {
    this.explosion(x, y, 3.2, -1);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const d = r * Math.sqrt((i + 1) / 26);
      this.pending.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, size: 0.9 + Math.random() * 0.7, wait: 0.05 + (d / r) * 0.5 });
    }
    const g = Math.max(0, this.terrain.heightAt(x, y));
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const cap = i % 2 === 0;
      const v = cap ? 0.8 + Math.random() * 0.9 : Math.random() * 0.3;
      const up = cap ? 2.3 + Math.random() * 0.7 : 0.4 + Math.random() * 2;
      const c = Math.random() * 0.08;
      this.smoke.emit(x, g + 0.5, y, Math.cos(a) * v, up, Math.sin(a) * v, 4.5 + Math.random() * 2.5, 1.3, cap ? 3.6 : 2.4, [0.75 + c, 0.52 + c, 0.36 + c, 0.75], [0.36, 0.33, 0.3, 0], 0.5);
      if (i % 3 === 0) this.fire.emit(x, g + 0.5, y, Math.cos(a) * v, up, Math.sin(a) * v, 1 + Math.random() * 0.6, 1.4, 1.9, FIRE0, FIRE1, 0.3);
    }
    this.flashLight(x, g + 3, y, 20 * this.bright, 1.1, 0xffc890);
    this.shake = 1;
  }

  /** Flash, rolling fireball, sparks, thrown earth or water, burning pieces, smoke and a scorch mark. `size` ≈ 0.5 small .. 2 building. */
  private explosion(x: number, y: number, size: number, time: number): void {
    const water = this.terrain.isWater(x, y);
    const g = water ? -0.1 : Math.max(0, this.terrain.heightAt(x, y));
    const rnd = (k: number) => (Math.random() - 0.5) * k;
    this.add.emit(x, g + 0.3 * size, y, 0, 0, 0, 0.09, 0.9 * size, 1.7 * size, FLASH0, FLASH1);
    // Fireball: a hot core that climbs, and a skirt rolling outwards.
    const n = Math.round(13 * Math.sqrt(size) * (0.6 + size * 0.4));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const core = i % 3 === 0;
      const v = (core ? 0.35 : 0.9 + Math.random() * 1.3) * size;
      this.fire.emit(
        x + rnd(0.25 * size), g + (core ? 0.35 : 0.15) * size, y + rnd(0.25 * size),
        Math.cos(a) * v, (core ? 1.6 + Math.random() * 1.6 : 0.3 + Math.random() * 1.1) * size, Math.sin(a) * v,
        0.38 + Math.random() * 0.4 + size * 0.06, 0.5 * size, (core ? 1.35 : 0.95) * size, FIRE0, FIRE1, 0.06,
      );
    }
    for (let i = 0; i < n; i++)
      if (this.keep()) {
        const a = Math.random() * Math.PI * 2;
        const v = 2 + Math.random() * 4;
        this.add.emit(x, g + 0.2, y, Math.cos(a) * v * size, (2 + Math.random() * 4) * size, Math.sin(a) * v * size, 0.6 + Math.random() * 0.5, 0.075, 0.03, SPARK0, SPARK1, 0.6, 9);
      }
    // Smoke swallows the fireball a moment later.
    if (this.late.length < 14) this.late.push({ x, y, size, wait: water ? 0 : 0.2 + 0.05 * size });
    // Spikes of earth or water.
    const spikes = Math.round((water ? 14 : 9) * Math.min(1.4, size));
    for (let i = 0; i < spikes; i++) {
      if (!water && !this.keep()) continue;
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.9) * size;
      this.smoke.emit(x, g + 0.05, y, Math.cos(a) * v, (2.6 + Math.random() * 3) * Math.sqrt(size), Math.sin(a) * v, 0.75 + Math.random() * 0.35, 0.2 * size, 0.62 * size, water ? [0.86, 0.93, 0.96, 0.85] : [0.3, 0.22, 0.13, 0.9], water ? [0.9, 0.95, 1, 0] : [0.4, 0.32, 0.22, 0], 0.5, 6.5);
    }
    if (!water) {
      for (let i = 0; i < Math.round(8 * size); i++)
        if (this.keep()) {
          const a = Math.random() * Math.PI * 2;
          this.smoke.emit(x, g + 0.2, y, Math.cos(a) * 2.8 * size, (2.5 + Math.random() * 2.5) * size, Math.sin(a) * 2.8 * size, 1.1, 0.1, 0.07, [0.08, 0.07, 0.06, 1], [0.08, 0.07, 0.06, 0.8], 0.8, 9);
        }
      if (size >= 1.1)
        for (let i = 0; i < 5 && this.chunks.length < 60; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = 1.4 + Math.random() * 2.2;
          this.chunks.push({ x, y, h: g + 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 3.2 + Math.random() * 2.6, left: 1.6 });
        }
      this.decal(x, y, g, 1.15 * size + 0.3);
      if (size >= 0.7 && this.fires.length < 40)
        this.fires.push({ x, y, h: g, r: 0.35 * size, left: 2 + size * 2 + Math.random() * 2 });
    }
    this.flashLight(x, g + 0.8 * size, y, 3.2 * Math.min(1.6, size) * this.bright, 0.35 + 0.2 * size);
    if (size >= 1.1) {
      if (this.waveList.length >= 24) this.waveList.shift();
      this.waveList.push({ x, y, h: g + 0.09, size, age: 0 });
    }
    if (size >= 1.3) {
      this.hotspot = { x, y, t: time };
      this.shake = Math.min(1, this.shake + 0.25 * size);
    }
  }

  private decal(x: number, y: number, h: number, s: number): void {
    if (this.decalList.length >= 150) this.decalList.shift();
    this.decalList.push({ x, y, h: h + 0.015, s, r: Math.random() * 6.28, until: performance.now() / 1000 + 90 });
  }

  // ------------------------------------------------------------------ per frame
  /** Local effects use the interpolated model position, never simulation randomness. */
  private engineTrail(u: Unit, dt: number, camera: THREE.Vector3): void {
    if (u.def.category === 'infantry' || u.def.submarine) return;
    const p = this.entities.positions.get(u.id);
    if (!p || (p.x - camera.x) ** 2 + (p.y - camera.z) ** 2 > 42 ** 2) return;
    const moving = u.x !== u.prevX || u.y !== u.prevY;
    const damaged = u.hp < u.maxHp * 0.35;
    if (!moving && !damaged) return;
    const dx = Math.cos(u.facing);
    const dy = Math.sin(u.facing);
    const r = Math.max(0.25, u.radius);
    const x = p.x - dx * r;
    const y = p.y - dy * r;
    if (damaged && Math.random() < dt * 7 && this.keep()) {
      this.smoke.emit(x, p.h + r * 0.65, y, 0.12, 0.48, 0.04, 1.65, 0.16, 0.78,
        [0.1, 0.09, 0.08, 0.68], [0.26, 0.25, 0.24, 0], 0.7);
    }
    if (!moving || Math.random() >= dt * (u.air ? 24 : 9) || !this.keep()) return;
    if (u.air) {
      if (!isPlane(u.def) || (u.flight && u.flight.alt < 0.15)) return;
      this.add.emit(x, p.h, y, -dx * 0.7, 0, -dy * 0.7, 0.13, 0.23, 0.05,
        [0.75, 1.65, 3.6, 0.85], [0.25, 0.55, 1.2, 0]);
      return;
    }
    if (u.naval) {
      // The two arms drift apart as the stern moves on.
      for (const side of [-1, 1]) {
        this.smoke.emit(x - side * dy * r * 0.4, p.h + 0.04, y + side * dx * r * 0.4,
          -side * dy * 0.36, 0, side * dx * 0.36, 1.45, 0.18, 0.46,
          [0.74, 0.94, 1, 0.62], [0.55, 0.82, 0.93, 0]);
      }
      return;
    }
    const map = this.world.map;
    const tile = map.tiles[Math.floor(p.y) * map.width + Math.floor(p.x)];
    if (tile === 'water' || tile === 'concrete' || tile === 'road') return;
    const snow = tile === 'snow' || this.weatherKind === 'snow';
    const side = (Math.random() - 0.5) * r * 1.5;
    this.smoke.emit(x - dy * side, p.h + 0.06, y + dx * side, -dx * 0.23, 0.17, -dy * 0.23,
      this.weatherKind === 'rain' ? 0.28 : 0.92, 0.15, 0.72,
      snow ? [0.9, 0.96, 1, 0.46] : tile === 'sand' ? [0.82, 0.61, 0.34, 0.46] : [0.43, 0.35, 0.22, 0.3],
      snow ? [0.8, 0.9, 1, 0] : [0.57, 0.46, 0.31, 0], 0.18);
  }

  update(dt: number, alpha: number, time: number, camTarget: THREE.Vector3): void {
    // Projectiles: glowing slugs; rockets and missiles leave a smoke trail.
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    let n = 0;
    let rockets = 0;
    let shells = 0;
    for (const p of this.world.projectiles) {
      if (n >= 512) break;
      const prev = this.projPrev.get(p.id) ?? { x: p.startX, y: p.startY };
      const x = prev.x + (p.x - prev.x) * alpha;
      const y = prev.y + (p.y - prev.y) * alpha;
      if (!this.visible(x, y)) continue;
      const total = Math.hypot(p.tx - p.startX, p.ty - p.startY) || 1;
      const t = Math.min(1, Math.hypot(x - p.startX, y - p.startY) / total);
      const src = this.entities.positions.get(p.sourceId);
      const shooter = this.world.entities.get(p.sourceId);
      const lift = (shooter?.kind === 'unit' ? this.entities.modelOf(shooter).muzzle?.[1] : 0.55) ?? 0.35;
      const h0 = (src?.h ?? this.terrain.heightAt(p.startX, p.startY)) + lift;
      const tgtEnt = p.targetId !== null ? this.entities.positions.get(p.targetId) : undefined;
      const h1 = (tgtEnt?.h ?? Math.max(0, this.terrain.heightAt(p.tx, p.ty))) + (p.air ? 0 : 0.25);
      const h = h0 + (h1 - h0) * t + 4 * p.apex * 0.5 * t * (1 - t);
      const dh = (h1 - h0) / total + 4 * p.apex * 0.5 * (1 - 2 * t) / total;
      const yaw = Math.atan2(p.ty - p.startY, p.tx - p.startX);
      const w = p.weapon.type;
      // Bombs fall in a volley too, but without a motor.
      const guided = w === 'rocket' || w === 'missile' || (!!p.weapon.volley && p.weapon.range > 2);
      e.set(0, -yaw, Math.atan(dh), 'YXZ');
      q.setFromEuler(e);
      if (guided) {
        // Real rocket on a tail of fire and a rope of smoke.
        const k = w === 'missile' ? 1.45 : w === 'artillery' ? 0.8 : 1;
        if (rockets < 256) this.rockets.setMatrixAt(rockets++, m.compose(v.set(x, h, y), q, sc.setScalar(k)));
        const bx = x - Math.cos(yaw) * 0.2 * k;
        const by = y - Math.sin(yaw) * 0.2 * k;
        const bh = h - dh * 0.2 * k;
        this.add.emit(bx, bh, by, 0, 0, 0, 0.05, 0.26 * k, 0.12, FLASH0, FIRE1);
        this.fire.emit(bx, bh, by, 0, 0, 0, 0.16, 0.2 * k, 0.05, FIRE0, FIRE1);
        const drift = () => (Math.random() - 0.5) * 0.12;
        this.smoke.emit(bx, bh, by, drift(), 0.08, drift(), 1.1 + Math.random() * 0.7, 0.13 * k, 0.5 * k, [0.8, 0.78, 0.75, 0.6], [0.68, 0.68, 0.68, 0], 0.5);
        continue;
      }
      if (w === 'bullet') {
        m.compose(v.set(x, h, y), q, sc.set(2.1, 0.42, 0.42));
        c.setRGB(7, 4.4, 1.3);
      } else {
        // Shell with a glowing tracer behind it.
        const k = w === 'artillery' ? 1.6 : 1.1;
        if (shells < 256) this.shells.setMatrixAt(shells++, m.compose(v.set(x, h, y), q, sc.setScalar(k)));
        m.compose(v.set(x - Math.cos(yaw) * 0.22 * k, h - dh * 0.22 * k, y - Math.sin(yaw) * 0.22 * k), q, sc.set(1.5 * k, 0.55 * k, 0.55 * k));
        c.setRGB(5, 2.2, 0.5);
        if (this.keep()) this.smoke.emit(x, h, y, 0, 0.05, 0, 0.5, 0.07, 0.24, [0.7, 0.68, 0.65, 0.3], [0.7, 0.7, 0.7, 0], 0.5);
      }
      this.proj.setMatrixAt(n, m);
      this.proj.setColorAt(n, c);
      n++;
    }
    for (const s of this.world.strikes) {
      const now = this.world.tick - 1 + alpha;
      const style = POWERS[s.power].style;
      if (style === 'bombs') {
        // Bombs tumble down from the planes.
        for (const b of s.blasts) {
          const t = 1 - (b.tick - now) / 16;
          if (t < 0 || t > 1 || !this.visible(b.x, b.y) || shells >= 256) continue;
          q.setFromEuler(e.set(0, -s.angle, -0.4 - t * 1.1, 'YXZ'));
          const back = (1 - t) * 1.6;
          this.shells.setMatrixAt(shells++, m.compose(v.set(b.x - Math.cos(s.angle) * back, STRIKE_HEIGHT * (1 - t * t), b.y - Math.sin(s.angle) * back), q, sc.setScalar(2.6)));
        }
        continue;
      }
      if (style === 'troops' || style === 'tunnel') continue;
      // Missiles: `tail` points away from the way they fly.
      const missile = (x: number, h: number, y: number, pitch: number, size: number, launch: boolean) => {
        if (!this.visible(x, y) || rockets >= 256) return;
        q.setFromEuler(e.set(0, -s.angle, pitch, 'YXZ'));
        this.rockets.setMatrixAt(rockets++, m.compose(v.set(x, h, y), q, sc.set(size * 1.25, size * 0.75, size * 0.75)));
        if (dt <= 0) return;
        const back = size * 0.21;
        const bx = x - Math.cos(s.angle) * Math.cos(pitch) * back;
        const by = y - Math.sin(s.angle) * Math.cos(pitch) * back;
        const bh = h - Math.sin(pitch) * back;
        const k = size / 6;
        const r = () => (Math.random() - 0.5) * 0.6 * k;
        this.add.emit(bx, bh, by, 0, 0, 0, 0.06, 1.5 * k, 0.8 * k, FLASH0, FIRE1);
        for (let i = 0; i < 3; i++) {
          this.fire.emit(bx + r() * 0.3, bh, by + r() * 0.3, r(), -Math.sin(pitch) * 1.5, r(), 0.35, 0.8 * k, 0.3 * k, FIRE0, FIRE1);
          this.smoke.emit(bx + r() * 0.4, bh, by + r() * 0.4, r() * (launch ? 6 : 1), 0.1, r() * (launch ? 6 : 1), 2.5 + Math.random(), 0.7 * k, 1.9 * k, [0.85, 0.83, 0.8, 0.7], [0.7, 0.7, 0.7, 0], 0.4);
        }
      };
      if (style === 'cruise') {
        for (const b of s.blasts) {
          const c = cruiseAt(s, b, now);
          if (c) missile(c.x, Math.max(0, this.terrain.heightAt(c.x, c.y)) + c.h, c.y, c.pitch, 3.4, c.t < 0.06);
        }
        continue;
      }
      // Fire rockets rain down at a slant from the side of the launchers.
      if (style === 'rockets') {
        for (const b of s.blasts) {
          const left = b.tick - now;
          if (left > 0 && left < 22) missile(b.x - Math.cos(s.angle) * left * 0.42, 0.2 + left * 0.3, b.y - Math.sin(s.angle) * left * 0.42, -0.62, 1.9, false);
        }
        continue;
      }
      // Ballistic: one climbs out of the silo, its warheads come down on the target.
      const up = now - s.start;
      if (up < 50) missile(s.fromX, 0.5 + 0.008 * up * up, s.fromY, Math.PI / 2, s.power === 'icbm' ? 8 : 6, up < 20);
      for (const b of s.blasts) {
        const left = b.tick - now;
        if (left > 0 && left < 26) missile(b.x - Math.cos(s.angle) * left * 0.12, 0.2 + left * FALL, b.y - Math.sin(s.angle) * left * 0.12, -Math.PI / 2 + 0.16, s.power === 'icbm' ? 4 : 6, false);
      }
    }
    this.rockets.count = rockets;
    this.rockets.instanceMatrix.needsUpdate = true;
    this.shells.count = shells;
    this.shells.instanceMatrix.needsUpdate = true;
    this.proj.count = n;
    this.proj.instanceMatrix.needsUpdate = true;
    if (this.proj.instanceColor) this.proj.instanceColor.needsUpdate = true;

    // Burning wrecks and damaged buildings smoke.
    for (const wk of this.entities.activeWrecks) {
      const left = wk.until - time;
      if (left > 2 && Math.random() < dt * 6 && this.visible(wk.x, wk.y)) {
        this.smoke.emit(wk.x, wk.h + 0.35, wk.y, 0.15, 0.35, 0.05, 2.5 + Math.random(), 0.25, 1.3, [0.3, 0.27, 0.24, 0.5], [0.36, 0.36, 0.36, 0], 0.85);
        if (left > 7 && Math.random() < 0.5) this.fire.emit(wk.x, wk.h + 0.3, wk.y, 0, 0.5, 0, 0.35, 0.3, 0.1, FIRE0, FIRE1);
      }
    }
    for (const e of this.world.entities.values()) {
      if (dt > 0 && e.kind === 'unit' && !e.dead && this.entities.shown.has(e.id)) this.engineTrail(e, dt, camTarget);
      // Burning (incendiary weapons).
      if (!e.burn || e.dead || !this.entities.shown.has(e.id) || Math.random() > dt * 14) continue;
      const pos = this.entities.positions.get(e.id);
      if (!pos) continue;
      const r = e.kind === 'building' ? e.w * 0.35 : 0.2;
      this.flame(pos.x + (Math.random() - 0.5) * 2 * r, pos.h + (e.kind === 'building' ? 0.7 : 0.3), pos.y + (Math.random() - 0.5) * 2 * r);
    }
    for (const b of this.world.entities.values()) {
      if (b.kind !== 'building' || b.dead || !b.complete) continue;
      const pos = this.entities.positions.get(b.id);
      if (!pos) continue;
      const hurt = 1 - b.hp / b.maxHp;
      if (hurt > 0.4 && Math.random() < dt * 8 * hurt && this.visible(b.x, b.y)) {
        const x = b.x + (Math.random() - 0.5) * b.w * 0.6;
        const y = b.y + (Math.random() - 0.5) * b.h * 0.6;
        this.smoke.emit(x, pos.h + 0.9, y, 0.1, 0.4, 0, 3, 0.35, 1.6, [0.28, 0.25, 0.22, 0.55], [0.36, 0.36, 0.36, 0], 0.85);
        if (hurt > 0.65) this.fire.emit(x, pos.h + 0.7, y, 0, 0.6, 0, 0.4, 0.45, 0.15, FIRE0, FIRE1);
      }
      // Chimneys.
      const stacks = this.entities.modelOf(b).chimneys;
      if (stacks?.length && Math.random() < dt * 5 && this.visible(b.x, b.y)) {
        const yaw = buildingYaw(b.w, b.h, b.facing);
        const [cx, cy, cz] = stacks[Math.floor(Math.random() * stacks.length)];
        this.smoke.emit(b.x + Math.cos(yaw) * cx - Math.sin(yaw) * cz, pos.h + cy, b.y + Math.sin(yaw) * cx + Math.cos(yaw) * cz, 0.14, 0.42, 0.05, 3.2, 0.16, 0.95, [0.16, 0.15, 0.14, 0.5], [0.4, 0.39, 0.38, 0], 0.9);
      }
    }

    for (const p of this.pending) p.wait -= dt;
    const due = this.pending.filter((p) => p.wait <= 0);
    if (due.length) {
      this.pending = this.pending.filter((p) => p.wait > 0);
      for (const p of due) this.explosion(p.x, p.y, p.size, time);
    }
    for (const p of this.late) if ((p.wait -= dt) <= 0) this.column(p.x, p.y, p.size);
    this.late = this.late.filter((p) => p.wait > 0);
    for (const f of this.fires) {
      f.left -= dt;
      const k = Math.min(1, f.left / 2);
      if (Math.random() > dt * 12 * k || !this.visible(f.x, f.y)) continue;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * f.r;
      this.flame(f.x + Math.cos(a) * r, f.h + 0.08, f.y + Math.sin(a) * r);
      if (Math.random() < 0.25 && this.keep())
        this.smoke.emit(f.x, f.h + 0.35, f.y, 0.12, 0.4, 0.04, 2.2, 0.25, 1.1, [0.14, 0.13, 0.12, 0.45], [0.3, 0.3, 0.3, 0], 0.85);
    }
    this.fires = this.fires.filter((f) => f.left > 0);

    for (const k of this.chunks) {
      k.left -= dt;
      k.vh -= 9 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.h += k.vh * dt;
      if (k.h < this.terrain.heightAt(k.x, k.y)) k.left = 0;
      if (dt <= 0 || !this.visible(k.x, k.y)) continue;
      this.fire.emit(k.x, k.h, k.y, 0, 0, 0, 0.22, 0.2, 0.06, FIRE0, FIRE1);
      if (this.keep()) this.smoke.emit(k.x, k.h, k.y, 0, 0.1, 0, 1.2, 0.14, 0.5, [0.14, 0.13, 0.12, 0.6], [0.35, 0.34, 0.33, 0], 0.6);
    }
    this.chunks = this.chunks.filter((k) => k.left > 0);

    this.add.update(dt);
    this.fire.update(dt);
    this.smoke.update(dt);

    for (const w of this.waveList) w.age += dt;
    this.waveList = this.waveList.filter((w) => w.age < 0.45);
    this.waveList.forEach((w, i) => {
      const t = w.age / 0.45;
      const d = (0.6 + 3.6 * Math.sqrt(t)) * w.size;
      this.waves.setMatrixAt(i, m.compose(v.set(w.x, w.h, w.y), q.identity(), sc.set(d, 1, d)));
      const b = (1 - t) * (1 - t);
      this.waves.setColorAt(i, c.setRGB(0.45 * b, 0.3 * b, 0.17 * b));
    });
    this.waves.count = this.waveList.length;
    this.waves.instanceMatrix.needsUpdate = true;
    this.waves.instanceColor!.needsUpdate = true;

    for (const l of this.lights) {
      if (l.life > 0) l.life -= dt;
      const k = Math.max(0, l.life / l.max);
      l.light.intensity = l.power * k * k * 6;
    }

    // Scorch decals shrink away at the end of their life.
    const now = performance.now() / 1000;
    this.decalList = this.decalList.filter((d) => d.until > now);
    this.decalList.forEach((d, i) => {
      const k = Math.min(1, (d.until - now) / 3);
      m.compose(v.set(d.x, d.h, d.y), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.r), sc.set(d.s * k, 1, d.s * k));
      this.decals.setMatrixAt(i, m);
    });
    this.decals.count = this.decalList.length;
    this.decals.instanceMatrix.needsUpdate = true;

    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.updateWeather(dt, camTarget);
  }

  // ------------------------------------------------------------------ weather
  setWeather(kind: Weather): void {
    if (this.weather) {
      this.group.remove(this.weather);
      this.weather.geometry.dispose();
    }
    this.weather = null;
    this.weatherKind = kind;
    if (kind === 'clear') return;
    const N = kind === 'rain' ? 3500 : kind === 'snow' ? 3000 : 2500;
    if (kind === 'rain') {
      const pos = new Float32Array(N * 6);
      for (let i = 0; i < N; i++) {
        const x = (Math.random() - 0.5) * 40;
        const y = Math.random() * 14;
        const z = (Math.random() - 0.5) * 40;
        pos.set([x, y, z, x + 0.05, y + 0.45, z + 0.03], i * 6);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      this.weather = new THREE.LineSegments(
        g,
        new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.35, depthWrite: false }),
      );
    } else {
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) pos.set([(Math.random() - 0.5) * 40, Math.random() * 14, (Math.random() - 0.5) * 40], i * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      this.weather = new THREE.Points(
        g,
        new THREE.PointsMaterial({
          color: kind === 'snow' ? 0xffffff : 0xc9a66b,
          size: kind === 'snow' ? 0.09 : 0.06,
          map: blobTexture(1.5),
          transparent: true,
          opacity: kind === 'snow' ? 0.9 : 0.55,
          depthWrite: false,
        }),
      );
    }
    this.weatherVel = new Float32Array(N);
    for (let i = 0; i < N; i++) this.weatherVel[i] = 0.8 + Math.random() * 0.4;
    this.weather.frustumCulled = false;
    this.group.add(this.weather);
  }

  private updateWeather(dt: number, c: THREE.Vector3): void {
    if (!this.weather) return;
    this.weather.position.set(c.x, 0, c.z);
    const attr = this.weather.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const kind = this.weatherKind;
    const N = this.weatherVel.length;
    const t = performance.now() / 1000;
    if (kind === 'rain') {
      for (let i = 0; i < N; i++) {
        const fall = 16 * this.weatherVel[i] * dt;
        a[i * 6 + 1] -= fall;
        a[i * 6 + 4] -= fall;
        a[i * 6] -= fall * 0.1;
        a[i * 6 + 3] -= fall * 0.1;
        if (a[i * 6 + 1] < 0) {
          const x = (Math.random() - 0.5) * 40;
          const z = (Math.random() - 0.5) * 40;
          a.set([x, 14, z, x + 0.05, 14.45, z + 0.03], i * 6);
        }
      }
    } else {
      const speed = kind === 'snow' ? 0.9 : 0.5;
      const wind = kind === 'sandstorm' ? 7 : 0.4;
      for (let i = 0; i < N; i++) {
        a[i * 3 + 1] -= speed * this.weatherVel[i] * dt;
        a[i * 3] += (wind + Math.sin(t + i) * 0.4) * dt;
        a[i * 3 + 2] += Math.cos(t * 0.7 + i) * 0.3 * dt;
        if (a[i * 3 + 1] < 0 || a[i * 3] > 20) {
          a[i * 3] = kind === 'sandstorm' ? -20 + Math.random() * 6 : (Math.random() - 0.5) * 40;
          a[i * 3 + 1] = kind === 'sandstorm' ? Math.random() * 6 : 14;
          a[i * 3 + 2] = (Math.random() - 0.5) * 40;
        }
      }
    }
    attr.needsUpdate = true;
  }
}
