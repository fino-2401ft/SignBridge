# Contracts: Firestore `community_decks` & AI Gloss Tutor (`006-roleplay-creator-studio`)

## 1. Firestore Collection: `community_decks` (`src/services/communityDeck.service.ts`)

- **Document Schema**: Matches `CommunityDeck` (`id`, `title`, `description`, `authorId`, `authorName`, `isPublic`, `tags`, `signIds`, `aiReadyCount`, `exercises`, `likesCount`, `likedBy`, `practiceCount`, `createdAt`, `updatedAt`).
- **Mutation & Access Contracts**:
  - `createDeck`: Sets `isPublic`, computes `aiReadyCount` (`countAiReadySigns`), and fills `exercises` via `autoGenerateExercises` when empty.
  - `updateDeck` & `deleteDeck`: Enforces ownership guard (`existing.authorId === userId`) before mutating or removing the document.
  - `cloneDeckToMyDecks`: Duplicates any public deck into caller's private library (`isPublic: false`, `title: "<Base> (Saved)"`, reset `likesCount: 0`, `likedBy: []`).
  - `toggleLikeDeck`: Atomically updates `likedBy` (`arrayUnion`/`arrayRemove`) and `likesCount`.

## 2. AI Gloss Tutor JSON Contract (`src/services/aiGlossTutor.service.ts`)

- **Model Cascade**: `['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite']` (automatically skips HTTP `404`; routes `sk-or-*` keys to OpenRouter `google/gemini-2.0-flash-001`).
- **Expected JSON Response**:
  ```json
  {
    "aslGloss": "MORNING DRINK WATER PLEASE",
    "tokens": [
      { "gloss": "MORNING", "signId": "morning" },
      { "gloss": "DRINK", "signId": "drink" },
      { "gloss": "WATER", "signId": "water" },
      { "gloss": "PLEASE", "signId": "please" }
    ],
    "facialExpression": "Raised eyebrows for polite request with relaxed head nod.",
    "grammarNote": "Time markers like MORNING precede the main action in ASL."
  }
  ```
- **Sanitization & Tolerance**: `stripMarkdownFences` + outer `{ ... }` JSON extraction handles prose-wrapped LLM outputs; `availableSet.has(signId)` flags which tokens can be demonstrated visually inside SignBridge.
