// 도면 좌표(Z-up, x 오른쪽, y 위쪽) ↔ Three.js 월드 좌표(Y-up) 변환을 담당하는 유일한 모듈
import * as THREE from 'three';

export type Plan2 = readonly [number, number];
/** 도면 x, 도면 y, 바닥으로부터 높이 h (m) */
export type Plan3 = readonly [number, number, number];

/** 도면 (x, y) + 높이 h → 월드 (x, h, -y). 도면 위쪽(+y)이 월드 -z가 된다. */
export function planToWorld(x: number, y: number, h = 0, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(x, h, -y);
}

export function plan3ToWorld(p: Plan3, out = new THREE.Vector3()): THREE.Vector3 {
  return planToWorld(p[0], p[1], p[2], out);
}

/**
 * 도면에서 반시계 방향 각도(라디안, +x 기준) → Object3D.rotation.y.
 * 변환 (x, y) → (x, -z)는 Y축 기준 회전을 보존하므로 부호가 그대로다.
 * check: φ = 90° → 로컬 +x가 월드 (0, 0, -1) = 도면 +y.
 */
export function yawFromPlanAngle(angleRad: number): number {
  return angleRad;
}

/**
 * 스펙 가구 rot_z(도, 반시계, 0 = 정면이 도면 -y) → rotation.y.
 * 가구 메쉬의 정면은 로컬 +z(도면 -y 방향)로 만든다.
 * check: rot_z = 90 → 정면이 월드 +x = 도면 +x.
 */
export function yawFromSpecRotZ(rotZDeg: number): number {
  return yawFromPlanAngle(THREE.MathUtils.degToRad(rotZDeg));
}

/**
 * 해 방향(집 → 해, 월드 단위벡터). 방위는 스펙 기준(도면 +y = 0°, 시계 방향).
 * check: 방위 180°, 고도 0° → 도면 -y → 월드 (0, 0, 1).
 */
export function sunDirection(azimuthDeg: number, elevationDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  const px = Math.sin(az);
  const py = Math.cos(az);
  return planToWorld(px * Math.cos(el), py * Math.cos(el), Math.sin(el), out).normalize();
}
