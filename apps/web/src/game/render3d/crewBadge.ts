import * as THREE from 'three';
import { crewCanvas } from '../crewBadge';

/** The number of a control group on a dark plate. */
function groupCanvas(text: string): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.height = 64;
  cv.width = 40 + text.length * 24;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(11, 14, 17, 0.8)';
  g.strokeStyle = '#9cf06a';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(3, 3, cv.width - 6, 58, 12);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = 'bold 46px Inter, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cv.width / 2, 35);
  return cv;
}

/** Badges (crew, group numbers) in the 3D view; sprites are reused from frame to frame. */
export class CrewBadges {
  readonly group = new THREE.Group();
  private readonly mats = new Map<string, THREE.SpriteMaterial>();
  private readonly pool: THREE.Sprite[] = [];
  private used = 0;

  begin(): void {
    this.used = 0;
  }

  add(at: THREE.Vector3, count: number, capacity: number, height: number): void {
    this.place(`${count}/${capacity}`, () => crewCanvas(count, capacity), at, height);
  }

  /** Control groups a unit belongs to, e.g. "1" or "1, 4". */
  addGroups(at: THREE.Vector3, groups: number[], height: number): void {
    const text = groups.join(', ');
    this.place(`g${text}`, () => groupCanvas(text), at, height);
  }

  private place(key: string, draw: () => HTMLCanvasElement, at: THREE.Vector3, height: number): void {
    let mat = this.mats.get(key);
    if (!mat) {
      const map = new THREE.CanvasTexture(draw());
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
    const { width, height: h } = mat.map!.image as HTMLCanvasElement;
    s.scale.set((height * width) / h, height, 1);
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
  }
}
