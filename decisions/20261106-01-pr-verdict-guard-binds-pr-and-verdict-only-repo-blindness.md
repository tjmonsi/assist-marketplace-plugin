# PR-verdict guard binds PR and verdict only (repo-blindness and guard-side replay accepted)

Source: DECISIONS.md:462-465

## 2026-11-06: PR-verdict guard binds PR and verdict only (repo-blindness and guard-side replay accepted)

Decision: The FR-214 PR-verdict deny guard (`plugins/assist-plugin/hooks/impl/pr-verdict-guard.js`) matches a confirmation by PR number and verdict only, as the harness-governance task plan Step 4 specifies (`docs/task-plans/task-plan-harness-governance-20261028-0759.md:233`, `:238`); it does not bind the target repository, and it does not expire or consume the confirmation at the guard. The user accepts the resulting Tranche 1 residuals: (a) a confirmation recorded for a PR number and verdict could authorize a post naming a different repository via `-R`, `--repo`, or a PR URL for the same PR number and verdict (a confused-deputy path); (b) a recorded confirmation is durable, so it can back repeat posts of that same PR and verdict (guard-side replay). Mitigations in place: `pr-post-ask` still shows the full command, including the `-R` target, on plain (non command-substitution) forms, and the confirmation token is single-use and short-expiry at the recording stage (`findPending` and `markPendingUsed` in `plugins/assist-plugin/hooks/lib/confirmation-store.js`). Binding the repository in the pending and confirmation records and adding a guard-side recency or used check are tracked as possible later hardening, not required by FR-214.
Plan: .agent/main-plan/plan-harness-governance-tranche1-20261105-1859.md
