# System Architecture — SignBridge v2

**Last Updated:** 2026-12-13  
**Constitution:** [.specify/memory/constitution.md](../.specify/memory/constitution.md)

---

## 1. End-to-End Architecture Diagram

```mermaid
flowchart TB
    subgraph Device["Android Mobile Device (100% Offline Core)"]
        Cam["VisionCamera 640x480 @ 30 FPS"]
        Kotlin["HolisticLandmarkPlugin.kt\nMediaPipe Hand (GPU/CPU) + Alternating Face\n(76 Face XY + 42 Hand XYZ, Float.NaN, 0 Pose)"]
        Contract["islrContract.ts\nSHA-256 Bound | resampleFrames543\nSoftmax + Rejection Gate + hesheit->go"]
        TFLite["LiteRT (react-native-fast-tflite)\nhoyso48 250-Class ISLR (11.2 MB, MIT)"]
        HUD["SkeletonOverlay (COVER) + CameraHudAlerts\nLiveCameraHud (Ref-isolated, 0 React 30Hz churn)"]
        Detectors["PracticeScreen (Hands-Free Auto-Detect)\nuseFreeSignDetector (Wrist-Velocity)"]
        GrammarOff["aslToEnglishGrammar.ts\nTime-First / Topic-Comment / Choice-Decline"]
        Assets["Bundled Media Assets\n62 Local .mp4 + 62 .jpg Thumbs\n3-Tier Avatar JSON (250 + 39 + 23)"]
        Canvas["SignAvatarPlayer (WebView CSP: default-src 'none')\nStylized 2.5D HTML5 Canvas + Catmull-Rom Spline"]
        ExpoMedia["expo-av (Playback / .m4a Rec)\nexpo-image-picker (Gallery / Camera Avatar)"]
    end

    subgraph Cloud["Cloud Enhancements (Graceful Fallback When Offline)"]
        Gemini["Google AI Studio Gemini Free Tier\n(3.5-flash-lite / 2.5-flash / 2.0-flash)\nNaturalize Gloss & Voice/Text->ASL"]
        TTS["Fast MP3 TTS (~427ms Primary)\n-> Gemini PCM-to-WAV Fallback"]
        Firebase["Firebase Auth & Firestore\n(users, userProgress, learningPaths,\nsigns, community_decks, unlockedPaths)"]
    end

    Cam --> Kotlin
    Kotlin -->|Landmarks + Luma| HUD
    Kotlin -->|Float32 Tensor| Detectors
    Detectors --> Contract --> TFLite
    Contract -->|Gloss Tokens| GrammarOff
    Contract -->|Gloss + Tone + RecentTurns| Gemini
    Gemini -->|English Sentence| TTS --> ExpoMedia
    GrammarOff -->|Offline English| ExpoMedia
    Gemini -->|ASL Sequence + NMM| Canvas
    Assets --> Canvas
    Detectors -->|XP / Streaks / Accuracy| Firebase
    ExpoMedia -->|Profile Photo| Firebase
```

---

## 2. Layered Module Map (`src/` & `android/`)

| Layer | Responsibility | Key Files |
| :--- | :--- | :--- |
| **Native Edge ML (`android/`)** | YUV→Bitmap orientation & `240px` resize, MediaPipe Hand/Face tasks, GPU/CPU delegates, Y-plane `luma`. | `android/app/src/main/java/.../ml/HolisticLandmarkPlugin.kt` |
| **ML Contract & Hooks (`src/ml/`)** | Immutable SHA-256 `(model, labels)` binding, `Float.NaN` resampling, `softmax`, TFLite inference. | `src/ml/islrContract.ts`, `src/ml/useOnDeviceIslr.ts` |
| **Domain & Curriculum (`src/data/`, `src/utils/`)** | 4-stage ASL guides (`AI_SUPPORTED_SIGN_IDS`), 3 roleplay scenarios, 3-tier avatar catalog, offline grammar engine, 62 local video/thumb maps. | `src/data/aslCurriculum.ts`, `src/data/avatarMotionCatalog.ts`, `src/utils/aslToEnglishGrammar.ts`, `src/utils/videoMap.ts` |
| **Services (`src/services/`)** | Bridge AI multimodal prompting, audio mutual-exclusion queue & TTS fallback, AI Gloss Tutor, AI Chat, Creator Studio Firestore CRUD, progress & auth/leaderboard queries. | `src/services/bridgeAi.service.ts`, `src/services/bridgeAudio.service.ts`, `src/services/aiGlossTutor.service.ts`, `src/services/learning.service.ts`, `src/services/communityDeck.service.ts` |
| **UI Components & Screens (`src/screens/`, `src/components/`)** | 20 screens across 5 Instagram-pill bottom tabs (`Home`, `Learn`, `Practice`, `Translate`, `Profile`) + Stack (`Dictionary`, `Lesson`, `FlashCardReview`, `CreatorStudio`, `DeckEditor`, `RoleplayHub`, `RoleplaySession`, `HelpSupport`). | `src/screens/PracticeScreen.tsx`, `src/screens/TranslationScreen.tsx`, `src/components/avatar/avatarCanvasHtml.ts`, `src/components/bridge/SignSequencePlayer.tsx` |

---

## 3. Key Architectural Decisions & Trade-Offs

1. **Omitting `PoseLandmarker` on Android (`WINNER_POSE_REQUIRED = false`):**
   - FlatBuffer inspection + 250-clip evaluation proved `hoyso48` reads `0/33` pose landmarks, `76` Face XY, and `42` Hand XYZ. Dropping `PoseLandmarker` and running `FaceLandmarker` on alternating frames lifted S23 live camera FPS from `~6 FPS` to `20–26+ FPS` with `0.0` logit divergence at matched `T=30`.
2. **Strict `Float.NaN` Initialization vs `0.0f`:**
   - Initializing unobserved landmarks to `0.0f` destroys center-of-face normalization around landmark `17`, crashing accuracy from `85.6%` to `18.8%`. Native and JS layers enforce `Float.NaN` everywhere.
3. **Stylized 2.5D HTML5 Canvas vs Heavy 3D Native Engines (`Three.js` / `Filament`):**
   - Keeps total 3-tier motion asset weight (`250 + 39 + 23` signs) at `~1.24 MB`, installs zero extra native C++ libraries (preserving Zero-Native-Breakage), and executes smoothly in an isolated `default-src 'none'` WebView.
4. **Fast MP3 TTS Primary + Gemini TTS Fallback:**
   - Direct `gemini-2.5-flash-preview-tts` frequently timed out (>20s) on mobile networks. Prioritizing Fast MP3 (`~427 ms` verified) with `ttsCache` and keeping `gemini-2.5-flash-preview-tts` PCM→WAV as fallback delivers near-instant audio while remaining resilient offline (`40 ms` vibration + readable bubble).
5. **Preserved v1 WLASL BiLSTM Baseline (`ai_model/`, `models/best_bilstm.pth`):**
   - Legacy server-based 24-class BiLSTM assets remain preserved at repository root for transparent academic ablation against SignBridge v2's 250-class on-device pipeline; see [specs/001](../specs/001-core-auth-navigation-ai-chat/spec.md) through [specs/006](../specs/006-roleplay-creator-studio/spec.md) for active v2 module ownership.
