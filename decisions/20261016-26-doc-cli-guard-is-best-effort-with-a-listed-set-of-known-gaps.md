# doc-cli-guard is best-effort with a listed set of known gaps

Source: DECISIONS.md:198-201

## 2026-10-16: doc-cli-guard is best-effort with a listed set of known gaps

Decision: doc-cli-guard stays a best-effort string-matching guard; Claude Code's permission prompts remain the primary control. 1.12.0 adds `exec`, `sudo`, and `eval` as wrappers and closes the PowerShell assignment-before-hidden-name form; program words from variables, brace expansion, globs, and programs that run other programs (`xargs`, `find -exec`, `watch`) are listed as known gaps. A bypass form found later is added to that list rather than reopening the spec.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
