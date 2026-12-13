# SignBridge — Testing & QA Protocol

> **Scope:** Automated verification gate (mirrored in `.github/workflows/ci.yml`) plus a manual physical-device protocol for behaviour that cannot run in CI (camera, microphone, offline mode, live LLM quality).
> **Related:** [LLM & Offline Grammar Evaluation](reports/LLM_EVAL_BENCHMARK.md) · [Spec 004: Live Bridge](../specs/004-live-two-way-bridge/spec.md) · [Spec 005: Sign Avatar](../specs/005-offline-sign-avatar-2-5d/spec.md) · [Spec 007: Gamification](../specs/007-gamification-leaderboards-profile/spec.md)

## 1. Automated Suite

Run every command from the repository root before committing or opening a Pull Request.

| # | Command | What it verifies | Expected result |
| :--- | :--- | :--- | :--- |
| 1 | `npx tsc --noEmit` | Strict TypeScript compile of `src/` | Exit code `0`, no diagnostics |
| 2 | `node scripts/test-live-bridge.cjs` | Live Bridge grammar, offline English → ASL parsing, Gemini contract | `8` tests, `8` pass |
| 3 | `node scripts/test-curriculum-grammar.cjs` | 250 ISLR labels, verified demo signs, roleplay sign IDs and gloss pools, `videoMap.ts` ↔ `signThumbMap.ts` parity, media assets on disk | `7` tests, `7` pass |
| 4 | `python -m unittest scripts/test_avatar_motion.py` | 2.5D avatar motion data | `2` tests, `OK` |
| 5 | `python scripts/verify_markdown_links.py` | Relative Markdown links, unresolved placeholders, leaked API key patterns | `0 problem(s) found` |

CI runs commands 1–3 in the Node job and commands 4–5 in the Python job.

## 2. Physical Device Protocol

**Reference device:** Samsung Galaxy S23 (Android), release or development build installed via `npx expo run:android`. Do **not** run `npx expo prebuild --clean`; it would overwrite the custom Kotlin ML plugins under `android/`.

Record each run in the result columns. Leave a row blank until it has been executed on a device; never pre-fill results.

**Tester:** ______ · **Build / commit:** ______ · **Date:** ______

### 2.1 Offline Resilience

| ID | Steps | Expected | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Q1 | Enable Airplane Mode, open **Practice**, sign a verified demo sign | On-device ISLR still returns a prediction | | |
| Q2 | Airplane Mode, open **Dictionary**, play a sign video | Bundled local `.mp4` plays | | |
| Q3 | Airplane Mode, open **Live Bridge**, type an English sentence | Offline English → ASL parser returns a sign sequence (unknown words fingerspelled) | | |
| Q4 | Airplane Mode, sign a gloss sequence in **Live Bridge** | Offline gloss → English fallback sentence is shown | | |

### 2.2 Camera

| ID | Steps | Expected | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Q5 | In **Free Sign Practice**, tap the camera toggle (`Front` / `Back`) | Preview switches sensor; skeleton overlay stays aligned | | |
| Q6 | Send the app to background with the camera open, then return | Camera preview resumes without a restart | | |

### 2.3 Live Bridge Audio & Playback

| ID | Steps | Expected | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Q7 | Start a voice reply and keep talking | Button shows `Stop (N/10s)` and recording stops automatically at 10 seconds | | |
| Q8 | Tap **Flip 180°** on the sign sequence player | Player rotates 180° for the hearing partner across the table | | |
| Q9 | Cycle avatar speed `1.0x → 0.75x → 0.5x → 0.25x` | Playback slows at each step and loops back to `1.0x` | | |

### 2.4 Gamification & Profile (Spec 007)

| ID | Steps | Expected | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Q10 | With ≥ 100 XP, tap **Unlock · 100 XP** on a locked unit of the **Learning Path**, confirm **Unlock (100 XP)** | Unit unlocks and total XP drops by exactly `100` | | |
| Q11 | With < 100 XP, tap **Need 100 XP** on a locked unit | `Not Enough XP` alert; XP is unchanged | | |
| Q12 | Profile → edit avatar → **Gallery**, pick a photo | Square crop, avatar updates on Profile and leaderboard row | | |
| Q13 | Profile → edit avatar → **Take Photo** | Camera opens, photo is cropped square and saved | | |
| Q14 | Open the leaderboard, toggle **View All N Learners** / **Show Top 5**, tap a member | List expands/collapses; member modal opens with stats | | |

### 2.5 Live LLM Quality (network on, valid Gemini key)

These cases mirror §6 of the [LLM evaluation report](reports/LLM_EVAL_BENCHMARK.md).

| ID | Input | Expected | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| L1 | Gloss `NO WATER`, partner asked "hot drink or food?" | A contextual decline such as "No, just some water, please." | | |
| L2 | Gloss `HUNGRY FOOD` | A grammatical sentence | | |
| L3 | Gloss `HELLO HOME` | "Hello, I am going home." | | |
| L4 | Text "Wait a moment please. Do you want a hot drink or food?" | Tokens `WAIT, PLEASE, HOT, DRINK, FOOD` (no `OR`, no fingerspelling) | | |
| L5 | Text "Hungry? Food or sleep home?" | Tokens `HUNGRY, FOOD, SLEEP, HOME` | | |
| L6 | 10 s voice recording of L4 | Transcript plus the same tokens as L4 within `30000 ms` | | |

## 3. Reporting

- A failed row must include the build/commit and a short reproduction in **Notes**.
- Copy the completed L1–L6 results back into §6 of `docs/reports/LLM_EVAL_BENCHMARK.md`, replacing `Pending`.
- Never paste API keys, `.env` contents or `google-services.json` into reports or issues.
