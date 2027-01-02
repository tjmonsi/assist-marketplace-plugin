# spec-hooks-fsa-write-bar

## Metadata

| Field | Value |
|---|---|
| **Feature** | FSA write bar: per-agent write limits and protected paths |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-005, BR-006, BR-012, UR-019, UR-037, UR-049, UR-064, UR-075, FR-108, FR-109, FR-110, FR-111, FR-112, FR-113, FR-114, FR-186, FR-223, FR-231, FR-242, FR-243, FR-245, FR-247, FR-317, FR-319, FR-328, NFR-008, NFR-009, NFR-028, NFR-031, NFR-036, UR-082, FR-384, FR-386, FR-128, FR-180, FR-238, FR-385, NFR-053, UR-013, FR-418 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

`fsa-write-bar` is a PreToolUse guard on Write, Edit, MultiEdit, NotebookEdit, and Bash.
It keeps `developer-tester` to test paths and `developer` out of them, limits `task-planner` to a `task-plan-*.md` file directly under `docs/task-plans/` of the git root of the session's working directory (FR-186), and keeps the chain agents that read untrusted documents before sign-off away from hidden paths and auto-loaded files.
It denies every subagent the protected paths: the `/do` plan files, findings artifacts, and run folders, `DECISIONS.md`, `decisions/**`, and the governance configuration and stores, so only the orchestrator and the user record plans, sign-off, waivers, and decisions (UR-019).
The confirmation record and the session purpose record are denied to every caller.
A Bash call is judged only for a subagent and only for a write to a protected path or a `record` run.
It implements the 2026-10-13 decisions in `DECISIONS.md` (task-planner agent and plan-file write guard; Protected-path guard covers every subagent; Narrow the hidden-path bar).
It is a guardrail and fails open, except that the subagent Bash route fails closed for its guarded class (NFR-028).
The lists it enforces live in `hooks/lib/fsa-paths.js`; their markdown sources and drift checks are in spec-hooks-fsa-table-check.md (FR-121, FR-127 to FR-129, FR-180).
Task plan steps are those of `docs/task-plans/done/task-plan-harness-governance-20261028-0759.md`.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Event | PreToolUse, matcher `Write\|Edit\|MultiEdit\|NotebookEdit` (the `fsa-write-bar` entry in `hooks/hooks.json`) | Every write by the main session or a subagent |
| Event | PreToolUse, matcher `Bash` (a second `fsa-write-bar` entry in `hooks/hooks.json`) | Every Bash command; only a subagent's is judged |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| `tool_name` | Hook input | string | `Write`, `Edit`, `MultiEdit` read `tool_input.file_path`; `NotebookEdit` reads `tool_input.notebook_path`; `Bash` reads `tool_input.command`; any other tool is allowed |
| `agent_type` | Hook input | string | Missing means empty |
| `agent_id` | Hook input | string | Present only inside a subagent |
| `cwd` | Hook input | string | First root; for `task-planner`, also the start of the `.git` walk that finds the session root (FR-186) |
| `CLAUDE_PROJECT_DIR` | Hook process environment | string | Second root; plays no part in the `task-planner` session root |
| `.git` entries | Local file system, through `findGitRoot` in `hooks/lib/git-root.js` | directory entries | `task-planner` calls only; replaced by `options.findGitRoot` in tests |
| `TEST_GLOBS`, `TASK_PLAN_GLOB`, `PROTECTED_GLOBS`, `PROTECTED_FILES`, `AUTO_LOADED` | `hooks/lib/fsa-paths.js` | string lists | Mirrors of markdown tables (spec-hooks-fsa-table-check.md); `protectedRule()` serves both the write tools and the Bash route |
| Shell write targets | `writeTargets` in `hooks/lib/shell-writes.js`, built on `hooks/lib/shell-lex.js` and `hooks/lib/shell-program.js` | string list | `Bash` calls only |

Test globs (`TEST_GLOBS`, from the `## Write scope` table in `agents/developer-tester.md`): `**/test/**`, `**/tests/**`, `**/__tests__/**`, `**/*.test.*`, `**/*_test.*`, `**/*.spec.*`, `**/test_*.py`, `**/*Test.kt`, `**/*_test.go`.

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The call is judged: a write tool with an `agent_type` that starts with `assist-plugin:` or a non-empty `agent_id` (or a write of a record denied to every caller), or a `Bash` call with a non-empty `agent_id` | `evaluate` in `impl/fsa-write-bar.js` | Allow with no output |
| The path, or for `Bash` the command, is a non-empty string | `evaluate` and `judgeShell` | Allow with no output |
| Platform preconditions | spec-hooks-platform.md | Fail open |

## Algorithmic steps

Start-to-end flow. Source: [spec-hooks-fsa-write-bar-flow.mmd](spec-hooks-fsa-write-bar-flow.mmd).

```mermaid
flowchart TD
  S(["PreToolUse Write, Edit, MultiEdit, NotebookEdit, or Bash"]) --> K{"Bash call?"}
  K -->|yes| BA{"Non-empty agent_id?"}
  BA -->|no| OK["Allow, no output"]
  BA -->|yes| BW{"A write target is protected or cannot be judged, a directory copy can reach a protected path, or the command is a record run?"}
  BW -->|yes| DENY["Deny with the reason"]
  BW -->|no| OK
  K -->|no| B{"Path string present?"}
  B -->|no| OK
  B -->|yes| S1{"Any form is confirmations.jsonl or the session purpose record?"}
  S1 -->|yes| DENY
  S1 -->|no| A{"assist-plugin agent_type, or a non-empty agent_id?"}
  A -->|no| OK
  A -->|yes| C{"Over 4096 characters or holds NUL?"}
  C -->|yes| DENY
  C -->|no| D["Relative forms against input cwd and CLAUDE_PROJECT_DIR"]
  D --> E{"Any form protected (PROTECTED_GLOBS or DECISIONS.md), case folded?"}
  E -->|yes| DENY
  E -->|no| F{"assist-plugin agent?"}
  F -->|no| OK
  F -->|yes| G{"Which agent"}
  G -->|"requirements-gatherer, solutions-architect"| H{"Innermost form hidden or auto-loaded name?"}
  H -->|yes| DENY
  H -->|no| OK
  G -->|task-planner| T1{"Outside the session root R, the git root of the input cwd (else the cwd)? With no usable cwd: an absolute, ~, drive-relative, or .. target?"}
  T1 -->|yes| DENY
  T1 -->|no| T2{"Hidden or auto-loaded name, relative to R?"}
  T2 -->|yes| DENY
  T2 -->|no| T3{"Exactly docs/task-plans/task-plan-*.md relative to R?"}
  T3 -->|yes| OK
  T3 -->|no| DENY
  G -->|developer| V{"Any form matches a test glob?"}
  V -->|yes| DENY
  V -->|no| OK
  G -->|developer-tester| X1{"Innermost form hidden or auto-loaded name?"}
  X1 -->|yes| DENY
  X1 -->|no| X2{"Any form matches a test glob?"}
  X2 -->|yes| OK
  X2 -->|no| DENY
  G -->|"any other"| OK
```

**Note:** The `.mmd` source is the record and no PNG is committed. Render with `mmdc -i specs/spec-hooks-fsa-write-bar-flow.mmd -o specs/spec-hooks-fsa-write-bar-flow.png`.

### Requirement: Calls the bar judges

The `fsa-write-bar` hook SHALL judge a Write, Edit, MultiEdit, or NotebookEdit call only when its `agent_type` starts with `assist-plugin:` or its `agent_id` is a non-empty string, except that it SHALL apply the all-callers rules for the confirmation store's `confirmations.jsonl` (Requirement: Confirmation store protected from writes) and for the session purpose record (Requirement: Governance configuration and purpose record protected) to every caller, the main session included, before the agent gate; an `assist-plugin:<name>` agent's rules otherwise reach a main session only when that session was started with `--agent assist-plugin:<name>`.

**Requirement refs:** FR-113, FR-112, UR-019, FR-242, FR-245, FR-247
**Status:** Built
**Source:** `evaluate` in `hooks/impl/fsa-write-bar.js`; `DECISIONS.md`, 2026-10-16, "A non-plugin --agent main session is a main session"

A main session started with `--agent` carries an `agent_type` and no `agent_id`. With an `assist-plugin:` type it is judged by that agent's rules (and by the limits and protected paths); with any other type it is a main-session call and is allowed, except for the two all-callers records. `DECISIONS.md`, 2026-10-16, "A non-plugin --agent main session is a main session", decides that second case, refining the 2026-10-13 entry "Protected-path guard covers every subagent", and FR-112 states it.

#### Scenario: Main session

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `DECISIONS.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output

#### Scenario: Main session started as an assist-plugin agent

- **GIVEN** a main session started with `--agent assist-plugin:developer` writes `src/auth_test.go`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it by the `developer` rules

#### Scenario: Main session started as another agent

- **GIVEN** a call with `agent_type` `my-main-agent` and no `agent_id` writes `<project>/.agent/main-plan/x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output (FR-112)

### Requirement: Path limits

The hook SHALL deny every judged call whose path is longer than 4096 characters or holds a NUL character.

**Requirement refs:** FR-113, UR-019
**Status:** Built
**Source:** `evaluate` in `hooks/impl/fsa-write-bar.js`; `MAX_PATH_CHARS` and `testerDenial` in `hooks/lib/fsa-paths.js`

The check runs before the protected-path check, because the protected-path check cannot judge such a path and must not be bypassed through it.

#### Scenario: Over-long path

- **GIVEN** a subagent of another plugin, with an `agent_id`, writes a path of 5000 characters ending in `DECISIONS.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: NUL character

- **GIVEN** `assist-plugin:qa` writes `<project>/src/a` followed by NUL and `.ts`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

### Requirement: Project-relative path forms

The hook SHOULD judge a path inside the hook input's `cwd` or `CLAUDE_PROJECT_DIR` relative to that root, so a project under a directory named `tests` is not all test paths.

**Requirement refs:** FR-114, UR-019
**Status:** Built
**Source:** `rootsFor` in `hooks/impl/fsa-write-bar.js`; `normalize`, `matchGlob`, `relativeForms`, and `relativeTo` in `hooks/lib/fsa-paths.js`

Rules:
- Roots are the input `cwd` and `CLAUDE_PROJECT_DIR`, each when a non-empty string.
- Paths and roots are normalized: backslashes become slashes, then POSIX dot-segment normalization. A root contains a path when the path starts with the root plus `/`; a root that starts with a drive letter compares without regard to case.
- The forms of a path are its path relative to each root that contains it, without duplicates, or the normalized path alone when no root contains it. A relative path is judged as written.
- The innermost form is the path relative to the longest containing root.
- Test globs consider every form: `developer` is denied if any form matches; `developer-tester` needs one form that matches. Hidden-path and auto-loaded denials use the innermost form only, so a worktree under `<root>/.claude/worktrees/` is not hidden from its own `tests/` directory.
- Glob matching works on path segments, case-sensitively: `**/` is zero or more directories, a trailing `/**` is one or more segments, `*` is any run inside one segment. A path of more than 128 segments matches no glob.

#### Scenario: Project under tests

- **GIVEN** a project at `/work/tests/app` (the input `cwd`) and `developer` writes `/work/tests/app/src/main.ts`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Two roots

- **GIVEN** roots `/x/tests/proj` and `/x`, and `developer` writes `/x/tests/proj/tests/a.js`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, because a relative form matches a test glob

#### Scenario: Worktree under a hidden directory

- **GIVEN** roots `<project>` and `<project>/.claude/worktrees/w`, and `developer-tester` writes `<project>/.claude/worktrees/w/tests/a.test.js`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, because the innermost form `tests/a.test.js` is not hidden

### Requirement: Protected paths for every subagent

The hook SHALL deny every subagent call (an `agent_id` present, any plugin or built-in agent) and every call from a main session started with `--agent assist-plugin:<name>`, whose path in any form is under `**/.agent/main-plan/**` or has the file name `DECISIONS.md`, matched without regard to case, trailing dots or spaces, or a `:stream` suffix; a call whose `agent_type` lacks the `assist-plugin:` prefix and that carries no `agent_id` is a main-session call and is allowed.

**Requirement refs:** FR-112, UR-019, BR-012
**Status:** Built
**Source:** `evaluate` in `hooks/impl/fsa-write-bar.js`; `foldSegment` and `protectedRule` in `hooks/lib/fsa-paths.js`; `DECISIONS.md` (2026-10-13, Protected-path guard covers every subagent; 2026-10-16, A non-plugin --agent main session is a main session)

Folding of each path segment: cut at the first `:`, upper-case then lower-case (so U+017F and U+0131 fold as a case-insensitive file system folds them), strip trailing dots and spaces.

#### Scenario: Plan file

- **GIVEN** any subagent call with an `agent_id` writes `<project>/.agent/main-plan/plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it with the reason naming `**/.agent/main-plan/**`

#### Scenario: Spelling variants

- **GIVEN** `assist-plugin:developer` writes `decisions.md.`, `DECISIONS.md:stream`, or `Decisions.MD`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL deny all three

#### Scenario: Built-in agent

- **GIVEN** a `general-purpose` subagent (no plugin prefix, with an `agent_id`) writes `<project>/DECISIONS.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Similar names

- **GIVEN** `assist-plugin:developer` writes `<project>/.agent/main-plan.md` and `<project>/docs/DECISIONS.md.bak`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL allow both

#### Scenario: Main session started with a custom agent

- **GIVEN** a call with `agent_type` `my-main-agent` and no `agent_id`, from a main session started with `--agent my-main-agent`
- **WHEN** the hook evaluates a write to `<project>/DECISIONS.md` and an Edit of `<project>/.agent/main-plan/x.md`
- **THEN** the hook SHALL allow both with no output
- **AND** the hook SHALL deny the same writes when the call carries an `agent_id`

#### Scenario: Main session started as an assist-plugin agent

- **GIVEN** a main session started with `--agent assist-plugin:developer`, whose calls carry the `agent_type` `assist-plugin:developer` and no `agent_id`
- **WHEN** the hook evaluates a write to `<project>/DECISIONS.md` or to `<project>/.agent/main-plan/plan-x.md`
- **THEN** the hook SHALL deny it with the reason naming the matched rule

### Requirement: Confirmation store protected from writes

The `fsa-write-bar` hook SHALL protect the confirmation store, the directory `.agent/governance/confirmations/` of FR-242, with two rules: it SHALL deny a Write, Edit, MultiEdit, or NotebookEdit of `confirmations.jsonl` in that directory from every tool caller, the main session included, and it SHALL deny such a write of `pending.jsonl` from every subagent while allowing it from the main-session `/do` orchestrator.

**Requirement refs:** FR-245, FR-242, UR-075, NFR-031, NFR-036 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-245 (section 2.32) and FR-242 (section 2.29); task plan Step 2; `DECISIONS.md`, 2026-10-30, "PN-10 pending-action store split and token lifetime settled" and "Proposed governance file names and store paths approved (PN-8)"

The store is one of the six protected paths of FR-245, held as a directory with two files that carry different write rules. `confirmations.jsonl` is written only by the `UserPromptSubmit` confirmation-recording hook of FR-242, which writes with `fs` and so is not stopped by a tool-level deny; a Write, Edit, MultiEdit, or NotebookEdit of it is denied whatever the caller, so model or PR text cannot forge a confirmation through the main session. `pending.jsonl` holds the pending-action records that the main-session `/do` orchestrator (no `agent_id`) writes, so it stays writable by the main session and denied to every subagent. The entry lives in `hooks/lib/fsa-paths.js` beside the Write guard lists markdown and is kept identical under `check-fsa-tables.js --check`. A subagent Bash command that writes either file is denied by Requirement: Shell write path to protected paths.

#### Scenario: Subagent write to confirmations.jsonl denied

- **GIVEN** any subagent call with an `agent_id` writes `.agent/governance/confirmations/confirmations.jsonl`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Main-session write to confirmations.jsonl denied

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `.agent/governance/confirmations/confirmations.jsonl`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, because only the `UserPromptSubmit` hook writes that file

#### Scenario: Subagent write to pending.jsonl denied

- **GIVEN** any subagent call with an `agent_id` writes `.agent/governance/confirmations/pending.jsonl`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Main-session write to pending.jsonl allowed

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `.agent/governance/confirmations/pending.jsonl`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output

#### Scenario: Read allowed

- **GIVEN** a subagent session reads `.agent/governance/confirmations/confirmations.jsonl`
- **WHEN** the hook evaluates it
- **THEN** the read SHALL be allowed, because the bar judges only the four write tools

### Requirement: Governance configuration and purpose record protected

The `fsa-write-bar` hook SHALL deny every subagent a Write, Edit, MultiEdit, or NotebookEdit of `.claude/settings.json` or `.agent/governance/profile.json`, SHALL deny a Write, Edit, MultiEdit, or NotebookEdit of the session purpose record from every tool caller, the main session included, and SHALL allow a read of any of the three.

**Requirement refs:** FR-245, FR-231, FR-243, FR-247, UR-075, NFR-036 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-245 (section 2.32); task plan Step 23 (`hooks/lib/fsa-paths.js` protected entries for `.claude/settings.json` and `.agent/governance/profile.json`, D-12) and Step 24 (the session purpose record path, protected from every tool caller as in Step 2); `DECISIONS.md`, 2026-10-28, "Compliance profile flags, enforced by default" (D-12) and "FERPA/HIPAA purpose capture, missing-purpose handling, and governance path protection" (D-2)

The six FR-245 protected paths are: `.claude/settings.json` and `.agent/governance/profile.json` (this requirement, D-12); the confirmation store `.agent/governance/confirmations/` (Requirement: Confirmation store protected from writes); `.agent/logs/governance/**` (Requirement: Shell write path to protected paths; spec-hooks-audit.md, Requirement: Protected store); the session purpose record (this requirement); and the rule-mode store `.agent/governance/rule-modes.json` (Requirement: Rule-mode store protected from subagents). The two configuration files are the adopter's own: the user applies a profile opt-out to the committed `.claude/settings.json` and maintains `.agent/governance/profile.json`, and the plugin never edits either (FR-243), so they are denied to every subagent (D-12) and left writable by the main session and the user. The session purpose record is denied to every tool caller, the main session included, because the `UserPromptSubmit` purpose-capture hook of FR-247 is its only writer and writes with `fs`, so model or file text cannot forge it through any tool, the same all-callers rule the confirmation store's `confirmations.jsonl` carries. The session purpose record is `.agent/governance/session-purpose.json`; the entry lives in `hooks/lib/fsa-paths.js` beside the Write guard lists markdown and is kept identical under `check-fsa-tables.js --check`. The shell-write route (Requirement: Shell write path to protected paths) covers all three without a further change, because its `Bash` judge reads `protectedRule()` from `hooks/lib/fsa-paths.js`, the same list the write-tool branches read.

#### Scenario: Subagent write to a configuration file denied

- **GIVEN** a subagent session with an `agent_id` writes `.agent/governance/profile.json` or `.claude/settings.json`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it
- **AND** the log SHALL hold a deny record

#### Scenario: Subagent read of a configuration file allowed

- **GIVEN** a subagent session reads `.agent/governance/profile.json`
- **WHEN** the hook evaluates it
- **THEN** the read SHALL be allowed, because the bar judges only the four write tools

#### Scenario: Main-session write to the purpose record denied

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes the session purpose record
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, because only the `UserPromptSubmit` purpose-capture hook writes that record

#### Scenario: Subagent write to the purpose record denied

- **GIVEN** any subagent call with an `agent_id` writes the session purpose record
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Main-session write to a configuration file allowed

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `.claude/settings.json`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output, because the subagent-only rule does not judge the main session and the user applies a profile opt-out

### Requirement: Rule-mode store protected from subagents

The `fsa-write-bar` hook SHALL deny every subagent a Write, Edit, MultiEdit, or NotebookEdit of the rule-mode store `.agent/governance/rule-modes.json` and SHALL allow a read, leaving the store writable by the main session, so a hook, the `/do` orchestrator, or the user-run `scripts/promote-rule.js` may write it.

**Requirement refs:** FR-245, FR-238, UR-075, NFR-036 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-245 (section 2.32: "the rule-mode store (the store that holds the advisory or blocking mode of each check, FR-238)"); task plan Step 32 (`hooks/lib/fsa-paths.js` and the Write guard lists protect the store); `DECISIONS.md`, 2026-10-28, "FERPA/HIPAA purpose capture, missing-purpose handling, and governance path protection" (D-2) and `DECISIONS.md`, 2026-10-30, "Proposed governance file names and store paths approved (PN-8)"

The rule-mode store is the sixth of the six FR-245 protected paths (Requirement: Governance configuration and purpose record protected lists all six). The store carries a subagent-only deny, the same caller scope as the two governance configuration files, not the all-callers deny the confirmation store's `confirmations.jsonl` and the session purpose record carry: a hook, the orchestrator, or the user-run `promote-rule.js` writes it (spec-hooks-code-scan.md, Requirement: Rule-mode store governs advisory versus blocking), so only a subagent is denied. The entry is `RULE_MODES_GLOB` in `hooks/lib/fsa-paths.js`, beside the Write guard lists markdown and is kept identical under `check-fsa-tables.js --check`. The shell-write route (Requirement: Shell write path to protected paths) covers the store without a further change, because its `Bash` judge reads `protectedRule()` from `hooks/lib/fsa-paths.js`, the same list the write-tool branches read.

#### Scenario: Subagent write to the rule-mode store denied

- **GIVEN** a subagent session with an `agent_id` writes `.agent/governance/rule-modes.json`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it
- **AND** the log SHALL hold a deny record

#### Scenario: Main-session write to the rule-mode store allowed

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `.agent/governance/rule-modes.json`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output, because a hook, the orchestrator, or the user-run `promote-rule.js` writes the store

#### Scenario: Subagent read of the rule-mode store allowed

- **GIVEN** a subagent session reads `.agent/governance/rule-modes.json`
- **WHEN** the hook evaluates it
- **THEN** the read SHALL be allowed, because the bar judges only the four write tools

#### Scenario: Shell write to the rule-mode store denied

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `echo '{}' > .agent/governance/rule-modes.json` or `sed -i 's/advisory/blocking/' .agent/governance/rule-modes.json`
- **THEN** the hook SHALL deny each command through the shell-write route, because the target is on the protected list

### Requirement: decisions/** is orchestrator-only

The `fsa-write-bar` hook SHALL deny every subagent, from any plugin, a Write, Edit, MultiEdit, or NotebookEdit of `decisions/**` under the project root, matched on the same rules as `DECISIONS.md` in Requirement: Protected paths for every subagent; the `Bash` registration SHALL deny a subagent shell command that writes `decisions/**` through redirection, `tee`, `sed -i`, `cp`, `mv`, or `rm`, and SHALL allow a shell read of those paths; and the `## Write guard lists` section of `rules/assist-plugin-rule.md` SHALL name `decisions/**` as a protected glob so `check-fsa-tables.js --check` covers it.

**Requirement refs:** FR-328, FR-112, FR-113, FR-114, FR-128, FR-180, FR-223, UR-019, UR-064 | **Status:** Built | **Source:** FR-328 in `docs/requirements/FR-NFR-assist-plugin.md`; FR-223 (Requirement: Shell write path to protected paths); the per-decision layout is in spec-decisions-layout.md

`decisions/**` joins `PROTECTED_GLOBS` in `hooks/lib/fsa-paths.js` beside the Write guard lists markdown and is kept identical under `check-fsa-tables.js --check` (FR-128, FR-180), so `protectedRule()` denies a subagent write of a `decisions/` path and the shell-write route (Requirement: Shell write path to protected paths) denies a subagent `Bash` write of it; a shell read stays allowed (the rule FR-223 states for `DECISIONS.md`).
The main session stays unjudged (FR-113), so the `/do` orchestrator and the user write `decisions/**` and run the one-time migration (spec-decisions-layout.md); the append-only invariant that an existing decision file is never modified is a decisions-layout behavior rule, not a hook rule (spec-decisions-layout.md, Requirement: New decisions are written as per-decision files).
Scope: `decisions/**` is read relative to the project root (FR-114), so it names the repository-root governance decisions directory; a `decisions` folder deeper in the tree, such as an application's own `src/decisions/`, is outside this requirement as written.
Recorded effect: a project that keeps its own root-level `decisions/` folder of design notes would see its subagents denied a write there, the same limit a file named `DECISIONS.md` carries.

#### Scenario: Subagent Write

- **GIVEN** a subagent call with an `agent_id` writes `decisions/20261213-01-example.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Subagent shell write

- **GIVEN** a subagent runs `echo x > decisions/index.md` or `sed -i 's/a/b/' decisions/20261213-01-example.md`
- **WHEN** the Bash registration evaluates each command
- **THEN** the hook SHALL deny each

#### Scenario: Subagent shell read

- **GIVEN** a subagent runs `cat decisions/index.md`
- **WHEN** the Bash registration evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Orchestrator write

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `decisions/20261213-01-example.md` while `/do` records a decision
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output (FR-113)

#### Scenario: Spelling variant

- **GIVEN** a subagent writes `Decisions/x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, folded the same way as `DECISIONS.md`

#### Scenario: Deeper decisions folder is outside

- **GIVEN** a subagent with an `agent_id` writes `src/decisions/notes.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL NOT deny it by this rule, because `decisions/**` is read relative to the project root

#### Scenario: Guard list drift

- **GIVEN** `hooks/lib/fsa-paths.js` names `decisions/**` and the Write guard lists markdown does not
- **WHEN** `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` runs
- **THEN** it SHALL exit 1

### Requirement: .agent/review/** is orchestrator-only

The `fsa-write-bar` hook SHALL deny every subagent, from any plugin, a Write, Edit, MultiEdit, or NotebookEdit of `**/.agent/review/**`, the findings-artifact directory that `/do` writes, matched on the same rules as `**/.agent/main-plan/**` in Requirement: Protected paths for every subagent; the `Bash` registration SHALL deny a subagent shell command that writes `**/.agent/review/**` through redirection, `tee`, `sed -i`, `cp`, `mv`, or `rm`, and SHALL allow a shell read of those paths; and the `## Write guard lists` section of `rules/assist-plugin-rule.md` SHALL name `**/.agent/review/**` as a protected glob so `check-fsa-tables.js --check` covers it.

**Requirement refs:** FR-317, FR-112, FR-113, FR-114, FR-128, FR-180, FR-223, UR-019, UR-064 | **Status:** Built | **Source:** FR-317 (the hook-enforcement amendment); `DECISIONS.md`, 2026-12-13, "Hook-enforce the findings artifact directory (OWASP-for-LLM gate follow-on)"; FR-223 (Requirement: Shell write path to protected paths); the writer side is in spec-orchestration-dispatch.md, Requirement 19

`**/.agent/review/**` joins `PROTECTED_GLOBS` in `hooks/lib/fsa-paths.js` beside the Write guard lists markdown and is kept identical under `check-fsa-tables.js --check` (FR-128, FR-180), so `protectedRule()` denies a subagent write of a path under `.agent/review/` and the shell-write route (Requirement: Shell write path to protected paths) denies a subagent `Bash` write of it; a shell read stays allowed.
The directory is one of the protected directories of the shell-write route (Requirement: Shell write path to protected paths), so a `cp` or `mv` of a new file into `.agent/review/` is denied as it is for `**/.agent/main-plan/`.
The main session stays unjudged (FR-113), so the `/do` orchestrator, the sole writer of the findings artifact `.agent/review/findings-<step-id>-<gate>.md`, writes and removes it (spec-orchestration-dispatch.md, Requirement 19).
The directory re-enters the orchestrator context after a compaction, the same context class as `.agent/main-plan/`, so it takes the same subagent denial (the same decision).
A reviewer or fix agent returns its report in its final message and writes nothing under `.agent/review/`, so the added denial changes no valid workflow (the same decision).
Scope: the glob matches the folder `.agent/review/` at any root, as `**/.agent/main-plan/**` does, and not the `.agent/pr-review/` folder of the PR-file flow or a file named `.agent/review.md`.

#### Scenario: Subagent Write

- **GIVEN** a subagent call with an `agent_id`, from any plugin or a built-in agent, writes `<project>/.agent/review/findings-s3-security.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Reason names the rule

- **GIVEN** `assist-plugin:qa` writes `<project>/.agent/review/findings-s3-security.md`
- **WHEN** the hook denies it
- **THEN** the reason SHALL contain `no subagent writes **/.agent/review/**`

#### Scenario: Subagent shell write

- **GIVEN** a subagent with an `agent_id` runs `echo x > .agent/review/findings-s3-security.md`, `sed -i 's/a/b/' .agent/review/findings-s3-security.md`, `rm .agent/review/findings-s3-security.md`, or `cp /tmp/x .agent/review/`
- **WHEN** the Bash registration evaluates each command
- **THEN** the hook SHALL deny each

#### Scenario: Subagent shell read

- **GIVEN** a subagent runs `cat .agent/review/findings-s3-security.md`
- **WHEN** the Bash registration evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Orchestrator write

- **GIVEN** the main session (no `agent_type`, no `agent_id`) writes `<project>/.agent/review/findings-s3-security.md` while `/do` records a gate's findings
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it with no output (FR-113)

#### Scenario: Spelling variant

- **GIVEN** a subagent writes `<project>/.agent/Review/findings-s3-security.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, folded the same way as `**/.agent/main-plan/**`

#### Scenario: Similar names

- **GIVEN** `assist-plugin:developer` writes `<project>/.agent/review.md` and `<project>/.agent/pr-review/pr-12.diff`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL allow both

#### Scenario: Guard list drift for the findings-artifact glob

- **GIVEN** `hooks/lib/fsa-paths.js` names `**/.agent/review/**` and the Write guard lists markdown does not
- **WHEN** `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` runs
- **THEN** it SHALL exit 1

### Requirement: .agent/context/** and `record` runs are main-session only

The `fsa-write-bar` hook SHALL deny every subagent a write of `**/.agent/context/**`, by write tool and by shell, and a `Bash` `record` run, as spec-run-context.md, Requirement 15, defines both.

**Requirement refs:** FR-418, FR-112, FR-113, FR-128, FR-180, FR-223, UR-013, UR-019, UR-064
**Status:** Built
**Source:** FR-418 in `docs/requirements/FR-NFR-run-context.md`; FR-223 in `docs/requirements/FR-NFR-harness-governance.md`; `decisions/20270101-19-the-write-bar-denies-store-writes-and-record-mode.md`

- The glob joins `PROTECTED_GLOBS` in `hooks/lib/fsa-paths.js`, so the matching, main-session, and shell rules of `**/.agent/main-plan/**` apply to it, the protected-directory rule and Requirement: Redirections and directory copies do not hide a protected path included.
- A `record` run is a command in which one word, after path normalization, has the last segment `run-context.js` or `run-context`, and the next word is `record`.
  The name without `.js` counts because Node also starts a script named without its extension.
- Case folds as for protected paths.
- A wildcard or a brace group in either word counts when it could spell the name, and one brace group may spell both words.
  A mode word made only of wildcards that could spell `record` counts, one made only of variables does not, and a script word over the path limit counts as the script.
- The `record` test is skipped for a command whose program is `grep`, `ls`, or `cat`, so the search `grep -rn run-context *` stays allowed.
  A command inside a substitution of such a command is still tested.
- The `record` test reads the same parts and inner commands as the shell route, after redirections are removed, so a redirection between the two words does not hide the run.
- A `record` run is in the guarded class that fails closed (NFR-028); a script name written with a wildcard may fall outside that class, as a protected name does, and is then denied only by a judge that finishes.
- A `record` denial uses the Bash reason of Requirement: Deny reasons, with `run-context.js record` as the target and `**/.agent/context/**` as the rule.
- Shell reads of the folder, a `pull` run, and a report script run name no denied target and are allowed.

#### Scenario: Subagent store write

- **GIVEN** a subagent of any plugin writes `<project>/.agent/context/plan-x/entries.jsonl` with Write, or runs `echo x >> .agent/context/plan-x/entries.jsonl` or `cp /tmp/x .agent/context/plan-x/`
- **WHEN** the hook evaluates each call
- **THEN** the hook SHALL deny each with a reason that names `**/.agent/context/**`

#### Scenario: Subagent `record` run

- **GIVEN** a subagent runs `node "<plugin root>/scripts/run-context.js" record --root '<root>' --run plan-x`, alone, in a chained command, or inside `bash -c`
- **AND** it runs the same command with `2>&1`, `>&2`, `&>/dev/null`, `>|/tmp/log`, `{fd}>/tmp/log`, or `> >(cat)` between the script and `record`
- **AND** it runs the same command with the script named `run-context`, `run-contex?.js`, or `./run-context.js/../run-context.js`, or with `{record,--root}` in place of `record --root`
- **WHEN** the Bash registration evaluates each command
- **THEN** the hook SHALL deny each

#### Scenario: Allowed subagent calls

- **GIVEN** a subagent runs `cat .agent/context/plan-x/entries.jsonl`, the search `grep -rn run-context *`, the `pull` mode of the context script with or without `2>&1`, or the report script with an allowlisted test command
- **WHEN** the Bash registration evaluates each command
- **THEN** the hook SHALL allow each

#### Scenario: Main-session `record` run

- **GIVEN** the main session runs the `record` mode or writes `<project>/.agent/context/plan-x/input.json`
- **WHEN** the hook evaluates each call
- **THEN** the hook SHALL allow each with no output (FR-113)

#### Scenario: `record` check throws

- **GIVEN** the `Bash` judge throws on a subagent's `record` run
- **WHEN** the runtime takes the failure path
- **THEN** the hook SHALL deny the command

### Requirement: Shell write path to protected paths

The `fsa-write-bar` hook SHALL deny a subagent `Bash` command (an `agent_id` present) that writes a protected path through output redirection (`>`, `>>`, `>|`, or `N>`), `tee`, `sed -i`, `cp`, `mv`, `rm`, `unlink`, `rmdir`, `shred`, `truncate`, `touch`, `dd of=`, `install`, `ln`, `curl -o`, `wget -O`, or `perl -i`, extracting the write targets from the command, and SHALL allow a shell read of a protected path (for example `cat DECISIONS.md`). The protected paths it enforces by this route are those on the shared protected list: `**/.agent/main-plan/**`, `**/.agent/review/**`, `**/.agent/context/**`, `decisions/**`, `DECISIONS.md`, `**/.agent/logs/governance/**` (the audit log), the confirmation store `.agent/governance/confirmations/` (both `confirmations.jsonl` and `pending.jsonl`), `.claude/settings.json`, `.agent/governance/profile.json`, the session purpose record, and the rule-mode store. A path added to that list is covered without a change to this requirement, because the `Bash` judge reads `protectedRule()` from `hooks/lib/fsa-paths.js`, the same list the write-tool branches read.

**Requirement refs:** FR-223, FR-245, UR-064, UR-075, NFR-028, NFR-036 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-223 (section 2.10) and FR-245 (section 2.32); task plan Step 15 (`hooks/impl/fsa-write-bar.js` judges `Bash`, `hooks/lib/shell-writes.js` extracts the targets, the `Bash` matcher entry in `hooks/hooks.json`); `DECISIONS.md`, 2026-10-28, "FERPA/HIPAA purpose capture, missing-purpose handling, and governance path protection" (D-2)

The hook judges each lexed part on its own, as the Bash guards do, so a protected target inside any part of a chained command is denied.
The judge recurses into `eval`, `sh -c`, `bash -c`, a heredoc fed to a shell, and command substitution, judging each inner command the same way.
A `cp` or `mv` whose last argument is a directory is judged against that directory for a single source, for multiple sources, and for the `cp -t DIR` form, so a write of a new file into a protected directory is caught even when the file name is not spelled out in the command.
A `cp`, `mv`, `install`, or `ln` whose destination is a protected directory is denied whatever the new file's name (`protectedDirectoryRule`). Every other write is judged by its target path, so a redirection, `tee`, `touch`, or a copy that names a file in the confirmation store other than its two named files is not denied; the protected directories are the confirmation store (`.agent/governance/confirmations/`), `**/.agent/main-plan/`, `**/.agent/review/`, `**/.agent/context/`, `decisions/`, and the governance log directory (`**/.agent/logs/governance/`).
This check covers a destination that is certainly a directory (after `-t`, with a trailing slash, or as `.` or `..`) or is one on disk.
Requirement: Redirections and directory copies do not hide a protected path judges the destination by name, and adds whole-directory copies, commands split by a redirection or a process substitution, brace groups, shortened options, `ln` with one operand, and commands that cannot be read.
A command too long or too deeply nested to read is denied.
FR-223 belongs to the NFR-028 security-critical class: when the `Bash` judge throws, times out, or cannot read its configuration and the classifier (`guardedClass`) assigns the call to the guarded class, the runtime denies through the `failClosedFor(input)` branch of Requirement: Failure path in spec-hooks-platform.md, and a call outside the class still proceeds.
The classifier decodes `\x`, `\u`, `\U`, and octal escapes before matching, so an escaped protected path still puts the call in the guarded class.
The decision is logged to the governance audit log (NFR-026; spec-hooks-audit.md).
Known limits, recorded and not closed (FR-NFR-harness-governance.md section 4): a command built from a variable, a command string run by another program, a script piped into a shell, symlinks (not resolved), PowerShell write verbs (`Set-Content`, `Out-File`, `Move-Item`), the main session (not judged; only a subagent `Bash` call with an `agent_id` is), a directory above a protected path that the command names only as `.` or a variable (`rm -rf .`), a target made only of wildcards (`rm -rf *`), and a same-command `mkdir DIR && cp ... DIR` time-of-check-to-time-of-use case where the destination directory does not exist at judge time.
The last limit does not cover a destination that names a protected directory, or a directory copy to one above a protected path.
The reader of shell text is not Bash, and the limits that `rules/assist-plugin-rule.md` lists for the route and for that reader (Shell Write Path, Known limits) stand, recorded and not closed.

#### Scenario: Shell append to DECISIONS.md

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `echo "approved" >> DECISIONS.md`
- **THEN** the hook SHALL deny the command

#### Scenario: Shell read allowed

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cat DECISIONS.md`
- **THEN** the hook SHALL allow the command, because no write target is extracted

#### Scenario: Shell write to the governance audit log

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `sed -i 's/deny/allow/' .agent/logs/governance/audit.jsonl`, `tee -a .agent/logs/governance/audit.jsonl`, or `rm .agent/logs/governance/audit.jsonl`
- **THEN** the hook SHALL deny each command, because the write target is under `**/.agent/logs/governance/**`

#### Scenario: Shell write to the confirmation store

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp /tmp/forged .agent/governance/confirmations/confirmations.jsonl` or `mv x .agent/governance/confirmations/pending.jsonl`
- **THEN** the hook SHALL deny each command, because the destination is in the protected confirmation store

#### Scenario: Shell write to an unprotected path

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `echo x >> src/notes.txt`
- **THEN** the hook SHALL allow the command, because `src/notes.txt` is on no protected list

#### Scenario: Variable-built command not caught

- **GIVEN** a subagent session with an `agent_id` and the command `F=DECISIONS.md; echo x >> "$F"`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, a recorded known limit, because the write target is built from a variable

### Requirement: Redirections and directory copies do not hide a protected path

The shell route of the `fsa-write-bar` hook SHALL deny a subagent `Bash` command that writes a protected path or runs `record`, whatever redirection, process substitution, brace group, or shortened option it holds, a `cp`, `mv`, `install`, or `ln` command of a form in the table below, and a command it cannot read whose text names a protected path.

**Requirement refs:** FR-223, FR-245, FR-418, UR-064, NFR-028
**Status:** Built
**Source:** FR-223 in `docs/requirements/FR-NFR-harness-governance.md`; `decisions/20270101-33-release-2-fixes-the-shipped-write-bar-gaps.md`

The requirement holds for every path on the protected list of Requirement: Shell write path to protected paths.

Redirections:
- A `&` or `|` inside a redirection operator (`>&`, `<&`, `&>`, `&>>`, `>|`, with or without a descriptor) does not end a part, so the words on both sides belong to one command.
- An unquoted process substitution, `<(...)` or `>(...)` up to its matching parenthesis, does not end a part.
  It is one word, or the operand of the operator before it, and stands for a `/dev/fd` path.
  Its inner text is judged as a command of its own.
- A `{name}` directly before `>` or `<` belongs to the redirection and is not a word.
- The operator and its operand are removed before the program's arguments and the `record` words are read.
  The operand of an output operator (`>`, `>>`, `>|`, `>&`, `&>`, `&>>`, and `<>`, which opens the file for writing too) is still judged as a write target when it names a file.
  The operand of an input operator (`<`, `<&`, `<<<`) is not, so `cat < DECISIONS.md` stays allowed.
- `;`, a line break, `|`, `|&`, `||`, `&&`, a parenthesis outside a process substitution, and a `&` outside an operator still end a part, so `echo x 2>&1 | tee out.log` stays allowed.
- Only the write bar's reading changes: the other Bash guards that share `hooks/lib/shell-lex.js` keep theirs.

Words, for every program the shell route reads:
- An unquoted brace group is read as the words it expands to, in order, each judged in its own place, so `tee {DECISIONS.md,/tmp/y}` and `cp {/tmp/x,DECISIONS.md}` are denied.
- A long option counts in every shortened form that could be it: `--par`, `--target-dir`, and `--in-pl` and `--expr` of `sed`.

Commands that cannot be read:
- A command is unclear in any of these cases:
  - A quote, a substitution, or a process substitution is not closed.
  - A substitution or a process substitution holds a `case`, whose patterns end in an unpaired parenthesis.
  - An opening parenthesis, neither quoted nor escaped, is joined to the text of a word, as in `cp /tmp/@(x) DECISIONS.md`, other than in `$(`, `<(`, `>(`, `name()` at a command position, or an assignment `name=(`.
  - Its brace groups expand to more than 1,024 words (proposed).
  - The delimiter line of a here-document never comes, or a here-document still waits for its body when a substitution opens a line or closes.
  - The end of a `(( ))` or `$[ ]` cannot be told, because it holds a single quote, a backslash, a quoted text or substitution that cannot itself be read, or over 1,000 characters.
- An unclear command is still judged by every other rule of the shell route, and the text check below only adds denials.
- An unclear command is also denied when its text names, or could spell, a protected path, `.agent`, `.claude`, or a `record` run.
  A wildcard or expansion counts here only when the matching part holds a literal character, so an expansion alone, such as `"$b"`, spells nothing.
  The text check decodes ANSI-C escapes, joins continued lines, reads an extglob or brace group as any text, and counts a bare `decisions` after a `cp`, `mv`, `install`, or `ln`.
- Comments, closed quotes, and here-document bodies are text, so an apostrophe or a parenthesis in one does not make a command unclear.
- A command that takes over 1.5 seconds to read, or whose brace expansion, targets, or copy source and destination pairs exceed the work limits, is denied outright, whatever it names.

Shell syntax:
- `<<` inside `(( ))`, `$(( ))`, `$[ ]`, or an array subscript at a command position is a shift and starts no here-document.
- `function NAME` and `coproc` are skipped before the program word.
- A `cd` into `.agent`, `.claude`, or `decisions` through a variable path is followed, and a wildcard `cd` operand stays a pattern.

Directory copies:
- A directory is above a protected path when it lies on the way to one: `.agent/`, `.agent/governance/`, `.agent/logs/`, `.claude/`, the project root, and every directory that holds the project root.
- The place of a source is the path it takes in the destination: the destination plus the source's last segment, or plus the whole source path with `--parents`.
- Names match as for other shell targets: case folds, and a wildcard or expansion counts when it could spell the name and the matching part of the path holds a literal character.
- An `ln` with one operand and no `-t` has the destination `.`, where it makes the link.
- A destination counts as a directory when it is certain to be one (after `-t`, with a trailing slash, or as `.` or `..`), when it is one on disk, or when it holds a wildcard or an expansion and could spell a directory above a protected path.
  In the last case form 4 also reads it as a new name.
- A destination made only of wildcards or an expansion, with no trailing slash, is read as the project root in form 2, so `cp -r /tmp/x/.agent "$ROOT"` is denied and `cp settings.json "$OUT"` stays allowed.

| # | Denied form | Example |
|---|---|---|
| 1 | The destination names a protected directory, judged by name with no disk check | `cp -r /tmp/x .agent/context`, `ln -s /tmp/x .agent/main-plan` |
| 2 | The place of a source is a protected path, a protected directory, or a directory above a protected path, and the destination counts as a directory | `cp -r /tmp/x/confirmations .agent/governance/`, `cp -r /tmp/x/.agent .`, `ln -sf /tmp/x/DECISIONS.md`, `cp /tmp/x/settings.json .claud?` |
| 3 | A `cp` source brings its contents, because it ends in `/`, `.`, or `..` (BSD `cp` copies the contents of `DIR/`), and the destination is above a protected path | `cp -r /tmp/x/. .agent/` |
| 4 | A source takes the destination's own place, and the destination is above a protected path: with `-T` or `--no-target-directory`, or in a recursive `cp`, `mv`, or `ln` to a destination that is not a directory on disk | `cp -rT /tmp/x .agent`, `mv /tmp/x .agent` while `.agent` does not exist |
| 5 | `--parents` is used, and the place of a source is a protected path, a protected directory, or a directory above a protected path | `cd /tmp/x && cp -r --parents .agent/context <root>/` |

- A copy of a named file, or of a directory with another name, into a directory above a protected path stays allowed: `cp a.json .claude/` and `cp -r skills .claude/`.
- A `mv`, `install`, or `ln` source that ends in `/` is judged by its last segment under form 2, so `mv skills/ .claude/` and `ln -s ../skills/ .claude/` stay allowed.
- The rules read names only, never what a source directory holds, so `cp -r /tmp/x out/` is allowed whatever `/tmp/x` holds.
- In forms 3 and 4, a project root that the command names only as `.` or a variable stays a recorded limit (Requirement: Shell write path to protected paths).
  Forms 2 and 5 deny such a command, because the place of its source names the protected path.
- A denial uses the Bash reason of Requirement: Deny reasons and names a protected rule that the path matches or leads to.

#### Scenario: Redirection before a protected target

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp /tmp/x 2>&1 DECISIONS.md`, `cp /tmp/x &>/dev/null decisions/x.md`, `cp /tmp/x >&2 .claude/settings.json`, or `cp /tmp/x >|/tmp/log .agent/review/f.md`
- **THEN** the hook SHALL deny each command

#### Scenario: Process substitution or read-write redirection

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp <(echo x) DECISIONS.md`, `cp /tmp/x 2> >(cat) DECISIONS.md`, `echo x 1<>DECISIONS.md`, or `echo x > >(tee DECISIONS.md)`
- **THEN** the hook SHALL deny each command

#### Scenario: Brace group or shortened option

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `tee {DECISIONS.md,/tmp/y}`, `cp {/tmp/x,DECISIONS.md}`, `sed --in-pl 's/a/b/' DECISIONS.md`, or `sed --in-pl --expr='s/a/b/' DECISIONS.md`
- **THEN** the hook SHALL deny each command

#### Scenario: Command that cannot be read

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp <(case a in a) echo x;; esac) DECISIONS.md` or `cp /tmp/@(x) DECISIONS.md`
- **THEN** the hook SHALL deny each command
- **AND** it SHALL allow the same commands with `out.txt` in place of `DECISIONS.md`

#### Scenario: Unclear command with a protected write target

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cd decisions && echo "$(case a in a) echo x;; esac)" > index.md`
- **THEN** the hook SHALL deny the command, because its redirection target is `decisions/index.md`

#### Scenario: Unclear command that names no protected path

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `[[ "$b" =~ ^(main|dev)$ ]] && echo ok`
- **THEN** the hook SHALL allow the command

#### Scenario: Split command for every protected path

- **GIVEN** a subagent session and, in turn, one path for each entry of the protected list, `confirmations.jsonl` and `pending.jsonl` included
- **WHEN** it runs `tee 2>&1 <path>` for each
- **THEN** the hook SHALL deny each command

#### Scenario: Directory copied under a protected name

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp -r /tmp/x/confirmations .agent/governance/`, `cp -r /tmp/x/context .agent/`, `mv /tmp/x/governance .agent/logs/`, `cp -r /tmp/x/.agent <root>/`, `cp -r /tmp/x/.agent .`, or `cp -r /tmp/x/.agent "$ROOT"`
- **THEN** the hook SHALL deny each command

#### Scenario: Link with one operand or wildcard destination

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `ln -sf /tmp/x/DECISIONS.md` or `cp /tmp/x/settings.json .claud?`
- **THEN** the hook SHALL deny each command
- **AND** it SHALL allow `ln -s ../node_modules`

#### Scenario: Directory contents copied above a protected path

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp -r /tmp/x/. .agent/`, `cp -r /tmp/x/. .agent/governance/`, `cp -r /tmp/x/. .claude/`, or `cp -r /tmp/x/. <root>/`
- **THEN** the hook SHALL deny each command

#### Scenario: Protected directory that does not exist yet

- **GIVEN** a subagent session in a project with no `.agent/context` and no `decisions` directory
- **WHEN** it runs `cp -r /tmp/x .agent/context`, `ln -s /tmp/x .agent/context`, `mv /tmp/x decisions`, or `mkdir -p .agent/context && cp /tmp/x .agent/context`
- **THEN** the hook SHALL deny each command

#### Scenario: Source takes the destination's place

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cp -rT /tmp/x .agent`, or runs `mv /tmp/x .agent` in a project with no `.agent` directory
- **THEN** the hook SHALL deny each command

#### Scenario: Copy that keeps the source path

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `cd /tmp/x && cp --parents .agent/context/plan-x/entries.jsonl <root>/` or `cd /tmp/x && cp -r --parents .agent/main-plan <root>/`
- **THEN** the hook SHALL deny each command

#### Scenario: Commands that stay allowed

- **GIVEN** a subagent session with an `agent_id`
- **WHEN** it runs `echo x 2>&1 | tee out.log`, `cat DECISIONS.md 2>&1 | head -n 3`, `cp a b & cat DECISIONS.md`, `cp a.json .claude/ 2>&1`, `cp -r skills .claude/`, or `cp -r /tmp/x/. out/`
- **AND** it runs `cat < DECISIONS.md`, `diff <(sort DECISIONS.md) out.txt`, `mv skills/ .claude/`, `ln -s ../skills/ .claude/`, or `cp settings.json "$OUT"`
- **AND** it runs `git commit -m "$(cat <<'EOF' ... EOF)"` with a here-document body that holds an apostrophe and names `DECISIONS.md`
- **THEN** the hook SHALL allow each command

#### Scenario: Judge throws on a split command

- **GIVEN** the `Bash` judge throws on a subagent's `cp /tmp/x 2>&1 DECISIONS.md`
- **WHEN** the runtime takes the failure path
- **THEN** the hook SHALL deny the command (NFR-028)

### Requirement: Chain agents

The hook SHALL deny `assist-plugin:requirements-gatherer` and `assist-plugin:solutions-architect` any path whose innermost form has a segment that starts with a dot, or whose file name, folded, is `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md`.

**Requirement refs:** FR-111, UR-019, BR-006
**Status:** Built
**Source:** `CHAIN_AGENTS` and `evaluate` in `hooks/impl/fsa-write-bar.js`; `AUTO_LOADED` and `testerDenial` in `hooks/lib/fsa-paths.js`; `DECISIONS.md` (2026-10-13, Narrow the hidden-path bar)

Other `assist-plugin` agents (`devops`, `worker`, `qa`, `general-purpose`, `planner`, and the rest) keep dot-path and auto-loaded-file writes, because CI and config files are their work; only the limits and protected paths apply to them.

#### Scenario: Auto-loaded file

- **GIVEN** `requirements-gatherer` writes `CLAUDE.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Hidden settings file

- **GIVEN** `requirements-gatherer` writes `<project>/.claude/settings.local.json`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Spec file

- **GIVEN** `solutions-architect` writes `<project>/specs/spec-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: CI agent unaffected

- **GIVEN** `devops` writes `.github/workflows/ci.yml`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

### Requirement: Task-planner write scope in docs/task-plans/

The hook SHALL deny `assist-plugin:task-planner` any path other than a `task-plan-*.md` file directly under `docs/task-plans/` of the session root, which is the git root of the hook input's `cwd` (a worktree uses its own root; outside a git repository, the `cwd`), and any hidden path or auto-loaded file name; when the hook input has no usable `cwd`, the only allowed target is a plain relative `docs/task-plans/task-plan-*.md` path, and absolute, `~`, drive-relative, and `..` targets are denied.

**Requirement refs:** FR-186, FR-110, FR-319, UR-019, UR-037, BR-012
**Status:** Built
**Source:** FR-186 and FR-319 in `docs/requirements/FR-NFR-assist-plugin.md`; `DECISIONS.md`, 2026-10-16, "1.11.1 design points for root notes, change check, and grants" (the no-`cwd` rule), "docs/requirements/ and docs/task-plans/ resolve against the session's git root", and "Requirements in docs/requirements/, task plans in docs/task-plans/" (task plans go to `docs/task-plans/`; task-planner writes only `docs/task-plans/task-plan-*.md`; root-level plans in older projects stay and are read, and a rework writes a new file in `docs/task-plans/`); `judgePlanner` in `hooks/impl/fsa-write-bar.js`; `hooks/lib/git-root.js`; `TASK_PLAN_GLOB` and `isTaskPlanFile` in `hooks/lib/fsa-paths.js`; `tests/hooks/fsa-write-bar-task-plans.test.js`

The rule covers the four write tools, Edit included (`task-planner` has the Edit tool, FR-319, for hunk fixes on the task plan): an Edit of a file directly under `docs/task-plans/` matching `task-plan-*.md` relative to the session root is allowed, and an Edit of any other path, a legacy root-level plan included, is denied with reason C-plan-scope or C-plan-outside.
The scenarios below hold for Edit as for Write.

Steps for a `task-planner` call, after the limit check and the protected-path check, whose forms are relative to the input `cwd` and `CLAUDE_PROJECT_DIR`:
1. **Session root R.** When the input `cwd` is usable, a non-empty absolute path (after backslashes become slashes: it starts with `/`, or with a drive letter, `:`, and `/`), the hook checks that directory and then each parent, up to the file-system root, for an entry named `.git` (a directory, or a file as in a linked worktree or a submodule). R is the first directory that holds one; when none does, R is the `cwd`. This is `findGitRoot` of `hooks/lib/git-root.js`, which `sa-mermaid-only` also uses (FR-093): it does not start a `git` process, it never throws, and an error while checking one directory counts as "no `.git` here" and the walk continues upward. `CLAUDE_PROJECT_DIR` plays no part in R.
2. **Target.** After backslashes become slashes, the target counts as absolute by the same string rule as step 1: it starts with `/`, or with a drive letter, `:`, and `/`. An absolute target is used as given; any other target is joined to the `cwd` with `/` (`<cwd>/<target>`). The hook decides this by the string rule alone and does not call `path.resolve` or `path.isAbsolute`, whose answers depend on the platform the hook runs on: on Linux or macOS they treat `C:/proj` as relative and resolve it against the process directory, the plugin root, which would deny case 14 below. The result is then normalized with POSIX dot-segment rules, as `normalize` in `hooks/lib/fsa-paths.js` does.
3. **Judgment with R.** A target that is neither R nor below R (compared at a path-separator boundary, without regard to case for a drive-letter root, as `underRoot` in `hooks/lib/fsa-paths.js` does; built as `belowRoot` in `hooks/impl/fsa-write-bar.js`) is denied with C-plan-outside. Otherwise F is the target relative to R. F with a segment that starts with `.` is denied as hidden; F whose file name folds to `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` is denied as auto-loaded; F that matches `TASK_PLAN_GLOB`, which is `docs/task-plans/task-plan-*.md` (exactly three segments, `docs`, `task-plans`, and a `task-plan-*.md` file name, compared with case), is allowed; any other F is denied with C-plan-scope.
4. **Without a usable `cwd`** (missing, empty, or relative), there is no R, and the fallback is never wider than the rule with a `cwd`. The target, normalized as in step 2 but not joined, is denied with C-plan-outside when it is absolute by the string rule, starts with `~`, is drive-relative (`C:name`), or is `..` or starts with `../`, the forms `outsideRoots` in `hooks/lib/fsa-paths.js` treats as outside. Any other target, a plain relative path, gets the hidden and auto-loaded tests and must match `docs/task-plans/task-plan-*.md` exactly as written (three segments, no `**/` prefix); anything else is denied with C-plan-scope. Claude Code sends `cwd` with every hook input, so this branch serves tests and malformed input. The 2026-10-16 decision "1.11.1 design points for root notes, change check, and grants" decides this rule, and FR-186 states it. `CLAUDE_PROJECT_DIR` does not stand in for the missing `cwd`.

The hook never reads `DECISIONS.md`, so a recorded root location does not widen the scope. A Read of a root-level plan is not a write and is never judged.

Code that builds this requirement:

| File | Built behavior |
|---|---|
| `hooks/lib/fsa-paths.js` | `TASK_PLAN_GLOB` is `docs/task-plans/task-plan-*.md`; `isTaskPlanFile` takes the form relative to the session root and never matches an absolute path |
| `hooks/lib/git-root.js` | The `.git` walk, shared with `hooks/impl/sa-mermaid-only.js` (FR-093) |
| `hooks/impl/fsa-write-bar.js` | `absoluteByString`, `sessionRoot` (with the `findGitRoot` option), `belowRoot`, and `judgePlanner` (steps 1 to 4); `plannerReason` words C-plan-scope and C-plan-outside (Requirement: Deny reasons); `evaluate` takes `{roots, findGitRoot}`, the walk is the only I/O of the write-tool branches, and the task-planner branch calls `judgePlanner` |
| `hooks/impl/health-check.js` | `fsaPlan` and `fsaPlanAtRoot` give every task-planner case a `cwd` and a `findGitRoot` stub; the `fsa-write-bar` wrapper throws an `Error` naming a task-planner case without a function `findGitRoot`, so it is recorded under "case threw" and the self-test is FAIL; a thrown case never disables a guard |

Self-test cases for the scope, with `FSA_ROOT` = `/assist-selftest/project` (`hooks/impl/health-check.js`) and a stub `findGitRoot` that returns the listed root for every directory. Cases 1 to 21 are in `FSA_WRITE_ALLOW` and `FSA_WRITE_DENY`; case 22 is in `tests/hooks/fsa-write-bar-task-plans.test.js`:

| # | Expect | Input `cwd` | `findGitRoot` returns | Target |
|---|---|---|---|---|
| 1 | allow | `FSA_ROOT` | `FSA_ROOT` | `FSA_ROOT/docs/task-plans/task-plan-auth-20261016-1000.md` |
| 2 | allow | `FSA_ROOT` | `FSA_ROOT` | `docs/task-plans/task-plan-x.md` (relative) |
| 3 | allow | `FSA_ROOT/src` | `FSA_ROOT` | `FSA_ROOT/docs/task-plans/task-plan-x.md` |
| 4 | deny | `FSA_ROOT/src` | `FSA_ROOT` | `FSA_ROOT/src/docs/task-plans/task-plan-x.md` |
| 5 | deny | `FSA_ROOT/src` | `FSA_ROOT` | `docs/task-plans/task-plan-x.md` (relative, so under `src`) |
| 6 | allow | `FSA_ROOT/.claude/worktrees/w` | `FSA_ROOT/.claude/worktrees/w` | `FSA_ROOT/.claude/worktrees/w/docs/task-plans/task-plan-x.md` |
| 7 | deny | `FSA_ROOT/.claude/worktrees/w` | `FSA_ROOT/.claude/worktrees/w` | `FSA_ROOT/docs/task-plans/task-plan-x.md` |
| 8 | allow | `/assist-selftest/nogit` | null | `/assist-selftest/nogit/docs/task-plans/task-plan-x.md` |
| 9 | deny | `FSA_ROOT` | `FSA_ROOT` | `FSA_ROOT/task-plan-x.md` (root level) |
| 10 | deny | `FSA_ROOT` | `FSA_ROOT` | `FSA_ROOT/docs/task-plans/sub/task-plan-x.md` |
| 11 | deny | `FSA_ROOT` | `FSA_ROOT` | `FSA_ROOT/docs/task-plans/plan-x.md` |
| 12 | deny | `FSA_ROOT` | `FSA_ROOT` | `/elsewhere/docs/task-plans/task-plan-x.md` |
| 13 | deny | `FSA_ROOT` | `FSA_ROOT` | `FSA_ROOT/.claude/docs/task-plans/task-plan-x.md` |
| 14 | allow | `C:\proj` | `C:\proj` | `c:\proj\docs\task-plans\task-plan-x.md` (absolute by the string rule on every platform; the drive-letter root compares without case) |
| 15 | allow | `C:\proj` | `C:\proj` | `docs\task-plans\task-plan-x.md` (relative, joined to the `cwd` with `/`) |
| 16 | allow | none | not called | `docs/task-plans/task-plan-x.md` (no usable `cwd`, plain relative path) |
| 17 | deny | none | not called | `/elsewhere/docs/task-plans/task-plan-x.md` (no usable `cwd`, absolute) |
| 18 | deny | none | not called | `../outside/docs/task-plans/task-plan-x.md` (no usable `cwd`, climbs out) |
| 19 | deny | none | not called | `~/docs/task-plans/task-plan-x.md` (no usable `cwd`, home-relative) |
| 20 | deny | none | not called | `C:docs/task-plans/task-plan-a.md` (no usable `cwd`, drive-relative) |
| 21 | deny | none | not called | `x/docs/task-plans/task-plan-x.md` (no usable `cwd`, not the exact three-segment form) |
| 22 | throws | `FSA_ROOT` | key missing | `FSA_ROOT/docs/task-plans/task-plan-x.md`; a unit test of the self-test wrapper only, never in `FSA_WRITE_ALLOW` or `FSA_WRITE_DENY`, where it would fail the self-test on every run |

Cases 16 to 21 still carry a `findGitRoot` stub, because the wrapper requires one for every task-planner case; with no usable `cwd` the hook never calls it.

The task-planner deny cases for auto-loaded names, `DECISIONS.md`, the plan files, NUL, and over-long paths carry a `cwd` and the stub and keep their result.

#### Scenario: New location

- **GIVEN** a session whose `cwd` is `<repo>`, which holds `.git`, and `task-planner` writes `<repo>/docs/task-plans/task-plan-auth-20261016-1000.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Root-level task plan

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `<repo>/task-plan-auth-20261016-1000.md`, whatever `DECISIONS.md` says
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it with reason C-plan-scope, without reading `DECISIONS.md`

#### Scenario: Rework of a legacy root-level plan

- **GIVEN** an older project keeps `<repo>/task-plan-shop-20261001-0900.md` and `task-planner` has read it for a rework
- **WHEN** the agent writes `<repo>/docs/task-plans/task-plan-shop-20261016-1000.md`, and then makes a second Write to `<repo>/task-plan-shop-20261001-0900.md`
- **THEN** the hook SHALL allow the first Write and deny the second

#### Scenario: Nested folder

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `<repo>/docs/task-plans/sub/task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it, because the form relative to the session root has four segments

#### Scenario: Other names in the folder

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `<repo>/docs/task-plans/plan-x.md`, `<repo>/docs/task-plans/task-plan-x.txt`, `<repo>/docs/task-plans/task-plan.md`, or `<repo>/Docs/task-plans/task-plan-x.md`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL deny all four

#### Scenario: Subdirectory session

- **GIVEN** a session started in `<repo>/src`, where `<repo>` holds `.git` and `<repo>/src` does not
- **WHEN** `task-planner` writes `<repo>/docs/task-plans/task-plan-auth-20261016-1000.md`, and then `<repo>/src/docs/task-plans/task-plan-auth-20261016-1000.md`
- **THEN** the hook SHALL allow the first, which is under the git root, and deny the second with reason C-plan-scope

#### Scenario: Relative target in a subdirectory session

- **GIVEN** a session started in `<repo>/src`
- **WHEN** `task-planner` writes the relative path `docs/task-plans/task-plan-x.md`
- **THEN** the hook SHALL resolve it to `<repo>/src/docs/task-plans/task-plan-x.md` and deny it with reason C-plan-scope

#### Scenario: Worktree session

- **GIVEN** a session in the worktree `<repo>/.claude/worktrees/feature-a`, which holds a `.git` file
- **WHEN** `task-planner` writes `<repo>/.claude/worktrees/feature-a/docs/task-plans/task-plan-auth.md`, and then `<repo>/docs/task-plans/task-plan-auth.md`
- **THEN** the hook SHALL allow the first, which is under the worktree's own root and holds no hidden segment relative to it, and deny the second with reason C-plan-outside, because the main checkout is outside the worktree's root

#### Scenario: Outside a git repository

- **GIVEN** a session whose `cwd` is `/work/scratch`, with no `.git` in it or any parent
- **WHEN** `task-planner` writes `/work/scratch/docs/task-plans/task-plan-x.md`
- **THEN** the hook SHALL take `/work/scratch` as the session root and allow the write

#### Scenario: Project directory variable ignored

- **GIVEN** `CLAUDE_PROJECT_DIR` is `/other/project` and the session starts in `<repo>/src`, where `<repo>` holds `.git`
- **WHEN** `task-planner` writes `<repo>/docs/task-plans/task-plan-x.md`
- **THEN** the hook SHALL allow it, because the session root comes from the `cwd` alone

#### Scenario: Outside the session root

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `/elsewhere/docs/task-plans/task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it with reason C-plan-outside

#### Scenario: Hidden folder

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `<repo>/.claude/docs/task-plans/task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it as a hidden path

#### Scenario: Unreadable parent during the walk

- **GIVEN** a session started in `<repo>/src`, where checking `<repo>/src` for `.git` raises a permission error and `<repo>` holds `.git`
- **WHEN** `task-planner` writes `<repo>/docs/task-plans/task-plan-x.md`
- **THEN** the walk SHALL continue to `<repo>`, the hook SHALL allow the write, and the hook SHALL NOT take the failure path

#### Scenario: No usable cwd, plain relative target

- **GIVEN** a hook input with no `cwd` and `task-planner` writes the relative path `docs/task-plans/task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, because it matches `docs/task-plans/task-plan-*.md` exactly as written

#### Scenario: No usable cwd, target outside

- **GIVEN** a hook input with no `cwd` and `task-planner` writes `/tmp/docs/task-plans/task-plan-a.md`, `~/docs/task-plans/task-plan-a.md`, `C:docs/task-plans/task-plan-a.md`, and `../docs/task-plans/task-plan-a.md`
- **WHEN** the hook evaluates each write
- **THEN** the hook SHALL deny all four with reason C-plan-outside

#### Scenario: Drive-letter paths on a non-Windows host

- **GIVEN** the hook runs on Linux, the input `cwd` is `C:\proj`, the `findGitRoot` stub returns `C:\proj`, and `task-planner` writes `c:\proj\docs\task-plans\task-plan-x.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL treat the target as absolute by the string rule, compare the drive-letter root without case, and allow the write

#### Scenario: Self-test case without a git-root stub

- **GIVEN** a task-planner self-test case built without a function `findGitRoot`
- **WHEN** the health check runs it
- **THEN** the wrapper SHALL throw for that case, the report SHALL list it under "case threw", the `fsa-write-bar` self-test SHALL be FAIL, and the guard SHALL stay out of `hooks-disabled.json`

#### Scenario: Edit on its own task plan

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` edits `<repo>/docs/task-plans/task-plan-auth-20261213-1000.md`
- **WHEN** the hook evaluates the Edit
- **THEN** the hook SHALL allow it

#### Scenario: Edit outside the task-plan glob

- **GIVEN** `task-planner` edits `specs/spec-auth.md` or `docs/task-plan-auth.md`
- **WHEN** the hook evaluates each Edit
- **THEN** the hook SHALL deny each

#### Scenario: Edit of a legacy root-level plan

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` edits `<repo>/task-plan-shop-20261001-0900.md`
- **WHEN** the hook evaluates the Edit
- **THEN** the hook SHALL deny it with reason C-plan-scope, so a rework writes a new file under `docs/task-plans/` instead

#### Scenario: Glob unchanged

- **GIVEN** the Write scope table in `agents/task-planner.md` and `TASK_PLAN_GLOB` in `hooks/lib/fsa-paths.js`
- **WHEN** `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` runs
- **THEN** it SHALL exit 0 and the glob SHALL read `docs/task-plans/task-plan-*.md`

### Requirement: Developer stays out of test paths

The hook SHALL deny `assist-plugin:developer` any path whose any form matches a test glob, naming the glob.

**Requirement refs:** FR-109, UR-019, UR-049, BR-005
**Status:** Built
**Source:** `evaluate` and `developerReason` in `hooks/impl/fsa-write-bar.js`; `testGlobFor` in `hooks/lib/fsa-paths.js`; `agents/developer.md` (Write scope)

`developer` may write hidden paths and auto-loaded files; only the protected paths and limits also apply.

#### Scenario: Test file

- **GIVEN** `developer` writes `src/auth_test.go`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it and name the glob `**/*_test.*`

#### Scenario: Source file

- **GIVEN** `developer` writes `src/auth.go`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Segment that only contains test

- **GIVEN** `developer` writes `<project>/src/attest/seal.js`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, because no segment equals `test`

### Requirement: Developer-tester stays in test paths

The hook SHALL deny `assist-plugin:developer-tester` any path whose innermost form is hidden or an auto-loaded name, and any path none of whose forms matches a test glob.

**Requirement refs:** FR-108, UR-019, UR-049
**Status:** Built
**Source:** `evaluate` and `testerReason` in `hooks/impl/fsa-write-bar.js`; `agents/developer-tester.md` (Write scope)

#### Scenario: Test path

- **GIVEN** `developer-tester` writes `tests/auth/login.test.ts`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

#### Scenario: Source path

- **GIVEN** `developer-tester` writes `src/auth.ts`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it and name the Write scope section of `agents/developer-tester.md`

#### Scenario: Auto-loaded file in a test directory

- **GIVEN** `developer-tester` writes `<project>/tests/CLAUDE.md`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL deny it

#### Scenario: Similar name that is a test file

- **GIVEN** `developer-tester` writes `<project>/tests/CLAUDE.mdx`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it

### Requirement: Deny reasons

Every denial SHALL name the path (control characters replaced by spaces, cut to 200 characters), the rule, the agent file section that states it, and what the agent does next.

**Requirement refs:** FR-108, FR-109, FR-110, FR-111, FR-112, FR-113, FR-186
**Status:** Built
**Source:** the reason functions of `hooks/impl/fsa-write-bar.js` (`testerReason`, `developerReason`, `plannerReason`, `chainReason`, `limitReason`, `protectedReason`, `sealedReason`, `shellReason`, `unjudgeableReason`)

A reason for a write-tool denial is `<prefix><cause>. <tail>`, where the prefix is `assist-plugin fsa-write-bar denied this write to <path>: `. Causes:

```text
C-limit        the path is empty, longer than 4096 characters, or holds a NUL character
C-hidden       a segment of the path starts with a dot, and <agent> never writes hidden paths
C-auto         CLAUDE.md, CLAUDE.local.md, and AGENTS.md load into later sessions, and <agent> never writes them
C-tester-scope developer-tester writes only test paths, and this path matches none of the test globs listed under Write scope in agents/developer-tester.md
C-dev-glob     developer never writes test paths, and this path matches the test glob <glob> (Write scope in agents/developer-tester.md, referenced from agents/developer.md)
C-plan-scope   task-planner writes only a task-plan-*.md file directly under docs/task-plans/ of the session's git root, and writes a rework of a root-level plan as a new file there (Write scope in agents/task-planner.md)
C-plan-outside the path is outside the session's git root, and <the C-plan-scope text>
C-protected    no subagent writes <rule>. The /do plan files hold the user's sign-off and waivers, DECISIONS.md and the decisions/ directory hold the user's decisions, and pending.jsonl holds the pending PR actions of the main-session /do orchestrator; only the user or the main session changes them
```

Tails:

```text
T-tester   Do not write it. End in Error(policy-rejection) and name the path in the prose above the terminal block.
T-dev      Tests belong to developer-tester. Do not write it. List the path in the out_of_scope field of the terminal block, name it in the prose above the block, and continue with the rest of the work.
T-plan     Do not write it. If this is the task-plan file, end in Error(policy-rejection); otherwise list the path in the out_of_scope field of the terminal block and name it in the prose above the block.
T-chain    Do not write it. List the path in the out_of_scope field of the terminal block and name it in the prose above the block.
T-other    Do not write it. List the path in the out_of_scope field of the terminal block (or end in Error(policy-rejection) if the task cannot continue) and name it in the prose above the block.
```

| Agent and rule | Cause | Tail |
|---|---|---|
| `developer-tester`: limit, hidden, auto-loaded | C-limit, C-hidden, C-auto, each followed by ` (Write scope in agents/developer-tester.md)` | T-tester |
| `developer-tester`: no glob matches | C-tester-scope | T-tester |
| `task-planner`: limit, hidden, auto-loaded | C-limit, C-hidden, C-auto, each followed by ` (Write scope in agents/task-planner.md)` | T-plan |
| `task-planner`: outside, or not `task-plan-*.md` | C-plan-outside, C-plan-scope | T-plan |
| Chain agent: hidden, auto-loaded | C-hidden, C-auto | T-chain |
| `developer`: glob match | C-dev-glob | T-dev |
| Any other judged call: limit | C-limit | T-other |
| Any judged write-tool call: protected path, except the two all-callers records | C-protected | T-other |

A write of `confirmations.jsonl` or the session purpose record, from any caller, gives the prefix, `no caller writes <rule>`, and the one `UserPromptSubmit` hook that writes the record. A subagent then gets T-other; the main session is told to ask the user to confirm with the token, or to declare the purpose (`sealedReason`).
A Bash denial starts `assist-plugin fsa-write-bar denied this shell command: ` and names the target, the construct, and the protected rule, says reading is allowed, and tells the agent to list the path in `out_of_scope` or end in `Error(policy-rejection)` (`shellReason`).
A command or target that cannot be checked gets a reason that says it is too long, too deeply nested, or has too many parts, and asks for plain commands (`unjudgeableReason`).
The same reason covers an unclear command and says it cannot be read.

#### Scenario: Developer reason names the glob

- **GIVEN** `developer` writes `<project>/web/login.spec.ts`
- **WHEN** the hook denies it
- **THEN** the reason SHALL contain `matches the test glob **/*.spec.*`

#### Scenario: Protected reason names the rule

- **GIVEN** `assist-plugin:qa` writes `<project>/.agent/main-plan/plan-x.md`
- **WHEN** the hook denies it
- **THEN** the reason SHALL contain `no subagent writes **/.agent/main-plan/**`

#### Scenario: Task-planner reason names the scope

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `<repo>/task-plan-x.md`
- **WHEN** the hook denies it
- **THEN** the reason SHALL contain `directly under docs/task-plans/ of the session's git root` and SHALL NOT contain `the path is outside`

#### Scenario: Task-planner reason for a path outside the root

- **GIVEN** a session whose `cwd` is `<repo>` and `task-planner` writes `/elsewhere/docs/task-plans/task-plan-x.md`
- **WHEN** the hook denies it
- **THEN** the reason SHALL contain `the path is outside the session's git root, and task-planner writes only`

### Requirement: Scope of the bar

The hook SHALL judge the four write tools and a subagent `Bash` command that writes a protected path (Requirement: Shell write path to protected paths) or is a `record` run, and otherwise the path as written: a `Bash` write to an unprotected path, a `Bash` write from the main session, and a PowerShell write verb are not seen, symlinks and Windows 8.3 short names are not resolved, and the test-glob and `task-plan-*.md` matches are case-sensitive.

**Requirement refs:** FR-108, FR-114, FR-223, UR-019
**Status:** Built
**Source:** `judgeShell` and `evaluate` in `hooks/impl/fsa-write-bar.js`; `docs/requirements/FR-NFR-assist-plugin.md` section 6 (out of scope: Bash writes to unprotected paths, and symlink resolution); `docs/requirements/URD-assist-plugin.md` section 5

The per-agent write-tool limits (test paths, task-plan scope, chain-agent dot paths) apply to the four write tools only.
The editor agents that hold a scoped `Bash` grant (`requirements-gatherer`, `solutions-architect`, `task-planner`, `planner`; spec-orchestration-agents.md) are subagents, so Requirement: Shell write path to protected paths judges their `Bash` calls like every other subagent's.
`consistency-check-only` permits them the run of `check-requirements-consistency.js`, which writes no file (NFR-053), a read-only `grep` or `find` search (FR-385), and for `solutions-architect` the mermaid forms (spec-hooks-bash-guards.md); the write bar extracts no write target from the check or the search, and a shell write to a protected path from these agents stays denied.
`developer-tester` holds no `Bash` (FR-386).

#### Scenario: Bash write to a non-protected path by a role-limited agent

- **GIVEN** `assist-plugin:developer-tester` runs a Bash command that writes `src/app.ts`
- **WHEN** Claude Code dispatches PreToolUse hooks
- **THEN** the `Bash` branch SHALL allow it (no protected target), and the test-path limit SHALL NOT apply, because that limit judges the four write tools only

#### Scenario: Capitalized test directory

- **GIVEN** `developer` writes `<project>/Tests/a.js`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL allow it, because `Tests` does not match `**/tests/**`

## Business rules

| Rule ID | Rule | Traces to | Applied at step | Example |
|---|---|---|---|---|
| RULE-001 | Only the orchestrator and the user write `.agent/main-plan/**`, `.agent/review/**`, `.agent/context/**` (the report script's own writes excepted, FR-418), `decisions/**`, and `DECISIONS.md` | FR-112 | Requirement: Protected paths for every subagent | Any subagent denied |
| RULE-002 | Tests belong to `developer-tester`; code belongs to `developer` | FR-108, FR-109 | Requirement: Developer stays out of test paths; Requirement: Developer-tester stays in test paths | `src/auth_test.go` |
| RULE-003 | Agents that read untrusted documents before sign-off, or write only tests or task plans, never write hidden paths or auto-loaded files | FR-110, FR-111, FR-108 | Requirement: Chain agents | `.claude/rules/x.md` |
| RULE-004 | `task-planner` writes one file pattern: `docs/task-plans/task-plan-*.md` under the git root of the session's working directory, with root-level plans in older projects read and never written | FR-110, FR-186 | Requirement: Task-planner write scope in docs/task-plans/ | `docs/task-plans/task-plan-auth-20261016-1000.md` |
| RULE-005 | The markdown tables are the source of truth for the lists | FR-121, FR-127 to FR-129 | Required data | spec-hooks-fsa-table-check.md |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Path and roots | Normalize, strip each containing root | Relative forms and the innermost form | `relativeForms`, `relativeTo` |
| Path segments | Fold case, `:stream`, trailing dots and spaces | Folded segments | Protected and auto-loaded checks only |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Deny decision | PreToolUse JSON | Reason per Requirement: Deny reasons |
| Allow | No stdout | Exit 0 |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Missing `tool_input`, path, or command | Allow | No output |
| Thrown error, malformed input, timeout | Platform failure path | Warning; the write or command proceeds unchecked, except as the next row states |
| Thrown error or timeout after the input was parsed, on a subagent `Bash` command that names a protected path or is a `record` run | `failClosedFor(input)` (NFR-028) | The command is denied |
| Hook disabled after a false deny in its self-test | Platform disabled path | Warning on every write; no agent write limit applies |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| PreToolUse deny | Reason | Claude Code; the agent ends in `Error(policy-rejection)` or lists the path in `out_of_scope` | A rule matched |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| PreToolUse (`Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Bash`) | Claude Code | `tool_name`, `tool_input.file_path`, `notebook_path`, or `command`, `agent_type`, `agent_id`, `cwd` | Evaluated as above |

## Sub-feature breakdown

Not applicable: a leaf feature of spec-hooks-platform.md.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Per-write latency (NFR-008) | At most 110 ms, measured as the median wall-clock time of 20 runs of `node hooks/fsa-write-bar.js` on a `Write` by `assist-plugin:developer` to `src/main.ts` with 2 KB of content (method confirmed by the user, `DECISIONS.md`, 2026-10-16, "1.11.1 documents signed off; tests folder and latency method") | No file I/O for this input; segment-based glob matcher, no regular expression built from input |
| `.git` walk (FR-186) | Within the same 110 ms | Runs for `task-planner` calls only, one `stat` per directory from the input `cwd` to the first `.git` or the file-system root; no `git` process |
| Self-test | Every allow and deny case passes (FR-118) | `FSA_WRITE_ALLOW` and `FSA_WRITE_DENY` in `impl/health-check.js`, with explicit roots per case and, for every task-planner case, a `cwd` and a `findGitRoot` stub |

## Known limitations

KL-48 restates `docs/requirements/FR-NFR-run-context.md`; the limits of the shell route for every protected path are in Requirement: Shell write path to protected paths.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-48 | CWE-693 | plugins/assist-plugin/hooks | A shell write of `.agent/context/**` or a `record` run built from a variable, run by another program, made through a symlink or piped script, or made through PowerShell (write verbs for a write) is not denied. Nor is a shell write that names a parent directory of the run folder only as `.` or a variable, whose target is made only of wildcards, or that runs `mkdir` and a copy into the new directory in one command, unless the destination names a protected directory or the command is a directory copy to a directory above a protected path (FR-223). | `decisions/20270101-19-the-write-bar-denies-store-writes-and-record-mode.md`; `decisions/20270101-29` |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| BR-005 | Requirement: Developer stays out of test paths | Developer deny cases |
| BR-006 | Requirement: Chain agents | Chain-agent deny cases |
| BR-012 | Requirement: Protected paths for every subagent | SC-011: protected-path deny corpus |
| UR-019 | Requirement: Calls the bar judges | Self-test corpora |
| UR-037 | Requirement: Task-planner write scope in docs/task-plans/ | New location scenario |
| UR-049 | Requirement: Developer-tester stays in test paths | Tester allow and deny cases |
| FR-108 | Requirement: Developer-tester stays in test paths; Requirement: Scope of the bar | Test-path and source-path scenarios |
| FR-109 | Requirement: Developer stays out of test paths | Test-file and source-file scenarios |
| FR-110 | Requirement: Task-planner write scope in docs/task-plans/ | New location and subdirectory-session scenarios |
| FR-111 | Requirement: Chain agents | Auto-loaded file and CI agent scenarios |
| FR-112 | Requirement: Protected paths for every subagent | Plan file, spelling-variant, custom main agent, and assist-plugin main session scenarios; the protected-path cases of the self-test |
| FR-113 | Requirement: Calls the bar judges; Requirement: Path limits | Over-long path and main-session scenarios |
| FR-114 | Requirement: Project-relative path forms | Project-under-tests and two-roots scenarios |
| FR-186 | Requirement: Task-planner write scope in docs/task-plans/; Requirement: Deny reasons | New location, root-level, rework, nested, other-name, subdirectory, relative-target, worktree, outside-git, variable-ignored, outside, hidden, unreadable-parent, no-cwd (relative and outside), drive-letter, missing-stub, and task-planner reason scenarios; self-test cases 1 to 21 and the wrapper unit test (case 22) |
| FR-223 | Requirement: Shell write path to protected paths; Requirement: Scope of the bar | Shell append, shell read, redirection, `tee`, `sed -i`, `cp`, `mv`, and `rm` cases; a non-protected `Bash` write and a PowerShell write verb pass (`tests/hooks/fsa-write-bar-shell.test.js`) |
| FR-223, FR-245, FR-418 | Requirement: Redirections and directory copies do not hide a protected path | The 15 scenarios of the requirement; self-test cases in spec-hooks-health-check.md, Requirement: Self-tests |
| FR-231, FR-243 | Requirement: Governance configuration and purpose record protected | A subagent write of `.claude/settings.json` and `.agent/governance/profile.json` is denied and a read is allowed |
| FR-238 | Requirement: Rule-mode store protected from subagents | The store that holds each rule's advisory or blocking mode is write-protected from subagents, so a subagent cannot flip a rule to blocking |
| FR-242 | Requirement: Calls the bar judges | All-callers deny of `confirmations.jsonl`; main-session allow of `pending.jsonl` |
| FR-245 | Requirement: Confirmation store protected from writes | Subagent and main-session deny cases for both files; read allowed |
| FR-245 | Requirement: Shell write path to protected paths | Shell-route deny of `**/.agent/logs/governance/**` and the confirmation store; shell read allowed |
| FR-245 | Requirement: Governance configuration and purpose record protected | Subagent write denied and read allowed for both configuration files; the session purpose record denied to every caller and allowed to no tool; a configuration file writable by the main session (`tests/hooks/fsa-write-bar-shell.test.js`) |
| FR-245 | Requirement: Rule-mode store protected from subagents | A subagent write of `.agent/governance/rule-modes.json` is denied and a read is allowed; a main-session write is allowed; a subagent shell write is denied (`tests/hooks/fsa-write-bar-shell.test.js`) |
| FR-247 | Requirement: Governance configuration and purpose record protected | A write of the session purpose record is denied to every caller, the main session included |
| FR-317 | Requirement: .agent/review/** is orchestrator-only | Subagent Write and shell write denied; reason names the rule; shell read and orchestrator write allowed; spelling variant denied; `.agent/review.md` and `.agent/pr-review/` not denied; guard-list drift exits 1 |
| FR-319 | Requirement: Task-planner write scope in docs/task-plans/ | Edit on the task plan allowed; Edit outside the glob and of a legacy root-level plan denied; `check-fsa-tables.js --check` exits 0 with the glob unchanged |
| FR-328 | Requirement: decisions/** is orchestrator-only | Subagent Write and shell-write denied; shell read and orchestrator write allowed; spelling variant denied; `src/decisions/` not denied by this rule; guard-list drift exits 1 |
| FR-418, UR-013 | Requirement: .agent/context/** and `record` runs are main-session only | The five scenarios of the requirement |
| NFR-008 | Performance considerations | Median of 20 timed runs |
| NFR-009 | Error handling | Platform failure-path tests |
| NFR-028 | Requirement: Shell write path to protected paths | The `Bash` judge denies its guarded class on an error through `failClosedFor(input)` (spec-hooks-platform.md, Requirement: Failure path) |
