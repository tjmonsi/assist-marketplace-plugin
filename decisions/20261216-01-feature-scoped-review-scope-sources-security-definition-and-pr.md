# Feature-scoped review: scope sources, security definition, and PR defaults

Source: decisions/20261216-01-feature-scoped-review-scope-sources-security-definition-and-pr.md (new)

Decision: Refines decisions/20261215-01-feature-scoped-review-gates-and-known-limitations.md with answers given at the step 1 planning gate. A step with no requirement IDs (chain and non-build steps) is scoped by the plan's settled user decisions and the step goal; a step with no scope source withholds nothing. A finding counts as security when raised at the Security or OWASP for LLM gate, when it carries a CWE id, when it matches a CWE-based catalog rule, or when the reviewer judges it so; misclassification is a known limitation. In a PR review an unclear answer on an out-of-scope security finding includes it as a non-blocking comment whatever its severity routing. For a standalone /pr-review the main session running it writes the known-limitation decision record; subagents stay barred from decisions/.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
