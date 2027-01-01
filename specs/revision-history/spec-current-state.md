# Revision history: spec-current-state

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-31 | [Author] | Initial spec, from `docs/requirements/FR-NFR-small-pieces.md` 1.0 |
| 1.1 | 2026-12-31 | [Author] | Planning review fixes: added Requirement: Keep the earlier version until sign-off and Requirement: Keep records as written; changed rules M2 to M4 and M6 to M8, the identifier forms, both scripts' argument and output rules, and the release-end edit |
| 1.2 | 2026-12-31 | [Author] | Split for the spec token budget, with no change of meaning: Requirements "Loss check script", "Marker check script", and "Both scripts treat content as data", with their output and error rows, the Node.js and `hooks/lib/code-rules.js` dependency rows, KL-43, KL-44, SKL-43, and the traceability rows of FR-408, FR-411, NFR-056, KL-43, and KL-44, moved to `specs/spec-current-state-checks.md` |
| 1.3 | 2026-12-31 | [Author] | Planning review fixes, round 2: Requirements "Keep the earlier version until sign-off" and rules M2 and M6 changed; "Read an unmerged document by the merge rules" adds the direct PR review run and the reader fields; "Keep records as written" gives reviewers the history file; each universal rule names its actor; unmerged documents include design references; letter-suffixed requirement numbers; fence and dependency text moved to `specs/spec-current-state-checks.md`; earlier versions are kept after Cancel or a failed step and reused by a later run |
| 1.4 | 2027-01-01 | [Author] | Planning review fixes, round 3: rules M2, M6, and M8 changed, and "supersedes" items written as additions are composed; "Keep the earlier version until sign-off" asks when an ended run's copy is gone; "Move a finished task plan" covers only plans directly in `docs/task-plans/`; the unmerged test counts added headings for every named spec a PR edits; "Clean the project once" wording moved to `specs/design-current-state.md` |
| 1.5 | 2027-01-01 | [Author] | From FR-404, FR-412, FR-416, and KL-47: added Requirement "Warn before writing run files of a tagged document" with scenario "Copy of a tagged document", scenarios "Keep citations true :: Citation in an instruction file" and "Keep citations true :: Instruction-file citation declined", and KL-47; changed Requirement "Keep citations true" (approval, OWASP for LLM gate, declined citations, final report) and Requirement "Move a finished task plan when a run closes" with both its scenarios (the Cleanup report shows moves); Status set to Review |
| 1.6 | 2027-01-01 | [Author] | Design review fix: changed Requirement "Keep citations true" (approval and OWASP for LLM gate for a citation changed in Cleanup run before the terminal state is chosen; outcome of an aborted or waived gate); added scenario "Keep citations true :: Gate aborted in Cleanup" |
| 1.7 | 2027-01-01 | [Author] | From `decisions/20270101-04-citations-in-instruction-code-test-files-only-through-steps.md`: changed Requirement "Keep citations true" (citations in instruction files, code, and tests change only in plan steps; the others are follow-up requests), its scenario "Citation in an instruction file", Requirement "Move a finished task plan when a run closes", and the plan-move node of the flow diagram; added scenario "Keep citations true :: Instruction-file citation found in Cleanup"; removed scenarios "Keep citations true :: Instruction-file citation declined" and "Keep citations true :: Gate aborted in Cleanup" |
| 1.8 | 2027-01-01 | [Author] | From `decisions/20270101-05-warn-when-profile-cannot-be-read.md` and FR-416: changed Requirement "Warn before writing run files of a tagged document" (the same warning when `profile.json` exists but cannot be read or is malformed) and added its scenario "Copy when the tags cannot be read"; changed scenario "Merge before the change, as its own dispatch :: Code-review delta on an unmerged spec" (`change-check.md` states what covers a hunk); Status stays Review |
| 1.9 | 2027-01-01 | [Author] | Release-end edit: moved sections 2 to 4 of `design-current-state.md` here; removed cleanup wording from Shared names, Required data, Requirement "Read an unmerged document by the merge rules", and Traceability; renamed scenario "Keep the earlier version until sign-off :: Cleanup resumed in a new session" to "Keep the earlier version until sign-off :: Interrupted run resumed in a new session"; re-pointed the citations in Requirement "Clean the project once in release 1.21.0". That requirement and section 1 of the design reference stay while a cleanup question is open |
| 1.10 | 2027-01-01 | [Author] | Followed the release-end edit of the requirements document: removed scenario "Clean the project once in release 1.21.0 :: Cited report moved" and the FR-414 citations; dropped FR-405 and FR-412 from the refs of that requirement and their traceability rows' mention of it; the design reference header says where section 4 of the requirements now is |
| 1.11 | 2027-01-01 | [Author] | Last cleanup question answered (`decisions/20270101-08-reviewer-dispatch-cap-wording.md`): removed Requirement "Clean the project once in release 1.21.0" with its scenario "Cleanup of ten documents", its traceability row, FR-406 from the Requirement refs and from Requirement "Keep records as written", and the cleanup wording of Requirement "Ask when the current text is unclear"; moved the header and section 1 of `design-current-state.md` here |
| 1.12 | 2027-01-01 | [Author] | From `decisions/20270101-12-warn-for-history-and-done-paths.md` and FR-416: changed Requirement "Warn before writing run files of a tagged document" (also warns before text is written or moved to a path without the same tag) and added its scenarios "Removed text of a tagged document" and "Finished plan of a tagged document"; Requirement "Keep the earlier version until sign-off" accepts a recorded path only when directly in `.agent/review/` with a name starting `before-`; KL-47 states the `--body-file` path-rule gap and the kept earlier version |
| 1.13 | 2027-01-01 | [Author] | KL-47 also names the untagged history file and `done/` path; Requirement "Keep the earlier version until sign-off" states that a recorded path failing the `.agent/review/before-` test is never read, written, or removed and the user is told |
| 1.14 | 2027-01-01 | [Author] | The instruction-file term also names any other file Claude Code loads as instructions; Requirement "Warn before writing run files of a tagged document" covers run files without the tag and exactly two other paths; "Keep the earlier version until sign-off" cites FR-416; the sign-off diff print cap adds 16000 bytes; KL-47 names the copies that are not warned; the FR-416 traceability row lists all four scenarios |

## Removed text

### Keep citations true :: Instruction-file citation declined (removed 2027-01-01)

```markdown
#### Scenario: Instruction-file citation declined

- **GIVEN** a listed change to a rule file's citation
- **WHEN** the user declines it
- **THEN** the citation SHALL stay, and the rest of the change SHALL go ahead
- **AND** `/do` SHALL list the citation as unresolved at sign-off and in the final report
```

### Keep citations true :: Gate aborted in Cleanup (removed 2027-01-01)

```markdown
#### Scenario: Gate aborted in Cleanup

- **GIVEN** a run whose steps are all `completed`, and a plan move in Cleanup for which the user approved a change to a rule file's citation
- **WHEN** the OWASP for LLM gate on that file reaches its cap and the user chooses abort
- **THEN** the edit SHALL stay, and the Cleanup report SHALL list it as unreviewed
- **AND** the run SHALL end `Partial`
```

### design-current-state.md section 2: Moves (removed 2027-01-01)

````markdown
## 2. Moves

Each file keeps its name and its content.
Path replacement skips this section, whose From column holds the old paths.

| From | To |
|---|---|
| Each plan directly in `docs/task-plans/` whose steps are all confirmed built | `docs/task-plans/done/` |
| `docs/rca/rca-review-gate-fix-loop.md`, `docs/rca/rca-review-gate-spec-misses-20261231.md` | `docs/records/` |
| `docs/research/research-eval-benchmarks-coding-spec-20261124.md`, `docs/research/research-cc-skills-token-opt-20261118.md`, `docs/research/audit-hooks-frontmatter-20261119.md` | `docs/records/` |
| `docs/model-routing-review-20261214.md` | `docs/records/` |
| `plugins/assist-plugin/docs/history/PLAN_SCAFFOLDING.md` | `docs/records/` |
| `.implementation-summary.md` | `docs/records/` |

`docs/evals/benchmark-data-authoring-plan-20261209.md` and `docs/pi-port/porting-plan.md` describe work still ahead, so they stay as current documents.
````

### design-current-state.md section 3: Files that change (removed 2027-01-01)

````markdown
## 3. Files that change

| File | What it then says |
|---|---|
| `skills/spec-from-requirements/references/delta-format.md` | In-place delta, identifiers, rules M1 to M8 and the placement table, history file format |
| `skills/spec-from-requirements/SKILL.md` | `delta` rewrites in place; a direct `delta` or `create` on an unmerged document stops and points to `/do`; the history file holds the table and removed text; Known limitations stand in one section |
| `skills/spec-from-requirements/references/json-output-format.md`, `pseudo-code-gate.md` (same folder) | No `change_log` field; approval is recorded in the metadata only |
| `skills/gather-requirements/SKILL.md` | In-place edits; a direct run that would edit an unmerged document stops and points to `/do`; the history file holds the table and removed text |
| `skills/spec-from-requirements/metadata.json`, `skills/do/references/agent-registry.md` | Name the in-place delta |
| `skills/gather-requirements/references/document-workflow.md`, `brd-template.md`, `urd-template.md`, `fr-nfr-template.md` (same folder) | The same; id numbering reads history files too |
| `skills/gather-requirements/references/review.md` | The id check takes the removed ids from the `## Removed text` headings of the history files |
| `skills/gather-requirements/references/quality-checklist.md` | The id check asks that no removed id is reused, and a gap in the numbering is not a finding |
| `skills/spec-from-requirements/references/templates/api-endpoint.md`, `functionality.md`, `general.md` (same folder) | The Revision history table lives in `revision-history/<document file name>` beside the spec |
| `skills/task-plan/SKILL.md`, `skills/task-plan/references/validation-rules.md` | The delta form works from the changed identifiers the prompt names, checks those requirement blocks at body level, and edits only the steps they touch |
| `skills/do/references/current-state.md` | New: the `/do` mechanics of spec-current-state.md and spec-current-state-checks.md |
| `skills/do/SKILL.md` | Decompose plans citation changes in instruction files, code, and tests as `developer` and `developer-tester` steps; DocSignOff shows the diff, and puts no Recommended mark on "Approve documents" while a loss check lists a missing item or did not run; Display lists every citation `/do` replaced or removed, each citation no step covered as a follow-up request, and, after Cancel or a failed step, each kept earlier version with its path; Cleanup moves finished plans, and its report after the Display reply shows the moves and, instead of Display, the citations changed in Cleanup and the follow-up requests for those it found and left; Constraints name the move, `/do`'s citation replacements and their history rows, and the deletion of an empty design reference; report steps write to `docs/records/`; the Spec step's Writes include `<root>/<submodule>/specs/revision-history/*.md` |
| `skills/do/references/dispatch.md`, `review-protocol.md` (same folder) | `<superseded-text>` for unmerged documents only, the confirming review included, with the current version and label map; the delta chain merges first and leaves other capabilities' documents alone but for citation-only replacements; a `developer` step gets the instruction-file and code citations to re-point, and a `developer-tester` step those in tests, after the sign-off in the delta chain; reviewers, the confirming review included, get the loss lines, earlier-version paths, and history files; Known limitations rows and scenario citations as Requirement: Read an unmerged document by the merge rules states |
| `skills/do/references/pr-review-flow.md`, `skills/pr-review/SKILL.md`, `skills/pr-review/references/review-workflow.md` | A PR review run, a direct `/pr-review` run included, does the unmerged test itself and puts the `<superseded-text>` field in its prompts |
| `skills/do/references/fix-phase-rules.md`, `change-check.md`, `plan-format.md`, `search-fallback.md` (same folder) | Edits are in place; the merge dispatch has no hunk check; the plan file records earlier versions and a moved plan's path; the unmerged test has a shell form |
| `skills/do/references/decision-records.md`, `read-each-result.md` (same folder) | Every answer to a merge's or a build's question about an unmerged document is recorded as a decision, architectural or not |
| `skills/do/references/model-routing.md` | Current defaults only |
| `skills/debug/references/analyze.md`, `agents/researcher.md` | Saved reports go to `docs/records/` |
| `agents/solutions-architect.md` | In-place delta mode |
| `rules/feature-scoped-review.md`, `rules/assist-plugin-rule.md` | The stale-text rule; a new "Current state and records" section that states the policy |
| `agents/reviewer.md`, `code-reviewer.md`, `qa.md`, `review-defect-depth.md`, `review-test-integrity.md`, `review-architecture-safety.md`, `document-reviewer.md` (same folder) | The synced copy of `rules/feature-scoped-review.md` |
| `rules/code-review-checklist.md`, `rules/document-checklist-requirements.md`, `rules/document-checklist-spec.md`, `rules/document-checklist-task-plan.md`, `rules/document-checklist-signals.md` | The source line (`decisions/20270101-01-checklist-source-lines-drop-change-log-citation.md`) names Requirements 34 to 36 of `specs/spec-reviewer-machinery.md`, with no Change Log |
| `scripts/check-merge-loss.js`, `scripts/check-change-markers.js` | New scripts, as spec-current-state-checks.md states |
| `scripts/check-requirements-consistency.js`, `scripts/lib/requirements-markdown.js` | Removed ids are accepted in history files; a fenced block ends by fence length |
| `tests/scripts/check-merge-loss.test.js`, `tests/scripts/check-change-markers.test.js` | New black-box tests, hostile fixtures, lettered requirement numbers, and id ranges included |
| `tests/scripts/check-requirements-consistency.test.js`, `tests/scripts/render-requirements.test.js` | The first, removed ids in history files; the second, a fenced block ends by fence length |
| `tests/skills/contracts.test.js`, `contracts-docsignoff-known-limitations.test.js`, `contracts-scoped-review.test.js`, `contracts-skills-1-12-0.test.js`, `contracts-spec-check-prompts.test.js` (same folder), and `tests/docs/self-hosted-layout.test.js` | Expect the in-place text; the layout test accepts plans in `done/` |
| `docs/SPECIFICATION.md`, `docs/ARCHITECTURE.md`, `docs/TOKEN_OPTIMIZATION.md`, `Claude.md`, and the root `CLAUDE.md`, `README.md`, `MARKETPLACE.md` | The two scripts, the record folders, and the in-place rule |
| `plugins/assist-plugin/.claude-plugin/plugin.json` and the other version files that the root `CLAUDE.md` lists, and `CHANGELOG.md` | 1.21.0 |

No hook and no hook registration changes, and the agent and skill counts stay the same.
````

### design-current-state.md section 4: Spec requirements that change (removed 2027-01-01)

````markdown
## 4. Spec requirements that change

The cleanup editor of each spec rewrites these in place to agree with spec-current-state.md; the spec's other statements follow the merge rules.
These rows and those of section 4 of `docs/requirements/FR-NFR-small-pieces.md` are approved changes: each reviewer of a file they name is given its rows.

| Spec | Requirement | Changes to |
|---|---|---|
| spec-skills-requirements-specs.md | Delta change log without rewrite | In-place delta, renamed to "Delta rewrites in place" |
| spec-skills-requirements-specs.md | Revision history lives in a separate history file | Also holds removed text; no Change Log exception |
| spec-skills-requirements-specs.md | Stable requirement IDs and upward trace; Requirements documents from gathered input; Classify-first spec creation | Numbering reads history files; no change-log wording |
| spec-skills-requirements-specs.md | Known limitations section where FR-343 requires one; Templates gain the Known limitations section (both merged from section 5 of design-scoped-review.md) | One section with one table per spec; no Change Log form and no entry table |
| spec-orchestration-review-gates.md | Requirements 2, 19, 20, 39, 43 | `<superseded-text>` for unmerged documents only; Known limitations rows and scenario citations as spec-current-state.md, Requirement: Read an unmerged document by the merge rules, states |
| spec-orchestration-dispatch.md | Requirements 19, 20, 21, 26 | The `<superseded-text>` field only for unmerged documents, a PR review run's prompts included; merge dispatch without a hunk check; in-place delta chain, where a citation-only replacement that `/do` makes in another capability's document is no step, and the `developer` and `developer-tester` steps after the sign-off carry the citations in instruction files, code, and tests |
| spec-orchestration-dispatch.md | Requirement 6 | An answer to a merge's or a build's question about an unmerged document is recorded as a decision, architectural or not |
| spec-orchestration-plan-approval.md | Requirements 7, 9; RULE-004; the "Architectural answers" output row | The same recording rule as dispatch Requirement 6 |
| spec-orchestration-chain-signoff.md | Requirement 11 | The same recording rule, for an Edit documents answer that settles such a question |
| spec-orchestration.md | The `DECISIONS.md` data row | The log also holds the answers that this recording rule covers |
| spec-orchestration-dispatch.md | Requirement 11 | Display also lists, between the out-of-scope requests and the remaining steps, every citation `/do` replaced or removed and, after Cancel or a failed step, each kept earlier version with its path; a citation in an instruction file, code, or a test that no step covered joins the out-of-scope requests; a change made or a citation found in Cleanup shows in the cleanup report instead |
| spec-orchestration-dispatch.md | Requirement 12 | The cleanup report also shows each finished-plan move, the citations changed for it, the follow-up requests for those left unchanged, and each plan that stayed, and prints when there is one of these |
| spec-skills-pr-review.md | Reviewer set, scope, and drafting in a direct run | The direct run does the unmerged test itself and sends the `<superseded-text>` field |
| spec-orchestration-spec-first.md | Requirements 17, 18, 19 | In-place spec and task-plan deltas; the Spec step's Writes include the submodule history folder |
| spec-orchestration-chain-signoff.md | Requirements 9, 15; RULE-005 | Diff at sign-off; no Recommended mark while a loss check lists a missing item or did not run, and the GIVEN of each Requirement 9 scenario that marks approval Recommended ("Clean chain", "Clean sign-off with unchanged entries", and "First sign-off with no entries") adds "every loss check ran and none lists a missing item"; Known limitations rows as spec-current-state.md, Requirement: Read an unmerged document by the merge rules, states |
| spec-reviewer-machinery.md | Requirements 26, 27, 39 | Stale-text scope rule; the field in a confirming review only when a document is unmerged |
| spec-skills-plan-test.md | Task-plan delta form; New and touched task-plan text is one item per line | The first works from the changed identifiers; the second has no change-log wording |
| spec-requirements-consistency-check.md | The consistency check compares a requirements set per ID | Removed ids are accepted in history files |
| spec-skills-untrusted-input.md | Untrusted-input rule in spec-from-requirements | No delta overlay wording |
| spec-orchestration.md | Plan and decision records flow only through /do; Request flow from Ingest to one terminal state | The plan move in Cleanup; the move and `/do`'s citation replacements as write exceptions |
| spec-skills-manifests-docs.md | Self-hosted requirements, specs, and plans | Finished plans and reports in their folders |
| spec-skills-ask-debug.md | Analyze is read-only | A saved report goes to `docs/records/` |
````

### Cleanup wording of spec-current-state.md (removed 2027-01-01)

````markdown
This file holds the one-time work behind spec-current-state.md: the cleanup order, the moves, the files that change, and the spec requirements that change.
| `skills/do/references/current-state.md` (new) |
| Merge and cleanup prompts, and the `<superseded-text>` field |
- Only the cleanup, or a `delta` or `create` that edits the document under `/do`, merges it.
#### Scenario: Cleanup resumed in a new session

- **GIVEN** a cleanup interrupted
beyond the approved rows of section 4 of the requirements and of the design reference,
- The order of work, moves, and changed files and requirements are in [design-current-state.md](design-current-state.md).
Keep citations true; design-current-state.md, section 3 |
| Resumed-cleanup and code-review delta sign-off scenarios |
````

### Clean the project once in release 1.21.0 :: Cited report moved (removed 2027-01-01)

````markdown
#### Scenario: Cited report moved

- **GIVEN** a root-cause analysis in `docs/rca/` that a current spec cites
- **WHEN** the moves run
- **THEN** its content SHALL be unchanged in `docs/records/`, and the spec SHALL cite the new path
````

### Requirement: Clean the project once in release 1.21.0 (removed 2027-01-01)

````markdown
### Requirement: Clean the project once in release 1.21.0

One-time: `/do` SHALL clean every current document once, with no change of document status and no change of behavior beyond the approved requirement changes recorded under `## Removed text` in the history files of the requirements document and of this spec, and SHALL ask for one sign-off from the diffs at the end.

**Requirement refs:** FR-406, NFR-055

- `/do` gives each editor and each reviewer at most two Markdown documents; a document's history file and design reference come with it uncounted.
- A cleanup merge sets no `Review` Status.
- The order of work is in [design-current-state.md](design-current-state.md), section 1.

#### Scenario: Cleanup of ten documents

- **GIVEN** ten Markdown documents to clean
- **WHEN** `/do` splits the work
- **THEN** at least five editors and five reviewers SHALL start
````

### Cleanup wording of spec-current-state.md, last question answered (removed 2027-01-01)

````markdown
When M6 applies, or a cleanup rewrite cannot tell which of two texts is current,
not as current truth (FR-406).
**Requirement refs** (Metadata): FR-399 to FR-410
| FR-406 | Requirement: Clean the project once in release 1.21.0 | Ten-documents scenario; marker check; sign-off |
````

### design-current-state.md header and section 1: Cleanup order (removed 2027-01-01)

````markdown
This file holds the cleanup order behind spec-current-state.md.
Sections 2 (Moves), 3 (Files that change), and 4 (Spec requirements that change) are under `## Removed text` in [revision-history/spec-current-state.md](revision-history/spec-current-state.md); section 1 means those when it names section 2 or 3.
Section 4 of the requirements document, which section 1 also names, is in [that document's history file](../docs/requirements/revision-history/FR-NFR-small-pieces.md).
Shared names, rules M1 to M8, and every lasting behavior are in the spec, the two check scripts excepted: they are in [spec-current-state-checks.md](spec-current-state-checks.md).
Order 9 of section 1 moves this file's text to the spec's history file and deletes the file; while a cleanup question is open, section 1 and spec-current-state.md, Requirement: Clean the project once in release 1.21.0, stay, and the run that closes the last question moves them.

## 1. Cleanup order

| Order | Work | Editor |
|---|---|---|
| 1 | The tooling change: the scripts and tooling text of section 3, through the code and OWASP for LLM gates, and with it the rows of section 4 of `docs/requirements/FR-NFR-small-pieces.md`, through the planning gate. `developer` also sets version 1.21.0 in the version files, so every later order reads one current version | `developer`, `developer-tester`, `requirements-gatherer` |
| 2 | Requirements documents: any other stale text; `/do` renders the JSON projection again, for the rows of order 1 too | `requirements-gatherer` |
| 3 | The six specs that `specs/design-scoped-review.md` names, in three pairs; each editor reads its spec's section there and does not edit that file | `developer` |
| 4 | `specs/design-scoped-review.md` and `specs/design-lane-reviewers.md`, one editor and one reviewer: remove the sections and table rows of the merged specs from the first; merge the second's own Change Log into its section 5 | `developer` |
| 5 | The other 34 of the 40 unmerged specs, two per editor, in file-name order | `developer` |
| 6 | Specs and design references with no Change Log, then `docs/` (records and the files that section 2 moves excepted), READMEs, root Markdown, `CLAUDE.md`, and agent, skill, and rule text, in pairs | `developer` |
| 7 | Stale comments and citations in code and tests | `developer`, `developer-tester` |
| 8 | The moves of section 2, with their citations | `/do` (the moves; citations in documents other than instruction files), `developer` (instruction files and code), `developer-tester` (tests) |
| 9 | Release-end edit, with two reviewers, one for the requirements document and one for the two specs: the requirements document takes the release-end edit that its section 4 states, traceability rows included; Requirement: Clean the project once, its traceability rows, its Requirement refs, and the other cleanup wording of spec-current-state.md, and this file's text, move to that spec's history file; the cleanup wording of spec-current-state-checks.md moves to its own history file; the two specs drop their citations of this file, and other citations are re-pointed by those that spec-current-state.md, Requirement: Keep citations true, names | `requirements-gatherer` (requirements document); `developer` (spec-current-state.md, spec-current-state-checks.md, this file) |
| 10 | The marker check on the whole project, the test suite, the list of open questions, and the sign-off | `/do`, `qa` |

- One reviewer takes each editor's pair, and at most four editors run at a time.
- Code and test files are outside the two-document limit and follow the code gates.
- Every rewrite in orders 2 to 7 also turns line citations into names, those into a report or plan that order 8 moves included: one into a Markdown document becomes the requirement identifier or heading, one into code the function, constant, or test name, one into JSON the key or registered hook name.
- Citations inside records, a moved report or plan included, stay as they are, and so do citations into records that no order moves.
- In every order, a citation in an instruction file, code, or a test changes only in a plan step of `developer` or `developer-tester`, with that step's gates, as spec-current-state.md, Requirement: Keep citations true, states. Those that the merges of orders 3 to 5 leave are changed in orders 6 and 7.
- The loss check runs for each unmerged document; for the others the reviewer compares the two versions.
- The advisory document-budget flags cause no split during the cleanup.
- `rules/severity-policy.md`, `rules/severity-catalog.yaml`, and `rules/llm-security-checklist.md` are not rewritten: a change to the policy or catalog raises the policy version and needs its own approval, and the policy cites lines of the checklist. Stale meaning found in them is put to the user as a cleanup question (FR-407).
- The source line of the five checklist rule files changes only its Change Log citation. The sign-off of the spec approves that edit, and `/do` records it as a decision file before the edit (FR-315).
- A question still open at sign-off leaves its document or passage as it was, and `/do` lists it; its cleanup runs when the answer comes.
````
