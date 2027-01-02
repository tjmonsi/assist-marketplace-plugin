# Run context, test reports and logs live in one folder per run

Source: decisions/20270101-17-run-context-test-reports-and-logs-live-in-one-folder-per-run.md (new)

Decision: Each run keeps its store, reports and logs in its own folder, keyed to the plan file, removed only when that run ends and kept while steps are pending.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
