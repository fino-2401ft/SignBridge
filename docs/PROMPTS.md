# Prompt Engineering, SDD Log & LLM Evaluation — SignBridge v2

**Last Updated:** 2026-12-13  
**Scope:** Covers both (A) the **Spec-Driven Development (SDD)** AI coding workflow (`GitHub Spec Kit`) and (B) the **production LLM system prompts & evaluation guardrails** running inside SignBridge v2.

---

## 1. Spec-Driven Development (SDD) Workflow Prompts

Development followed GitHub Spec Kit phases backed by custom workspace skills in `.agents/skills/`:

1. **Constitution & Principles (`/speckit-constitution`)**: Established the 6 invariants in [.specify/memory/constitution.md](../.specify/memory/constitution.md) enforcing Offline-First Edge AI, Camera Privacy-on-RAM, SHA-256 ML parity, `default-src 'none'` Canvas sandboxing, 100% English Anti-AI-Slop UI, and CI Verification Gates.
2. **Feature Specification (`/speckit-specify`)**: Authored prioritized user stories (`P1`–`P3`), edge cases, functional requirements (`FR-*`), and measurable outcomes (`SC-*`) across [001-core-auth-navigation-ai-chat](../specs/001-core-auth-navigation-ai-chat/spec.md), [002-asl-curriculum-dictionary-flashcards](../specs/002-asl-curriculum-dictionary-flashcards/spec.md), [003-offline-islr-recognition](../specs/003-offline-islr-recognition/spec.md), [004-live-two-way-bridge](../specs/004-live-two-way-bridge/spec.md), [005-offline-sign-avatar-2-5d](../specs/005-offline-sign-avatar-2-5d/spec.md), and [006-roleplay-creator-studio](../specs/006-roleplay-creator-studio/spec.md).
3. **Architecture Planning (`/speckit-plan` + `ecc-research-first`)**: Mapped existing call graphs, validated `hoyso48` Face ablation tables before modifying `HolisticLandmarkPlugin.kt`, and locked contracts in [bridge-ai-audio.md](../specs/004-live-two-way-bridge/contracts/bridge-ai-audio.md), [avatar-canvas-protocol.md](../specs/005-offline-sign-avatar-2-5d/contracts/avatar-canvas-protocol.md), and [firestore-decks-tutor.md](../specs/006-roleplay-creator-studio/contracts/firestore-decks-tutor.md).
4. **Verification & Parity Auditing (`/speckit-analyze` + `ts-strict-engineering`)**: Enforced `npx tsc --noEmit`, `node scripts/test-live-bridge.cjs`, and `python -m unittest scripts/test_avatar_motion.py` after every change.

---

## 2. Production System Prompts Running in App Code

### 2.1. Live Bridge: ASL Gloss → Natural English (`src/services/bridgeAi.service.ts`)
- **Purpose:** Converts recognized offline gloss tokens + optional tone (`statement | question | negative`) + up to 3 recent turns (`recentTurns`) into one complete English sentence.
- **Exact System Prompt Core:**
  > *"You are translating isolated American Sign Language (ASL) gloss tokens from a Deaf signer into ONE concise, natural, grammatically complete English sentence. Account for ASL Time-First order (e.g. TOMORROW MORNING), Topic-Comment structure, omitted subjects/articles/prepositions/linking verbs (e.g., 'HELLO HOME' without a verb means 'Hello, I am going home.'), the requested Tone (statement, question, or negative), and the recent conversation context if present. CRITICAL ASL DISCOURSE RULE: When Tone is 'statement' and the Partner recently asked an offering or choice question (e.g., 'Do you want a hot drink or food?'), a leading NO followed by a noun/preference (e.g., 'NO WATER') declines the partner's offer and selects that preference instead — translate naturally as 'No, just some water, please.' ... Return ONLY JSON `{\"sentence\":\"...\"}`."*

### 2.2. Live Bridge: English / Voice → ASL Sequence + NMM (`src/services/bridgeAi.service.ts`)
- **Purpose:** Accepts typed text or `.m4a` voice audio, transcribes `spokenEnglish`, strips ASL-omitted English glue (`do`, `are`, `is`, `the`, `or`, `and`), constrains `signId` selection to `DEMO_PRIORITY_IDS` + dictionary/avatar labels, and emits facial grammar cues (`NmmCue`).
- **Contract Output:** JSON `{ spokenEnglish, aslGloss, facialExpression, grammarNote, tokens: [{ gloss, signId, nmm }] }`.

### 2.3. Interactive Roleplay AI Gloss Tutor (`src/services/aiGlossTutor.service.ts`)
- **Purpose:** Coaches learners in converting any free-form English or Vietnamese sentence into ASL Gloss, matching available library IDs, facial expression instructions, and grammar notes.

### 2.4. Conversational ASL Assistant (`src/services/ai.service.ts`)
- **Purpose:** Scope-constrained ASL & Deaf-culture Q&A tutor answering in the user's language (`Vietnamese` or `English`) while politely redirecting off-topic queries back to ASL learning.

---

## 3. Prompt Evaluation & Guardrails *(LLM Eval)*

| Risk Vector | Mitigation / Guardrail in `src/services/` | Automated Test / Evidence |
| :--- | :--- | :--- |
| **Markdown Code Fences / Malformed JSON** | `responseMimeType: 'application/json'` on Gemini plus regex stripping (`stripMarkdownFences`) and defensive JSON slicing + runtime field coercion (`cue()`, `record()`, `string()`). | Verified via `bridgeAi.service.ts` & `aiGlossTutor.service.ts` strict parsers (`npx tsc --noEmit` exit `0`). |
| **Hallucinating Unavailable Sign IDs** | `translateToAslSequence` injects `canonicalIds` (`DEMO_PRIORITY_IDS` + dictionary + `AVATAR_SIGN_LABELS`) directly into the prompt and suppresses filler tokens (`or`/`and`); `resolve()` maps unmatched words cleanly to `asl_<letter>` fingerspelling without broken clips. | Tested in `scripts/test-live-bridge.cjs` (`offline replies preserve words...`, `hyphenated or punctuated gloss normalizes cleanly...`, `250-sign avatar catalog resolves...`). |
| **Semantic Misinterpretation of `NO <pref>`** | Explicit `CRITICAL ASL DISCOURSE RULE` paired with `recentTurns` context (tested both in Gemini live prompt and offline `aslToEnglishGrammar.ts`). | Verified in `scripts/test-live-bridge.cjs` (Test 8: `offline ASL-to-English grammar builds complete sentences with tone and grammar rules`). |
| **Model Deprecation / HTTP 404 / Quota Spikes (`429`/`503`)** | Ordered model cascade (`gemini-3.5-flash-lite` → `2.5-flash` → `2.0-flash`) skips HTTP `404` automatically; `AbortController` caps timeouts (`18s` text, `30s` audio); `naturalizeAslGloss` and text `translateToAslSequence` never fail UI—falling back deterministically to `aslToEnglishGrammar.ts` (`offline_fallback`). | `scripts/test-live-bridge.cjs` passes **8 / 8** tests validating missing keys and offline fallback determinism. |
| **Out-of-Domain Prompt Drift** | `ai.service.ts` restricts SignBridge AI chat persona to ASL linguistics, Deaf culture, and app guidance, redirecting off-topic prompts politely. | Audited directly in `src/services/ai.service.ts`. |
