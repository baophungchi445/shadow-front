import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { MapDef, Weather } from '@shadow-front/shared-types';

// Flat shading takes the normal from neighbouring pixels. On slivers of a triangle that is 0 / 0, and bloom spreads such
// a pixel into a big black square: those pixels use a normal facing the camera instead.
THREE.ShaderChunk.normal_fragment_begin = THREE.ShaderChunk.normal_fragment_begin.replace(
  'vec3 normal = normalize( cross( fdx, fdy ) );',
  'vec3 normal = cross( fdx, fdy );\n\tfloat flatLen = length( normal );\n\tnormal = flatLen > 0.0 ? normal / flatLen : vec3( 0.0, 0.0, 1.0 );',
);

export type Quality = 'low' | 'medium' | 'high';
export type Mood = 'temperate' | 'desert' | 'snow';
export type TimeOfDay = 'day' | 'dusk' | 'night';

export const QUALITY_SETTINGS: Record<
  Quality,
  { pixelRatio: number; superSample: number; shadows: number; ao: boolean; bloom: boolean; msaa: number; particles: number; lights: number; keepEvery: number }
> = {
  // Measured on an Intel UHD 730 (v0.19): an MSAA half-float post chain and bloom cost about half the frame rate. Low
  // draws straight to the screen (native anti-aliasing); Medium has bloom but drops it when the GPU cannot keep up.
  // `superSample`: drawn at least this much finer than the screen, which smooths what MSAA cannot (textures, glints).
  low: { pixelRatio: 1, superSample: 1, shadows: 0, ao: false, bloom: false, msaa: 0, particles: 1200, lights: 0, keepEvery: 3 },
  medium: { pixelRatio: 1.25, superSample: 1, shadows: 2048, ao: false, bloom: true, msaa: 4, particles: 3000, lights: 2, keepEvery: 2 },
  high: { pixelRatio: 2, superSample: 1.5, shadows: 4096, ao: true, bloom: true, msaa: 4, particles: 6000, lights: 8, keepEvery: 1 },
};

interface Lighting {
  sun: number;
  sunI: number;
  sky: number;
  ground: number;
  hemiI: number;
  fog: number;
  env: number;
  exposure: number;
  /** Unlit light sources (windows, beacons) brightness. */
  glow: number;
  /** Colour grade: saturation, contrast. */
  sat: number;
  contrast: number;
  sunElev: number;
}

const LIGHTING: Record<TimeOfDay, Record<Mood, Lighting>> = {
  day: {
    temperate: { sun: 0xfff1dc, sunI: 3.5, sky: 0xa4c6f2, ground: 0x6a5c44, hemiI: 1.25, fog: 0xb9c6cf, env: 0.6, exposure: 1.0, glow: 0.9, sat: 1.12, contrast: 1.1, sunElev: 48 },
    desert: { sun: 0xffeed6, sunI: 3.5, sky: 0xb4cdf0, ground: 0x7a5d3a, hemiI: 1.15, fog: 0xd9c9ac, env: 0.55, exposure: 1.0, glow: 0.9, sat: 1.18, contrast: 1.14, sunElev: 50 },
    snow: { sun: 0xf1f4ff, sunI: 2.8, sky: 0xaecbf2, ground: 0x8892a0, hemiI: 1.0, fog: 0xc8d3dd, env: 0.5, exposure: 0.95, glow: 0.9, sat: 1.15, contrast: 1.1, sunElev: 32 },
  },
  dusk: {
    temperate: { sun: 0xffa45c, sunI: 2.4, sky: 0x8f8fb8, ground: 0x4a3626, hemiI: 0.8, fog: 0x8a7a80, env: 0.38, exposure: 1.05, glow: 1.5, sat: 1.28, contrast: 1.12, sunElev: 14 },
    desert: { sun: 0xff9a50, sunI: 2.6, sky: 0x9c8fa8, ground: 0x5a3e28, hemiI: 0.8, fog: 0xa68a78, env: 0.38, exposure: 1.05, glow: 1.5, sat: 1.26, contrast: 1.13, sunElev: 14 },
    snow: { sun: 0xffb27a, sunI: 2.0, sky: 0x8a96c0, ground: 0x6a6a80, hemiI: 0.85, fog: 0x9a9ab0, env: 0.4, exposure: 1.0, glow: 1.5, sat: 1.18, contrast: 1.1, sunElev: 12 },
  },
  night: {
    temperate: { sun: 0xb4c4f4, sunI: 2.2, sky: 0x4a62a0, ground: 0x23252c, hemiI: 1.7, fog: 0x121a2a, env: 0.3, exposure: 1.55, glow: 2.4, sat: 1.08, contrast: 1.14, sunElev: 40 },
    desert: { sun: 0xbccaf4, sunI: 2.2, sky: 0x40508c, ground: 0x2a2822, hemiI: 1.7, fog: 0x161c2a, env: 0.3, exposure: 1.55, glow: 2.4, sat: 1.08, contrast: 1.14, sunElev: 40 },
    snow: { sun: 0xb0c4ff, sunI: 2.2, sky: 0x405698, ground: 0x283040, hemiI: 1.7, fog: 0x1a2232, env: 0.32, exposure: 1.4, glow: 2.4, sat: 1.05, contrast: 1.12, sunElev: 40 },
  },
};

/** Colour mood of a map, from its ground types. */
export function moodOf(map: MapDef): Mood {
  const share = (k: string) => map.tiles.filter((t) => t === k).length / map.tiles.length;
  if (share('snow') > 0.15) return 'snow';
  if (share('sand') > 0.3) return 'desert';
  return 'temperate';
}

function mixLighting(a: Lighting, b: Lighting, t: number): Lighting {
  const num = (x: number, y: number) => x + (y - x) * t;
  const hex = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), t).getHex();
  return {
    sun: hex(a.sun, b.sun),
    sunI: num(a.sunI, b.sunI),
    sky: hex(a.sky, b.sky),
    ground: hex(a.ground, b.ground),
    hemiI: num(a.hemiI, b.hemiI),
    fog: hex(a.fog, b.fog),
    env: num(a.env, b.env),
    exposure: num(a.exposure, b.exposure),
    glow: num(a.glow, b.glow),
    sat: num(a.sat, b.sat),
    contrast: num(a.contrast, b.contrast),
    sunElev: num(a.sunElev, b.sunElev),
  };
}

/** Renderer, scene, lights, sky environment and post-processing chain. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private gtao: GTAOPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private envTex: THREE.Texture | null = null;
  quality: Quality = 'medium';
  /** Extra resolution factor (≤ 1), lowered by the game when the GPU cannot keep up. */
  private scale = 1;
  /** Weather haze: fog colour override and how close it starts (1 = clear air). */
  private haze: { color: number | null; k: number } = { color: null, k: 1 };
  lighting!: Lighting;
  private sunDir = new THREE.Vector3();

  constructor(
    private readonly host: HTMLElement,
    private readonly camera: THREE.PerspectiveCamera,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.scene.add(this.hemi);
    this.scene.fog = new THREE.Fog(0xffffff, 60, 160);
  }

  setLighting(time: TimeOfDay, mood: Mood): void {
    this.applyLighting(LIGHTING[time][mood], time === 'night' ? 0.15 : time === 'dusk' ? 0.6 : 1, time === 'dusk' ? 200 : 160);
  }

  /** Lighting for a daylight level 0 (night) .. 0.5 (dusk) .. 1 (day), for matches with a day / night cycle. */
  setDaylight(d: number, mood: Mood): void {
    const day = d >= 0.5;
    const t = day ? (d - 0.5) * 2 : d * 2;
    const L = day ? mixLighting(LIGHTING.dusk[mood], LIGHTING.day[mood], t) : mixLighting(LIGHTING.night[mood], LIGHTING.dusk[mood], t);
    this.applyLighting(L, 0.15 + 0.85 * d, 200 - 40 * Math.abs(d - 0.5) * 2);
  }

  /** `hazeLight`: brightness of the weather haze; `azimuth`: sun direction in degrees. */
  private applyLighting(L: Lighting, hazeLight: number, azimuth: number): void {
    this.lighting = L;
    this.sun.color.setHex(L.sun);
    this.sun.intensity = L.sunI;
    this.hemi.color.setHex(L.sky);
    this.hemi.groundColor.setHex(L.ground);
    this.hemi.intensity = L.hemiI;
    const fog = this.scene.fog as THREE.Fog;
    const fc = new THREE.Color(L.fog);
    if (this.haze.color !== null) fc.lerp(new THREE.Color(this.haze.color).multiplyScalar(hazeLight), 0.8);
    fog.color.copy(fc);
    this.scene.background = fc.clone();
    this.renderer.toneMappingExposure = L.exposure;
    // Sun from the upper left of the default view (matches the 2D art's light direction).
    const elev = THREE.MathUtils.degToRad(L.sunElev);
    const az = THREE.MathUtils.degToRad(azimuth);
    this.sunDir.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
    this.buildEnvironment(L);
    this.applyGrade();
  }

  /** Rain / snow / sandstorm thicken the air. Call before `setLighting`. */
  setWeather(kind: Weather): void {
    this.haze =
      kind === 'sandstorm'
        ? { color: 0xc49a62, k: 0.35 }
        : kind === 'rain'
          ? { color: 0x8a949c, k: 0.65 }
          : kind === 'snow'
            ? { color: 0xd4dce4, k: 0.6 }
            : { color: null, k: 1 };
  }

  /** Image-based ambient light and reflections from a gradient sky. */
  private buildEnvironment(L: Lighting): void {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const sky = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const top = new THREE.Color(L.sky);
    const horizon = new THREE.Color(L.fog);
    const ground = new THREE.Color(L.ground);
    const cols: number[] = [];
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10;
      const c = y > 0 ? horizon.clone().lerp(top, Math.pow(y, 0.6)) : horizon.clone().lerp(ground, Math.min(1, -y * 3));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.sun).multiplyScalar(L.sunI * 6) }));
    sunBall.position.copy(this.sunDir).multiplyScalar(9);
    sky.add(sunBall);
    const rt = pm.fromScene(sky, 0.02);
    this.envTex?.dispose();
    this.envTex = rt.texture;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = L.env;
    pm.dispose();
  }

  /** Pixels drawn per CSS pixel at full scale. */
  private baseRatio(): number {
    const s = QUALITY_SETTINGS[this.quality];
    return Math.max(s.superSample, Math.min(window.devicePixelRatio || 1, s.pixelRatio));
  }

  /** The lowest useful `setScale`: supersampling may go entirely, below that only a little sharpness. */
  get minScale(): number {
    return 0.85 / QUALITY_SETTINGS[this.quality].superSample;
  }

  /** False when post-processing is off: colours then go to the screen as they are drawn. */
  get hasPost(): boolean {
    return this.composer !== null;
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const s = QUALITY_SETTINGS[q];
    this.renderer.setPixelRatio(this.baseRatio() * this.scale);
    this.renderer.shadowMap.enabled = s.shadows > 0;
    this.sun.castShadow = s.shadows > 0;
    if (s.shadows) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
      this.sun.shadow.mapSize.set(s.shadows, s.shadows);
    }
    // Shadow toggling changes shader defines: force every material to recompile.
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
    });
    this.composer?.dispose();
    this.composer = null;
    this.gtao = null;
    this.bloom = null;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (s.bloom || s.ao) {
      const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s.msaa });
      const composer = new EffectComposer(this.renderer, rt);
      composer.addPass(new RenderPass(this.scene, this.camera));
      if (s.ao) {
        this.gtao = new GTAOPass(this.scene, this.camera, w, h);
        this.gtao.blendIntensity = 0.85;
        this.gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1.2, samples: 12 });
        // Name signs turn to the camera only when drawn as sprites: they must not leave a shade as upright boards.
        // Marks (bars, rings, the rim around a selected building) are not things that cast a shade either.
        const gtao = this.gtao as unknown as { overrideVisibility(): void };
        const hide = gtao.overrideVisibility.bind(gtao);
        gtao.overrideVisibility = () => {
          hide();
          this.scene.traverse((o) => {
            if (o instanceof THREE.Sprite) o.visible = false;
            const mat = (o as THREE.Mesh).material;
            if (mat instanceof THREE.MeshBasicMaterial && (mat.transparent || mat.side === THREE.BackSide)) o.visible = false;
          });
        };
        composer.addPass(this.gtao);
      }
      if (s.bloom) {
        this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.5, 0.45, 1.0);
        if (q !== 'high') {
          // The glow is blurred anyway: a quarter of the pixels looks the same and costs a third.
          const setSize = this.bloom.setSize.bind(this.bloom);
          this.bloom.setSize = (bw, bh) => setSize(bw / 2, bh / 2);
        }
        composer.addPass(this.bloom);
      }
      composer.addPass(new OutputPass());
      // MSAA works before tone mapping, so bright edges stay jagged: smooth the finished picture as well.
      composer.addPass(new SMAAPass(w, h));
      this.composer = composer;
    }
    this.resize();
    this.applyGrade();
  }

  /**
   * Builds every shader before the first frame, in parallel where the browser can, so a match does not open with a
   * frozen screen. Gives up waiting after a while: what is missing is then built when it is first drawn.
   */
  async prepare(): Promise<void> {
    // Shaders depend on where they draw to.
    this.renderer.setRenderTarget(this.composer?.renderTarget1 ?? null);
    const ready = this.renderer.compileAsync(this.scene, this.camera).then(() => {
      this.compiling = null;
    });
    this.compiling = ready;
    this.renderer.setRenderTarget(null);
    await Promise.race([ready, new Promise((r) => setTimeout(r, 12000))]);
  }

  /** Shaders still being built: three.js looks at the materials until they are, so nothing may be freed before. */
  private compiling: Promise<void> | null = null;

  private frame = 0;

  /** Turns off post-processing on a GPU that is too slow for it (until the quality is changed). False when there is none. */
  dropPost(): boolean {
    if (!this.composer || this.quality === 'high') return false;
    this.composer.dispose();
    this.composer = null;
    this.gtao = null;
    this.bloom = null;
    return true;
  }

  /** Changes the render resolution without rebuilding anything else. */
  setScale(scale: number): void {
    this.scale = scale;
    this.renderer.setPixelRatio(this.baseRatio() * scale);
    this.resize();
  }

  /** Colour grade + vignette as CSS on the canvas and an overlay (nearly free on the GPU, every quality level). */
  private applyGrade(): void {
    if (!this.lighting) return;
    const L = this.lighting;
    this.renderer.domElement.style.filter = `saturate(${L.sat}) contrast(${L.contrast})`;
    let v = this.host.querySelector<HTMLDivElement>('.grade');
    if (!v) {
      v = document.createElement('div');
      v.className = 'grade';
      v.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      this.host.appendChild(v);
    }
    v.style.background = 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 140%)';
  }

  resize(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
  }

  /** Keeps the shadow frustum around the camera target, snapped to shadow texels (no shimmering). */
  followShadow(target: THREE.Vector3, distance: number): void {
    const half = Math.min(60, distance * 0.95 + 6);
    const cam = this.sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 1;
    cam.far = 120;
    cam.updateProjectionMatrix();
    const texel = (half * 2) / (this.sun.shadow.mapSize.x || 1024);
    const t = target.clone();
    t.x = Math.round(t.x / texel) * texel;
    t.z = Math.round(t.z / texel) * texel;
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(this.sunDir, 50);
    const fog = this.scene.fog as THREE.Fog;
    fog.near = distance * 1.6 * this.haze.k;
    fog.far = (distance * 4.5 + 30) * this.haze.k;
  }

  /** Frees the GPU resources and removes the canvas. */
  dispose(): void {
    this.renderer.domElement.remove();
    this.host.querySelector('.grade')?.remove();
    if (this.compiling) void this.compiling.then(() => this.free());
    else this.free();
  }

  private free(): void {
    this.composer?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    this.sun.shadow.map?.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
    // The browser keeps only a few WebGL contexts alive: give this one back now.
    this.renderer.forceContextLoss();
  }

  render(): void {
    // Shadows every other frame below High (the shadow map keeps the light matrix it was drawn with).
    this.frame++;
    this.renderer.shadowMap.autoUpdate = this.quality === 'high' || this.frame % 2 === 0;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
