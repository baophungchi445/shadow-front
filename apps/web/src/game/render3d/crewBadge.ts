import * as THREE from 'three';
import { CREW_ASPECT, crewCanvas } from '../crewBadge';

/** Badges in the 3D view; sprites are reused from frame to frame. */
export class CrewBadges {
  readonly group = new THREE.Group();
  private readonly mats = new Map<string, THREE.SpriteMaterial>();
  private readonly pool: THREE.Sprite[] = [];
  private used = 0;

  begin(): void {
    this.used = 0;
  }

  add(at: THREE.Vector3, count: number, capacity: number, height: number): void {
    const key = `${count}/${capacity}`;
    let mat = this.mats.get(key);
    if (!mat) {
      const map = new THREE.CanvasTexture(crewCanvas(count, capacity));
      map.colorSpace = THREE.SRGBColorSpace;
      mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false, fog: false });
      this.mats.set(key, mat);
    }
    let s = this.pool[this.used];
    if (!s) {
      s = new THREE.Sprite(mat);
      s.center.set(0.5, 0);
      s.renderOrder = 11;
      this.pool.push(s);
      this.group.add(s);
    }
    this.used++;
    s.visible = true;
    s.material = mat;
    s.position.copy(at);
    s.scale.set(height * CREW_ASPECT, height, 1);
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
  }
}
