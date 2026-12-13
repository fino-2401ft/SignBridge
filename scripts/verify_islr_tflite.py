"""Phase 0 CPU benchmark, paired face ablation and live ASL webcam trials."""

import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
from time import perf_counter

import numpy as np
import tflite
from ai_edge_litert.interpreter import Interpreter, OpResolverType


GROUPS = (("face", 468), ("left_hand", 21), ("pose", 33), ("right_hand", 21))
WORDS = ("hello", "yes", "no", "please", "drink", "sleep", "home", "red", "blue", "green")
# Three constant GATHER index tensors in the pinned Dense checkpoint, divided by 3.
DENSE_SHA256 = "7aca66b1293ba7f946cbe2bc12911cb4c6e765a7808b0c7b7a0ffdb8df4e324d"
DENSE_FACE_XY = (0, 11, 12, 13, 14, 15, 16, 17, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88,
                 91, 95, 146, 178, 181, 185, 191, 267, 269, 270, 291, 308, 310, 311, 312, 314,
                 317, 318, 321, 324, 375, 402, 405, 409, 415)


def landmarks(results):
    frame = np.full((543, 3), np.nan, dtype=np.float32)
    offset = 0
    for name, count in GROUPS:
        group = getattr(results, name + "_landmarks")
        if group is not None:
            frame[offset:offset + count] = [(p.x, p.y, p.z) for p in group.landmark[:count]]
        offset += count
    return frame


def has_hand(frame):
    return any(np.isfinite(hand).all() for hand in (frame[468:489], frame[522:543]))


class Runner:
    def __init__(self, path):
        data = path.read_bytes()
        model = tflite.Model.GetRootAsModel(data, 0)
        codes = [model.OperatorCodes(i) for i in range(model.OperatorCodesLength())]
        custom = [c.CustomCode() for c in codes if c.BuiltinCode() == tflite.BuiltinOperator.CUSTOM]
        if custom:
            raise ValueError(f"Model declares custom/Flex ops: {custom}")
        self.digest = sha256(data).hexdigest()
        print(f"sha256={self.digest} subgraphs={model.SubgraphsLength()} "
              f"builtin_opcodes={len(codes)} custom_ops=0 threads=1 delegates=off")
        self.cpu = Interpreter(model_content=data, num_threads=1,
                               experimental_op_resolver_type=OpResolverType.BUILTIN_WITHOUT_DEFAULT_DELEGATES)
        input_info, = self.cpu.get_input_details()
        output_info, = self.cpu.get_output_details()
        for name, info in (("input", input_info), ("output", output_info)):
            print(name, {k: info[k] for k in ("name", "index", "shape", "shape_signature", "dtype")})
        if (input_info["dtype"] != np.float32 or tuple(input_info["shape_signature"]) != (-1, 543, 3)
                or output_info["dtype"] != np.float32 or tuple(output_info["shape"]) != (250,)):
            raise ValueError("Expected float32 [T,543,3] -> float32 [250]")
        self.input = input_info["index"]
        self.output = output_info["index"]
        self.frames = None

    def predict(self, clip):
        if clip.ndim != 3 or clip.shape[1:] != (543, 3) or len(clip) == 0 or clip.dtype != np.float32:
            raise ValueError("Expected a nonempty float32 landmark sequence")
        if len(clip) != self.frames:
            self.cpu.resize_tensor_input(self.input, clip.shape, strict=True)
            self.cpu.allocate_tensors()
            self.frames = len(clip)
        self.cpu.set_tensor(self.input, clip)
        start = perf_counter()
        self.cpu.invoke()
        ms = (perf_counter() - start) * 1000
        scores = self.cpu.get_tensor(self.output)
        if not np.isfinite(scores).all() or scores.min() < 0 or not np.isclose(scores.sum(), 1, atol=1e-4):
            raise ValueError("Model returned invalid class probabilities")
        return scores, ms


def top3(scores, labels):
    return " ".join(f"{labels[i]}={scores[i]:.3f}" for i in np.argsort(-scores)[:3])


def timing(times):
    return (f"p50_ms={np.median(times):.2f} p95_ms={np.percentile(times, 95):.2f} "
            f"max_ms={max(times):.2f} at_or_above_50ms={np.count_nonzero(np.asarray(times) >= 50)}")


def load_clip(path):
    if path.suffix == ".npy":
        return np.load(path, allow_pickle=False)
    import pyarrow.parquet as pq

    # Official files store 543 consecutive rows per frame. Reject reordered data.
    table = pq.read_table(path)
    frames = table["frame"].to_numpy()
    ids = table["row_id"].to_pylist()
    suffixes = [f"-{name}-{i}" for name, count in GROUPS for i in range(count)]
    if len(frames) == 0 or len(frames) % 543:
        raise ValueError(f"Invalid landmark count: {path}")
    frame_ids = frames[::543]
    if not np.all(np.diff(frame_ids) > 0) or any(
        ids[j * 543 + i] != f"{f}{suffix}" for j, f in enumerate(frame_ids) for i, suffix in enumerate(suffixes)
    ):
        raise ValueError(f"Unexpected landmark order: {path}")
    return np.column_stack([table[k].to_numpy() for k in "xyz"]).astype(np.float32).reshape(-1, 543, 3)


def ablate(runner, labels, manifest, root):
    correct = np.zeros(3, dtype=int)
    flips = np.zeros(2, dtype=int)
    deltas = np.zeros(2)
    times = []
    measured = 0
    sparse_delta = zero_nan_delta = 0.0
    with manifest.open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            label = row["label"]
            expected = labels.index(label)
            clip = load_clip(root / row["path"])
            full, ms = runner.predict(clip)
            times.append(ms)
            measured += 1
            correct[0] += full.argmax() == expected
            result = [labels[full.argmax()]]
            for i, fill in enumerate((0.0, np.nan)):
                masked = clip.copy()
                masked[:, :468] = fill
                scores, _ = runner.predict(masked)
                correct[i + 1] += scores.argmax() == expected
                flips[i] += scores.argmax() != full.argmax()
                deltas[i] = max(deltas[i], np.max(np.abs(full - scores)))
                result.append(labels[scores.argmax()])
                if i == 0:
                    zeros = scores
                else:
                    zero_nan_delta = max(zero_nan_delta, np.max(np.abs(zeros - scores)))
            if runner.digest == DENSE_SHA256:
                masked = clip.copy()
                masked[:, :468] = np.nan
                masked[:, DENSE_FACE_XY, :2] = clip[:, DENSE_FACE_XY, :2]
                sparse, _ = runner.predict(masked)
                sparse_delta = max(sparse_delta, np.max(np.abs(full - sparse)))
            print(f"{row['path']} expected={label} full/zero/nan={result}")
    if measured == 0:
        raise ValueError("Empty clip manifest")
    print(f"clips={measured} correct_full_zero_nan={correct.tolist()} "
          f"changed_top1_zero_nan={flips.tolist()} max_score_delta={deltas.tolist()} {timing(times)}")
    print(f"max_delta_zero_vs_nan={zero_nan_delta}")
    if runner.digest == DENSE_SHA256:
        print(f"max_delta_full_vs_44_face_xy={sparse_delta}")


class SignDemo:
    """Loop the local WLASL example on a separate panel at its encoded frame rate."""

    def __init__(self):
        self.word = None
        self.frames = []

    def panel(self, word):
        import cv2

        if self.word != word:
            path = Path(__file__).resolve().parents[1] / "assets/extracted_videos" / f"{word}.mp4"
            capture = cv2.VideoCapture(str(path))
            self.frames.clear()
            try:
                self.fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
                while True:
                    ok, frame = capture.read()
                    if not ok:
                        break
                    h, w = frame.shape[:2]
                    scale = min(360 / w, 270 / h)
                    self.frames.append(cv2.resize(frame, (round(w * scale), round(h * scale))))
            finally:
                capture.release()
            if not self.frames:
                raise ValueError(f"Cannot read reference video: {path}")
            self.word = word
            self.start = perf_counter()
        image = self.frames[int((perf_counter() - self.start) * self.fps) % len(self.frames)]
        panel = np.zeros((325, 360, 3), np.uint8)
        h, w = image.shape[:2]
        x = (360 - w) // 2
        panel[38:38+h, x:x+w] = image
        cv2.putText(panel, f"ASL example: {word}", (8, 26), cv2.FONT_HERSHEY_SIMPLEX, .7, (255, 255, 255), 2)
        return panel


def browse_examples(word):
    import cv2

    title = "SignBridge - ASL examples"
    demo = SignDemo()
    i = WORDS.index(word)
    try:
        while True:
            panel = demo.panel(WORDS[i])
            cv2.putText(panel, "P: previous   N: next   Q: close", (8, 319),
                        cv2.FONT_HERSHEY_SIMPLEX, .53, (255, 255, 255), 1)
            cv2.imshow(title, panel)
            key = cv2.waitKey(20) & 255
            if key in (27, ord("q")) or cv2.getWindowProperty(title, cv2.WND_PROP_VISIBLE) < 1:
                break
            if key in (ord("p"), ord("n")):
                i = (i + (1 if key == ord("n") else -1)) % len(WORDS)
    finally:
        cv2.destroyAllWindows()


def webcam(runner, labels, guided, seconds, device):
    import cv2
    import mediapipe as mp

    camera = cv2.VideoCapture(device)
    title = "SignBridge - Phase 0"
    demo = SignDemo()
    try:
        if not camera.isOpened():
            raise RuntimeError(f"Camera {device} unavailable")
        camera.set(cv2.CAP_PROP_FPS, 30)
        requested_fps = camera.get(cv2.CAP_PROP_FPS)
        with mp.solutions.holistic.Holistic(model_complexity=1, refine_face_landmarks=False) as tracker:
            start = perf_counter()
            frames = no_hand = emitted = correct = trial = idle_frames = idle_false = idle_without_hand = 0
            recording = False
            ready_at = None
            buffer = []
            last = ""
            while guided or perf_counter() - start < seconds:
                ok, image = camera.read()
                if not ok:
                    raise RuntimeError("Webcam frame read failed")
                frames += 1
                frame = landmarks(tracker.process(cv2.cvtColor(image, cv2.COLOR_BGR2RGB)))
                hand = has_hand(frame)
                no_hand += int(not hand)
                idle_test = guided and trial == len(WORDS)
                if ready_at is not None and perf_counter() >= ready_at:
                    recording = True
                    ready_at = None
                if guided:
                    word = "HANDS OUT" if idle_test else WORDS[trial]
                    prompt = f"{word} - " + ("recording" if recording else "press SPACE to start")
                    if ready_at is not None:
                        prompt = f"{word} - get ready: {max(1, int(np.ceil(ready_at - perf_counter())))}"
                else:
                    prompt = "Live - Q to finish"
                # A missing hand immediately clears stale predictions in the live stream.
                if not hand:
                    if not guided or idle_test:
                        buffer.clear()
                    last = ""
                signed_trial = guided and recording and not idle_test
                active = signed_trial or (hand and (not guided or recording))
                if active:
                    buffer.append(frame)
                if len(buffer) == 30:
                    predicted = None
                    if hand:
                        scores, ms = runner.predict(np.stack(buffer))
                        prefix = f"Last [{word}]: " if signed_trial else ""
                        last = f"{prefix}{top3(scores, labels)} ({ms:.1f} ms)"
                        print(last, flush=True)
                        predicted = labels[scores.argmax()]
                        emitted += 1
                    buffer.clear()
                    if signed_trial:
                        correct += int(predicted == word)
                        print(f"trial={trial + 1} expected={word} top1={predicted}", flush=True)
                        trial += 1
                        recording = False
                    elif idle_test:
                        idle_false += 1
                if idle_test and recording:
                    idle_frames += 1
                    idle_without_hand += int(not hand)
                    if idle_frames == 90:
                        break
                # Mirror only the preview. Inference saw the original camera coordinates.
                view = cv2.flip(image, 1)
                for y, line in ((30, prompt), (60, f"Hands: {int(hand)}   frames: {len(buffer)}/30"), (90, last)):
                    cv2.putText(view, line, (8, y), cv2.FONT_HERSHEY_SIMPLEX, .61, (0, 255, 90), 2)
                if guided and not idle_test:
                    panel = demo.panel(word)
                    height = max(view.shape[0], panel.shape[0])
                    preview = np.zeros((height, view.shape[1] + panel.shape[1], 3), np.uint8)
                    preview[:view.shape[0], :view.shape[1]] = view
                    preview[:panel.shape[0], view.shape[1]:] = panel
                    view = preview
                cv2.imshow(title, view)
                key = cv2.waitKey(1) & 255
                if key in (27, ord("q")) or cv2.getWindowProperty(title, cv2.WND_PROP_VISIBLE) < 1:
                    break
                if guided and key == 32 and not recording and ready_at is None:
                    ready_at = perf_counter() + 2
                    last = ""
                    buffer.clear()
            print(f"frames={frames} camera_fps={requested_fps:g} processed_fps={frames/(perf_counter()-start):.2f} "
                  f"no_hand_frames={no_hand} predictions={emitted}")
            if guided:
                print(f"webcam_top1={correct}/{trial} required=10/10 idle_frames={idle_frames}/90 "
                      f"idle_no_hand_frames={idle_without_hand} idle_false_predictions={idle_false}")
                return correct == trial == 10 and idle_frames == 90 and idle_false == 0
            return True
    finally:
        camera.release()
        cv2.destroyAllWindows()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=Path("assets/models/islr_model.tflite"))
    parser.add_argument("--labels", type=Path, default=Path("assets/models/islr_labels_250.json"))
    parser.add_argument("--clips", type=Path, help="CSV with path,label for .parquet or float32 .npy clips")
    parser.add_argument("--clip-root", type=Path, help="base directory for manifest paths (default: CSV directory)")
    parser.add_argument("--webcam", action="store_true", help="show webcam preview and log 30-frame predictions")
    parser.add_argument("--guided", action="store_true", help="score ten prompted webcam trials and a hands-out interval")
    parser.add_argument("--demo", choices=WORDS, help="browse looping examples starting with this sign")
    parser.add_argument("--seconds", type=int, default=15, help="duration of unguided webcam run")
    parser.add_argument("--device", type=int, default=0)
    args = parser.parse_args()
    if args.demo:
        browse_examples(args.demo)
        return 0
    mapping = json.loads(args.labels.read_text(encoding="utf-8"))
    labels = [mapping[str(i)] for i in range(250)]
    if len(mapping) != 250 or len(set(labels)) != 250 or not all(isinstance(s, str) and s for s in labels):
        raise ValueError("Expected a bijection from 0..249 to 250 sign names")
    runner = Runner(args.model)
    sample = np.random.default_rng(42).random((30, 543, 3), dtype=np.float32)
    for _ in range(5):
        runner.predict(sample)
    times = [runner.predict(sample)[1] for _ in range(100)]
    print(f"synthetic T=30 warmup=5 runs=100 {timing(times)}")
    if args.clips:
        ablate(runner, labels, args.clips, args.clip_root or args.clips.parent)
    if args.webcam or args.guided:
        if not webcam(runner, labels, args.guided, args.seconds, args.device):
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
