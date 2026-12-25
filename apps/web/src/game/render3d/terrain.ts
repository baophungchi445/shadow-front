import * as THREE from 'three';
import type { MapDef, TileKind } from '@shadow-front/shared-types';
import type { FogOfWarLayer } from './fow';
import { propGeometry } from './models';

/** Height of a hill plateau above the plain (tiles). */
export const HILL_H = 0.6;
/** Depth of the sea bed below the plain. */
const WATER_DEPTH = 0.55;
/** Water surface height. */
export const WATER_Y = -0.12;
/** Vertices per tile edge. */
const RES = 3;

const GROUND: Record<TileKind, number> = {
  sand: 0xbfab86,
  grass: 0x64783f,
  road: 0x4e4c47,
  concrete: 0x86867f,
  rock: 0x7b6a52,
  water: 0x6c6a52,
  urban: 0x5d5d5a,
  ore: 0x8a7048,
  snow: 0xe6ecf0,
  forest: 0x3d5627,
  hill: 0x8b7a52,
};

/** Deterministic hash noise in [0, 1). */
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number): number {
  return valueNoise(x, y) * 0.55 + valueNoise(x * 2.1, y * 2.1) * 0.3 + valueNoise(x * 4.3, y * 4.3) * 0.15;
}

/** Quadratic B-spline weight at distance d (support 1.5, the weights of a row of tiles add up to 1). */
function spline(d: number): number {
  const a = Math.abs(d);
  return a < 0.5 ? 0.75 - a * a : a < 1.5 ? 0.5 * (1.5 - a) * (1.5 - a) : 0;
}

/** Size (tiles) of the map areas scenery is grouped in. */
const AREA = 12;

const CITY = ['city0', 'city1', 'city2', 'city3', 'city4'];

/** Lambert materials get no light from the sky environment: brightened to match the others. */
const AMBIENT = new THREE.Color(1.2, 1.2, 1.22);

export class Terrain {
  readonly group = new THREE.Group();
  private mesh!: THREE.Mesh;
  private decor: THREE.InstancedMesh[] = [];
  private water!: THREE.Mesh;
  private waterUniforms = { uTime: { value: 0 }, uShore: { value: null as THREE.DataTexture | null } };

  constructor(
    private map: MapDef,
    private readonly fow: FogOfWarLayer,
    private readonly snowy: boolean,
  ) {
    this.build();
  }

  private tile(tx: number, ty: number): TileKind {
    const m = this.map;
    const x = Math.min(m.width - 1, Math.max(0, tx));
    const y = Math.min(m.height - 1, Math.max(0, ty));
    return m.tiles[y * m.width + x];
  }

  /**
   * Smooth mask of a tile kind: quadratic B-spline over the 3×3 tiles around the point, so diagonal coasts and hills
   * come out as soft curves instead of a saw-tooth.
   */
  private mask(x: number, y: number, test: (k: TileKind) => boolean): number {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let sum = 0;
    for (let j = -1; j <= 1; j++) {
      const wy = spline(y - cy - j - 0.5);
      for (let i = -1; i <= 1; i++) if (test(this.tile(cx + i, cy + j))) sum += wy * spline(x - cx - i - 0.5);
    }
    return sum;
  }

  /** 0 on land .. 1 in deep water; stays 0 on one-tile bridges and causeways. */
  private depth(x: number, y: number): number {
    return THREE.MathUtils.smoothstep(this.mask(x, y, (k) => k === 'water'), 0.3, 0.9);
  }

  /** Ground height for units (no surface noise). */
  heightAt(x: number, y: number): number {
    const hill = this.mask(x, y, (k) => k === 'hill');
    return hill * hill * (3 - 2 * hill) * HILL_H - this.depth(x, y) * WATER_DEPTH;
  }

  isWater(x: number, y: number): boolean {
    return this.tile(Math.floor(x), Math.floor(y)) === 'water';
  }

  /** Rebuilds after the map changed (destroyed forest / city tiles). */
  refresh(map: MapDef): void {
    this.map = map;
    this.mesh.geometry.dispose();
    this.mesh.geometry = this.groundGeometry();
    for (const d of this.decor) {
      this.group.remove(d);
      d.dispose();
    }
    this.decor = this.buildDecor();
    this.decor.forEach((d) => this.group.add(d));
  }

  update(time: number): void {
    this.waterUniforms.uTime.value = time;
  }

  private build(): void {
    // Lambert: the ground fills the screen, and physically based shading costs ~40 % more on integrated GPUs.
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, color: AMBIENT });
    const detail = { uDetail: { value: detailTexture() } };
    this.fow.patch(mat, (shader) => {
      Object.assign(shader.uniforms, detail);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;\nvec2 groundSlope;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  // Grain (r = height, g / b = its slope) at two scales; the second one is turned so the tiling does not show.
  vec3 d1 = texture2D(uDetail, vWPos.xz * 0.45).rgb;
  vec3 d2 = texture2D(uDetail, mat2(0.8, 0.6, -0.6, 0.8) * vWPos.xz * 0.11).rgb;
  diffuseColor.rgb *= (0.62 + 0.76 * d1.r) * (0.8 + 0.4 * d2.r);
  groundSlope = (d1.gb - 0.5) * 1.5 + (d2.gb - 0.5) * 0.5;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
  normal = normalize(normal - (viewMatrix * vec4(groundSlope.x, 0.0, groundSlope.y, 0.0)).xyz);`,
        );
    });
    this.mesh = new THREE.Mesh(this.groundGeometry(), mat);
    this.mesh.receiveShadow = true;
    // After everything that stands on it: covered ground is not shaded.
    this.mesh.renderOrder = 0.5;
    this.group.add(this.mesh);

    // Land outside the map (a frame of four strips), so the camera never shows the void at the edges.
    const skirtMat = new THREE.MeshStandardMaterial({ color: this.snowy ? 0x9aa3a8 : 0x4a4535, roughness: 1 });
    this.fow.patch(skirtMat);
    const { width: MW, height: MH } = this.map;
    const B = 80;
    for (const [x, z, w, d] of [
      [MW / 2, -B / 2, MW + 2 * B, B],
      [MW / 2, MH + B / 2, MW + 2 * B, B],
      [-B / 2, MH / 2, B, MH],
      [MW + B / 2, MH / 2, B, MH],
    ]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), skirtMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(x, -0.03, z);
      strip.receiveShadow = true;
      this.group.add(strip);
    }

    if (this.map.tiles.includes('water')) this.buildWater();
    this.decor = this.buildDecor();
    this.decor.forEach((d) => this.group.add(d));
  }

  private groundGeometry(): THREE.BufferGeometry {
    const { width: W, height: H } = this.map;
    const nx = W * RES + 1;
    const ny = H * RES + 1;
    const pos = new Float32Array(nx * ny * 3);
    const col = new Float32Array(nx * ny * 3);
    const c = new THREE.Color();
    const acc = new THREE.Color();
    const kinds = Object.keys(GROUND) as TileKind[];
    const share = new Map<TileKind, number>();
    const palette = new Map(kinds.map((k) => [k, new THREE.Color(GROUND[k])]));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = i / RES;
        const y = j / RES;
        const k = j * nx + i;
        const n = fbm(x * 0.35, y * 0.35);
        const land = 1 - this.mask(x, y, (t) => t === 'water');
        let h = this.heightAt(x, y) + (n - 0.5) * 0.12 * land;
        // Rock tiles are rough little outcrops.
        h += this.mask(x, y, (t) => t === 'rock') * (0.1 + hash(i, j) * 0.18);
        pos[k * 3] = x;
        pos[k * 3 + 1] = h;
        pos[k * 3 + 2] = y;
        // Colour: weighted blend of the ground types around, sharpened per type so roads stay crisp and unbroken.
        const cx = Math.floor(x);
        const cy = Math.floor(y);
        share.clear();
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const t = this.tile(cx + dx, cy + dy);
            const w = spline(x - cx - dx - 0.5) * spline(y - cy - dy - 0.5);
            share.set(t, (share.get(t) ?? 0) + w);
          }
        acc.setRGB(0, 0, 0);
        let wsum = 0;
        for (const [t, w0] of share) {
          const w = w0 * w0 * w0 * (t === 'road' || t === 'concrete' ? 2 : 1);
          const p = palette.get(t)!;
          acc.r += p.r * w;
          acc.g += p.g * w;
          acc.b += p.b * w;
          wsum += w;
        }
        c.setRGB(acc.r / wsum, acc.g / wsum, acc.b / wsum);
        // Large-scale variation (patches of dry / lush ground) and fine grain.
        const v = 0.82 + n * 0.32 + (hash(i * 3.1, j * 1.7) - 0.5) * 0.06;
        c.multiplyScalar(v);
        // Darker, damp ground near water.
        const wet = this.mask(x, y, (t) => t === 'water');
        if (wet > 0 && wet < 1) c.multiplyScalar(1 - wet * 0.35);
        col[k * 3] = c.r;
        col[k * 3 + 1] = c.g;
        col[k * 3 + 2] = c.b;
      }
    const idx: number[] = [];
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i;
        idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  private buildWater(): void {
    const { width: W, height: H } = this.map;
    // Shore texture: 1 near land, fading to 0 in open water (foam + shallow colour).
    const S = 4;
    const data = new Uint8Array(W * S * H * S);
    for (let j = 0; j < H * S; j++)
      for (let i = 0; i < W * S; i++) {
        const x = (i + 0.5) / S;
        const y = (j + 0.5) / S;
        let d = 9;
        const tx = Math.floor(x);
        const ty = Math.floor(y);
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            if (this.tile(tx + dx, ty + dy) === 'water') continue;
            const cx = Math.max(tx + dx, Math.min(x, tx + dx + 1));
            const cy = Math.max(ty + dy, Math.min(y, ty + dy + 1));
            d = Math.min(d, Math.hypot(x - cx, y - cy));
          }
        data[j * W * S + i] = Math.round(255 * Math.max(0, 1 - d / 2));
      }
    const shore = new THREE.DataTexture(data, W * S, H * S, THREE.RedFormat, THREE.UnsignedByteType);
    shore.magFilter = THREE.LinearFilter;
    shore.minFilter = THREE.LinearFilter;
    shore.needsUpdate = true;
    this.waterUniforms.uShore.value = shore;

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
    });
    const u = this.waterUniforms;
    const size = { uWaterSize: { value: new THREE.Vector2(W, H) } };
    this.fow.patch(mat, (shader) => {
      Object.assign(shader.uniforms, u, size);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform sampler2D uShore;
uniform vec2 uWaterSize;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  float shoreV = texture2D(uShore, vWPos.xz / uWaterSize).r;
  vec3 deep = vec3(0.012, 0.06, 0.1);
  vec3 shallow = vec3(0.06, 0.2, 0.2);
  diffuseColor.rgb = mix(deep, shallow, smoothstep(0.3, 1.0, shoreV));
  // Thin, broken foam line right at the shore.
  float foamN = sin(vWPos.x * 9.0 + uTime * 1.7) * sin(vWPos.z * 8.3 - uTime * 1.3);
  float lap = sin(uTime * 1.6 - shoreV * 14.0) * 0.5 + 0.5;
  float band = smoothstep(0.9, 0.985, shoreV + foamN * 0.02 + lap * 0.025) * (0.4 + 0.6 * foamN * foamN);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.76, 0.76), band * 0.55);
  diffuseColor.a = mix(0.9, 0.55, smoothstep(0.6, 1.0, shoreV));`,
        )
        // Soft sun glints instead of large white patches.
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular *= 0.25;')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
  {
    vec2 p = vWPos.xz;
    float t = uTime;
    vec2 g = vec2(0.0);
    g += vec2(cos(p.x * 1.7 + t * 1.3), cos(p.y * 1.9 + t * 1.1)) * 0.10;
    g += vec2(cos(p.x * 4.1 - p.y * 2.3 + t * 2.1), cos(p.y * 3.7 + p.x * 1.9 + t * 1.7)) * 0.06;
    g += vec2(cos(p.x * 9.3 + p.y * 5.1 - t * 3.0), cos(p.y * 8.7 - p.x * 4.4 + t * 2.6)) * 0.03;
    normal = normalize(normal + (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz);
  }`,
        );
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.02, H + 0.02, 1, 1), mat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(W / 2, WATER_Y, H / 2);
    this.water.receiveShadow = true;
    this.water.renderOrder = 1;
    this.group.add(this.water);
  }

  private buildDecor(): THREE.InstancedMesh[] {
    const out: THREE.InstancedMesh[] = [];
    const { width: W, height: H } = this.map;
    const trees: THREE.Matrix4[] = [];
    const treeCol: THREE.Color[] = [];
    const rocks: THREE.Matrix4[] = [];
    const blocks: THREE.Matrix4[][] = CITY.map(() => []);
    const blockCol: THREE.Color[][] = CITY.map(() => []);
    const crystals: THREE.Matrix4[] = [];
    const tufts: THREE.Matrix4[] = [];
    const tuftCol: THREE.Color[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const put = (list: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, rx = 0) => {
      q.setFromEuler(e.set(rx, ry, 0));
      list.push(m.clone().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    };
    for (let ty = 0; ty < H; ty++)
      for (let tx = 0; tx < W; tx++) {
        const t = this.tile(tx, ty);
        const r = (k: number) => hash(tx * 13.7 + k * 3.3, ty * 7.9 + k * 1.1);
        if (t === 'grass' || t === 'forest' || t === 'hill' || (t === 'sand' && r(20) < 0.3)) {
          const n = t === 'sand' ? 1 : 3;
          for (let i = 0; i < n; i++) {
            const x = tx + r(i + 21);
            const y = ty + r(i + 25);
            const s = 0.7 + r(i + 29) * 0.6;
            put(tufts, x, this.heightAt(x, y), y, s, s, s, r(i + 33) * 6.28);
            tuftCol.push(new THREE.Color(t === 'grass' || t === 'forest' ? 0x7d9448 : 0xa3935a).multiplyScalar(0.7 + r(i + 37) * 0.6));
          }
        } else if (t === 'sand' || t === 'snow') {
          if (r(40) < 0.15) {
            const s = 0.02 + r(41) * 0.045;
            const x = tx + r(42);
            const y = ty + r(43);
            put(rocks, x, this.heightAt(x, y) - s * 0.2, y, s * 1.6, s * 1.4, s * 1.3, r(44) * 6.28);
          }
        }
        if (t === 'forest') {
          const n = 3 + Math.floor(r(0) * 2);
          for (let i = 0; i < n; i++) {
            const x = tx + 0.15 + r(i + 1) * 0.7;
            const y = ty + 0.15 + r(i + 7) * 0.7;
            const s = 0.75 + r(i + 3) * 0.55;
            put(trees, x, this.heightAt(x, y), y, s, s * (0.9 + r(i + 4) * 0.4), s, r(i + 5) * 6.28);
            const c = new THREE.Color().setHSL(0.24 + r(i + 6) * 0.06, 0.35 + r(i + 2) * 0.2, 0.75 + r(i + 8) * 0.25);
            if (this.snowy) c.lerp(new THREE.Color(1.6, 1.65, 1.7), 0.45);
            treeCol.push(c);
          }
        } else if (t === 'rock') {
          for (let i = 0; i < 2; i++) {
            const x = tx + 0.2 + r(i) * 0.6;
            const y = ty + 0.2 + r(i + 4) * 0.6;
            const s = 0.25 + r(i + 2) * 0.3;
            put(rocks, x, this.heightAt(x, y) - 0.03, y, s * 1.2, s, s, r(i + 9) * 6.28);
          }
        } else if (t === 'urban') {
          const x = tx + 0.5;
          const y = ty + 0.5;
          const h = 0.65 + r(1) * r(2) * 1.6;
          // Towers for the tall plots, apartment blocks for the others.
          const kind = h > 1.25 ? 3 + Math.floor(r(3) * 2) : Math.floor(r(3) * 3);
          put(blocks[kind], x, this.heightAt(x, y) - 0.02, y, 0.86, h, 0.86, (Math.floor(r(7) * 4) * Math.PI) / 2);
          const g = 0.75 + r(4) * 0.4;
          blockCol[kind].push(new THREE.Color(g, g * (0.94 + r(5) * 0.08), g * (0.88 + r(6) * 0.12)));
        } else if (t === 'ore') {
          const n = 2 + Math.floor(r(0) * 2);
          for (let i = 0; i < n; i++) {
            const x = tx + 0.15 + r(i + 1) * 0.7;
            const y = ty + 0.15 + r(i + 7) * 0.7;
            const s = 0.16 + r(i + 3) * 0.2;
            put(crystals, x, this.heightAt(x, y) - 0.02, y, s, s * 1.2, s, r(i) * 6.28, (r(i + 2) - 0.5) * 0.4);
          }
        }
      }

    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], cols?: THREE.Color[], shadow = true) => {
      if (!list.length) return;
      // One mesh per map area, so what is off screen (or outside the shadow map) costs nothing.
      const areas = new Map<number, number[]>();
      list.forEach((mm, i) => {
        const key = Math.floor(mm.elements[12] / AREA) * 1000 + Math.floor(mm.elements[14] / AREA);
        const area = areas.get(key);
        if (area) area.push(i);
        else areas.set(key, [i]);
      });
      for (const ids of areas.values()) {
        const im = new THREE.InstancedMesh(geo, mat, ids.length);
        ids.forEach((id, i) => {
          im.setMatrixAt(i, list[id]);
          if (cols) im.setColorAt(i, cols[id]);
        });
        im.castShadow = shadow;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        out.push(im);
      }
    };
    const lit = (o: THREE.MeshStandardMaterialParameters) => {
      const mat = new THREE.MeshStandardMaterial(o);
      this.fow.patch(mat);
      return mat;
    };
    const matte = (o: THREE.MeshLambertMaterialParameters) => {
      const mat = new THREE.MeshLambertMaterial(o);
      this.fow.patch(mat);
      return mat;
    };
    mk(propGeometry('pine'), matte({ vertexColors: true, color: AMBIENT, flatShading: true }), trees, treeCol);
    if (!this.snowy) mk(tuftGeometry(), matte({ color: AMBIENT }), tufts, tuftCol, false);
    mk(propGeometry('rock'), lit({ color: this.snowy ? 0xb5b8b8 : 0x857860, roughness: 0.95, flatShading: true }), rocks);
    const city = lit({ vertexColors: true, roughness: 0.8, flatShading: true });
    CITY.forEach((name, i) => mk(propGeometry(name), city, blocks[i], blockCol[i]));
    mk(
      propGeometry('crystal'),
      lit({ vertexColors: true, emissive: 0x6a430c, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.3, flatShading: true }),
      crystals,
    );
    return out;
  }
}

/** Tuft of grass: five leaning blades. Normals point up so it is lit like the ground it stands on. */
function tuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (i % 2) * 0.5;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const lean = 0.05 + (i % 3) * 0.015;
    const p = [c * 0.01 - s * 0.014, 0, s * 0.01 + c * 0.014];
    const q = [c * 0.01 + s * 0.014, 0, s * 0.01 - c * 0.014];
    const top = [c * lean, 0.08 + (i % 2) * 0.03, s * lean];
    // Both windings instead of a double-sided material, which would flip the normals of back faces.
    pos.push(...p, ...q, ...top, ...q, ...p, ...top);
    for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Tiling grain for the ground: r = height, g / b = slope. */
function detailTexture(): THREE.Texture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  // Tileable value noise: lattice coordinates wrap at each octave's period.
  const per = (x: number, y: number, p: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const h = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p);
    const a = h(xi, yi);
    const b = h(xi + 1, yi);
    const c = h(xi, yi + 1);
    const d = h(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const height = new Float32Array(S * S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const u = i / S;
      const v = j / S;
      height[j * S + i] = per(u * 8, v * 8, 8) * 0.2 + per(u * 24, v * 24, 24) * 0.3 + per(u * 64, v * 64, 64) * 0.3 + per(u * 128, v * 128, 128) * 0.2;
    }
  const at = (i: number, j: number) => height[((j + S) % S) * S + ((i + S) % S)];
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const k = (j * S + i) * 4;
      img.data[k] = 255 * at(i, j);
      img.data[k + 1] = 255 * (0.5 + (at(i + 1, j) - at(i - 1, j)));
      img.data[k + 2] = 255 * (0.5 + (at(i, j + 1) - at(i, j - 1)));
      img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
