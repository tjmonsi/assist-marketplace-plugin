# Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs

Source: DECISIONS.md:193-196

## 2026-10-16: Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs

Decision: refines the chained-command entry: doc-cli-guard still denies any shell metacharacter in a whole command when any part runs `ctx7` or `firecrawl`; per-part judging adds checks and removes none. On Bitbucket, an approved /do PR review runs `bkt pr approve` and then `bkt pr comment` with the draft under the one confirmation; a failed comment is reported and the approval stands. Skill reference examples build database URLs from variables, so no literal credential remains.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
