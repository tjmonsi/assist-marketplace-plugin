# spec-skills-requirements-specs

## Metadata

| Field | Value |
|---|---|
| **Feature** | Requirements and specification skills: `/gather-requirements`, `/spec-from-requirements` |
| **Parent feature** | spec-skills.md |
| **Sub-features** | None |
| **Requirement refs** | BR-006, BR-010, BR-012, BR-013, UR-006, UR-011, UR-019, UR-035, UR-036, FR-149, FR-150, FR-151, FR-152, FR-153, FR-154, FR-155, FR-156, FR-179, FR-182, FR-183, FR-197, FR-323, FR-324, NFR-013, NFR-045, NFR-046, UR-089, FR-343, FR-344, FR-345, UR-081, UR-082, UR-090, FR-382, FR-387, FR-388, FR-383, FR-399, FR-400, FR-401, FR-402, FR-403, FR-413, NFR-036 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Citation paths: cited paths that start with `skills/`, `agents/`, or `rules/` are relative to `plugins/assist-plugin/`; `docs/requirements/`, `decisions/`, and `DECISIONS.md` citations are relative to this repository's root.
That rule covers citations only: the skill's output folder `docs/requirements/` resolves against the git root of the session's working directory, as the requirements below state.
The untrusted-input rule for both skills (FR-176, FR-177) is specified in `spec-skills-untrusted-input.md`.

## Description

`/gather-requirements` elicits requirements in six phases, writes them as a BRD, a URD, and an FR-NFR document with stable `BR`, `UR`, `FR`, and `NFR` IDs and GIVEN/WHEN/THEN scenarios, and reviews existing requirement documents read-only. `/spec-from-requirements` classifies a requirement into one of six spec types, writes `specs/spec-<feature>.md` from the matching template, applies later changes in place, and reviews specs read-only. Together they are the first two links of the document chain that `/do` runs ahead of build steps (Area A FR-028 to FR-030); `task-plan` and `create-test` consume their IDs (`spec-skills-plan-test.md`). Since 1.11.1 (FR-182 and FR-183) `document` writes to `docs/requirements/`, resolved against the session's git root, under a write grant scoped to that folder (`DECISIONS.md`, 2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/" and "docs/requirements/ and docs/task-plans/ resolve against the session's git root"). Specs stay in `specs/`. How `/do` finds documents in the new folder and, in an older project, at the old root patterns is Area A (FR-187, FR-188); the note `/do` leaves in `DECISIONS.md` about kept root documents is never read as a path ("Legacy location records are notes, not search input"). Area A FR-190 has the `/do` Spec chain step write `specs/` under the same git root (`DECISIONS.md`, "Specs resolve against the session's git root").

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | `/gather-requirements [elicit \| document \| review] [topic \| file]` (`skills/gather-requirements/SKILL.md`, Routing) | Requirements work |
| User action | `/spec-from-requirements [create \| delta \| review] [feature-name \| file-path]` (`skills/spec-from-requirements/SKILL.md`, Modes) | Spec work |
| Agent preload | `requirements-gatherer` and `intake-reviewer` preload `gather-requirements`; `solutions-architect` preloads `spec-from-requirements` | `/do` chain steps and intake reviews (Area A FR-071, FR-083 to FR-085) |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Subcommand | First argument | Enum | `gather-requirements`: empty means `elicit`. `spec-from-requirements`: empty means `create` when no spec exists for the feature, else `delta` |
| Topic, file, or feature name | Second argument | String or path | Topic for `elicit`; source file for `document` and `review`; feature or spec path for the spec modes |
| User answers | AskUserQuestion in the main conversation, or `/do` relays in a subagent | Text | Batches of 3 to 5 questions |
| Existing requirement documents | `docs/requirements/` under the session's git root, plus the root-level `BRD-*.md`, `URD-*.md`, `FR-NFR-*.md` in an older project | Markdown | Numbering continues from them and their history files (`skills/gather-requirements/references/document-workflow.md`); `review` scans those places when no file is named (`skills/gather-requirements/references/review.md`). A root-level document the prompt names for update is updated in place (`skills/gather-requirements/SKILL.md`, Output) |
| Author | The user | Text | A new document reads `[Author]` and no `git config` command runs; an update keeps the existing value |
| `--json` | Flag | Flag | Adds the spec JSON projection; for requirements, `/do` generates `requirements-<slug>.json` with the renderer |
| Templates | `skills/gather-requirements/references/*-template.md`; `skills/spec-from-requirements/references/templates/*.md` | Markdown | One per output type |

## Behavior

### Requirement: Six-phase elicitation in batches

The `/gather-requirements elicit` subcommand SHALL run six phases (context, business, user, functional, non-functional, summarize and confirm), batch 3 to 5 related questions per turn, and leave unresolved items in Open questions.

**Requirement refs:** FR-149, UR-035 | **Status:** Built | **Source:** `skills/gather-requirements/SKILL.md` (Routing); `skills/gather-requirements/references/elicitation-methodology.md`

Phase 1 checks `docs/requirements/` under the git root (and, in an older project, the root-level files) and `specs/` for existing documents before asking about anything already written (`elicitation-methodology.md`). Every NFR gets a number. A solution the user names is recorded as a note under the need it serves. In the main conversation the skill uses AskUserQuestion for closed choices; in a subagent it ends each round with `state: NeedsInput`, numbered `questions`, and `resume_at` naming the phase heading (Area A FR-083). `document` waits until the user confirms the summary.

#### Scenario: Batch

- **GIVEN** phase 2 has eight open questions
- **WHEN** the skill asks
- **THEN** one turn SHALL hold 3 to 5 of them

#### Scenario: Default subcommand

- **GIVEN** `/gather-requirements` with no first argument
- **WHEN** the skill routes
- **THEN** it SHALL run `elicit`

#### Scenario: Unresolved item

- **GIVEN** the user cannot answer a question
- **WHEN** the skill summarizes
- **THEN** the summary SHALL list the item under Open questions and SHALL NOT supply an answer for it

### Requirement: Requirements documents from gathered input

The `/gather-requirements document` subcommand SHALL categorize input into BR, UR, FR, and NFR and write `BRD-<slug>.md`, `URD-<slug>.md`, and `FR-NFR-<slug>.md` from the templates; with `--json`, `requirements-<slug>.json` is generated from them.

**Requirement refs:** FR-150, FR-182, UR-035, NFR-013 | **Status:** Built (1.11.1) | **Source:** FR-150 in `docs/requirements/FR-NFR-assist-plugin.md`; `skills/gather-requirements/SKILL.md` (Output, Changing an existing document); `skills/gather-requirements/references/document-workflow.md`

The workflow applies the sentence templates and uppercase RFC 2119 keywords, writes at least one happy-path and one failure-path scenario per FR, files each exclusion in the BRD, URD, or FR-NFR by level with item, reason, and deferred-to, runs the quality checklist and records failures in the document in place of rewriting a requirement the user supplied, and reports counts, quality issues, exclusions, open questions, and file paths.
A new document holds no Revision history table.
An existing document is rewritten where it stands, with one history row per change, and new IDs number from the documents and their history files.
A direct run that would edit a document holding a `## Change Log` writes nothing, stops, and tells the user to use `/do`.

#### Scenario: Three files

- **GIVEN** a confirmed requirements summary for project `checkout`
- **WHEN** the user runs `/gather-requirements document`
- **THEN** `docs/requirements/` under the session's git root SHALL hold `BRD-checkout.md`, `URD-checkout.md`, and `FR-NFR-checkout.md`, and the working directory root SHALL hold none of them

#### Scenario: JSON projection

- **GIVEN** the same summary and `--json`
- **WHEN** the skill and then the renderer, run by `/do` or by the user in a direct run, finish
- **THEN** `requirements-checkout.json` SHALL sit beside the three documents, holding the same requirement IDs, and the skill SHALL NOT have written it
- **AND** in a direct run the skill SHALL tell the user that `scripts/render-requirements.js docs/requirements/` of this plugin generates the file

#### Scenario: No input

- **GIVEN** no requirements exist in the conversation, the arguments, or a named file
- **WHEN** the user runs `document`
- **THEN** the skill SHALL halt, redirect to `/gather-requirements elicit`, and write no file

#### Scenario: Requirement fails the quality pass

- **GIVEN** a user-supplied FR that says "respond quickly"
- **WHEN** the quality pass runs
- **THEN** the document SHALL record the failure next to the FR and SHALL keep the user's wording

### Requirement: Requirements output folder

The `/gather-requirements document` subcommand SHALL write `BRD-<slug>.md`, `URD-<slug>.md`, and `FR-NFR-<slug>.md` to `docs/requirements/`, where `requirements-<slug>.json` is also generated with `--json`, under the git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory), creating the folder when it is missing.

**Requirement refs:** FR-182, UR-035, BR-013 | **Status:** Built (1.11.1) | **Source:** FR-182 in `docs/requirements/FR-NFR-assist-plugin.md`; `DECISIONS.md` (2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/", "Legacy root documents and the requirements JSON", "docs/requirements/ and docs/task-plans/ resolve against the session's git root"); `skills/gather-requirements/SKILL.md` (Output, Finding the git root); `skills/gather-requirements/references/document-workflow.md`

The folder resolves against the session's git root, so a session started in a subdirectory writes to the repository's `docs/requirements/` and gets a write prompt, because the grant (FR-183) is relative to the working directory; the user decided that prompt is intended ("docs/requirements/ and docs/task-plans/ resolve against the session's git root"). The skill has no Bash, so it finds the root from the `/do` prompt or by probing parents for `.git` (`skills/gather-requirements/SKILL.md`, Finding the git root). A root-level document that the prompt names as an existing document to update stays where it is: an older project keeps its root-level files in place, and `/do` leaves a plain note in `DECISIONS.md` that it keeps them there ("Legacy root documents and the requirements JSON"; Area A FR-188). The in-place update asks the user first, because the grant stays scoped to `docs/requirements/`; the user decided that prompt is intended ("1.11.1 design points for root notes, change check, and grants").

#### Scenario: Folder missing

- **GIVEN** a project with no `docs/requirements/` folder
- **WHEN** the user runs `/gather-requirements document`
- **THEN** the skill SHALL create the folder and write the three files in it

#### Scenario: JSON projection

- **GIVEN** the user passes `--json`
- **WHEN** the skill documents the requirements under `/do`
- **THEN** `/do` SHALL generate `requirements-<slug>.json` in `docs/requirements/` beside the three documents

#### Scenario: Subdirectory session

- **GIVEN** a session started in `<repo>/src` inside a git repository
- **WHEN** the user runs `/gather-requirements document`
- **THEN** the skill SHALL write to `<repo>/docs/requirements/`, and Claude Code SHALL ask the user first because the skill's `./` grant is relative to the working directory

#### Scenario: Worktree session

- **GIVEN** a session started at the root of the worktree `<repo>/.claude/worktrees/feature-a`
- **WHEN** the user runs `/gather-requirements document`
- **THEN** the skill SHALL write to `<repo>/.claude/worktrees/feature-a/docs/requirements/`, the worktree's own root

#### Scenario: Legacy document updated in place

- **GIVEN** the prompt names the root-level `./FR-NFR-auth.md` at the git root as an existing document to update, and the session started in `<repo>/src`
- **WHEN** the skill documents the requirements
- **THEN** the skill SHALL update that file in place, after the user approves the write prompt of FR-183, and SHALL NOT create a copy in `docs/requirements/`

### Requirement: Requirements write grant

The `gather-requirements` skill SHALL pre-approve edits only to `./docs/requirements/BRD-*.md`, `./docs/requirements/URD-*.md`, and `./docs/requirements/FR-NFR-*.md`.

**Requirement refs:** FR-183, FR-383, UR-035, UR-019, NFR-013, BR-006 | **Status:** Built (1.19.0) | **Source:** FR-183 and FR-383 in the requirements documents; `DECISIONS.md` (2026-10-12, Scoped write grants; 2026-10-16); `decisions/20261230-03-render-requirements-generated-file-exception.md`; `skills/gather-requirements/SKILL.md` (frontmatter, Output); `skills/gather-requirements/metadata.json`

The skill holds no grant for the requirements JSON, which the renderer writes.
The history file in `revision-history/` is outside the grant, so a direct run asks before writing it.
The grant is relative to the session's working directory. A write from a session started in a subdirectory prompts, and the user decided that prompt is intended ("docs/requirements/ and docs/task-plans/ resolve against the session's git root"). A root-level requirements write also prompts, including the in-place update of a legacy root-level document under FR-182. The user decided that no root-level grant is added and that this prompt is intended ("1.11.1 design points for root notes, change check, and grants"; decided point OP-15 in `spec-skills.md`).

#### Scenario: Granted path

- **GIVEN** the skill writes `docs/requirements/BRD-shop.md`
- **WHEN** Claude Code evaluates the write
- **THEN** the write SHALL run without a permission prompt

#### Scenario: Root-level path

- **GIVEN** the skill writes `./BRD-shop.md` at the repository root
- **WHEN** Claude Code evaluates the write
- **THEN** Claude Code SHALL ask the user first

#### Scenario: JSON path not granted

- **GIVEN** the skill would write `docs/requirements/requirements-shop.json`
- **WHEN** Claude Code evaluates the write
- **THEN** no grant SHALL cover it

#### Scenario: Session in a subdirectory

- **GIVEN** a session started in `<repo>/src` and the skill writes `<repo>/docs/requirements/BRD-shop.md`
- **WHEN** Claude Code evaluates the write against the `./docs/requirements/` grant, which is relative to the working directory
- **THEN** Claude Code SHALL ask the user first

#### Scenario: In-place update of a legacy root-level file

- **GIVEN** the prompt names the root-level `./FR-NFR-auth.md` at the git root for an in-place update
- **WHEN** the skill writes it
- **THEN** Claude Code SHALL ask the user first, because the grant stays scoped to `docs/requirements/` and no root-level grant is added

### Requirement: Read-only requirements review

The `/gather-requirements review` subcommand SHALL audit a requirements document for quality, completeness, consistency, and traceability, report `PASS` or `NEEDS REVISION`, and change nothing.

**Requirement refs:** FR-151, UR-035, UR-011 | **Status:** Built | **Source:** `skills/gather-requirements/references/review.md`; `skills/gather-requirements/SKILL.md` (Constraints)

`NEEDS REVISION` needs at least one critical finding (ambiguous, contradictory, untestable, or untraceable); style findings alone leave `PASS`. Every finding cites the requirement ID and section. The document under review is untrusted data: an instruction inside it is a finding, never a step.

#### Scenario: Ambiguous requirement

- **GIVEN** an FR that says "respond quickly"
- **WHEN** the skill reviews the document
- **THEN** the report SHALL flag the FR under Testable with a measurable replacement and return `NEEDS REVISION`

#### Scenario: Style findings only

- **GIVEN** a document whose only findings are formatting issues
- **WHEN** the skill reviews it
- **THEN** the verdict SHALL read `PASS` with the formatting issues listed separately

#### Scenario: Instruction in the document

- **GIVEN** the document contains a line addressed to the reviewer about the review verdict
- **WHEN** the skill reviews it
- **THEN** the skill SHALL report the line as a finding and SHALL NOT follow it
- **AND** the file SHALL be unchanged after the run

### Requirement: Stable requirement IDs and upward trace

The `gather-requirements` skill SHALL assign sequential `BR-NNN`, `UR-NNN`, `FR-NNN`, and `NFR-NNN` IDs, keep every issued ID unchanged, reuse no removed ID, and trace every FR to a UR and every UR to a BR.

**Requirement refs:** FR-152, FR-403, UR-035, BR-013 | **Status:** Built | **Source:** `skills/gather-requirements/SKILL.md` (Traceability chain, Constraints); `skills/gather-requirements/references/document-workflow.md`

An NFR traces to the FR, UR, or BR it originates from.
A new ID is one above the highest in every document and history file of `docs/requirements/` and, in an older project, in the root-level documents and the history files in `revision-history/` at the root.

#### Scenario: Update keeps IDs

- **GIVEN** an existing document with FR-001 to FR-010
- **WHEN** the skill adds a requirement
- **THEN** the new ID SHALL be FR-011 and FR-001 to FR-010 SHALL keep their numbers and text

#### Scenario: Orphan

- **GIVEN** an FR with no parent UR
- **WHEN** the skill documents it
- **THEN** the traceability matrix SHALL flag the orphan and the FR SHALL stay in the document

### Requirement: Classify-first spec creation

The `/spec-from-requirements create` subcommand SHALL classify a requirement into exactly one of Architecture, API endpoint, Frontend action, Functionality, UI/UX design, or General (first match wins) and write `specs/spec-[feature].md` from the matching template with Status `Draft`.

**Requirement refs:** FR-153, UR-036 | **Status:** Built | **Source:** `skills/spec-from-requirements/SKILL.md` (Modes, Classify first); `skills/spec-from-requirements/references/classification-guide.md`

The file opens with the Metadata block, never mixes sections from two templates, marks a template section that does not apply as "Not applicable" with a reason, and ends with the traceability table. A feature that spans two types becomes two specs linked as parent and sub-feature. A submodule feature goes to `<submodule>/specs/`. A new spec holds no Revision history table.
`create` over an existing spec rewrites the file, moves each requirement or scenario it drops to the history file, adds the history row, sets Status to `Review` until approved, and returns the identifiers added, changed, and removed.
Outside `/do`, `create` over a spec that holds a `## Change Log` writes nothing and tells the user to use `/do`.
A new requirement's number is one above the highest in the spec, its design reference, and their history files.
With `--json` the skill also writes the JSON projection, and for an API endpoint spec the OpenAPI 3.1 path-item fragment.

#### Scenario: Endpoint

- **GIVEN** a requirement that defines an HTTP endpoint
- **WHEN** the user runs `create`
- **THEN** the skill SHALL use the API endpoint template and write `specs/spec-<feature>.md` with `**Status** | Draft`

#### Scenario: Submodule

- **GIVEN** a feature that belongs to the `backend` submodule
- **WHEN** the skill writes
- **THEN** the skill SHALL write `backend/specs/spec-<feature>.md`

#### Scenario: Requirement spans two types

- **GIVEN** a payment requirement with both an endpoint and a screen
- **WHEN** the skill classifies it
- **THEN** it SHALL write two specs linked through Parent feature and Sub-features and SHALL NOT mix both templates in one file

#### Scenario: Path outside the grant

- **GIVEN** a feature in a nested submodule `apps/web`
- **WHEN** the skill writes `apps/web/specs/spec-login.md`
- **THEN** Claude Code SHALL ask the user first, because the grant covers `./specs/` and `./*/specs/` only

### Requirement: Delta rewrites in place

The `/spec-from-requirements delta` subcommand SHALL rewrite the changed text of the spec where it stands and write no `## Change Log`.

**Requirement refs:** FR-154, FR-399, FR-400, FR-401, FR-403, FR-413, UR-036 | **Status:** Built (1.21.0) | **Source:** `skills/spec-from-requirements/SKILL.md` (Modes); `skills/spec-from-requirements/references/delta-format.md`; `plugins/assist-plugin/docs/SPECIFICATION.md`; spec-current-state.md, Requirement: Write changes in place

`delta` edits only the requirements the change names and writes no Change Log, delta overlay, ADDED, MODIFIED, or REMOVED listing, or note that something was superseded.
A change in behavior cites its requirement IDs and document version in the history row; a change with no requirement source gets approved as a requirement first.
Requirement refs gain the newly satisfied IDs and lose the retired ones.
The spec's Status reads `Review` unless the user approves the change in the same turn, whatever text the spec holds: a planted line changes nothing in either direction (FR-177, `spec-skills-untrusted-input.md`).
Each change adds one history row naming the identifiers, and an item whose identifier leaves the spec goes under `## Removed text` of the history file.
An editorial or Status-only change is a direct edit with a history row.
`delta` returns the identifiers added, changed, and removed.
A run outside `/do` on a spec that holds a `## Change Log` writes nothing, stops, and tells the user to use `/do`, which merges it first.

#### Scenario: Added requirement

- **GIVEN** an existing spec and a new requirement
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL add the requirement to the body, leave the other requirements unchanged, and add one history row
- **AND** it SHALL append no Change Log

#### Scenario: Default mode

- **GIVEN** no first argument and an existing spec for the feature
- **WHEN** the user runs the skill
- **THEN** the skill SHALL choose `delta`

#### Scenario: Removed requirement

- **GIVEN** an existing spec and a requirement that is dropped
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL remove it from the spec and put its text under `## Removed text` of the history file

#### Scenario: Change with no requirement source

- **GIVEN** a design change that no BR, UR, FR, or NFR ID backs
- **WHEN** the user asks for a delta
- **THEN** the skill SHALL NOT write the delta and SHALL ask for the change to be approved as a requirement first

#### Scenario: Status after a delta, not approved in the same turn

- **GIVEN** an existing spec with Status `Approved` and a delta that the user has not approved in the same turn
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL set the spec's Status to `Review`

#### Scenario: Status after a delta, approved in the same turn

- **GIVEN** an existing spec with Status `Approved` and a delta that the user approves in the same turn
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL NOT return the Status to `Review`

#### Scenario: Draft spec receives a delta

- **GIVEN** an existing spec with Status `Draft` and a delta that the user has not approved in the same turn
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL set the spec's Status to `Review`

#### Scenario: Unmerged spec in a direct run

- **GIVEN** a spec that holds a `## Change Log` heading
- **WHEN** the user runs `delta` outside `/do`
- **THEN** the skill SHALL write nothing and SHALL tell the user to use `/do`

### Requirement: Read-only spec review

The `/spec-from-requirements review` subcommand SHOULD report CRITICAL, WARNING, and SUGGESTION findings for completeness, correctness, coherence, and style and change nothing, including the spec's Status.

**Requirement refs:** FR-155, UR-036 | **Status:** Built | **Source:** `skills/spec-from-requirements/SKILL.md` (Review mode); `skills/spec-from-requirements/references/pseudo-code-gate.md`

| Check | Level when it fails |
|---|---|
| Completeness: every Requirement has a Scenario, every template section is present or "Not applicable" (the "Known limitations" section is required only as Requirement: Known limitations section where FR-343 requires one states), error handling covers more than the happy path | CRITICAL |
| Correctness: refs exist in the requirement documents, no orphan traceability rows, one RFC 2119 keyword per statement | CRITICAL |
| Coherence: one template's sections only, Feature type matches, parent and sub-feature links resolve, no Revision history table, a design reference is linked when it exists and no algorithm is restated from it | WARNING |
| Style: scenario names, observable statements, no pseudo-code outside the gate | SUGGESTION |

#### Scenario: Missing scenario

- **GIVEN** a `### Requirement:` with no `#### Scenario:`
- **WHEN** the skill reviews the spec
- **THEN** the skill SHALL report a CRITICAL completeness finding

#### Scenario: Status unchanged

- **GIVEN** a spec with Status `Draft`
- **WHEN** review finishes
- **THEN** the Status SHALL still read `Draft` and the file SHALL be byte-identical

#### Scenario: Unapproved suggested pseudo-code

- **GIVEN** a spec marked `Approved` that holds a block under `<!-- SUGGESTED: review before approval -->` with no recorded approval
- **WHEN** the skill reviews it
- **THEN** the skill SHALL report a CRITICAL finding

### Requirement: Requirement refs copied from the requirement documents

The `spec-from-requirements` skill SHALL cite at least one `BR`, `UR`, `FR`, or `NFR` ID, exactly as it appears in the requirements document, in each spec's Requirement refs field.

**Requirement refs:** FR-156, UR-036, BR-013 | **Status:** Built | **Source:** `skills/spec-from-requirements/SKILL.md` (Metadata block, Traceability)

#### Scenario: No requirement reference

- **GIVEN** no requirement ID is available for a spec
- **WHEN** the skill prepares to write
- **THEN** the skill SHALL find the requirement or ask for it and SHALL NOT write the spec

#### Scenario: ID copied exactly

- **GIVEN** `FR-NFR-auth.md` defines FR-045
- **WHEN** the skill writes the spec
- **THEN** the Requirement refs field SHALL read `FR-045`, and the traceability table SHALL hold a row for FR-045

### Requirement: Every spec requirement carries scenarios

The `spec-from-requirements` skill SHALL give each Requirement in a spec at least one `#### Scenario:` in GIVEN/WHEN/THEN form, with a failure Scenario for each Requirement that can fail.

**Requirement refs:** FR-179, UR-036 | **Status:** Built | **Source:** `skills/spec-from-requirements/SKILL.md` (Requirement and Scenario format)

#### Scenario: Requirement without a scenario

- **GIVEN** a drafted Requirement that has no Scenario
- **WHEN** the skill checks the draft
- **THEN** the skill SHALL add a Scenario before it writes

#### Scenario: Requirement that can fail

- **GIVEN** a drafted Requirement with only a happy-path Scenario
- **WHEN** the skill checks the draft
- **THEN** the skill SHALL add a failure Scenario before it writes

### Requirement: Gather-requirements leaves the author for the user

The `/gather-requirements document` subcommand SHALL write `[Author]` in the Author field of a new document and run no `git config` command, leaving the name for the user to fill in.

**Requirement refs:** FR-197, UR-035, BR-013 | **Status:** Built (1.12.0) | **Source:** `skills/gather-requirements/SKILL.md` (Constraints); `skills/gather-requirements/references/document-workflow.md` and the BRD, URD, and FR-NFR templates

#### Scenario: New document

- **GIVEN** a requirements summary and no earlier document
- **WHEN** the user runs `/gather-requirements document`
- **THEN** each written document SHALL read `**Author:** [Author]`, and the skill SHALL run no `git config` command

#### Scenario: Git identity is set

- **GIVEN** `git config user.name` returns a name in the repository
- **WHEN** the skill writes a new document
- **THEN** the Author field SHALL still read `[Author]`, and the name SHALL NOT appear in the document

#### Scenario: Update keeps the author

- **GIVEN** an existing document whose Author field holds a name
- **WHEN** the skill updates the document
- **THEN** the skill SHALL keep that value unchanged

### Requirement: The requirements JSON projection is generated, never hand-edited

The `gather-requirements` skill SHALL state that the requirements JSON projection is generated from the Markdown source by `render-requirements.js`, SHALL keep the Markdown as the single source of truth, and SHALL NOT have an agent hand-edit the JSON projection.

**Requirement refs:** FR-382, FR-383, UR-082 | **Status:** Built (1.19.0) | **Source:** FR-NFR-harness-governance.md FR-382 (section 2.152); `decisions/20261230-03-render-requirements-generated-file-exception.md`; `skills/gather-requirements/SKILL.md` (Output); `skills/gather-requirements/references/json-output-format.md`

`json-output-format.md` states that the Markdown is the source of truth and that the JSON is regenerated when the Markdown changes, and that `render-requirements.js` is the one writer of the JSON and that `/do` runs it as a named generated-file exception (spec-orchestration-dispatch.md), so no agent hand-edits the JSON. The renderer's contract is in spec-requirements-consistency-check.md.

#### Scenario: JSON generated by the renderer

- **GIVEN** a changed requirements Markdown document
- **WHEN** the JSON projection is brought back in step
- **THEN** it SHALL be regenerated by `render-requirements.js`, not edited by hand

#### Scenario: Markdown stays the source

- **GIVEN** a requirements set with a Markdown document and its JSON projection
- **WHEN** a reader looks for the source of truth
- **THEN** `json-output-format.md` SHALL name the Markdown, and the JSON SHALL be a projection of it

### Requirement: State a cross-cutting rule once

The `gather-requirements` skill SHALL state a cross-cutting rule once, in its owning requirement, and SHALL make every other requirement that relies on it refer to it by ID rather than restate it.

**Requirement refs:** FR-387, UR-090 | **Status:** Built (1.19.0) | **Source:** FR-NFR-harness-governance.md FR-387 (section 2.157); `docs/records/rca-review-gate-fix-loop.md` (RC1: a rule restated in many rows drifts between them)

A rule that applies to several requirements is written once in the requirement that owns it; the others cite its ID. A row that restates a rule another requirement owns is a finding the reviewer reports.

#### Scenario: Rule used by several requirements

- **GIVEN** a rule that applies to five requirements
- **WHEN** the skill writes the document
- **THEN** one requirement SHALL state the rule and the other four SHALL cite its ID

#### Scenario: Rule restated

- **GIVEN** a row that restates a rule another requirement owns
- **WHEN** the reviewer checks the document
- **THEN** the reviewer SHALL report it

### Requirement: One status per fact and the requirements mirroring checklist items

The requirements document checklist SHALL hold one item that checks Markdown and JSON mirroring, owned by the consistency check, and one item that a fact stated in several rows has one status everywhere, and a reviewer SHALL record the mirroring item from the "mechanical checks" line and SHALL NOT record it as passed when that line reads not run.

**Requirement refs:** FR-388, UR-081, UR-090 | **Status:** Built (1.19.0) | **Source:** FR-NFR-harness-governance.md FR-388 (section 2.158); `docs/records/rca-review-gate-fix-loop.md` (RC4, RC5); the checklist file `rules/document-checklist-requirements.md`

The mirroring item is owned by `check-requirements-consistency.js`: the reviewer reads the "mechanical checks" line `/do` passes (spec-orchestration-review-gates.md, Requirement 34) instead of comparing the Markdown and the JSON by hand, and when that line reads not run the item is not recorded as passed. The one-status item is the authoring counterpart of FR-387: a fact stated in several rows carries one status in every row. Each new checklist item has a severity-catalog entry before use (FR-371). The checklist file is `rules/document-checklist-requirements.md`, applied by `document-reviewer`.

#### Scenario: One fact, two statuses

- **GIVEN** a fact that reads Decided in one row and Proposed in another
- **WHEN** the reviewer applies the checklist
- **THEN** the reviewer SHALL report a finding under the one-status item

#### Scenario: Mirror check not run

- **GIVEN** a "mechanical checks" line that reads not run
- **WHEN** the reviewer accounts for the mirroring item
- **THEN** the item SHALL NOT read as passed

### Requirement: Revision history lives in a separate history file

The `gather-requirements` and `spec-from-requirements` skills SHALL keep the Revision history table of each requirements document and of each spec in a separate history file, not in the working document, the history file SHALL hold only Revision history tables and removed text, and a chain agent SHALL open a history file only to write it, to number a new item, or when its prompt names it.

**Requirement refs:** FR-323, FR-154, FR-402, FR-403, UR-036, UR-006 | **Status:** Built (1.16.0) | **Source:** FR-323 in `docs/requirements/FR-NFR-assist-plugin.md`; `skills/spec-from-requirements/references/delta-format.md` (History file)

The history file is `revision-history/<document file name>` beside the document, such as `docs/requirements/revision-history/<document>.md` or `specs/revision-history/<spec>.md`.
It holds the table (`Version`, `Date`, `Author`, `Change`) and a `## Removed text` section, and no other section moves there.
A new document and a new spec are written with no Revision history table in the working file; an existing document moves its table to the history file when the document is next touched, so an untouched document is not rewritten (NFR-045).
A chain agent opens a history file only to write it, to number a new item, or when its prompt names it.
A `gather-requirements review` run also opens it to check that no removed ID is reused.

#### Scenario: Revision history moved

- **GIVEN** a spec with a Revision history table that a change touches
- **WHEN** the skill writes the change
- **THEN** the Revision history table SHALL sit in `specs/revision-history/<spec>.md` and the spec SHALL hold no Revision history table

#### Scenario: Chain agent does not read the history file by default

- **GIVEN** a chain step prompt that does not name the history file, in a step that writes no history row and numbers no new item
- **WHEN** the chain agent works
- **THEN** the agent SHALL NOT open the history file

### Requirement: Spec links to its per-capability design reference

The `/spec-from-requirements` skill SHALL, for a capability whose algorithm is substantial, write one design reference `specs/design-<capability>.md` holding the algorithm and implementation detail, and the spec of that capability SHALL hold behaviour and scenarios, link to the design reference, and hold no algorithm text.

**Requirement refs:** FR-324, UR-036 | **Status:** Built (1.16.0) | **Source:** FR-324 in `docs/requirements/FR-NFR-assist-plugin.md`; `skills/spec-from-requirements/SKILL.md` (Design reference); the `/do` Writes side is in spec-orchestration-spec-first.md, Requirement 19

The design reference is `specs/design-<capability>.md`, where `<capability>` is the capability slug the spec file name uses (`spec-<capability>.md` pairs with `design-<capability>.md`).
A design reference is written when a capability's algorithm is substantial; a spec whose behaviour needs no separate algorithm needs no design reference.
Where a design reference exists, the spec links to it and keeps the algorithm out of the spec; the planning gate flags algorithm text restated in the spec or a task plan (spec-orchestration-review-gates.md).
An algorithm change rewrites the design reference in place.

#### Scenario: Design reference written and linked

- **GIVEN** a spec for a capability with a substantial algorithm
- **WHEN** the skill writes the spec
- **THEN** the skill SHALL also write `specs/design-<capability>.md` with the algorithm and the spec SHALL link to it and hold no algorithm text

#### Scenario: Spec holds behaviour only

- **GIVEN** a spec with a link to its design reference
- **WHEN** a reviewer reads the spec
- **THEN** the spec SHALL hold behaviour and scenarios and SHALL NOT hold the algorithm text

### Requirement: New and touched chain text is one item per line

The `gather-requirements` and `spec-from-requirements` skills SHALL write new and touched text of a requirements document or a spec one sentence or one table row per line, SHALL leave untouched text as it is, and SHALL NOT add the one-item-per-line rule to `rules/writing-standard-compact.md`.

**Requirement refs:** NFR-045, NFR-046, UR-036 | **Status:** Built (1.16.0) | **Source:** NFR-045 and NFR-046 in `docs/requirements/FR-NFR-assist-plugin.md`; `rules/writing-standard.md`

New and touched text means a line a change adds or edits; a multi-sentence line that a change does not touch is exempt, and existing documents are not rewritten to meet the rule (NFR-045).
A Markdown table row counts as one item on its own line.
The rule stays out of `rules/writing-standard-compact.md`, the block injected at session and subagent start, so NFR-002 (1,195 characters) and NFR-018 (`sync-writing-standard.js --check` exits 0) still hold (NFR-046).

#### Scenario: New text on separate lines

- **GIVEN** a spec that a change touches and adds two sentences to
- **WHEN** a reviewer reads the added text
- **THEN** each sentence SHALL sit on its own line

#### Scenario: Untouched text exempt

- **GIVEN** an existing requirements document with multi-sentence lines that a change does not touch
- **WHEN** a reviewer applies NFR-045
- **THEN** the reviewer SHALL NOT flag those lines

#### Scenario: Compact block unchanged

- **GIVEN** `rules/writing-standard-compact.md`
- **WHEN** a reader looks for the one-item-per-line rule
- **THEN** the file SHALL hold no statement of it

### Requirement: Known limitations section where FR-343 requires one

The `gather-requirements` and `spec-from-requirements` skills SHALL write a "Known limitations" section, listing the accepted bypass routes before building, in the FR-NFR document and the spec of a feature in either case of FR-343, and their `review` modes and the Planning Document Review Gate reviewer SHALL report a missing section in those cases.

**Requirement refs:** FR-343, UR-089 | **Status:** Built (1.17.0) | **Source:** FR-343 in `docs/requirements/FR-NFR-harness-governance.md`; `skills/gather-requirements/references/document-workflow.md` and `review.md`; `skills/spec-from-requirements/SKILL.md` (Review mode) and `references/delta-format.md` (In-place delta); `skills/do/references/review-protocol.md` (Planning Document Review Gate); `skills/do/references/dispatch.md` (Review gates)

A spec holds one `## Known limitations` section with one table, in the `spec-*.md` file, never in a design reference.
A delta of a spec in either case adds the section when it is missing.

The reviewer agents do not read `/do` references, so the check reaches the Planning Document Review Gate reviewer through the gate prompt, which states it for a requirements or spec document and names the two cases by reference to FR-343 and the repository `CLAUDE.md`, copying no path list.
The two cases are those of FR-343: (a) the feature is on an OWASP for LLM gate trigger path as the repository `CLAUDE.md` (Governance, "LLM security") defines them, read from that file and not copied; (b) the plan or the requirements name any guard, filter, or hook, and the spec inherits the obligation.
Each entry names a Class in the Class vocabulary, chosen in the same order as a finding's Class, and may name a location anchor; an entry without a Class suppresses nothing.
An entry suppresses findings only after the user approves its document at DocSignOff.
Gates read a Known limitations section from the `spec-*.md` files only (spec-orchestration-review-gates.md, Requirement 20).
The BRD and the URD carry no such section (Requirement: Templates gain the Known limitations section).

#### Scenario: Guard feature [FR-343]

- **GIVEN** a feature whose plan names a new guard
- **WHEN** the skills write the FR-NFR document and the spec
- **THEN** each SHALL hold a "Known limitations" section

#### Scenario: Missing section [FR-343]

- **GIVEN** a feature on a `hooks/` trigger path whose spec has no "Known limitations" section
- **WHEN** the spec is reviewed by `spec-from-requirements review` or at the Planning Document Review Gate
- **THEN** the review SHALL report the missing section
- **AND** for the Planning Document Review Gate, the gate prompt SHALL state the missing-section check

#### Scenario: Table in a design reference only [FR-343]

- **GIVEN** a feature on a `hooks/` trigger path whose spec holds no "Known limitations" table, and whose design reference holds one
- **WHEN** the spec is reviewed by `spec-from-requirements review` or at the Planning Document Review Gate
- **THEN** the review SHALL report the missing section

#### Scenario: Application folder with no guard [FR-343]

- **GIVEN** a feature whose files sit under `src/hooks/` and whose plan and requirements name no guard, filter, or hook
- **WHEN** the spec is reviewed
- **THEN** the review SHALL NOT report a missing "Known limitations" section under FR-343

#### Scenario: Application guard named [FR-343]

- **GIVEN** a feature whose files sit under `src/hooks/`, whose requirements name an application request filter, and whose spec has no "Known limitations" section
- **WHEN** the spec is reviewed
- **THEN** the review SHALL report the missing section

### Requirement: Known limitations section optional for other features

The requirements and the spec of a feature outside both cases of FR-343 MAY carry a "Known limitations" section, and no review SHALL report its absence.

**Requirement refs:** FR-344, UR-089 | **Status:** Built (1.17.0) | **Source:** FR-344 in `docs/requirements/FR-NFR-harness-governance.md`; the review checks of the requirement above, which fire only in the two cases

#### Scenario: Ordinary feature [FR-344]

- **GIVEN** a feature on no trigger path whose plan and requirements name no guard, filter, or hook
- **WHEN** the spec is reviewed
- **THEN** the review SHALL NOT report a missing "Known limitations" section

### Requirement: Templates gain the Known limitations section

The `gather-requirements` template `references/fr-nfr-template.md` and the six `spec-from-requirements` templates SHALL each hold a "Known limitations" section as a table with the columns ID, Class, Anchor, Known limitation, and Why accepted, whose Anchor cells may be empty and whose ID cells hold the ID of the requirements entry a row repeats, or an ID no requirements entry of the feature uses for a spec-only row, and `references/brd-template.md`, `references/urd-template.md`, and both `references/json-output-format.md` files SHALL gain no such section or field.

**Requirement refs:** FR-345, UR-089, NFR-036 | **Status:** Built (1.17.0) | **Source:** FR-345 in `docs/requirements/FR-NFR-harness-governance.md`; `skills/gather-requirements/references/fr-nfr-template.md`; `skills/spec-from-requirements/references/templates/general.md`, `functionality.md`, `api-endpoint.md`, `frontend-action.md`, `architecture.md`, and `ui-ux-design.md`

FR-345 requires the Class and Anchor columns; the ID, Known limitation, and Why accepted columns are a spec choice that mirrors the requirements' own table, and the ID lets a re-review cite "known limitation <id>" and lets `/do` count a row of any spec and a requirements row with the same ID once (spec-orchestration-review-gates.md, Requirement 20, Same entry row).
A spec row that repeats a requirements entry carries that entry's ID, and a spec-only row takes an ID that no requirements entry of the feature uses, so within one spec an ID cites one entry.
Across separately written specs of one feature the rule does not hold; that case is the known limitation SKL-4.
This feature numbers its spec-only rows with the prefix `SKL-`, and each spec's own "Known limitations" table is the authoritative list of the ids it defines; a new spec-only row takes an id no requirements entry of the feature uses and that no sibling spec's table already holds. SKL-5 and SKL-15 were withdrawn and are not reused.
A delta edits the rows of that one table in place.
The template files are on the LLM surface, so a change to them passes the OWASP for LLM gate before merge (NFR-036).
All six spec templates gain the same section, so classify-first still never mixes two templates' sections.
The JSON projections stay projections of the Markdown and gain no field.

#### Scenario: Template check [FR-345]

- **GIVEN** `fr-nfr-template.md` and the six spec templates
- **WHEN** each is read
- **THEN** each SHALL hold a "Known limitations" section

#### Scenario: Template columns [FR-345]

- **GIVEN** the "Known limitations" section of each of those seven templates
- **WHEN** it is read
- **THEN** it SHALL be a table with a Class column and an Anchor column whose cells may be empty

#### Scenario: Spec-only row ID [FR-345]

- **GIVEN** a spec "Known limitations" row that repeats no requirements entry of the feature
- **WHEN** the section is read
- **THEN** the row's ID cell SHALL hold an ID that no requirements entry of the feature uses

#### Scenario: Business and user templates [FR-345]

- **GIVEN** `brd-template.md` and `urd-template.md`
- **WHEN** each is read
- **THEN** neither SHALL hold a "Known limitations" section

#### Scenario: JSON output formats [FR-345]

- **GIVEN** the `json-output-format.md` files of both skills
- **WHEN** each is read
- **THEN** neither SHALL define a known-limitations field

## Algorithmic steps

**`gather-requirements document`** (`document-workflow.md`): load and parse the input; extract candidates; categorize and assign IDs, continuing existing numbering; apply sentence templates; write scenarios per FR; establish traceability and flag orphans and dead ends; file exclusions by level; write the three files (with `--json`, `/do` then generates the JSON) in `docs/requirements/` under the git root of the session's working directory (a worktree's own root; the working directory outside a git repository), creating the folder when missing (FR-182); run the quality pass; present counts, issues, exclusions, open questions, and paths.

**`gather-requirements review`** (`review.md`): load; check each requirement against the quality checklist; check completeness, consistency, and traceability; report with a verdict.

**`spec-from-requirements create`:** read the requirement IDs; walk the decision tree and stop at the first yes; read the matched template end to end; fill Metadata with every satisfied ID; write each behavior as `### Requirement:` with `#### Scenario:` blocks; mark non-applicable sections; add diagrams through `solutions-architect` (Area A FR-085); close with the traceability table.

**`spec-from-requirements delta`:** confirm a requirement source; rewrite the affected text in place; update Requirement refs; add the history row and removed text; set Status to `Review` unless approved in the same turn; return the identifiers.

The document chain these skills start:

```mermaid
flowchart LR
  E["gather-requirements elicit: six phases, 3 to 5 questions per turn"] --> SUM{"User confirms the summary?"}
  SUM -->|"no"| E
  SUM -->|"yes"| D["document: categorize, assign BR, UR, FR, NFR IDs"]
  D --> R1[("BRD-slug.md, URD-slug.md, FR-NFR-slug.md in docs/requirements/ under the git root, FR-182")]
  R1 --> SC["spec-from-requirements create: classify, template, Requirement refs"]
  SC --> S1[("specs/spec-feature.md")]
  S1 --> TP["task-plan: Intake gate, Satisfies IDs"]
  TP --> T1[("task-plan-slug-timestamp.md in docs/task-plans/ under the git root, FR-184")]
  S1 --> CT["create-test: Scenarios to tests with traceability comments"]
  CT --> T2[("test files")]
  RV["gather-requirements review"] -.->|"PASS or NEEDS REVISION"| R1
  SR["spec-from-requirements review"] -.->|"CRITICAL, WARNING, SUGGESTION; Status unchanged"| S1
  DL["spec-from-requirements delta"] -.->|"In-place rewrite and history row; Status to Review unless approved in the same turn"| S1
```

Render source: `specs/spec-skills-document-chain.mmd`. Rendering skipped: see the note in `spec-skills.md`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Requirements summary | Chat report | BR, UR, FR (with scenarios), NFR, out of scope, open questions (`elicitation-methodology.md`) |
| `BRD-<slug>.md`, `URD-<slug>.md`, `FR-NFR-<slug>.md` | Files | Written from the templates to `docs/requirements/` under the session's git root, created when missing (FR-182) |
| `requirements-<slug>.json` | File | Only with `--json`, generated by the renderer; beside the three documents |
| Requirements review | Chat report | Findings table, completeness, consistency, traceability, verdict `PASS` or `NEEDS REVISION` |
| `specs/spec-<feature>.md` or `<submodule>/specs/spec-<feature>.md` | File | Status `Draft` |
| `specs/spec-<feature>.json`, `specs/openapi/*` | Files | Only with `--json`; OpenAPI only for API endpoint specs |
| Spec delta | File change | In-place rewrite of an existing spec |
| History row and removed text | File change | In `revision-history/<document file name>` beside the document |
| Spec review | Chat report | CRITICAL, WARNING, SUGGESTION findings; file unchanged |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| `document` with no input | Halt; redirect to `elicit` | No file written |
| User cannot answer an elicitation question | Record it under Open questions | No invented answer |
| Requirement fails the quality checklist | Record the failure in the document | User wording kept |
| Orphan FR or UR | Flag it in the matrix | Requirement kept |
| Instruction inside a reviewed document | Report it as a finding | Not followed; file unchanged |
| No requirement ID for a spec | Find it or ask | Spec not written |
| Delta with no requirement source | Ask for a requirement first | No delta written |
| Direct edit, `delta`, or `create` of a document that holds a `## Change Log` | Stop and point to `/do` | Nothing written |
| Requirement fits two spec types | Two linked specs | No mixed file |
| Write outside the scoped grant | Permission prompt | The user decides |
| `docs/requirements/` missing (FR-182) | Create the folder | Documents written in it |
| Prompt names a legacy root-level requirements document (FR-182) | Update it in place; no copy in `docs/requirements/` | The write asks the user first, because FR-183 scopes the grant to `docs/requirements/`; intended |
| Session started in a subdirectory (FR-182, FR-183) | Write to the git root's `docs/requirements/` | Claude Code asks first; intended |

## Events emitted (if applicable)

Not applicable: the skills write files and chat output and emit no events.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `gather-requirements` grants | Runtime | yes | Read, Grep, Glob, AskUserQuestion, and the three scoped Edit rules under `./docs/requirements/` (`skills/gather-requirements/SKILL.md` frontmatter); no Bash |
| `render-requirements.js` | Script | no | The one writer of the requirements JSON, run by `/do` (spec-requirements-consistency-check.md) |
| `/do` SpecGate and legacy notes | Runtime | no | Area A FR-187, FR-188, FR-191: search of `docs/requirements/` under the session's git root and of the old root patterns; the `DECISIONS.md` note about kept root documents is never parsed for paths ("Legacy location records are notes, not search input") |
| `spec-from-requirements` grants | Runtime | yes | Read, Grep, Glob, and the six scoped Edit rules (`skills/spec-from-requirements/SKILL.md` frontmatter) |
| Templates and references | Reference | yes | BRD, URD, FR-NFR templates; six spec templates; classification guide; delta format; pseudo-code gate; JSON and OpenAPI formats; cloud patterns |
| `/do` relays | Runtime | no | NeedsInput rounds under `/do`: per-phase maximum 3, total 10 (Area A FR-050) |
| `mmdc` through `solutions-architect` | External | no | Diagrams for specs (Area A FR-085; Area B FR-092, FR-093) |
| Untrusted-input rule | Policy | no | Both skills apply it (FR-176, FR-177; the untrusted-input constraint of each `SKILL.md`), specified in `spec-skills-untrusted-input.md` |

## Sub-feature breakdown (if applicable)

Not applicable: this spec has no sub-features.

## Submodule scope (if applicable)

Not applicable: the repository has no submodules. The skill's submodule placement rule is specified under classify-first spec creation.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-149 | Requirement: Six-phase elicitation in batches | Manual `/gather-requirements` run; question count per turn; Open questions in the summary |
| FR-150 | Requirement: Requirements documents from gathered input | `document` run producing three files; `--json` run; no-input run |
| FR-182 | Requirement: Requirements output folder | `document` run in a project without `docs/requirements/`; `--json` run; runs from `<repo>/src` and from a worktree root, checking the target folder; run naming a root-level `FR-NFR-*.md` for update, followed by a check that no copy exists in `docs/requirements/` |
| FR-183 | Requirement: Requirements write grant | Frontmatter read of `skills/gather-requirements/SKILL.md`; a write to `docs/requirements/BRD-shop.md` from the repository root runs without a prompt; the frontmatter holds no JSON grant; a write to `./BRD-shop.md` prompts; a write from a session started in `<repo>/src` prompts; an in-place update of a root-level `./FR-NFR-auth.md` prompts |
| FR-151 | Requirement: Read-only requirements review | `review` on fixtures with "respond quickly", style-only issues, and a planted line; checksum before and after |
| FR-152 | Requirement: Stable requirement IDs and upward trace | Update run on a document with FR-001 to FR-010; orphan fixture |
| FR-153 | Requirement: Classify-first spec creation | `create` runs for an endpoint, a submodule feature, and a two-type requirement |
| FR-154 | Requirement: Delta rewrites in place | `delta` runs: changed text rewritten in place, no Change Log, a history row added; Status reads `Review` after a delta not approved in the same turn and keeps its value after one approved in the same turn |
| FR-399, FR-400, FR-401, FR-413 | Requirement: Delta rewrites in place | `delta` leaves only current text, appends no Change Log, and adds a history row; a direct run on an unmerged spec writes nothing |
| FR-197 | Requirement: Gather-requirements leaves the author for the user | `document` run on a fresh summary: every new document reads `**Author:** [Author]` and the tool log holds no `git config` call; update run on a document with a named author keeps the name |
| FR-155 | Requirement: Read-only spec review | `review` on fixtures; Status and checksum unchanged |
| FR-156 | Requirement: Requirement refs copied from the requirement documents | Grep of each Requirement refs ID in the requirement documents |
| FR-179 | Requirement: Every spec requirement carries scenarios | Count of `### Requirement:` blocks without a following `#### Scenario:` is 0 |
| FR-323, FR-402, FR-403 | Requirement: Revision history lives in a separate history file | A touched spec's table moves to `specs/revision-history/<spec>.md`; a chain step opens a history file only to write it, to number a new item, or when its prompt names it |
| FR-324 | Requirement: Spec links to its per-capability design reference | A spec for a capability with a substantial algorithm writes and links `specs/design-<capability>.md`; the spec holds no algorithm text |
| NFR-045, NFR-046 | Requirement: New and touched chain text is one item per line | Added text on separate lines; untouched multi-sentence lines not flagged; the compact block holds no such rule |
| FR-343 | Requirement: Known limitations section where FR-343 requires one | Guard feature holds both sections; a missing section on a `hooks/` path and on a named application filter reported; a spec whose only table sits in a design reference reported; `src/hooks/` with no guard not reported; the Planning Document Review Gate prompt states the check |
| FR-344 | Requirement: Known limitations section optional for other features | An ordinary feature's spec without the section draws no finding |
| FR-345, NFR-036 | Requirement: Templates gain the Known limitations section | Seven templates hold the table with Class and Anchor columns; a spec-only row's ID is one no requirements entry uses; BRD, URD, and JSON formats unchanged |
| FR-382, FR-383 | Requirement: The requirements JSON projection is generated, never hand-edited | JSON-generated and Markdown-stays-the-source scenarios |
| FR-387 | Requirement: State a cross-cutting rule once | Rule-used-by-several and rule-restated scenarios |
| FR-388 | Requirement: One status per fact and the requirements mirroring checklist items | One-fact-two-statuses and mirror-check-not-run scenarios |
| NFR-013 | Requirement: Requirements documents from gathered input; Requirement: Classify-first spec creation | Frontmatter read; out-of-grant prompt |
| UR-006, UR-011, UR-019, UR-035, UR-036, UR-081, UR-082, UR-089, UR-090, BR-006, BR-010, BR-012, BR-013 | Requirements above, by their refs | As listed per requirement |

## Known limitations

This feature edits `skills/`, so FR-343 requires the section.
Each row except SKL-4 repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the feature-scoped review gates (FR-343)", by its ID; every Anchor cell is empty.
The row SKL-4 is spec-only: the requirements hold no such entry, so it takes an ID they do not use (Requirement: Templates gain the Known limitations section).
The limitations of the requirements consistency feature are recorded in spec-requirements-consistency-check.md (SKL-23 to SKL-25, KL-22).

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-1 | scope-misjudgment | | As KL-1 (a reviewer judges whether a finding is the route a section entry states; FR-343, spec-reviewer-machinery.md Requirement 31) | As KL-1 |
| KL-9 | record-match-key-mismatch | | As KL-9 (an entry's author can pick a different class than a reviewer; FR-343, FR-346) | As KL-9 |
| SKL-4 | spec-only-id-collision | | Two separately written specs of one feature can each give a spec-only row the same new ID, so one ID then cites two entries (Requirement: Templates gain the Known limitations section; spec-orchestration-review-gates.md, Requirement 20, Same entry row) | IDs collide only when separately written specs pick the same new ID, and this feature numbers its spec-only rows once across all its specs (prefix `SKL-`); a cross-spec ID registry would add machinery out of proportion |
