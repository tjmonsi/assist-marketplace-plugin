# Lane reviewers: requirements gate waived at the cap, and PR post rules

Source: decisions/20261221-03-lane-reviewers-requirements-gate-waived-and-pr-post-rules.md (new)

Feature: lane-reviewers

Decision: The Planning Document Review gate of the lane-reviewers requirements step is waived at 9 of 10 rounds with 10 findings open (D-2, D-6, D-9 to D-16 in the plan's step 1 record); the spec step settles each of them in the spec deltas and states where. A PR review is confirmed once for the whole review: the user sees the body and every inline comment together, and the recorded confirmation binds a hash over all of them, so no comment can change after the confirmation. A PR review's spec is a spec file in the repository itself; when there is none, the PR body must state explicitly what changed, and that statement is the scope; else the code change. The count of findings withheld as out of scope stays out of the posted PR review and appears in chat and in the step record only.
Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
