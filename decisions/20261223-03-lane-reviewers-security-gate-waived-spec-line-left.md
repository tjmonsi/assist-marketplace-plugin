# Lane reviewers: Security gate of the build waived with one spec line left

Source: decisions/20261223-03-lane-reviewers-security-gate-waived-spec-line-left.md (new)

Feature: lane-reviewers

Decision: The Security Gate of the lane-reviewers build (step 4a) used 9 of its 10 rounds and could not reach two consecutive approvals. Every security fix holds (RV-F13 to RV-F16 and RV-F20 in the build; RV-F17 to RV-F19 accepted as known limitation 20261223-02). The user waived the gate. The one open instance, the Bitbucket inline-comment forms in specs/design-lane-reviewers.md:328 that name no --input flag, lies outside the build's Writes and is listed as a proposed follow-up spec edit.
Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
