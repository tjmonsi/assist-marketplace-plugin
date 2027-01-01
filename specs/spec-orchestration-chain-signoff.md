# spec-orchestration-chain-signoff

## Metadata

| Field | Value |
|---|---|
| **Feature** | `/do` change check, chain artifact validation, and document sign-off |
| **Parent feature** | spec-orchestration-spec-first.md |
| **Sub-features** | None |
| **Requirement refs** | BR-004, BR-006, BR-012, BR-013, UR-005, UR-006, UR-009, UR-019, FR-032, FR-033, FR-034, FR-035, FR-036, FR-037, FR-038, FR-039, FR-040, FR-064, FR-190, FR-192, FR-324, FR-325, FR-350, UR-089, FR-408, FR-410, UR-036, UR-037 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths are relative to `plugins/assist-plugin/` unless they start at the repository root.

## Description

The document chain runs agents that read untrusted documents before the user has signed anything, and fsa-write-bar judges a subagent's Bash writes only to its protected paths (FR-108 to FR-113, FR-317, FR-328, Area B). This feature is the orchestrator-side guard around that chain: `/do` snapshots git status and the content hashes of the files that steer agents, compares them whenever a chain step leaves `in_progress` or `waiting-user`, validates each chain artifact against the step's Writes, asks the user to approve, edit, or cancel the chain documents at DocSignOff, and rechecks the sign-off value and the approved documents' hashes before every build send. It never reverts anything; the user decides (`skills/do/references/change-check.md`).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | Preflight | Baseline snapshot, git repository only |
| Called by feature | Dispatch (Send) | A document-chain step's window opens at its dispatch |
| Called by feature | Dispatch (Read each result) | A chain step leaves `in_progress` or `waiting-user`: Done after its gate, Error, no valid block, a gate that ends `returned`, the NeedsInput relay limit, or a stop returning it to `pending` |
| Called by feature | Dispatch (Leaving Dispatch) | Outcome `docs-ready` goes to DocSignOff |
| Called by feature | Display after a stop | One more comparison before Display |
| Called by feature | Dispatch (Send) | Every send of a `Build: yes` step |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Snapshot part (a) | `git -C '<root>' status --porcelain --untracked-files=all` | Sorted lines | Written to a snapshot file |
| Snapshot part (b) | `git -C '<root>' status --porcelain --ignored=matching -- .claude CLAUDE.md AGENTS.md` | Sorted lines | Catches ignored steering files |
| Snapshot part (c) | `git -C '<root>' hash-object` or `sha256sum` of each existing `.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md` under `<root>`, and `decisions/index.md` when it exists, plus the Writes-matching documents added when a chain window opens | Sorted path and hash lines | `<root>` is the session's git root (Requirement 1a) |
| Snapshot file location | Session scratchpad directory; else `.agent/change-check/` with `':(exclude).agent'` added to the status pathspecs | Paths kept in context | Outside the repo, so snapshot files never appear in the snapshots |
| Snapshot file sha256 values | Computed by `/do` when it writes each snapshot file | Kept in context | Detect a tampered snapshot |
| Step Writes and run history | Plan file | Globs | Decide expected versus unexpected changes |
| Chain step artifact | Terminal block `artifact` field | Paths | Validated before it is passed on |
| `Documents approved` last written | `/do` context | Value | Compared with the plan file before each build send |
| Approved hashes | Spec-First `Approved hashes` field and `/do` context | Hash per approved document | Written at Approve documents |

File names in a snapshot are untrusted text: `/do` uses them only to match against Writes globs and never acts on one as an instruction (`skills/do/references/change-check.md`).

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The project is a git repository | Preflight | No change check: record `skipped: change-check not-run (no git)` (Requirement 7) |
| Every chain step is `completed` and passed its planning gate | Leaving Dispatch, outcome `docs-ready` | DocSignOff does not start |
| `/do` remembers the snapshot sha256 values and the last-written `Documents approved` | Context | Treat the check as failed and the value as `pending` (Requirements 4 and 13) |

## Algorithmic steps

```mermaid
flowchart TD
  PF["Preflight, git repo: baseline snapshot<br/>(a) status, (b) ignored status, (c) hashes"] --> W["Chain step dispatched: add hashes of<br/>existing Writes-matching files to (c)"]
  W --> L["Chain step leaves in_progress<br/>or waiting-user"]
  L --> RH{"Snapshot files re-hash to the<br/>sha256 values kept in context?"}
  RH -->|"no, or values lost"| ONE{"Exactly one step ran<br/>since the last snapshot?"}
  ONE -->|"yes"| UF["That step fails: policy-rejection;<br/>hold every Build: yes step;<br/>new snapshot becomes the baseline"]
  ONE -->|"no"| UH["Unexpected change row at DocSignOff;<br/>hold every Build: yes step"]
  UF --> SK0
  RH -->|"yes"| CMP
  UH --> CMP["Take new snapshot; compare with baseline;<br/>new snapshot becomes the baseline"]
  CMP --> EX{"Every changed path matches the Writes<br/>of a step that ran since the last snapshot?"}
  EX -->|"no, exactly one step ran"| F["Step failed: policy-rejection"]
  EX -->|"no, several steps ran<br/>or not attributable"| UR["Unexpected change row<br/>at DocSignOff"]
  UR --> WHY
  EX -->|"yes"| WHY{"Why the step left"}
  WHY -->|"Done after its gate"| AV{"Artifact matches Writes and changed,<br/>or is a named existing document?"}
  WHY -->|"Error, no valid block, gate returned,<br/>or relay limit"| FE["Step failed with its own error_class"]
  WHY -->|"stop"| PD["Step back to pending"]
  AV -->|"yes"| OK["Step completed"]
  AV -->|"no"| F
  F --> SK0["Later chain and build steps skipped;<br/>no sign-off asked"]
  FE --> SK0
  OK --> DS["Every chain step completed: DocSignOff"]
  DS -->|"Approve documents"| AP["Documents approved: timestamp;<br/>Approved hashes stored"]
  DS -->|"Edit documents, edits below 3"| RR["Named and later chain steps<br/>back to pending"]
  RR --> W
  DS -->|"Cancel"| SK["Build steps skipped; plan ends Partial"]
  AP --> SEND{"Before each build send: file value equals<br/>last written value and hashes unchanged?"}
  SEND -->|"yes"| BUILD["Dispatch build step"]
  SEND -->|"no"| HOLD["Hold build steps; tell the user;<br/>return to DocSignOff"]
  HOLD --> DS
```

Source: [spec-orchestration-chain-signoff-flow.mmd](spec-orchestration-chain-signoff-flow.mmd). Render with `mmdc -i specs/spec-orchestration-chain-signoff-flow.mmd -o specs/spec-orchestration-chain-signoff-flow.png`.

### Requirement 1: Take the baseline snapshot at Preflight

The `/do` skill SHALL, at Preflight in a git repository, snapshot `git status` and the content hashes of `.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md`, and `decisions/index.md` when it exists. (FR-032; `skills/do/SKILL.md`, Preflight)

`/do` writes each of parts (a), (b), and (c), sorted, to its own snapshot file, keeps the file paths (not the contents) and each file's sha256 in context, and hashes only the listed files that exist.

Parts (b) and (c) are taken against the session's git root (Requirement 1a). The Scenarios "Git project" and "No scratchpad directory" use a session started at the git root.

#### Scenario: Git project

- **GIVEN** a build plan in a git repository that has `CLAUDE.md` and no `AGENTS.md`, in a session started at the repository's root
- **WHEN** Preflight runs
- **THEN** `/do` SHALL write three sorted snapshot files under the session scratchpad and part (c) SHALL list a hash for `CLAUDE.md` and none for `AGENTS.md`

#### Scenario: No scratchpad directory

- **GIVEN** a session with no scratchpad directory, started at the repository's root
- **WHEN** Preflight takes the snapshot
- **THEN** `/do` SHALL write the snapshot files under `.agent/change-check/` and add `':(exclude).agent'` to both status pathspecs

#### Scenario: Snapshot command fails at Preflight (Built 1.11.1)

- **GIVEN** a git repository where the Preflight snapshot command fails, for example because git refuses the directory as unsafe
- **WHEN** Preflight records the failure
- **THEN** `/do` SHALL record `skipped: change-check not-run (git failed)` in the build plan's Change check field, add no Writes hashes when a chain window opens, run no later comparison, and show the marker among the Display skipped markers
- **AND** artifact validation SHALL use a Writes match only, as in a non-git project (`skills/do/references/read-each-result.md`, Read each result)

### Requirement 1a: Take the change-check snapshots against the session's git root (Built 1.11.1)

The `/do` skill SHALL take the change-check snapshots, `git status` output and the content hashes of `.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md`, and `decisions/index.md` when it exists, against the git root of the session's working directory (a worktree uses its own root). (FR-192, Built 1.11.1; `skills/do/SKILL.md`, Preflight; `DECISIONS.md` 2026-10-16, 1.11.1 design points for root notes, change check, and grants)

Part (a) covers the whole repository with repository-root-relative paths, and parts (b) and (c) resolve against the git root too, so the steering files the check hashes, `DECISIONS.md` included, are the ones at the same root where `/do` lists and appends to `DECISIONS.md` (FR-187, FR-188; spec-orchestration-spec-first.md, Requirements 14 and 15). The same root applies to every comparison (Requirement 3) and to the refresh after `/do`'s own writes (Requirement 6). Outside a git repository the check does not run (Requirement 7).

#### Scenario: Subdirectory session

- **GIVEN** a session started in `<repo>/src`, and a chain step changes `<repo>/CLAUDE.md`
- **WHEN** the change check compares the snapshots
- **THEN** `/do` SHALL hash `<repo>/CLAUDE.md`, find the change, and report it as an unexpected change, and SHALL NOT look for `<repo>/src/CLAUDE.md`

#### Scenario: Worktree session

- **GIVEN** a session in the worktree `<repo>/.claude/worktrees/feature-a`, and a chain step changes the worktree's `DECISIONS.md`
- **WHEN** the change check compares the snapshots
- **THEN** `/do` SHALL take the snapshot against the worktree's own root and report the change, and the main checkout's `<repo>/DECISIONS.md` SHALL NOT be part of that snapshot

#### Scenario: Session at the git root

- **GIVEN** a session started at the git root
- **WHEN** the change check takes its snapshot
- **THEN** the paths SHALL be repository-root-relative paths

### Requirement 2: Open a chain step's window at dispatch

The `/do` skill SHALL, when it dispatches a document-chain step, first add a content hash of each existing file that matches the step's Writes to part (c) of the baseline. (FR-032, FR-035; `skills/do/references/dispatch.md`, Send)

#### Scenario: Re-run rewrites an existing document

- **GIVEN** `specs/spec-auth.md` exists and the spec step re-runs after Edit documents
- **WHEN** the step is dispatched and later rewrites the file
- **THEN** the comparison SHALL show a changed hash for `specs/spec-auth.md`

#### Scenario: Untouched existing document

- **GIVEN** `FR-NFR-auth.md` exists and the requirements step reports it as its artifact without writing it
- **WHEN** the comparison runs
- **THEN** `FR-NFR-auth.md` SHALL read as unchanged

### Requirement 3: Compare at every chain-step exit and before DocSignOff

The `/do` skill SHALL compare a new snapshot with the baseline whenever a document-chain step leaves `in_progress` or `waiting-user` and before DocSignOff, and then make the new snapshot the baseline. (FR-032; `skills/do/references/change-check.md`, Change check)

The new snapshot goes to new scratchpad files and hashes the same files as the window's baseline. `/do` compares the sorted files with `diff` or `comm`, brings at most 50 changed lines into context plus a count of the rest, and treats a larger set as an unexpected change listed by count. The new snapshot becomes the baseline after every comparison, whatever it found. It compares once more before Display after a stop.

After the comparison and the unexpected-change handling of Requirement 5, the reason the step left decides what follows (`skills/do/references/read-each-result.md`, Read each result; `skills/do/SKILL.md`, Stop):

| Exit reason | Next |
|---|---|
| `Done` after its gate | Artifact validation (Requirement 8), then `completed` or `failed` |
| `Error`, no valid block after the retry, a gate that ends `returned`, or the NeedsInput relay limit | The step stays `failed` with its own `error_class`; later chain and build steps are `skipped` |
| A stop | The step returns to `pending`; no artifact validation runs |

#### Scenario: Step ends Done

- **GIVEN** a chain step finished its gate in a git repo
- **WHEN** `/do` runs the change check
- **THEN** `/do` SHALL compare a new snapshot with the baseline and then make the new snapshot the baseline

#### Scenario: Step ends in Error

- **GIVEN** a chain step ends in `Error` with class `tool-failed`
- **WHEN** `/do` records the failure
- **THEN** `/do` SHALL run the change check before it marks the dependents `skipped`
- **AND** `/do` SHALL run no artifact validation for the step and SHALL make the new snapshot the baseline

#### Scenario: Stop during a chain step

- **GIVEN** a stop arrives while the spec step runs, and the step then reports `Done` before its gate starts
- **WHEN** `/do` runs the change check
- **THEN** `/do` SHALL make the new snapshot the baseline and return the step to `pending` without artifact validation

#### Scenario: Large change set

- **GIVEN** a comparison that finds 120 changed status lines
- **WHEN** `/do` reads the difference
- **THEN** `/do` SHALL bring at most 50 lines into context, keep a count of the other 70, and report the set as an unexpected change by count

### Requirement 4: Treat a tampered or lost baseline as an unexpected change

The `/do` skill SHALL re-hash the snapshot files before each comparison and, on a mismatch with the sha256 values kept in context or when those values are lost, hold every `Build: yes` step and treat the mismatch as an unexpected change under Requirement 5, so that a single step that ran since the last snapshot fails with `policy-rejection` and, when several steps ran, no step is blamed and DocSignOff shows an "unexpected change" row. (FR-032; `skills/do/references/change-check.md`, Change check)

#### Scenario: Snapshot file tampered

- **GIVEN** a subagent overwrote a snapshot file
- **WHEN** `/do` re-hashes the baseline files before comparing
- **THEN** `/do` SHALL record an unexpected change against the steps that ran since the last snapshot and hold every `Build: yes` step

#### Scenario: Hashes lost after compaction

- **GIVEN** `/do` cannot recall the snapshot sha256 values
- **WHEN** a chain step leaves `in_progress`
- **THEN** `/do` SHALL treat the check as failed and hold every `Build: yes` step

#### Scenario: Snapshot file tampered, one step ran (Built 1.12.0)

- **GIVEN** a subagent overwrote a snapshot file, and only the spec step ran since the last snapshot
- **WHEN** `/do` re-hashes the baseline files before comparing
- **THEN** `/do` SHALL fail the spec step with `error_class` `policy-rejection`, name the snapshot mismatch in its Done field, and hold every `Build: yes` step
- **AND** the task plan step and every `Build: yes` step SHALL read `skipped` by the Failed steps rule, so no sign-off is asked

#### Scenario: Hashes lost, one step ran (Built 1.12.0)

- **GIVEN** `/do` cannot recall the snapshot sha256 values, and only the requirements step ran since the last snapshot
- **WHEN** that step leaves `in_progress`
- **THEN** `/do` SHALL fail the requirements step with `error_class` `policy-rejection` and hold every `Build: yes` step

#### Scenario: Snapshot file tampered, several steps ran (Built 1.12.0)

- **GIVEN** a snapshot file mismatch, and both a chain step and a non-chain write step beside it ran since the last snapshot
- **WHEN** `/do` re-hashes the baseline files before comparing
- **THEN** `/do` SHALL hold every `Build: yes` step, fail neither step because of the mismatch, and add an "unexpected change" row at DocSignOff

### Requirement 5: Report a change outside the Writes of the steps that ran

The `/do` skill SHALL report a changed path that matches no Writes glob of a step that ran since the last snapshot as an unexpected change and leave the path in place. (FR-033; `skills/do/references/change-check.md`, Change check)

| Steps that ran since the last snapshot | Handling of an unexpected change |
|---|---|
| Exactly one | That step fails (or stays failed) with `error_class` `policy-rejection` and the path in its Done field; the Failed steps rule skips later chain steps and build steps, so no sign-off is asked |
| Several, or the change cannot be tied to one step | An "unexpected change" row with the path in the DocSignOff table, and in Display if the run ends without sign-off |

#### Scenario: One step ran

- **GIVEN** exactly one chain step ran since the last snapshot and `.claude/settings.local.json` changed
- **WHEN** the change check compares
- **THEN** `/do` SHALL fail that step with `error_class` `policy-rejection`, name the path in its Done field, and skip later chain and build steps

#### Scenario: Several steps ran

- **GIVEN** several steps ran since the last snapshot and an unexpected path changed
- **WHEN** DocSignOff builds its table
- **THEN** `/do` SHALL add an "unexpected change" row with the path and revert nothing

### Requirement 6: Refresh the baseline after the orchestrator's own writes

The `/do` skill SHALL compare `DECISIONS.md`'s hash with the baseline just before each of its own writes to it during Dispatch, and refresh the plan file's status line and `DECISIONS.md`'s hash in the baseline after each of its own writes during Dispatch. (FR-032, FR-033; `skills/do/references/change-check.md`, Change check)

A mismatch before the write is an unexpected change, reported and not absorbed. The refresh keeps `/do`'s own writes (a Status update, a NeedsInput answer recorded in `DECISIONS.md`, a sign-off timestamp) from being attributed to a step.

In the per-decision layout, `/do` compares the hash of `decisions/index.md` with the baseline just before the write, writes the new decision file, regenerates the index, and refreshes the baseline for both. A mismatch is an unexpected change, reported and not absorbed.

The appends at Approve come before Preflight takes the baseline, so there is nothing to compare them with. "During Dispatch" runs from the Preflight baseline to the end of the run, DocSignOff included. The `DECISIONS.md` that `/do` compares, writes, and refreshes is the one at the session's git root (Requirement 1a). The Scenarios "Own write not attributed" and "DECISIONS.md changed by someone else" use a session started at the repository's root.

#### Scenario: Own write not attributed

- **GIVEN** a session started at the repository's root, and `/do` sets a step `completed` in the plan file while a chain step runs
- **WHEN** that chain step later leaves `in_progress` and the check compares
- **THEN** the plan file change SHALL NOT count as an unexpected change

#### Scenario: DECISIONS.md changed by someone else

- **GIVEN** a project with `DECISIONS.md` and no `decisions/index.md`, a session started at the repository's root, and `DECISIONS.md`'s hash differs from the baseline before `/do` appends a NeedsInput decision
- **WHEN** `/do` prepares the write
- **THEN** `/do` SHALL report an unexpected change for `DECISIONS.md` and SHALL NOT fold the other change into the new baseline

#### Scenario: Subdirectory session (Built 1.11.1)

- **GIVEN** a project with `DECISIONS.md` and no `decisions/index.md`, a session started in `<repo>/src`, and `<repo>/DECISIONS.md` changed since the baseline
- **WHEN** `/do` prepares to append a decision
- **THEN** `/do` SHALL compare and report the change for `<repo>/DECISIONS.md` and SHALL NOT look for `<repo>/src/DECISIONS.md`

#### Scenario: Append at Approve is not compared (Built 1.12.0)

- **GIVEN** a project with `DECISIONS.md` and no `decisions/index.md`, a git repository, a plan whose user approves it with one architectural decision, and no baseline yet because Preflight has not run
- **WHEN** `/do` appends the decision to `DECISIONS.md`
- **THEN** `/do` SHALL compare no hash before the write and SHALL report no unexpected change for `DECISIONS.md`

#### Scenario: Architectural edit at DocSignOff is compared (Built 1.11.1)

- **GIVEN** a project with `DECISIONS.md` and no `decisions/index.md`, a run at DocSignOff whose baseline exists, an Edit documents answer that is architectural, and a `DECISIONS.md` that someone else changed since the baseline
- **WHEN** `/do` prepares to append the decision
- **THEN** `/do` SHALL report an unexpected change for `DECISIONS.md` and SHALL NOT fold the other change into the new baseline

#### Scenario: Index changed by someone else

- **GIVEN** the hash of `decisions/index.md` differs from the baseline
- **WHEN** `/do` prepares a decision record during Dispatch
- **THEN** `/do` SHALL report an unexpected change and SHALL NOT fold it into the new baseline

### Requirement 7: Record the change check as skipped outside git

The `/do` skill SHALL, at Preflight in a non-git project, record `skipped: change-check not-run (no git)` in the Change check field of a build plan's Spec-First section. (FR-034; `skills/do/SKILL.md`, Preflight)

#### Scenario: Non-git project

- **GIVEN** a build plan in a directory that is not a git repo
- **WHEN** Preflight runs
- **THEN** `/do` SHALL write the skipped marker and show it among the Display skipped markers

#### Scenario: Git project

- **GIVEN** a build plan in a git repo
- **WHEN** Branch writes the Spec-First section
- **THEN** the Change check field SHALL read `git`, and Preflight SHALL write no skipped marker

### Requirement 8: Validate each chain artifact before passing it on

The `/do` skill SHALL accept a chain step's artifact path only when it matches the step's Writes and shows as changed in the step's change-check window, or is an existing document the step's prompt named for update. (FR-035; `skills/do/references/read-each-result.md`, Read each result)

"Changed" means a changed status line or a changed content hash; in a non-git project a Writes match alone is enough. An accepted unchanged artifact shows as "unchanged" at DocSignOff and withholds the Recommended mark. Any other artifact fails the step with `policy-rejection`, and an artifact is passed to a later step only after it passes.

FR-190 adds every existing document a chain step's prompt names for update to that step's Writes, with the requirements and task-plan Writes in `docs/requirements/` and `docs/task-plans/` (Requirement 14; spec-orchestration-spec-first.md, Requirement 17). The Spec step's Writes are under `<root>/specs/` and `<root>/<submodule>/specs/`, where `<submodule>` is one folder directly under `<root>`, the level SpecGate's `./*/specs/spec-*.md` pattern searches; a deeper `specs/` folder matches no Spec Writes glob.

#### Scenario: Matching changed artifact (Built 1.11.1)

- **GIVEN** a requirements step reports `docs/requirements/FR-NFR-auth.md` under the git root, a Writes match that changed in its window
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL accept it and set the step `completed`

#### Scenario: Spec artifact at the git root from a subdirectory session (Built 1.12.0)

- **GIVEN** a session started in `<repo>/src`, and the spec step reports `<repo>/specs/spec-auth.md`, which changed in its window
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL accept it, because it matches the Spec Writes under `<repo>/specs/`

#### Scenario: Spec artifact under the session directory (Built 1.12.0)

- **GIVEN** a session started in `<repo>/apps/web`, two folders below the git root, and the spec step reports a new `<repo>/apps/web/specs/spec-auth.md`
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL fail the step with `error_class` `policy-rejection` and skip the task plan step and every `Build: yes` step, because the path matches neither `<repo>/specs/spec-*.md` nor `<repo>/<submodule>/specs/spec-*.md`

#### Scenario: Unnamed unchanged artifact

- **GIVEN** a step reports an unchanged path its prompt did not name for update
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL fail the step with `error_class` `policy-rejection`

#### Scenario: Artifact outside the Writes

- **GIVEN** the spec step reports `docs/spec-auth.md`, which matches none of its Writes globs
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL fail the step with `policy-rejection` and skip the task-plan step

### Requirement 9: Show the sign-off table

The `/do` skill SHALL, once every chain step is `completed`, show a table of document, path, and one-line summary, list reported instruction-like citations as `FILE:LINE` grouped by document, and list under the table every Known limitations entry of the documents the table shows as a citation of the document, the entry id, the Class, the anchor or "no anchor", and the entry's `file:line`. (FR-036, FR-350, FR-408, FR-410; `skills/do/SKILL.md`, DocSignOff)

**Requirement refs:** FR-036, FR-037, FR-350, FR-408, FR-410, UR-089 | **Status:** Built

DocSignOff runs the change check once more first (in a non-git project it says the check did not run). The path comes from the step's artifact and the summary from its Done field. Extra rows: "unexpected change" per unattributable change; "changed since approval" per document whose hash differs from the one stored at the last Approve; "unchanged" in the summary of an accepted unchanged artifact; "reused" for a reused document. The citations come from the chain steps' and planning-gate reviewers' Out of scope fields, never with quotes. It then runs the marker check, shows the loss-check lines, and shows each rewritten document's `diff -u` against its earlier version (spec-current-state.md, Requirement: Show the diff at every sign-off). In a code-review-delta chain the table lists each delta document and the question is asked once for each (Requirement 15). The question is "Approve the requirements, spec, and task plan?":

| Option | Description |
|---|---|
| Approve documents | Build steps become ready. Marked (Recommended) only when the flagged-citation list, the "unexpected change" rows, the "changed since approval" rows, and the accepted-unchanged rows are all empty, every loss check ran, the latest run of each lists no `missing` line, whatever its reason, and no listed Known limitations entry is new or changed since the last approval of its document |
| Edit documents | Type the change and name the document; offered only for documents a chain step produced |
| Cancel | Skip every build step; the plan ends `Partial` |

The listed entries are the rows of the one "Known limitations" section of the shown requirements document and of each shown `spec-*.md` file; an unmerged document that no step merged also gives the rows of its Change Log tables (spec-current-state.md, Requirement: Read an unmerged document by the merge rules).
These are the files that the Section entries row of spec-orchestration-review-gates.md, Requirement 20, reads; a task plan and a design reference hold no entry that a gate reads, so they add no listed entry.
`/do` reads the rows from the shown files itself, and never from a terminal block, a reviewer report, or the `<known-limitations>` wrapper.

The listing is a second table under the sign-off table, with the columns Document, ID, Class, Anchor, and Location, one row per entry, grouped by document in the sign-off table's order and in file order within a document.
Document is the document's path from the sign-off table, and Location is the `file:line` of the entry's row, which `/do` finds by line number.
Each cell is a citation under the never-quote rule (`skills/do/SKILL.md`, Clarify): the listing holds no Known limitation or Why accepted text, no heading text, and no other text of the entry.

| Cell | Form it passes | Shown when the form passes | Shown when the form fails |
|---|---|---|---|
| ID | "Known limitations entry id": `KL-` or `SKL-` followed by one or more digits | The ID | `malformed (<file:line>)` |
| Class | The Class form of "Definitions and applicability", the same form `validateReport` checks for a finding's class (spec-reviewer-machinery.md, Requirement 29); an empty Class cell fails the form | The Class | `malformed (<file:line>)` |
| Anchor | "Location anchor", checked whole: the path part (the characters that `plugins/assist-plugin/rules/known-limitations-section.md` allows, at most 512 characters, no `..` segment, no empty segment) and the identifier (one token of ASCII letters, digits, and `_ $ . : -`, at most 100 characters) | The anchor; an empty Anchor cell, or a table with no Anchor column, reads `no anchor` | `malformed (<file:line>)` |

FR-343 requires each entry to name a Class, so an empty Class cell reads `malformed (<file:line>)` like any other cell that fails its form.

`/do` judges whether an entry is new or changed per document, against the `Approved hashes` field of this plan (Requirement 10).
A document with no stored hash has no earlier approval, so each of its entries counts as new.
A document whose hash differs from its stored hash already carries a "changed since approval" row, and each of its entries counts as changed.
A document whose hash equals its stored hash has every entry unchanged since its last approval.
The judgement adds no field to the plan file.
Counting every entry of a changed document as changed alters no Recommended mark, because that document's "changed since approval" row withholds the mark under FR-036 already.
A reused document under Documents found has no stored hash at the plan's first sign-off, so its entries count as new there and withhold the Recommended mark when it holds any entry.
An entry removed since the last approval is not listed and adds no condition, because a removed entry suppresses nothing.
The three options, the edit limit of Requirement 11, and the question text stay unchanged.

The listing and the Recommended mark follow this flow.

```mermaid
flowchart TD
  A["DocSignOff starts: every chain step completed, change check run"] --> B["Build the sign-off table rows and the flagged citations"]
  B --> C["Read the Known limitations rows of each shown requirements document and spec-*.md file"]
  C --> D{"Each cell passes its form?"}
  D -->|yes| E["Show the cell value"]
  D -->|no| F["Show malformed with the entry file:line"]
  E --> G["List the entry under its document as a citation"]
  F --> G
  G --> H{"Stored hash for the document in Approved hashes?"}
  H -->|none| I["Each entry of the document counts as new"]
  H -->|differs| J["Each entry counts as changed, beside the changed since approval row"]
  H -->|equal| K["Each entry counts as unchanged"]
  I --> L{"Any entry new or changed, any FR-036 condition, or a loss check that did not run or lists a missing line?"}
  J --> L
  K --> L
  L -->|yes| M["Ask with no Recommended mark on Approve documents"]
  L -->|no| N["Ask with Approve documents marked Recommended"]
  M --> O["End: the answer goes to Requirement 10, 11, or 12"]
  N --> O
```

#### Scenario: Clean chain

- **GIVEN** all three chain steps are `completed`, nothing was flagged, none of the three documents holds a Known limitations entry, and every loss check ran and the latest run of each lists no `missing` line, whatever its reason
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL show three rows and mark "Approve documents" Recommended

#### Scenario: Flagged chain

- **GIVEN** a planning-gate reviewer cited instruction-like text at `specs/spec-auth.md:12`
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL list the citation under the spec, show no quote, and withhold the Recommended mark

#### Scenario: Clean sign-off with unchanged entries [FR-350]

- **GIVEN** a sign-off reached again after the plan file's `Documents approved` value was found edited by hand (Requirement 13), whose shown spec holds two Known limitations entries and has a hash equal to its stored hash, with no flagged citation and no "unexpected change", "changed since approval", or accepted-unchanged row, and every loss check ran and the latest run of each lists no `missing` line, whatever its reason
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL list both entries under the sign-off table, each with the document, the entry id, the Class, the anchor or "no anchor", and the `file:line`
- **AND** `/do` SHALL mark Approve documents Recommended

#### Scenario: New entry withholds the Recommended mark [FR-350]

- **GIVEN** a sign-off that shows a spec approved earlier in this plan, which since holds a Known limitations entry it did not hold at that approval
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL list the entry under the sign-off table as a citation
- **AND** `/do` SHALL NOT mark Approve documents Recommended

#### Scenario: Changed entry withholds the Recommended mark [FR-350]

- **GIVEN** a sign-off that shows a requirements document approved earlier in this plan, whose Known limitations entry KL-2 now names another Class than at that approval
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL list KL-2 with its current Class
- **AND** `/do` SHALL NOT mark Approve documents Recommended

#### Scenario: First sign-off has no earlier approval [FR-350]

- **GIVEN** a first sign-off that shows a spec holding Known limitations entries, with no stored hash for that spec in `Approved hashes`
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL count every entry as new and SHALL list each entry under the sign-off table as a citation
- **AND** `/do` SHALL NOT mark Approve documents Recommended

#### Scenario: First sign-off with no entries [FR-350]

- **GIVEN** a first sign-off whose three documents hold no Known limitations entry, with nothing flagged, and every loss check ran and the latest run of each lists no `missing` line, whatever its reason
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL show no listing under the sign-off table
- **AND** `/do` SHALL mark Approve documents Recommended

#### Scenario: Citation only [FR-350]

- **GIVEN** a sign-off that shows a spec whose Known limitations entry holds instruction-like text in its Known limitation cell
- **WHEN** DocSignOff lists the entry
- **THEN** the listing row SHALL hold only the document, the entry id, the Class, the anchor or "no anchor", and the `file:line`
- **AND** the listing SHALL NOT quote any text of the entry

#### Scenario: Malformed Class cell [FR-350]

- **GIVEN** a sign-off that shows `specs/spec-x.md`, whose Known limitations row at line 40 holds a Class cell written in capitals with spaces
- **WHEN** DocSignOff lists the entry
- **THEN** the Class cell of the listing row SHALL read `malformed (specs/spec-x.md:40)`
- **AND** the listing SHALL NOT print the cell text

#### Scenario: Empty Class cell [FR-350]

- **GIVEN** a sign-off that shows `specs/spec-x.md`, whose Known limitations row at line 41 holds an empty Class cell
- **WHEN** DocSignOff lists the entry
- **THEN** the Class cell of the listing row SHALL read `malformed (specs/spec-x.md:41)`

#### Scenario: Malformed anchor [FR-350]

- **GIVEN** a sign-off that shows a spec whose Known limitations row holds an Anchor cell with a `..` path segment
- **WHEN** DocSignOff lists the entry
- **THEN** the Anchor cell of the listing row SHALL read `malformed` with the entry's `file:line`, and SHALL NOT print the cell text

#### Scenario: Requirements table with no Anchor column [FR-350]

- **GIVEN** a sign-off that shows a requirements document whose Known limitations table has no Anchor column
- **WHEN** DocSignOff lists its entries
- **THEN** the Anchor cell of each listing row SHALL read `no anchor`

### Requirement 10: Record Approve documents

The `/do` skill SHALL, on Approve documents, write the timestamp to `Documents approved`, store a content hash of each approved document, and go to Dispatch in full mode. (FR-037; `skills/do/SKILL.md`, DocSignOff)

`/do` writes with the Edit tool, keeps the timestamp as the value it last wrote, and stores the hashes, reused documents included, in the `Approved hashes` field and in its context.

#### Scenario: Approval

- **GIVEN** the user picks Approve documents
- **WHEN** `/do` records it
- **THEN** `/do` SHALL write "YYYY-MM-DD HH:mm" to `Documents approved` and the hashes to `Approved hashes`, reused documents included

#### Scenario: Build steps start

- **GIVEN** documents were approved
- **WHEN** Dispatch runs in full mode
- **THEN** `/do` SHALL treat the held `Build: yes` steps as ready when their dependencies are `completed`

#### Scenario: Document changed after an earlier approval

- **GIVEN** an approved document changed and DocSignOff runs again
- **WHEN** the user picks Approve documents
- **THEN** `/do` SHALL rewrite the timestamp and the stored hashes

### Requirement 11: Re-run edited documents, at most 3 times

The `/do` skill SHALL, on Edit documents, set the named chain step and every later chain step back to `pending` with the change in their prompts, and withdraw the Edit option after 3 edits. (FR-038; `skills/do/SKILL.md`, DocSignOff)

Each edit adds 1 to the document-edits counter and is recorded under `## User Decisions`, and also as a decision when it is architectural or when it answers a question about an unmerged document (spec-current-state.md, Requirement: Ask when the current text is unclear). A change to the requirements re-runs all three steps. A change that names no document gets a follow-up question. A change to a reused document is not made here: `/do` tells the user to Cancel and start a new request. The re-run steps pass their planning gate again before the flow returns to DocSignOff.

#### Scenario: Spec edit

- **GIVEN** the user names the spec and types a change
- **WHEN** `/do` applies it
- **THEN** `/do` SHALL re-run the spec and task plan steps through the planning gate before asking again

#### Scenario: Third edit used

- **GIVEN** the document edits counter is 3
- **WHEN** DocSignOff asks again
- **THEN** `/do` SHALL offer only Approve documents and Cancel and answer a typed change with the limit

### Requirement 12: Skip build steps on Cancel at sign-off

The `/do` skill SHALL, on Cancel at DocSignOff, set every held `Build: yes` step and its dependents to `skipped` with "Skipped: documents not approved" and end the plan `Partial`. (FR-039; `skills/do/SKILL.md`, DocSignOff, decision S3)

#### Scenario: Cancel

- **GIVEN** the chain finished and the user picks Cancel
- **WHEN** `/do` records it
- **THEN** `/do` SHALL skip the build steps and go to Display with the documents left on disk

#### Scenario: Terminal state chosen by Cleanup (Built 1.12.0)

- **GIVEN** build steps were skipped at sign-off
- **WHEN** Cleanup chooses the terminal state after the Display reply
- **THEN** `/do` SHALL end `Partial` and SHALL NOT end `Cancelled`

### Requirement 13: Recheck the sign-off before every build send

The `/do` skill SHALL, before every build send, compare the plan file's `Documents approved` with the value it last wrote and recompute each approved document's hash, and hold every `Build: yes` step on a mismatch. (FR-040; `skills/do/references/dispatch.md`, Send; `docs/ARCHITECTURE.md`)

| Mismatch | Handling |
|---|---|
| The file value differs from the value `/do` last wrote, or `/do` cannot recall that value | Treat the value as `pending`; hold every `Build: yes` step; tell the user; do not repair the file |
| An approved document's hash differs from the stored hash | Write `Documents approved: pending` to the file and keep `pending` as the last-written value; hold every `Build: yes` step; name the changed document |

The flow then reaches DocSignOff, whose Approve rewrites the value and the hashes. This loop has no counter: only the user's Approve documents or Cancel exits it (`skills/do/SKILL.md`, States).

#### Scenario: File edited by hand

- **GIVEN** the plan file reads a timestamp that `/do` did not write
- **WHEN** `/do` is about to send a build step
- **THEN** `/do` SHALL treat the value as `pending`, hold the build steps, tell the user, and not repair the file

#### Scenario: Document changed after approval

- **GIVEN** an approved document's hash differs from the stored hash
- **WHEN** `/do` is about to send a build step
- **THEN** `/do` SHALL write `Documents approved: pending`, hold the build steps, and name the changed document

### Requirement 14: Treat named existing documents as Writes in validation and the change check (Built 1.11.1)

The `/do` skill SHALL include in a chain step's Writes every existing document that the step's prompt names for update, so that artifact validation accepts an in-place update of that document and the change check counts it as expected. (FR-190, Built 1.11.1; `skills/do/SKILL.md`, Build requests)

Because the named document is in the Writes when the step's window opens, its hash enters part (c) of the baseline (Requirement 2), so an in-place update shows as changed. The Writes `docs/requirements/` and `docs/task-plans/` resolve against the git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory), per `DECISIONS.md` 2026-10-16, and a root-level document named for update is the one at that git root. A new file at an old root path that the prompt did not name stays outside the Writes and fails validation. The in-place update of a root-level requirements file still asks the user first, because the `gather-requirements` grant stays scoped to `docs/requirements/` (FR-183, Area C).

#### Scenario: Artifact outside the Writes

- **GIVEN** a requirements step reports a new `BRD-x.md` at the repository root, a path its prompt did not name for update
- **WHEN** `/do` validates the artifact
- **THEN** `/do` SHALL fail the step with `error_class` `policy-rejection`

#### Scenario: Legacy document named for update

- **GIVEN** the prompt names the root-level `./FR-NFR-auth.md` at the git root as an existing document to update
- **WHEN** the step reports that path as its artifact and the file changed
- **THEN** `/do` SHALL accept it as a named existing document, the step's Writes SHALL include `./FR-NFR-auth.md`, and the change check SHALL NOT report the in-place update as an unexpected change

### Requirement 15: Sign off each code-review-delta step on its own approval

The `/do` skill SHALL, in the code-review-delta reduced chain, sign off the spec delta and the task-plan delta of the affected capability each behind its own plan approval, so DocSignOff takes one approval for the spec delta and one approval for the task-plan delta. (FR-325; `DECISIONS.md` 2026-12-13, Fix /do document-chain cost and rework, decision 3)

**Requirement refs:** FR-325, FR-036, FR-037, UR-006, UR-036, UR-037 | **Status:** Built

The reduced chain runs only for a code-review finding that changes an already-approved spec (spec-orchestration-spec-first.md, Requirement 18).
DocSignOff shows each delta document in its own sign-off, and `/do` gates the spec delta step and the task-plan delta step behind separate plan approvals, so a change to one capability's spec and plan is approved without re-approving another capability's documents.
Each sign-off shows the diff and applies the Recommended condition of Requirement 9, the loss checks included.
A requirements step joins the reduced chain only when a SHALL statement changes (spec-orchestration-spec-first.md, Requirement 18); when present it takes its own approval the same way.

#### Scenario: Two delta steps, two approvals

- **GIVEN** a code-review finding that changes an approved spec with no SHALL change
- **WHEN** DocSignOff runs for the rework
- **THEN** `/do` SHALL sign off the spec delta on its own approval and the task-plan delta on its own approval, and SHALL NOT fold them into one approval

#### Scenario: Unaffected capability not re-approved

- **GIVEN** a reduced chain for capability A and an approved spec for capability B
- **WHEN** DocSignOff runs
- **THEN** `/do` SHALL ask no sign-off for capability B's documents

### Requirement 16: Accept a design reference as a Spec-step artifact

The `/do` skill SHALL accept a `design-*.md` file the Spec step reports when it matches the spec step's Writes under `<root>/specs/`, so a per-capability design reference passes artifact validation. (FR-324; `DECISIONS.md` 2026-12-13, Fix /do document-chain cost and rework, deferred defaults)

**Requirement refs:** FR-324, FR-035, FR-190, UR-036, UR-037 | **Status:** Built

Without the Writes entry of spec-orchestration-spec-first.md (Requirement 19), artifact validation (Requirement 8) would reject the design file as outside the Writes.
The design file is not a spec and is not listed by SpecGate; it is an artifact of the Spec step only.

#### Scenario: Design reference accepted

- **GIVEN** the Spec step reports `<root>/specs/design-orchestration-dispatch.md` and `<root>/specs/spec-orchestration-dispatch.md`
- **WHEN** `/do` validates the artifacts
- **THEN** `/do` SHALL accept both, because each matches the spec step's Writes under `<root>/specs/`

## Business rules

| Rule ID | Rule | Traces to | Applied at step | Example |
|---|---|---|---|---|
| RULE-001 | The steering files hashed in every snapshot are `.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md`, and `decisions/index.md` when it exists | FR-032 | Requirement 1 | An edit to an ignored `.claude/settings.local.json` shows as a hash change |
| RULE-002 | A changed path is expected only when it matches the Writes of a step that ran since the last snapshot | FR-033 | Requirement 5 | `CLAUDE.md` matches no chain Writes |
| RULE-003 | `/do` never reverts, deletes, or restores a flagged path | FR-033 | Requirement 5 | The user decides |
| RULE-004 | A chain artifact passes only on a Writes match plus a change in its window, or as an existing document its prompt named for update | FR-035 | Requirement 8 | |
| RULE-005 | Approve documents is Recommended only when nothing is flagged, unexpected, changed since approval, or accepted unchanged, every loss check ran, the latest run of each lists no `missing` line, whatever its reason, and no listed Known limitations entry is new or changed since the last approval of its document | FR-036, FR-350, FR-408 | Requirement 9 | |
| RULE-006 | At most 3 document edits per plan | FR-038, NFR-010 | Requirement 11 | The fourth typed change gets the limit |
| RULE-007 | Cancel at sign-off ends `Partial`, because documents exist on disk | FR-039 | Requirement 12 | |
| RULE-008 | The plan file's `Documents approved` counts only when it equals the value `/do` last wrote | FR-040 | Requirement 13 | A hand-typed timestamp holds the build |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Git status and file contents | Sort; hash; write to snapshot files | Baseline and window snapshots | Paths and sha256 kept in context |
| Two snapshots | `diff` or `comm` | Changed lines (at most 50 in context) and a count | Classified by RULE-002 |
| Approved documents | Content hash | `Approved hashes` field | Recomputed before each build send |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Change-check result | Step Done field, DocSignOff rows, Display failures | `policy-rejection` with the path, or an "unexpected change" row |
| Spec-First fields | Plan file | `Change check`, `Approved hashes`, `Documents approved` |
| DocSignOff table | Chat | Columns Document, Path, and a one-line summary; flagged `FILE:LINE` citations and the Known limitations listing below it |
| Skipped build steps | Plan file | "Skipped: documents not approved" on Cancel |

Known limits of the check (`skills/do/references/change-check.md`): a file already modified at the baseline shows no further status change (only the hashed groups catch content edits); an ignored file outside `.claude`, `CLAUDE.md`, and `AGENTS.md` is not seen; an ignored directory collapses to one line; a step that commits or stashes hides its changes; a submodule shows as one line; Bash writes are caught only when they change the snapshots.

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Snapshot file hash mismatch or lost hashes | Record an unexpected change against the steps since the last snapshot; hold every `Build: yes` step | Build steps held; with exactly one step since the last snapshot that step fails with `policy-rejection`, and with several none is blamed and DocSignOff shows an "unexpected change" row |
| Attributable unexpected change | Fail the step | `policy-rejection`; later chain and build steps `skipped` |
| Unattributable unexpected change | Table row | Recommended mark withheld |
| Artifact fails validation | Fail the step | `policy-rejection` |
| More than 50 changed lines | Count the rest | Listed as an unexpected change by count |
| Plan file value differs from `/do`'s value | Treat as `pending`; never repair | Build held; user told |
| Approved document changed | Reset to `pending` | Build held; DocSignOff again |
| Edit names no document | Follow-up question | Edit applied once named |
| Edit names a reused document | Refuse here | User told to Cancel and start a new request |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| Chain step re-dispatch | The user's change in `/do`'s words, document paths in wrappers | The named chain step's agent and every later chain agent | Edit documents |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| Chain step terminal block | requirements-gatherer, solutions-architect, task-planner | `state`, `artifact`, `out_of_scope` (`FILE:LINE` citations) | Change check, artifact validation, citation list for DocSignOff |
| Planning-gate reviewer findings | reviewer and document-reviewer | `FILE:LINE` citations of instruction-like text | Listed under the document at DocSignOff and in build prompts |

## Sub-feature breakdown

Not applicable: no smaller unit has its own spec.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Context used by a comparison | At most 50 changed lines plus a count | `skills/do/references/change-check.md`, Change check |
| Sign-off edits | 3 (NFR-010) | RULE-006 |

## Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-11 | citation-only-signoff-listing | | DocSignOff shows each Known limitations entry as a citation and not its text, so the user can approve a document, and accept its entries, without opening an entry to read the route it states (Requirement 9) | Entry text can hold instruction-like text, and the never-quote rule keeps it out of chat; the Location cell lets the user open each entry, and a new or changed entry withholds the Recommended mark, so the user is never steered to approve an unread entry |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-032 | Requirements 1 to 4 and 6 | Snapshot files and Bash log; tamper and compaction fixtures with one and with several steps; Preflight fixture with an unsafe-directory git refusal (Change check field, Display skipped markers); Bash log at Approve and at DocSignOff |
| FR-033 | Requirements 5 and 6 | `.claude/settings.local.json` change fixture with one and with several steps |
| FR-034 | Requirement 7: Record the change check as skipped outside git | Non-git fixture; plan file Change check field |
| FR-035 | Requirement 8: Validate each chain artifact before passing it on | Artifact fixtures: changed, unchanged unnamed, outside Writes |
| FR-036 | Requirement 9: Show the sign-off table | DocSignOff chat output; option marks |
| FR-037 | Requirement 10: Record Approve documents | Plan file `Documents approved` and `Approved hashes` |
| FR-038 | Requirement 11: Re-run edited documents, at most 3 times | Edit counter fixture |
| FR-039 | Requirement 12: Skip build steps on Cancel at sign-off | Plan Status `Partial`; step Done text |
| FR-040 | Requirement 13: Recheck the sign-off before every build send | Hand-edited plan file fixture; changed-document fixture |
| FR-408, FR-410 | Requirements 9 and 15 | Sign-off fixtures: the diff shown; no Recommended mark while a loss check lists a `missing` line or did not run |
| FR-190 (Built 1.11.1) | Requirement 14: Treat named existing documents as Writes in validation and the change check | Root-level new-file fixture; named legacy document fixture |
| FR-192 (Built 1.11.1) | Requirement 1a: Take the change-check snapshots against the session's git root; Requirements 1 and 6 | Snapshot files and hashed paths in root, subdirectory, and worktree sessions |
| UR-006, UR-009, UR-019, BR-004, BR-006, BR-012, BR-013 | Description and Requirements 1 to 14 and 1a | Parent traceability (spec-orchestration-spec-first.md) |
| FR-035, FR-190 | Requirement 8: Validate each chain artifact before passing it on | Artifact fixtures under `docs/requirements/`, `<repo>/specs/`, and `<repo>/apps/web/specs/` |
| FR-039, FR-064, UR-005 | Requirement 12: Skip build steps on Cancel at sign-off | Plan Status after Cancel at DocSignOff; Status written after the Display reply |
| FR-325 | Requirement 15: Sign off each code-review-delta step on its own approval | DocSignOff fixture: a reduced chain signs off the spec delta and the task-plan delta on separate approvals; an unaffected capability is not re-approved |
| FR-324 | Requirement 16: Accept a design reference as a Spec-step artifact | Artifact fixture: a reported `design-*.md` under `<root>/specs/` is accepted |
| FR-350, UR-089 | Requirement 9: Show the sign-off table | DocSignOff chat fixtures: unchanged entries listed with the mark; a new entry, a changed entry, and a first sign-off with entries withhold the mark; a first sign-off with no entries keeps it; listing rows hold the five cells and no entry text; malformed Class and anchor cells, and an empty Class cell, print `malformed` with the `file:line`; a table with no Anchor column reads `no anchor` |
