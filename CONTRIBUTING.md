# Contributing to SignBridge

Thank you for contributing to **SignBridge**! Please follow the workflow and engineering standards below to keep the monorepo clean, type-safe, and easy to review.

---

## 1. Branching & Commit Convention

We follow **Git-Flow** and **Conventional Commits**:

- **Branches:**
  - `main`: Always deployable and verified by CI.
  - `feature/<scope>`: New modules or user-facing functionality.
  - `fix/<scope>`: Bug fixes.
  - `test/<scope>` / `docs/<scope>` / `chore/<scope>`: Tests, documentation, or tooling.
- **Commit Format:** `<type>(<scope>): <imperative summary>`
  - Examples: `feat(gamification): add SM-2 spaced repetition engine`, `test(ai-service): add sentence builder unittest suite`, `docs(readme): update architecture overview`.

---

## 2. Engineering Standards

- **Frontend (`frontend/`):** Strict TypeScript (`strict: true`, `noImplicitAny: true`, zero `any`), Zod boundary validation, and design tokens from `frontend/src/utils/theme.ts`.
- **Backend (`backend/functions/`):** Strict TypeScript compilation (`npm run build`) and least-privilege rules in `firestore.rules` / `storage.rules`.
- **AI Service (`ai-service/`):** Modular Python 3.11 code under `ai-service/src/` with unit tests in `ai-service/tests/`.

---

## 3. Pre-PR Verification Commands

Run all relevant checks before opening a Pull Request:

```bash
# Frontend TypeScript & Unit Tests
cd frontend
npm run typecheck
npm test

# Backend Cloud Functions Build
cd ../backend/functions
npm run build

# AI Service Syntax & Unit Tests
cd ../../ai-service
python -m compileall -q src
python -m unittest discover -s tests -v
```
