# Data Model: Live Two-Way Bridge & 3-Tier Stylized 2.5D Sign Avatar

## 1. Conversation Types (`src/types/bridge.types.ts`)

- **`NmmCue`**: `{ eyebrows: 'neutral' | 'raised' | 'furrowed'; headMovement: 'none' | 'nod' | 'shake' | 'tilt'; label: string }`
- **`SequencerToken`**:
  - `gloss: string` (uppercase token label)
  - `signId: string` (canonical dictionary/ISLR/avatar ID or `asl_<letter>`)
  - `nmm: NmmCue`
  - `hasLocalVideo: boolean` / `hasRemoteVideo: boolean` / `remoteUri?: string`
  - `hasAvatarMotion: boolean` / `isFingerspelled: boolean` / `missingLetterChar?: string`
- **`SignerTurnMessage`**: `{ id, sender: 'signer', createdAt, glossWords, naturalEnglish, provider, audioUri?, voiceFallbackReason?, inputKind }`
- **`HearingReplyMessage`**: `{ id, sender: 'partner', createdAt, inputKind: 'text' | 'voice', spokenEnglish, aslGloss, tokens, provider, facialExpression, grammarNote }`

## 2. Three-Tier Offline Avatar Catalog (`src/data/avatarMotionCatalog.ts`)

Each `AvatarSignMotion` stores `18` or `36` keyframes as compact tuples `[pose, leftHand, rightHand, face]`.

| Tier | Asset File | Signs | Keyframes / Sign | Byte Size | Precedence |
| :---: | :--- | :---: | :---: | :---: | :---: |
| 1 | `assets/avatar/video_avatar_extras.json` | `39` | `18` | `133,990` | Lowest (`A..W`, family/verbs) |
| 2 | `assets/avatar/islr_avatar_250.json` | `250` | `18` | `941,174` | Medium (full ISLR-250 coverage) |
| 3 | `assets/avatar/demo_studio_avatar.json` | `23` | `36` | `220,449` | Highest (studio-trimmed demo set) |

- Lookup normalizes keys (`toLowerCase().replace(/[^a-z0-9]/g, '')`) and maps `asl_<x>` single letters to bare `A..W`.
- `hasStudioAvatarSign(id)` exposes Tier 3 studio fidelity for `DictionaryScreen.tsx` quality sorting.
