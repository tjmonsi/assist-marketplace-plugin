# spec-decisions-layout

## Metadata

| Field | Value |
|---|---|
| **Feature** | DECISIONS.md per-decision layout: frozen legacy log, `decisions/` directory, generated index |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | None |
| **Requirement refs** | BR-012, UR-019, UR-064, FR-016, FR-041, FR-042, FR-188, FR-191, FR-327, FR-328, NFR-047, UR-088, FR-339, FR-237, FR-244, NFR-036 |
| **Feature type** | General (Policy and Tooling) |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Baseline: PLANNED, no release number (`docs/requirements/FR-NFR-assist-plugin.md:5476`, section C.15).
Paths that start with `skills/`, `hooks/`, or `scripts/` are relative to `plugins/assist-plugin/`; `DECISIONS.md`, `decisions/`, and `.agent/` are relative to the repository root.
The migration algorithm lives in [design-decisions-layout.md](design-decisions-layout.md); this spec holds the behaviour and the scenarios and does not restate the algorithm (FR-324).

## Description

The existing `DECISIONS.md` is frozen as the legacy canonical log: it is never rewritten, reformatted, or appended to, and it stays byte-identical to its frozen state (FR-327, NFR-047).
Each new architectural decision is written as one file `decisions/<ID>.md`, and a generated index lists every decision file (FR-327).
The one-time migration generates one per-decision file under `decisions/` for each entry in the frozen log and writes the index; `/do` or the user runs it, because every subagent is denied `decisions/**` (FR-327, FR-328).
The feature exists so a decision is a small addressable file rather than a line in a long append-only log, so the write bar protects new decisions the way it protects `DECISIONS.md` (FR-328), and so every `DECISIONS.md:N` citation already in the requirements and specs keeps resolving against the unchanged frozen file (NFR-047).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | `/do` records a decision | FR-016, FR-041, FR-042, FR-188, or a `FR-NFR-harness-governance.md` decision-record rule fires |
| One-time run | The migration | `/do` or the user runs the generator once after the write bar protects `decisions/**` (FR-328) |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Frozen legacy log | `DECISIONS.md` | Markdown | Read-only after the freeze; the migration's only source |
| New decision content | `/do` at an approval, waiver, or architectural answer | Markdown | Written to `decisions/<ID>.md` |
| Decision files | `decisions/*.md` | Markdown | One file per decision; each written once |
| Generated index | `decisions/index.md` | Markdown | Regenerated from the set of decision files |
| Freeze commit | The commit that freezes `DECISIONS.md` | Git ref | NFR-047 diffs against it |

## Decision-id format

A decision id is `YYYYMMDD-NN-<slug>`, where `YYYYMMDD` is the decision date, `NN` is a two-digit sequence number within that date starting at `01`, and `<slug>` is a lowercase kebab-case summary of the decision heading, for example `20261213-01-task-planner-edit-tool`.
A new decision takes the current date and the next free `NN` for that date; a migrated legacy entry takes the date of its heading, its order within that date, and a slug from its heading text.
The id is unique across `decisions/`, so a reader resolves a decision from a citation without opening the file.

### Requirement: The legacy log is frozen and byte-identical

The existing `DECISIONS.md` SHALL be frozen as the legacy canonical log, SHALL NOT be rewritten, reformatted, or appended to, and SHALL stay byte-identical to its frozen state after the per-decision layout takes effect.

**Requirement refs:** FR-327, NFR-047, FR-112 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5842-5858` (FR-327); `:6181` (NFR-047); FR-112 keeps protecting `DECISIONS.md`

The freeze is measured against the freeze commit: `git diff <freeze-commit> -- DECISIONS.md` is empty (NFR-047; `docs/requirements/FR-NFR-assist-plugin.md:6181`).
A commit that changes `DECISIONS.md` after the freeze is a breach of NFR-047 and is reported.
`fsa-write-bar` still denies every subagent a write of `DECISIONS.md` (FR-112; spec-hooks-fsa-write-bar.md, Requirement: Protected paths for every subagent).

#### Scenario: Legacy citation still resolves

- **GIVEN** a requirement that cites `DECISIONS.md:50`
- **WHEN** a reader opens `DECISIONS.md` at line 50
- **THEN** the line SHALL hold the same text as before the layout took effect

#### Scenario: Frozen log unchanged after migration

- **GIVEN** the migration has run
- **WHEN** `git diff <freeze-commit> -- DECISIONS.md` runs
- **THEN** it SHALL print nothing

#### Scenario: A change to the frozen log is a breach

- **GIVEN** a commit that appends a line to `DECISIONS.md` after the freeze
- **WHEN** the diff against the freeze commit is read
- **THEN** it SHALL show a change and the commit SHALL be reported as a breach of NFR-047

### Requirement: New decisions are written as per-decision files

The `/do` skill SHALL write each new decision as `decisions/<ID>.md` and SHALL NOT append to `DECISIONS.md`, including each decision that FR-016, FR-041, FR-042, FR-188, or a `FR-NFR-harness-governance.md` rule records.

**Requirement refs:** FR-327, FR-016, FR-041, FR-042, FR-188 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5842-5858` (FR-327, the new-decisions and redirect statements)

After the layout takes effect the append target in FR-016, FR-041, FR-042, and FR-188 is `decisions/<ID>.md`, and the "Missing file" scenario of FR-042 (create `DECISIONS.md`) no longer applies (FR-327; `docs/requirements/FR-NFR-assist-plugin.md:5853`).
Those requirements are not rewritten; this requirement is the reading rule for them.
Each `decisions/<ID>.md` is written once and is never modified afterward (the append-only rule of the directory); a correction is a new decision file that supersedes the earlier one and cites it.
Only the main-session `/do` or the user writes `decisions/**`; a subagent is denied it (FR-328; spec-hooks-fsa-write-bar.md).

#### Scenario: New decision after the layout takes effect

- **GIVEN** the user approves a plan that records an architectural decision
- **WHEN** `/do` records approval
- **THEN** `/do` SHALL write `decisions/<ID>.md`, SHALL update the index, and SHALL NOT change `DECISIONS.md`

#### Scenario: Waiver record redirected

- **GIVEN** the user answers Skip spec-first (FR-041)
- **WHEN** `/do` records the waiver
- **THEN** `/do` SHALL write the waiver record to `decisions/<ID>.md` and SHALL NOT append to `DECISIONS.md`

#### Scenario: An existing decision file is never modified

- **GIVEN** an existing `decisions/20261213-01-task-planner-edit-tool.md`
- **WHEN** a later decision revises it
- **THEN** `/do` SHALL write a new `decisions/<ID>.md` that cites the earlier file and SHALL leave the earlier file byte-identical

### Requirement: The index lists every decision file and is regenerated

The plugin SHALL generate an index of the decision files at `decisions/index.md`, the index SHALL list every decision file including each new one, and the index SHALL be regenerated whenever a decision file is added.

**Requirement refs:** FR-327 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5846-5848` (FR-327, the index and index-complete statements)

The index is `decisions/index.md`, a generated file with one row per decision, each row holding the id, the date, the heading, and, for a migrated entry, its source line range in the frozen log.
The regeneration trigger is a write of a new `decisions/<ID>.md`: `/do` regenerates the index in the same step it writes the new decision, and the one-time migration writes the index for the legacy set.
A reader (and the requirements that read decisions, FR-022, FR-024, FR-073, FR-188, FR-191) consults `decisions/index.md` to find a decision by date, id, or heading, then opens the named file; the frozen `DECISIONS.md` is read for a legacy `DECISIONS.md:N` citation.
The index is the one file in `decisions/` that is overwritten on regeneration; each per-decision file is write-once (NFR-047 applies only to the frozen `DECISIONS.md`, not to the generated index).

#### Scenario: Index complete after a new decision

- **GIVEN** `decisions/` holds N decision files and `/do` writes one more
- **WHEN** `/do` regenerates the index
- **THEN** `decisions/index.md` SHALL list N+1 entries, the new one included

#### Scenario: Reader consults the index

- **GIVEN** a reader needs the decision that settled the task-planner Edit tool
- **WHEN** the reader opens `decisions/index.md`
- **THEN** the index SHALL name the decision file and the reader SHALL open that file

### Requirement: The migration is generated from the frozen log and run by the orchestrator or the user

The one-time migration SHALL generate one `decisions/<ID>.md` file for each entry in the frozen `DECISIONS.md`, SHALL write the index from those files, SHALL preserve each entry's text, and SHALL be run by `/do` or by the user, because every subagent is denied `decisions/**` (FR-328).

**Requirement refs:** FR-327, FR-328, NFR-047 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5845-5858` (FR-327, the layout, generated, and migration-run statements)

A subagent MAY build the generator and the write-bar protections, and `/do` or the user runs the one-time migration after the protections are live (FR-327; `docs/requirements/FR-NFR-assist-plugin.md:5855`).
The generator reads the frozen log, splits it into per-decision entries, assigns each an id by the decision-id format, writes `decisions/<ID>.md` with the entry's preserved text and a `Source: DECISIONS.md:A-B` header line that records its line range in the frozen log, and writes the index.
The frozen log is never edited by the migration, so every `DECISIONS.md:N` citation stays valid (NFR-047).
The migration algorithm, including the entry-split rule and the slug derivation, is in [design-decisions-layout.md](design-decisions-layout.md).

#### Scenario: Legacy entries generated

- **GIVEN** a frozen `DECISIONS.md` with N entries
- **WHEN** the generator runs
- **THEN** `decisions/` SHALL hold N per-decision files and the index SHALL list N entries

#### Scenario: Migration run by a subagent is denied

- **GIVEN** a subagent that tries to write a generated file under `decisions/`
- **WHEN** the write bar evaluates it
- **THEN** the hook SHALL deny it (FR-328; spec-hooks-fsa-write-bar.md)

#### Scenario: Preserved text and source header

- **GIVEN** a frozen entry at `DECISIONS.md:640-643`
- **WHEN** the generator writes its file
- **THEN** `decisions/<ID>.md` SHALL hold the entry's text and a `Source: DECISIONS.md:640-643` header, and `DECISIONS.md:640-643` SHALL read the same text as before

## Algorithmic steps

Start-to-end data flow of the layout, from the frozen log through the generated files to a reader.
Source: [spec-decisions-layout-flow.mmd](spec-decisions-layout-flow.mmd).
The migration algorithm is in [design-decisions-layout.md](design-decisions-layout.md).

```mermaid
flowchart TD
  FR[("Frozen DECISIONS.md (byte-identical, NFR-047)")] --> GEN["Migration: split into entries, assign ids, preserve text"]
  GEN --> DF[("decisions/ID.md, one per entry, write-once")]
  GEN --> IDX[("decisions/index.md: id, date, heading, source range")]
  NEW["/do records a new decision"] --> W["Write decisions/new-ID.md"]
  W --> DF
  W --> RG["Regenerate decisions/index.md"]
  RG --> IDX
  DF --> READ["Reader or FR-022/024/073/188/191 consult the index, open the file"]
  IDX --> READ
  FR --> CITE["Legacy DECISIONS.md:N citation resolves against the frozen file"]
```

![DECISIONS.md per-decision layout data flow](spec-decisions-layout-flow.png)

Rendered with `mmdc -i specs/spec-decisions-layout-flow.mmd -o specs/spec-decisions-layout-flow.png`.
The `.mmd` source is the record; re-render it after any edit.

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| A write would modify `DECISIONS.md` after the freeze | Denied for a subagent (FR-112); reported as an NFR-047 breach for any committed change | The frozen file stays byte-identical |
| A subagent write of `decisions/**` | Denied by `fsa-write-bar` (FR-328) | The orchestrator or the user writes it |
| A correction to an existing decision | Write a new decision file that cites the earlier one | The earlier file stays byte-identical |
| The migration runs twice | The generator writes the same ids and overwrites the index only | Per-decision files are write-once; the index is regenerated |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-327, NFR-047 | Requirement: The legacy log is frozen and byte-identical | `git diff <freeze-commit> -- DECISIONS.md` empty after migration; a post-freeze change reported as a breach; `DECISIONS.md:50` unchanged |
| FR-327 | Requirement: New decisions are written as per-decision files | A new decision and a waiver written to `decisions/<ID>.md` with no change to `DECISIONS.md`; an existing decision file left byte-identical |
| FR-327 | Requirement: The index lists every decision file and is regenerated | Index holds N+1 entries after a new decision; a reader finds a decision through the index |
| FR-327, FR-328 | Requirement: The migration is generated from the frozen log and run by the orchestrator or the user | N frozen entries become N files and N index rows; a subagent write of `decisions/**` denied; preserved text and source header |

## Change Log: 2026-12-16

Delta for the feature-scoped review gates (plan slug `scoped-review`), from `docs/requirements/FR-NFR-harness-governance.md` version 1.5 (Draft).
The full entry (source, requirements with scenarios and the record example, traceability) is in [design-scoped-review.md](design-scoped-review.md), section 4.
The Known limitations table of this entry is the last subsection below, and gates read it from this file only.

- ADDED: "A known-limitation record carries the feature key" (FR-339, FR-346) and "A known limitation is revoked only by a superseding record" (FR-339, FR-327, NFR-047).
- MODIFIED: None.
- REMOVED: None.
- Direct edits: Status Draft -> Review; Requirement refs gain UR-088 and FR-339.

### Known limitations

The records feed the review gates of a feature that edits `skills/`, so FR-343 requires the section.
Each row except SKL-1 and SKL-2 repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the feature-scoped review gates (FR-343)", by its ID; every Anchor cell is empty.
The rows SKL-1 and SKL-2 are spec-only: the requirements hold no such entries, so they take IDs they do not use (spec-skills-requirements-specs.md, Change Log 2026-12-16, Requirement: Templates gain the Known limitations section).
The requirements cited in the table are those of this entry and of spec-orchestration-review-gates.md (design-scoped-review.md, sections 4 and 2).

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-4 | user-answer-trusted | | As KL-4 (a record covers its class at its anchor; Requirement: A known-limitation record carries the feature key, FR-339) | As KL-4 |
| KL-10 | feature-slug-reach | | As KL-10 (records are selected by feature slug; Requirement: A known-limitation record carries the feature key, FR-339) | As KL-10 |
| SKL-1 | migrated-record-duplicate | | A record that `scripts/migrate-decisions.js` copied from `DECISIONS.md` exists in both layouts, so the wrapper counts it twice (spec-orchestration-review-gates.md, Requirement 20, Records row), and a `Supersedes:` line that names the legacy heading leaves the migrated copy in the wrapper (Requirement: A known limitation is revoked only by a superseding record) | Rare case; a record-identity map between the layouts would add machinery out of proportion |
| SKL-2 | legacy-title-collision | | Two known-limitation entries of one class at two anchors on one date can carry the same legacy heading title, so a `Supersedes:` line that names that date and title is ambiguous (Requirement: A known limitation is revoked only by a superseding record) | Rare case; the legacy file is frozen and a unique legacy id would add machinery out of proportion |

## Change Log: 2026-12-23 (approval records)

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 as amended on 2026-12-23: FR-237 (section 2.24, statement, Origin, and its scenarios), FR-244 (section 2.31), NFR-036 (section 3.2), D-2 and D-4 (section 4); FR-327, FR-328, and NFR-047 in `docs/requirements/FR-NFR-assist-plugin.md`.
User decisions: `decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md` and `decisions/20261223-08-approval-records-profile-opt-out-records-in-decisions.md`.
Release 1.18.1.
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).
The readers are specified in spec-hooks-code-scan.md (the promotion gate) and spec-hooks-health-check.md (the undecided-profile report), each Change Log 2026-12-23.
The draft-4 approval is out of scope.

### Direct edits in this pass (no behavior change)

- Requirement refs gain FR-237, FR-244, and NFR-036.

### Body text this entry supersedes (applied at the next fold)

- Decision-id format, after the second sentence: "A file in `decisions/` whose name does not match this format, `index.md` included, is not a decision record, and a reader of decision records ignores it. A severity-policy approval takes the slug `severity-policy-approved`."
- Required data, the Decision files row: "One file per decision; each written once" reads "One file per decision, named by the decision-id format; each written once; a severity-policy approval is one kind (Requirement: A severity-policy approval is a decision record)".
- Algorithmic steps: the reader node gains "`promote-rule.js` (FR-237) and the health check (FR-244) read the matching `decisions/` files and the frozen `DECISIONS.md`"; the `.mmd` source and its PNG are edited and re-rendered at the fold, not in this pass.

### ADDED Requirements

#### Requirement: A severity-policy approval is a decision record

While the per-decision layout is in effect, a severity-policy approval SHALL be written as `decisions/YYYYMMDD-NN-severity-policy-approved.md` holding the heading line `## YYYY-MM-DD: Severity policy approved` with the approval date, a `Policy version: draft-N` line naming the approved version, the policy file path `plugins/assist-plugin/rules/severity-policy.md`, and the line `Approved by: user`, and only the user or the `/do` orchestrator SHALL write it.

**Requirement refs:** FR-237, FR-327, FR-328, NFR-047 | **Status:** PLANNED (approval-records, 1.18.1)

The heading line is the one `scripts/promote-rule.js` matches, at level 2, so a record carries it outside any fenced block (spec-hooks-code-scan.md, Change Log 2026-12-23, MODIFIED Requirement: Promotion gate).
The record follows the decision-id format and the write-once rule: a second approval on the same date takes the next free `NN`, and a later approval is a new file, never an edit of an earlier one.
`/do` regenerates `decisions/index.md` in the same step, as for every new decision.
Every subagent is denied the write (FR-328), and in a project where the layout is in effect `DECISIONS.md` gains no approval entry (NFR-047).
The layout is in effect once `decisions/index.md` exists or `DECISIONS.md` does not exist (`skills/do/references/decision-records.md:14`); in a legacy project where it is not, the approval is appended to `DECISIONS.md` as an entry with the same heading line and body lines, and the readers still read it there (Requirement: Readers of decision records read both layouts).
`rules/severity-policy.md:5` and `:9-15`, `rules/reviewer-checklists.md:7`, and `skills/do/references/review-protocol.md:106` tell the user to record an approval as a `decisions/` record.
The policy version stays `draft-4`: `draft-4` has no approval yet, so that wording edit raises no version.

##### Scenario: New approval written as a decision file

- **GIVEN** the per-decision layout is in effect and the user approves `severity-policy.md` at version `draft-3` on 2026-12-23
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL write `decisions/20261223-NN-severity-policy-approved.md`, with `NN` the next free number for that date, holding `## 2026-12-23: Severity policy approved`, `Policy version: draft-3`, the policy file path, and `Approved by: user`
- **AND** `/do` SHALL regenerate `decisions/index.md` and SHALL NOT change `DECISIONS.md`

##### Scenario: Policy approved in a decisions file

- **GIVEN** that record exists and the policy file states version `draft-3`
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed (FR-237)

##### Scenario: Subagent writes an approval record

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it writes `decisions/20261223-09-severity-policy-approved.md`
- **THEN** `fsa-write-bar` SHALL deny the write (FR-328; spec-hooks-fsa-write-bar.md)

##### Scenario: Legacy project appends the approval

- **GIVEN** a project with a `DECISIONS.md` and no `decisions/index.md`, and the user approves `severity-policy.md` at version `draft-3`
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL append an entry headed `## <date>: Severity policy approved` that names the policy file path and `draft-3` to `DECISIONS.md` and SHALL write no `decisions/` file
- **AND** `promote-rule.js` SHALL read that entry and the switch SHALL succeed with a complete baseline at or above 90%

#### Requirement: Readers of decision records read both layouts

A reader that decides an outcome from decision records, the promotion gate of FR-237 and the undecided-profile report of FR-244, SHALL read each file directly in `decisions/` whose name matches the decision-id format, excluding `decisions/index.md`, together with the frozen `DECISIONS.md`, and SHALL ignore a file whose name does not match.

**Requirement refs:** FR-237, FR-244, FR-327, NFR-047, NFR-036 | **Status:** PLANNED (approval-records, 1.18.1)

The readers never write either source.
A migrated `decisions/` file that duplicates a `DECISIONS.md` entry gives the same outcome as the entry alone, so the migration never changes a reader's result (SKL-1 of Change Log 2026-12-16 names the review-gate case, where the wrapper counts the copy twice).
With no `decisions/` folder a reader reads `DECISIONS.md` alone, and with no `DECISIONS.md` it reads `decisions/` alone.
Each reader's handling of an unreadable file is in its own spec: the promotion gate stops with exit 2 and writes nothing, and the report-only health check records no disablement from it.
A write-guard narrowing needs a decision record in either layout first (NFR-036, D-2); no script reads that record.

##### Scenario: Misnamed decisions file

- **GIVEN** the only approval of the current policy version is in `decisions/severity-policy-approved.md`
- **WHEN** `promote-rule.js` collects approval records
- **THEN** it SHALL ignore the file and refuse the switch with the missing-policy reason

##### Scenario: Migrated duplicate

- **GIVEN** the migration copied the `DECISIONS.md` approval of the current policy version into `decisions/`
- **WHEN** a rule is switched to blocking
- **THEN** the outcome SHALL be the same as with one approval

##### Scenario: Decision recorded in a decisions file

- **GIVEN** the HIPAA profile is off and a `decisions/` file named `YYYYMMDD-NN-slug.md` has a heading that names HIPAA and the opt-out
- **WHEN** the health check runs
- **THEN** the report SHALL NOT list the disablement as lacking a decision record (FR-244)

##### Scenario: Frozen log unchanged by the readers

- **GIVEN** both readers have run
- **WHEN** `git diff <freeze-commit> -- DECISIONS.md` runs
- **THEN** it SHALL print nothing

### MODIFIED Requirements

None.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-237, FR-328 | Change Log 2026-12-23 (approval records): Requirement: A severity-policy approval is a decision record | A recorded approval yields the named file, an index row, and no `DECISIONS.md` change; the promotion succeeds against it; a subagent write is denied; in a legacy project with no `decisions/index.md` the approval is a `DECISIONS.md` entry the promotion reads |
| FR-237, FR-244, NFR-047 | Change Log 2026-12-23 (approval records): Requirement: Readers of decision records read both layouts | A misnamed file ignored; a migrated duplicate gives the one-approval outcome; an opt-out in a `decisions/` file clears the health finding; the frozen-log diff stays empty |

### Known limitations

The records feed `scripts/promote-rule.js` and the health-check hook, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID this spec does not use.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-3 | CWE-345 | decisions | A reader trusts the text of a matching `decisions/` file, so the `Approved by: user` line is a claim the main session writes, not a proof of the user's approval | Every subagent is denied `decisions/**` (FR-328), the orchestrator writes a record only on the user's answer, and `DECISIONS.md` carried the same trust before |

## Change Log: 2026-12-23 (policy readiness)

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 as amended on 2026-12-23: FR-237 (section 2.24); FR-327 and NFR-047 in `docs/requirements/FR-NFR-assist-plugin.md`.
User decisions: `decisions/20261223-14-policy-readiness-approval-binds-a-content-hash.md` (the record carries a content hash of the policy file; it supersedes `decisions/20261223-12-policy-readiness-optional-policy-commit-line.md`, whose commit line and commit-first rule are dropped), `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md` (the record also carries a hash of the severity catalog, both read in one command with the policy version), `decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md` (this release raises the policy to `draft-5`, superseding the part of `decisions/20261223-13-policy-readiness-catalog-values-and-policy-wording.md` that kept `draft-4` current; in this repository's own records `draft-2` stays the last approved version, and the policy text states no approval state), `decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md` (any change to the policy or the catalog in a release after a version first shipped raises the draft number; edits before a version first ships stay in it; `draft-5` first ships in 1.18.2; it supersedes the in-place edit rule of -13), and `decisions/20261223-18-policy-readiness-no-in-place-edit-rule-enforced-by-review-only.md` (the -17 rule has no script or release test; only an edit made through `/do` gets review).
Plan slug `policy-readiness-edits`.
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).
No change to `scripts/promote-rule.js`: it matches an approval heading with `APPROVAL_HEADING` (`plugins/assist-plugin/scripts/promote-rule.js:62`, applied at `:180`), checks that the entry body names `severity-policy.md` and the whole version token (`:164-168`), and runs an entry body to the next `## ` heading (`:172-186`), so an added body line changes no result.

### Body text this entry supersedes (applied at the next fold)

- Requirement: A severity-policy approval is a decision record, the sentence at `:260`, "The policy version stays `draft-4`: `draft-4` has no approval yet, so that wording edit raises no version.", reads "Release 1.18.1 kept the version at draft-4; this release raises it to draft-5."

### Files that change with this entry

Three test expectations change with this entry: `tests/docs/approval-records-wording.test.js:86` and `:234`, and `tests/skills/contracts-reviewer-machinery.test.js:668`.

| File and lines | Change | Verified by |
|---|---|---|
| `plugins/assist-plugin/skills/do/references/decision-records.md`, Severity-policy approval records section | States the approval-hash command text, its output check, the question with the path, version, and both hashes, the second run, the two failure paths, and the `Policy sha256:` and `Catalog sha256:` lines in the record form and the legacy form | The unit test and wording tests of Traceability added |
| `plugins/assist-plugin/rules/severity-policy.md`, the approval entry form | Gains the `Policy sha256:` and `Catalog sha256:` lines after the `Policy version` line, and one sentence that `/do` computes both and rechecks them before the write | Wording test: both lines in the form |
| `CHANGELOG.md`, the 1.18.2 section | A note: "approvals of draft-4 no longer match; record an approval of draft-5" (through `/do`), because this release raises the policy version | Wording test: the 1.18.2 section holds "approvals of draft-4 no longer match; record an approval of draft-5" |
| `plugins/assist-plugin/rules/severity-policy.md:5` (Status) | The version history gains "and version draft-5 lowers seven catalog values and edits the policy wording"; "after the user records that heading for draft-4" reads "after the user records that heading for draft-5"; the two history sentences "The user approved this policy at draft-1 in `DECISIONS.md` under "2026-10-30: Severity policy approved", and re-approved draft-2 under "2026-10-31: Severity policy approved". The user then re-approved the policy under FR-237 with the catalog added (D-14) in `DECISIONS.md` under "2026-11-25: Resolve evaluation-harness and reviewer-machinery follow-ups", and settled in the entry "2026-11-25: Implement the evaluation harness (Group A) and reviewer machinery (Group B)" that the catalog is this repo's own deterministic data file." read as this repository's history: "In this plugin's repository, the user approved draft-1 in DECISIONS.md under "2026-10-30: Severity policy approved" and draft-2 under "2026-10-31: Severity policy approved"; the D-14 entry ("2026-11-25: Resolve evaluation-harness and reviewer-machinery follow-ups") approved activating the catalog and is not an approval record. The entry "2026-11-25: Implement the evaluation harness (Group A) and reviewer machinery (Group B)" settled that the catalog is this repo's own deterministic data file."; one sentence is added: "Whether a version is approved is decided only by the `Severity policy approved` records in each project's `decisions/` and `DECISIONS.md`; this file does not state it."; the phrase "reads both `decisions/` records and `DECISIONS.md`" stays; the policy text states no approval state, because a later approval would make such a sentence false and fixing it would need a new version | Wording test: the Status line holds "version draft-5" and the sentence "Whether a version is approved is decided only by the `Severity policy approved` records in each project's `decisions/` and `DECISIONS.md`; this file does not state it.", the history sentence that opens "In this plugin's repository, the user approved draft-1", and no "records that heading for draft-4", no "last approved version", no "The user approved this policy", and no "re-approved the policy"; `tests/docs/approval-records-wording.test.js:109-112` passes unchanged |
| `plugins/assist-plugin/rules/severity-policy.md:15` | "(`draft-4` above)" reads "(the version on the Policy version line above)", so no later version raise needs an edit there; "Editing this file after approval raises the version; the old approval then no longer covers it." reads "Any change to this file or to `rules/severity-catalog.yaml` in a release after a policy version first shipped raises the version, and edits before a version first ships stay in it (a version first ships in the release whose `plugin.json` version is the first to carry it), so a released version is never edited in place, and while that rule is kept an approval of a released version matches only the text it approved; every `rules/` edit made through a `/do` build step passes the OWASP for LLM gate; an edit made outside `/do` (a hand edit, a direct commit, a merged outside pull request, or a `/bump` release commit) gets no review, and only the hash lines of an approval record show it." | Wording test: the line holds "the version on the Policy version line above", "never edited in place", "first to carry it", and "gets no review", and names no `draft-N` literal (no match for `draft-[0-9]`); the phrases `tests/docs/approval-records-wording.test.js:103-107` pins on this line ("A check treats the policy as approved only when", `decisions/`, `DECISIONS.md`, and "parsed on its own") stay, so that test passes unchanged |
| `plugins/assist-plugin/rules/severity-policy.md:92` | "It raises the policy version and needs the re-approval that FR-237 requires." reads "In a release after the current version first shipped, it raises the policy version (a released version is never edited in place) and needs the re-approval that FR-237 requires." | `tests/skills/contracts-reviewer-machinery.test.js:668` (its row below) |
| `tests/skills/contracts-reviewer-machinery.test.js:668` | The expected text after "is a change to this policy." reads "In a release after the current version first shipped, it raises the policy version (a released version is never edited in place) and needs the re-approval that FR-237 requires."; the test name at `:665` is unchanged | The test passes against the edited `severity-policy.md:92` and fails against the old line |
| `plugins/assist-plugin/rules/severity-catalog.yaml:6-7` (comment) | "Editing this file raises the policy version and needs the re-approval entry that FR-237 requires." reads "Editing this file in a release after the current policy version first shipped raises the policy version (a released version is never edited in place) and needs the re-approval entry that FR-237 requires." | Wording test on the comment lines; `parseCatalog` over the edited file still returns a catalog (`tests/hooks/severity-catalog.test.js` passes unchanged) |
| `plugins/assist-plugin/rules/severity-policy.md:7` | "**Policy version:** draft-4" reads "**Policy version:** draft-5" | `tests/docs/approval-records-wording.test.js:86` (its row below) |
| `plugins/assist-plugin/skills/do/references/decision-records.md:150` (example block) | "Policy version: draft-4" reads "Policy version: draft-5"; the hash lines of the first row follow it | `tests/docs/approval-records-wording.test.js:234` (its row below) |
| `tests/docs/approval-records-wording.test.js:86` (and the test name at `:85`) | The expected pattern `/^\*\*Policy version:\*\* draft-4$/m` reads `/^\*\*Policy version:\*\* draft-5$/m` and its message reads "the Policy version line reads draft-5"; the test name's "the version stays draft-4" reads "the version is draft-5", and its trace bracket "spec-reviewer-machinery.md Files that change with this entry" reads "spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness)" | The test passes against the edited `severity-policy.md:7` and fails against the old line |
| `tests/docs/approval-records-wording.test.js:234` | The expected text "Policy version: draft-4" reads "Policy version: draft-5" | The test passes against the edited `decision-records.md:150` and fails against the old line |

Every `rules/` and `skills/` line above carries `✓ LLM Security Clear` (NFR-036).

### ADDED Requirements

None.

### MODIFIED Requirements

#### Requirement: A severity-policy approval is a decision record

**Was:** While the per-decision layout is in effect, a severity-policy approval SHALL be written as `decisions/YYYYMMDD-NN-severity-policy-approved.md` holding the heading line `## YYYY-MM-DD: Severity policy approved` with the approval date, a `Policy version: draft-N` line naming the approved version, the policy file path `plugins/assist-plugin/rules/severity-policy.md`, and the line `Approved by: user`, and only the user or the `/do` orchestrator SHALL write it.

**Now:** The statement above stands, and the record MAY carry the lines `Policy sha256: <policy-hash>` and `Catalog sha256: <catalog-hash>`, each hash 64 lowercase hexadecimal characters; `/do` SHALL take both hashes and the policy version from one run of the approval-hash command, SHALL show the policy file path, the version, and both hashes in the approval question, SHALL run the command again just before the write, SHALL write the record with both lines only when the second run succeeds and the version and both hashes are unchanged, SHALL otherwise write nothing and ask the question again with the values of a new run, and SHALL ask no approval question when the first run fails.

**Reason:** The lines record the policy and catalog text at approval time, where the version line names only a label; no script compares them with the current files. The catalog is hashed because a catalog value is part of the policy (`rules/severity-catalog.yaml:6-7`). A commit line is dropped: in a project that installs the plugin the policy file sits in the plugin cache outside any git checkout, and a commit made between the question and the answer could name text the user never saw (`decisions/20261223-14-policy-readiness-approval-binds-a-content-hash.md`, `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md`).

**Requirement refs:** FR-237, FR-327, NFR-047 | **Status:** PLANNED (policy-readiness-edits)

The approval-hash command is one `node -e` command, written in the style of `skills/do/references/dispatch.md:127` (each path double-quoted as `"${CLAUDE_PLUGIN_ROOT}/rules/..."`, as at `dispatch.md:127`; no `sha256sum` and no `Get-FileHash`), that reads `"${CLAUDE_PLUGIN_ROOT}/rules/severity-policy.md"` and `"${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"` once each and prints three lines: the SHA-256 of the policy bytes, the SHA-256 of the catalog bytes, both in lowercase hexadecimal, and the `Policy version` value parsed from the same policy bytes by the pattern of `scripts/promote-rule.js:63`.
The command exits non-zero when either read fails or the version pattern does not match the policy bytes.
`skills/do/references/decision-records.md` holds the command text.
The policy file is the copy `promote-rule.js` reads when it runs from `${CLAUDE_PLUGIN_ROOT}/scripts/` (`POLICY_FILE`, `plugins/assist-plugin/scripts/promote-rule.js:55`), and the catalog file is the copy the catalog-read command of `dispatch.md:127` reads; the record still names the path `plugins/assist-plugin/rules/severity-policy.md`.
`/do` takes the hashes and the version only from that command's output, never from file text, a subagent result, or a message.
`/do` accepts a run only when it exits 0 and prints exactly three lines, lines 1 and 2 each 64 lowercase hexadecimal characters and line 3 a version token (one run of non-space characters, the capture of `promote-rule.js:63`); any other result is a failed run.
A failed first run asks no approval question, and `/do` tells the user why; a failed second run, just before the write, writes nothing, tells the user why, and asks the question again from a new first run.
The two lines sit in the record body after the `Policy version: draft-N` line, outside any fenced block, in the order policy then catalog, each with its fixed prefix followed by the 64 characters and nothing else on the line.
Every approval record `/do` writes carries both lines.
The lines are optional for the parser: `scripts/promote-rule.js` ignores them and checks no hash, and a record without them (the records already written, or one the user writes by hand) still parses and gives the same promotion outcome.
In a legacy project the `DECISIONS.md` entry carries the same lines under the same rule (Requirement: Readers of decision records read both layouts).
`skills/do/references/decision-records.md` (the Severity-policy approval records section) and `rules/severity-policy.md` (the approval entry form) state the lines, the question, and the recheck; the policy version rises to `draft-5` in this release (`decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`), so an approval of `draft-4` no longer matches, and a released version is never edited in place (`decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md`).

##### Scenario: Hashes shown and written

- **GIVEN** the per-decision layout is in effect and the approval-hash command prints `<policy-hash>`, `<catalog-hash>`, and `draft-5`
- **WHEN** `/do` asks the approval question, the user approves, and the second run prints the same three values
- **THEN** the question SHALL have shown the policy file path, `draft-5`, `<policy-hash>`, and `<catalog-hash>`
- **AND** `decisions/20261223-NN-severity-policy-approved.md` SHALL hold `Policy sha256: <policy-hash>` and then `Catalog sha256: <catalog-hash>` after the `Policy version: draft-5` line, with the heading line, the policy file path, and `Approved by: user`

##### Scenario: Policy or catalog changed between question and write

- **GIVEN** `/do` showed `<policy-hash-1>`, `<catalog-hash-1>`, and `draft-5` in the approval question, and before the write the policy file, the catalog file, or the version line changes
- **WHEN** `/do` runs the approval-hash command again before the write
- **THEN** `/do` SHALL write no approval record and no index row
- **AND** `/do` SHALL ask the approval question again with the new hashes and version

##### Scenario: Hash command fails before the question

- **GIVEN** `"${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"` is missing, or the policy file has no line the version pattern matches, so the first run of the approval-hash command exits non-zero
- **WHEN** `/do` prepares the approval question
- **THEN** `/do` SHALL ask no approval question, SHALL write no approval record, and SHALL tell the user why

##### Scenario: Hash command fails at the recheck

- **GIVEN** the user approved after a first run whose three values the question showed, and the second run exits non-zero or prints a line 1 or 2 that is not 64 lowercase hexadecimal characters
- **WHEN** `/do` checks the second run before the write
- **THEN** `/do` SHALL write no approval record and no index row, SHALL tell the user why, and SHALL ask the approval question again

##### Scenario: Record with the lines promotes as before

- **GIVEN** an approval record that holds `Policy sha256: <policy-hash>` and `Catalog sha256: <catalog-hash>` and names the current policy version
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed, the same as for a record without the lines

##### Scenario: Old record without the lines still promotes

- **GIVEN** an approval record with no `Policy sha256:` or `Catalog sha256:` line, written before this change or by hand, that names the current policy version
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed and the record SHALL NOT be refused for the missing lines

##### Scenario: New approval written as a decision file

- **GIVEN** the per-decision layout is in effect and the user approves `severity-policy.md` at version `draft-3` on 2026-12-23, with the second run of the approval-hash command printing the values shown in the question
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL write `decisions/20261223-NN-severity-policy-approved.md`, with `NN` the next free number for that date, holding `## 2026-12-23: Severity policy approved`, `Policy version: draft-3`, `Policy sha256: <policy-hash>`, `Catalog sha256: <catalog-hash>`, the policy file path, and `Approved by: user`
- **AND** `/do` SHALL regenerate `decisions/index.md` and SHALL NOT change `DECISIONS.md`

##### Scenario: Legacy project appends the approval

- **GIVEN** a project with a `DECISIONS.md` and no `decisions/index.md`, and the user approves `severity-policy.md` at version `draft-3`, with the second run of the approval-hash command printing the values shown in the question
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL append an entry headed `## <date>: Severity policy approved` that names the policy file path, `draft-3`, `Policy sha256: <policy-hash>`, and `Catalog sha256: <catalog-hash>` to `DECISIONS.md` and SHALL write no `decisions/` file
- **AND** `promote-rule.js` SHALL read that entry and the switch SHALL succeed with a complete baseline at or above 90%

The last two Scenarios replace the main-body Scenarios of the same names; "Policy approved in a decisions file" and "Subagent writes an approval record" stay.

### REMOVED Requirements

None.

### Traceability added

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-237, FR-327 | Change Log 2026-12-23 (policy readiness): MODIFIED Requirement: A severity-policy approval is a decision record | Record with the lines promotes as before, Old record without the lines still promotes: `judge()` unit tests, a record with both hash lines and one with neither both pass the policy check. Hashes shown and written, Policy or catalog changed between question and write, Hash command fails before the question, Hash command fails at the recheck, New approval written as a decision file, Legacy project appends the approval (the `/do` behavior is prompt text): a unit test runs the approval-hash command text from `decision-records.md` on fixture files and checks its three output lines against Node's `crypto` hashes and the version line, and checks a non-zero exit for a missing file and for a policy with no version line; wording tests pin in `decision-records.md`, Severity-policy approval records section, the phrases `Policy sha256: `, `Catalog sha256: `, the double-quoted `"${CLAUDE_PLUGIN_ROOT}/rules/` paths, the output check (64 lowercase hexadecimal characters, a version token), the question that shows the path, version, and both hashes, "asks no approval question" for a failed first run, the second run before the write, and "writes nothing and asks again", and in `severity-policy.md` both lines of the approval entry form; the edited expectations at `:86` and `:234` of `tests/docs/approval-records-wording.test.js` pin `draft-5` in `severity-policy.md:7` and in the `decision-records.md` example block; wording tests pin the never-edited-in-place rule at `severity-policy.md:15`, at `:92` (the edited expectation at `tests/skills/contracts-reviewer-machinery.test.js:668`), and at `severity-catalog.yaml:6-7`, and no `draft-N` literal at `severity-policy.md:15` |

### Known limitations

The record feeds `scripts/promote-rule.js` and the lines are described in `skills/` and `rules/` text, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID this spec does not use.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-4 | CWE-345 | decisions | No script reads the `Policy sha256:` or `Catalog sha256:` line or compares it with the current file, so a wrong hash is a claim the main session writes, and an edit to the policy or the catalog that keeps the `Policy version` line leaves an old record matching text the user never saw; `promote-rule.js` matches only the version token. The rule of `decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md` that a released version is never edited in place is enforced only by review and by the hash lines, which show a change to a reader who compares them: every `rules/` edit made through a `/do` build step passes the OWASP for LLM gate; an edit made outside `/do` (a hand edit, a direct commit, a merged outside pull request, or a `/bump` release commit) gets no review. No script or release test checks the rule, so an in-place edit that gets no review, or that review misses, leaves an approval of that version matching changed text. A version first ships in the release whose `plugins/assist-plugin/.claude-plugin/plugin.json` version is the first to carry that policy version | Settled as optional and ignored by the parser (`decisions/20261223-14-policy-readiness-approval-binds-a-content-hash.md`, `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md`); the user accepted the enforcement limit of the -17 rule, with review limited to edits made through `/do` (`decisions/20261223-18-policy-readiness-no-in-place-edit-rule-enforced-by-review-only.md`); under the -17 rule any change to the policy or the catalog in a release after a version first shipped raises the draft number, so an approval of a released version matches only the text it approved while the rule is kept, as this release shows by raising the policy to `draft-5` so that an approval of `draft-4` recorded under 1.18.0 or 1.18.1 no longer matches (`decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`); an edit between the question and the write is caught by the second run; the hash lines record the policy and catalog text at approval time, so a reader can compare them with the current files by hand; SKL-3 already covers the trust in the record text |
