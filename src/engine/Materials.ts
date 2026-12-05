// 재질 키 → 절차적 텍스처와 스캔 리빌이 적용된 공용 재질(캐싱, 같은 키는 같은 재질 인스턴스)
import * as THREE from 'three';
import { applyReveal } from './ScanRevealShader';
import { surface, type TextureId } from './ProceduralTextures';

interface MaterialDef {
  color: string;
  roughness: number;
  metalness?: number;
  tex?: TextureId;
  bumpScale?: number;
  transparent?: boolean;
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
  doubleSide?: boolean;
  section?: boolean;
  reveal?: boolean;
  physical?: boolean;
}

const defs = {
  floor_oak_herringbone: { color: '#ffffff', roughness: 1, tex: 'oak_herringbone', bumpScale: 0.6 },
  floor_porcelain_600: { color: '#ffffff', roughness: 1, tex: 'porcelain_600', bumpScale: 0.4 },
  floor_walnut_plank: { color: '#ffffff', roughness: 0.5, tex: 'walnut_plank', bumpScale: 0.5 },
  floor_entrance: { color: '#ffffff', roughness: 1, tex: 'porcelain_600', bumpScale: 0.4, transparent: true, opacity: 1 },
  wall_linen_warm: { color: '#ffffff', roughness: 0.88, tex: 'linen', bumpScale: 0.25, section: true },
  wall_silk_beige: { color: '#ffffff', roughness: 0.6, tex: 'silk', bumpScale: 0.2 },
  wall_limewash_gray: { color: '#ffffff', roughness: 0.9, tex: 'limewash', bumpScale: 0.4 },
  wall_paint: { color: '#d8d5cf', roughness: 0.85, tex: 'limewash', bumpScale: 0.3 },
  ceiling: { color: '#f6f4ef', roughness: 0.95 },
  baseboard: { color: '#f2f0eb', roughness: 0.4 },
  oak: { color: '#c9a27a', roughness: 0.55, tex: 'wood_grain' },
  walnut: { color: '#6e4b33', roughness: 0.5, tex: 'wood_grain' },
  walnut_fluted: { color: '#6e4b33', roughness: 0.5, tex: 'fluted', bumpScale: 3 },
  oak_fluted: { color: '#c9a27a', roughness: 0.55, tex: 'fluted', bumpScale: 3 },
  white_lacquer: { color: '#f1efea', roughness: 0.35 },
  marble: { color: '#ffffff', roughness: 0.2, tex: 'marble' },
  stone_light: { color: '#cfc8bc', roughness: 0.6, tex: 'limewash' },
  stone_dark: { color: '#4a4744', roughness: 0.55, tex: 'limewash' },
  fabric_sofa: { color: '#d9d1c4', roughness: 0.95, tex: 'fabric', bumpScale: 0.8 },
  fabric_bed: { color: '#8f8a80', roughness: 0.95, tex: 'fabric', bumpScale: 0.8 },
  linen_white: { color: '#f4f1ea', roughness: 0.9, tex: 'fabric', bumpScale: 0.5 },
  cushion_terracotta: { color: '#b4603f', roughness: 0.9, tex: 'fabric', bumpScale: 0.6 },
  cushion_brown: { color: '#6b4b36', roughness: 0.9, tex: 'fabric', bumpScale: 0.6 },
  rug: { color: '#d8ccb6', roughness: 1, tex: 'fabric', bumpScale: 1.2 },
  leather_terracotta: { color: '#9c5236', roughness: 0.55 },
  leather_brown: { color: '#5a3d2b', roughness: 0.55 },
  black_metal: { color: '#1e1e20', roughness: 0.4, metalness: 0.6 },
  brass: { color: '#c39a5a', roughness: 0.3, metalness: 1 },
  stainless: { color: '#c9cbcc', roughness: 0.3, metalness: 0.9 },
  aluminum: { color: '#b8bcc0', roughness: 0.35, metalness: 0.9 },
  ceramic: { color: '#f7f7f5', roughness: 0.15 },
  terracotta: { color: '#a95d3f', roughness: 0.85, tex: 'limewash' },
  leaf: { color: '#4d6b3a', roughness: 0.7, doubleSide: true },
  screen: { color: '#0d0e10', roughness: 0.15, metalness: 0.2, emissive: '#1a2230', emissiveIntensity: 0.4 },
  emissive_warm: { color: '#ffe2b0', roughness: 0.5, emissive: '#ffcf8a', emissiveIntensity: 2 },
  painting_a: { color: '#ffffff', roughness: 0.8, tex: 'painting_a' },
  painting_b: { color: '#ffffff', roughness: 0.8, tex: 'painting_b' },
  door_oak: { color: '#d4b48e', roughness: 0.5, tex: 'wood_grain' },
  door_dark: { color: '#2f3134', roughness: 0.45, metalness: 0.3 },
  frame_white: { color: '#f4f3ef', roughness: 0.4 },
  frame_black: { color: '#202022', roughness: 0.4, metalness: 0.4 },
  mirror: { color: '#dfe4e6', roughness: 0.03, metalness: 1 },
  book_a: { color: '#8c3b2e', roughness: 0.8 },
  book_b: { color: '#2f4a5c', roughness: 0.8 },
  book_c: { color: '#d6c7a8', roughness: 0.8 },
  clothes_a: { color: '#d9cdb8', roughness: 0.95, tex: 'fabric' },
  clothes_b: { color: '#3c4656', roughness: 0.95, tex: 'fabric' },
  clothes_c: { color: '#f2f0ea', roughness: 0.95, tex: 'fabric' },
  glass: { color: '#dfe9ec', roughness: 0.05, transparent: true, opacity: 0.18, reveal: false, doubleSide: true },
  sheer: { color: '#f7f4ee', roughness: 0.9, transparent: true, opacity: 0.6, doubleSide: true },
  desk: { color: '#5e5f63', roughness: 0.85, tex: 'desk', reveal: false },
  paper_sheet: { color: '#ffffff', roughness: 0.9, reveal: false },
  pencil: { color: '#d9a227', roughness: 0.5, reveal: false },
  graphite: { color: '#2b2b2d', roughness: 0.4, reveal: false },
  wood_raw: { color: '#e0c097', roughness: 0.7, reveal: false },
  ruler: { color: '#b8bcc0', roughness: 0.35, metalness: 0.9, reveal: false },
} satisfies Record<string, MaterialDef>;

export type MaterialKey = keyof typeof defs;

const cache = new Map<MaterialKey, THREE.MeshStandardMaterial>();
let anisotropy = 1;

export function setAnisotropy(value: number): void {
  anisotropy = value;
}

export function material(key: MaterialKey): THREE.MeshStandardMaterial {
  const hit = cache.get(key);
  if (hit) return hit;
  const def: MaterialDef = defs[key];
  const m = new THREE.MeshStandardMaterial({
    name: key,
    color: def.color,
    roughness: def.roughness,
    metalness: def.metalness ?? 0,
    transparent: def.transparent ?? false,
    opacity: def.opacity ?? 1,
    side: def.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: 0.45,
  });
  if (def.transparent) m.depthWrite = false;
  if (def.emissive) {
    m.emissive.set(def.emissive);
    m.emissiveIntensity = def.emissiveIntensity ?? 1;
  }
  if (def.tex) {
    const maps = surface(def.tex);
    const repeat = maps.tile > 0 ? 1 / maps.tile : 1;
    for (const t of [maps.map, maps.roughnessMap, maps.bumpMap]) {
      if (!t) continue;
      t.repeat.set(repeat, repeat);
      t.anisotropy = anisotropy;
    }
    if (maps.map) m.map = maps.map;
    if (maps.roughnessMap) m.roughnessMap = maps.roughnessMap;
    if (maps.bumpMap) {
      m.bumpMap = maps.bumpMap;
      m.bumpScale = def.bumpScale ?? 1;
    }
  }
  if (def.reveal !== false) applyReveal(m, { section: def.section });
  cache.set(key, m);
  return m;
}
