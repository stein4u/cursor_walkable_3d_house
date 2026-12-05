// 창밖 풍경: 집을 둘러싼 원통에 하늘 그라데이션·건물 실루엣·창 불빛·나무를 셰이더로 그린다(텍스처 없음)
import * as THREE from 'three';
import { planToWorld } from '../config/coords';
import { spec } from '../config/floorplan';

const RADIUS = 30;
/** 7층 바닥 기준 지면 높이 */
const GROUND = -18;

export interface WindowBackdrop {
  mesh: THREE.Mesh;
  uniforms: { uSkyTop: { value: THREE.Color }; uSkyHorizon: { value: THREE.Color }; uCity: { value: number }; uSunDir: { value: THREE.Vector3 } };
}

export function buildWindowBackdrop(): WindowBackdrop {
  const [x1, y1, x2, y2] = spec.meta.building_extent;
  const uniforms = {
    uSkyTop: { value: new THREE.Color('#46608c') },
    uSkyHorizon: { value: new THREE.Color('#f4a66a') },
    uCity: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  };
  const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, 80, 64, 1, true);
  geometry.translate(0, 10, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uCenter: { value: planToWorld((x1 + x2) / 2, (y1 + y2) / 2, 1.5) } },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
varying vec3 vPos;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform float uCity;
uniform vec3 uSunDir;
uniform vec3 uCenter;
varying vec3 vPos;
float hash(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vPos - uCenter);
  float elev = d.y;
  vec3 sky = mix(uSkyHorizon, uSkyTop, smoothstep(-0.05, 0.6, elev));
  float sunGlow = pow(max(dot(d, normalize(uSunDir)), 0.0), 24.0);
  sky += uSkyHorizon * sunGlow * 0.6;
  float ang = atan(d.z, d.x) / 6.2832 + 0.5;
  float y = vPos.y;
  // 먼 건물 열(얕은 층) + 가까운 건물 열
  vec3 col = sky;
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float cols = 70.0 - fl * 34.0;
    float idx = floor(ang * cols);
    float hgt = ${GROUND.toFixed(1)} + 8.0 + hash(idx * 1.7 + fl * 13.0) * (14.0 + fl * 10.0);
    if (hash(idx * 3.1 + fl) < 0.25) hgt -= 10.0;
    if (y < hgt) {
      float shade = 0.55 + 0.1 * fl + 0.08 * hash(idx + 7.0);
      vec3 b = mix(uSkyHorizon, uSkyTop, 0.35 + 0.25 * fl) * shade * (1.0 - 0.45 * uCity);
      vec2 cell = vec2(fract(ang * cols) * 6.0, (y - ${GROUND.toFixed(1)}) / 3.0);
      vec2 cid = floor(cell) + idx * 17.0;
      vec2 f = fract(cell);
      float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.75);
      float lit = step(0.55, hash2(cid)) * win * uCity;
      b = mix(b, vec3(1.0, 0.82, 0.55), lit * 0.85);
      col = b;
    }
  }
  float treeLine = ${GROUND.toFixed(1)} + 4.0 + 1.5 * sin(ang * 260.0) + hash(floor(ang * 400.0)) * 1.2;
  if (y < treeLine) col = mix(vec3(0.16, 0.22, 0.14), uSkyTop, 0.2) * (1.0 - 0.6 * uCity);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'WindowBackdrop';
  mesh.position.copy(planToWorld((x1 + x2) / 2, (y1 + y2) / 2, 0));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
