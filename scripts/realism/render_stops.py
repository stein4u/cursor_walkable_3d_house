# 강도 C(0.35/0.5)로 정차 6곳 실사 클립을 만들고 public/realistic 에 배치한다
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RENDER = Path(__file__).with_name("render_clip.py")
SHOTS = ROOT / "qa" / "screenshots"
PROMPTS = Path(__file__).parent / "prompts"
QA = ROOT / "qa" / "realism"
PUB = ROOT / "public" / "realistic"

# stop id → (시작 프레임, 프롬프트 파일 stem, 시드)
STOPS = [
    ("corridor", "stop01-corridor-1280.png", "corridor", 20261206),
    ("entrance", "stop02-entrance-1280.png", "entrance", 20261207),
    ("living", "stop03-living-1280.png", "living", 20261206),
    ("kitchen", "stop04-kitchen-1280.png", "kitchen", 20261208),
    ("dining", "stop05-dining-1280.png", "dining", 20261209),
    ("master", "stop06-master-1280.png", "master", 20261210),
]

S1, S2 = 0.35, 0.5


def run(stop: str, image: Path, prompt: Path, seed: int) -> Path:
    out_name = f"stop-{stop}"
    dest_mp4 = QA / f"{out_name}_00001_.mp4"
    # 거실은 이미 만든 C 클립을 재사용
    if stop == "living":
        src = QA / "test-living-C_00001_.mp4"
        if not src.exists():
            sys.exit(f"missing living C clip: {src}")
        shutil.copy2(src, dest_mp4)
        print(f"[reuse] {stop} <- {src.name}")
        return dest_mp4
    if dest_mp4.exists() and dest_mp4.stat().st_size > 100_000:
        print(f"[skip] {stop} already exists ({dest_mp4.stat().st_size} bytes)")
        return dest_mp4
    cmd = [
        sys.executable,
        str(RENDER),
        "--image",
        str(image),
        "--prompt",
        f"@{prompt}",
        "--s1",
        str(S1),
        "--s2",
        str(S2),
        "--seconds",
        "5",
        "--seed",
        str(seed),
        "--out",
        out_name,
        "--dest",
        str(QA),
    ]
    print(f"[render] {stop} …")
    rc = subprocess.call(cmd)
    if rc != 0:
        sys.exit(f"render failed for {stop} (exit {rc})")
    if not dest_mp4.exists():
        sys.exit(f"expected output missing: {dest_mp4}")
    return dest_mp4


def install(mp4: Path, stop: str) -> dict:
    PUB.mkdir(parents=True, exist_ok=True)
    video = f"{stop}.mp4"
    poster = f"{stop}.jpg"
    shutil.copy2(mp4, PUB / video)
    # 첫 프레임을 poster 로
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-ss",
            "0.3",
            "-i",
            str(PUB / video),
            "-frames:v",
            "1",
            "-q:v",
            "4",
            str(PUB / poster),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return {"stop": stop, "video": video, "poster": poster}


def main() -> None:
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    manifest: list[dict] = []
    for stop, shot, prompt_stem, seed in STOPS:
        if only and stop not in only:
            continue
        image = SHOTS / shot
        prompt = PROMPTS / f"{prompt_stem}.txt"
        if not image.exists():
            sys.exit(f"missing start frame: {image}")
        if not prompt.exists():
            sys.exit(f"missing prompt: {prompt}")
        mp4 = run(stop, image, prompt, seed)
        manifest.append(install(mp4, stop))
    # 전체 목록이면 기존 manifest 와 합치지 않고 덮어쓴다. 부분 실행이면 병합.
    man_path = PUB / "manifest.json"
    if only and man_path.exists():
        prev = {c["stop"]: c for c in json.loads(man_path.read_text(encoding="utf-8"))}
        for c in manifest:
            prev[c["stop"]] = c
        order = [s for s, *_ in STOPS]
        manifest = [prev[s] for s in order if s in prev]
    man_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[done] {man_path}")
    for c in manifest:
        print(f"  - {c['stop']}: {c['video']}")


if __name__ == "__main__":
    main()
