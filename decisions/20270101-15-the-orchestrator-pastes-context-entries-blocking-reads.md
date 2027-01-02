# The orchestrator pastes context entries; blocking reads comes later

Source: decisions/20270101-15-the-orchestrator-pastes-context-entries-blocking-reads.md (new)

Decision: In release 2 /do pulls a step's entries and pastes them into its prompt, and a subagent's read of the store is a known limit. The user wants reads blocked in a future release.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
