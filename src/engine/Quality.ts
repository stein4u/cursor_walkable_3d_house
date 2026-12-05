// 기기 성능 등급(high/low)을 정하고, 다른 모듈이 읽을 렌더 설정값을 제공
export type QualityTier = 'high' | 'low';

export interface QualitySettings {
  tier: QualityTier;
  maxPixelRatio: number;
  shadowMapSize: number;
}

export function detectQuality(): QualitySettings {
  const forced = new URLSearchParams(location.search).get('q');
  const lowByDevice = window.innerWidth < 768 || matchMedia('(pointer: coarse)').matches;
  const tier: QualityTier = forced === 'high' || forced === 'low' ? forced : lowByDevice ? 'low' : 'high';
  return tier === 'high'
    ? { tier, maxPixelRatio: 2, shadowMapSize: 2048 }
    : { tier, maxPixelRatio: 1.5, shadowMapSize: 1024 };
}
