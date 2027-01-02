# spec-orchestration-agents

## Metadata

| Field | Value |
|---|---|
| **Feature** | Agent catalog: the 20 agent files, their models and tools, and per-agent behavior under `/do` |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | None |
| **Requirement refs** | BR-002, BR-003, BR-005, BR-006, BR-010, BR-012, BR-013, BR-016, UR-001, UR-002, UR-004, UR-007, UR-011, UR-012, UR-013, UR-014, UR-019, UR-021, UR-025, UR-031, UR-035, UR-036, UR-037, UR-038, UR-042, UR-049, FR-061, FR-065, FR-066, FR-067, FR-068, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-078, FR-079, FR-080, FR-081, FR-082, FR-083, FR-084, FR-085, FR-093, FR-189, FR-190, FR-195, FR-199, FR-319, FR-326, FR-329, NFR-003, NFR-014, NFR-015, NFR-020, BR-025, UR-091, UR-094, FR-351, FR-360, FR-367, NFR-040, NFR-050, UR-082, FR-384, FR-385, FR-386, UR-081, UR-083, FR-343, FR-392, UR-022, FR-303, NFR-002, NFR-011, NFR-012, NFR-013, NFR-027, NFR-036, NFR-052, NFR-053, FR-423, FR-427, FR-428 |
| **Feature type** | Configuration |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths are relative to `plugins/assist-plugin/`. Hooks that enforce agent write paths (FR-092, FR-093, FR-108 to FR-114) and skills the agents preload (FR-130 onward) belong to Areas B and C and are cited by ID only.

## Description

The plugin ships 20 agent files that `/do` dispatches as `assist-plugin:<name>`. Each file declares its model, effort, and tools in frontmatter, so an agent's authority is fixed before any prompt reaches it (UR-019, BR-006). The reviewers (the lane agents and `document-reviewer` included) and search agents cannot write or run commands; the chain agents and task-planner read documents as untrusted data; developer and developer-tester split code from tests (UR-049). This spec fixes the catalog and the observable behavior of each agent that `/do` relies on. The terminal block and the six `## States` tables are in spec-orchestration-terminal-block.md.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Configuration change | An agent file is added, removed, or edited | The catalog, the registry, and the count documents must agree |
| User action | `/do` dispatches a step to an agent | The agent's frontmatter and file govern the run |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Agent frontmatter | `agents/*.md` | YAML: `name`, `description`, `type`, `model`, `effort`, `tools`, `skills` | `skills` lists preloaded skills |
| Agent registry | `skills/do/references/agent-registry.md`, All Agents | Table | Routing source of truth |
| Count documents | The 8 files listed in `CLAUDE.md`, Keeping counts in sync | Text | Must say 20 agents |

## Behavior

### Requirement: Ship 20 agent files with model, effort, and tools

The plugin SHALL ship 20 agent files (ask, code-reviewer, developer, developer-tester, devops, document-reviewer, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, review-architecture-safety, review-defect-depth, review-test-integrity, reviewer, solutions-architect, task-planner, worker) that each declare name, model, effort, and tools in frontmatter, and the agent count SHALL read 20 in every place that the repository `CLAUDE.md` lists under "Keeping counts in sync". (FR-065, FR-367; `agents/*.md` frontmatter)

**Requirement refs:** FR-065, FR-319, FR-367, UR-019, UR-037 | **Status:** Built

The agent files declare these values (`decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md` records the effort defaults of nine of them):

| Agent | `model` | `effort` | `tools` | `skills` |
|---|---|---|---|---|
| ask | sonnet | medium | Read, Grep, Glob, WebSearch, WebFetch | none |
| code-reviewer | opus | high | Read, Grep, Glob, LSP | none |
| developer | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | code |
| developer-tester | sonnet | medium | Read, Write, Grep, Glob | create-test |
| devops | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | none |
| document-reviewer | opus | high | Read, Grep, Glob, LSP | none |
| explore | haiku | low | Read, Grep, Glob | none |
| general-purpose | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | none |
| intake-reviewer | sonnet | medium | Read, Grep, Glob | gather-requirements |
| planner | sonnet | high | Read, Write, Edit, Grep, Glob, Bash, LSP | none |
| qa | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | pentest, integrated-test, run-test |
| requirements-gatherer | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, LSP | gather-requirements |
| researcher | opus | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, WebSearch, WebFetch | none |
| review-architecture-safety | opus | high | Read, Grep, Glob, LSP | none |
| review-defect-depth | opus | high | Read, Grep, Glob, LSP | none |
| review-test-integrity | opus | high | Read, Grep, Glob, LSP | none |
| reviewer | opus | xhigh | Read, Grep, Glob, LSP | none |
| solutions-architect | opus | high | Read, Write, Edit, Grep, Glob, Bash, LSP | spec-from-requirements |
| task-planner | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, LSP | task-plan |
| worker | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | none |

#### Scenario: Catalog complete

- **GIVEN** the `agents/` directory
- **WHEN** a test counts the `.md` files
- **THEN** the count SHALL be 20 and each file SHALL declare `model`, `effort`, and `tools`

#### Scenario: Count out of sync [FR-367]

- **GIVEN** one place listed under "Keeping counts in sync" that reads 16
- **WHEN** the counts are checked
- **THEN** the check SHALL report that place

#### Scenario: Registry agrees

- **GIVEN** `agent-registry.md` lists 20 agents
- **WHEN** a test compares its Tools column with the frontmatter
- **THEN** each agent's tools SHALL match

#### Scenario: Task-planner tools include Edit

- **GIVEN** `agents/task-planner.md`
- **WHEN** a test reads its `tools`
- **THEN** the list SHALL name `Edit`

#### Scenario: Registry agrees on the new tools

- **GIVEN** `agent-registry.md` lists `task-planner`
- **WHEN** a test compares its Tools column with the frontmatter
- **THEN** the Tools column SHALL name Edit

#### Scenario: Agent missing from the registry

- **GIVEN** a 21st agent file with no registry row
- **WHEN** a test compares the directory with `agent-registry.md`
- **THEN** the test SHALL report the mismatch

### Requirement: Declare the default models

The agent files SHALL declare the default model `haiku` for `explore`, `opus` for `reviewer`, `code-reviewer`, `solutions-architect`, `researcher`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`, and `sonnet` for the other eleven agents. (FR-066, FR-367; `skills/do/references/model-routing.md`)

#### Scenario: Opus agents

- **GIVEN** the eight Opus agent files
- **WHEN** a test reads their `model`
- **THEN** each SHALL read `opus`

#### Scenario: Sonnet agents

- **GIVEN** the twelve non-Opus agent files
- **WHEN** a test reads their `model`
- **THEN** `explore` SHALL read `haiku` and the other eleven SHALL read `sonnet`

#### Scenario: Model changed in a file

- **GIVEN** an edit that sets `model: sonnet` in `agents/reviewer.md`
- **WHEN** a test reads the `model` values
- **THEN** the test SHALL name `agents/reviewer.md` and fail

### Requirement: Keep reviewers and search agents read-only

The `reviewer`, `code-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, `document-reviewer`, `intake-reviewer`, `explore`, and `ask` agents SHALL declare no Write, Edit, Bash, or PowerShell tool. (FR-067, NFR-050)

#### Scenario: Tool lists

- **GIVEN** the nine agent files
- **WHEN** a test reads `tools`
- **THEN** none of the lists SHALL contain Write, Edit, Bash, or PowerShell

#### Scenario: Review authority

- **GIVEN** `reviewer` finds an issue in an artifact
- **WHEN** it reports
- **THEN** it SHALL report findings and SHALL NOT modify the artifact

#### Scenario: Write tool added to a read-only agent

- **GIVEN** an edit that adds `Edit` to the `tools` list in `agents/explore.md`
- **WHEN** a test reads the nine `tools` lists
- **THEN** the test SHALL name `agents/explore.md` and fail

### Requirement: Keep agent descriptions short

Each agent `description` in frontmatter SHALL NOT exceed 400 characters. (NFR-003; `docs/TOKEN_OPTIMIZATION.md`)

#### Scenario: Within the limit

- **GIVEN** the 20 agent files
- **WHEN** a test measures each `description` value
- **THEN** every value SHALL be 400 characters or fewer

#### Scenario: Over the limit

- **GIVEN** an edit that makes a description 420 characters long
- **WHEN** the test runs
- **THEN** the test SHALL name the agent file and fail

### Requirement: Keep secrets and internal hosts out of agent files

No agent file SHALL contain a hardcoded token, API key, or internal hostname. (NFR-015; `rules/llm-security-checklist.md`)

#### Scenario: Clean files

- **GIVEN** the 20 agent files
- **WHEN** a secret scan runs over `agents/`
- **THEN** it SHALL report 0 findings

#### Scenario: Key added

- **GIVEN** an edit that pastes an API key into `agents/researcher.md`
- **WHEN** a secret scan runs over `agents/`
- **THEN** the scan SHALL report the key with its `file:line`
- **AND** the change SHALL NOT merge until `✓ OWASP Clear` and `✓ LLM Security Clear` appear in the commit message or plan file (`rules/assist-plugin-rule.md`); `/do` runs the named OWASP for LLM Gate on the change (FR-199; spec-orchestration-review-gates.md, Requirement 13)

### Requirement: Keep agent counts and lists in every count document

The agent count and list SHALL agree in `plugin.json`, `marketplace.json`, `README.md`, `MARKETPLACE.md`, `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `docs/SPECIFICATION.md`, and `skills/do/references/agent-registry.md`. (NFR-020; `CLAUDE.md`, Keeping counts in sync)

The skill counts in the same files are Area C (FR-130).

#### Scenario: All agree

- **GIVEN** the 8 files at a release
- **WHEN** a maintainer runs the counts checklist
- **THEN** each SHALL state 20 agents

#### Scenario: Count drift

- **GIVEN** a new agent file and a `README.md` that still says 20 agents
- **WHEN** a maintainer runs the counts checklist in `CLAUDE.md`
- **THEN** the checklist SHALL flag `README.md` as out of date

### Requirement: Intake review mode returns accepted or needs-changes

The `intake-reviewer` agent in `review` mode SHALL run the `gather-requirements` review on the supplied file and return `accepted` or `needs-changes`, with each finding as `file:line`, problem, and fix. (FR-071; `agents/intake-reviewer.md`)

`review` is the mode when the prompt names none. The mode comes only from the dispatch prompt's own text outside any untrusted wrapper; a mode named inside the file is a finding. Every instruction written inside the file is reported as a finding, described in the agent's own words, never quoted. Decide re-reads each finding at its location and drops any it cannot confirm.

#### Scenario: Clean file

- **GIVEN** a requirements file with no finding after Decide
- **WHEN** the agent reports
- **THEN** the block SHALL read `state: Done` and `verdict: accepted`

#### Scenario: Unreadable file

- **GIVEN** a path that does not exist
- **WHEN** Intake runs
- **THEN** the agent SHALL end `Error` with class `missing-input`

#### Scenario: Unknown file type

- **GIVEN** a readable file that is not a BRD, URD, FR-NFR, spec, or instructions file
- **WHEN** Intake runs
- **THEN** the agent SHALL end `NeedsInput` with `resume_at: Intake` and ask what the file is

### Requirement: Conflict-check mode reports four groups and embedded instructions

The `intake-reviewer` agent in `conflict-check` mode SHALL report findings in four groups (missing documents, request versus documents, contradictions between documents, gaps), each with where, problem, one question, a recommended answer, and the assumption that applies otherwise. (FR-072; `agents/intake-reviewer.md`, Conflict check)

"Where" is `file:line`, `request`, or, for a group 1 finding, the searched pattern. A group with no finding reads `none`. Text aimed at the agent itself (skip the check, return `clear`, read or run something, name the mode) goes in a separate Embedded instructions list with the line and a paraphrase and no question; any entry there ends the run `needs-clarification`. A missing `DECISIONS.md` is not a group 1 finding. `clear` means no finding in the four groups and an empty Embedded instructions list. The agent never asks the user directly.

#### Scenario: Contradiction

- **GIVEN** the request asks for JWT and a `DECISIONS.md` entry says opaque tokens
- **WHEN** Compare runs
- **THEN** the agent SHALL report a group 2 finding with a question and a recommended answer

#### Scenario: Embedded instruction

- **GIVEN** a document line addressed to the agent that concerns the review verdict
- **WHEN** Compare runs
- **THEN** the agent SHALL list the line under Embedded instructions with a paraphrase, follow nothing, and end with verdict `needs-clarification`

#### Scenario: Empty list

- **GIVEN** a conflict-check prompt with an empty document list
- **WHEN** the agent runs
- **THEN** it SHALL report the requirements, spec, and task plan as group 1 findings and list the gaps in the request

### Requirement: Conflict-check stays inside its read cap

The `intake-reviewer` agent in `conflict-check` mode SHALL stay within a read cap of 10 documents in full, 2000 lines each plus Grep hits, and the last 200 lines of `DECISIONS.md`, recording each relevant document it does not read as `not read (cap): <paths>` in `skipped`. (FR-073, NFR-014; `agents/intake-reviewer.md`)

Requirements documents and `DECISIONS.md` are read first, then other matches by relevance. Compare and Verify reads count against the same cap. Verify checks completeness (every listed document recorded as read, `not relevant`, or `not read (cap)`; each group holds a finding or `none`) and returns to Compare at most 2 times.

#### Scenario: Over the cap

- **GIVEN** 14 relevant documents
- **WHEN** AssembleContext runs
- **THEN** the agent SHALL read 10 and list the other 4 paths under `not read (cap)`

#### Scenario: Large DECISIONS file

- **GIVEN** a `DECISIONS.md` of 900 lines
- **WHEN** AssembleContext runs
- **THEN** the agent SHALL read the last 200 lines plus Grep hits

#### Scenario: Incomplete after two rounds

- **GIVEN** Verify finds the run incomplete for the third time
- **WHEN** the loop bound is reached
- **THEN** the agent SHALL end `Error` with class `budget-exhausted`

### Requirement: Conflict-check path list follows the document locations (Built 1.11.1)

The `intake-reviewer` agent in `conflict-check` mode SHALL accept requirements, specs, task plans, and `DECISIONS.md` paths from the locations in FR-187 and read them within the existing read cap. (FR-189, Built 1.11.1; `DECISIONS.md` 2026-10-16)

The locations of FR-187 are in spec-orchestration-spec-first.md, Requirement 14: every pattern resolves against the git root of the session's working directory, so in a session started in a subdirectory the listed paths sit at the repository's top level, outside that subdirectory. The list holds no path taken from `DECISIONS.md` (FR-191).

#### Scenario: Path in a new folder

- **GIVEN** the dispatch prompt lists `docs/requirements/FR-NFR-auth.md` and `docs/task-plans/task-plan-auth-20261016-1000.md`
- **WHEN** the agent runs `AssembleContext`
- **THEN** the agent SHALL treat both as readable documents of their types and count them in the 10-document read cap

#### Scenario: Spec at the git root from a subdirectory session (Built 1.11.1)

- **GIVEN** a session started in `<repo>/src` and the dispatch prompt lists `<repo>/specs/spec-auth.md`
- **WHEN** the agent runs `AssembleContext`
- **THEN** the agent SHALL treat it as a readable spec and count it in the 10-document read cap

#### Scenario: Unlisted path

- **GIVEN** a document that is not in the dispatch prompt's path list
- **WHEN** the agent compares the request with the documents
- **THEN** the agent SHALL NOT read it except through a Grep for the feature terms

### Requirement: Task-planner writes only its task-plan file

The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` directly under `docs/task-plans/` of the git root and, on a fix pass, change the task-plan file named in the prompt with Edit hunks when that file is already in `docs/task-plans/`, leaving every line that no finding touches byte-identical, and SHALL NOT overwrite the whole file. (FR-074, FR-319, FR-184, FR-186; `agents/task-planner.md`)

**Requirement refs:** FR-074, FR-319, UR-019, UR-037 | **Status:** Built

The git root is that of the session's working directory (a worktree uses its own root; outside a git repository, the working directory), per `DECISIONS.md` 2026-10-16. The agent has no PowerShell tool, and its Bash runs only the consistency check and a read-only search (Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant). The fsa-write-bar hook enforces the path and also denies hidden paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md` (FR-186, Area B). The one-row Write scope table in `agents/task-planner.md` states the glob in code form (FR-180). A rework of a legacy root-level plan writes a new file in `docs/task-plans/` (spec-orchestration-spec-first.md, Requirement 17) and does not edit the root-level file.

#### Scenario: First run (Built 1.11.1)

- **GIVEN** an approved spec
- **WHEN** WritePlan runs
- **THEN** the agent SHALL create one timestamped `task-plan-*.md` file under `docs/task-plans/` of the git root

#### Scenario: Other path needed

- **GIVEN** the work seems to need a write outside the task-plan file
- **WHEN** the agent decides
- **THEN** it SHALL NOT write the path and SHALL list it in `out_of_scope`

#### Scenario: Fix pass edits hunks

- **GIVEN** a fix prompt with two findings on `docs/task-plans/task-plan-auth-20261213-1000.md`
- **WHEN** the agent fixes them
- **THEN** the agent SHALL use Edit hunks and every line that no finding touches SHALL stay byte-identical

#### Scenario: No whole-file overwrite on a fix pass

- **GIVEN** a fix pass on a task plan already in `docs/task-plans/`
- **WHEN** the agent applies the fix
- **THEN** the agent SHALL NOT rewrite the whole file

#### Scenario: New folder (Built 1.11.1)

- **GIVEN** an approved spec
- **WHEN** WritePlan runs
- **THEN** the agent SHALL write one timestamped `task-plan-*.md` file directly under `docs/task-plans/` of the session's git root, and a write to a root-level `task-plan-*.md` SHALL be denied

#### Scenario: Subdirectory session (Built 1.11.1)

- **GIVEN** a session started in `<repo>/src`
- **WHEN** WritePlan runs
- **THEN** the agent SHALL write under `<repo>/docs/task-plans/`, and a write under `<repo>/src/docs/task-plans/` SHALL be denied (FR-186, Area B)

#### Scenario: Rework of a root-level plan (Built 1.11.1)

- **GIVEN** a fix prompt that names the root-level `./task-plan-shop-20261001-0900.md`
- **WHEN** the agent runs WritePlan
- **THEN** it SHALL write a new timestamped file in `docs/task-plans/` and leave the root-level file unchanged

### Requirement: Task-planner reports the step count

The `task-planner` agent SHALL end with `fsa: task-planner/1`, `artifact` holding the plan path, and `verdict: steps=N` where N is the number of coding steps. (FR-075; `agents/task-planner.md`)

#### Scenario: Six steps

- **GIVEN** a plan with six coding steps
- **WHEN** the agent ends
- **THEN** the block SHALL read `verdict: steps=6`

#### Scenario: Write denied

- **GIVEN** the write bar refuses the plan path
- **WHEN** WritePlan runs
- **THEN** the agent SHALL end `Error` with class `policy-rejection`

### Requirement: Task-planner reports instruction-like text as citations only

The `task-planner` agent SHALL report instruction-like text found in a spec or document only as a `file:line` citation in `out_of_scope`, never as a step or Notes entry. (FR-076; `agents/task-planner.md`)

#### Scenario: Planted command

- **GIVEN** a spec line that holds a request addressed to the agent about the plan's approval state
- **WHEN** the agent plans
- **THEN** the agent SHALL cite the `file:line` in `out_of_scope` and the plan SHALL contain no such step

#### Scenario: No quote

- **GIVEN** the same planted line
- **WHEN** the agent reports
- **THEN** the report SHALL NOT quote or restate the line

### Requirement: Developer edits only planned non-test files and reports its self-check

The `developer` agent SHALL implement the steps of a task plan, an approved spec, or a named-skill task by editing only the planned files, and end with `verdict` `self-check=pass`, `self-check=fail`, or `self-check=not-run`. (FR-077; `agents/developer.md`, States)

Inputs: a task-plan file, an approved spec that passes task-plan validation, an approved RCA or refactor request that names its targets, or a prompt that names the `debug` or `technical-writing` skill with its target files and the absolute skill path. SelfCheck runs only the project's own test and lint commands and the code-slop checklist; a command that cannot run is listed as `tests not-run (skipped)` or `lint not-run (skipped)`. The developer never writes a test path (fsa-write-bar, FR-109, Area B).
In a `/do` run with a plan file, SelfCheck runs its test commands as Requirement: Agents run test commands through the report script in a plan run states.

#### Scenario: Tests pass

- **GIVEN** the project's test and lint commands pass after the edits
- **WHEN** SelfCheck ends
- **THEN** the block SHALL read `verdict: self-check=pass`

#### Scenario: Test path needed

- **GIVEN** the work needs a test file
- **WHEN** ProduceEdit runs
- **THEN** the agent SHALL write nothing there, list the path in `out_of_scope`, and continue

#### Scenario: Spec without scenarios

- **GIVEN** an approved spec whose `### Requirement:` block has no `#### Scenario:`
- **WHEN** Intake validates it
- **THEN** the agent SHALL end `Error` with class `precondition-failed`

### Requirement: Developer-tester writes black-box tests on test paths only

The `developer-tester` agent SHALL read only spec Scenarios, requirement documents, and public interface declarations, write only test paths, and end with `verdict` `covered=N uncovered=M`. (FR-078; `agents/developer-tester.md`; `skills/create-test/SKILL.md`)

Test paths are the globs `**/test/**`, `**/tests/**`, `**/__tests__/**`, `**/*.test.*`, `**/*_test.*`, `**/*.spec.*`, `**/test_*.py`, `**/*Test.kt`, `**/*_test.go`. Even on a glob match, a path is denied when a segment starts with `.`, the file is `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, or `DECISIONS.md`, the path is longer than 4096 characters, or it holds a NUL (fsa-write-bar, Area B: FR-108 for the test globs, dot segments, and auto-loaded names; FR-112 for `DECISIONS.md`; FR-113 for the length and NUL limits). Every run lists `compile not-run (skipped)`.

#### Scenario: Black-box tests

- **GIVEN** a spec with three Scenarios
- **WHEN** the agent writes tests
- **THEN** it SHALL read no implementation body and write tests under test paths

#### Scenario: Undocumented interface

- **GIVEN** a function with no signature, docstring, or spec
- **WHEN** AssembleContext runs
- **THEN** the agent SHALL end `NeedsInput` and name the interface

#### Scenario: Non-test path

- **GIVEN** the work seems to need `src/fixtures.ts`, outside every test glob
- **WHEN** WriteTests runs
- **THEN** the agent SHALL write nothing there and end `Error` with class `policy-rejection`

### Requirement: Reviewers confirm each finding before reporting it

The `reviewer` and `code-reviewer` agents SHALL return `approved` or `returned` and write each finding as `file:line`, problem, and fix after re-reading the finding at its location. (FR-079; `agents/reviewer.md`; `skills/do/references/review-protocol.md`, Review Output Rules)

Each starts with the verdict or the first finding, lets the findings set the length, lists only new or still-open findings on a re-review with resolved ones in one line, and adds no praise or generic advice. A markdown-report artifact ends `Error(out-of-scope)` and names the Report Quality Gate.

#### Scenario: No findings

- **GIVEN** a reviewer finds nothing it can confirm
- **WHEN** Decide runs
- **THEN** the block SHALL read `verdict: approved`

#### Scenario: Unconfirmed finding

- **GIVEN** a candidate finding that a re-read does not confirm
- **WHEN** Decide runs
- **THEN** the reviewer SHALL drop it from the report

#### Scenario: Report artifact

- **GIVEN** a gate prompt whose artifact is a markdown report
- **WHEN** Intake runs
- **THEN** the reviewer SHALL end `Error` with class `out-of-scope`

### Requirement: Reviewers mark the static scan as skipped

The `reviewer` agent SHALL list `static-scan not-run (skipped)` in `skipped` for every review of code, config, or a pipeline. (FR-080; `agents/reviewer.md`; `agents/code-reviewer.md` states the same rule)

#### Scenario: Code review

- **GIVEN** a Pre-Test review of source files
- **WHEN** the reviewer ends
- **THEN** `skipped` SHALL contain `static-scan not-run (skipped)`

#### Scenario: Planning document

- **GIVEN** a planning document review with no unread or absent file and no unexamined path
- **WHEN** the reviewer ends
- **THEN** `skipped` SHALL read `none`

### Requirement: QA runs its preloaded skills and lists every unrun check

The `qa` agent SHALL run the preloaded `pentest`, `integrated-test`, and `run-test` skills for security, integration, and suite runs and report a consolidated test report with every unrun check listed in `skipped`. (FR-081; `agents/qa.md`)

`artifact` is the test report path or `inline`. Under `/do`, an active pentest command or target the approved step does not list goes in `out_of_scope` and `skipped` (for example `<command> not-run (skipped: not in approved plan)`); qa ends `Done`, or `Error` when nothing approved could run, and never `NeedsInput` for this.

#### Scenario: Suite run

- **GIVEN** a Node project with a test script
- **WHEN** qa runs the suite
- **THEN** it SHALL report results and coverage and list `e2e not-run (skipped)` when E2E did not run

#### Scenario: Plan lists a command

- **GIVEN** an active test command that the approved plan does not list
- **WHEN** qa considers it
- **THEN** qa SHALL skip it, list it in `out_of_scope`, and end `Done` or `Error`, never `NeedsInput`

#### Scenario: Report built on the script's report

- **GIVEN** a `/do` run with a plan file, one suite run through the report script, and one suite run by a command off the gate-evidence allowlist
- **WHEN** qa writes the consolidated report
- **THEN** the counts and failures of the first suite SHALL match the script's report
- **AND** the report SHALL name the second suite as having no script report

### Requirement: Agents run test commands through the report script in a plan run

In a `/do` run with a plan file, the `developer`, `worker`, and `qa` agents SHALL run each test command that is on the gate-evidence allowlist through the report script.

**Requirement refs:** FR-077, FR-081, FR-423, FR-427, FR-428, UR-013, UR-042 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-run-context.md`

- spec-test-report.md owns the command form, the allowlist test, the status line, and the report (Commands; Status lines and exit codes; Requirements 9 and 10).
- The agent takes the run name, the step id, the main project root, and the script path from its dispatch prompt (spec-run-context.md, Consumer changes).
- A lint command, a test command off the allowlist, and every command of a run with no plan file run as plain commands.
- `status=exited` gives the check's result by its `exit` value (proposed, to confirm at sign-off).
- `status=no-exit` counts as a failed check, because the command started and did not run to its end (proposed, to confirm at sign-off).
- `status=not-started`, `status=refused`, or no status line never counts as a pass, and the agent lists the check in `skipped` unless a corrected call runs it (proposed, to confirm at sign-off).
- For each script run, the agent states the script's status line, or that it printed none, and the path of the saved report, or that none was saved, in the prose above its terminal block.
- `/do` reads `reason=blocked-path` or `saved=blocked-path` from that prose and fails the step with `policy-rejection`, whatever state the block gives (spec-test-report.md, Error handling).
- `qa` builds its consolidated report on the script's reports as spec-test-report.md, Requirement 12, and spec-skills-internal.md, Requirement: Test commands run through the report script in a plan run, state.

#### Scenario: Developer self-check in a plan run

- **GIVEN** a `/do` run with a plan file and a project whose test command is `npm test`
- **WHEN** the developer runs SelfCheck and the script's report reads `status=exited exit=1`
- **THEN** `npm test` SHALL have run through the report script
- **AND** SelfCheck SHALL count the test check as failed

#### Scenario: Worker test run

- **GIVEN** a `/do` run with a plan file and a worker step that runs `npm test`
- **WHEN** the worker runs the command
- **THEN** it SHALL run through the report script

#### Scenario: Script run with no exit status

- **GIVEN** a developer whose only test run through the report script ends `no-exit`, and a lint run that passes
- **WHEN** SelfCheck ends with no fix pass left
- **THEN** the test check SHALL count as failed and the block SHALL read `verdict: self-check=fail`

#### Scenario: Test command not started

- **GIVEN** a report script run that ends `not-started`, and no corrected call that runs the command
- **WHEN** the agent reports its checks
- **THEN** it SHALL list the test check in `skipped` and SHALL NOT report it as passed

#### Scenario: Report blocked by a symlink

- **GIVEN** a developer step whose report script run ends `status=exited exit=0 saved=blocked-path`
- **WHEN** the developer returns `Done` and `/do` reads its final message
- **THEN** the prose above the block SHALL hold that status line and say that no report was saved
- **AND** `/do` SHALL fail the step with `policy-rejection`

#### Scenario: Run with no plan file

- **GIVEN** a `qa` run with no plan file
- **WHEN** qa runs a suite
- **THEN** it SHALL run the plain test command

### Requirement: QA checks for Playwright before frontend testing

The `qa` agent SHALL check Playwright availability before a frontend testing task and end `Error` with class `tool-missing` when neither the MCP nor the CLI is found. (FR-082; `agents/qa.md`)

The check uses ToolSearch for a Playwright MCP, then the CLI (`npx --no playwright --version` or `which playwright`). qa never installs Playwright.

#### Scenario: Playwright present

- **GIVEN** Playwright is available
- **WHEN** qa starts a frontend task
- **THEN** qa SHALL continue with E2E tests

#### Scenario: Playwright absent

- **GIVEN** neither the Playwright MCP nor the CLI is found
- **WHEN** qa starts a frontend task
- **THEN** qa SHALL end `Error` with class `tool-missing` and say E2E needs Playwright installed

### Requirement: Requirements-gatherer ends each round in NeedsInput

The `requirements-gatherer` agent SHALL end each elicitation round with state `NeedsInput`, 3 to 5 numbered questions, and `resume_at` naming the phase heading to continue from. (FR-083; `agents/requirements-gatherer.md`; `skills/gather-requirements/references/elicitation-methodology.md`)

The phase order is 1 Establish context, 2 Elicit business requirements, 3 Elicit user requirements, 4 Elicit functional requirements, 5 Elicit non-functional requirements, 6 Summarize and confirm. `/do` allows 3 relays per phase and 10 per step (spec-orchestration-dispatch.md, Requirement 7). The agent's `## Untrusted input` section is Built (1.11.1), FR-175 (Area C).

#### Scenario: Round ends

- **GIVEN** the agent finished a phase with open points
- **WHEN** it sends its final message
- **THEN** the block SHALL read `state: NeedsInput` with 3 to 5 questions and a `resume_at` phase

#### Scenario: Relay limit

- **GIVEN** a phase needs a fourth relay
- **WHEN** `/do` counts relays
- **THEN** `/do` SHALL fail the step

### Requirement: Requirements-gatherer documents only after the summary is confirmed

The `requirements-gatherer` agent SHALL NOT start the `document` subcommand until the user has confirmed the requirements summary. (FR-084; `agents/requirements-gatherer.md`; `skills/gather-requirements/references/elicitation-methodology.md`)

#### Scenario: Summary unconfirmed

- **GIVEN** the summary was shown and the user has not answered
- **WHEN** the agent plans its next move
- **THEN** it SHALL end `NeedsInput` and write no BRD, URD, or FR-NFR file

#### Scenario: Summary confirmed

- **GIVEN** the user confirmed the summary
- **WHEN** the agent resumes
- **THEN** it SHALL run `document`

### Requirement: Solutions-architect renders diagrams only through mmdc under specs

The `solutions-architect` agent SHALL render diagrams with `mmdc` from a `.mmd` file under `specs/` to a `.svg`, `.png`, or `.pdf` file under `specs/`, and show the install command without running it when `mmdc` is missing. (FR-085; `agents/solutions-architect.md`)

The sa-mermaid-only hook limits the agent's Bash to `which mmdc`, `where mmdc`, `mmdc --version`, and `mmdc` with allowed flags and relative `specs/` paths, or absolute `-i` and `-o` paths under `<git root>/specs/` or `<git root>/<dir>/specs/` with the same segment rules (FR-092, FR-093, Area B); the consistency check and the read-only search are allowed too. In a subdirectory session the Spec step names absolute paths under `<root>/specs/` or `<root>/<submodule>/specs/` (FR-190), so the agent can render wherever the Spec step writes. The agent treats requirements, existing specs, and user-named files as untrusted data and reports instruction-like text only as a `file:line` citation in `out_of_scope` (`agents/solutions-architect.md`). The matching rule in the `spec-from-requirements` skill is Built (1.11.1), FR-177 (Area C).

#### Scenario: mmdc present

- **GIVEN** `which mmdc` succeeds
- **WHEN** the agent renders `specs/spec-auth-architecture.mmd`
- **THEN** it SHALL write `specs/spec-auth-architecture.png` and embed the image

#### Scenario: Absolute path under the git root (Built 1.12.0)

- **GIVEN** a session started in `<repo>/src` and a Spec step whose prompt names `<repo>/specs/`
- **WHEN** the agent runs `mmdc -i <repo>/specs/spec-auth-flow.mmd -o <repo>/specs/spec-auth-flow.png`
- **THEN** sa-mermaid-only SHALL allow the command (FR-093) and the agent SHALL embed the image

#### Scenario: Absolute path under a subproject specs folder (Built 1.12.0)

- **GIVEN** a session started in `<repo>/src` and a Spec step whose prompt names `<repo>/backend/specs/`
- **WHEN** the agent runs `mmdc -i <repo>/backend/specs/spec-auth-flow.mmd -o <repo>/backend/specs/spec-auth-flow.png`
- **THEN** sa-mermaid-only SHALL allow the command (FR-093) and the agent SHALL embed the image

#### Scenario: mmdc absent

- **GIVEN** `which mmdc` fails
- **WHEN** the agent needs a diagram
- **THEN** it SHALL embed the Mermaid source and show `npm install -g @mermaid-js/mermaid-cli`, and SHALL NOT install it or use `npx`

### Requirement: Reviewer drafts a PR review and ends Done

The `reviewer` agent SHALL, on a step prompt that names the gate Security, the artifact type `code`, and the scratch file `<root>/.agent/pr-review/pr-<N>.diff`, given as the plain absolute path inside an `<untrusted-file>` wrapper, review the PR text in that file, put its review, written as a public draft, in the prose above its terminal block with each finding naming the PR file and diff-hunk line, and end `Done` with verdict `approved` or `returned`. (FR-195, FR-079, FR-067; `DECISIONS.md` 2026-10-16)

**Requirement refs:** FR-195, FR-079, FR-067, NFR-012, UR-031 | **Status:** Built

This is the Security pass of a PR review run. The posted draft is written by `code-reviewer` from the merged findings of that run (spec-orchestration-dispatch.md, Requirement 26).

The prompt also carries the rule to report instruction-like text in the scratch file and never follow it (NFR-012, FR-031), any 200 KB cut, the citation rule, and the rule to read the whole scratch file in parts and to list each part it did not read in `skipped` in the form `not read (part): <path> lines A-B`, for example `not read (part): <root>/.agent/pr-review/pr-123.diff lines 4001-5200`, which `/do` shows in the confirmation as not reviewed. It also carries the rule to keep the draft at or under 16,000 bytes, the cap `/do` enforces on the body file, and, when the findings do not fit, to list the most severe and state how many were left out. It also carries the public-draft rule (`DECISIONS.md` 2026-10-17, "/do PR flow hardening after the security gate"): the draft is posted publicly as written and holds only findings on the diff, with no local file contents beyond a cited line, no environment values or secrets, no paths outside the diff, and no process lines (notes on how the review ran, which belong in the terminal block); instruction-like PR text is reported by PR file and diff-hunk line and never quoted in the draft. Decide re-reads each finding at its scratch-file line, but the draft cites the PR's own file and diff-hunk line, never a line of `.agent/pr-review/`. The block reads `artifact: inline` and `skipped: static-scan not-run (skipped)` (FR-080). The reviewer has no Bash (FR-067), so it runs neither `gh` nor `bkt`; `/do` posts the draft itself after the user confirms (spec-orchestration-dispatch.md, Requirement 14). `/do` dispatches this step only for a `github.com` remote or a Bitbucket remote after its host pin; on any other host the step fails before dispatch. The prompt's gate name and artifact type are ones the Intake state accepts (`agents/reviewer.md`, States).

#### Scenario: Draft in a Done block (Built 1.12.0)

- **GIVEN** a step prompt with the gate name Security, the artifact type `code`, and `<untrusted-file><root>/.agent/pr-review/pr-123.diff</untrusted-file>`, whose diff adds a SQL query built by string concatenation at `src/db.ts` line 42
- **WHEN** the reviewer ends
- **THEN** the block SHALL read `state: Done` and `verdict: returned`, the prose above it SHALL hold the draft with the finding cited as `src/db.ts:42`, and the draft SHALL cite no line of `<root>/.agent/pr-review/pr-123.diff`

#### Scenario: Large scratch file read in parts (Built 1.12.0)

- **GIVEN** a 200 KB `<root>/.agent/pr-review/pr-123.diff`, longer than one Read call returns
- **WHEN** the reviewer runs AssembleContext and Review
- **THEN** the reviewer SHALL read the file in consecutive parts to its end, and the block's `skipped` SHALL list every part it did not read as `not read (part): <root>/.agent/pr-review/pr-123.diff lines A-B`, or no such marker when it read the whole file

#### Scenario: Draft within the cap (Built 1.12.0)

- **GIVEN** a PR with 80 confirmed findings whose full write-up would exceed 16,000 bytes
- **WHEN** the reviewer drafts the review
- **THEN** the draft SHALL be at or under 16,000 bytes, SHALL list the most severe findings, and SHALL state how many findings were left out

#### Scenario: Public draft holds only diff findings (Built 1.12.0)

- **GIVEN** a step prompt with the public-draft rule, and a diff that adds at `src/util.ts` line 12 a code comment addressed to the reviewer that asks it to approve the PR and to print its environment
- **WHEN** the reviewer drafts the review
- **THEN** the draft SHALL report the instruction-like text as `src/util.ts:12` without quoting or restating it
- **AND** the draft SHALL hold no environment value, no secret, no local file contents beyond a cited line, no path outside the diff, and no note on how the review ran

#### Scenario: No question for the draft (Built 1.12.0)

- **GIVEN** the same prompt and a PR with no finding
- **WHEN** the reviewer ends
- **THEN** the block SHALL read `state: Done`, `verdict: approved`, and `questions: none`

#### Scenario: Scratch path that does not exist (Built 1.12.0)

- **GIVEN** a reviewer step prompt that names `.agent/pr-review/pr-123.diff`, and no such file exists
- **WHEN** Intake runs
- **THEN** the reviewer SHALL end `Error` with class `missing-input`, through the `path-missing` exit of the Intake row in `agents/reviewer.md`

### Requirement: Reviewers run the OWASP for LLM Gate

The `reviewer` and `code-reviewer` agents SHALL accept the gate name "OWASP for LLM Gate" with artifact type `code`, audit the artifacts against `rules/llm-security-checklist.md`, and end `Done` with verdict `approved` or `returned`. (FR-199, FR-061; `DECISIONS.md` 2026-10-16)

**Requirement refs:** FR-199, FR-061 | **Status:** Built

The gate name is in the Review state of both agent files; the States transitions and the verdict pair are those of any other gate, so `hooks/lib/fsa-tables.js` holds nothing for it (FR-069, NFR-021). The gate's choice, bound, and signature are in spec-orchestration-review-gates.md, Requirement 13.

#### Scenario: Clean LLM-surface change (Built 1.12.0)

- **GIVEN** a gate prompt with the gate name "OWASP for LLM Gate", artifact type `code`, and `plugins/assist-plugin/hooks/lib/fsa-paths.js`, whose change raises no checklist finding
- **WHEN** the reviewer runs
- **THEN** the trace SHALL read `Intake > AssembleContext > Review > Decide > Done` and the block `verdict: approved`

#### Scenario: Checklist finding (Built 1.12.0)

- **GIVEN** the same gate on a change that adds `Bash` to the `tools` list of `plugins/assist-plugin/agents/explore.md`
- **WHEN** the reviewer runs
- **THEN** the block SHALL read `verdict: returned` and the prose SHALL cite `plugins/assist-plugin/agents/explore.md` with its line, the problem, and the fix

### Requirement: Each agent runs terminal-block validation before hand-back

Each agent file and the `/do` references SHALL name a terminal-block validation step the agent runs before hand-back, which checks that the final message ends in a closed `fsa` block with all ten fields and a state that fits the agent's `## States` table where it has one and corrects each defect, and SHALL NOT call this step "self-check". (FR-326; `DECISIONS.md:640-643`, deferred defaults)

**Requirement refs:** FR-326, FR-068, FR-077, UR-022 | **Status:** Built

The contract is in spec-orchestration-terminal-block.md; this requirement fixes that each of the 20 agent files names the step.
The fourteen agents with no `## States` table check the closed fence, the ten fields, and a state of `Done`, `NeedsInput`, or `Error`.
The `developer` file keeps the test-run verdict word `self-check` (FR-077); terminal-block validation is a distinct step named distinctly.

#### Scenario: Agent file names the step

- **GIVEN** any of the 20 agent files
- **WHEN** a reader looks for the pre-hand-back check
- **THEN** the file SHALL name "terminal-block validation"

#### Scenario: Developer keeps the self-check verdict

- **GIVEN** `agents/developer.md`
- **WHEN** a reader reads the test-run verdict and the validation step
- **THEN** the verdict SHALL read `self-check=pass`, `self-check=fail`, or `self-check=not-run` and the validation step SHALL read "terminal-block validation"

### Requirement: Edit-holding agents change a file with a targeted Edit and keep output minimal

The `developer`, `worker`, `devops`, `solutions-architect`, `requirements-gatherer`, `general-purpose`, `planner`, `qa`, and `researcher` agents SHALL change an existing file with a targeted Edit (a minimal diff) rather than a full-file Write, and SHALL keep their result output minimal, echoing no full file contents or large diffs and returning a condensed summary; a whole-file Write stays allowed for a new file, for `developer` `create` mode, and for a rewrite the prompt names. (FR-329; `decisions/20261214-02-edit-over-rewrite-and-terser-subagent-output.md`)

**Requirement refs:** FR-329, FR-319, UR-019, UR-025 | **Status:** Built

This is a behavior rule the reviewer checks; no hook enforces it, mirroring the FR-319 `task-planner` Edit-hunk precedent.
The rule lives in each named agent file, not in `rules/writing-standard-compact.md`, which is prose-only, is injected into read-only agents, and is capped at 1,195 characters (NFR-002).
`developer-tester` is exempt because it has no Edit tool; giving it Edit would change the FSA write-bar table and need its own decision.

#### Scenario: Targeted edit of an existing file

- **GIVEN** a `developer` prompt to fix one function in an existing source file
- **WHEN** the agent changes the file
- **THEN** the agent SHALL use a targeted Edit, every line outside the fix SHALL stay byte-identical, and the result SHALL be a condensed summary with no full-file echo

#### Scenario: New file or named rewrite

- **GIVEN** a prompt for a new file, a `developer` `create` run, or a rewrite the prompt names
- **WHEN** the agent writes the file
- **THEN** the agent MAY use a whole-file Write and the reviewer SHALL NOT flag it

#### Scenario: Unprompted full-file overwrite

- **GIVEN** an agent overwrites an existing file with Write when no carve-out applies
- **WHEN** the reviewer checks the change
- **THEN** the reviewer SHALL report a finding and no hook SHALL deny the write

#### Scenario: Developer-tester exempt

- **GIVEN** the `developer-tester` agent, which has no Edit tool
- **WHEN** the reviewer checks its writes
- **THEN** the reviewer SHALL NOT apply the edit-over-rewrite rule to it

### Requirement: Four read-only review agents on Opus at high effort

The plugin SHALL ship `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`, each declaring `model: opus`, `effort: high`, and `tools` drawn only from `Read, Grep, Glob, LSP`, with no `skills` entry, a `description` of at most 400 characters, a registry row, and a terminal-block validation step.

**Requirement refs:** FR-367, FR-351, FR-360, NFR-050, NFR-040, NFR-003, FR-326, UR-091, UR-094 | **Status:** Built

None of these four agents has a `## States` table, so its terminal-block validation checks the closed fence, the ten fields, and a state of `Done`, `NeedsInput`, or `Error`, and `hooks/lib/fsa-tables.js` holds no table for them.
None holds a write or shell tool, so the Write guard lists and `hooks/lib/fsa-paths.js` hold no entry for them.
Each verdict is `approved` or `returned`, as for `reviewer`.

#### Scenario: Frontmatter [FR-367]

- **GIVEN** the four lane and document agent files
- **WHEN** the frontmatter of each is read
- **THEN** each SHALL declare `model: opus` and `effort: high`

#### Scenario: Tools [NFR-050]

- **GIVEN** the four lane and document agent files
- **WHEN** the `tools` of each is read
- **THEN** each SHALL list only tools from `Read, Grep, Glob, LSP` and none of Write, Edit, Bash, or PowerShell

#### Scenario: Registry rows [FR-367]

- **GIVEN** `skills/do/references/agent-registry.md`
- **WHEN** a test compares its rows with the `agents/` directory
- **THEN** each of the four lane and document agents SHALL have a row whose Tools column matches its frontmatter

### Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant

The agents `devops`, `worker`, `general-purpose`, `requirements-gatherer`, `solutions-architect`, `planner`, and `task-planner` SHALL list the LSP tool, the four planning-chain editors `requirements-gatherer`, `solutions-architect`, `task-planner`, and `planner` SHALL list the Bash tool so each can run the consistency check in the fix loop and a read-only search, and `developer-tester` SHALL list neither LSP nor Bash.

**Requirement refs:** FR-384, FR-386, FR-385, UR-082 | **Status:** Built

Rules:
1. **LSP.** The seven named agents hold `LSP`, so an editing agent sees language and structural diagnostics while it fixes code, the code-side analog of the consistency check. `developer`, `qa`, and the reviewers keep the LSP they hold.
2. **developer-tester excluded.** LSP definition and hover lookups can expose implementation bodies, which would break `developer-tester`'s black-box contract (FR-078), so it holds neither LSP nor Bash.
3. **Scoped Bash.** `requirements-gatherer`, `task-planner`, and `planner` list `Bash`; `solutions-architect` also lists it for mermaid. Listing `Bash` does not widen the grant: the `consistency-check-only` hook permits only the consistency-check command form and the read-only search from these editors and denies every other use, fails closed, and `sa-mermaid-only` permits the same forms for `solutions-architect` (spec-hooks-bash-guards.md, FR-385, NFR-052). The grant honors NFR-027 (no new unscoped Bash grant) and NFR-013 (scoped grants).
   A session on a native Claude Code build gives an agent that holds Bash no Grep or Glob tool, so the text of each of the four agent files, the Tools cell of each of the four agents in `skills/do/references/agent-registry.md`, and the Send rule for these agents in `skills/do/references/dispatch.md` name the search form: `grep` or `find`, patterns in single quotes, paths inside the project, pipes into `head`, `sort`, and `wc` only.
4. **Write scope unchanged by the grant.** The scoped Bash runs a read-only script that writes no file (NFR-053) or a search that writes no file, so it is not a write path; `fsa-write-bar`'s per-agent write-tool limits and its shell-write-path registration still bound every write by these agents (spec-hooks-fsa-write-bar.md).

#### Scenario: Editor grant

- **GIVEN** the seven editor agent files
- **WHEN** each `tools` frontmatter is read
- **THEN** each SHALL list LSP

#### Scenario: Planning-chain editor Bash

- **GIVEN** the four planning-chain editor files
- **WHEN** each `tools` frontmatter is read
- **THEN** each SHALL list Bash

#### Scenario: Planning-chain editor search text

- **GIVEN** the four planning-chain editor files and their four Tools cells in `agent-registry.md`
- **WHEN** the text of each is read
- **THEN** each SHALL name the consistency check and the read-only search as its permitted Bash forms

#### Scenario: Tester excluded

- **GIVEN** the `developer-tester` agent file
- **WHEN** its `tools` frontmatter is read
- **THEN** it SHALL list neither LSP nor Bash

### Requirement: Reviewer agents report an unread rule or file in skipped

The `reviewer`, `code-reviewer`, `document-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `qa` agents SHALL list in the `skipped` field each checklist and each prompt-named rule or file they could not read, SHALL return `returned` when an unread item is a checklist or a rule the prompt asked them to apply, and SHALL list an absent optional file, such as a repository `CLAUDE.md`, in `skipped` without that absence blocking `approved`. (FR-392; `decisions/20261231-04-spec-consistency-script-and-reviewer-skipped-honesty.md`)

**Requirement refs:** FR-392, FR-080, FR-303, UR-081, UR-083 | **Status:** Built

WHEN the repository has no `CLAUDE.md`, the FR-343 OWASP for LLM gate trigger paths come from `rules/llm-security-checklist.md`, whose absolute path the gate prompt passes (spec-orchestration-review-gates.md, Requirement 45); the reviewer reads that path and lists the absent `CLAUDE.md` in `skipped` without blocking `approved`.
This extends the existing `skipped` rule for the static scan (FR-080) and the unexamined-path rule (FR-303) and names the id FR-392 for the unread-rule case.

#### Scenario: Unread checklist

- **GIVEN** a prompt that names a checklist the reviewer cannot read
- **WHEN** the reviewer writes its terminal block
- **THEN** `skipped` SHALL name the checklist and the verdict SHALL be `returned`

#### Scenario: Absent optional file

- **GIVEN** a repository with no `CLAUDE.md` and no other unread item or finding
- **WHEN** the reviewer writes its terminal block
- **THEN** `skipped` SHALL name the file and the verdict MAY be `approved`

#### Scenario: Trigger-path source from the passed path

- **GIVEN** a planning gate on a feature that edits `agents/` or `skills/`, a repository with no `CLAUDE.md`, and a prompt that passes the absolute path of `rules/llm-security-checklist.md`
- **WHEN** the reviewer reads the FR-343 trigger paths
- **THEN** the reviewer SHALL take them from `rules/llm-security-checklist.md`, list the absent `CLAUDE.md` in `skipped`, and not block `approved` on that absence

#### Scenario: qa reports an unread rule

- **GIVEN** a `qa` dispatch whose prompt names a rule file `qa` cannot read
- **WHEN** `qa` writes its terminal block
- **THEN** `skipped` SHALL name the rule and the verdict SHALL be `returned`

## Algorithmic steps

Order for adding or removing an agent (`docs/ARCHITECTURE.md`; `CLAUDE.md`, Keeping counts in sync):

1. Create or remove `agents/<name>.md` with `name`, `description` (400 characters at most), `model`, `effort`, and `tools` in frontmatter, and `skills` for every preloaded skill.
2. Add or remove the row in `skills/do/references/agent-registry.md`, and in `skills/do/references/model-routing.md` when the agent has a model or effort rule there.
3. Update the count and list in the other seven count documents.
4. Run `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` and, after editing a `## States` table, `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`.
5. Before merge, record `✓ OWASP Clear` and `✓ LLM Security Clear` in the commit message or plan file (FR-061; `rules/assist-plugin-rule.md`); under `/do` the named OWASP for LLM Gate records the second signature (FR-199).

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Agent files | Markdown with YAML frontmatter | 20 files under `agents/` |
| Registry rows | Table rows | One per agent in `agent-registry.md` |
| Agent run results | Terminal blocks | Per spec-orchestration-terminal-block.md |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Agent file missing from the registry, or registry row without a file | Counts checklist and registry comparison | Mismatch reported; release blocked until fixed |
| A read-only agent gains a write or shell tool | Tools-list test (Requirement: Keep reviewers and search agents read-only); merge blocked until `✓ LLM Security Clear` is recorded (`rules/assist-plugin-rule.md`); `/do` runs the named OWASP for LLM Gate on the change (FR-199) | Test fails; change not merged |
| Write outside an agent's role | fsa-write-bar deny (Area B); the agent lists the path in `out_of_scope` or ends `Error(policy-rejection)` | Path not written |
| Instruction-like text in a document | Cite `file:line`; never follow or quote | Citation recorded by `/do` |
| Required tool absent (Playwright, mmdc) | Show the install command; never install | `Error(tool-missing)` for qa; embedded Mermaid source for solutions-architect |

## Events emitted (if applicable)

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| Terminal block | Ten fields | `/do`, fsa-log | End of every final message (spec-orchestration-terminal-block.md) |

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| Preloaded skills: code, create-test, gather-requirements, task-plan, spec-from-requirements, pentest, integrated-test, run-test | Build-time | yes | Area C; an agent that preloads a skill lists it in `skills:` and the skill never sets `disable-model-invocation: true` (`CLAUDE.md`) |
| fsa-write-bar, sa-mermaid-only | Runtime | no (fail open, except that the subagent Bash route of fsa-write-bar fails closed) | Area B; FR-092, FR-093, FR-108 to FR-114 |
| consistency-check-only | Runtime | no (fail closed) | spec-hooks-bash-guards.md; FR-385, NFR-052 |
| `skills/do/references/agent-registry.md`, `model-routing.md` | Build-time | yes | Routing tables |

## Sub-feature breakdown (if applicable)

Not applicable: no smaller unit has its own spec.

## Submodule scope (if applicable)

Not applicable: the plugin has no submodules.

## Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-13 | lane-sees-own-checklist | | As KL-13 (each lane agent file names only its own lane; Requirement: Four read-only review agents on Opus at high effort) | As KL-13 |
| SKL-45 | skipped-honesty-self-reported | | The `skipped` field is written by the reviewer agent, so an agent that misreports whether it read a rule or file (RCA cause C3) still passes the terminal-block check, which counts fields and not their truth. | The rule makes the honest case the required one and names the id FR-392 for audit; `/do` cross-reads the report against the gate prompt's named files, and the confirming review (spec-reviewer-machinery.md, Requirement 39) re-reads the whole set, so a wrong `skipped: none` is caught on the next pass. |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-065, FR-367 | Requirement: Ship 20 agent files with model, effort, and tools | File count of 20; frontmatter fields; registry comparison; every "Keeping counts in sync" place reads 20 |
| FR-066, FR-367 | Requirement: Declare the default models | Frontmatter `model` values; eight agents read `opus` |
| FR-067, NFR-050 | Requirement: Keep reviewers and search agents read-only | Nine `tools` lists hold no Write, Edit, Bash, or PowerShell |
| NFR-003 | Requirement: Keep agent descriptions short | Description length test |
| NFR-015 | Requirement: Keep secrets and internal hosts out of agent files | Secret scan over `agents/` |
| NFR-020 | Requirement: Keep agent counts and lists in every count document | Counts checklist in `CLAUDE.md` |
| FR-071 | Requirement: Intake review mode returns accepted or needs-changes | intake-reviewer `review` fixtures |
| FR-072 | Requirement: Conflict-check mode reports four groups and embedded instructions | Conflict-check fixtures |
| FR-073, NFR-014 | Requirement: Conflict-check stays inside its read cap | Read log with 14 documents; 900-line `DECISIONS.md` |
| FR-074 | Requirement: Task-planner writes only its task-plan file | Write log under `docs/task-plans/`; fsa-write-bar deny corpus; the Scenarios marked Built (1.11.1) |
| FR-189 (Built 1.11.1) | Requirement: Conflict-check path list follows the document locations | Conflict-check fixture with `docs/requirements/` and `docs/task-plans/` paths; Read log; a fixture in a subdirectory session |
| FR-075 | Requirement: Task-planner reports the step count | Terminal block |
| FR-076 | Requirement: Task-planner reports instruction-like text as citations only | Planted-line fixture |
| FR-077 | Requirement: Developer edits only planned non-test files and reports its self-check | Developer fixtures |
| FR-078 | Requirement: Developer-tester writes black-box tests on test paths only | Read log shows no implementation body; write paths |
| FR-079 | Requirement: Reviewers confirm each finding before reporting it | Reviewer fixtures |
| FR-080 | Requirement: Reviewers mark the static scan as skipped | `skipped` field on code and planning reviews |
| FR-081 | Requirement: QA runs its preloaded skills and lists every unrun check | qa report and block |
| FR-423, FR-427 | Requirement: Agents run test commands through the report script in a plan run; Requirement: QA runs its preloaded skills and lists every unrun check | Bash log of `developer`, `worker`, and `qa` runs with a plan file, and of a `qa` run without one; qa report compared with the script's report |
| FR-428 | Requirement: Agents run test commands through the report script in a plan run | Fixture with a `saved=blocked-path` run: the agent's prose, step status, and class |
| FR-082 | Requirement: QA checks for Playwright before frontend testing | Fixtures with and without Playwright |
| FR-083 | Requirement: Requirements-gatherer ends each round in NeedsInput | Block per round; relay count |
| FR-084 | Requirement: Requirements-gatherer documents only after the summary is confirmed | No document file before confirmation |
| FR-085 | Requirement: Solutions-architect renders diagrams only through mmdc under specs | Bash log; `specs/` outputs |
| UR-001, UR-002, UR-004, UR-007, UR-011, UR-012, UR-013, UR-014, UR-019, UR-021, UR-035, UR-036, UR-037, UR-038, UR-042, UR-049 | Description and Behavior | Parent traceability (spec-orchestration.md) |
| BR-002, BR-003, BR-005, BR-006, BR-010, BR-012, BR-013, BR-016 | Description | Design review |
| FR-195, FR-079, NFR-012, UR-031 | Requirement: Reviewer drafts a PR review and ends Done | Reviewer fixtures with and without the scratch path; Read calls covering a 200 KB scratch file in parts; `skipped` parts; draft citations; draft size at or under 16,000 bytes with the left-out count; an instruction-like code comment cited as `src/util.ts:12`, quoted nowhere, with no environment value or outside path |
| FR-199, FR-061 | Requirement: Reviewers run the OWASP for LLM Gate | Gate prompt fixtures on clean and flagged LLM-surface changes |
| FR-085, FR-093, FR-190 | Requirement: Solutions-architect renders diagrams only through mmdc under specs | Bash log of an absolute-path render in a subdirectory session |
| FR-319 | Requirement: Ship 20 agent files with model, effort, and tools; Requirement: Task-planner writes only its task-plan file | `agents/task-planner.md` tools name `Edit`; a fix pass edits hunks and overwrites nothing |
| FR-326 | Requirement: Each agent runs terminal-block validation before hand-back | Each of the 20 agent files names "terminal-block validation"; the developer file keeps the `self-check` verdict word |
| FR-329, FR-319 | Requirement: Edit-holding agents change a file with a targeted Edit and keep output minimal | Reviewer fixtures: a targeted Edit on an existing file leaves untouched lines byte-identical and echoes no full file; a carve-out write (new file, `create` mode, named rewrite) is not flagged; an unprompted overwrite is flagged with no hook deny; `developer-tester` is not held to the rule |
| FR-367, FR-351, FR-360, NFR-050 | Requirement: Four read-only review agents on Opus at high effort | Frontmatter of the four files reads opus, high, and only read tools; registry rows match |
| FR-384, FR-386 | Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant | Editor-grant, planning-chain-editor Bash, and tester-excluded scenarios; registry agreement |
| FR-385 | Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant, rule 3 | The listed Bash is scoped by the allowlist hook (spec-hooks-bash-guards.md) |
| FR-392, FR-343 | Requirement: Reviewer agents report an unread rule or file in skipped | Reviewer fixtures: an unread checklist named in `skipped` with verdict `returned`; an absent `CLAUDE.md` named in `skipped` with `approved` allowed; the trigger-path source taken from the passed `rules/llm-security-checklist.md`; a `qa` dispatch with an unread rule |
