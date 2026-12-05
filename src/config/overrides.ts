// floorplan_spec.json에 없는 투어용 정보(현관 앞 복도, 문 회전 방향, 바닥재 보정 등)
import type { Plan2 } from './coords';
import type { PlanBox } from './floorplan';

/** 현관 앞 공용 복도 내부 마감면. 동쪽 면은 W05 외벽 안쪽(3.928 - 0.1)에 맞춘다. */
export const corridor = {
  x1: 0.82,
  y1: 10.718,
  x2: 3.828,
  y2: 13.6,
  wallThickness: 0.2,
  unitNumber: '701',
} as const;

export interface DoorSwing {
  /** 경첩이 벽 시작점 쪽 끝(start)인지 끝점 쪽 끝(end)인지 */
  hinge: 'start' | 'end';
  /** 문짝이 열리는 쪽. 벽 진행 방향 기준 왼쪽 = 도면에서 (-dy, dx) 쪽 */
  side: 'left' | 'right';
  openDeg: number;
}

/**
 * 원본 평면도(input/평면도.jpeg)의 문 호 방향. 현관문은 복도 쪽(북쪽)으로 밀어 열고, 실내 문은 방 안쪽으로 연다.
 * openDeg는 투어 중 고정 각도(현관문만 진행도에 따라 움직인다). O15 드레스룸은 문짝 없는 개구부라 없다.
 */
export const doorSwing: Record<string, DoorSwing> = {
  O04: { hinge: 'start', side: 'left', openDeg: 80 },
  O06: { hinge: 'end', side: 'left', openDeg: 95 },
  O07: { hinge: 'start', side: 'right', openDeg: 80 },
  O08: { hinge: 'start', side: 'right', openDeg: 80 },
  O09: { hinge: 'end', side: 'left', openDeg: 80 },
  O10: { hinge: 'start', side: 'left', openDeg: 80 },
  O11: { hinge: 'start', side: 'left', openDeg: 80 },
  O12: { hinge: 'start', side: 'right', openDeg: 80 },
  O13: { hinge: 'start', side: 'right', openDeg: 80 },
  O14: { hinge: 'start', side: 'right', openDeg: 85 },
  O16: { hinge: 'start', side: 'right', openDeg: 80 },
  O18: { hinge: 'start', side: 'left', openDeg: 80 },
  O19: { hinge: 'start', side: 'left', openDeg: 80 },
};

/** 스펙 값 대신 쓸 바닥재. 사용자 결정으로 현재는 비어 있다. */
export const floorMaterialOverride: Record<string, string> = {};

export interface Keepout {
  roomId: string;
  min: Plan2;
  max: Plan2;
  reason: string;
}

export const keepouts: Keepout[] = [];

/** 스펙에 없는 연출용 소품. 방 모듈이 kind에 맞는 모양을 만들고, 충돌 검사는 이 상자를 쓴다. */
export interface Decor {
  id: string;
  room: string;
  kind: string;
  pos: Plan2;
  /** 폭(로컬 x), 깊이(로컬 정면 방향), 높이 */
  size: readonly [number, number, number];
  rotZ: number;
  z0: number;
}

const d = (id: string, room: string, kind: string, pos: Plan2, size: Decor['size'], rotZ = 0, z0 = 0): Decor => ({ id, room, kind, pos, size, rotZ, z0 });

export const decor: Decor[] = [
  d('unit_plate', 'corridor', 'unit_plate', [3.45, 10.73], [0.32, 0.02, 0.13], 180, 1.72),
  d('corridor_led', 'corridor', 'wall_led', [1.95, 10.735], [0.05, 0.03, 1.4], 180, 0.5),
  d('entrance_console', 'R01', 'console', [3.71, 9.15], [1.1, 0.3, 0.32], 270, 0.55),
  d('entrance_art', 'R01', 'painting_a', [3.86, 9.15], [0.8, 0.03, 0.6], 270, 1.15),
  d('entrance_lamp', 'R01', 'table_lamp', [3.72, 9.5], [0.18, 0.18, 0.36], 270, 0.87),
  d('entrance_plant', 'R01', 'plant', [3.6, 8.05], [0.4, 0.4, 1.0], 0, 0),
  d('living_floor_lamp', 'R12', 'floor_lamp', [7.85, 1.9], [0.4, 0.4, 1.75], 0, 0),
  d('living_side_table', 'R12', 'side_table', [8.4, 1.95], [0.45, 0.45, 0.55], 0, 0),
  d('living_art', 'R12', 'painting_b', [9.75, 7.59], [1.4, 0.03, 0.9], 0, 1.1),
  d('island_pendant_1', 'R13', 'pendant_small', [3.95, 5.57], [0.2, 0.2, 0.28], 0, 1.62),
  d('island_pendant_2', 'R13', 'pendant_small', [4.9, 5.57], [0.2, 0.2, 0.28], 0, 1.62),
  d('island_pendant_3', 'R13', 'pendant_small', [5.85, 5.57], [0.2, 0.2, 0.28], 0, 1.62),
  d('dining_pendant', 'R13', 'pendant_dome', [4.27, 3.53], [0.5, 0.5, 0.26], 0, 1.55),
  d('dining_vase', 'R13', 'vase', [4.27, 3.53], [0.12, 0.12, 0.3], 0, 0.75),
  d('master_art', 'R09', 'painting_a', [16.865, 3.7], [1.2, 0.03, 0.7], 270, 1.3),
];

/** 실내 조명. zone의 리빌 정도와 시간대 실내등 배율로 세기가 정해진다. */
export interface RoomLight {
  id: string;
  zone: 'corridor' | 'entrance' | 'living' | 'kitchen' | 'master';
  kind: 'point' | 'spot';
  pos: readonly [number, number, number];
  target?: readonly [number, number, number];
  color: string;
  intensity: number;
  distance: number;
}

export const roomLights: RoomLight[] = [
  { id: 'corridor_down', zone: 'corridor', kind: 'spot', pos: [2.4, 12.2, 2.25], target: [2.6, 10.9, 0.8], color: '#ffe0b8', intensity: 8, distance: 7 },
  { id: 'entrance_lamp', zone: 'entrance', kind: 'point', pos: [3.6, 9.5, 1.3], color: '#ffc98a', intensity: 3, distance: 4 },
  { id: 'living_lamp', zone: 'living', kind: 'point', pos: [7.85, 1.9, 1.6], color: '#ffc98a', intensity: 6, distance: 7 },
  { id: 'dining_pendant', zone: 'kitchen', kind: 'spot', pos: [4.27, 3.53, 1.55], target: [4.27, 3.53, 0], color: '#ffd29a', intensity: 14, distance: 5 },
  { id: 'master_lamp', zone: 'master', kind: 'point', pos: [16.6, 2.5, 0.9], color: '#ffc98a', intensity: 3, distance: 5 },
];

/** 연출 소품의 충돌 상자(바닥에서 떠 있는 것도 z0으로 반영) */
export function extraObstacles(): PlanBox[] {
  return decor.map((x) => ({
    id: `decor:${x.id}`,
    kind: 'furniture',
    cx: x.pos[0],
    cy: x.pos[1],
    length: x.size[0],
    depth: x.size[1],
    angle: (x.rotZ * Math.PI) / 180,
    z0: x.z0,
    z1: x.z0 + x.size[2],
  }));
}
