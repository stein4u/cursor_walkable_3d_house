// 시간대 프리셋(아침·한낮·노을·밤): 해 방향·색, 하늘색, 노출, 실내등 배율
export type TimeId = 'morning' | 'noon' | 'golden' | 'night';

export interface LightingPreset {
  id: TimeId;
  label: string;
  /** 도면 +y에서 시계 방향 방위각(°) */
  sunAz: number;
  sunEl: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  /** 실내 반사 환경맵 세기 */
  envIntensity: number;
  exposure: number;
  /** 실내 조명·발광 재질 배율 0~1 */
  indoor: number;
  skyTop: string;
  skyHorizon: string;
  /** 창밖 건물 창 불빛 0~1 */
  cityLights: number;
}

export const presets: LightingPreset[] = [
  {
    id: 'morning', label: '아침', sunAz: 110, sunEl: 20, sunColor: '#ffe3c4', sunIntensity: 2.3,
    hemiSky: '#eef1f4', hemiGround: '#b9b1a5', hemiIntensity: 0.8, envIntensity: 0.9, exposure: 1.0, indoor: 0.15,
    skyTop: '#8fb3d9', skyHorizon: '#f2dcc6', cityLights: 0,
  },
  {
    id: 'noon', label: '한낮', sunAz: 180, sunEl: 60, sunColor: '#fff6ea', sunIntensity: 2.8,
    hemiSky: '#f4efe6', hemiGround: '#b9b1a5', hemiIntensity: 0.85, envIntensity: 1, exposure: 0.95, indoor: 0,
    skyTop: '#6e9fd6', skyHorizon: '#dce9f2', cityLights: 0,
  },
  {
    id: 'golden', label: '노을', sunAz: 245, sunEl: 8, sunColor: '#ffb06a', sunIntensity: 2.6,
    hemiSky: '#f1dcc4', hemiGround: '#a99a88', hemiIntensity: 0.7, envIntensity: 0.75, exposure: 1.0, indoor: 0.6,
    skyTop: '#46608c', skyHorizon: '#f4a66a', cityLights: 0.25,
  },
  {
    id: 'night', label: '밤', sunAz: 200, sunEl: 40, sunColor: '#a9bde0', sunIntensity: 0.25,
    hemiSky: '#4a5672', hemiGround: '#2a2622', hemiIntensity: 0.25, envIntensity: 0.1, exposure: 1.2, indoor: 1,
    skyTop: '#0a1020', skyHorizon: '#1f2b45', cityLights: 1,
  },
];

export const DEFAULT_TIME: TimeId = 'golden';
