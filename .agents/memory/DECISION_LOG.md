# Architectural Decision Log

## [2026-10-24] Workspace Structure Reorganization
- **Context**: Root directory was cluttered with large docx/pdf reports, markdown docs, misplaced AI model weights (`best_bilstm.pth`), an awkwardly named `src (1)` directory, and empty folders (`ver2`).
- **Decision**:
  1. Relocated loose docs and reports into structured `docs/` (`docs/reports/`, `docs/architecture/`, `docs/README.md`).
  2. Moved `best_bilstm.pth` to standard `models/` directory.
  3. Renamed `src (1)` to `ai_model/` and updated `scripts/ai_websocket_server.py` import loader accordingly.
  4. Removed empty `ver2/` directory.
  5. Initialized `.agents/memory/` ledger files to enable persistent memory workflow.
  6. Fixed obsolete workspace path links in `GEMINI.md`.
- **Status**: Implemented & verified.

## [2026-12-14] Audit remediation: native sources, rules and config in Git
- **Context**: External audit scored the submission 6.7/10. A clean clone could not build on-device recognition because `.gitignore` excluded all of `/android`; security docs pointed to rules files that did not exist; Firebase config was hardcoded in `src/` and five scripts.
- **Decision**:
  1. Track `android/` source (plugin, registration, `.task` models, Gradle); ignore only build outputs, keystores and `google-services.json`. CI fails via `scripts/verify-native-sources.cjs` when the native layer is missing, and builds a debug APK.
  2. Commit `backend/firestore.rules` and `backend/storage.rules`, derived from every read/write call site; users cannot self-assign `ADMIN`.
  3. Read Firebase web config only from `EXPO_PUBLIC_FIREBASE_*` (`src/config/firebase.ts`, `scripts/firebaseClientConfig.cjs`).
  4. Pin model and label SHA-256 in CI (`scripts/test-islr-contract.cjs`); labels hashed over LF, enforced by `.gitattributes`.
- **Status**: Implemented except step 1's native files, which must be copied from the development machine.
