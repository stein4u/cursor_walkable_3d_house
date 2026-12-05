// floorplan_spec.json에 없는 투어용 정보(현관 앞 복도, 문 회전 방향, 바닥재 보정 등)
import type { Plan2 } from './coords';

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

/** 원본 평면도의 문 호 방향. 현관문은 복도 쪽(북쪽)으로 밀어 연다. */
export const doorSwing: Record<string, DoorSwing> = {
  O06: { hinge: 'end', side: 'left', openDeg: 95 },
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
