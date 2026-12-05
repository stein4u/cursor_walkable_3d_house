// 스펙 가구·소품(커튼·러그)과 연출 소품을 도면 좌표에 배치하고 재질별로 병합한다
import * as THREE from 'three';
import { planToWorld, yawFromPlanAngle, yawFromSpecRotZ } from '../config/coords';
import {
  CEILING,
  allFurnitureBoxes,
  openingInsideNormal,
  openingSpan,
  spec,
  wallFrame,
  type PlanBox,
} from '../config/floorplan';
import { corridor, decor, extraObstacles } from '../config/overrides';
import { mergeByMaterial } from '../engine/geometryUtils';
import { applyReveal } from '../engine/ScanRevealShader';
import { material } from '../engine/Materials';
import { builders, sheerPanel, type Size3 } from './builders';

interface SpecProp {
  catalog_id: string;
  attach_opening?: string;
  room?: string;
  pos?: readonly [number, number, number];
  rot_z?: number;
  size?: Size3;
}

function place(root: THREE.Group, kind: string, room: string, x: number, y: number, z0: number, rotZ: number, size: Size3): void {
  const build = builders[kind];
  if (!build) throw new Error(`furniture builder missing: ${kind}`);
  const g = new THREE.Group();
  build(g, size, { room, z0 });
  planToWorld(x, y, z0, g.position);
  g.rotation.y = yawFromSpecRotZ(rotZ);
  root.add(g);
}

function curtains(root: THREE.Group, openingId: string): void {
  const o = spec.openings.find((x) => x.id === openingId);
  if (!o) throw new Error(`curtain opening ${openingId} missing`);
  const { a, b, wall } = openingSpan(o);
  const { dir, angle } = wallFrame(wall);
  const n = openingInsideNormal(o);
  const off = wall.thickness / 2 + 0.09;
  const h = CEILING - 0.05;
  const panel = 0.42;
  for (const [base, sign] of [[a, 1], [b, -1]] as const) {
    const g = new THREE.Group();
    sheerPanel(g, panel, h);
    planToWorld(base[0] + dir[0] * sign * (panel / 2 - 0.12) + n[0] * off, base[1] + dir[1] * sign * (panel / 2 - 0.12) + n[1] * off, 0.02, g.position);
    g.rotation.y = yawFromPlanAngle(angle);
    root.add(g);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(o.width + 0.4, 0.03, 0.04), material('black_metal'));
  const c = openingSpan(o).center;
  planToWorld(c[0] + n[0] * off, c[1] + n[1] * off, CEILING - 0.03, rail.position);
  rail.rotation.y = yawFromPlanAngle(angle);
  root.add(rail);
}

/** 현관 앞 호수 표찰의 숫자(캔버스 텍스처) */
function unitNumber(): THREE.Mesh {
  const plate = decor.find((x) => x.kind === 'unit_plate');
  if (!plate) throw new Error('unit_plate decor missing');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  ctx.fillStyle = '#1e1e20';
  ctx.fillRect(0, 0, 256, 104);
  ctx.fillStyle = '#e8d3a8';
  ctx.font = '600 72px Pretendard, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(corridor.unitNumber, 128, 56);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const m = applyReveal(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.4, metalness: 0.3 }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(plate.size[0] - 0.02, plate.size[2] - 0.02), m);
  planToWorld(plate.pos[0], plate.pos[1], plate.z0 + plate.size[2] / 2, mesh.position);
  mesh.rotation.y = yawFromSpecRotZ(plate.rotZ);
  mesh.translateZ(plate.size[1] / 2 + 0.002);
  mesh.name = 'UnitNumber';
  return mesh;
}

export interface Furnishing {
  group: THREE.Group;
  /** 선화 선용 가구 외곽 상자 */
  outlines: PlanBox[];
}

export function placeFurniture(): Furnishing {
  const root = new THREE.Group();
  spec.furniture.forEach((f) => place(root, f.name, f.room, f.pos[0], f.pos[1], f.mount_z ?? 0, f.rot_z, f.size));
  for (const p of (spec as unknown as { props: SpecProp[] }).props) {
    if (p.catalog_id.startsWith('curtain') && p.attach_opening) curtains(root, p.attach_opening);
    else if (p.catalog_id.startsWith('rug') && p.pos && p.size) place(root, 'rug', p.room ?? '', p.pos[0], p.pos[1], 0.002, p.rot_z ?? 0, p.size);
  }
  for (const x of decor) place(root, x.kind, x.room, x.pos[0], x.pos[1], x.z0, x.rotZ, x.size);

  const group = mergeByMaterial(root, 'Furniture');
  group.add(unitNumber());
  return { group, outlines: [...allFurnitureBoxes.filter((b) => b.z0 < 0.5), ...extraObstacles().filter((b) => b.z0 < 0.5)] };
}
