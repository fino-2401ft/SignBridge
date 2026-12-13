# Implementation Plan: Gamification, XP Early Unlock, Leaderboards & Native Profile Avatar

**Branch**: `docs/spec-007-gamification-profile` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

Make learning progress visible and motivating by turning XP into a spendable currency (`100 XP` early unit unlock), surfacing real Firestore statistics, 6 dynamic achievements and 3 community leaderboards on the Profile tab, and allowing native gallery/camera avatar uploads via `expo-image-picker`. All logic already exists in `src/`; this plan documents the module map and data flow.

## Technical Context

- **Language/Version**: TypeScript `~5.9.2` (React Native `0.81.5`, Expo SDK `~54.0.35`)
- **Primary Dependencies**: `firebase` `^12.13.0` (Auth + Firestore), `zustand` `^5.0.13`, `expo-image-picker` `~17.0.11`, `expo-linear-gradient` `~15.0.8`, `react-native-animatable` `^1.4.0`, `@expo/vector-icons`
- **Storage**: Firestore `userProgress/{uid}` (source of truth for XP and progress) and `users/{uid}` (profile, avatar and the `totalXP` copy used for ranking)
- **Testing**: `npx tsc --noEmit`; manual device verification (see [tasks.md](./tasks.md))
- **Target Platform**: Android (`arm64-v8a`, Expo Dev Client)
- **Constraints**: Zero-Native-Breakage (no `android/` edits), 100% English UI, no new backend services

## Constitution Check

- **Principle I (Offline-First Edge AI)**: PASS — Gamification never blocks on-device recognition. XP writes run after local scoring and update the Zustand store (`progressStore.ts`) for immediate UI feedback.
- **Principle II (Camera Privacy-on-RAM)**: PASS — Avatar photos are only taken when the learner explicitly taps `Take Photo` or `Gallery`; recognition frames are never stored.
- **Principle III (Strict TypeScript)**: PARTIAL — `UserProgress`, `UserProfile`, `LeaderboardMember` and `AchievementRule` are strictly typed, but `ProfileScreen.tsx` still uses `navigation: any` and `profileData: any`, and `useProgress.ts` uses `Promise<any>` for its timeout race. Tracked as a follow-up refactor.
- **Principle V (Anti-AI-Slop 100% English UI & Accessibility)**: PASS for copy; accessibility labels for Profile leaderboards are tracked in the teammate accessibility PR (see [WCAG audit](../../docs/product/03-accessibility-wcag-audit.md)).
- **Principle VI (Verification Gate & Zero-Secret Hygiene)**: PASS — No new secrets; `npx tsc --noEmit` exits `0`.

## Data Flow

```mermaid
flowchart LR
    Lesson["LessonScreen / PracticeScreen / RoleplaySessionScreen"] -->|completeLesson, recordPracticeSuccess, recordRoleplayCompletion| Hook["useProgress.ts"]
    Learn["LearningPathScreen\nUnlock · 100 XP"] -->|unlockPathWithXP| Hook
    Hook -->|updateDoc increment| UP[("userProgress/{uid}")]
    Hook -->|syncUserLeaderboardXP| U[("users/{uid}")]
    Hook -->|local mirror| Store["progressStore.ts (Zustand)"]
    Store --> Profile["ProfileScreen\nStats · 7-Day XP · Scores · Achievements"]
    U -->|getLeaderboard 15| Profile
    Picker["expo-image-picker\nGallery / Take Photo"] -->|data: URI| Save["updateUserProfile"]
    Save --> U
```

## Project Structure

### Documentation (this feature)

```text
specs/007-gamification-leaderboards-profile/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
src/
├── components/common/UserAvatar.tsx   # Preset / https / data: URI avatar with initials fallback
├── hooks/useProgress.ts               # Load + streak reset, completeLesson, recordPracticeSuccess,
│                                      # recordRoleplayCompletion, unlockPathWithXP (local guards)
├── navigation/AppNavigator.tsx        # Profile tab icon renders UserAvatar
├── screens/
│   ├── LearningPathScreen.tsx         # UNLOCK_UNIT_XP_COST = 100, lock rules, unlock dialogs
│   ├── PracticeScreen.tsx             # isUnitLocked honours unlockedPaths
│   └── ProfileScreen.tsx              # Stats, analytics, ACHIEVEMENTS_DATA, leaderboards,
│                                      # member modal, Edit Profile + image picker
├── services/
│   ├── auth.service.ts                # getLeaderboard, updateUserProfile (data: URI guard)
│   └── learning.service.ts            # Firestore XP writes + syncUserLeaderboardXP
├── store/progressStore.ts             # Zustand mirror (addUnlockedPathLocal, record*Local)
└── types/
    ├── auth.types.ts                  # UserProfile
    └── data.types.ts                  # UserProgress, PracticeAccuracyEntry
```

## Risks & Follow-Ups

1. **Ranking drift**: `syncUserLeaderboardXP` failures are only logged. A Cloud Function or batched write could keep `users.totalXP` and `userProgress.totalXP` atomic.
2. **Estimated member stats**: Storing `signsLearned` on `users/{uid}` would make the `Signs Mastered` leaderboard exact for every member.
3. **Avatar size**: Base64 avatars (up to about `700_000` characters) live inside the `users` document; Firebase Storage would reduce document size.
