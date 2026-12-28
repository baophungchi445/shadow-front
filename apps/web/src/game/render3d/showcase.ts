import * as THREE from 'three';
import type { BuildingTypeId, FactionId, MapDef, TileKind, UnitTypeId, WeaponDef } from '@shadow-front/shared-types';
import { ABILITIES, BUILDINGS, FACTIONS, UNITS, UNIT_IDS, availableTo } from '@shadow-front/game-data';
import { World, isPlane, type Building, type Entity, type Unit } from '@shadow-front/game-core';
import type { Sfx } from '../audio';
import { Effects } from './effects';
import { EntityRenderer } from './entities';
import { FogOfWarLayer } from './fow';
import { QUALITY_SETTINGS, Stage, type Quality } from './stage';
import { Terrain } from './terrain';

export type ShowMode = 'model' | 'demo';
export type ShowItem = { kind: 'unit'; id: UnitTypeId } | { kind: 'building'; id: BuildingTypeId };

const SIZE = 40;
const TICK = 50;
/** Where the exhibit stands: on the parade ground, ships on the lake south of it. */
const LAND = { x: 15, y: 15 };
const SEA = { x: 14, y: 29 };
/** Farthest the targets stand, so both fit in the picture. */
const REACH = 7;
/** Ticks before what was destroyed is put back. */
const RESPAWN = 45;

/** A small firing range: parade ground, meadow and a lake; two bases out of sight (every match needs them). */
function range(): MapDef {
  const tiles: TileKind[] = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const ore = y >= 8 && y <= 9 && (x <= 5 || x >= SIZE - 6);
      const lake = y >= 24 && y <= 37 && x >= 4 && x <= 35;
      tiles.push(ore ? 'ore' : lake ? 'water' : x >= 10 && x <= 26 && y >= 10 && y <= 19 ? 'concrete' : 'grass');
    }
  return {
    id: 'custom', name: 'Firing range', description: '', width: SIZE, height: SIZE, tiles, oreAmount: 1000, strategicPoints: [],
    spawns: [{ tx: 1, ty: 2 }, { tx: SIZE - 5, ty: 2 }],
  };
}

/** The army codex in 3D: one unit or building to look at from all sides, or in action against targets. Real match rules. */
export class Showcase {
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
  private readonly stage: Stage;
  private readonly map = range();
  private readonly fow = new FogOfWarLayer(SIZE, SIZE);
  private readonly terrain: Terrain;
  private readonly observer: ResizeObserver;
  private world!: World;
  private entities!: EntityRenderer;
  private effects!: Effects;
  private item: ShowItem | null = null;
  private faction: FactionId = 'western';
  private mode: ShowMode = 'model';
  private subject: Entity | null = null;
  private targets: Unit[] = [];
  private gone = 0;
  private terrainVersion = 0;
  private yaw = 0.9;
  private pitch = 0.4;
  private zoom = 1;
  private readonly look = new THREE.Vector3();
  private snap = true;
  private touched = -10;
  private drag: { x: number; y: number } | null = null;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private rest = 0;
  private stopped = false;
  private started = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly quality: Quality,
    private readonly sfx: Sfx,
  ) {
    this.stage = new Stage(host, this.camera);
    this.fow.enabled = false;
    this.terrain = new Terrain(this.map, this.fow, false);
    this.stage.scene.add(this.terrain.group);
    this.stage.setWeather('clear');
    this.stage.setDaylight(1, 'temperate');
    this.stage.setQuality(quality);
    const el = this.stage.renderer.domElement;
    el.style.touchAction = 'none';
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.yaw += (e.clientX - this.drag.x) * 0.008;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.drag.y) * 0.006, 0.08, 1.4);
      this.drag = { x: e.clientX, y: e.clientY };
      this.touched = this.clock;
    });
    const drop = () => (this.drag = null);
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom = THREE.MathUtils.clamp(this.zoom * Math.pow(1.0012, e.deltaY), 0.45, 2.2);
      },
      { passive: false },
    );
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
  }

  show(item: ShowItem, faction: FactionId, mode: ShowMode): void {
    this.item = item;
    this.faction = faction;
    this.mode = mode;
    this.build();
    if (this.started) return;
    this.started = true;
    const start = () => {
      if (this.stopped) return;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    };
    void this.stage.prepare().then(start, start);
  }

  /** Uses the special ability of the unit on show (demo only). */
  ability(): void {
    const u = this.subject;
    if (u?.kind !== 'unit' || u.dead) return;
    const t = this.targets.find((k) => !k.dead);
    const at = t ?? { x: u.x + 4, y: u.y };
    u.abilityReadyTick = 0;
    this.world.issue({ type: 'ability', player: 0, units: [u.id], x: at.x, y: at.y, target: ABILITIES[u.type].target === 'self' ? undefined : t?.id });
  }

  dispose(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.stage.dispose();
  }

  // ---------------------------------------------------------------- the scene

  private build(): void {
    const item = this.item!;
    if (this.entities)
      for (const g of [this.entities.group, this.effects.group]) {
        this.stage.scene.remove(g);
        g.traverse((o) => {
          const m = o as THREE.InstancedMesh;
          if (m.isInstancedMesh) m.dispose();
        });
      }
    const w = (this.world = new World({
      mapId: 'custom', customMap: this.map, mission: 'annihilation', startingCredits: 50000, seed: 7,
      slots: [
        { kind: 'human', name: 'A', faction: this.faction, team: 0, color: FACTIONS[this.faction].color },
        { kind: 'human', name: 'B', faction: this.faction === 'eastern' ? 'western' : 'eastern', team: 1 },
      ],
    }));
    for (const u of w.units()) w.entities.delete(u.id);
    if (w.terrainVersion !== this.terrainVersion) this.terrain.refresh(w.map);
    this.terrainVersion = w.terrainVersion;
    this.entities = new EntityRenderer(w, this.terrain, this.fow);
    this.entities.bars = this.mode === 'demo';
    this.entities.glow.setScalar(this.stage.lighting.glow);
    const q = QUALITY_SETTINGS[this.quality];
    this.effects = new Effects(w, this.terrain, this.entities, this.fow, { particles: QUALITY_SETTINGS.high.particles, lights: q.lights, keepEvery: q.keepEvery });
    this.stage.scene.add(this.entities.group, this.effects.group);
    this.targets = [];
    this.gone = 0;
    this.rest = 0;
    this.snap = true;
    this.zoom = 1;
    this.yaw = this.mode === 'demo' ? 1.15 : 0.7;
    this.pitch = this.mode === 'demo' ? 0.62 : 0.4;
    if (this.mode === 'demo') for (const x of [7, 11]) w.createBuilding(0, 'power-plant', x, 2, true);
    if (item.kind === 'unit') this.subject = this.unit(item.id);
    else {
      const d = BUILDINGS[item.id];
      const ty = item.id === 'naval-yard' ? 24 - d.h : Math.round(LAND.y - d.h / 2);
      this.subject = w.createBuilding(0, item.id, Math.round(LAND.x - d.w / 2), ty, true);
    }
    if (this.mode === 'demo') {
      // Nothing on the range is hidden from either side.
      for (const team of [0, 1]) w.scans.push({ team, x: 20, y: 20, radius: 30, until: Infinity });
      this.prepareDemo();
    }
    w.updateFog();
    this.resize();
  }

  private unit(type: UnitTypeId): Unit {
    const w = this.world;
    const def = UNITS[type];
    if (this.mode === 'demo' && isPlane(def)) {
      // Jets start from their airfield.
      const field =
        w.playerBuildings(0).find((b) => b.type === 'airfield') ?? w.createBuilding(0, 'airfield', LAND.x - 3, LAND.y - 2, true, 1);
      const u = w.createUnit(0, type, field.x, field.y + 3);
      Object.assign(u.flight!, { phase: 'parked', alt: 0, prevAlt: 0 });
      return u;
    }
    const at = def.category === 'naval' ? SEA : LAND;
    const u = w.createUnit(0, type, at.x, at.y);
    u.facing = u.turretFacing = 0;
    if (u.flight && this.mode === 'model') Object.assign(u.flight, { phase: 'parked', alt: 0, prevAlt: 0 });
    return u;
  }

  private prepareDemo(): void {
    const w = this.world;
    const s = this.subject!;
    if (s.kind === 'building') {
      if (s.def.garrison)
        for (let i = 0; i < 4; i++) w.board(w.createUnit(0, 'rifleman', s.x + 2, s.y + 2), s);
      if (s.type === 'missile-silo') w.players[0].tree['missile-strike'] = 1;
      if (s.type === 'missile-defense') {
        w.createBuilding(1, 'missile-silo', 32, 14, true);
        w.players[1].tree['missile-strike'] = 1;
      }
    } else if (!s.def.weapon) this.patients(s);
    this.placeTargets();
  }

  /** Medics and engineers get someone to look after. */
  private patients(u: Unit): void {
    const heal = ABILITIES[u.type].heal;
    if (!heal) return;
    for (let i = 0; i < 3; i++) {
      const p = this.world.createUnit(0, heal.who === 'infantry' ? 'rifleman' : 'main-battle-tank', u.x + 1.6, u.y - 1.6 + i * 1.6);
      p.hp = p.maxHp * 0.3;
      p.order = { type: 'hold' };
    }
  }

  private weapon(): WeaponDef | null {
    const s = this.subject!;
    if (s.kind === 'building' && s.type === 'missile-silo') return { type: 'artillery', damage: 1, range: 9, cooldown: 1, projectileSpeed: 1, splash: 4, canTargetGround: true, canTargetAir: false };
    return s.def.weapon;
  }

  /** Unarmed enemies in front of the weapon. */
  private placeTargets(): void {
    const w = this.world;
    const s = this.subject!;
    for (const t of this.targets) w.entities.delete(t.id);
    this.targets = [];
    const weapon = this.weapon();
    if (!weapon) return;
    const base = s.kind === 'unit' && s.def.category === 'naval' ? SEA : LAND;
    const plane = s.kind === 'unit' && isPlane(s.def);
    const dist = plane ? 11 : s.kind === 'building' && s.type === 'missile-silo' ? 10 : Math.max(Math.min(weapon.range * 0.8, REACH), (weapon.minRange ?? 0) + 1.2, s.kind === 'building' ? s.w / 2 + 1.5 : 2.5);
    const put = (type: UnitTypeId, dx: number, dy: number) => {
      const u = w.createUnit(1, type, base.x + dist + dx, base.y + dy);
      u.def = { ...u.def, weapon: null };
      u.order = { type: 'hold' };
      u.facing = u.turretFacing = Math.PI;
      // Helicopters stay up.
      delete u.flight;
      this.targets.push(u);
    };
    if (base === SEA && !weapon.canTargetAir) put('patrol-boat', 0, 0);
    else if (base === SEA) put(weapon.canTargetGround ? 'patrol-boat' : 'attack-helicopter', 0, 0);
    else if (!weapon.canTargetGround) put('attack-helicopter', 0, 0);
    else if (weapon.type === 'bullet') for (const [x, y] of [[0, -0.8], [0.5, 0], [0, 0.8]]) put('rifleman', x, y);
    else {
      put('main-battle-tank', 0, 0);
      if (weapon.splash) for (const [x, y] of [[0.9, -1], [1.1, 1], [-0.7, 1.2]]) put('rifleman', x, y);
    }
  }

  /** Keeps the demonstration going, once per tick. */
  private direct(): void {
    const w = this.world;
    const s = this.subject!;
    w.players[0].credits = 50000;
    if (s.dead) {
      // One-way drones: the next one.
      if (++this.gone > RESPAWN && this.item!.kind === 'unit') {
        this.subject = this.unit(this.item!.id as UnitTypeId);
        this.placeTargets();
        this.gone = 0;
      }
      return;
    }
    s.hp = s.maxHp;
    const weapon = this.weapon();
    if (weapon && this.targets.every((t) => t.dead) && ++this.gone > RESPAWN) {
      this.gone = 0;
      if (s.kind === 'unit' && !s.flight && Math.hypot(s.x - LAND.x, s.y - (s.naval ? SEA.y : LAND.y)) > 2) {
        s.x = s.prevX = s.anchorX = s.naval ? SEA.x : LAND.x;
        s.y = s.prevY = s.anchorY = s.naval ? SEA.y : LAND.y;
      }
      this.placeTargets();
    }
    if (s.kind === 'building') return this.directBuilding(s);
    const t = this.targets.find((k) => !k.dead);
    if (weapon && t && s.order.type === 'idle' && !s.salvo && (!isPlane(s.def) || s.flight!.phase === 'parked') && w.tick % 10 === 0)
      w.issue({ type: 'attack', player: 0, units: [s.id], target: t.id });
    if (!weapon && w.tick % 120 === 30) {
      for (const p of w.playerUnits(0)) if (p !== s) p.hp = Math.min(p.hp, p.maxHp * 0.4);
      this.ability();
    }
  }

  private directBuilding(b: Building): void {
    const w = this.world;
    if (b.type === 'missile-silo' || b.type === 'missile-defense') {
      if (w.tick % 240 !== 20) return;
      const pid = b.type === 'missile-silo' ? 0 : 1;
      w.players[pid].powers['missile-strike'] = 1e9;
      b.interceptors = b.def.interceptor?.magazine ?? 0;
      const at = this.targets.find((t) => !t.dead) ?? b;
      w.issue({ type: 'power', player: pid, power: 'missile-strike', x: at.x, y: at.y });
      return;
    }
    if (!b.def.produces) return;
    // Factories: what they build drives (or takes) off, a few at a time.
    const made = w.playerUnits(0);
    if (w.tick % 100 === 20 && !b.queue.length) {
      if (made.length >= 5) for (const u of made) w.entities.delete(u.id);
      const options = UNIT_IDS.filter((u) => UNITS[u].producedBy === b.type && availableTo(u, this.faction));
      if (options.length) b.queue.push(options[Math.floor(w.tick / 100) % options.length]);
      b.rallyX = b.x + (made.length % 5) * 1.6 - 1;
      b.rallyY = b.type === 'naval-yard' ? 29 : b.y + 5.5;
    }
    if (b.queue.length) b.queueProgress = 1e6;
  }

  // ---------------------------------------------------------------- frames

  private readonly loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const ms = Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    const dt = ms / 1000;
    this.clock += dt;
    let alpha = 1;
    if (this.mode === 'demo') {
      this.rest += ms;
      while (this.rest >= TICK) {
        this.rest -= TICK;
        this.effects.snapshot();
        this.world.step();
        this.direct();
      }
      alpha = this.rest / TICK;
      const events = this.world.drainEvents();
      this.effects.handle(events, this.clock);
      for (const e of events) {
        if (e.type === 'shot') this.sfx.shot(e.weapon, this.world.get(e.from), { gain: 0.8, pan: 0 });
        else if (e.type === 'hit' && e.splash >= 1) this.sfx.play(e.splash >= 4 ? 'explosionBig' : 'explosion', 0.7);
        else if (e.type === 'destroyed') this.sfx.play('explosion', 0.6);
      }
      if (this.world.terrainVersion !== this.terrainVersion) {
        this.terrainVersion = this.world.terrainVersion;
        this.terrain.refresh(this.world.map);
      }
    }
    this.aim(dt);
    this.entities.update(alpha, this.clock, this.camera);
    this.effects.update(dt, alpha, this.clock, this.look);
    this.terrain.update(this.clock);
    this.stage.render();
  };

  private aim(dt: number): void {
    const s = this.subject!;
    const p = this.entities.positions.get(s.id);
    const goal = new THREE.Vector3(p?.x ?? s.x, (p?.h ?? 0) + 0.3, p?.y ?? s.y);
    let dist: number;
    if (s.kind === 'building') {
      goal.y = 0.7;
      dist = Math.max(s.w, s.h) * 3 + 1.5;
    } else {
      dist = s.def.category === 'infantry' ? 2.6 : 3 + s.radius * 5;
      if (s.def.category === 'infantry') goal.y = (p?.h ?? 0) + 0.27;
    }
    if (this.mode === 'demo') {
      const t = this.targets.find((k) => !k.dead) ?? this.targets[0];
      if (s.kind === 'unit' && isPlane(s.def)) dist = 12;
      else if (t) {
        const gap = Math.hypot(t.x - s.x, t.y - s.y);
        if (!s.dead) goal.set((s.x + t.x) / 2, goal.y * 0.5, (s.y + t.y) / 2);
        else goal.copy(this.look);
        // Both have to fit side by side, also in a narrow window.
        dist = Math.max(dist + 1, (gap / 2 + 1.6) / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * Math.min(1.8, this.camera.aspect)));
      } else if (s.kind === 'building') {
        // Interceptions happen high up.
        const high = s.type === 'missile-defense';
        dist += high ? 14 : 6;
        if (high) goal.y = 3.5;
      } else dist += 5;
    } else if (!this.drag && this.clock - this.touched > 2) this.yaw += dt * 0.35;
    dist *= this.zoom;
    if (this.snap) this.look.copy(goal);
    else this.look.lerp(goal, 1 - Math.pow(0.03, dt));
    this.snap = false;
    const flat = Math.cos(this.pitch) * dist;
    this.camera.position.set(this.look.x + Math.cos(this.yaw) * flat, this.look.y + Math.sin(this.pitch) * dist, this.look.z + Math.sin(this.yaw) * flat);
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    this.stage.followShadow(this.look, Math.max(6, dist));
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.stage.resize();
    if (this.effects)
      this.effects.pointScale = (h * this.stage.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }
}
