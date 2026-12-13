# SignBridge v2 — AI Coding Agent Operating Standards

This repository follows **Spec-Driven Development (SDD)** powered by [GitHub Spec Kit](https://github.com/github/spec-kit) combined with strict TypeScript, offline-first ML verification, and Anti-AI-Slop UI craftsmanship.

## Single Source of Truth (Read Order)

1. **Project Constitution:** [.specify/memory/constitution.md](.specify/memory/constitution.md) — non-negotiable architectural, privacy, ML parity, and verification principles.
2. **Product & Architecture Docs:** [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PROMPTS.md](docs/PROMPTS.md).
3. **Executable Feature Specs:** `specs/001-core-auth-navigation-ai-chat/`, `specs/002-asl-curriculum-dictionary-flashcards/`, `specs/003-offline-islr-recognition/`, `specs/004-live-two-way-bridge/`, `specs/005-offline-sign-avatar-2-5d/`, `specs/006-roleplay-creator-studio/`, and [`specs/007-gamification-leaderboards-profile/`](specs/007-gamification-leaderboards-profile/spec.md).
4. **Session Memory:** [.agents/memory/ACTIVE_CONTEXT.md](.agents/memory/ACTIVE_CONTEXT.md) and [.agents/memory/DECISION_LOG.md](.agents/memory/DECISION_LOG.md).

## Installed Agent Skills (`.agents/skills/`)

| Category | Skills | Purpose |
| :--- | :--- | :--- |
| **Spec-Driven Development (GitHub Spec Kit)** | `speckit-constitution`, `speckit-specify`, `speckit-clarify`, `speckit-plan`, `speckit-checklist`, `speckit-tasks`, `speckit-analyze`, `speckit-implement`, `speckit-converge` | Author, refine, cross-check, and implement executable feature specifications under `specs/`. |
| **Engineering Rigor** | `ts-strict-engineering`, `ecc-research-first`, `agent-harness-best-practices` | Zero `any`, research callers before edits, OWASP/secret hygiene, surgical diffs. |
| **Design Excellence** | `ui-ux-pro-max`, `impeccable-design` | 100% English Anti-AI-Slop UI (`#F8FAFC`/`#FFFFFF`/`#0EA5E9`), WCAG AA legibility. |
| **Context & Efficiency** | `persistent-memory`, `token-optimizer-caveman` | High-signal reporting and durable session handoff via `.agents/memory/`. |

## Mandatory Verification Gate

Before committing or opening a Pull Request, agents MUST run and pass all checks mirrored in `.github/workflows/ci.yml`:

```powershell
npx tsc --noEmit
node scripts/test-live-bridge.cjs
python -m unittest scripts/test_avatar_motion.py
```

- Never commit `.env`, `google-services.json`, `.venv/`, or API keys.
- Never overwrite custom Android Kotlin ML plugins (`android/app/src/main/java/.../ml/HolisticLandmarkPlugin.kt`) via destructive prebuilds.
- Keep all specs in `specs/` 100% aligned with actual files in `src/`, `android/`, and `assets/`.
