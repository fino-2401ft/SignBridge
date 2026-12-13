# Data Model: Core Authentication, Navigation & AI Assistant

## 1. Auth & User Entities (`src/types/auth.types.ts`)

### `UserProfile` (Firestore `users/{uid}`)

| Field | Type | Purpose |
| :--- | :--- | :--- |
| `uid` | `string` | Firebase Authentication UID (document ID) |
| `displayName` | `string` | Learner display name shown in Home, Leaderboard, and Profile |
| `email` | `string` | Authenticated user email |
| `photoURL` | `string \| null` | HTTPS avatar URL or base64 `data:image/jpeg;base64,...` portrait |
| `createdAt` | `number` | Epoch ms timestamp of account creation |
| `totalXP` | `number` | Aggregated XP mirrored to `users/{uid}` for leaderboard queries |
| `streakDays` | `number` | Active consecutive study days |
| `lastActiveDate` | `string` | Local/ISO `"YYYY-MM-DD"` activity marker |
| `phoneNumber` | `string?` | Optional contact field displayed on Profile |
| `role` | `'STUDENT' \| 'ADMIN'` | Role-based access flag for `AdminPanelScreen` |

### `AuthUser` & `AuthStatus` (`src/store/authStore.ts`)

- **`AuthStatus`**: `'loading' | 'authenticated' | 'unauthenticated'`.
- **`AuthUser`**: `{ uid, email, displayName, photoURL, phoneNumber?, role? }`.
- **Store Shape**: `useAuthStore` exposes reactive `user`, `profile`, and `status` along with synchronized setters hydrated in `AppNavigator.tsx`.

## 2. Navigation Routes (`src/navigation/AppNavigator.tsx`)

- **Unauthenticated Flow**: `Welcome` → `Login`
- **5-Tab Bottom Bar (`MainTabNavigator`)**: `Home` | `Learn` | `Practice` | `Translate` | `Profile`
- **Root Stack Screens**: `MainApp`, `Dictionary`, `Lesson`, `FlashCardReview`, `LessonSummary`, `FlashCardSummary`, `Notifications`, `HelpSupport`, `PrivacyPolicy`, `CreatorStudio`, `DeckEditor`, `RoleplayHub`, `RoleplaySession`, `AdminPanel`

## 3. AI Chat Assistant (`src/services/ai.service.ts`)

- **`ChatMessage`**: `{ role: 'user' | 'assistant' | 'system'; content: string }`.
- **Provider Dispatch**:
  - Key prefixed with `sk-or-` → `https://openrouter.ai/api/v1/chat/completions` (`model: 'google/gemini-2.5-flash'`).
  - Standard Google AI Studio key → `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`.
