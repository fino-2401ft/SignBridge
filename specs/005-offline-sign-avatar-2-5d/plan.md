# Implementation Plan: Offline 3-Tier Stylized 2.5D Sign Avatar Engine

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Implement a compact, zero-CDN, offline 2.5D ASL signing avatar inside an isolated `react-native-webview` Canvas (`avatarCanvasHtml.ts`, `SignAvatarPlayer.tsx`), backed by a 3-tier keyframe catalog (`islr_avatar_250.json`, `video_avatar_extras.json`, `demo_studio_avatar.json`) extracted via MediaPipe Python builders and verified by `scripts/test_avatar_motion.py`.

## Technical Context

- **Language/Version**: TypeScript `5.9`, Inline ES6 HTML5 2D Canvas JS, Python `3.11` (`pyarrow`, `pandas`, `numpy`, MediaPipe)
- **Primary Dependencies**: `react-native-webview@13.15.0` (already installed; Zero-Native-Breakage)
- **Storage**: Three bundled JSON libraries in `assets/avatar/` (`~1.24 MB` combined)
- **Testing**: `python -m unittest scripts/test_avatar_motion.py` (`2/2`), `node scripts/test-live-bridge.cjs`, `npx tsc --noEmit`
- **Constraints**: Strictly 2D Canvas stylized 2.5D renderer (`default-src 'none'`); no external Three.js/WebGL CDN or heavy native 3D game engine packages

## Constitution Check

- **Principle I (Offline-First Edge AI)**: PASS — Entire renderer HTML + JSON motion libraries bundle cleanly offline inside the APK/JS bundle.
- **Principle IV (Stylized 2.5D CSP-Offline Avatar)**: PASS — Strictly enforces `default-src 'none'` and blocks external URL navigation in `SignAvatarPlayer.tsx`.
- **Principle VI (Automated Verification Gate)**: PASS — Verified by `scripts/test_avatar_motion.py` and `scripts/test-live-bridge.cjs`.

## Project Structure

### Documentation (this feature)

```text
specs/005-offline-sign-avatar-2-5d/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
├── contracts/
│   └── avatar-canvas-protocol.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
assets/avatar/
├── islr_avatar_250.json               # 250 ISLR signs x 18 keyframes (941,174 bytes)
├── video_avatar_extras.json           # 39 non-ISLR local video signs x 18 keyframes (133,990 bytes)
└── demo_studio_avatar.json            # 23 trimmed demo studio signs x 36 keyframes (220,449 bytes)

scripts/
├── build_avatar_250.py                # Extracts 250 ISLR clips with resting_elbow smoothing
├── build_video_avatar_extras.py       # Extracts isotropic landmarks from non-ISLR videos
├── build_demo_studio_avatar.py        # Trims idle frames & bridges <=14-frame gaps to 36 keyframes
└── test_avatar_motion.py              # Unittest verifying resting_elbow fallback

src/
├── data/
│   └── avatarMotionCatalog.ts         # Merges 3 JSON tiers & exposes getAvatarSignMotion / buildAvatarSequence
└── components/avatar/
    ├── avatarCanvasHtml.ts            # Self-contained offline HTML5 Canvas renderer + Catmull-Rom engine
    └── SignAvatarPlayer.tsx           # Sandboxed WebView bridge (RN <-> window.avatar)
```
