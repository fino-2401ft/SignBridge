"""Audit project Markdown for broken relative links, unresolved placeholders and leaked API keys.

Run: python scripts/verify_markdown_links.py
Exits 0 when clean, 1 when any problem is found. Standard library only (Python 3.11+).
"""
from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent

# Files in scope. docs/archive/ holds historical plans and is intentionally excluded.
ROOT_FILES = ("README.md", "AGENTS.md", "GEMINI.md", ".specify/memory/constitution.md")
GLOBS = ("docs/**/*.md", "specs/**/*.md")
EXCLUDED_DIRS = ("docs/archive",)

LINK_PATTERN = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
FENCE_PATTERN = re.compile(r"^\s*(```|~~~)")
INLINE_CODE_PATTERN = re.compile(r"`[^`]*`")

PLACEHOLDER_PATTERNS = {
    "template placeholder [PROJECT_NAME]": re.compile(r"\[PROJECT_NAME\]"),
    "NEEDS CLARIFICATION marker": re.compile(r"NEEDS CLARIFICATION"),
    "TBD marker": re.compile(r"\bTBD\b"),
}

# Real key shapes only, so documentation that mentions a prefix (for example `sk-or-*`) is not flagged.
SECRET_PATTERNS = {
    "Google API key (AIza...)": re.compile(r"AIza[0-9A-Za-z_\-]{35}"),
    "OpenRouter key (sk-or-...)": re.compile(r"sk-or-v1-[0-9A-Za-z]{20,}"),
    "Google OAuth access token (AQ.Ab8...)": re.compile(r"AQ\.Ab8[0-9A-Za-z_\-]{20,}"),
}

EXTERNAL_PREFIXES = ("http://", "https://", "mailto:", "tel:", "data:")


def collect_files() -> list[Path]:
    files: set[Path] = set()
    for name in ROOT_FILES:
        path = ROOT / name
        if path.is_file():
            files.add(path)
    for pattern in GLOBS:
        for path in ROOT.glob(pattern):
            rel = path.relative_to(ROOT).as_posix()
            if path.is_file() and not any(rel.startswith(d + "/") for d in EXCLUDED_DIRS):
                files.add(path)
    return sorted(files)


def prose_lines(text: str):
    """Yield (line_number, line) for lines outside fenced code blocks, with inline code removed."""
    in_fence = False
    for number, line in enumerate(text.splitlines(), start=1):
        if FENCE_PATTERN.match(line):
            in_fence = not in_fence
            continue
        if not in_fence:
            yield number, INLINE_CODE_PATTERN.sub("", line)


def check_links(path: Path, text: str) -> list[str]:
    problems = []
    for number, line in prose_lines(text):
        for match in LINK_PATTERN.finditer(line):
            target = match.group(1).strip("<>")
            if not target or target.startswith("#") or target.lower().startswith(EXTERNAL_PREFIXES):
                continue
            file_part = unquote(target.split("#", 1)[0].split("?", 1)[0])
            if not file_part:
                continue
            resolved = (path.parent / file_part).resolve()
            if not resolved.exists():
                problems.append(f"{number}: broken link -> {target}")
    return problems


def check_patterns(text: str, patterns: dict[str, re.Pattern[str]], scan_code: bool) -> list[str]:
    problems = []
    lines = enumerate(text.splitlines(), start=1) if scan_code else prose_lines(text)
    for number, line in lines:
        for label, pattern in patterns.items():
            if pattern.search(line):
                problems.append(f"{number}: {label}")
    return problems


def main() -> int:
    files = collect_files()
    total = 0
    for path in files:
        text = path.read_text(encoding="utf-8")
        problems = (
            check_links(path, text)
            + check_patterns(text, PLACEHOLDER_PATTERNS, scan_code=False)
            # Secrets are checked everywhere, including code blocks.
            + check_patterns(text, SECRET_PATTERNS, scan_code=True)
        )
        rel = path.relative_to(ROOT).as_posix()
        for problem in problems:
            print(f"{rel}:{problem}")
        total += len(problems)

    print(f"Checked {len(files)} Markdown files: {total} problem(s) found.")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
