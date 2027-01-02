# The report script gets no permission grant

Source: decisions/20270101-31-the-report-script-gets-no-permission-grant.md (new)

Decision: No skill or agent gets an allowed-tools rule for the test report script, because a wildcard matches spaces and could approve another command. Runs through the script follow the session permission rules. This replaces the grant part of decisions/20270101-29.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
