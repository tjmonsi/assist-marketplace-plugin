# /bump tag names and pr-post-ask gaps found in review

Source: DECISIONS.md:253-256

## 2026-10-22: /bump tag names and pr-post-ask gaps found in review

Decision: `/bump --path` also rejects a segment that starts with `.` or contains `..`, because such a value gives an invalid git tag name; the run stops before any file, commit, or tag changes (narrows FR-209 and FR-139; the fold updates the requirement and spec). The `pr-post-ask` hook closes three bypass forms found in the security review: it judges the text inside `$(...)` and backticks (as the whole command or an assignment value) as its own command, asks when the `pr`, verb, or `bkt` subcommand word holds `$` or a backtick, and skips redirection words between the program and the verb. It lists as known gaps the shared-parser forms doc-cli-guard already lists (brace expansion, globs in the program word, `<<` read as a heredoc in arithmetic, a long sudo option with a separate value) and the forms `$"..."` and `$'\x..'` quoting, `stdbuf --output`, argv wrappers outside the wrapper list (for example setsid, doas, ionice), shell aliases, and renamed or linked binaries. Every known-gap list (the hook spec, FR-206, /health, CLAUDE.md, Claude.md, README, ARCHITECTURE) is kept equal.
Plan: .agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md
