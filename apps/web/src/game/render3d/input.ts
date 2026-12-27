import type { EntityId } from '@shadow-front/shared-types';
import { BUILDINGS } from '@shadow-front/game-data';
import type { Building, Entity } from '@shadow-front/game-core';
import type { GameController } from '../GameController';
import { EdgeScroll } from '../edgeScroll';
import { Hotkeys } from '../hotkeys';
import { showScroll } from '../mouseLock';
import type { SceneSettings } from '../scenes/BattleScene';
import type { CameraRig } from './camera';

const DRAG_THRESHOLD = 6;

/** What the input needs to know about the picture on screen. All coordinates are canvas pixels. */
export interface View {
  groundAt(px: number, py: number): { x: number; y: number } | null;
  pick(px: number, py: number): Entity | null;
  /** Own units inside a screen rectangle (optionally of one type). */
  unitsIn(x0: number, y0: number, x1: number, y1: number, type?: string): EntityId[];
  marker(x: number, y: number, color: number): void;
}

/** Mouse and keyboard on the 3D battlefield: the same controls as the 2D scene, plus camera turning ([ and ]). */
export class BattleInput {
  /** Pointer position on the canvas, or null when it is elsewhere (HUD, outside the window). */
  pointer: { x: number; y: number } | null = null;
  private readonly edge: EdgeScroll;
  private readonly keys = new Set<string>();
  private readonly hotkeys: Hotkeys;
  private readonly abort = new AbortController();
  private readonly box: HTMLDivElement;
  private dragStart: { x: number; y: number } | null = null;
  private dragging = false;
  private pan: { x: number; y: number } | null = null;
  private lastClick = { time: 0, id: -1 };
  private frame = 0;
  private hoverEnemy = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ctrl: GameController,
    private readonly settings: SceneSettings,
    private readonly rig: CameraRig,
    private readonly view: View,
  ) {
    this.hotkeys = new Hotkeys(ctrl, settings);
    this.box = document.createElement('div');
    this.box.style.cssText =
      'position:absolute;display:none;pointer-events:none;border:1px solid rgba(156,240,106,.9);background:rgba(156,240,106,.08)';
    canvas.parentElement!.appendChild(this.box);
    const o = { signal: this.abort.signal };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    canvas.addEventListener('pointerdown', (e) => this.onDown(e), o);
    canvas.addEventListener('pointermove', (e) => this.onMove(e), o);
    canvas.addEventListener('pointerup', (e) => this.onUp(e), o);
    canvas.addEventListener('pointercancel', () => this.cancelDrag(), o);
    canvas.addEventListener('pointerleave', () => (this.pointer = null), o);
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { ...o, passive: false });
    this.edge = new EdgeScroll(canvas, this.abort.signal);
    window.addEventListener('keydown', (e) => this.onKeyDown(e), o);
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), o);
    window.addEventListener('blur', () => this.keys.clear(), o);
  }

  dispose(): void {
    this.abort.abort();
    this.box.remove();
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    this.keys.add(e.code);
    if (!e.repeat && !this.ctrl.paused) {
      if (e.code === 'BracketLeft') this.rig.turn(1);
      if (e.code === 'BracketRight') this.rig.turn(-1);
    }
    this.hotkeys.onKey(e);
  }

  private at(e: MouseEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown(e: PointerEvent): void {
    const c = this.ctrl;
    const p = (this.pointer = this.at(e));
    c.sfx.unlock();
    // Take the focus back from HUD fields and keep receiving the drag over HUD panels.
    (document.activeElement as HTMLElement | null)?.blur();
    // A locked mouse cannot be captured; MouseLock does the same for it.
    if (!document.pointerLockElement) this.canvas.setPointerCapture(e.pointerId);
    if (e.button === 1) {
      e.preventDefault();
      this.pan = p;
      return;
    }
    if (e.button === 2) {
      if (c.placing) c.cancelPlacement();
      else if (c.commandMode !== 'none') c.commandMode = 'none';
      else if (e.ctrlKey && c.selectedOwnUnits().length) this.forceFire(p);
      else this.order(p, false);
      return;
    }
    if (e.button !== 0) return;
    if (c.net && !c.placing && (c.commandMode === 'mark' || e.altKey)) {
      const w = this.view.groundAt(p.x, p.y);
      if (w) c.mark(w.x, w.y, c.commandMode === 'mark' ? c.markKind : null);
      return;
    }
    if (c.placing) {
      const type = c.placing;
      const tile = this.placementTile();
      if (tile && c.place(tile.tx, tile.ty, e.shiftKey))
        this.view.marker(tile.tx + BUILDINGS[type].w / 2, tile.ty + BUILDINGS[type].h / 2, 0x7fb24a);
      return;
    }
    if (c.commandMode === 'sell') {
      c.sellClick(this.view.pick(p.x, p.y), this.view.groundAt(p.x, p.y));
      return;
    }
    if (c.commandMode === 'repair') {
      c.repairClick(this.view.pick(p.x, p.y), this.view.groundAt(p.x, p.y));
      return;
    }
    if (c.commandMode === 'attackMove') {
      this.order(p, true);
      c.commandMode = 'none';
      return;
    }
    if (c.commandMode === 'forceFire') {
      this.forceFire(p);
      c.commandMode = 'none';
      return;
    }
    if (c.commandMode === 'power') {
      const w = this.view.groundAt(p.x, p.y);
      // Kept aiming after a refused target.
      if (w && c.firePower(w.x, w.y)) {
        this.view.marker(w.x, w.y, 0xe98a2b);
        c.commandMode = 'none';
      }
      return;
    }
    if (c.commandMode === 'ability') {
      const w = this.view.groundAt(p.x, p.y);
      // Kept aiming after a refused target.
      if (w && c.aimingUnit && c.useAbility(c.aimingUnit, w.x, w.y, this.view.pick(p.x, p.y)?.id)) {
        this.view.marker(w.x, w.y, 0xe98a2b);
        c.commandMode = 'none';
      }
      return;
    }
    if (c.commandMode === 'smoke' || c.commandMode === 'patrol') {
      const w = this.view.groundAt(p.x, p.y);
      if (w) {
        if (c.commandMode === 'smoke') c.smokeSelected(w.x, w.y);
        else if (c.patrolSelected(w.x, w.y)) this.view.marker(w.x, w.y, 0x6fc3ff);
      }
      c.commandMode = 'none';
      return;
    }
    this.dragStart = p;
    this.dragging = false;
  }

  private onMove(e: PointerEvent): void {
    const p = (this.pointer = this.at(e));
    if (this.pan) {
      const k = (this.rig.distance / this.canvas.clientHeight) * this.settings.panSensitivity;
      this.rig.panScreen(-(p.x - this.pan.x) * k * 0.6, -(p.y - this.pan.y) * k * 0.75);
      this.pan = p;
    }
    if (!this.dragStart) return;
    if (Math.hypot(p.x - this.dragStart.x, p.y - this.dragStart.y) > DRAG_THRESHOLD) this.dragging = true;
    if (!this.dragging) return;
    const s = this.box.style;
    s.display = 'block';
    s.left = `${Math.min(p.x, this.dragStart.x)}px`;
    s.top = `${Math.min(p.y, this.dragStart.y)}px`;
    s.width = `${Math.abs(p.x - this.dragStart.x)}px`;
    s.height = `${Math.abs(p.y - this.dragStart.y)}px`;
  }

  private onUp(e: PointerEvent): void {
    if (e.button === 1) this.pan = null;
    if (e.button === 0 && this.ctrl.placing) {
      this.pointer = this.at(e);
      const t = this.placementTile();
      if (t && this.ctrl.releasePlacement(t.tx, t.ty, e.shiftKey)) this.view.marker(t.tx + 0.5, t.ty + 0.5, 0x7fb24a);
    }
    if (e.button !== 0 || !this.dragStart) return;
    const p = this.at(e);
    const a = this.dragStart;
    if (this.dragging) {
      const ids = this.view.unitsIn(
        Math.min(a.x, p.x),
        Math.min(a.y, p.y),
        Math.max(a.x, p.x),
        Math.max(a.y, p.y),
      );
      if (ids.length || !e.shiftKey) this.ctrl.setSelection(ids, e.shiftKey);
    } else this.click(p, e.shiftKey);
    this.cancelDrag();
  }

  private cancelDrag(): void {
    this.pan = null;
    this.dragStart = null;
    this.dragging = false;
    this.box.style.display = 'none';
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const p = this.at(e);
    const step = 0.1 * this.settings.zoomSpeed;
    this.rig.zoomAt(e.deltaY > 0 ? 1 / (1 - step) : 1 / (1 + step), this.view.groundAt(p.x, p.y));
  }

  /** Right-click (or attack-move click): get in, attack a visible enemy, otherwise move. */
  private order(p: { x: number; y: number }, attackMove: boolean): void {
    const c = this.ctrl;
    const target = this.view.pick(p.x, p.y);
    const units = c.selectedOwnUnits();
    if (
      target &&
      target.owner === c.humanId &&
      c.world.capacityOf(target) > 0 &&
      units.some((u) => c.world.canCarry(target, u))
    ) {
      if (c.loadInto(target.id)) this.view.marker(target.x, target.y, 0x6fc3ff);
      return;
    }
    if (target && c.escortSelected(target.id)) {
      this.view.marker(target.x, target.y, 0x6fc3ff);
      return;
    }
    if (target && target.team !== c.team && c.world.isVisibleTo(c.team, target) && units.length) {
      if (c.attackTarget(target.id)) this.view.marker(target.x, target.y, 0xe04848);
      return;
    }
    const w = this.view.groundAt(p.x, p.y);
    if (!w || w.x < 0 || w.y < 0 || w.x >= c.world.map.width || w.y >= c.world.map.height) return;
    if (c.moveSelected(w.x, w.y, attackMove)) this.view.marker(w.x, w.y, attackMove ? 0xe98a2b : 0x7fb24a);
  }

  /** Ctrl + right-click: attack the enemy under the pointer, otherwise shell that spot. */
  private forceFire(p: { x: number; y: number }): void {
    const c = this.ctrl;
    const target = this.view.pick(p.x, p.y);
    if (target && target.team !== c.team && c.world.isVisibleTo(c.team, target)) {
      if (c.attackTarget(target.id)) this.view.marker(target.x, target.y, 0xe04848);
      return;
    }
    const w = this.view.groundAt(p.x, p.y);
    if (w && c.attackGround(w.x, w.y)) this.view.marker(w.x, w.y, 0xe04848);
  }

  private click(p: { x: number; y: number }, shift: boolean): void {
    const c = this.ctrl;
    const e = this.view.pick(p.x, p.y);
    if (!e) {
      if (!shift) c.setSelection([]);
      return;
    }
    const now = performance.now();
    const ownUnit = e.kind === 'unit' && e.owner === c.humanId;
    if (ownUnit && this.lastClick.id === e.id && now - this.lastClick.time < 320) {
      // Double click: every own unit of this type on screen.
      c.setSelection(
        this.view.unitsIn(0, 0, this.canvas.clientWidth, this.canvas.clientHeight, e.type),
        shift,
      );
    } else if (shift && ownUnit) c.toggleSelection(e.id);
    else c.setSelection([e.id]);
    this.lastClick = { time: now, id: e.id };
  }

  /** Ground under the pointer while a commander power or an ability is aimed. */
  aimPoint(): { x: number; y: number } | null {
    const aiming = this.ctrl.commandMode === 'power' || this.ctrl.commandMode === 'ability';
    return aiming && this.pointer ? this.view.groundAt(this.pointer.x, this.pointer.y) : null;
  }

  /** Top-left tile of the building being placed, centred under the pointer. */
  placementTile(): { tx: number; ty: number } | null {
    const type = this.ctrl.placing;
    const w = type && this.pointer ? this.view.groundAt(this.pointer.x, this.pointer.y) : null;
    if (!type || !w) return null;
    return { tx: Math.round(w.x - BUILDINGS[type].w / 2), ty: Math.round(w.y - BUILDINGS[type].h / 2) };
  }

  /** Own building under the pointer while selling. */
  sellTarget(): Building | null {
    const p = this.pointer;
    if (this.ctrl.commandMode !== 'sell' || !p) return null;
    return this.ctrl.sellTarget(this.view.pick(p.x, p.y), this.view.groundAt(p.x, p.y));
  }

  /** Keyboard / screen-edge scrolling and the mouse cursor. */
  update(dt: number): void {
    const k = this.keys;
    let dx = 0;
    let dy = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) dx--;
    if (k.has('KeyD') || k.has('ArrowRight')) dx++;
    if (k.has('KeyW') || k.has('ArrowUp')) dy--;
    if (k.has('KeyS') || k.has('ArrowDown')) dy++;
    const scrolls = this.settings.edgeScroll && !this.pan && !this.dragStart && !this.ctrl.paused;
    const edge = scrolls ? this.edge.direction() : { dx: 0, dy: 0 };
    showScroll(edge.dx, edge.dy);
    dx += edge.dx;
    dy += edge.dy;
    const speed = this.rig.distance * 0.75 * dt * this.settings.scrollSpeed;
    if (dx || dy) this.rig.panScreen(dx * speed, dy * speed);

    const c = this.ctrl;
    let cursor = 'default';
    if (c.placing) cursor = 'copy';
    else if (c.commandMode !== 'none') cursor = 'crosshair';
    else if (this.pointer && c.selectedOwnUnits().length) {
      const p = this.pointer;
      if (this.frame++ % 4 === 0) {
        const t = this.view.pick(p.x, p.y);
        this.hoverEnemy = !!t && t.team !== c.team;
      }
      if (this.hoverEnemy || k.has('ControlLeft') || k.has('ControlRight')) cursor = 'crosshair';
    }
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
  }
}
