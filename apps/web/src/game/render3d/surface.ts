import * as THREE from 'three';

/**
 * Armour surface of every unit and building: a texture made in code (panel joints, rivets, scratches, streaks of dirt),
 * laid over the model from three sides in its own space, so models need no texture coordinates.
 */
const S = 512;
let cached: THREE.DataTexture | null = null;

/** Small repeatable random generator (0..1). */
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Repeating texture from height + tone maps: r = tone, g / b = slope of the height, a = shine. */
function pack(tone: Float32Array, height: Float32Array, shine: Float32Array, strength: number): THREE.DataTexture {
  const data = new Uint8Array(S * S * 4);
  const at = (x: number, y: number) => height[((y + S) % S) * S + ((x + S) % S)];
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      data[i * 4] = clamp(tone[i]);
      data[i * 4 + 1] = clamp(0.5 + (at(x + 1, y) - at(x - 1, y)) * strength);
      data[i * 4 + 2] = clamp(0.5 + (at(x, y + 1) - at(x, y - 1)) * strength);
      data[i * 4 + 3] = clamp(shine[i]);
    }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function armourTexture(): THREE.DataTexture {
  if (cached) return cached;
  const rnd = random(4711);
  const tone = new Float32Array(S * S).fill(0.72);
  const height = new Float32Array(S * S).fill(1);
  const shine = new Float32Array(S * S).fill(0.5);
  const each = (x0: number, y0: number, x1: number, y1: number, f: (i: number, x: number, y: number) => void) => {
    for (let y = Math.floor(y0); y < y1; y++)
      for (let x = Math.floor(x0); x < x1; x++) f((((y % S) + S) % S) * S + (((x % S) + S) % S), x, y);
  };
  const rivet = (cx: number, cy: number) =>
    each(cx - 4, cy - 4, cx + 5, cy + 5, (i, x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d < 3.4) {
        height[i] = 1 + 0.5 * (1 - d / 3.4);
        tone[i] *= 1.18;
      } else if (d < 4.6) tone[i] *= 0.72;
    });
  // Plates: the square is cut in two again and again.
  const plate = (x: number, y: number, w: number, h: number, depth: number) => {
    if (depth < 3 || ((w > 150 || h > 150) && depth < 7)) {
      const k = 0.35 + rnd() * 0.3;
      if (w > h) {
        const c = Math.round(w * k);
        plate(x, y, c, h, depth + 1);
        plate(x + c, y, w - c, h, depth + 1);
      } else {
        const c = Math.round(h * k);
        plate(x, y, w, c, depth + 1);
        plate(x, y + c, w, h - c, depth + 1);
      }
      return;
    }
    const k = 0.84 + rnd() * 0.3;
    const g = 0.4 + rnd() * 0.25;
    each(x, y, x + w, y + h, (i, px, py) => {
      const e = Math.min(px - x, py - y, x + w - 1 - px, y + h - 1 - py);
      tone[i] *= k * (e < 3 ? 0.42 : e < 6 ? 1.22 : 1);
      height[i] = e < 3 ? 0.2 : e < 5 ? 0.8 : 1;
      shine[i] = g;
    });
    if (rnd() < 0.7) {
      for (let px = x + 13; px < x + w - 8; px += 24) for (const py of [y + 12, y + h - 13]) rivet(px, py);
    } else {
      // Cooling slits.
      const n = Math.min(6, Math.floor(h / 16));
      for (let q = 0; q < n; q++)
        each(x + w * 0.25, y + 14 + q * 11, x + w * 0.75, y + 19 + q * 11, (i) => ((tone[i] *= 0.4), (height[i] = 0.3)));
    }
  };
  plate(0, 0, S, S, 0);
  // Dirt streaks, chipped paint and grain.
  for (let n = 0; n < 150; n++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const len = 30 + rnd() * 120;
    const w = 2 + rnd() * 7;
    const dark = 0.12 + rnd() * 0.25;
    each(x - w, y, x + w, y + len, (i, px, py) => (tone[i] *= 1 - dark * (1 - Math.abs(px - x) / w) * (1 - (py - y) / len)));
  }
  for (let n = 0; n < 260; n++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 1 + rnd() * 3.5;
    const light = rnd() < 0.55;
    each(x - r, y - r, x + r, y + r, (i, px, py) => {
      if (Math.hypot(px - x, (py - y) * 1.6) > r * (0.6 + rnd() * 0.4)) return;
      tone[i] *= light ? 1.35 : 0.6;
      shine[i] = light ? 0.75 : 0.25;
    });
  }
  for (let i = 0; i < tone.length; i++) tone[i] *= 0.93 + rnd() * 0.14;
  cached = pack(tone, height, shine, 0.5);
  return cached;
}

/** Adds the armour surface to a lit standard material. */
export function armour(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.uArmour = { value: armourTexture() };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec3 vAxX;\nvarying vec3 vAxY;\nvarying vec3 vAxZ;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vObj = position;
  vObjN = normal;
#ifdef USE_INSTANCING
  mat3 toView = mat3(viewMatrix * modelMatrix) * mat3(instanceMatrix);
#else
  mat3 toView = mat3(viewMatrix * modelMatrix);
#endif
  vAxX = toView[0];
  vAxY = toView[1];
  vAxZ = toView[2];`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uArmour;\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec3 vAxX;\nvarying vec3 vAxY;\nvarying vec3 vAxZ;\nvec3 armourBump;\nfloat armourShine;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
  {
    // The side the surface faces most decides the projection (hard edges hide the switch).
    vec3 a = abs(vObjN);
    vec3 q = vObj * 0.95;
    vec4 t;
    if (a.y > a.x && a.y > a.z) { t = texture2D(uArmour, q.xz); armourBump = vec3(t.g - 0.5, 0.0, t.b - 0.5); }
    else if (a.x > a.z) { t = texture2D(uArmour, vec2(q.z, -q.y)); armourBump = vec3(0.0, 0.5 - t.b, t.g - 0.5); }
    else { t = texture2D(uArmour, vec2(q.x, -q.y)); armourBump = vec3(t.g - 0.5, 0.5 - t.b, 0.0); }
    armourShine = t.a;
    // Dirt gathers near the ground.
    float low = 1.0 - smoothstep(0.02, 0.3, vObj.y);
    diffuseColor.rgb *= t.r * 1.42;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.066, 0.045), low * 0.35);
  }`,
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + (0.5 - armourShine) * 0.6, 0.12, 1.0);')
    .replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n  normal = normalize(normal - (vAxX * armourBump.x + vAxY * armourBump.y + vAxZ * armourBump.z) * 1.7);',
    )
    // Edges catch the sky like polished armour.
    .replace(
      '#include <opaque_fragment>',
      `float rimV = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  outgoingLight += rimV * (diffuseColor.rgb * 0.6 + vec3(0.02, 0.026, 0.035));
#include <opaque_fragment>`,
    );
}
