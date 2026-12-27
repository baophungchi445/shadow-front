/** Scroll zone along the screen edges (px): the closer to the edge, the faster. */
const EDGE = 24;
/** Over HUD panels only the very edge scrolls, so buttons near it stay usable. */
const EDGE_HUD = 8;

/** Follows the mouse over the whole window, HUD included, and tells how fast the picture scrolls (-1..1 per axis). */
export class EdgeScroll {
  private at: { x: number; y: number; zone: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    signal: AbortSignal,
  ) {
    window.addEventListener(
      'pointermove',
      (e) => {
        const r = canvas.getBoundingClientRect();
        this.at = { x: e.clientX - r.left, y: e.clientY - r.top, zone: e.target === canvas ? EDGE : EDGE_HUD };
      },
      { signal },
    );
    document.documentElement.addEventListener('pointerleave', () => (this.at = null), { signal });
  }

  direction(): { dx: number; dy: number } {
    const m = this.at;
    if (!m) return { dx: 0, dy: 0 };
    // 0 at the inner border of the zone .. 1 at the screen edge.
    const near = (d: number) => (d < m.zone ? 0.25 + 0.75 * (1 - Math.max(0, d) / m.zone) : 0);
    return {
      dx: near(this.canvas.clientWidth - 1 - m.x) - near(m.x),
      dy: near(this.canvas.clientHeight - 1 - m.y) - near(m.y),
    };
  }
}
