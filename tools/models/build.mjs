/**
 * Builds apps/web/src/game/render3d/assets/models.glb and credits.json from the ready-made models listed in sources.mjs.
 *
 *   node tools/models/build.mjs
 *
 * Every unit / building in config.mjs is assembled from source models, turned to face +X, scaled to tiles, reduced to a
 * triangle budget and split into parts named `<pivot>|<tint>` (see render3d/models.ts for what they mean).
 */
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import { MODELS } from './config.mjs';
import { SOURCES } from './sources.mjs';
import { source } from './fetch.mjs';
import { bounds, cut, hexColor, lum, map, pieces, readFaces, rotate } from './lib.mjs';

const OUT = new URL('../../apps/web/src/game/render3d/assets/', import.meta.url);
const used = new Set();
const cache = new Map();

async function load(id, pose) {
  const key = id + JSON.stringify(pose ?? '');
  if (!cache.has(key)) cache.set(key, readFaces(await source(id), pose));
  used.add(id);
  return (await cache.get(key)).map((f) => ({ ...f }));
}

/** One source model placed in the scene of a unit / building. */
async function place(o) {
  let f = await load(o.src, o.pose);
  pieces(f);
  if (o.keep) f = f.filter(o.keep);
  if (o.turn) f = rotate(f, o.turn);
  let b = bounds(f);
  let s = [1, 1, 1];
  if (o.fit) {
    const [axis, size] = Object.entries(o.fit)[0];
    const k = 'xyz'.indexOf(axis);
    s = s.map(() => size / (b.max[k] - b.min[k]));
  }
  if (o.box) s = o.box.map((v, k) => v / (b.max[k] - b.min[k]));
  const c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
  const at = o.at ?? [0, 0, 0];
  f = map(f, (p) => p.map((v, k) => (v - c[k]) * s[k] + at[k]));
  if (o.tilt) {
    f = map(f, (p) => p.map((v, k) => v - at[k]));
    f = map(rotate(f, o.tilt), (p) => p.map((v, k) => v + at[k]));
  }
  // Piece bounds in final coordinates, for `turret` / `rotor` rules.
  if (o.turret || o.rotor || o.spin) pieces(f);
  for (const face of f) {
    if (o.color) face.c = o.color(face.c, face);
    if (o.tint) face.tint = o.tint;
    if (o.pivot) face.pivot = o.pivot;
    if (o.legs && LEGS[face.bone]) face.pivot = LEGS[face.bone];
    for (const pv of ['turret', 'rotor', 'spin']) if (o[pv]?.(face)) face.pivot = pv;
    if (o.paint !== undefined && !face.tint) paint(face, o.paint);
  }
  return f;
}

/** Bones of the walking legs → pivot of their faces. */
const LEGS = {
  'upleg.L': 'thighL',
  'leg.L': 'shinL',
  'foot.L': 'shinL',
  'toe.L': 'shinL',
  'upleg.R': 'thighR',
  'leg.R': 'shinR',
  'foot.R': 'shinR',
  'toe.R': 'shinR',
};

/** Hip and knee positions, and how far each leg section leans forward in the source pose (radians). */
function legPivots(joints) {
  const out = {};
  for (const side of ['L', 'R']) {
    const [hip, knee, foot] = ['upleg', 'leg', 'foot'].map((b) => joints.get(`${b}.${side}`));
    const lean = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
    out[`thigh${side}`] = { at: hip, rest: lean(hip, knee) };
    out[`shin${side}`] = { at: knee, rest: lean(knee, foot) };
  }
  return out;
}

/** Faces whose hue is near the vehicle's own colour take the faction paint; their shade is kept. */
function paint(face, hex) {
  const base = hexColor(hex);
  const l = lum(face.c);
  const b = lum(base);
  if (l < b * 0.4 || l > b * 2.6) return;
  const d = Math.hypot(...[0, 1, 2].map((k) => face.c[k] / l - base[k] / b));
  if (d > 0.75) return;
  const v = Math.min(1, 0.72 * (l / b));
  face.c = [v, v, v];
  face.tint = 'paint';
}

/** Indexed mesh of at most `target` triangles; plain boxes and cylinders (no detail to lose) are kept as they are. */
function reduce(faces, target) {
  const plain = faces.filter((f) => f.mesh === 'box' || f.mesh === 'cyl');
  faces = [...faces.filter((f) => !plain.includes(f)), ...plain];
  const pos = [];
  const col = [];
  const index = [];
  const seen = new Map();
  for (const f of faces)
    for (const p of f.p) {
      const key = [...p.map((v) => Math.round(v * 5000)), ...f.c.map((v) => Math.round(v * 255))].join();
      if (!seen.has(key)) {
        seen.set(key, pos.length / 3);
        pos.push(...p);
        col.push(...f.c);
      }
      index.push(seen.get(key));
    }
  const split = index.length - plain.length * 3;
  let idx = new Uint32Array(index.slice(0, split));
  const P = new Float32Array(pos);
  const C = new Float32Array(col);
  target = Math.max(8, target - plain.length);
  if (idx.length / 3 > target) {
    [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, C, 3, [0.3, 0.3, 0.3], null, Math.floor(target) * 3, 0.08, ['Prune']);
  }
  idx = new Uint32Array([...idx, ...index.slice(split)]);
  // Drop unused vertices.
  const remap = new Map();
  const outP = [];
  const outC = [];
  const outI = new Uint16Array(idx.length);
  idx.forEach((v, i) => {
    if (!remap.has(v)) {
      remap.set(v, remap.size);
      outP.push(...P.subarray(v * 3, v * 3 + 3));
      for (let k = 0; k < 3; k++) outC.push(Math.round(Math.min(1, C[v * 3 + k]) * 65535));
      outC.push(65535);
    }
    outI[i] = remap.get(v);
  });
  if (remap.size > 65535) throw new Error('too many vertices');
  return { position: new Float32Array(outP), color: new Uint16Array(outC), index: outI };
}

await MeshoptSimplifier.ready;
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('models');
const material = doc.createMaterial('vertex-colors');
const only = process.argv.slice(2);
const report = [];
for (const [name, def] of Object.entries(MODELS)) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  let faces = [];
  for (const o of def.parts) faces.push(...(Array.isArray(o) ? o : await place(o)));
  if (def.offset) faces = map(faces, (p) => p.map((v, k) => v + def.offset[k]));
  const joints = new Map(faces.filter((f) => f.mesh === 'joint').map((f) => [f.bone, f.p[0]]));
  faces = faces.filter((f) => f.mesh !== 'joint');
  const legs = joints.has('upleg.L') ? legPivots(joints) : {};
  // Nothing may stick out of the building's plot.
  if (def.clip) for (const k of [0, 2]) faces = cut(cut(faces, k, -def.clip)[1], k, def.clip)[0];
  // Team colour bands painted right around the model, between two planes.
  for (const [axis, from, to, pivot = 'hull'] of def.bands ?? []) {
    const k = 'xyz'.indexOf(axis);
    const mine = faces.filter((f) => (f.pivot ?? 'hull') === pivot && f.tint === 'paint');
    const rest = faces.filter((f) => !mine.includes(f));
    const [lo, up] = cut(mine, k, from);
    const [mid, hi] = cut(up, k, to);
    mid.forEach((f) => ((f.tint = 'team'), (f.c = f.c.map((v) => Math.min(1, v * 1.35)))));
    faces = [...rest, ...lo, ...mid, ...hi];
  }
  const groups = new Map();
  for (const f of faces) {
    const key = `${f.pivot ?? 'hull'}|${f.tint ?? 'fixed'}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(f);
  }
  const node = doc.createNode(name).setExtras({ id: name, radius: def.radius });
  scene.addChild(node);
  let tris = 0;
  for (const [key, g] of groups) {
    const pivot = key.split('|')[0];
    const origin = pivot === 'hull' ? [0, 0, 0] : (legs[pivot]?.at ?? def.pivots?.[pivot] ?? center(faces.filter((f) => f.pivot === pivot)));
    const m = reduce(map(g, (p) => p.map((v, k) => v - origin[k])), (def.tris * g.length) / faces.length);
    if (!m.index.length) continue;
    tris += m.index.length / 3;
    const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', m.position))
      .setAttribute('COLOR_0', acc('VEC4', m.color).setNormalized(true))
      .setIndices(acc('SCALAR', m.index))
      .setMaterial(material);
    node.addChild(doc.createNode(key).setExtras({ part: key, ...(legs[pivot] && { rest: legs[pivot].rest }) }).setTranslation(origin).setMesh(doc.createMesh(key).addPrimitive(prim)));
  }
  const b = bounds(faces);
  report.push(`${name}: ${tris} tris (from ${faces.length}), ${b.max.map((v, k) => (v - b.min[k]).toFixed(2)).join(' × ')}, ${[...groups.keys()].join(' ')}`);
}

/** Vertical axis through the middle of a part. */
function center(faces) {
  const b = bounds(faces);
  return [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
}

console.log(report.join('\n'));
mkdirSync(OUT, { recursive: true });
const file = fileURLToPath(new URL('models.glb', OUT));
await new NodeIO().write(file, doc);
if (!only.length) {
  const credits = [...used].map((id) => ({ id, title: SOURCES[id][1], author: SOURCES[id][2], license: SOURCES[id][3] }));
  credits.sort((a, b) => a.author.localeCompare(b.author) || a.title.localeCompare(b.title));
  writeFileSync(new URL('credits.json', OUT), JSON.stringify(credits, null, 2) + '\n');
}
console.log(`${(statSync(file).size / 1024).toFixed(0)} KB, ${used.size} source models`);
