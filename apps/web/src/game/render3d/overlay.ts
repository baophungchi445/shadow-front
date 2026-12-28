import * as THREE from 'three';
import { ABILITIES, BALANCE, BUILDINGS, POWERS, RESEARCH, UNITS } from '@shadow-front/game-data';
import { bridgeVisible, frontOf, powerStats, saleValue, type Building, type Unit } from '@shadow-front/game-core';
import type { BuildingTypeId } from '@shadow-front/shared-types';
import { MARKS, MARK_MS, type GameController } from '../GameController';
import { CrewBadges } from './crewBadge';
import { DrawLayer } from './drawLayer';
import { buildingYaw, type EntityRenderer } from './entities';
import { FlagPole, textSprite } from './flags';
import type { FogOfWarLayer } from './fow';
import { buildingModel } from './models';
import { WATER_Y, type Terrain } from './terrain';

const OK = 0x7fb24a;
const BAD = 0xe04848;
const OWN = 0x9cf06a;

const hpColor = (f: number) => (f > 0.6 ? 0x6fd24a : f > 0.3 ? 0xf2c94a : BAD);

/** Top of a building model above its ground (tiles), for bars and picking. */
export const buildingTop = (type: BuildingTypeId) => BUILDINGS[type].height * 0.026 + 0.35;

/**
 * Everything the player needs to read the 3D battlefield besides the models: selection, paths, rally points, health and
 * progress bars, veterancy, strategic points, flags, artillery warnings, order markers and the placement preview.
 */
export class Overlay {
  readonly group = new THREE.Group();
  private readonly ground: DrawLayer;
  private readonly bars: DrawLayer;
  private readonly crews = new CrewBadges();
  private markers: { x: number; y: number; color: number; at: number }[] = [];
  private points: { flag: FlagPole; label: THREE.Sprite }[] = [];
  private flags: FlagPole[] = [];
  private ghost: { type: BuildingTypeId; group: THREE.Group } | null = null;
  private readonly wallGhosts: THREE.Group[] = [];
  private readonly ghostMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  private price: { text: string; sprite: THREE.Sprite } | null = null;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();

  constructor(
    private readonly ctrl: GameController,
    private readonly terrain: Terrain,
    private readonly entities: EntityRenderer,
    fow: FogOfWarLayer,
  ) {
    const lifted = (x: number, y: number) => this.surface(x, y) + 0.07;
    this.ground = new DrawLayer(60000, { depthTest: true, order: 3 }, lifted);
    this.bars = new DrawLayer(24000, { depthTest: false, order: 10 }, lifted);
    this.group.add(this.ground.mesh, this.bars.mesh, this.crews.group);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x8a8c86, roughness: 0.9 });
    fow.patch(padMat);
    const padGeo = new THREE.CylinderGeometry(0.55, 0.65, 0.12, 8);
    for (const pt of ctrl.world.points) {
      const flag = new FlagPole(1.7, 0.75);
      flag.group.position.set(pt.x, this.surface(pt.x, pt.y), pt.y);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.y = 0.06;
      pad.receiveShadow = true;
      flag.group.add(pad);
      const label = textSprite(pt.name.toUpperCase(), 0.55);
      label.position.set(pt.x, this.surface(pt.x, pt.y) + 2.3, pt.y);
      this.points.push({ flag, label });
      this.group.add(flag.group, label);
    }
    for (let i = 0; i < ctrl.world.flags.length; i++) {
      const f = new FlagPole(1.5, 0.8);
      this.flags.push(f);
      this.group.add(f.group);
    }
  }

  /** Ground or water surface height. */
  private surface(x: number, y: number): number {
    return Math.max(WATER_Y, this.terrain.heightAt(x, y));
  }

  /** Short expanding ring where an order was given. */
  marker(x: number, y: number, color: number): void {
    this.markers.push({ x, y, color, at: performance.now() });
  }

  update(
    camera: THREE.PerspectiveCamera,
    distance: number,
    time: number,
    placeAt: { tx: number; ty: number } | null,
    aimAt: { x: number; y: number } | null = null,
    selling: Building | null = null,
  ): void {
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    // Bars and thin lines keep a readable size when zoomed out.
    const k = Math.max(0.8, distance / 26);
    this.ground.begin();
    this.bars.begin();
    this.crews.begin();
    this.drawSelection(k);
    this.drawUnitBars(k);
    this.drawBuildingBars(k, time);
    this.drawBridges(k, time);
    this.drawPoints(time, k);
    this.drawFlags(time);
    this.drawShells(k);
    this.drawForceFire(k, time);
    this.drawPowers(k, time, aimAt);
    this.drawAbilities(k, time, aimAt);
    if (this.ctrl.placing) this.drawBuildArea(k, time);
    this.drawPlacement(placeAt, k);
    this.drawSale(selling, k);
    const now = performance.now();
    this.markers = this.markers.filter((m) => now - m.at < 500);
    for (const m of this.markers) {
      const t = (now - m.at) / 500;
      this.ground.ring(m.x, m.y, (0.2 + 0.55 * t) * k, 0.07 * k, m.color, 1 - t);
    }
    this.ground.end();
    this.bars.end();
    this.crews.end();
  }

  /** Camera-facing rectangle: centre offset (cx, cy) and size in tiles around the anchor point. */
  private plate(
    p: THREE.Vector3,
    cx: number,
    cy: number,
    w: number,
    h: number,
    color: number,
    alpha = 1,
  ): void {
    const at = (sx: number, sy: number) => {
      const a = cx + (sx * w) / 2;
      const b = cy + (sy * h) / 2;
      return [
        p.x + this.right.x * a + this.up.x * b,
        p.y + this.right.y * a + this.up.y * b,
        p.z + this.right.z * a + this.up.z * b,
      ];
    };
    this.bars.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), color, alpha);
  }

  private bar(p: THREE.Vector3, cy: number, w: number, frac: number, color: number, k: number): void {
    const f = Math.min(1, Math.max(0, frac));
    this.plate(p, 0, cy, w + 0.04 * k, 0.1 * k, 0x0b0e11, 0.75);
    if (f > 0) this.plate(p, (-w * (1 - f)) / 2, cy, w * f, 0.06 * k, color, 0.95);
  }

  private drawSelection(k: number): void {
    const c = this.ctrl;
    const world = c.world;
    const g = this.ground;
    for (const id of c.selection) {
      const e = world.get(id);
      if (!e || !this.entities.shown.has(id)) continue;
      const pos = this.entities.positions.get(id)!;
      const own = e.owner === c.humanId;
      const col = own ? OWN : e.team === c.team ? 0xf2d04a : 0xff5050;
      const weapon = e.def.weapon;
      if (own && c.selection.size === 1 && weapon) {
        const reach = weapon.range + world.rangeBonus(e);
        g.ring(pos.x, pos.y, reach, 0.16 * k, 0x68deff, 0.12);
        g.ring(pos.x, pos.y, reach, 0.045 * k, 0x88eaff, 0.78);
        if (weapon.minRange) g.ring(pos.x, pos.y, weapon.minRange, 0.055 * k, 0xff994f, 0.85);
      }
      if (e.kind === 'unit') {
        // Aircraft carry their mark with them in the air instead of having it far below on the ground.
        const under = this.surface(pos.x, pos.y) + 0.07;
        g.halo(pos.x, pos.y, e.air ? Math.max(under, pos.h - 0.12) : under, 0.24 + e.radius * 0.75, 0.035 * k, col, 0.9);
        if (own && e.moving && e.pathIndex < e.path.length) {
          let prev: { x: number; y: number } = pos;
          for (let i = e.pathIndex; i < e.path.length; i++) {
            g.line(prev.x, prev.y, e.path[i].x, e.path[i].y, 0.04 * k, col, 0.35);
            prev = e.path[i];
          }
          g.ring(prev.x, prev.y, 0.1 * k, 0.1 * k, col, 0.6);
        }
      } else {
        g.outline(e.tx - 0.15, e.ty - 0.15, e.w + 0.3, e.h + 0.3, 0.07 * k, col, 0.9);
        if (own && e.def.produces) {
          g.line(e.x, e.y, e.rallyX, e.rallyY, 0.09 * k, OWN, 0.75);
          g.ring(e.rallyX, e.rallyY, 0.42, 0.07 * k, OWN, 0.95);
          const h = this.surface(e.rallyX, e.rallyY);
          const p = new THREE.Vector3(e.rallyX, h, e.rallyY);
          this.plate(p, 0, 0.5, 0.06, 1, 0x222222);
          this.plate(p, 0.28, 0.83, 0.5, 0.32, OWN);
        }
      }
    }
  }

  private drawUnitBars(k: number): void {
    const c = this.ctrl;
    const groups = c.selectedGroups();
    for (const id of this.entities.shown) {
      const u = c.world.get(id);
      if (u?.kind !== 'unit' || u.dead) continue;
      // How many ride inside (own team only).
      if (u.passengers.length && u.team === c.team) {
        const p = this.anchor(u);
        p.y += 0.2 * k;
        this.crews.add(p, c.world.seatsUsed(u), c.world.capacityOf(u), 0.42 * k);
      }
      const hurt = u.hp < u.maxHp;
      const rearming = !!u.flight?.load && u.flight.phase === 'parked' && u.owner === c.humanId;
      if (!u.rank && !hurt && !rearming && !c.selection.has(id)) continue;
      const at = this.anchor(u);
      if (hurt || c.selection.has(id))
        this.bar(at, 0, (0.35 + u.radius * 0.8) * k, u.hp / u.maxHp, hpColor(u.hp / u.maxHp), k);
      // Fuel and bombs being taken on.
      if (rearming)
        this.bar(at, -0.15 * k, (0.35 + u.radius * 0.8) * k, 1 - u.flight!.load! / BALANCE.bomberRearm, 0x6fc3ff, k);
      // Veterancy chevrons.
      for (let r = 0; r < u.rank; r++)
        this.chevron(
          at,
          (r - (u.rank - 1) / 2) * 0.17 * k,
          0.2 * k,
          0.07 * k,
          u.rank >= 3 ? 0xffd34d : 0xe9c46a,
        );
      // Its group number, above chevrons and crew.
      const numbers = groups.get(id);
      if (numbers) {
        const crew = u.passengers.length ? 0.2 * k + 0.45 * k : 0;
        const p = at.clone();
        p.y += Math.max(crew, (u.rank ? 0.34 : 0.14) * k);
        this.crews.addGroups(p, numbers, 0.4 * k);
      }
    }
  }

  private chevron(p: THREE.Vector3, cx: number, cy: number, s: number, color: number): void {
    const at = (x: number, y: number) => [
      p.x + this.right.x * (cx + x) + this.up.x * (cy + y),
      p.y + this.right.y * (cx + x) + this.up.y * (cy + y),
      p.z + this.right.z * (cx + x) + this.up.z * (cy + y),
    ];
    this.bars.tri(at(-s, -s), at(s, -s), at(0, s), color);
  }

  private anchor(u: Unit): THREE.Vector3 {
    const p = this.entities.positions.get(u.id)!;
    return new THREE.Vector3(p.x, p.h + (u.def.category === 'infantry' ? 0.65 : u.air ? 0.55 : 0.8), p.y);
  }

  private drawBuildingBars(k: number, time: number): void {
    const c = this.ctrl;
    for (const id of this.entities.shown) {
      const b = c.world.get(id);
      if (b?.kind !== 'building' || b.dead || !c.world.isVisibleTo(c.team, b)) continue;
      this.buildingBars(b, k, time);
    }
  }

  private buildingBars(b: Building, k: number, time: number): void {
    const c = this.ctrl;
    const p = new THREE.Vector3(b.x, this.surface(b.x, b.y) + buildingTop(b.type) + 0.35, b.y);
    const w = (0.5 + b.w * 0.35) * k;
    const row = 0.17 * k;
    if (!b.complete) this.bar(p, row, w, b.progress, 0xe2b23a, k);
    if (c.selection.has(b.id) || b.hp < b.maxHp * 0.999)
      this.bar(p, 0, w, b.hp / b.maxHp, hpColor(b.hp / b.maxHp), k);
    if (b.owner === c.humanId && b.queue.length)
      this.bar(p, -row, w, b.queueProgress / UNITS[b.queue[0]].buildTime, 0x6fc3ff, k);
    if (b.owner === c.humanId && b.research)
      this.bar(p, -row, w, b.research.progress / RESEARCH[b.research.id].time, 0xa78bfa, k);
    // Garrison: always shown on own bunkers, so an empty one stands out too.
    if (b.def.garrison && b.complete && b.team === c.team)
      this.crews.add(p.clone().addScaledVector(this.up, row), b.passengers.length, b.def.garrison.capacity, 0.55 * k);
    if (b.repairing) {
      const a = 0.55 + 0.45 * Math.sin(time * 9);
      this.plate(p, w / 2 + 0.25 * k, 0, 0.1 * k, 0.32 * k, 0x6fd24a, a);
      this.plate(p, w / 2 + 0.25 * k, 0, 0.32 * k, 0.1 * k, 0x6fd24a, a);
    }
  }

  private drawPoints(time: number, k: number): void {
    const world = this.ctrl.world;
    const R = BALANCE.pointRadius;
    world.points.forEach((pt, i) => {
      const { flag, label } = this.points[i];
      const col = pt.player !== null ? world.players[pt.player].color : 0xc8ccd0;
      const cap =
        pt.capTeam !== null ? (world.players.find((p) => p.team === pt.capTeam)?.color ?? 0xffffff) : null;
      flag.update(col, time);
      this.ground.ring(pt.x, pt.y, R, 0.08 * k, col, 0.75);
      if (pt.contested || pt.progress > 0) {
        const t = (time * 0.5) % 1;
        this.ground.ring(
          pt.x,
          pt.y,
          Math.max(0.2, R * t),
          0.08 * k,
          pt.contested ? 0xffd04a : (cap ?? col),
          1 - t,
        );
      }
      if (pt.progress > 0 && cap !== null)
        this.bar(label.position, -0.45, 1.6, pt.progress, pt.team !== null ? BAD : cap, 1.2);
    });
  }

  private drawFlags(time: number): void {
    const world = this.ctrl.world;
    world.flags.forEach((f, i) => {
      const color = world.players.find((p) => p.team === f.team)?.color ?? 0xffffff;
      this.ground.ring(f.homeX, f.homeY, 0.85, 0.08, color, 0.9);
      const at = f.carrier !== null ? this.entities.positions.get(f.carrier) : undefined;
      const x = at?.x ?? f.x;
      const y = at?.y ?? f.y;
      const view = this.flags[i];
      view.group.position.set(x, at?.h ?? this.surface(x, y), y);
      view.update(color, time);
      // Dropped flag: blinking marker.
      if (!f.atHome && !at) this.ground.ring(x, y, 0.5, 0.07, 0xffd04a, Math.floor(time * 4) % 2 ? 1 : 0.3);
    });
  }

  /** Landing zones of artillery shells (red = incoming enemy fire), so units can be moved away. */
  private drawShells(k: number): void {
    const { world, team } = this.ctrl;
    for (const p of world.projectiles) {
      if (p.weapon.type !== 'artillery' || !world.fog.isVisible(team, p.tx, p.ty)) continue;
      const total = Math.hypot(p.tx - p.startX, p.ty - p.startY) || 1;
      const t = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / total);
      const enemy = p.team !== team;
      const r = Math.max(0.8, p.weapon.splash ?? 0.8) * (1.2 - 0.4 * t);
      this.ground.ring(p.tx, p.ty, r, 0.05 * k, enemy ? 0xff4a3a : 0xffffff, (enemy ? 0.35 : 0.15) + 0.4 * t);
    }
  }

  /** Aiming circle of a commander power, and the places about to be hit. */
  private drawPowers(k: number, time: number, aimAt: { x: number; y: number } | null): void {
    const { world, team, aiming } = this.ctrl;
    const target = (x: number, y: number, r: number, color: number, alpha: number) => {
      this.ground.ring(x, y, r, 0.09 * k, color, alpha);
      this.ground.ring(x, y, r * 0.55, 0.05 * k, color, alpha * 0.6);
      for (let i = 0; i < 4; i++) {
        const a = time * 0.7 + (i * Math.PI) / 2;
        this.ground.line(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12, 0.1 * k, color, alpha);
      }
    };
    if (aimAt && aiming) {
      const ok = !!POWERS[aiming].anywhere || world.fog.isExplored(team, Math.floor(aimAt.x), Math.floor(aimAt.y));
      target(aimAt.x, aimAt.y, powerStats(this.ctrl.human, aiming).radius, ok ? 0xffc23a : BAD, 0.9);
    }
    // Umbrella of the selected missile defense.
    for (const e of this.ctrl.selected())
      if (e.kind === 'building' && e.def.interceptor && e.team === team) this.ground.ring(e.x, e.y, e.def.interceptor.range, 0.06 * k, 0x6fc3ff, 0.6);
    const zone = this.ctrl.campaign?.zone?.(world, this.ctrl.seat);
    if (zone) target(zone.x, zone.y, zone.radius, 0xffd04a, 0.55 + 0.2 * Math.sin(time * 3));
    for (const m of this.ctrl.marks) {
      const age = (performance.now() - m.time) / 1000;
      if (age * 1000 < MARK_MS) target(m.x, m.y, 1.6 + 1.2 * Math.max(0, 1 - age * 2), MARKS[m.kind].color, 0.65 + 0.35 * Math.sin(age * 7));
    }
    for (const s of world.strikes) {
      if (world.tick >= s.impact || !this.ctrl.knowsStrike(s)) continue;
      const t = (world.tick - s.start) / (s.impact - s.start);
      target(s.x, s.y, powerStats(world.players[s.owner], s.power).radius * (1.25 - 0.25 * t), s.blasts.some((b) => b.unit) && s.team === team ? 0x7fe07a : BAD, 0.5 + 0.4 * Math.sin(time * (6 + 10 * t)) ** 2);
    }
  }

  /** Aiming a special ability, units on their way to use one, and units under an effect. */
  private drawAbilities(k: number, time: number, aimAt: { x: number; y: number } | null): void {
    const { world, team, commandMode, aimingUnit } = this.ctrl;
    const area = (x: number, y: number, r: number, alpha: number) => {
      this.ground.ring(x, y, r, 0.08 * k, 0xffc23a, alpha);
      this.ground.ring(x, y, 0.14 * k, 0.14 * k, 0xffc23a, alpha);
    };
    if (commandMode === 'ability' && aimingUnit && aimAt) {
      const def = ABILITIES[aimingUnit];
      area(aimAt.x, aimAt.y, def.radius ?? 1, 0.9);
      const drawn: Unit[] = [];
      for (const u of this.ctrl.selectedOwnUnits()) {
        // One range ring per knot of units is enough.
        if (u.type !== aimingUnit || drawn.some((o) => Math.hypot(o.x - u.x, o.y - u.y) < 2)) continue;
        drawn.push(u);
        this.ground.ring(u.x, u.y, def.range!, 0.05 * k, 0xffc23a, 0.4);
        if (def.minRange) this.ground.ring(u.x, u.y, def.minRange, 0.04 * k, BAD, 0.4);
      }
    }
    for (const u of this.ctrl.selectedOwnUnits())
      if (u.order.type === 'ability') area(u.order.x, u.order.y, ABILITIES[u.type].radius ?? 1, 0.45);
    for (const s of world.scans) if (s.team === team) this.ground.ring(s.x, s.y, 0.3 + ((time * 1.2) % 1) * 1.2, 0.05 * k, 0x6fc3ff, 0.8);
    for (const id of this.entities.shown) {
      const e = world.get(id);
      if (!e || !world.isVisibleTo(team, e)) continue;
      const p = this.entities.positions.get(id);
      if (!p) continue;
      const r = e.kind === 'unit' ? 0.34 + e.radius * 0.8 : Math.max(e.w, e.h) * 0.62;
      if (world.isStunned(e))
        // Crackling sparks around the hull.
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + Math.floor(time * 14 + e.id) * 1.7;
          this.ground.line(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.x + Math.cos(a + 0.5) * r * 0.7, p.y + Math.sin(a + 0.5) * r * 0.7, 0.05 * k, 0x9fe4ff, 0.95);
        }
      if (world.tick < e.markedUntil)
        for (let i = 0; i < 4; i++) {
          const a = time * 1.5 + (i * Math.PI) / 2;
          this.ground.line(p.x + Math.cos(a) * r * 1.25, p.y + Math.sin(a) * r * 1.25, p.x + Math.cos(a) * r * 0.8, p.y + Math.sin(a) * r * 0.8, 0.08 * k, 0xff4a40, 0.95);
        }
      if (e.kind === 'unit' && world.buffOf(e)) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6 + e.id);
        this.ground.ring(p.x, p.y, r * (1 + 0.12 * pulse), 0.05 * k, 0xffd24a, 0.55 + 0.35 * pulse);
      }
    }
  }

  /** Reticle where the selected units are ordered to shoot. */
  /** Health of damaged bridges (of all of them while aiming at the ground or repairing). */
  private drawBridges(k: number, time: number): void {
    const { world, team, commandMode } = this.ctrl;
    const repairing = commandMode === 'repair';
    for (const b of world.bridges) {
      const hurt = b.down || b.hp < b.maxHp;
      if ((!hurt && commandMode !== 'forceFire') || !bridgeVisible(world, team, b)) continue;
      const x = b.tx + b.w / 2;
      const y = b.ty + b.h / 2;
      if (hurt && repairing) this.ground.ring(x, y, Math.max(b.w, b.h) / 2 + 0.5 + 0.06 * Math.sin(time * 5), 0.07 * k, 0xffc23a, 0.9);
      if (b.down && !repairing && b.hp <= 0) continue;
      this.bar(new THREE.Vector3(x, 0.8, y), 0, 1.4 * k, b.hp / b.maxHp, b.down || b.repair !== null ? 0x6fc3ff : hpColor(b.hp / b.maxHp), k);
    }
  }

  /** Marks the building a click would sell, with the money it brings; red when it cannot be sold. */
  private drawSale(b: Building | null, k: number): void {
    const ok = !!b && b.complete && b.type !== 'headquarters';
    const text = b && ok ? `+${saleValue(this.ctrl.world, b)} $` : null;
    if (this.price && this.price.text !== text) {
      this.group.remove(this.price.sprite);
      this.price.sprite.material.map?.dispose();
      this.price.sprite.material.dispose();
      this.price = null;
    }
    if (!b) return;
    const { w, h } = b.def;
    this.ground.rect(b.tx, b.ty, w, h, ok ? 0xffc23a : BAD, 0.4);
    if (!text) return;
    if (!this.price) {
      this.price = { text, sprite: textSprite(text, 1) };
      this.group.add(this.price.sprite);
    }
    const { sprite } = this.price;
    const map = sprite.material.map!.image as HTMLCanvasElement;
    sprite.scale.set((0.8 * k * map.width) / map.height, 0.8 * k, 1);
    sprite.position.set(b.x, this.surface(b.x, b.y) + buildingTop(b.type) + 0.9 * k, b.y);
  }

  private drawForceFire(k: number, time: number): void {
    const done = new Set<string>();
    for (const u of this.ctrl.selectedOwnUnits()) {
      const o = u.order;
      if (o.type !== 'attackGround') continue;
      const key = `${o.x},${o.y}`;
      if (done.has(key)) continue;
      done.add(key);
      const r = (0.5 + 0.05 * Math.sin(time * 6)) * k;
      this.ground.ring(o.x, o.y, r, 0.06 * k, BAD, 0.9);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        this.ground.line(o.x + dx * r * 0.55, o.y + dy * r * 0.55, o.x + dx * r * 1.35, o.y + dy * r * 1.35, 0.06 * k, BAD, 0.9);
    }
  }

  /** Dashed border of the area around the enemy buildings in sight that new buildings have to keep out of. */
  private drawBuildArea(k: number, time: number): void {
    const c = this.ctrl;
    const { width, height } = c.world.map;
    const areas = c.world
      .buildings()
      .filter((b) => c.world.areEnemies(c.human.team, b.team) && c.world.isVisibleTo(c.human.team, b))
      .map((b) => ({ x: b.x, y: b.y, r: BALANCE.enemyGap + Math.max(b.w, b.h) / 2 }));
    areas.forEach((a, i) => {
      const n = Math.round((a.r * Math.PI * 2) / 0.8);
      for (let s = 0; s < n; s++) {
        const at = (t: number) => {
          const w = ((s + t) / n) * Math.PI * 2 + time * 0.02;
          return { x: a.x + Math.cos(w) * a.r, y: a.y + Math.sin(w) * a.r };
        };
        const mid = at(0.3);
        if (mid.x < 0 || mid.y < 0 || mid.x > width || mid.y > height) continue;
        if (areas.some((o, j) => j !== i && Math.hypot(mid.x - o.x, mid.y - o.y) < o.r)) continue;
        const p = at(0);
        const q = at(0.6);
        this.ground.line(p.x, p.y, q.x, q.y, 0.09 * k, 0xff6a5a, 0.85);
      }
    });
  }

  /** Every section of the wall being drawn; those that cannot be built stay red marks on the ground. */
  private drawWall(at: { tx: number; ty: number } | null): void {
    let used = 0;
    if (at)
      for (const t of this.ctrl.wallPlan(at.tx, at.ty)) {
        this.ground.rect(t.tx + 0.03, t.ty + 0.03, 0.94, 0.94, t.error ? BAD : OK, 0.45);
        if (t.error) continue;
        let g = this.wallGhosts[used];
        if (!g) {
          g = this.ghostOf('wall');
          this.wallGhosts.push(g);
        }
        used++;
        g.visible = true;
        g.position.set(t.tx + 0.5, this.surface(t.tx + 0.5, t.ty + 0.5), t.ty + 0.5);
      }
    this.ghostMat.color.setHex(0xc8ffb0);
    for (let i = used; i < this.wallGhosts.length; i++) this.wallGhosts[i].visible = false;
  }

  /** See-through model of a building, added to the scene. */
  private ghostOf(type: BuildingTypeId): THREE.Group {
    const group = new THREE.Group();
    for (const part of buildingModel(type, this.ctrl.human.faction).parts) {
      const m = new THREE.Mesh(part.geometry, this.ghostMat);
      m.position.copy(part.origin);
      group.add(m);
    }
    this.group.add(group);
    return group;
  }

  private drawPlacement(at: { tx: number; ty: number } | null, k: number): void {
    const c = this.ctrl;
    const type = c.placing;
    if (this.ghost && this.ghost.type !== type) {
      this.group.remove(this.ghost.group);
      this.ghost = null;
    }
    if (type === 'wall' || this.wallGhosts.length) this.drawWall(type === 'wall' ? at : null);
    if (!type || !at || type === 'wall') return;
    const { tx, ty } = at;
    const facing = c.facingFor(tx, ty);
    const size = c.placingSize(type);
    const ok = !c.world.placementError(c.humanId, type, tx, ty, false, facing) && c.human.credits >= BUILDINGS[type].cost;
    const { width, height, tiles } = c.world.map;
    // Slabs around the footprint show where there is room, fading out with the distance.
    const reach = 4;
    for (let j = Math.max(0, ty - reach); j < Math.min(height, ty + size.h + reach); j++)
      for (let i = Math.max(0, tx - reach); i < Math.min(width, tx + size.w + reach); i++) {
        if (i >= tx && i < tx + size.w && j >= ty && j < ty + size.h) continue;
        if (!c.world.grid.walkable(i, j) || tiles[j * width + i] === 'ore') continue;
        const d = Math.max(tx - i, i - (tx + size.w - 1), ty - j, j - (ty + size.h - 1));
        this.ground.rect(i + 0.04, j + 0.04, 0.92, 0.92, 0x9fc4d8, 0.26 * (1 - (d - 1) / reach));
      }
    for (let j = ty; j < ty + size.h; j++)
      for (let i = tx; i < tx + size.w; i++) {
        const free = ok && c.world.grid.walkable(i, j) && tiles[j * width + i] !== 'ore';
        this.ground.rect(i + 0.03, j + 0.03, 0.94, 0.94, free ? OK : BAD, 0.45);
      }
    if (!this.ghost) this.ghost = { type, group: this.ghostOf(type) };
    this.ghostMat.color.setHex(ok ? 0xc8ffb0 : 0xff9088);
    const cx = tx + size.w / 2;
    const cy = ty + size.h / 2;
    this.ghost.group.position.set(cx, this.surface(cx, cy), cy);
    this.ghost.group.rotation.y = -buildingYaw(size.w, size.h, facing);
    // Front arrow: where units come out / the default rally side.
    const front = frontOf({ tx, ty, w: size.w, h: size.h, facing }, 0.9);
    const [dx, dy] = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ][facing];
    this.ground.line(front.x - dx * 0.9, front.y - dy * 0.9, front.x, front.y, 0.1 * k, 0xf0d060, 0.9);
    const h = this.surface(front.x, front.y) + 0.07;
    const s = 0.24 * k;
    this.ground.tri(
      [front.x + dx * s, h, front.y + dy * s],
      [front.x - dy * s, h, front.y + dx * s],
      [front.x + dy * s, h, front.y - dx * s],
      0xf0d060,
      0.95,
    );
    // Extraction radius.
    if (BUILDINGS[type].needsOre) this.ground.ring(cx, cy, BALANCE.extractorRadius, 0.05 * k, 0xf0c040, 0.7);
  }
}
