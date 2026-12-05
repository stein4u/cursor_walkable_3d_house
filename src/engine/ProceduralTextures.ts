// Canvas2D로 마감재 텍스처(색·거칠기·범프)를 절차적으로 생성하고 캐싱한다(외부 이미지 없음)
import * as THREE from 'three';

export type TextureId =
  | 'oak_herringbone'
  | 'porcelain_600'
  | 'walnut_plank'
  | 'linen'
  | 'silk'
  | 'limewash'
  | 'wood_grain'
  | 'marble'
  | 'fabric'
  | 'fluted'
  | 'painting_a'
  | 'painting_b'
  | 'desk';

export interface SurfaceMaps {
  map?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  bumpMap?: THREE.Texture;
  /** 텍스처 한 장이 덮는 실제 크기(m). 0이면 UV 0~1을 그대로 쓴다. */
  tile: number;
}

type Ctx = CanvasRenderingContext2D;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(i: number, j: number, salt = 0): number {
  return mulberry32((i * 73856093) ^ (j * 19349663) ^ (salt * 83492791))();
}

function canvas(size: number, height = size): { c: HTMLCanvasElement; ctx: Ctx } {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  return { c, ctx };
}

/** 이음매 없이 반복되는 회색조 fBm 노이즈 캔버스 */
const noiseCache = new Map<string, HTMLCanvasElement>();
function noise(size: number, seed: number, cells = 8, octaves = 4): HTMLCanvasElement {
  const key = `${size}:${seed}:${cells}:${octaves}`;
  const hit = noiseCache.get(key);
  if (hit) return hit;
  const { c, ctx } = canvas(size);
  const img = ctx.createImageData(size, size);
  const value = (x: number, y: number, period: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const v = (i: number, j: number) => hash2(((i % period) + period) % period, ((j % period) + period) % period, seed);
    const a = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * sx;
    const b = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let amp = 0.5;
      let norm = 0;
      for (let o = 0; o < octaves; o++) {
        const period = cells << o;
        sum += amp * value((x / size) * period, (y / size) * period, period);
        norm += amp;
        amp *= 0.5;
      }
      const g = Math.round((sum / norm) * 255);
      const k = (y * size + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = g;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  noiseCache.set(key, c);
  return c;
}

function tex(c: HTMLCanvasElement, srgb: boolean, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function overlay(ctx: Ctx, src: HTMLCanvasElement, alpha: number, mode: GlobalCompositeOperation, w: number, h = w): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = mode;
  ctx.drawImage(src, 0, 0, w, h);
  ctx.restore();
}

const gray = (v: number) => {
  const g = Math.round(THREE.MathUtils.clamp(v, 0, 1) * 255);
  return `rgb(${g},${g},${g})`;
};

/** 오크 헤링본: 판 0.6 × 0.1m, 격자 (W,W)·(L,-L)로 1.2m마다 반복 */
function oakHerringbone(S: number): SurfaceMaps {
  const T = 1.2;
  const L = 0.6;
  const W = 0.1;
  const n = L / W;
  const color = canvas(S);
  const rough = canvas(S);
  const bump = canvas(S);
  const grain = noise(256, 11, 4, 4);
  for (const k of [color.ctx, rough.ctx, bump.ctx]) k.scale(S / T, S / T);
  const plank = (x: number, y: number, w: number, h: number, seed: number) => {
    const r = mulberry32(seed);
    const light = 58 + r() * 12;
    const ctx = color.ctx;
    ctx.fillStyle = `hsl(${30 + r() * 6}, ${34 + r() * 10}%, ${light}%)`;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.globalCompositeOperation = 'multiply';
    const along = w > h;
    ctx.translate(x, y);
    if (!along) {
      ctx.rotate(Math.PI / 2);
      ctx.translate(0, -w);
    }
    ctx.drawImage(grain, -r() * 0.3, -r() * 0.6, L * 1.6, W * 6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,45,25,0.55)';
    ctx.lineWidth = 0.0025;
    ctx.strokeRect(x, y, w, h);
    rough.ctx.fillStyle = gray(0.42 + r() * 0.1);
    rough.ctx.fillRect(x, y, w, h);
    rough.ctx.strokeStyle = gray(0.85);
    rough.ctx.lineWidth = 0.004;
    rough.ctx.strokeRect(x, y, w, h);
    bump.ctx.fillStyle = gray(0.6);
    bump.ctx.fillRect(x, y, w, h);
    bump.ctx.strokeStyle = gray(0.15);
    bump.ctx.lineWidth = 0.004;
    bump.ctx.strokeRect(x, y, w, h);
  };
  for (let j = -3; j <= 3; j++) {
    for (let i = -30; i <= 30; i++) {
      const ox = i * W + j * L;
      const oy = i * W - j * L;
      if (ox > T + 0.1 || ox < -L - W || oy > T + L || oy < -L - W) continue;
      const jj = ((j % 2) + 2) % 2;
      const ii = (((i - n * (j - jj)) % (2 * n)) + 2 * n) % (2 * n);
      plank(ox, oy, L, W, Math.floor(hash2(ii, jj, 1) * 1e9));
      plank(ox + L, oy + W - L, W, L, Math.floor(hash2(ii, jj, 2) * 1e9));
    }
  }
  return { map: tex(color.c, true), roughnessMap: tex(rough.c, false), bumpMap: tex(bump.c, false), tile: T };
}

/** 600 포세린 타일 2×2(1.2m), 줄눈 3mm, 옅은 결 */
function porcelain(S: number): SurfaceMaps {
  const T = 1.2;
  const color = canvas(S);
  const rough = canvas(S);
  const bump = canvas(S);
  const mottling = noise(256, 21, 6, 5);
  for (const k of [color.ctx, rough.ctx, bump.ctx]) k.scale(S / T, S / T);
  color.ctx.fillStyle = '#b8b2a8';
  color.ctx.fillRect(0, 0, T, T);
  rough.ctx.fillStyle = gray(0.9);
  rough.ctx.fillRect(0, 0, T, T);
  bump.ctx.fillStyle = gray(0.2);
  bump.ctx.fillRect(0, 0, T, T);
  const g = 0.0015;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const r = mulberry32(tx * 7 + ty * 13 + 5);
      const x = tx * 0.6 + g;
      const y = ty * 0.6 + g;
      const s = 0.6 - 2 * g;
      color.ctx.fillStyle = `hsl(36, ${8 + r() * 4}%, ${83 + r() * 3}%)`;
      color.ctx.fillRect(x, y, s, s);
      color.ctx.save();
      color.ctx.beginPath();
      color.ctx.rect(x, y, s, s);
      color.ctx.clip();
      color.ctx.globalAlpha = 0.12;
      color.ctx.globalCompositeOperation = 'multiply';
      color.ctx.drawImage(mottling, x - r() * 0.3, y - r() * 0.3, 0.9, 0.9);
      color.ctx.globalAlpha = 0.25;
      color.ctx.globalCompositeOperation = 'source-over';
      color.ctx.strokeStyle = '#a9a398';
      color.ctx.lineWidth = 0.0015;
      for (let v = 0; v < 2; v++) {
        color.ctx.beginPath();
        color.ctx.moveTo(x, y + r() * s);
        color.ctx.bezierCurveTo(x + s * 0.3, y + r() * s, x + s * 0.6, y + r() * s, x + s, y + r() * s);
        color.ctx.stroke();
      }
      color.ctx.restore();
      rough.ctx.fillStyle = gray(0.2 + r() * 0.08);
      rough.ctx.fillRect(x, y, s, s);
      bump.ctx.fillStyle = gray(0.62);
      bump.ctx.fillRect(x, y, s, s);
    }
  }
  return { map: tex(color.c, true), roughnessMap: tex(rough.c, false), bumpMap: tex(bump.c, false), tile: T };
}

/** 월넛 원목 마루: 폭 0.15m 판 8줄, 줄마다 이음매 1곳 */
function walnutPlank(S: number): SurfaceMaps {
  const T = 1.2;
  const color = canvas(S);
  const bump = canvas(S);
  const grain = noise(256, 31, 4, 4);
  for (const k of [color.ctx, bump.ctx]) k.scale(S / T, S / T);
  bump.ctx.fillStyle = gray(0.6);
  bump.ctx.fillRect(0, 0, T, T);
  for (let row = 0; row < 8; row++) {
    const r = mulberry32(row + 40);
    const y = row * 0.15;
    const joint = r() * T;
    for (const [x0, x1] of [
      [joint - T, joint],
      [joint, joint + T],
    ]) {
      color.ctx.fillStyle = `hsl(${22 + r() * 6}, ${30 + r() * 8}%, ${24 + r() * 8}%)`;
      color.ctx.fillRect(x0, y, x1 - x0, 0.15);
    }
    color.ctx.save();
    color.ctx.beginPath();
    color.ctx.rect(0, y, T, 0.15);
    color.ctx.clip();
    color.ctx.globalAlpha = 0.35;
    color.ctx.globalCompositeOperation = 'multiply';
    color.ctx.drawImage(grain, 0, y - r() * 0.4, T, 0.8);
    color.ctx.restore();
    color.ctx.strokeStyle = 'rgba(20,12,6,0.6)';
    color.ctx.lineWidth = 0.002;
    color.ctx.strokeRect(-0.01, y, T + 0.02, 0.15);
    color.ctx.beginPath();
    color.ctx.moveTo(joint, y);
    color.ctx.lineTo(joint, y + 0.15);
    color.ctx.stroke();
    bump.ctx.strokeStyle = gray(0.15);
    bump.ctx.lineWidth = 0.003;
    bump.ctx.strokeRect(-0.01, y, T + 0.02, 0.15);
  }
  return { map: tex(color.c, true), bumpMap: tex(bump.c, false), tile: T };
}

/** 벽지·도장·패브릭처럼 단색 바탕에 결만 있는 표면 */
function woven(S: number, T: number, base: string, lines: number, seed: number, alpha: number): SurfaceMaps {
  const color = canvas(S);
  const bump = canvas(S);
  const r = mulberry32(seed);
  color.ctx.fillStyle = base;
  color.ctx.fillRect(0, 0, S, S);
  bump.ctx.fillStyle = gray(0.5);
  bump.ctx.fillRect(0, 0, S, S);
  const step = S / lines;
  for (let i = 0; i < lines; i++) {
    for (const [ctx, a] of [
      [color.ctx, alpha],
      [bump.ctx, 0.5],
    ] as const) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},${a * r()})`;
      ctx.fillRect(0, i * step, S, step * 0.5);
      ctx.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},${a * r()})`;
      ctx.fillRect(i * step, 0, step * 0.5, S);
    }
  }
  overlay(color.ctx, noise(256, seed, 4, 4), alpha * 1.5, 'multiply', S);
  return { map: tex(color.c, true), bumpMap: tex(bump.c, false), tile: T };
}

function blotchy(S: number, T: number, base: string, seed: number, alpha: number): SurfaceMaps {
  const color = canvas(S);
  color.ctx.fillStyle = base;
  color.ctx.fillRect(0, 0, S, S);
  overlay(color.ctx, noise(256, seed, 3, 5), alpha, 'multiply', S);
  overlay(color.ctx, noise(256, seed + 1, 6, 3), alpha * 0.6, 'screen', S);
  const bump = canvas(S);
  bump.ctx.drawImage(noise(256, seed, 3, 5), 0, 0, S, S);
  return { map: tex(color.c, true), bumpMap: tex(bump.c, false), tile: T };
}

/** 가구용 중립 나뭇결(재질 색으로 오크·월넛을 입힌다) */
function woodGrain(S: number): SurfaceMaps {
  const color = canvas(S);
  color.ctx.fillStyle = '#ffffff';
  color.ctx.fillRect(0, 0, S, S);
  color.ctx.globalAlpha = 0.35;
  color.ctx.globalCompositeOperation = 'multiply';
  const g = noise(256, 51, 4, 4);
  for (let i = 0; i < 4; i++) color.ctx.drawImage(g, 0, (i * S) / 4, S, S / 4);
  return { map: tex(color.c, true), tile: 0.8 };
}

function marble(S: number): SurfaceMaps {
  const color = canvas(S);
  const ctx = color.ctx;
  ctx.fillStyle = '#efede8';
  ctx.fillRect(0, 0, S, S);
  overlay(ctx, noise(256, 61, 3, 5), 0.12, 'multiply', S);
  const r = mulberry32(62);
  ctx.strokeStyle = 'rgba(120,118,112,0.18)';
  ctx.filter = 'blur(1px)';
  for (let i = 0; i < 9; i++) {
    ctx.lineWidth = 0.5 + r() * 1.5;
    ctx.beginPath();
    const y = r() * S;
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(S * 0.3, y + (r() - 0.5) * S * 0.6, S * 0.7, y + (r() - 0.5) * S * 0.6, S + 10, y + (r() - 0.5) * S * 0.3);
    ctx.stroke();
  }
  ctx.filter = 'none';
  return { map: tex(color.c, true), tile: 1.0 };
}

function fluted(S: number): SurfaceMaps {
  const bump = canvas(S, 4);
  const img = bump.ctx.createImageData(S, 4);
  const ribs = 8;
  for (let x = 0; x < S; x++) {
    const v = Math.round((0.5 + 0.5 * Math.cos((x / S) * ribs * Math.PI * 2)) * 255);
    for (let y = 0; y < 4; y++) {
      const k = (y * S + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  }
  bump.ctx.putImageData(img, 0, 0);
  return { bumpMap: tex(bump.c, false), tile: 0.2 };
}

/** 테라코타·오커·차콜 색면 추상화 */
function painting(S: number, seed: number): SurfaceMaps {
  const { c, ctx } = canvas(S, Math.round(S * 0.75));
  const r = mulberry32(seed);
  const palette = seed % 2 ? ['#b8583a', '#d59a5a', '#2c2a28', '#e8dcc8', '#8a6a4a'] : ['#e7dccb', '#c2703e', '#3a3836', '#9c8f7a', '#d8b48a'];
  ctx.fillStyle = palette[3];
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.7 + r() * 0.3;
    ctx.fillStyle = palette[Math.floor(r() * palette.length)];
    if (r() > 0.5) {
      ctx.beginPath();
      ctx.arc(r() * c.width, r() * c.height, (0.15 + r() * 0.3) * c.height, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(r() * c.width * 0.8, r() * c.height * 0.8, (0.2 + r() * 0.5) * c.width, (0.1 + r() * 0.4) * c.height);
    }
  }
  ctx.globalAlpha = 1;
  overlay(ctx, noise(256, seed, 8, 4), 0.25, 'overlay', c.width, c.height);
  return { map: tex(c, true, false), tile: 0 };
}

function desk(S: number): SurfaceMaps {
  return blotchy(S, 3.0, '#3a3b3e', 71, 0.12);
}

const cache = new Map<TextureId, SurfaceMaps>();
let lowQuality = false;
export let generationMs = 0;

export function setTextureQuality(low: boolean): void {
  lowQuality = low;
}

export function surface(id: TextureId): SurfaceMaps {
  const hit = cache.get(id);
  if (hit) return hit;
  const t0 = performance.now();
  const big = lowQuality ? 512 : 1024;
  const mid = lowQuality ? 256 : 512;
  const maps = ((): SurfaceMaps => {
    switch (id) {
      case 'oak_herringbone': return oakHerringbone(big);
      case 'porcelain_600': return porcelain(big);
      case 'walnut_plank': return walnutPlank(big);
      case 'linen': return woven(mid, 0.8, '#f3efe7', 160, 81, 0.05);
      case 'silk': return blotchy(mid, 0.8, '#eadfcd', 82, 0.08);
      case 'limewash': return blotchy(mid, 1.2, '#dad9d5', 83, 0.18);
      case 'wood_grain': return woodGrain(mid);
      case 'marble': return marble(mid);
      case 'fabric': return woven(256, 0.25, '#ffffff', 64, 84, 0.12);
      case 'fluted': return fluted(256);
      case 'painting_a': return painting(mid, 91);
      case 'painting_b': return painting(mid, 92);
      case 'desk': return desk(mid);
    }
  })();
  generationMs += performance.now() - t0;
  cache.set(id, maps);
  return maps;
}
