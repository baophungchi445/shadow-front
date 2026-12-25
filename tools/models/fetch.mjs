import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { SOURCES } from './sources.mjs';

const CACHE = new URL('../../node_modules/.cache/shadow-front-models/', import.meta.url);

/** Path of a source model on disk; downloaded on first use. */
export async function source(id) {
  if (!SOURCES[id]) throw new Error(`Unknown source model ${id}`);
  mkdirSync(CACHE, { recursive: true });
  const file = new URL(`${id}.glb`, CACHE);
  if (!existsSync(file)) {
    const res = await fetch(`https://static.poly.pizza/${SOURCES[id][0]}.glb`);
    if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
    let data = Buffer.from(await res.arrayBuffer());
    if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data);
    if (data.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${id}: not a GLB file`);
    writeFileSync(file, data);
  }
  if (!readFileSync(file).length) throw new Error(`${id}: empty file`);
  return fileURLToPath(file);
}
