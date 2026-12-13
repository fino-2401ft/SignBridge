# Engineering Standards & Quality Protocols

## 1. Superpowers Integration
- **Brainstorming First**: For any feature request or creative task, explore intent, user requirements, and technical design before jumping straight into code.
- **Test-Driven Development (TDD)**: Write or update automated unit/integration tests before writing implementation code. Run tests to confirm red-green-refactor cycle.
- **Systematic Debugging**: When bugs or test failures occur, follow the 4-phase debugging framework: Root Cause Investigation -> Pattern Analysis -> Minimal Hypothesis Testing -> Verification. Never apply random shotgun fixes.
- **Verification Before Completion**: Run actual test and build commands (`npm test`, `tsc --noEmit`, etc.) before claiming a task is done. Evidence before assertions always.

## 2. Strict TypeScript & Architecture (Matt Pocock Philosophy)
- **Zero `any`**: Strictly ban `any`. Use `unknown` with runtime type narrowing (Zod, Type Guards) or generics.
- **Discriminated Unions**: Model states with mutually exclusive discriminants rather than independent booleans.
- **Clean Separation of Concerns**: Keep UI components pure; isolate data fetching, side effects, and state stores into dedicated hooks/services.

## 3. Defensive Editing & Security (ECC Philosophy)
- **Research First**: Inspect callers, interfaces, and schemas before touching any line of code.
- **Surgical Edits**: Never rewrite working files completely when a minimal diff works.
- **Security Guardrails**: Always check for SQLi, XSS, IDOR, and hardcoded secrets before saving code.
