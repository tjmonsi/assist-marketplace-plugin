# /do fetches PRs by redirect and posts with gh or bkt

Source: DECISIONS.md:183-186

## 2026-10-16: /do fetches PRs by redirect and posts with gh or bkt

Decision: refines the earlier 2026-10-16 PR review entries. /do fetches a PR by running `gh` or `bkt` through Bash with output redirected into `.agent/pr-review/pr-<N>.diff` (capped at 200 KB, with any cut recorded), so the untrusted PR text never enters /do's context; only the reviewer reads it. After the user confirms the draft, /do posts it with `gh pr review --approve`, `--request-changes`, or `--comment`, or `bkt pr approve` or `bkt pr comment`, passing the draft through a body file with a non-prose extension. /do does not call /pr-review for this, so the one-confirmation exception for /pr-review is withdrawn; /pr-review always confirms on its own. This is the one delivery action /do performs itself.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
