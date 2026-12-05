// 화면 비율에 맞춰 세로 화각을 보정(좁은 방에서 세로 화면도 가로 시야를 확보)
import { MathUtils } from 'three';

const H_FOV_LANDSCAPE = 75;
const H_FOV_PORTRAIT = 65;
const V_FOV_MIN = 35;
const V_FOV_MAX = 90;

/** 원하는 가로 화각에서 세로 화각(도)을 구한다. 세로 화면은 최대 90°에서 멈춘다. */
export function verticalFovFor(aspect: number): number {
  const h = MathUtils.degToRad(aspect >= 1 ? H_FOV_LANDSCAPE : H_FOV_PORTRAIT);
  const v = MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / aspect));
  return MathUtils.clamp(v, V_FOV_MIN, V_FOV_MAX);
}
