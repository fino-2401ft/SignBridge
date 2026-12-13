# Implementation Plan: Core Authentication, 5-Tab Navigation Shell, AI Q&A Assistant & v1 ML Baseline

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Establish the foundational React Native + Expo SDK 54 mobile shell for SignBridge: Firebase Authentication + Google Sign-In (`auth.service.ts`, `authStore.ts`), typed React Navigation (`AppNavigator.tsx`) with 5 bottom tabs and 16 stack destinations, consistent `#F8FAFC`/`#FFFFFF`/`#0EA5E9` theming (`theme.ts`), multi-provider Gemini/OpenRouter AI Assistant (`ai.service.ts`), and preservation of the v1 WLASL 24-class BiLSTM pipeline (`ai_model/`, `models/best_bilstm.pth`) as documented baseline evidence.

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`), Python `3.11` (historical v1 baseline)
- **Primary Dependencies**: `firebase`, `@react-native-google-signin/google-signin`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`, `zustand`, `@expo/vector-icons`
- **Storage**: Firebase Auth + Cloud Firestore (`users/{uid}`, notifications) + Zustand in-memory stores (`useAuthStore`)
- **Testing**: `npx tsc --noEmit`, env hygiene checks against `.env.example`
- **Target Platform**: Android (`arm64-v8a`, tested on Samsung Galaxy S23)
- **Constraints**: Zero committed secrets (`.env`, `google-services.json` excluded via `.gitignore`); 100% English Anti-AI-Slop UI

## Constitution Check

- **Principle II (Privacy & Security)**: PASS — Firebase/Gemini credentials load exclusively via `EXPO_PUBLIC_*` env vars documented in `.env.example`.
- **Principle III (Strict TypeScript)**: PASS — Strict typing in `src/types/auth.types.ts`, `src/store/authStore.ts`, and `src/navigation/AppNavigator.tsx`.
- **Principle V (Anti-AI-Slop 100% English UI)**: PASS — Unified `#F8FAFC`/`#FFFFFF`/`#0EA5E9` design tokens in `src/theme/theme.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-auth-navigation-ai-chat/
├── spec.md
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
App.tsx                                  # Root provider shell & SafeArea setup
src/
├── config/
│   └── firebase.ts                      # Firebase App, Auth & Firestore initialization
├── theme/
│   └── theme.ts                         # Design palette (#F8FAFC/#FFFFFF/#0EA5E9), typography, spacing
├── types/
│   └── auth.types.ts                    # UserProfile, AuthUser, AuthStatus
├── store/
│   └── authStore.ts                     # Zustand useAuthStore
├── hooks/
│   └── useAuth.ts                       # Auth state subscription hook
├── services/
│   ├── auth.service.ts                  # Email/Password, Google Sign-In, Firestore profile sync
│   ├── ai.service.ts                    # Auto-routed Gemini (gemini-3.5-flash-lite) & OpenRouter AI Chat
│   ├── notification.service.ts          # In-app notifications service
│   └── admin.service.ts                 # Admin inspection/management helpers
├── navigation/
│   └── AppNavigator.tsx                 # 5-tab MainTabNavigator + 16 typed Stack screens
└── screens/
    ├── WelcomeScreen.tsx
    ├── LoginScreen.tsx
    ├── HomeScreen.tsx                   # Featured ASL Dictionary Card + Featured Roleplay Card
    ├── NotificationsScreen.tsx
    ├── HelpSupportScreen.tsx
    ├── PrivacyPolicyScreen.tsx
    └── AdminPanelScreen.tsx

# Preserved v1 WLASL Baseline (architectural provenance)
ai_model/                                # Legacy PyTorch BiLSTM training/inference modules
data/processed/                          # Legacy processed placeholder directory
models/best_bilstm.pth                   # Legacy 24-class WLASL BiLSTM checkpoint (~3.3 MB)
scripts/ai_websocket_server.py           # Legacy PC WebSocket server replaced in v2 by Spec 003
```
