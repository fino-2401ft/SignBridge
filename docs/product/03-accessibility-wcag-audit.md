# 03 — WCAG 2.1 AA & Deaf-First Accessibility Audit

**Audit date:** 2026-12-14
**Scope:** React Native UI in `src/` on `main` (Android, portrait, Expo SDK 54)
**Method:** Static code review of styles, props, and copy, plus contrast ratios computed with the WCAG 2.1 relative-luminance formula. On-device TalkBack verification is a follow-up task (see §8).
**Related:** [01 — Product Discovery](01-product-discovery.md) · [02 — User Stories](02-user-stories-acceptance.md) · [Constitution](../../.specify/memory/constitution.md)

---

## 1. Why Accessibility Is a Core Requirement Here

SignBridge's primary persona, **Alex**, is Deaf or hard of hearing. For Alex, accessibility is the product itself. Two lenses apply:

1. **Deaf-first:** every piece of feedback must be visual (or haptic), never audio-only.
2. **WCAG 2.1 AA:** legibility, screen-reader support (TalkBack), and operability for all users, including hearing learners with low vision or motor impairments.

The [Constitution](../../.specify/memory/constitution.md) requires the palette `#F8FAFC` canvas, `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A` ink, and `#0EA5E9` / `#0284C7` accents, and it requires WCAG AA legibility. This audit checks the code against both requirements.

---

## 2. Executive Summary

| Area | Result | Key finding |
| :--- | :---: | :--- |
| Deaf-first, non-audio feedback | **Pass** | No audio-only cues found. TTS failure falls back to `Vibration.vibrate(40)` and keeps the text on screen. Camera problems are shown as text banners. |
| Partner View (`Flip 180°`) | **Pass** | `rotate: '180deg'` in `SignSequencePlayer.tsx` and `SignAvatarPlayer.tsx`. |
| Body text contrast (`#0F172A`, `#475569`) | **Pass** | 7.2:1 to 17.9:1 on `#FFFFFF` and `#F8FAFC`. |
| Accent / button text contrast | **Fail** | White on `#0EA5E9` is **2.77:1**. White on `#0284C7` is **4.10:1**. Both are below 4.5:1 for normal text. |
| Placeholder / muted text (`#94A3B8`) | **Fail** | 2.45:1 to 2.56:1. |
| Touch target size (`>= 44dp`) | **Partial** | Main Bridge actions and the tab bar pass. Many icon buttons are 34–38dp, and `hitSlop` is used nowhere. |
| Screen reader names & roles (TalkBack) | **Partial** | 230 touchable elements in `src/*.tsx`, but `accessibilityLabel` appears only 7 times, in 5 files. `accessibilityHint` is used 0 times. |
| Text scaling | **Pass (with risk)** | `allowFontScaling={false}` is never used. Fixed-height pills may clip at large font scales. |
| Reduced motion | **Gap** | `AccessibilityInfo` is never queried. Entrance animations (`react-native-animatable`) always play. |

---

## 3. Deaf-First Checks

| # | Check | Evidence | Result |
| :--- | :--- | :--- | :---: |
| D1 | No feedback depends on sound alone | `expo-av` is used in screens only for `<Video>` (`LessonScreen`, `RoleplaySessionScreen`, `WelcomeScreen`). No success or error sounds exist. Practice and Roleplay results are shown visually. | Pass |
| D2 | Spoken output always has a text equivalent | `TranslationScreen.tsx` shows the English sentence and gloss chips before and after `Speak`. The banner shows `naturalEnglish`, the gloss, and `voiceStatus`. | Pass |
| D3 | Audio failure is signalled without sound | `bridgeAudio.service.ts:269` calls `Vibration.vibrate(40)` and returns `Voice unavailable. Text is ready.` | Pass |
| D4 | Camera problems are signalled visually | `CameraHudAlerts.tsx` shows text banners: `Low light — move to a brighter area` (`luma < 45`), `No hands detected — bring your hands into frame`, and `Hands near edge — step back slightly`. | Pass |
| D5 | Recognition state is visible | A phase dot in `TranslationScreen.tsx` (grey idle, red signing, green cooldown, sky listening), `statusMessage` text, a confidence chip, and an FPS pill. | Pass, see note |
| D6 | The reply can face the partner | `Flip 180°` in `SignSequencePlayer.tsx` and `Partner flip 180°` in `BridgeConversationList.tsx`. | Pass |
| D7 | Replies are shown in ASL, not only text | `SignSequencePlayer.tsx` plays per-token video, then the Sign Avatar, then fingerspelling, with progressive English highlighting. | Pass |
| D8 | Signing pace can be slowed | Avatar and sequence speeds `1.0x` / `0.75x` / `0.5x` / `0.25x`. | Pass |

**Note on D5:** the phase dot uses color only, but the adjacent `statusMessage` text carries the same information, so WCAG 1.4.1 (Use of Color) is satisfied.

---

## 4. Color Contrast (WCAG 1.4.3 AA / 1.4.11 AA)

Thresholds: **4.5:1** for normal text. **3:1** for large text (`>= 24px`, or `>= 18.66px` bold) and for UI component boundaries.

### 4.1 Measured Pairs Used in Code

| Foreground | Background | Ratio | Where it is used (example) | Text size | Result |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `#0F172A` | `#FFFFFF` | 17.85 | Titles, `sentenceText` (`TranslationScreen`) | 15–22px | Pass |
| `#0F172A` | `#F8FAFC` | 17.06 | Text on the canvas | any | Pass |
| `#475569` | `#FFFFFF` | 7.58 | `subtitle`, `sheetSub`, `bannerGlossCaption` | 11–13px | Pass |
| `#64748B` | `#F8FAFC` | 4.55 | Inactive `tonePillText` | 11px | Pass (borderline) |
| `#0369A1` | `#E0F2FE` | 5.17 | `glossChipText`, `confidenceChipText` | 11–12px | Pass |
| `#0C4A6E` | `#F1F5F9` | 8.63 | `BridgeButton` labels (`SignSequencePlayer`) | default | Pass |
| `#FFFFFF` | `#0EA5E9` | **2.77** | `Reply` button (`replyPrimaryBtn`), `historyBadge` | 10–13px bold | **Fail** |
| `#FFFFFF` | `#0284C7` | **4.10** | `Start` button (`toggleBtnStart`) | 13px bold | **Fail** |
| `#FFFFFF` | `#EF4444` | **3.76** | `Stop` button (`toggleBtnStop`) | 13px bold | **Fail** |
| `#0284C7` | `#E0F2FE` | **3.57** | Active `tonePillText` | 11px bold | **Fail** |
| `#0284C7` | `#FFFFFF` | **4.10** | `Speak` label (`secondaryActionLabel`) | 10px bold | **Fail** |
| `#94A3B8` | `#F8FAFC` | **2.45** | Composer placeholder, `sentencePlaceholder` | 13–15px | **Fail** |
| `#FFFFFF` | `#2DC7FF` | **1.96** | `primaryBtn` (`COLORS.primary`), the camera permission button | 14px bold | **Fail** |
| `#0EA5E9` | `#FFFFFF` | 2.77 | Accent borders (`tonePillActive`, `BridgeButton` selected) | non-text | Fail 1.4.11 on its own, but the selected state also changes background and text, so it does not rely on the border |

### 4.2 Palette Drift

- `src/theme/theme.ts` defines `COLORS.primary = '#2DC7FF'`, `COLORS.text = '#1A1C1C'`, and `COLORS.background = '#F9F9F9'`. These do **not** match the Constitution palette (`#0EA5E9`, `#0F172A`, `#F8FAFC`).
- Screens mostly bypass the theme with hardcoded hex values. A count of occurrences in `src/**/*.{ts,tsx}` gives `#0284C7` ×153, `#0F172A` ×106, `#0EA5E9` ×56, `#F8FAFC` ×52, and `#2DC7FF` ×51.
- `#2DC7FF` is the lowest-contrast accent in use (1.96:1 against white). Any white text on it fails.

---

## 5. Touch Target Size

WCAG 2.1 SC 2.5.5 (Target Size, **AAA**) asks for 44×44 CSS px, and Android Material guidance recommends 48×48dp. This project adopts **`>= 44dp`** as its own bar. `hitSlop` is used **0** times in `src/`, so each visible size below is also the touch size.

| Element | File | Size | Result |
| :--- | :--- | :--- | :---: |
| Bottom tab buttons | `AppNavigator.tsx` (`pillCapsule` height 56, `pillTabBtn` flex 1) | 56dp tall, about 1/5 of the width | Pass |
| `Start` / `Clear` / `Speak` / `Reply` | `TranslationScreen.tsx` | `height: 44` | Pass |
| Camera flip pill (`Front` / `Back`) | `TranslationScreen.tsx` `flipPillBtn` | `height: 34` | Fail |
| Tone pills (`Statement` / `Question ?` / `Negative`) | `TranslationScreen.tsx` `tonePill` | `height: 28` | Fail |
| `Undo` chip | `TranslationScreen.tsx` `undoInlineChip` | `paddingVertical: 3` + 11px text, about 23dp | Fail |
| Inline replay (speaker icon) | `TranslationScreen.tsx` `inlineReplayBtn` | 34×34 | Fail |
| Modal close (`×`) | `TranslationScreen.tsx` `modalCloseBtn` | 34×34 | Fail |
| Practice camera flip | `PracticeScreen.tsx` `flipBtn` | 36×36 | Fail |
| Roleplay back button | `RoleplaySessionScreen.tsx` `backBtn` | 36×36 | Fail |
| Back buttons | `DictionaryScreen`, `CreatorStudioScreen`, `DeckEditorScreen`, `RoleplayHubScreen` (`backBtn`) | 38×38 | Fail (near) |
| Sequence player buttons (incl. `Flip 180°`, speeds) | `SignSequencePlayer.tsx` `button` | `minHeight: 38` | Fail (near) |
| Lesson / flashcard close | `LessonScreen.tsx`, `FlashCardReviewScreen.tsx` `closeBtn` | `padding: 4` around the icon | Fail |

---

## 6. Screen Reader (TalkBack) — WCAG 1.1.1 / 4.1.2

A `TouchableOpacity` is focusable by default, and TalkBack reads its child `<Text>`. Buttons that **contain text** therefore get a usable name. The problems are:

1. **Icon-only buttons have no name.** Examples: modal close `×` and inline replay (`TranslationScreen.tsx`), the Practice camera flip (`PracticeScreen.tsx`), and back arrows. TalkBack announces only "button", or nothing.
2. **Roles are missing.** `accessibilityRole` is set only in `AppNavigator.tsx` and `SignSequencePlayer.tsx` (`BridgeButton`). Most controls are not announced as buttons.
3. **Selected state is missing on toggles.** Tone pills, leaderboard tabs (`Total XP` / `Day Streak` / `Signs Mastered`), and Dictionary filter chips change only visually. Only `BridgeButton` and the tab bar set `accessibilityState`.
4. **No hints anywhere.** `accessibilityHint` is used 0 times. Non-obvious actions such as profile `Edit`, `Unlock · 100 XP`, or tapping a leaderboard member need hints.

**Existing good patterns to reuse:**
- The tab bar uses `accessibilityRole="button"`, `accessibilityState.selected`, and `accessibilityLabel` (`AppNavigator.tsx:104-106`).
- `BridgeButton` uses role and `{ selected, disabled }` state (`SignSequencePlayer.tsx:29-30`).
- Dynamic labels: `'Replay' | 'Pause' | 'Play'` (`SignSequencePlayer.tsx:343`) and `` `Delete ${item.title}` `` (`CreatorStudioScreen.tsx:280`).
- Live regions: `accessibilityLiveRegion="polite"` on the voice hint (`TranslationScreen.tsx:604`) and the history caption (`BridgeConversationList.tsx:38`).
- A labelled input: `accessibilityLabel="Reply message"` on the composer (`TranslationScreen.tsx:534`).

---

## 7. Other WCAG Criteria

| SC | Criterion | Finding | Result |
| :--- | :--- | :--- | :---: |
| 1.3.4 | Orientation (AA) | `app.json` sets `"orientation": "portrait"`. Content is not reflowed for landscape. The lock should be documented as essential for camera framing, or relaxed for non-camera screens. | Needs justification |
| 1.4.4 | Resize Text (AA) | No `allowFontScaling={false}` or `maxFontSizeMultiplier` anywhere, so system font scaling applies. Fixed heights (`tonePill` 28, `flipPillBtn` 34, `toggleBtn` 44) and `numberOfLines={1}` on HUD alerts may truncate at 1.3× and above. | Pass, verify on device |
| 2.3.3 | Animation from Interactions (AAA, advisory) | `react-native-animatable` entrance animations in 9 screens. `AccessibilityInfo.isReduceMotionEnabled` is never checked. | Gap |
| 3.3.1 | Error Identification (A) | Errors are shown as text: `errorToast` in `TranslationScreen`, and `Alert.alert` for `Unlock Failed`, `Photo Too Large`, and `Permission Needed`. | Pass |
| 3.1.1 | Language of Page (A) | All UI copy is in English, as the Constitution requires. | Pass |

---

## 8. Remediation Backlog

Priorities: **P1** blocks AA conformance. **P2** is a significant usability gap. **P3** is polish.

| # | Priority | Fix | Files | Planned in |
| :--- | :---: | :--- | :--- | :--- |
| R1 | P1 | Add `accessibilityRole="button"` and an English `accessibilityLabel` to icon-only and key actions | `HomeScreen.tsx`, `DictionaryScreen.tsx`, `ProfileScreen.tsx` | Teammate PR 5 (`feat/accessibility-talkback-labels`) |
| R2 | P1 | Add `accessibilityState={{ selected }}` to toggles: leaderboard tabs, filter chips, tone pills | `ProfileScreen.tsx`, `DictionaryScreen.tsx`, `TranslationScreen.tsx` | PR 5 (Profile, Dictionary); follow-up (Translation) |
| R3 | P1 | Fix button contrast. Use `#0369A1` (5.93:1 with white) or darker for white-text buttons instead of `#0EA5E9` / `#0284C7` / `#2DC7FF`. Use `#DC2626` (4.83:1) or darker for `Stop`. | `TranslationScreen.tsx`, `theme.ts` | Follow-up PR |
| R4 | P1 | Raise placeholder text from `#94A3B8` to at least `#64748B` (4.55:1 on `#F8FAFC`) | `TranslationScreen.tsx` and other inputs | Follow-up PR |
| R5 | P2 | Bring targets to `>= 44dp` with `hitSlop` or a `minHeight` / `minWidth` of 44 (no layout change needed with `hitSlop`) | Elements listed in §5 | Follow-up PR |
| R6 | P2 | Add `accessibilityHint` for non-obvious actions (`Edit` avatar, `Unlock · 100 XP`, leaderboard member) | `ProfileScreen.tsx`, `LearningPathScreen.tsx` | PR 5 (Profile) |
| R7 | P2 | Align `theme.ts` `COLORS` with the Constitution palette and replace hardcoded hex values | `src/theme/theme.ts`, screens | Follow-up PR |
| R8 | P3 | Respect reduced motion via `AccessibilityInfo.isReduceMotionEnabled()` | Screens using `Animatable` | Follow-up PR |
| R9 | P3 | Document the portrait lock as essential for camera screens, or allow rotation elsewhere | `app.json` | Decision needed |

The ratios in R3 (`#FFFFFF` on `#0369A1` = 5.93:1, on `#DC2626` = 4.83:1) were computed with the same formula as §4.

---

## 9. Verification Plan

1. **Static:** after R1–R6, re-run the counts in §2 (`accessibilityLabel`, `accessibilityRole`, `accessibilityState`, `hitSlop`).
2. **TalkBack on a Samsung Galaxy S23:** swipe through `Home`, `Dictionary`, `Translate`, and `Profile`. Every focus stop must announce a name and a role, and toggles must announce "selected".
3. **Font scale:** set Android font size to the maximum and confirm there is no clipping in the tone bar, camera pills, or HUD alerts.
4. **Deaf-first regression:** in Airplane Mode, tap `Speak`. The text must remain and the 40 ms vibration must fire.
5. **CI gate:** `npx tsc --noEmit`, `node scripts/test-live-bridge.cjs`, and `python -m unittest scripts/test_avatar_motion.py` must pass.
