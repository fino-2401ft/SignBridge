# Tasks: Interactive Roleplay Studio, AI Gloss Tutor & Creator Studio

**Feature**: `006-roleplay-creator-studio` | **Status**: All tasks verified complete against current `src/` and `scripts/`.

## Phase 1: Interactive Roleplay & Briefing Flow

- [x] T001 Define `ROLEPLAY_SCENARIOS` (`morning_cafe`, `visiting_home`, `color_preference`) in `src/data/roleplayScenarios.ts` using offline ISLR-250 targets.
- [x] T002 Bundle custom `.png` illustrations in `assets/illustrations/` and map them via `ILLUSTRATIONS` and `ROLEPLAY_THUMBNAILS` in `src/assets/illustrations.ts`.
- [x] T003 Implement `RoleplayHubScreen.tsx` and `RoleplaySessionScreen.tsx` featuring the Scenario Briefing gate (`hasStarted`), offline `Sign with Camera` (`useOnDeviceIslr`), and interactive `Build Gloss` chip validation.

## Phase 2: AI Gloss Tutor

- [x] T004 Implement `src/services/aiGlossTutor.service.ts` (`translateToAslGloss`) with Gemini cascade + OpenRouter routing, Markdown-fence stripping, `available` token tagging, and NMM facial/grammar guidance.

## Phase 3: Unlimited Creator Studio & Firestore Community Sharing

- [x] T005 Implement `src/services/communityDeck.service.ts` (`VERIFIED_DEMO_SIGN_IDS`, `countAiReadySigns`, `autoGenerateExercises`, `createDeck`, `updateDeck`, `deleteDeck`, `getMyDecks`, `getPublicDecks`, `toggleLikeDeck`, `cloneDeckToMyDecks`).
- [x] T006 Implement `src/screens/CreatorStudioScreen.tsx` and `src/screens/DeckEditorScreen.tsx` with unlimited deck sign selection, multi-word/sentence search filtering, custom `multiple_choice` / `gloss_order` questions, and `Public`/`Private` sharing toggles.
- [x] T007 Seed initial public and private showcase decks via `scripts/seedCommunityDecks.cjs` (`aiReadyCount` verified).
