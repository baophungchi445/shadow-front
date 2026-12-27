import * as THREE from 'three';

/**
 * Immediate-mode drawing in the 3D scene: flat-coloured triangles rebuilt every frame and drawn in one call
 * (selection rings, paths, health bars…). Colours are 0xRRGGBB and shown as is, whatever the lighting.
 */
export class DrawLayer {
  readonly mesh: THREE.Mesh;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly colors = new Map<number, THREE.Color>();
  private n = 0;

  constructor(
    private readonly maxVertices: number,
    opts: { depthTest: boolean; order: number },
    /** Ground height used by the flat shapes. */
    private readonly heightAt: (x: number, y: number) => number,
  ) {
    this.pos = new Float32Array(maxVertices * 3);
    this.col = new Float32Array(maxVertices * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        depthTest: opts.depthTest,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = opts.order;
  }

  begin(): void {
    this.n = 0;
  }

  end(): void {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.n);
    for (const [name, size] of [
      ['position', 3],
      ['color', 4],
    ] as const) {
      const a = g.getAttribute(name) as THREE.BufferAttribute;
      // Upload only what is drawn.
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * size);
      a.needsUpdate = true;
    }
  }

  private vertex(x: number, h: number, y: number, c: THREE.Color, alpha: number): void {
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = h;
    this.pos[i * 3 + 2] = y;
    this.col[i * 4] = c.r;
    this.col[i * 4 + 1] = c.g;
    this.col[i * 4 + 2] = c.b;
    this.col[i * 4 + 3] = alpha;
  }

  /** Quad a-b-c-d; points are [x, height, y]. */
  quad(
    a: readonly number[],
    b: readonly number[],
    c: readonly number[],
    d: readonly number[],
    color: number,
    alpha = 1,
  ): void {
    this.tri(a, b, c, color, alpha);
    this.tri(a, c, d, color, alpha);
  }

  tri(a: readonly number[], b: readonly number[], c: readonly number[], color: number, alpha = 1): void {
    if (this.n + 3 > this.maxVertices) return;
    let col = this.colors.get(color);
    if (!col) this.colors.set(color, (col = new THREE.Color(color)));
    for (const p of [a, b, c]) this.vertex(p[0], p[1], p[2], col, alpha);
  }

  // ---------------------------------------------------------------- shapes lying on the ground (tile coordinates)

  ring(x: number, y: number, r: number, width: number, color: number, alpha = 1): void {
    const seg = r > 1.5 ? 56 : 24;
    // Small rings are level; large ones follow the ground.
    const flat = r <= 1 ? this.heightAt(x, y) : null;
    const at = (i: number, rr: number) => {
      const a = (i / seg) * Math.PI * 2;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      return [px, flat ?? this.heightAt(px, py), py];
    };
    let i0 = at(0, r - width);
    let o0 = at(0, r);
    for (let i = 1; i <= seg; i++) {
      const i1 = at(i, r - width);
      const o1 = at(i, r);
      this.quad(i0, o0, o1, i1, color, alpha);
      i0 = i1;
      o0 = o1;
    }
  }

  /** Selection mark: a thin bright rim that fades out towards the middle, level at height `h`. */
  halo(x: number, y: number, h: number, r: number, width: number, color: number, alpha = 1): void {
    const seg = 48;
    if (this.n + seg * 18 > this.maxVertices) return;
    let col = this.colors.get(color);
    if (!col) this.colors.set(color, (col = new THREE.Color(color)));
    // Radius and opacity from the middle outwards.
    const steps = [[r * 0.55, 0], [r - width, 0.16 * alpha], [r - width, alpha], [r, alpha]];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const b = ((i + 1) / seg) * Math.PI * 2;
      for (const s of [0, 2]) {
        const [r0, a0] = steps[s];
        const [r1, a1] = steps[s + 1];
        for (const [ang, rr, al] of [[a, r0, a0], [a, r1, a1], [b, r1, a1], [a, r0, a0], [b, r1, a1], [b, r0, a0]])
          this.vertex(x + Math.cos(ang) * rr, h, y + Math.sin(ang) * rr, col, al);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, width: number, color: number, alpha = 1): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1e-3) return;
    const nx = (-(y1 - y0) / len) * (width / 2);
    const ny = ((x1 - x0) / len) * (width / 2);
    const steps = Math.ceil(len);
    const at = (t: number, s: number) => {
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      return [px + nx * s, this.heightAt(px, py), py + ny * s];
    };
    for (let i = 0; i < steps; i++)
      this.quad(
        at(i / steps, -1),
        at(i / steps, 1),
        at((i + 1) / steps, 1),
        at((i + 1) / steps, -1),
        color,
        alpha,
      );
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    const p = (px: number, py: number) => [px, this.heightAt(px, py), py];
    this.quad(p(x, y), p(x + w, y), p(x + w, y + h), p(x, y + h), color, alpha);
  }

  outline(x: number, y: number, w: number, h: number, width: number, color: number, alpha = 1): void {
    this.line(x, y, x + w, y, width, color, alpha);
    this.line(x + w, y, x + w, y + h, width, color, alpha);
    this.line(x + w, y + h, x, y + h, width, color, alpha);
    this.line(x, y + h, x, y, width, color, alpha);
  }
}
