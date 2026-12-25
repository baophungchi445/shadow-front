import * as THREE from 'three';
import type { MapDef } from '@shadow-front/shared-types';
import { random } from './surface';

/** Close-up pictures of the ground, painted in code, and the map of its roads. */
const S = 512;

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  return [cv, cv.getContext('2d')!];
}

function texture(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Draws `f` again on the other side when it reaches over the edge, so the picture repeats without a seam. */
function wrapped(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: () => void): void {
  const copies = (v: number) => (v < r ? [0, S] : v > S - r ? [0, -S] : [0]);
  for (const dx of copies(x))
    for (const dy of copies(y)) {
      c.save();
      c.translate(x + dx, y + dy);
      f();
      c.restore();
    }
}

/** Turf: thousands of blades over dark soil. */
export function grassTexture(): THREE.Texture {
  const rnd = random(1234);
  const [cv, c] = canvas();
  c.fillStyle = '#232a12';
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 24 + rnd() * 50;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    const col = rnd() < 0.5 ? '70, 74, 30' : '24, 32, 12';
    g.addColorStop(0, `rgba(${col}, 0.55)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    wrapped(c, x, y, r, () => {
      c.fillStyle = g;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    });
  }
  const N = 15000;
  for (let i = 0; i < N; i++) {
    const k = i / N;
    const x = rnd() * S;
    const y = rnd() * S;
    // Tufts share a direction.
    const a = Math.sin(x * 0.031) * 1.7 + Math.cos(y * 0.027) * 1.9 + (rnd() - 0.5) * 1.6;
    const len = 6 + rnd() * 11;
    c.strokeStyle = `hsl(${68 + rnd() * 26}, ${30 + rnd() * 20}%, ${10 + k * 15 + rnd() * 11}%)`;
    c.lineWidth = 1 + rnd() * 1.3;
    wrapped(c, x, y, 18, () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(a) * len * 0.5 + 1.5, Math.sin(a) * len * 0.5, Math.cos(a + 0.35) * len, Math.sin(a + 0.35) * len);
      c.stroke();
    });
  }
  return texture(cv);
}

/** Loose ground: packed sand with grains, pebbles and their shadows. Mid grey-beige, tinted by the shader. */
export function gravelTexture(): THREE.Texture {
  const rnd = random(777);
  const [cv, c] = canvas();
  c.fillStyle = '#a79f90';
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    const l = 38 + rnd() * 46;
    c.fillStyle = `hsla(${28 + rnd() * 16}, ${6 + rnd() * 14}%, ${l}%, 0.6)`;
    c.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2.2, 1 + rnd() * 2.2);
  }
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 1.6 + rnd() ** 3 * 7.5;
    const turn = rnd() * 3;
    const l = 46 + rnd() * 34;
    wrapped(c, x, y, 14, () => {
      c.rotate(turn);
      c.fillStyle = 'rgba(40, 30, 20, 0.5)';
      c.beginPath();
      c.ellipse(1.2, 1.2, r * 1.1, r * 0.85, 0, 0, 7);
      c.fill();
      c.fillStyle = `hsl(${26 + rnd() * 18}, ${6 + rnd() * 12}%, ${l}%)`;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.76, 0, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255, 250, 235, 0.28)';
      c.beginPath();
      c.ellipse(-r * 0.25, -r * 0.25, r * 0.5, r * 0.34, 0, 0, 7);
      c.fill();
    });
  }
  return texture(cv);
}

/** Texels per tile of the road map. */
const Q = 8;

/**
 * Road map: r = distance to the road edge (0.5 = edge, one tile inwards = 1, outwards = 0), g = distance to the middle
 * of the road (1 = half a tile or more), b = dashes along it. `inside(x, y)` is the smooth share of road around a point.
 */
export function roadTexture(map: MapDef, inside: (x: number, y: number) => number): THREE.DataTexture {
  const W = map.width * Q;
  const H = map.height * Q;
  let share = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) share[j * W + i] = inside((i + 0.5) / Q, (j + 0.5) / Q);
  // Averaged over a tile or so, which straightens the steps of diagonal roads.
  for (const [sx, sy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) share = smooth(share, W, H, sx, sy);
  const road = Uint8Array.from(share, (v) => (v > 0.48 ? 1 : 0));
  const din = distances(road, W, H, 0);
  const dout = distances(road, W, H, 1);
  const data = new Uint8Array(W * H * 4);
  const at = (i: number, j: number) => din[Math.max(0, Math.min(H - 1, j)) * W + Math.max(0, Math.min(W - 1, i))];
  // Highest distance nearby = half the width of the road here.
  const crest = highest(highest(din, W, H, 1, 0), W, H, 0, 1);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const d = (road[k] ? din[k] - 0.5 : 0.5 - dout[k]) / Q;
      data[k * 4] = Math.max(0, Math.min(255, Math.round((0.5 + d * 0.5) * 255)));
      data[k * 4 + 1] = Math.min(255, Math.round(((crest[k] - din[k]) / Q) * 2 * 255));
      if (!road[k] || din[k] < Q * 0.6) continue;
      // Direction across the road from the slopes around; opposite slopes on both sides of the middle agree.
      let xx = 0;
      let yy = 0;
      let xy = 0;
      for (let b = -4; b <= 4; b += 2)
        for (let a = -4; a <= 4; a += 2) {
          const gx = at(i + a + 1, j + b) - at(i + a - 1, j + b);
          const gy = at(i + a, j + b + 1) - at(i + a, j + b - 1);
          xx += gx * gx;
          yy += gy * gy;
          xy += gx * gy;
        }
      const total = xx + yy;
      if (total < 20) continue;
      const coherence = Math.hypot(xx - yy, 2 * xy) / total;
      if (coherence < 0.9) continue;
      const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
      const along = (-Math.sin(angle) * i + Math.cos(angle) * j) / Q;
      if ((((along / 1.1) % 1) + 1) % 1 < 0.5) data[k * 4 + 2] = 255;
    }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Mean over just under one tile to both sides along x or y; the border repeats. */
function smooth(d: Float32Array, W: number, H: number, sx: number, sy: number): Float32Array {
  const R = 6;
  const out = new Float32Array(d.length);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let sum = 0;
      for (let s = -R; s <= R; s++) sum += d[Math.max(0, Math.min(H - 1, j + s * sy)) * W + Math.max(0, Math.min(W - 1, i + s * sx))];
      out[j * W + i] = sum / (2 * R + 1);
    }
  return out;
}

/** Highest value within one tile along x or y. */
function highest(d: Float32Array, W: number, H: number, sx: number, sy: number): Float32Array {
  const out = new Float32Array(d.length);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let m = 0;
      for (let s = -Q; s <= Q; s++) {
        const a = i + s * sx;
        const b = j + s * sy;
        if (a >= 0 && b >= 0 && a < W && b < H) m = Math.max(m, d[b * W + a]);
      }
      out[j * W + i] = m;
    }
  return out;
}

/** Distance (texels) of every texel to the nearest one whose value is `to`: two sweeps with a 5 × 5 mask. */
function distances(grid: Uint8Array, W: number, H: number, to: number): Float32Array {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = grid[i] === to ? 0 : 1e4;
  const steps = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2], [-2, -1, 2.236], [2, -1, 2.236], [-1, -2, 2.236], [1, -2, 2.236]];
  const sweep = (dir: 1 | -1) => {
    for (let n = 0; n < d.length; n++) {
      const k = dir > 0 ? n : d.length - 1 - n;
      const x = k % W;
      const y = (k - x) / W;
      for (const [sx, sy, w] of steps) {
        const a = x + sx * dir;
        const b = y + sy * dir;
        if (a >= 0 && b >= 0 && a < W && b < H) d[k] = Math.min(d[k], d[b * W + a] + w);
      }
    }
  };
  sweep(1);
  sweep(-1);
  return d;
}
