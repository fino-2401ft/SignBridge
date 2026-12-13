# Data Model: Live Two-Way Bridge & Audio Pipeline

## 1. Conversation & Sequencer Entities (`src/types/bridge.types.ts`)

- **`BridgePlaybackSpeed`**: `0.25 | 0.5 | 0.75 | 1.0`
- **`NmmCue`**:
  ```ts
  {
    eyebrows: 'neutral' | 'raised' | 'furrowed';
    headMovement: 'none' | 'nod' | 'shake' | 'tilt';
    label: string;
  }
  ```
- **`SequencerToken`**:
  - `gloss: string`
  - `signId: string`
  - `nmm: NmmCue`
  - `hasLocalVideo: boolean` / `hasRemoteVideo: boolean` / `remoteUri?: string`
  - `hasAvatarMotion: boolean` / `isFingerspelled: boolean` / `missingLetterChar?: string`
- **`DeafSignMessage`** (`sender: 'deaf_sign'`):
  `{ id, sender, rawGloss, naturalEnglish, voiceStatus?, audioUri?, provider, createdAt }`
- **`HearingReplyMessage`** (`sender: 'hearing_reply'`):
  `{ id, sender, inputKind: 'voice' | 'text', spokenEnglish, aslGloss, tokens, facialExpression, grammarNote, provider, createdAt }`
- **`BridgeMessage`**: Discriminated union `DeafSignMessage | HearingReplyMessage`.

## 2. Grammar & AI Request Types (`src/utils/aslToEnglishGrammar.ts`, `src/services/bridgeAi.service.ts`)

- **`SignTone`**: `'statement' | 'question' | 'negative'`
- **`ConversationTurnContext`**: `{ sender: 'deaf' | 'hearing'; english: string }` (up to last 3 turns passed to `naturalizeAslGloss`)
- **`NaturalizeOptions`**: `{ tone?: SignTone; recentTurns?: readonly ConversationTurnContext[] }`
