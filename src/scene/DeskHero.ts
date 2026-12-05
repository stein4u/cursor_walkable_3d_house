// 히어로·아웃트로의 책상, 평면도 종이(말림 셰이더), 삼각자·연필
import * as THREE from 'three';
import { planToWorld } from '../config/coords';
import { type Rect } from '../config/floorplan';
import { applyWorldUV } from '../engine/geometryUtils';
import { material } from '../engine/Materials';

const ROLL_RADIUS = 0.35;

export interface DeskHero {
  group: THREE.Group;
  /** 0 = 펼침, 1 = 끝까지 말림 */
  setRoll(t: number): void;
}

export function buildDeskHero(blueprint: THREE.Texture, extent: Rect): DeskHero {
  const group = new THREE.Group();
  group.name = 'DeskHero';
  const [x1, y1, x2, y2] = extent;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;

  const deskGeometry = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2);
  const c = planToWorld(cx, cy, -0.02);
  deskGeometry.translate(c.x, c.y, c.z);
  applyWorldUV(deskGeometry);
  const desk = new THREE.Mesh(deskGeometry, material('desk'));
  desk.receiveShadow = true;
  group.add(desk);

  const w = x2 - x1;
  const h = y2 - y1;
  const paperGeometry = new THREE.PlaneGeometry(w, h, 160, 1);
  const roll = { value: 0 };
  const paperMaterial = new THREE.MeshStandardMaterial({ map: blueprint, roughness: 0.92, side: THREE.DoubleSide });
  paperMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uRoll = roll;
    shader.uniforms.uWidth = { value: w };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uRoll;\nuniform float uWidth;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float R = ${ROLL_RADIUS.toFixed(3)};
  float edge = mix(uWidth * 0.5, -uWidth * 0.5 - R, uRoll);
  float over = transformed.x - edge;
  if (over > 0.0) {
    float a = over / R;
    float r = R * (1.0 - 0.06 * a);
    r = max(r, 0.04);
    transformed.x = edge + sin(a) * r;
    transformed.z = (1.0 - cos(a)) * r;
  }
}`,
      );
  };
  const paper = new THREE.Mesh(paperGeometry, paperMaterial);
  paper.rotation.x = -Math.PI / 2;
  planToWorld(cx, cy, -0.004, paper.position);
  paper.receiveShadow = true;
  group.add(paper);

  const triangle = new THREE.Shape();
  triangle.moveTo(0, 0);
  triangle.lineTo(2.6, 0);
  triangle.lineTo(0, 1.6);
  triangle.closePath();
  const hole = new THREE.Path();
  hole.moveTo(0.35, 0.3);
  hole.lineTo(1.55, 0.3);
  hole.lineTo(0.35, 1.04);
  hole.closePath();
  triangle.holes.push(hole);
  const rulerGeometry = new THREE.ExtrudeGeometry(triangle, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const ruler = new THREE.Mesh(rulerGeometry, material('ruler'));
  planToWorld(x2 - 0.2, y1 + 3.2, 0, ruler.position);
  ruler.rotation.y = 0.35;
  ruler.castShadow = true;
  group.add(ruler);

  const pencil = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 6), material('pencil'));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), material('wood_raw'));
  tip.position.y = 1.18;
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), material('graphite'));
  lead.position.y = 1.285;
  pencil.add(body, tip, lead);
  pencil.rotation.set(0, 0.5, Math.PI / 2);
  planToWorld(x1 - 0.6, y1 + 5.5, 0.045, pencil.position);
  pencil.traverse((o) => (o.castShadow = true));
  group.add(pencil);

  return {
    group,
    setRoll: (t) => {
      roll.value = t;
      paper.visible = t < 0.999;
    },
  };
}
