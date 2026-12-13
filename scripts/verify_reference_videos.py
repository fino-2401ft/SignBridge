"""Verify ASL reference videos (local .mp4 directory or Cloudinary JSON) against winner.tflite.

Usage examples:
  .\.venv\Scripts\python.exe scripts\verify_reference_videos.py --input assets\extracted_videos
  .\.venv\Scripts\python.exe scripts\verify_reference_videos.py --input reference_urls.json --threshold 0.50
"""

from __future__ import annotations

import argparse
import json
import re
import tempfile
import urllib.request
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from ai_edge_litert.interpreter import Interpreter, OpResolverType

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODEL = ROOT / "assets" / "models" / "islr_model.tflite"
DEFAULT_LABELS = ROOT / "assets" / "models" / "islr_labels_250.json"
DEFAULT_SEED = ROOT / "scripts" / "seed.cjs"

GROUPS = (("face", 468), ("left_hand", 21), ("pose", 33), ("right_hand", 21))
VIDEO_EXTS = {".mp4", ".mov", ".m4v", ".webm", ".avi"}
TARGET_FRAMES = 30


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits.astype(np.float64) - float(np.max(logits))
    exp = np.exp(shifted)
    return (exp / np.sum(exp)).astype(np.float32)


def extract_frame_543(results: Any) -> np.ndarray:
    frame = np.full((543, 3), np.nan, dtype=np.float32)
    offset = 0
    for name, count in GROUPS:
        group = getattr(results, f"{name}_landmarks")
        if group is not None:
            frame[offset : offset + count] = [
                (p.x, p.y, p.z) for p in group.landmark[:count]
            ]
        offset += count
    return frame


def has_hand(frame: np.ndarray) -> bool:
    return bool(
        np.isfinite(frame[468:489]).all() or np.isfinite(frame[522:543]).all()
    )


def resample_30(frames: list[np.ndarray], target: int = TARGET_FRAMES) -> np.ndarray:
    if len(frames) == target:
        return np.stack(frames).astype(np.float32)
    idx = np.rint(np.linspace(0, len(frames) - 1, target)).astype(int)
    return np.stack([frames[i] for i in idx]).astype(np.float32)


def load_islr_labels(path: Path) -> list[str]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    return [raw[str(i)] for i in range(len(raw))]


def parse_seed_islr_words(seed_path: Path) -> list[str]:
    if not seed_path.exists():
        return []
    text = seed_path.read_text(encoding="utf-8")
    m = re.search(r"const ISLR_SIGNS\s*=\s*\[(.*?)\];", text, re.DOTALL)
    if not m:
        return []
    return re.findall(r"id:\s*'([a-z0-9_]+)'", m.group(1))


class WinnerRunner:
    def __init__(self, model_path: Path) -> None:
        data = model_path.read_bytes()
        self.interpreter = Interpreter(
            model_content=data,
            num_threads=2,
            experimental_op_resolver_type=OpResolverType.AUTO,
        )
        input_info = self.interpreter.get_input_details()[0]
        output_info = self.interpreter.get_output_details()[0]
        self.input_idx = input_info["index"]
        self.output_idx = output_info["index"]
        self.allocated_frames: int | None = None

    def predict(self, clip: np.ndarray) -> np.ndarray:
        if len(clip) != self.allocated_frames:
            self.interpreter.resize_tensor_input(
                self.input_idx, clip.shape, strict=True
            )
            self.interpreter.allocate_tensors()
            self.allocated_frames = len(clip)
        self.interpreter.set_tensor(self.input_idx, clip)
        self.interpreter.invoke()
        raw = self.interpreter.get_tensor(self.output_idx).squeeze()
        if raw.min() < 0.0 or not np.isclose(float(raw.sum()), 1.0, atol=1e-3):
            return softmax(raw)
        return raw.astype(np.float32)


def extract_video_landmarks(
    video_path: Path, tracker: Any
) -> tuple[list[np.ndarray], int]:
    cap = cv2.VideoCapture(str(video_path))
    frames: list[np.ndarray] = []
    hand_frames = 0
    try:
        while True:
            ok, image = cap.read()
            if not ok:
                break
            h, w = image.shape[:2]
            if w > 640:
                image = cv2.resize(image, (640, max(1, round(640 * h / w))))
            rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            res = tracker.process(rgb)
            lm = extract_frame_543(res)
            if has_hand(lm):
                hand_frames += 1
            frames.append(lm)
    finally:
        cap.release()
    return frames, hand_frames


def collect_entries_from_dir(
    folder: Path, islr_words: set[str], include_expected: list[str]
) -> list[tuple[str, str | None]]:
    found: dict[str, Path] = {}
    for item in sorted(folder.iterdir()):
        if item.is_file() and item.suffix.lower() in VIDEO_EXTS:
            found[item.stem.lower()] = item

    entries: list[tuple[str, str | None]] = []
    seen: set[str] = set()
    for word in include_expected:
        key = word.lower()
        seen.add(key)
        p = found.get(key)
        entries.append((word, str(p) if p else None))

    for stem, path in sorted(found.items()):
        if stem not in seen and stem in islr_words:
            entries.append((stem, str(path)))
    return entries


def collect_entries_from_json(json_path: Path) -> list[tuple[str, str | None]]:
    payload = json.loads(json_path.read_text(encoding="utf-8"))
    entries: list[tuple[str, str | None]] = []

    if isinstance(payload, dict):
        for k, v in payload.items():
            url = v.get("videoURL") if isinstance(v, dict) else v
            entries.append((str(k), str(url) if url else None))
    elif isinstance(payload, list):
        for item in payload:
            if not isinstance(item, dict):
                continue
            word = str(item.get("id") or item.get("title") or "").strip().lower()
            url = item.get("videoURL") or item.get("url")
            if word:
                entries.append((word, str(url) if url else None))
    return entries


def resolve_local_video(
    source: str, tmp_dir: Path, idx: int
) -> tuple[Path | None, str | None]:
    if not source:
        return None, "missing video"
    if source.startswith(("http://", "https://")):
        if "youtube.com" in source or "youtu.be" in source:
            return None, "YouTube link (not direct mp4)"
        dest = tmp_dir / f"clip_{idx}.mp4"
        try:
            req = urllib.request.Request(
                source, headers={"User-Agent": "SignBridge-VideoAudit/1.0"}
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                dest.write_bytes(resp.read())
            return dest, None
        except Exception as exc:
            return None, f"download failed ({exc})"
    path = Path(source)
    if not path.exists():
        return None, "file not found"
    return path, None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input",
        type=Path,
        required=True,
        help="Directory of <word>.mp4 clips OR JSON file with {id, videoURL} / {id: url}",
    )
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--labels", type=Path, default=DEFAULT_LABELS)
    parser.add_argument("--threshold", type=float, default=0.50)
    parser.add_argument(
        "--check-seed-words",
        action="store_true",
        help="Also report MISSING status for ISLR curriculum words from scripts/seed.cjs",
    )
    parser.add_argument("--json-out", type=Path, default=None)
    args = parser.parse_args()

    labels = load_islr_labels(args.labels)
    islr_set = {lbl.lower() for lbl in labels}
    seed_words = parse_seed_islr_words(DEFAULT_SEED) if args.check_seed_words else []

    if args.input.is_dir():
        entries = collect_entries_from_dir(args.input, islr_set, seed_words)
    elif args.input.is_file():
        entries = collect_entries_from_json(args.input)
    else:
        raise FileNotFoundError(f"Input path does not exist: {args.input}")

    runner = WinnerRunner(args.model)
    results_out: list[dict[str, Any]] = []

    print(
        f"{'Ten tu':<16} | {'Co video':<10} | {'Model doan (Top-1)':<20} | {'Confidence':<10} | {'Ket luan'}"
    )
    print("-" * 82)

    passed = 0
    failed = 0

    with tempfile.TemporaryDirectory(prefix="sb_ref_audit_") as tmp_name:
        tmp_dir = Path(tmp_name)
        with mp.solutions.holistic.Holistic(
            model_complexity=1, refine_face_landmarks=False
        ) as tracker:
            for idx, (word, src) in enumerate(entries):
                norm_word = word.strip().lower()
                if norm_word not in islr_set:
                    print(
                        f"{word:<16} | {'NO' if not src else 'YES':<10} | {'(outside 250)':<20} | {'-':<10} | SKIP (non-ISLR)"
                    )
                    continue

                video_file, resolve_err = resolve_local_video(
                    src or "", tmp_dir, idx
                )
                if video_file is None:
                    failed += 1
                    reason = resolve_err or "missing video"
                    print(
                        f"{word:<16} | {'NO':<10} | {'-':<20} | {'-':<10} | CAN THAY VIDEO ({reason})"
                    )
                    results_out.append(
                        {
                            "word": word,
                            "hasVideo": False,
                            "top1": None,
                            "confidence": 0.0,
                            "status": "CAN THAY VIDEO",
                            "reason": reason,
                        }
                    )
                    continue

                frames, hand_frames = extract_video_landmarks(video_file, tracker)
                if len(frames) < 5 or hand_frames < 3:
                    failed += 1
                    reason = f"weak landmarks (frames={len(frames)}, hand_frames={hand_frames})"
                    print(
                        f"{word:<16} | {'YES':<10} | {'(no hands)':<20} | {'0.0%':<10} | CAN THAY VIDEO ({reason})"
                    )
                    results_out.append(
                        {
                            "word": word,
                            "hasVideo": True,
                            "top1": None,
                            "confidence": 0.0,
                            "status": "CAN THAY VIDEO",
                            "reason": reason,
                        }
                    )
                    continue

                clip = resample_30(frames, TARGET_FRAMES)
                probs = runner.predict(clip)
                top1_idx = int(np.argmax(probs))
                top1_label = labels[top1_idx]
                conf = float(probs[top1_idx])
                is_pass = top1_label.lower() == norm_word and conf >= args.threshold

                verdict = "PASS" if is_pass else "CAN THAY VIDEO"
                if is_pass:
                    passed += 1
                else:
                    failed += 1

                conf_str = f"{conf * 100:.1f}%"
                print(
                    f"{word:<16} | {'YES':<10} | {top1_label:<20} | {conf_str:<10} | {verdict}"
                )
                results_out.append(
                    {
                        "word": word,
                        "hasVideo": True,
                        "top1": top1_label,
                        "confidence": round(conf, 4),
                        "status": verdict,
                    }
                )

    print("-" * 82)
    print(f"Summary: PASS={passed}, CAN_THAY_VIDEO={failed}, TOTAL={passed + failed}")

    if args.json_out:
        args.json_out.write_text(
            json.dumps(results_out, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        print(f"Saved JSON report to {args.json_out}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
