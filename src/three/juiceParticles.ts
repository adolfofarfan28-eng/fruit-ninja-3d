import * as THREE from 'three';

interface JuiceParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  stretchFactor: number;
  gravityScale: number;
  color: THREE.Color;
}

const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _tempColor = new THREE.Color();

export class JuiceParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  private readonly capacity: number;
  private readonly particles: JuiceParticle[] = [];
  private cursor = 0;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;

  constructor(capacity = 220, lowDetail = false) {
    this.capacity = capacity;
    this.geometry = new THREE.SphereGeometry(0.068, lowDetail ? 5 : 7, lowDetail ? 5 : 7);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.06,
      emissive: 0x262626,
      emissiveIntensity: 0.55,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < capacity; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        baseScale: 1,
        stretchFactor: 1,
        gravityScale: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummyScale.setScalar(0);
      _dummyMatrix.compose(this.particles[i].pos, _dummyQuat, _dummyScale);
      this.mesh.setMatrixAt(i, _dummyMatrix);
      this.mesh.setColorAt(i, _tempColor.setHex(0xffffff));
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public spawnBurst(
    origin: THREE.Vector3,
    hexColor: number,
    cutDirX = 1,
    cutDirY = 0,
    count = 24,
    speedScale = 1.0,
    accentHexColor?: number
  ) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const isMicroDroplet = i % 3 === 0;
      p.active = true;
      p.pos.set(
        origin.x + (Math.random() - 0.5) * 0.28,
        origin.y + (Math.random() - 0.5) * 0.28,
        origin.z + (Math.random() - 0.5) * 0.22
      );

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (isMicroDroplet ? 3.2 + Math.random() * 4.8 : 2.4 + Math.random() * 4.1) * speedScale;
      const slashBoost = (Math.random() * 2.3) * speedScale;

      p.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed + cutDirX * slashBoost,
        Math.sin(phi) * Math.sin(theta) * speed + cutDirY * slashBoost + (isMicroDroplet ? 2.4 : 1.7),
        Math.cos(phi) * speed * 0.72
      );

      p.maxLife = isMicroDroplet ? 0.5 + Math.random() * 0.42 : 0.4 + Math.random() * 0.34;
      p.life = p.maxLife;
      p.baseScale = isMicroDroplet ? 0.34 + Math.random() * 0.48 : 0.65 + Math.random() * 1.1;
      p.stretchFactor = isMicroDroplet ? 0.04 : 0.095;
      p.gravityScale = isMicroDroplet ? 0.88 : 1.05;

      const useAccent = accentHexColor !== undefined && i % 4 === 0;
      p.color.setHex(useAccent ? accentHexColor : hexColor);
      p.color.offsetHSL((Math.random() - 0.5) * 0.04, 0.06, (Math.random() - 0.35) * 0.14);
    }
  }

  public spawnComboGlow(origin: THREE.Vector3, count = 18) {
    const comboPalette = [0xfef08a, 0xf59e0b, 0x38bdf8, 0xffffff];
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const radialSpeed = 2.2 + Math.random() * 3.4;

      p.active = true;
      p.pos.set(
        origin.x + Math.cos(angle) * 0.25,
        origin.y + Math.sin(angle) * 0.25,
        origin.z + 0.15
      );
      p.vel.set(
        Math.cos(angle) * radialSpeed,
        Math.sin(angle) * radialSpeed + 2.4,
        (Math.random() - 0.5) * 1.6
      );

      p.maxLife = 0.52 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.baseScale = 0.42 + Math.random() * 0.56;
      p.stretchFactor = 0.05;
      p.gravityScale = 0.45;
      p.color.setHex(comboPalette[i % comboPalette.length]);
    }
  }

  public update(delta: number) {
    let anyChanged = false;
    const baseGravity = -14.5;

    for (let i = 0; i < this.capacity; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      anyChanged = true;
      p.life -= delta;
      if (p.life <= 0) {
        p.active = false;
        _dummyScale.setScalar(0);
        _dummyPos.set(0, -100, 0);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        this.mesh.setMatrixAt(i, _dummyMatrix);
        continue;
      }

      p.vel.y += baseGravity * p.gravityScale * delta;
      p.vel.multiplyScalar(Math.max(0, 1 - 1.3 * delta));
      p.pos.addScaledVector(p.vel, delta);

      const t = p.life / p.maxLife;
      const s = p.baseScale * Math.pow(t, 0.62);

      const speed = p.vel.length();
      const stretch = Math.min(2.1, 1 + speed * p.stretchFactor);
      _dummyScale.set(s * 0.9, s * stretch, s * 0.9);
      _dummyMatrix.compose(p.pos, _dummyQuat, _dummyScale);
      this.mesh.setMatrixAt(i, _dummyMatrix);
      this.mesh.setColorAt(i, p.color);
    }

    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) {
        this.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.particles[i].active = false;
      _dummyScale.setScalar(0);
      _dummyPos.set(0, -100, 0);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.mesh.setMatrixAt(i, _dummyMatrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
