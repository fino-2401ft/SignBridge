# Data Model: Offline 3-Tier Stylized 2.5D Sign Avatar Engine

## 1. Keyframe & Motion Entities (`src/data/avatarMotionCatalog.ts`)

- **`AvatarKeyframe`**: Compact normalized `[0..1000]` tuple `[pose, leftHand, rightHand, face]`:
  - `pose` (`number[]`, 12 floats): `[shL.x, shL.y, shR.x, shR.y, elL.x, elL.y, elR.x, elR.y, wrL.x, wrL.y, wrR.x, wrR.y]`
  - `leftHand` (`number[] | null`, 42 floats): 21 `(x, y)` coordinates or `null` when absent
  - `rightHand` (`number[] | null`, 42 floats): 21 `(x, y)` coordinates or `null` when absent
  - `face` (`number[]`, 3+ floats): brow height, head tilt, and mouth aperture parameters (`rest = [350, 60, 500]`)
- **`AvatarSignMotion`**:
  ```ts
  {
    label: string;
    durationMs: number;
    keyframes: AvatarKeyframe[];
    nmmOverride?: NmmCue;
  }
  ```

## 2. Three-Tier Offline Motion Catalog (`assets/avatar/`)

| Tier | Asset File | Signs | Keyframes / Sign | Verified Size (Bytes) | Precedence |
| :---: | :--- | :---: | :---: | :---: | :--- |
| 1 | `assets/avatar/video_avatar_extras.json` | `39` | `18` | `133,990` | Lowest (`asl_a..asl_w` + extras) |
| 2 | `assets/avatar/islr_avatar_250.json` | `250` | `18` | `941,174` | Medium (full ISLR-250 coverage) |
| 3 | `assets/avatar/demo_studio_avatar.json` | `23` | `36` | `220,449` | Highest (studio-trimmed demo set) |

- Lookup normalizes IDs via `toLowerCase().replace(/[^a-z0-9]/g, '')` and exposes bare letter keys (`A..W`) from `asl_<ch>`.
- `hasStudioAvatarSign(id)` lets `DictionaryScreen.tsx` and `DeckEditorScreen.tsx` prioritize Tier-3 studio animations.
