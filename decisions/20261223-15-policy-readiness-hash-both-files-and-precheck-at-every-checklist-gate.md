# Policy readiness: hash both files, and the checklist precheck at every checklist gate

Source: decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md (new)

Feature: policy-readiness-edits

Decision: (1) A severity-policy approval record written by /do carries a sha256 of rules/severity-policy.md and a sha256 of rules/severity-catalog.yaml, both computed by /do in one read with the policy version, shown in the approval question, and computed again before the write; any change means no write and a new question. This extends decisions/20261223-14. (2) The user chose to fix now, not to record as a known limitation, the gap where a malformed or absent catalog or a missing checklist file at the Pre-Test, Security, and Testing gates has no defined exit: the precheck and its exits are defined once for all six settings (Pre-Test, Security, Testing, Code Review, Planning Document Review, PR review run), with a named catalog-read command and the live /do instruction text updated to match.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
