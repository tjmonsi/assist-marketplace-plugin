# Policy readiness: catalog values and policy wording settled before approval

Source: decisions/20261223-13-policy-readiness-catalog-values-and-policy-wording.md (new)

Feature: policy-readiness-edits

Decision: The catalog severity of SGS-01 to SGS-05, SGN-02, and SGP-01 is lowered from HIGH to MEDIUM, and the catalog comment states that a planning-document item ranks one level below the code item of the same class. The policy states that goal-guard is a promotion-gated guard that withholds on its own match rule, that each code-scan rule carries the confidence code-rules.js gives it, that only the code-scan rules and goal-guard can block this release, that the four earlier open items are settled (no gap-table re-rate, no block at Medium confidence, no security-severity score, no automatic demotion), and that a change to a value is a new draft version while an unapproved draft may be edited in place. DRQ-01 accepts any RFC 2119 keyword, MUST included, for FR and NFR, and one need for BR and UR. Draft-4 stays the current version and draft-2 the last approved one until the user records a new approval.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
