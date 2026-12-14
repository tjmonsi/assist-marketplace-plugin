# Follow-up build scope, supersession, and timing method

Source: DECISIONS.md:243-246

## 2026-10-22: Follow-up build scope, supersession, and timing method

Decision: the 2026-10-22 entries at lines 223-241 replace the GitHub-only limit of the /do PR review flow (lines 208-211) and, for Bitbucket Cloud, the comment-only request-changes rule (lines 163-166). The build of `docs/task-plans/task-plan-post-1-12-0-followups-20261022-143806.md` reuses that gated task plan, pauses for the user before the 1.13.0 hand release and again before the commit, creates no tag, and pushes nothing. The spec bodies and the FR-206 wording are folded after qa in the same run. The NFR-008 and NFR-025 timing method is confirmed: the median of 20 runs on a fixed input, with a 110 ms limit (a SHOULD; a median over it is a finding).
Plan: .agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md
