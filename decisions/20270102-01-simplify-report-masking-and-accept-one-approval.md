# Simplify report masking and accept one approval

Source: decisions/20270102-01-simplify-report-masking-and-accept-one-approval.md (new)

Decision: For the code gate of the test report script (release 2, step 5a), a line of run output that holds an escape sequence or control byte and matches a secret rule in any reading is masked whole. After one more fix pass, round 4 runs and its single approval passes this gate. A HIGH or MEDIUM finding in round 4 stops the gate and goes to the user. The waiver covers this gate only. The spec states the whole-line rule in the release step.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
