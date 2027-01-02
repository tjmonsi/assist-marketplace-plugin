# Test reports and logs live inside the run context folder

Source: decisions/20270101-26-test-reports-and-logs-live-inside-the-run-context-folder.md (new)

Decision: A run keeps its store, test reports and logs in one folder, .agent/context/<run>/. There is no .agent/test-reports folder. This confirms decisions/20270101-17.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
