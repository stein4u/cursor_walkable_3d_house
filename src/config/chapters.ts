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
  outro: [0.97, 1],
} as const;

export const copy = {
  brand: 'MY HOME',
  heroTitle: '모든 집은 한 장의 평면도에서 시작된다.',
} as const;

function smoothRange(p: number, [a, b]: readonly [number, number]): number {
  const t = Math.min(Math.max((p - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** 벽이 솟는 정도 0~1 */
export const wallRiseAt = (p: number): number => smoothRange(p, sections.wallRise);
/** 현관문이 열린 정도 0~1 */
export const frontDoorAt = (p: number): number => smoothRange(p, sections.doorOpen);

export function chapterAt(p: number): Chapter | undefined {
  return chapters.find((c) => p >= c.hold[0] && p <= c.hold[1]);
}

export function holdCenter(c: Chapter): number {
  return (c.hold[0] + c.hold[1]) / 2;
}
