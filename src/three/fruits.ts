import * as THREE from 'three';
import { createBombTexture } from './textures';

export { FruitAssetFactory } from './fruitFactory';
export { FRUIT_CATALOG, FruitType, type FruitMetadata, type ReusableFruitInstance } from './fruitTypes';

export interface ShowcaseActor {
  group: THREE.Group;
  basePosition: THREE.Vector3;
  bobAmplitude: number;
  bobSpeed: number;
  bobPhase: number;
  spinSpeed: THREE.Vector3;
  shadowDisc?: THREE.Mesh;
  emberLight?: THREE.PointLight;
  emberMesh?: THREE.Mesh;
}

export function createBomb3D(anisotropy: number): {
  group: THREE.Group;
  emberLight: THREE.PointLight;
  emberMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const { map } = createBombTexture(anisotropy);

  // 1. Matte-black cast-iron sphere body with crimson emblems
  const sphereGeo = new THREE.SphereGeometry(0.55, 32, 24);
  const sphereMat = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.44,
    metalness: 0.72,
  });
  const body = new THREE.Mesh(sphereGeo, sphereMat);
  body.rotation.y = -Math.PI / 2;
  group.add(body);

  // 2. Machined dark-steel fuse collar
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.25,
    metalness: 0.9,
  });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.14, 18), collarMat);
  collar.position.set(0, 0.54, 0);
  group.add(collar);

  // 3. Glowing crimson warning bands (fuse collar + equatorial rim)
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xb91c1c,
    emissiveIntensity: 1.05,
    roughness: 0.26,
    metalness: 0.35,
  });
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 24), ringMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.54, 0);
  group.add(collarRing);

  const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.552, 0.02, 10, 32), ringMat);
  eqRing.rotation.x = Math.PI / 2;
  group.add(eqRing);

  // 4. Four red danger rivets around the upper shoulder
  const rivetGeo = new THREE.SphereGeometry(0.036, 10, 10);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rivet = new THREE.Mesh(rivetGeo, ringMat);
    rivet.position.set(Math.cos(angle) * 0.36, 0.41, Math.sin(angle) * 0.36);
    group.add(rivet);
  }

  // 5. Braided rope fuse
  const fuseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.6, 0),
    new THREE.Vector3(0.05, 0.78, 0.03),
    new THREE.Vector3(0.18, 0.91, -0.02),
    new THREE.Vector3(0.28, 0.87, -0.08),
  ]);
  const fuseGeo = new THREE.TubeGeometry(fuseCurve, 14, 0.03, 8, false);
  const fuseMat = new THREE.MeshStandardMaterial({ color: 0xa18661, roughness: 0.95 });
  group.add(new THREE.Mesh(fuseGeo, fuseMat));

  // 6. Glowing ember spark tip
  const emberGeo = new THREE.SphereGeometry(0.06, 14, 14);
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xffc04d,
    emissive: 0xff3d00,
    emissiveIntensity: 3.0,
    roughness: 0.2,
  });
  const emberMesh = new THREE.Mesh(emberGeo, emberMat);
  emberMesh.position.set(0.28, 0.87, -0.08);
  group.add(emberMesh);

  const emberLight = new THREE.PointLight(0xff4500, 1.9, 4.0, 2);
  emberLight.position.copy(emberMesh.position);
  group.add(emberLight);

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  });

  return { group, emberLight, emberMesh };
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((mat) => {
        const record = mat as unknown as Record<string, unknown>;
        Object.keys(record).forEach((key) => {
          const val = record[key];
          if (val && typeof val === 'object' && 'isTexture' in val) {
            (val as THREE.Texture).dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}
