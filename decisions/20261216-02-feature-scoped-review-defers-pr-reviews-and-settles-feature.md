# Feature-scoped review defers PR reviews and settles feature identity

Source: decisions/20261216-02-feature-scoped-review-defers-pr-reviews-and-settles-feature.md (new)

Decision: Revises decisions/20261215-01-feature-scoped-review-gates-and-known-limitations.md and decisions/20261216-01-feature-scoped-review-scope-sources-security-definition-and-pr.md. Feature-scoped review covers /do review gates only; /pr-review and the /do PR review step are deferred to a follow-up request, which carries the earlier PR decisions. A feature is identified by the plan's feature slug, and known-limitation records carry it. Known-limitation records follow the decision-records layout rule (per-decision file when the layout is in effect, otherwise a DECISIONS.md entry). A Known limitations section entry suppresses findings only after the user approves its document at sign-off. Any guard, filter, or hook a spec names requires the section. Defects on lines the step or its fix passes changed are always in scope. A fix answer on a path outside the step's Writes becomes a proposed new request.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
