# SignBridge Live Two-Way Bridge & 250-Sign Avatar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade SignBridge's `Translate` tab into a true two-way Deaf ↔ Hearing conversation bridge (`Live Two-Way Bridge` in Phase 1) and eliminate missing-video gaps across all 250 ISLR words via a stylized real-landmark `250-Sign Animated Signer Avatar` (Phase 2).

**Architecture:** This standalone plan intentionally supersedes the older Phase C draft in `docs/SIGNBRIDGE_EXPANSION_PLAN_12_12.md` without modifying that document. Phase 1 pairs offline on-device TFLite sign recognition (`useOnDeviceIslr`) with Gemini multimodal translation & Gemini TTS PCM→WAV audio playback (`expo-av`) inside a two-sided conversation thread featuring a synchronized ASL video sequencer and 180° partner flip. Phase 2 builds an offline normalized 250-sign motion library (`assets/avatar/islr_avatar_250.json`) from verified MediaPipe Holistic parquet clips and renders smooth 60 FPS co-articulated upper-body signing in `react-native-webview`.

**Tech Stack:** TypeScript (`~5.9.2`), React Native (`0.81.5`), Expo (`~54.0.35`), `expo-av` (`~16.0.8`), `react-native-webview` (`13.15.0`), `react-native-vision-camera` (`^4.7.3`), `react-native-fast-tflite` (`^2.0.0`), Gemini REST API (`gemini-2.0-flash`, `gemini-2.5-flash`, `gemini-3.5-flash-lite`, `gemini-2.5-flash-preview-tts`), Python (`pandas`, `numpy`) for Phase 2 offline motion asset extraction.

**Spec:** `docs/SIGNBRIDGE_EXPANSION_PLAN_12_12.md` (Section 0 Global Guardrails + Phase C baseline motivation).

---

## Global Constraints

- **Zero-Native-Breakage:** Must run 100% on the existing Android `app-debug.apk`. Zero edits to `package.json`, `android/`, Gradle files, or native plugins.
- **Explicit Package Pitfall (Verified Absent):** `expo-speech` and `expo-file-system` are **NOT** installed (`Test-Path` = `False` for both). NEVER import `expo-speech` or `expo-file-system`.
- **Verified Android Permissions (`android/app/src/main/AndroidManifest.xml`):** `CAMERA`, `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, and `VIBRATE` are already declared in the existing APK.
- **Gemini Client Pattern (`src/services/aiGlossTutor.service.ts`):** Read `process.env.EXPO_PUBLIC_GEMINI_API_KEY`; support OpenRouter (`sk-or-`) fallback for text endpoints; iterate `['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite']` on 404; strip markdown fences before JSON parsing.
- **UI & Copy Rules (Anti-AI-Slop):** 100% English user-facing strings; palette `#F8FAFC` / `#F1F5F9` surface, `#FFFFFF` cards (`1px` `#E2E8F0` border), `#0EA5E9` / `#0284C7` primary, `#10B981` emerald, `#F59E0B` amber, `#EF4444` rose; no dark-mode neon glows or emoji spam.
- **Shell & Tooling:** Windows PowerShell 5.1 (`;` instead of `&&`); Metro (`metro.config.js`) handles `.json` & `.mp4` natively (`.tflite`, `.task` added).
- **Git Rollback Safety:** Tag `pre-live-bridge` before Phase 1, `live-bridge-phase-1` after Phase 1 gate passes, and `live-bridge-phase-2` after Phase 2 gate passes.

## Review Focus

1. **Android `WebView` TTS Silence:** Android's system `WebView` `window.speechSynthesis` is a no-op by default -> use `gemini-2.5-flash-preview-tts` PCM (`24 kHz`) wrapped with a 44-byte RIFF WAV header played through `expo-av` `Audio.Sound`, with clean visual transcript highlight + `Vibration` haptic cue if offline.
2. **Reading Recorded `.m4a` Without `expo-file-system`:** `expo-av` `Audio.Recording.getURI()` returns a `file://` URI -> convert to base64 cleanly using React Native built-in `fetch(uri)` -> `await response.blob()` -> `FileReader.readAsDataURL(blob)`.
3. **Camera / Microphone / Playback Session Contention:** Running `VisionCamera` (`TranslationScreen.tsx`), `Audio.Recording`, `Audio.Sound` TTS, and `Video` sequencer on Android requires toggling `Audio.setAudioModeAsync({ allowsRecordingIOS: ... })`, unloading active `Audio.Sound` before starting a recording, and unloading/stopping recording before playing TTS or ASL video clips.
4. **Incomplete A–Z Reference Clips (`C, L, X, Y, Z` Missing Locally):** Phase 1 sequencer must gracefully render stylized fingerspelling letter pills for missing `.mp4` letters instead of crashing `Video`; Phase 2's 250-Sign Avatar resolves all 250 ISLR words directly from real landmarks without video gaps.
5. **Airplane Mode / Offline Resilience:** Deaf-to-Hearing `Sign → Text` offline TFLite inference (`useOnDeviceIslr`) MUST still append Gloss and display offline status when Gemini cannot be reached; Phase 2's `assets/avatar/islr_avatar_250.json` MUST be bundled locally via Metro so all 250 signs animate 100% offline.

---

## File Structure Map

### Phase 1 — Live Two-Way Bridge (Deaf ↔ Hearing Conversation)

| Action | File | Single Responsibility |
| :--- | :--- | :--- |
| Create | `src/types/bridge.types.ts` | Discriminated union `BridgeMessage` (`deaf_sign` \| `hearing_reply`), `SequencerToken`, `NmmCue`, `BridgePlaybackSpeed`. |
| Create | `src/services/bridgeAi.service.ts` | `naturalizeAslGloss(words)` + `translateVoiceOrTextToAsl(input, availableSignIds)` (Gemini text + audio `inlineData`, OpenRouter text fallback, offline resilience). |
| Create | `src/services/bridgeAudio.service.ts` | `expo-av` Mic recording (`max 10s`), `fetch`/`FileReader` base64 reader, PCM→WAV header builder, `speakTextWithGeminiTts(text)` via `Audio.Sound`. |
| Create | `src/components/bridge/SignSequencePlayer.tsx` | Multi-clip `expo-av` `Video` player, clickable **Gloss Timeline Bar**, active **NMM Cue Badge**, speed (`0.5x`/`0.75x`/`1.0x`), missing-letter fallback pill, `Flip 180°` partner mode, and clean slot for Phase 2 Avatar toggle. |
| Create | `src/components/bridge/BridgeConversationList.tsx` | Two-sided scrollable conversation bubbles (left: Deaf Sign → Natural Speech + Replay Audio; right: Hearing Voice/Text → ASL Gloss + Replay Video + Partner Flip modal). |
| Modify | `src/screens/TranslationScreen.tsx` | Top mode switch (`Live Bridge` \| `Quick Sign`), keeping existing offline `Phone AI` / `PC Cam` intact; bottom Hearing reply bar (Text input + Mic button + quick demo chips); Deaf `Send & Speak` action replacing `Alert.alert`. |

### Phase 2 — 250-Sign Animated Signer Avatar (Real MediaPipe Landmarks)

| Action | File | Single Responsibility |
| :--- | :--- | :--- |
| Create | `scripts/build_avatar_250.py` | Reads `docs/reports/ISLR_PHASE0_CLIPS.csv` + `D:\temp\islr-phase0-1a741829d4444595ad93b156052534aa\test_landmark_files\...\*.parquet`; NaN gap-fill, EMA smoothing, shoulder-centered canonical normalization, 18-keyframe resampling, `0..999` quantization, facial NMM scalars -> writes `assets/avatar/islr_avatar_250.json`. |
| Generate | `assets/avatar/islr_avatar_250.json` | Offline quantized motion library covering all 250 ISLR labels (`<= 1.6 MB`). |
| Create | `src/data/avatarMotionCatalog.ts` | Typed runtime lookup (`hasAvatarSign`, `getAvatarSignMotion`, `buildAvatarSequence`, `AVATAR_SIGN_COUNT`). |
| Create | `src/components/avatar/avatarCanvasHtml.ts` | Self-contained offline HTML5 Canvas 60 FPS upper-body signer renderer (torso, shoulders/elbows/wrists, articulated 21-joint hands, eyebrow/mouth/tilt NMM animation, `200ms` cubic-eased co-articulation between signs). |
| Create | `src/components/avatar/SignAvatarPlayer.tsx` | React Native `WebView` host bridging `PLAY_SEQUENCE`, `SET_SPEED`, `PAUSE`, `RESUME`, `SEEK_TOKEN`, `FLIP` and emitting `TOKEN_CHANGE` / `SEQUENCE_COMPLETE`. |
| Modify | `src/components/bridge/SignSequencePlayer.tsx` | Add `Real Video` \| `250-Sign Avatar` mode toggle (auto-fallback to Avatar for signs without `.mp4`). |
| Modify | `src/components/ui/VideoModal.tsx` | Add `"Preview on 250-Sign Avatar"` toggle inside Dictionary's sign detail modal for any ISLR-250 word. |

---

## Phase 1: Live Two-Way Bridge (Deaf ↔ Hearing Conversation)

### Task 1: Rollback Baseline & Bridge Domain Types

**Files:**
- Create: `src/types/bridge.types.ts`

**Interfaces:**
- Produces: `BridgePlaybackSpeed`, `NmmCue`, `SequencerToken`, `DeafSignMessage`, `HearingReplyMessage`, `BridgeMessage`.

- [ ] **Step 1: Verify clean git state & create `pre-live-bridge` tag**

Run (PowerShell 5.1):
```powershell
git status --short; git tag -a pre-live-bridge -m "Baseline before Live Two-Way Bridge Phase 1"
```
Expected: Working tree clean; tag `pre-live-bridge` created.

- [ ] **Step 2: Create `src/types/bridge.types.ts` with strict discriminated unions (zero `any`)**

Define:
```ts
export type BridgePlaybackSpeed = 0.5 | 0.75 | 1.0;

export interface NmmCue {
  eyebrows: 'neutral' | 'raised' | 'furrowed';
  headMovement: 'none' | 'nod' | 'shake' | 'tilt';
  label: string;
}

export interface SequencerToken {
  gloss: string;
  signId: string;
  nmm: NmmCue;
  hasLocalVideo: boolean;
  hasRemoteVideo: boolean;
  hasAvatarMotion: boolean;
  isFingerspelled: boolean;
  missingLetterChar?: string;
}

export interface DeafSignMessage {
  id: string;
  sender: 'deaf_sign';
  rawGloss: string[];
  naturalEnglish: string;
  audioUri?: string | null;
  provider: 'gemini' | 'openrouter' | 'offline_fallback';
  createdAt: number;
}

export interface HearingReplyMessage {
  id: string;
  sender: 'hearing_reply';
  inputKind: 'voice' | 'text';
  spokenEnglish: string;
  aslGloss: string;
  tokens: SequencerToken[];
  facialExpression: string;
  grammarNote: string;
  provider: 'gemini' | 'openrouter' | 'offline_fallback';
  createdAt: number;
}

export type BridgeMessage = DeafSignMessage | HearingReplyMessage;
```

- [ ] **Step 3: Verify TypeScript compilation**

Run:
```powershell
npx tsc --noEmit
```
Expected: Exit code `0`.

---

### Task 2: Bridge AI Translation Service (Gloss Naturalizer + Voice/Text → ASL Sequencer)

**Files:**
- Create: `src/services/bridgeAi.service.ts`

**Interfaces:**
- Consumes: `process.env.EXPO_PUBLIC_GEMINI_API_KEY`, `src/types/bridge.types.ts` (`NmmCue`, `SequencerToken`), `src/utils/videoMap.ts` (`getVideoAsset`), `src/utils/aslGrammarParser.ts` (`parseSentenceToASLGloss`).
- Produces:
  - `naturalizeAslGloss(words: readonly string[]): Promise<{ naturalEnglish: string; provider: 'gemini' | 'openrouter' | 'offline_fallback' }>`
  - `translateToAslSequence(input: { kind: 'text'; text: string } | { kind: 'audio'; base64: string; mimeType: string }, dictionarySigns: readonly Sign[]): Promise<BridgeSequenceResponse>`

- [ ] **Step 1: Implement Gemini/OpenRouter request helper reusing `aiGlossTutor.service.ts` fallback rules**

Include:
- `GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'] as const`.
- For `{ kind: 'audio', base64, mimeType }`, send Gemini `contents[0].parts` containing both instruction prompt AND `{ inlineData: { mimeType, data: base64 } }` asking Gemini to transcribe the English/Vietnamese audio, translate to concise ASL Gloss tokens mapped against `availableSignIds`, and assign each token's structured `nmm` (`eyebrows`, `headMovement`, `label`).
- Note: OpenRouter text fallback only supports `kind: 'text'`; if `sk-or-` key is used with `kind: 'audio'`, return clear English message asking user to type or configure a `AIza...` Gemini key for voice multimodal input.
- Include offline resilience in `naturalizeAslGloss`: if network fails or API key missing, return clean capitalized sentence fallback (`words.map(...)`) with `provider: 'offline_fallback'` so Deaf → Hearing conversation NEVER stalls offline.

- [ ] **Step 2: Implement token-to-media resolver with A–Z fingerspelling expansion**

For each returned token `(gloss, signId, nmm)`:
- If `getVideoAsset(signId)` or remote `sign.videoURL` exists -> emit single `SequencerToken` (`isFingerspelled: false`).
- Otherwise if `signId` matches `/^[a-z]{2,14}$/`: expand each character `ch` into `asl_${ch}` checking `getVideoAsset('asl_' + ch)` (`hasLocalVideo: Boolean(asset)` and `missingLetterChar: asset ? undefined : ch.toUpperCase()`), tagging `isFingerspelled: true`.

- [ ] **Step 3: Verify TypeScript compilation**

Run:
```powershell
npx tsc --noEmit
```
Expected: Exit code `0`.

---

### Task 3: Audio Recording (`expo-av`) & Gemini TTS Playback Service

**Files:**
- Create: `src/services/bridgeAudio.service.ts`

**Interfaces:**
- Consumes: `expo-av` (`Audio`), `process.env.EXPO_PUBLIC_GEMINI_API_KEY`, React Native `fetch` + `FileReader` + `Vibration` (NO `expo-speech`, NO `expo-file-system`).
- Produces:
  - `startVoiceRecording(): Promise<Audio.Recording>`
  - `stopVoiceRecordingToBase64(recording: Audio.Recording): Promise<{ base64: string; mimeType: string }>`
  - `pcmBase64ToWavDataUri(pcmBase64: string, sampleRate?: number): string`
  - `speakTextWithGeminiTts(text: string): Promise<{ ok: boolean; audioUri?: string; reason?: string }>`
  - `replayAudioUri(audioUri: string): Promise<void>`
  - `stopActiveAudioPlayback(): Promise<void>`

- [ ] **Step 1: Implement `expo-av` Mic capture & `fetch`/`FileReader` base64 conversion**

- Request `Audio.requestPermissionsAsync()`.
- Unload any playing `Audio.Sound` first (`stopActiveAudioPlayback()`), call `Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true })`.
- Use `Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)` (`audio/mp4` / `.m4a`).
- Enforce a `10_000 ms` safety auto-stop timer in UI caller.
- Convert `recording.getURI()` to base64 via `const resp = await fetch(uri); const blob = await resp.blob();` + `FileReader.readAsDataURL(blob)` stripping `data:...;base64,`.
- Restore `Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true })` in `finally`.

- [ ] **Step 2: Implement `pcmBase64ToWavDataUri` & Gemini TTS audio playback**

- Write a pure TypeScript helper prepending a standard 44-byte RIFF/WAVE header (`1` channel PCM, `sampleRate = 24000`, `16-bit` little-endian) to raw PCM bytes returned by `generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent` with `generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } }`.
- Encode resulting `Uint8Array` WAV buffer back to `'data:audio/wav;base64,...'` and play via `Audio.Sound.createAsync({ uri: wavUri }, { shouldPlay: true })`.
- Cache `audioUri` on the `DeafSignMessage` so tapping `Replay Audio` on a bubble replays instantaneously offline without another API call.
- On network error or missing key, trigger `Vibration.vibrate(40)` + return `{ ok: false, reason }` so UI cleanly shows `"Voice synthesis offline — displaying text"` (zero `Alert.alert` popups blocking conversation).

- [ ] **Step 3: Verify TypeScript compilation & check forbidden imports**

Run:
```powershell
npx tsc --noEmit; Select-String -Path "src\services\bridgeAudio.service.ts" -Pattern "expo-speech|expo-file-system"
```
Expected: `tsc` exits `0`; `Select-String` produces zero matches.

---

### Task 4: Smooth Video Sequencer & Synchronized Gloss Timeline (`SignSequencePlayer.tsx`)

**Files:**
- Create: `src/components/bridge/SignSequencePlayer.tsx`

**Interfaces:**
- Consumes: `SequencerToken`, `BridgePlaybackSpeed`, `getVideoAsset`, `Sign` lookup for remote `videoURL`.
- Produces: `<SignSequencePlayer tokens={...} facialExpression={...} flipped={boolean} onToggleFlip={...} />`

- [ ] **Step 1: Implement `SignSequencePlayer.tsx` with auto-advance, Timeline Bar, NMM Cue Badge & Flip 180°**

Include:
- State: `currentIndex`, `isPlaying`, `speed` (`0.5 | 0.75 | 1.0`), internal fallback for missing-letter tokens (`setTimeout` `750ms` visual flashcard card showing bold fingerspelling letter + `"Letter C (Visual Guide)"` when `.mp4` is absent, then auto-advancing cleanly).
- Top-left **NMM Cue Badge** dynamically reading `activeToken.nmm.label` (e.g., `"Eyebrows raised · Polite"`).
- Horizontal **Gloss Timeline Bar** below stage: clicking any token pill seeks immediately to that index and auto-plays.
- Compact control bar: `Play/Pause`, `Replay`, Speed selector pill (`0.5x` / `0.75x` / `1.0x`), and **`Flip 180°`** button applying `transform: [{ rotate: flipped ? '180deg' : '0deg' }]` around the player container so a hearing/deaf partner across a table reads right-side up.
- Design compliance: pure white `#FFFFFF` card, `1px` `#E2E8F0` border, `#0EA5E9` active pill, zero dark neon effects, zero emojis.

- [ ] **Step 2: Verify TypeScript compilation**

Run:
```powershell
npx tsc --noEmit
```
Expected: Exit code `0`.

---

### Task 5: Two-Sided Conversation Thread & `TranslationScreen.tsx` Integration

**Files:**
- Create: `src/components/bridge/BridgeConversationList.tsx`
- Modify: `src/screens/TranslationScreen.tsx`

**Interfaces:**
- Consumes: `BridgeMessage`, `bridgeAi.service.ts`, `bridgeAudio.service.ts`, `SignSequencePlayer.tsx`, `useOnDeviceIslr`, `LiveCameraHud`.
- Produces: Integrated `Live Bridge` (`Sign ↔ Voice/Text`) + preserved `Quick Sign` (`Phone AI` | `PC Cam`) inside `TranslationScreen.tsx`.

- [ ] **Step 1: Build `BridgeConversationList.tsx` for two-sided Deaf & Hearing turns**

- **Left-aligned Deaf bubble (`#F0F9FF` tint, `#BAE6FD` border):** displays natural English sentence + small Gloss chips (`HELLO · WATER · PLEASE`) + `Replay Voice` pill button.
- **Right-aligned Hearing bubble (`#FFFFFF`, `#E2E8F0` border):** displays spoken/typed English + generated ASL Gloss + `Play Signs` / `Partner Flip 180°` button opening an inline/expanded `SignSequencePlayer` modal.

- [ ] **Step 2: Upgrade `TranslationScreen.tsx` cleanly while preserving existing `Quick Sign` offline mode**

- Replace old `handleSpeak` (`Alert.alert`) with real `handleSendAndSpeak()` that calls `naturalizeAslGloss(sentenceWords)` + `speakTextWithGeminiTts(...)`, appends a `DeafSignMessage` to `bridgeMessages`, and clears the Deaf signing tray.
- Add `Live Bridge` compact header switcher alongside `Quick Sign` (existing `Phone AI` / `PC Cam` logic remains intact in `Quick Sign` mode).
- In `Live Bridge` mode:
  - Top: Compact offline camera preview (`useOnDeviceIslr` + `LiveCameraHud` + current recognized Gloss chips + `Send & Speak` primary CTA). **Pause camera/audio safely** whenever Recording is active or Partner Video Modal is open.
  - Middle: `BridgeConversationList` scrollable thread (with 2 quick starter prompt pills when empty, e.g. `"Good morning, water please"`).
  - Bottom: Hearing reply composer bar (`TextInput` + `Send` button + `Mic` hold/tap button showing live `0..10s` recording pill).

- [ ] **Step 3: Run Phase 1 Verification Gate**

Run:
```powershell
npx tsc --noEmit; try { $r = Invoke-WebRequest -Uri "http://127.0.0.1:8081/index.ts.bundle?platform=android&dev=true&minify=false" -UseBasicParsing -TimeoutSec 25; Write-Host "METRO_HTTP:" $r.StatusCode "BYTES:" $r.RawContentLength } catch { Write-Host "METRO_ERR:" $_.Exception.Message }; git diff --name-only pre-live-bridge -- package.json android/
```
Expected:
- `npx tsc --noEmit` exits `0`.
- Metro returns `HTTP 200`.
- `git diff --name-only pre-live-bridge -- package.json android/` outputs nothing.

**Phase 1 Physical Device Gate (Samsung S23):**
- [ ] Deaf signs `hello` + `water` + `please` offline -> `Send & Speak` plays real spoken English audio out of speaker and adds left conversation bubble.
- [ ] Hearing taps Mic and speaks `"Good morning, please give me water"` (or types text) -> right bubble adds + `SignSequencePlayer` plays `morning → please → give → water` smoothly with NMM cues and `Flip 180°` rotation.
- [ ] Switching to Airplane Mode: `Sign -> Text` offline recognition still works and degrades gracefully without crashes.
- [ ] Commit & tag: `git tag -a live-bridge-phase-1 -m "Phase 1 Live Two-Way Bridge verified"`.

---

## Phase 2: 250-Sign Animated Signer Avatar (Real MediaPipe Landmarks)

### Task 6: Offline Python Landmark Extractor & Canonical Normalizer (`build_avatar_250.py`)

**Files:**
- Create: `scripts/build_avatar_250.py`
- Generate: `assets/avatar/islr_avatar_250.json`

**Interfaces:**
- Consumes: `docs/reports/ISLR_PHASE0_CLIPS.csv`, `D:\temp\islr-phase0-1a741829d4444595ad93b156052534aa\test_landmark_files\...\*.parquet`, `assets/models/islr_labels_250.json`.
- Produces: `assets/avatar/islr_avatar_250.json` containing all 250 normalized sign animations.

- [ ] **Step 1: Verify source dataset coverage before extraction**

Run:
```powershell
.\.venv\Scripts\python.exe -c "import pandas as pd, json; df=pd.read_csv('docs/reports/ISLR_PHASE0_CLIPS.csv'); labels=set(json.load(open('assets/models/islr_labels_250.json')).keys()); assert len(labels)==250 and set(df['label'])==labels, 'Label mismatch!'; print('250/250 ISLR labels matched CSV')"
```
Expected: `250/250 ISLR labels matched CSV`.

- [ ] **Step 2: Write `scripts/build_avatar_250.py` canonical normalization pipeline**

Extract compact quantized joint tracks per sign (18 keyframes `T_out = 18` per sign):
- Pose joints (indices `11, 12, 13, 14, 15, 16`: left/right shoulders, elbows, wrists -> 6 joints `[x, y]`).
- Left & Right Hands (all 21 joints each `[x, y]`, optional `null` when hand absent cleanly compressed).
- Facial NMM scalars per frame (`[browLift, mouthOpen, headTilt]` normalized cleanly to `0..999`).
- Canonical normalization so different human signers align seamlessly:
  - Interpolate short `NaN` gaps (`<= 3` frames), apply EMA smoothing (`alpha = 0.45`).
  - Translate origin to shoulder midpoint `((L_shoulder + R_shoulder) / 2)`.
  - Scale uniformly by median shoulder span `||L_shoulder - R_shoulder||` so every signer's torso/arms fit the exact same normalized canvas space `[-1.5, 1.5]` -> mapped to integer `0..999` for tiny JSON footprint.

- [ ] **Step 3: Run extractor and validate JSON integrity & size budget**

Run:
```powershell
.\.venv\Scripts\python.exe scripts\build_avatar_250.py; .\.venv\Scripts\python.exe -c "import json, os; size=os.path.getsize('assets/avatar/islr_avatar_250.json'); data=json.load(open('assets/avatar/islr_avatar_250.json')); assert len(data['signs'])==250; assert size <= 1_650_000, f'Too large: {size}'; print(f'OK: {len(data[\"signs\"])} signs, {size/1024:.1f} KB')"
```
Expected: `OK: 250 signs`, total file size `<= 1.6 MB`.

---

### Task 7: Typed Avatar Motion Catalog (`avatarMotionCatalog.ts`)

**Files:**
- Create: `src/data/avatarMotionCatalog.ts`

**Interfaces:**
- Consumes: `assets/avatar/islr_avatar_250.json`.
- Produces: `AvatarKeyframe`, `AvatarSignMotion`, `AVATAR_SIGN_COUNT`, `hasAvatarSign(signId)`, `getAvatarSignMotion(signId)`, `buildAvatarSequence(tokens)`.

- [ ] **Step 1: Implement catalog lookup and normalization helpers**

Handle case-insensitive normalization (`thankyou` / `Thank You` / lowercase ISLR key) and map each `SequencerToken` that has `hasAvatarMotion: true` cleanly to an ordered clip payload `{ label, keyframes, nmmOverride }` ready to post to WebView.

- [ ] **Step 2: Verify TypeScript compilation**

Run:
```powershell
npx tsc --noEmit
```
Expected: Exit code `0`.

---

### Task 8: 60 FPS Stylized HTML5 Canvas Signer Renderer (`avatarCanvasHtml.ts` & `SignAvatarPlayer.tsx`)

**Files:**
- Create: `src/components/avatar/avatarCanvasHtml.ts`
- Create: `src/components/avatar/SignAvatarPlayer.tsx`

**Interfaces:**
- Consumes: `AvatarSignMotion`, `NmmCue`, `BridgePlaybackSpeed`, `react-native-webview`.
- Produces: `<SignAvatarPlayer sequence={...} flipped={boolean} onTokenChange={...} onComplete={...} />`.

- [ ] **Step 1: Implement self-contained offline HTML5 Canvas renderer (`avatarCanvasHtml.ts`)**

Must have ZERO external CDN `<script>` or font URLs (100% offline):
- Rounded clean vector-character aesthetic matching SignBridge (`#EFF8FF` soft backdrop, slate torso `#0F172A` / sky-blue `#0EA5E9` accents, articulated forearm/upper-arm capsules, full 21-joint finger bones with thumb/index/middle/ring/pinky hierarchy, stylized head + animated eyebrows/mouth responding smoothly to clip NMM scalars & Gemini `NmmCue` override).
- Smooth **`200ms` cubic-eased co-articulation transition** interpolating the last frame of sign `i` into the first frame of sign `i + 1` (and neutral resting hand pose at start/end).
- `requestAnimationFrame` delta-time loop supporting `setSpeed(0.5 | 0.75 | 1.0)`, `playSequence(payload)`, `pause()`, `resume()`, `seekToken(idx)`, posting `TOKEN_CHANGE` and `SEQUENCE_COMPLETE` JSON events back via `window.ReactNativeWebView.postMessage(...)`.

- [ ] **Step 2: Implement `SignAvatarPlayer.tsx` WebView host**

- Send sequence payload safely after WebView `onLoadEnd` (queue until ready).
- Apply clean `transform: [{ rotate: flipped ? '180deg' : '0deg' }]` wrapper when partner flip is enabled.
- Sync active token highlight with the horizontal **Gloss Timeline Bar** & top-left **NMM Cue Badge**.

- [ ] **Step 3: Verify TypeScript compilation**

Run:
```powershell
npx tsc --noEmit
```
Expected: Exit code `0`.

---

### Task 9: Dual-Renderer Switch (`Real Video` | `250-Sign Avatar`) in Sequencer & Dictionary

**Files:**
- Modify: `src/components/bridge/SignSequencePlayer.tsx`
- Modify: `src/components/ui/VideoModal.tsx`

**Interfaces:**
- Consumes: `SignAvatarPlayer.tsx`, `avatarMotionCatalog.ts` (`hasAvatarSign`).

- [ ] **Step 1: Add `Real Video` | `250-Sign Avatar` switcher inside `SignSequencePlayer.tsx`**

- Add segmented toggle pill at top-right of player card: `Video` | `Avatar (250)`.
- Auto-default to `Avatar (250)` when a sentence contains ISLR-250 words without `.mp4` videos, while keeping `Video` selectable for verified `.mp4` phrases.

- [ ] **Step 2: Add optional `Avatar` preview toggle inside `VideoModal.tsx`**

- For any Dictionary word where `hasAvatarSign(sign.id)` is true, show a clean top-right pill `[Video | Avatar]` in `VideoModal` so learners can inspect the landmark avatar alongside or instead of missing reference clips.

- [ ] **Step 3: Run Final Phase 2 Verification Gate & Tag**

Run:
```powershell
npx tsc --noEmit; git diff --name-only pre-live-bridge -- package.json android/; try { $r = Invoke-WebRequest -Uri "http://127.0.0.1:8081/index.ts.bundle?platform=android&dev=true&minify=false" -UseBasicParsing -TimeoutSec 30; Write-Host "METRO_HTTP:" $r.StatusCode "BYTES:" $r.RawContentLength } catch { Write-Host "METRO_ERR:" $_.Exception.Message }
```
Expected:
- `npx tsc --noEmit` exits `0`.
- Metro returns `HTTP 200`.
- `package.json` & `android/` remain completely untouched (`Zero-Native-Breakage`).

**Phase 2 Physical Device Gate (Samsung S23):**
- [ ] Speak or type a sentence using ISLR words *without* `.mp4` videos (e.g. *"Where is the store?"* -> `WHERE STORE`) -> `Avatar (250)` plays smooth co-articulated signing at 60 FPS offline in Airplane Mode.
- [ ] Switch between `Video` and `Avatar (250)` cleanly without audio/WebView leaks.
- [ ] Commit & tag: `git tag -a live-bridge-phase-2 -m "Phase 2 250-Sign Animated Avatar verified"`.

---

## Rollback Reference

- **Revert completely before Phase 1:** `git reset --hard pre-live-bridge`
- **Keep Phase 1 (`Live Bridge`) and drop Phase 2 (`Avatar`):** `git reset --hard live-bridge-phase-1`
- **Restore previous UI baseline (`ui-polish-v2`):** `git reset --hard ui-polish-v2`

