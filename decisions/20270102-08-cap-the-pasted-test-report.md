# Cap the pasted test report

Source: decisions/20270102-08-cap-the-pasted-test-report.md (new)

Decision: For specs/spec-test-report.md Requirement 12, the user chose to cap the test report text that /do pastes into a prompt. Over the cap it keeps the exit code, the counts, every failure name and location, then messages up to the cap, and states how many were left out. The saved report file is unchanged. The orchestrator set the cap at 20,000 characters, measured on the text as pasted, after escaping.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
