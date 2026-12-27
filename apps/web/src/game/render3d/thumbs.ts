import * as THREE from 'three';
import { BUILDABLE, UNITS, availableTo, isNation } from '@shadow-front/game-data';
import type { BuildingTypeId, FactionId, UnitTypeId } from '@shadow-front/shared-types';
import { useThumbs } from '../../stores/thumbStore';
import { buildingPaint, uniformPaint, unitPaint } from './entities';
import { buildingModel, unitModel, type Model } from './models';
import { clothGeometry, flagTexture } from './nationCloth';
import { armour } from './surface';

const SIZE = 112;

/**
 * Photographs every model for the build menu. Runs a few models per frame on a small canvas of its own, which is given
 * back at the end. Returns a function that stops it.
 */
export function renderThumbs(faction: FactionId, color: number): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff0d8, 4);
  sun.position.set(0.3, 1.4, 1.2);
  const back = new THREE.DirectionalLight(0x9cc4ff, 2);
  back.position.set(-1.5, 0.5, -1);
  scene.add(sun, back, new THREE.HemisphereLight(0xd8e4ff, 0x4a4038, 2));
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const team = new THREE.Color(color);
  const lit = (c: THREE.Color) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: 0.55, metalness: 0.12 });
    m.onBeforeCompile = armour;
    m.customProgramCacheKey = () => 'thumb';
    return m;
  };
  const materials = (paint: THREE.Color) => ({
    paint: lit(paint),
    team: lit(team),
    fixed: lit(new THREE.Color(1, 1, 1)),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  const unitMats = materials(unitPaint(faction, color));
  const soldierMats = materials(uniformPaint(faction, color));
  const buildingMats = materials(buildingPaint(faction, color));

  const cloth = isNation(faction) ? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }) : null;
  const clothShape = clothGeometry();

  const shoot = (model: Model, mats: typeof unitMats): string => {
    const group = new THREE.Group();
    for (const p of model.parts) {
      const mesh = new THREE.Mesh(p.geometry, mats[p.tint]);
      mesh.position.copy(p.origin);
      if (p.pivot.startsWith('shin'))
        mesh.position.add(model.parts.find((q) => q.pivot === `thigh${p.pivot.slice(-1)}`)!.origin);
      group.add(mesh);
    }
    for (const f of cloth ? (model.flags ?? []) : []) {
      const mesh = new THREE.Mesh(clothShape, cloth!);
      mesh.position.set(f.x, f.y, f.z);
      mesh.rotation.y = Math.PI / 5;
      mesh.scale.setScalar(f.size);
      group.add(mesh);
    }
    scene.add(group);
    const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    const dir = new THREE.Vector3(0.85, 0.62, 1).normalize();
    camera.position.copy(sphere.center).addScaledVector(dir, (sphere.radius * 0.88) / Math.sin(THREE.MathUtils.degToRad(12)));
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
    scene.remove(group);
    return renderer.domElement.toDataURL('image/webp', 0.9);
  };

  const jobs: [string, () => string][] = [
    ...(['headquarters', ...BUILDABLE] as BuildingTypeId[]).map((t): [string, () => string] => [t, () => shoot(buildingModel(t, faction), buildingMats)]),
    ...(Object.keys(UNITS) as UnitTypeId[]).filter((t) => UNITS[t].faction || availableTo(t, faction)).map((t): [string, () => string] => [t, () => shoot(unitModel(t, faction), UNITS[t].category === 'infantry' ? soldierMats : unitMats)]),
  ];
  let timer = 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    for (const m of [...Object.values(unitMats), ...Object.values(soldierMats), ...Object.values(buildingMats)]) m.dispose();
    cloth?.map?.dispose();
    cloth?.dispose();
    clothShape.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  const next = () => {
    const shots: Record<string, string> = {};
    for (const [id, job] of jobs.splice(0, 6)) shots[id] = job();
    useThumbs.getState().add(shots);
    if (jobs.length) timer = window.setTimeout(next, 16);
    else finish();
  };
  // The flag on the poles has to be there before the first picture.
  if (cloth && isNation(faction)) cloth.map = flagTexture(faction, () => !done && next());
  else next();
  return finish;
}
