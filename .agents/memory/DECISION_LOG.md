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
