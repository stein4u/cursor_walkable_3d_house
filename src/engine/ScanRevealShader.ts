// 종이 도면(선화) ↔ 3D 재질을 구역별 오렌지 스캔 띠로 전환하는 셰이더 주입과 공용 유니폼
import * as THREE from 'three';
import { ZONES, revealAt, zoneDefs, zoneOfRoom, type ZoneId } from '../config/chapters';
import { planToWorld } from '../config/coords';
import { roomRects, spec, type Rect } from '../config/floorplan';
import { corridor } from '../config/overrides';

const MAX_RECTS = 32;
const ZONE_COUNT = ZONES.length;
const REST = ZONES.indexOf('rest');

interface ZoneRect {
  zone: ZoneId;
  rect: Rect;
}

const zoneRects: ZoneRect[] = [
  { zone: 'corridor', rect: [corridor.x1, corridor.y1, corridor.x2, corridor.y2] },
  ...spec.rooms.flatMap((room) => roomRects(room).map((rect) => ({ zone: zoneOfRoom(room.id), rect }))),
];
if (zoneRects.length > MAX_RECTS) throw new Error('reveal: too many rects');

/** 도면 직사각형 → 월드 xz 최소·최대 (x1, z1, x2, z2) */
function worldRect([x1, y1, x2, y2]: Rect): THREE.Vector4 {
  const a = planToWorld(x1, y1);
  const b = planToWorld(x2, y2);
  return new THREE.Vector4(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
}

function scanParams(zone: ZoneId): THREE.Vector4 {
  const [dx, dy] = zoneDefs[zone].scanDir;
  const d = planToWorld(dx, dy).setY(0).normalize();
  const rects = zone === 'rest' ? zoneRects : zoneRects.filter((r) => r.zone === zone);
  let lo = Infinity;
  let hi = -Infinity;
  for (const { rect } of rects) {
    const w = worldRect(rect);
    for (const [x, z] of [[w.x, w.y], [w.z, w.y], [w.x, w.w], [w.z, w.w]]) {
      const s = x * d.x + z * d.z;
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
  }
  return new THREE.Vector4(d.x, d.z, lo - 0.6, hi + 0.6);
}

const paperTexture = new THREE.DataTexture(new Uint8Array([238, 233, 223, 255]), 1, 1);
paperTexture.colorSpace = THREE.SRGBColorSpace;
paperTexture.needsUpdate = true;

export const revealUniforms = {
  uReveal: { value: new Array<number>(ZONE_COUNT).fill(0) },
  uScan: { value: ZONES.map(scanParams) },
  uRects: { value: [...zoneRects.map((r) => worldRect(r.rect)), ...Array.from({ length: MAX_RECTS - zoneRects.length }, () => new THREE.Vector4())] },
  uRectZone: { value: [...zoneRects.map((r) => ZONES.indexOf(r.zone)), ...new Array<number>(MAX_RECTS - zoneRects.length).fill(REST)] },
  uRectCount: { value: zoneRects.length },
  uBlueprint: { value: paperTexture as THREE.Texture },
  uBlueprintRect: { value: new THREE.Vector4(0, 0, 1, 1) },
};

let override: number | null = null;

/** 디버그 슬라이더용: 모든 구역 reveal을 고정(null이면 진행도대로) */
export function setRevealOverride(v: number | null): void {
  override = v;
}

export function updateReveal(p: number): void {
  ZONES.forEach((z, i) => {
    revealUniforms.uReveal.value[i] = override ?? revealAt(z, p);
  });
}

export function revealOf(zone: ZoneId): number {
  return revealUniforms.uReveal.value[ZONES.indexOf(zone)];
}

/** 종이 도면 텍스처와 그 텍스처가 덮는 도면 범위 */
export function setBlueprint(texture: THREE.Texture, planExtent: Rect): void {
  revealUniforms.uBlueprint.value = texture;
  revealUniforms.uBlueprintRect.value.copy(worldRect(planExtent));
}

const commonGlsl = /* glsl */ `
#define REVEAL_RECTS ${MAX_RECTS}
uniform float uReveal[${ZONE_COUNT}];
uniform vec4 uScan[${ZONE_COUNT}];
uniform vec4 uRects[REVEAL_RECTS];
uniform float uRectZone[REVEAL_RECTS];
uniform int uRectCount;
int revealZone(vec3 p) {
  int zone = ${REST};
  for (int i = 0; i < REVEAL_RECTS; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    if (p.x >= r.x - 0.02 && p.x <= r.z + 0.02 && p.z >= r.y - 0.02 && p.z <= r.w + 0.02) zone = int(uRectZone[i] + 0.5);
  }
  return zone;
}
`;

const SCAN_COLOR = 'vec3(0.91, 0.365, 0.165)';

export interface RevealOptions {
  /** 벽 윗면을 단면처럼 검게 칠한다 */
  section?: boolean;
}

/** MeshStandardMaterial 계열에 스캔 리빌을 주입한다. 같은 유니폼 객체를 공유하므로 값만 바꾸면 모두 반영된다. */
export function applyReveal<T extends THREE.Material>(material: T, options: RevealOptions = {}): T {
  const section = options.section ? 1 : 0;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, revealUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRevealPos;\nvarying vec3 vRevealNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 revealLocal = vec4(transformed, 1.0);
vec3 revealN = objectNormal;
#ifdef USE_INSTANCING
revealLocal = instanceMatrix * revealLocal;
revealN = mat3(instanceMatrix) * revealN;
#endif
vRevealPos = (modelMatrix * revealLocal).xyz;
vRevealNormal = normalize(mat3(modelMatrix) * revealN);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${commonGlsl}
uniform sampler2D uBlueprint;
uniform vec4 uBlueprintRect;
varying vec3 vRevealPos;
varying vec3 vRevealNormal;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
{
  vec3 rn = normalize(vRevealNormal);
  vec3 rp = vRevealPos + rn * 0.06;
  int zone = revealZone(rp);
  float reveal = uReveal[zone];
  vec4 scan = uScan[zone];
  float s = dot(vRevealPos.xz, scan.xy);
  float front = mix(scan.z, scan.w, reveal);
  float d = front - s;
  float covered = step(0.0, d);
  vec3 paper = vec3(0.933, 0.914, 0.875) * (0.84 + 0.16 * abs(rn.y));
  if (rn.y > 0.5 && vRevealPos.y < 0.03) {
    vec2 buv = vec2((vRevealPos.x - uBlueprintRect.x) / (uBlueprintRect.z - uBlueprintRect.x),
                    (uBlueprintRect.w - vRevealPos.z) / (uBlueprintRect.w - uBlueprintRect.y));
    paper = texture2D(uBlueprint, buv).rgb;
  }
  if (${section} == 1 && rn.y > 0.9 && vRevealPos.y > 0.05) paper = vec3(0.11, 0.11, 0.12);
  vec3 ap = abs(rn);
  vec2 gp = ap.y > ap.x && ap.y > ap.z ? vRevealPos.xz : (ap.x > ap.z ? vRevealPos.zy : vRevealPos.xy);
  vec2 g = abs(fract(gp * 2.0) - 0.5);
  float line = smoothstep(0.44, 0.49, max(g.x, g.y));
  float band = smoothstep(0.0, 0.04, d) * (1.0 - smoothstep(0.22, 0.4, d)) * step(0.001, reveal) * step(reveal, 0.999);
  gl_FragColor.rgb = mix(paper, gl_FragColor.rgb, covered);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, ${SCAN_COLOR}, band * (0.25 + 0.75 * line));
}`,
      );
  };
  material.customProgramCacheKey = () => `reveal${section}`;
  return material;
}

/** 구역 reveal이 낮을수록 진하게 보이는 2D 선화용 선 재질 */
export function createLineMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uReveal: revealUniforms.uReveal, uRects: revealUniforms.uRects, uRectZone: revealUniforms.uRectZone, uRectCount: revealUniforms.uRectCount },
    vertexShader: /* glsl */ `
varying vec3 vPos;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
${commonGlsl}
varying vec3 vPos;
void main() {
  float reveal = 1.0;
  bool any = false;
  for (int i = 0; i < REVEAL_RECTS; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    if (vPos.x >= r.x - 0.2 && vPos.x <= r.z + 0.2 && vPos.z >= r.y - 0.2 && vPos.z <= r.w + 0.2) {
      reveal = min(reveal, uReveal[int(uRectZone[i] + 0.5)]);
      any = true;
    }
  }
  if (!any) reveal = uReveal[${REST}];
  float a = 1.0 - reveal;
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.11, 0.11, 0.12, a * 0.85);
}`,
    transparent: true,
    depthWrite: false,
  });
}
