# Feature Specification: Core Authentication, 5-Tab Navigation Shell, AI Q&A Assistant & v1 ML Baseline

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-13  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Authentication & Persistent Profile Hydration (Priority: P1)

A learner launches SignBridge, authenticates via Firebase Email/Password or native Google Sign-In, and immediately sees their persisted identity, role, avatar photo URI, XP, and streak state synchronized between Firebase Authentication, Firestore (`users/{uid}`), and Zustand (`useAuthStore`).

**Why this priority**: Every personalized feature (learning progress, early unit unlocks, custom decks, leaderboards) relies on a deterministic, persistent `AuthUser` + `UserProfile` session across app cold starts.

**Independent Test**: Sign in via `LoginScreen.tsx` (Email/Password or Google Sign-In), inspect `users/{uid}` in Firestore, restart the app, and verify `AppNavigator.tsx` routes directly to `MainApp` (`HomeScreen.tsx`) with hydrated profile state.

**Acceptance Scenarios**:

1. **Given** an unauthenticated session, **When** the app launches, **Then** `AppNavigator.tsx` renders `WelcomeScreen` and `LoginScreen` inside the `Auth` flow without flashing protected tabs.
2. **Given** an authenticated learner, **When** `subscribeToAuthState` fires in `auth.service.ts`, **Then** `getUserProfile(uid)` hydrates `UserProfile` (including long `data:image/jpeg;base64,...` avatars saved in Firestore when omitted from Firebase Auth `photoURL`).
3. **Given** an admin account (`role: 'ADMIN'`), **When** navigating from Profile/Settings, **Then** `AdminPanelScreen.tsx` exposes administrative curriculum/user inspection via `admin.service.ts`.

---

### User Story 2 - 5-Tab Mobile Shell & Home Featured Discovery (Priority: P1)

Once signed in, the learner navigates cleanly through a 5-tab bottom bar (`Home`, `Learn`, `Practice`, `Translate`, `Profile`) plus modal/stack destinations (`Dictionary`, `Lesson`, `FlashCardReview`, `RoleplayHub`, `CreatorStudio`, `Notifications`, `HelpSupport`, `PrivacyPolicy`, `AdminPanel`) styled in an Anti-AI-Slop `#F8FAFC` / `#FFFFFF` / `#0EA5E9` palette.

**Why this priority**: Consolidates the entire SignBridge workflow into an intuitive, uncluttered mobile layout with zero horizontal tab clipping on Android screens (verified on Samsung Galaxy S23).

**Independent Test**: Navigate across all 5 bottom tabs and open both the Featured **ASL Dictionary** card and Featured **Interactive Roleplay** card directly from `HomeScreen.tsx`.

**Acceptance Scenarios**:

1. **Given** `MainTabNavigator` in `AppNavigator.tsx`, **When** viewed on a portrait Android phone, **Then** all 5 tabs (`Home`, `Learn`, `Practice`, `Translate`, `Profile`) fit within viewport bounds without overflow or clipping.
2. **Given** `HomeScreen.tsx`, **When** loaded, **Then** the user sees a Featured **ASL Dictionary** card (with quick thumbnails and search CTA), a Daily Sign prompt, and a Featured **Interactive Roleplay** card (`3 Scenarios`, `Start Roleplay` CTA).
3. **Given** the `HelpSupportScreen.tsx` or Profile quick trigger, **When** the learner opens AI support or informational pages, **Then** `HelpSupportScreen.tsx`, `NotificationsScreen.tsx`, and `PrivacyPolicyScreen.tsx` render 100% English content cleanly.

---

### User Story 3 - Multi-Provider AI Q&A Assistant & Historical v1 ML Baseline (Priority: P2)

Learners can ask ASL grammar, sign execution, and Deaf culture questions in the AI Assistant (`ai.service.ts`), while historical v1 WLASL 24-class BiLSTM server artifacts (`ai_model/`, `models/best_bilstm.pth`, `scripts/ai_websocket_server.py`) remain documented as the architectural baseline that motivated SignBridge v2's on-device migration.

**Why this priority**: Keeps conversational ASL tutoring responsive on free-tier Gemini keys while preserving full provenance of the v1 → v2 engineering evolution.

**Independent Test**: Call `askAI` / `askGemini` with a Google AI Studio key (`!sk-or-`) vs OpenRouter key (`sk-or-`), and inspect v1 vs v2 benchmarks in `docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md`.

**Acceptance Scenarios**:

1. **Given** `EXPO_PUBLIC_GEMINI_API_KEY` NOT starting with `sk-or-`, **When** `askGemini` runs, **Then** it routes directly to Google Gemini REST API (`gemini-3.5-flash-lite`) rather than failing on an OpenRouter quota error.
2. **Given** an OpenRouter key starting with `sk-or-`, **When** `askGemini` runs, **Then** it routes to `https://openrouter.ai/api/v1/chat/completions` (`google/gemini-2.5-flash`).
3. **Given** an unconfigured key or network drop, **When** the user asks a question, **Then** `ai.service.ts` returns a clean error state without crashing `HomeScreen` or `HelpSupportScreen`.

---

### Edge Cases

- Firebase Auth `updateProfile` enforces URL length limits and rejects large base64 `data:` strings: `auth.service.ts` strips `data:` URIs from Auth `updateProfile` while persisting the full base64 URI to Firestore `users/{uid}`.
- Unconfigured Google Play Services or cancelled Google Sign-In prompt: `signInWithGoogle` surfaces actionable auth state without crashing `LoginScreen.tsx`.
- Legacy v1 `ai_model/` WebSocket server: Deprecated in default live Android flows (`TranslationScreen` / `PracticeScreen` run 100% offline via Spec `003`), kept strictly for baseline reproducibility and academic comparison.

## Requirements

### Functional Requirements

- **FR-001**: System MUST configure Firebase App, Auth, and Firestore via `src/config/firebase.ts` using `EXPO_PUBLIC_FIREBASE_*` environment variables (never hardcoded committed secrets).
- **FR-002**: `src/services/auth.service.ts` MUST support Email/Password sign-up/sign-in, `configureGoogleSignIn()`, `signInWithGoogle()`, `subscribeToAuthState()`, `getUserProfile()`, and `updateUserProfile()`.
- **FR-003**: `src/navigation/AppNavigator.tsx` MUST provide `Auth` screens (`Welcome`, `Login`), a 5-tab `MainTabNavigator` (`Home`, `Learn`, `Practice`, `Translate`, `Profile`), and full typed stack navigation to secondary screens.
- **FR-004**: `src/services/ai.service.ts` MUST automatically route between OpenRouter (`sk-or-*` → `google/gemini-2.5-flash`) and direct Google Gemini REST (`gemini-3.5-flash-lite`).
- **FR-005**: `src/screens/HomeScreen.tsx` MUST feature prominent cards for **ASL Dictionary** and **Interactive Roleplay** alongside quick navigation actions in `#F8FAFC` / `#FFFFFF` / `#0EA5E9`.
- **FR-006**: All user-facing text, navigation labels, notifications, and error states MUST be 100% English.

### Key Entities

- **`AuthUser` & `UserProfile`** (`src/types/auth.types.ts`): Session user and persisted Firestore document (`uid`, `displayName`, `email`, `photoURL`, `createdAt`, `totalXP`, `streakDays`, `lastActiveDate`, `phoneNumber?`, `role?`).
- **`AuthStore`** (`src/store/authStore.ts`): Zustand store managing `user`, `profile`, and `status: AuthStatus`.
- **`ChatMessage`** (`src/services/ai.service.ts`): Structured role/content turn passed into `askGemini` / `askAI`.

## Success Criteria

### Measurable Outcomes

- **SC-001**: TypeScript strict check `npx tsc --noEmit` exits `0` across all auth, navigation, theme, and service modules.
- **SC-002**: Cold launch auth hydration resolves `Welcome` or `MainApp` deterministically without white-screen hangs or uncaught promise rejections.
- **SC-003**: `0` Vietnamese UI strings or raw committed secrets appear across `src/config/`, `src/services/auth.service.ts`, `src/services/ai.service.ts`, and navigation/home screens.
