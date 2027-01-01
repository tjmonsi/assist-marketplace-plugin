# small-pieces: Functional and Non-Functional Requirements

**Version:** 1.7 | **Date:** 2027-01-01 | **Author:** [Author] | **Status:** DRAFT

Release 1 (1.21.0), point 19 of `.agent/requests/next-small-reviews-and-edits.md`: documents and code state only what is current.
Sources: `decisions/20261231-17-documents-and-code-state-only-what-is-current.md`, `decisions/20261231-18-dated-reports-move-to-a-records-folder.md`, `decisions/20270101-02-citation-approval-missing-mark-tagged-copies.md`, `decisions/20270101-04-citations-in-instruction-code-test-files-only-through-steps.md`, `decisions/20270101-05-warn-when-profile-cannot-be-read.md`.
`SHALL`/`MUST` = mandatory, `SHOULD` = recommended, `MAY` = optional (RFC 2119).

## 1. Terms
| Term | Meaning |
|------|---------|
| Current documents | Requirements, specs, design references, `docs/`, READMEs, `CLAUDE.md` files, root-level Markdown files, agent, skill and rule text, and code and tests with their comments, except records, dated reports, and the files excluded in section 5. |
| Dated report | A root-cause analysis, research note, one-time review, or completed plan or work summary outside `docs/task-plans/` (for example `docs/records/PLAN_SCAFFOLDING.md` and `docs/records/.implementation-summary.md`). |
| Records | `decisions/`, `DECISIONS.md`, history files (revision-history files and changelogs), and the files in the finished-plan folder (`docs/task-plans/done/`, proposed name) and the records folder (`docs/records/`, proposed name). A file becomes a record when the gate of the run that writes it ends (with no gate, when that run ends). |
| Finished task plan | A plan in `docs/task-plans/` whose steps are all built and confirmed as built. |
| Change Log | A spec's or requirements document's `## Change Log` section, with the delta text its entries point to in a design reference. A spec that holds one is an unmerged spec. |
| Merge | Rewriting a document that has a Change Log so that its body and its part of any design reference state only what is current and none of its Change Log remains. |
| Identifier | What names one requirement, scenario, or Known limitations row. |
| Earlier version | The copy of a document that `/do` keeps from before a run first edits it, until the sign-off that covers it is approved. |

## 2. Functional requirements
| ID | Requirement | Traces to | Priority |
|----|-------------|-----------|----------|
| FR-399 | Current documents MUST state only what is true now. | UR-006 | Must |
| FR-400 | A change MUST rewrite old text in place and MUST NOT add a Change Log, delta overlay, ADDED, MODIFIED or REMOVED listing, or "superseded" or "previously" note to a current document. | UR-006, UR-036 | Must |
| FR-401 | Each change to a requirements document or spec MUST add its entry to that document's revision-history file. | UR-006, UR-013 | Must |
| FR-402 | Records keep history: their existing content MUST NOT be rewritten (the generated `decisions/index.md` excepted). Entries MAY be appended only to history files, and to `DECISIONS.md` where it exists and `decisions/index.md` does not; finished files MAY be moved in; a dated report MUST NOT be edited once it is a record. Reviewers and builders MUST NOT take a record as current truth and are not given one. A step MAY open a record it writes, or one that the user, its plan, or a gate or lookup that already uses it names. | UR-013 | Must |
| FR-403 | A removed identifier MUST NOT be reused, and its old text MUST go to the document's revision-history file. | UR-006 | Must |
| FR-404 | A change that removes a requirement or scenario MUST also remove or re-point every citation of it in current documents, tracing markers included, except a citation listed as a follow-up under this requirement. Under this requirement and FR-412, `/do` MUST NOT itself edit a citation in a `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, rules, agent, or skill file, or any other file Claude Code loads as instructions, in code, or in a test. During a run, such a change MUST be an ordinary plan step, with the plan's approval and that step's review gates. One that no step of the approved plan covers MUST stay unchanged and be listed as a follow-up request: in the Display reply, or in the Cleanup report when found during end-of-run cleanup. `/do` re-points citations in other documents itself and MUST show the user every citation it re-points or removes. `/do` MUST ask the user before a citation of behavior that stays and has no owning requirement is removed. | UR-006 | Must |
| FR-405 | The main-session `/do` MUST move a finished task plan to the finished-plan folder when it closes a run. | UR-006 | Must |
| FR-407 | When a merge cannot establish which of two texts is current, it MUST ask the user and keep both, with any Change Log, until answered. Meanwhile a build that needs that text MUST ask the user and a review MUST report it unresolved; neither picks a side. | UR-006, UR-036 | Must |
| FR-408 | Every merge MUST run a loss check, a script that lists what the merge may have lost. Each possible loss MUST be restored, or listed with its reason for the user to accept at that change's sign-off. The merge's reviewer MUST compare what the check does not cover with the earlier version. While the loss check lists a missing item, or a loss check that was due did not run, `/do` MUST NOT mark "Approve documents" as Recommended. | UR-082 | Must |
| FR-409 | Tooling that writes or reads Change Logs or removed identifiers, or issues new identifiers, MUST use the in-place form: the spec and requirements skills and their delta format; the id-numbering step (`skills/gather-requirements/references/document-workflow.md:35-36`); the fix-phase rules; the superseded-text gate field (kept for unmerged specs only); the known-limitations wrapper and acceptance-criterion rules (`skills/do/references/review-protocol.md:140`, `:152`, `:164`); the sign-off table (`skills/do/SKILL.md:413`); the task-plan skill; and `check-requirements-consistency.js`, which accepts citations of removed ids in history files. | UR-006, UR-036, UR-082 | Must |
| FR-410 | Every sign-off of a rewritten document MUST show its diff. In the code-review-delta chain the uncovered-hunk rejection of FR-320 applies. | UR-006 | Must |
| FR-411 | A marker check, a script, MUST report leftover change markers in current documents, as an advisory result that blocks nothing. | UR-082 | Must |
| FR-412 | Every citation in a current document that names a merged Change Log or the old path of a moved file MUST be re-pointed to the body or the new path. A citation listed as a follow-up under FR-404 stays until a later change and is exempt from these duties. | UR-006 | Must |
| FR-413 | Reading an unmerged spec MUST give the same result as merging it. Only a change that edits that spec (delta or create) merges it, as part of that change, with its normal gate, status `Review`, and sign-off. A direct edit that is not a delta or create does not merge. A build, review, PR review, or audit writes nothing to an unmerged spec, and `/do` says in its prompts that the spec is unmerged. | UR-006, UR-036 | Must |
| FR-415 | From this release on, a new dated report MUST be written to the records folder. | UR-006, UR-013 | Must |
| FR-416 | Before `/do` writes the earlier-version copy or the sign-off diff of a document tagged `student-record` or `PHI` to a run file that does not carry the document's tag, it MUST tell the user in one warning that names each such run file, says it is untagged, and asks the user to tag it. `/do` MUST also give a warning before it writes or moves text of such a document to either of exactly two other paths that do not carry the same tag: the revision-history file that receives removed text, and a plan moved to `docs/task-plans/done/`; that warning MUST name the path and ask the user to tag it. No warning blocks: `/do` MUST write or move the files whether or not the user tags them. When `.agent/governance/profile.json` exists but cannot be read or is malformed, `/do` MUST give the same warning for each document it is about to copy into run files, and before each other write or move named above, and say that the tags could not be read. An absent `profile.json` gives no warning. A recorded earlier-version path counts only when the file is directly in `.agent/review/` and its name starts with `before-`; `/do` MUST treat any other path as no record, tell the user, and never read, write, or remove that file. | UR-068, UR-069 | Must |

### Scenarios
| FR: scenario | GIVEN | WHEN | THEN (SHALL) |
|--------------|-------|------|--------------|
| FR-399: stale | in a file a change touches, a comment or README sentence about behavior the change alters that no longer holds | a reviewer reviews the change at a `/do` gate | the finding is in scope and the text is fixed; other stale text follows feature-scoped withholding (FR-334). A PR review run reports such stale text without fixing it (FR-353) |
| FR-400: change | an approved spec | `/do` changes one requirement | it is rewritten under the same identifier, and the spec is `Review` until approved |
| FR-401, FR-403: removal | a spec with no revision-history file | its highest-numbered requirement is removed and a new one added | the file is created under `specs/revision-history/` with the entry and old text, and the new requirement takes a higher number |
| FR-402: not given | a finished task plan that nothing names | a build or review runs | it is not opened or passed as input |
| FR-404: behavior goes | code and a test cite a removed requirement, and the behavior goes too | the change runs | the code, its test (by developer-tester), and the citations are removed |
| FR-404: behavior stays | cited behavior stays | the change runs | the citation is re-pointed to the owning requirement; with none, `/do` asks the user before removing |
| FR-404: step | a rule file and a README cite a removed requirement that another requirement now owns | the run re-points the citations | a plan step changes the rule file, with the plan's approval and that step's review gates; `/do` re-points the README itself and shows that citation |
| FR-404: Cleanup finding | a rule file cites the old path of a plan that end-of-run cleanup moves | Cleanup runs | the rule file is unchanged, and the Cleanup report lists the citation as a follow-up request |
| FR-405: finished | a run builds the last unbuilt steps of a plan and ends in any state | `/do` closes the run | the plan is in the finished-plan folder |
| FR-405: unconfirmed | a plan with a step that is not built or cannot be confirmed as built | a run closes | the plan stays in `docs/task-plans/`; the user is told of an unconfirmed step |
| FR-407: unclear | two contradicting texts, with no way to establish which is current | the merge runs | neither is dropped or chosen; both stay, and the spec stays unmerged, until the user answers |
| FR-408: possible loss | a current scenario that a merge left out | the loss check runs | it names the scenario, which is restored or listed with its reason at sign-off |
| FR-408: no mark | the loss check lists an item as missing, or a loss check that was due did not run | `/do` asks "Approve documents" | the question carries no Recommended mark |
| FR-409: delta | an existing spec | `/spec-from-requirements delta` runs | it rewrites the body and appends no Change Log |
| FR-410: sign-off | a code-review finding changes a `SHALL` | the chain reaches sign-off | each question shows its document's diff |
| FR-411: marker | a current spec and a record that each hold a `## Change Log` heading | the marker check runs | it prints the spec's file and line, and nothing for the record |
| FR-412: citation | a code header that cites a spec's Change Log entry | that spec is merged | the header cites the body |
| FR-413: read only | an unmerged spec | a build that leaves the spec unchanged, or a PR review, reads it | it acts on the merged result, writes nothing to the spec, and the prompt says it is unmerged |
| FR-415: new report | the release is in effect | a dated report is written to a file | the file is in the records folder |
| FR-416: tagged copy | a document tagged `PHI` that a sign-off will cover, and run-file paths that do not carry the tag | `/do` is about to write its earlier-version copy | before writing either file, one warning names the copy and sign-off diff paths, says both are untagged, and asks the user to tag them; both files are written whether or not the user does |
| FR-416: tags unreadable | a `profile.json` that exists but cannot be read or is malformed, and a document that a sign-off will cover | `/do` is about to write its earlier-version copy | before writing either file, the same warning is given for that document and says the tags could not be read; both files are written whether or not the user tags them |
| FR-416: history file | a document tagged `PHI` whose revision-history file does not carry that tag | `/do` is about to write removed text to the history file | before the write, a warning names the history file's path and asks the user to tag it; the text is written whether or not the user does |
| FR-416: finished plan | a finished plan tagged `student-record` | `/do` is about to move it to `docs/task-plans/done/`, where the new path does not carry the tag | before the move, a warning names the new path and asks the user to tag it; the plan is moved whether or not the user does |
| FR-416: no profile | no `profile.json` | `/do` is about to write a document's earlier-version copy or history file, or to move a finished plan | no warning is given |

## 3. Non-functional requirements
| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-055 | A merge MUST lose nothing still current. | FR-408; UR-006 | 0 losses, found by the loss check or the reviewer, that are neither restored nor accepted by the user at sign-off; the test suite passes |
| NFR-056 | The loss check and the marker check MUST treat file content as data and MUST NOT write a file of the checked project. | FR-408, FR-411; UR-082 | 0 project files changed by a run; on hostile fixtures, 0 commands run and 0 paths opened because of file content |

## 5. Scope and constraints
Existing sign-offs stay.

| Excluded item | Reason | Deferred to |
|---------------|--------|-------------|
| Release 2: points 24, 25, part of 23 (scratchpad, test report). Release 3: 1 to 5, 9 to 18, 20, 22, rest of 23 (small review and edit pieces). Release 4: 6 to 8, 21, 26, 27 (later review rounds) | Later releases write their own requirements | Releases 2 to 4 |
| Rewriting records | Kept as history | Never |
| Root-level task plans (`./task-plan-*.md`) | Stay where they are (FR-188); neither finished task plans, dated reports, nor current documents | Never |
| Git-ignored files (for example `docs/rca/debug-files/`) and the `<name>.review.md` outputs of `/review-md` | Outside the current-state rule; neither current documents nor dated reports | Not scheduled |
| Commit, push, or release | Needs the user's say each time | Per release |

### Known limitations
| ID | Class | Anchor | Known limitation | Why accepted |
|----|-------|--------|------------------|--------------|
| KL-43 | stale-meaning | plugins/assist-plugin/scripts | The marker check finds markers, not stale meaning: outdated text with no marker passes it, and a current sentence that uses a marker word is reported. Reviewers must report stale meaning only for behavior a change alters, in a file it touches (FR-334). | Meaning is left to reviewers; the check is advisory |
| KL-44 | same-name-content-loss | plugins/assist-plugin/scripts | The loss check can pass a merge that keeps an identifier but drops or changes its text, or loses an item that has no identifier. | The merge's reviewer compares with the earlier version (FR-408) |
| KL-45 | uncited-code-behavior | | Code that implements a removed requirement without a tracing marker, or a stale comment with no marker, is not found by identifier search. | Left to code review |
| KL-46 | moved-path-in-record | | A record that cites the old path of a moved file is not re-pointed; a reader resolves it by the same file name in the finished-plan or records folder. | Records are never rewritten |
| KL-47 | data-class-untagged | plugins/assist-plugin/skills/do | The earlier-version copy and the sign-off diff of a `student-record` or `PHI` document are untagged until the user tags them, as are a history file and a finished plan's `docs/task-plans/done/` path that do not carry the document's tag, so reads of them are not logged. The PHI and FERPA path rules do not recognize an untagged copy used as `--body-file` (content patterns still apply). After Cancel or a failed step, the earlier version stays with no end date. Other untagged copies are not warned: the change-check snapshot, the last fix diff, the requirements JSON, and the history file written by a direct `/spec-from-requirements` or `gather-requirements` run. | `/do` warns the user and names each path before it writes or moves the text (FR-416; `decisions/20270101-02-citation-approval-missing-mark-tagged-copies.md`) |

## 6. Traceability
This feature has no BRD or URD of its own, so each FR traces to an existing user requirement.

| BR | UR | FR | NFR | Status |
|----|----|----|-----|--------|
| BR-004, BR-013 | UR-006 | FR-399 to FR-401, FR-403 to FR-405, FR-407, FR-409, FR-410, FR-412, FR-413, FR-415 | NFR-055 | Draft |
| BR-005 | UR-013 | FR-401, FR-402, FR-415 | | Draft |
| BR-010, BR-013 | UR-036 | FR-400, FR-407, FR-409, FR-413 | | Draft |
| BR-024 | UR-082 | FR-408, FR-409, FR-411 | NFR-056 | Draft |
| BR-020 | UR-068, UR-069 | FR-416 | | Draft |
