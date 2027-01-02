# The test report script runs the tests itself

Source: decisions/20270101-13-the-test-report-script-runs-the-tests-itself.md (new)

Decision: The test report script runs the test command itself. It accepts only commands on the gate-evidence allowlist, runs them without a shell, saves the log and prints only the report, and the evidence hook records the inner command. Summarizing a saved log was declined.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
