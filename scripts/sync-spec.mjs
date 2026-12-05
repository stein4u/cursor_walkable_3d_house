// cursor_myhome 과제의 평면도 스펙을 이 프로젝트의 src/config로 복사하는 동기화 스크립트
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.env.MYHOME_SPEC ?? resolve(root, '../cursor_myhome/specs/floorplan_spec.json');
const target = resolve(root, 'src/config/floorplan_spec.json');

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`synced ${source} -> ${target}`);
