# SignBridge — UI Polish, Visual Richness & Profile Real-Data Revamp Plan

> **Created:** 2026-12-12  
> **Scope:** Cross-screen UI layout/navigation fixes, bespoke visual illustrations, and real persistent analytics/avatar/achievements for `ProfileScreen`.  
> **Constraint:** **Zero-Native-Breakage** (JS/TS + Metro bundled `.png`/`.webp` assets only — no changes to `android/`, `package.json`, or native modules; no Gradle rebuild needed).

---

## 1. Root-Cause Diagnosis (Verified from Code & Device Screenshots)

### A. UI & Bottom Control Bar Issues
1. **Bottom Tab Bar Crowding & Content Overlap (`src/navigation/AppNavigator.tsx`):**
   - `MainTabNavigator` currently renders **6 tabs** (`Home`, `Learn`, `Practice`, `Translate`, `Dictionary`, `Profile`) inside a `position: 'absolute'` container (`height: 54`, `bottom: Math.max(insets.bottom, 10)`, `left: 16`, `right: 16`).
   - React Navigation v7 stretches the tab row near screen edges on Android while squeezing 6 destinations into a single bar (`Home` and `Profile` icons/labels sit flush against the left/right edges).
   - Because `tabBarStyle` uses `position: 'absolute'`, screens with static `paddingBottom: 110` (`HomeScreen.tsx`, `LearningPathScreen.tsx`, `DictionaryScreen.tsx`, `ProfileScreen.tsx`) overlap the floating bar whenever `insets.bottom + TAB_BAR_TOTAL_HEIGHT` is tall or before scrolling (e.g., row 2 of `HomeScreen` Quick Actions is visibly sliced by the tab bar right on open).
2. **Oversized Action Tiles & Visual Monotony (`HomeScreen.tsx`, `LearningPathScreen.tsx`, `RoleplayHubScreen.tsx`):**
   - `HomeScreen` `QUICK_ACTIONS` renders 2×2 chunky square tiles (`width: '50%'`, `60x60` icon circles, generous padding), consuming ~310px vertically and pushing `Daily Signs` off-screen.
   - `HomeScreen` line 27 sets `screen: 'Translation'` for item 4, whereas the tab route in `AppNavigator.tsx` is `'Translate'`.
   - Cards across `Home`, `Learn`, `RoleplayHub`, and `Profile` have no illustrations, banners, or artwork thumbnails — only monochrome white cards with small line icons.
3. **Title Override Bug (`HomeScreen.tsx` L67 & `LearningPathScreen.tsx` L61):**
   - `translateTitle()` maps any title containing `'essential'` to `'Essential Communication'` / `'Essential Comm'`, causing `vocab_1` (`"Unit 1 · Everyday Essentials"`) to display the wrong unit name.

### B. Profile Screen Blank Avatar, Zero Stats & Fake Chart
1. **Blank Avatar Circle on `ProfileScreen.tsx` vs Working Avatar on `HomeScreen.tsx`:**
   - `AppNavigator.tsx` L152 populates `useAuthStore().user.photoURL` from live `firebaseUser.photoURL` (which renders cleanly on `HomeScreen`).
   - `ProfileScreen.tsx` L254 uses `profileData?.photoURL || user?.photoURL || DEFAULT_AVATAR`, prioritizing stale/broken `users/{uid}.photoURL` from Firestore over `firebaseUser.photoURL`, with no `onError` fallback and no initials badge fallback when offline or null.
   - `ProfileScreen` has no cover banner header behind the avatar.
2. **Zero Stats (`0 Words Learned`, `0 Day Streak`, `0 XP`) & Locked Achievements:**
   - `scripts/seed.cjs` explicitly reset `userProgress` (`completedLessons: []`, `completedPaths: []`, `totalXP: 0`, `streakDays: 0`, `quizScores: {}`) during the ISLR curriculum re-seed.
   - `PracticeScreen.tsx` L468 (`setXpEarned`) and `RoleplaySessionScreen.tsx` L463 only store XP/passes in local React state or local AsyncStorage (`@signbridge/completed_roleplays_v1`), **without** persisting practiced words, Roleplay completions, or XP back to Firestore `userProgress`.
   - `ProfileScreen.tsx` L302 displays `completedLessons.length` directly labeled as `Words Learned`, ignoring practiced signs and completed flashcards.
3. **Quiz Performance Chart Shows Fake Mock Data:**
   - `ProfileScreen.tsx` L228–236 substitutes `mockQuizEntries` (`Alphabet Quiz 85%`, `Greetings Quiz 90%`, `Numbers Quiz 75%`, `Colors Quiz 95%`) whenever `quizScores` is empty, making the analytics chart look decorative rather than live.

---

## 2. Implementation Plan (3 Focused Phases)

### Phase 1 — Bespoke Visual Assets & Navigation/Layout Fix (UI Craftsmanship)
**Goal:** Eliminate bottom-bar overflow/clipping, shrink oversized chunky buttons, fix title bugs, and inject cohesive SignBridge visual artwork.

1. **Generate & Bundle Local Illustrations (`assets/illustrations/`):**
   - Generate clean, consistent editorial-style illustrations (light sky-blue/slate palette matching `#F8FAFC` / `#0EA5E9`) using `image-generator` and export static PNGs required via Metro (`require(...)`, zero network latency):
     - `home_hero_asl.png`: Friendly learner illustration for Home Hero Banner card.
     - `profile_cover.png`: Soft sky-wave architectural banner for Profile top cover.
     - `roleplay_coffee.png`, `roleplay_home.png`, `roleplay_colors.png`: Visual thumbnail headers for the 3 Roleplay scenario cards.
     - `studio_creator.png`, `studio_roleplay.png`: Accent artwork for `LearningPathScreen` hub cards.
   - Create `src/assets/illustrations.ts` central registry so screens import typed static assets cleanly.

2. **Fix Bottom Control / Tab Bar Overflow & Safe Clearance (`src/navigation/AppNavigator.tsx`):**
   - **Recommended Layout (5-Tab Clean Bar):** Dock or cleanly inset a **5-tab** bar (`Home`, `Learn`, `Practice`, `Translate`, `Profile`) with `Dictionary` promoted cleanly inside `Home` Quick Actions, `Learn` header pill, and `Practice` quick lookup — OR keep docked full-width edge-to-edge footer (`position: 'relative'` anchored above `insets.bottom`) instead of floating `position: 'absolute'` so it **never** covers scrolled or un-scrolled cards.
   - Export `useBottomTabClearance()` helper (`TAB_BAR_TOTAL_HEIGHT + insets.bottom + 20`) and apply it consistently to `HomeScreen`, `LearningPathScreen`, `DictionaryScreen`, `ProfileScreen`, `PracticeScreen`, and `TranslationScreen`.
   - Fix `HomeScreen.tsx` line 27 route `'Translation'` → `'Translate'`.

3. **De-clutter & Enrich `HomeScreen`, `LearningPathScreen` & `RoleplayHubScreen`:**
   - **`HomeScreen.tsx`:**
     - Upgrade Level/XP box into a split **Hero Banner Card** (XP level bar + Streak pill + `home_hero_asl.png` illustration + sleek `"Continue Learning"` CTA).
     - Shrink `Quick Actions` from giant `~135px` square tiles to **compact horizontal action tiles** (`flexDirection: 'row'`, `height: 68`, icon badge + title + 2-word subtitle), bringing **Daily Signs** (`Today's Sign Spotlight`) visibly above the fold on Samsung S23.
     - Add small visual category strip + `AI Ready` badge to `Daily Signs` cards, and a featured **Dictionary / Roleplay shortcut strip** if Dictionary leaves the bottom bar.
     - Fix `translateTitle()` so `'vocab_1'` keeps `"Unit 1 · Everyday Essentials"`.
   - **`LearningPathScreen.tsx`:**
     - Fix `translateTitle()` `'essential'` collision so `Unit 1 · Everyday Essentials` renders its true name.
     - Enrich `Creator Studio` & `Roleplay Studio` hub cards with `studio_creator.png` / `studio_roleplay.png` mini visual accents.
     - Add distinct visual category accents / AI-ready unit indicators (`AI Camera Ready` vs `Video Guide`) to each Unit card instead of repeating identical book icons.
   - **`RoleplayHubScreen.tsx`:**
     - Add 16:9 or compact thumbnail artwork strips (`roleplay_coffee.png`, `roleplay_home.png`, `roleplay_colors.png`) + completion checkmark badge to each scenario card.

---

### Phase 2 — Real Data Pipeline (`userProgress` + Practice + Roleplay + Streaks)
**Goal:** Ensure every meaningful learner action updates persistent Firestore & local analytics rather than vanishing in component state.

1. **Extend `UserProgress` Schema (`src/types/data.types.ts` & `src/services/learning.service.ts`):**
   - Backward-compatible optional fields on `UserProgress`:
     - `practicedSigns?: string[]` (unique sign IDs successfully passed in AI Camera Practice)
     - `completedRoleplays?: string[]` (scenario IDs completed)
     - `dailyActivity?: Record<string, number>` (last 7–14 days XP by `"YYYY-MM-DD"`, e.g., `{ "2026-12-12": 45 }`)
     - `practiceAccuracyHistory?: { signId: string; title: string; confidence: number; timestamp: number }[]` (recent AI practice scores, capped at last 15)
   - Add two clean service methods in `learning.service.ts`:
     - `recordPracticeSuccess(uid, signId, signTitle, confidence, xpBonus = 10)` → updates `totalXP`, `practicedSigns` (`arrayUnion`), `dailyActivity[today]`, `streakDays`, and recent `practiceAccuracyHistory`.
     - `recordRoleplayCompletion(uid, scenarioId, xpReward)` → updates `totalXP`, `completedRoleplays` (`arrayUnion`), `dailyActivity[today]`, `streakDays`.
   - Also update existing `markLessonComplete` and `saveQuizScore` to populate `dailyActivity[today]` and update `streakDays` on every study action.

2. **Wire Screens to `useProgressStore` / `learningService`:**
   - `PracticeScreen.tsx`: on `matchesTargetSign(...) === true`, invoke `recordPracticeSuccess(...)` (throttled per sign per session so repeating 10x doesn't spam Firestore, while awarding real XP once per new pass in session and refreshing global `progress` store).
   - `RoleplaySessionScreen.tsx`: on `sessionCompleted` (`turnsPassed >= scenario.turns.length`), invoke `recordRoleplayCompletion(user.uid, scenario.id, scenario.xpReward)` alongside AsyncStorage sync.
   - Expose derived metrics in `useProgress.ts` so `HomeScreen`, `LearningPathScreen`, and `ProfileScreen` update immediately without app restart.

---

### Phase 3 — Profile Screen Revamp (Avatar, Cover Banner, Achievements & Live Charts)
**Goal:** Turn `ProfileScreen.tsx` into a real, visually polished learner dashboard.

1. **Cover Banner + Bulletproof Avatar (`ProfileScreen.tsx`):**
   - Add a `128px` rounded-bottom **Cover Banner** (`profile_cover.png` + `LinearGradient` overlay) with subtle level pill (`Level X · SignBridge Learner`) and floating Edit button.
   - Fix avatar source priority & error handling:
     - Prefer valid non-empty HTTP/HTTPS photo (`isValidHttpUri(profileData?.photoURL) ? profileData.photoURL : isValidHttpUri(user?.photoURL) ? user.photoURL : null`), attach `onError` state fallback, and render crisp **styled initials avatar badge** (e.g., `"LV"`) inside the avatar ring instead of an empty blue circle when offline or un-set.
   - Fix name sync: prefer `profileData?.displayName || user?.displayName` consistently and sync Google Sign-In metadata on login if Firestore fields are empty.
   - Add quick Avatar Picker presets (3–4 clean bundled SignBridge learner avatars + custom URL) inside the Edit Profile modal so users don't have to paste raw URLs.

2. **Real Summary Stats & Multi-Tab Analytics Card (`ProfileScreen.tsx`):**
   - **Summary Stats Row (3 cards):**
     - `Signs Mastered`: union of unique lesson words + `practicedSigns.length` + mastered flashcards.
     - `Day Streak`: live `streakDays` (plus `Roleplays` / `Lessons` breakdown chip).
     - `Total XP`: live `totalXP` across Lessons + AI Practice + Roleplay.
   - **Dynamic Achievements (Expanded from 3 to 6 real milestones):**
     - *First Sign* (`Signs Mastered >= 1`), *5-Day Streak* (`streakDays >= 5`), *Rising Star* (`totalXP >= 100`), *Camera Pro* (`practicedSigns.length >= 5`), *Roleplay Actor* (`completedRoleplays.length >= 1`), *Creator* (created >= 1 deck in Creator Studio).
     - Unlocked badges show full vibrant accent border & `"Unlocked"` pill; locked badges show exact progress bar (e.g., `0/5 signs`).
   - **Replace Mock Chart with Honest Real Multi-View Analytics Card:**
     - **Tab 1 — `7-Day XP Activity`:** Real bar chart built from `progress.dailyActivity` for the last 7 days (`Mon`–`Sun`). When all days are `0`, show a flat baseline + clean empty prompt (`"Complete a lesson, AI Practice, or Roleplay turn to log today's XP"`) + direct CTA button (`"Start Practice"`).
     - **Tab 2 — `Quiz & AI Scores`:** Real `quizScores` + `practiceAccuracyHistory` lollipop/bar chart (ZERO `mockQuizEntries` fake scores).

---

## 3. Verification Plan
After implementing Phases 1–3:
1. Run `npx tsc --noEmit` (must exit `0`).
2. Verify Metro serves updated JS bundle + static `.png` assets (`http://127.0.0.1:8081/index.ts.bundle` returns `200`).
3. Verify on **Samsung Galaxy S23 (`R3CWB09CXYH`)**:
   - No clipped/cut-off tiles behind bottom tab bar on `Home`, `Learn`, `Dictionary`, `Profile`, `Practice`.
   - Bottom tab icons & labels fit comfortably with balanced horizontal spacing.
   - `Unit 1 · Everyday Essentials` renders correctly (not `"Essential Communication"`).
   - `ProfileScreen` displays cover banner + real avatar (or crisp initials fallback) + live XP/streak/signs increments after completing 1 AI Practice sign or 1 Roleplay scenario.
   - Profile chart displays real recorded XP / quiz data with zero fake `85%/90%/75%/95%` mock values.

