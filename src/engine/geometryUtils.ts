// 지오메트리 도우미: 미터 단위 박스 투영 UV, 재질별 병합, 모서리 둥근 상자
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** 월드 좌표(미터)로 박스 투영 UV를 다시 쓴다. 텍스처 repeat = 1 / 타일 크기와 짝을 이룬다. */
export function applyWorldUV(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geometry.getAttribute('position');
  const nor = geometry.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny >= nx && ny >= nz) {
      uv[i * 2] = x;
      uv[i * 2 + 1] = -z;
    } else if (nx >= nz) {
      uv[i * 2] = z;
      uv[i * 2 + 1] = y;
    } else {
      uv[i * 2] = x;
      uv[i * 2 + 1] = y;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** position·normal·uv만 남긴 비인덱스 지오메트리(병합 호환용) */
export function normalizeGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  for (const name of Object.keys(out.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') out.deleteAttribute(name);
  }
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  if (!out.getAttribute('uv')) out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.getAttribute('position').count * 2), 2));
  return out;
}

/** 그룹 안 메쉬를 월드 행렬로 굽고 재질별로 하나씩 합친다(정적 장식의 그리기 호출 절감). userData.keepUV 메쉬는 원래 UV를 유지한다. */
export function mergeByMaterial(root: THREE.Object3D, name: string): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const flags = new Map<THREE.Material, { cast: boolean; receive: boolean }>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const g = normalizeGeometry(o.geometry as THREE.BufferGeometry).applyMatrix4(o.matrixWorld);
    if (!o.userData.keepUV) applyWorldUV(g);
    const list = buckets.get(o.material) ?? [];
    list.push(g);
    buckets.set(o.material, list);
    const f = flags.get(o.material) ?? { cast: false, receive: false };
    flags.set(o.material, { cast: f.cast || o.castShadow, receive: f.receive || o.receiveShadow });
  });
  const out = new THREE.Group();
  out.name = name;
  for (const [material, geometries] of buckets) {
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `${name}:${material.name}`;
    const f = flags.get(material);
    mesh.castShadow = f?.cast ?? false;
    mesh.receiveShadow = f?.receive ?? true;
    out.add(mesh);
  }
  return out;
}

/** 바닥 중심 기준 모서리 둥근 상자(가구 부품용) */
export function roundedBox(w: number, h: number, d: number, r = 0.02): THREE.BufferGeometry {
  const radius = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  return new RoundedBoxGeometry(w, h, d, 2, Math.max(radius, 0.001));
}
