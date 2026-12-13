# Data Model: Interactive Roleplay Studio & Creator Studio

## 1. Interactive Roleplay (`src/data/roleplayScenarios.ts`)

- **`ScenarioDifficulty`**: `'Beginner' | 'Elementary'`
- **`RoleplayTurn`**: Dialogue turn containing partner prompt, `stepTitle`, `targetSignId` (validated inside `ISLR_LABEL_SET_LOWER`), `expectedGlossOrder: string[]`, and `glossChipPool: string[]`.
- **`RoleplayScenario`**: `{ id, title, subtitle, difficulty, xpReward, turns: RoleplayTurn[] }`:
  - `morning_cafe` (*Morning Coffee Shop*, `Beginner`, `25 XP`, targets: `hello`, `water`, `thankyou`)
  - `visiting_home` (*Visiting a Friend's Home*, `Beginner`, `25 XP`, targets: `like`, `yes`, `thankyou`)
  - `color_preference` (*Picking Favorite Colors*, `Elementary`, `25 XP`, targets: `like`, `blue`, `thankyou`)

## 2. AI Gloss Tutor (`src/services/aiGlossTutor.service.ts`)

- **`GlossTutorToken`**: `{ gloss: string; signId: string; available: boolean }`
- **`GlossTutorResult`**: `{ aslGloss: string; tokens: GlossTutorToken[]; facialExpression: string; grammarNote: string; provider: 'gemini' | 'openrouter' }`
- **`GlossTutorResponse`**: Discriminated union `{ ok: true; result: GlossTutorResult } | { ok: false; error: string; isOffline: boolean }`.

## 3. Creator Studio & Community Decks (`src/types/data.types.ts`, `src/services/communityDeck.service.ts`)

- **`CustomExercise`**: `{ id, type: 'camera_practice' | 'multiple_choice' | 'gloss_order', prompt, targetSignId, options?, glossTokens? }`
- **`CommunityDeck`** (Firestore `community_decks`):
  - `id`, `title`, `description`, `authorId`, `authorName`, `isPublic`
  - `tags[]`, `signIds[]` (unbounded beyond minimum threshold `MIN_SIGNS`), `aiReadyCount`, `exercises: CustomExercise[]`
  - `likesCount`, `likedBy[]`, `practiceCount`, `createdAt`, `updatedAt`
- **`VERIFIED_DEMO_SIGN_IDS`** (`14` verified signs): `hello`, `please`, `thankyou`, `yes`, `no`, `drink`, `water`, `sleep`, `home`, `like`, `red`, `blue`, `green`, `morning`.
- **`CreateDeckInput` / `UpdateDeckInput` / `PublicDeckFilter`**: Input contracts for Firestore deck mutations and filtered discovery (`search`, `aiReadyOnly`).
- **`CustomDeckLaunchParam`**: `{ deckId?: string; title: string; signIds: string[] }` passed when launching Practice from Creator Studio.
