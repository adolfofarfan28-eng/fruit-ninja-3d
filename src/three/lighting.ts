import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface LightingRig {
  keyLight: THREE.DirectionalLight;
  dispose: () => void;
}

export function setupStudioArcadeLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): LightingRig {
  // Background & matching horizon fog
  const bgColor = new THREE.Color(0x070a12);
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(0x070a12, 0.052);

  // Mandatory Studio Environment Reflection (RoomEnvironment via PMREMGenerator)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.72;
  pmremGenerator.dispose();

  // 1. Cool sky / deep obsidian ground HemisphereLight fill
  const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x090d16, 0.65);
  hemiLight.position.set(0, 12, 0);
  scene.add(hemiLight);

  // 2. Warm Key Light with tight orthographic shadow frustum
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
  keyLight.position.set(4.5, 8.5, 5.5);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    const d = 6.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 3;
  }
  scene.add(keyLight);

  // 3. Electric Cyan Rim Light (left-rear) for arcade edge separation
  const cyanRim = new THREE.DirectionalLight(0x22d3ee, 1.45);
  cyanRim.position.set(-6.5, 3.2, -4.5);
  scene.add(cyanRim);

  // 4. Crimson-Amber Rim Light (right-rear) for warm arcade contrast
  const warmRim = new THREE.DirectionalLight(0xf97316, 1.55);
  warmRim.position.set(6.0, 2.5, -5.0);
  scene.add(warmRim);

  // 5. Subtle upward floor bounce light from the glowing arcade dais
  const daisBounce = new THREE.PointLight(0xf59e0b, 2.4, 9.5, 2);
  daisBounce.position.set(0, -1.6, -0.3);
  scene.add(daisBounce);

  return {
    keyLight,
    dispose: () => {
      envTex.dispose();
    },
  };
}
