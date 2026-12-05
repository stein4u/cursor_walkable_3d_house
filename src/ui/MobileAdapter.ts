// 화면 비율에 맞춰 세로 화각을 보정(좁은 방에서 세로 화면도 가로 시야를 확보)하고, 세로 화면은 시선 중심을 위로 올린다
import { MathUtils, type PerspectiveCamera } from 'three';

const H_FOV_LANDSCAPE = 75;
const H_FOV_PORTRAIT = 65;
const V_FOV_MIN = 35;
const V_FOV_MAX = 90;
/** 세로 화면에서 아래쪽 카드·도크 몫으로 가상 화면을 늘리는 비율 */
const PORTRAIT_EXTRA = 0.32;

/** 원하는 가로 화각에서 세로 화각(도)을 구한다. 세로 화면은 최대 90°에서 멈춘다. */
export function verticalFovFor(aspect: number): number {
  const h = MathUtils.degToRad(aspect >= 1 ? H_FOV_LANDSCAPE : H_FOV_PORTRAIT);
  const v = MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / aspect));
  return MathUtils.clamp(v, V_FOV_MIN, V_FOV_MAX);
}

/** 화각을 정하고, 세로 화면이면 위로 늘린 가상 화면의 아랫부분만 그려 시선 중심이 화면 위쪽(약 1/3)에 오게 한다. */
export function fitCamera(camera: PerspectiveCamera, width: number, height: number): void {
  const aspect = width / height;
  const v = verticalFovFor(aspect);
  camera.aspect = aspect;
  if (aspect < 0.8) {
    const k = 1 + PORTRAIT_EXTRA;
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(v) / 2) * k));
    camera.setViewOffset(width, height * k, 0, height * (k - 1), width, height);
  } else {
    camera.fov = v;
    camera.clearViewOffset();
  }
  camera.updateProjectionMatrix();
}
