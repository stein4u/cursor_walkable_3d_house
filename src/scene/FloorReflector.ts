// 현관 바닥 반사(고품질 등급 전용): 반투명 현관 타일 아래에 Reflector를 깔고 현관 구간에서만 켠다
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { planToWorld } from '../config/coords';
import { roomById } from '../config/floorplan';

const FLOOR_OPACITY = 0.8;

export interface FloorReflector {
  mesh: Reflector;
  setActive(on: boolean): void;
}

export function buildFloorReflector(entranceFloor: THREE.Mesh, pixelRatio: number): FloorReflector {
  const [x1, y1, x2, y2] = roomById('R01').bounds;
  const mesh = new Reflector(new THREE.PlaneGeometry(x2 - x1, y2 - y1), {
    textureWidth: Math.round(512 * pixelRatio),
    textureHeight: Math.round(512 * pixelRatio),
    color: new THREE.Color('#7f7a72'),
  });
  mesh.rotation.x = -Math.PI / 2;
  planToWorld((x1 + x2) / 2, (y1 + y2) / 2, -0.003, mesh.position);
  mesh.name = 'EntranceReflector';
  const floorMaterial = entranceFloor.material as THREE.MeshStandardMaterial;
  const setActive = (on: boolean) => {
    mesh.visible = on;
    floorMaterial.opacity = on ? FLOOR_OPACITY : 1;
  };
  setActive(false);
  return { mesh, setActive };
}
