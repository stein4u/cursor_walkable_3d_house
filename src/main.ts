// 앱 부트스트랩: 렌더러·조명·평면도·아파트·가구·UI를 묶고 스크롤 진행도에 맞춰 필요할 때만 그린다
import './styles/app.css';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { evaluateCamera } from './config/cameraPath';
import { chapterAt, chapters, frontDoorAt, holdCenter, rollAt, wallRiseAt, type Chapter } from './config/chapters';
import { CEILING } from './config/floorplan';
import { presets, type TimeId } from './config/lightingPresets';
import { LightingManager } from './engine/LightingManager';
import { setAnisotropy } from './engine/Materials';
import { generationMs, setTextureQuality } from './engine/ProceduralTextures';
import { detectQuality } from './engine/Quality';
import { revealOf, setBlueprint, setRevealOverride, updateReveal } from './engine/ScanRevealShader';
import { ScrollController } from './engine/ScrollController';
import { placeFurniture } from './furniture/placeFromSpec';
import { boxGeometry, buildApartmentShell } from './scene/ApartmentShell';
import { PAPER_EXTENT, createBlueprintTexture, drawBlueprint } from './scene/BlueprintLayer';
import { buildDeskHero } from './scene/DeskHero';
import { buildFloorReflector, type FloorReflector } from './scene/FloorReflector';
import { buildWindowBackdrop } from './scene/WindowBackdrop';
import { BottomDock } from './ui/BottomDock';
import { HeroOverlay } from './ui/HeroOverlay';
import { InfoCard } from './ui/InfoCard';
import { BgMusic } from './ui/BgMusic';
import { RealisticOverlay } from './ui/RealisticOverlay';
import { fitCamera } from './ui/MobileAdapter';
import { TopNav } from './ui/TopNav';

const params = new URLSearchParams(location.search);
if (params.has('clean')) document.body.classList.add('clean');
const quality = detectQuality();
const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('#scene canvas missing');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('capture') });
const pixelRatio = Math.min(window.devicePixelRatio, quality.maxPixelRatio);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
setTextureQuality(quality.tier === 'low');
setAnisotropy(Math.min(quality.tier === 'low' ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17181a');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);

const backdrop = buildWindowBackdrop();
scene.add(backdrop.mesh);
const lighting = new LightingManager(scene, renderer, backdrop, quality.shadowMapSize);

const blueprint = createBlueprintTexture();
setBlueprint(blueprint, PAPER_EXTENT);
const desk = buildDeskHero(blueprint, PAPER_EXTENT);
scene.add(desk.group);

const shell = buildApartmentShell();
scene.add(shell.group);
const furniture = placeFurniture();
shell.rise.add(furniture.group);
const outline = mergeGeometries(furniture.outlines.map((b) => boxGeometry(b)));
if (outline) shell.addLines(outline);

let reflector: FloorReflector | undefined;
if (quality.tier === 'high' && !params.has('noreflect')) {
  reflector = buildFloorReflector(shell.entranceFloor, pixelRatio);
  shell.group.add(reflector.mesh);
}

const stops = [0, ...chapters.map(holdCenter), 1];
const scroll = new ScrollController(stops);

const card = new InfoCard();
const hero = new HeroOverlay();
const nav = new TopNav(
  (i) => scroll.goTo(holdCenter(chapters[i])),
  () => scroll.goTo(0),
  () => {
    const image = blueprint.image as HTMLCanvasElement;
    image.toBlob((blob) => blob && window.open(URL.createObjectURL(blob), '_blank', 'noopener'));
  },
);
const dock = new BottomDock({
  prev: () => scroll.prev(),
  next: () => scroll.next(),
  toggleCard: () => dock.setCardHidden(card.toggle()),
  setTime: (id) => lighting.setTime(id),
});
dock.setCardHidden(card.hidden);
const realistic = new RealisticOverlay();
new BgMusic();
lighting.onChange((id) => dock.setTime(id));
const startTime = params.get('t');
if (startTime && presets.some((x) => x.id === startTime)) lighting.setTime(startTime as TimeId, true);
dock.setTime(lighting.time);

const startP = params.get('p');
if (startP !== null) scroll.jump(Number(startP));

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let lastChapter: Chapter | undefined | null = null;

function nextChapter(p: number): Chapter | undefined {
  return chapters.find((c) => c.hold[1] >= p);
}

function applyProgress(p: number): void {
  evaluateCamera(p, camPos, camLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  updateReveal(p);
  const rise = wallRiseAt(p);
  shell.rise.scale.y = Math.max(rise, 0.001);
  shell.rise.visible = rise > 0.01;
  shell.setFrontDoor(frontDoorAt(p));
  shell.ceilings.visible = camera.position.y < CEILING - 0.1;
  const roll = rollAt(p);
  desk.setRoll(roll);
  shell.group.visible = roll < 0.01;
  desk.group.visible = camera.position.y > 2.4;
  backdrop.mesh.visible = camera.position.y < 3.2;
  reflector?.setActive(p > 0.2 && p < 0.42 && revealOf('entrance') > 0.99);

  hero.update(p);
  const chapter = chapterAt(p);
  if (chapter !== lastChapter) {
    card.update(chapter);
    nav.setActive(chapter);
    lastChapter = chapter;
  }
  dock.setStop(chapter, nextChapter(p));
}

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  fitCamera(camera, w, h);
  lastP = -1;
}

let lastP = -1;
let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(resize, 150);
});
resize();

const debugEl = document.querySelector<HTMLDivElement>('#debug');
const showDebug = params.has('debug') && debugEl !== null;
const debugText = document.createElement('div');
if (showDebug && debugEl) {
  debugEl.classList.remove('hidden');
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: '-0.01', max: '1', step: '0.01', value: '-0.01' });
  slider.className = 'mt-1 block w-48';
  slider.addEventListener('input', () => {
    const v = Number(slider.value);
    setRevealOverride(v < 0 ? null : v);
    lastP = -1;
  });
  debugEl.append(debugText, slider);
  console.info(`textures generated in ${generationMs.toFixed(0)}ms`);
}

void document.fonts.load('700 20px Pretendard').then(() => {
  const ctx = (blueprint.image as HTMLCanvasElement).getContext('2d');
  if (!ctx) return;
  drawBlueprint(ctx);
  blueprint.needsUpdate = true;
  lastP = -1;
});

let last = performance.now();
let frames = 0;

function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const p = scroll.update(dt);
  const lightingMoving = lighting.update(dt, p);
  const stop = chapterAt(p);
  const atCenter = stop !== undefined && Math.abs(p - holdCenter(stop)) < 0.004;
  realistic.update(dt, atCenter ? stop : undefined, Math.abs(scroll.target - p) > 1e-4);
  if (p !== lastP || lightingMoving || showDebug) {
    applyProgress(p);
    renderer.render(scene, camera);
    lastP = p;
    frames++;
  }
  if (showDebug) {
    const c = chapterAt(p);
    debugText.textContent =
      `p ${p.toFixed(3)}  ${c ? `STOP ${chapters.indexOf(c) + 1} ${c.label}` : '—'}\n` +
      `plan (${camPos.x.toFixed(2)}, ${(-camPos.z).toFixed(2)}, h ${camPos.y.toFixed(2)})\n` +
      `calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}  ${quality.tier}\n` +
      `reveal override (slider ← = off)`;
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  last = performance.now();
});

requestAnimationFrame(frame);

declare global {
  interface Window {
    __tour: {
      setProgress(p: number): void;
      setTime(id: TimeId): void;
      frames(): number;
      calls(): number;
      shots(): [string, number][];
    };
  }
}

window.__tour = {
  setProgress: (p: number) => scroll.jump(p),
  setTime: (id) => lighting.setTime(id, true),
  shots: () => [
    ['hero', 0.04],
    ['rise', 0.12],
    ...chapters.map((c, i): [string, number] => [`stop0${i + 1}-${c.id}`, holdCenter(c)]),
    ['bounce', 0.4],
    ['outro', 0.95],
    ['roll', 0.99],
  ],
  frames: () => frames,
  calls: () => renderer.info.render.calls,
};
