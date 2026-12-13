# Tasks: Core Authentication, 5-Tab Navigation Shell, AI Q&A Assistant & v1 ML Baseline

**Feature**: `001-core-auth-navigation-ai-chat` | **Status**: All tasks verified complete against current `src/`.

## Phase 1: Configuration, Theme & Auth State

- [x] T001 Configure Firebase App, Auth, and Firestore initialization via environment variables in `src/config/firebase.ts` and document template variables in `.env.example`.
- [x] T002 Define `UserProfile`, `AuthUser`, and `AuthStatus` contracts in `src/types/auth.types.ts` and Zustand store in `src/store/authStore.ts`.
- [x] T003 Implement Email/Password auth, Google Sign-In, Firestore profile sync, and safe `data:` URI handling in `src/services/auth.service.ts` and `src/hooks/useAuth.ts`.
- [x] T004 Establish Anti-AI-Slop `#F8FAFC` / `#FFFFFF` / `#0EA5E9` palette and typography tokens in `src/theme/theme.ts`.

## Phase 2: Navigation Shell & Core Screens

- [x] T005 Implement `src/navigation/AppNavigator.tsx` with `Welcome`/`Login` auth guard, 5-tab `MainTabNavigator` (`Home`, `Learn`, `Practice`, `Translate`, `Profile`), and 16 stack screens.
- [x] T006 Implement `src/screens/WelcomeScreen.tsx`, `src/screens/LoginScreen.tsx`, `src/screens/NotificationsScreen.tsx`, `src/screens/HelpSupportScreen.tsx`, `src/screens/PrivacyPolicyScreen.tsx`, and `src/screens/AdminPanelScreen.tsx`.
- [x] T007 Redesign `src/screens/HomeScreen.tsx` with Featured **ASL Dictionary** card (quick thumbnails + search CTA) and Featured **Interactive Roleplay** card (`Start Roleplay` CTA).

## Phase 3: Multi-Provider AI Chat & v1 Baseline Provenance

- [x] T008 Upgrade `src/services/ai.service.ts` (`askGemini`, `askAI`) to auto-detect `sk-or-` OpenRouter vs Google AI Studio keys (`gemini-3.5-flash-lite`).
- [x] T009 Preserve v1 WLASL 24-class BiLSTM baseline (`ai_model/`, `models/best_bilstm.pth`, `scripts/ai_websocket_server.py`) for comparative benchmarking in `docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md`.
