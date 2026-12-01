import * as THREE from 'three';
import { createDojoFloorTextures, createSoftGlowTexture } from './textures';

export interface DojoEnvironmentHandle {
  group: THREE.Group;
  particles: THREE.Points;
  haloRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  update: (elapsed: number) => void;
}

export function createDojoEnvironment(anisotropy: number): DojoEnvironmentHandle {
  const group = new THREE.Group();

  // 1. Perspective dark arcade dojo floor (extends deep to horizon)
  const { map: floorMap, roughnessMap: floorRough } = createDojoFloorTextures(anisotropy);
  const floorGeo = new THREE.PlaneGeometry(48, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMap,
    roughnessMap: floorRough,
    roughness: 0.72,
    metalness: 0.18,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.35;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Stepped circular arcade arena dais (centered under floating fruits)
  const daisMat = new THREE.MeshStandardMaterial({
    color: 0x101726,
    roughness: 0.48,
    metalness: 0.35,
  });
  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.85, 0.22, 48), daisMat);
  daisBase.position.set(0, -2.24, -0.4);
  daisBase.receiveShadow = true;
  daisBase.castShadow = true;
  group.add(daisBase);

  const daisTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.45, 3.65, 0.14, 48),
    new THREE.MeshStandardMaterial({
      color: 0x161f33,
      roughness: 0.36,
      metalness: 0.45,
    })
  );
  daisTop.position.set(0, -2.07, -0.4);
  daisTop.receiveShadow = true;
  group.add(daisTop);

  // 3. Glowing arcade neon trim rings on the dais (offset slightly on Y to avoid Z-fighting)
  const outerGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.5,
  });
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.032, 12, 72), outerGlowMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.set(0, -1.99, -0.4);
  group.add(innerRing);

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.6,
    roughness: 0.25,
    metalness: 0.5,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(4.55, 0.028, 12, 72), cyanGlowMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.set(0, -2.12, -0.4);
  group.add(outerRing);

  // 4. Vertical illuminated arcade-dojo torii archway frames at multiple depths
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x141b2d,
    roughness: 0.44,
    metalness: 0.62,
  });
  const archAccentWarm = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const archAccentCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const archDepths = [
    { z: -4.8, span: 4.9, height: 5.6, accentMat: archAccentWarm },
    { z: -8.6, span: 6.8, height: 6.9, accentMat: archAccentCyan },
    { z: -12.6, span: 8.8, height: 8.2, accentMat: archAccentWarm },
  ];

  archDepths.forEach((arch) => {
    const archGroup = new THREE.Group();
    archGroup.position.set(0, -2.35, arch.z);

    // Left & right octagonal columns
    [-arch.span, arch.span].forEach((xPos) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, arch.height, 8), pillarMat);
      col.position.set(xPos, arch.height * 0.5, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      archGroup.add(col);

      // Column plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.66), pillarMat);
      plinth.position.set(xPos, 0.17, 0);
      plinth.receiveShadow = true;
      archGroup.add(plinth);

      // Vertical luminous arcade strip on inner face
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, arch.height * 0.78, 0.06), arch.accentMat);
      strip.position.set(xPos - Math.sign(xPos) * 0.21, arch.height * 0.48, 0.06);
      archGroup.add(strip);
    });

    // Overhead crossbeam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(arch.span * 2 + 1.4, 0.32, 0.38), pillarMat);
    beam.position.set(0, arch.height - 0.18, 0);
    beam.castShadow = true;
    archGroup.add(beam);

    // Top glowing trim bar
    const beamTrim = new THREE.Mesh(new THREE.BoxGeometry(arch.span * 2 + 0.8, 0.06, 0.42), arch.accentMat);
    beamTrim.position.set(0, arch.height + 0.02, 0);
    archGroup.add(beamTrim);

    group.add(archGroup);
  });

  // 5. Large tilted glowing arcade halo ring framing the center stage
  const haloGeo = new THREE.TorusGeometry(2.65, 0.045, 16, 96);
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.78,
  });
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  haloRing.position.set(0, 0.22, -2.5);
  haloRing.rotation.set(0.22, -0.18, 0);
  group.add(haloRing);

  // 6. Luminous floating arcade dojo embers (Points)
  const particleCount = 140;
  const positions = new Float32Array(particleCount * 3);
  const baseYs = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const x = (Math.random() - 0.5) * 16;
    const y = -2.0 + Math.random() * 8.5;
    const z = -11 + Math.random() * 12;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    baseYs[i] = y;
    speeds[i] = 0.25 + Math.random() * 0.55;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const glowTex = createSoftGlowTexture();
  const particleMat = new THREE.PointsMaterial({
    size: 0.22,
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffc875,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  const update = (elapsed: number) => {
    haloRing.rotation.z = elapsed * 0.14;
    haloRing.rotation.y = -0.18 + Math.sin(elapsed * 0.4) * 0.1;

    innerRing.material.emissiveIntensity = 1.6 + Math.sin(elapsed * 2.1) * 0.25;

    const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      let y = baseYs[i] + ((elapsed * speeds[i]) % 8.5);
      if (y > 6.5) y -= 8.5;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
  };

  return { group, particles, haloRing, innerRing, update };
}
