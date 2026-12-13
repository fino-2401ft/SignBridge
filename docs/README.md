# SignBridge v2 — Documentation Index (SDD)

This directory follows **Spec-Driven Development (SDD)** alongside **Product AI End-to-End** documentation standards.

## 1. Governance & Executable Feature Specs
- **[Project Constitution](../.specify/memory/constitution.md)** — Core Offline-First, Privacy-on-RAM, TypeScript Strictness, 2.5D Avatar CSP, Anti-AI-Slop UI, and CI invariants.
- **[Spec 001: Auth, 5-Tab Navigation & AI Chat](../specs/001-core-auth-navigation-ai-chat/spec.md)** — `spec.md` · [plan.md](../specs/001-core-auth-navigation-ai-chat/plan.md) · [data-model.md](../specs/001-core-auth-navigation-ai-chat/data-model.md) · [quickstart.md](../specs/001-core-auth-navigation-ai-chat/quickstart.md) · [tasks.md](../specs/001-core-auth-navigation-ai-chat/tasks.md)
- **[Spec 002: 4-Stage ASL Curriculum & Dictionary](../specs/002-asl-curriculum-dictionary-flashcards/spec.md)** — `spec.md` · [plan.md](../specs/002-asl-curriculum-dictionary-flashcards/plan.md) · [data-model.md](../specs/002-asl-curriculum-dictionary-flashcards/data-model.md) · [tasks.md](../specs/002-asl-curriculum-dictionary-flashcards/tasks.md)
- **[Spec 003: Offline On-Device ISLR Recognition](../specs/003-offline-islr-recognition/spec.md)** — `spec.md` · [plan.md](../specs/003-offline-islr-recognition/plan.md) · [data-model.md](../specs/003-offline-islr-recognition/data-model.md) · [quickstart.md](../specs/003-offline-islr-recognition/quickstart.md) · [tasks.md](../specs/003-offline-islr-recognition/tasks.md)
- **[Spec 004: Live Two-Way Bridge & Audio Pipeline](../specs/004-live-two-way-bridge/spec.md)** — `spec.md` · [plan.md](../specs/004-live-two-way-bridge/plan.md) · [data-model.md](../specs/004-live-two-way-bridge/data-model.md) · [contracts/bridge-ai-audio.md](../specs/004-live-two-way-bridge/contracts/bridge-ai-audio.md) · [tasks.md](../specs/004-live-two-way-bridge/tasks.md)
- **[Spec 005: Offline 3-Tier 2.5D Sign Avatar](../specs/005-offline-sign-avatar-2-5d/spec.md)** — `spec.md` · [plan.md](../specs/005-offline-sign-avatar-2-5d/plan.md) · [data-model.md](../specs/005-offline-sign-avatar-2-5d/data-model.md) · [contracts/avatar-canvas-protocol.md](../specs/005-offline-sign-avatar-2-5d/contracts/avatar-canvas-protocol.md) · [tasks.md](../specs/005-offline-sign-avatar-2-5d/tasks.md)
- **[Spec 006: Interactive Roleplay & Creator Studio](../specs/006-roleplay-creator-studio/spec.md)** — `spec.md` · [plan.md](../specs/006-roleplay-creator-studio/plan.md) · [data-model.md](../specs/006-roleplay-creator-studio/data-model.md) · [contracts/firestore-decks-tutor.md](../specs/006-roleplay-creator-studio/contracts/firestore-decks-tutor.md) · [tasks.md](../specs/006-roleplay-creator-studio/tasks.md)
- **Teammate Open PR Backlog:**
  1. `docs/product/` (`01-product-discovery.md`, `02-user-stories-acceptance.md`, `03-accessibility-wcag-audit.md`)
  2. `specs/007-gamification-leaderboards-profile/` (`spec.md`, `plan.md`, `data-model.md`, `tasks.md`, `checklists/requirements.md`)
  3. Expanded CI tests (`scripts/test-curriculum-grammar.cjs`, `scripts/test-roleplay-decks.cjs`, `scripts/verify_markdown_links.py`)
  4. `docs/reports/LLM_EVAL_BENCHMARK.md` & `docs/TESTING_AND_QA.md`
  5. TalkBack / WCAG AA accessibility labels across `HomeScreen.tsx`, `DictionaryScreen.tsx`, and `ProfileScreen.tsx`

## 2. Product AI End-to-End Documentation
- **[Product Requirements Document (PRD)](PRD.md)** — Executive summary, personas, v2 scope, Privacy/Safety/Offline Resilience, and verified success criteria.
- **[System Architecture](ARCHITECTURE.md)** — End-to-end Mermaid diagram, module ownership map, and engineering trade-offs.
- **[Prompt Engineering & LLM Evaluation](PROMPTS.md)** — SDD workflow prompts, production system instructions, JSON guardrails, and offline fallbacks.

## 3. Quantitative Benchmarks & Evidence (`reports/`)
- **[SignBridge v2 Upgrade Report](reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md)** — Comprehensive technical comparison from DACN1 v1 to SignBridge v2.
- **[Google ISLR Phase 0 Benchmark](reports/GOOGLE_ISLR_PHASE0.md)** — Candidate model comparison & 76-landmark Face ablation study.
- **[Google ISLR Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md)** — Python ↔ TS parity (`2.98e-8`), 250-clip accuracy (`86.4%` / `85.6%`), and `0/100` false positives.
- **[Golden Demo Script](reports/DEMO_SCRIPT_GOLDEN.md)** — End-to-end two-way live demo choreography.

## 4. Archived Historical Plans & Logs (`archive/`)
- Legacy v1 integration notes, completed migration/expansion plans, and early walkthrough logs are preserved for reference in [archive/](archive/).
