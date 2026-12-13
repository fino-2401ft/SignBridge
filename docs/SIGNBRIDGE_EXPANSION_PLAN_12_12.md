SignBridge — Feature Expansion Plan (Phase A, B & C)

Scope & Execution Order: Implement Phase A (Creator Studio) and Phase B (Interactive Roleplay) first. Only proceed to Phase C (Text/Voice-to-ASL Video Sequencer) after Phase A & B pass all Verification Gates and are tagged on Git.

Zero-Native-Breakage Rule: Do NOT install new native libraries or modify android/ native code. All 3 phases must run 100% on the existing app-debug.apk (TypeScript/React Native + Firestore + existing useOnDeviceIslr + existing expo-av + Gemini 2.0 Flash).

0. Global Engineering & UI/UX Guardrails (Mandatory for All Phases)

0.1. Anti-"AI Slop" & Visual Consistency Rules

Every new screen and component MUST strictly match SignBridge's existing light, crisp, Duolingo/Apple-inspired design language:

Color Palette (Match Existing Theme):

Background: Soft neutral surface (#F8FAFC / #F1F5F9).

Cards: Pure white (#FFFFFF) with subtle 1px border (#E2E8F0) and soft shadow (no heavy drop shadows).

Primary Accent: Sky Blue (#0EA5E9 / #0284C7) for primary buttons, active tabs, and focus rings.

Semantic Accents: Emerald (#10B981) for AI Camera Ready / Passed; Amber (#F59E0B) for Video-Only / Warnings; Rose (#EF4444) for errors/destructive actions.

Text: Slate-900 (#0F172A) for headings, Slate-600 (#475569) for secondary copy, Slate-400 (#94A3B8) for captions.

Strictly Forbidden ("No AI Slop"):

NO dark-mode neon purple/magenta/cyan "AI glow" gradients or glassmorphism gimmicks.

NO emoji spam in titles, buttons, or badges (use crisp @expo/vector-icons / Ionicons / Feather icons consistently with existing screens).

NO walls of text, redundant stat cards, or floating decorative sparkles. Keep layouts airy with generous padding (16px–20px), clear visual hierarchy, and max 2–3 actions per card.

100% English UI: Zero Vietnamese user-facing strings across all screens, modals, alerts, and empty states.

0.2. Technical Rules

Shell: PowerShell 5.1 (; instead of &&).

AI Compatibility: Always reference ISLR_LABEL_SET_LOWER (src/ml/islrContract.ts) to flag whether a sign is AI Camera Ready or Video Practice Mode.

Verified Demo Pool (14 PASS Reference Videos): Prioritize hello, please, thankyou, yes, no, drink, water, sleep, home, like, red, blue, green, morning for default scenarios and presets so every demo flow works 100% end-to-end on Samsung S23.

Phase A: Creator Studio — Custom Decks & Public Community Sharing

Objective

Transform the current Admin-only content creation flow into a clean Creator Studio where any learner can build custom ASL lesson decks & practice quizzes for themselves, and optionally publish them as Public for other learners to discover and practice. (Keep official Admin role intact for managing the 5 core curriculum units).

A.1. Firestore Data Model (community_decks)

Create a new collection community_decks (do NOT mutate the official learning_paths collection):

export interface CustomExercise {
  id: string;
  type: 'camera_practice' | 'multiple_choice' | 'gloss_order';
  prompt: string;
  targetSignId: string;
  options?: string[];        // for multiple_choice
  glossTokens?: string[];    // for gloss_order
}

export interface CommunityDeck {
  id: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  isPublic: boolean;
  tags: string[];            // e.g., ["Daily", "Beginner"]
  signIds: string[];         // 3..15 signs from dictionary / ISLR-250
  aiReadyCount: number;      // count of signIds in ISLR_LABEL_SET_LOWER
  exercises: CustomExercise[];
  likesCount: number;
  likedBy: string[];
  practiceCount: number;
  createdAt: number;
  updatedAt: number;
}


A.2. Files to Create / Update

src/services/communityDeck.service.ts (New):

createDeck, updateDeck, deleteDeck (owner-only check).

getMyDecks(userId), getPublicDecks(filter?: { search?: string; aiReadyOnly?: boolean }).

toggleLikeDeck(deckId, userId) & incrementPracticeCount(deckId).

autoGenerateExercises(signIds): helper that automatically generates camera_practice (for ISLR signs) and multiple_choice exercises so users don't have to type everything manually.

src/screens/CreatorStudioScreen.tsx (New):

Clean 2-tab segmented control at top: My Decks | Community.

My Decks tab: List of user's created decks with clean status pill (Public / Private), word count, AI Ready badge, and quick actions (Practice, Edit, Delete). Primary CTA button: + Create Deck.

Community tab: Search bar + filter chip (All, 100% AI Camera Ready), clean cards showing deck title, author name, word count, like button, and Practice Now CTA.

src/screens/DeckEditorScreen.tsx (New):

Step-by-step clean form:

Deck Title, short Description, and Public / Private toggle switch.

Sign Picker: Searchable list of all 81 dictionary signs (prioritizing the 14 verified PASS signs at top with an AI Ready pill). Tap to add/remove (min 3, max 15 signs).

Exercises Preview: Auto-generated exercises list with option to add a custom multiple-choice or gloss-order question.

Save button.

Navigation & Practice Integration:

Update src/screens/PracticeScreen.tsx: allow receiving an optional route param customDeck?: { title: string; signIds: string[] } so clicking Practice Now on any custom/public deck launches the exact same offline useOnDeviceIslr AI Camera experience seamlessly.

Add entry point to Creator Studio cleanly from LearnScreen (e.g., a subtle header action button or clean section card) and ProfileScreen (keeping Admin panel accessible only if role === 'admin').

A.3. Verification Gate (Phase A)

[ ] npx tsc --noEmit exits 0.

[ ] User can create a Private deck (5 signs from Unit 1), toggle it to Public, see it in Community, and tap Practice Now to launch PracticeScreen with offline AI Camera.

[ ] Official 5 curriculum units and Unit locking logic remain 100% unaffected.

[ ] 0 Vietnamese strings in new files.

[ ] Commit & tag: git tag phase-a-creator-studio.

Phase B: Interactive Roleplay — Mini-Scenarios & AI Gloss Tutor

Objective

Build a real-world Interactive Roleplay mode where learners practice short ASL conversations turn-by-turn (watching an NPC sign, then replying via Offline AI Camera or Gloss Builder), backed by a Gemini 2.0 Flash AI Gloss Tutor that translates English/Vietnamese sentences into ASL Gloss + Facial Expression (NMM) guidance.

B.1. Scenario Data (src/data/roleplayScenarios.ts)

Create 3 polished, realistic scenarios using the 14 verified PASS signs so every NPC video and user camera turn works reliably offline:

morning_cafe — Morning Coffee Shop (Beginner, 3 turns):

Turn 1 (Greeting): NPC signs morning + hello → User replies hello (Camera or Gloss).

Turn 2 (Order): NPC asks what to drink (drink) → User replies water + please.

Turn 3 (Closing): NPC hands drink → User replies thankyou.

visiting_home — Visiting a Friend's Home (Beginner, 3 turns):

Turn 1: NPC signs hello + home → User replies like (I like your home).

Turn 2: NPC offers a drink (drink / water) → User replies yes or no.

Turn 3: NPC asks if tired (sleep) → User replies thankyou.

color_preference — Picking Favorite Colors (Elementary, 3 turns):

Turn 1: NPC signs red → User replies like or no.

Turn 2: NPC signs blue / green → User replies blue or green.

Turn 3: Closing → User replies please / thankyou.

B.2. AI Gloss Tutor Service (src/services/aiGlossTutor.service.ts)

Uses existing Gemini 2.0 Flash client (EXPO_PUBLIC_GEMINI_API_KEY).

Function translateToAslGloss(inputText: string, availableSignIds: string[]):

System prompt enforces strict JSON output (no markdown fences, fallback parser included):

{
  "aslGloss": "MORNING, WATER PLEASE",
  "tokens": [
    { "gloss": "MORNING", "signId": "morning", "available": true },
    { "gloss": "WATER", "signId": "water", "available": true },
    { "gloss": "PLEASE", "signId": "please", "available": true }
  ],
  "facialExpression": "Smile warmly; slight head nod on PLEASE",
  "grammarNote": "ASL drops 'I would like' and places time ('MORNING') first."
}


Supports both English and Vietnamese user input, always returning clean English UI explanations and standard ASL Gloss.

B.3. UI Screens (src/screens/RoleplayHubScreen.tsx & src/screens/RoleplaySessionScreen.tsx)

RoleplayHubScreen.tsx: Clean list of the 3 scenario cards (difficulty pill, turn count, completion checkmark, Start Scenario button) + a clean "Ask AI Gloss Tutor" bottom sheet / card where learners can type any phrase to get ASL Gloss + NMM tips.

RoleplaySessionScreen.tsx:

Top bar: Scenario title + segmented progress bar (Turn 1 of 3).

Dialogue Stage:

NPC bubble with embedded compact reference video player (expo-av, looping muted with replay button) + English subtitle + ASL Gloss pill.

User Reply Stage (Clean 2-mode switcher):

Sign with Camera (Default): Compact embedded VisionCamera + useOnDeviceIslr + SkeletonOverlay evaluating the target sign offline.

Build Gloss (Fallback): Tap word chips in the right ASL order to reply when camera is inconvenient.

Inline Helper: Subtle "Need a hint?" button that opens the AI Gloss Tutor tip (facial expression + handshape reminder) without cluttering the screen.

Completion Summary: Clean card showing turns completed, accuracy, +25 XP reward, and Try Again / Back to Scenarios.

B.4. Verification Gate (Phase B)

[ ] npx tsc --noEmit exits 0.

[ ] All 3 scenarios play valid reference videos (Cloudinary or videoMap.ts local assets) with zero broken links.

[ ] Sign with Camera mode recognizes target signs offline on Samsung S23; Build Gloss mode completes turns cleanly.

[ ] AI Gloss Tutor returns valid JSON for both English and Vietnamese inputs, with graceful offline error message if no internet.

[ ] Commit & tag: git tag phase-b-interactive-roleplay.

Phase C: Smart Text & Voice-to-ASL Video Sequencer (Execute ONLY after Phase A & B)

Objective

Upgrade the translation experience with a Text & Voice-to-ASL Video Sequencer: users type or speak a natural sentence (English/Vietnamese) → Gemini 2.0 Flash converts it to grammatically correct ASL Gloss + NMM cues → the app smoothly plays the corresponding ASL reference videos in sequence, automatically falling back to A–Z Fingerspelling for out-of-vocabulary words.

C.1. Architecture (Zero New Native Packages)

Voice Input: Use existing expo-av (Audio.Recording) to record a short .m4a clip (max 10s), base64-encode it, and send it directly as inlineData (audio/mp4) to Gemini 2.0 Flash (which natively understands speech + translates directly to ASL Gloss JSON in 1 single API call — no native Speech-to-Text library needed).

Gloss-to-Video Resolver (src/services/aslSequencer.service.ts):

Send text or audio + list of signs that have valid videos in Firestore/videoMap.ts to Gemini 2.0 Flash.

Receive ordered array: [{ gloss, signId, nmm, isFingerspelled }].

For any word not in the video library (e.g., proper names like "LONG"), automatically expand into individual letter clips (asl_l, asl_o, asl_n, asl_g) using the existing A–Z video dictionary.

Resolve each item to its playable source (videoMap.ts local asset or Cloudinary URL).

C.2. Smooth Sequence Player (src/components/video/SignSequencePlayer.tsx)

Seamless Playback: Preload the video list, auto-advance on didJustFinish without jarring white flashes.

Synchronized UI:

Active NMM Badge (top-left of video): Subtle pill showing the current facial expression cue (e.g., Eyebrows raised · Question).

Gloss Timeline Bar (below video): Horizontal pill strip of all tokens in the sentence; the currently playing word is highlighted in Sky Blue (#0EA5E9), and tapping any pill jumps directly to that word.

Playback Controls: Play/Pause, Replay Sentence, and Speed Toggle (0.5x, 0.75x, 1.0x).

C.3. Integration into TranslationScreen.tsx

Add a clean top mode switcher in TranslationScreen.tsx:

Sign → Text (Existing offline AI Camera useOnDeviceIslr translator).

Text / Voice → Sign (New Sequencer mode: clean input box + hold/tap Mic button + Translate to ASL CTA + SignSequencePlayer output).

C.4. Verification Gate (Phase C)

[ ] npx tsc --noEmit exits 0.

[ ] Typing "Good morning, water please" plays morning → water → please smoothly in sequence with synchronized Gloss timeline and NMM cues.

[ ] Out-of-vocabulary words gracefully fall back to A–Z fingerspelling clips.

[ ] Voice recording via expo-av + Gemini 2.0 Flash produces valid ASL sequence on Samsung S23.

[ ] Existing Sign → Text offline camera mode remains 100% functional.

[ ] Commit & tag: git tag phase-c-asl-sequencer.