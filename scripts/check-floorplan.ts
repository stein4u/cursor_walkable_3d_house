// 스펙 무결성, 좌표·회전 규칙, 카메라 경로와 벽·가구·현관문 충돌을 검사하는 스크립트(실패 시 종료 코드 1)
import * as THREE from 'three';
import { evaluateCamera } from '../src/config/cameraPath';
import { frontDoorAt } from '../src/config/chapters';
import { sunDirection, yawFromPlanAngle, yawFromSpecRotZ } from '../src/config/coords';
import {
  CEILING,
  allFurnitureBoxes,
  allWallPieces,
  doorLeaf,
  planDistanceToBox,
  spec,
  wallById,
  wallFrame,
  type PlanBox,
} from '../src/config/floorplan';
import { keepouts } from '../src/config/overrides';

const CAMERA_RADIUS = 0.25;
const errors: string[] = [];
const warnings: string[] = [];

const worldToPlan = (v: THREE.Vector3) => ({ x: v.x, y: -v.z, h: v.y });
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

// 1. 스펙 무결성
for (const r of spec.rooms) {
  const [x1, y1, x2, y2] = r.bounds;
  if (!(x1 < x2 && y1 < y2)) errors.push(`room ${r.id}: bounds not ordered`);
}
for (const o of spec.openings) {
  const { length } = wallFrame(wallById(o.wall_id));
  if (o.offset < 0 || o.offset + o.width > length + 1e-6) errors.push(`opening ${o.id}: exceeds wall ${o.wall_id} (${length.toFixed(3)}m)`);
  if (o.sill_height + o.height > CEILING + 1e-6) errors.push(`opening ${o.id}: head above ceiling`);
}

// 2. 회전 규칙 — 스펙 meta의 정의와 실제 배치(벽을 등진 가구)를 기준으로 Object3D를 돌려 확인
const probe = new THREE.Object3D();
const frontOf = (rotZ: number) => {
  probe.rotation.set(0, yawFromSpecRotZ(rotZ), 0);
  probe.updateMatrixWorld(true);
  return worldToPlan(new THREE.Vector3(0, 0, 1).transformDirection(probe.matrixWorld));
};
const expectFront = (label: string, rotZ: number, ex: number, ey: number) => {
  const f = frontOf(rotZ);
  if (!(near(f.x, ex, 1e-6) && near(f.y, ey, 1e-6))) errors.push(`frame: ${label} rot_z=${rotZ} front (${f.x.toFixed(2)}, ${f.y.toFixed(2)}) expected (${ex}, ${ey})`);
};
expectFront('meta 정의(0 = 정면 -y)', 0, 0, -1);
expectFront('남쪽 벽 조리대 kitchen_counter', 180, 0, 1);
expectFront('동쪽 벽 TV', 270, -1, 0);
expectFront('서쪽 벽 침대 R03', 90, 1, 0);

probe.rotation.set(0, yawFromPlanAngle(Math.PI / 2), 0);
probe.updateMatrixWorld(true);
const xAxis = worldToPlan(new THREE.Vector3(1, 0, 0).transformDirection(probe.matrixWorld));
if (!(near(xAxis.x, 0) && near(xAxis.y, 1))) errors.push('frame: yawFromPlanAngle(90°) must send local +x to plan +y');

const sunS = sunDirection(180, 0);
if (!(near(sunS.x, 0) && near(sunS.z, 1))) errors.push('frame: sun azimuth 180° must point to plan -y (world +z)');

// 3. 카메라 경로 — 천장 아래에서 벽·가구·현관문과 반지름 0.25m 안으로 들어가면 실패
const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const leaf = doorLeaf('O06');
const doorBoxAt = (p: number): PlanBox => {
  const a = leaf.closedAngle + leaf.openSign * leaf.openRad * frontDoorAt(p);
  const w = leaf.opening.width;
  return {
    id: 'O06:leaf',
    kind: 'furniture',
    cx: leaf.hinge[0] + (Math.cos(a) * w) / 2,
    cy: leaf.hinge[1] + (Math.sin(a) * w) / 2,
    length: w,
    depth: leaf.thickness,
    angle: a,
    z0: 0,
    z1: leaf.opening.height,
  };
};

const STEP = 0.001;
const hits = new Map<string, { p: number; d: number }>();
let minClear = { d: Infinity, id: '', p: 0 };
for (let i = 0; i <= 1 / STEP; i++) {
  const p = i * STEP;
  evaluateCamera(p, pos, look);
  const c = worldToPlan(pos);
  if (c.h >= CEILING) continue;
  for (const box of [...allWallPieces, ...allFurnitureBoxes, doorBoxAt(p)]) {
    if (c.h < box.z0 - CAMERA_RADIUS || c.h > box.z1 + CAMERA_RADIUS) continue;
    const d = planDistanceToBox(c.x, c.y, box);
    if (d < minClear.d) minClear = { d, id: box.id, p };
    if (d < CAMERA_RADIUS) {
      const prev = hits.get(box.id);
      if (!prev || d < prev.d) hits.set(box.id, { p, d });
    }
  }
}
for (const [id, h] of hits) errors.push(`camera: p=${h.p.toFixed(3)} is ${h.d.toFixed(2)}m from ${id} (< ${CAMERA_RADIUS}m)`);

// 4. 가구 금지 구역
for (const k of keepouts) {
  for (const f of allFurnitureBoxes) {
    const inside = f.cx >= k.min[0] && f.cx <= k.max[0] && f.cy >= k.min[1] && f.cy <= k.max[1];
    if (inside) warnings.push(`keepout ${k.reason}: ${f.id}`);
  }
}

console.log(`walls ${allWallPieces.length} pieces, furniture ${allFurnitureBoxes.length}, openings ${spec.openings.length}`);
console.log(`camera min clearance below ceiling: ${minClear.d.toFixed(2)}m (${minClear.id} at p=${minClear.p.toFixed(3)})`);
warnings.forEach((w) => console.warn(`WARN  ${w}`));
errors.forEach((e) => console.error(`ERROR ${e}`));
if (errors.length) {
  console.error(`check-floorplan: ${errors.length} error(s)`);
  process.exit(1);
}
console.log('check-floorplan: OK');
