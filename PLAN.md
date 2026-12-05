<!-- cursor_myhome 아파트 평면도를 영상 흐름대로 보여주는 절차적 3D 스크롤 투어 웹앱의 단계별 상세 개발 계획서 -->

# MY HOME 3D Scroll Tour 개발 계획서

- **흐름(로직·화면 전환)**: 영상 11:38~16:38의 구성을 따른다. 다크 데스크 위 도면 → 벽 상승 → 현관문 열림 → 오렌지 스캔 리빌 → 탑다운 바운스 → 공간별 정차와 인포 카드 → 하늘로 줌아웃하는 아웃트로.
- **콘텐츠**: `E:\10.Project\cursor_myhome` 과제의 아파트(17.0 × 12.9m, 16개 공간, 합계 183.77m², 7층)를 쓴다. 좌표·가구·마감재는 그 과제의 `specs/floorplan_spec.json`과 `assets/asset_catalog.json`을 그대로 따른다.
- **원칙**: 외부 이미지와 3D 모델 없이 Three.js 절차적 코드만 쓴다. 기존 과제의 사진 텍스처와 `.glb`는 쓰지 않고, 같은 이름의 마감재를 코드로 다시 만든다.
- **작업 위치**: 이 폴더(`cursor_walkable_3d_house`)에 새로 만든다. `cursor_myhome`은 읽기만 하고 수정하지 않는다.

Claude Code / Codex에 Phase 단위로 넘길 수 있도록 단계마다 **만들 파일, 구현 내용, 완료 기준(DoD), 검증 방법, 에이전트 지시문**을 적었다.

---

## 0. 영상 구성 → myhome 콘텐츠 대응표

영상은 넓은 단독주택이지만 myhome은 천장고 2.3m의 7층 아파트다. 흐름은 같게 두고 장면 내용만 바꾼다.

| 영상 장면 | myhome에서의 장면 | 바뀌는 점 |
|---|---|---|
| 다크 데스크 + CASA SERRA 도면 | 다크 데스크 + myhome 도면(`SHEET A-101`, 17.0 × 12.9m, 183.77m²) | 도면은 `floorplan_spec.json`으로 그린다 |
| 외부 파사드(콘크리트, 번지수 14) | **아파트 공용 복도와 현관문**(현관문 바깥 쪽, 호수 표지) | 외부 대지가 없으므로 현관 앞 복도를 파사드로 쓴다 |
| 피벗 도어 열림 | 현관문(`O06`, 폭 0.9m) 여닫이 열림 | 회전축이 문 끝에 있는 일반 여닫이 |
| 현관 홀(콘솔, 액자, 화분) | 현관(`R01`, 5.15m²) + 현관창고 신발장(`R02`) | 포슬린 타일 바닥 반사는 여기서 연출 |
| 탑다운 바운스(LIVING 108m²) | 탑다운 바운스(거실 `42.51 m² · 5.45 × 7.40`) | 천장고가 낮아 상승 전에 천장을 숨긴다 |
| 거실(벽난로, ㄷ자 소파) | 거실(`R12`, 바닥까지 내려오는 통창 `O22` 4.15m, 소파·TV·러그) | 벽난로 대신 **통창으로 들어오는 노을빛**이 주인공 |
| 주방(월넛, 아일랜드, 쉬어 커튼) | 주방(`R13`의 남쪽 일자 조리대 4.0m + 아일랜드 3.6m + 바 스툴 3개) | 쉬어 커튼은 거실 통창에 단다(스펙의 `props`에 이미 있음) |
| 다이닝(테이블, 펜던트) | 식당(`R13`의 4인 테이블 + 냉장고·김치냉장고 벽) | 펜던트 1개 |
| 와인셀러(유리 파티션, 병 수백 개) | **안방**(`R09`, 20.28m²) + 드레스룸·안방욕실 미리보기 | 마지막 "특별한 방". InstancedMesh 연출은 드레스룸 옷걸이·수납으로 대체 |
| 지나치는 방은 2D 선화 유지 | 침실1~3, 욕실 2곳, 팬트리, 다용도실, 발코니는 선화로 남김 | 아웃트로 탑다운에서 전체가 한 번에 스캔되며 3D로 바뀜 |
| 창밖 풍경(사진) | 7층 높이 창밖(하늘 그라디언트 + 먼 아파트 실루엣 + 나무 띠) | Canvas2D로 그린 원통 배경판 |

---

## 1. 데이터 SSOT

### 1-1. 원본과 동기화

- 원본은 `E:\10.Project\cursor_myhome\specs\floorplan_spec.json`이다. `scripts/sync-spec.mjs`가 이 파일을 `src/config/floorplan_spec.json`으로 복사한다. 앱은 복사본만 읽는다.
- 원본에 없는 정보는 **원본을 고치지 않고** `src/config/overrides.ts`에만 적는다(아래 1-4).
- 마감재 이름표(`내추럴 오크 헤링본 마루` 등)와 `tile_size_m`은 `asset_catalog.json`에서 가져와 `src/config/materials.ts`에 상수로 옮긴다(이미지 경로는 쓰지 않음).

### 1-2. 좌표 규칙

스펙은 Z-up 2D 평면 좌표다. 원점은 좌측 하단 외벽 바깥 모서리, `x`는 도면 오른쪽, `y`는 도면 위쪽이다.
Three.js로는 기존 과제 규칙과 똑같이 바꾼다. 이 변환은 `src/config/coords.ts` 한 곳에서만 한다.

```ts
planToWorld(x, y, h = 0) => new THREE.Vector3(x, h, -y)   // 도면 위쪽(+y) = 월드 -z
```

| 스펙 필드 | 뜻 | 확인한 근거 |
|---|---|---|
| `rooms[].bounds` | 벽 안쪽 마감면 `[x1, y1, x2, y2]`, `extra_bounds`는 덧붙는 직사각형 | 거실·드레스룸이 L자 |
| `walls[].start/end` | 벽 **중심선** 좌표, `thickness` 외벽 0.2 / 내벽 0.12 | 스펙 `meta` |
| `openings[].offset` | 벽 시작점에서 **개구부 가까운 쪽 끝까지** 거리 | `O22`(W08, offset 5.449, 폭 4.149) → x 7.38~11.53으로 거실 안에 정확히 들어감. 중심으로 해석하면 안방까지 넘어간다 |
| `ceiling_height` | 2.3m | 문 높이 2.1m라 문 위 인방 0.2m |
| `furniture[].pos/rot_z/size` | 바닥 중심, `rot_z`는 반시계 도(0 = 정면이 -y) | 스펙 `meta` |
| `environment.sun_azimuth_deg` | 215°(도면 위 기준 시계 방향) → 남서쪽 해 | 거실 통창(남쪽 벽 W08)으로 해가 든다 |

### 1-3. 투어에 쓰는 공간과 개구부

| 스톱 | 공간 | id | 면적 | 크기 | 바닥 / 벽 |
|---|---|---|---|---|---|
| 01 | 현관 앞 복도 | (스펙 밖, 1-4에서 정의) | — | x 0.82~3.83, y 10.72~13.60 | 공용부 타일 / 도장 |
| 02 | 현관 | R01 (+R02 현관창고) | 5.15m² | 1.84 × 2.80 | 600 포세린 타일 / 웜화이트 리넨 |
| 03 | 거실 | R12 | 42.51m² | 5.45 × 7.40 | 오크 헤링본 / 웜화이트 리넨 |
| 04 | 주방 | R13 남쪽 | 29.61m²(식당 포함) | 4.52 × 6.55 | 600 포세린 타일 / 웜화이트 리넨 |
| 05 | 식당 | R13 가운데 | 〃 | 〃 | 〃 |
| 06 | 안방 | R09 (+R08 드레스룸, R07 안방욕실) | 20.28m² | 4.64 × 4.37 | 오크 헤링본 / 베이지 실크 |

카메라가 지나는 개구부는 다음과 같다(좌표는 스펙 계산값).

| id | 벽 | 도면 좌표 범위 | 폭 | 용도 |
|---|---|---|---|---|
| `O06` | W04 (y = 10.618) | x 2.33~3.23 | 0.90 | 현관문(복도 → 현관) |
| (열림) | 현관 남쪽 | x 2.03~3.38, y ≈ 7.66 | 1.35 | 현관 → 주방/거실(W15가 x 3.381부터 시작) |
| `O22` | W08 (y = 0.1) | x 7.38~11.53 | 4.15 | 거실 통창(바닥부터 2.2m) |
| `O14` | W21 (y = 5.95) | x 12.45~13.32 | 0.87 | 거실 → 안방 문 |
| `O15` | W21 | x 15.36~16.32 | 0.96 | 안방 → 드레스룸(문짝 없는 개구부) |
| `O17` | W23 (y = 1.464) | x 12.77~15.45 | 2.68 | 안방 → 발코니2 내창 |

### 1-4. `overrides.ts`에 적을 것(스펙에 없는 정보)

```ts
export const corridor = { x1: 0.82, y1: 10.718, x2: 3.828, y2: 13.6, unitNumber: '701' };   // 현관 앞 공용 복도(동쪽 면 = W05 안쪽)
export const doorSwing: Record<string, { hinge: 'start' | 'end'; into: 'left' | 'right'; openDeg: number }> = { /* O04~O19 */ };
export const hiddenWalls: string[] = [];                                                    // 카메라 동선용으로 숨길 벽(없으면 비움)
export const keepouts: Keepout[] = [];                                                     // 가구 금지 구역(창 앞, 문 앞 0.9m)
export const extraFurniture: FurnitureItem[] = [];                                         // 스펙에 없는 연출용 소품(펜던트, 액자, 화분 등)
```

- 문 회전 방향(`doorSwing`)은 스펙에 없다. 원본 평면도(`input/평면도.jpeg`)의 문 호 방향을 보고 문마다 채운다. 2D 도면의 점선 호와 3D 문 회전이 둘 다 이 값을 쓴다.
- 호수 `701`은 스펙의 7층(`floorLevel: 7`)에서 만든 임시값이다.

### 1-5. 원본 데이터에서 확인이 필요한 점

- `R13 주방/식당`은 `floor_material`이 `floor_porcelain_600`인데 `floor_finish`는 `wood_oak`이다. **`floor_material` 값(600 포세린 타일)을 따른다**(사용자 결정). 거실 마루와 맞닿는 경계(x ≈ 6.6)에 얇은 금속 견출선을 넣어 재질이 깔끔하게 끊기게 한다.
- 스펙의 가구는 크기 상자 정보만 있다. 모양은 가구 종류별 절차적 빌더가 만든다(Phase 4).

---

## 2. 기술 스택과 폴더 구조

- **빌드**: Vite + TypeScript(strict, `any` 금지). Three.js는 설치 시점 최신 버전 고정, 애드온은 `three/addons/...`에서 가져온다.
- **렌더링**: `WebGLRenderer`, `ACESFilmicToneMapping`(노출 1.15, 기존 과제 값), `SRGBColorSpace`, 환경맵 `PMREMGenerator.fromScene(new RoomEnvironment())`.
- **UI**: Tailwind CSS v4(`@tailwindcss/vite`, `src/styles/app.css`의 `@theme`). 프레임워크 없이 DOM 직접 조작.
- **폰트**: 기존 과제의 `PretendardVariable.woff2`(2.06MB)에서 **화면에 쓰는 글자만 남긴 부분집합**을 만든다(목표 150KB 이하). `scripts/subset-font.mjs`가 `chapters.ts`·`floorplan_spec.json`의 공간 이름·UI 문구에서 글자를 모아 `pyftsubset`(fonttools)으로 `public/fonts/pretendard-subset.woff2`를 만든다. 문구를 바꾸면 이 스크립트를 다시 돌려야 글자가 빠지지 않는다(`npm run check`에서 누락 글자 검사). 숫자·영문 라벨은 JetBrains Mono 라틴 부분집합(약 30KB). 대체 폰트는 `Apple SD Gothic Neo`, `Malgun Gothic`.
- **QA**: Playwright 스크린샷 캡처.

```
src/
├── main.ts                      # 앱 부트스트랩, 렌더 루프, 리사이즈
├── styles/app.css               # Tailwind import + @theme 디자인 토큰
├── config/
│   ├── floorplan_spec.json      # cursor_myhome 스펙 복사본(직접 수정 금지)
│   ├── coords.ts                # 도면 좌표 ↔ 월드 좌표 변환(유일한 변환 지점)
│   ├── floorplan.ts             # 스펙 타입 정의, 벽 조각·개구부 월드 좌표 계산 도우미
│   ├── overrides.ts             # 복도, 문 방향, 금지 구역, 추가 소품
│   ├── materials.ts             # 마감재 id → 이름표, 타일 크기, 절차적 생성기 연결
│   ├── cameraPath.ts            # 진행도 구간별 카메라 키프레임
│   ├── chapters.ts              # 6개 스톱 메타데이터와 카드 문구
│   └── lightingPresets.ts       # MORNING / NOON / GOLDEN / NIGHT
├── engine/
│   ├── ScrollController.ts      # 기본 스크롤 + lerp + 스냅 + 스톱 이동
│   ├── Quality.ts               # 성능 등급(high/low)
│   ├── ProceduralTextures.ts    # 오크 헤링본, 월넛, 포슬린 600, 리넨·실크 벽지, 라임워시, 패브릭
│   ├── ScanRevealShader.ts      # 선화 ↔ 3D 오렌지 스캔 전환
│   ├── FloorReflector.ts        # 현관 타일 바닥 반사(성능 등급별)
│   ├── WindowBackdrop.ts        # 7층 창밖 풍경 원통 배경판
│   ├── LightingManager.ts       # 시간대 보간, 그림자, 하늘
│   └── geometryUtils.ts         # 모서리 둥근 상자, 지오메트리 병합
├── scene/
│   ├── DeskHero.ts              # 다크 데스크, 종이 도면, 삼각자·연필, 아웃트로 말림
│   ├── BlueprintLayer.ts        # 스펙으로 그리는 2D CAD 도면 캔버스
│   ├── ApartmentShell.ts        # 스펙 벽·개구부·바닥·천장·걸레받이·문·창틀
│   ├── furniture/
│   │   ├── builders.ts          # 스펙 가구 종류별 절차적 빌더(sofa, bed, fridge …)
│   │   └── placeFromSpec.ts     # 스펙 furniture/props → 빌더 호출, 공간별 그룹
│   └── rooms/                   # ★ 스톱별 폴리싱 모듈(에이전트 작업 단위)
│       ├── RoomModule.ts        # 공통 인터페이스
│       ├── CorridorEntry.ts     # 01 현관 앞 복도 + 현관문
│       ├── Entrance.ts          # 02 현관 + 신발장 + 타일 반사
│       ├── LivingRoom.ts        # 03 거실 + 통창 + 쉬어 커튼
│       ├── Kitchen.ts           # 04 주방
│       ├── Dining.ts            # 05 식당
│       └── MasterSuite.ts       # 06 안방 + 드레스룸 + 안방욕실 미리보기
└── ui/
    ├── TopNav.ts                # 브랜드, 챕터 필 바, CTA
    ├── BottomDock.ts            # PREV / STOP / HIDE CARD / NEXT + 시간대 스위처
    ├── InfoCard.ts              # 컨텍스트 카드(데스크톱 플로팅 / 모바일 바텀 시트)
    └── MobileAdapter.ts         # 화각 보정, 터치 안내
scripts/
├── sync-spec.mjs                # cursor_myhome 스펙 복사
├── subset-font.mjs              # 화면에 쓰는 글자만 담은 Pretendard 부분집합 생성
├── check-floorplan.ts           # 카메라-벽 충돌, 가구-개구부 겹침, 스펙 무결성
├── check-bundle.mjs             # dist 용량(1MB 초과 시 실패)
└── capture.mjs                  # 스톱별 × 화면 크기별 스크린샷
```

### 방 모듈 공통 인터페이스

```ts
export interface RoomModule {
  id: StopId;                                   // 'corridor' | 'entrance' | 'living' | 'kitchen' | 'dining' | 'master'
  roomIds: string[];                            // 담당 스펙 공간(R01, R12 …)
  build(ctx: BuildContext): THREE.Group;        // 스펙 기본 가구 위에 연출 소품·조명 추가
  update?(t: number, dt: number): void;
  setTimeOfDay?(preset: LightingPreset): void;
  dispose(): void;
}
```

스펙에 있는 가구는 `placeFromSpec`이 모든 공간에 공통으로 배치한다. 방 모듈은 그 위에 **연출용 디테일(조명기구, 액자, 쿠션, 소품)만 더하거나 빌더 결과를 고급 버전으로 바꾼다**. 그래서 투어하지 않는 방도 스펙 가구는 갖춘다.

---

## 3. 카메라 경로와 스크롤 구간

좌표는 **도면 좌표 `(x, y)`와 높이 `h`**로 적는다. 월드 변환은 `coords.ts`가 한다. 눈높이는 기존 과제와 같은 1.55m.

| p 구간 | 장면 | 카메라 위치 → 바라보는 점 | 동시에 일어나는 일 |
|---|---|---|---|
| 0.00~0.08 | 히어로 데스크 | (8.5, 6.5, 24) → (8.5, 6.4, 0) 약간 기울인 탑다운 | 히어로 문구, 상단 내비 |
| 0.08~0.16 | 벽 상승 → 복도로 하강 | → (2.78, 13.2, 1.55) | 소품 페이드아웃, 벽 높이 0→2.3m |
| 0.16~0.22 | **STOP 01 현관 앞 복도** | (2.78, 12.9, 1.55) → (2.78, 10.6, 1.3) | 복도 구역 리빌, 현관문·호수 표지 |
| 0.22~0.28 | 진입 | 문 중심 (2.78, 10.62) 통과 | 문은 0.19~0.225에 0°→95°로 미리 연다(복도 쪽으로 열려 카메라와 부딪히므로), 현관 스캔 시작 |
| 0.28~0.36 | **STOP 02 현관** | (2.95, 9.6, 1.55) → (2.8, 5.0, 1.2) 현관 남쪽 열림 너머 주방 | 라이트 카드 |
| 0.36~0.44 | 탑다운 바운스 | 현관 남쪽 열림 통과 → (8.0, 4.5, 16) → 거실로 대각 다이브 | 천장 숨김, 거실 라벨 `거실 · 42.51 m² · 5.45 × 7.40` |
| 0.44~0.54 | **STOP 03 거실** | (7.2, 6.9, 1.55) → (10.8, 1.2, 1.1) | 거실 리빌, 통창 노을빛 |
| 0.54~0.60 | 주방으로 이동 | (7.0, 4.0) 경유 | 주방 스캔 |
| 0.60~0.68 | **STOP 04 주방** | (6.3, 2.1, 1.55) → (2.8, 1.5, 1.0) 조리대를 따라 서쪽 | — |
| 0.68~0.74 | 식당으로 이동 | (6.4, 3.4) 경유 | 식당 스캔 |
| 0.74~0.82 | **STOP 05 식당** | (6.2, 4.6, 1.5) → (3.2, 3.4, 0.8) 아일랜드 앞에서 식탁과 냉장고 벽 | 다크 카드 |
| 0.82~0.90 | **STOP 06 안방** | (12.9, 6.8) → 문 `O14` 중심 (12.885, 5.95) → (13.0, 5.2, 1.55) → (16.2, 2.6, 0.8) | 드레스룸 쪽 개구부 너머 미리보기 |
| 0.90~1.00 | 아웃트로 | 천장 위로 상승 → (8.5, 6.5, 26) 탑다운 | 나머지 공간 전체 스캔 리빌 → 종이 도면이 말려 덮임 |

구현 규칙은 다음과 같다.

- 정차 구간에서는 카메라가 거의 멈추도록 진행도를 구간표로 변환한다. 스크롤을 0.25초 멈추면 가까운 스톱으로 0.6초 스냅.
- **개구부를 지날 때는 개구부 중심을 반드시 키프레임에 넣는다.** 문 폭이 0.87~0.9m라 직선 보간이면 문틀을 뚫는다.
- 천장고 2.3m라서 카메라 높이가 2.2m를 넘는 순간부터 천장·인방을 페이드아웃하고, 다시 내려오면 되살린다.
- 탑다운에서 정확히 아래를 보면 화면이 뒤집히므로 바라보는 점을 0.01m 비켜 둔다.
- **화각**: 좁은 방에서 세로 화면은 가로 시야가 너무 좁아진다. 가로 화각을 기준으로 잡는다(데스크톱 가로 75°, 세로 화면에서도 가로 60° 이상 유지, 세로 화각 최대 85°로 제한). 근평면은 0.05m.
- 위 좌표는 시작값이다. `check-floorplan`이 카메라와 벽·가구 거리(여유 0.25m)를 검사하므로, 실패하면 키프레임을 옮긴다.

---

## 4. Phase별 실행 계획

각 Phase는 커밋 하나(또는 에이전트 세션 하나)로 끝내고, DoD를 브라우저와 스크립트로 확인한 뒤 넘어간다.

### Phase 0. 프로젝트 뼈대와 규칙 파일 (반나절)

1. `git init`, `npm create vite@latest . -- --template vanilla-ts`, `three`, `@types/three`, `tailwindcss`, `@tailwindcss/vite`, `playwright` 설치.
2. `scripts/sync-spec.mjs` 작성 후 실행해 `src/config/floorplan_spec.json` 생성.
3. 루트에 `AGENTS.md`와 `CLAUDE.md`(같은 내용) 생성. 규칙은 다음과 같다.
   1. 외부 이미지 텍스처와 3D 모델 금지. 모든 질감은 Canvas2D 또는 GLSL로 만든다. `dist` 전체 1MB 미만.
   2. 공간 좌표는 `floorplan_spec.json`과 `overrides.ts`에서만 가져온다. 도면↔월드 변환은 `coords.ts`에서만 한다. 다른 파일에 좌표 숫자를 직접 쓰지 않는다.
   3. `floorplan_spec.json`은 직접 고치지 않는다(원본은 `cursor_myhome`). 부족한 정보는 `overrides.ts`에 적는다.
   4. 방 하나를 다듬을 때는 해당 `rooms/*.ts`만 고친다. `cameraPath.ts`나 다른 방 파일은 요청이 있을 때만 고친다.
   5. 주요 표면에는 절차적 roughness와 bump를 넣는다. `ACESFilmicToneMapping`, `SRGBColorSpace` 유지.
   6. 화면 변경은 16:9 데스크톱과 9:16 모바일 둘 다 확인한다.
   7. 작업이 끝나면 `npm run check`(타입 + 평면도 + 용량 검사)를 실행하고, 화면 변경은 `npm run capture -- --stop <번호>` 스크린샷으로 보고한다.
   8. 새 라이브러리는 추가하지 않는다. 필요하면 먼저 묻는다.
4. `package.json` 스크립트는 `dev`, `build`, `sync`, `font`, `check`, `capture`. `font`는 `pip install fonttools brotli`가 필요하다.

**DoD**: `npm run build`와 `npm run check`가 통과하고, 스펙 복사본이 생긴다.

### Phase 1. 좌표, 화이트박스 아파트, 스크롤 리그 (1~2일)

**만들 파일**: `main.ts`, `config/coords.ts`, `config/floorplan.ts`, `config/overrides.ts`, `config/cameraPath.ts`, `config/chapters.ts`, `engine/ScrollController.ts`, `engine/Quality.ts`, `scene/ApartmentShell.ts`, `ui/MobileAdapter.ts`, `scripts/check-floorplan.ts`.

**구현 내용**
- `floorplan.ts`: 스펙 JSON 타입, `openingSpan(opening)`(벽 방향 단위벡터 × offset으로 시작·끝 좌표), `wallSegments(wall)`(개구부를 뺀 벽 조각과 문 위 인방·창 아래위 조각), `roomPolygons(room)`(bounds + extra_bounds).
- `ApartmentShell`: 벽 조각마다 상자, 공간마다 바닥·천장 판, 걸레받이(0.08 × 0.012m, `baseboard.enabled`인 공간만), 문틀과 창틀, 현관 앞 복도(`overrides.corridor`). 단색 재질.
- `ScrollController`: `height: 1400svh` 빈 영역의 `scrollY`로 목표 진행도를 구하고, 프레임마다 `1 - (1 - 0.08)^(dt × 60)` 비율로 보간. `goTo(stop)`는 `window.scrollTo`, 키보드 ←/→는 이전/다음 스톱.
- `Quality.ts`: 화면 폭 768px 미만 또는 `pointer: coarse`면 `low`(DPR ≤ 1.5, 그림자 1024, 반사 끔). `?q=high|low`로 강제.
- `check-floorplan.ts`:
  1. 스펙 무결성(개구부가 벽 길이를 넘지 않음, `bounds` x1<x2·y1<y2).
  2. 카메라 경로를 0.002 간격으로 샘플링해 벽 상자 또는 가구 상자와 0.25m 안으로 가까워지면 실패(천장을 숨기는 높이 구간은 제외).
  3. 가구 상자가 `keepouts`나 문 앞 0.9m와 겹치면 경고.

**DoD**
- 화이트박스 아파트 16개 공간 + 복도가 보이고, 스크롤하면 6개 스톱과 탑다운 바운스를 거쳐 부드럽게 움직인다.
- 화이트박스 탑다운 화면이 `cursor_myhome/3D모델링1.jpeg`와 벽 배치가 같다(나란히 놓고 비교).
- `check-floorplan`에서 카메라 충돌 0건.

**에이전트 지시문**
> PLAN.md의 Phase 1을 구현해줘. 좌표는 `floorplan_spec.json`과 `overrides.ts`에서만 읽고 변환은 `coords.ts`만 써. 재질은 단색이면 충분해. 끝나면 `npm run check` 결과, 탑다운 스크린샷, 스톱 01~06 스크린샷(1440×900, 390×844)을 보여줘.

### Phase 2. 절차적 마감재와 스캔 전환 셰이더 (2~3일)

**만들 파일**: `engine/ProceduralTextures.ts`, `engine/ScanRevealShader.ts`, `config/materials.ts`, `?debug=reveal` 슬라이더.

**마감재 생성기(카탈로그 id 그대로 사용, Canvas2D, 키별 캐싱)**

| 카탈로그 id | 이름표 | 타일 | 만드는 것 |
|---|---|---|---|
| `floor_oak_herringbone` | 내추럴 오크 헤링본 마루 | 1.2m | 헤링본 판(0.6 × 0.1m) 배열, 판마다 색·결 편차, 판 사이 미세한 홈(bump), roughness 0.45 |
| `floor_walnut_plank` | 월넛 원목 마루 | 1.2m | 긴 판, 짙은 결(주방 상판·가구용으로도 재사용) |
| `floor_porcelain_600` | 600 포세린 타일 | 1.2m | 0.6m 타일 2×2, 2mm 줄눈, 옅은 석재 결, 타일마다 roughness 편차, 줄눈 roughness 0.9 |
| `wall_linen_warm` | 웜화이트 리넨 실크벽지 | 0.8m | 가로·세로 직조 노이즈 bump, roughness 0.88 |
| `wall_silk_beige` | 베이지 실크벽지 | 0.8m | 은은한 광택 무늬 |
| `wall_limewash_gray` | 라이트그레이 라임워시 도장 | 1.2m | 큰 붓자국 저주파 노이즈 |
| (추가) `fabric`, `marble`, `brushed_metal`, `painting_*` | 소파·상판·손잡이·액자 | — | 가구용 |

- 노이즈는 시드를 받는 값 노이즈 함수 하나만 만들어 공유한다.
- `repeat`는 공간 크기 ÷ `tile_size_m`(기존 과제의 월드 좌표 박스 투영과 같은 결과). 색 텍스처만 `SRGBColorSpace`.
- 생성은 첫 화면 뒤 스톱 순서대로 나눠서(첫 프레임 멈춤 방지).

**스캔 전환 셰이더**
- 구역은 스톱 6개 + `rest`(나머지 공간) 1개, 총 7개. 구역마다 `{ reveal, axis, start, end }`.
- `applyReveal(material, zone)`이 `onBeforeCompile`로 월드 좌표를 받아, 아직 스캔되지 않은 쪽은 종이색(#EEE9DF), 경계 ±0.15m 띠에는 0.5m 간격 오렌지(#E85D2A) 격자선을 발광으로 더한다. `customProgramCacheKey`는 `'reveal'`로 고정해 프로그램을 공유한다.
- 2D 선화: 메쉬마다 `EdgesGeometry` 선을 만들고 구역별로 하나로 합쳐 투명도 `1 - reveal`.
- `rest` 구역(침실1~3 등)은 투어 중 reveal 0으로 선화 상태를 유지하다가 아웃트로에서 1로 간다.

**DoD**: 디버그 슬라이더로 각 구역이 종이 선화 → 오렌지 격자 띠 → 마감재 순서로 바뀐다. `dist` 1MB 미만, 텍스처 생성 총 1초 이하(콘솔 측정값).

### Phase 3. 다크 데스크 히어로와 2D 도면 (1~2일)

**만들 파일**: `scene/DeskHero.ts`, `scene/BlueprintLayer.ts`.

- `BlueprintLayer`(2048px 캔버스 → 바닥 평면 텍스처):
  - 벽 중심선과 두께로 검은 해칭, 창은 얇은 이중선, 문은 `doorSwing` 기준 90° 점선 호.
  - 공간 라벨은 스펙 값으로 `거실 · 42.51 m² · 5.45 × 7.40`처럼 표시(작은 공간은 이름만).
  - 바깥 치수선은 원본 평면도 치수 그대로(위 2150 / 2500 / 2790 / 6780 / 2780, 오른쪽 1300 / 3390 / 2320 / 4390 / 1500, 아래 1900 / 4760 / 4820 …). `floorplan_spec.json`의 `meta.scale`에 근거가 있다.
  - 우하단 표제란: `MY HOME · SHEET A-101 · 1:100 · 183.77 m²`.
- `DeskHero`: 차콜 책상, 2cm 띄운 도면 용지와 부드러운 그림자 평면, 알루미늄 삼각 스케일 자, 연필. 진행도 0~0.12에서 소품 페이드아웃.
- 히어로 오버레이: 큰 제목(예: `모든 집은 한 장의 평면도에서 시작된다.` — 문구는 `chapters.ts`에서 교체 가능), 도장 `SHEET A-101`, 우측 세로 눈금자.
- 아웃트로: 도면 평면을 원통형으로 휘는 정점 변형으로 말려 덮이는 효과.

**DoD**: 첫 화면 도면이 원본 `평면도.jpeg`와 같은 배치·치수로 보이고, 스크롤하면 해칭 위에서 3D 벽이 정확히 솟는다(어긋남 0.05m 이하).

### Phase 4. 가구 빌더와 스톱별 폴리싱 (스톱당 1~2일)

**4-0. 스펙 가구 빌더(`furniture/builders.ts`, `placeFromSpec.ts`)** — 먼저 한 번에 만든다.

스펙의 가구 종류 25가지를 크기 상자(`size`)에 맞춰 만든다. 모두 모서리 둥근 상자·원기둥·`LatheGeometry` 조합이다.

| 그룹 | 종류 |
|---|---|
| 주방 | `kitchen_counter`(싱크·쿡탑·상부장 옵션), `island_bar`, `fridge`, `kimchi_fridge`, `bar_stool` |
| 식당·거실 | `dining_table`, `dining_chair`, `sofa`, `coffee_table`, `tv_console`, `tv`(`mount_z`), `plant` |
| 침실 | `bed`, `nightstand`, `desk`, `desk_chair`, `wardrobe`, `builtin_closet` |
| 수납·설비 | `shoe_cabinet`, `washer`, `dryer`, `vanity`, `toilet`, `bathtub`, `shower_booth` |
| 소품(`props`) | `curtain_sheer_white`(창 `attach_opening`에 맞춰 창 안쪽 0.1m), `rug_wool_beige` |

같은 종류가 여러 개면 `InstancedMesh`(식탁 의자 4, 바 스툴 3, 협탁 6 등). 투어하지 않는 공간의 가구는 단순 버전, 스톱 공간은 방 모듈이 고급 버전으로 바꾼다.

**방별 그리기 호출 예산(그림자 패스 제외)**

| 모듈 | 예산 | 실시간 조명(그림자 없음) |
|---|---|---|
| 셸 + 선화 + 하늘 + 창밖 | 25 | 태양 DirectionalLight 1(그림자 유일) |
| 나머지 공간 가구 전체 | 15 | — |
| 01 복도 | 10 | 천장 다운라이트 SpotLight 1 |
| 02 현관 | 12 | 센서등 PointLight 1 |
| 03 거실 | 20 | 플로어 램프 PointLight 1 |
| 04 주방 + 05 식당 | 20 | 펜던트 SpotLight 1, 상부장 하부 LED는 발광 재질 |
| 06 안방 | 15 | 협탁 램프 PointLight 1 |

보이지 않는 방의 조명은 `intensity = 0`으로 둔다. `visible = false`로 끄면 조명 수가 바뀌어 셰이더가 다시 컴파일되고 화면이 순간 멈춘다.

**Task 4-1 현관 앞 복도 (`CorridorEntry.ts`)** — 영상 13:13의 파사드 역할. 공용부 대형 타일 바닥, 도장 벽, 천장 다운라이트, 짙은 색 현관문(세로 바 손잡이, 디지털 도어록 발광 패널), 문 옆 `ExtrudeGeometry` 입체 호수 `701`(숫자 윤곽은 Shape로 직접), 복도 끝 창으로 들어오는 대각선 햇빛.

**Task 4-2 현관 + 바닥 반사 (`Entrance.ts`, `FloorReflector.ts`)** — 영상 13:37·15:17. 현관창고 신발장(`shoe_cabinet`)을 플루티드 월넛 전면으로 고급화, 신발장 위 작은 액자와 오브제, 현관 중문 쪽 화분. 포슬린 타일 반사는 `high`일 때 `Reflector`(해상도 512, 현관 바닥 크기만) 위에 타일 메쉬(opacity 0.82)를 덮고, `low`는 roughness 0.18 + 환경맵. Reflector는 블러가 없으므로 덮개 투명도로만 흐리게 한다. 현관 남쪽 열림 너머 거실은 선화 상태(영상 15:17의 오렌지 프레임 연출).

**Task 4-3 거실 (`LivingRoom.ts`)** — 영상 15:55. 통창 `O22`(4.15 × 2.2m) 슬림 프레임 + 쉬어 커튼(사인파 주름 PlaneGeometry, opacity 0.55, 약하게 흔들림), 소파(좌석·등받이·쿠션 분리, 쿠션 2~3개 포인트 색), 울 러그, 커피테이블 위 책·트레이, TV와 TV 콘솔, 대형 화분(`plant`)을 잎 InstancedMesh로, 천장 간접 조명 띠(발광 재질). GOLDEN 기본에서 남서쪽 낮은 해가 통창으로 들어와 헤링본 바닥에 긴 창살 그림자를 만든다.

**Task 4-4 주방 (`Kitchen.ts`)** — 영상 16:09. 남쪽 벽 일자 조리대(4.0m) 하부장 월넛·상판 대리석, 싱크·쿡탑 디테일, 상부장 하부 LED 띠, 아일랜드 바(3.6m, 플루티드 전면) + 바 스툴 3개, 조리대 앞 창 `O21`(x 3.76~6.19, 폭 2.43m) 블라인드.

**Task 4-5 식당 (`Dining.ts`)** — 영상 16:37 다이닝 부분. 4인 원목 테이블과 의자 4개, 테이블 위 펜던트 1개(아래로 비추는 SpotLight), 냉장고·김치냉장고를 빌트인 장처럼 감싸는 키큰장, 벽 액자.

**Task 4-6 안방 (`MasterSuite.ts`)** — 영상 와인셀러 장면의 역할(마지막 클로즈업). 침대(헤드보드 패브릭, 침구 주름, 쿠션), 협탁 2개 + 램프, 러그, 발코니 내창 `O17` 커튼, 드레스룸 개구부 `O15` 너머로 보이는 붙박이장(`builtin_closet`)과 옷걸이 행거(옷 InstancedMesh 수십 벌, 색 편차)와 선반 LED.

**각 Task의 DoD**: 해당 스톱 스크린샷 3종(1440×900, 768×1024, 390×844)이 레퍼런스 분위기에 맞고, 모듈 그리기 호출이 예산 이하(`?debug=stats`에 `renderer.info.render.calls` 표시), `check-floorplan` 통과.

### Phase 5. HUD, 시간대 조명, 인포 카드 (2일)

**창밖 풍경(`WindowBackdrop.ts`)**: 건물에서 20m 떨어진 원통 배경판에 Canvas2D 파노라마(하늘 그라디언트 + 먼 아파트 단지 실루엣 + 나무 띠, 7층 눈높이라 지평선이 창 가운데보다 약간 아래). 그림자 투사·수신 끔, `toneMapped = false`. 밤에는 먼 건물 창에 불빛 점을 켠다. 기존 과제의 풍경 3종(도심, 공원, 노을)은 시간대 프리셋에 따라 그림 색만 바꾼다.

**`lightingPresets.ts`**

| 프리셋 | 해 방위 / 고도 | 해 색 | 실내등 배율 | 노출 |
|---|---|---|---|---|
| MORNING | 110° / 20° | #FFE3C2 | 0.2 | 1.1 |
| NOON | 180° / 60° | #FFFFFF | 0.0 | 1.0 |
| GOLDEN(기본) | 245° / 8° | #FFB070 | 0.6 | 1.15 |
| NIGHT | 해 끔, 달빛 #6E7FA8 | — | 1.0 | 1.3 |

방위는 스펙과 같은 기준(도면 위 0°, 시계 방향). 프리셋 전환은 1.2초 보간. `renderer.shadowMap.autoUpdate = false`로 두고 해가 움직이는 동안과 현관문이 움직이는 동안만 그림자를 다시 그린다.

**UI 문구와 구성**(문구는 모두 `chapters.ts`에서 교체 가능)
- `TopNav`: 좌측 브랜드 `MY HOME`, 가운데 챕터 필 바(현관 | 거실 | 주방 | 식당 | 안방, 현재 챕터 강조, 클릭 이동), 우측 `평면도 보기 ↗`(탑다운으로 이동).
- `BottomDock`: `< PREV | STOP 03/06 · 거실 | HIDE CARD | NEXT: 주방 >`(NEXT 오렌지), 좌하단 시간대 스위처(아침 | 한낮 | 노을 | 밤).
- `InfoCard`: 스펙 값으로 자동 생성.
  - 제목은 공간 이름, 탭 2개(`공간` / `마감재`).
  - KPI 3칸은 면적 · 크기 · 천장고(예: `42.51 m²` · `5.45 × 7.40 m` · `2.3 m`).
  - 마감재 탭은 바닥·벽 이름표(`내추럴 오크 헤링본 마루`, `웜화이트 리넨 실크벽지`), 창 개수와 최대 폭.
  - 가구 목록은 스펙 `furniture`에서 해당 공간 항목.
  - 테마는 현관·거실·주방은 라이트, 식당·안방은 다크.
- 모든 버튼은 `<button>` + `aria-label` + 포커스 표시. HIDE CARD 상태는 `localStorage`에 저장.

**DoD**: 시간대 4종이 끊김 없이 바뀌고, 독·내비·카드가 스크롤 위치와 항상 맞으며, 키보드만으로 스톱 이동과 시간대 변경이 된다.

### Phase 6. 반응형 마감, 성능, QA (2일)

| 화면 폭 | 내비 | 인포 카드 | 독 |
|---|---|---|---|
| ≥ 1024px | 필 바 전체 | 좌/우 플로팅 380px | 하단 중앙 + 좌하단 시간대 분리 |
| 768~1023px | 필 바, 여백 축소 | 플로팅 320px | 동일, 문구 축약 |
| < 768px | 브랜드 + 현재 챕터 드롭다운 | 접힌 바텀 시트(탭하면 펼침, 높이 60% 이하) | `PREV · 공간명 · NEXT` 미니 바, 시간대는 시트 안 |

- 캔버스는 `position: fixed; inset: 0`, 높이 기준은 `100svh`, 리사이즈 0.15초 디바운스, 하단 UI에 `env(safe-area-inset-bottom)`.
- `check-bundle.mjs`: `dist` 압축 전 1MB 초과 시 실패, gzip 용량 출력.
- `capture.mjs`: 6개 스톱 × 3개 화면 = 18장 + 스톱별 그리기 호출·삼각형 수를 `qa/report.json`에 기록, 120 초과 시 실패.
- `low` 등급: 그림자 1024, Reflector 끔, 텍스처 절반 해상도, DPR ≤ 1.5.
- 탭이 숨겨지면 렌더 정지, 진행도 변화와 애니메이션이 없으면 렌더 생략.

**DoD**: 실제 휴대폰에서 전 구간 스크롤 시 끊김이 없고, 18장에 UI 겹침이 없으며, `npm run check`가 통과한다.

---

## 5. 에이전트 운영 방법

1. **순서 고정**: Phase 0~3으로 스크롤 리듬, 좌표 정합, 스캔 전환을 먼저 확정한다.
2. **스톱 하나씩**: Phase 4는 Task마다 세션을 따로 열고 "이 방 파일 외에는 수정하지 마"를 매번 넣는다.
3. **레퍼런스 이미지**: 기존 과제의 `myhome-furnished.tourshots/*.jpg`는 배치 확인용으로만 쓰고, 분위기는 원하는 인테리어 사진을 따로 첨부한다.
4. **스크린샷 피드백 루프**:
   > `qa/screenshots/stop03-1440.png`를 봐줘. 통창으로 들어오는 빛이 바닥을 하얗게 날려. GOLDEN 프리셋의 해 세기를 20% 낮추고 쉬어 커튼 opacity를 0.65로 올려줘. `LivingRoom.ts`와 `lightingPresets.ts` 외에는 건드리지 마. 끝나면 같은 스톱을 다시 캡처해서 보여줘.
5. **건축 오류 검수**: 가구를 옮기거나 소품을 더한 뒤에는 `check-floorplan`으로 창 앞·문 앞 배치와 카메라 근접을 확인한다.
6. **스펙이 바뀌면**: `cursor_myhome`에서 스펙을 고친 뒤 `npm run sync` → `npm run check` 순서로 반영한다.

---

## 6. 일정 요약

| Phase | 내용 | 예상 |
|---|---|---|
| 0 | 뼈대, 규칙 파일, 스펙 동기화 | 0.5일 |
| 1 | 좌표, 화이트박스, 스크롤, 카메라 | 1~2일 |
| 2 | 절차적 마감재, 스캔 셰이더 | 2~3일 |
| 3 | 데스크 히어로, 2D 도면 | 1~2일 |
| 4 | 가구 빌더 + 스톱 6곳 폴리싱 | 6~10일 |
| 5 | 창밖, 시간대, HUD, 카드 | 2일 |
| 6 | 반응형, 성능, QA | 2일 |
| 합계 | | 약 15~21일 |

---

## 7. 확정된 결정과 남은 항목

| 항목 | 결정 |
|---|---|
| 주방/식당 바닥 | 스펙대로 600 포세린 타일 |
| 마지막 스톱 | 안방 + 드레스룸 미리보기(스톱 6개) |
| 한글 폰트 | Pretendard 부분집합(150KB 이하) |
| 브랜드명·히어로 문구·호수 | **미정** — 사용자가 직접 정하기로 함(현재 `MY HOME`, `모든 집은 한 장의 평면도에서 시작된다.`, `701`은 자리표시) |

---

## 8. 구현 현황(Phase 0~6 완료)

계획과 달라진 점만 적는다.

- **방 모듈 대신 데이터 + 빌더**: `scene/rooms/*.ts` 6개 모듈을 만들지 않았다. 스톱별 연출 소품은 `overrides.ts`의 `decor`(위치·크기·종류)와 `roomLights`, 모양은 `src/furniture/builders.ts`의 종류별 빌더가 맡는다. 소품도 충돌 검사(`extraObstacles`)에 들어가므로 좌표가 한 곳에만 있다. 방 하나를 다듬을 때는 그 방의 `decor`·`roomLights` 항목과 해당 빌더만 고친다.
- **폴더**: 가구 빌더는 `src/furniture/`, `FloorReflector`·`WindowBackdrop`은 `src/scene/`에 있다. 스톱 카드 문구는 `src/config/cards.ts`(수치는 스펙에서 계산).
- **아웃트로**: `sections.outro [0.94, 1]` 안에서 집 전체 리빌(rest 구역, 0.89~0.94) → 다시 평면도로 접힘(`unbuild` 0.955~0.975) → 종이 말림(`roll` 0.975~1) → 히어로 문구 재등장.
- **벽 마감**: 벽은 재질 하나(`wall_linen_warm`)로 합쳤다. 안방·침실의 실크벽지, 욕실의 라임워시는 카드 표기만 스펙을 따른다.
- **고정폭 글꼴**: JetBrains Mono 파일이 없어 시스템 고정폭 글꼴(`ui-monospace`, Consolas)을 쓴다.
- **창밖 풍경**: 캔버스 마스크 대신 셰이더 안의 해시로 건물·창 불빛·나무 띠를 그린다.
- **검증 수치(최종)**: `npm run check` 통과(카메라 최소 여유 0.28m), dist 766KB(gzip 265KB), 폰트 부분집합 87KB, 그리기 호출 최대 104회(1440·768·390 모두 120 이하).
