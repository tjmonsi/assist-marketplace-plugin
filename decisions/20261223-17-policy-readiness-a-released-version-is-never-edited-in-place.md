# Policy readiness: a released policy version is never edited in place

Source: decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md (new)

Feature: policy-readiness-edits

Supersedes: the in-place edit rule of decisions/20261223-13-policy-readiness-catalog-values-and-policy-wording.md

Decision: Any change to rules/severity-policy.md or rules/severity-catalog.yaml in a release after a policy version first shipped raises the draft number, because approvals live in each installing project and "unapproved" cannot be judged from this repository. Edits made before a version first ships stay in that version. Draft-5 first ships in 1.18.2. Clarifies decisions/20261223-16: row C (a missing reviewer-checklists.md) fails the step at the Pre-Test, Security, and Testing gates; the Code Review Gate keeps its existing row C exit.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
