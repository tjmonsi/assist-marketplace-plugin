# Control-register row needs a matching spec delta (extends decision 06)

Source: decisions/20261230-08-control-register-spec-delta.md (new)

Feature: review-gate-consistency

Extends: decisions/20261230-06-control-register-row-for-consistency-check-only-hook.md.

Decision: The user chose to keep the control register and its governing spec consistent when adding the row for the new consistency-check-only hook. specs/spec-governance-control-register.md fixes the register's row set, so the build adds, alongside the new rules/control-register.md row, a spec delta (ADDED change-log entry and a revision-history row) to spec-governance-control-register.md that admits the new row. The spec delta runs the spec planning review gate (feature-scoped) like the other spec deltas before document sign-off. Without this, the register would carry a row its own spec does not sanction. The register row fields still satisfy check-control-register.js (an ASI id or a reasoned not-applicable, a NIST function of GOVERN/MEASURE/MANAGE, an owner, and a cadence), and the --check gate must pass.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
