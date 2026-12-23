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
