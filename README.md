# SignBridge — Offline-First AI ASL Learning & Two-Way Live Bridge

[![SignBridge CI](https://github.com/fino-2401ft/SignBridge/actions/workflows/ci.yml/badge.svg)](https://github.com/fino-2401ft/SignBridge/actions/workflows/ci.yml)
![React Native](https://img.shields.io/badge/React_Native-0.81.5-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Expo SDK 54](https://img.shields.io/badge/Expo_SDK-54-1B1F23?style=flat-square&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-007ACC?style=flat-square&logo=typescript&logoColor=white)
![LiteRT](https://img.shields.io/badge/LiteRT_TFLite-250_ISLR_Classes-FF6F00?style=flat-square&logo=tensorflow&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Hand_%26_Face-0097A7?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=flat-square)

**SignBridge** is an **Offline-First Edge AI mobile application** (React Native + Expo Dev Client + native Android Kotlin) that bridges communication between Deaf/hard-of-hearing ASL signers and hearing partners. It runs **250-class Isolated Sign Language Recognition** completely on-device in Airplane Mode (`p50 = 20.4 FPS`, peak `28.6 FPS` / `27 FPS` Airplane Mode HUD verified on Samsung Galaxy S23 `SM-S911N`) alongside a **Live Two-Way Bridge**, a **3-tier Stylized 2.5D Offline Sign Avatar**, **Hands-Free AI Camera Practice**, **4-stage ASL Pedagogy**, **Interactive Roleplay**, **Creator Studio**, **XP Unit Unlocks**, and **3 Community Leaderboards**.

---

## Product AI End-to-End Traceability Matrix

Built and documented using **Spec-Driven Development (SDD)** via [GitHub Spec Kit](https://github.com/github/spec-kit) (`.specify/` + `specs/`):

| Artifact Pillar | Repository Path | Purpose & Verification Scope |
| :--- | :--- | :--- |
| **SDD Constitution** | [.specify/memory/constitution.md](.specify/memory/constitution.md) | 6 architectural invariants (Offline Edge AI, Privacy-on-RAM, ML Parity, 2.5D CSP Canvas, Anti-AI-Slop English UI, CI Gates). |
| **Product Requirements (PRD)** | [docs/PRD.md](docs/PRD.md) | Personas, end-to-end product scope, **Privacy, Safety & Offline Resilience**. |
| **System Architecture** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Mermaid pipeline, layered module map, Face-ablation & Fast TTS design trade-offs. |
| **Prompts & LLM Eval** | [docs/PROMPTS.md](docs/PROMPTS.md) | SDD prompt workflow, production Gemini prompts, JSON guardrails & offline fallbacks. |
| **Spec 001: Auth, Navigation & AI Chat** | [specs/001-core-auth-navigation-ai-chat/spec.md](specs/001-core-auth-navigation-ai-chat/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `quickstart.md`, `tasks.md` (+ preserved v1 BiLSTM baseline `ai_model/`). |
| **Spec 002: ASL Curriculum & Dictionary** | [specs/002-asl-curriculum-dictionary-flashcards/spec.md](specs/002-asl-curriculum-dictionary-flashcards/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `tasks.md` (Multimedia Lesson 1, 5-tier Dictionary, Flashcards). |
| **Spec 003: Offline Edge ISLR ML** | [specs/003-offline-islr-recognition/spec.md](specs/003-offline-islr-recognition/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `quickstart.md`, `tasks.md`, `checklists/requirements.md`. |
| **Spec 004: Live Two-Way Bridge** | [specs/004-live-two-way-bridge/spec.md](specs/004-live-two-way-bridge/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `contracts/bridge-ai-audio.md`, `tasks.md`. |
| **Spec 005: Offline 2.5D Sign Avatar** | [specs/005-offline-sign-avatar-2-5d/spec.md](specs/005-offline-sign-avatar-2-5d/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `contracts/avatar-canvas-protocol.md`, `tasks.md`. |
| **Spec 006: Roleplay & Creator Studio** | [specs/006-roleplay-creator-studio/spec.md](specs/006-roleplay-creator-studio/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `contracts/firestore-decks-tutor.md`, `tasks.md`. |
| **Spec 007: Gamification, Leaderboards & Profile** | [specs/007-gamification-leaderboards-profile/spec.md](specs/007-gamification-leaderboards-profile/spec.md) | `spec.md`, `plan.md`, `data-model.md`, `tasks.md`, `checklists/requirements.md` (`100 XP` Early Unlock, 6 Achievements, 3 Leaderboards, `expo-image-picker` avatar). |
| **Quantitative ML Benchmarks** | [docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md](docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) | 250-clip Top-1 (`86.4%` / `85.6%`), Python↔TS parity (`2.98e-8`), `0/100` False Positive report. |
| **Comprehensive Technical Report** | [docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md](docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md) | Full engineering report covering architecture, ML benchmarks, and product upgrades. |
| **Automated CI Workflow** | [.github/workflows/ci.yml](.github/workflows/ci.yml) | Runs `tsc`, Live Bridge (`8/8`), Curriculum (`7/7`), ISLR SHA-256, Native Check (`6/6`), **Android Debug APK Build**, Avatar Py (`2/2`), and Markdown Audit. |
| **License & Model Attribution** | [LICENSE](LICENSE) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | MIT License + upstream notices for `hoyso48` (MIT), MediaPipe (Apache 2.0), Google Kaggle ISLR. |

---

## System Architecture

```mermaid
flowchart LR
    Camera["VisionCamera\n640x480 @ 30 FPS"] --> Plugin["HolisticLandmarkPlugin.kt\nMediaPipe Hand + Alt Face\n76 Face XY + 42 Hand XYZ (NaN)"]
    Plugin --> HUD["SkeletonOverlay (COVER)\n+ Low-Light / Hand Alerts"]
    Plugin --> LiteRT["LiteRT On-Device TFLite\nhoyso48 250-Class ISLR\n(100% Offline RAM-only)"]
    LiteRT --> Practice["Hands-Free AI Practice\nAuto-Detect Units / Free Sign"]
    LiteRT --> Bridge["Live Two-Way Bridge\nOffline Grammar + Tone Bar"]
    Bridge --> Speech["Fast MP3 TTS (~427ms)\n-> Gemini TTS Fallback"]
    Partner["Partner Voice (.m4a) / Text"] --> Seq["Gemini ASL Gloss + NMM\n62 Local .mp4 + 2.5D Sign Avatar\n(WebView CSP: default-src 'none')"]
```

---

## Live Screenshots (Samsung Galaxy S23)

| Home & Featured Dictionary | Hands-Free AI Practice | Live Two-Way Bridge | 2.5D Sign Avatar (3-Tier) | Leaderboards & Profile |
| :---: | :---: | :---: | :---: | :---: |
| <img src="docs/assets/screenshots/home.jpg" width="165" alt="Home Screen" /> | <img src="docs/assets/screenshots/practice.jpg" width="165" alt="Hands-Free Practice" /> | <img src="docs/assets/screenshots/live_translator.jpg" width="165" alt="Live Translator" /> | <img src="docs/assets/screenshots/sign_avatar.jpg" width="165" alt="Sign Avatar 2.5D" /> | <img src="docs/assets/screenshots/profile_leaderboard.jpg" width="165" alt="XP Leaderboards" /> |

---

## Quantitative AI & Test Results

| Benchmark / Verification | Result | Notes |
| :--- | :---: | :--- |
| **250-Clip Kaggle ISLR Top-1 (Variable-T)** | **`86.4%`** (`216/250`) | Macro-F1 `0.824` (`hoyso48` 1st-place checkpoint, `0` FlexOps) |
| **250-Clip Android Sparse (`76 Face XY + 42 Hand XYZ`, `T=30`)** | **`85.6%`** (`214/250`) | Macro-F1 `0.818`; `0.0` logit delta vs full 543-landmark `T=30` |
| **False Positive Rejection (`HANDS OUT` + Stationary)** | **`0 / 100` (`0.0%`)** | Meets `<= 5.0%` target ([Acceptance Report](docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md)) |
| **Python ↔ TypeScript (`islrContract.ts`) Parity** | **`2.98 × 10⁻⁸`** | `10/10` Top-1 agreement, `0` integer resampling delta |
| **Offline Sign Avatar Catalog (`avatarMotionCatalog.ts`)** | **`250 + 39 + 23`** | `~1.24 MB` total JSON; `23` trimmed `36`-keyframe Studio Demo clips |
| **Bundled Offline ASL Video & Thumbnail Library** | **`62 .mp4` + `62 .jpg`** | Prioritized before Cloudinary CDN URLs |
| **Samsung S23 Live Preview & Latency (`SM-S911N`)** | **`20.4 FPS` p50 · `14.0 ms` LiteRT p50** | Peak `28.6 FPS` (`27 FPS` Airplane Mode HUD); `p95 = 69.0 ms` ([S23 Log](docs/reports/S23_ACCEPTANCE_LOG_20261214.txt) · [QA](docs/TESTING_AND_QA.md)) |
| **Automated CI Suite** | **All Passing** | `tsc` (`0`), Live Bridge (`8/8`), Curriculum (`7/7`), ISLR SHA-256, Android APK Build, Avatar Py (`2/2`), Markdown Audit |

---

## Local Setup & Verification

### 1. Prerequisites
- **Node.js 22+**, **Python 3.11+**, **JDK 17** (`corretto-17` or equivalent for Android Gradle builds), and **Android SDK / ADB**.

### 2. Install & Configure Environment
```powershell
git clone https://github.com/fino-2401ft/SignBridge.git
cd SignBridge
npm install
Copy-Item .env.example .env
# Fill in all 7 EXPO_PUBLIC_FIREBASE_* values (Firebase Web App config)
# and your Google AI Studio Gemini Free Tier key (EXPO_PUBLIC_GEMINI_API_KEY) in .env
```

### 3. Run Verification Gate (Mirrors `.github/workflows/ci.yml`)
```powershell
npx tsc --noEmit
node scripts/test-live-bridge.cjs
node scripts/test-curriculum-grammar.cjs
node scripts/test-islr-contract.cjs
node scripts/verify-native-sources.cjs
python -m unittest scripts/test_avatar_motion.py
python scripts/verify_markdown_links.py
```

### 4. Build & Launch Android Dev Client (Samsung S23 / Physical Device)
> **Important:** Do **not** run destructive `npx expo prebuild --clean`, as custom native files (`HolisticLandmarkPlugin.kt` and `.task` MediaPipe models) live inside `android/`.

```powershell
Set-Location android
.\gradlew.bat assembleDebug
Set-Location ..
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --lan --port 8081
```

---

## Collaborative SDD Backlog (Teammate PRs)

All 5 planned collaborative SDD & engineering workstreams have been completed via Pull Requests and remediation commits:

1. **Product Discovery, User Stories & WCAG Audit *(PR #19)*:** Delivered in [`docs/product/`](docs/product/01-product-discovery.md) (accessibility audit + proto-persona assumptions).
2. **Spec 007 — Gamification, Leaderboards & Profile Avatar *(PR #20)*:** Delivered in [Spec 007](specs/007-gamification-leaderboards-profile/spec.md).
3. **Expanded Automated Unit Tests & Android CI *(PR #21 & PR #24)*:** Delivered `scripts/test-curriculum-grammar.cjs`, `scripts/test-islr-contract.cjs`, `scripts/verify-native-sources.cjs`, `scripts/verify_markdown_links.py`, and cloud `Android Debug APK Build` in `.github/workflows/ci.yml`.
4. **LLM Eval & Device QA Evidence *(PR #22 & S23 Telemetry)*:** Delivered [`docs/reports/LLM_EVAL_BENCHMARK.md`](docs/reports/LLM_EVAL_BENCHMARK.md) (`14/14` offline + live `L1–L6`) and [`docs/TESTING_AND_QA.md`](docs/TESTING_AND_QA.md) (`Q1–Q14` verified on `SM-S911N` + [S23 Log](docs/reports/S23_ACCEPTANCE_LOG_20261214.txt)).
5. **TalkBack / WCAG AA Accessibility Labels:** Added `accessibilityRole` and `accessibilityLabel` controls across `HomeScreen.tsx`, `DictionaryScreen.tsx`, and `ProfileScreen.tsx`.

- **Preserved Baseline Model:** Legacy WLASL PyTorch BiLSTM checkpoint (`models/best_bilstm.pth`, 24 exported classes) and `data/processed/SignDetect_50/classes.txt` (28 dataset labels) remain at root under `ai_model/` for benchmark comparison alongside [SignBridge Technical Report](docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md).

## License & Attribution

Licensed under the [MIT License](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for upstream attributions covering the `hoyso48` ISLR model (MIT), Google Kaggle ISLR dataset (CC BY 4.0), and Google MediaPipe Tasks (Apache 2.0).
