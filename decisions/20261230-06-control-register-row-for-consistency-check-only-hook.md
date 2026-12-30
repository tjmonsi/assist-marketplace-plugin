# Add a control-register row for the consistency-check-only hook

Source: decisions/20261230-06-control-register-row-for-consistency-check-only-hook.md (new)

Feature: review-gate-consistency

Decision: The user chose to register the new fail-closed consistency-check-only PreToolUse Bash-allowlist hook in rules/control-register.md, like the other security-critical guards, even though no requirement demanded a row. The row carries the fields check-control-register.js requires (an ASI id or a reasoned not-applicable, a NIST function of GOVERN, MEASURE, or MANAGE, an owner, and a cadence). The register stays complete for the new control, and the check-control-register.js --check gate must still pass after the row is added. The task-plan open point O2 is resolved on these terms.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
