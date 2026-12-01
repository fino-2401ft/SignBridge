# SIGNBRIDGE — AI-Driven Mobile App for Real-Time Sign Language Recognition

[![SignBridge CI](https://github.com/fino-2401ft/SignBridge/actions/workflows/ci.yml/badge.svg)](https://github.com/fino-2401ft/SignBridge/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9_Strict-3178C6?logo=typescript&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-58_%7C_React_Native_0.88-000020?logo=expo&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-BiLSTM_%2B_MediaPipe-EE4C2C?logo=pytorch&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%7C_Firestore_%7C_Functions-FFCA28?logo=firebase&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

> **Mission:** Bridging the communication gap between the deaf/hard-of-hearing community and hearing individuals through real-time American Sign Language (ASL) recognition, interactive spaced-repetition learning, and accessible translation.

---

## Core Modules (5 Active Application Tabs)

| Tab / Layer | Capabilities |
| :--- | :--- |
| **Learn** | Structured ASL curriculum, step-by-step lessons, and learner progress persistence |
| **Dictionary** | Searchable gesture catalog with category filters, video demonstrations, and Firestore sync |
| **Practice** | Split-screen camera coaching, 21-keypoint hand normalizer, `SkeletonOverlay` HUD, and live accuracy scoring |
| **Translate** | Rule-based English-to-ASL Grammar Parser, sequential `SentencePlayerModal`, and WebSocket live recognition HUD |
| **Profile & Gamification** | SuperMemo **SM-2** spaced repetition flashcards, timed quizzes, XP level curve, daily streaks, global leaderboard, notifications, and admin dataset inspector |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Mobile["Frontend (Expo / React Native + Strict TS)"]
        Shell["MainShell (Learn | Dictionary | Practice | Translate | Profile)"]
        Stores["Zustand Stores & Zod Schemas"]
        Grammar["ASL Grammar Parser & SM-2 Engine"]
        WSClient["AIWebSocketClient + 21-Keypoint Normalizer"]
    end

    subgraph AI["AI Service (Python 3.11 / FastAPI)"]
        Server["WebSocket Server (/ws/live)"]
        Vision["MediaPipe Hands + PyTorch BiLSTM (best_bilstm.pth)"]
        NLP["NLTK CFG Sentence Builder"]
    end

    subgraph Cloud["Backend (Firebase)"]
        Auth["Firebase Auth"]
        Firestore["Cloud Firestore & Rules"]
        Functions["Cloud Functions (TypeScript)"]
        Storage["Cloud Storage (Lesson & Gesture Videos)"]
    end

    Shell --> Stores
    Stores --> Grammar
    Shell --> WSClient
    WSClient <-->|"Base64 Frames / Landmarks JSON"| Server
    Server --> Vision --> NLP
    Stores <--> Auth
    Stores <--> Firestore
    Functions --> Firestore
    Shell --> Storage
```

---

## Visual UI Prototype

<p align="center">
  <img src="6-ui-design/login/signbridge-login-mockup.png" alt="SignBridge Mobile UI Mockup" width="280" />
</p>

Interactive HTML prototypes for Login, Home, Lesson, Dictionary, and Practice screens live in [`6-ui-design/`](6-ui-design/).

---

## Monorepo Layout

```text
SignBridge/
├── .github/                 # GitHub Actions CI workflow, PR & Issue templates
├── frontend/                # Expo React Native (Android-first, Strict TypeScript)
│   └── src/
│       ├── app/             # RootGate & MainShell tab navigation
│       ├── components/      # Reusable UI (gamification, practice, profile, translation, dictionary)
│       ├── features/        # Screen modules (learn, dictionary, practice, translate, profile, admin, notifications)
│       ├── hooks/           # Custom React hooks
│       ├── ml/              # On-device scoring helpers
│       ├── services/        # Firebase, quiz, XP, AI translation & WebSocket clients
│       ├── stores/          # Zustand state stores
│       ├── tests/           # Standalone TypeScript unit tests & runner
│       ├── types/           # Zod schemas & strict DTOs
│       └── utils/           # Grammar parser, SM-2 scheduler, landmark normalizer, theme
├── backend/                 # Firebase (Auth, Firestore Rules, Storage Rules, Cloud Functions)
├── ai-service/              # PyTorch BiLSTM + MediaPipe + FastAPI WebSocket + NLTK CFG + tests
├── docs/                    # PRD, Architecture specs, Roadmap, & milestone delivery reports
├── 6-ui-design/             # Interactive HTML UI prototypes & visual mockups
├── AGENTS.md                # AI coding rules & strict TypeScript conventions
├── CONTRIBUTING.md          # Branching, commit standards, & verification workflow
├── SECURITY.md              # Privacy, secret hygiene, & vulnerability reporting
└── LICENSE                  # MIT License
```

---

## Quickstart & Verification

### 1. Frontend (Expo / React Native)

```bash
cd frontend
cp .env.example .env   # fill EXPO_PUBLIC_FIREBASE_* from Firebase Console
npm ci
npm run typecheck      # tsc --noEmit (strict mode, zero any)
npm test               # runs all 6 unit test suites (22 test cases)
npm start              # Expo Dev Tools (npm run android for emulator/device)
```

### 2. Backend (Firebase Cloud Functions & Rules)

```bash
cd backend
cp .firebaserc.example .firebaserc
cd functions && npm ci && npm run build
# Optional seed script (dry-run by default):
cd .. && npx ts-node scripts/seed-demo-data.ts
```

See [backend/README.md](backend/README.md) for deployment and Firestore index setup.

### 3. AI Service (Python / FastAPI / BiLSTM)

```bash
cd ai-service
pip install -r requirements.txt
python -m compileall -q src
python -m unittest discover -s tests -v
python src/server.py
```

See [ai-service/README.md](ai-service/README.md) for training, landmark extraction, and WebSocket API details.

---

## Documentation

| Document | Description |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | Engineering standards & AI agent rules |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Git-Flow, Conventional Commits, and pre-PR checks |
| [SECURITY.md](SECURITY.md) | Privacy architecture & secret handling policy |
| [docs/PRD.md](docs/PRD.md) | Product requirements & functional scope |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, SM-2, WebSocket, & Firestore rules |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phased implementation roadmap |
| [docs/reports/TRANSLATION_AND_GAMIFICATION_REPORT.md](docs/reports/TRANSLATION_AND_GAMIFICATION_REPORT.md) | Milestone delivery & verification report |
