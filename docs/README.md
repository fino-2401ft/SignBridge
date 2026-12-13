# SignBridge — Documentation Index (SDD)

This directory follows **Spec-Driven Development (SDD)** alongside **Product AI End-to-End** documentation standards.

## 1. Governance & Executable Feature Specs
- **[Project Constitution](../.specify/memory/constitution.md)** — Core Offline-First, Privacy-on-RAM, TypeScript Strictness, 2.5D Avatar CSP, Anti-AI-Slop UI, and CI invariants.
- **[Spec 001: Auth, 5-Tab Navigation & AI Chat](../specs/001-core-auth-navigation-ai-chat/spec.md)** — `spec.md` · [plan.md](../specs/001-core-auth-navigation-ai-chat/plan.md) · [data-model.md](../specs/001-core-auth-navigation-ai-chat/data-model.md) · [quickstart.md](../specs/001-core-auth-navigation-ai-chat/quickstart.md) · [tasks.md](../specs/001-core-auth-navigation-ai-chat/tasks.md)
- **[Spec 002: 4-Stage ASL Curriculum & Dictionary](../specs/002-asl-curriculum-dictionary-flashcards/spec.md)** — `spec.md` · [plan.md](../specs/002-asl-curriculum-dictionary-flashcards/plan.md) · [data-model.md](../specs/002-asl-curriculum-dictionary-flashcards/data-model.md) · [tasks.md](../specs/002-asl-curriculum-dictionary-flashcards/tasks.md)
- **[Spec 003: Offline On-Device ISLR Recognition](../specs/003-offline-islr-recognition/spec.md)** — `spec.md` · [plan.md](../specs/003-offline-islr-recognition/plan.md) · [data-model.md](../specs/003-offline-islr-recognition/data-model.md) · [quickstart.md](../specs/003-offline-islr-recognition/quickstart.md) · [tasks.md](../specs/003-offline-islr-recognition/tasks.md)
- **[Spec 004: Live Two-Way Bridge & Audio Pipeline](../specs/004-live-two-way-bridge/spec.md)** — `spec.md` · [plan.md](../specs/004-live-two-way-bridge/plan.md) · [data-model.md](../specs/004-live-two-way-bridge/data-model.md) · [contracts/bridge-ai-audio.md](../specs/004-live-two-way-bridge/contracts/bridge-ai-audio.md) · [tasks.md](../specs/004-live-two-way-bridge/tasks.md)
- **[Spec 005: Offline 3-Tier 2.5D Sign Avatar](../specs/005-offline-sign-avatar-2-5d/spec.md)** — `spec.md` · [plan.md](../specs/005-offline-sign-avatar-2-5d/plan.md) · [data-model.md](../specs/005-offline-sign-avatar-2-5d/data-model.md) · [contracts/avatar-canvas-protocol.md](../specs/005-offline-sign-avatar-2-5d/contracts/avatar-canvas-protocol.md) · [tasks.md](../specs/005-offline-sign-avatar-2-5d/tasks.md)
- **[Spec 006: Interactive Roleplay & Creator Studio](../specs/006-roleplay-creator-studio/spec.md)** — `spec.md` · [plan.md](../specs/006-roleplay-creator-studio/plan.md) · [data-model.md](../specs/006-roleplay-creator-studio/data-model.md) · [contracts/firestore-decks-tutor.md](../specs/006-roleplay-creator-studio/contracts/firestore-decks-tutor.md) · [tasks.md](../specs/006-roleplay-creator-studio/tasks.md)
- **[Spec 007: Gamification, XP Unlock, Leaderboards & Profile Avatar](../specs/007-gamification-leaderboards-profile/spec.md)** — `spec.md` · [plan.md](../specs/007-gamification-leaderboards-profile/plan.md) · [data-model.md](../specs/007-gamification-leaderboards-profile/data-model.md) · [tasks.md](../specs/007-gamification-leaderboards-profile/tasks.md) · [checklists/requirements.md](../specs/007-gamification-leaderboards-profile/checklists/requirements.md)
- **Teammate PR Backlog:**
  1. ~~Product discovery, user stories & WCAG audit~~ — completed in PR #19 as [`product/`](product/01-product-discovery.md) (requirements analysis and master spec index still open)
  2. ~~`specs/007-gamification-leaderboards-profile/`~~ — completed in PR #20 (see Spec 007 above)
  3. ~~Expanded CI tests~~ — `scripts/test-curriculum-grammar.cjs` and `scripts/verify_markdown_links.py` in PR #21; `scripts/test-islr-contract.cjs` and `scripts/verify-native-sources.cjs` added with the audit remediation
  4. ~~[`reports/LLM_EVAL_BENCHMARK.md`](reports/LLM_EVAL_BENCHMARK.md) & [`TESTING_AND_QA.md`](TESTING_AND_QA.md)~~ — completed in PR #22
  5. TalkBack / WCAG AA accessibility labels across `HomeScreen.tsx`, `DictionaryScreen.tsx`, and `ProfileScreen.tsx` — **still open**: PR #23 merged CI files under this title but no screen changes

## 2. Product AI End-to-End Documentation
- **[Product Requirements Document (PRD)](PRD.md)** — Executive summary, personas, product scope, Privacy/Safety/Offline Resilience, and verified success criteria.
- **[System Architecture](ARCHITECTURE.md)** — End-to-end Mermaid diagram, module ownership map, and engineering trade-offs.
- **[Prompt Engineering & LLM Evaluation](PROMPTS.md)** — SDD workflow prompts, production system instructions, JSON guardrails, and offline fallbacks.

## 3. Quantitative Benchmarks & Evidence (`reports/`)
- **[SignBridge Technical Report](reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md)** — Comprehensive engineering report covering architecture, ML benchmarks, and product capabilities.
- **[Google ISLR Phase 0 Benchmark](reports/GOOGLE_ISLR_PHASE0.md)** — Candidate model comparison & 76-landmark Face ablation study.
- **[Google ISLR Phase 5 Acceptance](reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md)** — Python ↔ TS parity (`2.98e-8`), 250-clip accuracy (`86.4%` / `85.6%`), and `0/100` false positives.
- **[Golden Demo Script](reports/DEMO_SCRIPT_GOLDEN.md)** — End-to-end two-way live demo choreography.
- **[LLM & Offline Grammar Evaluation](reports/LLM_EVAL_BENCHMARK.md)** — Offline gloss → English, offline English → ASL, and Gemini response-contract cases with findings and pending live cases.
- **[Testing & QA Protocol](TESTING_AND_QA.md)** — Automated verification gate and Samsung S23 physical-device checklist.

## 4. Archived Historical Plans & Logs (`archive/`)
- Early integration notes, completed migration/expansion plans, and walkthrough logs are preserved for reference in [archive/](archive/).
