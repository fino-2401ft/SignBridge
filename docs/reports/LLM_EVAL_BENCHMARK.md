# LLM & Offline Grammar Evaluation Benchmark

**Date**: 2026-12-14  
**Scope**: Both Live Bridge directions in `src/services/bridgeAi.service.ts` and the offline engine `src/utils/aslToEnglishGrammar.ts`  
**Related**: [Prompts & LLM Evaluation](../PROMPTS.md) · [Spec 004](../../specs/004-live-two-way-bridge/spec.md) · Testing & QA: `docs/TESTING_AND_QA.md`

---

## 1. What Is Evaluated

| Direction | Online path | Offline fallback |
| :--- | :--- | :--- |
| **ASL Gloss → Natural English** | `naturalizeAslGloss(words, { tone, recentTurns })` → Gemini returns `{"sentence":"..."}` | `glossToOfflineEnglish(words, tone, recentTurns)` |
| **English / Voice → ASL Sequence + NMM** | `translateToAslSequence(input, signs)` → Gemini returns `{ spokenEnglish, aslGloss, tokens[{ gloss, signId, nmm }] }` | `parseSentenceToASLGloss` + per-token `resolve` (video → avatar → fingerspelling) |

**Model cascade** (direct Google AI Studio key): `gemini-3.5-flash-lite` → `gemini-2.5-flash` → `gemini-2.0-flash`. HTTP `404` skips to the next model; any other error falls back offline. Keys starting with `sk-or-` route to OpenRouter `google/gemini-2.0-flash-001` (text only).  
**Request settings**: `temperature: 0.2`, `responseMimeType: 'application/json'`, `AbortController` timeout `18000 ms` (text) / `30000 ms` (audio).

## 2. Method

Three groups of cases, each with a different level of evidence:

| Group | Cases | How it was run | Evidence level |
| :--- | :---: | :--- | :--- |
| **A. Offline grammar** | 14 | Real `glossToOfflineEnglish` executed on Node (TypeScript transpiled), no network | Actual output recorded |
| **B. Offline English → ASL** | 6 | Real `translateToAslSequence` with no API key (forces `offline_fallback`) | Actual output recorded |
| **C. Gemini response contract** | 5 | Real `naturalizeAslGloss` / `translateToAslSequence` with a dummy key and a stubbed `fetch` returning scripted HTTP responses | Actual client behaviour recorded; **model quality not measured** |

Group C validates how the client parses, cascades and falls back. It does **not** measure what the live Gemini models actually answer. Live model quality is listed as pending in §6.

**Scoring** for groups A and B: **Pass** = grammatical and faithful to the gloss; **Partial** = understandable but unnatural or with extra tokens; **Fail** = wrong meaning.

## 3. Group A — Offline ASL Gloss → English (`glossToOfflineEnglish`)

Partner context used in A6 and A8: `Partner: "Wait please, hot drink or food?"`.

| # | Gloss | Tone | Context | Actual output | Score | Rule exercised |
| :---: | :--- | :--- | :---: | :--- | :---: | :--- |
| A1 | `TOMORROW MORNING GO SCHOOL` | statement | — | "Tomorrow morning, I will go to school." | Pass | Time-First, future tense |
| A2 | `HELLO WATER PLEASE` | statement | — | "Hello, could I please have some water?" | Pass | Greeting + polite request |
| A3 | `STORE WHERE` | statement | — | "Where is the store?" | Pass | WH-word at end → question |
| A4 | `WATER` | question | — | "Do you want some water?" | Pass | `Question ?` tone |
| A5 | `WATER` | negative | — | "I don't want water." | Pass | `Negative` tone |
| A6 | `NO WATER` | statement | yes | "No thanks, just some water, please." | Pass | Choice-decline discourse rule |
| A7 | `NO WATER` | statement | — | "I don't want water." | Pass | No offer → literal negation |
| A8 | `NO WATER` | negative | yes | "I don't want water." | Pass | `Negative` tone overrides context |
| A9 | `HELLO HOME` | statement | — | "Hello, I am going home." | Pass | Implied verb |
| A10 | `GO HOME` | question | — | "Are you going home?" | Pass | Yes/No question |
| A11 | `LIKE BLUE` | statement | — | "I like blue." | Pass | Implied subject |
| A12 | `THANKYOU` | statement | — | "Thank you." | Pass | Polite marker alone |
| A13 | `HUNGRY FOOD` | statement | — | "I am hungry and want food." | Pass | Leading `STATE_ADJECTIVES` split from object phrase |
| A14 | `HELLO HELLO WATER` | statement | — | "Hello, I want water." | Pass | Duplicate token collapse |

**Result**: 14 / 14 Pass. A13 now separates experiencer adjectives (`STATE_ADJECTIVES`) cleanly from requested items (verified by `scripts/test-live-bridge.cjs`).

## 4. Group B — Offline English → ASL Sequence (no API key)

Token legend: `[v]` local video, `[a]` avatar only, `[-]` no clip, `*` fingerspelled letter.

| # | Input | Actual gloss | Actual tokens | Score | Observation |
| :---: | :--- | :--- | :--- | :---: | :--- |
| B1 | "Wait a moment please. Do you want a hot drink or food?" | `WAIT MOMENT PLEASE YOU WANT HOT DRINK FOOD` | `wait[v]` · M-O-M-E-N-T* · `please[v]` · Y*[-] O* U* · `want[v] hot[v] drink[v] food[v]` | **Partial** | `OR`, `A`, `DO` are dropped, but `MOMENT` and `YOU` are fingerspelled; `Y` has no letter clip |
| B2 | "Hungry? Food or sleep home?" | `HUNGRY FOOD SLEEP HOME` | `hungry[v] food[v] sleep[v] home[v]` | Pass | `OR` dropped, all local videos |
| B3 | "where store" | `STORE WHERE` | `store[a] where[a]` | Pass | WH-word moved to the end; avatar-only signs |
| B4 | "thank-you!" | `THANKYOU` | `thankyou[v]` | Pass | Hyphen and punctuation stripped |
| B5 | "work cab" | `WORK CAB` | `work[v]` · C*[-] A* B* | Pass | Unknown word fingerspelled; missing `C` clip flagged via `missingLetterChar` |
| B6 | "Do you like blue or green?" | `YOU LIKE BLUE GREEN` | Y*[-] O* U* · `like[v] blue[v] green[v]` | **Partial** | `OR` dropped, but `YOU` is fingerspelled |

**Result**: 4 Pass, 2 Partial. The offline parser keeps pronouns and filler nouns (`YOU`, `MOMENT`) that the Gemini prompt explicitly drops, so offline replies are longer and include fingerspelling.

## 5. Group C — Gemini Response Contract (stubbed transport)

| # | Scripted response | Function | Actual client result | Models called | Verdict |
| :---: | :--- | :--- | :--- | :--- | :---: |
| C1 | HTTP 200, body wrapped in a ```` ```json ```` Markdown fence | `naturalizeAslGloss(['no','water'], statement + context)` | `"No thanks, just water is fine."`, provider `gemini` | `gemini-3.5-flash-lite` | Pass — fence stripped before `JSON.parse` |
| C2 | HTTP 404, then HTTP 200 | `naturalizeAslGloss(['store','where'])` | `"Where is the store?"`, provider `gemini` | `3.5-flash-lite` → `2.5-flash` | Pass — 404 cascades to the next model |
| C3 | HTTP 429 | `naturalizeAslGloss(['water'], question)` | `"Do you want some water?"`, provider `offline_fallback` | `3.5-flash-lite` only | Pass — quota error falls back offline without throwing |
| C4 | HTTP 200, `{"sentence":""}` | `naturalizeAslGloss(['hello','home'])` | `"Hello, I am going home."`, provider `offline_fallback` | `3.5-flash-lite` | Pass — empty sentence treated as failure |
| C5 | HTTP 200 with an `OR` token and an invalid `headMovement: "bogus"` | `translateToAslSequence("Wait a moment please. Do you want a hot drink or food?")` | Tokens `wait please hot drink` · O-R* (`raised/tilt`) · `food` (`raised/none`) | `3.5-flash-lite` | **Partial** — invalid NMM values are sanitised to `none`, but an `OR` token returned by the model is fingerspelled. The client relies on the prompt alone to drop conjunctions. |

## 6. Live Model Quality (`gemini-3.5-flash-lite`, Executed `2026-12-14`)

Cases `L1–L5` were executed against the live Google Gemini REST API (`gemini-3.5-flash-lite`) via `naturalizeAslGloss` and `translateToAslSequence` in `src/services/bridgeAi.service.ts` on `2026-12-14`; `L6` was exercised on Samsung Galaxy S23 (`SM-S911N`) during physical QA check `Q7`.

| # | Input | Expected behaviour (from the production prompt) | Verbatim output & latency | Verdict |
| :---: | :--- | :--- | :--- | :---: |
| L1 | Gloss `NO WATER`, tone statement, partner asked "hot drink or food?" | A contextual decline such as "No, just some water, please." | `"No thanks, just some water, please."` (`gemini-3.5-flash-lite`, `1018 ms`) | **Pass** |
| L2 | Gloss `HUNGRY FOOD` | A grammatical sentence | `"I am hungry and want some food."` (`gemini-3.5-flash-lite`, `685 ms`) | **Pass** |
| L3 | Gloss `HELLO HOME` | "Hello, I am going home." | `"Hello, I am going home."` (`gemini-3.5-flash-lite`, `645 ms`) | **Pass** |
| L4 | Text "Wait a moment please. Do you want a hot drink or food?" | Tokens `WAIT, PLEASE, HOT, DRINK, FOOD` (no `OR`, no fingerspelling) | `spokenEnglish`: `"Wait a moment please. Do you want a hot drink or food?"` · `aslGloss`: `WAIT PLEASE HOT DRINK FOOD` · tokens: `wait, please, hot, drink, food` (`gemini-3.5-flash-lite`, `1202 ms`) | **Pass** |
| L5 | Text "Hungry? Food or sleep home?" | Tokens `HUNGRY, FOOD, SLEEP, HOME` | `spokenEnglish`: `"Hungry? Food or sleep home?"` · `aslGloss`: `HUNGRY FOOD SLEEP HOME` · tokens: `hungry, food, sleep, home` (`gemini-3.5-flash-lite`, `1393 ms`) | **Pass** |
| L6 | 10 s voice recording of L4 | `spokenEnglish` transcript + same tokens as L4 within `30000 ms` | Pass on Samsung S23 (`SM-S911N`, `Q7` manual verification: 10s voice reply translated and played cleanly; verbatim transcript not dumped to logcat) | **Pass (device Q7 check)** |

## 7. Findings & Recommendations

| # | Finding | Evidence | Recommendation |
| :---: | :--- | :--- | :--- |
| F1 | ~~Offline grammar mishandles adjective + noun glosses~~ | A13 | **Fixed (`2026-12-14`)**: Added `STATE_ADJECTIVES` handling in `src/utils/aslToEnglishGrammar.ts` + regression check in `scripts/test-live-bridge.cjs` (`"I am hungry and want food."`). |
| F2 | Offline English → ASL keeps pronouns and filler nouns | B1, B6 | Apply the same drop list as the Gemini prompt (`you`, `moment`, `do`, `a`, `the`, `or`, `and`) in the offline parser |
| F3 | No client-side guard against conjunction tokens from the model | C5 | Filter `or` / `and` tokens in `translateToAslSequence` after parsing |
| F4 | Letter clips are missing for `C` and `Y` | B5, B1 | Record `asl_c.mp4` and `asl_y.mp4`, or add avatar motion for these letters |

## 8. Reproduce

Groups A and B run with the same TypeScript loader used by `scripts/test-live-bridge.cjs` (transpile `.ts` with `typescript`, stub `expo-av` and `react-native`), with `EXPO_PUBLIC_GEMINI_API_KEY` unset. Group C additionally sets a dummy key and replaces `global.fetch` with a stub that returns the scripted responses above. A1–A6, A9 and B3–B5 are already covered by assertions in `scripts/test-live-bridge.cjs`.
