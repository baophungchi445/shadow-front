/** node tools/models/inspect.mjs [id…]: size, materials and largest pieces of the source models. */
import { SOURCES } from './sources.mjs';
import { source } from './fetch.mjs';
import { bounds, pieces, readFaces } from './lib.mjs';

const hex = (c) => c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
const r = (v) => v.map((x) => +x.toFixed(2)).join(' ');
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SOURCES)) {
  try {
    const f = await readFaces(await source(id));
    const b = bounds(f);
    const mats = new Map();
    f.forEach((x) => mats.set(`${x.mesh}/${x.mat}:${hex(x.c)}`, (mats.get(`${x.mesh}/${x.mat}:${hex(x.c)}`) ?? 0) + 1));
    const p = pieces(f);
    console.log(`${id} ${SOURCES[id][1]} tris ${f.length} | ${r(b.min)} .. ${r(b.max)} | pieces ${p.length}`);
    console.log('   ', [...mats].sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k, n]) => `${k}×${n}`).join(' '));
  } catch (e) {
    console.log(id, 'ERROR', e.message);
  }
}
