# Tasks: Offline 3-Tier Stylized 2.5D Sign Avatar Engine

**Feature**: `005-offline-sign-avatar-2-5d` | **Status**: All tasks verified complete against current `src/`, `assets/`, and `scripts/`.

## Phase 1: Python Motion Extraction & Occlusion Smoothing

- [x] T001 Implement `scripts/build_avatar_250.py` (`resting_elbow` easing fallback) and generate `assets/avatar/islr_avatar_250.json` (`250` signs × `18` keyframes, `941,174` bytes).
- [x] T002 Implement `scripts/build_video_avatar_extras.py` and generate `assets/avatar/video_avatar_extras.json` (`39` signs × `18` keyframes, `133,990` bytes).
- [x] T003 Implement `scripts/build_demo_studio_avatar.py` (idle trimming + occlusion bridging) and generate `assets/avatar/demo_studio_avatar.json` (`23` signs × `36` keyframes, `220,449` bytes).
- [x] T004 Pass `2 / 2` unit tests in `scripts/test_avatar_motion.py` validating prolonged elbow occlusion recovery.

## Phase 2: 3-Tier Catalog & Sandboxed 2.5D Canvas Engine

- [x] T005 Implement `src/data/avatarMotionCatalog.ts` merging all 3 JSON tiers with bare alphabet mapping (`A..W`), `hasAvatarSign`, `hasStudioAvatarSign`, and `buildAvatarSequence`.
- [x] T006 Implement `src/components/avatar/avatarCanvasHtml.ts` with `default-src 'none'` CSP, Stylized 2.5D radial backdrop/torso/head/hand rendering, Catmull-Rom `blendCatmull`, `stabilizeClip`, `cued` NMM overrides, `0.25x–1.0x` speeds, `Loop`, `Zoom 1.35x`, scrubber `seekProgress`, and color-coded `Skeleton` + wrist motion trails.
- [x] T007 Implement `src/components/avatar/SignAvatarPlayer.tsx` wrapping the sandboxed WebView with strict URL blocking (`about:blank` / `data:text/html`) and safe JSON `postMessage` parsing.
