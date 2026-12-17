# Feature-scoped review: changed-line rule and Report Quality Gate exclusion

Source: decisions/20261216-03-feature-scoped-review-changed-line-rule-and-report-gate.md (new)

Decision: Refines decisions/20261216-02-feature-scoped-review-defers-pr-reviews-and-settles-feature.md. Only fix-induced findings are always in scope: they are always reported and count toward the design-pass trigger. A step's own first writes follow normal feature scope, and an accepted known limitation withholds a matching finding there. The Report Quality Gate is excluded from feature scoping. A review pass whose only remaining findings are fix answers on paths outside the step's Writes settles approved, and those fixes are listed as proposed new requests.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
