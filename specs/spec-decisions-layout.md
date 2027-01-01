# spec-decisions-layout

## Metadata

| Field | Value |
|---|---|
| **Feature** | DECISIONS.md per-decision layout: frozen legacy log, `decisions/` directory, generated index |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | None |
| **Requirement refs** | BR-012, UR-019, UR-064, FR-016, FR-041, FR-042, FR-188, FR-191, FR-327, FR-328, NFR-047, FR-112, UR-088, FR-339, FR-346, FR-237, FR-244, NFR-036 |
| **Feature type** | General (Policy and Tooling) |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Every behavior in this spec is Built.
Paths that start with `skills/`, `hooks/`, or `scripts/` are relative to `plugins/assist-plugin/`; `DECISIONS.md`, `decisions/`, and `.agent/` are relative to the repository root.
The migration algorithm lives in [design-decisions-layout.md](design-decisions-layout.md); this spec holds the behaviour and the scenarios and does not restate the algorithm (FR-324).

## Description

The existing `DECISIONS.md` is frozen as the legacy canonical log: it is never rewritten, reformatted, or appended to while the per-decision layout is in effect, and it stays byte-identical to its frozen state (FR-327, NFR-047).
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
| Decision files | `decisions/*.md` | Markdown | One file per decision, named by the decision-id format; each written once; a severity-policy approval is one kind (Requirement: A severity-policy approval is a decision record) |
| Generated index | `decisions/index.md` | Markdown | Regenerated from the set of decision files |
| Freeze commit | The commit that freezes `DECISIONS.md` | Git ref | NFR-047 diffs against it |

## Decision-id format

A decision id is `YYYYMMDD-NN-<slug>`, where `YYYYMMDD` is the decision date, `NN` is a two-digit sequence number within that date starting at `01`, and `<slug>` is a lowercase kebab-case summary of the decision heading, for example `20261213-01-task-planner-edit-tool`.
A new decision takes the current date and the next free `NN` for that date; a migrated legacy entry takes the date of its heading, its order within that date, and a slug from its heading text.
A file in `decisions/` whose name does not match this format, `index.md` included, is not a decision record, and a reader of decision records ignores it. A severity-policy approval takes the slug `severity-policy-approved`.
The id is unique across `decisions/`, so a reader resolves a decision from a citation without opening the file.

### Requirement: The legacy log is frozen and byte-identical

The existing `DECISIONS.md` SHALL be frozen as the legacy canonical log, SHALL NOT be rewritten, reformatted, or appended to, and SHALL stay byte-identical to its frozen state after the per-decision layout takes effect.

**Requirement refs:** FR-327, NFR-047, FR-112

The freeze is measured against the freeze commit: `git diff <freeze-commit> -- DECISIONS.md` is empty (NFR-047).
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

While the per-decision layout is in effect, the `/do` skill SHALL write each new decision as `decisions/<ID>.md` and SHALL NOT append to `DECISIONS.md`, including each decision that FR-016, FR-041, FR-042, FR-188, or a `FR-NFR-harness-governance.md` rule records.

**Requirement refs:** FR-327, FR-016, FR-041, FR-042, FR-188

The layout is in effect once `decisions/index.md` exists or `DECISIONS.md` does not exist (`skills/do/references/decision-records.md`, Where a decision goes), and the append target of FR-016, FR-041, FR-042, and FR-188 is then `decisions/<ID>.md`; in a project where it is not in effect, `/do` appends to `DECISIONS.md`.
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

**Requirement refs:** FR-327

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

**Requirement refs:** FR-327, FR-328, NFR-047

A subagent MAY build the generator and the write-bar protections, and `/do` or the user runs the one-time migration after the protections are live (FR-327).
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

### Requirement: A known-limitation record carries the feature key

The `/do` skill SHALL write each known-limitation record in the layout in effect with a `Feature:`, a `Class:`, an `Anchor:`, a `Reason:`, and a `Plan:` line, and the record SHALL hold no heading text of a reviewed document and no reviewer text.

**Requirement refs:** FR-339, FR-346, UR-088

The heading is `Known limitation <feature-slug> <class>`, so the per-decision id follows the existing decision-id format.
`Feature:` holds the plan's feature slug, the task slug in the plan heading; `Class:` and `Anchor:` hold the finding's Class and location anchor as citations; `Reason:` holds `/do`'s wording of the user's answer plus the finding's `file:line`; `Plan:` holds the plan path.
The `Decision:` line of the existing format stays, in `/do`'s wording.
A per-decision record regenerates `decisions/index.md` as any decision does; a legacy record is appended to `DECISIONS.md` as the legacy form shows.

The anchor, in both the `Anchor:` and `Decision:` lines, and the `file:line` of `Reason:` are each written inside a code span.

```markdown
# Known limitation scoped-review CWE-79

Source: decisions/20261216-05-known-limitation-scoped-review-cwe-79.md (new)

Decision: The user accepted class CWE-79 at `src/guard.js check` as a known limitation.
Feature: scoped-review
Class: CWE-79
Anchor: `src/guard.js check`
Reason: Accepted as a known limitation at the Security gate of step 4a, pass 3; finding at `src/guard.js:42`.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
```

#### Scenario: Known limitation recorded [FR-339]

- **GIVEN** a known-limitation answer for class C at anchor L of the feature with slug F, in the per-decision layout
- **WHEN** `/do` records it
- **THEN** one new file under `decisions/` SHALL carry F, C, L, the reason, and the plan path, and `decisions/index.md` SHALL list it
- **AND** the record SHALL hold no heading text of a reviewed document and no reviewer text

#### Scenario: Legacy layout record [FR-339]

- **GIVEN** a known-limitation answer in a project where `DECISIONS.md` exists and `decisions/index.md` does not
- **WHEN** `/do` records it
- **THEN** `/do` SHALL append one `DECISIONS.md` entry that carries F, C, L, the reason, and the plan path

### Requirement: A known limitation is revoked only by a superseding record

The `/do` skill SHALL revoke a known limitation only by writing a new record of the same feature whose `Supersedes:` line names the earlier record by its decision id, or a legacy `DECISIONS.md` entry by its heading date and title, and SHALL NOT edit the earlier record.

**Requirement refs:** FR-339, FR-327, NFR-047

The wrapper leaves out both the superseded record and the revoking record (spec-orchestration-review-gates.md, Requirement 20).
The user owns each answer and can revoke it this way (KL-4).

#### Scenario: Revoking a known limitation [FR-339]

- **GIVEN** a recorded known limitation `decisions/20261216-05-known-limitation-scoped-review-cwe-79.md` that the user now wants fixed
- **WHEN** `/do` revokes it
- **THEN** `/do` SHALL write a new record with `Supersedes: 20261216-05-known-limitation-scoped-review-cwe-79`
- **AND** the earlier file SHALL stay byte-identical

#### Scenario: Revoking a legacy entry [FR-339]

- **GIVEN** a known-limitation entry in `DECISIONS.md` under a heading with a date and a title
- **WHEN** `/do` revokes it
- **THEN** the new record's `Supersedes:` line SHALL name that heading date and title
- **AND** `DECISIONS.md` SHALL keep the earlier entry unchanged

### Requirement: A severity-policy approval is a decision record

While the per-decision layout is in effect, a severity-policy approval SHALL be written as `decisions/YYYYMMDD-NN-severity-policy-approved.md` holding the heading line `## YYYY-MM-DD: Severity policy approved` with the approval date, a `Policy version: draft-N` line naming the approved version, the policy file path `plugins/assist-plugin/rules/severity-policy.md`, and the line `Approved by: user`, and only the user or the `/do` orchestrator SHALL write it.

The record MAY carry the lines `Policy sha256: <policy-hash>` and `Catalog sha256: <catalog-hash>`, each hash 64 lowercase hexadecimal characters; `/do` SHALL take both hashes and the policy version from one run of the approval-hash command, SHALL show the policy file path, the version, and both hashes in the approval question, SHALL run the command again just before the write, SHALL write the record with both lines only when the second run succeeds and the version and both hashes are unchanged, SHALL otherwise write nothing and ask the question again with the values of a new run, and SHALL ask no approval question when the first run fails.

**Requirement refs:** FR-237, FR-327, FR-328, NFR-047

The heading line is the one `scripts/promote-rule.js` matches, at level 2, so a record carries it outside any fenced block (spec-hooks-code-scan.md, Requirement: Promotion gate).
The record follows the decision-id format and the write-once rule: a second approval on the same date takes the next free `NN`, and a later approval is a new file, never an edit of an earlier one.
`/do` regenerates `decisions/index.md` in the same step, as for every new decision.
Every subagent is denied the write (FR-328), and in a project where the layout is in effect `DECISIONS.md` gains no approval entry (NFR-047).
The layout is in effect once `decisions/index.md` exists or `DECISIONS.md` does not exist (`skills/do/references/decision-records.md`, Where a decision goes); in a legacy project where it is not, the approval is appended to `DECISIONS.md` as an entry with the same heading line and body lines, and the readers still read it there (Requirement: Readers of decision records read both layouts).
`rules/severity-policy.md`, `rules/reviewer-checklists.md`, and `skills/do/references/review-protocol.md` tell the user to record an approval as a `decisions/` record.

The approval-hash command is one `node -e` command, written in the style of the catalog-read command of `skills/do/references/dispatch.md` (each path double-quoted as `"${CLAUDE_PLUGIN_ROOT}/rules/..."`; no `sha256sum` and no `Get-FileHash`), that reads `"${CLAUDE_PLUGIN_ROOT}/rules/severity-policy.md"` and `"${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"` once each and prints three lines: the SHA-256 of the policy bytes, the SHA-256 of the catalog bytes, both in lowercase hexadecimal, and the `Policy version` value parsed from the same policy bytes by the policy version pattern of `scripts/promote-rule.js`.
The command exits non-zero when either read fails or the version pattern does not match the policy bytes.
`skills/do/references/decision-records.md` holds the command text.
The policy file is the copy `promote-rule.js` reads when it runs from `${CLAUDE_PLUGIN_ROOT}/scripts/` (`POLICY_FILE` in `plugins/assist-plugin/scripts/promote-rule.js`), and the catalog file is the copy the catalog-read command of `dispatch.md` reads; the record still names the path `plugins/assist-plugin/rules/severity-policy.md`.
`/do` takes the hashes and the version only from that command's output, never from file text, a subagent result, or a message.
`/do` accepts a run only when it exits 0 and prints exactly three lines, lines 1 and 2 each 64 lowercase hexadecimal characters and line 3 a version token (one run of non-space characters, the version capture of `promote-rule.js`); any other result is a failed run.
A failed first run asks no approval question, and `/do` tells the user why; a failed second run, just before the write, writes nothing, tells the user why, and asks the question again from a new first run.
The two lines sit in the record body after the `Policy version: draft-N` line, outside any fenced block, in the order policy then catalog, each with its fixed prefix followed by the 64 characters and nothing else on the line.
Every approval record `/do` writes carries both lines.
The lines are optional for the parser: `scripts/promote-rule.js` ignores them and checks no hash, and a record without them (the records already written, or one the user writes by hand) still parses and gives the same promotion outcome.
In a legacy project the `DECISIONS.md` entry carries the same lines under the same rule (Requirement: Readers of decision records read both layouts).
`skills/do/references/decision-records.md` (the Severity-policy approval records section) and `rules/severity-policy.md` (the approval entry form) state the lines, the question, and the recheck.
An approval covers only the policy version it names.
A change to `rules/severity-policy.md` or `rules/severity-catalog.yaml` in a release after a policy version first shipped raises the draft number, and edits before a version first ships stay in it; a version first ships in the release whose `plugin.json` version is the first to carry it, so a released version is never edited in place (`decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md`).
The policy text states no approval state; only the `Severity policy approved` records in each project's `decisions/` and `DECISIONS.md` decide whether a version is approved.

#### Scenario: New approval written as a decision file

- **GIVEN** the per-decision layout is in effect and the user approves `severity-policy.md` at version `draft-3` on 2026-12-23, with the second run of the approval-hash command printing the values shown in the question
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL write `decisions/20261223-NN-severity-policy-approved.md`, with `NN` the next free number for that date, holding `## 2026-12-23: Severity policy approved`, `Policy version: draft-3`, `Policy sha256: <policy-hash>`, `Catalog sha256: <catalog-hash>`, the policy file path, and `Approved by: user`
- **AND** `/do` SHALL regenerate `decisions/index.md` and SHALL NOT change `DECISIONS.md`

#### Scenario: Policy approved in a decisions file

- **GIVEN** that record exists and the policy file states version `draft-3`
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed (FR-237)

#### Scenario: Subagent writes an approval record

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it writes `decisions/20261223-09-severity-policy-approved.md`
- **THEN** `fsa-write-bar` SHALL deny the write (FR-328; spec-hooks-fsa-write-bar.md)

#### Scenario: Legacy project appends the approval

- **GIVEN** a project with a `DECISIONS.md` and no `decisions/index.md`, and the user approves `severity-policy.md` at version `draft-3`, with the second run of the approval-hash command printing the values shown in the question
- **WHEN** `/do` records the approval
- **THEN** `/do` SHALL append an entry headed `## <date>: Severity policy approved` that names the policy file path, `draft-3`, `Policy sha256: <policy-hash>`, and `Catalog sha256: <catalog-hash>` to `DECISIONS.md` and SHALL write no `decisions/` file
- **AND** `promote-rule.js` SHALL read that entry and the switch SHALL succeed with a complete baseline at or above 90%

#### Scenario: Hashes shown and written

- **GIVEN** the per-decision layout is in effect and the approval-hash command prints `<policy-hash>`, `<catalog-hash>`, and `draft-5`
- **WHEN** `/do` asks the approval question, the user approves, and the second run prints the same three values
- **THEN** the question SHALL have shown the policy file path, `draft-5`, `<policy-hash>`, and `<catalog-hash>`
- **AND** `decisions/20261223-NN-severity-policy-approved.md` SHALL hold `Policy sha256: <policy-hash>` and then `Catalog sha256: <catalog-hash>` after the `Policy version: draft-5` line, with the heading line, the policy file path, and `Approved by: user`

#### Scenario: Policy or catalog changed between question and write

- **GIVEN** `/do` showed `<policy-hash-1>`, `<catalog-hash-1>`, and `draft-5` in the approval question, and before the write the policy file, the catalog file, or the version line changes
- **WHEN** `/do` runs the approval-hash command again before the write
- **THEN** `/do` SHALL write no approval record and no index row
- **AND** `/do` SHALL ask the approval question again with the new hashes and version

#### Scenario: Hash command fails before the question

- **GIVEN** `"${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"` is missing, or the policy file has no line the version pattern matches, so the first run of the approval-hash command exits non-zero
- **WHEN** `/do` prepares the approval question
- **THEN** `/do` SHALL ask no approval question, SHALL write no approval record, and SHALL tell the user why

#### Scenario: Hash command fails at the recheck

- **GIVEN** the user approved after a first run whose three values the question showed, and the second run exits non-zero or prints a line 1 or 2 that is not 64 lowercase hexadecimal characters
- **WHEN** `/do` checks the second run before the write
- **THEN** `/do` SHALL write no approval record and no index row, SHALL tell the user why, and SHALL ask the approval question again

#### Scenario: Record with the lines promotes as before

- **GIVEN** an approval record that holds `Policy sha256: <policy-hash>` and `Catalog sha256: <catalog-hash>` and names the current policy version
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed, the same as for a record without the lines

#### Scenario: Old record without the lines still promotes

- **GIVEN** an approval record with no `Policy sha256:` or `Catalog sha256:` line, for example one the user wrote by hand, that names the current policy version
- **WHEN** a rule is switched to blocking through `promote-rule.js` with a complete baseline at or above 90%
- **THEN** the switch SHALL succeed and the record SHALL NOT be refused for the missing lines

### Requirement: Readers of decision records read both layouts

A reader that decides an outcome from decision records, the promotion gate of FR-237 and the undecided-profile report of FR-244, SHALL read each file directly in `decisions/` whose name matches the decision-id format, excluding `decisions/index.md`, together with the frozen `DECISIONS.md`, and SHALL ignore a file whose name does not match.

**Requirement refs:** FR-237, FR-244, FR-327, NFR-047, NFR-036

The readers never write either source.
A migrated `decisions/` file that duplicates a `DECISIONS.md` entry gives the same outcome as the entry alone, so the migration never changes a reader's result (SKL-1 names the review-gate case, where the wrapper counts the copy twice).
With no `decisions/` folder a reader reads `DECISIONS.md` alone, and with no `DECISIONS.md` it reads `decisions/` alone.
Each reader's handling of an unreadable file is in its own spec: the promotion gate stops with exit 2 and writes nothing, and the report-only health check records no disablement from it.
A write-guard narrowing needs a decision record in either layout first (NFR-036, D-2); no script reads that record.

#### Scenario: Misnamed decisions file

- **GIVEN** the only approval of the current policy version is in `decisions/severity-policy-approved.md`
- **WHEN** `promote-rule.js` collects approval records
- **THEN** it SHALL ignore the file and refuse the switch with the missing-policy reason

#### Scenario: Migrated duplicate

- **GIVEN** the migration copied the `DECISIONS.md` approval of the current policy version into `decisions/`
- **WHEN** a rule is switched to blocking
- **THEN** the outcome SHALL be the same as with one approval

#### Scenario: Decision recorded in a decisions file

- **GIVEN** the HIPAA profile is off and a `decisions/` file named `YYYYMMDD-NN-slug.md` has a heading that names HIPAA and the opt-out
- **WHEN** the health check runs
- **THEN** the report SHALL NOT list the disablement as lacking a decision record (FR-244)

#### Scenario: Frozen log unchanged by the readers

- **GIVEN** both readers have run
- **WHEN** `git diff <freeze-commit> -- DECISIONS.md` runs
- **THEN** it SHALL print nothing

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
  DF --> APPR["promote-rule.js (FR-237) and the health check (FR-244)<br/>read matching decisions/ files and DECISIONS.md"]
  FR --> APPR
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
| The approval-hash command fails, or its values change between the question and the write | Write nothing; tell the user why (Requirement: A severity-policy approval is a decision record) | No record and no index row |
| A file in `decisions/` whose name does not match the decision-id format | Readers ignore it | It records nothing |

## Known limitations

SKL-1 to SKL-4 are spec-only IDs; KL-4 and KL-10 repeat entries of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the feature-scoped review gates (FR-343)".

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-4 | user-answer-trusted | | As KL-4 (a record covers its class at its anchor; Requirement: A known-limitation record carries the feature key, FR-339) | As KL-4 |
| KL-10 | feature-slug-reach | | As KL-10 (records are selected by feature slug; Requirement: A known-limitation record carries the feature key, FR-339) | As KL-10 |
| SKL-1 | migrated-record-duplicate | | A record that `scripts/migrate-decisions.js` copied from `DECISIONS.md` exists in both layouts, so the wrapper counts it twice (spec-orchestration-review-gates.md, Requirement 20, Records row), and a `Supersedes:` line that names the legacy heading leaves the migrated copy in the wrapper (Requirement: A known limitation is revoked only by a superseding record) | Rare case; a record-identity map between the layouts would add machinery out of proportion |
| SKL-2 | legacy-title-collision | | Two known-limitation entries of one class at two anchors on one date can carry the same legacy heading title, so a `Supersedes:` line that names that date and title is ambiguous (Requirement: A known limitation is revoked only by a superseding record) | Rare case; the legacy file is frozen and a unique legacy id would add machinery out of proportion |
| SKL-3 | CWE-345 | decisions | A reader trusts the text of a matching `decisions/` file, so the `Approved by: user` line is a claim the main session writes, not a proof of the user's approval | Every subagent is denied `decisions/**` (FR-328), the orchestrator writes a record only on the user's answer, and `DECISIONS.md` carried the same trust before |
| SKL-4 | CWE-345 | decisions | No script reads the `Policy sha256:` or `Catalog sha256:` line or compares it with the current file, so a wrong hash is a claim the main session writes, and an edit to the policy or the catalog that keeps the `Policy version` line leaves an old record matching text the user never saw; `promote-rule.js` matches only the version token. The rule of `decisions/20261223-17-policy-readiness-a-released-version-is-never-edited-in-place.md` that a released version is never edited in place is enforced only by review and by the hash lines, which show a change to a reader who compares them: every `rules/` edit made through a `/do` build step passes the OWASP for LLM gate; an edit made outside `/do` (a hand edit, a direct commit, a merged outside pull request, or a `/bump` release commit) gets no review. No script or release test checks the rule, so an in-place edit that gets no review, or that review misses, leaves an approval of that version matching changed text. A version first ships in the release whose `plugins/assist-plugin/.claude-plugin/plugin.json` version is the first to carry that policy version | Settled as optional and ignored by the parser (`decisions/20261223-14-policy-readiness-approval-binds-a-content-hash.md`, `decisions/20261223-15-policy-readiness-hash-both-files-and-precheck-at-every-checklist-gate.md`); the user accepted the enforcement limit of the -17 rule, with review limited to edits made through `/do` (`decisions/20261223-18-policy-readiness-no-in-place-edit-rule-enforced-by-review-only.md`); under the -17 rule any change to the policy or the catalog in a release after a version first shipped raises the draft number, so an approval of a released version matches only the text it approved while the rule is kept (`decisions/20261223-16-policy-readiness-raise-the-policy-to-draft-5.md`); an edit between the question and the write is caught by the second run; the hash lines record the policy and catalog text at approval time, so a reader can compare them with the current files by hand; SKL-3 already covers the trust in the record text |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-327, NFR-047 | Requirement: The legacy log is frozen and byte-identical | `git diff <freeze-commit> -- DECISIONS.md` empty after migration; a post-freeze change reported as a breach; `DECISIONS.md:50` unchanged |
| FR-327 | Requirement: New decisions are written as per-decision files | A new decision and a waiver written to `decisions/<ID>.md` with no change to `DECISIONS.md`; an existing decision file left byte-identical |
| FR-327 | Requirement: The index lists every decision file and is regenerated | Index holds N+1 entries after a new decision; a reader finds a decision through the index |
| FR-327, FR-328 | Requirement: The migration is generated from the frozen log and run by the orchestrator or the user | N frozen entries become N files and N index rows; a subagent write of `decisions/**` denied; preserved text and source header |
| FR-339 | Requirement: A known-limitation record carries the feature key | Per-decision and legacy records carry the five lines and no heading or reviewer text; the index lists the new file |
| FR-339 | Requirement: A known limitation is revoked only by a superseding record | A revoking record names the earlier id or legacy heading on `Supersedes:`; the earlier record unchanged |
| FR-237, FR-327, FR-328, NFR-047 | Requirement: A severity-policy approval is a decision record | A recorded approval yields the named file, an index row, and no `DECISIONS.md` change; the promotion succeeds against it; a subagent write is denied; in a legacy project with no `decisions/index.md` the approval is a `DECISIONS.md` entry the promotion reads. Record with the lines promotes as before, Old record without the lines still promotes: `judge()` unit tests, a record with both hash lines and one with neither both pass the policy check. Hashes shown and written, Policy or catalog changed between question and write, Hash command fails before the question, Hash command fails at the recheck, New approval written as a decision file, Legacy project appends the approval (the `/do` behavior is prompt text): a unit test runs the approval-hash command text from `decision-records.md` on fixture files and checks its three output lines against Node's `crypto` hashes and the version line, and checks a non-zero exit for a missing file and for a policy with no version line; wording tests pin in `decision-records.md`, Severity-policy approval records section, the phrases `Policy sha256: `, `Catalog sha256: `, the double-quoted `"${CLAUDE_PLUGIN_ROOT}/rules/` paths, the output check (64 lowercase hexadecimal characters, a version token), the question that shows the path, version, and both hashes, "asks no approval question" for a failed first run, the second run before the write, and "writes nothing and asks again", and in `severity-policy.md` both lines of the approval entry form; wording tests pin the never-edited-in-place rule in `severity-policy.md` and `severity-catalog.yaml` |
| FR-237, FR-244, NFR-047 | Requirement: Readers of decision records read both layouts | A misnamed file ignored; a migrated duplicate gives the one-approval outcome; an opt-out in a `decisions/` file clears the health finding; the frozen-log diff stays empty |
