# Revision history: spec-orchestration-agents

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added LSP to `devops`, `worker`, `general-purpose`, `requirements-gatherer`, `solutions-architect`, `planner`, and `task-planner`, and a scoped Bash grant to the four planning-chain editors; `developer-tester` excluded (FR-384, FR-385, FR-386). Corrected the stale `task-planner` Edit row (FR-319). Prior changes are recorded in the in-spec Change Log sections. |
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Added the rule that the seven reviewer agents (`reviewer`, `code-reviewer`, `document-reviewer`, the three lane reviewers, and `qa`) list an unread checklist, rule, or file in `skipped` and return `returned` when an unread item is a checklist or rule the prompt named, list an absent optional file such as a repository `CLAUDE.md` in `skipped` without blocking `approved`, and take the OWASP-for-LLM trigger paths from `rules/llm-security-checklist.md` when no `CLAUDE.md` exists (FR-392, FR-343). Prior changes are recorded in the in-spec Change Log sections. |
