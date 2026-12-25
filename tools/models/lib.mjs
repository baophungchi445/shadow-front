/** Geometry helpers for tools/models/build.mjs: a model is a flat list of faces { p: 3 points, c: linear rgb, mesh, mat }. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

export const srgb = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const hexColor = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => srgb(v / 255));
export const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

const mul = (m, v) => [
  m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
  m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
  m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
];
const matmul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};

function decode(tex) {
  const img = tex.getImage();
  const jpg = img[0] === 0xff && img[1] === 0xd8;
  return jpg ? jpeg.decode(img, { useTArray: true }) : PNG.sync.read(Buffer.from(img));
}

/**
 * Reads a GLB; `pose` = [animation index, time 0..1] poses a rigged model. Colours are baked per face. Faces of a rigged
 * model know the bone that moves them (`bone`), and every bone's position comes along as a point-sized face named `joint`.
 */
export async function readFaces(file, pose) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  if (pose) {
    const anim = root.listAnimations()[pose[0]];
    for (const ch of anim?.listChannels() ?? []) {
      const s = ch.getSampler();
      const times = s.getInput().getArray();
      const t = times[0] + (times[times.length - 1] - times[0]) * pose[1];
      let i = times.findIndex((x) => x >= t);
      if (i < 0) i = times.length - 1;
      if (s.getInterpolation() === 'CUBICSPLINE') i = i * 3 + 1;
      const v = s.getOutput().getElement(i, []);
      const n = ch.getTargetNode();
      const path = ch.getTargetPath();
      if (path === 'translation') n.setTranslation(v);
      if (path === 'rotation') n.setRotation(v);
      if (path === 'scale') n.setScale(v);
    }
  }
  const faces = [];
  const bones = new Map();
  const images = new Map();
  let id = 0;
  for (const node of (root.getDefaultScene() ?? root.listScenes()[0]).listChildren()) node.traverse(visit);
  function visit(node) {
    const mesh = node.getMesh();
    if (!mesh) return;
    const skin = node.getSkin();
    const world = node.getWorldMatrix();
    const names = skin?.listJoints().map((j) => j.getName());
    skin?.listJoints().forEach((j) => bones.set(j.getName(), j.getWorldTranslation()));
    const joints = skin?.listJoints().map((j, i) => matmul(j.getWorldMatrix(), skin.getInverseBindMatrices().getElement(i, [])));
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const pos = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      const col = prim.getAttribute('COLOR_0');
      const J = prim.getAttribute('JOINTS_0');
      const W = prim.getAttribute('WEIGHTS_0');
      const idx = prim.getIndices();
      const mat = prim.getMaterial();
      const base = mat?.getBaseColorFactor() ?? [0.6, 0.6, 0.6, 1];
      const tex = mat?.getBaseColorTexture();
      if (tex && !images.has(tex)) images.set(tex, decode(tex));
      const img = tex && images.get(tex);
      const pts = [];
      for (let i = 0; i < pos.getCount(); i++) {
        const v = pos.getElement(i, []);
        if (joints && J && W) {
          const j = J.getElement(i, []);
          const w = W.getElement(i, []);
          const sum = w.reduce((a, b) => a + b, 0) || 1;
          const o = [0, 0, 0];
          for (let k = 0; k < 4; k++) if (w[k]) mul(joints[j[k]], v).forEach((x, n) => (o[n] += (x * w[k]) / sum));
          pts.push(o);
        } else pts.push(mul(world, v));
      }
      const strongest = (t) => {
        const sum = new Map();
        for (const k of t) {
          const w = W.getElement(k, []);
          J.getElement(k, []).forEach((j, n) => sum.set(j, (sum.get(j) ?? 0) + w[n]));
        }
        return names[[...sum].sort((a, b) => b[1] - a[1])[0][0]];
      };
      const count = idx ? idx.getCount() : pos.getCount();
      for (let f = 0; f + 2 < count; f += 3) {
        const t = [0, 1, 2].map((k) => (idx ? idx.getScalar(f + k) : f + k));
        const c = base.slice(0, 3);
        if (img && uv) {
          const q = [0, 0];
          for (const k of t) uv.getElement(k, []).forEach((x, n) => (q[n] += x / 3));
          const px = Math.min(img.width - 1, Math.floor((((q[0] % 1) + 1) % 1) * img.width));
          const py = Math.min(img.height - 1, Math.floor((((q[1] % 1) + 1) % 1) * img.height));
          for (let n = 0; n < 3; n++) c[n] *= srgb(img.data[(py * img.width + px) * 4 + n] / 255);
        }
        if (col) for (let n = 0; n < 3; n++) c[n] *= t.reduce((a, k) => a + col.getElement(k, [])[n] / 3, 0);
        faces.push({ p: t.map((k) => pts[k]), c, mesh: node.getName(), mat: mat?.getName() ?? '', prim: id, bone: names && J && W ? strongest(t) : '' });
      }
      id++;
    }
  }
  for (const [bone, p] of bones) faces.push({ p: [p, p, p], c: [0, 0, 0], mesh: 'joint', mat: '', prim: -1, bone });
  return faces;
}

export function bounds(faces) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const f of faces)
    for (const p of f.mesh === 'joint' ? [] : f.p)
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], p[k]);
        max[k] = Math.max(max[k], p[k]);
      }
  return { min, max };
}

export const map = (faces, fn) => faces.map((f) => ({ ...f, p: f.p.map(fn) }));

/** Rotates by degrees about x, then y, then z. */
export function rotate(faces, [rx, ry, rz]) {
  const [a, b, c] = [rx, ry, rz].map((d) => (d * Math.PI) / 180);
  return map(faces, ([x, y, z]) => {
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    return [x, y, z];
  });
}

/** Tags every face with its connected piece: `piece` = { min, max, n }. */
export function pieces(faces) {
  const key = (p) => p.map((v) => Math.round(v * 2000)).join();
  const parent = new Map();
  const find = (k) => {
    while (parent.get(k) !== k) {
      parent.set(k, parent.get(parent.get(k)));
      k = parent.get(k);
    }
    return k;
  };
  for (const f of faces) {
    const k = f.p.map(key);
    k.forEach((x) => parent.has(x) || parent.set(x, x));
    parent.set(find(k[1]), find(k[0]));
    parent.set(find(k[2]), find(k[0]));
  }
  const groups = new Map();
  for (const f of faces) {
    const r = find(key(f.p[0]));
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(f);
  }
  for (const g of groups.values()) {
    const piece = { ...bounds(g), n: g.length };
    g.forEach((f) => (f.piece = piece));
  }
  return [...groups.values()];
}

/** Splits faces along the plane axis = at; returns [below, above]. */
export function cut(faces, axis, at) {
  const lo = [];
  const hi = [];
  for (const f of faces) {
    const d = f.p.map((p) => p[axis] - at);
    if (d.every((v) => v <= 1e-6)) lo.push(f);
    else if (d.every((v) => v >= -1e-6)) hi.push(f);
    else
      for (const [side, out] of [
        [-1, lo],
        [1, hi],
      ]) {
        const poly = [];
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3;
          if (d[i] * side >= 0) poly.push(f.p[i]);
          if (d[i] * d[j] < 0) {
            const t = d[i] / (d[i] - d[j]);
            poly.push(f.p[i].map((v, n) => v + (f.p[j][n] - v) * t));
          }
        }
        for (let i = 1; i + 1 < poly.length; i++) out.push({ ...f, p: [poly[0], poly[i], poly[i + 1]] });
      }
  }
  return [lo, hi];
}

export function box(color, [w, h, d], [x, y, z], tint = 'fixed') {
  const c = hexColor(color);
  const v = (i) => [x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2];
  return [
    [1, 3, 7, 1, 7, 5],
    [0, 4, 6, 0, 6, 2],
    [2, 6, 7, 2, 7, 3],
    [0, 1, 5, 0, 5, 4],
    [4, 5, 7, 4, 7, 6],
    [0, 2, 3, 0, 3, 1],
  ].flatMap((q) => [q.slice(0, 3), q.slice(3)].map((t) => ({ p: t.map(v), c, tint, mesh: 'box', mat: '' })));
}

/** Cylinder standing on (x, y, z). */
export function cylinder(color, r, h, [x, y, z], tint = 'fixed', seg = 14) {
  const c = hexColor(color);
  const out = [];
  const at = (i, yy) => [x + Math.cos((i / seg) * Math.PI * 2) * r, yy, z - Math.sin((i / seg) * Math.PI * 2) * r];
  for (let i = 0; i < seg; i++) {
    const [a, b, d, e] = [at(i, y), at(i + 1, y), at(i + 1, y + h), at(i, y + h)];
    for (const p of [
      [a, b, d],
      [a, d, e],
      [[x, y + h, z], e, d],
    ])
      out.push({ p, c, tint, mesh: 'cyl', mat: '' });
  }
  return out;
}
