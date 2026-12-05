// 앱 부트스트랩: 렌더러·조명·화이트박스 아파트·스크롤·카메라 경로를 묶고 렌더 루프를 돌린다
import './styles/app.css';
import * as THREE from 'three';
import { evaluateCamera } from './config/cameraPath';
import { chapterAt, chapters, frontDoorAt, holdCenter, wallRiseAt } from './config/chapters';
import { sunDirection } from './config/coords';
import { CEILING, spec } from './config/floorplan';
import { detectQuality } from './engine/Quality';
import { ScrollController } from './engine/ScrollController';
import { buildApartmentShell } from './scene/ApartmentShell';
import { verticalFovFor } from './ui/MobileAdapter';

const params = new URLSearchParams(location.search);
const quality = detectQuality();
const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('#scene canvas missing');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('capture') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17181a');

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);

scene.add(new THREE.HemisphereLight('#f4efe6', '#b9b1a5', 1.1));

const [ex1, ey1, ex2, ey2] = spec.meta.building_extent;
const center = new THREE.Vector3((ex1 + ex2) / 2, 0, -(ey1 + ey2) / 2);
const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
sun.position.copy(center).addScaledVector(sunDirection(spec.environment.sun_azimuth_deg, spec.environment.sun_elevation_deg), 30);
sun.target.position.copy(center);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(quality.shadowMapSize);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const shell = buildApartmentShell();
scene.add(shell.group);

const stops = [0, ...chapters.map(holdCenter), 1];
const scroll = new ScrollController(stops);

const startP = params.get('p');
if (startP !== null) scroll.jump(Number(startP));

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

function applyProgress(p: number): void {
  evaluateCamera(p, camPos, camLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  shell.rise.scale.y = Math.max(wallRiseAt(p), 0.001);
  shell.setFrontDoor(frontDoorAt(p));
  shell.ceilings.visible = camera.position.y < CEILING - 0.1;
}

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = verticalFovFor(camera.aspect);
  camera.updateProjectionMatrix();
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(resize, 150);
});
resize();

const debugEl = document.querySelector<HTMLDivElement>('#debug');
const showDebug = params.has('debug') && debugEl !== null;
if (showDebug) debugEl.classList.remove('hidden');

let last = performance.now();
let lastP = -1;
let frames = 0;

function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const p = scroll.update(dt);
  if (p !== lastP || showDebug) {
    applyProgress(p);
    renderer.render(scene, camera);
    lastP = p;
    frames++;
  }
  if (showDebug && debugEl) {
    const c = chapterAt(p);
    debugEl.textContent =
      `p ${p.toFixed(3)}  ${c ? `STOP ${chapters.indexOf(c) + 1} ${c.label}` : '—'}\n` +
      `plan (${camPos.x.toFixed(2)}, ${(-camPos.z).toFixed(2)}, h ${camPos.y.toFixed(2)})\n` +
      `calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}  ${quality.tier}`;
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  last = performance.now();
});

requestAnimationFrame(frame);

declare global {
  interface Window {
    __tour: { setProgress(p: number): void; frames(): number; calls(): number; shots(): [string, number][] };
  }
}

window.__tour = {
  setProgress: (p: number) => scroll.jump(p),
  shots: () => [
    ['hero', 0.04],
    ...chapters.map((c, i): [string, number] => [`stop0${i + 1}-${c.id}`, holdCenter(c)]),
    ['bounce', 0.4],
    ['outro', 0.99],
  ],
  frames: () => frames,
  calls: () => renderer.info.render.calls,
};
