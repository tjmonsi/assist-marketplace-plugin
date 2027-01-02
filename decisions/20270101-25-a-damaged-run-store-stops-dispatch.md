# A damaged run store stops dispatch

Source: decisions/20270101-25-a-damaged-run-store-stops-dispatch.md (new)

Decision: When the run store is unreadable or malformed at pull time, /do dispatches nothing, tells the user, and waits. A missing store or an unknown entry id still dispatches without entries.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
