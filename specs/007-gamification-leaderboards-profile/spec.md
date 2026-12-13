# Feature Specification: Gamification, XP Early Unlock, Leaderboards & Native Profile Avatar

**Feature Branch**: `docs/spec-007-gamification-profile`  
**Created**: 2026-12-14  
**Status**: Implemented & Verified (spec documents existing code in `src/`)  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Spend 100 XP to Unlock a Unit Early (Priority: P1)

A learner who already knows some ASL opens the **Learn** tab (`LearningPathScreen.tsx`), sees that a later unit is locked because the previous unit is not completed, and spends `100 XP` to unlock it immediately. The unlocked unit then becomes available in both the **Learn** and **Practice** tabs.

**Why this priority**: Strict linear unlocking frustrates returning or advanced learners. Turning earned XP into a spendable currency gives XP real value and keeps motivated learners moving forward.

**Independent Test**: Sign in with an account holding `>= 100` XP, open `LearningPathScreen.tsx`, tap `Unlock · 100 XP` on a locked unit, confirm the dialog, then verify the unit is open in Learn and in Practice (`Units` mode), `totalXP` dropped by `100`, and `unlockedPaths` contains the unit ID in Firestore `userProgress/{uid}`.

**Acceptance Scenarios**:

1. **Given** a locked unit (`index > 0`, previous unit not in `completedPaths`, unit not in `unlockedPaths`) and `totalXP >= 100`, **When** the learner taps `Unlock · 100 XP` and confirms `Unlock (100 XP)`, **Then** `useProgress().unlockPathWithXP(pathId, 100)` calls `learningService.unlockPathWithXP`, which writes `unlockedPaths: arrayUnion(pathId)` and `totalXP: increment(-100)` to `userProgress/{uid}` and syncs `-100` to `users/{uid}.totalXP`.
2. **Given** `totalXP < 100`, **When** the learner taps the unlock button, **Then** a `Not Enough XP` alert explains the `100 XP` requirement and no Firestore write happens.
3. **Given** a unit ID in `unlockedPaths`, **When** `PracticeScreen.tsx` evaluates `isUnitLocked(path)`, **Then** the unit is treated as unlocked.
4. **Given** the Firestore write fails, **When** `unlockPathWithXP` resolves `false`, **Then** an `Unlock Failed` alert is shown and the local store is not changed.

---

### User Story 2 - Real Progress Statistics, Analytics & 6 Achievements (Priority: P2)

A learner opens the **Profile** tab (`ProfileScreen.tsx`) and sees real numbers from Firestore: Signs Learned, Day Streak, Total XP, a 7-day XP bar chart, recent quiz and AI camera accuracy, and 6 achievement badges that unlock automatically as progress grows.

**Why this priority**: Honest, visible progress is the main habit-building signal for hearing learners (persona **Maya**). Every number must come from stored activity, never from placeholder data.

**Independent Test**: Complete one lesson and one AI Practice sign, then open Profile and verify the stats card, today's bar in `7-Day XP`, the `Scores` tab entries, and the achievement progress labels change accordingly.

**Acceptance Scenarios**:

1. **Given** `progress.dailyActivity` keyed by local `YYYY-MM-DD`, **When** the `7-Day XP` tab renders, **Then** 7 bars (6 days ago through today) show the XP of each day and a `+N XP` weekly total.
2. **Given** `progress.quizScores` and `progress.practiceAccuracyHistory` (last `12` entries kept), **When** the `Scores` tab renders, **Then** up to `6` entries (quiz scores first, then the latest AI camera confidences) show with pass/fail at `>= 60%` and an average badge.
3. **Given** live progress, **When** achievements render, **Then** `ACHIEVEMENTS_DATA` evaluates exactly 6 rules: `First Sign` (`>= 1` mastered sign), `5-Day Streak` (`streakDays >= 5`), `Quick Learner` (`totalXP >= 100`), `Camera Pro` (`practicedSigns.length >= 5`), `Roleplay Ready` (`completedRoleplays.length >= 1`), `Unit Explorer` (`completedPaths.length >= 2`); each shows `Unlocked` or a progress label such as `3/5`.
4. **Given** the learner's last practice date is neither today nor yesterday, **When** `useProgress` loads progress, **Then** `streakDays` is reset to `0` in Firestore and the store.

---

### User Story 3 - Three Community Leaderboards & Member Badges Modal (Priority: P2)

A learner compares themself with other learners on three leaderboards (`Total XP`, `Day Streak`, `Signs Mastered`), sees their own rank, and taps any member to open a **Learner Achievements** modal with that member's level, stats and badges.

**Why this priority**: Social comparison adds motivation on top of personal streaks and gives the Profile tab a community dimension.

**Independent Test**: Open Profile, switch between the 3 leaderboard tabs, verify the `Rank #N` pill, toggle `View All N Learners` / `Show Top 5`, and tap a member row to open the modal.

**Acceptance Scenarios**:

1. **Given** Profile mounts, **When** `getLeaderboard(15)` runs, **Then** up to `15` `users` documents ordered by `totalXP desc` are merged with the current learner's live stats from `useProgress`.
2. **Given** a selected tab, **When** rows render, **Then** they are sorted by `totalXP`, `streakDays` or `signsLearned`, with ties broken by `totalXP`, and the first 5 rows are shown until the learner taps `View All N Learners`.
3. **Given** fewer than `5` real entries, **When** the list renders, **Then** `COMMUNITY_BENCHMARK_LEARNERS` (5 sample learners with `isBenchmark: true`) fill the list.
4. **Given** the learner taps a non-benchmark member, **When** the modal opens, **Then** `learningService.getUserProgress(uid)` is attempted, and if it fails (for example, blocked by Firestore rules) the modal falls back to stats derived from XP.

---

### User Story 4 - Native Gallery / Camera Profile Avatar (Priority: P3)

A learner taps `Edit` on the Profile cover, picks a photo from the gallery or takes a new one with the camera, crops it to a square, and saves it as their avatar. The avatar then appears in the Profile header, the bottom tab bar and the leaderboards.

**Why this priority**: A personal avatar makes leaderboard rows recognizable. It is lower priority because preset avatars and initials already work.

**Independent Test**: Open `Edit Profile`, tap `Gallery` (or `Take Photo`), crop, tap `Save Changes`, then verify `users/{uid}.photoURL` holds a `data:image/...;base64,` URI and the avatar renders in `AppNavigator.tsx` and the leaderboard.

**Acceptance Scenarios**:

1. **Given** permission is granted, **When** the learner taps `Gallery` or `Take Photo`, **Then** `expo-image-picker` opens with `allowsEditing: true`, `aspect: [1, 1]`, `quality: 0.35` and `base64: true`.
2. **Given** a picked image whose base64 string is longer than `700_000` characters, **When** it is applied, **Then** a `Photo Too Large` alert appears and the photo is not used.
3. **Given** a `data:` URI avatar, **When** `updateUserProfile` saves, **Then** Firebase Auth `updateProfile` receives only `displayName` (no `photoURL`) and the full URI is stored in Firestore `users/{uid}`.
4. **Given** permission is denied, **When** the picker is requested, **Then** a `Permission Needed` alert appears.

---

### Edge Cases

- **Double unlock**: `useProgress().unlockPathWithXP` returns `true` without writing if the unit is already in `unlockedPaths`, and returns `false` if local `totalXP < xpCost`.
- **XP sync drift**: `syncUserLeaderboardXP` swallows its own errors (`console.warn`), so `users/{uid}.totalXP` (used for ranking) can lag behind `userProgress/{uid}.totalXP`. The current learner's row always uses live `userProgress` values.
- **Estimated stats for other members**: Firestore `users` documents only hold `totalXP` and `streakDays`, but the leaderboard builds every other member's streak, signs, practice, roleplay and unit counts with `deriveMemberStatsFromXP(xp)`. The `Day Streak` and `Signs Mastered` rankings are therefore exact only for the current learner and estimated for others.
- **Benchmark learners**: Members with `isBenchmark: true` are sample data. Tapping them opens the modal without any Firestore read.
- **Local XP clamp**: `addUnlockedPathLocal` clamps local `totalXP` at `0` (`Math.max(0, ...)`). The Firestore increment is not clamped.
- **Avatar sources**: `UserAvatar.tsx` accepts presets (`preset:hero`, `preset:coffee`, `preset:colors`, `preset:studio`), `https://` URLs and `data:image/(jpeg|jpg|png|webp);base64,` URIs, and falls back to initials on load error.

## Requirements

### Functional Requirements

- **FR-001**: `src/screens/LearningPathScreen.tsx` MUST define `UNLOCK_UNIT_XP_COST = 100`, mark a unit locked when the previous unit is not completed and the unit is not in `unlockedPaths`, and show `Unlock · 100 XP` with a confirmation dialog.
- **FR-002**: `src/services/learning.service.ts` MUST implement `unlockPathWithXP(uid, pathId, xpCost, localDateKey)` writing `unlockedPaths: arrayUnion(pathId)` and `totalXP: increment(-xpCost)`, then call `syncUserLeaderboardXP(uid, -xpCost, localDateKey)`.
- **FR-003**: Every XP-earning write (`markLessonComplete`, `recordPracticeSuccess`, `recordRoleplayCompletion`) MUST increment `userProgress.totalXP` and `dailyActivity.<YYYY-MM-DD>`, and sync the same delta to `users/{uid}.totalXP`.
- **FR-004**: `src/screens/PracticeScreen.tsx` MUST treat units in `unlockedPaths` as unlocked (`isUnitLocked`).
- **FR-005**: `src/screens/ProfileScreen.tsx` MUST render stats, `7-Day XP` and `Scores` analytics, 6 `ACHIEVEMENTS_DATA` badges, 3 leaderboard tabs, and a member achievements modal from real progress data.
- **FR-006**: `src/services/auth.service.ts` MUST expose `getLeaderboard(limitCount)` (`orderBy('totalXP', 'desc')`) and `updateUserProfile(displayName, photoURL, email?, phoneNumber?)`, which skips `photoURL` in Firebase Auth `updateProfile` for `data:` URIs.
- **FR-007**: `ProfileScreen.tsx` MUST use `expo-image-picker` (`launchImageLibraryAsync`, `launchCameraAsync`) with permission requests, square cropping, base64 output and a `700_000`-character size guard.
- **FR-008**: All gamification UI copy MUST be 100% English (Constitution Principle V).

### Key Entities

- **`UserProgress`** (`src/types/data.types.ts`, Firestore `userProgress/{uid}`): `totalXP`, `streakDays`, `lastPracticeDate`, `completedLessons`, `completedPaths`, `unlockedPaths?`, `practicedSigns?`, `completedRoleplays?`, `dailyActivity?`, `practiceAccuracyHistory?`, `lessonXP`, `quizScores`.
- **`PracticeAccuracyEntry`**: `{ signId, title, confidence (0..100), timestamp }`.
- **`UserProfile`** (`src/types/auth.types.ts`, Firestore `users/{uid}`): `displayName`, `email`, `photoURL`, `totalXP`, `streakDays`, `lastActiveDate`, `phoneNumber?`, `role?`.
- **`LeaderboardMember`** and **`AchievementRule`** (local to `ProfileScreen.tsx`): view models for leaderboard rows and badge rules.

See [data-model.md](./data-model.md) for full field lists and write flows.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `npx tsc --noEmit` exits `0` across `ProfileScreen.tsx`, `LearningPathScreen.tsx`, `PracticeScreen.tsx`, `learning.service.ts`, `auth.service.ts`, `useProgress.ts` and `progressStore.ts`.
- **SC-002**: Exactly `6` achievement rules and `3` leaderboard tabs are defined in `ProfileScreen.tsx`.
- **SC-003**: Unlocking a unit costs exactly `100 XP` (`UNLOCK_UNIT_XP_COST`) in both `userProgress` and `users`.
- **SC-004**: `expo-image-picker` (`~17.0.11`) is the only native dependency added for avatars; no `android/` changes are required.
