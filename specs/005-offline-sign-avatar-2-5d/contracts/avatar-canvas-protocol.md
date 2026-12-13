# Contract: WebView ↔ Sign Avatar Canvas Protocol (`005-offline-sign-avatar-2-5d`)

## 1. Security & Offline Sandbox (`src/components/avatar/SignAvatarPlayer.tsx`, `avatarCanvasHtml.ts`)

- **HTML CSP Meta**: `Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'`
- **WebView Isolation Props**:
  - `allowFileAccess={false}`
  - `allowUniversalAccessFromFileURLs={false}`
  - `mixedContentMode="never"`
  - `onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith('data:text/html')}`

## 2. React Native → WebView Commands (`window.avatar`)

Dispatched safely via `web.current?.injectJavaScript(...)` in `SignAvatarPlayer.tsx`:

| Method | Parameters | Purpose |
| :--- | :--- | :--- |
| `playSequence` | `{ sequence, startIndex, speed, playing, showSkeleton, loop, zoom }` | Loads sequence, stabilizes clips via `stabilizeClip`, seeks `startIndex`, starts `requestAnimationFrame` if `playing` |
| `seekToken` | `index: number` | Jumps cleanly to token `index`, resets motion trails, emits `TOKEN_CHANGE` + `PROGRESS` |
| `seekProgress` | `progress: number` (`0..1`) | Scrubs continuously across the full timeline span |
| `setSpeed` | `speed: 0.25 \| 0.5 \| 0.75 \| 1` | Updates time-step multiplier |
| `setSkeleton` | `enabled: boolean` | Toggles color-coded hand `Skeleton` overlay & wrist motion ribbon trail |
| `setLoop` | `enabled: boolean` | Toggles continuous sequence looping |
| `setZoom` | `enabled: boolean` | Toggles `1.35x` upper-body camera zoom focused at `focusY = 460` |
| `pause` / `resume` | — | Cancels or resumes `requestAnimationFrame` loop |

## 3. WebView → React Native Events (`window.ReactNativeWebView.postMessage`)

All payloads JSON-parsed and range-validated inside `SignAvatarPlayer.tsx`:

| Message `type` | Payload Fields | Meaning |
| :--- | :--- | :--- |
| `TOKEN_CHANGE` | `{ type: 'TOKEN_CHANGE', index: number }` | Active token advanced or sought |
| `PROGRESS` | `{ type: 'PROGRESS', index: number, progress: number }` | Normalized timeline progress (`0..1`), throttled every `>= 100 ms` / `>= 0.015` delta |
| `SEQUENCE_COMPLETE` | `{ type: 'SEQUENCE_COMPLETE', index: number }` | Non-looping playback reached `1.0` |
