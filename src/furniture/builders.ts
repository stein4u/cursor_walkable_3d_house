// 가구 종류별 절차적 모델러. 로컬 좌표: x = 폭, +z = 정면, y = 바닥(0)에서 위
import * as THREE from 'three';
import { CEILING } from '../config/floorplan';
import { roundedBox } from '../engine/geometryUtils';
import { material, type MaterialKey } from '../engine/Materials';

export type Size3 = readonly [number, number, number];
export type Builder = (g: THREE.Group, size: Size3, ctx: { room: string; z0: number }) => void;

function put(g: THREE.Group, key: MaterialKey, geometry: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material(key));
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** 바닥면 y0 기준 상자 */
const bx = (g: THREE.Group, key: MaterialKey, w: number, h: number, d: number, x: number, y0: number, z: number) =>
  put(g, key, new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z);
const rb = (g: THREE.Group, key: MaterialKey, w: number, h: number, d: number, x: number, y0: number, z: number, r = 0.03) =>
  put(g, key, roundedBox(w, h, d, r), x, y0 + h / 2, z);
const cyl = (g: THREE.Group, key: MaterialKey, r0: number, r1: number, h: number, x: number, y0: number, z: number, seg = 16) =>
  put(g, key, new THREE.CylinderGeometry(r0, r1, h, seg), x, y0 + h / 2, z);

function legs(g: THREE.Group, w: number, d: number, h: number, inset = 0.04, t = 0.035, key: MaterialKey = 'black_metal'): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, key, t, h, t, sx * (w / 2 - inset), 0, sz * (d / 2 - inset));
}

function chair(g: THREE.Group, [w, d, h]: Size3, seat: MaterialKey, frame: MaterialKey): void {
  legs(g, w * 0.9, d * 0.9, 0.44, 0.03, 0.028, frame);
  rb(g, seat, w, 0.06, d * 0.9, 0, 0.44, 0.02, 0.02);
  rb(g, frame, w * 0.95, h - 0.5, 0.035, 0, 0.5, -d / 2 + 0.03, 0.012);
}

function shade(g: THREE.Group, x: number, y0: number, z: number, r = 0.12, h = 0.2): void {
  cyl(g, 'emissive_warm', r * 0.75, r, h, x, y0, z, 20);
}

function plant(g: THREE.Group, [w, d, h]: Size3): void {
  const r = Math.min(w, d) / 2;
  cyl(g, 'terracotta', r * 0.75, r * 0.55, Math.min(0.4, h * 0.3), 0, 0, 0, 14);
  const rand = mulberry(Math.round((w + h) * 1000));
  const potH = Math.min(0.4, h * 0.3);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const leaf = new THREE.IcosahedronGeometry(r * (0.55 - t * 0.25), 0);
    leaf.scale(1, 0.7, 1);
    put(g, 'leaf', leaf, (rand() - 0.5) * r * 1.1, potH + (h - potH) * (0.25 + t * 0.7), (rand() - 0.5) * r * 1.1, rand() * 6);
  }
  bx(g, 'wood_raw', 0.02, (h - potH) * 0.7, 0.02, 0, potH, 0);
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function painting(g: THREE.Group, [w, d, h]: Size3, key: 'painting_a' | 'painting_b'): void {
  bx(g, 'frame_black', w, h, d, 0, 0, 0);
  const canvas = put(g, key, new THREE.PlaneGeometry(w - 0.06, h - 0.06), 0, h / 2, d / 2 + 0.002);
  canvas.userData.keepUV = true;
}

function closet(g: THREE.Group, [w, d, h]: Size3, open: boolean): void {
  if (!open) {
    bx(g, 'white_lacquer', w, h - 0.01, d, 0, 0, 0);
    const doors = Math.max(1, Math.round(w / 0.55));
    for (let i = 1; i < doors; i++) bx(g, 'black_metal', 0.006, h - 0.1, 0.004, -w / 2 + (w * i) / doors, 0.05, d / 2 + 0.001);
    return;
  }
  bx(g, 'oak', w, h - 0.01, 0.02, 0, 0, -d / 2 + 0.01);
  for (const sx of [-1, 1]) bx(g, 'oak', 0.025, h - 0.01, d, sx * (w / 2 - 0.0125), 0, 0);
  bx(g, 'oak', w, 0.025, d, 0, 0.1, 0);
  bx(g, 'oak', w, 0.025, d, 0, 2.05, 0);
  bx(g, 'emissive_warm', w - 0.06, 0.01, 0.02, 0, 2.04, d / 2 - 0.04);
  put(g, 'brass', new THREE.CylinderGeometry(0.01, 0.01, w - 0.05, 8).rotateZ(Math.PI / 2), 0, 1.85, 0);
  const rand = mulberry(Math.round(w * 977));
  const keys: MaterialKey[] = ['clothes_a', 'clothes_b', 'clothes_c'];
  const n = Math.floor((w - 0.1) / 0.09);
  for (let i = 0; i < n; i++) {
    const len = 0.6 + rand() * 0.45;
    bx(g, keys[Math.floor(rand() * 3)], 0.035, len, Math.min(d - 0.06, 0.42), -w / 2 + 0.08 + i * 0.09, 1.82 - len, 0);
  }
  for (let i = 0; i < 4; i++) bx(g, keys[i % 3], 0.3, 0.06 + i * 0.01, d - 0.1, -w / 2 + 0.2 + i * 0.35, 0.125, 0);
}

export const builders: Record<string, Builder> = {
  kitchen_counter: (g, [w, d, h]) => {
    bx(g, 'white_lacquer', w, h - 0.14, d - 0.04, 0, 0.1, -0.02);
    bx(g, 'stone_dark', w, 0.1, d - 0.1, 0, 0, -0.06);
    bx(g, 'marble', w, 0.04, d, 0, h - 0.04, 0);
    bx(g, 'marble', w, 0.6, 0.015, 0, h, -d / 2 + 0.008);
    const doors = Math.round(w / 0.6);
    for (let i = 1; i < doors; i++) bx(g, 'black_metal', 0.004, h - 0.18, 0.004, -w / 2 + (w * i) / doors, 0.12, d / 2 - 0.018);
    bx(g, 'black_metal', w - 0.1, 0.012, 0.012, 0, h - 0.1, d / 2 - 0.01);
    bx(g, 'stainless', 0.7, 0.012, 0.42, -0.9, h - 0.005, 0.02);
    cyl(g, 'black_metal', 0.015, 0.015, 0.32, -0.9, h, -d / 2 + 0.08, 8);
    bx(g, 'black_metal', 0.02, 0.02, 0.2, -0.9, h + 0.3, -d / 2 + 0.17);
    bx(g, 'screen', 0.6, 0.006, 0.5, 1.0, h, 0.02);
    bx(g, 'oak_fluted', w, 0.72, 0.35, 0, 1.53, -d / 2 + 0.175);
    bx(g, 'emissive_warm', w - 0.1, 0.01, 0.03, 0, 1.52, -d / 2 + 0.31);
  },
  island_bar: (g, [w, d, h]) => {
    bx(g, 'walnut_fluted', w - 0.1, h - 0.14, d - 0.12, 0, 0.1, 0);
    bx(g, 'stone_dark', w - 0.2, 0.1, d - 0.2, 0, 0, 0);
    rb(g, 'marble', w, 0.04, d, 0, h - 0.04, 0, 0.01);
  },
  dining_table: (g, [w, d, h]) => {
    rb(g, 'oak', w, 0.04, d, 0, h - 0.04, 0, 0.012);
    legs(g, w, d, h - 0.04, 0.08, 0.04, 'black_metal');
  },
  dining_chair: (g, size) => chair(g, size, 'fabric_sofa', 'oak'),
  desk_chair: (g, size) => chair(g, size, 'fabric_bed', 'black_metal'),
  bar_stool: (g, [w, , h]) => {
    cyl(g, 'black_metal', w * 0.4, w * 0.45, 0.02, 0, 0, 0, 20);
    cyl(g, 'black_metal', 0.02, 0.02, h - 0.06, 0, 0.02, 0, 8);
    cyl(g, 'leather_terracotta', w * 0.45, w * 0.42, 0.05, 0, h - 0.05, 0, 20);
  },
  sofa: (g, [w, d, h]) => {
    rb(g, 'fabric_sofa', w, 0.3, d, 0, 0.08, 0, 0.04);
    bx(g, 'black_metal', w - 0.1, 0.08, d - 0.1, 0, 0, 0);
    rb(g, 'fabric_sofa', w, h - 0.38, 0.24, 0, 0.38, -d / 2 + 0.12, 0.06);
    for (const sx of [-1, 1]) rb(g, 'fabric_sofa', 0.2, 0.25, d, sx * (w / 2 - 0.1), 0.38, 0, 0.06);
    const n = 3;
    const cw = (w - 0.4) / n;
    for (let i = 0; i < n; i++) rb(g, 'fabric_sofa', cw - 0.02, 0.13, d - 0.3, -w / 2 + 0.2 + cw * (i + 0.5), 0.38, 0.1, 0.05);
    put(g, 'cushion_terracotta', roundedBox(0.45, 0.42, 0.14, 0.05).rotateX(-0.25), -w / 2 + 0.45, 0.72, -d / 2 + 0.33);
    put(g, 'cushion_brown', roundedBox(0.42, 0.4, 0.13, 0.05).rotateX(-0.25), w / 2 - 0.45, 0.71, -d / 2 + 0.33);
  },
  coffee_table: (g, [w, d, h]) => {
    rb(g, 'walnut', w, 0.05, d, 0, h - 0.05, 0, 0.02);
    rb(g, 'oak_fluted', w * 0.6, h - 0.05, d * 0.55, 0, 0, 0, 0.01);
    bx(g, 'book_a', 0.28, 0.03, 0.2, -0.25, h, 0.05);
    bx(g, 'book_c', 0.26, 0.025, 0.19, -0.24, h + 0.03, 0.04);
    cyl(g, 'ceramic', 0.05, 0.06, 0.16, 0.3, h, -0.05, 14);
  },
  tv_console: (g, [w, d, h]) => {
    bx(g, 'walnut_fluted', w, h - 0.1, d, 0, 0.1, 0);
    bx(g, 'black_metal', w - 0.1, 0.1, d - 0.1, 0, 0, 0);
  },
  tv: (g, [w, d, h]) => {
    bx(g, 'black_metal', w, h, d, 0, 0, 0);
    bx(g, 'screen', w - 0.02, h - 0.02, 0.002, 0, 0.01, d / 2 + 0.001);
  },
  plant: (g, size) => plant(g, size),
  fridge: (g, [w, d, h]) => {
    bx(g, 'stainless', w, h, d - 0.02, 0, 0, -0.01);
    bx(g, 'black_metal', 0.006, h - 0.1, 0.004, 0, 0.05, d / 2 - 0.018);
    for (const sx of [-1, 1]) bx(g, 'black_metal', 0.015, 0.5, 0.03, sx * 0.04, h * 0.45, d / 2);
  },
  kimchi_fridge: (g, [w, d, h]) => {
    bx(g, 'stainless', w, h, d - 0.02, 0, 0, -0.01);
    for (const y of [0.6, 1.2]) bx(g, 'black_metal', w - 0.04, 0.006, 0.004, 0, y, d / 2 - 0.018);
  },
  shoe_cabinet: (g, [w, d, h]) => {
    bx(g, 'oak_fluted', w, h - 0.15, d, 0, 0.15, 0);
    bx(g, 'emissive_warm', w - 0.06, 0.01, 0.02, 0, 0.14, d / 2 - 0.05);
  },
  shower_booth: (g, [w, d, h]) => {
    bx(g, 'stone_light', w, 0.04, d, 0, 0, 0);
    bx(g, 'glass', w, h - 0.05, 0.01, 0, 0.05, d / 2 - 0.005);
    bx(g, 'black_metal', w, 0.02, 0.02, 0, h - 0.02, d / 2 - 0.01);
    cyl(g, 'black_metal', 0.1, 0.1, 0.01, 0, h - 0.12, 0, 16);
  },
  vanity: (g, [w, d, h]) => {
    bx(g, 'walnut', w, 0.4, d, 0, h - 0.45, 0);
    bx(g, 'marble', w, 0.03, d, 0, h - 0.05, 0);
    rb(g, 'ceramic', 0.42, 0.12, 0.32, 0, h - 0.02, 0.02, 0.04);
    bx(g, 'mirror', w * 0.85, 0.75, 0.01, 0, h + 0.25, -d / 2 + 0.006);
    bx(g, 'emissive_warm', w * 0.85, 0.01, 0.015, 0, h + 1.0, -d / 2 + 0.02);
  },
  toilet: (g, [w, d, h]) => {
    rb(g, 'ceramic', w * 0.85, h * 0.52, d * 0.72, 0, 0, d * 0.08, 0.06);
    rb(g, 'ceramic', w * 0.95, 0.04, d * 0.66, 0, h * 0.52, d * 0.1, 0.02);
    rb(g, 'ceramic', w, h * 0.45, 0.18, 0, h * 0.52, -d / 2 + 0.09, 0.03);
  },
  bathtub: (g, [w, d, h]) => {
    rb(g, 'ceramic', w, h, d, 0, 0, 0, 0.05);
    bx(g, 'stone_light', w - 0.12, 0.01, d - 0.12, 0, h - 0.02, 0);
  },
  builtin_closet: (g, size, { room }) => closet(g, size, room === 'R08'),
  wardrobe: (g, size) => closet(g, size, false),
  bed: (g, [w, d, h]) => {
    bx(g, 'oak', w, 0.28, d - 0.06, 0, 0.04, 0.03);
    bx(g, 'linen_white', w - 0.06, 0.22, d - 0.14, 0, 0.3, 0.06);
    rb(g, 'fabric_bed', w - 0.02, 0.07, d * 0.6, 0, 0.5, d * 0.18, 0.03);
    rb(g, 'walnut_fluted', w + 0.1, h, 0.08, 0, 0, -d / 2 + 0.04, 0.01);
    for (const sx of [-1, 1]) rb(g, 'linen_white', w * 0.4, 0.13, 0.36, sx * w * 0.23, 0.52, -d / 2 + 0.32, 0.06);
  },
  nightstand: (g, [w, d, h]) => {
    bx(g, 'walnut', w, h, d, 0, 0, 0);
    bx(g, 'brass', w - 0.1, 0.01, 0.01, 0, h * 0.55, d / 2 + 0.005);
    cyl(g, 'brass', 0.05, 0.06, 0.18, 0, h, -0.04, 12);
    shade(g, 0, h + 0.18, -0.04, 0.11, 0.17);
  },
  desk: (g, [w, d, h]) => {
    rb(g, 'oak', w, 0.03, d, 0, h - 0.03, 0, 0.01);
    legs(g, w, d, h - 0.03, 0.05, 0.03);
    bx(g, 'book_b', 0.25, 0.04, 0.18, w / 2 - 0.25, h, -0.1);
  },
  washer: (g, [w, d, h]) => {
    bx(g, 'white_lacquer', w, h, d, 0, 0, 0);
    put(g, 'screen', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24).rotateX(Math.PI / 2), 0, h * 0.45, d / 2);
  },
  dryer: (g, [w, d, h]) => {
    bx(g, 'white_lacquer', w, h, d, 0, 0, 0);
    put(g, 'screen', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24).rotateX(Math.PI / 2), 0, h * 0.45, d / 2);
  },
  rug: (g, [w, d, h]) => {
    rb(g, 'rug', w, h, d, 0, 0, 0, 0.005);
  },
  // 연출 소품(overrides.decor)
  unit_plate: (g, [w, d, h]) => bx(g, 'black_metal', w, h, d, 0, 0, 0),
  wall_led: (g, [w, d, h]) => bx(g, 'emissive_warm', w, h, d, 0, 0, 0),
  console: (g, [w, d, h]) => bx(g, 'walnut_fluted', w, h, d, 0, 0, 0),
  painting_a: (g, size) => painting(g, size, 'painting_a'),
  painting_b: (g, size) => painting(g, size, 'painting_b'),
  table_lamp: (g, [w, , h]) => {
    cyl(g, 'ceramic', w * 0.25, w * 0.35, h * 0.5, 0, 0, 0, 14);
    shade(g, 0, h * 0.5, 0, w * 0.5, h * 0.45);
  },
  floor_lamp: (g, [w, , h]) => {
    cyl(g, 'black_metal', w * 0.4, w * 0.45, 0.03, 0, 0, 0, 20);
    cyl(g, 'black_metal', 0.012, 0.012, h - 0.3, 0, 0.03, 0, 8);
    shade(g, 0, h - 0.32, 0, w * 0.45, 0.32);
  },
  side_table: (g, [w, , h]) => {
    cyl(g, 'walnut', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 24);
    cyl(g, 'black_metal', 0.02, 0.02, h - 0.03, 0, 0, 0, 8);
    cyl(g, 'black_metal', w * 0.3, w * 0.3, 0.015, 0, 0, 0, 20);
  },
  pendant_small: (g, [w, , h], { z0 }) => {
    cyl(g, 'black_metal', 0.004, 0.004, CEILING - z0 - h, 0, h, 0, 4);
    cyl(g, 'black_metal', w * 0.2, w / 2, h * 0.8, 0, h * 0.2, 0, 20);
    put(g, 'emissive_warm', new THREE.SphereGeometry(w * 0.2, 12, 8), 0, h * 0.25, 0);
  },
  pendant_dome: (g, [w, , h], { z0 }) => {
    cyl(g, 'black_metal', 0.004, 0.004, CEILING - z0 - h, 0, h, 0, 4);
    cyl(g, 'brass', w * 0.12, w / 2, h, 0, 0, 0, 24);
    cyl(g, 'emissive_warm', w * 0.45, w * 0.45, 0.006, 0, -0.007, 0, 24);
  },
  vase: (g, [w, , h]) => {
    cyl(g, 'ceramic', w * 0.35, w / 2, h * 0.6, 0, 0, 0, 14);
    for (let i = 0; i < 3; i++) put(g, 'leaf', new THREE.IcosahedronGeometry(0.05, 0), (i - 1) * 0.04, h * 0.6 + 0.08 + i * 0.05, 0.01 * i);
  },
};

/** 쉬어 커튼 한 폭: 주름진 평면. 로컬 x = 폭, 정면 +z, 바닥 0 */
export function sheerPanel(g: THREE.Group, w: number, h: number): void {
  const geometry = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w * 40)), 1);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * Math.PI * w * 10) * 0.035);
  geometry.computeVertexNormals();
  const mesh = put(g, 'sheer', geometry, 0, h / 2, 0);
  mesh.castShadow = false;
}
