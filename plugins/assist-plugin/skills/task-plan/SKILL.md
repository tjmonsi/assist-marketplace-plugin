---
name: task-plan
description: >-
  Validates specifications have acceptance criteria, then outputs ordered coding
  steps with file names, requirement IDs, and code skill references for the
  developer to implement.
effort: medium
allowed-tools:
  - Read
  - Grep
  - Glob
  - Edit(./docs/task-plans/task-plan-*.md)
argument-hint: "<spec-file-or-prompt> [target-language]"
---

# Task Plan

Plan the implementation of a feature by validating its specification and producing an ordered list of coding steps. Each step names the files to create/modify, the requirements it satisfies, and which `code` skill references apply.

## Routing

Parse input: target spec file path, optional target language (detected from codebase if omitted).
A rework (a fix pass) also gives an existing task-plan file path.
WritePlan then changes that file with Edit hunks when it is already in `docs/task-plans/`, and writes a new timestamped file there when it is a legacy root-level plan.
Read a spec that holds a `## Change Log` heading by the merge rules in [delta-format.md](../spec-from-requirements/references/delta-format.md), and write nothing to it.
A task-plan delta is a rework that the changed identifiers the prompt names drive; see [Delta form](#delta-form).

`/do` runs this skill through the [task-planner](../../agents/task-planner.md) agent, which has Bash for the consistency check and a read-only search only, has no PowerShell tool, and can write or edit only a `task-plan-*.md` file directly under `docs/task-plans/` of the git root.

Write scope: the skill pre-approves edits only to `./docs/task-plans/task-plan-*.md` in the working directory; a write to any other path asks the user first. A session started in a subdirectory of the repository writes to the repository's `docs/task-plans/`, so Claude Code asks the user first; that prompt is intended.

## Delta form

A task-plan delta changes an existing plan to follow a spec delta, and it is the reduced-chain counterpart of the `delta` mode of [spec-from-requirements](../spec-from-requirements/references/delta-format.md).
It applies when the prompt names an existing task-plan file in `docs/task-plans/`, a spec, and the changed identifiers of that spec: those added, changed, and removed.
An identifier is a requirement (`Requirement N`, or its heading title) or a scenario (`<requirement identifier> :: <scenario name>`).

1. Run the States table below as usual, with the Intake and CheckPlan requirement list limited to the Requirements the added and changed identifiers name. A scenario identifier, a removed one included, puts its requirement on the list while the spec still holds that requirement.
2. Check those requirement blocks at body level (`### Requirement:` and `#### Scenario:`).
3. Edit only the steps the changed identifiers touch: change a step a changed Requirement touches, add a step an added Requirement needs, update a step that covers a removed scenario so it stops covering it, and update a step that cites a removed Requirement so it no longer cites it.
4. Leave every other step byte-identical, and write no second file: the named plan is the only path the delta changes.
5. Apply each change as an Edit hunk; the write bar denies an Edit outside `docs/task-plans/task-plan-*.md`, which ends in `Error(policy-rejection)`.

New and touched plan text follows the layout rule under [Plan layout and history](#plan-layout-and-history).

## Plan layout and history

Write new and touched task-plan text one sentence or one table row per line, and leave untouched lines as they are.
Do not rewrite an existing plan to meet this layout.
The rule lives in [rules/writing-standard.md](../../rules/writing-standard.md) only.

A new task plan carries no Revision history table.
The plan's own step structure is not a Revision history table and stays where it is.
The task-planner agent can write only `task-plan-*.md` directly under `docs/task-plans/`, so it leaves an existing Revision history table in place and says so in the prose above the terminal block.

## Design reference

When the capability a step implements has `specs/design-<capability>.md`, the step links that file in its **Code references** or **Notes** field.
The step restates none of the algorithm; the design reference holds it.
A capability with no design reference gets no link.

## States

`task-plan` is a finite-state automaton (rules T1 to T9 in [fsa-template.md](../do/references/fsa-template.md)). Follow the states in this order and do not skip one. Every `model` state ends with one line `Outcome: <value>`, and that value picks the next state. The Workflow steps below are the states, in order. Its output is the input of the `developer` agent (see [developer States](../../agents/developer.md#states)); the `task-planner` agent runs this table (see [task-planner](../../agents/task-planner.md#states)).

| State | Kind | Does | Outcome -> next state |
|---|---|---|---|
| Intake | check | Spec path present and readable; it holds at least one `### Requirement:`; every one has a `#### Scenario:`. Record the list of requirement IDs. This is the validation gate | `ok` -> ClassifyContext; `no-spec` -> NeedsInput; `scenario-missing` or `no-requirements` -> Error(precondition-failed) |
| ClassifyContext | check | Detect the target language from the argument, codebase files, the spec's tech-context field, or the prompt | `detected` -> ExtractRequirements; `undetected` -> NeedsInput |
| ExtractRequirements | check | List each `SPEC-NNN` ID, each linked `FR-NNN` or `NFR-NNN`, and each Scenario title | `listed` -> PlanSteps |
| PlanSteps | model | Write the ordered coding steps: files, `Satisfies` IDs, `code` skill references | `planned` -> CheckPlan |
| CheckPlan | check | Every Intake requirement appears in some step's `Satisfies`. Every cited ID exists in the spec or its requirement documents (Grep). Every cited code reference exists in the `code` skill (Glob). Every file path a step modifies exists. In a session with no Grep or Glob tool, check with the read-only search (`grep` or `find` on paths inside the project) and Read a code reference that lies outside the project | `complete` -> WritePlan; `gaps` with rounds < 2 -> PlanSteps; `gaps` with rounds = 2 -> Error(budget-exhausted) |
| WritePlan | model | Write the plan file from the template to `docs/task-plans/` under the git root, creating the folder when missing. A rework changes the file whose path the prompt gives with Edit hunks when it is already in `docs/task-plans/`; a first run, or a rework of a legacy root-level plan, creates a new timestamped file | `written` -> Done; `denied` (the write bar refused the path) -> Error(policy-rejection) |
| Done, NeedsInput, Error | terminal | End with the terminal block below | none |

`rounds` counts PlanSteps passes after a CheckPlan `gaps`. `NeedsInput` carries numbered questions and `resume_at` (`Intake` for `no-spec`, `ClassifyContext` for `undetected`).

### Terminal block

When `task-plan` runs inside the `task-planner` agent, the final message ends with this block ([fsa-template.md](../do/references/fsa-template.md#terminal-block)). `verdict` is `steps=N`, the number of coding steps in the plan. `artifact` is the plan file path. When a `developer` run applies only task-plan's validation as its own Intake, the block is the developer's.

```fsa
fsa: task-planner/1
state: Done
trace: Intake > ClassifyContext > ExtractRequirements > PlanSteps > CheckPlan > WritePlan > Done
artifact: docs/task-plans/task-plan-user-api-20261012-101500.md
verdict: steps=6
skipped: none
out_of_scope: none
error_class: none
questions: none
resume_at: none
```

## Workflow

### 1. Validate Specification (state: Intake)

Read the target spec file and check every `### Requirement:` block for at least one `#### Scenario:` subsection. If any requirement lacks scenarios (acceptance criteria), halt and report:

```
Specification incomplete: [Requirement block] has no scenarios.
Complete the acceptance criteria before planning.
File: [path]
Line: [N]
```

Put this report in the prose above the terminal block, then end in `Error(precondition-failed)`. Do not proceed to planning.

Reference: [references/validation-rules.md](references/validation-rules.md)

### 2. Classify Technology Context (state: ClassifyContext)

Detect the target language from:
1. Explicit argument (if provided)
2. Codebase files (`.py`, `.ts`, `.go`, `.rs`, `.kt`, `.cpp`, etc.)
3. Spec's tech-context field (if present)
4. Prompt context

| Language | Signal |
|---|---|
| Python | `.py`, `pyproject.toml`, `uv.lock` |
| TypeScript | `.ts`, `tsconfig.json`, `.tsx` |
| JavaScript | `.js`, `package.json` (no TS) |
| Go | `.go`, `go.mod` |
| Rust | `.rs`, `Cargo.toml` |
| Kotlin | `.kt`, `build.gradle.kts` |
| C++ | `.cpp`, `.cc`, `CMakeLists.txt` |

### 3. Extract Requirements and Acceptance Criteria (state: ExtractRequirements)

From the spec, list:
- Each `SPEC-NNN` ID
- Each requirement's `FR-NNN`/`NFR-NNN` refs (if linked)
- Each `#### Scenario:` block's title

### 4. Plan Coding Steps (states: PlanSteps, CheckPlan)

For each requirement, generate one or more steps. Each step:
- Names the file(s) to create or modify (relative paths, as they exist in the codebase)
- Cites the requirement IDs the step satisfies: `[SPEC-NNN]` or `[FR-NNN -> UC-NNN -> AC-N]` (full chain when applicable)
- Lists which `code` skill references apply: language, framework (if any), activity (if any), or pattern names
- Links `specs/design-<capability>.md` when the capability has a design reference, and restates none of its algorithm

Example:
```markdown
### Step 1: User API endpoint
- **Files:** `src/api/users.ts`
- **Satisfies:** [SPEC-003 -> FR-045 -> UC-012 -> AC-1]
- **Code references:** `languages/typescript.md`, `frameworks/fastify.md`, `patterns/typescript/rest-crud.md`
- **Notes:** Implement GET /users/:id with validation per the spec.
```

Order steps so:
- Core domain models and types are defined first
- API/interface definitions precede implementations
- Database setup precedes service code
- Services precede handlers/controllers
- Tests follow implementations (or align with them per TDD approach noted in the spec). A test step names `developer-tester` as its owner and lists test paths only; the `developer` never writes test paths

### 5. Output (state: WritePlan)

Write `task-plan-[feature-slug]-[timestamp].md` to `docs/task-plans/` under the git root of the session's working directory, using the template at [references/task-plan-template.md](references/task-plan-template.md). Create the folder when it is missing. A worktree uses its own root. Outside a git repository, the working directory is the root. This holds on a first run and on a rework.

When the prompt gives the path of an existing task-plan file to rework, change that file with Edit hunks and keep its name, only when it is already in `docs/task-plans/`.
Each hunk replaces the text a finding or a spec delta requires, and every line no hunk covers stays byte-identical.
Do not rewrite the whole file with Write for a rework.
For a legacy root-level plan, write a new timestamped file in `docs/task-plans/` and leave the root-level file unchanged.

In the task-planner agent, Bash is for the consistency check and a read-only search only, so this skill cannot run `git rev-parse`. Use the root and the absolute output path that the `/do` prompt names. Without them, probe the working directory and then each parent in turn for `.git/HEAD` (a normal clone, where `.git` is a directory) or a file named `.git` (a linked worktree or submodule). The first directory that holds either is the root. A Glob for the bare name `.git` misses a directory, so do not rely on it. When no parent matches, use the working directory.

The file is ready for the `developer` agent to follow: each step becomes one implementation task.

## Constraints

- Never invent acceptance criteria or requirement IDs
- Every code reference cited must exist in the `code` skill
- File paths must match the target codebase structure (use Glob to verify before citing)
- Do not estimate effort or timeline; steps are ordered, not sized
- Do not propose refactoring or cleanup steps; focus on the feature's requirements

## Report Writing Standard

- Put the answer or top finding first. No preamble, restated question, or closing recap.
- Let content set the length; minimal is not short. A clean check is one line. Return conclusions and evidence, not full files or large diffs.
- Give each finding three parts: what happened, why it matters, what to do next.
- State each conclusion once. Open every paragraph with new information.
- Use active voice; put the important subject before the verb.
- Use plain words ("use" for "utilize"). Cut hedges, intensifiers, throat-clearing, buzzwords, and "not X but Y" framing.
- Name headings after their content. Skip summary labels ("In conclusion", "Key takeaways"), severity badges, and summary sections unless the reader needs them.
- Write no em dashes (use a period, comma, colon, parentheses, or semicolon), no curly quotes, and no chatbot sign-offs or offers.
- Back every claim with evidence (file and line, log, test result, URL) and every number with a source; label estimates as estimates.
- Report tested results; never present the prompt or an assumption as fact.
- Quote exactly; never reword a quotation.
- Keep ticket ids and internal blame out of user-facing text.
