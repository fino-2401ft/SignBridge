"""Phase 5 quantitative evaluation & Python->TypeScript parity generator for SignBridge ISLR."""

from __future__ import annotations

import argparse
import csv
import json
import math
from collections import defaultdict
from pathlib import Path
from time import perf_counter
from typing import Any

import numpy as np
from ai_edge_litert.interpreter import Interpreter, OpResolverType

from verify_islr_tflite import load_clip

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODEL = ROOT / "assets" / "models" / "islr_model.tflite"
DEFAULT_LABELS = ROOT / "assets" / "models" / "islr_labels_250.json"
DEFAULT_MANIFEST = ROOT / "docs" / "reports" / "ISLR_PHASE0_CLIPS.csv"
DEFAULT_CLIP_ROOT = Path(r"D:\temp\islr-phase0-1a741829d4444595ad93b156052534aa")

LEFT_HAND_START = 468
RIGHT_HAND_START = 522
HAND_LANDMARK_COUNT = 21

# Exact 76 Face Mesh indices used by winner.tflite + Android HolisticLandmarkPlugin.kt
WINNER_USED_FACE_INDICES = (
    0, 1, 2, 7, 13, 14, 17, 33, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88, 91,
    95, 98, 133, 144, 145, 146, 153, 154, 155, 157, 158, 159, 160, 161, 163, 173,
    178, 181, 185, 191, 246, 249, 263, 267, 269, 270, 291, 308, 310, 311, 312, 314,
    317, 318, 321, 324, 327, 362, 373, 374, 375, 380, 381, 382, 384, 385, 386, 387,
    388, 390, 398, 402, 405, 409, 415, 466,
)


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits.astype(np.float64) - float(np.max(logits))
    exp = np.exp(shifted)
    return (exp / np.sum(exp)).astype(np.float32)


def resample_30(clip: np.ndarray, target: int = 30) -> np.ndarray:
    n = len(clip)
    idx = np.rint(np.linspace(0, n - 1, target)).astype(int)
    return clip[idx].astype(np.float32)


def mask_to_android_sparse(clip: np.ndarray) -> np.ndarray:
    """Simulates exact Android HolisticLandmarkPlugin.kt buffer (76 Face XY + 42 Hand XYZ, NaN elsewhere)."""
    out = np.full_like(clip, np.nan, dtype=np.float32)
    out[:, WINNER_USED_FACE_INDICES, :2] = clip[:, WINNER_USED_FACE_INDICES, :2]
    out[:, LEFT_HAND_START : LEFT_HAND_START + HAND_LANDMARK_COUNT, :] = clip[
        :, LEFT_HAND_START : LEFT_HAND_START + HAND_LANDMARK_COUNT, :
    ]
    out[:, RIGHT_HAND_START : RIGHT_HAND_START + HAND_LANDMARK_COUNT, :] = clip[
        :, RIGHT_HAND_START : RIGHT_HAND_START + HAND_LANDMARK_COUNT, :
    ]
    return out


def is_landmark_range_present(frame: np.ndarray, start: int, count: int) -> bool:
    sub = frame[start : start + count]
    if not np.isfinite(sub).all():
        return False
    return bool(np.any(sub != 0.0))


def compute_hand_metrics(clip: np.ndarray) -> tuple[float, float]:
    if len(clip) == 0:
        return 0.0, 0.0
    left_active: list[np.ndarray] = []
    right_active: list[np.ndarray] = []
    hand_frames = 0
    for f in clip:
        hl = is_landmark_range_present(f, LEFT_HAND_START, HAND_LANDMARK_COUNT)
        hr = is_landmark_range_present(f, RIGHT_HAND_START, HAND_LANDMARK_COUNT)
        if hl or hr:
            hand_frames += 1
        if hl:
            left_active.append(f)
        if hr:
            right_active.append(f)

    def mean_std(active: list[np.ndarray], start: int) -> float:
        if len(active) < 2:
            return 0.0
        arr = np.stack(active)[:, start : start + HAND_LANDMARK_COUNT, :2].astype(np.float64)
        stds = np.std(arr, axis=0)  # ddof=0 matches JS sq / activeFrames.length
        return float(np.mean(stds))

    motion = max(
        mean_std(left_active, LEFT_HAND_START),
        mean_std(right_active, RIGHT_HAND_START),
    )
    return hand_frames / len(clip), motion


def evaluate_prediction(
    logits: np.ndarray,
    hand_present_ratio: float,
    motion_score: float,
    labels: list[str],
    min_hand_ratio: float = 0.25,
    min_motion: float = 0.012,
    min_conf: float = 0.65,
    min_margin: float = 0.15,
) -> dict[str, Any]:
    probs = softmax(logits)
    order = np.argsort(-probs, kind="mergesort")
    top3 = [
        {"index": int(i), "label": labels[int(i)], "confidence": float(probs[int(i)])}
        for i in order[:3]
    ]
    top1 = top3[0]["confidence"]
    top2 = top3[1]["confidence"]
    margin = top1 - top2
    reason = None
    if hand_present_ratio < min_hand_ratio:
        reason = "no_hands"
    elif motion_score < min_motion:
        reason = "low_motion"
    elif top1 < min_conf:
        reason = "low_confidence"
    elif margin < min_margin:
        reason = "low_margin"
    return {
        "accepted": reason is None,
        "reason": reason,
        "top1": top3[0],
        "confidence": top1,
        "margin": margin,
        "probs": probs,
    }


def compute_macro_f1(y_true: list[int], y_pred: list[int], num_classes: int) -> float:
    tp = np.zeros(num_classes, dtype=np.float64)
    fp = np.zeros(num_classes, dtype=np.float64)
    fn = np.zeros(num_classes, dtype=np.float64)
    for t, p in zip(y_true, y_pred):
        if t == p:
            tp[t] += 1.0
        else:
            fp[p] += 1.0
            fn[t] += 1.0
    f1s: list[float] = []
    for c in range(num_classes):
        denom = 2.0 * tp[c] + fp[c] + fn[c]
        if (tp[c] + fn[c]) > 0:
            f1s.append((2.0 * tp[c] / denom) if denom > 0 else 0.0)
    return float(np.mean(f1s)) if f1s else 0.0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--labels", type=Path, default=DEFAULT_LABELS)
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument("--clip-root", type=Path, default=DEFAULT_CLIP_ROOT)
    parser.add_argument("--parity-out", type=Path, required=True)
    parser.add_argument("--metrics-out", type=Path, required=True)
    args = parser.parse_args()

    labels_raw = json.loads(args.labels.read_text(encoding="utf-8"))
    labels = [labels_raw[str(i)] for i in range(len(labels_raw))]

    interpreter = Interpreter(
        model_content=args.model.read_bytes(),
        num_threads=2,
        experimental_op_resolver_type=OpResolverType.AUTO,
    )
    in_info = interpreter.get_input_details()[0]
    out_info = interpreter.get_output_details()[0]
    allocated_t: int | None = None

    def infer(clip: np.ndarray) -> tuple[np.ndarray, float]:
        nonlocal allocated_t
        if len(clip) != allocated_t:
            interpreter.resize_tensor_input(in_info["index"], clip.shape, strict=True)
            interpreter.allocate_tensors()
            allocated_t = len(clip)
        interpreter.set_tensor(in_info["index"], clip)
        t0 = perf_counter()
        interpreter.invoke()
        ms = (perf_counter() - t0) * 1000.0
        return interpreter.get_tensor(out_info["index"]).squeeze().astype(np.float32), ms

    # Warm-up
    warm = np.zeros((30, 543, 3), dtype=np.float32)
    infer(warm)

    rows = list(csv.DictReader(args.manifest.open(encoding="utf-8-sig", newline="")))

    y_true: list[int] = []
    y_pred_var: list[int] = []
    y_pred_t30: list[int] = []
    y_pred_android: list[int] = []
    latencies_t30: list[float] = []

    signer_stats: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "var_ok": 0, "t30_ok": 0, "android_ok": 0}
    )

    parity_candidates: list[dict[str, Any]] = []
    seen_signers: set[str] = set()

    for row in rows:
        rel_path = row["path"]
        label = row["label"]
        expected_idx = labels.index(label)
        signer_id = Path(rel_path).parts[1]
        clip = load_clip(args.clip_root / rel_path)

        logits_var, _ = infer(clip)
        pred_var = int(np.argmax(logits_var))

        clip_t30 = resample_30(clip, 30)
        logits_t30, ms_t30 = infer(clip_t30)
        pred_t30 = int(np.argmax(logits_t30))
        latencies_t30.append(ms_t30)

        clip_android = mask_to_android_sparse(clip_t30)
        logits_android, _ = infer(clip_android)
        pred_android = int(np.argmax(logits_android))

        y_true.append(expected_idx)
        y_pred_var.append(pred_var)
        y_pred_t30.append(pred_t30)
        y_pred_android.append(pred_android)

        s = signer_stats[signer_id]
        s["total"] += 1
        if pred_var == expected_idx:
            s["var_ok"] += 1
        if pred_t30 == expected_idx:
            s["t30_ok"] += 1
        if pred_android == expected_idx:
            s["android_ok"] += 1

        # Select 10 multi-signer parity samples (cover all 6 signers first, then first 10 correct clips)
        if len(parity_candidates) < 10 and pred_android == expected_idx:
            if signer_id not in seen_signers or len(seen_signers) >= 6:
                seen_signers.add(signer_id)
                hr, mot = compute_hand_metrics(clip)
                ev = evaluate_prediction(logits_android, hr, mot, labels)
                parity_candidates.append(
                    {
                        "path": rel_path,
                        "signerId": signer_id,
                        "expectedLabel": label,
                        "origFrames": int(len(clip)),
                        # Replace NaN with None for strict JSON serialization
                        "rawFrames": np.where(np.isfinite(clip), clip, np.nan).tolist(),
                        "pyResampled": np.where(
                            np.isfinite(clip_android), clip_android, np.nan
                        ).tolist(),
                        "pyLogits": logits_android.tolist(),
                        "pyProbs": ev["probs"].tolist(),
                        "pyHandRatio": hr,
                        "pyMotionScore": mot,
                        "pyEval": {
                            "accepted": ev["accepted"],
                            "reason": ev["reason"],
                            "top1": ev["top1"],
                            "confidence": ev["confidence"],
                            "margin": ev["margin"],
                        },
                    }
                )

    # Convert numpy nan inside lists -> None cleanly
    def clean_json(obj: Any) -> Any:
        if isinstance(obj, float) and math.isnan(obj):
            return None
        if isinstance(obj, list):
            return [clean_json(x) for x in obj]
        if isinstance(obj, dict):
            return {k: clean_json(v) for k, v in obj.items()}
        return obj

    args.parity_out.write_text(
        json.dumps(clean_json(parity_candidates)), encoding="utf-8"
    )

    # False positive check: 100 "HANDS OUT" / no-hand / zero-motion clips
    fp_trials = 0
    fp_accepted = 0
    # 50 real-face-only frames (hands stripped to NaN)
    for row in rows[:50]:
        clip = load_clip(args.clip_root / row["path"])
        clip_t30 = mask_to_android_sparse(resample_30(clip, 30))
        clip_t30[:, LEFT_HAND_START : LEFT_HAND_START + HAND_LANDMARK_COUNT, :] = np.nan
        clip_t30[:, RIGHT_HAND_START : RIGHT_HAND_START + HAND_LANDMARK_COUNT, :] = np.nan
        logits_nohand, _ = infer(clip_t30)
        hr, mot = compute_hand_metrics(clip_t30)
        ev = evaluate_prediction(logits_nohand, hr, mot, labels)
        fp_trials += 1
        if ev["accepted"]:
            fp_accepted += 1
    # 50 static zero-motion hand frames (repeating frame 0 30 times)
    for row in rows[:50]:
        clip = load_clip(args.clip_root / row["path"])
        clip_t30 = mask_to_android_sparse(resample_30(clip, 30))
        static_clip = np.repeat(clip_t30[:1], 30, axis=0)
        logits_static, _ = infer(static_clip)
        hr, mot = compute_hand_metrics(static_clip)
        ev = evaluate_prediction(logits_static, hr, mot, labels)
        fp_trials += 1
        if ev["accepted"]:
            fp_accepted += 1

    total = len(rows)
    var_acc = sum(t == p for t, p in zip(y_true, y_pred_var)) / total
    t30_acc = sum(t == p for t, p in zip(y_true, y_pred_t30)) / total
    android_acc = sum(t == p for t, p in zip(y_true, y_pred_android)) / total

    metrics = {
        "totalClips": total,
        "top1VariableT": round(var_acc, 4),
        "top1Fixed30": round(t30_acc, 4),
        "top1AndroidSparse30": round(android_acc, 4),
        "macroF1VariableT": round(compute_macro_f1(y_true, y_pred_var, len(labels)), 4),
        "macroF1AndroidSparse30": round(
            compute_macro_f1(y_true, y_pred_android, len(labels)), 4
        ),
        "cpuLatencyT30Ms": {
            "p50": round(float(np.median(latencies_t30)), 2),
            "p95": round(float(np.percentile(latencies_t30, 95)), 2),
            "max": round(float(np.max(latencies_t30)), 2),
        },
        "signerBreakdown": dict(sorted(signer_stats.items())),
        "falsePositiveCheck": {
            "trials": fp_trials,
            "falsePositives": fp_accepted,
            "falsePositiveRate": round(fp_accepted / max(1, fp_trials), 4),
        },
        "parityClipsCount": len(parity_candidates),
    }

    args.metrics_out.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
