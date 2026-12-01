import * as THREE from 'three';

export interface CanvasRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PointerCoords {
  cssX: number;
  cssY: number;
  ndcX: number;
  ndcY: number;
}

export interface DetectableSliceTarget {
  id: number;
  group: THREE.Group;
  localCenter: THREE.Vector3;
  worldRadius: number;
  sliced: boolean;
}

export interface SliceDetectionResult {
  hits: Array<{
    target: DetectableSliceTarget;
    screenX: number;
    screenY: number;
    via: 'raycaster' | 'segment3d' | 'segment2d';
  }>;
  raycasterHits: number;
  segmentHits: number;
}

// Pre-allocated math helpers (zero GC in loop)
const _rayNdc = new THREE.Vector2();
const _worldCenter = new THREE.Vector3();
const _projCenter = new THREE.Vector3();
const _projRim = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _plane = new THREE.Plane();
const _rayA = new THREE.Ray();
const _rayB = new THREE.Ray();
const _unprojA = new THREE.Vector3();
const _unprojB = new THREE.Vector3();
const _hit3dA = new THREE.Vector3();
const _hit3dB = new THREE.Vector3();
const _ab3d = new THREE.Vector3();
const _ap3d = new THREE.Vector3();
const _closest3d = new THREE.Vector3();

export function clientToCanvasCoords(
  clientX: number,
  clientY: number,
  rect: CanvasRect
): PointerCoords {
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const cssX = clientX - rect.left;
  const cssY = clientY - rect.top;
  return {
    cssX,
    cssY,
    ndcX: (cssX / width) * 2 - 1,
    ndcY: -(cssY / height) * 2 + 1,
  };
}

export function cssToNdc(cssX: number, cssY: number, width: number, height: number): { ndcX: number; ndcY: number } {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  return {
    ndcX: (cssX / w) * 2 - 1,
    ndcY: -(cssY / h) * 2 + 1,
  };
}

export function distPointToSegment2DSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

export function distPointToSegment3DSq(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3
): number {
  _ab3d.subVectors(b, a);
  const lenSq = _ab3d.lengthSq();
  if (lenSq < 1e-8) {
    return p.distanceToSquared(a);
  }
  _ap3d.subVectors(p, a);
  const t = THREE.MathUtils.clamp(_ap3d.dot(_ab3d) / lenSq, 0, 1);
  _closest3d.copy(a).addScaledVector(_ab3d, t);
  return p.distanceToSquared(_closest3d);
}

export function stampDetectableId(root: THREE.Object3D, id: number): void {
  root.userData.sliceItemId = id;
  root.traverse((child) => {
    child.userData.sliceItemId = id;
  });
}

export function detectSlicedTargets(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  canvasWidth: number,
  canvasHeight: number,
  camera: THREE.Camera,
  raycaster: THREE.Raycaster,
  targets: DetectableSliceTarget[],
  slicedInStroke: Set<number>
): SliceDetectionResult {
  const width = Math.max(1, canvasWidth);
  const height = Math.max(1, canvasHeight);

  // Ensure camera & target world matrices are up-to-date before Raycaster + projections
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  const detectableRoots: THREE.Object3D[] = [];
  const targetById = new Map<number, DetectableSliceTarget>();

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (t.sliced || slicedInStroke.has(t.id)) continue;
    t.group.updateMatrixWorld(true);
    detectableRoots.push(t.group);
    targetById.set(t.id, t);
  }

  if (detectableRoots.length === 0) {
    return { hits: [], raycasterHits: 0, segmentHits: 0 };
  }

  const hits: SliceDetectionResult['hits'] = [];
  const hitIdsThisCall = new Set<number>();
  let raycasterHits = 0;
  let segmentHits = 0;

  // 1. Sub-stepped THREE.Raycaster along the full trajectory segment [A -> B]
  const segLen = Math.hypot(bx - ax, by - ay);
  const steps = Math.min(20, Math.max(2, Math.ceil(segLen / 10)));

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const sx = ax + (bx - ax) * t;
    const sy = ay + (by - ay) * t;
    const { ndcX, ndcY } = cssToNdc(sx, sy, width, height);
    _rayNdc.set(ndcX, ndcY);

    raycaster.setFromCamera(_rayNdc, camera);
    const intersections = raycaster.intersectObjects(detectableRoots, true);

    for (let k = 0; k < intersections.length; k++) {
      const hitObj = intersections[k].object;
      const itemId = hitObj.userData.sliceItemId as number | undefined;
      if (itemId === undefined || hitIdsThisCall.has(itemId)) continue;

      const target = targetById.get(itemId);
      if (!target) continue;

      hitIdsThisCall.add(itemId);
      raycasterHits += 1;

      _worldCenter.copy(target.localCenter).applyMatrix4(target.group.matrixWorld);
      _projCenter.copy(_worldCenter).project(camera);
      const projX = (_projCenter.x * 0.5 + 0.5) * width;
      const projY = (-_projCenter.y * 0.5 + 0.5) * height;

      hits.push({
        target,
        screenX: projX,
        screenY: projY,
        via: 'raycaster',
      });
    }
  }

  // 2. Swept segment vs 3D & 2D bounding-sphere collision (catches ultra-fast swipes & silhouettes)
  _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  camera.getWorldDirection(_camForward);

  const ndcA = cssToNdc(ax, ay, width, height);
  const ndcB = cssToNdc(bx, by, width, height);

  _unprojA.set(ndcA.ndcX, ndcA.ndcY, 0.5).unproject(camera);
  _rayA.origin.copy(camera.position);
  _rayA.direction.copy(_unprojA).sub(camera.position).normalize();

  _unprojB.set(ndcB.ndcX, ndcB.ndcY, 0.5).unproject(camera);
  _rayB.origin.copy(camera.position);
  _rayB.direction.copy(_unprojB).sub(camera.position).normalize();

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (target.sliced || slicedInStroke.has(target.id) || hitIdsThisCall.has(target.id)) continue;

    _worldCenter.copy(target.localCenter).applyMatrix4(target.group.matrixWorld);
    _projCenter.copy(_worldCenter).project(camera);
    if (_projCenter.z < -1 || _projCenter.z > 1) continue;

    const projX = (_projCenter.x * 0.5 + 0.5) * width;
    const projY = (-_projCenter.y * 0.5 + 0.5) * height;

    // 2A. 3D ray-plane segment vs world bounding sphere
    _plane.setFromNormalAndCoplanarPoint(_camForward, _worldCenter);
    const hasHitA = _rayA.intersectPlane(_plane, _hit3dA) !== null;
    const hasHitB = _rayB.intersectPlane(_plane, _hit3dB) !== null;

    const effectiveWorldRadius = target.worldRadius * 1.15;
    let hitVia: 'segment3d' | 'segment2d' | null = null;

    if (hasHitA && hasHitB) {
      const dist3dSq = distPointToSegment3DSq(_worldCenter, _hit3dA, _hit3dB);
      if (dist3dSq <= effectiveWorldRadius * effectiveWorldRadius) {
        hitVia = 'segment3d';
      }
    }

    // 2B. 2D screen-projected segment vs projected bounding circle
    if (!hitVia) {
      _projRim.copy(_worldCenter).addScaledVector(_camRight, target.worldRadius).project(camera);
      const rx = (_projRim.x * 0.5 + 0.5) * width;
      const ry = (-_projRim.y * 0.5 + 0.5) * height;
      const screenRadius = Math.max(26, Math.hypot(rx - projX, ry - projY) * 1.16);
      const dist2dSq = distPointToSegment2DSq(projX, projY, ax, ay, bx, by);
      if (dist2dSq <= screenRadius * screenRadius) {
        hitVia = 'segment2d';
      }
    }

    if (hitVia) {
      hitIdsThisCall.add(target.id);
      segmentHits += 1;
      hits.push({
        target,
        screenX: projX,
        screenY: projY,
        via: hitVia,
      });
    }
  }

  return { hits, raycasterHits, segmentHits };
}
