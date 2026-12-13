# SignBridge v2 — Documentation Index (SDD)

This directory follows **Spec-Driven Development (SDD)** alongside **Product AI End-to-End** documentation standards.

## 1. Governance & Executable Feature Specs
- **[Project Constitution](../.specify/memory/constitution.md)** — Core Offline-First, Privacy-on-RAM, TypeScript Strictness, 2.5D Avatar CSP, Anti-AI-Slop UI, and CI invariants.
- **[Spec 001: Offline On-Device ISLR Recognition](../specs/001-offline-islr-recognition/spec.md)** — `spec.md` · [plan.md](../specs/001-offline-islr-recognition/plan.md) · [data-model.md](../specs/001-offline-islr-recognition/data-model.md) · [tasks.md](../specs/001-offline-islr-recognition/tasks.md) · [quickstart.md](../specs/001-offline-islr-recognition/quickstart.md)
- **[Spec 002: Live Two-Way Bridge & 2.5D Sign Avatar](../specs/002-live-two-way-bridge-avatar/spec.md)** — `spec.md` · [plan.md](../specs/002-live-two-way-bridge-avatar/plan.md) · [data-model.md](../specs/002-live-two-way-bridge-avatar/data-model.md) · [contracts/bridge-ai-audio.md](../specs/002-live-two-way-bridge-avatar/contracts/bridge-ai-audio.md) · [tasks.md](../specs/002-live-two-way-bridge-avatar/tasks.md)
- **Teammate Open PR Backlog:** `specs/003-asl-pedagogy-gamification/` and `docs/product/` (`01-product-discovery.md`, `02-user-stories-acceptance.md`) are structured cleanly using `.specify/templates/` for collaborative teammate Pull Requests.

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
