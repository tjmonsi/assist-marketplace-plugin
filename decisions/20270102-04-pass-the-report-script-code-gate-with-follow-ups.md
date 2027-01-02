# Pass the report script code gate with follow-ups

Source: decisions/20270102-04-pass-the-report-script-code-gate-with-follow-ups.md (new)

Decision: The user passed the code gate of the test report script (release 2, step 5a) after round 6, with architecture-safety and defect-depth approved and only low findings by real effect from the other two reviewers. Recorded follow-ups: tests that still pass with their guarded code removed (node unknown entries, Vitest and go uncounted marks, the Jest project lookup and two-space split, two timed cases); a node tap test name holding U+2028 or U+2029 drops out of the failure list when nothing is masked, and the code comment says otherwise (from reading the code, not run); a node run holding a mask may list extra unknown entries; a color code cut off inside a key and a password assignment split across lines with a stray control byte are not masked; duplicated helpers and constants. The waiver covers this gate only.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
