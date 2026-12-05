// 투어 스톱 6곳과 히어로·아웃트로 구간의 스크롤 진행도 범위, 화면 문구
export type StopId = 'corridor' | 'entrance' | 'living' | 'kitchen' | 'dining' | 'master';

export interface Chapter {
  id: StopId;
  label: string;
  roomIds: string[];
  /** 카메라가 정차하는 진행도 범위 */
  hold: readonly [number, number];
}

export const chapters: Chapter[] = [
  { id: 'corridor', label: '현관 앞', roomIds: [], hold: [0.16, 0.22] },
  { id: 'entrance', label: '현관', roomIds: ['R01', 'R02'], hold: [0.28, 0.36] },
  { id: 'living', label: '거실', roomIds: ['R12'], hold: [0.44, 0.54] },
  { id: 'kitchen', label: '주방', roomIds: ['R13'], hold: [0.6, 0.68] },
  { id: 'dining', label: '식당', roomIds: ['R13'], hold: [0.74, 0.82] },
  { id: 'master', label: '안방', roomIds: ['R09', 'R08', 'R07'], hold: [0.86, 0.9] },
];

export const sections = {
  hero: [0, 0.08],
  wallRise: [0.08, 0.14],
  doorOpen: [0.19, 0.225],
  outro: [0.94, 1],
  /** 아웃트로: 완성된 집이 다시 평면도로 접힌다 */
  unbuild: [0.955, 0.975],
  /** 아웃트로: 평면도 종이가 말려 올라간다 */
  roll: [0.975, 1],
} as const;

export const copy = {
  brand: 'MY HOME',
  heroTitle: '모든 집은 한 장의 평면도에서 시작된다.',
} as const;

/** 스캔 리빌 구역. 식당은 주방(R13)과 같은 구역이라 따로 없다. */
export const ZONES = ['corridor', 'entrance', 'living', 'kitchen', 'master', 'rest'] as const;
export type ZoneId = (typeof ZONES)[number];

export interface ZoneDef {
  roomIds: string[];
  /** 진행도에서 0 → 1로 스캔되는 구간 */
  reveal: readonly [number, number];
  /** 스캔 선이 나아가는 도면 방향 */
  scanDir: readonly [number, number];
}

export const zoneDefs: Record<ZoneId, ZoneDef> = {
  corridor: { roomIds: [], reveal: [0.12, 0.17], scanDir: [0, -1] },
  entrance: { roomIds: ['R01', 'R02'], reveal: [0.22, 0.29], scanDir: [0, -1] },
  living: { roomIds: ['R12'], reveal: [0.4, 0.46], scanDir: [0.5, -0.85] },
  kitchen: { roomIds: ['R13'], reveal: [0.54, 0.61], scanDir: [-1, 0] },
  master: { roomIds: ['R09', 'R08', 'R07'], reveal: [0.82, 0.87], scanDir: [0.6, -0.8] },
  rest: { roomIds: [], reveal: [0.89, 0.94], scanDir: [0, -1] },
};

function smoothRange(p: number, [a, b]: readonly [number, number]): number {
  const t = Math.min(Math.max((p - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

const unbuildAt = (p: number): number => 1 - smoothRange(p, sections.unbuild);

/** 벽이 솟는 정도 0~1 */
export const wallRiseAt = (p: number): number => smoothRange(p, sections.wallRise) * unbuildAt(p);
/** 현관문이 열린 정도 0~1 */
export const frontDoorAt = (p: number): number => smoothRange(p, sections.doorOpen);
/** 종이가 말린 정도 0~1 */
export const rollAt = (p: number): number => smoothRange(p, sections.roll);
/** 히어로 문구가 보이는 정도 0~1 */
export const heroAt = (p: number): number =>
  Math.max(1 - smoothRange(p, [sections.hero[1] - 0.03, sections.hero[1] + 0.01]), smoothRange(p, [sections.roll[0] + 0.01, 1]));

export const revealAt = (zone: ZoneId, p: number): number => smoothRange(p, zoneDefs[zone].reveal) * unbuildAt(p);

export function zoneOfRoom(roomId: string): ZoneId {
  return ZONES.find((z) => zoneDefs[z].roomIds.includes(roomId)) ?? 'rest';
}

export function chapterAt(p: number): Chapter | undefined {
  return chapters.find((c) => p >= c.hold[0] && p <= c.hold[1]);
}

export function holdCenter(c: Chapter): number {
  return (c.hold[0] + c.hold[1]) / 2;
}
