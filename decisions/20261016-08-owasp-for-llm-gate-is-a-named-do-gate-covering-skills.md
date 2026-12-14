# OWASP for LLM gate is a named /do gate covering skills/**

Source: DECISIONS.md:108-111

## 2026-10-16: OWASP for LLM gate is a named /do gate covering skills/**

Decision: /do runs the OWASP for LLM review as its own named gate on reviewer or code-reviewer, triggered by changes to `agents/`, any file under `skills/**` (including `metadata.json` and nested reference files), `rules/`, `hooks/`, or `CLAUDE.md`.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
