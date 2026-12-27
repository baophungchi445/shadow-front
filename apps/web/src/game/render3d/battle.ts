import type { Hearing } from '../audio';
import * as THREE from 'three';
import type { EntityId, GameEvent } from '@shadow-front/shared-types';
import type { Entity, Unit } from '@shadow-front/game-core';
import { ABILITIES } from '@shadow-front/game-data';
import type { GameController } from '../GameController';
import type { SceneSettings } from '../scenes/BattleScene';
import { CameraRig } from './camera';
import { Effects } from './effects';
import { EntityRenderer } from './entities';
import { FogOfWarLayer } from './fow';
import { BattleInput } from './input';
import { Overlay, buildingTop } from './overlay';
import { QUALITY_SETTINGS, Stage, moodOf, type Quality } from './stage';
import { WATER_Y, Terrain } from './terrain';

/** The view centre moves out from under the HUD (bottom panels, console on the right) by this many pixels. */
const HUD_LIFT = 45;
const HUD_SIDE = 136;

/** Dynamic resolution: below ~30 FPS the glow goes first, then a little resolution (more would show jagged edges), tried higher again when the frame rate has been steady for a while. */
const SLOW_MS = 34;
const FAST_MS = 21;
/** Slow seconds in a row before the glow is given up. */
const SLOW_SECONDS = 3;

/** Rebuilding the ground after trees or city blocks fall is not free: at most this often (seconds). */
const TERRAIN_REFRESH = 3;

/**
 * The 3D battlefield (v0.20): draws a GameController's World with Three.js and turns player input into controller
 * commands. Same role as the Phaser BattleScene; no gameplay rules here.
 */
export class Battle3D {
  private readonly rig: CameraRig;
  private readonly stage: Stage;
  private readonly fow: FogOfWarLayer;
  private readonly terrain: Terrain;
  private readonly entities: EntityRenderer;
  private readonly effects: Effects;
  private readonly overlay: Overlay;
  private readonly input: BattleInput;
  private readonly resizeObserver: ResizeObserver;
  private readonly off: (() => void)[];
  private readonly mood;
  private quality: Quality;
  private raf = 0;
  private last = 0;
  /** Seconds of visible action (stops while paused), drives the animations. */
  private clock = 0;
  private alpha = 0;
  private terrainVersion: number;
  private terrainWait = 0;
  private daylight = -1;
  private scale = 1;
  private pace = { ms: 0, frames: 0, steady: 0, slow: 0, retry: 6 };
  private readonly ray = new THREE.Raycaster();
  private readonly v = new THREE.Vector3();

  constructor(
    private readonly host: HTMLElement,
    private readonly ctrl: GameController,
    private readonly settings: SceneSettings,
  ) {
    const world = ctrl.world;
    this.quality = settings.graphicsQuality3d;
    this.mood = moodOf(world.map);
    this.rig = new CameraRig(host, { w: world.map.width, h: world.map.height }, false);
    this.rig.setDistance(19);
    this.stage = new Stage(host, this.rig.camera);
    this.fow = new FogOfWarLayer(world.map.width, world.map.height);
    this.fow.enabled = true;
    this.fow.update(world.fog.visibleGrid(ctrl.team), world.fog.exploredGrid(ctrl.team));
    this.terrain = new Terrain(world.map, this.fow, this.mood === 'snow', world.bridges);
    this.terrainVersion = world.terrainVersion;
    this.entities = new EntityRenderer(world, this.terrain, this.fow);
    this.entities.viewTeam = ctrl.team;
    this.entities.seen = ctrl.scouted;
    this.entities.bars = false;
    const own = new THREE.Color(0xc6ff5a);
    const ally = new THREE.Color(0xf2d04a);
    const enemy = new THREE.Color(0xff4a40);
    this.entities.highlight = (e) =>
      // Units have a ring: a rim around every rotor blade and barrel only makes them hard to read.
      e.kind === 'unit' || !ctrl.selection.has(e.id) ? null : e.owner === ctrl.humanId ? own : e.team === ctrl.team ? ally : enemy;
    this.entities.marked = (u) => ctrl.selection.has(u.id);
    const { lights, keepEvery } = QUALITY_SETTINGS[this.quality];
    this.effects = new Effects(world, this.terrain, this.entities, this.fow, {
      particles: QUALITY_SETTINGS.high.particles,
      lights,
      keepEvery,
    });
    this.effects.setWeather(world.weather);
    this.overlay = new Overlay(ctrl, this.terrain, this.entities, this.fow);
    this.stage.scene.add(this.terrain.group, this.entities.group, this.effects.group, this.overlay.group);
    this.stage.setWeather(world.weather);
    this.updateDaylight();
    this.stage.setQuality(this.quality);
    this.input = new BattleInput(this.stage.renderer.domElement, ctrl, settings, this.rig, {
      groundAt: (x, y) => this.groundAt(x, y),
      pick: (x, y) => this.pick(x, y),
      unitsIn: (x0, y0, x1, y1, type) => this.unitsIn(x0, y0, x1, y1, type),
      marker: (x, y, color) => this.overlay.marker(x, y, color),
    });

    this.off = [
      ctrl.events.on('centerCamera', ({ x, y }) => this.rig.lookAt(x, y, true)),
      ctrl.events.on('moveOrder', ({ x, y }) => {
        if (settings.cameraFollows) this.rig.lookAt(x, y);
      }),
    ];
    ctrl.beforeTick = () => this.effects.snapshot();
    ctrl.centerOnStart();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    // The match waits for the shaders.
    const start = () => {
      if (this.disposed) return;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    };
    this.ready = this.stage.prepare().then(start, start);
  }

  /** Settles when the first frame is about to be drawn. */
  readonly ready: Promise<void>;
  private disposed = false;

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.off.forEach((f) => f());
    this.ctrl.beforeTick = null;
    this.input.dispose();
    this.stage.dispose();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.rig.resize(w, h, HUD_LIFT, HUD_SIDE);
    this.stage.resize();
    this.effects.pointScale =
      (h * this.stage.renderer.getPixelRatio()) /
      (2 * Math.tan(THREE.MathUtils.degToRad(this.rig.camera.fov / 2)));
  }

  /** Follows the day / night cycle in small steps (each one rebuilds the sky light). */
  private updateDaylight(): void {
    const d = this.ctrl.world.daylight();
    if (this.daylight >= 0 && d !== 0 && d !== 1 && Math.abs(d - this.daylight) < 0.04) return;
    if (d === this.daylight) return;
    this.daylight = d;
    this.stage.setDaylight(d, this.mood);
    // Beyond the map there is only the dark of the unexplored.
    this.stage.scene.background = new THREE.Color(0x030405);
    this.entities.glow.setScalar(this.stage.lighting.glow);
    this.entities.poolLight = 0.15 + 1.05 * (1 - d);
  }

  private readonly loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const ms = Math.max(0, now - this.last);
    this.last = now;
    // Animations never jump after a stall; the simulation catches up on its own.
    const dt = Math.min(0.1, ms / 1000);
    const c = this.ctrl;
    const world = c.world;
    const alpha = c.update(ms);
    if (!c.paused) this.alpha = alpha;
    const step = c.paused ? 0 : dt;
    this.clock += step;

    if (this.settings.graphicsQuality3d !== this.quality) this.applyQuality();
    this.adaptResolution(ms);
    this.updateDaylight();
    this.terrainWait -= dt;
    if (world.terrainVersion !== this.terrainVersion && this.terrainWait <= 0) {
      this.terrainVersion = world.terrainVersion;
      this.terrainWait = TERRAIN_REFRESH;
      this.terrain.refresh(world.map);
    }
    this.entities.viewTeam = c.team;
    this.fow.update(world.fog.visibleGrid(c.team), world.fog.exploredGrid(c.team), Math.min(1, dt * 7));

    this.input.update(dt);
    this.rig.update(dt, this.effects.shake);
    this.rig.camera.updateMatrixWorld();
    this.stage.followShadow(this.rig.target, this.rig.distance);
    // Events first: a destroyed unit's last position must still be known for its explosion and wreck.
    this.consumeEvents(c.drainRenderEvents());
    c.hearEngines((x, y) => this.hear(x, y));
    this.entities.update(this.alpha, this.clock, this.rig.camera);
    this.effects.update(step, this.alpha, this.clock, this.rig.target);
    this.overlay.update(this.rig.camera, this.rig.distance, this.clock, this.input.placementTile(), this.input.aimPoint(), this.input.sellTarget());
    this.terrain.update(this.clock);
    this.stage.render();
    this.publishCameraView();
  };

  /** Keeps the game fluid on weak GPUs by trading sharpness, judged on one-second averages. */
  private adaptResolution(ms: number): void {
    const p = this.pace;
    // Ignore stalls (tab in the background, first frames).
    if (ms > 250) return;
    p.ms += ms;
    p.frames++;
    if (p.ms < 1000) return;
    const avg = p.ms / p.frames;
    p.ms = p.frames = 0;
    p.steady = avg < FAST_MS ? p.steady + 1 : 0;
    p.slow = avg > SLOW_MS ? p.slow + 1 : 0;
    // The glow costs far more than sharpness: without it the picture is drawn straight to the screen, still smoothed.
    if (this.stage.hasPost && this.quality !== 'high' && p.slow) {
      if (p.slow >= SLOW_SECONDS && this.stage.dropPost()) p.slow = 0;
      return;
    }
    const min = this.stage.minScale;
    let next = this.scale;
    if (avg > SLOW_MS && this.scale > min) {
      next = Math.max(min, this.scale * 0.88);
      // The last increase was too much: wait longer before the next try.
      p.retry = Math.min(60, p.retry * 1.5);
    } else if (p.steady >= p.retry && this.scale < 1) {
      next = Math.min(1, this.scale / 0.92);
      p.steady = 0;
    }
    if (next === this.scale) return;
    this.scale = next;
    this.stage.setScale(next);
    this.resize();
  }

  private applyQuality(): void {
    this.quality = this.settings.graphicsQuality3d;
    // Judge the new level afresh, from full resolution.
    this.scale = 1;
    this.pace = { ms: 0, frames: 0, steady: 0, slow: 0, retry: 6 };
    this.stage.setScale(1);
    this.stage.setQuality(this.quality);
    this.effects.setQuality(QUALITY_SETTINGS[this.quality]);
    this.resize();
  }

  /** 1 at the centre of the view, 0 far off screen. */
  private audibility(x: number, y: number): number {
    const d = Math.hypot(x - this.rig.target.x, y - this.rig.target.z);
    return Math.max(0, 1 - d / (this.rig.distance * 0.95));
  }

  /** Loudness and side of a place, as seen by the camera. */
  private hear(x: number, y: number): Hearing {
    const m = this.rig.camera.matrixWorld.elements;
    const side = (x - this.rig.target.x) * m[0] + (y - this.rig.target.z) * m[2];
    return { gain: this.audibility(x, y), pan: side / (this.rig.distance * 0.7) };
  }

  private consumeEvents(events: GameEvent[]): void {
    if (!events.length) return;
    const { world, team, sfx } = this.ctrl;
    this.effects.handle(events, this.clock);
    for (const e of events) {
      // A ballistic missile is heard everywhere.
      if (e.type === 'hit' && e.splash >= 4) sfx.play('explosionBig', 1);
      if (e.type === 'intercepted') sfx.play('explosion', Math.max(0.4, this.audibility(e.x, e.y)));
      if (!('x' in e) || !world.fog.isVisible(team, e.x, e.y)) continue;
      const at = this.hear(e.x, e.y);
      const loud = at.gain;
      if (e.type === 'shot') sfx.shot(e.weapon, world.get(e.from), at);
      else if (e.type === 'crit') this.overlay.marker(e.x, e.y, 0xffe14a);
      else if (e.type === 'hit' && e.splash >= 1.6) sfx.play('explosion', loud, at.pan);
      else if (e.type === 'hit' && e.weapon === 'shell' && e.splash > 0) sfx.play('explosion', loud * 0.35, at.pan);
      else if (e.type === 'ability' && e.player === this.ctrl.humanId && ABILITIES[e.unit].target === 'self') sfx.play('built', loud * 0.35);
      else if (e.type === 'smoke') sfx.play('smoke', loud, at.pan);
      else if (e.type === 'destroyed')
        sfx.play(e.kind === 'building' ? 'explosionBig' : 'explosion', loud * (e.big ? 1 : 0.5), at.pan);
    }
  }

  // ---------------------------------------------------------------- screen ↔ world

  private setRay(px: number, py: number): THREE.Ray {
    const { clientWidth: w, clientHeight: h } = this.host;
    this.ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), this.rig.camera);
    return this.ray.ray;
  }

  /** Ground point under a pixel; follows hills and the water surface. */
  private groundAt(px: number, py: number): { x: number; y: number } | null {
    const { origin: o, direction: d } = this.setRay(px, py);
    if (d.y > -0.01) return null;
    let x = 0;
    let y = 0;
    let h = 0;
    for (let i = 0; i < 5; i++) {
      const t = (h - o.y) / d.y;
      x = o.x + d.x * t;
      y = o.z + d.z * t;
      h = Math.max(WATER_Y, this.terrain.heightAt(x, y));
    }
    return { x, y };
  }

  /** Canvas position of a unit's body and the pixels per tile there; null when behind the camera. */
  private onScreen(id: EntityId, lift: number): { x: number; y: number; scale: number } | null {
    const p = this.entities.positions.get(id);
    if (!p) return null;
    const cam = this.rig.camera;
    const depth = -this.v.set(p.x, p.h + lift, p.y).applyMatrix4(cam.matrixWorldInverse).z;
    if (depth <= 0) return null;
    this.v.applyMatrix4(cam.projectionMatrix);
    const { clientWidth: w, clientHeight: h } = this.host;
    return {
      x: ((this.v.x + 1) / 2) * w,
      y: ((1 - this.v.y) / 2) * h,
      scale: h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * depth),
    };
  }

  /** Entity under the pointer (units first, then buildings); only what the player can see. */
  private pick(px: number, py: number): Entity | null {
    const world = this.ctrl.world;
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const id of this.entities.shown) {
      const u = world.get(id);
      if (u?.kind !== 'unit' || u.dead) continue;
      const s = this.onScreen(id, 0.22);
      if (!s) continue;
      const d = Math.hypot(px - s.x, py - s.y);
      if (d < Math.max(11, (0.22 + u.radius * 0.7) * s.scale) && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    // A jet on deck: the ship.
    const deck = (best as Unit | null)?.flight;
    if (deck?.spot) return world.get(deck.deck) ?? best;
    if (best) return best;
    const ray = this.setRay(px, py);
    const box = new THREE.Box3();
    for (const id of this.entities.shown) {
      const b = world.get(id);
      if (b?.kind !== 'building' || b.dead) continue;
      const h = this.terrain.heightAt(b.x, b.y);
      box.min.set(b.tx, h, b.ty);
      box.max.set(b.tx + b.w, h + buildingTop(b.type), b.ty + b.h);
      if (!ray.intersectBox(box, this.v)) continue;
      const d = this.v.distanceTo(ray.origin);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private unitsIn(x0: number, y0: number, x1: number, y1: number, type?: string): EntityId[] {
    return this.ctrl.world
      .playerUnits(this.ctrl.humanId)
      .filter((u) => {
        if (u.dead || (type && u.type !== type)) return false;
        const s = this.onScreen(u.id, 0.22);
        return !!s && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1;
      })
      .map((u) => u.id);
  }

  /** Ground area on screen, for the minimap. */
  private publishCameraView(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    const corners = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ].map(([x, y]) => this.groundAt(x, y));
    this.ctrl.cameraAt = { x: this.rig.target.x, y: this.rig.target.z };
    if (corners.every((p) => p !== null)) this.ctrl.cameraView = corners;
  }
}
