| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.1 | 2027-01-01 | [Author] | Align with `decisions/20270101-02-citation-approval-missing-mark-tagged-copies.md` and `decisions/20270101-04-citations-in-instruction-code-test-files-only-through-steps.md`: FR-404 and FR-412: citations in instruction files, code, and tests change only through plan steps, one that no step of the approved plan covers becomes a follow-up request in the Display reply, or in the Cleanup report when found during cleanup, and `/do` shows every citation it re-points; FR-408 bars the Recommended mark while a missing item is listed or a due loss check did not run; one scenario each; FR-416 added (one warning before writing the earlier-version copy and sign-off diff of a `student-record` or `PHI` document), traced to UR-068 and UR-069; KL-47 added, citing FR-416; section 4 amends FR-036, FR-350, and FR-062; "Earlier version" term added |
| 1.2 | 2027-01-01 | [Author] | Align with `decisions/20270101-05-warn-when-profile-cannot-be-read.md`: FR-416 also requires the warning, saying the tags could not be read, for each document copied into run files when `profile.json` exists but cannot be read or is malformed, and none when it is absent; two scenarios added |
| 1.3 | 2027-01-01 | [Author] | Release-end edit: section 4, FR-414 and its scenario, the one-time move of FR-405, the line-citation duty of FR-412, and the cleanup wording of FR-408, FR-413, NFR-055, and KL-45 moved to Removed text below; FR-414 dropped from section 6. FR-406, its scenario, its references, and the cleanup wording of FR-407 stay until every cleanup question is answered, then move here |
| 1.4 | 2027-01-01 | [Author] | Every cleanup question is answered (`decisions/20270101-08-reviewer-dispatch-cap-wording.md` the last): FR-406, its scenario, its section 6 entries, and its NFR-055 trace, and the cleanup wording of FR-407, moved to Removed text below |
| 1.5 | 2027-01-01 | [Author] | From `decisions/20270101-12-warn-for-history-and-done-paths.md`: FR-416 also requires the warning before text of a `student-record` or `PHI` document is written or moved to a path without the same tag (revision-history file, finished plan moved to `docs/task-plans/done/`); two scenarios added and "FR-416: no profile" widened; KL-47 also states the `--body-file` path-rule gap and the earlier version kept after Cancel or a failed step |
| 1.6 | 2027-01-01 | [Author] | From `decisions/20270101-12-warn-for-history-and-done-paths.md`: KL-47 also names the untagged history file and `done/` path; FR-416 states what `/do` does with a recorded earlier-version path outside `.agent/review/` or without a `before-` name |
| 1.7 | 2027-01-01 | [Author] | FR-404 also names any other file Claude Code loads as instructions; FR-416 limits the other-path warning to the revision-history file and the `done/` plan, and the run-file warning to run files without the tag; its "tagged copy" scenario follows; KL-47 names the copies that are not warned |

## Removed text

### Section 4, Existing requirements to amend or remove (removed 2027-01-01)

Release 1 applies these with the tooling change of FR-409; the cleanup of FR-406 finds any further rows.
At release end this section, FR-406, FR-414 and their scenarios, the one-time move of FR-405, and the line citations of FR-412 move to this document's revision-history file.
The same edit removes what refers to them: the cleanup wording of FR-407, FR-408, FR-413, NFR-055, and KL-45, the FR-406 trace of NFR-055, the one-time move in the FR-405 scenario, and FR-406 and FR-414 in section 6. FR-409 stays, as a lasting requirement on that tooling.
FR-406, with its exception for unanswered text, and the cleanup wording of FR-407 move only after every cleanup question is answered.
FA = `docs/requirements/FR-NFR-assist-plugin.md`, FH = `docs/requirements/FR-NFR-harness-governance.md`.

| Id (file:line) | Change |
|----------------|--------|
| FR-154 (FA:3546 to FA:3575) | Amend: `delta` rewrites in place and writes no `## Change Log`, the append scenarios included |
| FR-323 (FA:5751, FA:5752, FA:5753, FA:5765) | Amend: remove the change-log statement and its scenario; the history file also holds removed text (FR-403); access follows FR-402 |
| FR-325 (FA:5820 to FA:5823) | Amend: the spec and task-plan deltas become in-place rewrites, signed off on the diff |
| FR-330, FR-334 (FH:128, FH:132, FH:2484, FH:2548, FH:2763; `plugins/assist-plugin/rules/feature-scoped-review.md`) | Amend: stale text about behavior a change alters, in a file the change touches, is in feature scope and must be fixed; other stale text is withheld as before |
| FR-395 (FH:193, FH:4832, FH:4705, FH:5258, FH:5463) | Amend: the superseded-text rule applies to unmerged specs only (FR-413) |
| FR-319 (FA:5612, and its part of FA:6370) | Amend: state the current task-planner tool set; remove the supersession note |
| FR-016, FR-041, FR-042 (FA:822), FR-188, FR-327 (FA:5896, FA:5897, and its part of FA:6370) | Amend: each names the current append target (`decisions/<ID>.md`, or `DECISIONS.md` where it exists and `decisions/index.md` does not); remove the supersession notes and the FR-042 "Missing file" scenario (FA:831 to FA:834) |
| NFR-044 (FA:6252, FA:6258) | Amend: the metric states the iteration-cap outcome of FR-359; remove the supersession note |
| Interaction table (FH:3403 to FH:3407) | State each effect in the requirement it changes and remove the "supersedes" rows |
| Constraint bullet (FA:6507) | Amend: "change log kept" no longer holds |
| Superseded and retired text (FA:1237, FA:1635, FA:1833 to FA:1847, FA:2792, FA:3462) | Rewrite to the current rule; superseded scenarios and retired text move to the history file (FR-403) |
| FR-218 and lane rows (FH:6, FH:33, FH:102, FH:103, FH:315, FH:333, FH:1924, FH:1943, FH:5419, FH:5455) | Rewrite "superseded" notes to the current rule |
| UR-036 (`docs/requirements/URD-assist-plugin.md:71`) | Amend: later changes are written in place, not as deltas |
| FR-036 (FA:719 to FA:728) | Amend: add "and every loss check ran and none lists a missing item" to the GIVEN of the "Clean chain" scenario (FR-408) |
| FR-350 (FH:3320 to FH:3325) | Amend: add "and every loss check ran and none lists a missing item" to the GIVEN of the "Clean sign-off with unchanged entries" scenario (FR-408) |
| FR-062 (FA:1421 to FA:1440) | Amend: the Display reply also lists the citations `/do` re-pointed or removed (FR-404) and the kept earlier versions |

### FR-414 (removed 2027-01-01)

| ID | Requirement | Traces to | Priority |
|----|-------------|-----------|----------|
| FR-414 | This release MUST move the existing dated reports to the records folder once. | UR-006, UR-013 | Must |

| FR: scenario | GIVEN | WHEN | THEN (SHALL) |
|--------------|-------|------|--------------|
| FR-414: move | a root-cause analysis cited by a current spec | the one-time move runs | the report is in the records folder, its content unchanged, and the spec cites the new path |

### Release 1 wording of FR-405, FR-408, FR-412, FR-413, NFR-055, and KL-45 (removed 2027-01-01)

- FR-405 statement: "The main-session `/do` MUST move a finished task plan to the finished-plan folder when it closes a run; this release MUST move the already finished plans once."
- FR-405 scenario "unconfirmed", WHEN: "a run closes or the one-time move runs"
- FR-408: "A cleanup rewrite of a document with no Change Log runs no loss check; its reviewer MUST compare it with the earlier version."
- FR-412: "In this release, a line citation into a rewritten or moved document MUST become a requirement identifier or heading, a line citation into code MUST become the function, constant, or test name, and a line citation into a JSON file MUST become the key or registered hook name."
- FR-413: "Only the cleanup (FR-406) or a change that edits that spec (delta or create) merges it, as part of that change, with its normal gate, status `Review`, and sign-off."
- NFR-055: "A cleanup rewrite or a later merge MUST lose nothing still current."
- KL-45, Why accepted: "Left to the cleanup reviewers and code review"

### FR-406 (removed 2027-01-01)

| ID | Requirement | Traces to | Priority |
|----|-------------|-----------|----------|
| FR-406 | This release MUST clean the current documents once, so that afterward none holds a Change Log or superseded text, except text still waiting on a user answer (FR-407). The cleanup changes no behavior and no spec status, and the user signs it off once, from the diff. Each editor and each reviewer of the cleanup, and of this change's own requirements, spec, and task-plan documents, gets at most two requirements, specs, or other Markdown documents; a document's history file and design reference come with it and do not count. Code and test files are outside this limit and follow the normal code gates. | UR-006, UR-013 | Must |

| FR: scenario | GIVEN | WHEN | THEN (SHALL) |
|--------------|-------|------|--------------|
| FR-406: limit | a cleanup of 10 documents | `/do` splits it | at least 5 editors and 5 reviewers start |

NFR-055 also traced to FR-406.

### Release 1 wording of FR-407 (removed 2027-01-01)

- FR-407: "When a merge or a cleanup rewrite cannot establish which of two texts is current, it MUST ask the user and keep both, with any Change Log, until answered."
