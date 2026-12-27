import * as THREE from 'three';
import type { NationId } from '@shadow-front/shared-types';
import { flagUrl } from '../nationFlags';
import type { FogOfWarLayer } from './fow';
import type { FlagMount, Model } from './models';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const BURNT = new THREE.Color(0.2, 0.2, 0.2);

export function flagTexture(n: NationId, ready?: () => void): THREE.Texture {
  const map = new THREE.TextureLoader().load(flagUrl(n), ready);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Cloth hanging from the top of its pole at the origin, one unit wide. */
export const clothGeometry = () => new THREE.PlaneGeometry(1, 2 / 3, 12, 3).translate(0.5, -1 / 3, 0);

/** All waving national flags of one battle: one draw call per nation. */
export class NationFlags {
  private readonly cloth = new Map<NationId, { mesh: THREE.InstancedMesh; n: number }>();
  private readonly time = { value: 0 };

  constructor(private readonly parent: THREE.Object3D, private readonly fow: FogOfWarLayer) {}

  private of(n: NationId): { mesh: THREE.InstancedMesh; n: number } {
    let c = this.cloth.get(n);
    if (!c) {
      const mat = new THREE.MeshStandardMaterial({ map: flagTexture(n), side: THREE.DoubleSide, roughness: 0.85 });
      // Some light of its own: flags stay readable at night.
      mat.emissive.setScalar(0.22);
      mat.emissiveMap = mat.map;
      const time = this.time;
      this.fow.patch(mat, (shader) => {
        shader.uniforms.uFlagTime = time;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uFlagTime;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
  float flagP = uFlagTime * 5.0 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
  transformed.z += sin(position.x * 7.0 - flagP + position.y * 1.5) * 0.09 * min(1.0, position.x * 2.5);
  transformed.y -= 0.05 * position.x * position.x;`,
          );
      });
      const mesh = new THREE.InstancedMesh(clothGeometry(), mat, 400);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, WHITE);
      mesh.frustumCulled = false;
      this.parent.add(mesh);
      this.cloth.set(n, (c = { mesh, n: 0 }));
    }
    return c;
  }

  /** Hangs the flags of a model placed by `base`; the wind blows across the default view, so they stay readable. */
  push(n: NationId, model: Model, base: THREE.Matrix4, turret = 0, dark = false): void {
    for (const f of model.flags ?? []) {
      const c = this.of(n);
      if (c.n >= 400) return;
      place(f, turret).applyMatrix4(base);
      _q.setFromAxisAngle(Y, Math.PI / 4);
      c.mesh.setMatrixAt(c.n, _m.compose(_v, _q, _s.setScalar(f.size)));
      c.mesh.setColorAt(c.n++, dark ? BURNT : WHITE);
    }
  }

  end(time: number): void {
    this.time.value = time;
    for (const c of this.cloth.values()) {
      c.mesh.count = c.n;
      c.mesh.instanceMatrix.needsUpdate = true;
      c.mesh.instanceColor!.needsUpdate = true;
      c.n = 0;
    }
  }
}

/** Top of the pole in model space with the turret turned (result is shared: use it at once). */
function place(f: FlagMount, turret: number): THREE.Vector3 {
  _v.set(f.x, f.y, f.z);
  return f.turret && turret ? _v.sub(f.turret).applyAxisAngle(Y, turret).add(f.turret) : _v;
}
