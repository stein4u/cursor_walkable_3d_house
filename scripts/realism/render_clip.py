# 스톱 렌더 스크린샷을 LTX 2.5(이미지로 시작)에 넣어 실사 클립을 만든다. 배포본은 건드리지 않고 이미지 조건 강도만 바꾼 워크플로 사본을 쓴다
import argparse
import json
import subprocess
import sys
from pathlib import Path

PACKAGE = Path(r"E:\10.Project\cursor_video_agent\행글라이터_LTX25_배포본")
BASE_API = PACKAGE / "행글라이터_LTX25_배포_3모드_api.json"
ROOT = Path(__file__).resolve().parents[2]


def patched_api(strength1: float, strength2: float) -> Path:
    api = json.loads(BASE_API.read_text(encoding="utf-8"))
    found = {1: 0, 2: 0}
    for node in api.values():
        if node.get("class_type") != "LTXVImgToVideoInplace":
            continue
        # 1단계(저해상도)는 원래 0.7, 2단계(업스케일)는 원래 1.0
        if node["inputs"]["strength"] < 1:
            node["inputs"]["strength"] = strength1
            found[1] += 1
        else:
            node["inputs"]["strength"] = strength2
            found[2] += 1
    if found != {1: 1, 2: 1}:
        sys.exit(f"workflow layout changed: {found}")
    out = ROOT / "qa" / "realism" / f"api_s{strength1:.2f}_{strength2:.2f}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(api, ensure_ascii=False), encoding="utf-8")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True)
    ap.add_argument("--prompt", required=True, help="프롬프트 문자열 또는 @파일경로")
    ap.add_argument("--s1", type=float, default=0.7, help="1단계 이미지 조건 강도")
    ap.add_argument("--s2", type=float, default=1.0, help="2단계 이미지 조건 강도")
    ap.add_argument("--seconds", type=float, default=5)
    ap.add_argument("--seed", type=int, default=20261206)
    ap.add_argument("--out", required=True)
    ap.add_argument("--dest", default=str(ROOT / "qa" / "realism"))
    a = ap.parse_args()
    prompt = Path(a.prompt[1:]).read_text(encoding="utf-8").strip() if a.prompt.startswith("@") else a.prompt
    api = patched_api(a.s1, a.s2)
    cmd = [
        sys.executable, str(PACKAGE / "comfy_run.py"),
        "--api", str(api), "--start", a.image, "--prompt", prompt,
        "--seconds", str(a.seconds), "--seed", str(a.seed),
        "--out", a.out, "--dest", a.dest, "--res", "720p", "--tile", "512",
    ]
    sys.exit(subprocess.call(cmd))


if __name__ == "__main__":
    main()
