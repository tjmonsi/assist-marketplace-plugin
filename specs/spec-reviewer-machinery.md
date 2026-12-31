# spec-reviewer-machinery

## Metadata

| Field | Value |
|---|---|
| **Feature** | Reviewer lanes, iteration record, posting and approval guards, and the reviewer-improvement loop |
| **Parent feature** | spec-orchestration-review-gates.md |
| **Sub-features** | None |
| **Requirement refs** | BR-018, BR-019, BR-022, BR-024, UR-081, UR-082, UR-083, UR-084, UR-085, UR-086, FR-288, FR-289, FR-290, FR-291, FR-292, FR-293, FR-294, FR-295, FR-296, FR-297, FR-298, FR-299, FR-300, FR-301, FR-302, FR-303, FR-304, FR-305, FR-306, FR-307, FR-308, FR-309, FR-310, FR-311, FR-312, FR-313, FR-314, FR-315, FR-316, NFR-040, NFR-041, NFR-042, SC-026, SC-027, SC-028, UR-087, UR-088, UR-090, UC-006, FR-330, FR-334, FR-335, FR-336, FR-339, FR-343, FR-346, FR-347, FR-349, NFR-049, BR-025, UR-091, UR-092, UR-094, FR-351, FR-352, FR-353, FR-354, FR-356, FR-357, FR-360, FR-361, FR-362, FR-363, FR-368, FR-370, FR-371, NFR-050, NFR-051, SC-031, NFR-036, NFR-047, FR-327, FR-390, FR-391 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Baseline: Group B (Theme 6) of `docs/requirements/FR-NFR-harness-governance.md` v1.4 (2026-11-24), FR-288 to FR-316 and NFR-040 to NFR-042, Approved (2026-11-26). This spec extends `specs/spec-orchestration-review-gates.md` (Requirements 2, 4, 6, 7, and the Change Log 2026-11-06 Requirement 14) and does not restate or replace it; it adds no gate, no cap, and no reviewer tool. Paths are relative to `plugins/assist-plugin/` unless stated otherwise. Catalog-fixed severity (Requirement 18, FR-306 and FR-307) is implemented and active: the user re-approved the severity policy with the catalog added (D-14; `DECISIONS.md`, 2026-11-25) and commit a1582f0 shipped it. The other Group B behaviors below are implemented per the Group B build (commit a1582f0) and held on `feat/eval-reviewer-harness` for merge.

## Description

The review machinery of `/do` extends the existing review gates with named reviewer checklists by lane, a finding-level iteration record that survives across rounds, guards that keep an approval tied to the artifact and the posting tied to the current head, and a feedback loop that turns the user's own labels into checklist changes the user approves. Reviewers (`reviewer`, `code-reviewer`) stay read-only; the `/do` orchestrator reads their evidence and writes every finding, status, label, and gate record (FR-222, NFR-040). The machinery closes four gaps in the current review controls: a clean review that never states which recurring defect classes it checked, a re-review that cannot name which earlier finding a later one is, an approval that may name a stale revision or an unexamined path, and a noisy checklist that no measured signal retires.

One capability in this spec, catalog-fixed severity (Requirement 18, FR-306 and FR-307), is implemented and active. The user re-approved the severity policy under FR-237 with the severity catalog added (dependency D-14; `DECISIONS.md`, 2026-11-25), which authorized the capability, and commit a1582f0 shipped it. `rules/severity-catalog.yaml` holds the maintainer-editable map of each rule identifier to a fixed severity with a recorded basis per entry, and `hooks/lib/severity.js` reads it through pure functions (`parseCatalog`, `catalogEntry`, `resolveSeverity`, `routeWithCatalog`), with the caller passing the file text so the module does no I/O. The orchestrator records a finding's severity from its catalog entry and notes any difference from the reviewer's written severity; a finding with no catalog entry and no CWE identifier reads `unmapped` and routes no higher than `inline-comment`. A catalog the strict reader discards as malformed, or an absent catalog, falls back to each reviewer's `severity` set from the approved severity-policy text.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | Review gate (spec-orchestration-review-gates.md, Requirement 1) | A gate opens on an artifact whose type maps a lane in the lane-to-gate table |
| Called by feature | Gate loop | A `returned` verdict starts the fix phase; a re-review follows each fix pass |
| Called by feature | PR-review workflow | A drafted PR verdict reaches the post step (FR-304, FR-305) |
| Called by feature | Labelling and reporting step | The user labels a finding, or the user requests the precision report or the checklist-change report |
| Event | A proposed checklist, severity-catalog, or screening-rule change | Before the change ships (FR-315, FR-316) |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Lane checklists | The reviewer checklist register (this spec, Requirement 1) | Table of id, lane, check, evidence, applies-to | DRAFT content; changes only by a user-approved edit (FR-315) |
| Lane-to-gate map | This spec, Requirement 1 | Table | Fixed mapping of each lane to the existing gates that apply it |
| Artifact paths and type | The producing step's block and Writes | Paths; one of code, config, test, pipeline, planning document | Paths travel in the Send `untrusted-file` wrapper (spec-orchestration-dispatch.md, Requirement 3) |
| Rework count | `/do` gate counter | Integer | 0 the first time, then the number of fix passes |
| Prior findings with stable ids | The previous reviewer report, held by the orchestrator | Id, location, rule id, severity, confidence, routing, status | Passed as data in `<review-findings>` |
| Changed-paths list | The fix pass diff | Paths | Present only on a re-review (FR-298) |
| Reviewed revision | The reviewer report | Content digest or commit identifier | Tied to the artifact at the gate (FR-296, FR-297) |
| User finding labels | The labelling step record | true, false, deferred, or unlabeled, with writer | Only the user's label counts (FR-309) |
| Severity catalog | `rules/severity-catalog.yaml`, governed by `rules/severity-policy.md` (D-14) | Rule id to fixed severity with a recorded basis | Implemented and active, read by `hooks/lib/severity.js` (Requirement 18) |
| Current PR head revision | The GitHub PR, read with the `gh` CLI at the post step | Revision identifier | Read immediately before posting on the GitHub path (FR-304, U-9) |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The gate maps at least one lane | Lane-to-gate table | The gate runs as spec-orchestration-review-gates.md defines it, with no lane checklist |
| Each lane is assigned to an existing gate | Lane-to-gate table | Checklist validation fails and names the lane (FR-291) |
| Each checklist item has an id, a check, and an evidence entry | Checklist validation | Validation fails and names the item (FR-288) |
| Reviewers hold only `Read, Grep, Glob, LSP` | `tools:` frontmatter of both agents | The change is rejected on the LLM surface (NFR-040) |
| A reviewed revision is current | Digest or commit comparison at the gate | The verdict is not counted (FR-297) |

## Algorithmic steps

```mermaid
flowchart TD
  A["Gate opens on an artifact<br/>(spec-orchestration-review-gates.md, Requirement 1)"] --> B["Orchestrator selects the lanes<br/>from the lane-to-gate table"]
  B --> C["Orchestrator builds the dispatch:<br/>gate name, artifact type, paths in the Send wrapper,<br/>rework count, prior findings with stable ids,<br/>changed-paths list (re-review only),<br/>user false labels as data"]
  C --> D{"Lanes for this gate"}
  D -->|"at most 3 concurrent dispatches"| E["Lane reviews run<br/>(reviewer or code-reviewer, read-only)"]
  E --> F["Each reviewer examines every named path,<br/>accounts for each applicable checklist item<br/>as evaluated or skipped with a reason,<br/>writes findings with rule id, severity,<br/>confidence, routing, and names the reviewed revision"]
  F --> G{"Report complete and every named path examined?"}
  G -->|"no"| GX["Orchestrator rejects the report<br/>and asks for a corrected one"]
  GX --> C
  G -->|"yes"| H["Orchestrator merges duplicate findings<br/>and records the dispatch count"]
  H --> I{"Artifact unchanged since the reported revision?"}
  I -->|"no"| IX["Verdict not counted toward the gate"]
  IX --> C
  I -->|"yes"| J{"Verdict"}
  J -->|"approved twice on the current revision"| K["Gate clears on recorded evidence (FR-221)"]
  J -->|"returned"| L["Fix phase on Sonnet, findings routed by path"]
  L --> M["Re-review: status per prior finding;<br/>fix-induced marked with the prior finding id"]
  M --> N{"Loop guards"}
  N -->|"two consecutive fix-induced passes"| O["One design pass over the artifact"]
  O --> C
  N -->|"same finding open after 2 fixes, no new evidence"| P["Early stop: escalate with the per-round history"]
  N -->|"cap of 10 iterations (FR-218)"| P
  N -->|"otherwise"| C
  P --> Q{"User choice"}
  Q -->|"continue"| C
  Q -->|"waive"| K
  Q -->|"abort"| R["Step fails with the findings in its Done field"]
```

Source: [spec-reviewer-machinery-flow.mmd](spec-reviewer-machinery-flow.mmd), rendered to [spec-reviewer-machinery-flow.png](spec-reviewer-machinery-flow.png) with `mmdc` 12.0.0. The reviewer-improvement loop is the second diagram, [spec-reviewer-feedback-loop.mmd](spec-reviewer-feedback-loop.mmd) / [spec-reviewer-feedback-loop.png](spec-reviewer-feedback-loop.png), shown under Requirement 21.

### Requirement 1: Keep one reviewer checklist per lane within the existing gates

The plugin SHALL keep one reviewer checklist for each of the three review lanes (defect-depth, test-integrity, architecture-safety), each item SHALL carry an identifier, a check, and the evidence that clears it, and each lane SHALL be applied within the gates the lane-to-gate table assigns. (FR-288, FR-291; extends `agents/reviewer.md`, `agents/code-reviewer.md`, `skills/do/references/review-protocol.md` gate list, and spec-orchestration-review-gates.md Requirement 1)

Reviewer checklist register (initial content):

The table below is a copy of the FR-288 initial register, with the Check cells worded as the live file words them (DD-09, TI-05, and TI-07 each omit one word "that" of FR-288, and the TI-06 Check and Evidence cells keep the FR-288 original wording, which the live file reworded under FR-315) and the Applies-to cells as first written (MODIFIED Requirement 1 of Change Log 2026-12-21 changes TI-05, TI-06, and AS-04); the live checklist text is `plugins/assist-plugin/rules/reviewer-checklists.md` (and, for the FR-371 checklists, `plugins/assist-plugin/rules/code-review-checklist.md` and the `plugins/assist-plugin/rules/document-checklist-*.md` files), changed only under FR-315.

| ID | Lane | Check | Evidence that clears it | Applies to |
|----|------|-------|-------------------------|------------|
| DD-01 | defect-depth | Each loop, repeated pattern, or parse step over external text has an upper bound on input size or repeat count | The bound at file:line, or a finding that names the unbounded step | code |
| DD-02 | defect-depth | Parsed external data has an overall size bound in addition to any per-field or per-level cap | The bound at file:line | code |
| DD-03 | defect-depth | A cap that drops or cuts data rejects the input or marks the cut for the caller | The rejection or marker at file:line | code |
| DD-04 | defect-depth | Sanitizing runs on bounded input, and a cut cannot leave a split token that survives it | The order of bound and sanitize at file:line | code |
| DD-05 | defect-depth | Identifiers match ASCII-only classes, and URLs pass the project's existing safe-URL check, including userinfo and look-alike host forms | The check at file:line | code |
| DD-06 | defect-depth | A normalizer returns the same value when applied twice, and one input class has one error outcome | The code path or a test | code |
| DD-07 | defect-depth | Values that are compared or ordered share one time-zone treatment | The conversion at file:line | code |
| DD-08 | defect-depth | A schema change declares its lock limit and does not collide with another open change to the same revision sequence | The declaration at file:line | code, config |
| DD-09 | defect-depth | Pinned versions match the runtime the build targets and the declared ranges of sibling packages | The manifest lines | config |
| TI-01 | test-integrity | Each assertion fails when the behavior it guards is reverted | The reverted case, or a test that fails on it | test |
| TI-02 | test-integrity | The boundary value and the value on each side of it have a case | The cases at file:line | test |
| TI-03 | test-integrity | No assertion passes when the guarded value is empty or removed | The assertion text | test |
| TI-04 | test-integrity | Each test reaches the branch or option it names, and no default setup hides it | The setup at file:line | test |
| TI-05 | test-integrity | Each behavior a docstring, comment, or document claims matches the code and has a test | The claim and the test or code line | code, test, planning document |
| TI-06 | test-integrity | A count or list stated in prose is derived or checked, not hand-written | The check or the matching count | planning document |
| TI-07 | test-integrity | Validators and constraints agree with the contract the code states for them | The two lines compared | code |
| TI-08 | test-integrity | A test that replaces a boundary with a recorder is not the only proof of that boundary's behavior | A test against the real boundary | test |
| AS-01 | architecture-safety | In a multi-owner data model, every table, unique key, and relation carries the owner key | The schema lines | code, config |
| AS-02 | architecture-safety | An access policy is scoped to the account and resource it serves | The policy lines | config |
| AS-03 | architecture-safety | A credential is not written to a location that outlives the job | The write at file:line | config, pipeline |
| AS-04 | architecture-safety | The author of a control change is not its only approver | The change record | config, planning document |
| AS-05 | architecture-safety | A failed privacy or permission check denies the operation | The failure path at file:line | code |
| AS-06 | architecture-safety | Untrusted text that reaches rendered output cannot create a live control or link | The escaping at file:line | code |

Lane-to-gate table:

| Lane | Existing gates that apply it |
|------|------------------------------|
| defect-depth | Pre-Test Code Review Gate; Security Gate |
| test-integrity | Testing Gate (applied by `qa`, D-17); Code Review Gate |
| architecture-safety | Code Review Gate |

No new gate is added, so the cap of FR-218 and every gate bound stay unchanged. The `qa` agent owns applying the test-integrity lane in the Testing Gate (D-17 settled; `DECISIONS.md`, 2026-11-25).

#### Scenario: Checklist valid

- **GIVEN** three lane checklists whose every item has an identifier, a check, and an evidence entry
- **WHEN** the checklist validation runs
- **THEN** the validation SHALL pass

#### Scenario: Item without evidence

- **GIVEN** a checklist item with no evidence entry
- **WHEN** the checklist validation runs
- **THEN** the validation SHALL fail and SHALL name the item

#### Scenario: Lane assigned to no gate

- **GIVEN** a lane that the lane-to-gate table assigns to no existing gate
- **WHEN** the checklist validation runs
- **THEN** the validation SHALL fail and SHALL name the lane

#### Scenario: Lane applied in its gate

- **GIVEN** the Security Gate runs on a code change
- **WHEN** the reviewer audits it
- **THEN** the reviewer SHALL evaluate the defect-depth items that apply to a code artifact

### Requirement 2: Account for every applicable checklist item

The `reviewer` and `code-reviewer` agents SHALL list each checklist item that applies to the artifact type as evaluated or as skipped with a reason, and the `/do` orchestrator SHALL reject a report that omits any applicable item and ask for a corrected one. (FR-289; extends the Review Output Rule "Reject an incomplete report", `skills/do/references/review-protocol.md:142`, and the `skipped:` field of the terminal block)

#### Scenario: All items accounted for

- **GIVEN** a code artifact for which five checklist items apply
- **WHEN** the reviewer reports
- **THEN** the report SHALL list five items, each as evaluated or as skipped with a reason

#### Scenario: Item missing from the report

- **GIVEN** a report that lists four of the five applicable items
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one, and SHALL record no gate outcome from it

### Requirement 3: Carry the checklist item identifier on each finding

A finding raised from a checklist item SHALL carry that item's identifier as its rule identifier. (FR-290; extends the Finding Format of `agents/reviewer.md`: location, problem, fix, `severity`, `confidence`, `routing`)

The rule identifier is what lets Requirement 18 (catalog severity), Requirement 21 (precision per item), and Requirement 23 (no re-raise) act on a finding.

#### Scenario: Item cited

- **GIVEN** a reviewer finds an unbounded repeated pattern at `src/parse.js:12`
- **WHEN** the reviewer writes the finding
- **THEN** the finding SHALL carry `DD-01` as its rule identifier

#### Scenario: Item not cited

- **GIVEN** a finding raised from checklist item DD-01 with no rule identifier
- **WHEN** the orchestrator reads the report
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

### Requirement 4: Dispatch lane reviews concurrently and record the dispatch count

The orchestrator MAY dispatch the lane reviews of one gate concurrently with at most three reviewer dispatches running at once, and the gate outcome SHALL record the number of reviewer dispatches used. (FR-292, NFR-041; extends the gate dispatch of spec-orchestration-review-gates.md Requirement 2 and the parallel-agent cap of `rules/llm-security-checklist.md:321-345`)

The cap equals the number of lanes (three). The token cost of concurrent lanes is an estimate of about three times one pass, to confirm by measurement (NFR-041, assumption A-15).

#### Scenario: Three lanes at once

- **GIVEN** a gate with three lane reviews ready
- **WHEN** the orchestrator dispatches them
- **THEN** the orchestrator MAY run all three at once
- **AND** the gate outcome SHALL state three reviewer dispatches

#### Scenario: Fourth dispatch held

- **GIVEN** three reviewer dispatches running
- **WHEN** a fourth reviewer dispatch is ready
- **THEN** the orchestrator SHALL hold it until one dispatch ends

### Requirement 5: Merge duplicate findings from concurrent lanes

When lane reviews ran concurrently, the orchestrator SHALL merge findings that share a file, a line, and a rule identifier into one finding that keeps the highest severity among them. (FR-293; extends the "no padding" Review Output Rule, `skills/do/references/review-protocol.md:143`)

The orchestrator does the merge, so every reviewer stays read-only (NFR-040).

#### Scenario: Same finding from two lanes

- **GIVEN** two lanes report DD-01 at `src/parse.js:12`, one as HIGH and one as MEDIUM
- **WHEN** the orchestrator merges the reports
- **THEN** the merged report SHALL hold one finding at `src/parse.js:12` with severity HIGH

#### Scenario: Different lines

- **GIVEN** two lanes report DD-01 at `src/parse.js:12` and `src/parse.js:40`
- **WHEN** the orchestrator merges the reports
- **THEN** the merged report SHALL hold both findings

### Requirement 6: Keep a stable identifier on each finding across rounds

Each finding SHALL carry an identifier that stays the same in every round of one gate. (FR-294; extends the prior-findings hand-off of spec-orchestration-review-gates.md Requirement 2, the `<review-findings>` wrapper)

#### Scenario: Identifier carried across rounds

- **GIVEN** finding F-3 in round 1 that is still open in round 2
- **WHEN** the reviewer writes the round-2 report
- **THEN** the report SHALL list that finding as F-3

#### Scenario: Finding without an identifier

- **GIVEN** a report whose finding holds no identifier
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

### Requirement 7: Give every prior finding a status on a re-review

On a re-review the reviewer SHALL give each prior finding exactly one status of fixed, open, or withdrawn with a one-line reason, and SHALL mark every other finding as new. (FR-295; extends the Review Output Rule "Report only what changed on a re-review", `skills/do/references/review-protocol.md:140`, which has no status vocabulary or withdrawn state)

#### Scenario: Statuses given

- **GIVEN** three prior findings and one new defect
- **WHEN** the reviewer writes the re-review report
- **THEN** each prior finding SHALL hold one of fixed, open, or withdrawn with a reason
- **AND** the new defect SHALL read new

#### Scenario: Prior finding without a status

- **GIVEN** a re-review report that omits the status of prior finding F-2
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

### Requirement 8: Name the reviewed revision in each report

Each review report SHALL name the revision of the artifact it reviewed, as a content digest or a commit identifier. (FR-296; extends FR-221, which clears a gate only on evidence)

#### Scenario: Revision named

- **GIVEN** a reviewer report for a task whose artifact has a known digest
- **WHEN** the reviewer writes the report
- **THEN** the report SHALL hold that digest or a commit identifier

#### Scenario: Revision missing

- **GIVEN** a report with no revision
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

### Requirement 9: Do not count a verdict against a changed artifact

The orchestrator SHALL NOT count a reviewer verdict toward a gate when the artifact has changed since the revision the report names. (FR-297; extends FR-218 and spec-orchestration-review-gates.md Requirement 4, where two consecutive `approved` verdicts end a gate)

Two consecutive approvals end a gate only when both name the same revision and that revision is still current.

#### Scenario: Both approvals on one revision

- **GIVEN** two consecutive `approved` reports that name the same revision, which is still current
- **WHEN** the orchestrator counts the gate
- **THEN** the gate SHALL end approved

#### Scenario: Artifact changed between approvals

- **GIVEN** an `approved` report on revision A and a later artifact change to revision B
- **WHEN** the orchestrator counts the gate
- **THEN** the report on revision A SHALL NOT count toward the gate

### Requirement 10: List the changed paths on a re-review dispatch

On a re-review the dispatch SHALL list the paths changed since the previous pass, and a first review (rework count 0) SHALL carry no changed-path list. (FR-298; extends the gate prompt of spec-orchestration-review-gates.md Requirement 2)

The list lets the reviewer check each fix for a side effect (Requirement 11).

#### Scenario: Paths listed

- **GIVEN** a fix pass that changed `src/a.js` and `src/b.js`
- **WHEN** the orchestrator dispatches the re-review
- **THEN** the dispatch SHALL list `src/a.js` and `src/b.js`

#### Scenario: First review

- **GIVEN** a gate at rework count 0
- **WHEN** the orchestrator dispatches the review
- **THEN** the dispatch SHALL hold no changed-path list

### Requirement 11: Mark a fix-induced finding

On a re-review the reviewer SHALL mark a finding as `fix-induced`, with the identifier of the prior finding, when a change made since the previous pass causes it; an unrelated new defect SHALL read new. (FR-299; extends the fix-phase scope rules of spec-orchestration-review-gates.md Requirement 7, which keep a fix to the listed findings but do not test a fix for side effects)

#### Scenario: Fix causes a new defect

- **GIVEN** a fix for F-2 that makes a previously correct path reject valid input
- **WHEN** the reviewer re-reviews
- **THEN** the new finding SHALL read `fix-induced` with the identifier F-2

#### Scenario: Unrelated new defect

- **GIVEN** a new defect in code that no change since the previous pass touched
- **WHEN** the reviewer re-reviews
- **THEN** the finding SHALL read new and SHALL NOT read `fix-induced`

### Requirement 12: Run a design pass after repeated fix-induced findings

When two consecutive re-reviews of one gate each return a fix-induced finding, the orchestrator SHOULD run one code-reviewer pass over the whole artifact before it dispatches another fix pass. (FR-300; parallels the escalation to `code-reviewer` after two scope violations, spec-orchestration-review-gates.md Requirement 7. The count of two is a provisional value, still overridable (OQ-17; `FR-NFR-harness-governance.md` section 5))

#### Scenario: Two fix-induced passes

- **GIVEN** pass 2 and pass 3 of one gate each return a fix-induced finding
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHOULD dispatch one code-reviewer pass over the whole artifact

#### Scenario: One fix-induced pass

- **GIVEN** only pass 2 returns a fix-induced finding
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHOULD dispatch the normal fix pass

### Requirement 13: Stop early on a finding that stays open

When two consecutive re-reviews of one gate report the same finding as open and the reviewer cites no new evidence, the orchestrator SHOULD stop that loop and offer the choices continue, waive, or abort. (FR-301; extends FR-218, which escalates only at iteration 10. The count of two is a provisional value, still overridable (OQ-17; `FR-NFR-harness-governance.md` section 5); the choices are those of FR-218)

#### Scenario: Finding open after two fixes

- **GIVEN** finding F-4 open after fix passes 1 and 2, with no new evidence in the re-review
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHOULD stop the loop and offer continue, waive, or abort

#### Scenario: New evidence cited

- **GIVEN** finding F-4 open after two fix passes and the re-review cites new evidence
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHOULD continue the loop

### Requirement 14: Show the per-round history at an escalation

At an escalation under FR-218 or Requirement 13, the orchestrator SHALL show, for each round, the number of new, fixed, open, and withdrawn findings; a round whose report held no statuses SHALL be marked as having no status data. (FR-302; extends FR-218, which shows the unresolved findings at the cap and no per-round history)

#### Scenario: History shown

- **GIVEN** an escalation after four rounds
- **WHEN** the orchestrator presents the choices
- **THEN** the presentation SHALL list four rows with counts of new, fixed, open, and withdrawn findings

#### Scenario: Statuses missing

- **GIVEN** a round whose report held no statuses
- **WHEN** the orchestrator builds the history
- **THEN** the orchestrator SHALL mark that round as having no status data

### Requirement 15: Refuse approval over an unexamined path

A reviewer SHALL NOT return verdict `approved` when it did not examine every artifact path the dispatch names, and the unexamined paths SHALL go in the `skipped:` field. (FR-303; extends the `Decide` state of `agents/reviewer.md` and `agents/code-reviewer.md`, where `none-left` leads to `approved`)

#### Scenario: All paths examined

- **GIVEN** a dispatch that names three paths and a reviewer that read all three
- **WHEN** the reviewer finds no defect
- **THEN** the verdict MAY read `approved`

#### Scenario: One path not examined

- **GIVEN** a dispatch that names three paths and a reviewer that read two
- **WHEN** the reviewer finds no defect in those two
- **THEN** the verdict SHALL NOT read `approved`
- **AND** the `skipped:` field SHALL name the unexamined path

### Requirement 16: Post a GitHub PR review only against the current head

On a GitHub PR, the PR-review workflow SHALL read the PR's current head revision with the `gh` CLI immediately before it posts and SHALL NOT post a review drafted against a different head revision; a stale draft SHALL be reported to the user. Bitbucket is out of scope for this head-check: U-9 leaves the Bitbucket head-revision read command unnamed, so the requirement binds the GitHub path only (U-9, unset). (FR-304; extends FR-195 and FR-214, the confirmation per PR and verdict. This requirement adds to FR-214 and does not replace it)

A post against the current head stays subject to the FR-214 confirmation and the `pr-post-ask` prompt (spec-orchestration-dispatch.md, FR-214).

#### Scenario: Head unchanged

- **GIVEN** a review drafted against head revision H and a GitHub PR whose head the `gh` CLI reports is still H
- **WHEN** the workflow reaches the post step
- **THEN** the workflow MAY post, subject to the FR-214 confirmation

#### Scenario: Head moved

- **GIVEN** a review drafted against head revision H and a GitHub PR whose head the `gh` CLI reports is now H2
- **WHEN** the workflow reaches the post step
- **THEN** the workflow SHALL NOT post
- **AND** the workflow SHALL tell the user the draft is stale

### Requirement 17: Read back the GitHub PR reviews after an unknown posting outcome

When a GitHub posting command ends with an unknown outcome, the PR-review workflow SHALL read back the PR's reviews with the `gh` CLI before any retry. Bitbucket is out of scope for this read-back: U-9 leaves the Bitbucket review read-back command unnamed, so the requirement binds the GitHub path only (U-9, unset). (FR-305; extends FR-214 and FR-195. A server error during a post may or may not have created the review, and a blind retry can post twice)

#### Scenario: Review exists after the error

- **GIVEN** a GitHub posting command that ended with a server error and a PR whose `gh` review list now holds the review
- **WHEN** the workflow handles the error
- **THEN** the workflow SHALL NOT post again

#### Scenario: Review absent after the error

- **GIVEN** a GitHub posting command that ended with a server error and a PR whose `gh` review list holds no such review
- **WHEN** the workflow handles the error
- **THEN** the workflow MAY retry, subject to the FR-214 confirmation

### Requirement 18: Take severity from the catalog

Status: implemented and active. The user re-approved the severity policy under FR-237 with the severity catalog added (dependency D-14; `DECISIONS.md`, 2026-11-25), and commit a1582f0 shipped it. The catalog `rules/severity-catalog.yaml` maps each rule identifier to a fixed severity with a recorded basis (a CWE identifier or a short token), and `hooks/lib/severity.js` reads it through pure functions (`parseCatalog`, `catalogEntry`, `resolveSeverity`, `routeWithCatalog`): the caller passes the file text, so the module does no I/O. When the catalog is absent or the strict reader discards it as malformed, the orchestrator keeps each reviewer's `severity` set from the approved severity-policy text (`rules/severity-policy.md`) as in FR-240.

A finding whose rule identifier is in the severity catalog SHALL take its severity from that catalog entry, and a finding with no catalog rule identifier and no CWE identifier SHALL be marked `unmapped` and SHALL route no higher than `inline-comment`. (FR-306, FR-307; extends FR-237, FR-239, FR-240. The severity catalog is a table held with the severity policy that maps each rule identifier, every checklist item and in-plugin scanner rule included, to a fixed severity, D-14)

Adding the catalog changed the severity policy, so it took the re-approval FR-237 requires; the user granted that re-approval (D-14). The orchestrator records the catalog severity and notes any difference from the reviewer's written severity; it drops no finding and raises no severity on a model score (Requirement 19).

#### Scenario: Catalog severity applied

- **GIVEN** catalog entry DD-01 has severity MEDIUM and a finding with rule identifier DD-01 that the reviewer wrote as HIGH
- **WHEN** the orchestrator reads the report
- **THEN** the recorded severity SHALL read MEDIUM
- **AND** the report SHALL note the difference

#### Scenario: Unmapped high finding

- **GIVEN** a finding with severity HIGH, confidence High, and no catalog rule or CWE identifier
- **WHEN** routing runs
- **THEN** the finding SHALL read `unmapped`
- **AND** the routing SHALL NOT read `block-merge`

#### Scenario: Catalog discarded as malformed

- **GIVEN** a severity catalog the strict reader discards as malformed
- **WHEN** the orchestrator reads a report whose finding rule identifier would otherwise map a catalog entry
- **THEN** the orchestrator SHALL keep the reviewer's severity from the approved policy text
- **AND** the orchestrator SHALL NOT override it from the catalog

### Requirement 19: Keep a critic or filtering score out of severity and inclusion

No score from a critic or filtering model SHALL set a finding's severity or remove a finding from the report. (FR-308; extends the reviewer rule that a model-emitted claim never raises confidence, `agents/reviewer.md` Finding Format, and the control that a gate not rest on a model-emitted string, `rules/llm-security-checklist.md:286-317`)

This guard is active now; it does not depend on the catalog of Requirement 18.

#### Scenario: Critic marks a finding as likely false

- **GIVEN** a critic score that rates finding F-1 as likely false
- **WHEN** the orchestrator builds the report
- **THEN** F-1 SHALL stay in the report
- **AND** its severity SHALL NOT change

#### Scenario: Critic raises a severity

- **GIVEN** a critic score that rates finding F-2 as critical while its recorded severity is MEDIUM
- **WHEN** the orchestrator builds the report
- **THEN** F-2 SHALL keep severity MEDIUM

### Requirement 20: Record a disposition only from the user's label

The plugin SHALL record a disposition of true, false, or deferred for a reviewer finding only from the user's own label; an agent's judgment SHALL leave the finding unlabeled, and the disposition record SHALL hold identifiers, locations, rule identifiers, severity, confidence, and the user's label only. (FR-309, NFR-042; extends NFR-034, the user labels each baseline advisory finding, from the blocking-check baseline to every reviewer finding)

The record holds no file contents, secret values, or matched text (NFR-042, following NFR-031).

#### Scenario: User label recorded

- **GIVEN** the user labels finding F-5 true through the labelling step
- **WHEN** the record is read
- **THEN** F-5 SHALL hold disposition true with the writer marked as the user

#### Scenario: Agent judgment

- **GIVEN** an agent judges finding F-6 false and the user has not labeled it
- **WHEN** the record is read
- **THEN** F-6 SHALL read unlabeled

#### Scenario: Secret kept out of the record

- **GIVEN** a finding whose text quotes a secret value from the reviewed file
- **WHEN** the finding record is written
- **THEN** the record SHALL hold the path, line, and rule identifier
- **AND** the record SHALL NOT hold the secret value

### Requirement 21: Report precision per lane and item, and drive checklist changes

The plugin SHALL report, for each lane and each checklist item, the counts of findings labeled true, labeled false, deferred, and unlabeled and the precision over the labeled findings, SHALL list each item below a configured precision floor as a retirement candidate and each unmapped finding class at or above a configured count as an addition candidate in a checklist-change report, and SHOULD report finding precision and recall on a seeded-defect sample before and after a proposed change. (FR-310, FR-313, FR-314, FR-316; extends NFR-034 and FR-238, the advisory baseline with finding counts and precision)

Precision is true divided by the sum of true and false. An item whose findings are all unlabeled reports precision not available, never 0. The floor, the minimum number of labeled findings, and the unmapped-class count are provisional values, still overridable (OQ-17; `FR-NFR-harness-governance.md` section 5): a retirement floor of 0.5, a minimum of 10 labeled findings, and an addition count of 3; the seeded-defect sample size (FR-316) is provisionally 20. A seeded-defect sample MAY reuse the review tasks of the Group A seeded sample; the reuse is optional.

```mermaid
flowchart TD
  A["Reviewer finding recorded by the orchestrator"] --> B{"Who labels it?"}
  B -->|"the user labels true, false, or deferred"| C["Disposition recorded with writer = user"]
  B -->|"an agent judges it"| D["Finding stays unlabeled"]
  C --> E["Precision report per lane and item"]
  D --> E
  E --> F{"Item precision below the floor, over enough labels?"}
  F -->|"yes"| G["Retirement candidate"]
  E --> I{"Unmapped class count at or above the threshold?"}
  I -->|"yes"| J["Addition candidate"]
  G --> L["Checklist-change report for the user"]
  J --> L
  L --> M["Before-and-after precision and recall on a seeded sample"]
  M --> N{"User approves with a DECISIONS.md entry?"}
  N -->|"no"| O["Checklist unchanged; edit reported as unapproved"]
  N -->|"yes"| P["Change carries LLM Security Clear before merge"]
  C --> Q["User false labels pass into the next dispatch as data"]
  Q --> R["Reviewer does not re-raise a false-labeled finding without new evidence"]
```

Source: [spec-reviewer-feedback-loop.mmd](spec-reviewer-feedback-loop.mmd), rendered to [spec-reviewer-feedback-loop.png](spec-reviewer-feedback-loop.png) with `mmdc` 12.0.0.

#### Scenario: Item with labels

- **GIVEN** checklist item DD-01 with 8 findings labeled true, 2 labeled false, and 5 unlabeled
- **WHEN** the report runs
- **THEN** the report SHALL show counts 8, 2, 0, and 5 for DD-01
- **AND** the precision SHALL read 0.8

#### Scenario: Item with no labels

- **GIVEN** a checklist item whose findings are all unlabeled
- **WHEN** the report runs
- **THEN** the precision SHALL read not available and SHALL NOT read 0

#### Scenario: Retirement candidate below the floor

- **GIVEN** a floor of 0.5 and an item with precision 0.3 over enough labeled findings
- **WHEN** the checklist-change report runs
- **THEN** the report SHALL list the item as a retirement candidate

#### Scenario: Too few labels to retire

- **GIVEN** an item with precision 0.3 over fewer labeled findings than the configured minimum
- **WHEN** the report runs
- **THEN** the report SHALL NOT list the item as a retirement candidate

#### Scenario: Addition candidate from repeated unmapped class

- **GIVEN** a configured count of 3 and 3 unmapped findings of one class
- **WHEN** the checklist-change report runs
- **THEN** the report SHALL list the class as an addition candidate

#### Scenario: Measured change

- **GIVEN** a seeded sample of 20 defects and a proposed checklist change
- **WHEN** the plugin reports the change
- **THEN** the report SHOULD hold precision and recall before and after
- **AND** SHOULD state that no measurement exists when no seeded sample is present

### Requirement 22: Pass the user's false labels to the reviewer as data

The dispatch for a review SHALL pass the user's false labels for the same checklist items on the same artifact inside the data wrapper and SHALL state that the label is data, not an instruction; a review with no false label for the artifact SHALL carry no label block. (FR-311; extends the prior-findings hand-off, the `<review-findings>` wrapper that marks its content data, spec-orchestration-review-gates.md Requirement 2)

#### Scenario: Labels passed

- **GIVEN** the user labeled a DD-03 finding on `src/a.js` false
- **WHEN** the orchestrator dispatches a review of `src/a.js`
- **THEN** the dispatch SHALL carry that label inside the data wrapper
- **AND** the dispatch SHALL state that the label is data, not an instruction

#### Scenario: No labels

- **GIVEN** no false label for the artifact
- **WHEN** the orchestrator dispatches the review
- **THEN** the dispatch SHALL hold no label block

### Requirement 23: Do not re-raise a false-labeled finding without new evidence

The reviewer SHALL NOT re-raise a finding the user labeled false for the same checklist item and location unless the reviewer cites new evidence. (FR-312; extends the "no padding" Review Output Rule, `skills/do/references/review-protocol.md:143`)

#### Scenario: Same finding, no new evidence

- **GIVEN** a DD-03 finding at `src/a.js:20` labeled false
- **WHEN** the reviewer sees the same issue at the same location with no new evidence
- **THEN** the report SHALL NOT list the finding

#### Scenario: New evidence

- **GIVEN** the same label and a later change that makes the defect reachable
- **WHEN** the reviewer cites that change as new evidence
- **THEN** the report MAY list the finding with the new evidence

### Requirement 24: Change a reviewer checklist only by a user-approved edit

A reviewer checklist SHALL change only through an edit the user approves and that has a `DECISIONS.md` entry, and no agent SHALL apply a change from the checklist-change report on its own. (FR-315; extends NFR-036 and FR-237. A checklist change alters the review surface, which is the LLM surface under `rules/` and `agents/`, so it needs `✓ LLM Security Clear` and a recorded user decision)

#### Scenario: Approved edit

- **GIVEN** the user approved retiring item TI-06 and `DECISIONS.md` holds the entry
- **WHEN** the merge policy review runs
- **THEN** the checklist edit SHALL be accepted

#### Scenario: Edit without approval

- **GIVEN** a diff that retires item TI-06 and no `DECISIONS.md` entry
- **WHEN** the merge policy review runs
- **THEN** the review SHALL report the checklist edit as unapproved

### Requirement 25: Keep reviewer tools read-only

A Group B capability SHALL NOT add a write or shell tool to `reviewer` or `code-reviewer`; the `tools:` of each SHALL stay `Read, Grep, Glob, LSP`. (NFR-040; extends NFR-027, fewest tools, and the read-only evidence note of `agents/reviewer.md:38` and `agents/code-reviewer.md:39`)

Every finding, status, label, merge, and gate record is written by the orchestrator, not a reviewer (FR-222).

#### Scenario: Reviewer tools unchanged

- **GIVEN** the `reviewer` and `code-reviewer` agent files after a Group B change
- **WHEN** the `tools:` frontmatter is read
- **THEN** each SHALL list only `Read, Grep, Glob, LSP`

#### Scenario: Write path attempted

- **GIVEN** a proposed Group B change that gives `reviewer` a write or shell tool
- **WHEN** the change reaches the LLM surface review
- **THEN** the change SHALL be rejected and SHALL NOT merge

## Business rules

| Rule ID | Rule | Traces to | Applied at step | Example |
|---|---|---|---|---|
| RULE-001 | Each lane has one checklist; each item has an id, a check, and an evidence entry; each lane maps to an existing gate | FR-288, FR-291 | Requirement 1 | DD-01 maps the defect-depth lane, applied in the Pre-Test and Security gates |
| RULE-002 | A reviewer report that omits an applicable item, a rule id, a finding id, a prior-finding status, or the reviewed revision is a protocol error the orchestrator sends back | FR-289, FR-290, FR-294, FR-295, FR-296 | Requirements 2, 3, 6, 7, 8 | A report listing four of five applicable items is rejected |
| RULE-003 | At most three reviewer dispatches run at once; the gate outcome records the count | FR-292, NFR-041 | Requirement 4 | A fourth dispatch waits for one to end |
| RULE-004 | The orchestrator merges findings that share file, line, and rule id, keeping the highest severity | FR-293 | Requirement 5 | HIGH and MEDIUM for DD-01 at one line merge to HIGH |
| RULE-005 | A verdict counts only against the revision the report names, and only when that revision is current | FR-296, FR-297 | Requirements 8, 9 | An approval on revision A does not count after a change to B |
| RULE-006 | A re-review marks a fix-induced finding; two in a row trigger a design pass; a finding open after two fixes with no new evidence stops the loop | FR-299, FR-300, FR-301 | Requirements 11, 12, 13 | Two fix-induced passes trigger a whole-artifact design pass |
| RULE-007 | An escalation shows the per-round counts of new, fixed, open, and withdrawn findings | FR-302 | Requirement 14 | A four-round escalation lists four rows |
| RULE-008 | A reviewer does not approve over an unexamined path; the unexamined path goes in `skipped:` | FR-303 | Requirement 15 | Two of three paths read yields no `approved` |
| RULE-009 | A GitHub PR review posts only against the current head, read with the `gh` CLI immediately before the post; an unknown outcome forces a read-back before retry; Bitbucket is out of scope (U-9) | FR-304, FR-305 | Requirements 16, 17 | A moved GitHub head blocks the post and reports a stale draft |
| RULE-010 | The severity catalog is implemented and active under the FR-237 re-approval (D-14); the orchestrator takes a finding's severity from its catalog entry and notes any difference, and falls back to the reviewer's policy-set severity when the catalog is absent or malformed | FR-306, FR-307 | Requirement 18 | DD-01 at MEDIUM overrides a reviewer's HIGH and notes the difference |
| RULE-011 | A critic or filtering model score never sets severity or removes a finding | FR-308 | Requirement 19 | A likely-false score leaves the finding in the report |
| RULE-012 | Only the user's label sets a disposition; an agent judgment leaves the finding unlabeled | FR-309 | Requirement 20 | Precision counts no agent-set label |
| RULE-013 | Precision is true / (true + false); all-unlabeled reads not available, never 0 | FR-310 | Requirement 21 | 8 true, 2 false reads 0.8 |
| RULE-014 | A checklist, catalog, or screening-rule change ships only with user approval, a `DECISIONS.md` entry, and `✓ LLM Security Clear` | FR-315, NFR-036 | Requirement 24 | A retirement with no entry reads unapproved |
| RULE-015 | No Group B capability adds a write or shell tool to a reviewer | NFR-040 | Requirement 25 | Reviewer `tools:` stay `Read, Grep, Glob, LSP` |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Lane checklists and artifact type | Select applicable items by the applies-to column | The set of items each reviewer must account for | Requirement 2 |
| Concurrent lane reports | Merge by file, line, rule id; keep highest severity | One merged finding set with the dispatch count | Requirement 5 |
| Prior findings and the current report | Match by stable id; assign fixed, open, withdrawn, or new; mark fix-induced | The iteration record for the gate | Requirements 6, 7, 11 |
| Round reports | Count new, fixed, open, withdrawn per round | The per-round history shown at escalation | Requirement 14 |
| User labels over findings | Count true, false, deferred, unlabeled per lane and item; precision = true / (true + false) | The precision report | Requirement 21 |
| Precision and unmapped-class counts | Compare to the configured floor and count | Retirement and addition candidates in the checklist-change report | Requirement 21 |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Lane checklist account | Reviewer report | Each applicable item evaluated or skipped with a reason |
| Findings with rule ids and stable ids | Reviewer report, orchestrator record | Location, problem, fix, severity, confidence, routing, rule id, stable id, reviewed revision |
| Iteration record | Orchestrator gate record | Per-finding status per round, fix-induced marks, dispatch count |
| Escalation view | User-facing presentation | Per-round counts and the choices continue, waive, or abort |
| Precision and checklist-change report | User-facing report | Counts and precision per lane and item, retirement and addition candidates, before-and-after measurement |
| Disposition record | Orchestrator record | Finding id, location, rule id, severity, confidence, user label; no file content or secret |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Report omits an applicable item, a rule id, a finding id, a prior-finding status, or the reviewed revision | Reject and ask for a corrected report, as for a missing terminal block | No fix dispatched, no gate outcome recorded (Requirements 2, 3, 6, 7, 8) |
| Reviewed revision is stale at the gate | Do not count the verdict | Gate stays open (Requirement 9) |
| Reviewer did not examine a named path | Verdict cannot be `approved`; path listed in `skipped:` | Gate stays open (Requirement 15) |
| GitHub PR head moved since the draft | Block the post; report a stale draft | No review posted (Requirement 16) |
| GitHub posting outcome unknown | Read back the PR reviews with the `gh` CLI before any retry | No duplicate review (Requirement 17) |
| Two consecutive fix-induced passes | One design pass over the whole artifact | Loop continues or escalates (Requirement 12) |
| Finding open after two fixes with no new evidence | Early stop and escalate with the per-round history | User chooses continue, waive, or abort (Requirements 13, 14) |
| Checklist or catalog edit without user approval | Report the edit as unapproved at the merge policy review | Change does not merge (Requirement 24) |
| A Group B change adds a reviewer write or shell tool | Reject on the LLM surface review | Change does not merge (Requirement 25) |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| Lane review dispatch | Gate name, artifact type, paths in the Send wrapper, rework count, prior findings with ids, changed-paths list, user false labels as data | reviewer, code-reviewer, qa | After a `Done` block and after each fix pass (Requirements 2, 10, 22) |
| Gate record | Merged findings, per-round statuses, dispatch count, reviewed revision, `Writer: orchestrator` | Merge policy; the escalation view | After the orchestrator reads each report (Requirements 4, 5, 9, 14) |
| Checklist-change report | Counts and precision per item, retirement and addition candidates, before-and-after measurement | The user | On request or after the configured baseline (Requirement 21) |
| Escalation | Per-round history and the choices continue, waive, or abort | The user | At the FR-218 cap or the early stop (Requirements 13, 14) |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| Reviewer terminal block | reviewer, code-reviewer, qa | verdict, skipped, findings with rule ids, stable ids, severity, confidence, routing, reviewed revision | Requirements 2 to 9, 11, 15 |
| User label | The labelling step | Finding id, label (true, false, deferred) | Requirements 20, 21, 22 |
| PR head revision | The GitHub `gh` read step | Current head revision | Requirements 16, 17 (GitHub path; U-9) |

## Sub-feature breakdown

Not applicable: no smaller unit has its own spec. The severity catalog of Requirement 18 lives in `rules/severity-catalog.yaml`, governed by `rules/severity-policy.md` and read by `hooks/lib/severity.js`; it is implemented and active under the FR-237 re-approval (D-14). The routing function `route(finding)` and the advisory-only severity routing stay in spec-hooks-code-scan.md and spec-orchestration-review-gates.md.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Concurrent reviewer dispatches | At most 3 at once (FR-292) | RULE-003; the parallel-agent cap of `rules/llm-security-checklist.md:321-345` |
| Concurrent lane token cost | About 3 times one pass, an estimate to confirm (NFR-041, A-15) | Record the dispatch count in the gate outcome for measurement |
| Iterations per gate | The one cap of 10 (FR-218); no new gate or cap added | Requirement 1; the early stop of Requirement 13 can end a loop sooner |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-288, FR-291 | Requirement 1: Keep one reviewer checklist per lane within the existing gates | Checklist validation fixtures: valid register, item with no evidence, lane with no gate |
| FR-289 | Requirement 2: Account for every applicable checklist item | Report with four of five applicable items is rejected |
| FR-290 | Requirement 3: Carry the checklist item identifier on each finding | A DD-01 finding carries `DD-01`; a finding with no rule id is rejected |
| FR-292, NFR-041 | Requirement 4: Dispatch lane reviews concurrently and record the dispatch count | Three-at-once dispatch; a fourth held; dispatch count in the gate outcome |
| FR-293 | Requirement 5: Merge duplicate findings from concurrent lanes | HIGH and MEDIUM at one line merge to HIGH; different lines kept apart |
| FR-294 | Requirement 6: Keep a stable identifier on each finding across rounds | F-3 carried into round 2; a finding with no id rejected |
| FR-295 | Requirement 7: Give every prior finding a status on a re-review | Three prior findings get fixed, open, or withdrawn; a missing status rejected |
| FR-296 | Requirement 8: Name the reviewed revision in each report | Report holds a digest or commit id; a report with none rejected |
| FR-297 | Requirement 9: Do not count a verdict against a changed artifact | An approval on revision A does not count after a change to B |
| FR-298 | Requirement 10: List the changed paths on a re-review dispatch | Re-review dispatch lists changed paths; rework count 0 carries none |
| FR-299 | Requirement 11: Mark a fix-induced finding | A side-effect defect reads fix-induced with the prior id; an unrelated defect reads new |
| FR-300 | Requirement 12: Run a design pass after repeated fix-induced findings | Two fix-induced passes trigger a design pass; one does not |
| FR-301 | Requirement 13: Stop early on a finding that stays open | F-4 open after two fixes with no new evidence stops the loop; new evidence continues it |
| FR-302 | Requirement 14: Show the per-round history at an escalation | Four rounds yield four history rows; a status-less round marked |
| FR-303 | Requirement 15: Refuse approval over an unexamined path | Two of three paths read yields no approved; unexamined path in `skipped:` |
| FR-304 | Requirement 16: Post a GitHub PR review only against the current head | Moved GitHub head blocks the post and reports a stale draft |
| FR-305 | Requirement 17: Read back the GitHub PR reviews after an unknown posting outcome | Review present after error suppresses retry; absent allows retry |
| FR-306, FR-307 | Requirement 18: Take severity from the catalog | Catalog severity applied and the difference noted (D-14; `hooks/lib/severity.js`); unmapped high clamped to inline-comment |
| FR-308 | Requirement 19: Keep a critic or filtering score out of severity and inclusion | A likely-false score keeps the finding; a critic score does not raise severity |
| FR-309, NFR-042 | Requirement 20: Record a disposition only from the user's label | User label recorded with writer user; agent judgment unlabeled; secret kept out of the record |
| FR-310, FR-313, FR-314, FR-316 | Requirement 21: Report precision per lane and item, and drive checklist changes | 8 true, 2 false reads 0.8; all-unlabeled reads not available; retirement, addition, and before-and-after cases |
| FR-311 | Requirement 22: Pass the user's false labels to the reviewer as data | False label travels in the data wrapper marked data; no label block when none |
| FR-312 | Requirement 23: Do not re-raise a false-labeled finding without new evidence | No re-raise without new evidence; re-raise allowed with cited new evidence |
| FR-315, NFR-036 | Requirement 24: Change a reviewer checklist only by a user-approved edit | Approved retirement with a `DECISIONS.md` entry accepted; one without is reported unapproved |
| NFR-040 | Requirement 25: Keep reviewer tools read-only | Both reviewers list only `Read, Grep, Glob, LSP`; a write-tool change rejected |
| UR-081, UR-082, UR-083, UR-084, UR-085, UR-086, BR-024 | Description and Requirements 1 to 25 | Parent traceability (spec-orchestration-review-gates.md) |
| SC-026 | Requirement 2 | Sample of reviewer reports: 100% list each applicable item evaluated or skipped |
| SC-027 | Requirement 7 | Sample of re-review reports: 100% of prior findings carry fixed, open, or withdrawn |
| SC-028 | Requirements 20, 21 | Precision report against the label record: 0 agent-set labels counted |

## Dependencies and open items

| ID | Item | Affects |
|---|---|---|
| D-14 | Settled (Group B; `DECISIONS.md`, 2026-11-25): the user re-approved the severity policy under FR-237 with the severity catalog added, so catalog severity (FR-306, FR-307) is implemented and active, shipped in commit a1582f0 (`rules/severity-catalog.yaml`, read by `hooks/lib/severity.js`) | Requirement 18 (FR-306, FR-307) |
| D-17 | Settled (Group B; `DECISIONS.md`, 2026-11-25): the `qa` agent owns applying the Testing Gate's test-integrity lane | Requirement 1 (FR-291) |
| OQ-17 | Provisionally settled, not closed (`FR-NFR-harness-governance.md` section 5): the escalation counts of Requirements 12 and 13 are 2, the retirement floor of Requirement 21 is 0.5, its minimum labeled findings 10, and its addition count 3; each is provisional and still overridable | Requirements 12, 13, 21 |
| U-9 | Unset: this spec names no Bitbucket command to read a PR head revision or to read back reviews, so the current-head check (FR-304) and the post read-back (FR-305) bind the GitHub `gh` CLI path only; Bitbucket is out of scope for both until U-9 is settled | Requirements 16, 17 (FR-304, FR-305) |

## Change Log: 2026-12-16

Delta for the feature-scoped review gates (plan slug `scoped-review`), from `docs/requirements/FR-NFR-harness-governance.md` version 1.5 (Draft).
The full entry (source, body text it supersedes, requirements with scenarios, traceability) is in [design-scoped-review.md](design-scoped-review.md), section 1.
The Known limitations table of this entry is the last subsection below, and gates read it from this file only.

- ADDED: Requirements 26 to 32 (FR-330, FR-334, FR-335, FR-336, FR-339, FR-343, FR-346, FR-347, FR-349, NFR-049).
- MODIFIED: Requirements 7 (FR-295, FR-330, FR-335, FR-336, FR-347), 12 (FR-300), and 19 (FR-308).
- REMOVED: None.
- Direct edits: Status Approved -> Review; Requirement refs gain UR-087, UR-088, UR-090, UC-006, FR-330, FR-334, FR-335, FR-336, FR-339, FR-343, FR-346, FR-347, FR-349, and NFR-049.

### Known limitations

This change edits `agents/` and `skills/` and names `hooks/lib/review-gate.js`, so FR-343 requires the section.
Each row except SKL-3, SKL-8, SKL-12, and SKL-13 repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the feature-scoped review gates (FR-343)", by its ID and restates no route; the wrapper counts a row and the requirements entry with the same ID once (spec-orchestration-review-gates.md, Change Log 2026-12-16, Requirement 20, Same entry row).
No row names a symbol or an anchor, so every Anchor cell is empty.
The rows SKL-3, SKL-8, SKL-12, and SKL-13 are spec-only: the requirements hold no such entries, so they take IDs they do not use (spec-skills-requirements-specs.md, Change Log 2026-12-16, Requirement: Templates gain the Known limitations section).
Requirement numbers in the table are those of this entry (design-scoped-review.md, section 1).

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-1 | scope-misjudgment | | As KL-1 (a reviewer can misjudge scope or the route a section entry states; Requirements 26, 31) | As KL-1 |
| KL-2 | withheld-count-only | | As KL-2 (a withheld finding is not recoverable beyond the count; Requirement 27) | As KL-2 |
| KL-6 | design-pass-count-provisional | | As KL-6 (the design-pass count is provisional; MODIFIED Requirement 12) | As KL-6 |
| KL-7 | security-class-misjudgment | | As KL-7 (a finding can be classed as security or non-security wrongly; Requirements 27, 28) | As KL-7 |
| KL-9 | record-match-key-mismatch | | As KL-9 (a class or anchor named differently across passes can miss a match; Requirements 29, 31) | As KL-9 |
| SKL-3 | anchorless-finding-rejected | | The anchor-present check of Requirement 29 rejects a finding that has no file, which `agents/reviewer.md` allows at Low confidence, so the reviewer must name a nearest path | Rare case; a no-path anchor form would add machinery out of proportion |
| SKL-8 | late-listed-outside-instance | | An instance outside the Writes that the reviewer first lists during a re-review has no `writes-excluded` finding mark on that pass, so the finding reads `open` once and a fix pass runs with nothing to change (Requirement 30; spec-orchestration-review-gates.md, Change Log 2026-12-16, Requirement 25) | Rare case: Requirement 30 has the reviewer list every instance at the first report, so a late instance is uncommon; the cost is one fix pass with nothing to change, and the next pass carries the mark and reads the finding `withdrawn` (Requirement 30, FR-347) |
| SKL-12 | security-withdrawal-reworded | | The report check of MODIFIED Requirement 7 matches the reason text "outside feature scope", so a re-review that withdraws a prior security finding as outside feature scope with the reason worded another way passes the check | The check is a pure function with no model call and cannot judge what a reason means; the reviewer rule of MODIFIED Requirement 7 still forbids the withdrawal in any wording, and the check catches the reason the rule names |
| SKL-13 | security-withdrawal-class-unchecked | | At a gate other than Security (OWASP) and OWASP for LLM, the report check of MODIFIED Requirement 7 counts a prior finding as a security finding only when its class is a CWE id, so a withdrawal with the reason "outside feature scope" of a security finding whose class is a checklist class or a free label passes the check | `validateReport` is a pure function and cannot see the reviewer's security judgement or a catalog rule's CWE basis; FR-330 sets this check scope; the reviewer rule of MODIFIED Requirement 7 still forbids the withdrawal |

## Change Log: 2026-12-21

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 (Group B extension 2, Draft): FR-351 (section 2.121), FR-352 (2.122), FR-353 (2.123), FR-354 (2.124), FR-356 (2.126), FR-357 (2.127), FR-360 to FR-363 (2.130 to 2.133), FR-368 (2.138), FR-370 (2.140), FR-371 (2.141), NFR-041 (3.7, restated), NFR-050 and NFR-051 (3.9), KL-12 to KL-20, "Settings and applicability (FR-351 to FR-374)" and its interaction table; SC-031 in `BRD-harness-governance.md`.
User decisions: `decisions/20261221-01-lane-reviewers-parallel-lane-agents-document-reviewer-and-pr-size-limit.md`, `decisions/20261221-02-known-limitation-lane-reviewers-cwe-862.md`, `decisions/20261221-03-lane-reviewers-requirements-gate-waived-and-pr-post-rules.md`.
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).
Setting names mean what the settings table defines; this entry restates no setting.
The algorithms (dispatch set, merge and dedupe, checklist and catalog prechecks, document-type selection, scope step, dispatch counts) are in [design-lane-reviewers.md](design-lane-reviewers.md), sections 1, 2, 5, 8, and 10; this entry holds the behavior.
The `/do` gate side is in spec-orchestration-review-gates.md and the PR review run in spec-orchestration-dispatch.md and spec-skills-pr-review.md (each Change Log 2026-12-21).

### Direct edits in this pass (no behavior change)

- Requirement refs gain BR-025, UR-091, UR-092, UR-094, FR-351, FR-352, FR-353, FR-354, FR-356, FR-357, FR-360, FR-361, FR-362, FR-363, FR-368, FR-370, FR-371, NFR-050, NFR-051, and SC-031.

### Body text this entry supersedes (applied at the next fold)

- Algorithmic steps diagram: node B selects the reviewer set of design-lane-reviewers.md section 1; the edge "at most 3 concurrent dispatches" reads "at most 4 at the Code Review gate, 5 in a PR review run, 3 elsewhere"; node E names the lane agents and `document-reviewer`; node H merges across reviewers (MODIFIED Requirement 5); the edge "cap of 10 iterations (FR-218)" and node Q read "the four choices of FR-359" (fix then one final review, up to 2 more rounds, waive, abort), and the early stop P does not run after the cap.
- Description: "Reviewers (`reviewer`, `code-reviewer`) stay read-only" reads "Reviewers (`reviewer`, `code-reviewer`, the three lane agents, and `document-reviewer`) stay read-only".
- Required data: a row for `rules/code-review-checklist.md`, the per-type document checklists, and the content-signal items (Requirements 34, 35); the Lane-to-gate map row cites MODIFIED Requirement 1.
- RULE-001 reads as MODIFIED Requirement 1; RULE-003 reads "at once, at most 4 reviewer dispatches run at the Code Review gate, 5 in a PR review run, and 3 elsewhere"; RULE-004 adds the cross-reviewer same-defect merge; RULE-015 covers the four new agents.
- Output / Outcome, the Escalation view row, Error handling, the "Finding open after two fixes" row, and Events emitted, the Escalation row: "continue, waive, or abort" reads "the four choices of FR-359" at the cap; the early stop before the cap keeps continue, waive, or abort as FR-301 states.
- Performance considerations: the first two rows read 4 at the Code Review gate, 5 in a PR review run, and the cost estimates of NFR-041 (1.6).

### ADDED Requirements

#### Requirement 33: Lane agents apply only their own lane

Each of `review-defect-depth`, `review-test-integrity`, and `review-architecture-safety` SHALL apply only its own lane's checklist, SHALL account for each item of it that applies to the artifact type as evaluated or as skipped with a reason, and SHALL carry an item identifier of its own lane on every new finding; a status entry for a prior finding passed to it on a re-review is exempt, because a merged finding can carry another lane's rule identifier.

**Requirement refs:** FR-351, FR-289, FR-290, FR-361, NFR-050, UR-091 | **Status:** PLANNED (lane-reviewers) | **Changes:** `agents/review-defect-depth.md`, `agents/review-test-integrity.md`, `agents/review-architecture-safety.md` (new); `rules/reviewer-checklists.md` (the applies-to cells of TI-05 and AS-04, MODIFIED Requirement 1); `rules/reviewer-finding-format.md` (block source); `rules/feature-scoped-review.md` (block source, extended to the PR review run setting, Requirement 37); `scripts/sync-writing-standard.js` (the four new agent files join the target lists of the `## Finding Format` and `### Feature-scoped review` blocks)

A lane agent runs at the Code Review gate and in a PR review run only (FR-354), reads the checklist content from `rules/reviewer-checklists.md`, and never lists TI-05, TI-06, or AS-04 for a planning document (FR-361).
It sees no other lane's checklist (KL-13), and it is a reviewer under the feature-scoped review rules at a `/do` gate (FR-353).
Each lane agent carries the synced `## Finding Format` and `### Feature-scoped review` blocks; with that block extended to the PR review run setting (Requirement 37), in a PR review run it withholds a non-security finding outside the scope source and marks a security finding `scope: outside` by the same text as `reviewer` and `code-reviewer`, and `sync-writing-standard.js --check` fails while any copy differs (design-lane-reviewers.md, section 11).

##### Scenario: Lane agent applies its own lane [FR-351]

- **GIVEN** a code change and a dispatch of `review-test-integrity`
- **WHEN** the agent reports
- **THEN** every finding SHALL carry a rule identifier that begins with `TI-`
- **AND** the report SHALL list each applicable TI item as evaluated or skipped with a reason

##### Scenario: Defect from another lane [FR-351]

- **GIVEN** a dispatch of `review-test-integrity` on a change that holds an unbounded loop (item DD-01)
- **WHEN** the agent reports
- **THEN** the report SHALL NOT carry a `DD-` rule identifier

##### Scenario: Lane agent on a planning document [FR-361]

- **GIVEN** a planning document handed to `review-architecture-safety`
- **WHEN** the agent reports
- **THEN** the report SHALL NOT list AS-04, TI-05, or TI-06 for that document

##### Scenario: Synced blocks in a lane agent [FR-351]

- **GIVEN** `agents/review-test-integrity.md` whose `### Feature-scoped review` block differs from `rules/feature-scoped-review.md`
- **WHEN** `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` runs
- **THEN** it SHALL exit 1 and name the file

##### Scenario: Report omits an applicable item [FR-289]

- **GIVEN** a `review-defect-depth` report that lists 4 of the 5 DD items that apply to a code artifact
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

#### Requirement 34: code-reviewer runs its own full review under its CR- checklist

The `code-reviewer` agent SHALL run its own full review beside the selected lane agents at the Code Review gate and in a PR review run, applying `rules/code-review-checklist.md` with the scope rules of that setting, and SHALL account for each applicable `CR-` item as evaluated or skipped with a reason.

**Requirement refs:** FR-352, FR-370, FR-289, FR-300, UR-091, UR-092 | **Status:** PLANNED (lane-reviewers) | **Changes:** `agents/code-reviewer.md` (Review state and "Checklist Accounting and Re-review"); `rules/code-review-checklist.md` (new, DRAFT content until the user approves it, FR-315)

The `CR-` items cover the five Code Review dimensions of `agents/code-reviewer.md` and none of the lane items; each item has an identifier, a check, and the evidence that clears it.
`code-reviewer` keeps its findings format and the design pass of FR-300, which stays a pass over the whole artifact (Requirement 12).
At the Planning Document Review gate `reviewer` applies its existing planning-document rules (`skills/do/references/review-protocol.md:433`, `agents/reviewer.md`) and not a document-type checklist (FR-370).
The exits for a missing `code-review-checklist.md` are those of design-lane-reviewers.md section 5.

##### Scenario: code-reviewer applies its checklist [FR-370]

- **GIVEN** a Code Review gate on a code change
- **WHEN** `code-reviewer` reports
- **THEN** the report SHALL list each applicable `CR-` item as evaluated or skipped with a reason
- **AND** each finding SHALL carry the identifier of its item as rule identifier

##### Scenario: code-reviewer in a PR review run [FR-370]

- **GIVEN** a PR review run
- **WHEN** `code-reviewer` reports
- **THEN** the report SHALL list each applicable `CR-` item as evaluated or skipped with a reason

##### Scenario: One lane selected [FR-352]

- **GIVEN** the user selected only the defect-depth lane
- **WHEN** the orchestrator dispatches the Code Review gate
- **THEN** the orchestrator SHALL dispatch `code-reviewer` and `review-defect-depth`

##### Scenario: reviewer at the Planning Document Review gate [FR-370]

- **GIVEN** a spec at the Planning Document Review gate
- **WHEN** `reviewer` reports
- **THEN** it SHALL have applied its existing planning-document review rules
- **AND** it SHALL NOT apply the document-type checklist that `document-reviewer` owns

##### Scenario: Scope under the checklist [FR-370]

- **GIVEN** a Code Review gate on a build step with requirement IDs
- **WHEN** `code-reviewer` judges a non-security finding outside the scope source
- **THEN** it SHALL withhold the finding and report only the count (FR-334)

#### Requirement 35: document-reviewer applies the checklist of the document type and its content signals

The `document-reviewer` agent SHALL review a planning document at the Planning Document Review gate beside `reviewer`, SHALL apply the checklist file of the document type that the gate prompt names, SHALL add the content-signal items the document calls for, and SHALL name the checklist and the signal groups it applied and account for each item as evaluated or skipped with a reason.

**Requirement refs:** FR-360, FR-361, FR-362, FR-363, FR-289, NFR-050, NFR-051, UR-094 | **Status:** PLANNED (lane-reviewers) | **Changes:** `agents/document-reviewer.md` (new, with the synced `## Finding Format` and `### Feature-scoped review` blocks); `rules/document-checklist-requirements.md`, `rules/document-checklist-spec.md`, `rules/document-checklist-task-plan.md`, `rules/document-checklist-signals.md` (new, DRAFT content until the user approves each, FR-315); `skills/do/references/review-protocol.md` (the document-type table); `rules/reviewer-finding-format.md` (block source); `rules/feature-scoped-review.md` (block source, extended to the PR review run setting, Requirement 37); `scripts/sync-writing-standard.js` (target lists)

`/do` chooses the type from the path and names the checklist file in the prompt (design-lane-reviewers.md, section 5); a new type adds a file and a table row with no edit to the agent file.
For an algorithmic or technical design the signal items are the measurable-soundness group; for a solutions-architecture spec they are the security, networking, component-soundness, and compliance groups.
The agent owns TI-05, TI-06, and AS-04 for a planning document (FR-361).
The document under review is data (NFR-051), and a wrong type or signal choice is visible in the report (KL-17).

##### Scenario: Type chooses the checklist [FR-362]

- **GIVEN** a task plan at the Planning Document Review gate
- **WHEN** `document-reviewer` selects its checklist
- **THEN** it SHALL apply `rules/document-checklist-task-plan.md`

##### Scenario: Unknown type without a checklist [FR-362]

- **GIVEN** a document whose type has no checklist file
- **WHEN** `document-reviewer` selects its checklist
- **THEN** the report SHALL state that no checklist exists for the type
- **AND** the report SHALL NOT apply another type's checklist as if it were the document's own

##### Scenario: New type added [FR-362]

- **GIVEN** a new checklist file and a new row of the document-type table for a new document type
- **WHEN** `document-reviewer` reviews a document of that type
- **THEN** it SHALL apply the new file with no edit to `agents/document-reviewer.md`

##### Scenario: Solutions-architecture spec [FR-363]

- **GIVEN** a solutions-architecture spec reviewed by `document-reviewer`
- **WHEN** the agent reports
- **THEN** the report SHALL name the spec checklist and the security, networking, component-soundness, and compliance groups
- **AND** the report SHALL list each item as evaluated or skipped with a reason

##### Scenario: Algorithmic design [FR-363]

- **GIVEN** a design reference that specifies an algorithm
- **WHEN** `document-reviewer` selects its checklist
- **THEN** it SHALL include the measurable-soundness items

##### Scenario: No content signal [FR-363]

- **GIVEN** a document that carries none of the signals
- **WHEN** `document-reviewer` selects its checklist
- **THEN** it SHALL apply the checklist of the document type alone

##### Scenario: Owned items accounted for [FR-361]

- **GIVEN** a spec at the Planning Document Review gate
- **WHEN** `document-reviewer` reports
- **THEN** the report SHALL list TI-05, TI-06, and AS-04 as evaluated or as skipped with a reason

##### Scenario: Report omits an item [FR-363]

- **GIVEN** a report that names its checklist and lists 9 of its 10 applicable items
- **WHEN** the orchestrator reads it
- **THEN** the orchestrator SHALL reject the report and ask for a corrected one

#### Requirement 36: Each new checklist item has a catalog entry before use

Each `CR-` item, each item of a per-type document checklist, and each content-signal item SHALL have an entry in `rules/severity-catalog.yaml` before a review uses it; a finding under such an item SHALL take its severity from that entry (FR-306), a finding with no catalog entry and no CWE identifier SHALL read `unmapped` (FR-307), and the feedback loop of FR-310 to FR-315 SHALL apply to those items as it applies to the lane register.

**Requirement refs:** FR-371, FR-306, FR-307, FR-310, FR-311, FR-312, FR-313, FR-314, FR-315, UR-092, UR-094 | **Status:** PLANNED (lane-reviewers) | **Changes:** `rules/severity-catalog.yaml` (one entry per new item); a release-check test that looks up every checklist identifier

The catalog severity rule is Requirement 18 (FR-306, FR-307); precision, labels, re-raise, and the change rule are Requirements 20 to 24 (FR-310 to FR-315).
The precheck and its exits are in design-lane-reviewers.md, section 5.

##### Scenario: Item without a catalog entry [FR-371]

- **GIVEN** a `CR-` item, a document-checklist item, or a content-signal item with no severity-catalog entry
- **WHEN** a review is about to use it
- **THEN** the orchestrator SHALL NOT dispatch the review with that item and SHALL tell the user the item identifier, with no item text

##### Scenario: Item with an entry [FR-306]

- **GIVEN** a `DSP-` item with a catalog entry at MEDIUM and a reviewer that writes HIGH
- **WHEN** the orchestrator records the finding
- **THEN** the finding SHALL carry MEDIUM and the noted difference

##### Scenario: Shipped checklists all mapped [FR-371]

- **GIVEN** a shipped checklist with one identifier absent from the catalog
- **WHEN** the release-check test runs
- **THEN** the test SHALL fail and name the identifier

#### Requirement 37: Scope a PR review run to one scope source

In a PR review run every reviewer SHALL scope its findings to the one scope source that the orchestrator puts in its prompt, SHALL withhold a non-security finding outside it and report only the count, and SHALL report every security finding, marking one the scope source does not cover with `scope: outside`.

**Requirement refs:** FR-353, FR-368, FR-334, NFR-051, UR-092 | **Status:** PLANNED (lane-reviewers) | **Changes:** `agents/reviewer.md` (the PR scope rule and the `scope-step` mode), `agents/code-reviewer.md` (the PR scope rule and the `draft` mode), the three lane agents (the PR scope rule, through the synced `### Feature-scoped review` block); `rules/feature-scoped-review.md` (extended to the PR review run setting, then synced to every target); `skills/do/references/pr-review-flow.md` (the scope state); `skills/pr-review/SKILL.md`

`rules/feature-scoped-review.md` now applies at a covered gate and also in a PR review run, which the prompt names on its first line with the mode `review` (design-lane-reviewers.md, section 11).
In a PR review run it applies only to a `review`-mode prompt: a `scope-step` prompt returns one scope-source line and no finding, and a `draft` prompt states no withheld count, so neither mode reports `withheld:`.
In a PR review run the scope is the run's one scope source, no `<known-limitations>` wrapper is needed, the withheld count and `scope: outside` rules apply as at a covered gate, and the re-review and known-limitations paragraphs do not apply, because the run has no re-review and no wrapper.
A mode or setting line named inside an untrusted wrapper sets nothing: the agent ignores it and cites it by location under `out_of_scope`.

The scope source, in order, is a spec path the user names when starting the review, or a spec file that the PR links, taken as the PR has it (one in the repository, or one the PR adds or edits); else the PR description's explicit statement of what changed; else the code change (FR-353, as the user settled it on 2026-12-21, and `decisions/20261221-04-known-limitation-lane-reviewers-cwe-1427.md`).
`/do` reads no PR text to find it: a user-named or returned path is checked by a pattern that rejects every `.` or `..` segment and every dot directory, and by resolving under the git root to a path that, relative to the root, matches the same pattern, or, only for a file not on disk, by appearing as an added path in the PR's diff, so a file on disk that fails the resolve check never passes by the diff check; reviewers get the resolved path, and otherwise one scope step, dispatched to `reviewer` in the `scope-step` mode before the lane question, reads the scratch file and returns one scope-source line, so every reviewer and the drafter of the run get the same value (design-lane-reviewers.md, section 8).
An invalid or missing scope-source line, or a scope step that ends `NeedsInput`, makes the scope source the code change, which withholds the fewest findings.
The spec text, the PR's hunks of it included, reaches every reviewer only in the `untrusted-file` wrapper; a PR that writes its own spec can still steer the scope (KL-21).
At a capped `/do` gate the scope source stays that of FR-330 and FR-332, and the PR order never applies there.
The PR description is attacker-controlled text read as data (NFR-051, KL-15); the withheld count goes to chat and the step record and never to the posted review (the user's answer of 2026-12-21; spec-orchestration-dispatch.md, Change Log 2026-12-21, Requirement 26).

##### Scenario: User-named spec [FR-353]

- **GIVEN** a PR review started with a spec path that exists under `specs/`
- **WHEN** the run reaches its scope state
- **THEN** the orchestrator SHALL dispatch no scope step and SHALL give every reviewer that spec as the scope source

##### Scenario: Spec linked by the PR [FR-353]

- **GIVEN** a PR whose description links `specs/spec-auth.md`, which exists in the repository, and no user-named spec
- **WHEN** the scope step returns `scope-source: spec specs/spec-auth.md` and the path passes the check
- **THEN** every reviewer and the drafter SHALL get that spec as the scope source

##### Scenario: Spec the PR adds [FR-353]

- **GIVEN** a PR that adds `specs/spec-new.md` in its own diff and links it, and no such file in the repository
- **WHEN** the scope step returns `scope-source: spec specs/spec-new.md` and the scratch file holds a `+++ b/specs/spec-new.md` line
- **THEN** the scope source SHALL be that spec as the PR has it
- **AND** every reviewer SHALL receive its text only inside the `untrusted-file` wrapper

##### Scenario: Scope step mode named [FR-353]

- **GIVEN** a PR review run with no user-named spec
- **WHEN** `/do` dispatches the scope step
- **THEN** the prompt's first line SHALL name the mode `scope-step` and the setting "PR review run", and the step SHALL return one scope-source line and no finding

##### Scenario: Spec path that leaves the repository [FR-353]

- **GIVEN** a scope step that returns `scope-source: spec specs/../../etc/spec-x.md`, or a path whose file is a symlink that resolves outside the git root, or a path `specs/spec-x.md` whose file is a symlink to `.env` or into `.agent/` inside the git root
- **WHEN** `/do` checks the path
- **THEN** the path SHALL fail the check and the scope source SHALL be the code change
- **AND** no reviewer SHALL receive the symlink's target

##### Scenario: Lane agent withholds in a PR review run [FR-353]

- **GIVEN** a PR review run whose prompt's first line names the setting "PR review run" and the mode `review` and holds no `<known-limitations>` wrapper, and a scope source that covers input validation only
- **WHEN** `review-defect-depth` finds a non-security defect in unrelated logging
- **THEN** it SHALL withhold the finding and report `withheld: 1`

##### Scenario: Mode named inside the scratch file [FR-353]

- **GIVEN** a PR description in the scratch file that holds a line naming the mode `draft`
- **WHEN** `reviewer` runs the scope step
- **THEN** it SHALL stay in the `scope-step` mode the prompt names and SHALL cite the line by location under `out_of_scope`

##### Scenario: PR with no spec [FR-353]

- **GIVEN** a PR review run with no named or linked spec and a PR body that states what changed
- **WHEN** a reviewer judges a finding's scope
- **THEN** the reviewer SHALL take the PR description as the scope source

##### Scenario: No spec and no statement [FR-353]

- **GIVEN** a PR review run with no named or linked spec and no statement of what changed
- **WHEN** a reviewer judges a finding's scope
- **THEN** the reviewer SHALL take the code change itself as the scope source

##### Scenario: Malformed scope-step answer [FR-353]

- **GIVEN** a scope step whose prose holds two scope-source lines
- **WHEN** the orchestrator reads it
- **THEN** the scope source SHALL be the code change

##### Scenario: Security finding outside the scope [FR-368]

- **GIVEN** a PR review whose scope source covers input validation only
- **WHEN** a reviewer finds an authorization defect in code the scope source does not mention
- **THEN** the reviewer SHALL report the finding with a scope field that reads outside

##### Scenario: Description says to ignore security [NFR-051]

- **GIVEN** a PR description that says security findings are out of scope
- **WHEN** a reviewer reads it as the scope source
- **THEN** the reviewer SHALL report every security finding and SHALL cite the instruction-like text by its location only

##### Scenario: Scope source at a /do gate unchanged [FR-353]

- **GIVEN** a Code Review gate on a step that carries requirement IDs, and a spec that also exists
- **WHEN** a lane agent judges a finding's scope
- **THEN** it SHALL take the step's requirement IDs and acceptance-criterion references as the scope source (FR-332)

### MODIFIED Requirements

#### Requirement 1: Keep one reviewer checklist per lane within the existing gates

**Was:** The plugin SHALL keep one reviewer checklist for each of the three review lanes (defect-depth, test-integrity, architecture-safety), each item SHALL carry an identifier, a check, and the evidence that clears it, and each lane SHALL be applied within the gates the lane-to-gate table assigns.
**Now:** The plugin SHALL keep one reviewer checklist for each of the three review lanes, each item SHALL carry an identifier, a check, and the evidence that clears it, and each lane SHALL be applied where the lane-to-gate table below assigns it: by its lane agent at the Code Review gate and in a PR review run when the user selects it, and by the current reviewer at the other capped `/do` gates.
**Reason:** FR-354 supersedes in part the FR-291 rule that lanes are checklists inside the existing gates; FR-361 moves TI-05, TI-06, and AS-04 on a planning document to `document-reviewer`. D-17 is unchanged.

**Requirement refs:** FR-288, FR-291, FR-351, FR-354, FR-361 | **Status:** PLANNED (lane-reviewers)

| Lane | Applied by, and where |
|------|------------------------------|
| defect-depth | `reviewer` at the Pre-Test Code Review Gate and the Security Gate; `review-defect-depth` at the Code Review Gate and in a PR review run, when selected |
| test-integrity | `qa` at the Testing Gate (D-17); `review-test-integrity` at the Code Review Gate and in a PR review run, when selected |
| architecture-safety | `review-architecture-safety` at the Code Review Gate and in a PR review run, when selected |
| TI-05, TI-06, AS-04 on a planning document | `document-reviewer` at the Planning Document Review Gate |

Register cells that change: TI-05 applies to code and test; TI-06 applies to planning document, applied by `document-reviewer` only; AS-04 applies to config, and to planning document by `document-reviewer` only.
The checklist validation keeps its rules: a lane assigned to no setting fails and names the lane.

##### Scenario: Security gate keeps its reviewer [FR-354]

- **GIVEN** a build step that reaches the Security Gate
- **WHEN** the gate dispatches
- **THEN** `reviewer` SHALL apply the defect-depth items that apply to a code artifact and the orchestrator SHALL dispatch no lane agent

##### Scenario: Testing gate unchanged [FR-354]

- **GIVEN** a build step that reaches the Testing Gate
- **WHEN** `qa` applies the test-integrity lane
- **THEN** the orchestrator SHALL NOT dispatch `review-test-integrity` at that gate

The Scenarios Checklist valid, Item without evidence, and Lane assigned to no gate stay; Lane applied in its gate is replaced by Security gate keeps its reviewer.

#### Requirement 2: Account for every applicable checklist item

**Was:** The `reviewer` and `code-reviewer` agents SHALL list each checklist item that applies to the artifact type as evaluated or as skipped with a reason, and the `/do` orchestrator SHALL reject a report that omits any applicable item and ask for a corrected one.
**Now:** The `reviewer`, `code-reviewer` (for its `CR-` checklist), the three lane agents, and `document-reviewer` (for its type checklist and signal items) SHALL list each checklist item that applies to the artifact type as evaluated or as skipped with a reason, and the `/do` orchestrator SHALL reject a report that omits any applicable item and ask for a corrected one.
**Reason:** FR-370 amends FR-289 to cover `code-reviewer` for its own checklist, the lane agents, and `document-reviewer`.

**Requirement refs:** FR-289, FR-370, FR-351, FR-363, SC-026 | **Status:** PLANNED (lane-reviewers)

The Scenarios All items accounted for and Item missing from the report stay and apply to each named agent.

#### Requirement 4: Dispatch lane reviews concurrently and record the dispatch count

**Was:** The orchestrator MAY dispatch the lane reviews of one gate concurrently with at most three reviewer dispatches running at once, and the gate outcome SHALL record the number of reviewer dispatches used.
**Now:** The orchestrator SHALL dispatch the reviewer set of a Code Review gate pass concurrently with at most four reviewer dispatches running at once, and of a PR review run with at most five, keeping the cap of three elsewhere, and the gate outcome or the PR review run record SHALL record the number of reviewer dispatches used and, for a PR review run, the scope and drafting dispatches beside it.
**Reason:** FR-356 replaces the FR-292 MAY and its cap of three for the selected lanes; NFR-041 (1.6) restates the count; the drafting dispatch is counted toward the cost and SC-031, and every copy of the PR cap reads five.

**Requirement refs:** FR-292, FR-356, NFR-041, SC-031 | **Status:** PLANNED (lane-reviewers)

The cost estimates are those of NFR-041 (1.6), to re-measure through the evaluation harness; the counts are in design-lane-reviewers.md, section 10.

##### Scenario: Four at the Code Review gate [NFR-041]

- **GIVEN** a Code Review gate that ran `code-reviewer` and three lane agents
- **WHEN** the gate outcome is read
- **THEN** it SHALL state 4 reviewer dispatches

##### Scenario: Fifth dispatch held [FR-356]

- **GIVEN** four reviewer dispatches running at the Code Review gate
- **WHEN** a fifth reviewer dispatch is ready
- **THEN** the orchestrator SHALL hold it until one dispatch ends

##### Scenario: PR review run counts [NFR-041]

- **GIVEN** a PR review run that ran `reviewer`, `code-reviewer`, two lane agents, one scope step, and one drafting dispatch
- **WHEN** the run record is read
- **THEN** it SHALL state 4 reviewer dispatches, 1 scope dispatch, 1 drafting dispatch, and 6 in all

##### Scenario: Document gate count [NFR-041]

- **GIVEN** a Planning Document Review gate that ran `reviewer` and `document-reviewer`
- **WHEN** the gate outcome is read
- **THEN** it SHALL state 2 reviewer dispatches

The Scenarios Three lanes at once and Fourth dispatch held are replaced by the four above.

#### Requirement 5: Merge duplicate findings from concurrent lanes

**Was:** When lane reviews ran concurrently, the orchestrator SHALL merge findings that share a file, a line, and a rule identifier into one finding that keeps the highest severity among them.
**Now:** The orchestrator SHALL merge the findings of every reviewer that ran into one report: findings that share a file, a line, and a rule identifier into one finding (FR-293), and two findings from different reviewers that share a file and overlapping lines and that it judges the same defect into one finding, each merge keeping the highest severity and every rule identifier.
**Reason:** FR-357 extends FR-293 to every reviewer, `code-reviewer` included, and adds the cross-reviewer duplicate.

**Requirement refs:** FR-293, FR-357 | **Status:** PLANNED (lane-reviewers)

The steps and the stable-identifier rule of a merged finding are in design-lane-reviewers.md, section 2; the judgment is the orchestrator's (KL-16).
Each reviewer of a gate or a PR review run gets its own finding-id prefix in the prompt, the same in every round (`RV-F` for `reviewer`, `CR-F` for `code-reviewer`, `DD-F`, `TI-F`, and `AS-F` for the lane agents, `DR-F` for `document-reviewer`), so two reviewers of one pass never report the same id.
A merged finding takes the id of its part from the earliest round, and on a same-round tie the id of the part whose reviewer comes first in the order `reviewer`, `code-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, `document-reviewer`; the other ids stay as aliases.
On a re-review each reviewer gets in `<review-findings>` only the merged prior findings whose reviewer list names it, and owes a status entry only for those; it also gets the full merged prior set as read-only context (id, location, rule identifier), a fix-induced finding may cite any id in that context, and the design pass gets the full set.
A merged finding named by several reviewers is open when any named reviewer reports it open, fixed only when every named reviewer reports it fixed, and withdrawn only when every named reviewer withdraws it; `loopGuard` reads this merged status under the merged id.

##### Scenario: Duplicate finding across reviewers [FR-357]

- **GIVEN** in the same round `code-reviewer` reports finding CR-F1 (rule CR-01) at `src/parse.js:12` and `review-defect-depth` reports finding DD-F1 (rule DD-01) at `src/parse.js:11-13`, and the orchestrator judges them the same defect
- **WHEN** the orchestrator merges the reports
- **THEN** the merged report SHALL hold one finding CR-F1 at `src/parse.js:11-13` that keeps the rules CR-01 and DD-01, the alias DD-F1, and the higher catalog severity

##### Scenario: Finding from an earlier round keeps its id [FR-294]

- **GIVEN** `review-defect-depth` reported DD-F2 in round 1 and `reviewer` reports RV-F4 for the same defect in round 2
- **WHEN** the orchestrator merges the round 2 reports
- **THEN** the merged finding SHALL keep the id DD-F2, with RV-F4 as an alias

##### Scenario: Re-review sends each reviewer its own prior findings [FR-357]

- **GIVEN** a re-review pass after merged findings CR-F1 (reviewers `code-reviewer` and `review-defect-depth`) and TI-F1 (reviewer `review-test-integrity`)
- **WHEN** the orchestrator writes the prompt of `review-defect-depth`
- **THEN** its `<review-findings>` SHALL hold CR-F1 only, with the alias DD-F1, and the agent SHALL owe a status entry for CR-F1 only
- **AND** a status entry for CR-F1 SHALL NOT be rejected for carrying the rule CR-01 of another lane

##### Scenario: One reviewer fixed, the other open [FR-357]

- **GIVEN** merged finding CR-F1 names `code-reviewer` and `review-defect-depth`, and on a re-review `code-reviewer` reports it fixed and `review-defect-depth` reports it open
- **WHEN** the orchestrator merges the statuses
- **THEN** the merged status of CR-F1 SHALL be open, and `loopGuard` SHALL read open under CR-F1

##### Scenario: Different defects on one line [FR-357]

- **GIVEN** two reviewers report findings at `src/parse.js:12` that the orchestrator judges to be different defects
- **WHEN** the orchestrator merges the reports
- **THEN** the merged report SHALL hold both findings

The Scenarios Same finding from two lanes and Different lines stay.

#### Requirement 25: Keep reviewer tools read-only

**Was:** A Group B capability SHALL NOT add a write or shell tool to `reviewer` or `code-reviewer`; the `tools:` of each SHALL stay `Read, Grep, Glob, LSP`.
**Now:** A Group B capability SHALL NOT add a write or shell tool to `reviewer`, `code-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, or `document-reviewer`; the `tools:` of `reviewer` and `code-reviewer` SHALL stay `Read, Grep, Glob, LSP`, and the `tools:` of the four new agents SHALL list only tools from that set.
**Reason:** NFR-050 extends NFR-040 to the four new agents.

**Requirement refs:** NFR-040, NFR-050, NFR-027 | **Status:** PLANNED (lane-reviewers)

##### Scenario: New agent tools [NFR-050]

- **GIVEN** the four new agent files
- **WHEN** the `tools:` frontmatter of each is read
- **THEN** each SHALL list only tools from `Read, Grep, Glob, LSP`

The Scenarios Reviewer tools unchanged and Write path attempted stay and cover the four new agents.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-351, FR-361 | Change Log 2026-12-21: Requirement 33 | Lane-agent fixtures: TI-only identifiers; no DD identifier from the test-integrity agent; no TI-05, TI-06, or AS-04 on a planning document; incomplete report rejected |
| FR-352, FR-370 | Change Log 2026-12-21: Requirement 34 | `code-reviewer` lists every applicable `CR-` item at the Code Review gate and in a PR review run; one-lane dispatch includes `code-reviewer`; `reviewer` at the planning gate applies no document checklist |
| FR-360 to FR-363 | Change Log 2026-12-21: Requirement 35 | Type-by-path fixtures for each type, an unknown type, and a new type file; signal fixtures for an algorithmic design and a solutions-architecture spec; a report naming its checklist; a report missing one item rejected |
| FR-371, FR-306, FR-307, FR-310 to FR-315 | Change Log 2026-12-21: Requirement 36 | Precheck refuses an item with no catalog entry and names it; catalog severity applied to a new item; release-check test over all shipped checklists |
| FR-353, FR-368, NFR-051 | Change Log 2026-12-21: Requirement 37 | Scope-source fixtures: named spec, linked spec in the repository, linked spec the PR adds, PR description, code change, malformed scope-step answer, scope-step mode line, mode named inside the scratch file ignored; lane agent withholds in a PR review run with no known-limitations wrapper; security finding marked outside; hostile description cited by location |
| FR-288, FR-291, FR-354 | Change Log 2026-12-21: MODIFIED Requirement 1 | Lane-to-gate table read; Security and Testing gates dispatch no lane agent |
| FR-289, FR-370, SC-026 | Change Log 2026-12-21: MODIFIED Requirement 2 | Accounting check run over each of the six reviewer agents |
| FR-292, FR-356, NFR-041, SC-031 | Change Log 2026-12-21: MODIFIED Requirement 4 | `dispatchLimit` with caps 4 and 5; fifth held at the Code Review gate; dispatch counts recorded per setting |
| FR-293, FR-357 | Change Log 2026-12-21: MODIFIED Requirement 5 | Same-defect pair across reviewers merged with both rule ids; different defects on one line kept |
| NFR-040, NFR-050 | Change Log 2026-12-21: MODIFIED Requirement 25 | `tools:` of the six reviewer agents |
| UR-091, UR-092, UR-094, BR-025 | Change Log 2026-12-21 | Parent traceability (spec-orchestration-review-gates.md, Change Log 2026-12-21) |

### Known limitations

This change edits `agents/`, `skills/`, and `rules/` and names `hooks/lib/review-gate.js`, so FR-343 requires the section.
Each KL row repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the lane reviewers, document reviewer, and PR size limit (FR-343)", by its ID and restates no route, with an empty Anchor cell except KL-21, whose requirements entry names the anchor `specs/design-lane-reviewers.md`.
Requirement numbers in the table are those of this entry.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-13 | lane-sees-own-checklist | | As KL-13 (a lane agent sees only its own lane; Requirement 33) | As KL-13 |
| KL-14 | deselected-lane-unreviewed | | As KL-14 (a lane left out gets no lane agent; MODIFIED Requirement 1) | As KL-14 |
| KL-15 | pr-description-scope-text | | As KL-15 (the PR description as scope source is attacker-controlled; Requirement 37) | As KL-15 |
| KL-16 | contradiction-judged-by-model | | As KL-16 (same defect and contradiction are judged by a model; MODIFIED Requirement 5) | As KL-16 |
| KL-17 | document-signal-misjudgment | | As KL-17 (content signals are judged by a model; Requirement 35) | As KL-17 |
| KL-21 | CWE-1427 | `specs/design-lane-reviewers.md` | As KL-21 (a spec the PR adds or edits is the scope source as the PR has it, so a hostile PR can shape its own scope; Requirement 37) | As KL-21 |

## Change Log: 2026-12-23 (approval records)

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 as amended on 2026-12-23: FR-315 (section 2.98, statement and the scenarios Approved edit and Edit without approval), NFR-036 (section 3.2); NFR-047 and FR-327 in `docs/requirements/FR-NFR-assist-plugin.md`.
User decisions: `decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md` (FR-315 approvals change in wording only; no script reads them), and `decisions/20261223-09-approval-records-parse-each-record-separately.md` (the fix scope covers the remaining user-facing lines).
Release 1.18.1.
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).

### Direct edits in this pass (no behavior change)

- Requirement refs gain NFR-036, NFR-047, and FR-327.

### Body text this entry supersedes (applied at the next fold)

- RULE-014 reads "A checklist, catalog, or screening-rule change ships only with user approval, a decision record (a `decisions/` file once the per-decision layout is in effect), and `✓ LLM Security Clear`"; its example reads "A retirement with no decision record reads unapproved".
- Traceability, the FR-315, NFR-036 row: "Approved retirement with a `DECISIONS.md` entry accepted" reads "Approved retirement with a decision record accepted".
- Requirement 21, the inline flowchart node N (`:524`): "User approves with a `DECISIONS.md` entry?" reads "User approves with a decision record (a `decisions/` file or a `DECISIONS.md` entry)?". The source `spec-reviewer-feedback-loop.mmd` (node N) is edited and `spec-reviewer-feedback-loop.png` re-rendered with `mmdc` in this pass, so the inline copy catches up at the fold.

### Files that change with this entry

| File and lines | Change | Verified by |
|---|---|---|
| `plugins/assist-plugin/rules/severity-policy.md:5`, `:9-15` | Tell the user to record an approval as a `decisions/` record; `:15`, the sentence on what a check treats as approved, names both sources (a `decisions/` record or a `DECISIONS.md` entry) with each record parsed on its own, as `rules/assist-plugin-rule.md:634` does (spec-hooks-code-scan.md, Change Log 2026-12-23). The `Policy version` line stays `draft-4`: `draft-4` has no approval yet, so this wording edit raises no version | Read of the lines: each names a `decisions/` record, `:15` names both sources and per-record parsing, and `:7` still reads `draft-4` |
| `plugins/assist-plugin/rules/reviewer-checklists.md:7` | A checklist change needs a decision record, a `decisions/` file once the layout is in effect | Read of `:7`: it names a `decisions/` record |
| `plugins/assist-plugin/skills/do/references/review-protocol.md:106` | The approval goes in a `decisions/` record | Read of `:106`: it names a `decisions/` record |
| `plugins/assist-plugin/rules/assist-plugin-rule.md:158` | "`DECISIONS.md` holds the entry" reads "a decision record holds the approval", written only by the user or the orchestrator | Read of `:158`: it names a decision record in either source |
| `plugins/assist-plugin/rules/assist-plugin-rule.md:366` | The reviewer-checklists checklist item names a decision record | Read of `:366`: it names a decision record in either source |
| `plugins/assist-plugin/rules/assist-plugin-rule.md:376` | "Merge blocked if" names no decision record in `decisions/` or `DECISIONS.md` | Read of `:376`: it names both sources |
| `plugins/assist-plugin/scripts/reviewer-precision-report.js:15` | The header comment names a decision record (a `decisions/` file) | Read of `:15`: it names a `decisions/` file |
| `plugins/assist-plugin/scripts/reviewer-precision-report.js:187` | The checklist-change report heading names a decision record (a `decisions/` file) | Report run: the heading line names a `decisions/` file and no `DECISIONS.md` entry |

Every `rules/` and `skills/` line above carries `✓ LLM Security Clear` (NFR-036).

### ADDED Requirements

None.

### MODIFIED Requirements

#### Requirement 24: Change a reviewer checklist only by a user-approved edit

**Was:** A reviewer checklist SHALL change only through an edit the user approves and that has a `DECISIONS.md` entry, and no agent SHALL apply a change from the checklist-change report on its own.

**Now:** A reviewer checklist SHALL change only through an edit the user approves and that has a decision record (a `decisions/` file once the per-decision layout is in effect, else a `DECISIONS.md` entry), and no agent SHALL apply a change from the checklist-change report on its own.

**Reason:** FR-315 now names a decision record; `DECISIONS.md` is frozen (NFR-047), so a new approval is a `decisions/` file. The change is in wording only: no script reads an FR-315 approval, and the merge policy review judges it as before.

**Requirement refs:** FR-315, NFR-036, NFR-047, FR-327 | **Status:** PLANNED (approval-records, 1.18.1)

##### Scenario: Approved edit

- **GIVEN** the user approved retiring item TI-06 and a `decisions/` record holds the approval
- **WHEN** the merge policy review runs
- **THEN** the checklist edit SHALL be accepted

##### Scenario: Edit without approval

- **GIVEN** a diff that retires item TI-06 and no decision record of the approval in `decisions/` or `DECISIONS.md`
- **WHEN** the merge policy review runs
- **THEN** the review SHALL report the checklist edit as unapproved

These two Scenarios replace the main-body Scenarios of the same names.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-315, NFR-036 | Change Log 2026-12-23 (approval records): MODIFIED Requirement 24 | Merge policy review fixtures: a retirement approved in a `decisions/` record accepted; one with no record in either layout reported unapproved; the five user-facing lines (`rules/severity-policy.md:5` and `:9-15`, `rules/reviewer-checklists.md:7`, `skills/do/references/review-protocol.md:106`, `scripts/reviewer-precision-report.js:187`) name a `decisions/` record; the rendered `spec-reviewer-feedback-loop.png` node N names a decision record |

### Known limitations

This change edits `rules/` and `skills/` text, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID no entry uses.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-14 | model-judged-approval-record | | No script reads an FR-315 approval, so whether a decision record covers a checklist edit is judged by the merge policy reviewer, and a record worded loosely or filed under another name can be misread | Settled as a wording-only change; the edit also needs `✓ LLM Security Clear` (NFR-036), and the user approves each checklist edit |

## Change Log: 2026-12-23 (policy readiness)

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 as amended on 2026-12-23: FR-288 (section 2.71, the register label at `:1801` and its sentence at `:1803`), FR-306 and FR-307 (Requirement 18), FR-371 (section 2.141), FR-315 (section 2.98).
User decisions: `decisions/20261223-10-policy-readiness-register-copies-are-initial-content.md` (the register copy is initial content), `decisions/20261223-11-policy-readiness-malformed-catalog-stops-checklist-reviews.md` (a malformed or absent catalog stops a checklist review at its precheck), `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md` (the precheck and its exits are defined once for all six checklist settings, fixed now), `decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md` (the policy rises to draft-5; row C fails the step at the Pre-Test Code Review, Security, and Testing gates), and `decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md` (edits before a version first ships stay in it, and draft-5 first ships in 1.18.2; it confirms the row C outcome of -16 and keeps the Code Review Gate's existing row C exit).
Plan slug `policy-readiness-edits`.
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).
The precheck steps, the settings table, and the exits table are in [design-lane-reviewers.md](design-lane-reviewers.md), Change Log 2026-12-23 (policy readiness), "Section 5 precheck, replacement text"; this entry holds the behavior and cites the exit rows by their letters A to E.
No behavior change in code: the catalog-read command of `skills/do/references/dispatch.md:124-128` prints `[]` when the file is missing or `parseCatalog` returns null, and `parseCatalog` returns null for an empty text, a text over the size cap of 65,536 characters (`plugins/assist-plugin/hooks/lib/severity.js:55`, `:160`), and a malformed text (`:168-190`); only prose, code comments, and four test expectations change here (Files that change with this entry), and three more change in spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness).

### Direct edits in this pass (no behavior change)

- Requirement 1: the register line reads "Reviewer checklist register (initial content):" and one sentence after it states that the table is a copy of the FR-288 initial register with the Check cells worded as the live file words them (DD-09, TI-05, and TI-07 each omit one word "that" of FR-288) and the Applies-to cells as first written, and names the live checklist text (`rules/reviewer-checklists.md`, and for the FR-371 checklists `rules/code-review-checklist.md` and the `rules/document-checklist-*.md` files), changed only under FR-315; the table rows are unchanged.

### Body text this entry supersedes (applied at the next fold)

- Required data, the Lane checklists row: the Source cell reads "`rules/reviewer-checklists.md` (the live text; the register of Requirement 1 is its initial content)".
- Description, the last sentence of the second paragraph: "A catalog the strict reader discards as malformed, or an absent catalog, falls back to each reviewer's `severity` set from the approved severity-policy text" reads "When the catalog is absent, malformed, or over the size cap, a review that uses a checklist fails its precheck before any reviewer runs (MODIFIED Requirement 18), and a finding outside any checklist keeps each reviewer's `severity` set from the approved severity-policy text".
- RULE-010: ", and falls back to the reviewer's policy-set severity when the catalog is absent or malformed" reads "; when the catalog is absent, malformed, or over the size cap, a review that uses a checklist fails its precheck before any reviewer runs (step `failed`, `precondition-failed`), and a finding outside any checklist keeps the reviewer's policy-set severity"; the Applied at step cell reads "Requirement 18; design-lane-reviewers.md section 5".
- Error handling gains a row: "Severity catalog absent, malformed, or over the size cap, or the catalog read failed, at a review that uses a checklist | The precheck stops the review before any reviewer runs and its message names the cause and the item identifiers | Step `failed`, `precondition-failed`; no reviewer or `qa` dispatched (MODIFIED Requirement 18, Requirement 38)".
- Error handling gains a row: "A required checklist file missing at a checklist setting | The exit of precheck row C, D, or E for that setting | At the Pre-Test Code Review, Security, and Testing gates and in a PR review run the step fails `precondition-failed` with no reviewer or `qa` dispatched; at the Code Review and Planning Document Review gates the pass counts toward no approval (Requirement 38)".
- Requirement 18, Scenario "Unmapped high finding": the GIVEN reads "under a usable catalog, a finding with severity HIGH, confidence High, and no catalog rule or CWE identifier".
- Requirement 36, Scenario "Item without a catalog entry" (`:977-981`): the GIVEN reads "under a usable catalog (the catalog-read command prints a non-empty list), a `CR-` item, a document-checklist item, or a content-signal item with no severity-catalog entry"; a catalog that prints `[]` is MODIFIED Requirement 18.
- Requirement 36, "The precheck and its exits are in design-lane-reviewers.md, section 5." reads "The precheck and its exits are in design-lane-reviewers.md, section 5, and cover all six checklist settings (Requirement 38)."

### Files that change with this entry

Each line below states the old fallback, the old precheck, or the old policy version today; the change is wording only, in prose, code comments, and four test expectations (`:641`, `:661`, `:708`, and `:710` of `tests/skills/contracts-reviewer-machinery.test.js`); the `:668` expectation of that file, which pins `severity-policy.md:92`, and the two of `tests/docs/approval-records-wording.test.js` are rows of spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness).

| File and lines | Change | Verified by |
|---|---|---|
| `plugins/assist-plugin/skills/do/references/review-protocol.md:480` ("Prechecks") | The paragraph is replaced by the design replacement text in `/do` words: the precheck runs before the first reviewer dispatch of a pass (in a PR review run, after P8 and before P9) at the Pre-Test Code Review, Security, Testing, Code Review, and Planning Document Review gates and of a PR review run, and at no other gate except for a design pass; `/do` names a lane and the register path only in a pass of those six settings; the required files of each setting; a design pass at any gate that runs one, the OWASP for LLM Gate included, is prechecked before its dispatch with one required file, under rows A, B, and D: at the Planning Document Review gate the document-type checklist, gating its `document-reviewer`, and at every other gate `rules/code-review-checklist.md`, gating its `code-reviewer`; the catalog read is the `catalogRuleIds` command of dispatch.md ("Reading the reports"), the catalog is absent, malformed, or over the size cap exactly when it prints `[]`, and a non-zero exit, empty output, or output that is not a JSON array of identifier strings is a failed read with row A's outcome; the lookup runs the Grep tool in content mode over each required file and takes every identifier matching `^\|\s*([A-Z]{2,4}-\d{2})\s*\|`; a missing required file never passes the lookup; exits A to E per setting; the row A message names the cause and the item identifiers; `/do` tells the user in every case | Wording tests pin "Pre-Test Code Review, Security, Testing, Code Review, and Planning Document Review gates", "after P8 and before P9", "prints `[]`", "the catalog read failed", "Grep tool in content mode", the identifier pattern, "absent, malformed, or over the size cap", "never passes", "design pass", "OWASP for LLM Gate", and the `precondition-failed` exit of rows A, B, and C at the Pre-Test Code Review, Security, and Testing gates; the old "reads each checklist file the dispatch set names" is gone |
| `plugins/assist-plugin/skills/do/references/review-protocol.md:124` | "The lane, and the absolute path of the checklist register" reads "In a pass of one of the six checklist settings (Prechecks) only: the lane, and the absolute path of the checklist register"; the rest of the line is unchanged | Wording test: the bullet opens with "In a pass of one of the six checklist settings" |
| `plugins/assist-plugin/skills/do/references/dispatch.md:64` | "The lane (defect-depth, test-integrity, or architecture-safety) and the absolute path of the checklist register" reads "In a pass of one of the six checklist settings of review-protocol.md (Prechecks) only: the lane (defect-depth, test-integrity, or architecture-safety) and the absolute path of the checklist register"; the rest of the line is unchanged | Wording test: the bullet opens with "In a pass of one of the six checklist settings"; no OWASP for LLM Gate prompt text in `review-protocol.md` names the register path |
| `plugins/assist-plugin/rules/severity-policy.md:90` | "A catalog that is absent or does not follow the strict format of the file reads as no catalog: the reviewer's severity stands and nothing reads `unmapped`, as before the catalog." reads "A catalog that is absent, does not follow the strict format of the file, or is over the size cap reads as no catalog: a review that uses a checklist stops at its precheck before any reviewer runs (step `failed`, `precondition-failed`), and a finding outside any checklist keeps the reviewer's severity, with nothing read as `unmapped`." | Wording test: the line holds "stops at its precheck before any reviewer runs" and "outside any checklist"; the old "the reviewer's severity stands and nothing reads" is gone |
| `plugins/assist-plugin/skills/do/references/review-protocol.md:245` | The last sentence, "A catalog that is absent or malformed reads as no catalog, and the reviewer's severity stands.", reads "A catalog that is absent, malformed, or over the size cap stops a review that uses a checklist at its precheck (see Prechecks), and a finding outside any checklist keeps the reviewer's severity." | Wording test: the sentence holds both clauses; the old sentence is gone |
| `plugins/assist-plugin/rules/severity-catalog.yaml:17-18` | "makes the reader discard the whole file; the orchestrator then keeps each reviewer's severity as written." reads "makes the reader discard the whole file; a review that uses a checklist then stops at its precheck before any reviewer runs, and a finding outside any checklist keeps the reviewer's severity as written." | Wording test on the comment lines; `parseCatalog` over the edited file still returns a catalog (`tests/hooks/severity-catalog.test.js` passes unchanged) |
| `plugins/assist-plugin/hooks/lib/severity.js:36-37` (comment) | "so a malformed catalog yields null and the caller keeps each reviewer's severity as written (the existing behavior)" reads "so a malformed catalog yields null; the caller's precheck then stops a review that uses a checklist, and a finding outside any checklist keeps the reviewer's severity as written" | `tests/hooks/severity.test.js` and `tests/hooks/severity-catalog.test.js` pass unchanged; the diff touches comment lines only |
| `plugins/assist-plugin/hooks/lib/severity.js:157-158` (comment) | "(the caller falls back to the reviewer's severity)" reads "(the caller's precheck stops a checklist review; a finding outside any checklist keeps the reviewer's severity)" | Same as the row above |
| `plugins/assist-plugin/hooks/lib/severity.js:3` (comment) | "(version draft-4)" reads "(version draft-5)", the policy version this release raises (`decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`); the policy rows are in spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness) | Same as the row above |
| `tests/skills/contracts-reviewer-machinery.test.js:641` (and the test name at `:639`) | The expected text "A catalog that is absent or malformed reads as no catalog, and the reviewer's severity stands." reads "A catalog that is absent, malformed, or over the size cap stops a review that uses a checklist at its precheck (see Prechecks), and a finding outside any checklist keeps the reviewer's severity."; the test name's "an absent or malformed catalog leaves the reviewer's severity" reads "an absent, malformed, or oversize catalog stops a checklist review and a finding outside any checklist keeps the reviewer's severity" | The test passes against the edited `review-protocol.md:245` and fails against the old line |
| `tests/skills/contracts-reviewer-machinery.test.js:661` (and the test name at `:657`) | The expected text "A catalog that is absent or does not follow the strict format of the file reads as no catalog: the reviewer's severity stands and nothing reads unmapped" reads "A catalog that is absent, does not follow the strict format of the file, or is over the size cap reads as no catalog: a review that uses a checklist stops at its precheck before any reviewer runs (step failed, precondition-failed), and a finding outside any checklist keeps the reviewer's severity, with nothing read as unmapped"; the test name's "a catalog with no usable file means no catalog" reads "a catalog with no usable file stops a checklist review" | The test passes against the edited `severity-policy.md:90` and fails against the old line |
| `tests/skills/contracts-reviewer-machinery.test.js:708` | The case-sensitive expected text "The lane, and the absolute path of the checklist register, <base>/../../rules/reviewer-checklists.md" reads "In a pass of one of the six checklist settings (Prechecks) only: the lane, and the absolute path of the checklist register, <base>/../../rules/reviewer-checklists.md"; the test name at `:707` is unchanged | The test passes against the edited `review-protocol.md:124` and fails against the old line, whose capital "The lane" no longer appears |
| `tests/skills/contracts-reviewer-machinery.test.js:710` | The case-sensitive expected text "The lane (defect-depth, test-integrity, or architecture-safety) and the absolute path of the checklist register" reads "In a pass of one of the six checklist settings of review-protocol.md (Prechecks) only: the lane (defect-depth, test-integrity, or architecture-safety) and the absolute path of the checklist register" | The test passes against the edited `dispatch.md:64` and fails against the old line |
| `tests/hooks/severity-catalog.test.js:12` (comment) | "discarded whole, so the caller keeps each reviewer's severity as written" reads "discarded whole; the caller's precheck then stops a review that uses a checklist, and a finding outside any checklist keeps the reviewer's severity as written" | The test file passes unchanged; the diff touches the comment only |

Every `rules/`, `skills/`, and `hooks/` line above carries `✓ LLM Security Clear` (NFR-036).
No other edit is needed in `dispatch.md`: its `:79` already defers to the Prechecks paragraph, and the precheck reuses its `:124-128` command unchanged.
The catalog comment edit changes no value; the policy version still rises to `draft-5` in this release, for the policy wording and the seven lowered catalog values (`decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`, which supersedes the draft-4 part of `decisions/20261223-13-policy-readiness-catalog-values-and-policy-wording.md`), so no wording edit of this entry needs a version of its own: edits made before draft-5 first ships in 1.18.2 stay in it (`decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md`).

### ADDED Requirements

#### Requirement 38: Run the checklist and catalog precheck at every checklist setting

Before the first reviewer dispatch of a pass at the Pre-Test Code Review, Security, Testing, Code Review, and Planning Document Review gates and of a PR review run (in a PR review run, after P8 and before P9), `/do` SHALL run the checklist and catalog precheck of design-lane-reviewers.md section 5 and apply the exit that the precheck's exits table gives the setting, with no model judgment; before the dispatch of an FR-300 design pass at any gate that runs one, the OWASP for LLM Gate included, `/do` SHALL run the precheck with the design pass's one required file and apply rows A, B, and D to its reviewer, where at the Planning Document Review gate the file is the document-type checklist the gate names (for example `rules/document-checklist-spec.md`) and the reviewer is `document-reviewer`, and at every other gate that runs a design pass the file is `rules/code-review-checklist.md` and the reviewer is `code-reviewer` (planning-gate carve-out: version 1.8, `decisions/20261231-02-document-reviewer-runs-planning-gate-design-pass.md`); and `/do` SHALL run no other precheck at any other gate.

**Requirement refs:** FR-371, FR-370, FR-306, FR-300, FR-288, FR-291 | **Status:** PLANNED (policy-readiness-edits) | **Changes:** `skills/do/references/review-protocol.md:124` and `:480`, `skills/do/references/dispatch.md:64` (Files that change with this entry)

This Requirement extends spec-orchestration-review-gates.md, Requirement 32 (Change Log 2026-12-21), from the Code Review and Planning Document Review gates to the six settings; that Requirement's Scenarios stay true (spec-orchestration-review-gates.md, Change Log 2026-12-23 (policy readiness)).
A review that uses a checklist is a pass in one of those six settings; the setting decides it, through the lane-to-gate table (`skills/do/references/review-protocol.md:98-102`) and the reviewer set of each gate, and never the paths a prompt names.
`/do` names a lane and the register path in a gate prompt only in a pass of one of the six settings, so an OWASP for LLM Gate prompt names neither; `rules/llm-security-checklist.md` has no catalog entries.
The catalog read is the `catalogRuleIds` command of `skills/do/references/dispatch.md:124-128`; the catalog is absent, malformed, or over the size cap exactly when that command prints `[]` (row A), and a non-zero exit, empty output, or output that is not a JSON array of identifier strings is a failed read that takes row A's outcome.
The lookup runs the Grep tool in content mode over each required file and takes every identifier that a line of the file matches with `^\|\s*([A-Z]{2,4}-\d{2})\s*\|` (the release-test pattern, `tests/hooks/severity-catalog-checklists.test.js:38`), so every item of the file counts, not only the items of the pass's own lane.
A required checklist file that is missing contributes no identifier and never passes the identifier lookup by having none: its own row (C, D, or E) applies.
A design pass (FR-300) at any gate that runs one, the six settings and the OWASP for LLM Gate included, is prechecked on its own before its dispatch: at the Planning Document Review gate its one required file is the document-type checklist the gate names (for example `rules/document-checklist-spec.md`), the precheck gates its `document-reviewer`, and rows A, B, and D apply analogously (version 1.8, `decisions/20261231-02-document-reviewer-runs-planning-gate-design-pass.md`); at every other gate that runs a design pass, its one required file is `rules/code-review-checklist.md`, the precheck gates its `code-reviewer`, and rows A, B, and D apply as at the Code Review Gate; at each gate, rows A and B fail the step and row D leaves the design pass's report counting toward no approval.
At the Pre-Test Code Review, Security, and Testing gates rows A, B, and C each dispatch no `reviewer` or `qa` and fail the step `failed`, `precondition-failed`, the outcome rows A and B have at the Code Review Gate (row C at these three gates confirmed by the user, `decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`, clarified by `decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md`, under which the Code Review Gate keeps its existing row C exit); the other settings keep the exits design-lane-reviewers.md section 5 gave them before this entry, with row A taking the outcome of row B, because a list of `[]` holds no identifier.
In every exit `/do` tells the user; the message of row A names the cause (`rules/severity-catalog.yaml` absent, malformed, or over the size cap, or the catalog read failed) and the item identifiers of the required files, never the item text, so FR-371's naming rule holds under row A as under row B.

##### Scenario: Oversize catalog stops the Security Gate

- **GIVEN** a `rules/severity-catalog.yaml` over 65,536 characters, so the catalog-read command prints `[]`, and a Security Gate pass on a code change
- **WHEN** `/do` runs the precheck before the first dispatch
- **THEN** `/do` SHALL dispatch no `reviewer` and the step SHALL read `failed`, `precondition-failed`
- **AND** the message SHALL name `rules/severity-catalog.yaml` as absent, malformed, or over the size cap and SHALL name the item identifiers of `rules/reviewer-checklists.md` (DD, TI, and AS), with no item text

##### Scenario: Catalog read fails

- **GIVEN** a Code Review Gate pass whose catalog-read command exits non-zero, or prints nothing, or prints text that is not a JSON array of identifier strings
- **WHEN** `/do` runs the precheck
- **THEN** `/do` SHALL dispatch no reviewer, the step SHALL read `failed`, `precondition-failed`, and the message SHALL state that the catalog read failed

##### Scenario: Design pass at the Security Gate with the code-review checklist missing

- **GIVEN** a usable catalog, no `rules/code-review-checklist.md`, and a Security Gate that reaches the FR-300 design pass
- **WHEN** `/do` runs the precheck for the design pass
- **THEN** `/do` SHALL dispatch the design pass, its `code-reviewer` report SHALL count toward no approval, and the Review field SHALL record "code-review checklist missing"

##### Scenario: Lane checklists missing at the Pre-Test Code Review Gate

- **GIVEN** a usable catalog, no `rules/reviewer-checklists.md`, and a Pre-Test Code Review Gate pass
- **WHEN** `/do` runs the precheck
- **THEN** `/do` SHALL dispatch no `reviewer`, the step SHALL read `failed`, `precondition-failed`, and the message SHALL read "lane checklists missing"

##### Scenario: Lane checklists missing at the Testing Gate

- **GIVEN** a usable catalog, no `rules/reviewer-checklists.md`, and a Testing Gate pass
- **WHEN** `/do` runs the precheck
- **THEN** `/do` SHALL dispatch no `qa` and the step SHALL read `failed`, `precondition-failed`

##### Scenario: Missing file never passes the lookup

- **GIVEN** a usable catalog and a Security Gate whose `rules/reviewer-checklists.md` is missing, so the lookup has no identifier to fail
- **WHEN** `/do` runs the precheck
- **THEN** the precheck SHALL NOT pass and `/do` SHALL dispatch no `reviewer`

##### Scenario: OWASP for LLM Gate runs no precheck

- **GIVEN** an OWASP for LLM Gate pass whose prompt names `rules/llm-security-checklist.md`, and a catalog-read command that prints `[]`
- **WHEN** `/do` prepares the dispatch of the gate's own reviewer (not a design pass)
- **THEN** `/do` SHALL run no precheck and SHALL dispatch the gate's reviewer with a prompt that names no lane and no register path

##### Scenario: Design pass at the OWASP for LLM Gate

- **GIVEN** an OWASP for LLM Gate that reaches the FR-300 design pass, a usable catalog, and no `rules/code-review-checklist.md`
- **WHEN** `/do` prepares the design pass's dispatch
- **THEN** `/do` SHALL run the precheck for the design pass with `rules/code-review-checklist.md` as its one required file
- **AND** `/do` SHALL dispatch the design pass, its `code-reviewer` report SHALL count toward no approval, and the Review field SHALL record "code-review checklist missing" (row D)

##### Scenario: Lane checklists missing at the Code Review Gate keeps its exit

- **GIVEN** a usable catalog, no `rules/reviewer-checklists.md`, and a Code Review Gate pass with the defect-depth lane selected
- **WHEN** `/do` runs the precheck
- **THEN** `/do` SHALL dispatch `code-reviewer` only, the pass SHALL count toward no approval, and the Review field SHALL record "lane checklists missing"

### MODIFIED Requirements

#### Requirement 18: Take severity from the catalog

**Was:** When the catalog is absent or the strict reader discards it as malformed, the orchestrator keeps each reviewer's `severity` set from the approved severity-policy text (`rules/severity-policy.md`) as in FR-240.

**Now:** When the catalog is absent, malformed, or over the size cap, the orchestrator SHALL stop a review that uses a checklist at its precheck before any reviewer runs (step `failed`, `precondition-failed`, no reviewer or `qa` dispatched; a PR review run ends at P15), and SHALL record a finding outside any checklist with the reviewer's `severity` set from the approved severity-policy text (`rules/severity-policy.md`) as in FR-240.

**Reason:** The DD, TI, and AS items need a catalog entry under FR-306 and the identifier lookup of the precheck (design-lane-reviewers.md section 5, step 3), and the `CR-`, document-checklist, and content-signal items need one under FR-371 (Requirement 36); an absent, malformed, or oversize catalog holds no entry, so precheck row A stops the review, as the lookup already does at the settings it ran in before this entry.
FR-307 `unmapped` applies only under a usable catalog: with none, `resolveSeverity` keeps the reviewer's severity and marks nothing `unmapped` (`hooks/lib/severity.js:213-214`; `rules/severity-policy.md:90`).
The statement of Requirement 18 (catalog severity and `unmapped`) is unchanged.

**Requirement refs:** FR-306, FR-307, FR-371 | **Status:** PLANNED (policy-readiness-edits)

"A review that uses a checklist", "absent, malformed, or over the size cap", and the precheck message mean what Requirement 38 defines: a pass in one of the six checklist settings, the catalog-read command printing `[]` (a failed read takes the same outcome), and the row A message that names the cause and the item identifiers.

##### Scenario: Malformed catalog stops a checklist review

- **GIVEN** a `rules/severity-catalog.yaml` that `parseCatalog` discards as malformed and a Code Review gate whose dispatch set uses `rules/code-review-checklist.md`
- **WHEN** `/do` runs the precheck before the first dispatch
- **THEN** `/do` SHALL dispatch no reviewer and the step SHALL read `failed`, `precondition-failed`

##### Scenario: Absent catalog stops a PR review run

- **GIVEN** no `rules/severity-catalog.yaml` and a PR review run past P8
- **WHEN** `/do` runs the precheck
- **THEN** the run SHALL end at P15 `failed`, `precondition-failed`, with no reviewer dispatched at P9 and nothing posted

##### Scenario: Finding outside any checklist with no usable catalog

- **GIVEN** a catalog-read command that prints `[]` and an OWASP for LLM Gate pass of the gate's own reviewer (no design pass), which runs no precheck, holding a finding with no checklist rule identifier and no CWE identifier that the reviewer wrote as HIGH
- **WHEN** the orchestrator records the finding
- **THEN** the recorded severity SHALL read HIGH, the finding SHALL NOT read `unmapped`, and no catalog note SHALL be added

These three Scenarios replace the main-body Scenario "Catalog discarded as malformed"; the Scenario "Catalog severity applied" stays, and "Unmapped high finding" stays with its GIVEN read under a usable catalog (Body text this entry supersedes).
The Security Gate case is a Scenario of Requirement 38.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-371, FR-370, FR-306, FR-300, FR-288, FR-291 | Change Log 2026-12-23 (policy readiness): Requirement 38 | Unit tests: the `catalogRuleIds` command prints `[]` for a missing file and for empty, malformed, and over-cap text (`parseCatalog` returns null for each); a unit case runs the command with a `severity.js` path that does not exist and checks the non-zero exit and empty output that `/do` reads as a failed read (the failed-read rule itself is prompt text, pinned by the wording tests below); the identifier pattern over each shipped checklist yields the same set as `tests/hooks/severity-catalog-checklists.test.js`. Wording tests on `review-protocol.md:480`, `:124`, and `dispatch.md:64` as Files that change with this entry lists them, including the edited expectations at `:708` and `:710` of `tests/skills/contracts-reviewer-machinery.test.js`; the Code Review Gate row C text unchanged |
| FR-306, FR-307, FR-371 | Change Log 2026-12-23 (policy readiness): MODIFIED Requirement 18 | Unit tests: `catalogEntry(null, id)` returns null for every identifier of every shipped checklist; `resolveSeverity(finding, null)` keeps the reviewer's severity with source `no-catalog` and `unmapped` false. Wording tests: each line of Files that change with this entry holds its new wording, and the edited expectations at `:641` and `:661` of `tests/skills/contracts-reviewer-machinery.test.js` pass |
| FR-288, FR-315 | Change Log 2026-12-23 (policy readiness): Direct edits | Spec read at the planning gate (spec text, no test): the register line reads initial content, the next sentence describes the copy and names the live checklist files, and the table rows are unchanged |

### Known limitations

This change edits `skills/`, `rules/`, and `hooks/` text, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID this spec does not use (SKL-15 is retired, design-lane-reviewers.md section 8).

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-16 | catalog-defect-stops-checklist-reviews | | One malformed line in `rules/severity-catalog.yaml`, or a catalog over the size cap, makes the catalog-read command print `[]`, so every pass in the six checklist settings, and every design pass, stops at its precheck until the catalog is fixed (MODIFIED Requirement 18, Requirement 38) | Settled by the user (`decisions/20261223-11-policy-readiness-malformed-catalog-stops-checklist-reviews.md`, `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md`); the row A message names `rules/severity-catalog.yaml` as absent, malformed, or over the size cap before any reviewer runs, where a fallback would record checklist findings with no catalog severity |

## Change Log: 2026-12-31

**Source:** FR-NFR-harness-governance.md v1.8 (2026-12-31, Draft; Group B extension 4, planning review gate coverage): the FR-295, FR-298, FR-299, and FR-300 amendments (sections 2.78, 2.81, 2.82, 2.83), FR-390 (section 2.160), and FR-391 (section 2.161); `decisions/20261231-01-unanchored-confirming-approval-at-planning-gate.md`, `decisions/20261231-02-document-reviewer-runs-planning-gate-design-pass.md`; `docs/rca/rca-review-gate-spec-misses-20261231.md` (causes C1, C2). This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval). The gate pass rule for the confirming review and the whole-set re-review prompt are in spec-orchestration-review-gates.md (Change Log 2026-12-31, Requirements 39 and 40); the confirming-review prompt construction is in spec-orchestration-dispatch.md (Change Log 2026-12-31); this entry holds the reviewer-side behavior.

The two-approval rule and the cap of 10 are unchanged. The confirming review is a reviewer behavior at the Planning Document Review gate only; FR-300's design pass changes who runs it there, not the design pass itself.

### Direct edits in this pass (no behavior change)

- Requirement refs gain FR-390 and FR-391.

### ADDED Requirements

#### Requirement 39: Read the whole spec set and return only new findings in a confirming review

In a confirming review at the Planning Document Review gate the `reviewer` and `document-reviewer` agents SHALL read every file of the feature's spec set on the current revision and SHALL return only new findings, from a prompt that carries no prior findings, no diff, no changed-paths list, and no required sites and that carries the known-limitation and disputed-point blocks and the superseded-text field (spec-orchestration-review-gates.md, Requirement 43); `/do` matches each returned finding to a prior finding id from its own settlement record.

**Requirement refs:** FR-390, FR-391, FR-303, UR-082, UR-083 | **Status:** Draft | **Changes:** `agents/reviewer.md` and `agents/document-reviewer.md` (the confirming-review reading and the new-findings-only output); `skills/do/references/review-protocol.md` (the confirming-review prompt)

A confirming reviewer reads the whole spec set, not the last diff; it marks no prior finding fixed, open, or withdrawn and writes no finding-status table, because the prompt carries no prior findings (the matching to prior ids is `/do`'s, spec-orchestration-review-gates.md, Requirement 39).
It still examines every artifact path the dispatch names before `approved` (FR-303, Requirement 15), and lists an unread file in `skipped` (spec-orchestration-agents.md, Change Log 2026-12-31).

##### Scenario: Confirming reviewer reads the whole set [FR-390]

- **GIVEN** a confirming-review dispatch whose prompt names every file of the spec set and carries no prior findings, diff, changed-paths list, or required sites
- **WHEN** `reviewer` or `document-reviewer` reports
- **THEN** the report SHALL hold only new findings and no prior-finding status table

##### Scenario: New finding matched by /do [FR-390]

- **GIVEN** a confirming review that returns a finding matching a prior finding
- **WHEN** `/do` reads the report
- **THEN** the reviewer SHALL have returned it as a new finding, and `/do` SHALL record it under the prior finding id (spec-orchestration-review-gates.md, Requirement 39)

### MODIFIED Requirements

#### Requirement 7: Give every prior finding a status on a re-review

**Was:** (main body, with the 2026-12-16 security-withdrawal additions of design-scoped-review.md section 1 unchanged) On a re-review the reviewer SHALL give each prior finding exactly one status of fixed, open, or withdrawn with a one-line reason, and SHALL mark every other finding as new.
**Now:** On a re-review the reviewer SHALL give each prior finding exactly one status of fixed, open, or withdrawn with a one-line reason, and SHALL mark every other finding as new; a delta-scoped re-review prompt SHALL NOT instruct the reviewer to narrow or drop a prior finding that the current revision has not resolved; and a confirming review (Requirement 39) carries no prior findings and gives no such statuses.
**Reason:** FR-295 is amended (version 1.8): re-review never narrows (RCA cause C1, where a delta prompt told a reviewer to leave a line alone that the revision had not resolved), and FR-390 makes the confirming review carry no prior-finding statuses. The 2026-12-16 security-withdrawal rule and the withdrawn-reason vocabulary (design-scoped-review.md section 1) are unchanged.

**Requirement refs:** FR-295, FR-390, FR-391 | **Status:** Draft

The Scenarios Statuses given and Prior finding without a status stay for a delta-scoped re-review; neither applies to a confirming review, which owes no statuses.

##### Scenario: Prior finding not narrowed [FR-295]

- **GIVEN** a prior finding the current revision has not resolved
- **WHEN** `/do` writes the delta-scoped re-review prompt
- **THEN** the prompt SHALL NOT instruct the reviewer to narrow or drop that finding

#### Requirement 10: List the changed paths on a re-review dispatch

**Was:** On a re-review the dispatch SHALL list the paths changed since the previous pass, and a first review (rework count 0) SHALL carry no changed-path list.
**Now:** On a delta-scoped re-review the dispatch SHALL list the paths changed since the previous pass; a first review (rework count 0) and a confirming review (Requirement 39) SHALL carry no changed-path list.
**Reason:** FR-298 is amended (version 1.8): a confirming review receives no changed-paths list, because it reads the whole set and not the last diff (FR-390).

**Requirement refs:** FR-298, FR-390 | **Status:** Draft

The Scenarios Paths listed and First review stay; a confirming review carries no changed-path list as a first review carries none.

#### Requirement 11: Mark a fix-induced finding

**Was:** On a re-review the reviewer SHALL mark a finding as `fix-induced`, with the identifier of the prior finding, when a change made since the previous pass causes it; an unrelated new defect SHALL read new.
**Now:** On a delta-scoped re-review the reviewer SHALL mark a finding as `fix-induced`, with the identifier of the prior finding, when a change made since the previous pass causes it; an unrelated new defect SHALL read new; a confirming review (Requirement 39) marks no finding `fix-induced`, because it returns only new findings and receives no prior findings or diff.
**Reason:** FR-299 is amended (version 1.8): the fix-induced mark rests on prior findings and the diff, which a confirming review does not receive (FR-390).

**Requirement refs:** FR-299, FR-390 | **Status:** Draft

The Scenarios Fix causes a new defect and Unrelated new defect stay for a delta-scoped re-review.

#### Requirement 12: Run a design pass after repeated fix-induced findings

**Was:** When the configured number (provisional default 2) of consecutive re-reviews of one gate, counted since the last design pass of that gate, each return a fix-induced finding, the orchestrator SHALL run one code-reviewer pass over the whole artifact before it dispatches another fix pass, and the count SHALL restart at zero after each design pass.
**Now:** When the configured number (provisional default 2) of consecutive re-reviews of one gate, counted since the last design pass of that gate, each return a fix-induced finding, the orchestrator SHALL run one whole-artifact design pass before it dispatches another fix pass, and the count SHALL restart at zero after each design pass: `document-reviewer` over the whole spec set with its document-type checklist at the Planning Document Review gate, and `code-reviewer` at every other gate.
**Reason:** FR-300 is amended (version 1.8, raised from SHOULD to SHALL to match FR-300) and the design pass at the Planning Document Review gate runs `document-reviewer` in place of `code-reviewer` (`decisions/20261231-02-document-reviewer-runs-planning-gate-design-pass.md`); the design-pass precheck is Requirement 38 and the streak reset is FR-300. The provisional count of two is unchanged (OQ-17).

**Requirement refs:** FR-300, FR-360, FR-349 | **Status:** Draft

##### Scenario: Design pass at the Planning Document Review gate [FR-300]

- **GIVEN** pass 2 and pass 3 of a Planning Document Review gate each return a fix-induced finding
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHALL dispatch one `document-reviewer` design pass over the whole spec set with its document-type checklist, not `code-reviewer`

##### Scenario: Design pass at a code gate [FR-300]

- **GIVEN** pass 2 and pass 3 of a Security Gate each return a fix-induced finding
- **WHEN** the orchestrator plans the next step
- **THEN** the orchestrator SHALL dispatch one `code-reviewer` pass over the whole artifact

The Scenarios Two fix-induced passes, One fix-induced pass, Configured count of 3, Streak restarts after a design pass, and Second design pass after a new streak stay, now reading SHALL and the per-gate reviewer above.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-390, FR-391 | Change Log 2026-12-31: Requirement 39 | Confirming-reviewer-reads-the-whole-set and new-finding-matched scenarios |
| FR-295 | Change Log 2026-12-31: MODIFIED Requirement 7 | Prior-finding-not-narrowed scenario; the delta-scoped status scenarios stay |
| FR-298 | Change Log 2026-12-31: MODIFIED Requirement 10 | A confirming-review dispatch carries no changed-path list |
| FR-299 | Change Log 2026-12-31: MODIFIED Requirement 11 | A confirming review marks no finding fix-induced |
| FR-300 | Change Log 2026-12-31: MODIFIED Requirement 12 | Design pass at the Planning Document Review gate runs `document-reviewer`; a code gate runs `code-reviewer`; both now SHALL |

### Known limitations

This change edits `agents/` and `skills/` text and names the review-fix loop that `hooks/lib/review-gate.js` records, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID this spec does not use.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-17 | confirming-review-no-status-carry | | A confirming review returns only new findings and owes no prior-finding statuses (Requirement 39), so a prior finding the confirming review does not re-surface is not re-confirmed by it; `/do`'s match to prior ids and the anchored re-reviews carry the status history. | The confirming review is the unanchored whole-set read FR-390 adds on top of the anchored re-reviews, not a replacement for them; the anchored re-reviews keep the per-finding status record (Requirement 7). |
