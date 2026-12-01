# Security Policy

## Privacy & Edge-First Architecture

SignBridge is designed around privacy-preserving sign language processing:
- Camera frame landmarks and local practice evaluation prioritize on-device / local-LAN processing rather than persisting raw video streams in the cloud.
- Firebase authentication, Cloud Firestore, and Cloud Storage access are gated by strict security rules in [`backend/firestore.rules`](backend/firestore.rules) and [`backend/storage.rules`](backend/storage.rules).

## Secret Management

- Never commit `.env`, `*serviceAccount*.json`, `google-services.json`, or `GoogleService-Info.plist`.
- Only commit sanitized templates such as [`frontend/.env.example`](frontend/.env.example) and [`backend/.firebaserc.example`](backend/.firebaserc.example).
- Validate external and environment inputs via Zod schemas (e.g., `frontend/src/utils/env.ts`).

## Reporting a Vulnerability

If you discover a security issue (exposed credentials, Firestore rule bypass, or WebSocket DoS vector), please **do not open a public issue** with exploit details. Contact the repository maintainers privately via GitHub Security Advisories or direct maintainer contact so the issue can be patched before disclosure.
