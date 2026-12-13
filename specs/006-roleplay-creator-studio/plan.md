# Implementation Plan: Interactive Roleplay Studio, AI Gloss Tutor & Creator Studio

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Deliver interactive situational dialogue practice (`RoleplayHubScreen.tsx`, `RoleplaySessionScreen.tsx`) with Scenario Briefing gates, custom bundled PNG illustrations (`assets/illustrations/`), and an on-demand Gemini AI Gloss Tutor (`aiGlossTutor.service.ts`), paired with an unlimited Custom Deck Creator Studio (`CreatorStudioScreen.tsx`, `DeckEditorScreen.tsx`, `communityDeck.service.ts`) persisted in Firestore `community_decks`.

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`)
- **Primary Dependencies**: `firebase/firestore`, `react-native-vision-camera@4.7.3` + `useOnDeviceIslr` (`Spec 003`), `expo-av@16.0.8`, `@expo/vector-icons`, Google Gemini REST API
- **Storage**: Firestore collection `community_decks`; bundled `.png` illustrations in `assets/illustrations/`
- **Testing**: `npx tsc --noEmit`, `scripts/seedCommunityDecks.cjs` seeding check
- **Target Platform**: Android (`arm64-v8a`)
- **Constraints**: Zero-Native-Breakage; 100% English Anti-AI-Slop UI; no 15-sign deck limit

## Constitution Check

- **Principle I (Offline Practice Integration)**: PASS — Roleplay `Sign with Camera` and `Build Gloss` modes work offline using `useOnDeviceIslr`; AI Gloss Tutor isolates online calls behind graceful errors.
- **Principle III (Strict TypeScript)**: PASS — `CommunityDeck`, `CustomExercise`, `RoleplayScenario`, and `GlossTutorResponse` strictly typed.
- **Principle V (Anti-AI-Slop 100% English UI)**: PASS — Custom bundled illustrations (`roleplay_coffee.png`, `roleplay_home.png`, `roleplay_colors.png`, `studio_hub.png`) replace generic placeholders.

## Project Structure

### Documentation (this feature)

```text
specs/006-roleplay-creator-studio/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
├── contracts/
│   └── firestore-decks-tutor.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
assets/illustrations/
├── home_hero_asl.png
├── profile_cover.png
├── roleplay_coffee.png
├── roleplay_colors.png
├── roleplay_home.png
└── studio_hub.png

scripts/
└── seedCommunityDecks.cjs               # Seeds curated Public & Private community decks

src/
├── assets/illustrations.ts              # Static illustration requires & ROLEPLAY_THUMBNAILS map
├── data/roleplayScenarios.ts            # 3 multi-turn scenarios (morning_cafe, visiting_home, color_preference)
├── services/
│   ├── aiGlossTutor.service.ts          # Gemini/OpenRouter English -> ASL Gloss + NMM explainer
│   └── communityDeck.service.ts         # Firestore CRUD, cloning, likes & autoGenerateExercises
└── screens/
    ├── RoleplayHubScreen.tsx            # Scenario cards with difficulty, XP reward & artwork
    ├── RoleplaySessionScreen.tsx        # Scenario Briefing gate + Camera / Build Gloss + AI Tutor
    ├── CreatorStudioScreen.tsx          # Public Community / My Decks browser & clone-to-private flow
    └── DeckEditorScreen.tsx             # Unlimited sign picker, sentence search & custom Q&A builder
```
