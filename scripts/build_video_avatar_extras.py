"""Build offline avatar motion clips from local .mp4 videos not in the ISLR-250 catalog."""
import argparse
import json
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VIDEOS = ROOT / 'assets/extracted_videos'
OUTPUT = ROOT / 'assets/avatar/video_avatar_extras.json'
ISLR_LABELS_PATH = ROOT / 'assets/models/islr_labels_250.json'

POSE_INDICES = (11, 12, 13, 14, 15, 16)
FACE_INDICES = (33, 263, 105, 334, 13, 14)


def resting_elbow(observed: np.ndarray, rest: np.ndarray) -> np.ndarray:
    """Blend offsets to/from the moving rest target over eight missing frames."""
    result = rest.copy()
    valid = np.flatnonzero(np.isfinite(observed).all(axis=1))
    result[valid] = observed[valid]
    for left, right in zip(np.r_[-1, valid], np.r_[valid, len(rest)]):
        for i in range(left + 1, right):
            span = min(8, (right - left) / 2) if left >= 0 and right < len(rest) else 8
            for anchor in (left, right):
                if 0 <= anchor < len(rest):
                    t = max(0.0, 1.0 - abs(i - anchor) / span)
                    result[i] += t * t * (3.0 - 2.0 * t) * (observed[anchor] - rest[anchor])
    return result


def short_gaps(track: np.ndarray) -> np.ndarray:
    result = track.copy()
    for joint in range(track.shape[1]):
        points = result[:, joint]
        valid = np.flatnonzero(np.isfinite(points).all(axis=1))
        for left, right in zip(valid[:-1], valid[1:]):
            if 1 < right - left <= 4:
                for i in range(left + 1, right):
                    points[i] = points[left] + (points[right] - points[left]) * (i - left) / (right - left)
    return result


def smooth(track: np.ndarray) -> np.ndarray:
    out = track.copy()
    for i in range(1, len(out)):
        mask = np.isfinite(out[i]) & np.isfinite(out[i - 1])
        out[i][mask] = 0.45 * out[i][mask] + 0.55 * out[i - 1][mask]
    return out


def extract_landmark_array(lm_list, indices, aspect: float) -> np.ndarray:
    arr = np.full((len(indices), 2), np.nan, dtype=float)
    if lm_list is None:
        return arr
    lms = lm_list.landmark
    for out_i, idx in enumerate(indices):
        if idx < len(lms):
            lm = lms[idx]
            arr[out_i, 0] = lm.x
            arr[out_i, 1] = lm.y * aspect
    return arr


def encode_video(path: Path, holistic) -> dict:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise RuntimeError(f'Unable to open video: {path}')

    fps = cap.get(cv2.CAP_PROP_FPS)
    if not np.isfinite(fps) or fps <= 1.0:
        fps = 30.0

    pose_frames = []
    left_frames = []
    right_frames = []
    face_frames = []

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        aspect = float(h) / float(max(1, w))
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        res = holistic.process(rgb)

        pose_frames.append(extract_landmark_array(res.pose_landmarks, POSE_INDICES, aspect))
        left_frames.append(extract_landmark_array(res.left_hand_landmarks, range(21), aspect))
        right_frames.append(extract_landmark_array(res.right_hand_landmarks, range(21), aspect))
        face_frames.append(extract_landmark_array(res.face_landmarks, FACE_INDICES, aspect))

    cap.release()

    if not pose_frames:
        raise ValueError(f'Empty video: {path}')

    n_frames = len(pose_frames)
    times = np.arange(n_frames, dtype=float)

    pose = short_gaps(np.stack(pose_frames, axis=0))
    left_raw = short_gaps(np.stack(left_frames, axis=0))
    right_raw = short_gaps(np.stack(right_frames, axis=0))
    face = short_gaps(np.stack(face_frames, axis=0))

    delta = pose[:, 0] - pose[:, 1]
    norms = np.linalg.norm(delta, axis=1)
    valid_norms = norms[np.isfinite(norms) & (norms > 1e-4)]
    scale = float(np.nanmedian(valid_norms)) if len(valid_norms) > 0 else 0.34
    if not np.isfinite(scale) or scale <= 1e-4:
        scale = 0.34

    center = (pose[:, 0] + pose[:, 1]) / 2.0
    for axis in range(2):
        good = np.isfinite(center[:, axis])
        if good.any():
            center[:, axis] = np.interp(times, times[good], center[good, axis])
        else:
            center[:, axis] = 0.5 if axis == 0 else 0.45

    def normalize(points: np.ndarray) -> np.ndarray:
        return (points - center[:, None]) / scale

    pose = normalize(pose)
    hands = [smooth(normalize(left_raw)), smooth(normalize(right_raw))]

    for side, hand in enumerate(hands):
        shoulder, elbow, wrist = side, side + 2, side + 4
        valid_sh_x = pose[:, shoulder, 0][np.isfinite(pose[:, shoulder, 0])]
        default_sign = 1 if side == 0 else -1
        sign = 1 if (len(valid_sh_x) > 0 and np.nanmedian(valid_sh_x) > 0) else (-1 if len(valid_sh_x) > 0 else default_sign)
        pose[:, shoulder] = np.where(np.isfinite(pose[:, shoulder]), pose[:, shoulder], [sign * 0.5, 0.0])

        palm = hand[:, 0]
        wrist_xy = np.where(np.isfinite(palm), palm, pose[:, wrist])
        rest = pose[:, shoulder] + [sign * 0.12, 0.62]
        guided = (pose[:, shoulder] + wrist_xy) / 2.0 + [sign * 0.22, 0.25]
        rest = np.where(np.isfinite(guided), 0.6 * rest + 0.4 * guided, rest)
        pose[:, elbow] = resting_elbow(pose[:, elbow], rest)
        pose[:, wrist] = np.where(np.isfinite(wrist_xy), wrist_xy, pose[:, elbow] + [-sign * 0.12, 0.48])

    # Smooth only shoulders and elbows; keep pose wrists locked to hand[0] when hand is present.
    pose_smoothed = smooth(pose)
    for side, hand in enumerate(hands):
        wrist_idx = side + 4
        palm = hand[:, 0]
        pose_smoothed[:, wrist_idx] = np.where(np.isfinite(palm), palm, pose_smoothed[:, wrist_idx])
    pose = pose_smoothed

    # Default any remaining NaNs on shoulders/elbows/wrists safely.
    for side in range(2):
        sign = 1 if side == 0 else -1
        sh_idx, el_idx, wr_idx = side, side + 2, side + 4
        pose[:, sh_idx] = np.where(np.isfinite(pose[:, sh_idx]), pose[:, sh_idx], [sign * 0.5, 0.0])
        pose[:, el_idx] = np.where(np.isfinite(pose[:, el_idx]), pose[:, el_idx], [sign * 0.6, 0.62])
        pose[:, wr_idx] = np.where(np.isfinite(pose[:, wr_idx]), pose[:, wr_idx], [sign * 0.45, 1.0])

    eye_axis = face[:, 1] - face[:, 0]
    eye_width = np.maximum(np.linalg.norm(eye_axis, axis=1), 1e-4)
    brow = (face[:, :2, 1] - face[:, 2:4, 1]).mean(axis=1) / eye_width
    mouth = np.linalg.norm(face[:, 4] - face[:, 5], axis=1) / eye_width
    tilt = eye_axis[:, 1] / eye_width
    cues = np.nan_to_num(np.stack([brow * 2.0, mouth * 4.0, 0.5 + tilt], axis=1), nan=0.0)
    cues[:, 2] = np.where(np.isfinite(tilt), cues[:, 2], 0.5)
    cues[:, 0] = np.where(np.isfinite(brow), cues[:, 0], 0.35)
    cues[:, 1] = np.where(np.isfinite(mouth), cues[:, 1], 0.06)
    cues = smooth(np.clip(cues, 0.0, 1.0))

    def pack(points: np.ndarray):
        if not np.isfinite(points).all():
            return None
        return np.rint(np.clip((points + 1.5) / 3.0, 0.0, 1.0) * 999).astype(int).ravel().tolist()

    sample_indices = np.rint(np.linspace(0, n_frames - 1, 18)).astype(int)
    frames = []
    for i in sample_indices:
        frames.append([
            pack(pose[i]),
            pack(hands[0][i]),
            pack(hands[1][i]),
            np.rint(cues[i] * 999).astype(int).tolist(),
        ])

    duration_ms = int(np.clip((n_frames / fps) * 1000.0, 650, 3500))
    return {'durationMs': duration_ms, 'keyframes': frames}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--videos-dir', type=Path, default=DEFAULT_VIDEOS)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()

    islr_labels = set(json.loads(ISLR_LABELS_PATH.read_text(encoding='utf-8')).values())
    mp4_files = sorted(args.videos_dir.glob('*.mp4'))
    extra_videos = [p for p in mp4_files if p.stem not in islr_labels]

    signs = {}
    with mp.solutions.holistic.Holistic(
        static_image_mode=False,
        model_complexity=1,
        min_detection_confidence=0.45,
        min_tracking_confidence=0.45,
    ) as holistic:
        for vid in extra_videos:
            clip = encode_video(vid, holistic)
            signs[vid.stem] = clip
            l_frames = sum(1 for kf in clip['keyframes'] if kf[1] is not None)
            r_frames = sum(1 for kf in clip['keyframes'] if kf[2] is not None)
            print(f'{vid.stem}: {clip["durationMs"]}ms, L={l_frames}/18, R={r_frames}/18')

    payload = json.dumps({'version': 1, 'signs': signs}, allow_nan=False, separators=(',', ':')).encode('utf-8')
    if len(payload) > 400_000:
        raise ValueError(f'Extra avatar library exceeds 400 KB budget: {len(payload)} bytes')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(payload)
    print(f'Wrote {len(signs)} extra signs, {len(payload)} bytes -> {args.output}')


if __name__ == '__main__':
    main()

