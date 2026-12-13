# Implementation Plan: 4-Stage ASL Pedagogy, Multimedia Lesson 1, Media-Sorted Dictionary & Flashcards

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Upgrade SignBridge learning content and dictionary UX from static isolated word lists to structured 4-stage ASL pedagogy (`LessonScreen.tsx`, `aslCurriculum.ts`), a 3-module multimedia onboarding lesson (`intro`), a 5-tier media-quality-sorted Dictionary (`DictionaryScreen.tsx`) backed by `62` local `.mp4` + `.jpg` assets, English-to-ASL phrase visualization (`SentencePlayerModal.tsx`), and Firestore-synced Flashcard mastery (`flashcard.service.ts`).

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`), Node.js / Python scripts (seeding & reference clip auditing)
- **Primary Dependencies**: `expo-av@16.0.8`, `firebase` (Firestore), `zustand`, `@expo/vector-icons`
- **Storage**: Firestore collections (`learningPaths`, `lessons`, `signs`, `flashcardProgress`, `userProgress`), static bundled `.mp4` (`assets/extracted_videos/`, `62` files) and `.jpg` (`assets/sign_thumbs/`, `62` files)
- **Testing**: `npx tsc --noEmit`, `scripts/verify_reference_videos.py`
- **Target Platform**: Android (`arm64-v8a`) offline-capable media playback with Cloudinary HTTPS fallback
- **Constraints**: Zero dynamic `require(...)` calls (all local video/thumb assets statically mapped via `generate_videomap.js`); 100% English UI copy

## Constitution Check

- **Principle I (Offline-First Media & Resilience)**: PASS — `62` sign videos and thumbnails bundle directly in `assets/` with offline `SignAvatarPlayer` fallback in `VideoModal.tsx`.
- **Principle III (Strict TypeScript)**: PASS — Strongly typed `UnitGuide`, `SignParameters`, `FlashCardProgress`, and `Quiz` interfaces in `src/types/data.types.ts`.
- **Principle V (Anti-AI-Slop 100% English UI)**: PASS — Concept slides, 5-parameter labels, and Dictionary cards render 100% English content cleanly.

## Project Structure

### Documentation (this feature)

```text
specs/002-asl-curriculum-dictionary-flashcards/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
assets/
├── extracted_videos/                    # 62 bundled ASL reference .mp4 clips
└── sign_thumbs/                         # 62 extracted .jpg thumbnails

scripts/
├── generate_videomap.js                 # Generates static videoMap.ts asset require table
├── seed.cjs                             # Seeds learningPaths, lessons, and signs to Firestore
└── verify_reference_videos.py           # Evaluates local .mp4 clips through islr_model.tflite

src/
├── types/data.types.ts                  # Sign, LearningPath, UnitGuide, Lesson, FlashCardProgress, Quiz
├── data/aslCurriculum.ts                # UNIT_GUIDES, enrichSign, AI_SUPPORTED_SIGN_IDS
├── hooks/useDictionary.ts               # useSignsList, useSignSearch, useDailySigns, useCategories
├── services/
│   ├── dictionary.service.ts            # Firestore & offline enriched Sign queries
│   ├── learning.service.ts              # Lesson completion, quiz scores & XP activity tracking
│   └── flashcard.service.ts             # Per-unit FlashCardProgress persistence
├── utils/
│   ├── videoMap.ts                      # Static require table for 62 local .mp4 videos
│   ├── signThumbMap.ts                  # Static require table for 62 local .jpg thumbs + Cloudinary URL helper
│   └── aslGrammarParser.ts              # parseSentenceToASLGloss for Dictionary phrase playback
├── components/
│   ├── lesson/
│   │   ├── FlashCard.tsx
│   │   ├── LessonComplete.tsx
│   │   └── QuizCard.tsx
│   └── ui/
│       ├── VideoModal.tsx               # Unified Video | Sign Avatar bottom-bar player modal
│       ├── VideoPlayerCard.tsx
│       └── SentencePlayerModal.tsx      # Sequential ASL sentence visualizer modal
└── screens/
    ├── LearningPathScreen.tsx           # Full-page ScrollView path, studio cards & sequential units
    ├── LessonScreen.tsx                 # Multimedia Lesson 1 (3 modules) + 4-stage sign lessons & quizzes
    ├── LessonSummaryScreen.tsx
    ├── DictionaryScreen.tsx             # 5-tier media-sorted ASL Dictionary
    ├── FlashCardReviewScreen.tsx
    └── FlashCardSummaryScreen.tsx
```
