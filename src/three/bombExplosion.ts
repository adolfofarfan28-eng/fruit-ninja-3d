import * as THREE from 'three';

interface PooledExplosion {
  active: boolean;
  age: number;
  duration: number;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  fireballMesh: THREE.Mesh;
  fireballMat: THREE.MeshStandardMaterial;
  shockwaveMesh: THREE.Mesh;
  shockwaveMat: THREE.MeshBasicMaterial;
  smokeMesh: THREE.Mesh;
  smokeMat: THREE.MeshStandardMaterial;
  flashLight: THREE.PointLight;
  spinAxis: THREE.Vector3;
}

export class BombExplosionSystem {
  public readonly group = new THREE.Group();
  private readonly pool: PooledExplosion[] = [];
  private cursor = 0;

  private readonly coreGeo: THREE.BufferGeometry;
  private readonly fireballGeo: THREE.BufferGeometry;
  private readonly shockwaveGeo: THREE.BufferGeometry;
  private readonly smokeGeo: THREE.BufferGeometry;

  constructor(poolSize = 4, lowDetail = false) {
    this.coreGeo = new THREE.SphereGeometry(0.45, lowDetail ? 12 : 20, lowDetail ? 10 : 16);
    this.fireballGeo = new THREE.IcosahedronGeometry(0.55, 1);
    this.shockwaveGeo = new THREE.TorusGeometry(0.55, 0.065, lowDetail ? 7 : 10, lowDetail ? 20 : 32);
    this.smokeGeo = new THREE.IcosahedronGeometry(0.48, lowDetail ? 0 : 1);

    for (let i = 0; i < poolSize; i++) {
      const rigGroup = new THREE.Group();
      rigGroup.visible = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMesh = new THREE.Mesh(this.coreGeo, coreMat);
      rigGroup.add(coreMesh);

      const fireballMat = new THREE.MeshStandardMaterial({
        color: 0xff5500,
        emissive: 0xff3300,
        emissiveIntensity: 3.2,
        roughness: 0.35,
        metalness: 0.05,
        flatShading: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const fireballMesh = new THREE.Mesh(this.fireballGeo, fireballMat);
      rigGroup.add(fireballMesh);

      const shockwaveMat = new THREE.MeshBasicMaterial({
        color: 0xff6b35,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shockwaveMesh = new THREE.Mesh(this.shockwaveGeo, shockwaveMat);
      rigGroup.add(shockwaveMesh);

      const smokeMat = new THREE.MeshStandardMaterial({
        color: 0x1f242d,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.7,
        roughness: 0.9,
        flatShading: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const smokeMesh = new THREE.Mesh(this.smokeGeo, smokeMat);
      rigGroup.add(smokeMesh);

      const flashLight = new THREE.PointLight(0xff5a1f, 0, 12, 1.6);
      rigGroup.add(flashLight);

      this.group.add(rigGroup);
      this.pool.push({
        active: false,
        age: 0,
        duration: 0.68,
        group: rigGroup,
        coreMesh,
        coreMat,
        fireballMesh,
        fireballMat,
        shockwaveMesh,
        shockwaveMat,
        smokeMesh,
        smokeMat,
        flashLight,
        spinAxis: new THREE.Vector3(0.4, 1, 0.3).normalize(),
      });
    }
  }

  public spawn(origin: THREE.Vector3): void {
    const slot = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.68;

    slot.group.visible = true;
    slot.group.position.copy(origin);
    slot.group.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

    slot.coreMesh.scale.setScalar(0.35);
    slot.fireballMesh.scale.setScalar(0.45);
    slot.shockwaveMesh.scale.setScalar(0.4);
    slot.shockwaveMesh.rotation.set(
      (Math.random() - 0.5) * 0.65,
      (Math.random() - 0.5) * 0.65,
      Math.random() * Math.PI
    );
    slot.smokeMesh.scale.setScalar(0.35);
    slot.smokeMesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);

    slot.coreMat.opacity = 1;
    slot.fireballMat.opacity = 0.96;
    slot.shockwaveMat.opacity = 0.95;
    slot.smokeMat.opacity = 0.72;
    slot.flashLight.intensity = 14;
  }

  public update(delta: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (!slot.active) continue;

      slot.age += delta;
      const t = Math.min(1, slot.age / slot.duration);
      if (t >= 1) {
        slot.active = false;
        slot.group.visible = false;
        slot.flashLight.intensity = 0;
        continue;
      }

      // 1. Hot inner flash core expands sharply then vanishes
      const coreEase = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
      slot.coreMesh.scale.setScalar(0.35 + coreEase * 2.1);
      slot.coreMat.opacity = Math.max(0, 1 - t * 2.3);

      // 2. Faceted 3D fireball swells & rotates
      const fireEase = 1 - Math.pow(1 - t, 2.4);
      slot.fireballMesh.scale.setScalar(0.5 + fireEase * 2.55);
      slot.fireballMesh.rotation.x += delta * 4.2;
      slot.fireballMesh.rotation.y += delta * 5.6;
      slot.fireballMat.opacity = Math.max(0, 1 - Math.pow(t, 1.35));
      slot.fireballMat.emissiveIntensity = 3.4 * (1 - t * 0.7);

      // 3. Tilted 3D shockwave ring shoots outward
      const ringEase = 1 - Math.pow(1 - t, 3);
      slot.shockwaveMesh.scale.setScalar(0.45 + ringEase * 4.3);
      slot.shockwaveMat.opacity = Math.max(0, (1 - t) * 0.95);

      // 4. Dark ember smoke shell expands slightly slower
      const smokeEase = 1 - Math.pow(1 - t, 1.8);
      slot.smokeMesh.scale.setScalar(0.4 + smokeEase * 3.1);
      slot.smokeMesh.rotation.y -= delta * 2.4;
      slot.smokeMesh.rotation.z += delta * 1.9;
      slot.smokeMat.opacity = Math.max(0, 0.72 * (1 - Math.pow(t, 1.7)));

      // 5. Dynamic 3D PointLight flash
      slot.flashLight.intensity = 15 * Math.pow(1 - t, 2.2);
    }
  }

  public clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      slot.active = false;
      slot.group.visible = false;
      slot.flashLight.intensity = 0;
    }
  }

  public dispose(): void {
    this.coreGeo.dispose();
    this.fireballGeo.dispose();
    this.shockwaveGeo.dispose();
    this.smokeGeo.dispose();
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      slot.coreMat.dispose();
      slot.fireballMat.dispose();
      slot.shockwaveMat.dispose();
      slot.smokeMat.dispose();
    }
  }
}
