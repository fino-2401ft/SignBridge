# 02 — End-to-End User Stories & Acceptance Matrix

**Status:** Matches the implementation on `main` as of 2026-12-14
**Personas:** **Alex** (Deaf / Hard-of-Hearing Signer) and **Maya** (Hearing ASL Learner). See [01 — Product Discovery](01-product-discovery.md#3-target-users-proto-personas).
**Related:** [PRD](../PRD.md) · [Accessibility Audit](03-accessibility-wcag-audit.md)

Each story follows the format *As a … I want … so that …*. Acceptance criteria use **Given / When / Then** and name the exact code path that satisfies them. Stories are grouped by the 7 product pillars in [PRD §3](../PRD.md#3-product-scope--functional-pillars).

---

## Summary Matrix

| ID | Pillar | Persona | Story (short) | Priority | Spec | Status |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| US-1.1 | P1 Auth & Shell | Maya | Sign in once and stay signed in | P1 | [001](../../specs/001-core-auth-navigation-ai-chat/spec.md) | Implemented |
| US-1.2 | P1 Auth & Shell | Maya | Reach every feature from 5 tabs | P1 | [001](../../specs/001-core-auth-navigation-ai-chat/spec.md) | Implemented |
| US-1.3 | P1 Auth & Shell | Maya | Ask an AI assistant about ASL | P2 | [001](../../specs/001-core-auth-navigation-ai-chat/spec.md) | Implemented |
| US-2.1 | P2 Curriculum | Maya | Learn ASL foundations in Lesson 1 | P1 | [002](../../specs/002-asl-curriculum-dictionary-flashcards/spec.md) | Implemented |
| US-2.2 | P2 Dictionary | Maya | Find signs with real video first | P1 | [002](../../specs/002-asl-curriculum-dictionary-flashcards/spec.md) | Implemented |
| US-2.3 | P2 Flashcards | Maya | Review and track mastered signs | P2 | [002](../../specs/002-asl-curriculum-dictionary-flashcards/spec.md) | Implemented |
| US-3.1 | P3 Offline ISLR | Maya | Practice signs hands-free offline | P1 | [003](../../specs/003-offline-islr-recognition/spec.md) | Implemented |
| US-3.2 | P3 Offline ISLR | Alex, Maya | See framing and lighting feedback | P2 | [003](../../specs/003-offline-islr-recognition/spec.md) | Implemented |
| US-3.3 | P3 Offline ISLR | Alex | No false words when not signing | P3 | [003](../../specs/003-offline-islr-recognition/spec.md) | Implemented |
| US-4.1 | P4 Live Bridge | Alex | Sign and have English spoken aloud | P1 | [004](../../specs/004-live-two-way-bridge/spec.md) | Implemented |
| US-4.2 | P4 Live Bridge | Alex | Receive the partner's reply as ASL | P1 | [004](../../specs/004-live-two-way-bridge/spec.md) | Implemented |
| US-4.3 | P4 Live Bridge | Alex | Review conversation history | P2 | [004](../../specs/004-live-two-way-bridge/spec.md) | Implemented |
| US-5.1 | P5 Sign Avatar | Maya | Study a sign in slow motion | P1 | [005](../../specs/005-offline-sign-avatar-2-5d/spec.md) | Implemented |
| US-5.2 | P5 Sign Avatar | Alex | See facial grammar on the avatar | P2 | [005](../../specs/005-offline-sign-avatar-2-5d/spec.md) | Implemented |
| US-6.1 | P6 Roleplay | Maya | Rehearse a real-world dialogue | P1 | [006](../../specs/006-roleplay-creator-studio/spec.md) | Implemented |
| US-6.2 | P6 Gloss Tutor | Maya | Turn English into ASL gloss | P2 | [006](../../specs/006-roleplay-creator-studio/spec.md) | Implemented |
| US-6.3 | P6 Creator Studio | Maya | Build and share custom decks | P1 | [006](../../specs/006-roleplay-creator-studio/spec.md) | Implemented |
| US-7.1 | P7 Gamification | Maya | Spend XP to unlock a unit early | P1 | Spec 007 (pending) | Implemented |
| US-7.2 | P7 Gamification | Maya | See real progress and achievements | P2 | Spec 007 (pending) | Implemented |
| US-7.3 | P7 Leaderboards | Maya | Compare with other learners | P2 | Spec 007 (pending) | Implemented |
| US-7.4 | P7 Profile | Maya | Change my profile photo | P3 | Spec 007 (pending) | Implemented |

---

## P1 — Core Shell, Auth & AI Chat

### US-1.1 — Persistent sign-in
> **As** Maya, **I want** to sign in with email or Google once, **so that** my XP and progress are waiting for me every time I open the app.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | No session exists | The app launches | `AppNavigator.tsx` shows only the `Welcome` and `Login` screens. Protected tabs are not mounted. |
| AC2 | Maya has signed in before | The app cold-starts | `subscribeToAuthState` fires, `getUserProfile(uid)` loads `users/{uid}`, and the stack routes to `MainApp`. A spinner (`LoadingScreen`) shows while `status === 'loading'`. |
| AC3 | The profile has `role: 'ADMIN'` | The authenticated stack renders | The `AdminPanel` route is registered and an `Admin Panel` entry appears in Profile settings. |

### US-1.2 — Five-tab navigation
> **As** Maya, **I want** one bottom bar that reaches every feature, **so that** I never get lost.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Maya is signed in | The main shell renders | `InstagramPillTabBar` shows `Home`, `Learn`, `Practice`, `Translate`, and `Profile`. Each tab button has `accessibilityRole="button"`, an `accessibilityLabel` equal to the route name, and `accessibilityState.selected` on the active tab. |
| AC2 | Maya is on `HomeScreen` | She scrolls | She sees the Featured **ASL Dictionary** card, **Quick Actions**, **Daily Signs**, and the Featured **Interactive Roleplay** card (`3 Scenarios`, `Start Roleplay`). |

### US-1.3 — AI ASL assistant
> **As** Maya, **I want** to ask questions about ASL grammar and Deaf culture, **so that** I understand the why behind each sign.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | `EXPO_PUBLIC_GEMINI_API_KEY` does not start with `sk-or-` | A question is sent | `ai.service.ts` calls Google Gemini REST (`gemini-3.5-flash-lite`). |
| AC2 | The key starts with `sk-or-` | A question is sent | The request goes to OpenRouter (`google/gemini-2.5-flash`). |
| AC3 | No key or no network | A question is sent | An error state is returned. `HelpSupportScreen` does not crash. |

---

## P2 — ASL Curriculum, Dictionary & Flashcards

### US-2.1 — Lesson 1 foundations
> **As** Maya, **I want** a first lesson that explains how ASL works, **so that** later vocabulary makes sense.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | `pathId === 'intro'` | `LessonScreen.tsx` opens | 3 `INTRO_SLIDES` modules render, covering the 5 Parameters of ASL and English vs ASL gloss, each with a `Video` / `Sign Avatar` toggle. |
| AC2 | A vocabulary unit (`vocab_1..vocab_5`) loads | Signs are enriched | `enrichSign(sign)` attaches `parameters`, `commonMistake`, `exampleSentence`, and `aiCameraSupported`. |

### US-2.2 — Dictionary that shows real media first
> **As** Maya, **I want** signs with real videos at the top of the Dictionary, **so that** I don't land on empty entries.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | `DictionaryScreen.tsx` loads | Signs are sorted | `getMediaTier` orders Tier 0 (local `.mp4` + 36-keyframe avatar) through Tier 4 (no media). |
| AC2 | Maya types a multi-word English phrase | `parseSentenceToASLGloss` matches `>= 2` signs | A Sentence Visualizer banner opens `SentencePlayerModal.tsx`. |
| AC3 | The device is offline | A card is opened | `VideoModal.tsx` plays the bundled clip (`62` `.mp4` in `assets/extracted_videos/`) and thumbnail (`62` `.jpg` in `assets/sign_thumbs/`). |

### US-2.3 — Flashcard mastery
> **As** Maya, **I want** to mark which cards I know, **so that** my review focuses on weak signs.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | A unit deck is open in `FlashCardReviewScreen.tsx` | Maya finishes the deck | `flashcardService.saveProgress` stores `masteredSignIds`, `unmasteredSignIds`, `totalReviews`, and `completionRate`. |
| AC2 | A lesson quiz is done | `LessonSummaryScreen.tsx` opens | `markLessonComplete` updates `completedLessons`, XP, and `dailyActivity[YYYY-MM-DD]`. |

---

## P3 — Offline ISLR Recognition

### US-3.1 — Hands-free practice
> **As** Maya, **I want** the camera to detect my sign on its own, **so that** both my hands are free to sign.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | The target sign is `aiCameraSupported` and the model is loaded | Maya opens Practice → `Units` | Auto-detect starts immediately, with one `Pause` / `Start` toggle. |
| AC2 | Auto-detect is active | Hands enter the frame | Capture stops at `AUTO_CAPTURE_MAX_MS = 2200` or `AUTO_PAUSE_END_MS = 500` after motion pauses. The sequence is scored on-device. |
| AC3 | The raw model label is `hesheit` | The result is displayed | It is normalized to `go`. |
| AC4 | The target sign is not in the 250 ISLR labels | The card renders | `Video Practice Mode` shows the reference video and a `Mark Practiced & Next` button. |
| AC5 | Airplane Mode is on | Steps AC1–AC3 run | Recognition and scoring still run fully on-device. Local progress updates through `recordPracticeSuccessLocal`. The Firestore write (`recordPracticeSuccess`) is the only network-dependent step. |

### US-3.2 — Framing feedback
> **As** Alex, **I want** visual warnings when my hands or lighting are wrong, **so that** I can fix framing without relying on sound.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Frame `luma < 45` | Frames are processed | `CameraHudAlerts.tsx` shows `Low light — move to a brighter area`. |
| AC2 | No hands are detected | Frames are processed | It shows `No hands detected — bring your hands into frame`. |
| AC3 | A hand landmark falls outside `0.06–0.94` | Frames are processed | It shows `Hands near edge — step back slightly`. |
| AC4 | Hands are visible | The preview renders | `SkeletonOverlay.tsx` draws joints in `#38BDF8` and `#34D399`, aligned with `COVER` scaling. |

### US-3.3 — No hallucinated words
> **As** Alex, **I want** the app to stay silent when I'm not signing, **so that** my partner isn't shown words I never said.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | 50 no-hand and 50 stationary-hand sequences | They are evaluated | False positives are `<= 5%`. Verified result: `0/100` ([Phase 5](../reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md)). |
| AC2 | The same landmarks go through Python and `islrContract.ts` | Both are scored | The softmax difference is `< 1e-4`. Verified result: `2.98e-8`. |

---

## P4 — Live Two-Way Bridge

### US-4.1 — Sign to spoken English
> **As** Alex, **I want** my signs turned into a spoken English sentence, **so that** a hearing person understands me right away.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Gloss tokens are recognized on `TranslationScreen.tsx` | `600 ms` pass or the tone changes | An offline sentence from `glossToOfflineEnglish` appears with an `Offline Grammar` badge, then is refined by `naturalizeAslGloss` (`AI Context` badge). |
| AC2 | The tone bar is visible | Alex picks `Statement`, `Question ?`, or `Negative` | The sentence is regenerated in that tone. |
| AC3 | The partner asked "hot drink or food?" and Alex signs `NO WATER` | The gloss is naturalized | The result reads as a contextual decline ("No, just water, please."), not "I do not want water." |
| AC4 | Alex taps `Speak` | TTS succeeds | Fast MP3 TTS plays (`~427 ms` benchmarked). If it fails, Gemini TTS is used instead. |
| AC5 | Both TTS paths fail or the device is offline | `speakTextWithGeminiTts` returns | `Vibration.vibrate(40)` fires, the reason `Voice unavailable. Text is ready.` is returned, and the sentence stays on screen. |

### US-4.2 — Partner reply as ASL
> **As** Alex, **I want** the hearing person's reply shown in ASL, **so that** I don't have to read long text.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | The partner taps `Reply` | The sheet opens | The camera pauses. The partner can type, pick a starter chip, or tap `Record Voice`, which auto-stops at `10 s`. |
| AC2 | The reply is translated by `translateToAslSequence` | `SignSequencePlayer.tsx` plays | Each token uses a local `.mp4` first, then the Sign Avatar, then fingerspelling. The English words highlight progressively. |
| AC3 | The phone is held between two people | Alex taps `Flip 180°` | The player rotates `180deg` so the person across the table sees it upright. |
| AC4 | The Reply sheet, History modal, or partner player closes and the mic is idle | — | `paused` becomes `false` in `TranslationScreen.tsx`, so the camera (`mobileCameraActive`) resumes. |

### US-4.3 — Conversation history
> **As** Alex, **I want** to scroll back through the conversation, **so that** I can replay something I missed.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | At least one turn exists | Alex taps `History` | `BridgeConversationList.tsx` lists signer and hearing-partner bubbles in order, with replay controls. |
| AC2 | A hearing reply is listed | Alex taps `Partner flip 180°` | The reply opens in `SignSequencePlayer` already flipped. |

---

## P5 — Offline 2.5D Sign Avatar

### US-5.1 — Slow-motion inspection
> **As** Maya, **I want** to slow a sign down and see the hand skeleton, **so that** I can copy fast finger movements.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | The sign exists in the 3-tier catalog (`250 + 39 + 23`) | Maya switches to `Sign Avatar` | `SignAvatarPlayer.tsx` plays it with no network access (CSP `default-src 'none'`). |
| AC2 | Playback is running | Maya changes speed (`1.0x` / `0.75x` / `0.5x` / `0.25x`), `Loop`, `Zoom`, or `Skeleton` | The matching `window.avatar.*` command runs without reloading the WebView. |
| AC3 | Maya drags the scrubber | — | Playback seeks to that point (`seekProgress`). |

### US-5.2 — Facial grammar cues
> **As** Alex, **I want** the avatar to show eyebrows and head movement, **so that** questions and negation look like real ASL.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | A `SequencerToken` has `nmm` set | The token plays | Eyebrow (`raised` / `furrowed`) and head (`nod` / `shake` / `tilt`) cues animate on the avatar head. |

---

## P6 — Interactive Roleplay & Creator Studio

### US-6.1 — Roleplay dialogue
> **As** Maya, **I want** to practice a café conversation turn by turn, **so that** I can use signs in context.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Maya opens `Morning Coffee Shop` (`morning_cafe`) | `RoleplaySessionScreen.tsx` loads | A Scenario Briefing is shown first. Turns and the camera start only after `hasStarted` is set. |
| AC2 | A turn is active | Maya chooses `Sign with Camera` or `Build Gloss` | The camera path checks the target `signId` offline (`hello` → `water` → `thankyou`). The chip path checks `expectedGlossOrder`. |
| AC3 | All turns are complete | The scenario finishes | `recordRoleplayCompletion` credits XP (`xpReward: 25`) and adds the ID to `completedRoleplays`. |

### US-6.2 — AI Gloss Tutor
> **As** Maya, **I want** to type an English sentence and see its ASL gloss, **so that** I learn Topic-Comment order.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | A key is configured | `translateToAslGloss(phrase, availableSet)` runs | The result has `aslGloss`, `tokens[]` (with availability), `facialExpression`, and `grammarNote`. Markdown code fences are stripped before parsing. |
| AC2 | No key or no network | It runs | `{ ok: false, error, isOffline }` is returned. Nothing is thrown. |

### US-6.3 — Custom decks
> **As** Maya, **I want** to build my own deck from a sentence, **so that** I can drill the words I actually need.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | `DeckEditorScreen.tsx` is open | Maya searches "I want to go home to sleep" | Filler words are dropped, and verified, AI-ready signs rank first. There is no 15-sign cap. |
| AC2 | A public deck is shown in `CreatorStudioScreen.tsx` | Maya saves it | `cloneDeckToMyDecks` creates "\<Title\> (Saved)" in My Decks. |
| AC3 | Maya is not the deck author | She tries to edit or delete it | `communityDeckService` rejects the change (`authorId` check). |
| AC4 | Maya launches a deck | Navigation passes `customDeck` | `PracticeScreen.tsx` opens in `Units` mode with that deck's exercises. |

---

## P7 — Gamification & Profile *(Spec 007 pending)*

### US-7.1 — Early unit unlock with XP
> **As** Maya, **I want** to spend XP to open a locked unit, **so that** I can skip ahead to topics I need.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | A unit is locked and Maya has `>= 100` XP | She taps `Unlock · 100 XP` and confirms | `learningService.unlockPathWithXP` adds the path to `unlockedPaths` (`arrayUnion`), deducts the cost (`totalXP: increment(-100)`) in `userProgress`, and syncs the new XP to `users/{uid}` via `syncUserLeaderboardXP`. |
| AC2 | Maya has `< 100` XP | She taps the unlock button | An alert explains she needs `100 XP`. Nothing is deducted. |
| AC3 | A unit was unlocked with XP | `PracticeScreen.tsx` builds its unit list | The unit is also open in Practice. |
| AC4 | The Firestore write fails | — | An `Unlock Failed` alert is shown. |

### US-7.2 — Real progress & achievements
> **As** Maya, **I want** to see my actual weekly activity and badges, **so that** I stay motivated.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | `dailyActivity` exists | `ProfileScreen.tsx` renders the `weekly` tab | A 7-day XP bar chart and a weekly XP total are shown. |
| AC2 | Progress data has loaded | Achievements render | 6 badges are evaluated live: `First Sign` (1 mastered), `5-Day Streak`, `Quick Learner` (100 XP), `Camera Pro` (5 practiced signs), `Roleplay Ready` (1 roleplay), `Unit Explorer` (2 units). Each shows `Unlocked` or a progress label such as `3/5`. |

### US-7.3 — Leaderboards
> **As** Maya, **I want** to compare myself with other learners, **so that** practice feels social.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Profile loads | `getLeaderboard(15)` runs | Up to 15 `users` documents ordered by `totalXP desc` are merged with Maya's live stats. |
| AC2 | Maya switches tabs (`Total XP`, `Day Streak`, `Signs Mastered`) | — | Rows re-sort by that metric, with ties broken by `totalXP`. |
| AC3 | Fewer than 5 real learners exist | The list renders | Benchmark learners (`COMMUNITY_BENCHMARK_LEARNERS`) fill the list. |
| AC4 | Maya taps another member | — | A modal opens with that member's badges. It tries `getUserProgress(uid)` and falls back to stats derived from XP if Firestore rules deny the read. |

### US-7.4 — Profile photo
> **As** Maya, **I want** to set a photo from my gallery or camera, **so that** others recognize me on leaderboards.

| # | Given | When | Then |
| :--- | :--- | :--- | :--- |
| AC1 | Maya opens `Edit` → gallery or camera | Permission is granted | `expo-image-picker` opens with `allowsEditing`, `aspect: [1, 1]`, `quality: 0.35`, and `base64: true`. |
| AC2 | The base64 data is `> 700_000` characters | — | A `Photo Too Large` alert appears and the photo is not applied. |
| AC3 | Maya saves | `updateUserProfile` runs | The `data:` URI is stored in Firestore `users/{uid}` and skipped for Firebase Auth `photoURL`, which has a URL length limit. |
| AC4 | Permission is denied | — | A `Permission Needed` alert appears. |

---

## Definition of Done (all stories)

- `npx tsc --noEmit` exits `0`.
- `node scripts/test-live-bridge.cjs` and `python -m unittest scripts/test_avatar_motion.py` pass, matching [ci.yml](../../.github/workflows/ci.yml).
- All user-facing strings are in English.
- The story's accessibility notes are reviewed against [03 — Accessibility Audit](03-accessibility-wcag-audit.md).
