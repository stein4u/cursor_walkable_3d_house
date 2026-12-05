// 스크롤 진행도 → 카메라 위치·바라보는 점. 정차 구간은 천천히 흐르고, 이동 구간은 문 중심을 지나는 곡선
import * as THREE from 'three';
import { plan3ToWorld, type Plan3 } from './coords';
import { chapters, sections, type StopId } from './chapters';

interface Shot {
  pos: Plan3;
  look: Plan3;
}

interface Hold {
  range: readonly [number, number];
  a: Shot;
  b: Shot;
}

const hero: Hold = {
  range: sections.hero,
  a: { pos: [8.5, 6.5, 24], look: [8.5, 6.9, 0] },
  b: { pos: [8.5, 6.5, 22.5], look: [8.5, 6.9, 0] },
};

const stopShots: Record<StopId, { a: Shot; b: Shot }> = {
  corridor: {
    a: { pos: [2.78, 13.1, 1.55], look: [2.78, 10.6, 1.3] },
    b: { pos: [2.78, 12.75, 1.55], look: [2.78, 10.6, 1.3] },
  },
  entrance: {
    a: { pos: [2.95, 9.7, 1.55], look: [2.75, 5.0, 1.2] },
    b: { pos: [2.95, 9.35, 1.55], look: [2.9, 5.0, 1.2] },
  },
  living: {
    a: { pos: [7.2, 6.9, 1.55], look: [10.8, 1.2, 1.1] },
    b: { pos: [7.35, 6.6, 1.55], look: [10.9, 1.4, 1.1] },
  },
  kitchen: {
    a: { pos: [6.3, 2.1, 1.55], look: [2.8, 1.5, 1.0] },
    b: { pos: [6.1, 2.2, 1.55], look: [2.8, 1.6, 1.0] },
  },
  dining: {
    a: { pos: [6.2, 4.6, 1.5], look: [3.2, 3.4, 0.8] },
    b: { pos: [6.0, 4.7, 1.5], look: [3.1, 3.5, 0.8] },
  },
  master: {
    a: { pos: [13.0, 5.2, 1.55], look: [16.2, 2.6, 0.8] },
    b: { pos: [13.2, 4.9, 1.55], look: [16.2, 2.8, 0.8] },
  },
};

const outro: Hold = {
  range: sections.outro,
  a: { pos: [8.5, 6.5, 24], look: [8.5, 6.9, 0] },
  b: { pos: [8.5, 6.5, 26], look: [8.5, 6.9, 0] },
};

/** 이동 구간 경유점. 키는 도착하는 정차 구간. 개구부를 지나는 이동은 개구부 중심을 반드시 포함한다. */
const waypoints: Record<StopId | 'outro', Shot[]> = {
  corridor: [
    { pos: [4.5, 11.5, 12], look: [3.0, 11.0, 0] },
    { pos: [2.78, 13.0, 4.0], look: [2.78, 10.8, 1.0] },
  ],
  entrance: [
    { pos: [2.78, 11.4, 1.55], look: [2.78, 9.5, 1.3] },
    { pos: [2.778, 10.618, 1.55], look: [2.85, 8.5, 1.3] }, // O06 현관문 중심
  ],
  living: [
    { pos: [3.0, 8.9, 3.5], look: [4.5, 5.5, 0] },
    { pos: [7.8, 4.8, 15], look: [8.0, 5.3, 0] },
    { pos: [7.4, 6.4, 4.0], look: [9.5, 3.0, 0.8] },
  ],
  kitchen: [{ pos: [7.0, 4.0, 1.55], look: [4.0, 1.8, 1.0] }],
  dining: [{ pos: [6.4, 3.4, 1.5], look: [3.5, 3.6, 0.9] }],
  master: [
    { pos: [9.4, 5.6, 1.55], look: [12.5, 6.5, 1.4] },
    { pos: [11.6, 6.65, 1.55], look: [13.5, 6.9, 1.4] },
    { pos: [12.9, 6.85, 1.55], look: [12.9, 4.5, 1.4] },
    { pos: [12.885, 5.95, 1.55], look: [13.6, 3.5, 1.2] }, // O14 안방 문 중심
  ],
  outro: [
    { pos: [13.2, 4.9, 2.25], look: [14.0, 3.5, 0.5] },
    { pos: [11.0, 5.5, 12], look: [9.5, 6.3, 0] },
  ],
};

interface MoveSegment {
  range: readonly [number, number];
  pos: THREE.CatmullRomCurve3;
  look: THREE.CatmullRomCurve3;
}

const holds: Hold[] = [
  hero,
  ...chapters.map((c) => ({ range: c.hold, ...stopShots[c.id] })),
  outro,
];

const arrivals: (StopId | 'outro')[] = [...chapters.map((c) => c.id), 'outro'];

const moves: MoveSegment[] = arrivals.map((key, i) => {
  const from = holds[i];
  const to = holds[i + 1];
  const shots = [from.b, ...waypoints[key], to.a];
  const curve = (pick: (s: Shot) => Plan3) =>
    new THREE.CatmullRomCurve3(shots.map((s) => plan3ToWorld(pick(s))), false, 'centripetal');
  return { range: [from.range[1], to.range[0]] as const, pos: curve((s) => s.pos), look: curve((s) => s.look) };
});

const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const local = (p: number, [a, b]: readonly [number, number]) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);

/** 진행도 p에서의 카메라 위치·바라보는 점(월드 좌표). */
export function evaluateCamera(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3): void {
  const _a = new THREE.Vector3();
  for (const h of holds) {
    if (p >= h.range[0] && p <= h.range[1]) {
      const t = local(p, h.range);
      outPos.lerpVectors(plan3ToWorld(h.a.pos, _a), plan3ToWorld(h.b.pos), t);
      outLook.lerpVectors(plan3ToWorld(h.a.look, _a), plan3ToWorld(h.b.look), t);
      return;
    }
  }
  const move = moves.find((m) => p > m.range[0] && p < m.range[1]) ?? moves[moves.length - 1];
  const t = easeInOut(local(p, move.range));
  move.pos.getPoint(t, outPos);
  move.look.getPoint(t, outLook);
}
