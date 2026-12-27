import * as THREE from 'three';

/**
 * Fog of war for every lit material (v0.19 prototype): a per-tile texture (0 = never seen, 1 = seen at some time)
 * is sampled at the fragment's world position with linear filtering, so the edge is soft. Unexplored ground is near
 * black; explored ground stays bright for good (enemies out of sight are hidden by the renderers).
 */
export class FogOfWarLayer {
  readonly texture: THREE.DataTexture;
  readonly uniforms: {
    uFowTex: { value: THREE.DataTexture };
    uFowOn: { value: number };
    uMapSize: { value: THREE.Vector2 };
  };
  private readonly data: Uint8Array;
  /** Unrounded values, so tiles fade in and out instead of popping. */
  private readonly level: Float32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8Array(width * height);
    this.level = new Float32Array(width * height);
    this.texture = new THREE.DataTexture(this.data, width, height, THREE.RedFormat, THREE.UnsignedByteType);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    this.uniforms = {
      uFowTex: { value: this.texture },
      uFowOn: { value: 0 },
      uMapSize: { value: new THREE.Vector2(width, height) },
    };
  }

  set enabled(on: boolean) {
    this.uniforms.uFowOn.value = on ? 1 : 0;
  }

  get enabled(): boolean {
    return this.uniforms.uFowOn.value > 0.5;
  }

  /** `k` = share of the way to the new state covered by this call (1 = at once). */
  update(visible: Uint8Array | undefined, explored: Uint8Array | undefined, k = 1): void {
    if (!visible || !explored) return;
    const d = this.data;
    const l = this.level;
    for (let i = 0; i < d.length; i++) {
      l[i] += ((visible[i] || explored[i] ? 255 : 0) - l[i]) * k;
      d[i] = Math.round(l[i]);
    }
    this.texture.needsUpdate = true;
  }

  /** Adds the fog to a built-in lit / basic material. `extra` lets callers chain their own patch. */
  patch(material: THREE.Material, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void): void {
    const u = this.uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
#ifdef USE_INSTANCING
  vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWPos;
uniform sampler2D uFowTex;
uniform float uFowOn;
uniform vec2 uMapSize;`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
  // Unexplored ground is plain black: skip the lighting. Vision fades out at the map border instead of being cut.
  float fowV = texture2D(uFowTex, vWPos.xz / uMapSize).r;
  vec2 border = min(vWPos.xz, uMapSize - vWPos.xz);
  fowV *= smoothstep(0.0, 0.6, min(border.x, border.y));
  if (uFowOn > 0.5 && fowV < 0.004) {
    gl_FragColor = vec4(0.012, 0.014, 0.018, 1.0);
    return;
  }`,
        )
        .replace(
          '#include <fog_fragment>',
          `if (uFowOn > 0.5) {
  float v = fowV;
  vec3 c = gl_FragColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 dim = mix(vec3(l), c, 0.35) * 0.42;
  vec3 r = mix(vec3(0.012, 0.014, 0.018), dim, smoothstep(0.0, 0.47, v));
  gl_FragColor.rgb = mix(r, c, smoothstep(0.5, 0.95, v));
}
#include <fog_fragment>`,
        );
      extra?.(shader);
    };
    // Different patches must not share a cached program.
    const key = extra ? `fow+${extra.toString().length}` : 'fow';
    material.customProgramCacheKey = () => key;
  }
}
