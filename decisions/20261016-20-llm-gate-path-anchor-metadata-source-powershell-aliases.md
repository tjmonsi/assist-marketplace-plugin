# LLM gate path anchor, metadata source, PowerShell aliases, writing-context self-test

Source: DECISIONS.md:168-171

## 2026-10-16: LLM gate path anchor, metadata source, PowerShell aliases, writing-context self-test

Decision: the OWASP for LLM gate matches `agents/`, `skills/`, `rules/`, `hooks/`, and `CLAUDE.md` at the repository root, under any `plugins/<name>/`, and under `.claude/`; an application folder such as `src/hooks/` does not trigger it. SKILL.md frontmatter is the source for each `metadata.json`; the debug skill gains `effort: high` to match its metadata. The injection filter treats the PowerShell aliases `iwr` and `irm` as `Invoke-WebRequest` and `Invoke-RestMethod`, and matches PowerShell cmdlets, variables, and Windows program names without regard to case; Bash matching stays as built. A failed writing-context self-test is reported and never disables writing-context.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
