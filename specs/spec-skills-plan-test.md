# spec-skills-plan-test

## Metadata

| Field | Value |
|---|---|
| **Feature** | Task planning and black-box test skills: `/task-plan`, `/create-test` |
| **Parent feature** | spec-skills.md |
| **Sub-features** | None |
| **Requirement refs** | BR-006, BR-010, BR-012, BR-013, UR-019, UR-037, UR-038, FR-157, FR-158, FR-159, FR-160, FR-184, FR-185, FR-319, FR-324, FR-325, NFR-010, NFR-013, NFR-045 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Citation paths: cited paths that start with `skills/` or `agents/` are relative to `plugins/assist-plugin/`; a citation of this repository's own requirement documents (`docs/requirements/...`) or `DECISIONS.md` is relative to this repository's root.
That rule covers citations only: the skill's output folder `docs/task-plans/` resolves against the git root of the session's working directory (`DECISIONS.md`, 2026-10-16, "docs/requirements/ and docs/task-plans/ resolve against the session's git root"), as the requirements below state.

## Description

`/task-plan` refuses a spec whose requirements lack scenarios, then writes ordered coding steps that name files, the requirement IDs each step satisfies, and the `code` skill references that apply, and checks the plan before it writes it. `/create-test` writes black-box tests from spec Scenarios, requirement documents, and public interface declarations only, covering each Scenario's input space and tracing every test to its IDs. Both run as finite-state automata (rules T1 to T9 in `skills/do/references/fsa-template.md`); under `/do` the `task-planner` agent runs `task-plan` (Area A FR-074 to FR-076) and the `developer-tester` agent runs `create-test` (Area A FR-078). `task-plan` writes its plan to `docs/task-plans/` under the session's git root, under a write grant scoped to that folder (`DECISIONS.md`, 2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/"; "docs/requirements/ and docs/task-plans/ resolve against the session's git root"), and Area B FR-186 holds the `task-planner` write bar to the same folder and root.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | `/task-plan <spec-file-or-prompt> [target-language]` (`skills/task-plan/SKILL.md`, argument hint) | A spec to plan |
| Rework | The prompt names an existing task-plan file | WritePlan changes the named file with Edit hunks only when it is in `docs/task-plans/` under the session's git root, and writes a new file there for a legacy root-level plan (`skills/task-plan/SKILL.md`, Routing and Workflow step 5) |
| Agent preload | `task-planner` (`agents/task-planner.md`, frontmatter) | Task plan step of the `/do` chain |
| User action | `/create-test [spec-file \| feature-name] [language]` (`skills/create-test/SKILL.md`, argument hint) | A spec with Scenarios |
| Agent preload | `developer-tester` (`agents/developer-tester.md`, frontmatter) | Test steps under `/do` |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Spec file | Argument | Markdown | Holds `### Requirement:` blocks, each with `#### Scenario:` |
| Requirement documents | `BRD-*.md`, `URD-*.md`, `FR-NFR-*.md` in `docs/requirements/` under the session's git root, or at the root in an older project (`DECISIONS.md`, 2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/"; "Legacy root documents and the requirements JSON") | Markdown | Grep target for cited IDs |
| Target language | Argument, codebase files, the spec's tech-context field, or the prompt, in that order | Enum | Python, TypeScript, JavaScript, Go, Rust, Kotlin, C++ (`skills/task-plan/SKILL.md`, Classify Technology Context) |
| `code` skill references | `skills/code/references/` | Files | Glob target for cited references |
| Public interface declarations | Signatures, type definitions, route and schema specs, docstrings | Source fragments | `create-test` never reads a function body |
| Framework reference | `skills/create-test/references/test-frameworks/<lang>.md` | Markdown | One per language |
| Existing task-plan path | Prompt | Path | Rework only; a root-level `./task-plan-*.md` in an older project is read, never overwritten |

## Behavior

### Requirement: Spec validation gate

The `/task-plan` skill SHALL refuse a spec in which any `### Requirement:` block lacks a `#### Scenario:`, and report the block and its line.

**Requirement refs:** FR-157, UR-037 | **Status:** Built | **Source:** `skills/task-plan/SKILL.md`, States and Validate Specification; `skills/task-plan/references/validation-rules.md`

A requirement passes when a `#### Scenario:` appears after its `### Requirement:` line and before the next requirement or the end of the file. The refusal reads `Specification incomplete: [Requirement block] has no scenarios.` with `File:` and `Line:` lines, sits in the prose above the terminal block, and ends `Error(precondition-failed)`. A missing GIVEN, WHEN, or THEN inside a present scenario is a warning only.

#### Scenario: Incomplete spec

- **GIVEN** a requirement block with no scenario at line 40 of `specs/spec-auth.md`
- **WHEN** Intake runs
- **THEN** the skill SHALL report the block, `File: specs/spec-auth.md`, and `Line: 40`, and end `Error` with class `precondition-failed`

#### Scenario: No spec path

- **GIVEN** a prompt with no readable spec path
- **WHEN** Intake runs
- **THEN** the skill SHALL end `NeedsInput` with `resume_at: Intake`

#### Scenario: Spec with no requirements

- **GIVEN** a spec file that holds no `### Requirement:` block
- **WHEN** Intake runs
- **THEN** the skill SHALL end `Error` with class `precondition-failed`

### Requirement: Ordered coding steps with sources

The `/task-plan` skill SHALL write ordered coding steps that each name files, the requirement IDs they satisfy, and the `code` skill references that apply.

**Requirement refs:** FR-157, UR-037, BR-013 | **Status:** Built | **Source:** `skills/task-plan/SKILL.md`, Plan Coding Steps and Constraints; `skills/task-plan/references/task-plan-template.md`, Implementation Steps

Each step carries `**Files:**`, `**Satisfies:**` (`[SPEC-NNN]` or a chain such as `[FR-NNN -> UC-NNN -> AC-N]`), `**Code references:**`, and `**Notes:**`. Order: domain models and types, interface definitions, database setup, services, handlers, then tests. A test step names `developer-tester` as owner and lists test paths only. Every code reference that the Step 1 example of `skills/task-plan/SKILL.md` cites exists under `skills/code/references/`. The plan invents no acceptance criterion or ID, sizes no step, and adds no refactoring step.

#### Scenario: Complete spec

- **GIVEN** a spec where every requirement has a scenario
- **WHEN** the skill plans
- **THEN** each step SHALL carry Files, Satisfies, and Code references fields

#### Scenario: Test step

- **GIVEN** a plan that includes tests for the feature
- **WHEN** the skill writes the test step
- **THEN** the step SHALL name `developer-tester` as owner and list only test paths

#### Scenario: Language not detected

- **GIVEN** no language argument, no recognizable source files, and no tech-context field
- **WHEN** ClassifyContext runs
- **THEN** the skill SHALL end `NeedsInput` with `resume_at: ClassifyContext`

#### Scenario: Example code references exist

- **GIVEN** `skills/task-plan/SKILL.md`
- **WHEN** a test globs each path in the "Code references" line of the Step 1 example under `skills/code/references/`
- **THEN** every path SHALL match a file, including `patterns/typescript/rest-crud.md`

#### Scenario: Example cites a missing reference

- **GIVEN** an example that cites `patterns/typescript/rest-crud-endpoint.md`
- **WHEN** the same test runs
- **THEN** the test SHALL fail and name the missing path

### Requirement: Plan check before writing

The `/task-plan` skill SHALL verify before writing that every Intake requirement appears in some step, and every cited ID and every modified file exists.

**Requirement refs:** FR-158, UR-037, NFR-010 | **Status:** Built | **Source:** `skills/task-plan/SKILL.md`, States; `skills/task-plan/references/validation-rules.md`

CheckPlan greps for each cited ID in the spec and its requirement documents and globs for each cited `code` reference. Accepted ID forms are `SPEC-NNN`, `FR-NNN`, `NFR-NNN`, `UC-NNN`, and `AC-N`; `REQ-NNN`, `SEC-NNN`, `CON-NNN`, and invented numbers are rejected. `rounds` counts PlanSteps passes after a `gaps` outcome; the maximum is 2.

#### Scenario: Uncovered requirement

- **GIVEN** a plan that omits one requirement
- **WHEN** CheckPlan runs
- **THEN** the skill SHALL return to PlanSteps on the first and second `gaps` and end `Error` with class `budget-exhausted` on the third, after two rework passes

#### Scenario: Unknown ID

- **GIVEN** a step cites `FR-999`, which no spec or requirement document holds
- **WHEN** CheckPlan greps for it
- **THEN** the skill SHALL return to PlanSteps and remove or replace the ID

#### Scenario: Modified file missing

- **GIVEN** a step marks `src/api/users.ts` for modification and Glob finds no such file
- **WHEN** CheckPlan runs
- **THEN** the outcome SHALL be `gaps` and the step SHALL change to create the file or name the existing path

### Requirement: Task-plan file output

The `/task-plan` skill SHALL write `task-plan-[feature-slug]-[timestamp].md` from the template, with Specification Summary, Acceptance Criteria, Implementation Steps, Ordering Rationale, and Notes for Developer, at the path and under the rework rule of Requirement: Task-plan output folder (FR-184).

**Requirement refs:** FR-157, FR-184, NFR-013, UR-037 | **Status:** Built (1.11.1) | **Source:** `skills/task-plan/SKILL.md`, States and Output; `skills/task-plan/references/task-plan-template.md`

The Acceptance Criteria section holds one row per Scenario.

#### Scenario: First run

- **GIVEN** an approved spec and no task-plan path in the prompt
- **WHEN** WritePlan runs
- **THEN** a new file `docs/task-plans/task-plan-<feature-slug>-<timestamp>.md` SHALL exist under the session's git root with the five template sections, and the outcome SHALL be `written`

#### Scenario: Rework of a root-level plan

- **GIVEN** the prompt names the root-level `task-plan-user-api-20261012-101500.md` for rework
- **WHEN** WritePlan runs
- **THEN** the skill SHALL write a new timestamped file in `docs/task-plans/` and leave the root-level file byte-identical

#### Scenario: Write refused

- **GIVEN** the write bar refuses the plan path
- **WHEN** WritePlan runs
- **THEN** the skill SHALL end `Error` with class `policy-rejection`

### Requirement: Task-plan output folder

The `/task-plan` skill SHALL write `task-plan-<feature-slug>-<timestamp>.md` to `docs/task-plans/` under the git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory), creating the folder when it is missing, on a first run and on a rework, changing the file named in the prompt with Edit hunks, and keeping its name, only when that file is already in `docs/task-plans/`.

**Requirement refs:** FR-184, FR-319, UR-037, BR-013 | **Status:** Built (1.11.1); the Edit-hunk rework since 1.16.0 | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-184; `DECISIONS.md`, 2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/"; "Legacy root documents and the requirements JSON"; "docs/requirements/ and docs/task-plans/ resolve against the session's git root"; `skills/task-plan/SKILL.md`, Routing and Workflow step 5

A root-level task plan in an older project stays where it is and is still read (`DECISIONS.md`, 2026-10-16, "Requirements in docs/requirements/, task plans in docs/task-plans/"). A session started in a subdirectory writes to the repository's `docs/task-plans/` and gets a write prompt, because the grant (FR-185) is relative to the working directory; the user decided that prompt is intended (`DECISIONS.md`, 2026-10-16, "docs/requirements/ and docs/task-plans/ resolve against the session's git root"). Under `/do`, Area B FR-186 lets `task-planner` write only `task-plan-*.md` directly under `docs/task-plans/` of the same git root, and a WritePlan that the bar refuses ends `Error(policy-rejection)` as above.

#### Scenario: First run

- **GIVEN** an approved spec and no `docs/task-plans/` folder
- **WHEN** WritePlan runs
- **THEN** the skill SHALL create the folder and write one timestamped `task-plan-*.md` file in it

#### Scenario: Fix pass on a legacy file

- **GIVEN** the prompt names the root-level `./task-plan-auth-20261012-101500.md` for a rework
- **WHEN** WritePlan runs
- **THEN** the skill SHALL write a new timestamped file in `docs/task-plans/` and leave the root-level file unchanged

#### Scenario: Rework of a plan in the task-plans folder

- **GIVEN** the prompt names `docs/task-plans/task-plan-auth-20261016-1000.md` for a rework
- **WHEN** WritePlan runs
- **THEN** the skill SHALL change that file with Edit hunks, keep its name, and leave every line that no hunk covers byte-identical

#### Scenario: Subdirectory session

- **GIVEN** a session started in `<repo>/src` inside a git repository
- **WHEN** WritePlan runs
- **THEN** the skill SHALL write to `<repo>/docs/task-plans/`, and Claude Code SHALL ask the user first because the skill's `./` grant is relative to the working directory

#### Scenario: Worktree session

- **GIVEN** a session started at the root of the worktree `<repo>/.claude/worktrees/feature-a`
- **WHEN** WritePlan runs
- **THEN** the skill SHALL write to `<repo>/.claude/worktrees/feature-a/docs/task-plans/`, the worktree's own root

### Requirement: Task-plan write grant

The `task-plan` skill SHALL pre-approve edits only to `./docs/task-plans/task-plan-*.md`.

**Requirement refs:** FR-185, UR-037, UR-019, NFR-013, BR-006 | **Status:** Built (1.11.1) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-185 and NFR-013; `DECISIONS.md` (2026-10-12, "Scoped write grants for document skills"; 2026-10-16, "docs/requirements/ and docs/task-plans/ resolve against the session's git root"); `skills/task-plan/SKILL.md`, frontmatter and Routing

The grant is relative to the session's working directory. A write from a session started in a subdirectory prompts, and the user decided that prompt is intended (`DECISIONS.md`, 2026-10-16, "docs/requirements/ and docs/task-plans/ resolve against the session's git root").

#### Scenario: Granted path

- **GIVEN** the skill writes `docs/task-plans/task-plan-auth-20261016-1000.md`
- **WHEN** Claude Code evaluates the write
- **THEN** the write SHALL run without a permission prompt

#### Scenario: Root-level path

- **GIVEN** the skill writes `./task-plan-auth.md` at the repository root
- **WHEN** Claude Code evaluates the write
- **THEN** Claude Code SHALL ask the user first

#### Scenario: Path outside both folders

- **GIVEN** the skill needs to write `notes/plan.md`
- **WHEN** Claude Code evaluates the write
- **THEN** Claude Code SHALL ask the user first, because the grant covers `./docs/task-plans/task-plan-*.md` only

#### Scenario: Session in a subdirectory

- **GIVEN** a session started in `<repo>/src` and the skill writes `<repo>/docs/task-plans/task-plan-auth.md`
- **WHEN** Claude Code evaluates the write against the `./docs/task-plans/` grant, which is relative to the working directory
- **THEN** Claude Code SHALL ask the user first

### Requirement: Black-box inputs and input-space coverage

The `/create-test` skill SHALL read only spec Scenarios, requirement documents, and public interface declarations and enumerate valid, invalid, boundary, null or empty, type-mismatch, and security-adjacent inputs per Scenario.

**Requirement refs:** FR-159, UR-038 | **Status:** Built | **Source:** `skills/create-test/SKILL.md`

Each category gets 3 to 5 representatives, and each test carries a comment naming its category and reason. Tests check the contract from input to output with no implementation-specific mocking or spy checks. Test names state what they test.

#### Scenario: Scenario to tests

- **GIVEN** a Scenario that validates an email field
- **WHEN** the skill plans coverage
- **THEN** it SHALL map the Scenario to tests for each applicable input category

#### Scenario: Spec without scenarios

- **GIVEN** a spec with no Scenarios
- **WHEN** Intake runs
- **THEN** the skill SHALL end `Error` with class `precondition-failed`

#### Scenario: Undocumented interface

- **GIVEN** a function with no signature, docstring, or spec text
- **WHEN** AssembleContext runs
- **THEN** the skill SHALL end `NeedsInput`, name the interface, and read no function body

### Requirement: Traceability comment and framework reference

The `/create-test` skill SHALL give every test a traceability comment of the form `[AC-N | SPEC-NNN | FR-NNN | ...]` with IDs sourced from existing documents, and load one framework reference for Go, Rust, Python, TypeScript, JavaScript, Kotlin, or C++.

**Requirement refs:** FR-160, UR-038, BR-013 | **Status:** Built | **Source:** `skills/create-test/SKILL.md`

The chain runs upward (AC, SPEC, FR, UR, BR); `AC-N` is the Scenario's index within its requirement and `SPEC-NNN` is required; other IDs appear when a document provides them. The skill also loads `references/black-box-methodology.md`.

#### Scenario: Comment present

- **GIVEN** a generated test for Scenario 2 of SPEC-003
- **WHEN** SelfCheck re-reads it
- **THEN** the test SHALL carry a comment such as `[AC-2 | SPEC-003 | FR-045]`

#### Scenario: Invented ID

- **GIVEN** a comment cites an ID that no document holds
- **WHEN** SelfCheck greps for it
- **THEN** the skill SHALL fix the comment before it reports `Done`

#### Scenario: Framework unknown

- **GIVEN** a target language with no reference under `test-frameworks/`
- **WHEN** AssembleContext runs
- **THEN** the skill SHALL end `NeedsInput` with outcome `framework-unknown`

### Requirement: Coverage check and self-check loops

The `/create-test` skill SHALL map every Intake ID to tests or list it as uncovered with a reason, re-read every written file before `Done`, and stop after two rework passes in either loop.

**Requirement refs:** FR-159, FR-160, UR-038, NFR-010 | **Status:** Built | **Source:** `skills/create-test/SKILL.md`, States

CheckCoverage sends `gaps` back to PlanCoverage while `rounds` is below 2 and ends `Error(budget-exhausted)` at 2. SelfCheck checks the test-path rule, the traceability comments, and the cited IDs, sends `issues` back to WriteTests while `fixes` is below 2, and ends `Error(budget-exhausted)` at 2. Compile and run are `not-run (skipped)` because the skill has no Bash. WriteTests writes only test paths; a needed non-test path, a dot-prefixed segment, a file named `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md`, or a path over 4096 characters or with NUL ends `Error(policy-rejection)`. Under `/do` the verdict is `covered=N uncovered=M` (Area A FR-078; Area B FR-108 enforces the paths for `developer-tester`).

#### Scenario: Gap closed on rework

- **GIVEN** CheckCoverage finds one Intake ID missing from the map on its first pass
- **WHEN** PlanCoverage runs again and maps it
- **THEN** CheckCoverage SHALL return `complete`

#### Scenario: Gaps persist

- **GIVEN** CheckCoverage returns `gaps` with `rounds` at 2
- **WHEN** the loop bound is reached
- **THEN** the skill SHALL end `Error` with class `budget-exhausted`

#### Scenario: Non-test path needed

- **GIVEN** a test that needs a fixture file outside every test glob
- **WHEN** WriteTests runs
- **THEN** the skill SHALL end `Error` with class `policy-rejection` and write nothing at that path

### Requirement: Task-plan delta form

The `task-plan` skill and the `task-planner` agent SHALL, on a task-plan delta, change the named task-plan file with Edit hunks limited to the steps that the changed identifiers of the spec touch, SHALL leave every step that no change touches byte-identical, and SHALL write no second file.

**Requirement refs:** FR-325, FR-319, FR-157, UR-037 | **Status:** Built (1.16.0); driven by the changed identifiers since 1.21.0 | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-325 (the task-plan delta) and FR-319 (the Edit hunks); `skills/task-plan/SKILL.md`, Delta form; `skills/task-plan/references/validation-rules.md`

A task-plan delta is a rework of an existing plan in `docs/task-plans/` that follows a spec delta; it is the reduced-chain counterpart of the `delta` mode of `spec-from-requirements` (spec-skills-requirements-specs.md).
The prompt names the task-plan file, the spec, and the identifiers of the spec that were added, changed, and removed.
An identifier is a requirement (`Requirement N`, or its heading title) or a scenario (`<requirement identifier> :: <scenario name>`).
Intake and CheckPlan check only the requirements that the added and changed identifiers name; a scenario identifier, a removed one included, adds its requirement while the spec still holds it.
The agent changes a step that a changed requirement touches, adds a step that an added requirement needs, stops a step from covering a removed scenario, and drops the citation of a removed requirement.
Under `/do` the code-review-delta path dispatches this delta behind its own plan approval (spec-orchestration-dispatch.md, Requirement 21; spec-orchestration-spec-first.md, Requirement 18), and the snapshot and hunk-rejection rule of spec-orchestration-dispatch.md (Requirement 20) judges the written hunks.
The write bar limits the Edit to `docs/task-plans/task-plan-*.md` under the session root (spec-hooks-fsa-write-bar.md).

#### Scenario: Delta edits only the affected steps

- **GIVEN** a task-plan delta whose changed identifiers touch two steps
- **WHEN** the agent applies it
- **THEN** the agent SHALL edit only those two steps with Edit hunks and SHALL leave every other step byte-identical

#### Scenario: Delta writes no second file

- **GIVEN** a task-plan delta that names a plan already in `docs/task-plans/`
- **WHEN** the agent applies it
- **THEN** the agent SHALL change that file and SHALL NOT create a second task-plan file

#### Scenario: Delta edit outside the glob denied

- **GIVEN** a task-plan delta whose agent edits a path outside `docs/task-plans/task-plan-*.md`
- **WHEN** the write bar evaluates it
- **THEN** the hook SHALL deny it (spec-hooks-fsa-write-bar.md)

### Requirement: Task plan links to the design reference

The `/task-plan` skill SHALL have a step that implements a capability with a design reference link to `specs/design-<capability>.md` and SHALL NOT restate the algorithm in the task plan.

**Requirement refs:** FR-324, FR-157, UR-037 | **Status:** Built (1.16.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-324; `skills/task-plan/SKILL.md`, Design reference; the spec side is in spec-skills-requirements-specs.md

A step's `**Code references:**` or `**Notes:**` field names `specs/design-<capability>.md` when the capability has a design reference, and the step holds no restated algorithm; the planning gate flags a restated algorithm (spec-orchestration-review-gates.md).

#### Scenario: Step links and does not restate

- **GIVEN** a task-plan step that implements a capability with a design reference
- **WHEN** the planning gate reviews the plan
- **THEN** the step SHALL link to `specs/design-<capability>.md` and the gate SHALL report any restated algorithm as a finding

### Requirement: New and touched task-plan text is one item per line

The `/task-plan` skill SHALL write new and touched text of a task plan one sentence or one table row per line and SHALL leave untouched text as it is.

**Requirement refs:** NFR-045, FR-157, UR-037 | **Status:** Built (1.16.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, NFR-045; `skills/task-plan/SKILL.md`, Plan layout and history

New and touched text means a line a change adds or edits; a multi-sentence line a change does not touch is exempt, and an existing task plan is not rewritten to meet the rule (NFR-045).
A new task plan carries no Revision history table; the plan's own step structure is not one.
The `task-planner` agent leaves an existing Revision history table in place and says so in the prose above its terminal block.

#### Scenario: Added step text on separate lines

- **GIVEN** a task-plan delta that adds two sentences of notes to a step
- **WHEN** a reviewer reads the added text
- **THEN** each sentence SHALL sit on its own line

#### Scenario: Untouched step text exempt

- **GIVEN** an existing task plan with multi-sentence lines that a delta does not touch
- **WHEN** a reviewer applies NFR-045
- **THEN** the reviewer SHALL NOT flag those lines

## Algorithmic steps

**`/task-plan` states** (`skills/task-plan/SKILL.md`, States): Intake, ClassifyContext, ExtractRequirements, PlanSteps, CheckPlan, WritePlan; terminal Done, NeedsInput, Error. Each `model` state ends with one `Outcome: <value>` line.

```mermaid
flowchart TD
  I1["Intake"] -->|"ok"| C1["ClassifyContext"]
  I1 -->|"no-spec"| N1(["NeedsInput, resume_at Intake"])
  I1 -->|"scenario-missing or no-requirements"| E1(["Error precondition-failed"])
  C1 -->|"detected"| X1["ExtractRequirements"]
  C1 -->|"undetected"| N2(["NeedsInput, resume_at ClassifyContext"])
  X1 -->|"listed"| P1["PlanSteps"]
  P1 -->|"planned"| K1["CheckPlan"]
  K1 -->|"gaps, rounds below 2"| P1
  K1 -->|"gaps, rounds at 2"| E2(["Error budget-exhausted"])
  K1 -->|"complete"| W1["WritePlan"]
  W1 -->|"written"| D1(["Done, verdict steps=N"])
  W1 -->|"denied"| E3(["Error policy-rejection"])
```

Render source: `specs/spec-skills-plan-test-task-plan.mmd`.

**`/create-test` states** (`skills/create-test/SKILL.md`, States): Intake, AssembleContext (load the framework and methodology references), PlanCoverage (enumerate the input space and the traceability chain), CheckCoverage, WriteTests, SelfCheck; terminal Done, NeedsInput, Error.

```mermaid
flowchart TD
  I["Intake"] -->|"ok"| A["AssembleContext"]
  I -->|"no-spec"| N1(["NeedsInput"])
  I -->|"scenario-missing"| E1(["Error precondition-failed"])
  A -->|"ready"| P["PlanCoverage"]
  A -->|"interface-undocumented or framework-unknown"| N2(["NeedsInput"])
  P -->|"mapped"| C["CheckCoverage"]
  C -->|"gaps, rounds below 2"| P
  C -->|"gaps, rounds at 2"| E2(["Error budget-exhausted"])
  C -->|"complete"| W["WriteTests"]
  W -->|"written"| S["SelfCheck"]
  W -->|"needs-non-test-path"| E3(["Error policy-rejection"])
  S -->|"issues, fixes below 2"| W
  S -->|"issues, fixes at 2"| E4(["Error budget-exhausted"])
  S -->|"clean"| D(["Done, verdict covered=N uncovered=M"])
```

Render source: `specs/spec-skills-plan-test-create-test.mmd`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Validation report | Chat | Success: spec path, requirement count, scenario count. Failure: block, file, line |
| `task-plan-<feature-slug>-<timestamp>.md` | File | Template sections; one step per implementation task. In `docs/task-plans/` under the session's git root, created when missing (FR-184) |
| Terminal block (agent runs) | Chat | `task-planner/1`, `verdict: steps=N`, `artifact` = plan path (Area A FR-075) |
| Test files | Files | One per public interface or feature; `<name>_test.<ext>` or `<feature>.test.<ext>` by language convention |
| Terminal block (agent runs) | Chat | `developer-tester/1`, `verdict: covered=N uncovered=M`, `skipped: compile not-run (skipped)` |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| No spec path | NeedsInput at Intake | The user names the spec |
| Requirement without scenario | Report block, file, line | `Error(precondition-failed)` |
| Language undetected | NeedsInput at ClassifyContext | The user names the language |
| Plan gaps after two reworks | Stop | `Error(budget-exhausted)` |
| Plan write refused | Stop | `Error(policy-rejection)` |
| `docs/task-plans/` missing (FR-184) | Create the folder | Plan written in it |
| Rework names a legacy root-level plan (FR-184) | Write a new timestamped file in `docs/task-plans/` | Root-level file unchanged |
| Session started in a subdirectory (FR-184, FR-185) | Write to the git root's `docs/task-plans/` | Claude Code asks first; intended per `DECISIONS.md`, 2026-10-16, "docs/requirements/ and docs/task-plans/ resolve against the session's git root" |
| Interface undocumented or framework unknown | NeedsInput at AssembleContext | The user documents the interface or names the framework |
| Coverage gaps after two reworks | Stop | `Error(budget-exhausted)` |
| Self-check issues after two fixes | Stop | `Error(budget-exhausted)` |
| Test needs a non-test path | Stop | `Error(policy-rejection)`; nothing written there |

## Events emitted (if applicable)

Not applicable: both skills write files and a terminal block and emit no events.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `task-plan` grants | Runtime | yes | Read, Grep, Glob, `Edit(./docs/task-plans/task-plan-*.md)` (FR-185); no Write entry, and the Edit rule also covers Write on that path (`skills/task-plan/SKILL.md`, frontmatter) |
| `create-test` grants | Runtime | yes | Read, Write, Grep, Glob, with Write unscoped (`skills/create-test/SKILL.md`, frontmatter), an accepted NFR-013 exception (OP-6 decided); in a direct run nothing limits writes to test paths except the skill's own rule |
| `code` skill references | Reference | yes | Cited and globbed by CheckPlan |
| `fsa-write-bar` hook | Runtime | no (fail open) | Limits `task-planner` and `developer-tester` paths (Area B FR-108, FR-110; FR-186 holds the `task-planner` limit to `docs/task-plans/` of the session's git root); does not apply to a main-session run (Area B FR-113) |
| `/do` chain Writes and SpecGate | Runtime | no | Area A FR-187, FR-188, FR-190, and FR-191 (built in 1.11.1; the `specs/` part of FR-190 in 1.12.0): the task-plan step's Writes and the document search follow `docs/task-plans/` under the session's git root, plus the old root patterns; the `DECISIONS.md` note about kept root documents is never parsed for paths (`DECISIONS.md`, 2026-10-16, "Legacy location records are notes, not search input") |
| `fsa-log` hook and `check-fsa-tables.js` | Runtime, build-time | no | Check the agent terminal blocks and tables (Area B FR-115, FR-121) |

## Sub-feature breakdown (if applicable)

Not applicable: this spec has no sub-features.

## Submodule scope (if applicable)

Not applicable: the repository has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-157 | Requirement: Spec validation gate; Requirement: Ordered coding steps with sources; Requirement: Task-plan file output | `/task-plan` on a spec with a scenario-less requirement, a complete spec, and a rework path; a Glob of each code reference in the `skills/task-plan/SKILL.md` Step 1 example under `skills/code/references/` |
| FR-158 | Requirement: Plan check before writing | Fixture plan with an omitted requirement, `FR-999`, and a missing file; trace shows two reworks then `Error(budget-exhausted)` |
| FR-159 | Requirement: Black-box inputs and input-space coverage; Requirement: Coverage check and self-check loops | `/create-test` on an email-validation Scenario; read log shows no implementation body opened |
| FR-160 | Requirement: Traceability comment and framework reference; Requirement: Coverage check and self-check loops | Grep of each test comment ID in the spec and requirement documents |
| NFR-010 | Requirement: Plan check before writing; Requirement: Coverage check and self-check loops | `check-fsa-tables.js --check` against the `## States` tables |
| FR-184 | Requirement: Task-plan output folder; Requirement: Task-plan file output | First run in a project without `docs/task-plans/`; rework naming a root-level plan, with a checksum of that file before and after; rework naming a plan in `docs/task-plans/`; runs from `<repo>/src` and from a worktree root, checking the target folder |
| FR-185 | Requirement: Task-plan write grant | Frontmatter read of `skills/task-plan/SKILL.md`; a write to `docs/task-plans/` from the repository root runs without a prompt; writes to `./task-plan-auth.md` and `notes/plan.md` prompt; a write from a session started in `<repo>/src` prompts |
| NFR-013 | Requirement: Task-plan file output; Requirement: Task-plan write grant | Frontmatter read; write to `notes/plan.md` prompts |
| UR-019, UR-037, UR-038, BR-006, BR-010, BR-012, BR-013 | Requirements above, by their refs | As listed per requirement |
| FR-325, FR-319 | Requirement: Task-plan delta form | A delta edits only the affected steps with Edit hunks, leaves others byte-identical, writes no second file, and an edit outside the glob is denied |
| FR-324 | Requirement: Task plan links to the design reference | A step links to `specs/design-<capability>.md` and the gate flags a restated algorithm |
| NFR-045 | Requirement: New and touched task-plan text is one item per line | Added step text on separate lines; untouched multi-sentence lines not flagged |
