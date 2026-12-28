import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FlagMount, Model, ModelPart, Pivot, Tint } from './models';

/** Colour and tint of a piece: `paint` / `team` colours are multiplied by the faction paint / player colour. */
export type Mat = readonly [Tint, number, number, number];

const lin = (tint: Tint, hex: number, k = 1): Mat => {
  const c = new THREE.Color(hex);
  return [tint, c.r * k, c.g * k, c.b * k];
};
export const PAINT: Mat = ['paint', 1, 1, 1];
export const PAINT_LIGHT: Mat = ['paint', 1.5, 1.5, 1.45];
export const PAINT_DARK: Mat = ['paint', 0.5, 0.5, 0.52];
export const TEAM: Mat = ['team', 0.95, 0.95, 0.95];
export const TEAM_DARK: Mat = ['team', 0.45, 0.45, 0.45];
export const STEEL = lin('fixed', 0x9aa0a4);
export const IRON = lin('fixed', 0x565c62);
export const DARK = lin('fixed', 0x2b2e32);
export const BLACK = lin('fixed', 0x0e0f11);
export const RUBBER = lin('fixed', 0x26241f);
export const CONCRETE = lin('fixed', 0x8a857a);
export const BRASS = lin('fixed', 0xb98a3a);
export const RUST = lin('fixed', 0x8a4a2a);
export const YELLOW = lin('fixed', 0xe3ae1c);
export const WHITE = lin('fixed', 0xe6e4dc);
/** Cockpit glass. */
export const GLASS = lin('fixed', 0x2c4f60);
export const SAND = lin('fixed', 0xa08a5e);
export const AMBER: Mat = ['glow', 2.6, 0.95, 0.12];
export const FURNACE: Mat = ['glow', 3.2, 0.75, 0.06];
export const WINDOW: Mat = ['glow', 1.5, 0.95, 0.35];
export const ICE: Mat = ['glow', 0.25, 1.3, 2.6];
export const LIME: Mat = ['glow', 0.4, 2.0, 0.5];

/** Cross-section at height `y`: a rectangle with cut corners. */
export interface Ring {
  y: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Corner cut. */
  c?: number;
}

type P3 = [number, number, number];

/** Puts models together from chamfered blocks, cylinders, domes and pipes (+X = front, +Y = up, 1 = one tile). */
export class Kit {
  private readonly bag = new Map<string, { pivot: Pivot; tint: Tint; geos: THREE.BufferGeometry[] }>();
  private readonly origins = new Map<Pivot, THREE.Vector3>();
  private readonly slopes = new Map<Pivot, number>();
  private pivot: Pivot = 'hull';
  private m = new THREE.Matrix4();
  /** Mouths of chimneys. */
  readonly chimneys: P3[] = [];
  /** Where national flags hang: top of the hoist, width, and the part they move with. */
  readonly flags: FlagMount[] = [];

  /** Everything added in `f` is moved and turned (degrees around the vertical axis). */
  at(x: number, y: number, z: number, turn: number, f: () => void, scale = 1): this {
    const old = this.m;
    this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY((turn * Math.PI) / 180).setPosition(x, y, z)).scale(new THREE.Vector3(scale, scale, scale));
    f();
    this.m = old;
    return this;
  }

  /** Everything added in `f` is moved along the x axis, with its flags and moving parts. */
  shift(x: number, f: () => void): this {
    const had = new Set(this.origins.keys());
    const flags = this.flags.length;
    this.at(x, 0, 0, 0, f);
    for (const [pivot, o] of this.origins) if (!had.has(pivot)) o.x += x;
    for (const flag of this.flags.slice(flags)) flag.x += x;
    return this;
  }

  /** Everything added in `f` is tilted around the z axis (nose up) through the point. */
  tilt(x: number, y: number, z: number, deg: number, f: () => void): this {
    const old = this.m;
    const t = new THREE.Matrix4().makeRotationZ((deg * Math.PI) / 180).setPosition(x, y, z);
    this.m = old.clone().multiply(t);
    f();
    this.m = old;
    return this;
  }

  /** Everything added in `f` moves with the pivot standing at the point. */
  on(pivot: Pivot, x: number, y: number, z: number, f: () => void, slope = 0): this {
    const old = this.pivot;
    this.pivot = pivot;
    if (!this.origins.has(pivot)) this.origins.set(pivot, new THREE.Vector3(x, y, z));
    this.slopes.set(pivot, slope);
    f();
    this.pivot = old;
    return this;
  }

  add(mat: Mat, src: THREE.BufferGeometry): this {
    const g = src.index ? src.toNonIndexed() : src;
    g.deleteAttribute('uv');
    g.applyMatrix4(this.m);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([mat[1], mat[2], mat[3]], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const key = `${this.pivot}|${mat[0]}`;
    let b = this.bag.get(key);
    if (!b) this.bag.set(key, (b = { pivot: this.pivot, tint: mat[0], geos: [] }));
    b.geos.push(g);
    return this;
  }

  /** Barrels inside a turret: they turn with it and jump back when it fires. */
  recoiling(f: () => void): this {
    const o = this.origins.get('turret')!;
    return this.on('gun', o.x, o.y, o.z, f);
  }

  /** Solid through a stack of cross-sections, with flat faces. */
  loft(mat: Mat, rings: Ring[]): this {
    const pts = rings.map(({ y, x0, x1, z0, z1, c = 0 }): P3[] => [
      [x1 - c, y, z1], [x0 + c, y, z1], [x0, y, z1 - c], [x0, y, z0 + c],
      [x0 + c, y, z0], [x1 - c, y, z0], [x1, y, z0 + c], [x1, y, z1 - c],
    ]);
    return this.solid(mat, pts);
  }

  /** Convex solid through outlines with the same number of corners. */
  solid(mat: Mat, pts: P3[][]): this {
    const pos: number[] = [];
    const sides = pts[0].length;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const n = new THREE.Vector3();
    const tri = (p: P3, q: P3, r: P3, mid: P3) => {
      n.crossVectors(b.fromArray(q).sub(a.fromArray(p)), c.fromArray(r).sub(a));
      if (n.lengthSq() < 1e-12) return;
      const out = n.dot(a.sub(c.fromArray(mid))) > 0;
      pos.push(...p, ...(out ? q : r), ...(out ? r : q));
    };
    const center = (p: P3[]): P3 => [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length) as P3;
    for (let i = 0; i + 1 < pts.length; i++) {
      const mid = center([...pts[i], ...pts[i + 1]]);
      for (let k = 0; k < sides; k++) {
        const l = (k + 1) % sides;
        tri(pts[i][k], pts[i][l], pts[i + 1][l], mid);
        tri(pts[i][k], pts[i + 1][l], pts[i + 1][k], mid);
      }
    }
    const all = center(pts.flat());
    for (const cap of [pts[0], pts[pts.length - 1]]) for (let k = 1; k < sides - 1; k++) tri(cap[0], cap[k], cap[k + 1], all);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.add(mat, g);
  }

  /** Fuselage: like `loft`, but the cross-sections stand along the x axis. */
  body(mat: Mat, sections: { x: number; y0: number; y1: number; z0: number; z1: number; c?: number }[]): this {
    return this.tilt(0, 0, 0, -90, () => this.loft(mat, sections.map(({ x, y0, y1, z0, z1, c }) => ({ y: x, x0: -y1, x1: -y0, z0, z1, c }))));
  }

  /** Flat convex plate (wing) from [x, z] corners, `h` thick. */
  plate(mat: Mat, pts: [number, number][], y: number, h: number): this {
    return this.solid(mat, [y, y + h].map((yy) => pts.map(([x, z]): P3 => [x, yy, z])));
  }

  /** Upright convex plate (tail fin) from [x, y] corners, centred on `z`. */
  fin(mat: Mat, pts: [number, number][], z: number, d: number): this {
    return this.solid(mat, [z - d / 2, z + d / 2].map((zz) => pts.map(([x, y]): P3 => [x, y, zz])));
  }

  /** Rounded bow of a cylinder lying along x. */
  nose(r: number, len: number, x: number, y: number): THREE.BufferGeometry {
    return new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(len, r, r).translate(x, y, 0);
  }

  /** Block standing at (x, y, z) with bevelled upper edges and cut corners. */
  box(mat: Mat, w: number, h: number, d: number, x: number, y: number, z: number, b = Math.min(0.03, w / 4, h / 3, d / 4)): this {
    const r = (yy: number, i: number): Ring => ({ y: yy, x0: x - w / 2 + i, x1: x + w / 2 - i, z0: z - d / 2 + i, z1: z + d / 2 - i, c: b });
    return b > 0.004 ? this.loft(mat, [r(y, 0), r(y + h - b, 0), r(y + h, b)]) : this.loft(mat, [{ ...r(y, 0), c: 0 }, { ...r(y + h, 0), c: 0 }]);
  }

  /** Block that narrows towards the top: `w0 × d0` below, `w1 × d1` above; `lean` shifts the top forward. */
  wedge(mat: Mat, w0: number, d0: number, w1: number, d1: number, h: number, x: number, y: number, z: number, lean = 0, c = 0.04): this {
    const r = (yy: number, w: number, d: number, s: number, cc: number): Ring => ({ y: yy, x0: x + s - w / 2, x1: x + s + w / 2, z0: z - d / 2, z1: z + d / 2, c: cc });
    const b = Math.min(0.035, h / 3);
    return this.loft(mat, [r(y, w0, d0, 0, c), r(y + h - b, w1, d1, lean, c), r(y + h, w1 - 2 * b, d1 - 2 * b, lean, c)]);
  }

  cyl(mat: Mat, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 14): this {
    return this.add(mat, new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z));
  }

  /** Cylinder lying along the x or z axis, centred on the point. */
  rod(mat: Mat, axis: 'x' | 'z', r0: number, r1: number, len: number, x: number, y: number, z: number, seg = 12): this {
    const g = new THREE.CylinderGeometry(r1, r0, len, seg);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    else g.rotateX(Math.PI / 2);
    return this.add(mat, g.translate(x, y, z));
  }

  dome(mat: Mat, r: number, x: number, y: number, z: number, squash = 1, seg = 18): this {
    return this.add(mat, new THREE.SphereGeometry(r, seg, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, squash, 1).translate(x, y, z));
  }

  ball(mat: Mat, r: number, x: number, y: number, z: number): this {
    return this.add(mat, new THREE.SphereGeometry(r, 14, 10).translate(x, y, z));
  }

  /** Flat hoop around a vertical cylinder. */
  hoop(mat: Mat, r: number, t: number, x: number, y: number, z: number): this {
    return this.add(mat, new THREE.TorusGeometry(r, t, 6, 18).rotateX(Math.PI / 2).translate(x, y, z));
  }

  pipe(mat: Mat, r: number, ...pts: P3[]): this {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const v = pts.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i + 1 < v.length; i++) path.add(new THREE.LineCurve3(v[i], v[i + 1]));
    this.add(mat, new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, (v.length - 1) * 3, r, 7));
    return this;
  }

  /** Straight bar between two points. */
  bar(mat: Mat, r: number, a: P3, b: P3, seg = 5): this {
    const p = new THREE.Vector3(...a);
    const q = new THREE.Vector3(...b);
    const d = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    return this.add(mat, g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2));
  }

  /** Smoking chimney with bands in the player's colour. */
  stack(x: number, z: number, h: number, r = 0.1, y = 0.08): this {
    this.cyl(IRON, r * 1.55, r * 1.3, h * 0.2, x, y, z).hoop(BRASS, r * 1.35, 0.018, x, y + h * 0.2, z);
    this.cyl(STEEL, r * 1.08, r * 0.86, h * 0.8, x, y + h * 0.2, z);
    for (const k of [0.45, 0.72]) this.cyl(TEAM, r * 1.06, r * 1.02, h * 0.13, x, y + h * k, z);
    this.cyl(DARK, r * 0.95, r * 1.12, h * 0.07, x, y + h * 0.97, z).cyl(FURNACE, r * 0.7, r * 0.7, 0.012, x, y + h * 1.04, z);
    this.chimneys.push([x, y + h * 1.06, z]);
    return this;
  }

  /** Storage tank with a domed lid and straps. */
  silo(mat: Mat, x: number, z: number, r: number, h: number, y = 0.08): this {
    this.cyl(IRON, r * 1.08, r * 1.08, 0.06, x, y, z, 18).cyl(mat, r, r, h, x, y + 0.05, z, 18).dome(mat, r, x, y + h + 0.05, z, 0.6);
    for (const k of [0.25, 0.8]) this.hoop(STEEL, r + 0.005, 0.014, x, y + 0.05 + h * k, z);
    return this.cyl(BRASS, 0.035, 0.035, 0.05, x, y + h + 0.04 + r * 0.6, z, 8);
  }

  /** Buttress: heavy armoured leg leaning against a corner. */
  leg(x: number, z: number, h: number, s = 0.3, y = 0.06): this {
    const lx = -Math.sign(x) * s * 0.22;
    const lz = -Math.sign(z) * s * 0.22;
    const r = (yy: number, w: number, k: number): Ring => ({ y: yy, x0: x + lx * k - w / 2, x1: x + lx * k + w / 2, z0: z + lz * k - w / 2, z1: z + lz * k + w / 2, c: w * 0.22 });
    this.loft(IRON, [r(y, s * 1.2, 0), r(y + 0.09, s * 1.2, 0), r(y + 0.12, s * 1.05, 0)]);
    this.loft(PAINT, [r(y + 0.1, s, 0), r(y + h * 0.6, s * 0.86, 0.7), r(y + h * 0.88, s * 0.66, 1)]);
    this.loft(TEAM, [r(y + h * 0.86, s * 0.78, 1), r(y + h * 0.97, s * 0.78, 1), r(y + h, s * 0.6, 1)]);
    return this;
  }

  /** Roller door facing +X with frame, ribs, warning lamp and hazard stripes in front. */
  gate(x: number, z: number, w: number, h: number, y = 0.08): this {
    this.box(DARK, 0.05, h, w, x - 0.02, y, z, 0);
    const n = Math.max(3, Math.round(h / 0.09));
    for (let i = 0; i < n; i++) this.box(IRON, 0.05, (h / n) * 0.62, w * 0.96, x + 0.004, y + (h / n) * i, z, 0.012);
    for (const s of [-1, 1]) this.box(STEEL, 0.12, h + 0.06, 0.08, x + 0.02, y, z + s * (w / 2 + 0.03));
    this.box(TEAM, 0.14, 0.1, w + 0.2, x + 0.02, y + h, z).box(AMBER, 0.03, 0.035, w * 0.5, x + 0.1, y + h + 0.03, z, 0);
    return this.hazard(x + 0.16, z, 0.12, w, y);
  }

  /** Yellow and black stripes on the ground. */
  hazard(x: number, z: number, w: number, d: number, y = 0.08): this {
    const n = Math.max(4, Math.round(d / 0.09));
    for (let i = 0; i < n; i++) this.box(i % 2 ? BLACK : YELLOW, w, 0.012, d / n, x, y, z - d / 2 + (d / n) * (i + 0.5), 0);
    return this;
  }

  /** Louvred air intake on a roof. */
  vent(x: number, y: number, z: number, w: number, d: number): this {
    this.box(IRON, w, 0.09, d, x, y, z);
    const n = Math.max(2, Math.round(w / 0.07));
    for (let i = 0; i < n; i++) this.box(BLACK, (w / n) * 0.45, 0.012, d * 0.72, x - w / 2 + (w / n) * (i + 0.5), y + 0.088, z, 0);
    return this;
  }

  fan(x: number, y: number, z: number, r: number): this {
    this.cyl(STEEL, r * 1.12, r, 0.08, x, y, z).cyl(BLACK, r * 0.82, r * 0.82, 0.012, x, y + 0.078, z);
    for (let i = 0; i < 3; i++) this.at(x, y + 0.085, z, i * 60, () => this.box(IRON, r * 1.6, 0.012, r * 0.22, 0, 0, 0, 0));
    return this;
  }

  /** Row of lit windows on a wall: `axis` is the direction the row runs in. */
  windows(mat: Mat, axis: 'x' | 'z', n: number, from: P3, step: number, w = 0.07, h = 0.055): this {
    for (let i = 0; i < n; i++) {
      const x = from[0] + (axis === 'x' ? i * step : 0);
      const z = from[2] + (axis === 'z' ? i * step : 0);
      const [bw, bd] = axis === 'x' ? [w, 0.03] : [0.03, w];
      this.box(BLACK, bw + 0.03, h + 0.03, bd - 0.008, x, from[1] - 0.015, z, 0).box(mat, bw, h, bd, x, from[1], z, 0);
    }
    return this;
  }

  lamp(x: number, y: number, z: number, h = 0.3, light: Mat = AMBER): this {
    return this.cyl(DARK, 0.03, 0.018, h, x, y, z, 6).ball(light, 0.032, x, y + h + 0.015, z);
  }

  antenna(x: number, y: number, z: number, h: number): this {
    this.cyl(IRON, 0.035, 0.025, 0.08, x, y, z, 6).cyl(STEEL, 0.012, 0.005, h, x, y + 0.05, z, 5).ball(['glow', 3, 0.15, 0.1], 0.018, x, y + h + 0.05, z);
    for (const k of [0.55, 0.75]) this.box(STEEL, 0.14 * (1.3 - k), 0.01, 0.01, x, y + h * k, z, 0);
    return this;
  }

  flag(x: number, z: number, h: number, y = 0.08): this {
    return this.cyl(STEEL, 0.014, 0.01, h, x, y, z, 6).ball(BRASS, 0.022, x, y + h, z).box(TEAM, 0.26, 0.16, 0.012, x + 0.14, y + h - 0.18, z, 0);
  }

  /** Place for a waving national flag of width `size` (drawn by NationFlags); (x, y, z) is the top of the pole. */
  banner(x: number, y: number, z: number, size: number): this {
    this.flags.push({ x, y, z, size, turret: this.pivot === 'turret' ? this.origins.get('turret')! : undefined });
    return this;
  }

  crate(x: number, z: number, s: number, turn = 0, y = 0.08): this {
    return this.at(x, y, z, turn, () => {
      this.box(SAND, s, s * 0.8, s, 0, 0, 0, 0.01).box(IRON, s * 1.03, s * 0.1, s * 1.03, 0, s * 0.34, 0, 0);
    });
  }

  sacks(x: number, z: number, len: number, turn = 0, y = 0.08): this {
    return this.at(x, y, z, turn, () => {
      const n = Math.round(len / 0.14);
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < n - (row % 2); i++)
          this.box(SAND, (len / n) * 0.95, 0.06, 0.1, -len / 2 + (len / n) * (i + 0.5 + (row % 2) * 0.5), row * 0.052, 0, 0.022);
    });
  }

  build(radius = 0.5): Model {
    const parts: ModelPart[] = [];
    for (const { pivot, tint, geos } of this.bag.values()) {
      const origin = pivot === 'hull' ? new THREE.Vector3() : this.origins.get(pivot)!;
      const geometry = mergeGeometries(geos);
      geometry.translate(-origin.x, -origin.y, -origin.z);
      parts.push({ pivot, tint, origin: origin.clone(), rest: this.slopes.get(pivot) ?? 0, geometry });
    }
    return { key: '', parts, radius, chimneys: this.chimneys, flags: this.flags };
  }
}
