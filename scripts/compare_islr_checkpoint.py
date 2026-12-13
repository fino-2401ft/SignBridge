"""Phase 0 comparison of Kaggle checkpoints that output 250 scores or probabilities."""

import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
from time import perf_counter

import cv2
import mediapipe as mp
import numpy as np
import tflite
from ai_edge_litert.interpreter import Interpreter, OpResolverType
from verify_islr_tflite import landmarks, load_clip, timing


ROOT = Path(__file__).resolve().parents[1]


def read_sleep():
    capture = cv2.VideoCapture(str(ROOT / "assets/extracted_videos/sleep.mp4"))
    frames = []
    try:
        with mp.solutions.holistic.Holistic(model_complexity=1, refine_face_landmarks=False) as tracker:
            while True:
                ok, image = capture.read()
                if not ok:
                    break
                h, w = image.shape[:2]
                image = cv2.resize(image, (640, round(640 * h / w)))
                frames.append(landmarks(tracker.process(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))))
    finally:
        capture.release()
    if len(frames) != 97:
        raise ValueError(f"Expected 97 frames from the Phase 0 sleep.mp4, decoded {len(frames)}")
    return np.stack(frames)


def evaluate(path, resolver, clip_root, rows, labels, sleep):
    data = path.read_bytes()
    model = tflite.Model.GetRootAsModel(data, 0)
    for i in range(model.OperatorCodesLength()):
        code = model.OperatorCodes(i)
        if code.BuiltinCode() == tflite.BuiltinOperator.CUSTOM:
            raise ValueError(f"{path.name} declares a custom op: {code.CustomCode()!r}")
    print(path.name, sha256(data).hexdigest(), resolver.name, flush=True)
    cpu = Interpreter(model_content=data, num_threads=1, experimental_op_resolver_type=resolver)
    input_info, = cpu.get_input_details()
    output_info, = cpu.get_output_details()
    if (tuple(input_info["shape_signature"]) not in ((-1, 543, 3), (-1, -1, 3))
            or input_info["dtype"] != np.float32 or output_info["dtype"] != np.float32):
        raise ValueError("Incompatible landmark or output contract")
    frames = None

    def predict(clip):
        nonlocal frames
        if frames != len(clip):
            cpu.resize_tensor_input(input_info["index"], clip.shape, strict=True)
            cpu.allocate_tensors()
            frames = len(clip)
        cpu.set_tensor(input_info["index"], clip)
        start = perf_counter()
        cpu.invoke()
        ms = 1000 * (perf_counter() - start)
        scores = cpu.get_tensor(output_info["index"]).squeeze()
        if scores.shape != (250,) or not np.isfinite(scores).all():
            raise ValueError("Expected 250 finite class scores")
        return labels[str(scores.argmax())], ms

    sample = np.random.default_rng(42).random((30, 543, 3), dtype=np.float32)
    for _ in range(5):
        predict(sample)
    print("Synthetic T=30:", timing([predict(sample)[1] for _ in range(100)]))
    results = []
    for row in rows:
        predicted, ms = predict(load_clip(clip_root / row["path"]))
        results.append((row["path"], row["label"], predicted, ms))
    correct = sum(label == predicted for _, label, predicted, _ in results)
    print(f"Real clips: {correct}/{len(rows)}", timing([r[3] for r in results]))
    print("Sleep (97 frames):", predict(sleep))
    indices = np.rint(np.linspace(0, len(sleep) - 1, 30)).astype(int)
    print("Sleep (uniform 30):", predict(sleep[indices]))
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--clip-root", type=Path, required=True)
    parser.add_argument("--cpu", choices=("builtin", "default"), default="builtin")
    parser.add_argument("--output", type=Path, help="write per-clip results to a new CSV file")
    args = parser.parse_args()
    with (ROOT / "docs/reports/ISLR_PHASE0_CLIPS.csv").open(encoding="utf-8", newline="") as manifest:
        rows = list(csv.DictReader(manifest))
    labels = json.loads((ROOT / "assets/models/islr_labels_250.json").read_bytes())
    if len(rows) != 250 or {r["label"] for r in rows} != set(labels.values()):
        raise ValueError("Expected one clip for each of the original 250 labels")
    resolver = (OpResolverType.BUILTIN if args.cpu == "default"
                else OpResolverType.BUILTIN_WITHOUT_DEFAULT_DELEGATES)
    results = evaluate(args.model, resolver, args.clip_root, rows, labels, read_sleep())
    if args.output:
        with args.output.open("x", encoding="utf-8", newline="") as dest:
            writer = csv.writer(dest)
            writer.writerow(("path", "expected", "predicted", "invoke_ms"))
            writer.writerows(results)


if __name__ == "__main__":
    main()
