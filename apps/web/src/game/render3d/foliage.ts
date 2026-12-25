import * as THREE from 'three';
import { random } from './surface';

/** Trees, palms, bushes and grass from cut-out cards. All pictures are painted here, on one sheet of 3 × 2 cells. */
const CELL = 256;
/** Cells: leafy branch, palm frond, grass clump, bark. */
const LEAF = [0, 0] as const;
const FROND = [1, 0] as const;
const GRASS = [0, 1] as const;
const BARK = [1, 1] as const;
/** Fir boughs, bare and under snow. */
const FIR = [2, 0] as const;
const FIR_SNOW = [2, 1] as const;

let sheet: THREE.CanvasTexture | null = null;

export function foliageTexture(): THREE.CanvasTexture {
  if (sheet) return sheet;
  const rnd = random(90210);
  const cv = document.createElement('canvas');
  cv.width = CELL * 3;
  cv.height = CELL * 2;
  const c = cv.getContext('2d')!;
  const cell = ([x, y]: readonly [number, number], f: () => void) => {
    c.save();
    c.beginPath();
    c.rect(x * CELL, y * CELL, CELL, CELL);
    c.clip();
    c.translate(x * CELL, y * CELL);
    f();
    c.restore();
  };
  cell(LEAF, () => {
    // Dark leaves below, light ones on top; denser towards the middle.
    for (let i = 0; i < 620; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.62) * 116;
      const k = i / 620;
      const s = 9 + rnd() * 9;
      c.save();
      c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      c.rotate(a + (rnd() - 0.5) * 1.6);
      c.fillStyle = `hsl(${84 + rnd() * 22}, ${38 + rnd() * 16}%, ${11 + k * 25 + rnd() * 9}%)`;
      c.beginPath();
      c.ellipse(0, 0, s, s * 0.46, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(200, 220, 120, 0.22)';
      c.beginPath();
      c.moveTo(-s, 0);
      c.lineTo(s, 0);
      c.stroke();
      c.restore();
    }
  });
  cell(FROND, () => {
    // Leaflets on both sides of a rib running from left (stem) to right (tip).
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      const x = 6 + t * 240;
      const len = 112 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.7;
      for (const s of [-1, 1]) {
        c.fillStyle = `hsl(${76 + rnd() * 16}, ${42 + rnd() * 14}%, ${19 + rnd() * 17}%)`;
        c.beginPath();
        c.moveTo(x, 128);
        c.quadraticCurveTo(x + 14, 128 + s * len * 0.5, x + 34, 128 + s * len);
        c.quadraticCurveTo(x + 22, 128 + s * len * 0.4, x + 9, 128);
        c.fill();
      }
    }
    c.fillStyle = '#a9a55c';
    c.fillRect(0, 125, 250, 6);
  });
  cell(GRASS, () => {
    for (let i = 0; i < 95; i++) {
      const x = 40 + rnd() * 176;
      const h = 80 + rnd() * 160;
      const lean = (x - 128) * 0.55 + (rnd() - 0.5) * 70;
      const w = 4 + rnd() * 5;
      const g = c.createLinearGradient(0, 256, 0, 256 - h);
      const hue = 66 + rnd() * 26;
      g.addColorStop(0, `hsl(${hue}, 38%, 12%)`);
      g.addColorStop(1, `hsl(${hue}, 40%, ${32 + rnd() * 16}%)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - w, 256);
      c.quadraticCurveTo(x, 256 - h * 0.6, x + lean, 256 - h);
      c.quadraticCurveTo(x + w, 256 - h * 0.5, x + w, 256);
      c.fill();
    }
  });
  cell(BARK, () => {
    c.fillStyle = '#5c4835';
    c.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 240; i++) {
      c.strokeStyle = rnd() < 0.6 ? `rgba(30, 20, 12, ${0.2 + rnd() * 0.5})` : `rgba(150, 125, 95, ${rnd() * 0.4})`;
      c.lineWidth = 1 + rnd() * 4;
      const x = rnd() * CELL;
      const y = rnd() * CELL;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (rnd() - 0.5) * 16, y + 20 + rnd() * 60);
      c.stroke();
    }
  });
  for (const snow of [false, true])
    cell(snow ? FIR_SNOW : FIR, () => {
      // Bough from the trunk (left) to its tip (right): twigs swept forward, thick with needles.
      c.lineCap = 'round';
      for (let pass = 0; pass < 3; pass++)
        for (let i = 0; i < 34; i++) {
          const t = i / 33;
          const x = 4 + t * 200;
          const len = (1 - t * 0.78) * (92 - pass * 18) * (0.85 + rnd() * 0.3);
          for (const s of [-1, 1]) {
            const ex = x + len * 0.62 + rnd() * 8;
            const ey = 128 + s * len;
            for (let j = 0; j < 12; j++) {
              const k = (j + rnd()) / 12;
              const px = x + (ex - x) * k;
              const py = 128 + (ey - 128) * k;
              c.strokeStyle =
                snow && pass > 0 && rnd() < 0.72
                  ? `hsl(208, ${14 + rnd() * 12}%, ${80 + rnd() * 16}%)`
                  : `hsl(${128 + rnd() * 26}, ${26 + rnd() * 14}%, ${9 + pass * 6 + rnd() * 9}%)`;
              c.lineWidth = snow && pass > 0 ? 4.5 : 3;
              c.beginPath();
              c.moveTo(px, py);
              c.lineTo(px + 9 + rnd() * 9, py + (rnd() - 0.35) * s * 18);
              c.stroke();
            }
          }
        }
    });
  // Transparent pixels take a leaf colour, so smaller mip levels get no dark fringe.
  const img = c.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] < 8) img.data.set([62, 78, 32, 0], i);
  const data = document.createElement('canvas');
  data.width = cv.width;
  data.height = cv.height;
  data.getContext('2d')!.putImageData(img, 0, 0);
  sheet = new THREE.CanvasTexture(data);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

/** Shader patch for a double-sided material: the back of a card is lit like its front. */
export function bothSides(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;',
  );
}

type V = THREE.Vector3;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

class Cards {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];

  corner(p: V, n: V, cell: readonly [number, number], u: number, v: number, shade: number): void {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.uv.push((cell[0] + 0.01 + u * 0.98) / 3, 1 - (cell[1] + 1 - (0.01 + v * 0.98)) / 2);
    this.col.push(shade, shade, shade);
  }

  /** Four corners in order; `v` runs from p[0] / p[1] (0) to p[2] / p[3] (1). Needs `bothSides`. */
  quad(p: [V, V, V, V], n: [V, V, V, V], cell: readonly [number, number], shade: [number, number], u: [number, number] = [0, 1], v: [number, number] = [0, 1]): void {
    const uv = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) this.corner(p[i], n[i], cell, uv[i][0], uv[i][1], i < 2 ? shade[0] : shade[1]);
  }

  /** Trunk piece between two points. */
  limb(a: V, b: V, r0: number, r1: number, sides = 6): void {
    const d = b.clone().sub(a).normalize();
    const s = v3(0, 0, 1).cross(d).normalize();
    if (s.lengthSq() < 0.1) s.set(1, 0, 0);
    const t = d.clone().cross(s);
    for (let i = 0; i < sides; i++) {
      const at = (k: number, base: V, r: number) => {
        const n = s.clone().multiplyScalar(Math.cos((k / sides) * 6.2832)).addScaledVector(t, Math.sin((k / sides) * 6.2832));
        return [base.clone().addScaledVector(n, r), n] as const;
      };
      const [p0, n0] = at(i, a, r0);
      const [p1, n1] = at(i + 1, a, r0);
      const [p2, n2] = at(i + 1, b, r1);
      const [p3, n3] = at(i, b, r1);
      const q = [p0, p1, p2, p3];
      const n = [n0, n1, n2, n3];
      const uv = [[i / sides, 0], [(i + 1) / sides, 0], [(i + 1) / sides, 1], [i / sides, 1]];
      const facing = p1.clone().sub(p0).cross(p2.clone().sub(p0)).dot(n0) > 0;
      for (const k of facing ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]) this.corner(q[k], n[k], BARK, uv[k][0], uv[k][1], 1);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/** Crown of leaf cards spread over an ellipsoid; lit as one round body, darker inside and below. */
function crown(c: Cards, rnd: () => number, mid: V, r: V, n: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const h = 1 - (1.6 * (i + 0.5)) / n;
    const a = i * 2.39996 + rnd() * 0.6;
    const q = Math.sqrt(1 - h * h);
    const out = v3(Math.cos(a) * q, h, Math.sin(a) * q);
    const p = mid.clone().add(out.clone().multiply(r).multiplyScalar(0.62 + rnd() * 0.3));
    // Cards lean outwards and up, so from above they overlap like roof tiles.
    const face = out.clone().multiplyScalar(0.8).add(v3((rnd() - 0.5) * 0.7, 0.55, (rnd() - 0.5) * 0.7)).normalize();
    const side = face.clone().cross(v3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize();
    const up = face.clone().cross(side);
    const s = size * (0.8 + rnd() * 0.45);
    const at = (u: number, w: number) => p.clone().addScaledVector(side, u * s).addScaledVector(up, w * s);
    const ps: [V, V, V, V] = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
    const ns = ps.map((x) => x.clone().sub(mid).divide(r).normalize().add(v3(0, 0.35, 0)).normalize()) as [V, V, V, V];
    const shade = (0.5 + 0.5 * (h * 0.5 + 0.5)) * (0.85 + rnd() * 0.3);
    c.quad(ps, ns, LEAF, [shade, shade]);
  }
}

/** Broad-leaved tree, about 1 tile high. */
export function treeGeometry(seed: number): THREE.BufferGeometry {
  const rnd = random(seed);
  const c = new Cards();
  const top = v3(0.03, 0.5, 0.02);
  c.limb(v3(0, -0.05, 0), top, 0.055, 0.03);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + rnd();
    const at = v3(Math.cos(a) * 0.2, 0.56 + rnd() * 0.12, Math.sin(a) * 0.2);
    c.limb(v3(0.01, 0.3, 0.01), at, 0.022, 0.01, 4);
    crown(c, rnd, at, v3(0.2, 0.17, 0.2), 6, 0.17);
  }
  crown(c, rnd, v3(0, 0.78, 0), v3(0.27, 0.2, 0.27), 12, 0.19);
  return c.build();
}

export function bushGeometry(): THREE.BufferGeometry {
  const c = new Cards();
  crown(c, random(77), v3(0, 0.3, 0), v3(0.42, 0.36, 0.42), 11, 0.3);
  return c.build();
}

/** Fir, about 1 tile high: whorls of drooping boughs, wide at the bottom, with a leader on top. */
export function firGeometry(seed: number, snowy: boolean): THREE.BufferGeometry {
  const rnd = random(seed);
  const c = new Cards();
  c.limb(v3(0, -0.05, 0), v3(0, 0.92, 0), 0.045, 0.008, 5);
  const tiers = 8;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 0.17 + t * 0.7;
    const len = 0.4 * (1 - t) ** 0.85 + 0.09;
    const n = i < 3 ? 6 : i < 6 ? 5 : 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.2832 + i * 1.1 + rnd() * 0.35;
      const l = len * (0.85 + rnd() * 0.3);
      const dir = v3(Math.cos(a), 0, Math.sin(a));
      const side = v3(-dir.z, 0, dir.x);
      const half = l * 0.62;
      const at = (u: number, s: number) => {
        const p = dir.clone().multiplyScalar(l * u).addScaledVector(side, s * half);
        // Each bough is folded like a roof and hangs towards its tip.
        p.y = y + 0.1 - l * (0.18 * u + 0.42 * u * u) - Math.abs(s) * l * 0.16;
        return p;
      };
      const shade = (0.62 + 0.38 * t) * (0.88 + rnd() * 0.24);
      for (const s of [-1, 1]) {
        const nor = (u: number) => dir.clone().multiplyScalar(0.55 * u + 0.15).addScaledVector(side, s * 0.35).add(v3(0, 0.85, 0)).normalize();
        c.quad([at(0, 0), at(1, 0), at(1, s), at(0, s)], [nor(0), nor(1), nor(1), nor(0)], snowy ? FIR_SNOW : FIR, [shade, shade], [0, 1], [0.5, s < 0 ? 0 : 1]);
      }
    }
  }
  return c.build();
}

/** Palm, about 1 tile high: ringed leaning trunk and arching fronds. */
export function palmGeometry(): THREE.BufferGeometry {
  const rnd = random(31);
  const c = new Cards();
  const at = (t: number) => v3(0.14 * t * t, t * 0.84, 0.03 * t);
  for (let i = 0; i < 5; i++) c.limb(at(i / 5 - 0.02), at((i + 1) / 5), 0.045 - i * 0.005, 0.034 - i * 0.004, 6);
  const top = at(1);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 * 2 + rnd() * 0.3;
    const high = i % 2;
    const len = 0.44 + rnd() * 0.1;
    const dir = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-dir.z, 0, dir.x).multiplyScalar(0.13);
    const on = (t: number, s: number) => {
      const p = top.clone().addScaledVector(dir, len * t * (high ? 0.9 : 1)).addScaledVector(side, s);
      p.y += (high ? 0.42 : 0.2) * t - (high ? 0.5 : 0.52) * t * t - Math.abs(s) * 0.035;
      return p;
    };
    const up = dir.clone().multiplyScalar(0.35).add(v3(0, 1, 0)).normalize();
    for (let k = 0; k < 3; k++) {
      const [t0, t1] = [k / 3, (k + 1) / 3];
      const shade = (high ? 1.1 : 0.8) * (0.8 + k * 0.12);
      // The picture runs along u: corners are ordered so that u follows the frond.
      for (const s of [-1, 1]) {
        const q: [V, V, V, V] = [on(t0, 0), on(t1, 0), on(t1, s), on(t0, s)];
        c.quad(q, [up, up, up, up], FROND, [shade, shade], [t0, t1], [0.5, s < 0 ? 0 : 1]);
      }
    }
  }
  return c.build();
}

/** Clump of long grass: three crossed cards, lit like the ground. */
export function grassGeometry(): THREE.BufferGeometry {
  const c = new Cards();
  const up = v3(0, 1, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    const d = v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.13);
    const lean = v3(-d.z, 0, d.x).multiplyScalar(0.35);
    c.quad([d.clone().negate(), d.clone(), d.clone().add(lean).setY(0.2), d.clone().negate().add(lean).setY(0.2)], [up, up, up, up], GRASS, [0.75, 1.1]);
  }
  return c.build();
}
