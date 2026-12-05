// 스펙의 벽 조각·바닥·천장·걸레받이·창틀·문짝으로 아파트 골조를 만들고 2D 선화 선을 함께 만든다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planToWorld, yawFromPlanAngle } from '../config/coords';
import {
  CEILING,
  allWallPieces,
  doorAngle,
  doorLeaf,
  leafDoorIds,
  openingSpan,
  roomRects,
  spec,
  wallFrame,
  type PlanBox,
  type Rect,
} from '../config/floorplan';
import { corridor, floorMaterialOverride } from '../config/overrides';
import { applyWorldUV, mergeByMaterial, normalizeGeometry } from '../engine/geometryUtils';
import { material, type MaterialKey } from '../engine/Materials';
import { createLineMaterial } from '../engine/ScanRevealShader';

const BASEBOARD_H = 0.08;
const BASEBOARD_T = 0.012;
const FRAME = 0.05;

export interface ApartmentShell {
  group: THREE.Group;
  /** 벽·문·창·선화. scale.y로 바닥에서 솟아오르게 한다. */
  rise: THREE.Group;
  ceilings: THREE.Mesh;
  entranceFloor: THREE.Mesh;
  /** 선화 선에 추가할 지오메트리(가구 등)를 받는다 */
  addLines(geometry: THREE.BufferGeometry): void;
  /** 0 = 닫힘, 1 = 완전히 열림 */
  setFrontDoor(t: number): void;
}

export function boxGeometry(box: PlanBox): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(box.length, box.z1 - box.z0, box.depth);
  const m = new THREE.Matrix4().compose(
    planToWorld(box.cx, box.cy, (box.z0 + box.z1) / 2),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawFromPlanAngle(box.angle), 0)),
    new THREE.Vector3(1, 1, 1),
  );
  return g.applyMatrix4(m);
}

/** 도면 직사각형 → 수평 판. faceUp이면 법선 +y(바닥), 아니면 -y(천장). */
function rectGeometry([x1, y1, x2, y2]: Rect, h: number, faceUp: boolean): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x2 - x1, y2 - y1);
  g.rotateX(faceUp ? -Math.PI / 2 : Math.PI / 2);
  const c = planToWorld((x1 + x2) / 2, (y1 + y2) / 2, h);
  return g.translate(c.x, c.y, c.z);
}

function merged(geometries: THREE.BufferGeometry[], key: MaterialKey, name: string): THREE.Mesh {
  const normalized = geometries.map(normalizeGeometry);
  const geometry = mergeGeometries(normalized);
  geometries.forEach((g) => g.dispose());
  normalized.forEach((g) => g.dispose());
  if (!geometry) throw new Error(`merge failed: ${name}`);
  applyWorldUV(geometry);
  const mesh = new THREE.Mesh(geometry, material(key));
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 창 개구부의 테두리·가운데 살·유리 상자 */
function windowBoxes(openingId: string): { frame: PlanBox[]; glass: PlanBox[] } {
  const o = spec.openings.find((x) => x.id === openingId);
  if (!o) throw new Error(`window ${openingId} missing`);
  const { a, b, center, wall } = openingSpan(o);
  const { angle } = wallFrame(wall);
  const z0 = o.sill_height;
  const z1 = Math.min(o.sill_height + o.height, CEILING);
  const depth = 0.08;
  const box = (cx: number, cy: number, length: number, d: number, zz0: number, zz1: number, id: string): PlanBox => ({
    id, kind: 'wall', cx, cy, length, depth: d, angle, z0: zz0, z1: zz1,
  });
  const frame: PlanBox[] = [
    box(center[0], center[1], o.width, depth, z0, z0 + FRAME, `${o.id}:fb`),
    box(center[0], center[1], o.width, depth, z1 - FRAME, z1, `${o.id}:ft`),
    box(a[0] + (b[0] - a[0]) * (FRAME / 2 / o.width), a[1] + (b[1] - a[1]) * (FRAME / 2 / o.width), FRAME, depth, z0, z1, `${o.id}:fl`),
    box(b[0] - (b[0] - a[0]) * (FRAME / 2 / o.width), b[1] - (b[1] - a[1]) * (FRAME / 2 / o.width), FRAME, depth, z0, z1, `${o.id}:fr`),
  ];
  const mullions = Math.max(0, Math.round(o.width / 1.1) - 1);
  for (let i = 1; i <= mullions; i++) {
    const t = i / (mullions + 1);
    frame.push(box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, FRAME * 0.8, depth, z0, z1, `${o.id}:m${i}`));
  }
  const glass = [box(center[0], center[1], o.width - FRAME, 0.01, z0 + FRAME, z1 - FRAME, `${o.id}:g`)];
  return { frame, glass };
}

export function buildApartmentShell(): ApartmentShell {
  const group = new THREE.Group();
  group.name = 'ApartmentShell';
  const rise = new THREE.Group();
  rise.name = 'Rise';
  group.add(rise);

  const corridorRect: Rect = [corridor.x1, corridor.y1, corridor.x2, corridor.y2];
  const floorsByMaterial = new Map<MaterialKey, THREE.BufferGeometry[]>();
  const addFloor = (key: MaterialKey, g: THREE.BufferGeometry) => floorsByMaterial.set(key, [...(floorsByMaterial.get(key) ?? []), g]);
  for (const room of spec.rooms) {
    const key = (room.id === 'R01' ? 'floor_entrance' : (floorMaterialOverride[room.id] ?? room.floor_material)) as MaterialKey;
    roomRects(room).forEach((r) => addFloor(key, rectGeometry(r, 0, true)));
  }
  addFloor('floor_porcelain_600', rectGeometry(corridorRect, 0, true));
  let entranceFloor: THREE.Mesh | undefined;
  for (const [key, geometries] of floorsByMaterial) {
    const floor = merged(geometries, key, `Floor:${key}`);
    floor.castShadow = false;
    group.add(floor);
    if (key === 'floor_entrance') entranceFloor = floor;
  }
  if (!entranceFloor) throw new Error('entrance floor missing');

  const wallGeometries = allWallPieces.map(boxGeometry);
  const lineSources: THREE.BufferGeometry[] = [];
  const walls = merged(wallGeometries.map((g) => g.clone()), 'wall_linen_warm', 'Walls');
  lineSources.push(...wallGeometries);
  rise.add(walls);

  const baseboards = allWallPieces
    .filter((p) => p.z0 < 1e-3)
    .map((p) => boxGeometry({ ...p, id: `${p.id}:bb`, depth: p.depth + 2 * BASEBOARD_T, z0: 0, z1: BASEBOARD_H }));
  rise.add(merged(baseboards, 'baseboard', 'Baseboards'));

  const ceilings = merged(
    [...spec.rooms.flatMap((r) => roomRects(r).map((rect) => rectGeometry(rect, CEILING, false))), rectGeometry(corridorRect, CEILING, false)],
    'ceiling',
    'Ceilings',
  );
  ceilings.castShadow = false;
  group.add(ceilings);

  const frames: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  for (const o of spec.openings.filter((x) => x.type === 'window')) {
    const w = windowBoxes(o.id);
    frames.push(...w.frame.map(boxGeometry));
    glass.push(...w.glass.map(boxGeometry));
  }
  rise.add(merged(frames, 'frame_white', 'WindowFrames'));
  const glassMesh = merged(glass, 'glass', 'WindowGlass');
  glassMesh.castShadow = false;
  rise.add(glassMesh);

  const doorGeometries: THREE.BufferGeometry[] = [];
  const staticDoors = new THREE.Group();
  let setFrontDoor: (t: number) => void = () => undefined;
  for (const id of leafDoorIds) {
    const leaf = doorLeaf(id);
    const pivot = new THREE.Group();
    pivot.name = `Door:${id}`;
    planToWorld(leaf.hinge[0], leaf.hinge[1], 0, pivot.position);
    const w = leaf.opening.width;
    const h = leaf.opening.height;
    const isFront = id === 'O06';
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, h - 0.01, leaf.thickness), material(isFront ? 'door_dark' : 'door_oak'));
    slab.position.set(w / 2, h / 2, 0);
    slab.castShadow = slab.receiveShadow = true;
    pivot.add(slab);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, isFront ? 0.9 : 0.14, 0.05), material(isFront ? 'brass' : 'black_metal'));
    handle.position.set(w - 0.08, isFront ? 1.05 : 1.0, leaf.thickness / 2 + 0.03);
    pivot.add(handle);
    const handleBack = handle.clone();
    handleBack.position.z = -handle.position.z;
    pivot.add(handleBack);
    if (isFront) {
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.02), material('screen'));
      lock.position.set(w - 0.08, 1.35, -(leaf.thickness / 2 + 0.012));
      pivot.add(lock);
    }
    const apply = (t: number) => {
      pivot.rotation.y = yawFromPlanAngle(doorAngle(leaf, t));
    };
    if (isFront) setFrontDoor = apply;
    apply(isFront ? 0 : 1);
    if (isFront) {
      rise.add(pivot);
    } else {
      staticDoors.add(pivot);
      pivot.updateMatrixWorld(true);
      doorGeometries.push(slab.geometry.clone().applyMatrix4(slab.matrixWorld));
    }
  }
  rise.add(mergeByMaterial(staticDoors, 'Doors'));

  const lineMaterial = createLineMaterial();
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMaterial);
  lines.name = 'BlueprintLines';
  lines.renderOrder = 2;
  rise.add(lines);
  const pending: THREE.BufferGeometry[] = [...lineSources, ...doorGeometries];
  const rebuildLines = () => {
    const edges = pending.map((g) => new THREE.EdgesGeometry(g, 35));
    const geometry = mergeGeometries(edges);
    edges.forEach((e) => e.dispose());
    if (geometry) {
      lines.geometry.dispose();
      lines.geometry = geometry;
    }
  };
  rebuildLines();

  return {
    group,
    rise,
    ceilings,
    entranceFloor,
    addLines: (g) => {
      pending.push(g);
      rebuildLines();
    },
    setFrontDoor,
  };
}
