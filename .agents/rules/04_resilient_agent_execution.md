# Resilient Agent Execution & Harness Rules

## 1. Terminal Operations
- Always use non-interactive flags (`-y`, `--quiet`, `CI=true`).
- When a command fails:
  - Stop immediately.
  - Parse stderr, exit code, and stack trace.
  - Fix the underlying cause before re-running. Never repeat the exact same command without changes.
- Check current working directory before initiating directory-sensitive commands.

## 2. Evidence Before Assertions
- Never announce a feature or fix is working without executing the relevant test, linter, or compiler verification.
- Provide factual proof (exit code, test count, screenshot, or output snippet).
