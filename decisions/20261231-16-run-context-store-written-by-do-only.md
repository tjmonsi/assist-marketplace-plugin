# Run context store is written by /do only

Source: decisions/20261231-16-run-context-store-written-by-do-only.md (new)

Decision: The run context lives under .agent/context/. Only the main-session /do writes it; .agent/context/** joins the protected paths the write bar denies to every subagent. Subagents receive only the entries for their step, and reviewers stay read-only.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
