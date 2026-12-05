// 평면도 스펙 타입과, 3D 셸과 충돌 검사가 함께 쓰는 벽 조각·개구부·가구 상자 계산(DOM 없는 순수 함수)
import rawSpec from './floorplan_spec.json';
import type { Plan2 } from './coords';
import { corridor, doorSwing, type DoorSwing } from './overrides';

export type Rect = readonly [number, number, number, number];

export interface SpecRoom {
  id: string;
  name: string;
  bounds: Rect;
  extra_bounds?: Rect[];
  size: Plan2;
  area_m2: number;
  floor_material: string;
  wall_material: string;
  baseboard: { enabled: boolean; height: number; thickness: number; color: string };
}

export interface SpecWall {
  id: string;
  start: Plan2;
  end: Plan2;
  type: 'exterior' | 'interior';
  thickness: number;
}

export interface SpecOpening {
  id: string;
  wall_id: string;
  type: 'door' | 'window';
  subtype?: string;
  offset: number;
  width: number;
  height: number;
  sill_height: number;
}

export interface SpecFurniture {
  name: string;
  room: string;
  pos: readonly [number, number, number];
  rot_z: number;
  size: readonly [number, number, number];
  mount_z?: number;
  category?: string;
}

export interface FloorplanSpec {
  meta: { ceiling_height: number; building_extent: Rect };
  rooms: SpecRoom[];
  walls: SpecWall[];
  openings: SpecOpening[];
  furniture: SpecFurniture[];
  environment: { sun_azimuth_deg: number; sun_elevation_deg: number };
}

export const spec = rawSpec as unknown as FloorplanSpec;
export const CEILING = spec.meta.ceiling_height;
export const EYE_HEIGHT = 1.55;

/** 도면 위 회전된 직사각형 상자. angle은 도면 반시계 라디안, length는 angle 방향 길이. */
export interface PlanBox {
  id: string;
  kind: 'wall' | 'furniture';
  cx: number;
  cy: number;
  length: number;
  depth: number;
  angle: number;
  z0: number;
  z1: number;
}

const corridorWalls: SpecWall[] = (() => {
  const t = corridor.wallThickness;
  const xw = corridor.x1 - t / 2;
  const xe = corridor.x2 + t / 2;
  const yn = corridor.y2 + t / 2;
  const w04 = spec.walls.find((w) => w.id === 'W04');
  const w06 = spec.walls.find((w) => w.id === 'W06');
  if (!w04 || !w06) throw new Error('spec: W04/W06 missing (corridor anchors)');
  return [
    { id: 'C1', start: [xw, w04.start[1]], end: [xw, yn], type: 'exterior', thickness: t },
    { id: 'C2', start: [xw, yn], end: [xe, yn], type: 'exterior', thickness: t },
    { id: 'C3', start: [xe, w06.start[1]], end: [xe, yn], type: 'exterior', thickness: t },
  ];
})();

export const allWalls: SpecWall[] = [...spec.walls, ...corridorWalls];

export function wallById(id: string): SpecWall {
  const wall = allWalls.find((w) => w.id === id);
  if (!wall) throw new Error(`spec: wall ${id} not found`);
  return wall;
}

export function wallFrame(wall: SpecWall): { dir: Plan2; length: number; angle: number } {
  const dx = wall.end[0] - wall.start[0];
  const dy = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dy);
  return { dir: [dx / length, dy / length], length, angle: Math.atan2(dy, dx) };
}

/** 벽 진행 방향 기준 왼쪽 법선 (-dy, dx). */
export function leftNormal(dir: Plan2): Plan2 {
  return [-dir[1], dir[0]];
}

function along(wall: SpecWall, s: number): Plan2 {
  const { dir } = wallFrame(wall);
  return [wall.start[0] + dir[0] * s, wall.start[1] + dir[1] * s];
}

/** offset은 벽 시작점에서 개구부의 가까운 쪽 끝까지 거리다. */
export function openingSpan(o: SpecOpening): { a: Plan2; b: Plan2; center: Plan2; wall: SpecWall } {
  const wall = wallById(o.wall_id);
  return {
    wall,
    a: along(wall, o.offset),
    b: along(wall, o.offset + o.width),
    center: along(wall, o.offset + o.width / 2),
  };
}

export function openingsOn(wallId: string): SpecOpening[] {
  return spec.openings.filter((o) => o.wall_id === wallId).sort((p, q) => p.offset - q.offset);
}

/** 개구부를 뺀 벽 조각. 모서리가 비지 않도록 양 끝을 두께의 절반씩 늘린다. */
export function wallPieces(wall: SpecWall, height = CEILING): PlanBox[] {
  const { length, angle } = wallFrame(wall);
  const ext = wall.thickness / 2;
  const pieces: PlanBox[] = [];
  const push = (s0: number, s1: number, z0: number, z1: number, tag: string) => {
    if (s1 - s0 < 1e-3 || z1 - z0 < 1e-3) return;
    const [cx, cy] = along(wall, (s0 + s1) / 2);
    pieces.push({ id: `${wall.id}:${tag}`, kind: 'wall', cx, cy, length: s1 - s0, depth: wall.thickness, angle, z0, z1 });
  };
  let s = -ext;
  for (const o of openingsOn(wall.id)) {
    const a = o.offset;
    const b = o.offset + o.width;
    push(s, a, 0, height, `solid${pieces.length}`);
    const head = Math.min(o.sill_height + o.height, height);
    push(a, b, 0, o.sill_height, `${o.id}:sill`);
    push(a, b, head, height, `${o.id}:head`);
    s = b;
  }
  push(s, length + ext, 0, height, `solid${pieces.length}`);
  return pieces;
}

export const allWallPieces: PlanBox[] = allWalls.flatMap((w) => wallPieces(w));

export function furnitureBox(f: SpecFurniture, index: number): PlanBox {
  const z0 = f.mount_z ?? 0;
  return {
    id: `F${index}:${f.name}`,
    kind: 'furniture',
    cx: f.pos[0],
    cy: f.pos[1],
    length: f.size[0],
    depth: f.size[1],
    angle: (f.rot_z * Math.PI) / 180,
    z0,
    z1: z0 + f.size[2],
  };
}

export const allFurnitureBoxes: PlanBox[] = spec.furniture.map(furnitureBox);

/** 도면 점과 상자 사이 수평 거리(상자 안이면 0). */
export function planDistanceToBox(x: number, y: number, box: PlanBox): number {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = x - box.cx;
  const dy = y - box.cy;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const ox = Math.max(Math.abs(lx) - box.length / 2, 0);
  const oy = Math.max(Math.abs(ly) - box.depth / 2, 0);
  return Math.hypot(ox, oy);
}

export function roomRects(room: SpecRoom): Rect[] {
  return [room.bounds, ...(room.extra_bounds ?? [])];
}

export function roomById(id: string): SpecRoom {
  const room = spec.rooms.find((r) => r.id === id);
  if (!room) throw new Error(`spec: room ${id} not found`);
  return room;
}

export interface DoorLeaf {
  opening: SpecOpening;
  hinge: Plan2;
  /** 닫힌 상태에서 경첩 → 반대쪽 문설주 방향의 도면 각도 */
  closedAngle: number;
  /** 열릴 때 각도가 늘어나는 방향(+1 반시계, -1 시계) */
  openSign: 1 | -1;
  openRad: number;
  thickness: number;
}

export function doorLeaf(openingId: string): DoorLeaf {
  const opening = spec.openings.find((o) => o.id === openingId);
  const swing: DoorSwing | undefined = doorSwing[openingId];
  if (!opening || !swing) throw new Error(`door ${openingId}: opening or swing missing`);
  const { a, b, wall } = openingSpan(opening);
  const hinge = swing.hinge === 'start' ? a : b;
  const other = swing.hinge === 'start' ? b : a;
  const closedAngle = Math.atan2(other[1] - hinge[1], other[0] - hinge[0]);
  const n = leftNormal(wallFrame(wall).dir);
  const side: Plan2 = swing.side === 'left' ? n : [-n[0], -n[1]];
  const ccw = closedAngle + Math.PI / 2;
  const openSign = Math.cos(ccw) * side[0] + Math.sin(ccw) * side[1] > 0 ? 1 : -1;
  return { opening, hinge, closedAngle, openSign, openRad: (swing.openDeg * Math.PI) / 180, thickness: 0.05 };
}

/** 문짝 회전 각도(도면 반시계 라디안). t = 0 닫힘, 1 = openDeg. */
export function doorAngle(leaf: DoorLeaf, t: number): number {
  return leaf.closedAngle + leaf.openSign * leaf.openRad * t;
}

/** 열림 정도 t에서 문짝이 차지하는 상자(충돌 검사용) */
export function doorLeafBox(leaf: DoorLeaf, t: number): PlanBox {
  const a = doorAngle(leaf, t);
  const w = leaf.opening.width;
  return {
    id: `${leaf.opening.id}:leaf`,
    kind: 'furniture',
    cx: leaf.hinge[0] + (Math.cos(a) * w) / 2,
    cy: leaf.hinge[1] + (Math.sin(a) * w) / 2,
    length: w,
    depth: leaf.thickness,
    angle: a,
    z0: 0,
    z1: leaf.opening.height,
  };
}

/** 문짝이 있는 문 id 목록(현관문 포함) */
export const leafDoorIds: string[] = spec.openings
  .filter((o) => o.type === 'door' && o.subtype !== 'opening_no_leaf' && doorSwing[o.id])
  .map((o) => o.id);

/** 도면 점이 어느 공간 안에 있는지(복도는 'corridor') */
export function roomAt(x: number, y: number): string | undefined {
  if (x >= corridor.x1 && x <= corridor.x2 && y >= corridor.y1 && y <= corridor.y2) return 'corridor';
  return spec.rooms.find((r) => roomRects(r).some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2))?.id;
}

/** 창 개구부의 실내 쪽 법선(도면). 양쪽 모두 실내면 왼쪽. */
export function openingInsideNormal(o: SpecOpening): Plan2 {
  const { center, wall } = openingSpan(o);
  const n = leftNormal(wallFrame(wall).dir);
  const probe = (s: number) => roomAt(center[0] + n[0] * 0.3 * s, center[1] + n[1] * 0.3 * s);
  return probe(1) ? n : probe(-1) ? [-n[0], -n[1]] : n;
}
