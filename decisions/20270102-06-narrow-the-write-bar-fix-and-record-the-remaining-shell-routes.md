# Narrow the write bar fix and record the remaining shell routes

Source: decisions/20270102-06-narrow-the-write-bar-fix-and-record-the-remaining-shell-routes.md (new)

Decision: After round 2 of the code gate of the context script and write bar (release 2, step 5b), the user chose to fix only the holes the first fix pass opened, the two forms an agent could write by accident (a shell option before -c, and cd into a protected folder through a variable path), and a work limit so the hook cannot run out of time. The other shell routes the reviewers named are recorded as known limitations, as are the remaining test gaps. The gate passes after one check of the changed parts. This replaces, for this gate, the earlier choice to patch each route (decisions/20270102-05). The waiver covers this gate only.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
