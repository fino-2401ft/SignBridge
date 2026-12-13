# Gemini & Antigravity Agent Configuration

See [AGENTS.md](AGENTS.md) and [.specify/memory/constitution.md](.specify/memory/constitution.md) for full workspace operating standards and Spec-Driven Development (SDD) governance.

- Follow installed Spec Kit and engineering skills under `.agents/skills/`.
- Read [.agents/memory/ACTIVE_CONTEXT.md](.agents/memory/ACTIVE_CONTEXT.md) at session start and update it on major milestones.
- Verify all changes against `npx tsc --noEmit`, `node scripts/test-live-bridge.cjs`, and `python -m unittest scripts/test_avatar_motion.py`.
