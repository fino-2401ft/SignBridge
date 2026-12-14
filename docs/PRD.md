# Product Requirements Document (PRD) — SignBridge v2

**Version:** 2.0  
**Last Updated:** 2026-12-13  
**Target Platform:** Android (`arm64-v8a` / Expo SDK 54 Dev Client; tested on Samsung Galaxy S23)  
**Governing Constitution:** [.specify/memory/constitution.md](../.specify/memory/constitution.md)

---

## 1. Executive Summary

**SignBridge v2** is an **Offline-First AI Sign Language Learning & Two-Way Communication Platform** built for Deaf/hard-of-hearing signers and hearing learners. It eliminates external Python server dependencies by moving 250-sign ASL recognition directly onto the Android device (`react-native-vision-camera` + MediaPipe Hand/Face Landmarker + LiteRT `hoyso48`), and unifies structured 4-stage ASL pedagogy, interactive roleplay, community custom decks, and a bidirectional **Live Two-Way Bridge** powered by an offline 3-tier **Stylized 2.5D Sign Avatar** and Gemini multimodal language/TTS services.

---

## 2. Problem Statement & Target Personas

### Core Problems Solved (From SignBridge v1 → v2)
1. **Unusable Capture Latency & PC Server Lock-In:** `expo-camera` polling (`~2–4 FPS`) over WebSockets introduced 8–15s delays and orientation bugs; **SignBridge v2** runs the camera natively on-device at `640x480 @ 30 FPS` (measured S23 frame rate pending telemetry capture).
2. **Vocabulary Mismatch (24–28 vs 250 Classes):** The legacy PyTorch BiLSTM checkpoint `models/best_bilstm.pth` outputs only 24 classes (its `classes.txt` lists 28 labels, the figure cited in the DACN1 report); **SignBridge v2** uses the 1st-place Kaggle Google ISLR checkpoint (`250` classes) and aligns Units 1–5 100% to verified `ISLR_LABEL_SET_LOWER` signs.
3. **One-Way Fragmented Translation:** Isolated gloss tokens lack English grammar and partner voice output; **Live Two-Way Bridge** pairs an offline ASL grammar engine + Gemini LLM + Fast MP3/Gemini TTS with **Voice/Text → ASL Video & 2.5D Avatar + 180° Flip**.
4. **Pedagogical Depth & Motivation:** Replaced word-list-only quizzes with multimedia Lesson 1 (`Video + 2.5D Avatar`), 5 ASL Parameters, Roleplay Briefings, unlimited-size Creator Studio decks, XP-gated early Unit unlocking (`100 XP`), and 3 live Leaderboards.

### Target Personas
- **Alex (Deaf / Hard-of-Hearing User):** Needs fast, hands-free on-device signing to speak natural English at cafes, clinics, or classrooms, plus readable ASL video/avatar replies in Partner View (`180°`).
- **Maya (Hearing Beginner Learner):** Needs structured visual ASL foundations (Handshape, Location, Movement, Orientation, Facial NMM), real human sign videos, slow-motion `0.25x` 2.5D Sign Avatar inspection, and streaks/leaderboards to build daily habits.

---

## 3. Product Scope & Functional Pillars

| Pillar | Key Capabilities | Implementation Anchor |
| :--- | :--- | :--- |
| **P1: Core Shell, Auth & AI Chat** | Firebase Email/Google Auth + Firestore profile sync, 5-tab mobile shell, Featured Dictionary & Roleplay Home cards, multi-provider AI Chat (`gemini-3.5-flash-lite`), preserved v1 BiLSTM baseline. | [specs/001](../specs/001-core-auth-navigation-ai-chat/spec.md), `src/navigation/AppNavigator.tsx`, `src/services/auth.service.ts`, `src/services/ai.service.ts` |
| **P2: ASL Pedagogy & Media Dictionary** | Multimedia Lesson 1 (`Video + 2.5D Avatar`), 4-stage ASL Units (`vocab_1..vocab_5`, `alphabet_1..2`), Flashcard mastery, 5-tier media-sorted Dictionary (`62` `.mp4` + `.jpg`) + Sentence Visualizer. | [specs/002](../specs/002-asl-curriculum-dictionary-flashcards/spec.md), `src/screens/LessonScreen.tsx`, `src/screens/DictionaryScreen.tsx`, `src/data/aslCurriculum.ts` |
| **P3: Offline Edge ISLR Recognition** | Google ISLR 1st-place (`hoyso48`) 250-class TFLite, Kotlin GPU/CPU MediaPipe (`76 Face XY + 42 Hand XYZ`), `COVER` hand skeleton overlay, hands-free auto-detect Practice (`Units` / `Roleplay` / `Free`). | [specs/003](../specs/003-offline-islr-recognition/spec.md), `src/ml/islrContract.ts`, `HolisticLandmarkPlugin.kt`, `src/screens/PracticeScreen.tsx` |
| **P4: Live Two-Way Bridge** | Front/Back cam switcher, `Statement \| Question ? \| Negative` tone bar, offline ASL→English grammar (`aslToEnglishGrammar.ts`), Fast MP3 TTS (`~427 ms`) + Gemini TTS fallback, Voice/Text `Reply`, Progressive Karaoke Card, `Flip 180°`. | [specs/004](../specs/004-live-two-way-bridge/spec.md), `src/screens/TranslationScreen.tsx`, `src/services/bridgeAi.service.ts`, `src/services/bridgeAudio.service.ts` |
| **P5: Offline 2.5D Sign Avatar Engine** | 3-tier motion catalog (`250 + 39 + 23` signs, `~1.24 MB`), `resting_elbow` easing, sandboxed WebView Canvas (`default-src 'none'`), Catmull-Rom splines, `0.25x–1.0x`, `Loop`, `Zoom 1.35x`, scrubber, `Skeleton` trail. | [specs/005](../specs/005-offline-sign-avatar-2-5d/spec.md), `src/data/avatarMotionCatalog.ts`, `src/components/avatar/avatarCanvasHtml.ts`, `SignAvatarPlayer.tsx` |
| **P6: Interactive Roleplay & Creator Studio** | 3 multi-turn dialogues (`morning_cafe`, `visiting_home`, `color_preference`) with Scenario Briefing gate + AI Gloss Tutor, unlimited-size Creator Studio with multi-word search & Firestore `community_decks` sharing. | [specs/006](../specs/006-roleplay-creator-studio/spec.md), `src/screens/RoleplaySessionScreen.tsx`, `src/screens/CreatorStudioScreen.tsx`, `src/screens/DeckEditorScreen.tsx` |
| **P7: Gamification & Profile** | `100 XP` Early Unit Unlock, real Firestore XP/Streaks/7-Day chart, 6 dynamic Achievements, 3 Leaderboards (`Total XP`, `Day Streak`, `Signs Mastered`) + Member Badges Modal, native Gallery/Camera avatar (`expo-image-picker`). | [specs/007](../specs/007-gamification-leaderboards-profile/spec.md), `src/screens/ProfileScreen.tsx`, `src/screens/LearningPathScreen.tsx`, `src/services/learning.service.ts` |

---

## 4. Privacy, Safety & Offline Resilience *(Responsible AI)*

1. **Zero Cloud Transmission of Camera Imagery:**
   - Raw RGB/YUV frames from VisionCamera stay strictly inside Android native RAM (`HolisticLandmarkPlugin.kt`). Frames are converted transiently to extract float landmark arrays and immediately garbage-collected. No facial images, video recordings, or biometric embeddings ever leave the phone during signing recognition.
2. **Isolated Sandboxed Avatar Rendering:**
   - The 2.5D Sign Avatar runs inside an offline WebView (`src/components/avatar/SignAvatarPlayer.tsx`) enforcing `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';">`, `allowFileAccess={false}`, and blocking all external URLs (`onShouldStartLoadWithRequest`).
3. **Airplane Mode & Offline Continuity:**
   - Core AI signing (`PracticeScreen`, `RoleplaySessionScreen`, `TranslationScreen` Sign → Text), `62` local `.mp4` videos, `62` `.jpg` thumbnails, `310`-key Sign Avatar catalog, and offline English gloss synthesis (`aslToEnglishGrammar.ts`) operate with zero internet access.
4. **API Quota, Timeout & Secret Protection:**
   - Every Gemini, OpenRouter and TTS request enforces an `AbortController` timeout: Live Bridge `18 s` text / `30 s` audio (`bridgeAi.service.ts`), AI Chat and AI Gloss Tutor `18 s` per request (`src/utils/fetchWithTimeout.ts`), Fast TTS `6 s` and Gemini TTS `12 s` (`bridgeAudio.service.ts`). Requests handle `404`/`429`/`503` gracefully without throwing unhandled UI errors, and falls back deterministically (`offline_fallback` text + `40 ms` haptic cue when voice audio is unavailable).
   - `.env` and `google-services.json` are excluded via `.gitignore`; `THIRD_PARTY_NOTICES.md` attributes upstream MIT/Apache-2.0 models cleanly.

---

## 5. Success Metrics (Offline Benchmark & Samsung S23 Acceptance)

| Metric | Target | Result | Status | Source |
| :--- | :---: | :---: | :---: | :--- |
| 250-Clip Top-1 Accuracy | `>= 80%` | **`86.4%`** (Variable-T) / **`85.6%`** (Android Sparse T=30) | Pass (offline) | [Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) |
| 250-Clip Macro-F1 | `>= 0.85` | `0.824` (Variable-T) / `0.818` (Android Sparse T=30) | Below target | [Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) |
| Anti-False-Positive Rate | `<= 5.0%` | **`0 / 100` (`0.0%`)** on synthetic negatives at gates `0.65 / 0.15` | Pass (benchmark gates only) | [Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) |
| Python ↔ TypeScript Softmax Parity | `< 1e-4` | **`2.98 × 10⁻⁸`** (`10/10` Top-1 match) | Pass | [Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) |
| Live Camera Preview Frame Rate | `>= 20 FPS` | **`p50 = 20.4 FPS`**, peak **`28.6 FPS`** (`27 FPS` Airplane Mode HUD; `640x480`, GPU delegate) | Pass (S23 live log) | [S23 Acceptance Log](reports/S23_ACCEPTANCE_LOG_20261214.txt) |
| On-device inference `p95` & Airplane Mode session | `p95 <= 800 ms` | LiteRT **`p50 = 14.0 ms`**, **`p95 = 69.0 ms`**, `max = 93.0 ms` (`n = 22`) | Pass (S23 live log) | [S23 Acceptance Log](reports/S23_ACCEPTANCE_LOG_20261214.txt) · [Testing & QA](TESTING_AND_QA.md) |
| Automated CI Checks | All Pass | `tsc --noEmit` (`0`), Live Bridge (`8/8`), Curriculum (`7/7`), ISLR SHA-256, Android APK Build, Avatar Py (`2/2`) | Pass | [ci.yml](../.github/workflows/ci.yml) |
