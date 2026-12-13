# Feature Specification: Interactive Roleplay Studio, AI Gloss Tutor & Creator Studio

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-13  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Multi-Turn Interactive Roleplay with Scenario Briefing (Priority: P1)

A learner launches **Interactive Roleplay** (from `HomeScreen`, `LearningPathScreen`, `PracticeScreen -> Roleplay`, or `ProfileScreen`), selects one of three real-world dialogues (`Morning Coffee Shop`, `Visiting a Friend's Home`, `Picking Favorite Colors`), reviews the **Scenario Briefing** gate before starting, responds turn-by-turn via offline **Sign with Camera** (`useOnDeviceIslr`) or interactive **Build Gloss** chips, and earns `+25 XP` upon completion.

**Why this priority**: Bridges isolated sign memorization into contextual real-world dialogue with immediate visual cues and dual-mode accessibility.

**Independent Test**: Navigate to `RoleplayHubScreen.tsx`, open `Morning Coffee Shop` (`morning_cafe`), inspect the Briefing overview, tap Start (`hasStarted = true`), complete turns (`hello`, `water`, `thankyou`) via Camera or `Build Gloss`, and verify XP completion.

**Acceptance Scenarios**:

1. **Given** any scenario in `ROLEPLAY_SCENARIOS`, **When** `RoleplaySessionScreen.tsx` opens, **Then** a dedicated Scenario Briefing card displays dialogue context, target vocabulary preview, and illustration artwork (`ROLEPLAY_THUMBNAILS`) before camera/turn timers start (`hasStarted === false`).
2. **Given** an active turn, **When** the learner selects `Sign with Camera`, **Then** `useOnDeviceIslr` + `LiveCameraHud` recognizes the target ISLR sign offline; if the user selects `Build Gloss`, interactive token chips validate exact `expectedGlossOrder`.
3. **Given** all turns complete, **When** finishing the scenario, **Then** proportional/full XP (`xpReward: 25`) updates user progress cleanly without crashes.

---

### User Story 2 - AI Gloss Tutor (English → ASL Gloss + NMM Cues) (Priority: P2)

During roleplay or sentence planning, a learner enters a custom English phrase into the **AI Gloss Tutor** (`aiGlossTutor.service.ts`), which calls Gemini (`['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite']`) or OpenRouter (`google/gemini-2.0-flash-001`) to produce structured `ASL Gloss`, mapped dictionary tokens (`available` status), eyebrow/head `facialExpression` NMM advice, and grammatical notes.

**Why this priority**: Helps learners understand why English sentences drop linking verbs (`is/am/are`) and reorder into ASL Topic-Comment syntax before signing.

**Independent Test**: Invoke `translateToAslGloss(phrase, availableSet)` with a valid API key and verify Markdown-fenced JSON cleanup, token availability tagging, and non-manual marker guidance.

**Acceptance Scenarios**:

1. **Given** an English sentence in `RoleplaySessionScreen`, **When** submitted to `translateToAslGloss`, **Then** response JSON parses cleanly (stripping any Markdown code fences) into `{ aslGloss, tokens[], facialExpression, grammarNote }`.
2. **Given** network disconnection or missing API key, **When** invoked, **Then** `translateToAslGloss` returns `{ ok: false, error, isOffline }` cleanly without throwing unhandled exceptions.

---

### User Story 3 - Unlimited Creator Studio & Community Deck Sharing (Priority: P1)

A learner or instructor opens **Creator Studio** (`CreatorStudioScreen.tsx`), explores curated **Public Community Decks** (seeded via `scripts/seedCommunityDecks.cjs` and user-shared decks in Firestore `community_decks`), saves public decks privately (`cloneDeckToMyDecks` → `"<Title> (Saved)"`), creates/edits unlimited-size custom decks (`DeckEditorScreen.tsx` without an artificial 15-sign cap) with multi-word/sentence search, toggles Public/Private visibility, and launches any custom deck directly into **Practice -> Units**.

**Why this priority**: Enables learners and deaf educators to compose, share, and drill personalized real-world vocabulary sets using offline AI camera verification.

**Independent Test**: Open `CreatorStudioScreen.tsx`, switch `Community` vs `My Decks`, clone a public deck, create a new deck in `DeckEditorScreen.tsx` using a multi-word search query (e.g., `"go home sleep"`), select verified signs (`VERIFIED_DEMO_SET`), save, and launch into `PracticeScreen`.

**Acceptance Scenarios**:

1. **Given** `DeckEditorScreen.tsx`, **When** typing a sentence like `"I want to go home to sleep"`, **Then** filler-word filtering isolates meaningful tokens (`go`, `home`, `sleep`) and ranks `VERIFIED_DEMO_SET` + `aiCameraSupported` signs at the top without a 15-sign cap.
2. **Given** `communityDeckService.createDeck` or `updateDeck`, **When** toggled `Public` vs `Private`, **Then** only `authorId === userId` may edit or delete private/owned decks while `getPublicDecks` exposes public decks with `aiReadyOnly` & text filters.
3. **Given** any saved/cloned deck launched from `CreatorStudioScreen`, **When** navigated with `customDeck` param, **Then** `PracticeScreen.tsx` switches automatically to `Units` mode with all auto-generated `camera_practice` and custom `multiple_choice` / `gloss_order` exercises.

---

### Edge Cases

- Non-owner attempts to update or delete another user's `community_decks` document: `communityDeckService` validates `existing.authorId !== userId` client-side alongside Firestore security isolation.
- Missing scenario artwork fallback: `illustrations.ts` maps both short IDs (`morning_cafe`) and legacy aliases (`coffee_shop_greeting`) in `ROLEPLAY_THUMBNAILS` to local `.png` assets.

## Requirements

### Functional Requirements

- **FR-001**: `src/data/roleplayScenarios.ts` MUST define multi-turn scenarios (`morning_cafe`, `visiting_home`, `color_preference`) aligned with `AI_SUPPORTED_SIGN_IDS`.
- **FR-002**: `src/screens/RoleplaySessionScreen.tsx` MUST enforce a Scenario Briefing gate (`hasStarted`) and support both offline `Sign with Camera` (`useOnDeviceIslr`) and `Build Gloss` chip validation.
- **FR-003**: `src/services/aiGlossTutor.service.ts` MUST parse Gemini/OpenRouter JSON responses safely into `GlossTutorResult` (`aslGloss`, `tokens[]`, `facialExpression`, `grammarNote`).
- **FR-004**: `src/screens/CreatorStudioScreen.tsx` and `src/screens/DeckEditorScreen.tsx` MUST support multi-word search, quality-ranked sign selection without a 15-sign limit, custom `multiple_choice` / `gloss_order` questions, and `Public`/`Private` toggles.
- **FR-005**: `src/services/communityDeck.service.ts` MUST implement CRUD (`createDeck`, `getDeckById`, `updateDeck`, `deleteDeck`), `getMyDecks`, `getPublicDecks`, `toggleLikeDeck`, `incrementPracticeCount`, and `cloneDeckToMyDecks`.

### Key Entities

- **`RoleplayScenario` & `RoleplayTurn`** (`src/data/roleplayScenarios.ts`): Structured partner prompt, expected ASL gloss order, target ISLR `signId`, gloss chip pool, and `xpReward`.
- **`GlossTutorResponse` & `GlossTutorResult`** (`src/services/aiGlossTutor.service.ts`): Typed discriminated union for online tutor results vs structured errors.
- **`CommunityDeck` & `CustomExercise`** (`src/types/data.types.ts`): Firestore `community_decks` schema supporting likes, AI-ready counters, public flags, and mixed exercises.

## Success Criteria

### Measurable Outcomes

- **SC-001**: All `3` curated Roleplay scenarios use `AI_SUPPORTED_SIGN_IDS` targets (`hello`, `water`, `thankyou`, `like`, `yes`, `blue`) verified against the offline ISLR-250 model.
- **SC-002**: `VERIFIED_DEMO_SIGN_IDS` (`14` verified local+ISLR signs) populate seeded public decks via `scripts/seedCommunityDecks.cjs`.
- **SC-003**: `npx tsc --noEmit` exits `0` with `100%` English UI copy across Roleplay and Creator Studio screens.
