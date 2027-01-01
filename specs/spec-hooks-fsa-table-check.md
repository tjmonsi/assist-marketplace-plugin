# spec-hooks-fsa-table-check

## Metadata

| Field | Value |
|---|---|
| **Feature** | FSA table check: compare the hook tables and write guard lists in code with the markdown that documents them |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-015, UR-044, UR-051, FR-121, FR-122, FR-126, FR-127, FR-128, FR-129, FR-180, FR-186, NFR-011, NFR-021, NFR-036, NFR-047, FR-327 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

`scripts/check-fsa-tables.js` is a maintainer script. It compares the transition tables in `hooks/lib/fsa-tables.js` with the `## States` tables in the agent and skill files, the test globs in `hooks/lib/fsa-paths.js` with the `## Write scope` table in `agents/developer-tester.md`, and checks that every example `fsa` block in those files is a legal run of its table. The markdown is the source of truth: on drift, the JavaScript is edited to match (`docs/requirements/FR-NFR-assist-plugin.md` section 7).

The script also checks `verdictByStep` (FR-126), `TASK_PLAN_GLOB` (FR-127), `PROTECTED_GLOBS` and `PROTECTED_FILES` (FR-128), and `AUTO_LOADED` (FR-129) against the markdown tables: the `## States` table in `agents/intake-reviewer.md`, the `## Write guard lists` section of `rules/assist-plugin-rule.md`, and the one-row table under `## Write scope` in `agents/task-planner.md` (FR-180). The task-plan glob in both task-plan tables is `docs/task-plans/task-plan-*.md`, the write scope of `task-planner` (FR-186; spec-hooks-fsa-write-bar.md, Requirement: Task-planner write scope in docs/task-plans/).

Paths below are relative to `plugins/assist-plugin/`, the script's plugin root (`PLUGIN_ROOT` in `scripts/check-fsa-tables.js`).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Manual process | Maintainer runs `node plugins/assist-plugin/scripts/check-fsa-tables.js [--check]` from any directory | After editing a `## States` table, a Write scope table, a terminal-block example, or a write guard list (`CLAUDE.md`, Keeping counts in sync) |
| Release | Release checklist (UC-005 in `docs/requirements/URD-assist-plugin.md`) | Before each release; NFR-021 requires exit 0 |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| `TABLES`, `TERMINALS`, `ERROR_CLASSES`, `INITIAL` | `hooks/lib/fsa-tables.js` | JavaScript constants | Loaded with `require` |
| `TEST_GLOBS`, `TASK_PLAN_GLOB`, `PROTECTED_GLOBS`, `PROTECTED_FILES`, `AUTO_LOADED` | `hooks/lib/fsa-paths.js` | JavaScript constants | The last four feed the write guard and task-plan comparisons |
| `## States` tables | `skills/create-test/SKILL.md`, `agents/reviewer.md`, `agents/code-reviewer.md`, `agents/intake-reviewer.md`, `agents/developer.md`, `skills/task-plan/SKILL.md`; `agents/qa.md` (must have none) | markdown | One source per `TABLES` entry |
| Example `fsa` blocks | The table sources plus `skills/do/references/fsa-template.md`, `agents/developer-tester.md`, `agents/task-planner.md` | markdown | |
| `## Write scope` table | `agents/developer-tester.md` | markdown | Test globs |
| `## Write guard lists` section | `rules/assist-plugin-rule.md` | markdown | FR-180 |
| `## Write scope` one-row table | `agents/task-planner.md` | markdown | FR-180 |
| `--check` | Command line | flag | Exit 1 on drift only with this flag |

## Behavior

### Requirement: Markdown parsing rules

The script SHALL read a section as the lines after a heading line whose trimmed text equals the heading (a `## ` line) up to the next level-1 or level-2 heading outside a code fence, and a table as the rows of the first table in those lines, without its header and separator rows, at most 38 data rows (the 40-row cap counts the header and separator rows), splitting cells on `|` outside backtick code spans.

**Requirement refs:** FR-121, UR-044
**Status:** Built
**Source:** `scripts/check-fsa-tables.js` (`scanSection`, `sectionLines`, `splitRow`, `tableRows`, `firstTable`)

A code fence opens on a line of up to 3 spaces and 3 to 10 backticks or tildes, and the same character closes it. Leading and trailing `|` are dropped and each cell is trimmed. `### ` lines stay inside a `## ` section.

#### Scenario: Pipe inside a code span

- **GIVEN** a table cell that holds `` `a|b` ``
- **WHEN** the script splits the row
- **THEN** the cell SHALL stay one cell holding `` `a|b` ``

#### Scenario: Heading inside a code fence

- **GIVEN** a `## States` section that holds a fenced example with a `## Other` line inside the fence
- **WHEN** the script reads the section
- **THEN** the section SHALL continue past the fenced line

### Requirement: State table comparison

The script SHALL, for each table in `hooks/lib/fsa-tables.js`, parse the first table under `## States` in its source file and report drift when the first state is not `Intake`, the state sets differ, the terminal row differs from `Done`, `NeedsInput`, `Error`, an error class is outside the closed list, or a state's set of next states differs.

**Requirement refs:** FR-121, UR-044, NFR-021
**Status:** Built
**Source:** `scripts/check-fsa-tables.js` (`parseStates`, `diffSets`, `checkTable`); `hooks/lib/fsa-tables.js` (`TABLES`, `TERMINALS`, `ERROR_CLASSES`, `INITIAL`)

Row parsing: the first cell is the state; a second cell of `terminal` makes the row the terminal list (first cell split on commas); otherwise the fourth cell splits on `;`, and each segment with `->` contributes the state name that follows (`[A-Z][A-Za-z]{0,30}`) and, when present, its `(<class>)`. A tableless agent (`qa`) is drift when its source file has a line `## States`. A source file with no `## States` table is an operational error (exit 2).

Problem texts: `first state is <X>, expected Intake`; `state: <X> is in the markdown only`; `state: <X> is in lib/fsa-tables.js only`; `terminals: ...`; `error class <X> is not in the closed list`; `transition from <S>: <X> is in ... only`; `<source> has a ## States section but qa is tableless in lib/fsa-tables.js`.

#### Scenario: In sync

- **GIVEN** the code tables match the markdown
- **WHEN** the script runs with `--check`
- **THEN** it SHALL print `FSA tables match the markdown.` and exit 0

#### Scenario: Drift

- **GIVEN** `fsa-tables.js` lists a transition `Review -> Done` that the `reviewer` table does not
- **WHEN** the script runs with `--check`
- **THEN** it SHALL print `transition from Review: Done is in lib/fsa-tables.js only` under a `DRIFT` line and exit 1

#### Scenario: Error class outside the list

- **GIVEN** a `## States` row with `-> Error(no-terminal-block)`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `error class no-terminal-block is not in the closed list` and exit 1

### Requirement: Example block check

The script SHALL check every `fsa` block, in each table source and in `skills/do/references/fsa-template.md`, `agents/developer-tester.md`, and `agents/task-planner.md`, whose `fsa:` value names a table, as a terminal block of that table, reporting each problem as `example block <table>: <problem>`.

**Requirement refs:** FR-121, UR-044
**Status:** Built
**Source:** `scripts/check-fsa-tables.js` (`EXAMPLE_FILES`, `fsaBlocks`, `checkExamples`); `hooks/lib/fsa-tables.js`

A block naming no table (a placeholder such as `<agent>/<version>`) is skipped. The checks and problem codes are those of `fsa-log` (spec-hooks-fsa-log.md, Requirement: Block checks and problem codes).

#### Scenario: Example block outside its table

- **GIVEN** an example `fsa` block in `agents/task-planner.md` whose trace skips `CheckPlan`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `example block task-planner: illegal-transition: PlanSteps>WritePlan` and exit 1

#### Scenario: Placeholder block

- **GIVEN** the template block with `fsa: <agent>/<version>`
- **WHEN** the script runs
- **THEN** it SHALL skip the block

### Requirement: Test glob comparison

The script SHALL compare the first cells of the `## Write scope` table in `agents/developer-tester.md`, with backticks removed, against `TEST_GLOBS` as sets.

**Requirement refs:** FR-121, UR-044
**Status:** Built
**Source:** `scripts/check-fsa-tables.js` (`checkGlobs`)

This comparison stays lenient about backticks; the exact-form rule of FR-180 applies only to the write guard and task-plan tables.

#### Scenario: Extra glob in code

- **GIVEN** `TEST_GLOBS` holds `**/*.it.*`, which the table does not list
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `test glob: **/*.it.* is in lib/fsa-paths.js only` and exit 1

#### Scenario: Globs match

- **GIVEN** the table lists the 9 globs of `TEST_GLOBS`
- **WHEN** the script runs
- **THEN** it SHALL print `ok    test globs (agents/developer-tester.md): 9 globs`

### Requirement: Output and exit codes

The script SHALL print one line per comparison, `ok    <label>` or `DRIFT <label>` followed by each problem indented 6 spaces, then a total line, exiting 1 only when `--check` is given and drift exists, 0 otherwise, and 2 with `check-fsa-tables: <message>` on stderr when a file it must read is unreadable or a `## States` table is missing.

**Requirement refs:** FR-121, FR-122, UR-044
**Status:** Built
**Source:** `scripts/check-fsa-tables.js` (header comment, `main`)

Total line: `FSA tables match the markdown.` or `<N> difference(s) between lib and the markdown. The markdown is the source of truth.`

#### Scenario: No flag

- **GIVEN** drift exists
- **WHEN** the script runs without `--check`
- **THEN** it SHALL print the comparison and exit 0

#### Scenario: Missing file

- **GIVEN** an agent file named by the script is missing
- **WHEN** the script runs
- **THEN** it SHALL print an error to stderr and exit 2

### Requirement: Write guard lists in the markdown

The plugin SHALL hold the write guard lists in markdown tables whose first column gives the exact code string in backticks: four tables in `plugins/assist-plugin/rules/assist-plugin-rule.md`, each under its own subheading of `## Write guard lists` (`### Protected globs`, `### Protected files`, `### Auto-loaded names`, `### Task-plan glob`), and a one-row table for the task-plan glob under `## Write scope` in `agents/task-planner.md`. The task-plan glob in both tables is `docs/task-plans/task-plan-*.md` (FR-186).

**Requirement refs:** FR-180, FR-186, UR-051, BR-015
**Status:** Built (1.11.1)
**Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-180; `DECISIONS.md`, 2026-10-14, Write guard lists live in rules/assist-plugin-rule.md, and 2026-10-16, task plans in `docs/task-plans/`; `## Write guard lists` in `rules/assist-plugin-rule.md`; `## Write scope` in `agents/task-planner.md`; `hooks/lib/fsa-paths.js`; `tests/scripts/check-fsa-tables.test.js`

The headings and the first-column strings are binding; the rows are in the two markdown files. The opening paragraph of `## Write guard lists` states that the section is the source of truth, and that removing or narrowing an entry under Protected globs, Protected files, or Auto-loaded names, or any change to the Task-plan glob, needs a user decision recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry) before the JavaScript follows the section.

Both files are on the plugin's executable surface, so the change needs `✓ LLM Security Clear` before merge (NFR-011).

#### Scenario: Tables present

- **GIVEN** the rule file and the agent file
- **WHEN** a test reads them with the parsing rules of Requirement: Write guard list parsing
- **THEN** the rule file SHALL hold four tables, one under each of the four `###` subheadings of `## Write guard lists`, and the agent file SHALL hold a one-row table under `## Write scope`

#### Scenario: Values equal the code

- **GIVEN** the same files and `hooks/lib/fsa-paths.js` holding the same values as the tables
- **WHEN** `check-fsa-tables.js --check` runs
- **THEN** every write-guard comparison SHALL print `ok`

#### Scenario: Tables added before the code moves

- **GIVEN** both task-plan tables hold `docs/task-plans/task-plan-*.md` and `TASK_PLAN_GLOB` still holds `task-plan-*.md`
- **WHEN** `check-fsa-tables.js --check` runs
- **THEN** both task-plan comparisons SHALL print `DRIFT`, each naming `docs/task-plans/task-plan-*.md` as markdown-only and `task-plan-*.md` as code-only and followed by the decision-record line, and the script SHALL exit 1

### Requirement: Write guard list parsing

The script SHALL read each write guard table as the first table in the lines of its `###` subsection, where a subsection is the lines of the `## Write guard lists` section after a line whose trimmed text equals the subheading, up to the next heading of level 1 to 3 outside a code fence, accepting a data row only when its trimmed first cell is exactly one code span: a backtick, one or more characters that are not backticks, and a backtick, with nothing else.

**Requirement refs:** FR-180, UR-051
**Status:** Built (1.11.1)
**Source:** `scripts/check-fsa-tables.js` (`scanSection`, `sectionLines`, `splitRow`, `tableRows`, `firstTable`, `readGuardTable`, `headingRepeats`, `guardSubsection`); `DECISIONS.md` (2026-10-14)

Rules:
- The section comes from `scanSection(text, "## Write guard lists", 2)`, called in `main`. `guardSubsection` takes each subsection from those lines with the same fence tracking. The task-planner table comes from `scanSection(text, "## Write scope", 2)` on `agents/task-planner.md`; `readGuardTable` reads the first table of each.
- The value of a row is the text inside the code span, unchanged (no trimming inside the backticks).
- A first cell in any other form is drift: `<file>, <heading>, row <n>: first cell <cell> is not one code span`, with the cell as written, cut to 80 characters. A malformed cell also stops that table's value comparison.
- A missing section, subsection, or table is drift: `<file>: no table under <heading>`. Exit code 2 stays reserved for unreadable files (FR-122), because a malformed table is drift the maintainer fixes in the markdown, the same way as a wrong value.
- A value listed twice in one table is drift: `<file>, <heading>: <value> is listed twice`.
- The four code lists are compared as sets, like the existing comparisons.
- A repeated heading is drift: `## Write guard lists` or one of its `###` subheadings appearing more than once in the rule file, or `## Write scope` appearing more than once in `agents/task-planner.md`, gives `<file>: <heading> appears <n> times`, because the parser merges the repeated sections and compares only the first table.
- A write guard table past the 40-row cap (more than 38 data rows) is drift: `<file>, <heading>: more than 38 data rows; the rest are not read`, and that table's values are not compared.
- A table with a header and no data rows is not missing; it has 0 rows. For a task-plan table that gives `<file>, <heading>: 0 rows; expected 1` and, because the code value is then in `lib/fsa-paths.js` only, the value problem and the decision-record line.

#### Scenario: Not in exact code form

- **GIVEN** a first-column cell `DECISIONS.md` without backticks under `### Protected files`
- **WHEN** `check-fsa-tables.js --check` parses the table
- **THEN** the script SHALL report the cell with its file, heading, and row number and exit 1

#### Scenario: Code span with extra text

- **GIVEN** a first-column cell `` `CLAUDE.md` (root) `` under `### Auto-loaded names`
- **WHEN** the script parses the table
- **THEN** the script SHALL report the cell and exit 1 with `--check`

#### Scenario: Section missing

- **GIVEN** `rules/assist-plugin-rule.md` without `## Write guard lists`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `rules/assist-plugin-rule.md: no table under ### Protected globs` and the three other subheadings, and exit 1

#### Scenario: Rule file unreadable

- **GIVEN** `rules/assist-plugin-rule.md` cannot be read
- **WHEN** the script runs
- **THEN** it SHALL print `check-fsa-tables: <message>` to stderr and exit 2

#### Scenario: Repeated subheading

- **GIVEN** `rules/assist-plugin-rule.md` holds `### Protected files` twice under `## Write guard lists`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `rules/assist-plugin-rule.md: ### Protected files appears 2 times` and exit 1

#### Scenario: Table past the row cap

- **GIVEN** the `### Protected files` table holds 39 data rows
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `rules/assist-plugin-rule.md, ### Protected files: more than 38 data rows; the rest are not read`, compare no value of that table, and exit 1

#### Scenario: Header-only task-plan table

- **GIVEN** the table under `## Write scope` in `agents/task-planner.md` holds its header and separator rows and no data row, and `TASK_PLAN_GLOB` is `docs/task-plans/task-plan-*.md`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `agents/task-planner.md, ## Write scope: 0 rows; expected 1` and `TASK_PLAN_GLOB: docs/task-plans/task-plan-*.md is in lib/fsa-paths.js only`, print the decision-record line, and exit 1

### Requirement: Protected path drift check

The script `scripts/check-fsa-tables.js --check` SHALL exit 1 when `PROTECTED_GLOBS` or `PROTECTED_FILES` in `hooks/lib/fsa-paths.js` differ from the strings in backticks in the first column of the tables under `### Protected globs` and `### Protected files` in the `## Write guard lists` section of `plugins/assist-plugin/rules/assist-plugin-rule.md`, with the markdown as the source of truth.

**Requirement refs:** FR-128, NFR-021, NFR-036, NFR-047, FR-327, UR-051
**Status:** Built (1.18.1)
**Source:** `hooks/lib/fsa-paths.js` (`PROTECTED_GLOBS`, `PROTECTED_FILES`); `scripts/check-fsa-tables.js` (`checkGuardList`, `DECISION_NOTE`)

Result labels: `write guard list PROTECTED_GLOBS (rules/assist-plugin-rule.md, ### Protected globs): <n> entries` and the same for `PROTECTED_FILES` and `### Protected files`. Problems: `PROTECTED_FILES: <value> is in the markdown only` or `PROTECTED_FILES: <value> is in lib/fsa-paths.js only`.

Decision guard on the fix: a value that is in `lib/fsa-paths.js` only means that following the markdown would remove or narrow a protection the hook enforces today. When a `PROTECTED_GLOBS`, `PROTECTED_FILES`, or `AUTO_LOADED` comparison has at least one such value, the script prints, after that comparison's problems, the line `      this write guard change needs a user decision recorded in a decisions/ file or a DECISIONS.md entry before lib/fsa-paths.js follows the markdown` (the decision-record line). The line adds no problem to the count. A value in the markdown only (code to gain an entry) needs no decision. The same line is printed for any `TASK_PLAN_GLOB` value drift (Requirement: Task-plan glob drift check). The script reads neither `decisions/` nor `DECISIONS.md`; the line tells the maintainer what must exist before the JavaScript changes.

#### Scenario: Paths match

- **GIVEN** `PROTECTED_GLOBS` holds the exact string `**/.agent/main-plan/**` and `PROTECTED_FILES` holds `DECISIONS.md`, and the tables list the same strings in backticks in their first column
- **WHEN** the script runs with `--check`
- **THEN** it SHALL exit 0

#### Scenario: Extra protected file

- **GIVEN** `PROTECTED_FILES` lists `ROADMAP.md`, which the markdown does not
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `PROTECTED_FILES: ROADMAP.md is in lib/fsa-paths.js only` and exit 1
- **AND** it SHALL print the decision-record line, which names both `decisions/` and `DECISIONS.md`

#### Scenario: Different glob form

- **GIVEN** the `### Protected globs` table lists `` `.agent/main-plan/**` `` and the code holds `**/.agent/main-plan/**`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report both strings, one as markdown-only and one as code-only, and exit 1
- **AND** it SHALL print the decision-record line, because the markdown form protects fewer paths

#### Scenario: New protected file in the markdown

- **GIVEN** the `### Protected files` table adds `` `ROADMAP.md` `` and `PROTECTED_FILES` does not hold it
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `PROTECTED_FILES: ROADMAP.md is in the markdown only`, exit 1, and SHALL NOT print the decision-record line

### Requirement: Auto-loaded file drift check

The script `scripts/check-fsa-tables.js --check` SHALL exit 1 when `AUTO_LOADED` in `hooks/lib/fsa-paths.js` differs from the strings in backticks in the first column of the table under `### Auto-loaded names` in the `## Write guard lists` section of `plugins/assist-plugin/rules/assist-plugin-rule.md`, with the markdown as the source of truth.

**Requirement refs:** FR-129, UR-051, NFR-021
**Status:** Built (1.11.1)
**Source:** `hooks/lib/fsa-paths.js` (`AUTO_LOADED`); `scripts/check-fsa-tables.js` (`checkGuardList`, `main`)

Result label: `write guard list AUTO_LOADED (rules/assist-plugin-rule.md, ### Auto-loaded names): <n> entries`. The comparison is exact and case-sensitive; the hook folds case only when it matches a path. The protection guard on the fix (Requirement: Protected path drift check) applies to this list too.

#### Scenario: Names match

- **GIVEN** `AUTO_LOADED` lists `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md`, and the table holds the same three strings in backticks
- **WHEN** the script runs with `--check`
- **THEN** it SHALL exit 0

#### Scenario: Name missing in code

- **GIVEN** `AUTO_LOADED` omits `CLAUDE.local.md`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `AUTO_LOADED: CLAUDE.local.md is in the markdown only` and exit 1

#### Scenario: Name dropped from the markdown

- **GIVEN** the `### Auto-loaded names` table no longer lists `` `AGENTS.md` `` and `AUTO_LOADED` still holds it
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `AUTO_LOADED: AGENTS.md is in lib/fsa-paths.js only`, print the decision-record line, and exit 1

### Requirement: Task-plan glob drift check

The script `scripts/check-fsa-tables.js --check` SHALL exit 1 when `TASK_PLAN_GLOB` in `hooks/lib/fsa-paths.js` differs from the glob in either of two tables: the table under `### Task-plan glob` in the `## Write guard lists` section of `plugins/assist-plugin/rules/assist-plugin-rule.md`, or the one-row table under `## Write scope` in `agents/task-planner.md`, with the markdown as the source of truth.

**Requirement refs:** FR-127, FR-186, UR-051, NFR-021
**Status:** Built (1.11.1)
**Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-127; `hooks/lib/fsa-paths.js` (`TASK_PLAN_GLOB`); `## Write scope` in `agents/task-planner.md`; `scripts/check-fsa-tables.js` (`checkTaskPlanGlob`, `main`)

Each table is a separate comparison with its own result line: `TASK_PLAN_GLOB (rules/assist-plugin-rule.md, ### Task-plan glob)` and `TASK_PLAN_GLOB (agents/task-planner.md, ## Write scope)`. Each table holds exactly one data row; another count is drift: `<file>, <heading>: <n> rows; expected 1`. Problems: `TASK_PLAN_GLOB: <value> is in the markdown only` or `TASK_PLAN_GLOB: <value> is in lib/fsa-paths.js only`.

Decision guard on the fix: any value difference in a task-plan comparison means that following the markdown would change the code value, and with it what `task-planner` may write. A wider glob such as `**/*.md` would let `task-planner` overwrite any markdown file outside hidden folders, including documents later agents read and act on (OWASP LLM04, data and model poisoning). So whenever a task-plan comparison reports a value in the markdown only or in `lib/fsa-paths.js` only, the script prints the decision-record line of Requirement: Protected path drift check after that comparison's problems. A row-count problem alone, with the one code value present, prints no line.

#### Scenario: Glob matches

- **GIVEN** `TASK_PLAN_GLOB` is `docs/task-plans/task-plan-*.md` (FR-186) and both tables hold the same string in backticks in the first column
- **WHEN** the script runs with `--check`
- **THEN** it SHALL exit 0

#### Scenario: Glob drifts

- **GIVEN** `TASK_PLAN_GLOB` is `plan-*.md` and both tables hold `docs/task-plans/task-plan-*.md`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL print two `DRIFT` lines naming `TASK_PLAN_GLOB`, each followed by the decision-record line, and exit 1

#### Scenario: One table drifts

- **GIVEN** `TASK_PLAN_GLOB` and the table in `agents/task-planner.md` hold `docs/task-plans/task-plan-*.md`, but the `### Task-plan glob` table still holds `task-plan-*.md`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL print `DRIFT TASK_PLAN_GLOB (rules/assist-plugin-rule.md, ### Task-plan glob)` followed by the decision-record line, and `ok    TASK_PLAN_GLOB (agents/task-planner.md, ## Write scope)`, and exit 1

#### Scenario: Wider glob in the markdown

- **GIVEN** `TASK_PLAN_GLOB` is `docs/task-plans/task-plan-*.md` and both tables hold `**/*.md`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `TASK_PLAN_GLOB: **/*.md is in the markdown only` and `TASK_PLAN_GLOB: docs/task-plans/task-plan-*.md is in lib/fsa-paths.js only` for each table, print the decision-record line after each comparison, and exit 1
- **AND** the script SHALL leave `lib/fsa-paths.js` unchanged, since it only reports

#### Scenario: Recorded move to docs/task-plans

- **GIVEN** both tables hold `docs/task-plans/task-plan-*.md`, `TASK_PLAN_GLOB` still holds `task-plan-*.md`, and a `DECISIONS.md` entry records the move (2026-10-16, Legacy root documents and the requirements JSON)
- **WHEN** the maintainer runs `--check`, sets `TASK_PLAN_GLOB` to `docs/task-plans/task-plan-*.md`, and runs `--check` again
- **THEN** the first run SHALL print two `DRIFT` lines, each followed by the decision-record line, and exit 1, and the second run SHALL print `ok` for both task-plan comparisons and exit 0

#### Scenario: Two rows

- **GIVEN** the `agents/task-planner.md` table holds two data rows
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `agents/task-planner.md, ## Write scope: 2 rows; expected 1` and exit 1

### Requirement: Verdict pairing drift check

The script `scripts/check-fsa-tables.js --check` SHALL exit 1 when `verdictByStep` in `hooks/lib/fsa-tables.js` differs from the verdict named in the Outcome cells of the `Decide` and `Verify` rows of the `## States` table in `agents/intake-reviewer.md`, with the markdown as the source of truth.

**Requirement refs:** FR-126, UR-051, NFR-021
**Status:** Built (1.11.1)
**Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-126; `hooks/lib/fsa-tables.js` (`verdictByStep`); `agents/intake-reviewer.md` (`## States` table and its note on the pairing); `scripts/check-fsa-tables.js` (`parseVerdictPairs`, `checkVerdictPairing`)

Markdown side: the script reads the `## States` table of `agents/intake-reviewer.md` with the existing parser and, for each row, splits the fourth (Outcome) cell on `;`. A segment whose text after `->` starts with `Done with verdict` followed by one code span names a verdict for that row's state. The markdown pairing maps each state with at least one such segment to its set of verdicts. This gives `Decide`: `accepted`, `needs-changes`; `Verify`: `clear`, `needs-clarification`.

Code side: each `verdictByStep` key is a state; its pattern's source must have the form `^(v1|v2|...)$` where each `v` is a lowercase word with hyphens. A pattern in any other form is drift: `verdictByStep.<state> is not a plain list of verdicts`.

Comparison: the state sets, then each state's verdict sets. Problems: `verdict step <state> is in the markdown only` or `... is in lib/fsa-tables.js only`; `verdict after <state>: <verdict> is in the markdown only` or `... is in lib/fsa-tables.js only`. Result label: `verdict pairing (agents/intake-reviewer.md): <n> steps`. The total line already says the markdown is the source of truth.

Reading the pattern's alternation gives exact set equality, which also catches an extra alternative that no markdown verdict would exercise; testing the pattern against the markdown verdicts alone would miss it.

Accepted limit (OP-B12 closed 2026-10-16; FR-126 Source line and scenario): only `verdictByStep` is compared, and only `intake-reviewer` has one. Not compared: the `Done with verdict` pairs in the other tables, such as those in `agents/reviewer.md` and `agents/code-reviewer.md` (`approved`, `returned`), and each table's own `verdict` pattern in `hooks/lib/fsa-tables.js`. A change to either side of those passes `--check`.

#### Scenario: Pairing matches

- **GIVEN** `verdictByStep` maps `Decide` to `^(accepted|needs-changes)$` and `Verify` to `^(clear|needs-clarification)$`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL exit 0

#### Scenario: Pairing drifts

- **GIVEN** `verdictByStep` maps `Verify` to `^(accepted|clear|needs-clarification)$`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL print `verdict after Verify: accepted is in lib/fsa-tables.js only`, end with the line that says the markdown is the source of truth, and exit 1

#### Scenario: Pattern not a plain list

- **GIVEN** `verdictByStep` maps `Decide` to `^(accepted|needs-.*)$`
- **WHEN** the script runs with `--check`
- **THEN** it SHALL report `verdictByStep.Decide is not a plain list of verdicts` and exit 1

#### Scenario: Accepted limit, other verdict patterns

- **GIVEN** the verdict pattern of the `reviewer` table in `hooks/lib/fsa-tables.js` differs from the `Done with verdict` cells in `agents/reviewer.md`, and no other comparison drifts
- **WHEN** the script runs with `--check`
- **THEN** the script SHALL exit 0, because the check covers `verdictByStep` and the `intake-reviewer` cells only
- **AND** an example `fsa` block whose verdict the changed pattern rejects SHALL still be reported by Requirement: Example block check, which is other drift

## Algorithmic steps

Start-to-end flow. Source: [spec-hooks-fsa-table-check-flow.mmd](spec-hooks-fsa-table-check-flow.mmd).

```mermaid
flowchart TD
  S(["node scripts/check-fsa-tables.js, with or without --check"]) --> A["Per table in lib/fsa-tables.js: parse ## States in its source file and compare"]
  A --> B["Check every fsa example block against its table"]
  B --> C["Compare TEST_GLOBS with the ## Write scope table in agents/developer-tester.md"]
  C --> P1["FR-126: compare verdictByStep with the intake-reviewer Outcome cells"]
  P1 --> P2["FR-128, FR-129, FR-180: compare PROTECTED_GLOBS, PROTECTED_FILES, AUTO_LOADED with the ## Write guard lists tables"]
  P2 --> P3["FR-127: compare TASK_PLAN_GLOB with two one-row tables"]
  P3 --> D["Print ok or DRIFT per result, notes after a result, then the total line"]
  D --> E{"Drift found and --check given?"}
  E -->|yes| X1(["exit 1"])
  E -->|no| X0(["exit 0"])
  A -.->|"file unreadable or no States table"| X2(["stderr message, exit 2"])
```

**Note:** The `.mmd` source is the record and no PNG is committed. Render with `mmdc -i specs/spec-hooks-fsa-table-check-flow.mmd -o specs/spec-hooks-fsa-table-check-flow.png`.

1. Load `hooks/lib/fsa-tables.js` and `hooks/lib/fsa-paths.js`.
2. Run the state table comparison for every table, then the example block check for every source file, then the test glob comparison.
3. Run the verdict pairing, the three write-guard-list comparisons, and the two task-plan comparisons, in that order (`main` in `scripts/check-fsa-tables.js`).
4. Print each result and the total line; choose the exit code.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Comparison lines | stdout | `ok` or `DRIFT` per result, with problems |
| Total line | stdout | Match or difference count |
| Exit code | Process status | 0, 1 (`--check` and drift), or 2 (operational error) |
| Error message | stderr | `check-fsa-tables: <message>` on exit 2 |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| A file cannot be read | Throw, caught at the top level | stderr message, exit 2 |
| A `## States` table is missing in a table's source | Throw | stderr message, exit 2 |
| Write guard section, subsection, or table missing | Drift problem | `DRIFT` line; exit 1 with `--check` |
| First cell not one code span | Drift problem naming the cell | `DRIFT` line; exit 1 with `--check` |
| A write guard heading repeated, or a write guard table over 38 data rows | Drift problem | `DRIFT` line; exit 1 with `--check` |

## Events emitted (if applicable)

Not applicable: the script prints and exits.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| Node.js | Runtime | yes | ES2015 syntax, no packages |
| `hooks/lib/fsa-tables.js`, `hooks/lib/fsa-paths.js` | Runtime | yes | The code side of every comparison |
| Agent, skill, and rule markdown | Runtime | yes | The source of truth |
| `CLAUDE.md` (Keeping counts in sync), `README.md` (FSA hooks), the script's header comment | Documentation | no | Each names the write guard lists among the tables to check after editing |
| `✓ LLM Security Clear` | Process | yes | Changes to `rules/*.md`, `agents/*.md`, and `hooks/**` (NFR-011) |

## Sub-feature breakdown (if applicable)

Not applicable.

## Submodule scope (if applicable)

Not applicable.

## Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-1 | decision-record-not-checked | plugins/assist-plugin/scripts/check-fsa-tables.js | The script prints the decision-record line and reads no decision record, so a maintainer can narrow a write guard with no record and `--check` passes once the code follows the markdown | The script only compares code with markdown; the narrowing needs `✓ LLM Security Clear` on the `rules/` change, and every subagent is denied `decisions/**` and `DECISIONS.md` |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| BR-015 | Requirement: State table comparison; Requirement: Write guard lists in the markdown | SC-008: `--check` exits 0 at release |
| UR-044 | Requirement: State table comparison; Requirement: Test glob comparison | In-sync and drift scenarios |
| UR-051 | Requirement: Protected path drift check; Requirement: Auto-loaded file drift check; Requirement: Task-plan glob drift check; Requirement: Verdict pairing drift check | Drift scenarios; `tests/scripts/check-fsa-tables.test.js` |
| FR-121 | Requirement: Markdown parsing rules; Requirement: State table comparison; Requirement: Example block check; Requirement: Test glob comparison; Requirement: Output and exit codes | Drift, error class, example block, and glob scenarios |
| FR-122 | Requirement: Output and exit codes | No-flag and missing-file scenarios |
| FR-126 | Requirement: Verdict pairing drift check | Pairing matches and drifts scenarios |
| FR-127 | Requirement: Task-plan glob drift check | Glob matches, drifts, one-table, two-rows scenarios |
| FR-128 | Requirement: Protected path drift check | Paths match and extra-file scenarios; `tests/scripts/check-fsa-tables.test.js`: a code-only protected file and a drifted task-plan glob each print the decision-record line naming `decisions/` and `DECISIONS.md`, and a markdown-only value prints none |
| FR-129 | Requirement: Auto-loaded file drift check | Names match and missing-name scenarios |
| FR-180 | Requirement: Write guard lists in the markdown; Requirement: Write guard list parsing | Tables-present and code-form scenarios |
| FR-186 | Requirement: Write guard lists in the markdown; Requirement: Task-plan glob drift check | The `docs/task-plans/task-plan-*.md` value in both tables; tables-added-before-the-code-moves scenario |
| NFR-011 | Requirement: Write guard lists in the markdown; Dependencies | Merge policy review |
| NFR-021 | Requirement: State table comparison | `--check` exit 0 at every release |
| NFR-036 | Requirement: Protected path drift check | Extra-protected-file scenario: the line names `decisions/` and `DECISIONS.md` |
