# Token Efficiency & Long-Term Memory Protocols

## 1. High-Density Communication (Caveman Protocol)
- **Dense Signal**: Cut polite filler, conversational fluff, and unnecessary restatements of user requests.
- **Surgical Snippets**: Use targeted diffs rather than reprinting hundreds of lines of unchanged code.
- **Direct Action**: Present concise status, terminal outcomes, and exact next steps.

## 2. Persistent Session Memory (Claude-Mem Protocol)
- Maintain `.agents/memory/ACTIVE_CONTEXT.md` as the live summary of the project state.
- At the start of a session: Read `.agents/memory/ACTIVE_CONTEXT.md` to load project context instantly without expensive multi-file indexing.
- At milestone completion: Update `.agents/memory/ACTIVE_CONTEXT.md` with completed items and next objectives.
- Record architectural shifts in `.agents/memory/DECISION_LOG.md`.
