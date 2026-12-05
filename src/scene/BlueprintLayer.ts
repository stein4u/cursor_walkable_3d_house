// 스펙에서 2D 평면도(벽 해칭·창·문 호·실명·치수·표제란)를 캔버스 텍스처로 그린다
import * as THREE from 'three';
import {
  allFurnitureBoxes,
  allWallPieces,
  doorAngle,
  doorLeaf,
  leafDoorIds,
  openingSpan,
  spec,
  type PlanBox,
  type Rect,
} from '../config/floorplan';
import { corridor } from '../config/overrides';

/** 종이가 덮는 도면 범위(m). 건물 밖 여백에 치수선과 표제란이 들어간다. */
export const PAPER_EXTENT: Rect = [-1.6, -1.8, 18.6, 15.2];
const PX = 2048 / (PAPER_EXTENT[2] - PAPER_EXTENT[0]);
const W = 2048;
const H = Math.round((PAPER_EXTENT[3] - PAPER_EXTENT[1]) * PX);

const INK = '#1d1d1f';
const PAPER = '#eee9df';
const FAINT = 'rgba(29,29,31,0.08)';
const SCAN = '#e85d2a';

const X = (x: number) => (x - PAPER_EXTENT[0]) * PX;
const Y = (y: number) => (PAPER_EXTENT[3] - y) * PX;

function boxPath(ctx: CanvasRenderingContext2D, b: PlanBox): void {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hl = b.length / 2;
  const hd = b.depth / 2;
  ctx.beginPath();
  [[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd]].forEach(([u, v], i) => {
    const x = X(b.cx + u * c - v * s);
    const y = Y(b.cy + u * s + v * c);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/** 실별 치수 체인(mm). 원본 평면도 치수선을 따른다. */
const chains: { side: 'top' | 'bottom' | 'left' | 'right'; values: number[] }[] = [
  { side: 'top', values: [2150, 2500, 2790, 6780, 2780] },
  { side: 'bottom', values: [1900, 4760, 5520, 4820] },
  { side: 'left', values: [2430, 1860, 2620, 3990, 1050] },
  { side: 'right', values: [1300, 3390, 2320, 4390, 1500] },
];

function drawChain(ctx: CanvasRenderingContext2D, side: (typeof chains)[number]['side'], values: number[]): void {
  const [bx1, by1, bx2, by2] = spec.meta.building_extent;
  const gap = 0.75;
  const horizontal = side === 'top' || side === 'bottom';
  const line = side === 'top' ? by2 + gap : side === 'bottom' ? by1 - gap : side === 'left' ? bx1 - gap : bx2 + gap;
  let s = horizontal ? bx1 : by2;
  const dir = horizontal ? 1 : -1;
  const total = values.reduce((a, b) => a + b, 0) / 1000;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.font = `500 ${Math.round(PX * 0.2)}px Pretendard, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const pt = (a: number, off = 0): [number, number] => (horizontal ? [X(a), Y(line + off)] : [X(line + off), Y(a)]);
  const tick = (a: number) => {
    const [x, y] = pt(a);
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 5);
    ctx.lineTo(x + 5, y - 5);
    ctx.stroke();
  };
  ctx.beginPath();
  ctx.moveTo(...pt(s));
  ctx.lineTo(...pt(s + dir * total));
  ctx.stroke();
  tick(s);
  for (const v of values) {
    const next = s + (dir * v) / 1000;
    tick(next);
    const mid = (s + next) / 2;
    const [x, y] = pt(mid, side === 'bottom' || side === 'right' ? -0.06 : 0.06);
    ctx.save();
    ctx.translate(x, y);
    if (!horizontal) ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = side === 'bottom' || side === 'right' ? 'top' : 'bottom';
    ctx.fillText(String(v), 0, 0);
    ctx.restore();
    s = next;
  }
}

function drawLabel(ctx: CanvasRenderingContext2D, name: string, sub: string, x: number, y: number, size: number): void {
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(PX * size)}px Pretendard, system-ui, sans-serif`;
  ctx.fillText(name, X(x), Y(y) - PX * size * 0.45);
  ctx.font = `400 ${Math.round(PX * size * 0.62)}px Pretendard, system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(29,29,31,0.7)';
  ctx.fillText(sub, X(x), Y(y) + PX * size * 0.55);
}

export function drawBlueprint(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1;
  for (let x = Math.ceil(PAPER_EXTENT[0] * 2) / 2; x <= PAPER_EXTENT[2]; x += 0.5) {
    ctx.beginPath();
    ctx.moveTo(X(x), 0);
    ctx.lineTo(X(x), H);
    ctx.stroke();
  }
  for (let y = Math.ceil(PAPER_EXTENT[1] * 2) / 2; y <= PAPER_EXTENT[3]; y += 0.5) {
    ctx.beginPath();
    ctx.moveTo(0, Y(y));
    ctx.lineTo(W, Y(y));
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(29,29,31,0.35)';
  ctx.lineWidth = 1.2;
  for (const f of allFurnitureBoxes) {
    if (f.z0 > 0.5) continue;
    boxPath(ctx, f);
    ctx.stroke();
  }

  const solid = allWallPieces.filter((p) => p.z0 < 1e-3 && p.z1 > 2);
  const sills = allWallPieces.filter((p) => p.z0 < 1e-3 && p.z1 <= 2);
  ctx.fillStyle = INK;
  for (const p of solid) {
    boxPath(ctx, p);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (const p of sills) {
    boxPath(ctx, p);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    const hl = p.length / 2;
    ctx.moveTo(X(p.cx - hl * c), Y(p.cy - hl * s));
    ctx.lineTo(X(p.cx + hl * c), Y(p.cy + hl * s));
    ctx.stroke();
  }

  ctx.lineWidth = 1.4;
  for (const id of leafDoorIds) {
    const leaf = doorLeaf(id);
    const w = leaf.opening.width;
    const a0 = doorAngle(leaf, 0);
    const a1 = doorAngle(leaf, 1);
    const [hx, hy] = leaf.hinge;
    ctx.strokeStyle = id === 'O06' ? SCAN : INK;
    ctx.beginPath();
    ctx.moveTo(X(hx), Y(hy));
    ctx.lineTo(X(hx + Math.cos(a1) * w), Y(hy + Math.sin(a1) * w));
    ctx.stroke();
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(X(hx), Y(hy), w * PX, -a0, -a1, leaf.openSign > 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const noLeaf = spec.openings.find((o) => o.subtype === 'opening_no_leaf');
  if (noLeaf) {
    const { a, b } = openingSpan(noLeaf);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(X(a[0]), Y(a[1]));
    ctx.lineTo(X(b[0]), Y(b[1]));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const room of spec.rooms) {
    const [x1, y1, x2, y2] = room.bounds;
    const small = Math.min(x2 - x1, y2 - y1) < 1.8;
    const size = room.area_m2 > 20 ? 0.36 : small ? 0.2 : 0.26;
    drawLabel(ctx, room.name, `${room.area_m2.toFixed(2)} m²  ${room.size[0].toFixed(2)} × ${room.size[1].toFixed(2)}`, (x1 + x2) / 2, (y1 + y2) / 2, size);
  }
  drawLabel(ctx, '공용 복도', `${corridor.unitNumber}호 앞`, (corridor.x1 + corridor.x2) / 2, (corridor.y1 + corridor.y2) / 2 + 0.3, 0.24);

  for (const c of chains) drawChain(ctx, c.side, c.values);

  const total = spec.rooms.reduce((a, r) => a + r.area_m2, 0);
  const tbW = 4.6;
  const tbH = 0.9;
  const tx = PAPER_EXTENT[2] - 0.25 - tbW;
  const ty = PAPER_EXTENT[1] + 0.2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(X(tx), Y(ty + tbH), tbW * PX, tbH * PX);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(PX * 0.3)}px Pretendard, system-ui, sans-serif`;
  ctx.fillText('MY HOME', X(tx + 0.2), Y(ty + tbH * 0.5));
  ctx.font = `500 ${Math.round(PX * 0.17)}px ui-monospace, monospace`;
  ctx.fillText(`SHEET A-101 · 1:100 · ${total.toFixed(2)} m²`, X(tx + 1.85), Y(ty + tbH * 0.5));
  ctx.fillStyle = SCAN;
  ctx.fillRect(X(tx), Y(ty + tbH), 0.08 * PX, tbH * PX);
}

export function createBlueprintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  drawBlueprint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
