# SignBridge v2 Project Constitution

<!--
  Sync Impact Report:
  - Version: 2.0.0 (Ratified 2026-12-13)
  - Aligns GitHub Spec Kit SDD workflow with the live SignBridge v2 Android application.
  - Governs all feature specifications under specs/, documentation under docs/, and source code under src/ and android/.
-->

## Core Principles

### I. Offline-First Edge AI Recognition
Core sign language recognition MUST execute 100% on-device on Android without requiring external Python servers, Wi-Fi, or cloud inference. VisionCamera Frame Processors, MediaPipe Tasks (`HandLandmarker` + `FaceLandmarker`), and LiteRT (`react-native-fast-tflite` running the MIT-licensed Google ISLR 1st-place `hoyso48` 250-sign model) MUST remain fully functional in Airplane Mode. Cloud services (Gemini LLM, Fast MP3 TTS / Gemini TTS, Firestore) are strictly additive enhancers with deterministic offline fallbacks (`src/utils/aslToEnglishGrammar.ts`, local `.mp4` videos, and 2.5D Canvas Sign Avatar).

### II. Camera Privacy-on-RAM & Responsible AI
Raw camera frames and facial/hand imagery MUST NEVER be uploaded, stored, or transmitted to any external server. All MediaPipe landmark extraction runs transiently in native Android RAM (`HolisticLandmarkPlugin.kt`), discarding frames immediately after writing normalized landmark floats (`76 Face XY + 42 Hand XYZ`, missing values strictly `Float.NaN`). Cloud LLM prompts MUST include strict JSON formatting guardrails, sanitization, and offline fallback paths so malformed responses or quota limits (`429`/`503`) degrade gracefully without crashing or hallucinating unavailable signs.

### III. Strict TypeScript & Deterministic ML Parity
All application code under `src/` MUST pass `npx tsc --noEmit` with zero errors. The `(model, labels)` pair is cryptographically bound via SHA-256 checksums inside `src/ml/islrContract.ts` (`ACTIVE_ISLR_MODEL`). Landmark resampling (`resampleFrames543`), `softmax` normalization of raw logits, and confidence/margin rejection gates MUST maintain numerical parity with Python reference benchmarks (`max_prob_diff < 1e-4`, verified at `2.98e-8`).

### IV. Stylized 2.5D CSP-Offline Sign Avatar
When demonstrating ASL vocabulary or translating spoken/typed English replies, every sign in the 250-class ISLR vocabulary and all 62 local video words MUST have an offline visual demonstration. The stylized 2.5D Sign Avatar (`src/components/avatar/avatarCanvasHtml.ts`) MUST render inside an isolated HTML5 2D Canvas WebView enforcing `Content-Security-Policy: default-src 'none'` with zero external CDN links, external fonts, or runtime network dependencies.

### V. Anti-AI-Slop 100% English UI & Accessibility
All user-facing UI strings, alerts, badges, and curriculum content MUST be written in clear, natural English (zero leaked non-English UI strings, zero emoji spam). Interfaces MUST follow the unified clinical-sky palette (`#F8FAFC` canvas, `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A` primary ink, `#0EA5E9` / `#0284C7` accents), maintain WCAG AA legibility, and protect camera preview clarity via `COVER`-aligned skeleton overlays and real-time hand/luminance HUD alerts.

### VI. Automated Verification Gate & Zero-Secret Hygiene
No change is considered complete without fresh evidence from automated verification: `npx tsc --noEmit`, `node scripts/test-live-bridge.cjs`, and `python -m unittest scripts/test_avatar_motion.py` MUST pass cleanly (enforced locally and via `.github/workflows/ci.yml`). Secrets (`.env`, `google-services.json`, `.venv/`, API keys) MUST NEVER be committed; `.env.example` documents every required variable safely.

## Technical & Architectural Constraints

- **Target Runtime:** React Native `0.81.5`, Expo SDK `54` (`expo-dev-client`), TypeScript `5.9`, Android `arm64-v8a` (built with JDK 17).
- **On-Device ML Contract:** `assets/models/islr_model.tflite` (`11,242,036` bytes, 0 FlexOps, MIT) + `assets/models/islr_labels_250.json` (250 labels). `PoseLandmarker` is omitted (`WINNER_POSE_REQUIRED = false`); missing coordinates MUST be initialized to `Float.NaN` (never `0.0f`).
- **Offline Visual Assets:** 62 bundled `.mp4` reference clips (`assets/extracted_videos/`), 62 real `.jpg` video thumbnails (`assets/sign_thumbs/`), and 3-tier Sign Avatar motion catalog (`islr_avatar_250.json`, `video_avatar_extras.json`, `demo_studio_avatar.json`).
- **Native Stability Rule:** Avoid unnecessary `expo prebuild` runs that could overwrite custom Kotlin plugins (`android/app/src/main/java/.../ml/HolisticLandmarkPlugin.kt`) or uncompressed `.tflite`/`.task` assets.

## Development Workflow & Quality Gates

1. **Spec-Driven Development (SDD):** Major features follow the GitHub Spec Kit lifecycle (`constitution` → `specify` → `plan` → `tasks` → `implement` → `analyze`/`converge`), maintaining executable specs under `specs/<###-feature>/`.
2. **Iterative Version Control:** Features are developed on scoped branches with descriptive conventional commits, verified by GitHub Actions CI, and integrated via Pull Requests with merge commits (preserving milestone tags and contributor attribution).
3. **Traceability:** Every `[x]` task in `specs/*/tasks.md` and every capability claimed in `README.md` or `docs/PRD.md` MUST map directly to verified files in `src/`, `android/`, `assets/`, or `scripts/`.

## Governance

This Constitution supersedes ad-hoc architectural notes and legacy v1 documents stored in `docs/archive/`. Any amendment to core principles, ML contracts, or privacy guarantees MUST update this file, increment its semantic version, and record the rationale in `.agents/memory/DECISION_LOG.md`.

**Version**: 2.0.0 | **Ratified**: 2026-12-13 | **Last Amended**: 2026-12-13
