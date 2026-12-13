# Tasks: 4-Stage ASL Pedagogy, Multimedia Lesson 1, Media-Sorted Dictionary & Flashcards

**Feature**: `002-asl-curriculum-dictionary-flashcards` | **Status**: All tasks verified complete against current `src/` and `assets/`.

## Phase 1: Curriculum Data & Local Media Asset Maps

- [x] T001 Define pedagogical interfaces (`Sign`, `SignParameters`, `ConceptSlide`, `UnitGuide`, `LearningPath`, `Lesson`, `FlashCardProgress`, `Quiz`) in `src/types/data.types.ts`.
- [x] T002 Implement `UNIT_GUIDES`, `AI_SUPPORTED_SIGN_IDS`, and `enrichSign` in `src/data/aslCurriculum.ts`, and synchronize seed order via `scripts/seed.cjs`.
- [x] T003 Bundle `62` local reference `.mp4` clips (`assets/extracted_videos/`) and `62` `.jpg` thumbnails (`assets/sign_thumbs/`) with static maps `src/utils/videoMap.ts` and `src/utils/signThumbMap.ts`.
- [x] T004 Audit local reference clips through `islr_model.tflite` using `scripts/verify_reference_videos.py`.

## Phase 2: Multimedia Lesson 1, Guided Units & Flashcards

- [x] T005 Redesign `LessonScreen.tsx` for `intro` (3 multimedia `INTRO_SLIDES` modules with local `.mp4` + `SignAvatarPlayer` toggle, 5 ASL Parameters, and Gloss comparison) and 4-stage vocabulary lessons (`QuizCard.tsx`, `LessonComplete.tsx`).
- [x] T006 Update `LearningPathScreen.tsx` so Header, Overall Completion bar, Studio hub cards, and sequential units scroll inside a single viewport-friendly `ScrollView`.
- [x] T007 Implement `src/services/flashcard.service.ts`, `FlashCard.tsx`, `FlashCardReviewScreen.tsx`, `FlashCardSummaryScreen.tsx`, and `LessonSummaryScreen.tsx`.

## Phase 3: Media-Sorted Dictionary & Sentence Visualizer

- [x] T008 Implement `src/services/dictionary.service.ts` and `src/hooks/useDictionary.ts` (`useSignsList`, `useSignSearch`, `useDailySigns`, `useCategories`).
- [x] T009 Implement `src/utils/aslGrammarParser.ts` (`parseSentenceToASLGloss`) and `src/components/ui/SentencePlayerModal.tsx`.
- [x] T010 Upgrade `src/screens/DictionaryScreen.tsx` with 5-tier media sorting (`getMediaTier` 0..4), `AI Avatar` filter chip, hidden numeric inventory count clutter, and unified `VideoModal.tsx` (`Video` | `Sign Avatar`).
