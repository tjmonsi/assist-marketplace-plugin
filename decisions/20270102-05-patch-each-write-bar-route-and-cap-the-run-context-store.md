# Patch each write bar route and cap the run context store

Source: decisions/20270102-05-patch-each-write-bar-route-and-cap-the-run-context-store.md (new)

Decision: For the code gate of the context script and write bar (release 2, step 5b), the user chose to patch each shell route the reviewers found and not to add a blanket deny rule; to fix the three older routes (function and coproc keywords, a shift inside arithmetic read as a heredoc, and cd into a wildcard name) in this release; to deny a record run spelled only with wildcards, as the spec says; and to give the run context store a total size cap. The cap value, 5,242,880 bytes, was picked by the orchestrator and goes into the spec in the release step.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
