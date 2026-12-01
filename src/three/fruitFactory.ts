import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FRUIT_CATALOG,
  FruitType,
  type ReusableFruitHalves,
  type ReusableFruitInstance,
} from './fruitTypes';
import {
  createAppleTextures,
  createBananaTextures,
  createFruitFleshTexture,
  createOrangeTextures,
  createPineappleTextures,
  createStrawberryTextures,
  createWatermelonTextures,
} from './textures';

interface CachedFruitBlueprint {
  prototype: THREE.Group;
  topHalfPrototype: THREE.Group;
  bottomHalfPrototype: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  boundingCenter?: THREE.Vector3;
  boundingRadius?: number;
}

function createCurvedLeafGeometry(widthScale = 1, lengthScale = 1, bendAmount = 0.25): THREE.BufferGeometry {
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(
    0.16 * widthScale,
    0.14 * lengthScale,
    0.22 * widthScale,
    0.44 * lengthScale,
    0,
    0.68 * lengthScale
  );
  leafShape.bezierCurveTo(
    -0.22 * widthScale,
    0.44 * lengthScale,
    -0.16 * widthScale,
    0.14 * lengthScale,
    0,
    0
  );

  const geo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - y * y * bendAmount);
  }
  geo.computeVertexNormals();
  return geo.index ? geo.toNonIndexed() : geo;
}

function mergeTransformedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    if (nonIndexed !== g) g.dispose();
    return nonIndexed;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('No se pudo combinar las geometrías de hojas');
  }
  return merged;
}

function applyShadowsAndBounds(group: THREE.Object3D) {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  });
}

function createCapPair(
  radiusX: number,
  radiusZ: number,
  fleshMat: THREE.Material,
  segments = 28
): { topCapGeo: THREE.BufferGeometry; bottomCapGeo: THREE.BufferGeometry; topCap: THREE.Mesh; bottomCap: THREE.Mesh } {
  const topCapGeo = new THREE.CircleGeometry(1, segments);
  topCapGeo.rotateX(Math.PI / 2); // Normal faces -Y
  topCapGeo.scale(radiusX, 1, radiusZ);

  const bottomCapGeo = new THREE.CircleGeometry(1, segments);
  bottomCapGeo.rotateX(-Math.PI / 2); // Normal faces +Y
  bottomCapGeo.scale(radiusX, 1, radiusZ);

  return {
    topCapGeo,
    bottomCapGeo,
    topCap: new THREE.Mesh(topCapGeo, fleshMat),
    bottomCap: new THREE.Mesh(bottomCapGeo, fleshMat),
  };
}

export class FruitAssetFactory {
  private readonly anisotropy: number;
  private readonly textureSize: number;
  private readonly cache = new Map<FruitType, CachedFruitBlueprint>();

  constructor(anisotropy: number, isMobileOrLowTier = false) {
    this.anisotropy = anisotropy;
    this.textureSize = isMobileOrLowTier ? 256 : 512;
  }

  public preloadAll(): void {
    (Object.values(FruitType) as FruitType[]).forEach((type) => {
      this.getOrCreateBlueprint(type);
    });
  }

  public createFruitInstance(type: FruitType): ReusableFruitInstance {
    const blueprint = this.getOrCreateBlueprint(type);
    const metadata = FRUIT_CATALOG[type];
    const group = blueprint.prototype.clone(true);
    group.name = `fruit_${type}`;
    group.scale.setScalar(metadata.defaultScale);

    const resetTransform = () => {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.setScalar(metadata.defaultScale);
    };

    const boundingCenter = (blueprint.boundingCenter ?? new THREE.Vector3()).clone();
    const boundingRadius = blueprint.boundingRadius ?? metadata.hitRadius;

    return {
      type,
      metadata,
      group,
      boundingCenter,
      boundingRadius,
      resetTransform,
    };
  }

  public createFruitHalves(type: FruitType): ReusableFruitHalves {
    const blueprint = this.getOrCreateBlueprint(type);
    const metadata = FRUIT_CATALOG[type];
    const topHalf = blueprint.topHalfPrototype.clone(true);
    const bottomHalf = blueprint.bottomHalfPrototype.clone(true);
    topHalf.scale.setScalar(metadata.defaultScale);
    bottomHalf.scale.setScalar(metadata.defaultScale);

    return {
      type,
      metadata,
      topHalf,
      bottomHalf,
    };
  }

  private getOrCreateBlueprint(type: FruitType): CachedFruitBlueprint {
    const existing = this.cache.get(type);
    if (existing) return existing;

    let blueprint: CachedFruitBlueprint;
    switch (type) {
      case FruitType.Watermelon:
        blueprint = this.buildWatermelon();
        break;
      case FruitType.Orange:
        blueprint = this.buildOrange();
        break;
      case FruitType.Apple:
        blueprint = this.buildApple();
        break;
      case FruitType.Banana:
        blueprint = this.buildBanana();
        break;
      case FruitType.Strawberry:
        blueprint = this.buildStrawberry();
        break;
      case FruitType.Pineapple:
        blueprint = this.buildPineapple();
        break;
    }

    applyShadowsAndBounds(blueprint.prototype);
    applyShadowsAndBounds(blueprint.topHalfPrototype);
    applyShadowsAndBounds(blueprint.bottomHalfPrototype);

    blueprint.prototype.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(blueprint.prototype);
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    blueprint.boundingCenter = sphere.center.clone();
    blueprint.boundingRadius = Math.max(FRUIT_CATALOG[type].hitRadius, sphere.radius * 0.92);

    this.cache.set(type, blueprint);
    return blueprint;
  }

  private buildWatermelon(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map } = createWatermelonTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('watermelon', this.anisotropy, 256);

    const bodyGeo = new THREE.SphereGeometry(0.72, 32, 24);
    bodyGeo.scale(1.0, 1.24, 1.0);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.25,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshPhysicalMaterial({
      map: fleshTex,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    });

    const topShellGeo = new THREE.SphereGeometry(0.72, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    topShellGeo.scale(1.0, 1.24, 1.0);
    const bottomShellGeo = new THREE.SphereGeometry(0.72, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    bottomShellGeo.scale(1.0, 1.24, 1.0);

    const { topCapGeo, bottomCapGeo, topCap, bottomCap } = createCapPair(0.72, 0.72, fleshMat, 28);
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x5c4223,
      roughness: 0.85,
      metalness: 0.02,
    });
    const collarGeo = new THREE.CylinderGeometry(0.08, 0.13, 0.07, 14);
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.89, 0),
      new THREE.Vector3(0.03, 1.02, 0.02),
      new THREE.Vector3(0.14, 1.1, 0.06),
      new THREE.Vector3(0.22, 1.03, -0.02),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 14, 0.032, 8, false);
    const leafGeo = createCurvedLeafGeometry(0.6, 0.55, 0.3);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8c2a, roughness: 0.45, metalness: 0.04 });

    [group, topHalf].forEach((target) => {
      const collar = new THREE.Mesh(collarGeo, stemMat);
      collar.position.set(0, 0.88, 0);
      target.add(collar);
      target.add(new THREE.Mesh(stemGeo, stemMat));

      const vineLeaf = new THREE.Mesh(leafGeo, leafMat);
      vineLeaf.position.set(0.04, 0.92, 0.03);
      vineLeaf.rotation.set(1.0, 0.5, -0.45);
      target.add(vineLeaf);
    });

    const scarGeo = new THREE.CylinderGeometry(0.055, 0.03, 0.025, 10);
    const scarMat = new THREE.MeshStandardMaterial({ color: 0x6b5835, roughness: 0.9 });
    [group, bottomHalf].forEach((target) => {
      const scar = new THREE.Mesh(scarGeo, scarMat);
      scar.position.set(0, -0.89, 0);
      target.add(scar);
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [bodyGeo, topShellGeo, bottomShellGeo, topCapGeo, bottomCapGeo, collarGeo, stemGeo, leafGeo, scarGeo],
      materials: [bodyMat, fleshMat, stemMat, leafMat, scarMat],
      textures: [map, fleshTex],
    };
  }

  private buildOrange(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map, bumpMap } = createOrangeTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('orange', this.anisotropy, 256);

    const bodyGeo = new THREE.SphereGeometry(0.56, 32, 24);
    bodyGeo.scale(1.04, 0.93, 1.04);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map,
      bumpMap,
      bumpScale: 0.028,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.34,
      clearcoatRoughness: 0.32,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshPhysicalMaterial({
      map: fleshTex,
      roughness: 0.24,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      side: THREE.DoubleSide,
    });
    const topShellGeo = new THREE.SphereGeometry(0.56, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    topShellGeo.scale(1.04, 0.93, 1.04);
    const bottomShellGeo = new THREE.SphereGeometry(0.56, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    bottomShellGeo.scale(1.04, 0.93, 1.04);

    const rCap = 0.56 * 1.04;
    const { topCapGeo, bottomCapGeo, topCap, bottomCap } = createCapPair(rCap, rCap, fleshMat, 28);
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const calyxGeo = new THREE.CylinderGeometry(0.08, 0.115, 0.045, 6);
    const calyxMat = new THREE.MeshStandardMaterial({ color: 0x2f7d24, roughness: 0.65 });
    const stemGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.12, 8);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b6b21, roughness: 0.8 });

    const leafA = createCurvedLeafGeometry(0.6, 0.58, 0.25);
    leafA.rotateX(0.92);
    leafA.rotateY(-0.35);
    leafA.rotateZ(-0.45);
    leafA.translate(0.02, 0.54, 0.02);

    const leafB = createCurvedLeafGeometry(0.48, 0.44, 0.22);
    leafB.rotateX(1.1);
    leafB.rotateY(2.2);
    leafB.rotateZ(0.3);
    leafB.translate(-0.02, 0.53, -0.01);

    const leavesGeo = mergeTransformedGeometries([leafA, leafB]);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d9429, roughness: 0.3, metalness: 0.04 });

    [group, topHalf].forEach((target) => {
      const calyx = new THREE.Mesh(calyxGeo, calyxMat);
      calyx.position.set(0, 0.51, 0);
      target.add(calyx);

      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(0, 0.56, 0);
      stem.rotation.z = -0.14;
      target.add(stem);

      target.add(new THREE.Mesh(leavesGeo, leafMat));
    });

    const navelGeo = new THREE.TorusGeometry(0.055, 0.016, 8, 16);
    const navelMat = new THREE.MeshStandardMaterial({ color: 0xc24800, roughness: 0.55 });
    [group, bottomHalf].forEach((target) => {
      const navel = new THREE.Mesh(navelGeo, navelMat);
      navel.rotation.x = Math.PI / 2;
      navel.position.set(0, -0.51, 0);
      target.add(navel);
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [bodyGeo, topShellGeo, bottomShellGeo, topCapGeo, bottomCapGeo, calyxGeo, stemGeo, leavesGeo, navelGeo],
      materials: [bodyMat, fleshMat, calyxMat, stemMat, leafMat, navelMat],
      textures: [map, bumpMap, fleshTex],
    };
  }

  private applyAppleLobes(geo: THREE.BufferGeometry) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.02) {
        const angle = Math.atan2(z, x);
        const lobe = 1 + 0.042 * Math.cos(angle * 5) * Math.max(0, (y + 0.45) * 0.9);
        pos.setX(i, x * lobe);
        pos.setZ(i, z * lobe);
      }
    }
    geo.computeVertexNormals();
  }

  private buildApple(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map } = createAppleTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('apple', this.anisotropy, 256);

    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, -0.42),
      new THREE.Vector2(0.22, -0.52),
      new THREE.Vector2(0.46, -0.44),
      new THREE.Vector2(0.58, -0.15),
      new THREE.Vector2(0.61, 0.16),
      new THREE.Vector2(0.52, 0.44),
      new THREE.Vector2(0.28, 0.54),
      new THREE.Vector2(0.09, 0.44),
      new THREE.Vector2(0.001, 0.38),
    ];
    const bodyGeo = new THREE.LatheGeometry(profile, 32);
    this.applyAppleLobes(bodyGeo);

    const topProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.595, 0),
      new THREE.Vector2(0.61, 0.16),
      new THREE.Vector2(0.52, 0.44),
      new THREE.Vector2(0.28, 0.54),
      new THREE.Vector2(0.09, 0.44),
      new THREE.Vector2(0.001, 0.38),
    ];
    const topShellGeo = new THREE.LatheGeometry(topProfile, 28);
    this.applyAppleLobes(topShellGeo);

    const bottomProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, -0.42),
      new THREE.Vector2(0.22, -0.52),
      new THREE.Vector2(0.46, -0.44),
      new THREE.Vector2(0.58, -0.15),
      new THREE.Vector2(0.595, 0),
    ];
    const bottomShellGeo = new THREE.LatheGeometry(bottomProfile, 28);
    this.applyAppleLobes(bottomShellGeo);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.19,
      metalness: 0.02,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshPhysicalMaterial({
      map: fleshTex,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      side: THREE.DoubleSide,
    });
    const { topCapGeo, bottomCapGeo, topCap, bottomCap } = createCapPair(0.605, 0.605, fleshMat, 28);
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.38, 0),
      new THREE.Vector3(0.02, 0.56, 0.01),
      new THREE.Vector3(0.08, 0.72, 0.04),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 12, 0.028, 8, false);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });

    const leaf1 = createCurvedLeafGeometry(0.64, 0.62, 0.25);
    leaf1.rotateX(0.65);
    leaf1.rotateY(0.4);
    leaf1.rotateZ(-0.55);
    leaf1.translate(0.04, 0.55, 0.02);

    const leaf2 = createCurvedLeafGeometry(0.46, 0.46, 0.2);
    leaf2.rotateX(0.95);
    leaf2.rotateY(-1.85);
    leaf2.rotateZ(0.45);
    leaf2.translate(-0.02, 0.54, -0.02);

    const leavesGeo = mergeTransformedGeometries([leaf1, leaf2]);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3ba832, roughness: 0.34, metalness: 0.04 });

    [group, topHalf].forEach((target) => {
      target.add(new THREE.Mesh(stemGeo, stemMat));
      target.add(new THREE.Mesh(leavesGeo, leafMat));
    });

    const calyxGeo = new THREE.ConeGeometry(0.06, 0.05, 5);
    const calyxMat = new THREE.MeshStandardMaterial({ color: 0x45311c, roughness: 0.95 });
    [group, bottomHalf].forEach((target) => {
      const calyx = new THREE.Mesh(calyxGeo, calyxMat);
      calyx.position.set(0, -0.43, 0);
      calyx.rotation.x = Math.PI;
      target.add(calyx);
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [bodyGeo, topShellGeo, bottomShellGeo, topCapGeo, bottomCapGeo, stemGeo, leavesGeo, calyxGeo],
      materials: [bodyMat, fleshMat, stemMat, leafMat, calyxMat],
      textures: [map, fleshTex],
    };
  }

  private buildBananaTubeSegment(
    points: THREE.Vector3[],
    tStart: number,
    tEnd: number,
    tubularSegments: number,
    radialSegments: number
  ): THREE.TubeGeometry {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, tubularSegments, 0.165, radialSegments, false);
    const pos = geo.attributes.position;
    for (let i = 0; i <= tubularSegments; i++) {
      const localT = i / tubularSegments;
      const globalT = THREE.MathUtils.lerp(tStart, tEnd, localT);
      const center = curve.getPointAt(localT);
      const taper = Math.sin(Math.pow(globalT, 0.85) * Math.PI) * 0.92 + 0.16;
      const tipPinch = globalT < 0.08 ? globalT / 0.08 : globalT > 0.92 ? (1 - globalT) / 0.08 : 1;
      const scale = taper * (0.35 + 0.65 * tipPinch);

      for (let j = 0; j <= radialSegments; j++) {
        const idx = i * (radialSegments + 1) + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        const angle = (j / radialSegments) * Math.PI * 2;
        const ridge = 1 + 0.065 * Math.cos(angle * 5);
        const factor = scale * ridge;
        pos.setXYZ(idx, center.x + vx * factor, center.y + vy * factor, center.z + vz * factor);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildBanana(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map } = createBananaTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('banana', this.anisotropy, 256);

    const fullCurvePts = [
      new THREE.Vector3(-0.56, -0.32, 0),
      new THREE.Vector3(-0.22, -0.04, 0),
      new THREE.Vector3(0.18, 0.08, 0),
      new THREE.Vector3(0.55, 0.36, 0),
    ];
    const bodyGeo = this.buildBananaTubeSegment(fullCurvePts, 0, 1, 30, 12);

    const fullCurve = new THREE.CatmullRomCurve3(fullCurvePts);
    const midPt = fullCurve.getPointAt(0.5);
    const midTangent = fullCurve.getTangentAt(0.5).normalize();

    const topCurvePts = [midPt.clone(), fullCurve.getPointAt(0.74), fullCurve.getPointAt(1.0)];
    const topShellGeo = this.buildBananaTubeSegment(topCurvePts, 0.5, 1.0, 16, 12);

    const bottomCurvePts = [fullCurve.getPointAt(0.0), fullCurve.getPointAt(0.26), midPt.clone()];
    const bottomShellGeo = this.buildBananaTubeSegment(bottomCurvePts, 0.0, 0.5, 16, 12);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.33,
      metalness: 0.02,
      clearcoat: 0.3,
      clearcoatRoughness: 0.28,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshStandardMaterial({
      map: fleshTex,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const capGeo = new THREE.CircleGeometry(0.175, 16);

    const topCap = new THREE.Mesh(capGeo, fleshMat);
    topCap.position.copy(midPt);
    topCap.lookAt(midPt.clone().sub(midTangent));
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);

    const bottomCap = new THREE.Mesh(capGeo, fleshMat);
    bottomCap.position.copy(midPt);
    bottomCap.lookAt(midPt.clone().add(midTangent));
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const stemGeo = new THREE.CylinderGeometry(0.036, 0.056, 0.14, 10);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x6f7322, roughness: 0.78 });
    [group, topHalf].forEach((target) => {
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(0.61, 0.42, 0);
      stem.rotation.z = -0.78;
      target.add(stem);
    });

    const tipGeo = new THREE.ConeGeometry(0.042, 0.08, 10);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x3b2614, roughness: 0.9 });
    [group, bottomHalf].forEach((target) => {
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(-0.59, -0.35, 0);
      tip.rotation.z = 2.15;
      target.add(tip);
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [bodyGeo, topShellGeo, bottomShellGeo, capGeo, stemGeo, tipGeo],
      materials: [bodyMat, fleshMat, stemMat, tipMat],
      textures: [map, fleshTex],
    };
  }

  private buildStrawberry(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map, bumpMap } = createStrawberryTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('strawberry', this.anisotropy, 256);

    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, -0.56),
      new THREE.Vector2(0.14, -0.48),
      new THREE.Vector2(0.32, -0.24),
      new THREE.Vector2(0.46, 0.08),
      new THREE.Vector2(0.47, 0.32),
      new THREE.Vector2(0.34, 0.48),
      new THREE.Vector2(0.12, 0.52),
      new THREE.Vector2(0.001, 0.5),
    ];
    const bodyGeo = new THREE.LatheGeometry(profile, 28);

    const cutY = 0.05;
    const cutR = 0.448;
    const topShellGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(cutR, cutY),
        new THREE.Vector2(0.46, 0.08),
        new THREE.Vector2(0.47, 0.32),
        new THREE.Vector2(0.34, 0.48),
        new THREE.Vector2(0.12, 0.52),
        new THREE.Vector2(0.001, 0.5),
      ],
      24
    );
    const bottomShellGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.56),
        new THREE.Vector2(0.14, -0.48),
        new THREE.Vector2(0.32, -0.24),
        new THREE.Vector2(cutR, cutY),
      ],
      24
    );

    const bodyMat = new THREE.MeshPhysicalMaterial({
      map,
      bumpMap,
      bumpScale: 0.032,
      roughness: 0.3,
      metalness: 0.02,
      clearcoat: 0.48,
      clearcoatRoughness: 0.22,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshPhysicalMaterial({
      map: fleshTex,
      roughness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      side: THREE.DoubleSide,
    });
    const { topCapGeo, bottomCapGeo, topCap, bottomCap } = createCapPair(cutR, cutR, fleshMat, 24);
    topCap.position.y = cutY;
    bottomCap.position.y = cutY;
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const sepalGeos: THREE.BufferGeometry[] = [];
    const tiers = [
      { count: 6, tilt: 1.24, scale: 0.42, y: 0.5, phase: 0 },
      { count: 4, tilt: 0.9, scale: 0.3, y: 0.52, phase: 0.4 },
    ];
    tiers.forEach((tier) => {
      for (let i = 0; i < tier.count; i++) {
        const sepal = createCurvedLeafGeometry(tier.scale, tier.scale * 1.2, 0.22);
        sepal.rotateX(tier.tilt);
        sepal.rotateY((i / tier.count) * Math.PI * 2 + tier.phase);
        sepal.translate(0, tier.y, 0);
        sepalGeos.push(sepal);
      }
    });
    const crownGeo = mergeTransformedGeometries(sepalGeos);
    const sepalMat = new THREE.MeshStandardMaterial({ color: 0x339e2b, roughness: 0.48, metalness: 0.04 });
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.49, 0),
      new THREE.Vector3(0.03, 0.63, 0.02),
      new THREE.Vector3(0.07, 0.72, -0.02),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 10, 0.025, 8, false);

    [group, topHalf].forEach((target) => {
      target.add(new THREE.Mesh(crownGeo, sepalMat));
      target.add(new THREE.Mesh(stemGeo, sepalMat));
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [bodyGeo, topShellGeo, bottomShellGeo, topCapGeo, bottomCapGeo, crownGeo, stemGeo],
      materials: [bodyMat, fleshMat, sepalMat],
      textures: [map, bumpMap, fleshTex],
    };
  }

  private buildPineapple(): CachedFruitBlueprint {
    const group = new THREE.Group();
    const topHalf = new THREE.Group();
    const bottomHalf = new THREE.Group();

    const { map, bumpMap } = createPineappleTextures(this.anisotropy, this.textureSize);
    const fleshTex = createFruitFleshTexture('pineapple', this.anisotropy, 256);

    const points: THREE.Vector2[] = [];
    const topPoints: THREE.Vector2[] = [];
    const bottomPoints: THREE.Vector2[] = [];

    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const angle = t * Math.PI;
      const radius = Math.sin(angle) * 0.56 * (0.9 + 0.14 * Math.sin(t * Math.PI));
      const y = (t - 0.5) * 1.38;
      const pt = new THREE.Vector2(Math.max(0.001, radius), y);
      points.push(pt);
      if (i <= 9) bottomPoints.push(pt);
      if (i >= 9) topPoints.push(pt);
    }

    const bodyGeo = new THREE.LatheGeometry(points, 28);
    const topShellGeo = new THREE.LatheGeometry(topPoints, 24);
    const bottomShellGeo = new THREE.LatheGeometry(bottomPoints, 24);

    const bodyMat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.045,
      roughness: 0.46,
      metalness: 0.05,
    });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    const fleshMat = new THREE.MeshPhysicalMaterial({
      map: fleshTex,
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    });
    const cutRadius = 0.56 * 1.04;
    const { topCapGeo, bottomCapGeo, topCap, bottomCap } = createCapPair(cutRadius, cutRadius, fleshMat, 24);
    topHalf.add(new THREE.Mesh(topShellGeo, bodyMat), topCap);
    bottomHalf.add(new THREE.Mesh(bottomShellGeo, bodyMat), bottomCap);

    const crownOuterMat = new THREE.MeshStandardMaterial({
      color: 0x1e6b2d,
      roughness: 0.46,
      metalness: 0.04,
    });
    const crownInnerMat = new THREE.MeshStandardMaterial({
      color: 0x38943c,
      roughness: 0.36,
      metalness: 0.04,
    });

    const collarGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.08, 12);

    const outerLeafGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const leaf = createCurvedLeafGeometry(0.7, 0.96, 0.25);
      leaf.rotateX(0.68);
      leaf.translate(0, 0, 0.08);
      leaf.rotateY((i / 8) * Math.PI * 2);
      leaf.translate(0, 0.67, 0);
      outerLeafGeos.push(leaf);
    }
    const outerCrownGeo = mergeTransformedGeometries(outerLeafGeos);

    const innerLeafGeos: THREE.BufferGeometry[] = [];
    const innerTiers = [
      { count: 6, y: 0.72, tilt: 0.34, scale: 0.78, phase: 0.42 },
      { count: 4, y: 0.76, tilt: 0.12, scale: 0.62, phase: 0.84 },
    ];
    innerTiers.forEach((tier) => {
      for (let i = 0; i < tier.count; i++) {
        const leaf = createCurvedLeafGeometry(0.74 * tier.scale, 1.05 * tier.scale, 0.24);
        leaf.rotateX(tier.tilt);
        leaf.translate(0, 0, 0.06);
        leaf.rotateY((i / tier.count) * Math.PI * 2 + tier.phase);
        leaf.translate(0, tier.y, 0);
        innerLeafGeos.push(leaf);
      }
    });
    const innerCrownGeo = mergeTransformedGeometries(innerLeafGeos);

    [group, topHalf].forEach((target) => {
      const collar = new THREE.Mesh(collarGeo, crownOuterMat);
      collar.position.set(0, 0.66, 0);
      target.add(collar);
      target.add(new THREE.Mesh(outerCrownGeo, crownOuterMat));
      target.add(new THREE.Mesh(innerCrownGeo, crownInnerMat));
    });

    const baseScarGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.04, 10);
    const baseScarMat = new THREE.MeshStandardMaterial({ color: 0x6b4212, roughness: 0.9 });
    [group, bottomHalf].forEach((target) => {
      const baseScar = new THREE.Mesh(baseScarGeo, baseScarMat);
      baseScar.position.set(0, -0.68, 0);
      target.add(baseScar);
    });

    return {
      prototype: group,
      topHalfPrototype: topHalf,
      bottomHalfPrototype: bottomHalf,
      geometries: [
        bodyGeo,
        topShellGeo,
        bottomShellGeo,
        topCapGeo,
        bottomCapGeo,
        collarGeo,
        outerCrownGeo,
        innerCrownGeo,
        baseScarGeo,
      ],
      materials: [bodyMat, fleshMat, crownOuterMat, crownInnerMat, baseScarMat],
      textures: [map, bumpMap, fleshTex],
    };
  }

  public dispose(): void {
    this.cache.forEach((bp) => {
      bp.geometries.forEach((g) => g.dispose());
      bp.materials.forEach((m) => m.dispose());
      bp.textures.forEach((t) => t.dispose());
    });
    this.cache.clear();
  }
}
