// 스펙의 벽 조각·바닥·천장·가구 상자·현관문으로 화이트박스 아파트를 만든다(Phase 1 단색 재질)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planToWorld, yawFromPlanAngle } from '../config/coords';
import {
  CEILING,
  allFurnitureBoxes,
  allWallPieces,
  doorLeaf,
  roomRects,
  spec,
  type PlanBox,
  type Rect,
} from '../config/floorplan';
import { corridor, floorMaterialOverride } from '../config/overrides';

const FLOOR_COLORS: Record<string, string> = {
  floor_oak_herringbone: '#c9a47c',
  floor_walnut_plank: '#7a5638',
  floor_porcelain_600: '#d8d4cc',
};

export interface ApartmentShell {
  group: THREE.Group;
  /** 벽·가구·현관문. scale.y로 바닥에서 솟아오르게 한다. */
  rise: THREE.Group;
  ceilings: THREE.Mesh;
  /** 0 = 닫힘, 1 = 완전히 열림 */
  setFrontDoor(t: number): void;
}

function boxGeometry(box: PlanBox): THREE.BufferGeometry {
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

function merged(geometries: THREE.BufferGeometry[], material: THREE.Material, name: string): THREE.Mesh {
  const geometry = mergeGeometries(geometries);
  if (!geometry) throw new Error(`merge failed: ${name}`);
  geometries.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

export function buildApartmentShell(): ApartmentShell {
  const group = new THREE.Group();
  group.name = 'ApartmentShell';

  const [ex1, ey1, ex2, ey2] = spec.meta.building_extent;
  const slab = merged(
    [rectGeometry([ex1, ey1, ex2, Math.max(ey2, corridor.y2 + corridor.wallThickness)], -0.002, true)],
    new THREE.MeshStandardMaterial({ color: '#3a3a3c', roughness: 1 }),
    'Slab',
  );
  slab.receiveShadow = true;
  group.add(slab);

  const corridorRect: Rect = [corridor.x1, corridor.y1, corridor.x2, corridor.y2];
  const floorsByMaterial = new Map<string, THREE.BufferGeometry[]>();
  for (const room of spec.rooms) {
    const id = floorMaterialOverride[room.id] ?? room.floor_material;
    const list = floorsByMaterial.get(id) ?? [];
    roomRects(room).forEach((r) => list.push(rectGeometry(r, 0, true)));
    floorsByMaterial.set(id, list);
  }
  floorsByMaterial.get('floor_porcelain_600')?.push(rectGeometry(corridorRect, 0, true));
  for (const [id, geometries] of floorsByMaterial) {
    const floor = merged(geometries, new THREE.MeshStandardMaterial({ color: FLOOR_COLORS[id] ?? '#cccccc', roughness: 0.7 }), `Floor:${id}`);
    floor.receiveShadow = true;
    group.add(floor);
  }

  const walls = merged(
    allWallPieces.map(boxGeometry),
    new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.9 }),
    'Walls',
  );
  walls.castShadow = walls.receiveShadow = true;
  const rise = new THREE.Group();
  rise.name = 'Rise';
  rise.add(walls);
  group.add(rise);

  const ceilings = merged(
    [...spec.rooms.flatMap((r) => roomRects(r).map((rect) => rectGeometry(rect, CEILING, false))), rectGeometry(corridorRect, CEILING, false)],
    new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.95 }),
    'Ceilings',
  );
  group.add(ceilings);

  const furniture = merged(
    allFurnitureBoxes.map(boxGeometry),
    new THREE.MeshStandardMaterial({ color: '#b8b2a7', roughness: 0.8 }),
    'Furniture',
  );
  furniture.castShadow = furniture.receiveShadow = true;
  rise.add(furniture);

  const leaf = doorLeaf('O06');
  const pivot = new THREE.Group();
  pivot.name = 'FrontDoor';
  planToWorld(leaf.hinge[0], leaf.hinge[1], 0, pivot.position);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(leaf.opening.width, leaf.opening.height, leaf.thickness),
    new THREE.MeshStandardMaterial({ color: '#3b3d40', roughness: 0.5 }),
  );
  door.position.set(leaf.opening.width / 2, leaf.opening.height / 2, 0);
  door.castShadow = true;
  pivot.add(door);
  rise.add(pivot);

  const setFrontDoor = (t: number) => {
    pivot.rotation.y = yawFromPlanAngle(leaf.closedAngle + leaf.openSign * leaf.openRad * t);
  };
  setFrontDoor(0);

  return { group, rise, ceilings, setFrontDoor };
}
