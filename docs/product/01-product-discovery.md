# 01 — Product Discovery: SignBridge v2

**Status:** Baseline for v2 (reflects code on `main` as of 2026-12-14)
**Related:** [PRD](../PRD.md) · [Architecture](../ARCHITECTURE.md) · [v2 Upgrade Report](../reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md) · [User Stories](02-user-stories-acceptance.md) · [Accessibility Audit](03-accessibility-wcag-audit.md)

---

## 1. Problem Statement

Deaf and hard-of-hearing (DHH) people who sign ASL and hearing people who do not have no shared, real-time channel in everyday places such as a café counter, a clinic front desk, or a classroom. Today the usual fallbacks are typing on a phone, writing on paper, or waiting for an interpreter. These are slow, they break eye contact, and they shift the whole burden of adapting onto the Deaf person.

Two connected needs come out of this:

1. **Communicate now.** A Deaf signer needs their signing turned into English text and speech for a hearing partner. The hearing partner needs to answer in a form the signer can read visually, as ASL video or animation, not only as text.
2. **Learn over time.** Hearing learners (family, coworkers, classmates) need a structured way to pick up ASL that teaches its visual grammar, not just isolated word videos.

SignBridge v2 targets both needs in one Android app.

---

## 2. Why v1 Was Not Enough

SignBridge v1 (DACN1) proved the concept. Testing on real phones then exposed blockers that could not be fixed incrementally. Every figure below comes from code or reports in this repository.

| Area | v1 (DACN1) | Evidence in repo | Impact |
| :--- | :--- | :--- | :--- |
| **Capture pipeline** | `expo-camera` `takePictureAsync` polling, frames sent over a WebSocket to a PC Python server | `scripts/ai_websocket_server.py`; [Upgrade Report §1](../reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md) | Real capture rate of only `~2–4 FPS`, plus frame orientation bugs. |
| **End-to-end delay** | The model needs `NUM_FRAMES = 30` per prediction | `ai_model/config.py` | At `2–4 FPS`, filling 30 frames takes about **`8–15 s`** per word, so the sign is long over before a result appears ([migration plan](../archive/GOOGLE_ISLR_MIGRATION_PLAN.md)). |
| **Vocabulary** | 2-layer PyTorch BiLSTM `SignBiLSTM` (`models/best_bilstm.pth`) | `data/processed/SignDetect_50/classes.txt` lists **28** classes | Only 28 self-recorded words (`and`, `book`, `coffee`, `water`, …). Too few for real dialogue. |
| **Deployment** | Requires a PC server and the phone on the same network | `scripts/ai_websocket_server.py` | No offline use. The app breaks wherever a laptop is not available. |
| **Translation** | Recognized words shown as isolated gloss tokens | Upgrade Report §1 | No English grammar, no voice output, and no reply channel back to the signer. |

> Note: [ARCHITECTURE.md §3.5](../ARCHITECTURE.md) describes the preserved baseline as "24-class". The checked-in `classes.txt` and the Upgrade Report both say **28** classes. This document uses 28.

---

## 3. Target Users (Proto-Personas)

These are **proto-personas**, built from the project brief and the v1 demo feedback recorded in the [PRD](../PRD.md#2-problem-statement--target-personas). They have not yet been validated through structured user interviews (see §7).

### Alex — Deaf / Hard-of-Hearing Signer (Primary)

| | |
| :--- | :--- |
| **Context** | Signs ASL fluently. Has to deal with hearing staff at cafés, clinics, and school offices. |
| **Goal** | Say something in ASL and have the hearing person understand it right away, then *see* their answer. |
| **Frustrations** | Typing breaks the flow. Voice-only apps leave Alex out. Server-based tools lag or need Wi-Fi. |
| **Needs from SignBridge** | Hands-free recognition with no start button to hold. English that reads naturally. A reply shown as ASL video or avatar. A screen that can be turned toward the partner. Zero reliance on sound for feedback. |
| **Key screens** | `TranslationScreen.tsx` (Live Translator), `SignSequencePlayer.tsx` (partner reply), `BridgeConversationList.tsx` (history). |

### Maya — Hearing ASL Learner (Secondary)

| | |
| :--- | :--- |
| **Context** | Beginner with no ASL background. Wants to talk with a Deaf friend or coworker. Studies in short daily sessions on her phone. |
| **Goal** | Build a real foundation in handshape, location, movement, orientation, and facial grammar, then practice with feedback. |
| **Frustrations** | Word-list apps never explain *why* ASL grammar differs from English. Hard to see fast hand motion in normal-speed video. Easy to lose motivation. |
| **Needs from SignBridge** | Structured units, real human sign videos, slow-motion avatar playback at `0.25x`, camera feedback on her own signing, and streaks, XP, and leaderboards for habit building. |
| **Key screens** | `LearningPathScreen.tsx`, `LessonScreen.tsx`, `DictionaryScreen.tsx`, `PracticeScreen.tsx`, `RoleplaySessionScreen.tsx`, `ProfileScreen.tsx`. |

---

## 4. Value Proposition of v2

### 4.1 Offline Edge AI Recognition (250 classes)

| Capability | Implementation | Value |
| :--- | :--- | :--- |
| On-device ASL recognition | Google ISLR 1st-place `hoyso48` model, `assets/models/islr_model.tflite`, run through `react-native-fast-tflite` | No PC server. Works in **Airplane Mode**. |
| 250-sign vocabulary | `assets/models/islr_labels_250.json` (250 labels) | About **8.9×** the v1 vocabulary (250 vs 28). |
| Native landmark extraction | `HolisticLandmarkPlugin.kt`: MediaPipe Hand + Face, `76` Face XY + `42` Hand XYZ, `Float.NaN` for missing points, no PoseLandmarker | Live preview at `20–26+ FPS` on Samsung Galaxy S23 (`640x480`), up from `~2–4 FPS` in v1. |
| Hands-free capture | `PracticeScreen.tsx`: capture ends at `AUTO_CAPTURE_MAX_MS = 2200` or `AUTO_PAUSE_END_MS = 500` after motion stops | No button to hold, so both hands stay free for signing. |
| Privacy by design | Camera frames never leave native RAM; only float landmarks reach JS | No facial images or video uploaded during recognition. |
| Verified accuracy | [Phase 5 Acceptance](../reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md) | `86.4%` / `85.6%` Top-1 on 250 clips, `0/100` false positives. |

### 4.2 Live Two-Way Bridge

| Direction | Implementation | Value |
| :--- | :--- | :--- |
| **Sign → English + speech** | `TranslationScreen.tsx` gives a `600 ms` offline preview via `glossToOfflineEnglish` (`aslToEnglishGrammar.ts`), refined by `naturalizeAslGloss` (`bridgeAi.service.ts`). Tone bar: `Statement` / `Question ?` / `Negative`. | The signer produces readable English even offline. With a network, Gemini adds conversation context (for example, `NO WATER` after a choice question). |
| **Voice output** | `speakTextWithGeminiTts` (`bridgeAudio.service.ts`): Fast MP3 TTS first (`~427 ms` benchmarked), Gemini TTS fallback. On failure, `Vibration.vibrate(40)` and the text stays on screen. | The hearing partner hears the sentence. The signer is never left waiting on audio. |
| **Voice / Text → ASL** | `Reply` sheet: typed text or voice recording that auto-stops at `10 s` (`useLiveBridge.ts`), sent to `translateToAslSequence` | The hearing partner answers in their own language. |
| **Visual reply** | `SignSequencePlayer.tsx`: per-token local `.mp4` (`62` bundled) → 2.5D Sign Avatar → fingerspelling fallback, karaoke highlighting, **`Flip 180°`** | The signer reads the reply in ASL. Flipping lets one phone sit between two people facing each other. |

### 4.3 Supporting Pillars

- **Stylized 2.5D Sign Avatar.** Offline motion catalog of `250 + 39 + 23` signs (~`1.24 MB`), `0.25x–1.0x` speed, `Loop`, `Zoom`, `Skeleton`. Runs in a sandboxed WebView (`default-src 'none'`). See [Spec 005](../../specs/005-offline-sign-avatar-2-5d/spec.md).
- **ASL pedagogy.** Lesson 1 multimedia intro, the 5 Parameters of ASL, units `vocab_1..vocab_5` and `alphabet_1..alphabet_2`, flashcards, and a media-tiered Dictionary. See [Spec 002](../../specs/002-asl-curriculum-dictionary-flashcards/spec.md).
- **Roleplay & Creator Studio.** 3 scenarios (`morning_cafe`, `visiting_home`, `color_preference`, `xpReward: 25` each), AI Gloss Tutor, and community decks. See [Spec 006](../../specs/006-roleplay-creator-studio/spec.md).
- **Gamification.** `UNLOCK_UNIT_XP_COST = 100` early unlock (`LearningPathScreen.tsx`), 6 achievements, and 3 leaderboards (`ProfileScreen.tsx`). The formal spec is pending as Spec 007.

---

## 5. Positioning

| Alternative | Limitation for Alex / Maya | SignBridge v2 difference |
| :--- | :--- | :--- |
| Typing / notes app | Slow, one-sided, not ASL | Signer signs naturally. Partner reply is rendered as ASL. |
| Human interpreter | Not available on demand for short daily interactions | Always in the pocket, works offline for recognition. |
| SignBridge v1 | `8–15 s` delay, 28 words, needs a PC server | On-device, 250 signs, `20–26+ FPS`, two-way. |
| Video-only ASL dictionaries | No feedback on the learner's own signing, no grammar | Camera practice, slow-motion avatar, Topic-Comment grammar lessons. |

---

## 6. Scope Boundaries (v2)

**In scope:** Android (`arm64-v8a`, Expo SDK 54 Dev Client), isolated-sign recognition from a 250-label vocabulary, English as the spoken/written language, and Firebase-backed progress.

**Out of scope for v2:**
- Continuous (sentence-level) sign recognition. v2 recognizes isolated signs and joins them into gloss sequences.
- iOS builds. The native ML plugin is Android Kotlin only.
- Languages other than ASL. The Reply input accepts other spoken languages and translates them, but the output is always ASL.
- Replacing professional interpreters in medical or legal settings.

---

## 7. Assumptions & Open Questions

| # | Assumption / Question | How to validate |
| :--- | :--- | :--- |
| A1 | DHH users accept a phone placed between two speakers (Partner View with `Flip 180°`). | Moderated usability test with DHH participants. |
| A2 | Isolated-sign recognition plus grammar synthesis is "good enough" for short service-counter exchanges. | Task-completion test using the [Golden Demo Script](../reports/DEMO_SCRIPT_GOLDEN.md) scenarios. |
| A3 | Hearing learners stay motivated through XP, streaks, and leaderboards. | 7-day retention via `dailyActivity` in Firestore `userProgress`. |
| Q1 | Which everyday signs outside the 250 ISLR labels matter most to Alex? | Interview DHH users and rank candidate signs for the next model. |
| Q2 | Is `0.25x` the right minimum avatar speed for beginners? | A/B test speed presets with learners. |

---

## 8. Traceability

| Pillar | Spec | Primary code |
| :--- | :--- | :--- |
| P1 Auth, Shell & AI Chat | [Spec 001](../../specs/001-core-auth-navigation-ai-chat/spec.md) | `src/navigation/AppNavigator.tsx`, `src/services/auth.service.ts`, `src/services/ai.service.ts` |
| P2 Curriculum & Dictionary | [Spec 002](../../specs/002-asl-curriculum-dictionary-flashcards/spec.md) | `src/data/aslCurriculum.ts`, `src/screens/LessonScreen.tsx`, `src/screens/DictionaryScreen.tsx` |
| P3 Offline ISLR | [Spec 003](../../specs/003-offline-islr-recognition/spec.md) | `src/ml/islrContract.ts`, `src/ml/useOnDeviceIslr.ts`, `src/screens/PracticeScreen.tsx` |
| P4 Live Two-Way Bridge | [Spec 004](../../specs/004-live-two-way-bridge/spec.md) | `src/screens/TranslationScreen.tsx`, `src/hooks/useLiveBridge.ts`, `src/services/bridgeAi.service.ts`, `src/services/bridgeAudio.service.ts` |
| P5 2.5D Sign Avatar | [Spec 005](../../specs/005-offline-sign-avatar-2-5d/spec.md) | `src/data/avatarMotionCatalog.ts`, `src/components/avatar/SignAvatarPlayer.tsx` |
| P6 Roleplay & Creator Studio | [Spec 006](../../specs/006-roleplay-creator-studio/spec.md) | `src/data/roleplayScenarios.ts`, `src/screens/RoleplaySessionScreen.tsx`, `src/screens/CreatorStudioScreen.tsx` |
| P7 Gamification & Profile | Spec 007 (pending) · [PRD §3](../PRD.md#3-product-scope--functional-pillars) | `src/screens/ProfileScreen.tsx`, `src/screens/LearningPathScreen.tsx`, `src/hooks/useProgress.ts` |
