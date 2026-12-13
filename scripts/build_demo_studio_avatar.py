"""Build 36-keyframe studio Sign Avatars from curated local .mp4 videos."""
import argparse
import json
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

from build_video_avatar_extras import (
    FACE_INDICES,
    POSE_INDICES,
    extract_landmark_array,
    resting_elbow,
    short_gaps,
    smooth,
)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VIDEOS = ROOT / 'assets/extracted_videos'
OUTPUT = ROOT / 'assets/avatar/demo_studio_avatar.json'

DEMO_STUDIO_WORDS = (
    'hello',
    'please',
    'thankyou',
    'yes',
    'no',
    'drink',
    'water',
    'sleep',
    'home',
    'like',
    'red',
    'blue',
    'green',
    'morning',
    'wait',
    'give',
    'hot',
    'go',
    'food',
    'hungry',
    'tomorrow',
    'night',
    'bye',
)


def encode_studio_video(path: Path, holistic, keyframe_count: int = 36) -> dict:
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

    # Trim dead resting frames before the hands enter and after they leave
    # so 100% of the 36 keyframes showcase the active sign cleanly.
    hand_present = (
        np.isfinite(left_raw[:, 0]).all(axis=1)
        | np.isfinite(right_raw[:, 0]).all(axis=1)
    )
    active_idx = np.flatnonzero(hand_present)
    if len(active_idx) >= 6:
        lo = max(0, int(active_idx[0]) - 1)
        hi = min(n_frames, int(active_idx[-1]) + 2)
        pose = pose[lo:hi]
        left_raw = left_raw[lo:hi]
        right_raw = right_raw[lo:hi]
        face = face[lo:hi]
        n_frames = len(pose)
        times = np.arange(n_frames, dtype=float)

    def bridge_occlusions(track: np.ndarray, max_gap: int = 14) -> np.ndarray:
        """Bridge longer hand occlusions (e.g. elbow-tuck in MORNING) when active."""
        out = track.copy()
        wrist_valid = np.flatnonzero(np.isfinite(out[:, 0]).all(axis=1))
        if len(wrist_valid) < 6:
            return out
        for joint_i in range(out.shape[1]):
            pts = out[:, joint_i]
            valid = np.flatnonzero(np.isfinite(pts).all(axis=1))
            if not len(valid):
                continue
            for left_i, right_i in zip(valid[:-1], valid[1:]):
                if 1 < right_i - left_i <= max_gap:
                    for idx in range(left_i + 1, right_i):
                        alpha = (idx - left_i) / (right_i - left_i)
                        pts[idx] = pts[left_i] + (pts[right_i] - pts[left_i]) * alpha
            # Hold hand smoothly for up to 3 frames at trimmed clip boundaries
            if valid[0] > 0 and valid[0] <= 3:
                out[: valid[0], joint_i] = pts[valid[0]]
            if valid[-1] < len(out) - 1 and (len(out) - 1 - valid[-1]) <= 3:
                out[valid[-1] + 1 :, joint_i] = pts[valid[-1]]
        return out

    left_raw = bridge_occlusions(left_raw)
    right_raw = bridge_occlusions(right_raw)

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
        sign = (
            1
            if (len(valid_sh_x) > 0 and np.nanmedian(valid_sh_x) > 0)
            else (-1 if len(valid_sh_x) > 0 else default_sign)
        )
        pose[:, shoulder] = np.where(
            np.isfinite(pose[:, shoulder]), pose[:, shoulder], [sign * 0.5, 0.0]
        )

        palm = hand[:, 0]
        wrist_xy = np.where(np.isfinite(palm), palm, pose[:, wrist])
        rest = pose[:, shoulder] + [sign * 0.12, 0.62]
        guided = (pose[:, shoulder] + wrist_xy) / 2.0 + [sign * 0.22, 0.25]
        rest = np.where(np.isfinite(guided), 0.6 * rest + 0.4 * guided, rest)
        pose[:, elbow] = resting_elbow(pose[:, elbow], rest)
        pose[:, wrist] = np.where(
            np.isfinite(wrist_xy), wrist_xy, pose[:, elbow] + [-sign * 0.12, 0.48]
        )

    pose_smoothed = smooth(pose)
    for side, hand in enumerate(hands):
        wrist_idx = side + 4
        palm = hand[:, 0]
        pose_smoothed[:, wrist_idx] = np.where(
            np.isfinite(palm), palm, pose_smoothed[:, wrist_idx]
        )
    pose = pose_smoothed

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

    sample_indices = np.rint(np.linspace(0, n_frames - 1, keyframe_count)).astype(int)
    frames = []
    for i in sample_indices:
        frames.append([
            pack(pose[i]),
            pack(hands[0][i]),
            pack(hands[1][i]),
            np.rint(cues[i] * 999).astype(int).tolist(),
        ])

    duration_ms = int(np.clip((n_frames / fps) * 1000.0 * 1.2, 1650, 3200))
    return {'durationMs': duration_ms, 'keyframes': frames}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--videos-dir', type=Path, default=DEFAULT_VIDEOS)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()

    signs = {}
    with mp.solutions.holistic.Holistic(
        static_image_mode=False,
        model_complexity=1,
        min_detection_confidence=0.45,
        min_tracking_confidence=0.45,
    ) as holistic:
        for word in DEMO_STUDIO_WORDS:
            vid = args.videos_dir / f'{word}.mp4'
            if not vid.exists():
                raise FileNotFoundError(f'Missing required studio demo video: {vid}')
            clip = encode_studio_video(vid, holistic, keyframe_count=36)
            signs[word] = clip
            l_frames = sum(1 for kf in clip['keyframes'] if kf[1] is not None)
            r_frames = sum(1 for kf in clip['keyframes'] if kf[2] is not None)
            print(f'{word}: {clip["durationMs"]}ms, 36kf, L={l_frames}/36, R={r_frames}/36')

    payload = json.dumps({'version': 1, 'signs': signs}, allow_nan=False, separators=(',', ':')).encode('utf-8')
    if len(payload) > 450_000:
        raise ValueError(f'Demo studio avatar library exceeds 450 KB budget: {len(payload)} bytes')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(payload)
    print(f'Wrote {len(signs)} studio signs, {len(payload)} bytes -> {args.output}')


if __name__ == '__main__':
    main()

