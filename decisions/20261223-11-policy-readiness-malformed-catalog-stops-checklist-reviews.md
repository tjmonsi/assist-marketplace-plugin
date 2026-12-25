# Policy readiness: a malformed catalog stops checklist reviews

Source: decisions/20261223-11-policy-readiness-malformed-catalog-stops-checklist-reviews.md (new)

Feature: policy-readiness-edits

Decision: When rules/severity-catalog.yaml is absent or malformed, a review that uses a checklist fails its precheck before any reviewer runs, as the precheck does today; a finding outside any checklist keeps the reviewer's severity. RULE-010 of specs/spec-reviewer-machinery.md, specs/design-lane-reviewers.md section 5, and the policy text state this. No code change.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
