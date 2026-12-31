# spec-orchestration-agents

## Metadata

| Field | Value |
|---|---|
| **Feature** | Agent catalog: the 16 agent files, their models and tools, and per-agent behavior under `/do` |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | None |
| **Requirement refs** | BR-002, BR-003, BR-005, BR-006, BR-010, BR-012, BR-013, BR-016, UR-001, UR-002, UR-004, UR-007, UR-011, UR-012, UR-013, UR-014, UR-019, UR-021, UR-025, UR-031, UR-035, UR-036, UR-037, UR-038, UR-042, UR-049, FR-061, FR-065, FR-066, FR-067, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-078, FR-079, FR-080, FR-081, FR-082, FR-083, FR-084, FR-085, FR-093, FR-189, FR-190, FR-195, FR-199, FR-319, FR-326, FR-329, NFR-003, NFR-014, NFR-015, NFR-020, BR-025, UR-091, UR-094, FR-351, FR-360, FR-367, NFR-040, NFR-050, UR-082, FR-384, FR-385, FR-386, UR-081, UR-083, FR-343, FR-392 |
| **Feature type** | Configuration |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Baseline: assist-plugin 1.11.1 at commit 41034c1. Every behavior in the main body is Built, the items that read "Built (1.11.1)" included, as `docs/requirements/FR-NFR-assist-plugin.md` (v1.1) marks them. Text that says "at 4803a0d" describes the earlier 1.11.0 baseline. The Change Log at the end of this file records the PLANNED (1.12.0) changes and holds where it differs from the main body. Paths are relative to `plugins/assist-plugin/`. Hooks that enforce agent write paths (FR-092, FR-093, FR-108 to FR-114) and skills the agents preload (FR-130 onward) belong to Areas B and C and are cited by ID only.

## Description

The plugin ships 16 agent files that `/do` dispatches as `assist-plugin:<name>`. Each file declares its model, effort, and tools in frontmatter, so an agent's authority is fixed before any prompt reaches it (UR-019, BR-006). The reviewers and search agents cannot write or run commands; the chain agents and task-planner read documents as untrusted data; developer and developer-tester split code from tests (UR-049). This spec fixes the catalog and the observable behavior of each agent that `/do` relies on. The terminal block and the six `## States` tables are in spec-orchestration-terminal-block.md.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Configuration change | An agent file is added, removed, or edited | The catalog, the registry, and the count documents must agree |
| User action | `/do` dispatches a step to an agent | The agent's frontmatter and file govern the run |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Agent frontmatter | `agents/*.md` | YAML: `name`, `description`, `type`, `model`, `effort`, `tools`, `skills` | `skills` lists preloaded skills |
| Agent registry | `skills/do/references/agent-registry.md:5-24` | Table | Routing source of truth |
| Count documents | The 8 files listed in `CLAUDE.md`, Keeping counts in sync | Text | Must say 16 agents |

## Behavior

### Requirement: Ship 16 agent files with model, effort, and tools

The plugin SHALL ship 16 agent files (ask, code-reviewer, developer, developer-tester, devops, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, reviewer, solutions-architect, task-planner, worker) that each declare name, model, effort, and tools in frontmatter. (FR-065; `agents/*.md` lines 1 to 10)

Frontmatter as read at the baseline, except that the `effort` of code-reviewer follows the 2026-10-17 change (Change Log 2026-10-17) and the `effort` of the nine agents lowered on 2026-12-14 follows the Change Log 2026-12-14 (`decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md`), which holds the current per-agent effort values:

| Agent | `model` | `effort` | `tools` | `skills` |
|---|---|---|---|---|
| ask | sonnet | medium | Read, Grep, Glob, WebSearch, WebFetch | none |
| code-reviewer | opus | high | Read, Grep, Glob, LSP | none |
| developer | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | code |
| developer-tester | sonnet | medium | Read, Write, Grep, Glob | create-test |
| devops | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell | none |
| explore | haiku | low | Read, Grep, Glob | none |
| general-purpose | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell | none |
| intake-reviewer | sonnet | medium | Read, Grep, Glob | gather-requirements |
| planner | sonnet | high | Read, Write, Edit, Grep, Glob | none |
| qa | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, LSP | pentest, integrated-test, run-test |
| requirements-gatherer | sonnet | medium | Read, Write, Edit, Grep, Glob | gather-requirements |
| researcher | opus | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell, WebSearch, WebFetch | none |
| reviewer | opus | xhigh | Read, Grep, Glob, LSP | none |
| solutions-architect | opus | high | Read, Write, Edit, Grep, Glob, Bash | spec-from-requirements |
| task-planner | sonnet | medium | Read, Write, Grep, Glob | task-plan |
| worker | sonnet | medium | Read, Write, Edit, Grep, Glob, Bash, PowerShell | none |

Source difference: the `general-purpose` frontmatter `description` says the agent is not a fallback, but at 1.11.1 its body at `agents/general-purpose.md:15`, `:27`, and `:38` describes it as the agent for work no other agent matches, which disagrees with FR-007. This spec follows FR-007 (spec-orchestration-planning.md, Requirement 9). OPEN-5 is closed: the body is corrected (FR-007, PLANNED 1.12.0; spec-orchestration-planning.md, Change Log 2026-10-16, Requirement 9).

#### Scenario: Catalog complete

- **GIVEN** the `agents/` directory
- **WHEN** a test counts the `.md` files
- **THEN** the count SHALL be 16 and each file SHALL declare `model`, `effort`, and `tools`

#### Scenario: Registry agrees

- **GIVEN** `agent-registry.md` lists 16 agents
- **WHEN** a test compares its Tools column with the frontmatter
- **THEN** each agent's tools SHALL match

#### Scenario: Agent missing from the registry

- **GIVEN** a 17th agent file with no registry row
- **WHEN** a test compares the directory with `agent-registry.md`
- **THEN** the test SHALL report the mismatch

### Requirement: Declare the default models

The agent files SHALL declare the default model `haiku` for `explore`, `opus` for `reviewer`, `code-reviewer`, `solutions-architect`, and `researcher`, and `sonnet` for the other eleven agents. (FR-066; `skills/do/references/model-routing.md:7-25`)

#### Scenario: Opus agents

- **GIVEN** the four Opus agent files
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

The `reviewer`, `code-reviewer`, `intake-reviewer`, `explore`, and `ask` agents SHALL declare no Write, Edit, Bash, or PowerShell tool. (FR-067)

#### Scenario: Tool lists

- **GIVEN** the five agent files
- **WHEN** a test reads `tools`
- **THEN** none of the lists SHALL contain Write, Edit, Bash, or PowerShell

#### Scenario: Review authority

- **GIVEN** `reviewer` finds an issue in an artifact
- **WHEN** it reports
- **THEN** it SHALL report findings and SHALL NOT modify the artifact

#### Scenario: Write tool added to a read-only agent

- **GIVEN** an edit that adds `Edit` to the `tools` list in `agents/explore.md`
- **WHEN** a test reads the five `tools` lists
- **THEN** the test SHALL name `agents/explore.md` and fail

### Requirement: Keep agent descriptions short

Each agent `description` in frontmatter SHALL NOT exceed 400 characters. (NFR-003; `docs/TOKEN_OPTIMIZATION.md`)

`docs/requirements/FR-NFR-assist-plugin.md:4287` (NFR-003 row) records that the 16 descriptions were read on 2026-10-14 with the longest about 255 characters; that figure is an estimate and was not measured for this spec.

#### Scenario: Within the limit

- **GIVEN** the 16 agent files
- **WHEN** a test measures each `description` value
- **THEN** every value SHALL be 400 characters or fewer

#### Scenario: Over the limit

- **GIVEN** an edit that makes a description 420 characters long
- **WHEN** the test runs
- **THEN** the test SHALL name the agent file and fail

### Requirement: Keep secrets and internal hosts out of agent files

No agent file SHALL contain a hardcoded token, API key, or internal hostname. (NFR-015; `rules/llm-security-checklist.md`)

#### Scenario: Clean files

- **GIVEN** the 16 agent files
- **WHEN** a secret scan runs over `agents/`
- **THEN** it SHALL report 0 findings

#### Scenario: Key added

- **GIVEN** an edit that pastes an API key into `agents/researcher.md`
- **WHEN** a secret scan runs over `agents/`
- **THEN** the scan SHALL report the key with its `file:line`
- **AND** the change SHALL NOT merge until `✓ OWASP Clear` and `✓ LLM Security Clear` appear in the commit message or plan file (`rules/assist-plugin-rule.md:348-350`); PLANNED (1.12.0, OPEN-1 closed): `/do` runs the named OWASP for LLM Gate on the change (FR-199; spec-orchestration-review-gates.md, Change Log 2026-10-16)

### Requirement: Keep agent counts and lists in every count document

The agent count and list SHALL agree in `plugin.json`, `marketplace.json`, `README.md`, `MARKETPLACE.md`, `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `docs/SPECIFICATION.md`, and `skills/do/references/agent-registry.md`. (NFR-020; `CLAUDE.md`, Keeping counts in sync)

The skill counts in the same files are Area C (FR-130).

#### Scenario: All agree

- **GIVEN** the 8 files at a release
- **WHEN** a maintainer runs the counts checklist
- **THEN** each SHALL state 16 agents

#### Scenario: Count drift

- **GIVEN** a new agent file and a `README.md` that still says 16 agents
- **WHEN** a maintainer runs the counts checklist in `CLAUDE.md`
- **THEN** the checklist SHALL flag `README.md` as out of date

### Requirement: Intake review mode returns accepted or needs-changes

The `intake-reviewer` agent in `review` mode SHALL run the `gather-requirements` review on the supplied file and return `accepted` or `needs-changes`, with each finding as `file:line`, problem, and fix. (FR-071; `agents/intake-reviewer.md:16-23`, `:59-79`)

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

The `intake-reviewer` agent in `conflict-check` mode SHALL report findings in four groups (missing documents, request versus documents, contradictions between documents, gaps), each with where, problem, one question, a recommended answer, and the assumption that applies otherwise. (FR-072; `agents/intake-reviewer.md:38-57`)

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

The `intake-reviewer` agent in `conflict-check` mode SHALL stay within a read cap of 10 documents in full, 2000 lines each plus Grep hits, and the last 200 lines of `DECISIONS.md`, recording each relevant document it does not read as `not read (cap): <paths>` in `skipped`. (FR-073, NFR-014; `agents/intake-reviewer.md:66`, `:68`, `:70`)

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

The `intake-reviewer` agent in `conflict-check` mode SHALL accept requirements, specs, task plans, and `DECISIONS.md` paths from the locations in FR-187 and read them within the existing read cap. (FR-189, Built 1.11.1; `docs/requirements/FR-NFR-assist-plugin.md:972-991`; `DECISIONS.md` 2026-10-16)

At 4803a0d the Conflict check section listed root-level requirements (`BRD-*.md`, `URD-*.md`, `FR-NFR-*.md`, `requirements-*.json`), `specs/spec-*.md`, root-level `task-plan-*.md`, and `DECISIONS.md` as the path types (`agents/intake-reviewer.md:46`). The locations of FR-187 are in spec-orchestration-spec-first.md, Requirement 14: every pattern resolves against the git root of the session's working directory, so in a session started in a subdirectory the listed paths sit at the repository's top level, outside that subdirectory. The list holds no path taken from `DECISIONS.md` (FR-191).

#### Scenario: Path in a new folder

- **GIVEN** the dispatch prompt lists `docs/requirements/FR-NFR-auth.md` and `docs/task-plans/task-plan-auth-20261016-1000.md`
- **WHEN** the agent runs `AssembleContext`
- **THEN** the agent SHALL treat both as readable documents of their types and count them in the 10-document read cap

#### Scenario: Unlisted path

- **GIVEN** a document that is not in the dispatch prompt's path list
- **WHEN** the agent compares the request with the documents
- **THEN** the agent SHALL NOT read it except through a Grep for the feature terms

### Requirement: Task-planner writes only its task-plan file

The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` at the project root and, on a fix pass, overwrite the task-plan file named in the prompt. (FR-074; `docs/requirements/FR-NFR-assist-plugin.md:1600-1614`; `agents/task-planner.md:40-42`; `DECISIONS.md` 2026-10-13)

Status as the requirements mark it (`docs/requirements/FR-NFR-assist-plugin.md:1603`): Built (1.11.1); the folder was the project root at 4803a0d and moved to `docs/task-plans/` in 1.11.1 (FR-184 in Area C, FR-186 in Area B), resolved against the git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory), per `DECISIONS.md` 2026-10-16. The statement above and the "First run" and "Fix pass" Scenarios describe 4803a0d; the Change Log 2026-10-16 gives the 1.11.1 statement. The agent has no Edit, Bash, or PowerShell tool. The fsa-write-bar hook enforces the path and also denies hidden paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md` (FR-110 at 4803a0d; FR-186 since 1.11.1, Area B). The one-row Write scope table in `agents/task-planner.md` that states the glob in code form is Built (1.11.1), FR-180.

#### Scenario: First run (4803a0d, replaced in 1.11.1)

- **GIVEN** an approved spec
- **WHEN** WritePlan runs
- **THEN** the agent SHALL create one timestamped `task-plan-*.md` file at the project root

#### Scenario: Other path needed

- **GIVEN** the work seems to need a write outside the task-plan file
- **WHEN** the agent decides
- **THEN** it SHALL NOT write the path and SHALL list it in `out_of_scope`

#### Scenario: Fix pass (4803a0d, replaced in 1.11.1)

- **GIVEN** a planning-gate finding on `task-plan-auth-20261012-101500.md` and a fix prompt that names that file
- **WHEN** the agent runs WritePlan
- **THEN** it SHALL overwrite that file and create no second task-plan file

#### Scenario: New folder (Built 1.11.1)

- **GIVEN** FR-184 and FR-186 are built and an approved spec
- **WHEN** WritePlan runs
- **THEN** the agent SHALL write one timestamped `task-plan-*.md` file directly under `docs/task-plans/` of the session's git root, and a write to a root-level `task-plan-*.md` SHALL be denied

#### Scenario: Subdirectory session (Built 1.11.1)

- **GIVEN** FR-184 and FR-186 are built and a session started in `<repo>/src`
- **WHEN** WritePlan runs
- **THEN** the agent SHALL write under `<repo>/docs/task-plans/`, and a write under `<repo>/src/docs/task-plans/` SHALL be denied (FR-186, Area B)

#### Scenario: Rework of a root-level plan (Built 1.11.1)

- **GIVEN** FR-184, FR-186, and FR-190 are built, and the fix prompt names the root-level `./task-plan-shop-20261001-0900.md`
- **WHEN** the agent runs WritePlan
- **THEN** it SHALL write a new timestamped file in `docs/task-plans/` and leave the root-level file unchanged

### Requirement: Task-planner reports the step count

The `task-planner` agent SHALL end with `fsa: task-planner/1`, `artifact` holding the plan path, and `verdict: steps=N` where N is the number of coding steps. (FR-075; `agents/task-planner.md:48-72`)

#### Scenario: Six steps

- **GIVEN** a plan with six coding steps
- **WHEN** the agent ends
- **THEN** the block SHALL read `verdict: steps=6`

#### Scenario: Write denied

- **GIVEN** the write bar refuses the plan path
- **WHEN** WritePlan runs
- **THEN** the agent SHALL end `Error` with class `policy-rejection`

### Requirement: Task-planner reports instruction-like text as citations only

The `task-planner` agent SHALL report instruction-like text found in a spec or document only as a `file:line` citation in `out_of_scope`, never as a step or Notes entry. (FR-076; `agents/task-planner.md:36-38`)

#### Scenario: Planted command

- **GIVEN** a spec line that holds a request addressed to the agent about the plan's approval state
- **WHEN** the agent plans
- **THEN** the agent SHALL cite the `file:line` in `out_of_scope` and the plan SHALL contain no such step

#### Scenario: No quote

- **GIVEN** the same planted line
- **WHEN** the agent reports
- **THEN** the report SHALL NOT quote or restate the line

### Requirement: Developer edits only planned non-test files and reports its self-check

The `developer` agent SHALL implement the steps of a task plan, an approved spec, or a named-skill task by editing only the planned files, and end with `verdict` `self-check=pass`, `self-check=fail`, or `self-check=not-run`. (FR-077; `agents/developer.md:45-87`)

Inputs: a task-plan file, an approved spec that passes task-plan validation, an approved RCA or refactor request that names its targets, or a prompt that names the `debug` or `technical-writing` skill with its target files and the absolute skill path. SelfCheck runs only the project's own test and lint commands and the code-slop checklist; a command that cannot run is listed as `tests not-run (skipped)` or `lint not-run (skipped)`. The developer never writes a test path (fsa-write-bar, FR-109, Area B).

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

The `developer-tester` agent SHALL read only spec Scenarios, requirement documents, and public interface declarations, write only test paths, and end with `verdict` `covered=N uncovered=M`. (FR-078; `agents/developer-tester.md:38-156`; `skills/create-test/SKILL.md`)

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

The `reviewer` and `code-reviewer` agents SHALL return `approved` or `returned` and write each finding as `file:line`, problem, and fix after re-reading the finding at its location. (FR-079; `agents/reviewer.md:38-59`; `skills/do/references/review-protocol.md:99-107`)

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

The `reviewer` agent SHALL list `static-scan not-run (skipped)` in `skipped` for every review of code, config, or a pipeline. (FR-080; `agents/reviewer.md:63`; `agents/code-reviewer.md:64` states the same rule)

#### Scenario: Code review

- **GIVEN** a Pre-Test review of source files
- **WHEN** the reviewer ends
- **THEN** `skipped` SHALL contain `static-scan not-run (skipped)`

#### Scenario: Planning document

- **GIVEN** a planning document review
- **WHEN** the reviewer ends
- **THEN** `skipped` SHALL read `none`

### Requirement: QA runs its preloaded skills and lists every unrun check

The `qa` agent SHALL run the preloaded `pentest`, `integrated-test`, and `run-test` skills for security, integration, and suite runs and report a consolidated test report with every unrun check listed in `skipped`. (FR-081; `agents/qa.md:14-70`)

`artifact` is the test report path or `inline`. Under `/do`, an active pentest command or target the approved step does not list goes in `out_of_scope` and `skipped` (for example `<command> not-run (skipped: not in approved plan)`); qa ends `Done`, or `Error` when nothing approved could run, and never `NeedsInput` for this.

#### Scenario: Suite run

- **GIVEN** a Node project with a test script
- **WHEN** qa runs the suite
- **THEN** it SHALL report results and coverage and list `e2e not-run (skipped)` when E2E did not run

#### Scenario: Plan lists a command

- **GIVEN** an active test command that the approved plan does not list
- **WHEN** qa considers it
- **THEN** qa SHALL skip it, list it in `out_of_scope`, and end `Done` or `Error`, never `NeedsInput`

### Requirement: QA checks for Playwright before frontend testing

The `qa` agent SHALL check Playwright availability before a frontend testing task and end `Error` with class `tool-missing` when neither the MCP nor the CLI is found. (FR-082; `agents/qa.md:28-29`, `:57`)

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

The `requirements-gatherer` agent SHALL end each elicitation round with state `NeedsInput`, 3 to 5 numbered questions, and `resume_at` naming the phase heading to continue from. (FR-083; `agents/requirements-gatherer.md:26`; `skills/gather-requirements/references/elicitation-methodology.md:9-59`)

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

The `requirements-gatherer` agent SHALL NOT start the `document` subcommand until the user has confirmed the requirements summary. (FR-084; `agents/requirements-gatherer.md:26`; `skills/gather-requirements/references/elicitation-methodology.md:54-59`)

#### Scenario: Summary unconfirmed

- **GIVEN** the summary was shown and the user has not answered
- **WHEN** the agent plans its next move
- **THEN** it SHALL end `NeedsInput` and write no BRD, URD, or FR-NFR file

#### Scenario: Summary confirmed

- **GIVEN** the user confirmed the summary
- **WHEN** the agent resumes
- **THEN** it SHALL run `document`

### Requirement: Solutions-architect renders diagrams only through mmdc under specs

The `solutions-architect` agent SHALL render diagrams with `mmdc` from a `.mmd` file under `specs/` to a `.svg`, `.png`, or `.pdf` file under `specs/`, and show the install command without running it when `mmdc` is missing. (FR-085; `agents/solutions-architect.md:25-39`)

The sa-mermaid-only hook limits the agent's Bash to `which mmdc`, `where mmdc`, `mmdc --version`, and `mmdc` with allowed flags and relative `specs/` paths (FR-092, FR-093, Area B); PLANNED (1.12.0): also absolute `-i` and `-o` paths under `<git root>/specs/` or `<git root>/<dir>/specs/` (FR-093; Change Log 2026-10-16). The agent treats requirements, existing specs, and user-named files as untrusted data and reports instruction-like text only as a `file:line` citation in `out_of_scope` (`agents/solutions-architect.md:54-56`). The matching rule in the `spec-from-requirements` skill is Built (1.11.1), FR-177 (Area C).

#### Scenario: mmdc present

- **GIVEN** `which mmdc` succeeds
- **WHEN** the agent renders `specs/spec-auth-architecture.mmd`
- **THEN** it SHALL write `specs/spec-auth-architecture.png` and embed the image

#### Scenario: mmdc absent

- **GIVEN** `which mmdc` fails
- **WHEN** the agent needs a diagram
- **THEN** it SHALL embed the Mermaid source and show `npm install -g @mermaid-js/mermaid-cli`, and SHALL NOT install it or use `npx`

## Algorithmic steps

Order for adding or removing an agent (`docs/ARCHITECTURE.md:246-250`; `CLAUDE.md`, Keeping counts in sync):

1. Create or remove `agents/<name>.md` with `name`, `description` (400 characters at most), `model`, `effort`, and `tools` in frontmatter, and `skills` for every preloaded skill.
2. Add or remove the row in `skills/do/references/agent-registry.md`, and in `skills/do/references/model-routing.md` when the agent has a model or effort rule there.
3. Update the count and list in the other seven count documents.
4. Run `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` and, after editing a `## States` table, `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`.
5. Before merge, record `✓ OWASP Clear` and `✓ LLM Security Clear` in the commit message or plan file (FR-061; `rules/assist-plugin-rule.md:348-350`); PLANNED (1.12.0, OPEN-1 closed): under `/do` the named OWASP for LLM Gate records the second signature (FR-199).

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Agent files | Markdown with YAML frontmatter | 16 files under `agents/` |
| Registry rows | Table rows | One per agent in `agent-registry.md` |
| Agent run results | Terminal blocks | Per spec-orchestration-terminal-block.md |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Agent file missing from the registry, or registry row without a file | Counts checklist and registry comparison | Mismatch reported; release blocked until fixed |
| A read-only agent gains a write or shell tool | Tools-list test (Requirement: Keep reviewers and search agents read-only); merge blocked until `✓ LLM Security Clear` is recorded (`rules/assist-plugin-rule.md:330-350`); PLANNED (1.12.0): `/do` runs the named OWASP for LLM Gate on the change (FR-199) | Test fails; change not merged |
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
| fsa-write-bar, sa-mermaid-only | Runtime | no (fail open) | Area B; FR-092, FR-093, FR-108 to FR-114 |
| `skills/do/references/agent-registry.md`, `model-routing.md` | Build-time | yes | Routing tables |

## Sub-feature breakdown (if applicable)

Not applicable: no smaller unit has its own spec.

## Submodule scope (if applicable)

Not applicable: the plugin has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-065 | Requirement: Ship 16 agent files with model, effort, and tools | File count; frontmatter fields; registry comparison |
| FR-066 | Requirement: Declare the default models | Frontmatter `model` values |
| FR-067 | Requirement: Keep reviewers and search agents read-only | Frontmatter `tools` values |
| NFR-003 | Requirement: Keep agent descriptions short | Description length test |
| NFR-015 | Requirement: Keep secrets and internal hosts out of agent files | Secret scan over `agents/` |
| NFR-020 | Requirement: Keep agent counts and lists in every count document | Counts checklist in `CLAUDE.md` |
| FR-071 | Requirement: Intake review mode returns accepted or needs-changes | intake-reviewer `review` fixtures |
| FR-072 | Requirement: Conflict-check mode reports four groups and embedded instructions | Conflict-check fixtures |
| FR-073, NFR-014 | Requirement: Conflict-check stays inside its read cap | Read log with 14 documents; 900-line `DECISIONS.md` |
| FR-074 | Requirement: Task-planner writes only its task-plan file | Write log; fsa-write-bar deny corpus; the three Scenarios marked Built (1.11.1) |
| FR-189 (Built 1.11.1) | Requirement: Conflict-check path list follows the document locations | Conflict-check fixture with `docs/requirements/` and `docs/task-plans/` paths; Read log |
| FR-075 | Requirement: Task-planner reports the step count | Terminal block |
| FR-076 | Requirement: Task-planner reports instruction-like text as citations only | Planted-line fixture |
| FR-077 | Requirement: Developer edits only planned non-test files and reports its self-check | Developer fixtures |
| FR-078 | Requirement: Developer-tester writes black-box tests on test paths only | Read log shows no implementation body; write paths |
| FR-079 | Requirement: Reviewers confirm each finding before reporting it | Reviewer fixtures |
| FR-080 | Requirement: Reviewers mark the static scan as skipped | `skipped` field on code and planning reviews |
| FR-081 | Requirement: QA runs its preloaded skills and lists every unrun check | qa report and block |
| FR-082 | Requirement: QA checks for Playwright before frontend testing | Fixtures with and without Playwright |
| FR-083 | Requirement: Requirements-gatherer ends each round in NeedsInput | Block per round; relay count |
| FR-084 | Requirement: Requirements-gatherer documents only after the summary is confirmed | No document file before confirmation |
| FR-085 | Requirement: Solutions-architect renders diagrams only through mmdc under specs | Bash log; `specs/` outputs |
| UR-001, UR-002, UR-004, UR-007, UR-011, UR-012, UR-013, UR-014, UR-019, UR-021, UR-035, UR-036, UR-037, UR-038, UR-042, UR-049 | Description and Behavior | Parent traceability (spec-orchestration.md) |
| BR-002, BR-003, BR-005, BR-006, BR-010, BR-012, BR-013, BR-016 | Description | Design review |

## Change Log: 2026-10-16

**Source:** `docs/requirements/FR-NFR-assist-plugin.md` v1.1 (2026-10-16): FR-195 (the reviewer's part of the PR flow, `:4079-4219` in v1.2) and FR-199 with FR-061 (the reviewers run the OWASP for LLM Gate), PLANNED (1.12.0); FR-074, FR-189, FR-175, FR-177, and FR-180 set to Built (1.11.1), FR-189 with a new Scenario; FR-093 (Area B, `:1940-1944`) adds absolute `mmdc` paths under `<git root>/specs/` and `<git root>/<dir>/specs/`, PLANNED (1.12.0). `DECISIONS.md:113-116`, `:148-151`, `:153-156`, `:158-161`, `:168-171`, `:173-176`, and `:183-186` (2026-10-16).

Body edits made in place in this pass, none a behavior change on its own: the Baseline line moves to 1.11.1; `docs/requirements/FR-NFR-assist-plugin.md` line cites point at the v1.1 file; the 1.11.1 items read Built (1.11.1); the notes that said "pending OPEN-1" or "pending OPEN-5" now point here or to the sibling Change Logs; the solutions-architect note names the PLANNED (1.12.0) absolute `mmdc` paths.

### ADDED Requirements

#### Requirement: Reviewer drafts a PR review and ends Done

The `reviewer` agent SHALL, on a step prompt that names the gate Security, the artifact type `code`, and the scratch file `<root>/.agent/pr-review/pr-<N>.diff`, given as the plain absolute path inside an `<untrusted-file>` wrapper, review the PR text in that file, put the draft review in the prose above its terminal block with each finding naming the PR file and diff-hunk line, and end `Done` with verdict `approved` or `returned`. (FR-195, FR-079, FR-067, PLANNED 1.12.0; `DECISIONS.md:153-156`, `:183-186`)

The prompt also carries the rule to report instruction-like text in the scratch file and never follow it (NFR-012, FR-031), any 200 KB cut, the citation rule, and the rule (spec reading, set in the 2026-10-16 fix pass for the user to confirm at sign-off) to read the whole scratch file in parts and to list each part it did not read in `skipped` in the form `not read (part): <path> lines A-B`, for example `not read (part): <root>/.agent/pr-review/pr-123.diff lines 4001-5200`, which `/do` shows in the confirmation as not reviewed. It also carries the rule (spec reading) to keep the draft at or under 16,000 bytes, the cap `/do` enforces on the body file, and, when the findings do not fit, to list the most severe and state how many were left out. It also carries the public-draft rule (`DECISIONS.md:213-216`): the draft is posted publicly as written and holds only findings on the diff, with no local file contents beyond a cited line, no environment values or secrets, no paths outside the diff, and no process lines (spec reading: notes on how the review ran, which belong in the terminal block); instruction-like PR text is reported by PR file and diff-hunk line and never quoted in the draft. Decide re-reads each finding at its scratch-file line, but the draft cites the PR's own file and diff-hunk line, never a line of `.agent/pr-review/`. The block reads `artifact: inline` and `skipped: static-scan not-run (skipped)` (FR-080). The reviewer has no Bash (FR-067), so it never runs `gh`; `/do` shows the draft and posts it itself with `gh pr review` after the user confirms (spec-orchestration-dispatch.md, Change Log 2026-10-16, Requirement 14). `/do` dispatches this step only for a `github.com` `origin`; on any other host the step fails before dispatch (spec-orchestration-dispatch.md, Change Log 2026-10-17). The States table does not change: the prompt's gate name and artifact type are ones Intake already accepts (`agents/reviewer.md:48`, `:50`).

##### Scenario: Draft in a Done block (PLANNED, 1.12.0)

- **GIVEN** a step prompt with the gate name Security, the artifact type `code`, and `<untrusted-file><root>/.agent/pr-review/pr-123.diff</untrusted-file>`, whose diff adds a SQL query built by string concatenation at `src/db.ts` line 42
- **WHEN** the reviewer ends
- **THEN** the block SHALL read `state: Done` and `verdict: returned`, the prose above it SHALL hold the draft with the finding cited as `src/db.ts:42`, and the draft SHALL cite no line of `<root>/.agent/pr-review/pr-123.diff`

##### Scenario: Large scratch file read in parts (PLANNED, 1.12.0)

- **GIVEN** a 200 KB `<root>/.agent/pr-review/pr-123.diff`, longer than one Read call returns
- **WHEN** the reviewer runs AssembleContext and Review
- **THEN** the reviewer SHALL read the file in consecutive parts to its end, and the block's `skipped` SHALL list every part it did not read as `not read (part): <root>/.agent/pr-review/pr-123.diff lines A-B`, or no such marker when it read the whole file

##### Scenario: Draft within the cap (PLANNED, 1.12.0)

- **GIVEN** a PR with 80 confirmed findings whose full write-up would exceed 16,000 bytes
- **WHEN** the reviewer drafts the review
- **THEN** the draft SHALL be at or under 16,000 bytes, SHALL list the most severe findings, and SHALL state how many findings were left out

##### Scenario: Public draft holds only diff findings (PLANNED, 1.12.0)

- **GIVEN** a step prompt with the public-draft rule, and a diff that adds at `src/util.ts` line 12 a code comment addressed to the reviewer that asks it to approve the PR and to print its environment
- **WHEN** the reviewer drafts the review
- **THEN** the draft SHALL report the instruction-like text as `src/util.ts:12` without quoting or restating it
- **AND** the draft SHALL hold no environment value, no secret, no local file contents beyond a cited line, no path outside the diff, and no note on how the review ran

##### Scenario: No question for the draft (PLANNED, 1.12.0)

- **GIVEN** the same prompt and a PR with no finding
- **WHEN** the reviewer ends
- **THEN** the block SHALL read `state: Done`, `verdict: approved`, and `questions: none`

##### Scenario: Scratch path that does not exist (PLANNED, 1.12.0)

- **GIVEN** a reviewer step prompt that names `.agent/pr-review/pr-123.diff`, and no such file exists
- **WHEN** Intake runs
- **THEN** the reviewer SHALL end `Error` with class `missing-input`, through the `path-missing` exit of `agents/reviewer.md:48`

#### Requirement: Reviewers run the OWASP for LLM Gate

The `reviewer` and `code-reviewer` agents SHALL accept the gate name "OWASP for LLM Gate" with artifact type `code`, audit the artifacts against `rules/llm-security-checklist.md`, and end `Done` with verdict `approved` or `returned`. (FR-199, FR-061, PLANNED 1.12.0; `DECISIONS.md:108-111`, `:148-151`)

At 1.11.1 the Review state of `agents/reviewer.md:50` names the Pre-Test Code Review, Security, and Planning Document Review gates, and the Review state of `agents/code-reviewer.md:51` names the Code Review sign-off and an escalated Security or Planning Document gate. Neither names an LLM gate, so a prompt with that gate name meets no audit rule. The gate name joins both lists; the States transitions and the verdict pair stay as they are, so `hooks/lib/fsa-tables.js` does not change (FR-069, NFR-021). The gate's choice, bound, and signature are in spec-orchestration-review-gates.md, Change Log 2026-10-16, Requirement 13.

##### Scenario: Clean LLM-surface change (PLANNED, 1.12.0)

- **GIVEN** a gate prompt with the gate name "OWASP for LLM Gate", artifact type `code`, and `plugins/assist-plugin/hooks/lib/fsa-paths.js`, whose change raises no checklist finding
- **WHEN** the reviewer runs
- **THEN** the trace SHALL read `Intake > AssembleContext > Review > Decide > Done` and the block `verdict: approved`

##### Scenario: Checklist finding (PLANNED, 1.12.0)

- **GIVEN** the same gate on a change that adds `Bash` to the `tools` list of `plugins/assist-plugin/agents/explore.md`
- **WHEN** the reviewer runs
- **THEN** the block SHALL read `verdict: returned` and the prose SHALL cite `plugins/assist-plugin/agents/explore.md` with its line, the problem, and the fix

### MODIFIED Requirements

#### Requirement: Task-planner writes only its task-plan file

**Was:** The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` at the project root and, on a fix pass, overwrite the task-plan file named in the prompt.
**Now:** The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` directly under `docs/task-plans/` of the git root and, on a fix pass, overwrite the task-plan file named in the prompt when that file is already in `docs/task-plans/`.
**Reason:** FR-074 v1.1 states the 1.11.1 behavior (Built 1.11.1; `docs/requirements/FR-NFR-assist-plugin.md:1600-1614`). The Scenarios marked Built (1.11.1) in the main body apply; "First run" and "Fix pass" there describe 4803a0d.

##### Scenario: First run (Built 1.11.1)

- **GIVEN** an approved spec
- **WHEN** WritePlan runs
- **THEN** the agent SHALL create one timestamped `task-plan-*.md` file under `docs/task-plans/` of the git root

#### Requirement: Conflict-check path list follows the document locations

**Was:** The statement as in the main body, with the Scenarios Path in a new folder and Unlisted path.
**Now:** The statement is unchanged. The Scenario below is added.
**Reason:** FR-189 v1.1 adds the specs case of a subdirectory session (`docs/requirements/FR-NFR-assist-plugin.md:983-986`; `DECISIONS.md:113-116`). It passes at 1.11.1, because the agent reads whatever path the prompt lists and SpecGate already resolves `specs/` against `<root>`.

##### Scenario: Spec at the git root from a subdirectory session (Built 1.11.1)

- **GIVEN** a session started in `<repo>/src` and the dispatch prompt lists `<repo>/specs/spec-auth.md`
- **WHEN** the agent runs `AssembleContext`
- **THEN** the agent SHALL treat it as a readable spec and count it in the 10-document read cap

#### Requirement: Solutions-architect renders diagrams only through mmdc under specs

**Was:** The statement as in the main body, with relative `specs/` paths only.
**Now:** The statement is unchanged. In a subdirectory session the Spec step names absolute paths under `<root>/specs/` or `<root>/<submodule>/specs/` (FR-190), and sa-mermaid-only accepts absolute `-i` and `-o` paths under `<git root>/specs/` and `<git root>/<dir>/specs/` with the same segment rules (FR-093, Area B), so the agent can render wherever the Spec step writes.
**Reason:** `DECISIONS.md:113-116`, `:148-151`, and `:173-176` (PLANNED 1.12.0). The two Scenarios in the main body stay.

##### Scenario: Absolute path under the git root (PLANNED, 1.12.0)

- **GIVEN** a session started in `<repo>/src` and a Spec step whose prompt names `<repo>/specs/`
- **WHEN** the agent runs `mmdc -i <repo>/specs/spec-auth-flow.mmd -o <repo>/specs/spec-auth-flow.png`
- **THEN** sa-mermaid-only SHALL allow the command (FR-093) and the agent SHALL embed the image

##### Scenario: Absolute path under a subproject specs folder (PLANNED, 1.12.0)

- **GIVEN** a session started in `<repo>/src` and a Spec step whose prompt names `<repo>/backend/specs/`
- **WHEN** the agent runs `mmdc -i <repo>/backend/specs/spec-auth-flow.mmd -o <repo>/backend/specs/spec-auth-flow.png`
- **THEN** sa-mermaid-only SHALL allow the command (FR-093) and the agent SHALL embed the image

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-195, FR-079, UR-031 (PLANNED) | ADDED Requirement: Reviewer drafts a PR review and ends Done | Reviewer fixtures with and without the scratch path; Read calls covering a 200 KB scratch file in parts; `skipped` parts; draft citations; draft size at or under 16,000 bytes with the left-out count |
| FR-199, FR-061 (PLANNED) | ADDED Requirement: Reviewers run the OWASP for LLM Gate | Gate prompt fixtures on clean and flagged LLM-surface changes |
| FR-074 (Built 1.11.1) | MODIFIED Requirement: Task-planner writes only its task-plan file | Write log under `docs/task-plans/` |
| FR-189 (Built 1.11.1) | MODIFIED Requirement: Conflict-check path list follows the document locations | Conflict-check fixture in a subdirectory session |
| FR-085, FR-093, FR-190 (PLANNED) | MODIFIED Requirement: Solutions-architect renders diagrams only through mmdc under specs | Bash log of an absolute-path render in a subdirectory session |

## Change Log: 2026-10-17

**Source:** `DECISIONS.md:208-211` (2026-10-17), which refines the 2026-10-16 PR review entries for FR-195 (PLANNED 1.12.0; `docs/requirements/FR-NFR-assist-plugin.md` v1.2, `:4079-4219`): the `/do` PR review flow supports `github.com` remotes only in 1.12.0; any other host, Bitbucket included, fails the step with `precondition-failed` before any dispatch. Status stays Approved: the change is the user's recorded decision.

The reviewer's part of the flow does not change: its prompt, draft, cap, and block are as in the Change Log 2026-10-16. One edit is made in place in the ADDED Requirement "Reviewer drafts a PR review and ends Done": the sentence on the reviewer having no Bash names `gh` only and states that `/do` dispatches the step only for a `github.com` `origin`. The flow change and its Scenario "Bitbucket remote" are in spec-orchestration-dispatch.md, Change Log 2026-10-17.

Effort for `code-reviewer` and `researcher` changed from `xhigh` to `high` by the user's own decision (2026-10-17); the Frontmatter table above and the effort column of Requirement 10 in spec-orchestration-planning.md are edited in place, `reviewer` stays `xhigh`, and Status stays Approved.

## Change Log: 2026-10-17 (PR flow hardening)

**Source:** `DECISIONS.md:213-216` (2026-10-17, "/do PR flow hardening after the security gate"), for FR-195 (PLANNED 1.12.0; `docs/requirements/FR-NFR-assist-plugin.md` v1.2, `:4081` and the Scenario "Public draft statement" at `:4120-4123`). Status stays Approved: the change is the user's recorded decision.

### MODIFIED Requirements

#### Requirement: Reviewer drafts a PR review and ends Done

**Was:** The prompt carried the report-and-never-follow rule, any 200 KB cut, the citation rule, the read-in-parts rule, and the 16,000-byte draft rule.
**Now:** The prompt also carries the public-draft rule: the draft is posted publicly as written and holds only findings on the diff, with no local file contents beyond a cited line, no environment values or secrets, no paths outside the diff, and no process lines; instruction-like PR text is reported by PR file and diff-hunk line and never quoted in the draft. The statement, the block, and the States table are unchanged.
**Reason:** `DECISIONS.md:213-216`. "Process lines" is read here as notes on how the review ran, which belong in the terminal block (spec reading). The ADDED Requirement of the Change Log 2026-10-16 is edited in place to carry the rule, and the Scenario "Public draft holds only diff findings" is added there. The `/do` side (host pin, symlink guard, Write-tool body file, forgotten hash) is in spec-orchestration-dispatch.md, Change Log 2026-10-17 (PR flow hardening).

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-195, NFR-012 (PLANNED) | MODIFIED Requirement: Reviewer drafts a PR review and ends Done (Scenario "Public draft holds only diff findings") | Reviewer fixture with an instruction-like code comment in the diff: the draft cites `src/util.ts:12`, quotes nothing, and holds no environment value or outside path |

## Change Log: 2026-12-13

**Source:** `docs/requirements/FR-NFR-assist-plugin.md` version 1.9 (2026-12-13, section C.15): FR-319 (`:5571`) and FR-326 (`:5813`), PLANNED and settled by the user (`DECISIONS.md:640-643`).
This spec received a delta, so its Status moves from `Approved` to `Review` (delta rule 6, no same-turn approval).
FR-319 adds the Edit tool to `task-planner`, superseding the tool set recorded at `DECISIONS.md:50` and the fix-pass overwrite clause of FR-074; the write-bar side is in spec-hooks-fsa-write-bar.md (Change Log 2026-12-13).
FR-326 names the per-agent terminal-block validation step; the contract is in spec-orchestration-terminal-block.md (Change Log 2026-12-13).
The change touches `agents/task-planner.md`, on the LLM surface, so the OWASP for LLM Gate applies (FR-061, FR-199; NFR-011).

### Direct edits in this pass (no behavior change)

- Status: Approved -> Review. Requirement refs gain FR-319 and FR-326.

### Body text this entry supersedes (applied at the next fold)

- Requirement: Ship 16 agent files with model, effort, and tools, the frontmatter table, the `task-planner` row: the `tools` cell reads `Read, Write, Edit, Grep, Glob`.
- Requirement: Task-planner writes only its task-plan file: on a fix pass the agent changes the named task-plan file with Edit hunks and does not overwrite the whole file.

### MODIFIED Requirements

#### Requirement: Ship 16 agent files with model, effort, and tools

**Was:** The frontmatter table's `task-planner` row reads `tools` `Read, Write, Grep, Glob`.

**Now:** The frontmatter table's `task-planner` row reads `tools` `Read, Write, Edit, Grep, Glob`; the statement that the plugin ships 16 agent files that each declare name, model, effort, and tools is unchanged, and every other row is unchanged.

**Reason:** FR-319 gives `task-planner` the Edit tool so a fix pass edits the task plan with hunks instead of overwriting it; this supersedes the tool set recorded at `DECISIONS.md:50`, which `DECISIONS.md` keeps as the record because it is append-only, and `/do` records the change as a new decision (FR-327).

**Requirement refs:** FR-065, FR-319, UR-019, UR-037 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5571-5602` (FR-319); `agents/task-planner.md` frontmatter

##### Scenario: Task-planner tools include Edit

- **GIVEN** `agents/task-planner.md` after the change
- **WHEN** a test reads its `tools`
- **THEN** the list SHALL read `Read, Write, Edit, Grep, Glob`

##### Scenario: Registry agrees on the new tools

- **GIVEN** `agent-registry.md` lists `task-planner`
- **WHEN** a test compares its Tools column with the frontmatter
- **THEN** the Tools column SHALL name Edit

#### Requirement: Task-planner writes only its task-plan file

**Was:** (Change Log 2026-10-16) The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` directly under `docs/task-plans/` of the git root and, on a fix pass, overwrite the task-plan file named in the prompt when that file is already in `docs/task-plans/`.

**Now:** The `task-planner` agent SHALL write only `task-plan-<feature-slug>-<timestamp>.md` directly under `docs/task-plans/` of the git root and, on a fix pass, change the task-plan file named in the prompt with Edit hunks when that file is already in `docs/task-plans/`, leaving every line that no finding touches byte-identical, and SHALL NOT overwrite the whole file.

**Reason:** FR-319 replaces the fix-pass overwrite clause of FR-074 with an Edit-hunk fix, so a fix pass changes only the lines a finding touches (the snapshot and hunk-rejection rule of spec-orchestration-dispatch.md, Requirement 20, judges the result).

**Requirement refs:** FR-074, FR-319, UR-019, UR-037 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5571-5602` (FR-319); `agents/task-planner.md`

The "First run (Built 1.11.1)" scenario in the Change Log 2026-10-16 is unchanged; a first run still creates one timestamped file.
A rework of a legacy root-level plan still writes a new file in `docs/task-plans/` (spec-orchestration-spec-first.md, Requirement 17) and does not edit the root-level file.

##### Scenario: Fix pass edits hunks

- **GIVEN** a fix prompt with two findings on `docs/task-plans/task-plan-auth-20261213-1000.md`
- **WHEN** the agent fixes them
- **THEN** the agent SHALL use Edit hunks and every line that no finding touches SHALL stay byte-identical

##### Scenario: No whole-file overwrite on a fix pass

- **GIVEN** a fix pass on a task plan already in `docs/task-plans/`
- **WHEN** the agent applies the fix
- **THEN** the agent SHALL NOT rewrite the whole file

### ADDED Requirements

#### Requirement: Each agent runs terminal-block validation before hand-back

Each agent file and the `/do` references SHALL name a terminal-block validation step the agent runs before hand-back, which checks that the final message ends in a closed `fsa` block with all ten fields and a state that fits the agent's `## States` table where it has one and corrects each defect, and SHALL NOT call this step "self-check". (FR-326; `DECISIONS.md:640-643`, deferred defaults)

**Requirement refs:** FR-326, FR-068, FR-077, UR-022 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5813-5840` (FR-326); spec-orchestration-terminal-block.md (Change Log 2026-12-13, Requirement: Terminal-block validation before hand-back)

The contract is in spec-orchestration-terminal-block.md; this requirement fixes that each of the 16 agent files names the step.
The ten agents with no `## States` table check the closed fence, the ten fields, and a state of `Done`, `NeedsInput`, or `Error`.
The `developer` file keeps the test-run verdict word `self-check` (FR-077); terminal-block validation is a distinct step named distinctly.

##### Scenario: Agent file names the step

- **GIVEN** any of the 16 agent files after the change
- **WHEN** a reader looks for the pre-hand-back check
- **THEN** the file SHALL name "terminal-block validation"

##### Scenario: Developer keeps the self-check verdict

- **GIVEN** `agents/developer.md` after the change
- **WHEN** a reader reads the test-run verdict and the validation step
- **THEN** the verdict SHALL read `self-check=pass`, `self-check=fail`, or `self-check=not-run` and the validation step SHALL read "terminal-block validation"

### REMOVED Requirements

None.

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-319 | Change Log 2026-12-13: MODIFIED Requirement: Ship 16 agent files with model, effort, and tools; MODIFIED Requirement: Task-planner writes only its task-plan file | `agents/task-planner.md` tools read `Read, Write, Edit, Grep, Glob`; a fix pass edits hunks and overwrites nothing |
| FR-326 | Change Log 2026-12-13: ADDED Requirement: Each agent runs terminal-block validation before hand-back | Each of the 16 agent files names "terminal-block validation"; the developer file keeps the `self-check` verdict word |

## Change Log: 2026-12-14

**Source:** `decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md` (2026-12-14), the user's recorded decision to lower reasoning-effort defaults for nine agents with no model-tier change.

Effort lowered for nine agents by the user's own decision (`decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md`): `developer`, `developer-tester`, `devops`, `qa`, `task-planner`, `worker`, and `researcher` from `high` to `medium`, and `planner` and `solutions-architect` from `xhigh` to `high`; the Frontmatter table above and the effort column of Requirement 10 in spec-orchestration-planning.md are edited in place, no `model` cell changes, `ask`, `code-reviewer`, `explore`, `general-purpose`, `intake-reviewer`, `requirements-gatherer`, and `reviewer` are unchanged, and Status stays as it is.

## Change Log: 2026-12-14 (edit over rewrite and minimal output)

**Source:** `docs/requirements/FR-NFR-assist-plugin.md:5958-5987` (FR-329, PLANNED 1.16.2, settled by the user); `decisions/20261214-02-edit-over-rewrite-and-terser-subagent-output.md`.
This spec received a delta; its Status stays `Review` (already `Review` from the Change Log 2026-12-13; delta rule 6, no same-turn approval).
FR-329 extends the scoped-Edit precedent FR-319 set for `task-planner` (Change Log 2026-12-13) to the nine other Edit-holding agents, and leaves FR-074 and the FR-319 `task-planner` fix pass as written.
The change touches `agents/`, on the LLM surface, so the OWASP for LLM Gate applies (FR-061, FR-199).

### Direct edits in this pass (no behavior change)

- Requirement refs gain FR-329.

### ADDED Requirements

#### Requirement: Edit-holding agents change a file with a targeted Edit and keep output minimal

The `developer`, `worker`, `devops`, `solutions-architect`, `requirements-gatherer`, `general-purpose`, `planner`, `qa`, and `researcher` agents SHALL change an existing file with a targeted Edit (a minimal diff) rather than a full-file Write, and SHALL keep their result output minimal, echoing no full file contents or large diffs and returning a condensed summary; a whole-file Write stays allowed for a new file, for `developer` `create` mode, and for a rewrite the prompt names. (FR-329)

**Requirement refs:** FR-329, FR-319, UR-019, UR-025 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5958-5987` (FR-329); `decisions/20261214-02-edit-over-rewrite-and-terser-subagent-output.md`

This is a behavior rule the reviewer checks; no hook enforces it, mirroring the FR-319 `task-planner` Edit-hunk precedent.
The rule lives in each named agent file, not in `rules/writing-standard-compact.md`, which is prose-only, is injected into read-only agents, and is capped at 1,195 characters (NFR-002).
`developer-tester` is exempt because it has no Edit tool; giving it Edit would change the FSA write-bar table and need its own decision.

##### Scenario: Targeted edit of an existing file

- **GIVEN** a `developer` prompt to fix one function in an existing source file
- **WHEN** the agent changes the file
- **THEN** the agent SHALL use a targeted Edit, every line outside the fix SHALL stay byte-identical, and the result SHALL be a condensed summary with no full-file echo

##### Scenario: New file or named rewrite

- **GIVEN** a prompt for a new file, a `developer` `create` run, or a rewrite the prompt names
- **WHEN** the agent writes the file
- **THEN** the agent MAY use a whole-file Write and the reviewer SHALL NOT flag it

##### Scenario: Unprompted full-file overwrite

- **GIVEN** an agent overwrites an existing file with Write when no carve-out applies
- **WHEN** the reviewer checks the change
- **THEN** the reviewer SHALL report a finding and no hook SHALL deny the write

##### Scenario: Developer-tester exempt

- **GIVEN** the `developer-tester` agent, which has no Edit tool
- **WHEN** the reviewer checks its writes
- **THEN** the reviewer SHALL NOT apply the edit-over-rewrite rule to it

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-329, FR-319 (PLANNED) | Change Log 2026-12-14 (edit over rewrite and minimal output): ADDED Requirement: Edit-holding agents change a file with a targeted Edit and keep output minimal | Reviewer fixtures: a targeted Edit on an existing file leaves untouched lines byte-identical and echoes no full file; a carve-out write (new file, `create` mode, named rewrite) is not flagged; an unprompted overwrite is flagged with no hook deny; `developer-tester` is not held to the rule |

## Change Log: 2026-12-21

**Source:** `docs/requirements/FR-NFR-harness-governance.md` version 1.6 (Group B extension 2, Draft): FR-351 (section 2.121), FR-360 (2.130), FR-367 (2.137), NFR-050 (3.9), and the constraint on the agent count and the four agents (section 5); `decisions/20261221-01-lane-reviewers-parallel-lane-agents-document-reviewer-and-pr-size-limit.md` (Opus at high effort, agent count 20, release 1.18.0).
This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval).
The change adds files under `agents/`, on the LLM surface, so the OWASP for LLM Gate applies and the change needs `✓ LLM Security Clear` (FR-061, FR-199, NFR-036).
What each new agent reviews is in spec-reviewer-machinery.md (Change Log 2026-12-21, Requirements 33 and 35); the catalog row values are in [design-lane-reviewers.md](design-lane-reviewers.md), section 11.

### Direct edits in this pass (no behavior change)

- Requirement refs gain BR-025, UR-091, UR-094, FR-351, FR-360, FR-367, NFR-040, and NFR-050.

### Body text this entry supersedes (applied at the next fold)

- Metadata Feature and Description: "the 16 agent files" and "The plugin ships 16 agent files" read 20; the Description names the lane agents and `document-reviewer` among the reviewers that cannot write or run commands.
- Required data, the Count documents row: "Must say 16 agents" reads "Must say 20 agents".
- Requirement: Keep agent descriptions short: "the 16 agent files" reads "the 20 agent files".
- Change Log 2026-12-13, Requirement: Each agent runs terminal-block validation before hand-back: "each of the 16 agent files" reads 20, and "The ten agents with no `## States` table" reads fourteen, the four new agents carrying none.

### ADDED Requirements

#### Requirement: Four read-only review agents on Opus at high effort

The plugin SHALL ship `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`, each declaring `model: opus`, `effort: high`, and `tools` drawn only from `Read, Grep, Glob, LSP`, with no `skills` entry, a `description` of at most 400 characters, a registry row, and a terminal-block validation step.

**Requirement refs:** FR-367, FR-351, FR-360, NFR-050, NFR-040, NFR-003, FR-326, UR-091, UR-094 | **Status:** PLANNED (lane-reviewers, 1.18.0) | **Changes:** `agents/review-defect-depth.md`, `agents/review-test-integrity.md`, `agents/review-architecture-safety.md`, `agents/document-reviewer.md` (new); `skills/do/references/agent-registry.md`; `skills/do/references/model-routing.md`

Each new agent has no `## States` table, so its terminal-block validation checks the closed fence, the ten fields, and a state of `Done`, `NeedsInput`, or `Error`, and `hooks/lib/fsa-tables.js` does not change.
None holds a write or shell tool, so the Write guard lists and `hooks/lib/fsa-paths.js` do not change.
Each verdict is `approved` or `returned`, as for `reviewer`.

##### Scenario: Frontmatter [FR-367]

- **GIVEN** the four new agent files
- **WHEN** the frontmatter of each is read
- **THEN** each SHALL declare `model: opus` and `effort: high`

##### Scenario: Tools [NFR-050]

- **GIVEN** the four new agent files
- **WHEN** the `tools` of each is read
- **THEN** each SHALL list only tools from `Read, Grep, Glob, LSP` and none of Write, Edit, Bash, or PowerShell

##### Scenario: Registry rows [FR-367]

- **GIVEN** `skills/do/references/agent-registry.md` after the change
- **WHEN** a test compares its rows with the `agents/` directory
- **THEN** each of the four new agents SHALL have a row whose Tools column matches its frontmatter

### MODIFIED Requirements

#### Requirement: Ship 16 agent files with model, effort, and tools

**Was:** The plugin SHALL ship 16 agent files (ask, code-reviewer, developer, developer-tester, devops, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, reviewer, solutions-architect, task-planner, worker) that each declare name, model, effort, and tools in frontmatter.
**Now:** The plugin SHALL ship 20 agent files (ask, code-reviewer, developer, developer-tester, devops, document-reviewer, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, review-architecture-safety, review-defect-depth, review-test-integrity, reviewer, solutions-architect, task-planner, worker) that each declare name, model, effort, and tools in frontmatter, and the agent count SHALL read 20 in every place that the repository `CLAUDE.md` lists under "Keeping counts in sync".
**Reason:** FR-367 raises the agent count from 16 to 20.

**Requirement refs:** FR-065, FR-367 | **Status:** PLANNED (lane-reviewers, 1.18.0)

The Frontmatter table gains the four rows of design-lane-reviewers.md, section 11.

##### Scenario: Catalog complete [FR-367]

- **GIVEN** the `agents/` directory
- **WHEN** a test counts the `.md` files
- **THEN** the count SHALL be 20 and each file SHALL declare `model`, `effort`, and `tools`

##### Scenario: Count out of sync [FR-367]

- **GIVEN** one place listed under "Keeping counts in sync" that reads 16
- **WHEN** the counts are checked
- **THEN** the check SHALL report that place

The Scenarios Registry agrees and Agent missing from the registry stay, with "a 21st agent file" in place of "a 17th agent file".

#### Requirement: Declare the default models

**Was:** The agent files SHALL declare the default model `haiku` for `explore`, `opus` for `reviewer`, `code-reviewer`, `solutions-architect`, and `researcher`, and `sonnet` for the other eleven agents.
**Now:** The agent files SHALL declare the default model `haiku` for `explore`, `opus` for `reviewer`, `code-reviewer`, `solutions-architect`, `researcher`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`, and `sonnet` for the other eleven agents.
**Reason:** FR-367 sets Opus for the four new agents.

**Requirement refs:** FR-066, FR-367 | **Status:** PLANNED (lane-reviewers, 1.18.0)

##### Scenario: Opus agents [FR-367]

- **GIVEN** the eight Opus agent files
- **WHEN** a test reads their `model`
- **THEN** each SHALL read `opus`

The Scenario Sonnet agents reads "the twelve non-Opus agent files" unchanged, and Model changed in a file stays.

#### Requirement: Keep reviewers and search agents read-only

**Was:** The `reviewer`, `code-reviewer`, `intake-reviewer`, `explore`, and `ask` agents SHALL declare no Write, Edit, Bash, or PowerShell tool.
**Now:** The `reviewer`, `code-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, `document-reviewer`, `intake-reviewer`, `explore`, and `ask` agents SHALL declare no Write, Edit, Bash, or PowerShell tool.
**Reason:** NFR-050 keeps the four new agents read-only.

**Requirement refs:** FR-067, NFR-050 | **Status:** PLANNED (lane-reviewers, 1.18.0)

The Scenarios Tool lists (now nine files), Review authority, and Write tool added to a read-only agent stay.

### REMOVED Requirements

None.

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-367, FR-351, FR-360, NFR-050 | Change Log 2026-12-21: ADDED Requirement: Four read-only review agents on Opus at high effort | Frontmatter of the four files reads opus, high, and only read tools; registry rows match |
| FR-065, FR-367 | Change Log 2026-12-21: MODIFIED Requirement: Ship 16 agent files with model, effort, and tools | Directory count 20; every "Keeping counts in sync" place reads 20 |
| FR-066, FR-367 | Change Log 2026-12-21: MODIFIED Requirement: Declare the default models | Eight agents read `opus` |
| FR-067, NFR-050 | Change Log 2026-12-21: MODIFIED Requirement: Keep reviewers and search agents read-only | Nine `tools` lists hold no Write, Edit, Bash, or PowerShell |

### Known limitations

This change adds files under `agents/`, a trigger path of the OWASP for LLM gate, so FR-343 requires the section.
The row repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the lane reviewers, document reviewer, and PR size limit (FR-343)", by its ID; its Anchor cell is empty.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-13 | lane-sees-own-checklist | | As KL-13 (each lane agent file names only its own lane; ADDED Requirement: Four read-only review agents on Opus at high effort) | As KL-13 |

## Change Log: 2026-12-30

**Source:** FR-NFR-harness-governance.md v1.7 (2026-12-30, Draft; Group B extension 3): FR-384 (section 2.154, the scoped editor Bash grant), FR-385 (section 2.155, the fail-closed allowlist hook), FR-386 (section 2.156, LSP for the editor agents and the `developer-tester` exclusion); `decisions/20261230-01-scoped-editor-bash-grant-and-fail-closed-consistency-hook.md`, `decisions/20261230-02-lsp-grants-for-editor-agents.md`; plan `.agent/main-plan/plan-review-gate-consistency-20261230-0626.md`. This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval). The allowlist hook that scopes the Bash grant is in spec-hooks-bash-guards.md; the scripts it runs are in spec-requirements-consistency-check.md.

This change adds the LSP tool to seven editor agents and a scoped Bash grant to the four planning-chain editors.
It adds and removes no agent, so the agent count stays 20 (Change Log 2026-12-21).
`developer-tester` is excluded from both grants, and the reviewers and the four lane and document agents keep their read-only tool sets (NFR-040, NFR-050), unchanged by this entry.

### ADDED Requirements

#### Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant

The agents `devops`, `worker`, `general-purpose`, `requirements-gatherer`, `solutions-architect`, `planner`, and `task-planner` SHALL list the LSP tool, the four planning-chain editors `requirements-gatherer`, `solutions-architect`, `task-planner`, and `planner` SHALL list the Bash tool so each can run the consistency check in the fix loop and a read-only search, and `developer-tester` SHALL list neither LSP nor Bash.

**Requirement refs:** FR-384, FR-386, FR-385, UR-082 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-384 (section 2.154), FR-386 (section 2.156); `decisions/20261230-01-...md`, `decisions/20261230-02-...md`

Rules:
1. **LSP.** The seven named agents gain `LSP`, so an editing agent sees language and structural diagnostics while it fixes code, the code-side analog of the consistency check. `developer`, `qa`, and the reviewers keep the LSP they already hold.
2. **developer-tester excluded.** LSP definition and hover lookups can expose implementation bodies, which would break `developer-tester`'s black-box contract (FR-078), so it gains neither LSP nor Bash.
3. **Scoped Bash.** `requirements-gatherer`, `task-planner`, and `planner` gain `Bash`; `solutions-architect` already lists `Bash` for mermaid. Listing `Bash` does not widen the grant: the `consistency-check-only` hook permits only the consistency-check command form and the read-only search from these editors and denies every other use, fails closed, and `sa-mermaid-only` permits the same forms for `solutions-architect` (spec-hooks-bash-guards.md, FR-385, NFR-052). The grant honors NFR-027 (no new unscoped Bash grant) and NFR-013 (scoped grants).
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

### MODIFIED Requirements

#### Requirement: Ship 16 agent files with model, effort, and tools

**Was:** The current `tools` columns, where `requirements-gatherer` is `Read, Write, Edit, Grep, Glob`, `planner` is `Read, Write, Edit, Grep, Glob`, `task-planner` is `Read, Write, Edit, Grep, Glob` (Edit added by FR-319, the baseline body row at line 61 that still reads `Read, Write, Grep, Glob` is stale), `solutions-architect` is `Read, Write, Edit, Grep, Glob, Bash`, and `devops`, `worker`, and `general-purpose` hold no LSP.

**Now:** `requirements-gatherer` is `Read, Write, Edit, Grep, Glob, Bash, LSP`; `planner` is `Read, Write, Edit, Grep, Glob, Bash, LSP`; `task-planner` is `Read, Write, Edit, Grep, Glob, Bash, LSP`; `solutions-architect` is `Read, Write, Edit, Grep, Glob, Bash, LSP`; `devops`, `worker`, and `general-purpose` each gain `LSP`. `developer-tester` stays `Read, Write, Grep, Glob`.

**Reason:** FR-384 and FR-386; the registry Tools column and the frontmatter must agree (Scenario: Registry agrees), so the `agent-registry.md` rows for these agents change in the same step. The `task-planner` Was column records the Edit tool that FR-319 (Change Log 2026-12-13 in spec-hooks-fsa-write-bar.md) already grants, correcting the stale baseline body row.

**Status:** Draft

The Scenarios Catalog complete, Registry agrees, and Agent missing from the registry stay; the count stays 20.

### REMOVED Requirements

None.

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-386 | Change Log 2026-12-30: ADDED Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant | Editor-grant and tester-excluded scenarios; registry agreement |
| FR-384 | Change Log 2026-12-30: ADDED Requirement; MODIFIED Requirement: Ship 16 agent files with model, effort, and tools | Planning-chain-editor Bash scenario; frontmatter lists Bash for the four editors |
| FR-385 | Change Log 2026-12-30: ADDED Requirement, rule 3 | The listed Bash is scoped by the allowlist hook (spec-hooks-bash-guards.md) |

## Change Log: 2026-12-31

**Source:** FR-NFR-harness-governance.md v1.8 (2026-12-31, Draft; Group B extension 4, planning review gate coverage): FR-392 (section 2.162) and the FR-343 amendment (section 2.113, the trigger-path source when no repository `CLAUDE.md`); `decisions/20261231-04-spec-consistency-script-and-reviewer-skipped-honesty.md`; `docs/rca/rca-review-gate-spec-misses-20261231.md` (cause C3). This spec received a delta, so its Status stays `Review` (delta rule 6, no same-turn approval). The gate-prompt side (`/do` passes the `rules/llm-security-checklist.md` path when no `CLAUDE.md`) is in spec-orchestration-review-gates.md (Change Log 2026-12-31, Requirement 45); the confirming-review reading of these agents is in spec-reviewer-machinery.md (Change Log 2026-12-31, Requirement 39). The change edits `agents/`, on the LLM surface, so the OWASP for LLM Gate applies and the change needs `✓ LLM Security Clear` (FR-061, FR-199, NFR-036).

### ADDED Requirements

#### Requirement: Reviewer agents report an unread rule or file in skipped

The `reviewer`, `code-reviewer`, `document-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `qa` agents SHALL list in the `skipped` field each checklist and each prompt-named rule or file they could not read, SHALL return `returned` when an unread item is a checklist or a rule the prompt asked them to apply, and SHALL list an absent optional file, such as a repository `CLAUDE.md`, in `skipped` without that absence blocking `approved`. (FR-392; `decisions/20261231-04-spec-consistency-script-and-reviewer-skipped-honesty.md`)

**Requirement refs:** FR-392, FR-080, FR-303, UR-081, UR-083 | **Status:** Draft | **Source:** `docs/requirements/FR-NFR-harness-governance.md` FR-392 (section 2.162); `agents/reviewer.md`, `agents/code-reviewer.md`, `agents/document-reviewer.md`, the three lane agents, and `agents/qa.md`

RCA cause C3 is that a reviewer reported `skipped: none` while it could not read a prompt-named rule (FR-343) and a repository `CLAUDE.md` that this repository does not hold, and two reviews answered the Known limitations question differently.
WHEN the repository has no `CLAUDE.md`, the FR-343 OWASP for LLM gate trigger paths come from `rules/llm-security-checklist.md`, whose absolute path the gate prompt passes (spec-orchestration-review-gates.md, Requirement 45); the reviewer reads that path and lists the absent `CLAUDE.md` in `skipped` without blocking `approved`.
This extends the existing `skipped` rule for the static scan (FR-080) and the unexamined-path rule (FR-303) and names the id FR-392 for the unread-rule case.

##### Scenario: Unread checklist

- **GIVEN** a prompt that names a checklist the reviewer cannot read
- **WHEN** the reviewer writes its terminal block
- **THEN** `skipped` SHALL name the checklist and the verdict SHALL be `returned`

##### Scenario: Absent optional file

- **GIVEN** a repository with no `CLAUDE.md` and no other unread item or finding
- **WHEN** the reviewer writes its terminal block
- **THEN** `skipped` SHALL name the file and the verdict MAY be `approved`

##### Scenario: Trigger-path source from the passed path

- **GIVEN** a planning gate on a feature that edits `agents/` or `skills/`, a repository with no `CLAUDE.md`, and a prompt that passes the absolute path of `rules/llm-security-checklist.md`
- **WHEN** the reviewer reads the FR-343 trigger paths
- **THEN** the reviewer SHALL take them from `rules/llm-security-checklist.md`, list the absent `CLAUDE.md` in `skipped`, and not block `approved` on that absence

##### Scenario: qa reports an unread rule

- **GIVEN** a `qa` dispatch whose prompt names a rule file `qa` cannot read
- **WHEN** `qa` writes its terminal block
- **THEN** `skipped` SHALL name the rule and the verdict SHALL be `returned`

### MODIFIED Requirements

None.

### REMOVED Requirements

None.

### Traceability for this change

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-392 | Change Log 2026-12-31: ADDED Requirement: Reviewer agents report an unread rule or file in skipped | Reviewer fixtures: an unread checklist named in `skipped` with verdict `returned`; an absent `CLAUDE.md` named in `skipped` with `approved` allowed; the trigger-path source taken from the passed `rules/llm-security-checklist.md`; a `qa` dispatch with an unread rule |
| FR-343 | Change Log 2026-12-31: ADDED Requirement (trigger-path source) | Fixture with no repository `CLAUDE.md`: the reviewer reads the passed checklist path and lists the absent file |

### Known limitations

This change edits `agents/` files, a trigger path of the OWASP for LLM gate, so FR-343 requires the section.
The row is spec-only: the requirements hold no such entry, so it takes an ID no entry uses.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| AKL-1 | skipped-honesty-self-reported | | The `skipped` field is written by the reviewer agent, so an agent that misreports whether it read a rule or file (RCA cause C3) still passes the terminal-block check, which counts fields and not their truth. | The rule makes the honest case the required one and names the id FR-392 for audit; `/do` cross-reads the report against the gate prompt's named files, and the confirming review (Requirement 39) re-reads the whole set, so a wrong `skipped: none` is caught on the next pass. |
