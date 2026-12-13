# Feature Specification: 4-Stage ASL Pedagogy, Multimedia Lesson 1, Media-Sorted Dictionary & Flashcards

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-13  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Multimedia Lesson 1 & 4-Stage ASL Curriculum (Priority: P1)

A learner starts with **Lesson 1 (`intro`: Introduction to ASL)** structured into 3 rich multimedia modules featuring embedded local `.mp4` video + `SignAvatarPlayer` toggle, the **5 Parameters of ASL**, and English vs ASL Gloss comparisons, then progresses through structured vocabulary/alphabet units (`vocab_1..vocab_5`, `alphabet_1..alphabet_2`) with concept slides, 4-stage interactive quizzes, and AI camera readiness indicators.

**Why this priority**: Transforms SignBridge from a bare list of isolated word videos into genuine ASL pedagogy combining Deaf culture, spatial grammar, visual breakdown, and contextual sentence order.

**Independent Test**: Open `LearningPathScreen.tsx`, launch `intro`, toggle `Video` vs `Sign Avatar` inside Module 1–3, then open `vocab_1` (*Unit 1 · Everyday Essentials*) and complete concept slides, word breakdown (`SignParameters`), quiz (`QuizCard`), and sentence ordering (`LessonComplete` / `LessonSummaryScreen`).

**Acceptance Scenarios**:

1. **Given** `pathId === 'intro'` in `LessonScreen.tsx`, **When** opened, **Then** all 3 `INTRO_SLIDES` modules render clean English copy (zero emojis/slop), structured 5-parameter breakdown, and inline `Video` | `Sign Avatar` preview.
2. **Given** any core vocabulary unit (`vocab_1..vocab_5`), **When** signs load, **Then** `enrichSign(sign)` attaches `SignParameters` (`handshape`, `location`, `movement`, `nms`), `commonMistake`, `exampleSentence`, and `aiCameraSupported` (`ISLR_LABEL_SET_LOWER.has(...)`).
3. **Given** `LearningPathScreen.tsx`, **When** scrolled, **Then** the Header, Overall Completion bar, Studio cards, and sequential Unit cards scroll smoothly inside one unified `ScrollView` without clipping.

---

### User Story 2 - 5-Tier Media-Quality Sorted Dictionary & Phrase Visualizer (Priority: P1)

A learner browses `DictionaryScreen.tsx` to search single signs or full English phrases (`parseSentenceToASLGloss`), immediately finding signs backed by crisp local `.mp4` videos (`62` bundled) and 36-keyframe studio animations ranked ahead of unrecorded entries, with zero distracting numeric inventory clutter in the header.

**Why this priority**: Ensures learners and demo presenters always see real working video + Sign Avatar entries at the top of the Dictionary instead of empty placeholders.

**Independent Test**: Open `DictionaryScreen.tsx`, verify header omits raw sign-count clutter, observe `Tier 0` signs (`hello`, `morning`, `water`, `thankyou`, etc.) appear first, search a multi-word sentence to trigger `SentencePlayerModal.tsx`, and tap any card to open `VideoModal.tsx` (`Video` | `Sign Avatar`).

**Acceptance Scenarios**:

1. **Given** signs returned by `dictionary.service.ts`, **When** sorted in `DictionaryScreen.tsx`, **Then** `getMediaTier` orders items strictly: `Tier 0` (local `.mp4` + 36-kf Studio Avatar) → `Tier 1` (local `.mp4` + 18-kf Avatar) → `Tier 2` (any video) → `Tier 3` (Avatar only) → `Tier 4` (no media).
2. **Given** a multi-word English search query, **When** `parseSentenceToASLGloss` matches `>= 2` signs, **Then** the Sentence Visualizer banner opens `SentencePlayerModal.tsx` with sequential ASL playback.
3. **Given** bundled `assets/extracted_videos/` (`62` `.mp4`) and `assets/sign_thumbs/` (`62` `.jpg`), **When** rendered in lists or modals, **Then** `getVideoAsset` and `resolveSignThumbnail` load offline-first with Cloudinary fallback URL support.

---

### User Story 3 - Flashcard Spaced Review & Quiz Persistence (Priority: P2)

A learner launches Flashcard review for any unit (`FlashCardReviewScreen.tsx`), marks mastered vs unmastered cards using flip/video cards (`FlashCard.tsx`), and saves `FlashCardProgress` + quiz performance (`LessonSummaryScreen.tsx`, `FlashCardSummaryScreen.tsx`) to Firestore (`learning.service.ts`, `flashcard.service.ts`).

**Why this priority**: Reinforces memory retention for signs learned in guided units and records mastery counts consumed by Profile analytics.

**Independent Test**: Open `FlashCardReviewScreen.tsx` for `vocab_1`, swipe/mark signs as mastered/still learning, finish deck, and inspect persisted `FlashCardProgress` in `FlashCardSummaryScreen.tsx`.

**Acceptance Scenarios**:

1. **Given** a unit deck in `FlashCardReviewScreen.tsx`, **When** the learner completes review, **Then** `flashcardService.saveProgress` persists `masteredSignIds`, `unmasteredSignIds`, `totalReviews`, and `completionRate`.
2. **Given** quiz completion in `LessonScreen.tsx`, **When** transitioning to `LessonSummaryScreen.tsx`, **Then** `learningService.markLessonComplete` updates `completedLessons`, `lessonXP`, `quizScores`, and daily XP telemetry.

---

### Edge Cases

- Reference video validation drift: `scripts/verify_reference_videos.py` checks local `.mp4` clips through `islr_model.tflite` so curriculum units (`vocab_1..vocab_5`) prioritize model-verified clips without unexpected fallback.
- Local vs remote thumbnails: `signThumbMap.ts` prefers bundled static `require(...)` `.jpg` assets (`62` signs) and derives Cloudinary frame thumbnails only when `videoURL` is HTTPS and local asset is absent.

## Requirements

### Functional Requirements

- **FR-001**: `src/data/aslCurriculum.ts` MUST define `UNIT_GUIDES`, `AI_SUPPORTED_SIGN_IDS`, and `enrichSign(sign)` covering all core curriculum units (`vocab_1..vocab_5`, `alphabet_1..alphabet_2`, and topic metadata).
- **FR-002**: `src/screens/LessonScreen.tsx` MUST render the 3-module multimedia `INTRO_SLIDES` flow for `pathId === 'intro'` with embedded local video + `SignAvatarPlayer` support.
- **FR-003**: `src/screens/DictionaryScreen.tsx` MUST rank signs across 5 deterministic media quality tiers (`Tier 0..4`), omit numeric header clutter, and integrate `parseSentenceToASLGloss` + `SentencePlayerModal` + `VideoModal`.
- **FR-004**: `src/utils/videoMap.ts` and `src/utils/signThumbMap.ts` MUST resolve the `62` bundled offline `.mp4` clips and `.jpg` thumbnails synchronously without runtime dynamic `require` errors.
- **FR-005**: `src/services/flashcard.service.ts` and `src/services/learning.service.ts` MUST persist review mastery, lesson completion, quiz scores, and `dailyActivity` XP keyed by local calendar date.

### Key Entities

- **`Sign` & `SignParameters`** (`src/types/data.types.ts`): Dictionary entry with `parameters` (`handshape`, `location`, `movement`, `nms`), `commonMistake`, `exampleSentence`, and `aiCameraSupported`.
- **`LearningPath`, `UnitGuide`, `ConceptSlide`, `Lesson`**: Curriculum unit graph linking Firestore records with client-side rich pedagogy metadata.
- **`FlashCardProgress` & `Quiz`**: Per-unit flashcard mastery document and multi-choice/video quiz assessment.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `62` `.mp4` reference clips and `62` `.jpg` thumbnails resolve offline via `videoMap.ts` and `signThumbMap.ts` without network dependency.
- **SC-002**: `vocab_1` through `vocab_5` signs map to `AI_SUPPORTED_SIGN_IDS` (verified via `scripts/seed.cjs` + `scripts/verify_reference_videos.py`).
- **SC-003**: `npx tsc --noEmit` exits `0` across all curriculum, dictionary, lesson, and flashcard modules.
