# Known secret patterns are masked and the log stays in the run folder

Source: decisions/20270101-18-known-secret-patterns-are-masked-and-the-log-stays-in-the.md (new)

Decision: Covered secret patterns are masked in the log, the report and the store. The full log stays in the git-ignored run folder until the run ends. An unmatched secret is a known limitation.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
