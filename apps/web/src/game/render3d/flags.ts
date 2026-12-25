import * as THREE from 'three';

/** Pole with a waving flag (strategic points, Capture the Flag). */
export class FlagPole {
  readonly group = new THREE.Group();
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly phase = Math.random() * 6;

  constructor(height: number, width: number) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.6, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, height, 6), metal);
    pole.position.y = height / 2;
    pole.castShadow = true;
    const g = new THREE.PlaneGeometry(width, width * 0.6, 8, 1).translate(width / 2, 0, 0);
    this.cloth = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
    );
    this.cloth.position.y = height - width * 0.32;
    // Blows across the default view, so the colour is always readable.
    this.cloth.rotation.y = Math.PI / 4;
    this.cloth.castShadow = true;
    this.group.add(pole, this.cloth);
  }

  update(color: number, time: number): void {
    const m = this.cloth.material;
    m.color.setHex(color);
    // A little self-light keeps team colours readable at night.
    m.emissive.setHex(color).multiplyScalar(0.25);
    const p = this.cloth.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin(x * 7 - time * 6 + this.phase) * 0.08 * Math.min(1, x * 2.5));
    }
    p.needsUpdate = true;
    this.cloth.geometry.computeVertexNormals();
  }
}

/** Text that always faces the camera (strategic point names). */
export function textSprite(text: string, height: number): THREE.Sprite {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d')!;
  const font = '700 40px Rajdhani, sans-serif';
  ctx.font = font;
  cv.width = Math.ceil(ctx.measureText(text).width) + 16;
  cv.height = 56;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(11,14,17,0.9)';
  ctx.strokeText(text, 8, 30);
  ctx.fillStyle = '#e8ecef';
  ctx.fillText(text, 8, 30);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false, fog: false }),
  );
  s.scale.set((height * cv.width) / cv.height, height, 1);
  s.renderOrder = 9;
  return s;
}
