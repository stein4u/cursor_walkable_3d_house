// 해·하늘광·실내등·창밖 하늘을 시간대 프리셋 사이에서 1.2초 동안 보간한다(조명은 켜고 끄지 않고 세기만 바꾼다)
import * as THREE from 'three';
import { revealAt, type ZoneId } from '../config/chapters';
import { planToWorld, sunDirection } from '../config/coords';
import { spec } from '../config/floorplan';
import { DEFAULT_TIME, presets, type LightingPreset, type TimeId } from '../config/lightingPresets';
import { roomLights } from '../config/overrides';
import { material } from './Materials';
import type { WindowBackdrop } from '../scene/WindowBackdrop';

const DURATION = 1.2;

interface State {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  indoor: number;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  cityLights: number;
}

function stateOf(p: LightingPreset): State {
  return {
    sunDir: sunDirection(p.sunAz, p.sunEl),
    sunColor: new THREE.Color(p.sunColor),
    sunIntensity: p.sunIntensity,
    hemiSky: new THREE.Color(p.hemiSky),
    hemiGround: new THREE.Color(p.hemiGround),
    hemiIntensity: p.hemiIntensity,
    envIntensity: p.envIntensity,
    exposure: p.exposure,
    indoor: p.indoor,
    skyTop: new THREE.Color(p.skyTop),
    skyHorizon: new THREE.Color(p.skyHorizon),
    cityLights: p.cityLights,
  };
}

function lerpState(out: State, a: State, b: State, t: number): void {
  out.sunDir.lerpVectors(a.sunDir, b.sunDir, t).normalize();
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.skyTop.lerpColors(a.skyTop, b.skyTop, t);
  out.skyHorizon.lerpColors(a.skyHorizon, b.skyHorizon, t);
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  out.envIntensity = THREE.MathUtils.lerp(a.envIntensity, b.envIntensity, t);
  out.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
  out.indoor = THREE.MathUtils.lerp(a.indoor, b.indoor, t);
  out.cityLights = THREE.MathUtils.lerp(a.cityLights, b.cityLights, t);
}

export class LightingManager {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private readonly lights: { light: THREE.PointLight | THREE.SpotLight; zone: ZoneId; base: number }[] = [];
  private readonly center: THREE.Vector3;
  private from: State;
  private to: State;
  private readonly now: State;
  private t = 1;
  private current: TimeId = DEFAULT_TIME;
  private readonly listeners: ((id: TimeId) => void)[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
    private readonly backdrop: WindowBackdrop,
    shadowMapSize: number,
  ) {
    const [x1, y1, x2, y2] = spec.meta.building_extent;
    this.center = planToWorld((x1 + x2) / 2, (y1 + y2) / 2, 0);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(shadowMapSize);
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.sun.target.position.copy(this.center);
    scene.add(this.hemi, this.sun, this.sun.target);

    for (const r of roomLights) {
      const pos = planToWorld(r.pos[0], r.pos[1], r.pos[2]);
      const light =
        r.kind === 'spot' ? new THREE.SpotLight(r.color, 0, r.distance, Math.PI / 3.2, 0.6, 2) : new THREE.PointLight(r.color, 0, r.distance, 2);
      light.position.copy(pos);
      if (light instanceof THREE.SpotLight && r.target) {
        light.target.position.copy(planToWorld(r.target[0], r.target[1], r.target[2]));
        scene.add(light.target);
      }
      light.name = `RoomLight:${r.id}`;
      scene.add(light);
      this.lights.push({ light, zone: r.zone, base: r.intensity });
    }

    const initial = stateOf(this.preset(DEFAULT_TIME));
    this.from = initial;
    this.to = stateOf(this.preset(DEFAULT_TIME));
    this.now = stateOf(this.preset(DEFAULT_TIME));
    this.apply(0);
  }

  private preset(id: TimeId): LightingPreset {
    const p = presets.find((x) => x.id === id);
    if (!p) throw new Error(`preset ${id} missing`);
    return p;
  }

  get time(): TimeId {
    return this.current;
  }

  onChange(fn: (id: TimeId) => void): void {
    this.listeners.push(fn);
  }

  setTime(id: TimeId, instant = false): void {
    if (id === this.current && this.t >= 1) return;
    this.current = id;
    this.from = { ...this.now, sunDir: this.now.sunDir.clone(), sunColor: this.now.sunColor.clone(), hemiSky: this.now.hemiSky.clone(), hemiGround: this.now.hemiGround.clone(), skyTop: this.now.skyTop.clone(), skyHorizon: this.now.skyHorizon.clone() };
    this.to = stateOf(this.preset(id));
    this.t = instant ? 1 : 0;
    this.listeners.forEach((fn) => fn(id));
  }

  /** 전환 중이면 true(그 프레임은 다시 그려야 한다) */
  update(dt: number, p: number): boolean {
    const animating = this.t < 1;
    if (animating) this.t = Math.min(1, this.t + dt / DURATION);
    const e = this.t * this.t * (3 - 2 * this.t);
    lerpState(this.now, this.from, this.to, e);
    this.apply(p);
    return animating;
  }

  private apply(p: number): void {
    const s = this.now;
    this.sun.position.copy(this.center).addScaledVector(s.sunDir, 40);
    this.sun.color.copy(s.sunColor);
    this.sun.intensity = s.sunIntensity * THREE.MathUtils.smoothstep(s.sunDir.y, 0.0, 0.08);
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiIntensity;
    this.renderer.toneMappingExposure = s.exposure;
    this.scene.environmentIntensity = s.envIntensity;
    for (const { light, zone, base } of this.lights) light.intensity = base * s.indoor * revealAt(zone, p);
    material('emissive_warm').emissiveIntensity = 0.4 + 2.6 * s.indoor;
    const u = this.backdrop.uniforms;
    u.uSkyTop.value.copy(s.skyTop);
    u.uSkyHorizon.value.copy(s.skyHorizon);
    u.uCity.value = s.cityLights;
    u.uSunDir.value.copy(s.sunDir);
  }
}
