# Task Plan: Documents and code state only what is current (release 1, 1.21.0)

**Target Language:** JavaScript (Node.js built-in modules) and Markdown  
**Target Framework:** none  
**Generated:** 2027-01-01 01:39:39

---

## Specification Summary

- **Specs:** `specs/spec-current-state.md` (SCS), `specs/spec-current-state-checks.md` (SCC)
- **Requirements:** `docs/requirements/FR-NFR-small-pieces.md`: FR-399 to FR-416, NFR-055, NFR-056, KL-43 to KL-47; SKL-43 and SKL-44 are in the specs
- **Use Cases:** none
- **Design references:** `specs/design-current-state.md` (DCS): order (section 1), moves (section 2), files (section 3), spec amendments (section 4)

Current documents and code hold only what is true now, and two advisory scripts list possible merge losses and leftover markers.
Acceptance criteria are the `#### Scenario:` blocks of SCS and SCC.

Paths below that start with `skills/`, `agents/`, `rules/`, `scripts/`, or `hooks/` are under `plugins/assist-plugin/`.
No commit, push, or release.

---

## Implementation Steps

### Step 1: Black-box tests for the two check scripts

- **Owner:** `developer-tester`; no implementation reading
- **Files:** `tests/scripts/check-merge-loss.test.js`, `tests/scripts/check-change-markers.test.js` (create)
- **Satisfies:** [FR-408, FR-411, NFR-055, NFR-056] SCC: Loss check script; Marker check script; Both scripts treat content as data
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** Include hostile fixtures, lettered requirement numbers, and id ranges (DCS section 3).
- **Done:** every SCC scenario and output line has a test; the tests fail only because the scripts are missing. The `/do` behavior in "Unreadable input" is covered by the Step 3 contract tests, and in "Missing item at sign-off" by the Step 3.5 contract tests.
- **Depends on:** none

### Step 2: Loss check and marker check scripts

- **Owner:** `developer`
- **Files:** `scripts/check-merge-loss.js`, `scripts/check-change-markers.js` (create); `scripts/lib/requirements-markdown.js` (modify)
- **Satisfies:** [FR-403, FR-408, FR-411, NFR-055, NFR-056] SCC, all three requirements; SCS: Name items by stable identifiers
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `traceability-comment-format.md`
- **Notes:** The library gains the fence-length rule and the `## Removed text` headings (SCC: Dependencies). Reuse the extension set of `hooks/lib/code-rules.js`.
- **Done:** Step 1 tests and the existing requirements-consistency tests pass; code review passes.
- **Depends on:** Step 1

**Earlier versions, Steps 3 to 7** (SCS: Keep the earlier version until sign-off; FR-408, FR-410): before the first edit of a document the sign-off covers (the Markdown documents Step 3 edits included), `/do` copies it (a merged spec's design reference and history file too), records the path and hash in its plan file, and gives the path to every reviewer pass.
A recorded copy is never overwritten.
Before writing an earlier version or sign-off diff of a document tagged `student-record` or `PHI`, `/do` gives the one warning of SCS: Warn before writing run files of a tagged document (FR-416), and writes both files either way.
In Steps 4 to 7, resolve a line citation in the cited file's earlier version, never the rewritten file; `/do` puts the earlier-version paths of the cited rewritten documents in each editor and `developer-tester` prompt.

### Step 3: Stop the tooling that writes or reads Change Logs

- **Owner:** 3a `developer-tester`, then 3b `developer`; `/do` records the decision file first
- **Files:** every row of DCS section 3 except the two new scripts, their tests, and `scripts/lib/requirements-markdown.js`; `skills/do/references/current-state.md` is new.
  3a takes the test files of those rows; 3b takes the rest.
- **Satisfies:** [FR-399 to FR-405, FR-407 to FR-411, FR-413, FR-415] SCC: Loss check script; Marker check script; SCS: Write changes in place; Name items by stable identifiers; Merge a Change Log by one set of rules; Ask when the current text is unclear; Read an unmerged document by the merge rules; Merge before the change; Keep the earlier version until sign-off; Show the diff at every sign-off; Keep citations true; Review stale text only where the change touches it; Move a finished task plan; Keep records as written; Write new dated reports
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** Algorithms are in `specs/design-current-state.md`, SCS, and SCC.
  3a contract tests include: one retry after a loss-check exit 2; the "loss check not run" sign-off line with no Recommended mark; the marker check before each document sign-off (SCC).
  Set version 1.21.0 in the version files the root `CLAUDE.md` lists here (DCS section 1, order 1).
  In `CHANGELOG.md`, add the one dated `## [1.21.0]` heading with a first entry; the version tests compare it with `plugin.json`.
  Before editing the five checklist source lines, `/do` records the decision (DCS section 1, FR-315).
  Do not rewrite `rules/severity-policy.md`, `rules/severity-catalog.yaml`, or `rules/llm-security-checklist.md`.
  Run `sync-writing-standard.js` after editing `rules/feature-scoped-review.md`.
- **Done:** `/do` recorded the earlier-version copies and hashes of the Markdown documents before their first edit; after 3b, the test suite and the `sync-writing-standard.js --check`, `check-fsa-tables.js --check`, and `check-control-register.js --check` runs pass; code and OWASP for LLM gates pass.
- **Depends on:** Step 2

### Step 3.5: Citation approval, Recommended mark, and tagged-copy warning in `/do`

- **Owner:** 3.5a `developer-tester`, then 3.5b `developer`
- **Files:** 3.5a: `tests/skills/contracts-docsignoff-known-limitations.test.js`, `tests/skills/contracts-spec-check-prompts.test.js` (modify).
  3.5b: `plugins/assist-plugin/skills/do/SKILL.md`, `plugins/assist-plugin/skills/do/references/current-state.md`, `plugins/assist-plugin/skills/do/references/dispatch.md`, `plugins/assist-plugin/rules/assist-plugin-rule.md` (modify)
- **Satisfies:** [FR-404, FR-405, FR-408, FR-412, FR-416, KL-47] SCS: Keep citations true; Move a finished task plan when a run closes; Warn before writing run files of a tagged document; SCC: Loss check script
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** 3.5a writes the contract tests first, from the scenarios "Citation in an instruction file", "Instruction-file citation found in Cleanup", "Copy of a tagged document", and "Missing item at sign-off".
  The scripts are already built and do not change.
  Citation rule: `/do` never edits a citation in an instruction file (as SCS: Shared names defines it), code, or a test.
  Decompose plans each such change as a `developer` or `developer-tester` step, with the plan's approval and that step's gates; a `developer` dispatch prompt carries the instruction-file citations too.
  One that no approved step covers stays and is listed as a follow-up request: in Display, or in the Cleanup report when found in Cleanup, with no change of terminal state.
  `/do` re-points citations in other documents itself, shows each one, and asks before removing a citation of behavior that stays and has no owner.
  The Cleanup plan move, the Constraints write exceptions, and the `assist-plugin-rule.md` "Removed or moved text" bullet follow the same rule.
  Cleanup report: 3.5b changes the print condition in `SKILL.md` under `## Cleanup` ("print the report only when a worktree or a PR file was handled"), so the report also prints when there is a finished-plan move, a citation changed in Cleanup, a follow-up request, or a plan that stayed (DCS section 4, Requirement 12 row).
  The Cleanup half of the citation rule goes under `## Cleanup` too: the test "## Display holds no cleanup report and chooses no terminal" in `tests/skills/contracts-do-1-12-0.test.js` fails on "cleanup report" inside `## Display`.
  Order: 3.5b also puts the plan move and its citation changes (`SKILL.md` Cleanup step 7) at the start of step 4, before the unchanged sentence "Print the cleanup report (...)", and removes step 7.
  Keep the numbers and text of Cleanup steps 3 and 5, the "with one line per PR" text, and the "skip step 3" clause, which `tests/skills/contracts-do-followup.test.js` pins.
  Keep the step 4 sentences that the test "## Cleanup prints its report after the Display reply and sets the Status after the reply is shown" in the same file pins.
  3.5a's test for "Instruction-file citation found in Cleanup" checks that print condition and that order.
  Recommended mark: "Approve documents" gets none while the latest loss check lists a `missing` line, whatever its reason, or did not run.
  Keep the phrases of that row that the existing contract tests pin.
  Warning: as SCS: Warn before writing run files of a tagged document states, before the first run-file write and again only for a path no warning named; put it in the Earlier versions and Before each document sign-off sections.
- **Done:** every scenario above has a test that fails before 3.5b; after 3.5b the test suite passes; code and OWASP for LLM gates pass.
- **Depends on:** Step 3

### Step 3.6: Warn when the tags cannot be read

- **Owner:** 3.6a `developer-tester`, then 3.6b `developer`
- **Files:** 3.6a: `tests/skills/contracts-current-state-round2.test.js` (modify).
  3.6b: `plugins/assist-plugin/skills/do/references/current-state.md`, `CHANGELOG.md` (modify)
- **Satisfies:** [FR-416, KL-47] SCS: Warn before writing run files of a tagged document
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** 3.6a writes the contract test first, from the scenario "Warn before writing run files of a tagged document :: Copy when the tags cannot be read" (`decisions/20270101-05-warn-when-profile-cannot-be-read.md`).
  3.6b adds the case to the "Tagged documents" paragraph of `current-state.md` (under Earlier versions): when `.agent/governance/profile.json` exists but cannot be read or is malformed, `/do` gives the same warning for each document it is about to copy into run files and says the tags could not be read; an absent file gives no warning; `/do` writes both files either way.
  3.6b also extends the `## [1.21.0]` line of `CHANGELOG.md` about that warning; add no second heading.
- **Done:** the new test fails before 3.6b; after it the test suite passes; code and OWASP for LLM gates pass.
- **Depends on:** Step 3.5

### Step 4: Requirement amendments

- **Owner:** `requirements-gatherer`; `/do` builds the label map and renders the JSON projection
- **Files:** `docs/requirements/FR-NFR-assist-plugin.md`, `FR-NFR-harness-governance.md`, `URD-assist-plugin.md`, `requirements-harness-governance.json`, and their files under `docs/requirements/revision-history/`; any other requirements document with stale text
- **Satisfies:** [FR-399 to FR-404, FR-406, FR-408, FR-409, FR-412] SCS: Write changes in place; Keep records as written; Keep citations true; Clean the project once
- **Code references:** none (documents only)
- **Notes:** First, `/do` builds the label map from `CHANGELOG.md` (M8) and puts it and version 1.21.0 in every editor and reviewer prompt.
  DCS section 1, order 2, covers all stale text in every requirements document, status labels of shipped releases included; reviewers check for it as well as the section 4 rows.
  FR-322 has no changelog entry: confirm it before relabelling.
  Apply the rows of section 4 of `FR-NFR-small-pieces.md` (DCS section 1, orders 1 and 2), two documents per editor and per reviewer.
  Give each reviewer the rows for its files (DCS section 4).
  Follow the bullets of DCS section 1; line citations become names.
  Tests pin passages: in `tests/docs/contracts-docs-followup.test.js`, the tests "FR-086 Statement reads 21 hook scripts as 28 commands" and "BRD scope list reads 21 hook scripts (28 hook commands)"; in `tests/skills/contracts-docsignoff-known-limitations.test.js`, the `anchorTag` tests that read `FR_LINE` (Location anchor row).
  Keep those passages, or `developer-tester` updates the test.
- **Done:** every row is applied; no requirement shipped in 1.21.0 or earlier is still labelled planned; the reviewer found no other stale text; line citations in the rewritten documents are names (FR-412); the planning gate passes; `check-requirements-consistency.js` reports no new mismatch; the test suite passes.
- **Depends on:** Step 3.6

### Step 5: Spec cleanup (40 unmerged specs and two design references)

- **Owner:** `developer` editors, one reviewer per pair; `/do` runs the loss check, supplies the prompt inputs, and deletes an empty design reference
- **Files:** the batches below under `specs/`, each with its history file and diagrams
- **Satisfies:** [FR-399, FR-404, FR-406 to FR-408, FR-412, NFR-055] SCS: Clean the project once; Merge a Change Log by one set of rules; Ask when the current text is unclear; Keep citations true
- **Code references:** none (documents only)
- **Notes:** Follow DCS section 1, orders 3 to 5, and its bullets; apply the section 4 rows to the specs they name.
  Run at most 4 agents at a time: a wave of editors, then their reviewers.
  Before wave 1, `/do` puts the Step 4 label map (M8), version 1.21.0, and the paths of the decision files M7 needs in every editor and reviewer prompt.
  After wave D, `/do` deletes `specs/design-scoped-review.md` if no section is left.
  Names are `specs/spec-<name>.md`.

| Wave | Batch: pair |
|---|---|
| 1 | S1: reviewer-machinery, orchestration-review-gates |
| 1 | S2: orchestration-dispatch, decisions-layout |
| 1 | S3: skills-requirements-specs, evaluation-harness |
| 2 | D: `design-scoped-review.md`, `design-lane-reviewers.md` (after S1 to S3) |
| 3 | F1: governance-control-register, hooks-audit |
| 3 | F2: hooks-bash-guards, hooks-code-scan |
| 3 | F3: hooks-compliance, hooks-fsa-table-check |
| 3 | F4: hooks-fsa-write-bar, hooks-goal-guard |
| 4 | F5: hooks-health-check, hooks-injection-filter |
| 4 | F6: hooks-platform, hooks-pr-post-ask |
| 4 | F7: hooks-prose-hooks, hooks-strict-json |
| 4 | F8: hooks-writing-context, hooks-writing-standard-sync |
| 5 | F9: orchestration-agents, orchestration-chain-signoff |
| 5 | F10: orchestration-plan-approval, orchestration-planning |
| 5 | F11: orchestration-spec-first, orchestration-terminal-block |
| 5 | F12: `spec-orchestration.md`, release-check |
| 6 | F13: skills-deslop-voice-clarify, skills-docs-review |
| 6 | F14: skills-git, skills-health |
| 6 | F15: skills-internal, skills-manifests-docs |
| 6 | F16: skills-plan-test, skills-pr-review |
| 7 | F17: skills-untrusted-input, `spec-skills.md` |

F9 keeps the `spec-orchestration-chain-signoff.md` wording that the `signoffTag("Citation only")` test "the form rules of the three cells" in `tests/skills/contracts-docsignoff-known-limitations.test.js` pins, or `developer-tester` updates the test.

- **Done:** no batch file holds a Change Log unless it waits on a recorded question; every loss-check `missing` line is restored or has a reason; each reviewer has compared with the earlier version; each batch reviewer approves, or every finding is fixed or recorded as a question; `design-scoped-review.md` is deleted if no section is left; the test suite passes.
- **Depends on:** Steps 3 and 4

### Step 6: Other documents, code comments, citations, and file moves

- **Owner:** 6a `developer` (documents, instruction files, code) and `/do` (the moves, and citations of moved files in documents other than instruction files), then 6b `developer-tester` (tests)
- **Files:** specs and design references with no Change Log (`spec-requirements-consistency-check.md` and `spec-skills-ask-debug.md` have section 4 rows); then `docs/`, READMEs, root Markdown, `CLAUDE.md`, agent, skill, and rule text; code and tests that hold stale comments or citations; the moves of DCS section 2 into `docs/records/` and `docs/task-plans/done/`
- **Satisfies:** [FR-399, FR-404 to FR-406, FR-412, FR-414] SCS: Clean the project once; Keep citations true; Move a finished task plan
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** DCS section 1, orders 6 to 8; documents go in pairs, code and tests follow the code gates.
  Follow the bullets of DCS section 1.
  A citation in an instruction file, code, or a test changes only in this step (6a `developer`, 6b `developer-tester`) with its gates, never by `/do`; this includes citations the Step 5 merges left and those of the moves.
  Do not rewrite `rules/severity-policy.md`, `rules/severity-catalog.yaml`, or `rules/llm-security-checklist.md`.
  A checklist source line changes only its Change Log citation, under the spec sign-off and the decision file `/do` records first (FR-315).
  Search current documents, code, and tests (not records) for: `Change Log`; line citations (`grep -rnE '\.(md|js|json|yaml):[0-9]+'`); every old path of DCS section 2, each moved plan included; and `design-scoped-review` and `design-lane-reviewers`.
  Run a second search for prose line citations (`grep -rniE '\blines? [0-9]+'`, which finds "line N" and "lines N to M"), and for the shorthand forms "spec:N", "research:N", and "Report:N" (`grep -rnE '\b(spec|research|Report):[0-9]+'`).
  Search also for bare or abbreviated line citations, a colon and line number with no file name or after a short capital tag such as `GATE:`, `AGNT:`, or `ASK_SPEC:` (`grep -rnE '(^|[^A-Za-z0-9_./-])([A-Z][A-Z_]{1,9})?:[0-9]+'`).
  Search also for citations of Change Log requirement lists (`grep -rnE '(ADDED|MODIFIED|REMOVED)( and (ADDED|MODIFIED|REMOVED))?( [Rr]equirement)?'`); each citation becomes the requirement's name or number in the body, and hits that are not citations are skipped by reading.
  Fixture text in `tests/scripts/check-merge-loss.test.js` and `tests/scripts/check-change-markers.test.js` is not a citation.
  Only citations of a document or code file count; ignore other hits; paths in test fixtures are not citations.
  6b dispatches a few test files at a time; after each batch `/do` runs the suite and checks that the diff touches only comments and citation strings.
  A plan moves only when every step is confirmed built (SCS: Move a finished task plan).
- **Done:** section 2 files sit at their new paths with content unchanged; citations resolve; after the last 6b batch the test suite passes; the gates pass.
- **Depends on:** Step 5

### Step 7: Release-end edit

- **Owner:** `requirements-gatherer` (requirements document), `developer` (specs and design reference; instruction-file and code citations), `developer-tester` (test citations), `/do` (citations in other documents; deletes `specs/design-current-state.md` once its text is in the history file); one reviewer for the requirements document and one for the two specs
- **Files:** `docs/requirements/FR-NFR-small-pieces.md`, `specs/spec-current-state.md`, `specs/spec-current-state-checks.md`, `specs/design-current-state.md`, and their history files; any instruction file, code, or test that cites the deleted or moved text
- **Satisfies:** [FR-401, FR-402, FR-404, FR-406, FR-412, FR-414] SCS: Clean the project once; Keep citations true
- **Code references:** none (documents only)
- **Notes:** As DCS section 1, order 9, and section 4 of the requirements document state.
  While a cleanup question is open, the parts those two texts name stay.
  The Step 8 sign-off covers this edit.
- **Done:** the named text is in the history files, and no citation of `design-current-state.md` is left in current documents, code, or tests.
  Exempt: this plan (until it moves to `done/`) and the parts an open question keeps.
- **Depends on:** Step 6

### Step 8: Sign-off of the cleanup diff

- **Owner:** `/do` and the user
- **Files:** none modified
- **Satisfies:** [FR-407, FR-408, FR-410, FR-411, FR-416] SCS: Show the diff at every sign-off; Warn before writing run files of a tagged document; SCC: Loss check script; Marker check script
- **Code references:** none
- **Notes:** Before asking, run the marker check on the whole project and the test suite, and list open questions and every `missing` and `to-history` line with its reason.
  While the latest loss check lists a `missing` line or did not run, put no Recommended mark on the approval.
  Give the FR-416 warning before writing a sign-off diff at a path no earlier warning named.
  Ask for one sign-off of the whole cleanup, Step 7 and the Step 3, 3.5, and 3.6 Markdown documents included.
- **Done:** the user approves from the diffs; unanswered documents are listed and unchanged.
- **Depends on:** Step 7

### Step 9: Release documents for 1.21.0

- **Owner:** `developer`
- **Files:** `CHANGELOG.md`; the version files the root `CLAUDE.md` lists (check agreement)
- **Satisfies:** [FR-399] SCS: Write changes in place
- **Code references:** none
- **Notes:** Step 3 already set the version and added the heading. Complete that entry; add no second heading.
- **Done:** all version locations read 1.21.0 and the one 1.21.0 changelog entry is complete.
- **Depends on:** Step 8

### Step 10: QA

- **Owner:** `qa`
- **Files:** none modified
- **Satisfies:** [NFR-055, NFR-056] and all scenarios of SCS and SCC
- **Code references:** none
- **Notes:** Check coverage of at least 70% for the new code.
- **Done:** suite and coverage pass; findings are fixed or accepted by the user.
- **Depends on:** Step 9

### Step 11: OWASP review

- **Owner:** reviewers
- **Files:** none modified
- **Satisfies:** [NFR-056] SCC: Both scripts treat content as data
- **Code references:** none
- **Notes:** Whole-release pass with the OWASP and OWASP for LLM checklists, in addition to the per-step gates.
- **Done:** two consecutive approvals.
- **Depends on:** Step 10

---

## Ordering Rationale

Tests come first, then the scripts the merge depends on, then the tooling that stops new Change Logs, then amendments, cleanup, moves, sign-off, release, and checks.
The order is the user's approved build order; Step 3 sets the version because DCS order 1 requires it.
The release-end edit (Step 7) precedes the sign-off, as DCS orders 9 and 10 state, so one sign-off covers it.

## Notes for Developer

- Load the `code` skill before each code step.
- Run the code quality gates at the end of each code step.
