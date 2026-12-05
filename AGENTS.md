<!-- 코딩 에이전트(Codex, Claude Code)가 지켜야 할 프로젝트 규칙 -->
# Project Rules: MY HOME 3D Scroll Tour

The full plan is in `PLAN.md`. Work one Phase (or one Phase 4 Task) at a time.

1. ZERO external image textures and ZERO external 3D models. Every texture is generated with Canvas2D or GLSL. `dist/` must stay under 1MB.
2. Room coordinates come only from `src/config/floorplan_spec.json` and `src/config/overrides.ts`. Plan ↔ world conversion happens only in `src/config/coords.ts`. Never hardcode coordinates elsewhere.
3. Never edit `src/config/floorplan_spec.json` by hand. Its source is `../cursor_myhome/specs/floorplan_spec.json` (`npm run sync`). Put missing information in `overrides.ts`.
4. When polishing one room, edit only that room's `decor` / `roomLights` entries in `overrides.ts` and the builders they use in `src/furniture/builders.ts`. Do not touch `cameraPath.ts` or other rooms unless asked.
5. Major surfaces get procedural roughness/bump maps. Keep `ACESFilmicToneMapping` and `SRGBColorSpace`.
6. Check every visual change at 16:9 desktop and 9:16 mobile.
7. After each task run `npm run check`. For visual changes run `npm run capture` (options: `--size 390`, `--stop stop03`, `--time night`) and report the screenshots in `qa/screenshots/`. After changing any on-screen Korean text run `npm run font`. `npm run build` fails above 1MB.
8. Do not add new dependencies without asking first.
