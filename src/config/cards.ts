// 스톱별 정보 카드 내용. 수치는 모두 스펙에서 계산하고 문장만 여기서 정한다
import type { StopId } from './chapters';
import { CEILING, roomById, spec } from './floorplan';
import { catalogMaterials, furnitureLabels } from './materials';
import { corridor } from './overrides';

export interface CardData {
  kicker: string;
  title: string;
  note: string;
  kpis: { label: string; value: string }[];
  finishes: { label: string; value: string }[];
  items: string[];
  theme: 'light' | 'dark';
}

const PYEONG = 3.305785;
const total = spec.rooms.reduce((a, r) => a + r.area_m2, 0);
const bedrooms = spec.rooms.filter((r) => /^침실\d*$|^안방$/.test(r.name)).length;
const baths = spec.rooms.filter((r) => r.name.includes('욕실')).length;
const fmt = (n: number, d = 2) => n.toFixed(d);
const matLabel = (key: string) => catalogMaterials[key]?.label ?? key;

function itemsIn(roomIds: string[], only?: string[]): string[] {
  const names = spec.furniture.filter((f) => roomIds.includes(f.room) && (!only || only.includes(f.name))).map((f) => f.name);
  const counts = new Map<string, number>();
  names.forEach((n) => counts.set(n, (counts.get(n) ?? 0) + 1));
  return [...counts].map(([n, c]) => `${furnitureLabels[n] ?? n}${c > 1 ? ` × ${c}` : ''}`);
}

function roomCard(stop: StopId, roomIds: string[], note: string, theme: CardData['theme'], only?: string[]): CardData {
  const main = roomById(roomIds[0]);
  const area = roomIds.reduce((a, id) => a + roomById(id).area_m2, 0);
  return {
    kicker: stop,
    title: roomIds.length > 1 ? `${main.name} + ${roomIds.slice(1).map((id) => roomById(id).name).join(' · ')}` : main.name,
    note,
    kpis: [
      { label: '면적', value: `${fmt(area)} m²` },
      { label: '평', value: `${fmt(area / PYEONG, 1)}평` },
      { label: '크기', value: `${fmt(main.size[0])} × ${fmt(main.size[1])} m` },
      { label: '천장고', value: `${fmt(CEILING)} m` },
    ],
    finishes: [
      { label: '바닥', value: matLabel(main.floor_material) },
      { label: '벽', value: matLabel(main.wall_material) },
    ],
    items: itemsIn(roomIds, only),
    theme,
  };
}

export const cards: Record<StopId, CardData> = {
  corridor: {
    kicker: 'corridor',
    title: `${corridor.unitNumber}호 현관 앞`,
    note: '엘리베이터 홀에서 현관문까지. 문이 열리면 집 안으로 들어간다.',
    kpis: [
      { label: '세대', value: `${corridor.unitNumber}호 · 7층` },
      { label: '실면적 합', value: `${fmt(total)} m²` },
      { label: '구성', value: `침실 ${bedrooms} · 욕실 ${baths}` },
      { label: '천장고', value: `${fmt(CEILING)} m` },
    ],
    finishes: [{ label: '복도 바닥', value: matLabel('floor_porcelain_600') }],
    items: [],
    theme: 'light',
  },
  entrance: roomCard('entrance', ['R01', 'R02'], '신발장과 현관창고가 붙은 현관. 정면으로 거실과 주방이 이어진다.', 'light'),
  living: roomCard('living', ['R12'], '남쪽 바닥까지 내려오는 통창 앞의 거실. 소파와 벽걸이 TV가 마주 본다.', 'light'),
  kitchen: roomCard('kitchen', ['R13'], '창 아래 일자형 조리대와 아일랜드 바. 대리석 상판과 상부장 간접등.', 'light', [
    'kitchen_counter',
    'island_bar',
    'bar_stool',
    'fridge',
    'kimchi_fridge',
  ]),
  dining: roomCard('dining', ['R13'], '주방과 한 공간을 쓰는 식당. 4인 식탁 위로 펜던트 조명이 내려온다.', 'dark', ['dining_table', 'dining_chair']),
  master: roomCard('master', ['R09', 'R08', 'R07'], '안방에서 드레스룸을 지나 안방욕실로 이어지는 동선.', 'dark'),
};
