/**
 * Keeps the mouse inside the match (Pointer Lock), so it can rest at the screen edge to scroll instead of leaving for the
 * browser's own bars or a second monitor.
 *
 * A locked mouse only reports movement, always to the locked element. This class draws its own cursor and sends every
 * mouse event on to whatever lies under it, so the battlefield and the HUD work without knowing about the lock.
 * What the browser no longer does by itself is done here: hover styles (`data-hover`), tooltips and wheel scrolling.
 */

const POINTER = ['pointermove', 'pointerdown', 'pointerup'] as const;
const MOUSE = ['mousemove', 'mousedown', 'mouseup'] as const;
/** Swallowed while locked; sent again from the events above where they matter. */
const SILENT = [
  'click', 'auxclick', 'dblclick', 'contextmenu', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave',
  'mouseover', 'mouseout', 'mouseenter', 'mouseleave',
] as const;
const TOOLTIP_DELAY = 450;

/**
 * Chrome on Windows now and then reports one huge step for a locked mouse that hardly moved (it puts the real pointer back
 * in the middle of the window). A hand gathers speed over several events, so a big step out of nowhere is not one.
 */
export const isGlitch = (step: number, before: number, screen: number): boolean => step > screen * 0.25 && step > before * 8 + 40;

const svg = (body: string) =>
  `<svg width="40" height="40" viewBox="-20 -20 40 40" fill="none" stroke-linejoin="round">${body}</svg>`;
const ARROW = '<path d="M0 0V19L5 14.5L8.5 22L12 20.4L8.6 13H15Z" transform="scale(.85)" fill="#d9f2b8" stroke="#10160c" stroke-width="1.8"/>';
const SHAPES: Record<string, string> = {
  default: svg(ARROW),
  copy: svg(`${ARROW}<path d="M14 -9V3M8 -3H20" stroke="#10160c" stroke-width="5"/><path d="M14 -8V2M9 -3H19" stroke="#9cf06a" stroke-width="2.4"/>`),
  crosshair: svg(
    '<g stroke="#10160c" stroke-width="4.5"><circle r="9"/><path d="M0 -16V-5M0 5V16M-16 0H-5M5 0H16"/></g>' +
      '<g stroke="#ff5a4a" stroke-width="2"><circle r="9"/><path d="M0 -16V-5M0 5V16M-16 0H-5M5 0H16"/></g><circle r="1.6" fill="#ff5a4a"/>',
  ),
  // Points to the right; turned towards the scroll direction. Its tip is the hot spot.
  scroll: svg('<path d="M0 0L-15 -11L-11 0L-15 11Z" fill="#ffc04a" stroke="#10160c" stroke-width="1.8"/>'),
};

/** Direction the picture is scrolling in because of the mouse, for the arrow cursor. */
let scroll = { dx: 0, dy: 0 };
export function showScroll(dx: number, dy: number): void {
  scroll = { dx, dy };
}

/** Last known mouse position, kept between locks. */
const pos = { x: -1, y: -1 };
/** Locks in use: one, or briefly none while a request is still under way. */
let users = 0;

export class MouseLock {
  private readonly abort = new AbortController();
  private readonly cursor = document.createElement('div');
  private readonly tip = document.createElement('div');
  private locked = false;
  private raf = 0;
  private shape = '';
  /** Element under the cursor. */
  private over: Element | null = null;
  /** Receives the mouse until all buttons are up, like a native pointer capture. */
  private pressed: Element | null = null;
  private tipFor: Element | null = null;
  private tipSince = 0;
  private escapeAt = -1000;
  /** Length of the last mouse step (px). */
  private step = 0;

  constructor(
    private readonly root: HTMLElement,
    /** The browser released the mouse although the game did not ask for it (Esc). `seen`: the page got that key press. */
    private readonly onReleased: (seen: boolean) => void,
  ) {
    users++;
    this.cursor.style.cssText = 'position:fixed;left:-20px;top:-20px;z-index:9999;pointer-events:none;display:none;will-change:transform';
    this.tip.className = 'panel';
    this.tip.style.cssText =
      'position:fixed;z-index:9998;pointer-events:none;display:none;max-width:320px;padding:6px 9px;font-size:12px;line-height:1.4;white-space:pre-line';
    this.tip.dataset.testid = 'tooltip';
    this.cursor.dataset.testid = 'game-cursor';
    root.append(this.tip, this.cursor);

    const o = { signal: this.abort.signal, capture: true };
    for (const t of POINTER) window.addEventListener(t, (e) => this.onPointer(e), o);
    for (const t of MOUSE) window.addEventListener(t, (e) => this.onMouse(e), o);
    for (const t of SILENT) window.addEventListener(t, (e) => this.locked && this.swallow(e), o);
    window.addEventListener('wheel', (e) => this.onWheel(e), { ...o, passive: false });
    window.addEventListener('keydown', (e) => e.code === 'Escape' && e.isTrusted && (this.escapeAt = performance.now()), o);
    document.addEventListener('pointerlockchange', () => this.onChange(), o);
    document.addEventListener('fullscreenchange', () => this.keepEscape(), o);
    this.keepEscape();
    this.request();
    this.onChange();
  }

  dispose(): void {
    users--;
    this.release();
    this.abort.abort();
    this.cursor.remove();
    this.tip.remove();
    if (document.pointerLockElement === this.root) document.exitPointerLock();
  }

  /** Refused without a recent click or key press, and for a second after Esc: the next click tries again. */
  private request(): void {
    if (document.pointerLockElement || !this.root.requestPointerLock) return;
    try {
      // Older browsers return nothing.
      const done = this.root.requestPointerLock() as unknown as Promise<void> | undefined;
      done?.then(
        () => !users && document.exitPointerLock(),
        () => undefined,
      );
    } catch {
      // Not allowed here: the mouse stays free.
    }
  }

  /** In fullscreen, a short press of Esc can belong to the game (holding it still leaves fullscreen). */
  private keepEscape(): void {
    const kb = (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard;
    if (document.fullscreenElement) kb?.lock?.(['Escape']).catch(() => undefined);
  }

  private onChange(): void {
    const locked = document.pointerLockElement === this.root;
    if (locked === this.locked) return;
    if (locked) {
      this.locked = true;
      if (pos.x < 0) this.move(innerWidth / 2, innerHeight / 2);
      (document.activeElement as HTMLElement | null)?.blur();
      this.cursor.style.display = 'block';
      this.send('pointermove', new PointerEvent('pointermove'));
      this.frame();
      return;
    }
    this.release();
    // Leaving the window (Alt+Tab) also releases the mouse: only Esc concerns the game.
    setTimeout(() => {
      if (!this.abort.signal.aborted && document.hasFocus() && !document.pointerLockElement)
        this.onReleased(performance.now() - this.escapeAt < 500);
    }, 60);
  }

  /** Puts everything back as if the mouse had left the window. */
  private release(): void {
    if (!this.locked) return;
    this.locked = false;
    cancelAnimationFrame(this.raf);
    this.pressed?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    this.pressed = null;
    this.hover(null);
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave'));
    this.cursor.style.display = 'none';
    this.tip.style.display = 'none';
  }

  private swallow(e: Event): boolean {
    if (!e.isTrusted) return false;
    e.stopImmediatePropagation();
    e.preventDefault();
    return true;
  }

  private move(x: number, y: number): void {
    pos.x = Math.min(innerWidth - 1, Math.max(0, x));
    pos.y = Math.min(innerHeight - 1, Math.max(0, y));
  }

  private hit(): Element {
    return document.elementFromPoint(pos.x, pos.y) ?? this.root;
  }

  private onPointer(e: PointerEvent): void {
    if (!e.isTrusted) return;
    if (!this.locked) {
      this.move(e.clientX, e.clientY);
      // After the button is up, so a click or drag under way is not cut in two.
      if (e.type === 'pointerup' && e.pointerType === 'mouse') this.request();
      return;
    }
    // Not `preventDefault`: the browser would then leave out mousedown and mouseup.
    e.stopImmediatePropagation();
    if (e.type === 'pointermove') {
      const step = Math.hypot(e.movementX, e.movementY);
      const glitch = isGlitch(step, this.step, Math.min(innerWidth, innerHeight));
      // Remembered either way: a real fast movement goes on with the next event.
      this.step = step;
      if (glitch) return;
      this.move(pos.x + e.movementX, pos.y + e.movementY);
    }
    if (e.type === 'pointerdown') this.pressed ??= this.hit();
    this.send(e.type, e);
  }

  private onMouse(e: MouseEvent): void {
    if (!this.locked || !this.swallow(e)) return;
    if (e.type === 'mousedown') this.pressed ??= this.hit();
    this.send(e.type, e);
    if (e.type !== 'mouseup') return;
    const under = this.hit();
    if (e.button === 2) under.dispatchEvent(new MouseEvent('contextmenu', this.init(e)));
    if (e.button === 0) {
      // As in the browser: a click goes to the innermost element holding both the press and the release.
      let el = this.pressed;
      while (el && !el.contains(under)) el = el.parentElement;
      el?.dispatchEvent(new MouseEvent('click', this.init(e)));
    }
    if (!e.buttons) {
      this.pressed = null;
      this.hover(this.hit());
    }
  }

  private onWheel(e: WheelEvent): void {
    if (!this.locked || !this.swallow(e)) return;
    const under = this.hit();
    const copy = new WheelEvent('wheel', { ...this.init(e), deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode });
    if (!under.dispatchEvent(copy)) return;
    for (let el: Element | null = under; el && el !== this.root; el = el.parentElement)
      if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop += e.deltaY * (e.deltaMode ? 16 : 1);
        return;
      }
  }

  private init(e: MouseEvent): PointerEventInit {
    const p = e as PointerEvent;
    return {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: pos.x,
      clientY: pos.y,
      movementX: e.movementX,
      movementY: e.movementY,
      button: e.button,
      buttons: e.buttons,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      pointerId: p.pointerId ?? 1,
      pointerType: 'mouse',
      isPrimary: true,
    };
  }

  private send(type: string, e: MouseEvent): void {
    const target = this.pressed?.isConnected ? this.pressed : this.hit();
    this.hover(target);
    const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent;
    target.dispatchEvent(new Kind(type, this.init(e)));
  }

  /** Tells the elements that the mouse left or entered them. */
  private hover(next: Element | null): void {
    const prev = this.over;
    if (prev === next) return;
    this.over = next;
    const at = { clientX: pos.x, clientY: pos.y, pointerId: 1, pointerType: 'mouse' };
    const tell = (el: Element, dir: 'out' | 'over', other: Element | null) => {
      const o = { ...at, bubbles: true, relatedTarget: other };
      el.dispatchEvent(new PointerEvent(`pointer${dir}`, o));
      el.dispatchEvent(new MouseEvent(`mouse${dir}`, o));
    };
    if (prev) tell(prev, 'out', next);
    for (let el = prev; el; el = el.parentElement) {
      if (next && el.contains(next)) break;
      el.removeAttribute('data-hover');
      el.dispatchEvent(new PointerEvent('pointerleave', at));
      el.dispatchEvent(new MouseEvent('mouseleave', at));
    }
    if (next) tell(next, 'over', prev);
    for (let el = next; el; el = el.parentElement) {
      if (prev && el.contains(prev)) break;
      if (el !== document.documentElement) el.setAttribute('data-hover', '');
      el.dispatchEvent(new PointerEvent('pointerenter', at));
      el.dispatchEvent(new MouseEvent('mouseenter', at));
    }
  }

  /** The cursor and the tooltip also change while the mouse rests: enemies walk under it, panels come and go. */
  private readonly frame = (): void => {
    if (!this.locked) return;
    this.raf = requestAnimationFrame(this.frame);
    this.move(pos.x, pos.y);
    const under = this.hit();
    if (!this.pressed) this.hover(under);
    const scrolling = !!(scroll.dx || scroll.dy);
    const css = getComputedStyle(under).cursor;
    const shape = scrolling ? 'scroll' : css in SHAPES ? css : 'default';
    if (shape !== this.shape) this.cursor.innerHTML = SHAPES[(this.shape = shape)];
    const turn = scrolling ? ` rotate(${Math.atan2(scroll.dy, scroll.dx)}rad)` : '';
    this.cursor.style.transform = `translate(${pos.x}px,${pos.y}px)${turn}`;
    this.showTip(under);
  };

  private showTip(under: Element): void {
    const el = under.closest('[title]');
    const now = performance.now();
    if (el !== this.tipFor || this.pressed) {
      this.tipFor = el;
      this.tipSince = now;
    }
    const text = el?.getAttribute('title');
    const s = this.tip.style;
    if (!text || now - this.tipSince < TOOLTIP_DELAY) {
      s.display = 'none';
      return;
    }
    if (this.tip.textContent !== text) this.tip.textContent = text;
    s.display = 'block';
    s.left = `${Math.min(pos.x + 16, innerWidth - this.tip.offsetWidth - 6)}px`;
    const below = pos.y + 24;
    s.top = `${below + this.tip.offsetHeight > innerHeight - 6 ? pos.y - this.tip.offsetHeight - 10 : below}px`;
  }
}
