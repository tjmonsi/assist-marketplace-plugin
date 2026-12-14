# pr-post-ask is a best-effort guard

Source: DECISIONS.md:258-261

## 2026-10-22: pr-post-ask is a best-effort guard

Decision: the `pr-post-ask` hook is a best-effort string-matching guard, like doc-cli-guard (2026-10-16 entry); Claude Code's permission prompts and the skills' own confirmation remain the primary control. One last in-file change closes the cheap forms: a quote-aware scan of every `$(...)` and backtick span in an assignment value or program word, an ask (not a pass) when the substitution depth limit is reached, and the run-time-expansion test on option values before the verb. The remaining forms found in review (redirections the shared lexer splits such as `2>&1`, `&>`, `>|`, and `< <(...)`; PowerShell `@(...)` arrays and script blocks in the verb position; a PowerShell comment that hides an opening parenthesis) are listed as known gaps, and a bypass form found later is added to every gap list without reopening the spec. The shared lexer is not changed in this release.
Plan: .agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md
