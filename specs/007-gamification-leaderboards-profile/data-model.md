# Data Model: Gamification, Leaderboards & Profile Avatar

## 1. Firestore `userProgress/{uid}` — `UserProgress` (`src/types/data.types.ts`)

Source of truth for XP and learning progress. Missing optional fields are defaulted by `learningService.getUserProgress` (backward compatibility).

| Field | Type | Written by | Notes |
| :--- | :--- | :--- | :--- |
| `uid` | `string` | `initUserProgress` | Document ID |
| `totalXP` | `number` | every XP write, `unlockPathWithXP` | `increment(+xp)` on earn, `increment(-100)` on unlock |
| `streakDays` | `number` | `updateStreak` | Reset to `0` on load if last practice is older than yesterday |
| `lastPracticeDate` | `string` (ISO) | XP writes, `updateStreak` | Used for streak calculation in local time |
| `completedLessons` | `string[]` | `markLessonComplete` | `arrayUnion(lessonId)` |
| `completedPaths` | `string[]` | `markPathComplete` | Unlocks the next unit |
| `unlockedPaths?` | `string[]` | `unlockPathWithXP` | Units opened early with XP |
| `lessonXP` | `Record<string, number>` | `markLessonComplete` | XP per lesson |
| `quizScores` | `Record<string, number>` | `saveQuizScore` | Percent per lesson/path |
| `practicedSigns?` | `string[]` | `recordPracticeSuccess` | `arrayUnion(signId)` |
| `completedRoleplays?` | `string[]` | `recordRoleplayCompletion` | `arrayUnion(scenarioId)` |
| `dailyActivity?` | `Record<string, number>` | XP-earning writes | Key = local `YYYY-MM-DD`; drives the 7-day chart |
| `practiceAccuracyHistory?` | `PracticeAccuracyEntry[]` | `recordPracticeSuccess` | Last `12` entries kept (`slice(-12)`) |

**`PracticeAccuracyEntry`**: `{ signId: string; title: string; confidence: number /* 0..100 */; timestamp: number }`.

## 2. Firestore `users/{uid}` — `UserProfile` (`src/types/auth.types.ts`)

| Field | Type | Notes |
| :--- | :--- | :--- |
| `uid`, `displayName`, `email` | `string` | Created by `createUserProfile` on sign-up / first Google sign-in |
| `photoURL` | `string \| null` | Preset key, `https://` URL, or `data:image/...;base64,` URI |
| `totalXP` | `number` | Copy kept in sync by `syncUserLeaderboardXP`; used by `getLeaderboard` ordering |
| `streakDays` | `number` | Initialised to `0` |
| `lastActiveDate` | `string` | `YYYY-MM-DD`, updated on each XP sync |
| `createdAt` | `number` | `serverTimestamp()` on creation |
| `phoneNumber?`, `role?` | `string`, `'STUDENT' \| 'ADMIN'` | Optional profile fields |

## 3. XP Write Flows (`src/services/learning.service.ts`)

| Action | Caller (`useProgress.ts`) | `userProgress` update | `users` sync |
| :--- | :--- | :--- | :--- |
| Lesson complete (`lesson.xpReward`, or `30 XP` per lesson when the `intro` path is finished) | `completeLesson` | `completedLessons`, `totalXP +xp`, `lessonXP.<id>`, `dailyActivity.<day> +xp` | `+xp` |
| AI practice success (`10 XP` from `PracticeScreen`) | `recordPracticeSuccess` | `practicedSigns`, `totalXP +xp`, `dailyActivity.<day> +xp`, `practiceAccuracyHistory` | `+xp` |
| Roleplay complete (`xpReward: 25`, or `round(turnsPassed / turns × 25)` when not all turns pass; skipped at `0`) | `recordRoleplayCompletion` | `completedRoleplays`, `totalXP +xp`, `dailyActivity.<day> +xp` | `+xp` |
| Early unit unlock | `unlockPathWithXP` | `unlockedPaths`, `totalXP -100` | `-100` |

After every successful earn, `syncStreakForToday` increments `streakDays` when the previous activity was yesterday, keeps it when it was today, and otherwise restarts at `1`.

## 4. Client View Models (`src/screens/ProfileScreen.tsx`)

- **`LeaderboardTab`**: `'xp' | 'streak' | 'signs'`.
- **`LeaderboardMember`**: `{ uid, displayName, photoURL?, totalXP, streakDays, signsLearned, practicedCount, roleplaysCount, unitsCount, isCurrentUser, isBenchmark? }`.
- **`AchievementRule`**: `{ id, iconName, label, accent, check(progress, masteredSigns) => { earned, progressLabel } }`.

| Rule `id` | Label | Earned when |
| :--- | :--- | :--- |
| `first_sign` | First Sign | mastered signs `>= 1` |
| `streak_5` | 5-Day Streak | `streakDays >= 5` |
| `xp_100` | Quick Learner | `totalXP >= 100` |
| `camera_pro` | Camera Pro | `practicedSigns.length >= 5` |
| `roleplay_actor` | Roleplay Ready | `completedRoleplays.length >= 1` |
| `unit_master` | Unit Explorer | `completedPaths.length >= 2` |

## 5. Derived Metrics

- **Level**: `Math.floor(totalXP / 100) + 1`.
- **Mastered signs (current learner)**: size of the set of the last `_` segment of each `completedLessons` ID plus each `practicedSigns` ID (lowercased).
- **Other members' stats** (`deriveMemberStatsFromXP(xp)`):
  - `streakDays = clamp(floor(xp / 65) + 1, 1, 14)`
  - `signsLearned = max(1, round(xp / 24))`
  - `practicedCount = max(0, round(xp / 38))`
  - `roleplaysCount = xp >= 200 ? 2 : xp >= 80 ? 1 : 0`
  - `unitsCount = max(0, floor(xp / 140))`
- **Weekly chart**: 7 entries from 6 days ago through today, read from `dailyActivity[key]`; bar height scales against `max(40, highest day)`.
