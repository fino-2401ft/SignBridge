# Project Operating Standards & Agent Skills Orchestration

This workspace (`ver2`) uses a unified AI coding methodology combining:
1. **Engineering Rigor**: Superpowers (TDD, Systematic Debugging, Brainstorming) + Matt Pocock (Strict TS, Clean Architecture, Grill-Me) + ECC (Research-First, Security Auditing).
2. **Token Efficiency & Memory**: JuliusBrussee/Caveman (Dense signal, zero fluff) + Claude-Mem (`.agents/memory/ACTIVE_CONTEXT.md`).
3. **Design Excellence**: NextLevelBuilder/UI-UX Pro Max + Impeccable (Craftsmanship, WCAG AA, Fluid Typography, Micro-interactions).
4. **Resilient Execution**: Devin / Claude Code harness patterns (No blind command retries, evidence before assertions).

---

## Skill Map & When to Invoke

| Skill Identifier | Location | Primary Trigger / Usage |
| :--- | :--- | :--- |
| **`superpowers`** (Global) | Active globally | Trigger `brainstorming` before features, `test-driven-development` before code, `systematic-debugging` on errors, `verification-before-completion` before closing. |
| **`ts-strict-engineering`** | `.agents/skills/ts-strict-engineering/` | Whenever writing or refactoring TypeScript. Zero `any`, discriminated unions, Zod validation, 'grill-me' type design. |
| **`ecc-research-first`** | `.agents/skills/ecc-research-first/` | Before modifying existing code or debugging. Investigate call graphs, perform security scans (OWASP/IDOR), minimal surgical diffs. |
| **`token-optimizer-caveman`**| `.agents/skills/token-optimizer-caveman/` | Token-saving mode: eliminate conversational fluff, provide dense high-signal diffs and reports. |
| **`persistent-memory`** | `.agents/skills/persistent-memory/` | Session wake-up and handoff. Read/update `.agents/memory/ACTIVE_CONTEXT.md` to prevent context loss. |
| **`ui-ux-pro-max`** | `.agents/skills/ui-ux-pro-max/` | Building front-end components, styling, animations, fluid scales, and responsive layouts. |
| **`impeccable-design`** | `.agents/skills/impeccable-design/` | Design system auditing, removing generic AI aesthetics, enforcing `DESIGN.md` and `PRODUCT.md`. |
| **`agent-harness-best-practices`**| `.agents/skills/agent-harness-best-practices/` | Terminal execution safety, error diagnostics, and defensive file editing. |

---

## Operating Guidelines for Agents

1. **Start of Work**: Check `.agents/memory/ACTIVE_CONTEXT.md` to understand active state and immediate milestones.
2. **Before Modifying Code**: Search callers and inspect interfaces first (`ecc-research-first`).
3. **Writing Code**: Strict typing (`ts-strict-engineering`), automated tests first (`test-driven-development`).
4. **Building UI**: Modern tokens, micro-interactions, accessibility (`ui-ux-pro-max`, `impeccable-design`).
5. **Output Delivery**: High signal, concise, targeted diffs (`token-optimizer-caveman`).
6. **Milestone Completion**: Update `.agents/memory/ACTIVE_CONTEXT.md` with status and next steps (`persistent-memory`).
