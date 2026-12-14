# Auto-loaded files join the LLM gate; mmdc reaches subproject specs

Source: DECISIONS.md:173-176

## 2026-10-16: Auto-loaded files join the LLM gate; mmdc reaches subproject specs

Decision: the OWASP for LLM gate also triggers on any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth, since Claude Code loads them into the model's context. Refines the earlier mmdc entries: sa-mermaid-only also accepts absolute paths under `<git root>/<dir>/specs/`, with the same segment rules, so diagrams render where the Spec step writes in a multi-project repository.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
