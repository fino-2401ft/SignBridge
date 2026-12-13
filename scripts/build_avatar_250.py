"""Build the offline avatar library from the ISLR rerun clips listed in the manifest."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = Path('D:/temp/islr-phase0-1a741829d4444595ad93b156052534aa')
OUTPUT = ROOT / 'assets/avatar/islr_avatar_250.json'


def resting_elbow(observed, rest):
    """Blend offsets to/from the moving rest target over eight missing frames."""
    result = rest.copy()
    valid = np.flatnonzero(np.isfinite(observed).all(axis=1))
    result[valid] = observed[valid]
    for left, right in zip(np.r_[-1, valid], np.r_[valid, len(rest)]):
        for i in range(left + 1, right):
            span = min(8, (right - left) / 2) if left >= 0 and right < len(rest) else 8
            for anchor in (left, right):
                if 0 <= anchor < len(rest):
                    t = max(0., 1 - abs(i - anchor) / span)
                    result[i] += t * t * (3 - 2 * t) * (observed[anchor] - rest[anchor])
    return result


def short_gaps(track):
    result = track.copy()
    for joint in range(track.shape[1]):
        points = result[:, joint]
        valid = np.flatnonzero(np.isfinite(points).all(axis=1))
        for left, right in zip(valid[:-1], valid[1:]):
            if 1 < right - left <= 4:
                for i in range(left + 1, right):
                    points[i] = points[left] + (points[right] - points[left]) * (i-left)/(right-left)
    return result


def smooth(track):
    out = track.copy()
    for i in range(1, len(out)):
        mask = np.isfinite(out[i]) & np.isfinite(out[i-1])
        out[i][mask] = .45 * out[i][mask] + .55 * out[i-1][mask]
    return out


def encode_clip(path):
    df = pd.read_parquet(path, columns=['frame', 'type', 'landmark_index', 'x', 'y'])
    times = np.sort(df.frame.unique())
    def track(kind, ids):
        rows = df[df.type == kind].set_index(['frame', 'landmark_index'])
        grid = pd.MultiIndex.from_product([times, ids])
        return short_gaps(rows.reindex(grid)[['x', 'y']].to_numpy(dtype=float).reshape(len(times), len(ids), 2))

    pose = track('pose', range(11, 17))
    delta = pose[:, 0] - pose[:, 1]
    scale = np.nanmedian(np.linalg.norm(delta, axis=1))
    if not np.isfinite(scale) or scale <= 1e-5:
        raise ValueError(f'Missing shoulder reference: {path}')
    center = (pose[:, 0] + pose[:, 1]) / 2
    for axis in range(2):
        good = np.isfinite(center[:, axis])
        center[:, axis] = np.interp(times, times[good], center[good, axis])
    def normalize(points):
        return (points - center[:, None]) / scale
    pose = normalize(pose)
    hands = [smooth(normalize(track(kind, range(21)))) for kind in ('left_hand', 'right_hand')]
    for side, hand in enumerate(hands):
        shoulder, elbow, wrist = side, side + 2, side + 4
        sign = 1 if np.nanmedian(pose[:, shoulder, 0]) > 0 else -1
        pose[:, shoulder] = np.where(np.isfinite(pose[:, shoulder]), pose[:, shoulder], [sign * .5, 0])
        palm = hand[:, 0]
        wrist_xy = np.where(np.isfinite(palm), palm, pose[:, wrist])
        rest = pose[:, shoulder] + [sign * .12, .62]
        guided = (pose[:, shoulder] + wrist_xy) / 2 + [sign * .22, .25]
        rest = np.where(np.isfinite(guided), .6 * rest + .4 * guided, rest)
        pose[:, elbow] = resting_elbow(pose[:, elbow], rest)
        pose[:, wrist] = np.where(np.isfinite(wrist_xy), wrist_xy, pose[:, elbow] + [-sign * .12, .48])
    pose = smooth(pose)

    face = track('face', [33, 263, 105, 334, 13, 14])
    eye_axis = face[:, 1] - face[:, 0]
    eye_width = np.maximum(np.linalg.norm(eye_axis, axis=1), 1e-4)
    brow = (face[:, :2, 1] - face[:, 2:4, 1]).mean(axis=1) / eye_width
    mouth = np.linalg.norm(face[:, 4] - face[:, 5], axis=1) / eye_width
    tilt = eye_axis[:, 1] / eye_width
    cues = np.nan_to_num(np.stack([brow * 2, mouth * 4, .5 + tilt], axis=1), nan=.0)
    cues[:, 2] = np.where(np.isfinite(tilt), cues[:, 2], .5)
    cues = smooth(np.clip(cues, 0, 1))
    def pack(points):
        if not np.isfinite(points).all():
            return None
        return np.rint(np.clip((points + 1.5) / 3, 0, 1) * 999).astype(int).ravel().tolist()
    frames = []
    for i in np.rint(np.linspace(0, len(times) - 1, 18)).astype(int):
        frames.append([pack(pose[i]), pack(hands[0][i]), pack(hands[1][i]),
                       np.rint(cues[i] * 999).astype(int).tolist()])
    return {'durationMs': int(np.clip((times[-1] - times[0] + 1) * 1000 / 30, 550, 3500)),
            'keyframes': frames}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-root', type=Path, default=DEFAULT_DATA)
    args = parser.parse_args()
    labels = set(json.loads((ROOT / 'assets/models/islr_labels_250.json').read_text()).values())
    with (ROOT / 'docs/reports/ISLR_PHASE0_CLIPS.csv').open() as source:
        rows = list(csv.DictReader(source))
    if len(rows) != 250 or {r['label'] for r in rows} != labels:
        raise ValueError('Manifest and ISLR label set differ')
    signs = {r['label']: encode_clip(args.data_root / r['path']) for r in rows}
    payload = json.dumps({'version': 1, 'signs': signs}, allow_nan=False, separators=(',', ':')).encode()
    if len(payload) > 1_600_000:
        raise ValueError(f'Motion library exceeds budget: {len(payload)}')
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    OUTPUT.write_bytes(payload)
    print(f'{len(signs)} signs, {len(payload)} bytes')


if __name__ == '__main__':
    main()
