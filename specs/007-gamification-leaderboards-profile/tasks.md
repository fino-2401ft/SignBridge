# Tasks: Gamification, XP Early Unlock, Leaderboards & Native Profile Avatar

**Feature**: `007-gamification-leaderboards-profile` | **Status**: Implementation tasks T001–T012 verified complete against current `src/` and `package.json`. Follow-ups F001–F004 are open.

## Phase 1: Progress Data Layer

- [x] T001 Extend `UserProgress` with `unlockedPaths?`, `practicedSigns?`, `completedRoleplays?`, `dailyActivity?` and `practiceAccuracyHistory?`, and add `PracticeAccuracyEntry` in `src/types/data.types.ts`.
- [x] T002 Default all optional progress fields in `learningService.getUserProgress` and initialise them in `initUserProgress` (`src/services/learning.service.ts`).
- [x] T003 Log XP per local calendar day (`dailyActivity.<YYYY-MM-DD>`) in `markLessonComplete`, `recordPracticeSuccess` and `recordRoleplayCompletion`, and mirror each delta to `users/{uid}.totalXP` via `syncUserLeaderboardXP`.
- [x] T004 Keep the last `12` AI camera confidences in `practiceAccuracyHistory` (`recordPracticeSuccess`).
- [x] T005 Mirror every write locally in `src/store/progressStore.ts` (`addCompletedLesson`, `recordPracticeSuccessLocal`, `recordRoleplaySuccessLocal`, `addUnlockedPathLocal`).
- [x] T006 Reset stale streaks on load and advance streaks after activity with local-time date keys in `src/hooks/useProgress.ts` (`syncStreakForToday`).

## Phase 2: User Story 1 — 100 XP Early Unit Unlock (P1)

- [x] T007 Implement `learningService.unlockPathWithXP` (`arrayUnion(pathId)`, `increment(-xpCost)`, `syncUserLeaderboardXP(-xpCost)`) and the guarded `useProgress().unlockPathWithXP` (no double spend, insufficient-XP check).
- [x] T008 Add `UNLOCK_UNIT_XP_COST = 100`, lock rules, `Unlock · 100 XP` button, `Not Enough XP` / `Unlock Unit Early` / `Unlock Failed` alerts in `src/screens/LearningPathScreen.tsx`.
- [x] T009 Honour `unlockedPaths` in `isUnitLocked` inside `src/screens/PracticeScreen.tsx`.

## Phase 3: User Stories 2 & 3 — Statistics, Achievements & Leaderboards (P2)

- [x] T010 Render real stats (`Signs Learned`, `Day Streak`, `Total XP`), the `7-Day XP` chart, the `Scores` tab and 6 `ACHIEVEMENTS_DATA` badges in `src/screens/ProfileScreen.tsx`.
- [x] T011 Implement `getLeaderboard(limitCount)` in `src/services/auth.service.ts`, and 3 leaderboard tabs (`Total XP`, `Day Streak`, `Signs Mastered`), `Rank #N`, `View All N Learners` / `Show Top 5`, benchmark padding and the `Learner Achievements` member modal in `ProfileScreen.tsx`.

## Phase 4: User Story 4 — Native Profile Avatar (P3)

- [x] T012 Add `expo-image-picker` `~17.0.11` to `package.json`; implement `handlePickFromGallery` / `handleTakePhoto` with permissions, square crop, `quality: 0.35`, base64 output and the `700_000`-character guard in `ProfileScreen.tsx`; skip Firebase Auth `photoURL` for `data:` URIs in `updateUserProfile`; render presets, URLs and `data:` URIs in `src/components/common/UserAvatar.tsx`.

## Verification

- [x] V001 `npx tsc --noEmit` exits `0`.
- [ ] V002 On-device check (Samsung Galaxy S23): unlock a unit with `100 XP`, confirm it opens in Learn and Practice, and confirm `totalXP` dropped by `100` in both `userProgress/{uid}` and `users/{uid}`.
- [ ] V003 On-device check: pick a gallery photo and a camera photo, save, and confirm the avatar appears on the Profile header, tab bar and leaderboard.

## Follow-Ups (Open)

- [ ] F001 Make the `userProgress` and `users` XP updates atomic (batched write or Cloud Function) to remove ranking drift.
- [ ] F002 Store `signsLearned` on `users/{uid}` so the `Signs Mastered` leaderboard is exact for every member.
- [ ] F003 Replace `navigation: any` and `profileData: any` in `ProfileScreen.tsx` with typed navigation props and `UserProfile`.
- [ ] F004 Add TalkBack labels to leaderboard tabs, member rows and the avatar picker (see [WCAG audit](../../docs/product/03-accessibility-wcag-audit.md)).
