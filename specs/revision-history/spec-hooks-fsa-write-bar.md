# Revision history: spec-hooks-fsa-write-bar

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Recorded the interaction between the new scoped editor Bash grant and the existing shell-write-path registration; no behavior change to the hook (FR-384, FR-386, NFR-053). Prior changes are recorded in the in-spec Change Log sections. |
| 1.9 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | The interaction note names the read-only search beside the consistency check (FR-385), per `decisions/20261231-09-editor-agents-get-read-only-search.md`; no behavior change to the hook. |
| 2.0 cleanup merge (1.21.0) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-10-23, 2026-11-05, 2026-11-06, 2026-11-06 (Tranche 3), 2026-11-13 (Tranche 4), 2026-12-13, and 2026-12-30 into the body. |
| 1.22.0 delta (Review) | 2027-01-01 | solutions-architect | Added Requirement: .agent/context/** and `record` runs are main-session only, with five scenarios, and the Known limitations section (KL-48). Changed Requirement: Shell write path to protected paths, Requirement: Scope of the bar, RULE-001, the Description, the Error handling row for the fail-closed class, and the flow diagram (FR-418, FR-NFR-run-context.md v1.0; FR-112, FR-223). No identifier removed. |
| 1.22.0 fix pass (Review) | 2027-01-01 | solutions-architect | KL-48 names three more shell forms: a parent directory named only as `.` or a variable, a target made only of wildcards, and a `mkdir` and copy in one command. No identifier added or removed. |
| 1.22.0 fix pass 2 (Review) | 2027-01-01 | solutions-architect | Added Requirement: Redirections and directory copies do not hide a protected path, with nine scenarios (FR-223, FR-245, FR-418; `decisions/20270101-33-release-2-fixes-the-shipped-write-bar-gaps.md`). Changed Requirement: .agent/context/** and `record` runs are main-session only (the `record` test and two scenarios), Requirement: Shell write path to protected paths (built reach of the directory check, narrower `mkdir` limit), the Known limitations lead, the flow diagram, and Traceability. No identifier removed. |
| 1.22.0 KL-48 wording (Review) | 2027-01-01 | solutions-architect | KL-48 takes the limitation text of `docs/requirements/FR-NFR-run-context.md`, with both exceptions to its `mkdir` clause (FR-223); removed the note on that clause from the Known limitations lead. No identifier added or removed. |
| 1.22.0 fix pass 3 (Review) | 2027-01-01 | solutions-architect | Changed Requirement: Redirections and directory copies do not hide a protected path: process substitution, `<>`, brace groups, shortened options, one-operand `ln`, wildcard destinations, a fail-closed rule for a command that cannot be read, form 3 for `cp` only, and the `.` or variable limit for forms 3 and 4 only; added its scenarios "Process substitution or read-write redirection", "Brace group or shortened option", "Command that cannot be read", and "Link with one operand or wildcard destination". Changed Requirement: .agent/context/** and `record` runs are main-session only (no `record` test for `grep`, `ls`, or `cat`), Requirement: Shell write path to protected paths (planned reach), Requirement: Deny reasons, and Traceability (FR-223, FR-245, FR-418; `decisions/20270101-33-release-2-fixes-the-shipped-write-bar-gaps.md`). No identifier removed. |
| 1.22.0 fix pass 4 (Review) | 2027-01-01 | solutions-architect | Changed Requirement: Redirections and directory copies do not hide a protected path: every other rule still judges an unclear command, and its text check counts a wildcard or expansion only with a literal character; added its scenarios "Unclear command with a protected write target" and "Unclear command that names no protected path" (FR-223). Changed Traceability. No identifier removed. |
| 1.22.0 built (Review) | 2027-01-02 | solutions-architect | Run folder, `record`, redirection, and directory-copy behavior stated as built, in the text, the flow diagram, and its source. Changed Requirement: Redirections and directory copies do not hide a protected path (here-documents and arithmetic that cannot be read, what the text check reads, the time and work limits, shell syntax), Requirement: .agent/context/** and `record` runs are main-session only (wildcard mode words, an over-long script word), and Requirement: Shell write path to protected paths (the recorded known limits stand) (FR-223, FR-245, FR-418). No identifier added or removed. |

## Removed text

### Task-planner write scope at the project root (removed 2027-01-01)

````
### Requirement: Task-planner write scope at the project root

The hook SHALL deny `assist-plugin:task-planner` any path outside every root, any innermost form that is hidden or an auto-loaded name, and any innermost form that does not match `task-plan-*.md` as a single path segment (`**/task-plan-*.md` when there is no root).

**Requirement refs:** FR-110, UR-019
**Status:** Replaced in 1.11.1 by Requirement: Task-planner write scope in docs/task-plans/ (FR-186); kept as the record of 4803a0d (Change Log 2026-10-16, REMOVED). Root-level plans in older projects are read but never written.
**Source (4803a0d; line numbers of that commit and of the requirements document before v1.1, where FR-110 now sits at `:2333-2347`):** `docs/requirements/FR-NFR-assist-plugin.md:2062-2076` (FR-110); `hooks/impl/fsa-write-bar.js:148-154`; `hooks/lib/fsa-paths.js:32-34`, `:111-115`, `:149-160`, `:173-181`; `agents/task-planner.md` (Write scope)

This requirement describes commit 4803a0d. Requirement: Task-planner write scope in docs/task-plans/ replaced it in 1.11.1, judging against the git root of the session's working directory as `DECISIONS.md:93-96` decides (OP-B6, closed).

A path is outside when no root contains it and it is absolute, starts with `~`, is drive-relative (`C:name`), or climbs out (`..` or `../...`); with no roots, nothing is outside. The glob match is case-sensitive. The innermost form is relative to the longest root that contains the path, and the roots are the input `cwd` and `CLAUDE_PROJECT_DIR`, so "the project root" in this test is the session's working directory whenever that directory lies inside `CLAUDE_PROJECT_DIR`.

#### Scenario: Root task plan (4803a0d)

- **GIVEN** a session whose `cwd` is `<project>` and `task-planner` writes `<project>/task-plan-auth-20261012-101500.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Subdirectory task plan

- **GIVEN** a session whose `cwd` is `<project>` and `task-planner` writes `<project>/docs/task-plan-auth.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Task plan in a subdirectory session

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>`, the session `cwd` is `<project>/sub`, and `task-planner` writes `<project>/sub/task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, because the path relative to the innermost root `<project>/sub` is `task-plan-x.md` (built behavior at 4803a0d, matching the self-test at `impl/health-check.js:376`; FR-186 replaces it)

#### Scenario: Outside the project

- **GIVEN** `task-planner` writes `/elsewhere/task-plan-x.md` or `../outside/task-plan-x.md`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL deny both with the reason that the path is outside the project

#### Scenario: Name without a suffix

- **GIVEN** `task-planner` writes `<project>/task-plan.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it
````

### Scope of the bar :: Bash write (removed 2027-01-01)

````
#### Scenario: Bash write

- **GIVEN** `developer-tester` runs a Bash command that writes `src/app.ts`
- **WHEN** Claude Code dispatches PreToolUse hooks
- **THEN** `fsa-write-bar` SHALL NOT run, because it is registered for the four write tools only
````
