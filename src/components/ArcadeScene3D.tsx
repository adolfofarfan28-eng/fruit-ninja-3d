import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createDojoEnvironment } from '../three/dojoEnvironment';
import { BombExplosionSystem } from '../three/bombExplosion';
import {
  createBomb3D,
  disposeObject3D,
  FRUIT_CATALOG,
  FruitAssetFactory,
  FruitType,
  type ShowcaseActor,
} from '../three/fruits';
import { JuiceParticleSystem } from '../three/juiceParticles';
import { setupStudioArcadeLighting } from '../three/lighting';
import {
  clientToCanvasCoords,
  detectSlicedTargets,
  stampDetectableId,
  type DetectableSliceTarget,
} from '../three/sliceDetection';
import { createContactShadowTexture } from '../three/textures';
import {
  DIFFICULTY_LEVELS,
  getDifficultyForElapsed,
  MATCH_DURATION_SECONDS,
  type DifficultyConfig,
  type DifficultyLevelNumber,
} from '../three/difficulty';
import {
  playBombExplosion,
  playComboTrigger,
  playDifficultyUp,
  playFruitSlice,
  playGameOverSound,
  playKatanaSwipe,
  playLoseLife,
  unlockAudioSession,
} from '../utils/audio';
import type { BladePoint, ComboGlowEffect, SlashFlash } from './BladeTrailCanvas';

export type GameMode = 'menu' | 'playing' | 'gameover';

export interface SliceDiagnostics {
  motionActive: boolean;
  pointerCssX: number;
  pointerCssY: number;
  pointerNdcX: number;
  pointerNdcY: number;
  fruitsInScene: number;
  intersectionsDetected: number;
  fruitsSliced: number;
  halvesGenerated: number;
  lastDebugStage: string;
  lastError: string;
}

export interface SceneCallbacks {
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onTimeChange?: (secondsRemaining: number) => void;
  onDifficultyChange?: (config: DifficultyConfig) => void;
  onBombHit?: (remainingLives: number) => void;
  onCombo: (count: number, bonus: number) => void;
  onFirstSlice: () => void;
  onDiagnostics?: (diag: SliceDiagnostics) => void;
  onGameOver: (stats: {
    score: number;
    fruitsSliced: number;
    combosCount: number;
    bestCombo: number;
    reason: 'bomb' | 'lives' | 'time';
  }) => void;
}

interface ArcadeScene3DProps {
  mode: GameMode;
  paused?: boolean;
  sessionId: number;
  trailPointsRef: React.MutableRefObject<BladePoint[]>;
  slashFlashesRef: React.MutableRefObject<SlashFlash[]>;
  comboGlowsRef: React.MutableRefObject<ComboGlowEffect[]>;
  callbacks: SceneCallbacks;
}

interface ActiveFlyingItem extends DetectableSliceTarget {
  kind: 'fruit' | 'bomb';
  fruitType?: FruitType;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  gravity: number;
  baseScale: number;
  spawnProgress: number;
  hasEnteredScreen: boolean;
  emberLight?: THREE.PointLight;
  emberMesh?: THREE.Mesh;
}

interface ActiveSlicedHalf {
  group: THREE.Group;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  baseScale: number;
  life: number;
}

const GRAVITY = -13.5;
const MAX_LIVES = 3;
const ALL_FRUIT_TYPES = Object.values(FruitType) as FruitType[];

// Pre-allocated math helpers outside render loop (zero GC)
const _zAxis = new THREE.Vector3(0, 0, 1);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _cutQuat = new THREE.Quaternion();
const _tiltQuat = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function toCssHex(colorNum: number): string {
  return `#${colorNum.toString(16).padStart(6, '0')}`;
}

export function ArcadeScene3D({
  mode,
  paused = false,
  sessionId,
  trailPointsRef,
  slashFlashesRef,
  comboGlowsRef,
  callbacks,
}: ArcadeScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const modeRef = useRef<GameMode>(mode);
  const pausedRef = useRef<boolean>(paused);
  const callbacksRef = useRef<SceneCallbacks>(callbacks);
  const resetSessionSignalRef = useRef<() => void>(() => {});
  const endMatchSignalRef = useRef<() => void>(() => {});
  const cancelActiveStrokeSignalRef = useRef<() => void>(() => {});
  const lastStartedSessionIdRef = useRef<number>(0);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      cancelActiveStrokeSignalRef.current();
    }
  }, [paused]);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    if (mode === 'menu') {
      resetSessionSignalRef.current();
    } else if (mode === 'playing' && sessionId !== lastStartedSessionIdRef.current) {
      lastStartedSessionIdRef.current = sessionId;
      resetSessionSignalRef.current();
    } else if (mode === 'gameover') {
      endMatchSignalRef.current();
    }
  }, [mode, sessionId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobileViewport = window.innerWidth < 768 || navigator.maxTouchPoints > 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const lowDetailMobile = isMobileViewport || isSoftwareGl;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    const raycaster = new THREE.Raycaster();

    const computeCameraLayout = (width: number, height: number, activeMode: GameMode) => {
      const aspect = Math.max(0.4, width / Math.max(1, height));
      const isPortrait = aspect < 0.9;
      if (activeMode === 'menu') {
        const fov = isPortrait ? 52 : 44;
        const distance = isPortrait ? THREE.MathUtils.clamp(9.4 / Math.sqrt(aspect), 8.6, 12.6) : 7.5;
        return { aspect, fov, distance, camY: 0.95, targetY: isPortrait ? 0.15 : 0.2 };
      }
      const fov = isPortrait ? 54 : 45;
      const distance = isPortrait ? THREE.MathUtils.clamp(10.2 / Math.sqrt(aspect), 9.4, 13.4) : 8.2;
      return { aspect, fov, distance, camY: 0.85, targetY: 0.45 };
    };

    const initialLayout = computeCameraLayout(container.clientWidth, container.clientHeight, modeRef.current);
    camera.fov = initialLayout.fov;
    camera.aspect = initialLayout.aspect;
    camera.position.set(0, initialLayout.camY, initialLayout.distance);
    camera.lookAt(0, initialLayout.targetY, -0.4);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Lighting & Environment
    const lightingRig = setupStudioArcadeLighting(scene, renderer, isSoftwareGl);

    // 3D Dojo Arcade Stage
    const dojo = createDojoEnvironment(maxAnisotropy);
    scene.add(dojo.group);

    // 3D Juice Particle System (single InstancedMesh draw call, tuned for Android)
    const juiceParticles = new JuiceParticleSystem(lowDetailMobile ? 160 : 280, lowDetailMobile);
    scene.add(juiceParticles.mesh);

    // 3D Bomb Explosion System (pooled fireball, shockwave, smoke & dynamic PointLight)
    const bombExplosions = new BombExplosionSystem(lowDetailMobile ? 3 : 4, lowDetailMobile);
    scene.add(bombExplosions.group);

    // Contact shadow discs for menu showcase
    const shadowTex = createContactShadowTexture();
    const shadowMatBase = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadowGeo = new THREE.PlaneGeometry(1.4, 1.4);

    const createShadowDisc = (x: number, z: number, scale: number) => {
      const disc = new THREE.Mesh(shadowGeo, shadowMatBase.clone());
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, -1.98, z);
      disc.scale.setScalar(scale);
      scene.add(disc);
      return disc;
    };

    // Reusable Fruit Factory
    const fruitFactory = new FruitAssetFactory(maxAnisotropy, isMobileViewport || isSoftwareGl);
    fruitFactory.preloadAll();

    // === MENU SHOWCASE ACTORS ===
    const showcaseGroup = new THREE.Group();
    scene.add(showcaseGroup);
    const showcaseActors: ShowcaseActor[] = [];

    const fruitStageLayout: Array<{
      type: FruitType;
      position: THREE.Vector3;
      initialRotation: THREE.Euler;
      bobAmplitude: number;
      bobSpeed: number;
      bobPhase: number;
      spinSpeed: THREE.Vector3;
      shadowScale: number;
    }> = [
      {
        type: FruitType.Watermelon,
        position: new THREE.Vector3(0.0, 0.36, 0.45),
        initialRotation: new THREE.Euler(0.24, 0.42, -0.18),
        bobAmplitude: 0.16,
        bobSpeed: 1.45,
        bobPhase: 0.0,
        spinSpeed: new THREE.Vector3(0.22, 0.58, 0.14),
        shadowScale: 1.05,
      },
      {
        type: FruitType.Pineapple,
        position: new THREE.Vector3(-2.15, 0.28, -0.55),
        initialRotation: new THREE.Euler(0.18, -0.32, 0.22),
        bobAmplitude: 0.19,
        bobSpeed: 1.25,
        bobPhase: 1.4,
        spinSpeed: new THREE.Vector3(0.15, -0.48, 0.16),
        shadowScale: 0.95,
      },
      {
        type: FruitType.Apple,
        position: new THREE.Vector3(2.05, 0.42, -0.35),
        initialRotation: new THREE.Euler(-0.18, 0.2, -0.24),
        bobAmplitude: 0.17,
        bobSpeed: 1.65,
        bobPhase: 2.3,
        spinSpeed: new THREE.Vector3(0.26, 0.64, -0.18),
        shadowScale: 0.85,
      },
      {
        type: FruitType.Orange,
        position: new THREE.Vector3(-1.35, 1.38, -1.55),
        initialRotation: new THREE.Euler(0.32, 0.5, 0.16),
        bobAmplitude: 0.15,
        bobSpeed: 1.5,
        bobPhase: 3.7,
        spinSpeed: new THREE.Vector3(-0.26, 0.54, 0.22),
        shadowScale: 0.68,
      },
      {
        type: FruitType.Banana,
        position: new THREE.Vector3(1.42, -0.66, 0.72),
        initialRotation: new THREE.Euler(0.35, -0.4, 0.52),
        bobAmplitude: 0.14,
        bobSpeed: 1.8,
        bobPhase: 4.5,
        spinSpeed: new THREE.Vector3(0.32, -0.52, 0.28),
        shadowScale: 0.75,
      },
      {
        type: FruitType.Strawberry,
        position: new THREE.Vector3(-1.38, -0.62, 0.85),
        initialRotation: new THREE.Euler(0.22, 0.12, -0.28),
        bobAmplitude: 0.15,
        bobSpeed: 1.9,
        bobPhase: 0.85,
        spinSpeed: new THREE.Vector3(-0.22, 0.7, 0.24),
        shadowScale: 0.68,
      },
    ];

    fruitStageLayout.forEach((cfg) => {
      const fruit = fruitFactory.createFruitInstance(cfg.type);
      fruit.group.rotation.copy(cfg.initialRotation);
      fruit.group.position.copy(cfg.position);
      showcaseGroup.add(fruit.group);

      const disc = createShadowDisc(cfg.position.x, cfg.position.z, cfg.shadowScale);
      showcaseGroup.add(disc);

      showcaseActors.push({
        group: fruit.group,
        basePosition: cfg.position,
        bobAmplitude: cfg.bobAmplitude,
        bobSpeed: cfg.bobSpeed,
        bobPhase: cfg.bobPhase,
        spinSpeed: cfg.spinSpeed,
        shadowDisc: disc,
      });
    });

    const menuBomb = createBomb3D(maxAnisotropy);
    menuBomb.group.scale.setScalar(0.88);
    menuBomb.group.rotation.set(0.12, 0.15, -0.15);
    menuBomb.group.position.set(1.52, 1.38, -1.75);
    showcaseGroup.add(menuBomb.group);
    const menuBombShadow = createShadowDisc(1.52, -1.75, 0.72);
    showcaseGroup.add(menuBombShadow);

    showcaseActors.push({
      group: menuBomb.group,
      basePosition: new THREE.Vector3(1.52, 1.38, -1.75),
      bobAmplitude: 0.12,
      bobSpeed: 1.3,
      bobPhase: 5.1,
      spinSpeed: new THREE.Vector3(0.1, -0.34, 0.08),
      shadowDisc: menuBombShadow,
      emberLight: menuBomb.emberLight,
      emberMesh: menuBomb.emberMesh,
    });

    // === ACTIVE GAMEPLAY STATE ===
    const gameplayGroup = new THREE.Group();
    scene.add(gameplayGroup);

    const activeItems: ActiveFlyingItem[] = [];
    const activeHalves: ActiveSlicedHalf[] = [];
    let nextItemId = 1;
    let waveTimer = 0.25;
    let waveCount = 0;
    let score = 0;
    let lives = MAX_LIVES;
    let timeRemaining = MATCH_DURATION_SECONDS;
    let lastPublishedSecond = MATCH_DURATION_SECONDS;
    let currentDifficultyLevel: DifficultyLevelNumber = 1;
    let matchEnded = false;
    let fruitsSliced = 0;
    let combosCount = 0;
    let bestComboInMatch = 0;
    let firstSliceReported = false;
    let shakeIntensity = 0;
    let camZoomPunch = 0;
    let camTiltImpulse = 0;
    let comboCount = 0;
    let comboWindowTimer = 0;
    let lastComboScreenX = 0;
    let lastComboScreenY = 0;
    const lastComboWorldPos = new THREE.Vector3();

    // Live Diagnostics State
    const diagnostics: SliceDiagnostics = {
      motionActive: false,
      pointerCssX: 0,
      pointerCssY: 0,
      pointerNdcX: 0,
      pointerNdcY: 0,
      fruitsInScene: 0,
      intersectionsDetected: 0,
      fruitsSliced: 0,
      halvesGenerated: 0,
      lastDebugStage: 'En espera',
      lastError: 'Ninguno',
    };
    let lastDiagEmitAt = 0;

    const emitDiagnostics = (force = false) => {
      const cb = callbacksRef.current.onDiagnostics;
      if (!cb) return;
      const now = performance.now();
      if (!force && now - lastDiagEmitAt < 80) return;
      lastDiagEmitAt = now;

      let uncutFruits = 0;
      for (let i = 0; i < activeItems.length; i++) {
        if (!activeItems[i].sliced && activeItems[i].kind === 'fruit') {
          uncutFruits += 1;
        }
      }
      diagnostics.fruitsInScene = uncutFruits;
      diagnostics.fruitsSliced = fruitsSliced;
      cb({ ...diagnostics });
    };

    const clearGameplayObjects = () => {
      for (const item of activeItems) {
        gameplayGroup.remove(item.group);
        if (item.kind === 'bomb') {
          disposeObject3D(item.group);
        }
      }
      activeItems.length = 0;

      for (const half of activeHalves) {
        gameplayGroup.remove(half.group);
      }
      activeHalves.length = 0;

      juiceParticles.clear();
      bombExplosions.clear();
      trailPointsRef.current.length = 0;
      slashFlashesRef.current.length = 0;
      comboGlowsRef.current.length = 0;
    };

    const clearPendingItemsOnGameOver = () => {
      matchEnded = true;
      waveTimer = Number.POSITIVE_INFINITY;
      comboCount = 0;
      comboWindowTimer = 0;
      activeSlicePointerId = null;
      activePointerHasButton1 = false;
      slicedInCurrentStroke.clear();
      trailPointsRef.current.length = 0;

      for (const item of activeItems) {
        gameplayGroup.remove(item.group);
        if (item.kind === 'bomb') {
          disposeObject3D(item.group);
        }
      }
      activeItems.length = 0;
      diagnostics.motionActive = false;
      emitDiagnostics(true);
    };

    const resetGameplaySession = () => {
      clearGameplayObjects();
      score = 0;
      lives = MAX_LIVES;
      timeRemaining = MATCH_DURATION_SECONDS;
      lastPublishedSecond = MATCH_DURATION_SECONDS;
      currentDifficultyLevel = 1;
      matchEnded = false;
      fruitsSliced = 0;
      combosCount = 0;
      bestComboInMatch = 0;
      firstSliceReported = false;
      comboCount = 0;
      comboWindowTimer = 0;
      waveTimer = 0.25;
      waveCount = 0;
      shakeIntensity = 0;
      camZoomPunch = 0;
      camTiltImpulse = 0;
      activeSlicePointerId = null;
      activePointerHasButton1 = false;
      slicedInCurrentStroke.clear();
      diagnostics.motionActive = false;
      diagnostics.intersectionsDetected = 0;
      diagnostics.fruitsInScene = 0;
      diagnostics.fruitsSliced = 0;
      diagnostics.halvesGenerated = 0;
      diagnostics.lastDebugStage = 'En espera';
      diagnostics.lastError = 'Ninguno';
      showcaseGroup.visible = modeRef.current === 'menu';
      callbacksRef.current.onLivesChange(MAX_LIVES);
      callbacksRef.current.onTimeChange?.(MATCH_DURATION_SECONDS);
      callbacksRef.current.onDifficultyChange?.(DIFFICULTY_LEVELS[1]);
      emitDiagnostics(true);
    };

    resetSessionSignalRef.current = resetGameplaySession;
    endMatchSignalRef.current = clearPendingItemsOnGameOver;
    showcaseGroup.visible = modeRef.current === 'menu';

    const getVisiblePlayBounds = () => {
      const dist = camera.position.z;
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
      const halfW = halfH * camera.aspect;
      return { halfW, halfH };
    };

    const spawnWave = () => {
      waveCount += 1;
      const { halfW, halfH } = getVisiblePlayBounds();
      const elapsedMatch = Math.max(0, MATCH_DURATION_SECONDS - timeRemaining);
      const diff = getDifficultyForElapsed(elapsedMatch);
      const itemCount = THREE.MathUtils.randInt(diff.minItemsPerWave, diff.maxItemsPerWave);

      // Progressive bomb probability and bounded count per wave
      let bombCount = Math.random() < diff.bombChance ? 1 : 0;
      if (
        bombCount === 1 &&
        diff.maxBombsPerWave >= 2 &&
        itemCount >= 4 &&
        Math.random() < (diff.level >= 4 ? 0.55 : 0.38)
      ) {
        bombCount = 2;
      }
      const minFruits = itemCount >= 4 ? 2 : 1;
      bombCount = Math.min(bombCount, diff.maxBombsPerWave, Math.max(0, itemCount - minFruits));

      const bombSlots = new Set<number>();
      while (bombSlots.size < bombCount) {
        bombSlots.add(Math.floor(Math.random() * itemCount));
      }

      const s = diff.speedMultiplier;
      const spinS = diff.spinMultiplier;
      const effectiveGravity = GRAVITY * s * s;

      for (let i = 0; i < itemCount; i++) {
        const shouldSpawnBomb = bombSlots.has(i);

        const spawnX = THREE.MathUtils.randFloat(-halfW * 0.68, halfW * 0.68);
        const spawnY = -halfH - 0.95 - i * 0.35;
        const spawnZ = THREE.MathUtils.randFloat(-0.65, 0.75);

        const peakY = THREE.MathUtils.randFloat(halfH * 0.22, halfH * 0.72);
        const vy = Math.sqrt(2 * Math.abs(effectiveGravity) * Math.max(2.0, peakY - spawnY));
        const vx =
          -Math.sign(spawnX || 1) *
          THREE.MathUtils.randFloat(0.45, Math.max(0.8, halfW * 0.42)) *
          s;
        const vz = THREE.MathUtils.randFloat(-0.35, 0.35) * s;

        if (shouldSpawnBomb) {
          const itemId = nextItemId++;
          const bomb = createBomb3D(maxAnisotropy);
          const bombBaseScale = 0.88;
          bomb.group.scale.setScalar(bombBaseScale * 0.2);
          bomb.group.position.set(spawnX, spawnY, spawnZ);
          stampDetectableId(bomb.group, itemId);
          gameplayGroup.add(bomb.group);
          activeItems.push({
            id: itemId,
            kind: 'bomb',
            group: bomb.group,
            localCenter: new THREE.Vector3(0, 0.05, 0),
            worldRadius: 0.56,
            velocity: new THREE.Vector3(vx, vy, vz),
            angularVelocity: new THREE.Vector3(
              THREE.MathUtils.randFloat(-2.6, 2.6) * spinS,
              THREE.MathUtils.randFloat(-3.0, 3.0) * spinS,
              THREE.MathUtils.randFloat(-2.2, 2.2) * spinS
            ),
            gravity: effectiveGravity,
            baseScale: bombBaseScale,
            spawnProgress: 0.2,
            sliced: false,
            hasEnteredScreen: false,
            emberLight: bomb.emberLight,
            emberMesh: bomb.emberMesh,
          });
        } else {
          const itemId = nextItemId++;
          const fruitType = ALL_FRUIT_TYPES[Math.floor(Math.random() * ALL_FRUIT_TYPES.length)];
          const fruit = fruitFactory.createFruitInstance(fruitType);
          const fruitBaseScale = fruit.metadata.defaultScale;
          fruit.group.scale.setScalar(fruitBaseScale * 0.2);
          fruit.group.position.set(spawnX, spawnY, spawnZ);
          fruit.group.rotation.set(
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2
          );
          stampDetectableId(fruit.group, itemId);
          gameplayGroup.add(fruit.group);

          activeItems.push({
            id: itemId,
            kind: 'fruit',
            fruitType,
            group: fruit.group,
            localCenter: fruit.boundingCenter,
            worldRadius: fruit.boundingRadius * fruit.metadata.defaultScale,
            velocity: new THREE.Vector3(vx, vy, vz),
            angularVelocity: new THREE.Vector3(
              THREE.MathUtils.randFloat(-3.4, 3.4) * spinS,
              THREE.MathUtils.randFloat(-4.2, 4.2) * spinS,
              THREE.MathUtils.randFloat(-3.0, 3.0) * spinS
            ),
            gravity: effectiveGravity,
            baseScale: fruitBaseScale,
            spawnProgress: 0.2,
            sliced: false,
            hasEnteredScreen: false,
          });
        }
      }
      emitDiagnostics(true);
    };

    const flushComboIfReady = () => {
      if (comboCount >= 3) {
        const bonus = comboCount * 10;
        score += bonus;
        combosCount += 1;
        bestComboInMatch = Math.max(bestComboInMatch, comboCount);
        playComboTrigger(comboCount);
        juiceParticles.spawnComboGlow(lastComboWorldPos, lowDetailMobile ? 14 : 22);
        comboGlowsRef.current.push({
          x: lastComboScreenX,
          y: lastComboScreenY,
          count: comboCount,
          bornAt: performance.now(),
        });
        camZoomPunch = prefersReducedMotion ? -0.08 : -0.44;
        callbacksRef.current.onScoreChange(score);
        callbacksRef.current.onCombo(comboCount, bonus);
      }
      comboCount = 0;
      comboWindowTimer = 0;
    };

    const detonateBomb = (
      bomb: ActiveFlyingItem,
      screenX: number,
      screenY: number,
      dx: number,
      dy: number
    ) => {
      if (bomb.sliced) return;
      bomb.sliced = true;

      const cutAngleScreen = Math.atan2(dy, dx);
      const slashLen = Math.max(1, Math.hypot(dx, dy));
      const dirX = dx / slashLen;
      const dirY = -dy / slashLen;

      gameplayGroup.remove(bomb.group);
      bombExplosions.spawn(bomb.group.position);
      const fireCount = lowDetailMobile ? 28 : 42;
      const sparkCount = lowDetailMobile ? 16 : 24;
      const smokeCount = lowDetailMobile ? 12 : 18;
      juiceParticles.spawnBurst(bomb.group.position, 0xff4500, dirX, dirY, fireCount, 1.55, 0xff9900);
      juiceParticles.spawnBurst(bomb.group.position, 0xffd040, -dirX, -dirY, sparkCount, 1.25);
      juiceParticles.spawnBurst(bomb.group.position, 0x262930, 0, 0.6, smokeCount, 0.95);
      disposeObject3D(bomb.group);

      comboCount = 0;
      comboWindowTimer = 0;
      lives = Math.max(0, lives - 1);

      slashFlashesRef.current.push({
        x: screenX,
        y: screenY,
        angle: cutAngleScreen,
        color: '#ef4444',
        accentColor: '#fb923c',
        label: '¡BOOM!',
        bornAt: performance.now(),
      });

      shakeIntensity = prefersReducedMotion ? 0.18 : 0.72;
      camZoomPunch = prefersReducedMotion ? 0.1 : 0.45;
      playBombExplosion();
      playLoseLife();
      callbacksRef.current.onLivesChange(lives);
      callbacksRef.current.onBombHit?.(lives);
      emitDiagnostics(true);

      if (lives <= 0 && !matchEnded) {
        clearPendingItemsOnGameOver();
        camZoomPunch = prefersReducedMotion ? 0.12 : 0.58;
        playGameOverSound('lives');
        callbacksRef.current.onGameOver({
          score,
          fruitsSliced,
          combosCount,
          bestCombo: bestComboInMatch,
          reason: 'lives',
        });
      }
    };

    const cutFruit = (
      fruit: ActiveFlyingItem,
      screenX: number,
      screenY: number,
      dx: number,
      dy: number
    ) => {
      if (fruit.sliced || !fruit.fruitType) return;
      fruit.sliced = true;

      const cutAngleScreen = Math.atan2(dy, dx);
      const cutWorldAngle = Math.atan2(-dy, dx);
      const slashLen = Math.max(1, Math.hypot(dx, dy));
      const dirX = dx / slashLen;
      const dirY = -dy / slashLen;
      const metadata = FRUIT_CATALOG[fruit.fruitType];

      // 1. Remove original whole fruit model
      gameplayGroup.remove(fruit.group);

      // 2. Spawn 2 genuine 3D split halves oriented so both inner flesh faces tilt toward camera (+Z)
      const halves = fruitFactory.createFruitHalves(fruit.fruitType);
      const pos = fruit.group.position;

      _cutQuat.setFromAxisAngle(_zAxis, cutWorldAngle);
      _tiltQuat.setFromAxisAngle(_xAxis, -0.45);
      halves.topHalf.position.copy(pos);
      halves.topHalf.quaternion.copy(_cutQuat).multiply(_tiltQuat);

      halves.bottomHalf.position.copy(pos);
      _tiltQuat.setFromAxisAngle(_xAxis, 0.45);
      halves.bottomHalf.quaternion.copy(_cutQuat).multiply(_tiltQuat);

      gameplayGroup.add(halves.topHalf);
      gameplayGroup.add(halves.bottomHalf);

      const perpX = -Math.sin(cutWorldAngle);
      const perpY = Math.cos(cutWorldAngle);
      const sepSpeed = 3.05;

      activeHalves.push({
        group: halves.topHalf,
        velocity: new THREE.Vector3(
          fruit.velocity.x * 0.5 + perpX * sepSpeed + dirX * 0.6,
          Math.max(1.8, fruit.velocity.y * 0.45 + 1.6) + perpY * sepSpeed * 0.55,
          fruit.velocity.z + 0.55
        ),
        angularVelocity: new THREE.Vector3(
          THREE.MathUtils.randFloat(2.5, 4.5),
          THREE.MathUtils.randFloat(-2.5, 2.5),
          THREE.MathUtils.randFloat(2.0, 4.2)
        ),
        baseScale: halves.topHalf.scale.x,
        life: 2.5,
      });

      activeHalves.push({
        group: halves.bottomHalf,
        velocity: new THREE.Vector3(
          fruit.velocity.x * 0.5 - perpX * sepSpeed + dirX * 0.6,
          Math.max(0.8, fruit.velocity.y * 0.45 + 0.9) - perpY * sepSpeed * 0.55,
          fruit.velocity.z - 0.55
        ),
        angularVelocity: new THREE.Vector3(
          THREE.MathUtils.randFloat(-4.5, -2.5),
          THREE.MathUtils.randFloat(-2.5, 2.5),
          THREE.MathUtils.randFloat(-4.2, -2.0)
        ),
        baseScale: halves.bottomHalf.scale.x,
        life: 2.5,
      });

      // 3. Spawn 3D juice particle burst + colorful accent droplets
      juiceParticles.spawnBurst(
        pos,
        metadata.juiceColor,
        dirX,
        dirY,
        lowDetailMobile ? 18 : 28,
        1.08,
        metadata.accentColor
      );

      // 4. Score, Combo & Visual Slash Flash
      score += metadata.points;
      fruitsSliced += 1;
      comboCount += 1;
      comboWindowTimer = 0.26;
      lastComboScreenX = screenX;
      lastComboScreenY = screenY;
      lastComboWorldPos.copy(pos);

      if (!firstSliceReported) {
        firstSliceReported = true;
        callbacksRef.current.onFirstSlice();
      }

      slashFlashesRef.current.push({
        x: screenX,
        y: screenY,
        angle: cutAngleScreen,
        color: metadata.isSpecial ? '#fde047' : toCssHex(metadata.juiceColor),
        accentColor: toCssHex(metadata.accentColor),
        label: metadata.isSpecial ? `+${metadata.points} ★` : `+${metadata.points}`,
        bornAt: performance.now(),
      });

      diagnostics.halvesGenerated += 2;
      diagnostics.lastDebugStage = 'MITADES GENERADAS';
      console.log('[FRUIT NINJA 3D] CORTE EJECUTADO:', metadata.label);
      console.log('[FRUIT NINJA 3D] MITADES GENERADAS:', halves.topHalf.name || fruit.fruitType, 'x2');

      shakeIntensity = Math.max(shakeIntensity, prefersReducedMotion ? 0.02 : 0.08);
      if (metadata.isSpecial) {
        camZoomPunch = Math.min(camZoomPunch, prefersReducedMotion ? -0.05 : -0.18);
      }
      playFruitSlice(comboCount, Boolean(metadata.isSpecial));
      callbacksRef.current.onScoreChange(score);
      emitDiagnostics(true);
    };

    // === POINTER EVENTS FOR MENU DRAG OR GAMEPLAY SLICING ===
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    const orbitTarget = { yaw: 0, pitch: 0 };
    const orbitCurrent = { yaw: 0, pitch: 0 };
    let isMenuDragging = false;
    let lastMenuDragX = 0;
    let lastMenuDragY = 0;

    let activeSlicePointerId: number | null = null;
    let activePointerHasButton1 = false;
    let prevSliceX = 0;
    let prevSliceY = 0;
    const slicedInCurrentStroke = new Set<number>();

    const cancelActiveStroke = () => {
      activeSlicePointerId = null;
      activePointerHasButton1 = false;
      slicedInCurrentStroke.clear();
      flushComboIfReady();
      diagnostics.motionActive = false;
      emitDiagnostics(true);
    };
    cancelActiveStrokeSignalRef.current = cancelActiveStroke;

    const runCollisionCheck = (ax: number, ay: number, bx: number, by: number, rect: DOMRect) => {
      try {
        const result = detectSlicedTargets(
          ax,
          ay,
          bx,
          by,
          rect.width,
          rect.height,
          camera,
          raycaster,
          activeItems,
          slicedInCurrentStroke
        );

        if (result.hits.length > 0) {
          diagnostics.intersectionsDetected += result.hits.length;
          diagnostics.lastDebugStage = 'FRUTA DETECTADA';
          console.log('[FRUIT NINJA 3D] FRUTA DETECTADA:', result.hits.map((h) => h.via).join(', '));
          for (let i = 0; i < result.hits.length; i++) {
            const hit = result.hits[i];
            const item = hit.target as ActiveFlyingItem;
            slicedInCurrentStroke.add(item.id);
            if (item.kind === 'bomb') {
              detonateBomb(item, hit.screenX, hit.screenY, bx - ax, by - ay);
            } else {
              diagnostics.lastDebugStage = 'CORTE EJECUTADO';
              cutFruit(item, hit.screenX, hit.screenY, bx - ax, by - ay);
            }
            if (modeRef.current !== 'playing' || matchEnded) break;
          }
          emitDiagnostics(true);
        }
      } catch (err) {
        diagnostics.lastError = err instanceof Error ? err.message : String(err);
        emitDiagnostics(true);
      }
    };

    const syncRendererAndCameraSize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const layout = computeCameraLayout(w, h, modeRef.current);
      camera.fov = layout.fov;
      camera.aspect = layout.aspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2)
      );
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
    };

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const handlePointerDown = (e: PointerEvent) => {
      unlockAudioSession();
      if (modeRef.current === 'playing') {
        if (pausedRef.current || matchEnded) return;
        const targetEl = e.target as HTMLElement | null;
        if (targetEl?.closest?.('button, [role="dialog"]')) return;

        flushComboIfReady();
        activeSlicePointerId = e.pointerId;
        activePointerHasButton1 = e.pointerType === 'mouse' && (e.buttons & 1) === 1;
        const rect = renderer.domElement.getBoundingClientRect();
        const coords = clientToCanvasCoords(e.clientX, e.clientY, rect);
        prevSliceX = coords.cssX;
        prevSliceY = coords.cssY;
        slicedInCurrentStroke.clear();
        trailPointsRef.current.push({ x: coords.cssX, y: coords.cssY, bornAt: performance.now() });

        diagnostics.motionActive = true;
        diagnostics.pointerCssX = Math.round(coords.cssX);
        diagnostics.pointerCssY = Math.round(coords.cssY);
        diagnostics.pointerNdcX = Number(coords.ndcX.toFixed(3));
        diagnostics.pointerNdcY = Number(coords.ndcY.toFixed(3));
        diagnostics.lastDebugStage = 'MOVIMIENTO DETECTADO';
        console.log('[FRUIT NINJA 3D] MOVIMIENTO DETECTADO (pointerdown)', coords.ndcX.toFixed(3), coords.ndcY.toFixed(3));
        emitDiagnostics(true);
        return;
      }

      if (modeRef.current === 'menu' && e.target === renderer.domElement) {
        isMenuDragging = true;
        lastMenuDragX = e.clientX;
        lastMenuDragY = e.clientY;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (modeRef.current === 'playing') {
        if (pausedRef.current || matchEnded) return;
        // Recover cleanly only if hardware mouse previously reported button 1 held and then released outside iframe
        if (activePointerHasButton1 && e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
          if (activeSlicePointerId !== null) {
            cancelActiveStroke();
          }
          return;
        }

        if (activeSlicePointerId !== e.pointerId) return;

        const rect = renderer.domElement.getBoundingClientRect();
        const coords = clientToCanvasCoords(e.clientX, e.clientY, rect);

        diagnostics.motionActive = true;
        diagnostics.pointerCssX = Math.round(coords.cssX);
        diagnostics.pointerCssY = Math.round(coords.cssY);
        diagnostics.pointerNdcX = Number(coords.ndcX.toFixed(3));
        diagnostics.pointerNdcY = Number(coords.ndcY.toFixed(3));
        diagnostics.lastDebugStage = 'MOVIMIENTO DETECTADO';

        const segLen = Math.hypot(coords.cssX - prevSliceX, coords.cssY - prevSliceY);
        if (segLen < 1.0) {
          emitDiagnostics(false);
          return;
        }

        trailPointsRef.current.push({ x: coords.cssX, y: coords.cssY, bornAt: performance.now() });
        if (segLen > 10) {
          playKatanaSwipe();
        }
        runCollisionCheck(prevSliceX, prevSliceY, coords.cssX, coords.cssY, rect);
        prevSliceX = coords.cssX;
        prevSliceY = coords.cssY;
        emitDiagnostics(false);
        return;
      }

      if (prefersReducedMotion) return;
      if (isMenuDragging) {
        const dx = (e.clientX - lastMenuDragX) / Math.max(1, window.innerWidth);
        const dy = (e.clientY - lastMenuDragY) / Math.max(1, window.innerHeight);
        lastMenuDragX = e.clientX;
        lastMenuDragY = e.clientY;
        orbitTarget.yaw = THREE.MathUtils.clamp(orbitTarget.yaw - dx * 2.2, -0.78, 0.78);
        orbitTarget.pitch = THREE.MathUtils.clamp(orbitTarget.pitch + dy * 1.4, -0.28, 0.35);
      } else {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        pointerTarget.x = nx;
        pointerTarget.y = ny;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (activeSlicePointerId === e.pointerId) {
        activeSlicePointerId = null;
        activePointerHasButton1 = false;
        slicedInCurrentStroke.clear();
        flushComboIfReady();
        diagnostics.motionActive = false;
        emitDiagnostics(true);
      }
      isMenuDragging = false;
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (activeSlicePointerId === e.pointerId) {
        activeSlicePointerId = null;
        activePointerHasButton1 = false;
        slicedInCurrentStroke.clear();
        comboCount = 0;
        comboWindowTimer = 0;
        diagnostics.motionActive = false;
        emitDiagnostics(true);
      }
      isMenuDragging = false;
    };

    const handleWindowBlur = () => {
      activeSlicePointerId = null;
      activePointerHasButton1 = false;
      slicedInCurrentStroke.clear();
      flushComboIfReady();
      isMenuDragging = false;
      diagnostics.motionActive = false;
      emitDiagnostics(true);
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      diagnostics.lastError = 'Contexto WebGL perdido';
      emitDiagnostics(true);
    };
    const handleContextRestored = () => {
      contextLost = false;
      diagnostics.lastError = 'Ninguno';
      emitDiagnostics(true);
    };

    const resizeObserver = new ResizeObserver(() => {
      syncRendererAndCameraSize();
    });
    resizeObserver.observe(container);

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('resize', syncRendererAndCameraSize);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // === MAIN RENDER & GAMEPLAY LOOP ===
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    const lookTarget = new THREE.Vector3(0, initialLayout.targetY, -0.4);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const currentMode = modeRef.current;
      const motionScale = prefersReducedMotion ? 0.15 : 1.0;

      showcaseGroup.visible = currentMode === 'menu';

      const isPausedNow = currentMode === 'playing' && pausedRef.current;

      if (currentMode === 'menu') {
        for (let i = 0; i < showcaseActors.length; i++) {
          const actor = showcaseActors[i];
          const bobOffset =
            Math.sin(elapsed * actor.bobSpeed + actor.bobPhase) * actor.bobAmplitude * motionScale;
          const swayX =
            Math.cos(elapsed * (actor.bobSpeed * 0.65) + actor.bobPhase) * 0.06 * motionScale;

          actor.group.position.set(
            actor.basePosition.x + swayX,
            actor.basePosition.y + bobOffset,
            actor.basePosition.z
          );
          actor.group.rotation.x += actor.spinSpeed.x * delta * motionScale;
          actor.group.rotation.y += actor.spinSpeed.y * delta * motionScale;
          actor.group.rotation.z += actor.spinSpeed.z * delta * motionScale;

          if (actor.shadowDisc) {
            actor.shadowDisc.position.x = actor.basePosition.x + swayX;
            const heightFactor = 1 - bobOffset * 0.45;
            (actor.shadowDisc.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(
              0.42 * heightFactor,
              0.2,
              0.55
            );
          }

          if (actor.emberLight && actor.emberMesh) {
            actor.emberLight.intensity =
              1.6 + Math.sin(elapsed * 18) * 0.35 + Math.cos(elapsed * 29) * 0.2;
            actor.emberMesh.scale.setScalar(0.92 + Math.sin(elapsed * 22) * 0.18);
          }
        }
      } else if (!isPausedNow) {
        if (currentMode === 'playing' && !matchEnded) {
          timeRemaining = Math.max(0, timeRemaining - delta);
          const displaySeconds = Math.max(0, Math.ceil(timeRemaining));
          if (displaySeconds !== lastPublishedSecond) {
            lastPublishedSecond = displaySeconds;
            callbacksRef.current.onTimeChange?.(displaySeconds);
          }

          const nextDiff = getDifficultyForElapsed(MATCH_DURATION_SECONDS - timeRemaining);
          if (nextDiff.level > currentDifficultyLevel) {
            currentDifficultyLevel = nextDiff.level;
            camZoomPunch = prefersReducedMotion ? -0.05 : -0.26;
            camTiltImpulse = prefersReducedMotion ? 0 : 0.09;
            playDifficultyUp(nextDiff.level);
            callbacksRef.current.onDifficultyChange?.(nextDiff);
          }

          if (comboCount > 0) {
            comboWindowTimer -= delta;
            if (comboWindowTimer <= 0) {
              flushComboIfReady();
            }
          }

          waveTimer -= delta;
          if (waveTimer <= 0 && activeItems.length < nextDiff.maxActiveItems && timeRemaining > 0.35) {
            spawnWave();
            waveTimer = Math.max(1.25, nextDiff.waveIntervalSec);
          }

          if (timeRemaining <= 0) {
            flushComboIfReady();
            clearPendingItemsOnGameOver();
            camZoomPunch = prefersReducedMotion ? 0.1 : 0.55;
            playGameOverSound('time');
            callbacksRef.current.onTimeChange?.(0);
            callbacksRef.current.onGameOver({
              score,
              fruitsSliced,
              combosCount,
              bestCombo: bestComboInMatch,
              reason: 'time',
            });
          }
        }

        const { halfH } = getVisiblePlayBounds();
        const despawnY = -halfH - 1.6;

        for (let i = activeItems.length - 1; i >= 0; i--) {
          const item = activeItems[i];
          if (item.sliced) {
            activeItems.splice(i, 1);
            continue;
          }

          if (item.spawnProgress < 1) {
            item.spawnProgress = Math.min(1, item.spawnProgress + delta * 3.8);
            const popEase = 1 - Math.pow(1 - item.spawnProgress, 3);
            item.group.scale.setScalar(item.baseScale * (0.2 + 0.8 * popEase));
          }

          item.velocity.y += item.gravity * delta;
          item.group.position.addScaledVector(item.velocity, delta);
          item.group.rotation.x += item.angularVelocity.x * delta;
          item.group.rotation.y += item.angularVelocity.y * delta;
          item.group.rotation.z += item.angularVelocity.z * delta;

          if (item.group.position.y > -halfH + 0.2) {
            item.hasEnteredScreen = true;
          }

          if (item.emberLight && item.emberMesh) {
            item.emberLight.intensity =
              1.8 + Math.sin(elapsed * 20) * 0.4 + Math.cos(elapsed * 31) * 0.2;
            item.emberMesh.scale.setScalar(0.95 + Math.sin(elapsed * 24) * 0.2);
          }

          if (item.group.position.y < despawnY && item.velocity.y < 0) {
            gameplayGroup.remove(item.group);
            if (item.kind === 'bomb') {
              disposeObject3D(item.group);
            }
            activeItems.splice(i, 1);
            emitDiagnostics(true);
          }
        }

        for (let i = activeHalves.length - 1; i >= 0; i--) {
          const half = activeHalves[i];
          half.life -= delta;
          half.velocity.y += GRAVITY * delta;
          half.group.position.addScaledVector(half.velocity, delta);
          half.group.rotation.x += half.angularVelocity.x * delta;
          half.group.rotation.y += half.angularVelocity.y * delta;
          half.group.rotation.z += half.angularVelocity.z * delta;

          if (half.life < 0.45) {
            const shrink = Math.max(0.01, half.life / 0.45);
            half.group.scale.setScalar(half.baseScale * shrink);
          }

          if (half.life <= 0 || half.group.position.y < despawnY - 1.0) {
            gameplayGroup.remove(half.group);
            activeHalves.splice(i, 1);
          }
        }
      }

      if (!isPausedNow) {
        juiceParticles.update(delta);
        bombExplosions.update(delta);
        dojo.update(elapsed * motionScale);
      }

      const layout = computeCameraLayout(container.clientWidth, container.clientHeight, currentMode);
      if (camera.fov !== layout.fov) {
        camera.fov = THREE.MathUtils.damp(camera.fov, layout.fov, 6, delta);
        camera.updateProjectionMatrix();
      }

      if (currentMode === 'menu') {
        if (!isMenuDragging) {
          orbitTarget.yaw = THREE.MathUtils.damp(orbitTarget.yaw, 0, 1.2, delta);
          orbitTarget.pitch = THREE.MathUtils.damp(orbitTarget.pitch, 0, 1.2, delta);
        }
        pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, pointerTarget.x, 3.5, delta);
        pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, pointerTarget.y, 3.5, delta);
        orbitCurrent.yaw = THREE.MathUtils.damp(orbitCurrent.yaw, orbitTarget.yaw, 6.0, delta);
        orbitCurrent.pitch = THREE.MathUtils.damp(orbitCurrent.pitch, orbitTarget.pitch, 6.0, delta);

        const idleSwayX = Math.sin(elapsed * 0.32) * 0.36 * motionScale;
        const idleSwayY = Math.cos(elapsed * 0.42) * 0.12 * motionScale;

        const orbitRadius = layout.distance;
        const combinedYaw = orbitCurrent.yaw + pointerCurrent.x * 0.08;
        const desiredCamX = Math.sin(combinedYaw) * orbitRadius + idleSwayX;
        const desiredCamZ = -0.4 + Math.cos(combinedYaw) * orbitRadius;
        const desiredCamY = layout.camY + idleSwayY - pointerCurrent.y * 0.35 + orbitCurrent.pitch * 3.2;

        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 4.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 4.5, delta);
        lookTarget.x = THREE.MathUtils.damp(lookTarget.x, 0, 6.0, delta);
      } else if (!isPausedNow) {
        shakeIntensity = THREE.MathUtils.damp(shakeIntensity, 0, 7.2, delta);
        camZoomPunch = THREE.MathUtils.damp(camZoomPunch, 0, 4.8, delta);
        camTiltImpulse = THREE.MathUtils.damp(camTiltImpulse, 0, 5.2, delta);
        const shakeX = (Math.random() - 0.5) * 2 * shakeIntensity;
        const shakeY = (Math.random() - 0.5) * 2 * shakeIntensity;
        const shakeZ = (Math.random() - 0.5) * 0.8 * shakeIntensity;

        camera.position.x = THREE.MathUtils.damp(camera.position.x, shakeX, 22, delta);
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          layout.camY + shakeY + camTiltImpulse,
          22,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          layout.distance + shakeZ + camZoomPunch,
          10,
          delta
        );
        lookTarget.x = shakeX * 0.35;
      }

      if (!isPausedNow) {
        lookTarget.y = THREE.MathUtils.damp(lookTarget.y, layout.targetY, 5.0, delta);
        camera.lookAt(lookTarget);
      }

      if (!contextLost) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('resize', syncRendererAndCameraSize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      clearGameplayObjects();
      showcaseActors.forEach((a) => {
        if (a.shadowDisc) {
          (a.shadowDisc.material as THREE.Material).dispose();
        }
      });
      disposeObject3D(menuBomb.group);
      fruitFactory.dispose();
      juiceParticles.dispose();
      bombExplosions.dispose();
      shadowGeo.dispose();
      shadowMatBase.dispose();
      shadowTex.dispose();

      disposeObject3D(dojo.group);
      lightingRig.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [comboGlowsRef, slashFlashesRef, trailPointsRef]);

  if (webglUnavailable) {
    return (
      <div
        className="fixed inset-0 z-0 flex items-center justify-center bg-gradient-to-b from-[#0b1120] via-[#070a12] to-[#120b18]"
        aria-hidden="true"
      >
        <div className="text-center px-6">
          <p className="font-display text-xl text-amber-400">Escena 3D no disponible en este navegador</p>
          <p className="mt-2 text-sm text-slate-400">Habilita WebGL para visualizar el dojo arcade tridimensional.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`fixed inset-0 z-0 w-full h-full touch-none select-none ${
        mode === 'playing' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      }`}
      aria-hidden="true"
    />
  );
}
