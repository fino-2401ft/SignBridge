# Specification Quality Checklist: Gamification, Leaderboards & Profile Avatar

**Purpose**: Validate completeness and spec-to-code alignment for `007-gamification-leaderboards-profile`  
**Verified**: 2026-12-14

## Content Quality

- [x] User stories are prioritized (P1 unlock, P2 statistics, P2 leaderboards, P3 avatar) and independently testable
- [x] Every acceptance scenario uses Given / When / Then and names the real function or constant that satisfies it
- [x] Edge cases document real limitations (XP sync drift, estimated stats for other members, benchmark learners)
- [x] All UI strings quoted in the spec (`Unlock · 100 XP`, `Not Enough XP`, `Unlock Failed`, `Photo Too Large`, `Permission Needed`, `View All N Learners`, `Show Top 5`) match `src/` exactly

## Codebase Parity Checks

- [x] `UNLOCK_UNIT_XP_COST = 100` verified in `src/screens/LearningPathScreen.tsx`
- [x] `learningService.unlockPathWithXP` writes `arrayUnion(pathId)` + `increment(-xpCost)` and calls `syncUserLeaderboardXP` (`src/services/learning.service.ts`)
- [x] `PracticeScreen.tsx` `isUnitLocked` reads `progress.unlockedPaths`
- [x] `ACHIEVEMENTS_DATA` contains 6 rules: `first_sign`, `streak_5`, `xp_100`, `camera_pro`, `roleplay_actor`, `unit_master`
- [x] Leaderboard tabs `xp`, `streak`, `signs` and `getLeaderboard(15)` verified in `ProfileScreen.tsx`
- [x] `COMMUNITY_BENCHMARK_LEARNERS` (5 entries) and `deriveMemberStatsFromXP` documented as sample and estimated data
- [x] `expo-image-picker` `~17.0.11` present in `package.json`; picker options (`allowsEditing`, `aspect: [1, 1]`, `quality: 0.35`, `base64: true`) verified
- [x] `updateUserProfile` skips Firebase Auth `photoURL` for `data:` URIs (`src/services/auth.service.ts`)
- [x] `npx tsc --noEmit` exits `0`

## Readiness

- [x] No open clarification markers remain in `spec.md`
- [x] Spec, plan, data model and tasks reference the same file paths
