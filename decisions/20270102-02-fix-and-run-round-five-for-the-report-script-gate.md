# Fix and run round five for the report script gate

Source: decisions/20270102-02-fix-and-run-round-five-for-the-report-script-gate.md (new)

Decision: The user chose a fifth round for the code gate of the test report script (release 2, step 5a), after fixing the weak tests, the slow parsing on crafted output, and the failures dropped when a title line holds a secret. The pass rule of decisions/20270102-01 still applies. The two rare leaks (a color code cut off inside a key, and a split password assignment with a stray control byte) and the duplicated code stay open.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
