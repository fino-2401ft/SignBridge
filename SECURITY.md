# Security Policy

## Privacy & Edge-First Architecture

SignBridge is designed around privacy-preserving sign language processing:
- Sign recognition runs on the phone. Camera frames are converted to landmark floats in native memory and discarded; no camera image or video is stored or transmitted.
- Text and voice features (Live Bridge, AI Chat, AI Gloss Tutor, text-to-speech) send the user's words or short voice clips to Google Gemini, OpenRouter or Google Translate TTS only while the feature is in use. The in-app Privacy Policy (`src/screens/PrivacyPolicyScreen.tsx`) lists each flow.
- Firestore and Cloud Storage access is defined in [`backend/firestore.rules`](backend/firestore.rules) and [`backend/storage.rules`](backend/storage.rules). Learners read and write only their own progress, curriculum writes require the `ADMIN` role, nobody can grant themselves that role, and Cloud Storage is closed because the app does not use it.
- Rules in this repository take effect only after deployment: from `backend/`, copy [`.firebaserc.example`](backend/.firebaserc.example) to `.firebaserc`, set your project id, then run `firebase deploy --only firestore:rules,storage`.

## Secret Management

- Never commit `.env`, `*serviceAccount*.json`, `google-services.json`, or `GoogleService-Info.plist`.
- Only commit sanitized templates such as [`.env.example`](.env.example) and [`backend/.firebaserc.example`](backend/.firebaserc.example).
- Firebase web config is read from `EXPO_PUBLIC_FIREBASE_*` variables (`src/config/firebase.ts`, `scripts/firebaseClientConfig.cjs`). These values identify the project but grant no admin rights; security depends on the deployed rules.
- Every `EXPO_PUBLIC_*` value, including `EXPO_PUBLIC_GEMINI_API_KEY`, is inlined into the JavaScript bundle of any APK you build. Use a restricted, quota-capped key for demo builds and never distribute a build that embeds a shared production key; move AI calls behind a server-side proxy before a public release.

## Reporting a Vulnerability

If you discover a security issue (exposed credentials, Firestore rule bypass, or a prompt-injection path in the AI features), please **do not open a public issue** with exploit details. Contact the repository maintainers privately via GitHub Security Advisories or direct maintainer contact so the issue can be patched before disclosure.
