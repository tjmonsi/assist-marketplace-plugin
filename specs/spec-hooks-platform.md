# spec-hooks-platform

## Metadata

| Field | Value |
|---|---|
| **Feature** | Hook platform: registration, launcher, fail-open runtime, disable flag, and health log |
| **Parent feature** | None |
| **Sub-features** | spec-hooks-bash-guards.md, spec-hooks-commit-attribution-guard.md, spec-hooks-injection-filter.md, spec-hooks-prose-hooks.md, spec-hooks-writing-context.md, spec-hooks-terse-output-style.md, spec-hooks-fsa-write-bar.md, spec-hooks-fsa-log.md, spec-hooks-health-check.md, spec-hooks-fsa-table-check.md, spec-hooks-writing-standard-sync.md, spec-hooks-pr-post-ask.md, spec-hooks-audit.md, spec-hooks-goal-guard.md, spec-hooks-compliance.md, spec-hooks-code-scan.md, spec-hooks-strict-json.md |
| **Requirement refs** | BR-006, BR-007, UR-017, UR-018, UR-055, UR-059, UR-062, UR-063, UR-065, UR-067, UR-068, UR-069, UR-075, FR-086, FR-087, FR-088, FR-089, FR-090, FR-091, FR-094, FR-104, FR-206, FR-213, FR-214, FR-217, FR-219, FR-220, FR-221, FR-223, FR-224, FR-225, FR-228, FR-230, FR-231, FR-232, FR-233, FR-242, FR-243, FR-245, FR-246, FR-247, NFR-007, NFR-009, NFR-011, NFR-014, NFR-016, NFR-017, NFR-025, NFR-026, NFR-028, NFR-029, NFR-030, NFR-031, NFR-032, NFR-034, NFR-035, NFR-036, NFR-052, UR-071, UR-072, FR-186, FR-237, FR-238, FR-239, FR-241, FR-385, FR-418, FR-423, FR-424 |
| **Feature type** | Architecture |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

The hook platform is the shared structure that every assist-plugin hook runs on: one registration file, 22 ES5 entry files, a Node version gate, and a fail-open runtime that turns a hook defect into a one-line warning and exit status 0. It exists so a hook bug never blocks the user's session (BR-007) while guards still deny prohibited calls on a positive match, the one ask guard (`pr-post-ask`, FR-206) asks the user before a pull request post, and the security-critical hooks deny their own guarded class when they cannot evaluate (NFR-028, NFR-052). The child specs describe each hook's own logic. Paths are relative to `plugins/assist-plugin/` unless they start at the repository root.

Area A (orchestration, `specs/spec-orchestration*`) and Area C (skills, `specs/spec-skills*`) own the agents and skills that hooks act on. This spec cross-references them by requirement ID only.

## Open points

Each point was a difference between a requirement or a recorded decision and the code, or a coverage gap no requirement settled. All thirteen are **Closed**. Each id stays so references to it resolve.

| Point | Settled behavior | Owner |
|---|---|---|
| OP-B1: FR-088, `evaluate` and I/O | `evaluate(input)` of a guard does file reads that a test can replace and no other I/O | Requirement: Guard decision and deny output |
| OP-B2: FR-091, the disabled set | A guard is added on a false deny or a false ask, a filter (`injection-filter`, `prose-advisor`, `fsa-log`, `confirmation-record`, `purpose-capture`) on any self-test failure; an entry leaves only after a full passing self-test; a failed self-test of a report-only hook (`writing-context`, `audit-log`, `gate-evidence`, `goal-guard`, `data-access-log`, `code-scan`) is reported and never disables it (`DECISIONS.md:168-171`) | spec-hooks-health-check.md |
| OP-B3: FR-092, any `:solutions-architect` agent | `sa-mermaid-only` judges every agent type that is `solutions-architect` or ends in `:solutions-architect` | spec-hooks-bash-guards.md, Requirement: Mermaid guard scope |
| OP-B4: FR-094, endpoint variable before any program | An endpoint override variable assigned before any program is denied, the PowerShell `$env:` form without regard to case (`DECISIONS.md:168-171`, `:188-201`, `:213-216`) | spec-hooks-bash-guards.md, Requirement: Documentation CLI denial rules |
| OP-B5: FR-118, self-test coverage and notice wording | The health check self-tests `writing-context`; the notice for a guard that only misses denies ends with `; protection is weak` | spec-hooks-health-check.md, spec-hooks-writing-context.md |
| OP-B6: FR-110 and FR-186, which root holds the task plans | The git root of the session's working directory; outside a git repository, the working directory (`DECISIONS.md:93-96`) | spec-hooks-fsa-write-bar.md, Requirement: Task-planner write scope in docs/task-plans/ |
| OP-B7: non-plugin `--agent` main sessions | A call with an `agent_type` but no `agent_id` is the main session; a main session started with `--agent assist-plugin:<name>` is judged by that agent's rules (FR-112; `DECISIONS.md:133-136`) | spec-hooks-fsa-write-bar.md |
| OP-B8: PowerShell coverage of `doc-cli-guard` | `doc-cli-guard` is registered for `Bash\|PowerShell` and judges PowerShell commands | Requirement: Hook registration; spec-hooks-bash-guards.md |
| OP-B9: Windows program names | The directory part (`/` or `\`) and a `.exe` suffix are removed from the program word; PowerShell names match without regard to case, Bash names with case (FR-198) | spec-hooks-bash-guards.md, spec-hooks-injection-filter.md |
| OP-B10: package-runner launch forms | Package runners, `exec`, `sudo`, and `eval` count as wrappers, and an `@version` suffix is removed (FR-198) | spec-hooks-bash-guards.md, spec-hooks-injection-filter.md |
| OP-B11: PowerShell downloads | The injection filter checks PowerShell download results (FR-099) | spec-hooks-injection-filter.md |
| OP-B12: verdict pairing beyond `intake-reviewer` | The drift check compares only `verdictByStep` with the `intake-reviewer` Outcome cells (FR-126) | spec-hooks-fsa-table-check.md, Requirement: Verdict pairing drift check |
| OP-B13: task-planner writes with no usable `cwd` | Only a plain relative `docs/task-plans/task-plan-*.md` is allowed (`DECISIONS.md:98-101`) | spec-hooks-fsa-write-bar.md, Requirement: Task-planner write scope in docs/task-plans/, step 4; Scenarios: No usable cwd |

## Components

| Component | Responsibility | Owns data | Technology |
|---|---|---|---|
| `hooks/hooks.json` | Registers 22 scripts as 29 command entries with event, matcher, and timeout | none | Claude Code hook configuration |
| `hooks/<name>.js` (22 entry files) | Call `lib/launch.js` with the hook name and module path; if that call throws, print a fixed `systemMessage` and exit 0 | none | Node, ES5 syntax |
| `hooks/lib/launch.js` | Gate on Node 6 or newer, load `impl/<name>.js`, call its `main()`; route every failure to the runtime's fail-open path | none | ES5 syntax |
| `hooks/lib/health.js` | Fail-open runtime: `guard()` for PreToolUse guards (a deny decision, or an ask decision for `pr-post-ask`), `transform()` for output hooks, `failOpen()` with the fail-closed exception, 3 s input watchdog and evaluation limit, stdin reader, disable-flag reader, health log, decision and disablement records in the audit log | `hook-health.jsonl`, `health-state.json` (notice state) | ES5 syntax |
| `hooks/impl/*.js` (21 hook modules besides `health-check`) | Each hook's decision logic, exported as `evaluate(input)` plus `main()` | per child spec | ES2015 syntax |
| `hooks/impl/health-check.js` | Self-tests, disable-flag writes, session notice, `/assist-plugin:health` report | `hooks-disabled.json`, `health-state.json` (notice timestamps) | ES2015 syntax |
| `hooks/lib/` shared logic (rule catalogs `attribution-rules.js`, `injection-rules.js`, `prose-rules.js`, `code-rules.js`, `hijack-rules.js`, `secret-rules.js`; command readers `shell-lex.js`, `shell-program.js`, `shell-writes.js`, `mermaid-command.js`, `consistency-command.js`, `search-command.js`, `read-deny-rules.js`, `pr-verdict.js`; tables and paths `fsa-tables.js`, `fsa-paths.js`, `git-root.js`, `prose-diff.js`; governance `audit-chain.js`, `identity.js`, `authorizer.js`, `data-class.js`, `purpose-record.js`, `confirmation-store.js`, `rule-mode-store.js`, `strict-json.js`, `finding-store.js`, `severity.js`, `gate-evidence.js`; review records `review-gate.js`, `review-labels.js`, `review-report.js`, `sarif.js`) | Rule catalogs, parsers, and tables used by the hook modules and the scripts; `git-root.js` finds the git root of a directory by looking for a `.git` entry, without starting a `git` process; `sarif.js` is run by `/do`, not by a hook | none of their own, except the stores listed below | ES2015 syntax |
| `scripts/check-fsa-tables.js`, `scripts/sync-writing-standard.js` | Maintainer drift check and writing-standard sync, run by hand | none | Node, ES2015 syntax |
| `output-styles/terse.md` | Opt-in output style, not a hook | none | Claude Code output style |

Files in the plugin data directory (`${CLAUDE_PLUGIN_DATA}`):

| File | Writer | Readers | Bound |
|---|---|---|---|
| `hook-health.jsonl` | `lib/health.js` for every hook | `health-check` | newest 200 lines (`MAX_LOG_LINES` in `lib/health.js`) |
| `hooks-disabled.json` | `health-check` | `guard()` and `transform()` in `lib/health.js` | one entry per hook name |
| `health-state.json` | `transform()` (`disabledNotice`), `health-check` (`lastNotified`, `fsaLastNotified`, `profileAudited`), `lib/health.js` (`disabledAudited`) | same | one object |
| `fsa-log.jsonl` | `fsa-log` | `fsa-log` (handback lookup), `health-check` | hash-chained segments rotated at 1 MiB (`ROTATION_BYTES` in `impl/fsa-log.js`), no line cap (NFR-032) |
| `prose-gate-allowlist.json` | the user | `prose-gate`, `prose-advisor` | 200 entries of at most 500 characters |
| `injection-allowlist.json` | the user | `injection-filter` | 200 entries of at most 500 characters |
| `pr-verdict-log.jsonl` | `pr-verdict-guard` | the user | newest 200 lines (`MAX_LOG_LINES` in `impl/pr-verdict-guard.js`); one record per confirmed verdict |

Stores under the project root, outside the plugin data directory (`fsa-write-bar` bars subagent writes to each one marked protected):

| Store | Writer | Specified in |
|---|---|---|
| `.agent/logs/governance/audit.jsonl` (protected; hash-chained, size-rotated) | the guard runtime (decision and disablement records) and the logging hooks | spec-hooks-audit.md |
| `.agent/governance/profile.json` (protected; data-class and compliance configuration, read and never written by hooks) | the user | spec-hooks-compliance.md |
| `.agent/governance/session-purpose.json` (protected from every tool caller) | `purpose-capture` | spec-hooks-compliance.md |
| `.agent/governance/confirmations/` (`confirmations.jsonl` protected from every tool caller, `pending.jsonl` from every subagent) | `confirmation-record` and the `/do` flow | spec-skills-pr-review.md |
| `.agent/governance/rule-modes.json` (protected; advisory or blocking mode of each check) | the user-run `scripts/promote-rule.js` (the only writer shipped) | spec-hooks-code-scan.md |
| `.agent/governance/review-findings.jsonl` (not protected; advisory baseline and the user's labels) | `code-scan`, `goal-guard`, `scripts/label-findings.js` | spec-hooks-code-scan.md |

## Component boundaries

| Boundary | What crosses it | Protocol | Auth |
|---|---|---|---|
| Claude Code -> entry file | Hook input JSON (`hook_event_name`, `tool_name`, `tool_input`, `tool_response`, `agent_type`, `agent_id`, `cwd`, `session_id`, `prompt`, `last_assistant_message`) | stdin, one JSON document | none; the command line is fixed in `hooks.json` |
| Entry file -> Claude Code | Deny JSON, ask JSON (`pr-post-ask`), filter JSON, or `{"systemMessage": ...}`; exit status 0 on every path | stdout | none |
| Process environment -> hooks | `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_PROJECT_DIR` | environment variables | none |
| Hook runtime -> data directory | Health log records, notice state | JSON lines and JSON files, atomic rename for rewrites | file permissions of the data directory |
| `health-check` -> hook modules | Fixed self-test inputs to the same `evaluate()` the hooks run | in-process function call | none |
| Scripts -> markdown and `lib/` tables | Table rows parsed from agent, skill, and rule files; constants from `lib/fsa-tables.js` and `lib/fsa-paths.js` | file read, `require` | none |

Each command runs `cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true;` before `node` (`hooks/hooks.json`), so the hook process's working directory is the plugin root. A hook command that needs the project location reads the hook input's `cwd` field or `CLAUDE_PROJECT_DIR`, never `process.cwd()`. When `CLAUDE_PROJECT_DIR` is unset, two lookups fall back to `process.cwd()`: the health check's attribution report (`impl/health-check.js`), which runs in report mode from the `/assist-plugin:health` skill through the Bash tool, and `projectRoot` in `lib/health.js`, which finds the root for disablement records, audit verification, the evidence export, and the governance report. The `.git` walk in `lib/git-root.js` starts only from a non-empty absolute directory and returns null for any other value, so it never reads the process directory itself.

## Data flow

Start-to-end flow of one hook call. Source: [spec-hooks-platform-dataflow.mmd](spec-hooks-platform-dataflow.mmd).

```mermaid
flowchart TD
  A(["Claude Code fires a registered event"]) --> B["Run: cd CLAUDE_PLUGIN_ROOT, then node hooks/NAME.js"]
  B --> C{"Entry file loads lib/launch.js?"}
  C -->|no| Z1["Print fixed systemMessage: launch-error"]
  C -->|yes| D{"Node major version 6 or newer?"}
  D -->|no| Z2["failOpen: unsupported-node"]
  D -->|yes| E["require impl module, call main()"]
  E --> F["Start 3 s input watchdog, read stdin"]
  F -.->|"no input in 3 s"| ZT["failOpen: timeout"]
  F --> G{"stdin error?"}
  G -->|yes| Z3["failOpen: stdin-error"]
  G -->|no| H{"Listed in hooks-disabled.json?"}
  H -->|yes| Z4["Warn disabled: guard on every call, filter once per disable"]
  H -->|no| I{"Input parses as JSON?"}
  I -->|no| Z5["failOpen: malformed-input"]
  I -->|yes| J["evaluate(input)"]
  J --> K{"Threw?"}
  K -->|yes| Z6["failOpen: exception"]
  K -->|no| L{"Result"}
  L -->|"guard: deny is true"| M["Print permissionDecision deny JSON"]
  L -->|"guard: ask is true, deny not true"| MA["Print permissionDecision ask JSON"]
  L -->|"filter: stdout object"| N["Print the filter JSON"]
  L -->|"no match"| O["Print nothing"]
  Z2 --> LOG["Append record to hook-health.jsonl"]
  Z3 --> LOG
  Z5 --> LOG
  Z6 --> LOG
  ZT --> LOG
  LOG --> FC{"Security-critical hook and the call<br/>in its guarded class?"}
  FC -->|no| W["Print systemMessage warning"]
  FC -->|yes| M
  FC -->|"yes, goal-guard withholds"| N
  Z1 --> X(["exit 0"])
  W --> X
  Z4 --> X
  M --> X
  MA --> X
  N --> X
  O --> X
  X --> END(["Call proceeds unless deny JSON was printed;<br/>after ask JSON, Claude Code prompts the user"])
```

Render the diagrams with:

```bash
mmdc -i specs/spec-hooks-platform-dataflow.mmd -o specs/spec-hooks-platform-dataflow.png
mmdc -i specs/spec-hooks-platform-topology.mmd -o specs/spec-hooks-platform-topology.png
```

### Requirement: Hook registration

The plugin SHALL register exactly 29 command entries in `hooks/hooks.json`, built from 22 scripts, each with `"type": "command"`, a command of the form `cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/<script>.js"`, and the listed timeout: the 29 rows of the table below.

**Requirement refs:** FR-086, FR-094, FR-206, FR-214, FR-219, FR-220, FR-221, FR-224, FR-228, FR-230, FR-232, FR-233, FR-242, FR-246, FR-247, FR-385, NFR-007, NFR-029, NFR-035, UR-017, UR-055, UR-059, UR-062, UR-063, UR-065, UR-067, UR-068, UR-069, UR-075
**Status:** Built
**Source:** `hooks/hooks.json`

`sa-mermaid-only` and `consistency-check-only` share a `Bash` group, because the agents they judge declare no PowerShell tool. `doc-cli-guard`, `commit-attribution-guard`, `pr-post-ask`, and `pr-verdict-guard` share a `Bash|PowerShell` group. `phi-outbound-guard` and `ferpa-disclosure-guard` share a `WebFetch|Bash|PowerShell` group. `fsa-write-bar` is registered twice, on the write tools and on `Bash`, and `gate-evidence` twice, on `PostToolUse` and on `PostToolUseFailure`. The injection filter needs no PowerShell registration: its PostToolUse matcher `.*` already receives PowerShell results. FR-086 states 28 commands from 21 scripts and counts `consistency-check-only` (FR-385) outside them; the in-scope list of `docs/requirements/BRD-assist-plugin.md` (section 4) states 22 scripts and 29 commands. `CLAUDE.md` and `README.md` state no hook count. A new hook is on the LLM surface (`hooks/`), so its change carries `✓ LLM Security Clear` (NFR-011, NFR-036).

| # | Event | Matcher | Script | Extra argument | Timeout (s) |
|---|---|---|---|---|---|
| 1 | PreToolUse | `Bash` | `sa-mermaid-only` | none | 5 |
| 2 | PreToolUse | `Bash\|PowerShell` | `doc-cli-guard` | none | 5 |
| 3 | PreToolUse | `Bash\|PowerShell` | `commit-attribution-guard` | none | 5 |
| 4 | PreToolUse | `Agent` | `injection-filter` | none | 5 |
| 5 | PreToolUse | `Write\|Edit\|MultiEdit\|NotebookEdit` | `prose-gate` | none | 5 |
| 6 | PreToolUse | `Write\|Edit\|MultiEdit\|NotebookEdit` | `fsa-write-bar` | none | 5 |
| 7 | PostToolUse | `.*` | `injection-filter` | none | 5 |
| 8 | PostToolUse | `Write\|Edit\|MultiEdit\|NotebookEdit` | `prose-advisor` | none | 5 |
| 9 | PostToolUse | `Agent` | `fsa-log` | none | 5 |
| 10 | PostToolUse | `SubagentHandback` | `fsa-log` | none | 5 |
| 11 | UserPromptSubmit | none | `injection-filter` | none | 5 |
| 12 | SessionStart | `startup\|resume` | `health-check` | `--session-start` | 10 |
| 13 | SessionStart | `startup\|resume\|clear\|compact` | `writing-context` | none | 5 |
| 14 | SubagentStart | `.*` | `writing-context` | none | 5 |
| 15 | SubagentStop | `.*` | `fsa-log` | none | 5 |
| 16 | PreToolUse | `Bash\|PowerShell` | `pr-post-ask` | none | 5 |
| 17 | UserPromptSubmit | none | `confirmation-record` | none | 5 |
| 18 | PreToolUse | `Bash\|PowerShell` | `pr-verdict-guard` | none | 5 |
| 19 | PostToolUse | `.*` | `audit-log` | none | 5 |
| 20 | PreToolUse | `Bash` | `fsa-write-bar` | none | 5 |
| 21 | PostToolUse | `Bash` | `gate-evidence` | none | 5 |
| 22 | PostToolUseFailure | `Bash` | `gate-evidence` | none | 5 |
| 23 | PostToolUse | `WebFetch\|WebSearch\|mcp__.*` | `goal-guard` | none | 5 |
| 24 | PreToolUse | `Read\|Grep\|Glob\|Write\|Edit\|MultiEdit\|NotebookEdit` | `data-access-log` | none | 5 |
| 25 | PreToolUse | `WebFetch\|Bash\|PowerShell` | `phi-outbound-guard` | none | 5 |
| 26 | PreToolUse | `WebFetch\|Bash\|PowerShell` | `ferpa-disclosure-guard` | none | 5 |
| 27 | UserPromptSubmit | none | `purpose-capture` | none | 5 |
| 28 | PreToolUse | `Write\|Edit\|MultiEdit` | `code-scan` | none | 5 |
| 29 | PreToolUse | `Bash` | `consistency-check-only` | none | 5 |

#### Scenario: Registration count

- **GIVEN** `hooks/hooks.json`
- **WHEN** a test counts the entries whose `type` is `command`
- **THEN** the count SHALL be 29 across 22 scripts
- **AND** the set of script names SHALL be the script column of the registration table
- **AND** the PreToolUse entry whose command runs `pr-post-ask.js` SHALL sit in a group whose matcher is `Bash|PowerShell`

#### Scenario: Registration timeouts

- **GIVEN** the same file
- **WHEN** a test reads each entry's `timeout`
- **THEN** every entry SHALL read 5, except `health-check.js --session-start`, which SHALL read 10

#### Scenario: Documentation guard matcher

- **GIVEN** the same file
- **WHEN** a test finds the PreToolUse entry whose command runs `doc-cli-guard.js`
- **THEN** the matcher of its group SHALL be `Bash|PowerShell`
- **AND** the entry that runs `sa-mermaid-only.js` SHALL sit in a group whose matcher is `Bash`

#### Scenario: Confirmation hook registrations

- **GIVEN** the same file
- **WHEN** a test reads the entries of `pr-verdict-guard` and `confirmation-record`
- **THEN** the PreToolUse entry that runs `pr-verdict-guard.js` SHALL sit in a group whose matcher is `Bash|PowerShell`
- **AND** `confirmation-record.js` SHALL be registered for the `UserPromptSubmit` event

#### Scenario: Audit, gate, and goal hook registrations

- **GIVEN** the same file
- **WHEN** a test reads the entries of `audit-log`, `gate-evidence`, `goal-guard`, and `fsa-write-bar`
- **THEN** `gate-evidence` SHALL be registered twice, once for `PostToolUse` and once for `PostToolUseFailure`, each on the `Bash` matcher
- **AND** `fsa-write-bar` SHALL be registered twice, once on `Write|Edit|MultiEdit|NotebookEdit` and once on `Bash`

#### Scenario: Compliance hook registrations

- **GIVEN** the same file
- **WHEN** a test reads the entries of the four compliance hooks
- **THEN** `phi-outbound-guard` and `ferpa-disclosure-guard` SHALL each be registered on `PreToolUse` with the matcher `WebFetch|Bash|PowerShell`
- **AND** `data-access-log` SHALL be registered on `PreToolUse` with the matcher `Read|Grep|Glob|Write|Edit|MultiEdit|NotebookEdit`
- **AND** `purpose-capture` SHALL be registered on `UserPromptSubmit`

#### Scenario: Code scan registration

- **GIVEN** the same file
- **WHEN** a test reads the entry of `code-scan`
- **THEN** `code-scan` SHALL be registered on `PreToolUse` with the matcher `Write|Edit|MultiEdit`

#### Scenario: Count in the BRD scope list

- **GIVEN** `docs/requirements/BRD-assist-plugin.md` and `hooks/hooks.json`
- **WHEN** a reviewer compares the counts
- **THEN** both SHALL state 22 scripts and 29 commands

#### Scenario: Registration drift

- **GIVEN** a change that removes the `SubagentHandback` entry
- **WHEN** the registration test runs
- **THEN** the test SHALL fail and name the missing event and matcher

### Requirement: Entry file and Node version gate

Each hook command SHALL start in an ES5 entry file `hooks/<script>.js` that calls `lib/launch.js`, which loads `impl/<script>.js` only on Node 6 or newer and otherwise warns and exits 0 without denying.

**Requirement refs:** FR-087, NFR-017, NFR-009, UR-017
**Status:** Built
**Source:** `hooks/sa-mermaid-only.js` (same shape in all 22 entry files); `MIN_NODE_MAJOR`, `isSupported`, and `launch` in `hooks/lib/launch.js`

Version handling: the major version comes from `process.version` (`v<major>[.<minor>[.<patch>]]`); anything else is "unknown" and unsupported (`nodeVersion` and `isSupported` in `lib/launch.js`).

#### Scenario: Supported Node

- **GIVEN** Node 18
- **WHEN** `node hooks/prose-gate.js` runs with a hook input on stdin
- **THEN** the launcher SHALL load `impl/prose-gate.js` and call its `main()`

#### Scenario: Node older than 6

- **GIVEN** Node 4.9.1 and a writable `CLAUDE_PLUGIN_DATA`
- **WHEN** `node hooks/prose-gate.js` runs
- **THEN** the hook SHALL print `{"systemMessage":"assist-plugin prose-gate hook failed (unsupported-node: Node v4.9.1 is not supported (minimum 6)); this write was not checked"}` and exit 0
- **AND** `hook-health.jsonl` SHALL gain one record with `kind` `unsupported-node`

#### Scenario: Launcher cannot load

- **GIVEN** `hooks/lib/launch.js` is missing
- **WHEN** `node hooks/fsa-log.js` runs
- **THEN** the entry file SHALL print `{"systemMessage":"assist-plugin fsa-log hook failed (launch-error); this subagent report was not checked"}` and exit 0

#### Scenario: Syntax check on Node 6

- **GIVEN** every file under `hooks/`
- **WHEN** Node 6.17.1 parses each file
- **THEN** no file SHALL raise a syntax error

### Requirement: Guard decision and deny output

A guard (a PreToolUse hook run through `guard()` in `lib/health.js`) SHALL block a call only when its decision function `evaluate(input)`, whose only I/O is file reads that a test can replace through an `options` argument, returns an object whose `deny` field is the boolean `true`, by printing one JSON document `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":<reason>}}` and exiting 0; and SHALL ask the user only when `evaluate` returns an object whose `ask` field is the boolean `true` and whose `deny` field is not `true`, by printing one JSON document `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":<reason>}}` and exiting 0.

**Requirement refs:** FR-088, FR-104, FR-206, FR-213, FR-214, FR-233, FR-242, FR-246, NFR-009, NFR-026, NFR-028, NFR-035, UR-017, UR-059, UR-068, UR-069
**Status:** Built
**Source:** `denyOutput`, `askOutput`, and `guard` in `hooks/lib/health.js`; `rules/assist-plugin-rule.md`, Hook Fail-Open Rule

Rules:
- The guards are `sa-mermaid-only`, `consistency-check-only`, `doc-cli-guard`, `commit-attribution-guard`, `prose-gate`, `fsa-write-bar`, `pr-post-ask`, `pr-verdict-guard`, `phi-outbound-guard`, and `ferpa-disclosure-guard`.
- `evaluate(input)` writes nothing, starts no process, and does not touch stdout. Its reads of `CLAUDE_PROJECT_DIR` are replaceable too (`roots` in `fsa-write-bar`; `readDenyRuleApplies` for `lib/read-deny-rules.js`). A hook called with no `options` reads the real files and walks the real file system; the health-check self-test passes the options for every case that would otherwise read test data from disk (FR-118). `ferpa-disclosure-guard` records its disclosure outside `evaluate`, in `run`. The reads inside each guard's `evaluate`:

| Guard | Reads inside `evaluate` | Test options that replace them |
|---|---|---|
| `commit-attribution-guard` | The message file named by `-F`, `--file`, or `--body-file` | `readFile` |
| `prose-gate` | The target file and `prose-gate-allowlist.json` (`lib/prose-diff.js`) | `readFile`, `allowlist`, `tmpdir` |
| `fsa-write-bar` | The `.git` walk on a `task-planner` call, and a directory check of a `cp` or `mv` destination on the shell route | `findGitRoot`, `roots`, `isDirectory` |
| `sa-mermaid-only` | The `.git` walk for a search or an absolute `-i` or `-o` value (FR-093), and for a `grep` an `lstat` of its paths and the settings files | `findGitRoot`, `isRegularFile`, `readDenyRuleApplies`, `managedDir`, `pluginRoot` |
| `consistency-check-only` | The same reads as `sa-mermaid-only` | The same |
| `pr-verdict-guard` | `confirmations.jsonl` in `.agent/governance/confirmations/`, by file read alone (it never reads `pending.jsonl` as a confirmation source), and the `.git` walk that finds the root | `findConfirmation`, `root` |
| `phi-outbound-guard` | `.agent/governance/profile.json`, the committed `.claude/settings.json` env block (through `lib/data-class.js`), a `--body-file` payload, and the `.git` walk that finds the root | `root`, `readFile`, `now` |
| `ferpa-disclosure-guard` | The same reads as `phi-outbound-guard` (the profile holds the student-record patterns, the receiving-party allowlist, and the 34 CFR 99.32(d) exception list) | `root`, `readFile`, `now` |
| `doc-cli-guard` | none | none |
| `pr-post-ask` | none (spec-hooks-pr-post-ask.md, Requirement 7) | none |

- An empty or non-string reason on the deny path becomes `blocked by assist-plugin guard <name>`; on the ask path, `assist-plugin guard <name> asks before this command`.
- Deny wins: a result with `deny: true` prints the deny JSON whatever its `ask` field holds.
- A truthy `ask` value that is not the boolean `true` prints nothing, as for `deny`.
- Only `pr-post-ask` returns `ask: true`. The ask path writes no `hook-health.jsonl` record, because it is a decision and not a failure.
- After a `deny` or `ask` decision, the fail-closed deny included, `guard()` appends a decision record (timestamp, agent identity, decision, rule id) to `.agent/logs/governance/audit.jsonl` through `lib/audit-chain.js`. The record holds no command text (NFR-031). A failed append is noted in `hook-health.jsonl` and never changes the decision (spec-hooks-audit.md, Requirement: Decision logging in every guard).
- A guard listed in `hooks-disabled.json`, `pr-post-ask` included, passes every call with the guard warning (Requirement: Disabled hooks pass through).
- `fsa-write-bar`, `consistency-check-only`, `pr-verdict-guard`, `phi-outbound-guard`, and `ferpa-disclosure-guard` pass a `failClosedFor(input)` classifier (Requirement: Failure path).
- No code path exits with a status other than 0.
- The Hook Fail-Open Rule (`rules/assist-plugin-rule.md`) reads: "Deny only through the `permissionDecision: "deny"` JSON with exit 0 returned by the decision function `evaluate(input)` of a guard, whose only I/O is file reads that a test can replace; a guard asks only through the `permissionDecision: "ask"` JSON with exit 0 when `evaluate` returns `ask: true` (the PR posting ask hook); never exit 2 and never exit non-zero to block. The other denies are the `code-scan` rule deny (a finding at High confidence and HIGH or CRITICAL severity from a rule the store marks blocking) and the fail-closed deny of a security-critical guard or of `code-scan` in blocking mode; `goal-guard` in blocking mode replaces the tool result instead (the exception above)". The rule file is on the LLM surface (NFR-011).
- The deny and allow behavior of each guard is in its own spec.

#### Scenario: Positive match

- **GIVEN** the Bash command `ctx7 login`
- **WHEN** `doc-cli-guard` evaluates it
- **THEN** the hook SHALL print the deny JSON with the reason `ctx7 login writes config or credentials; ask the user to run it themselves` and exit 0

#### Scenario: No match

- **GIVEN** the Bash command `git status` from the main session
- **WHEN** every Bash guard evaluates it
- **THEN** each guard SHALL print nothing and exit 0

#### Scenario: Truthy value that is not true

- **GIVEN** a guard whose `evaluate` returns `{"deny": "yes"}`
- **WHEN** the runtime reads the decision
- **THEN** the runtime SHALL print nothing and exit 0

#### Scenario: Reads a test can replace

- **GIVEN** the Bash command `git commit -F msg.txt`, an absolute input `cwd`, and a test reader that returns, for `<cwd>/msg.txt`, a message ending with `Co-Authored-By: Claude <noreply@anthropic.com>`
- **WHEN** a test calls `commit-attribution-guard`'s `evaluate(input, {readFile: <test reader>})`
- **THEN** `evaluate` SHALL return `deny: true` from the reader's text
- **AND** it SHALL write no file and start no process

#### Scenario: Git walk replaced in a test

- **GIVEN** `assist-plugin:task-planner` writes `<repo>/docs/task-plans/task-plan-x.md` with the input `cwd` `<repo>/src`, where neither directory exists on disk
- **WHEN** a test calls `fsa-write-bar`'s `evaluate(input, {roots: ["<repo>/src"], findGitRoot: () => "<repo>"})`
- **THEN** `evaluate` SHALL allow the write without checking the real file system for `.git`

#### Scenario: Wording in the rule file

- **GIVEN** `rules/assist-plugin-rule.md`
- **WHEN** a reviewer reads the first requirement line of the Hook Fail-Open Rule
- **THEN** the line SHALL name the decision function `evaluate(input)` whose only I/O is file reads that a test can replace, SHALL NOT call it pure, and SHALL name the ask JSON of the PR posting ask hook

#### Scenario: Ask output

- **GIVEN** a guard whose `evaluate` returns `{"deny": false, "ask": true, "reason": "r"}`
- **WHEN** the runtime finishes
- **THEN** stdout SHALL hold exactly `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"r"}}` and the exit status SHALL be 0

#### Scenario: Deny wins over ask

- **GIVEN** a guard whose `evaluate` returns `{"deny": true, "ask": true, "reason": "r"}`
- **WHEN** the runtime finishes
- **THEN** stdout SHALL hold the deny JSON and no ask JSON

#### Scenario: Truthy ask that is not true

- **GIVEN** a guard whose `evaluate` returns `{"ask": "yes"}`
- **WHEN** the runtime reads the decision
- **THEN** the runtime SHALL print nothing and exit 0

#### Scenario: Prose-gate reads only the target file and the allowlist

- **GIVEN** `CLAUDE_PROJECT_DIR=/p`, a Write to `/p/docs/tts/a.md` from the input `cwd` `/p/src` whose added text holds an em dash outside any fence, and a test reader that returns null
- **WHEN** a test calls `prose-gate`'s `evaluate(input, {readFile: <test reader>, allowlist: [], tmpdir: "/t"})`
- **THEN** `evaluate` SHALL return `deny: true`
- **AND** it SHALL check no directory for `.git` and read no file except through the reader

### Requirement: Filter output

A filter (a hook run through `transform()` in `lib/health.js`) SHALL print output only when its function returns an object holding a `stdout` object, printing that object as one JSON document, flushed before exit 0.

**Requirement refs:** FR-088, FR-089, FR-219, FR-220, FR-221, FR-224, FR-230, FR-232, FR-238, FR-242, FR-247, NFR-009, NFR-026, NFR-028, NFR-031, NFR-035, UR-017, UR-059
**Status:** Built
**Source:** `transform` and `writeStdoutFlushed` in `hooks/lib/health.js`

Rules:
- The filters are `injection-filter`, `prose-advisor`, `fsa-log`, `writing-context`, `confirmation-record`, `audit-log`, `gate-evidence`, `goal-guard`, `purpose-capture`, `data-access-log`, and `code-scan`.
- A result with a `logKind` matching `^[a-z-]{1,40}$` adds one health-log record of that kind with the result's `message`.
- A `stdout` object that cannot be serialized goes to the failure path with kind `exception`.
- A filter blocks nothing, with two exceptions that apply only after the user promotes the rule to blocking: `code-scan` denies a code-file write, and `goal-guard` withholds a tool result (spec-hooks-code-scan.md, spec-hooks-goal-guard.md). Both pass `failClosedFor` to `transform()`. `injection-filter` may return `permissionDecision: "ask"` (spec-hooks-injection-filter.md).
- `confirmation-record` reads the user's own prompt and records a confirmation only when the prompt carries the matching token. When it cannot write, no record exists and `pr-verdict-guard` denies the post.
- `data-access-log` is a report-only logging filter that is never disabled, because disabling it would stop the access trail (NFR-032). `purpose-capture` is disabled on a self-test failure; it then writes nothing and the access logs read the purpose as `unstated`.

#### Scenario: Positive result

- **GIVEN** `writing-context` returns `{"stdout": {"hookSpecificOutput": {...}}}`
- **WHEN** the runtime finishes
- **THEN** stdout SHALL hold exactly that JSON and the exit status SHALL be 0

#### Scenario: Null result

- **GIVEN** `prose-advisor` returns `null` for a clean write
- **WHEN** the runtime finishes
- **THEN** stdout SHALL be empty and the exit status SHALL be 0

#### Scenario: Output that cannot be serialized

- **GIVEN** a filter returns a `stdout` object that holds a circular reference
- **WHEN** the runtime serializes it
- **THEN** the runtime SHALL take the failure path with kind `exception`, print only the `systemMessage` warning, and exit 0

### Requirement: Failure path

Every hook SHALL, on a thrown error, uncaught exception, unhandled rejection, stdin error, malformed input, timeout, unsupported Node, or launcher error, append one health-log record, print only `{"systemMessage": "assist-plugin <hook> hook failed (<kind>[: <detail>]); <suffix>"}`, and exit 0 so the call proceeds, except that a security-critical hook SHALL deny its own guarded operation class on the failure. A hook MAY declare an optional `failClosedFor(input)` classifier; when a failure occurs after the input was parsed and the classifier assigns the call to the guarded class, the runtime SHALL append the health-log record and print the `permissionDecision: "deny"` JSON (or, for `goal-guard`, its withholding output) with exit 0 in place of the warning; a call the classifier does not assign to the class SHALL still proceed, and no path SHALL exit non-zero.

**Requirement refs:** FR-089, NFR-009, NFR-028, UR-017, BR-007; NFR-026 (the fail-closed deny gets a decision record)
**Status:** Built
**Source:** `failOpen`, `inGuardedClass`, `closedText`, `installHandlers`, `guard`, and `transform` in `hooks/lib/health.js`; `suffixFor` in `hooks/lib/launch.js`

Failure kinds and where they arise:

| Kind | Raised by | Detail text |
|---|---|---|
| `unsupported-node` | `launch` in `lib/launch.js` | `Node <version> is not supported (minimum 6)` |
| `launch-error` | `launch` in `lib/launch.js`, entry files | `could not start` plus the error description |
| `uncaught-exception`, `unhandled-rejection` | `installHandlers` | error description |
| `timeout` | `startWatchdog`; `evaluateBounded` for a call in the fail-closed class | `no result within 3000 ms` (8000 ms for `health-check`) |
| `stdin-error` | `guard`, `transform` | `could not read hook input` |
| `malformed-input` | `guard`, `transform` | `hook input is not valid JSON` |
| `exception` | `guard`, `transform`, `impl/health-check.js` | `guard logic failed`, `filter logic failed`, `filter output could not be serialized`, or `health check failed`, each followed by the error description |

The suffix depends on where the failure arises:

| Where | Suffix |
|---|---|
| `lib/launch.js` (`unsupported-node`, `launch-error`), by hook (`suffixFor`) | `health-check`: the health check did not run; `injection-filter`: this content was not filtered; `prose-gate`, `fsa-write-bar`: this write was not checked; `prose-advisor`: this write was not reviewed; `writing-context`: the writing standard was not loaded; `fsa-log`: this subagent report was not checked; `confirmation-record`: your confirmation was not recorded; `purpose-capture`: your session purpose was not recorded; `data-access-log`: your access was not logged; `code-scan`: this write was not scanned for insecure code; `phi-outbound-guard`: this outbound call was not checked for PHI; `ferpa-disclosure-guard`: this outbound call was not checked for education-record data; every other hook: this command was not checked |
| `guard()` in `lib/health.js` (every guard) | this command was not checked (`guard()` passes no suffix) |
| `transform()` in `lib/health.js` | the hook's own: `injection-filter` this content was not filtered (the default); `prose-advisor` this write was not reviewed; `writing-context` the writing standard was not loaded; `fsa-log` this subagent report was not checked; `confirmation-record` your confirmation was not recorded, so the post stays blocked; `audit-log` this action was not logged; `data-access-log` this access was not logged; `gate-evidence` this result was not recorded as gate evidence; `goal-guard` this result was not checked for goal hijack; `purpose-capture` your session purpose was not recorded; `code-scan` this write was not scanned for insecure code |
| `impl/health-check.js` | the health check did not complete |

Only the first failure of a process prints; later failures in the same process are ignored (the `finished` flag).

The security-critical class is `pr-verdict-guard` (FR-214), any hook-level wiring of FR-217, `phi-outbound-guard` (FR-233), `ferpa-disclosure-guard` (FR-246), `consistency-check-only` (FR-385, NFR-052), and the controls FR-220 (`code-scan`, in blocking mode), FR-223 (the `fsa-write-bar` shell route), and FR-231. `goal-guard` in blocking mode fails closed too (spec-hooks-goal-guard.md). The classifier is cheap and never throws; a classifier that throws counts as outside the class. A stdin error, malformed input, a disabled hook, and a launcher failure proceed for every hook. An absent `profile.json` is not an error and leaves its controls log-only; a guard whose `evaluate` finds its configuration unreadable or malformed denies through its own result. The health-log message of a fail-closed failure starts with `fail-closed`. That record holds no agent identity, decision, or rule id; the decision record of NFR-026 goes to the audit log (Requirement: Guard decision and deny output).

#### Scenario: Malformed input

- **GIVEN** `fsa-write-bar` receives the stdin text `not json`
- **WHEN** it runs
- **THEN** it SHALL print `{"systemMessage":"assist-plugin fsa-write-bar hook failed (malformed-input: hook input is not valid JSON); this command was not checked"}` and exit 0
- **AND** the write SHALL proceed

#### Scenario: Guard logic throws

- **GIVEN** a guard whose `evaluate` throws a `TypeError` at line 65 of `impl/doc-cli-guard.js`
- **WHEN** the runtime calls it
- **THEN** the hook SHALL print a `systemMessage` naming kind `exception` and exit 0
- **AND** the health-log record's message SHALL read `guard logic failed: TypeError at doc-cli-guard.js:65`

#### Scenario: Warning write fails

- **GIVEN** stdout is closed so the warning cannot be written
- **WHEN** the hook reaches the failure path
- **THEN** the hook SHALL exit 0 without output

#### Scenario: Fail-closed for the guarded class

- **GIVEN** a security-critical guard whose `failClosedFor(input)` assigns `gh pr review 42 --approve` to its guarded class
- **WHEN** the guard's `evaluate` throws or times out
- **THEN** the runtime SHALL print the `permissionDecision: "deny"` JSON and exit 0
- **AND** the runtime SHALL append one `hook-health.jsonl` record for the failure

#### Scenario: Call outside the class still proceeds

- **GIVEN** the same guard and the command `ls`, which `failClosedFor` does not assign to the class
- **WHEN** the guard's `evaluate` throws
- **THEN** the runtime SHALL print only the `systemMessage` warning and exit 0, and the call SHALL proceed

### Requirement: Watchdog

Each guard and filter SHALL give up after 3000 ms of waiting for its input, before Claude Code's registered 5 s timeout, by taking the failure path with kind `timeout`. For a call in a fail-closed class, `evaluate` (or the filter) SHALL also run under a 3000 ms limit, less the time already spent and at least 100 ms, and SHALL take the failure path with kind `timeout` when it runs past it. A fail-open hook, and a call outside the class, have no limit on `evaluate` and end at Claude Code's 5 s timeout, with no output and no record.

**Requirement refs:** NFR-007, NFR-009
**Status:** Built
**Source:** `WATCHDOG_MS`, `startWatchdog`, and `evaluateBounded` in `hooks/lib/health.js`; `WATCHDOG_MS` in `hooks/impl/health-check.js`

The watchdog timer is `unref`'d, so a hook that finishes early exits without waiting for it. `health-check` uses an 8000 ms watchdog against its 10 s registration. The timer cannot fire while `evaluate` runs synchronously, so the evaluation limit is a `vm` time limit, which a `try`/`catch` inside `evaluate` cannot catch.

Not covered by either limit:

- A blocking native call, such as a read of a FIFO or a stalled network share.
- A hang before the input is parsed: process start, module load, or stdin that never closes (the timer fails open there).
- A slow classifier, which runs on every parsed call outside the limit; classifiers stay linear.
- A process that crashes, or that Claude Code kills at 5 s because start-up took too long.
- A call the classifier misses, such as a program name split by quotes.
- Any audit append cut off by the limit (a `ferpa-disclosure-guard` disclosure, or a record of a blocking `goal-guard` or `code-scan`) can leave `audit.lock` for up to 30 s (`STALE_LOCK_MS`); disclosures in that window are denied as `log-failed`, and other audit records are lost.

#### Scenario: Hook does not answer

- **GIVEN** a guard whose stdin never closes
- **WHEN** 3000 ms pass
- **THEN** the hook SHALL print a `systemMessage` naming kind `timeout` and exit 0
- **AND** `hook-health.jsonl` SHALL gain one record with `kind` `timeout`

#### Scenario: Evaluation does not return

- **GIVEN** a covered call of a security-critical guard whose `evaluate` never returns
- **WHEN** the evaluation limit passes
- **THEN** the hook SHALL print the `permissionDecision: "deny"` JSON and exit 0
- **AND** `hook-health.jsonl` SHALL gain one record with `kind` `timeout`

#### Scenario: Prompt finish

- **GIVEN** a guard that finishes in 50 ms
- **WHEN** it exits
- **THEN** the process SHALL exit without waiting for the watchdog

### Requirement: Disabled hooks pass through

The runtime SHALL let a call proceed without running a hook's logic when `${CLAUDE_PLUGIN_DATA}/hooks-disabled.json` lists that hook's name, warning on every call for a guard and once per disable event for a filter.

**Requirement refs:** FR-091, NFR-009, UR-017
**Status:** Built
**Source:** `cleanDisabled`, `readDisabled`, `disabledNoticeShown`, `guard`, and `transform` in `hooks/lib/health.js`

Rules:
- Only keys matching `^[a-z-]{1,40}$` count; `reason` and `ts` are sanitized or replaced by `<invalid>`. A missing, unreadable, or non-object file means no hook is disabled.
- Guard warning: `assist-plugin <name> guard is disabled (<reason>); protection is off and this command was not checked. Run /assist-plugin:health for details.`
- Filter warning: `assist-plugin <name> is disabled (<reason>); <note>. Run /assist-plugin:health for details.`, where `<note>` is the filter's own `disabledNote` (for `fsa-log`, `subagent reports are no longer logged or checked`), by default `protection is off and this content was not filtered`. The filter warning shows once per `ts` value, remembered in `health-state.json` under `disabledNotice`.
- A skipped call of a listed hook records one `guard-disabled` event in the audit log per hook and project while the entry keeps its `ts` (spec-hooks-audit.md).
- The producer side (when `health-check` adds or removes an entry) is in spec-hooks-health-check.md.

#### Scenario: Disabled guard

- **GIVEN** `hooks-disabled.json` holds `{"doc-cli-guard": {"reason": "self-test: known-safe command denied (1 case)", "ts": "2026-10-14T09:00:00.000Z"}}`
- **WHEN** a Bash call runs `ctx7 login`
- **THEN** `doc-cli-guard` SHALL print the guard warning and exit 0 without a deny decision

#### Scenario: Disabled filter warns once

- **GIVEN** `injection-filter` is listed with one `ts` value
- **WHEN** two `WebFetch` results arrive in turn
- **THEN** the first SHALL produce the filter warning and the second SHALL produce no output

#### Scenario: Corrupt flag file

- **GIVEN** `hooks-disabled.json` holds the text `[1, 2]`
- **WHEN** any guard runs
- **THEN** the guard SHALL run its normal logic

### Requirement: Health log content, privacy, and cap

The runtime SHALL record each hook failure in `${CLAUDE_PLUGIN_DATA}/hook-health.jsonl` as one JSON line `{ts, hook, node, kind, message}` that holds no command text, arguments, environment values, stdin, or error message text, keeping only the newest 200 lines.

**Requirement refs:** FR-090, NFR-014, NFR-016, UR-018, BR-006
**Status:** Built
**Source:** `sanitize`, `cleanLogEntry`, `appendJsonl`, `appendLog`, `logEvent`, `describeError`, and `failOpen` in `hooks/lib/health.js`

Field rules:
- `ts`: ISO 8601 UTC with milliseconds; `node`: `v<major>[.<minor>[.<patch>]]`; `hook` and `kind`: `^[a-z-]{1,40}$`.
- `message`: a fixed detail string from plugin code plus an error description of name, `code` (`^[A-Z0-9_]{1,30}$`), and the first `<file>.js:<line>` of the stack. The error's own message is never copied, because a `JSON.parse` message can quote the input.
- `sanitize()` replaces control characters with spaces and cuts text to 200 characters.
- After each append the file is read back, and when it holds more than 200 lines the newest 200 are written to a temporary file and renamed over it.
- When `CLAUDE_PLUGIN_DATA` is unset, nothing is logged and guards cannot be disabled; the hooks still fail open (section 7 constraints of `docs/requirements/FR-NFR-assist-plugin.md`).
- A health-log write failure never changes the hook's outcome.

#### Scenario: Secret in a failing command

- **GIVEN** a guard throws while evaluating a command that holds the string `token=abc123`
- **WHEN** the runtime logs the failure
- **THEN** the record SHALL hold the error name and source line
- **AND** the file SHALL NOT contain `abc123`

#### Scenario: Line cap

- **GIVEN** `hook-health.jsonl` holds 200 lines
- **WHEN** another failure is logged
- **THEN** the file SHALL hold 200 lines, the oldest one removed

#### Scenario: Data directory unset

- **GIVEN** `CLAUDE_PLUGIN_DATA` is unset
- **WHEN** a hook receives malformed input
- **THEN** the hook SHALL print the `systemMessage` warning and exit 0
- **AND** no log file SHALL be created

## Topology

Component connections and data direction. Source: [spec-hooks-platform-topology.mmd](spec-hooks-platform-topology.mmd).

```mermaid
flowchart LR
  CC["Claude Code<br/>hook event"] -->|"stdin: hook input JSON"| ENTRY["hooks/NAME.js<br/>ES5 entry file"]
  ENTRY -->|require| LAUNCH["lib/launch.js<br/>Node 6+ gate"]
  LAUNCH -->|"require, main()"| IMPL["impl/NAME.js<br/>evaluate(input)"]
  IMPL -->|"runs inside"| RT["lib/health.js<br/>guard() or transform()"]
  RT -->|"stdout JSON, exit 0"| CC
  RT -->|append| HLOG[("hook-health.jsonl<br/>newest 200 lines")]
  RT -->|read| DIS[("hooks-disabled.json")]
  IMPL -->|"fsa-log appends"| FLOG[("fsa-log.jsonl<br/>rotated at 1 MiB")]
  HC["impl/health-check.js<br/>SessionStart and /health"] -->|"self-test evaluate()"| IMPL
  HC -->|write| DIS
  HC -->|read| HLOG
  HC -->|read| FLOG
  IMPL -->|require| TABLES["lib/fsa-tables.js<br/>lib/fsa-paths.js"]
  IMPL -->|require| GIT["lib/git-root.js<br/>.git walk, no git process"]
  GIT -->|"stat .git from the input cwd upward"| PFS[("project file system")]
  SCRIPTS["scripts/check-fsa-tables.js<br/>scripts/sync-writing-standard.js"] -->|require| TABLES
  SCRIPTS -->|read| MD["agents, skills, rules<br/>markdown"]
```

## Cloud boundaries

Not applicable: every component runs as a local Node process on the user's machine.

## Failure modes

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| `node` missing from PATH | No hook runs; Claude Code shows its own hook error and the call proceeds | Claude Code hook error notice | `/assist-plugin:health` finding `node: command not found` (FR-166, Area C) |
| Node older than 6 | Guards and filters do not run | `unsupported-node` warning and log record | Install Node 6 or newer |
| Hook logic bug (throw) | That call is unchecked | `exception` warning and log record | Report; self-test may auto-disable the hook (spec-hooks-health-check.md) |
| Input never arrives | Call waits up to 3 s | `timeout` record | Watchdog takes the failure path |
| `evaluate` hangs | Fail-closed class: denied after up to 3 s. Otherwise the call waits for Claude Code's 5 s timeout | `timeout` record for the fail-closed class only | Evaluation limit |
| Guard denies safe calls | User work blocked | SessionStart self-test false deny | Auto-disable until a later self-test passes (FR-091) |
| `CLAUDE_PLUGIN_DATA` unset | No log, no auto-disable | Report line `Data directory: NOT SET` | Run through Claude Code with the plugin installed |
| Data directory unwritable | No log | Health log stays empty; `fsa-log` reports `log-write-error` when its own write fails | Fix permissions |
| A subagent writes through Bash | `fsa-write-bar` judges only writes to protected paths and `record` runs on the shell route; a command built from a variable or run by another program passes | none | Best-effort (FR-223; `docs/requirements/FR-NFR-assist-plugin.md` section 6); hooks are guardrails |
| `pr-post-ask` disabled, failing, or bypassed by a listed gap | A PR comment, merge, or close runs after only the written confirmation of the calling flow; a verdict post in a form `pr-verdict-guard` reads is still denied without a recorded confirmation, and a form neither hook reads (a command string run by another program, a substitution in another program's argument) passes both; `pr-verdict-guard` reads a Bash `eval` string, which `pr-post-ask` does not | Guard warning or `hook-health.jsonl` record; a listed gap is not detected | The calling flow's own confirmation still applies; the hook is a best-effort guardrail (FR-206, FR-NFR section 6; `DECISIONS.md:258-261`) |
| A security-critical hook cannot evaluate | The guarded operation class is denied; other calls proceed | Deny reason; `hook-health.jsonl` record starting `fail-closed` | Fix the cause; `/assist-plugin:health` |

## Non-functional requirements addressed

| NFR | Target | How this architecture achieves it |
|---|---|---|
| NFR-007 | Each command finishes within 5 s (10 s for the SessionStart health check) | Registered timeouts; 3 s input watchdog in `guard()` and `transform()` and a 3 s evaluation limit for the fail-closed class, 8 s in `health-check` |
| NFR-009 | 0 denials from any failure kind outside the security-critical class; exit status 0 | Deny comes only from a positive result or the fail-closed classifier; every branch ends in `exitZero()` |
| NFR-011 | `✓ LLM Security Clear` before merging any change under `hooks/**` or `rules/*.md` | Change-control rule owned by Area A (FR-061); applies to every file this spec and its children name under `hooks/`, `rules/`, and `agents/` |
| NFR-014 | 200 health-log lines, 64 KB per message file; `fsa-log` has no line cap and rotates by size (NFR-032) | `MAX_LOG_LINES` in `lib/health.js`; `ROTATION_BYTES` in `impl/fsa-log.js`; `MAX_FILE_BYTES` in `impl/commit-attribution-guard.js` |
| NFR-016 | 0 command, argument, environment, stdin, prompt, or report fields in the two logs | Fixed detail strings, error description without message, validated fields (`describeError`, `cleanLogEntry`; spec-hooks-fsa-log.md) |
| NFR-017 | Parse and run on Node 6 or newer | ES5 entry files, `lib/launch.js`, and `lib/health.js`; ES2015 elsewhere; matrix 6.17.1, 8, 10, 12, 14, 18, 26 (the header of `lib/launch.js`) |
| NFR-025 | `pr-post-ask` adds at most 110 ms per Bash or PowerShell call (median of 20 runs on a `git status` input; method confirmed at `DECISIONS.md:243-246`) | No I/O in `evaluate`; one `lex` pass per command, plus one per PowerShell part and per command substitution it judges (spec-hooks-pr-post-ask.md, Performance considerations). The measured median is 57.6 ms (`.agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md:95`, 2026-10-22) |

## Design decisions

| Decision | Options considered | Chosen | Rationale |
|---|---|---|---|
| Ask and deny in one result | Ask wins; deny wins | Deny wins | A positive deny must not be downgraded to a prompt |
| How a hook blocks a call | Exit status 2; deny JSON with exit 0 | Deny JSON with exit 0 | Exit 2 also fires on crashes and would turn bugs into blocks; JSON makes the deny an explicit positive result (`rules/assist-plugin-rule.md`, Hook Fail-Open Rule) |
| Where the Node check lives | In each module; in a separate ES5 launcher | ES5 entry plus `lib/launch.js` | An ES2015 module fails to parse on old Node before any check could run |
| Decision logic placement | Inline in `main()`; a separate `evaluate()` plus a shared runner | `evaluate()` plus `guard()` and `transform()` | `health-check` self-tests the same function the hook runs |
| Timeout handling | Rely on Claude Code's timeout; own watchdog | Own 3 s watchdog, plus a `vm` limit on `evaluate` for the fail-closed class | The hook logs a `timeout` record and warns before Claude Code kills it |
| Disabled-hook notice | Every call; once per disable | Guards every call, filters once | A guard's protection gap matters per command; filters fire on every tool result and would flood the session |
| Error text in the log | Copy `err.message`; name, code, and line only | Name, code, and line | `JSON.parse` errors can quote input that holds secrets (NFR-016) |
| Hook process working directory | Inherit the session's; `cd` to the plugin root | `cd` to the plugin root | Module resolution does not depend on the session; the project comes from the input's `cwd` or `CLAUDE_PROJECT_DIR` |

## Sub-feature breakdown

| Sub-feature | Spec file | Description |
|---|---|---|
| Bash CLI guards | spec-hooks-bash-guards.md | `sa-mermaid-only`, `doc-cli-guard`, and `consistency-check-only` (FR-092 to FR-094, FR-198, FR-385), with absolute `mmdc` paths under the git root, PowerShell coverage, package runners, and Windows program names |
| Commit attribution guard | spec-hooks-commit-attribution-guard.md | AI attribution lines in commit messages and PR bodies (FR-095 to FR-098) |
| Injection filter | spec-hooks-injection-filter.md | Marker replacement in untrusted tool results, subagent prompts, typed prompts (FR-099 to FR-102, FR-198), PowerShell download results included |
| Prose hooks | spec-hooks-prose-hooks.md | `prose-gate` and `prose-advisor` (FR-103 to FR-106, FR-213); they judge `docs/tts/` like any prose file |
| Writing context | spec-hooks-writing-context.md | Compact writing standard injected at session and subagent start (FR-107), with a report-only self-test (FR-118) |
| Terse output style | spec-hooks-terse-output-style.md | Opt-in output style (FR-125) |
| FSA write bar | spec-hooks-fsa-write-bar.md | Per-agent write limits and protected paths (FR-108 to FR-114), with the `docs/task-plans/` scope (FR-186) |
| FSA log | spec-hooks-fsa-log.md | Terminal-block log in warn mode (FR-115 to FR-117) |
| Health check | spec-hooks-health-check.md | Self-tests, auto-disable, session notice, report (FR-091, FR-118 to FR-120) |
| FSA table check | spec-hooks-fsa-table-check.md | Drift check, write guard lists included (FR-121, FR-122, FR-126 to FR-129, FR-180) |
| Writing standard sync | spec-hooks-writing-standard-sync.md | Report Writing Standard block sync (FR-123, FR-124) |
| PR posting ask hook | spec-hooks-pr-post-ask.md | Asks before `gh` and `bkt` commands that post to, merge, or close a pull request (FR-206) |
| Governance audit log | spec-hooks-audit.md | `audit-chain.js`, the `audit-log` hook, decision, first-session, and disablement logging, and chain verification (FR-224, FR-225, FR-228, NFR-026, NFR-030, NFR-032) |
| Goal-hijack guardrail | spec-hooks-goal-guard.md | `goal-guard`, advisory by default (FR-219, FR-238) |
| Compliance control subsystem | spec-hooks-compliance.md | Governance profile and data-class tags, session purpose capture, FERPA and HIPAA access logs, PHI and FERPA outbound guards, and BAA readiness (FR-230, FR-232, FR-233, FR-234, FR-243, FR-244, FR-246, FR-247, NFR-028) |
| Insecure-code scan and severity routing | spec-hooks-code-scan.md | The `code-scan` hook, `route(finding)`, the rule-mode store, the advisory baseline, and the promotion gate (FR-220, FR-237, FR-238, FR-239, NFR-028, NFR-034) |
| Strict JSON parser | spec-hooks-strict-json.md | Dependency-free strict JSON parser that rejects a duplicate key at any depth and nesting deeper than 32 levels with a position-only error (NFR-016), used by the rule-mode, profile, and confirmation-store readers and reported by the health check (FR-248, FR-249) |

The `gate-evidence` hook has no child spec; its semantics are in spec-orchestration-review-gates.md (Requirement 14).
Its allowlist accepts `npx --no`, and not `npx --yes`, before `jest` and `vitest` (spec-test-report.md, Requirement 9), and it records a run of the plugin's own report script as the inner command (spec-test-report.md, Requirement 11).

## Submodule scope

Not applicable: the plugin has no submodules.

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Any failure kind in the Failure path table | Log a record, print one `systemMessage`, exit 0 | The user sees one warning line; the tool call or content proceeds unchecked |
| Health-log write fails | Ignore the write error | The warning still prints; nothing is logged |
| stdout write fails | Fall back from `fs.writeSync` to the stream, then give up | Exit 0 with no output |
| Disabled hook | Skip the logic, warn | The call proceeds unchecked |
| Failure on a guarded-class call of a security-critical hook | Log a `fail-closed` record, print the deny or withholding output, exit 0 | The guarded call is denied or its result withheld |
| Unknown or extra hook input fields | Ignored | Normal evaluation |

## Events

| Event name | Producer | Consumer(s) | Payload summary | Guarantee |
|---|---|---|---|---|
| PreToolUse, PostToolUse, PostToolUseFailure, UserPromptSubmit, SessionStart, SubagentStart, SubagentStop | Claude Code | The hooks in the registration table | Hook input JSON on stdin | One invocation per matching registration, best-effort (fail-open) |
| Hook output | Each hook | Claude Code | Deny JSON, ask JSON, filter JSON, or `systemMessage` | Best-effort; exit 0 on every path |
| `hook-health.jsonl` record | `lib/health.js`, `fsa-log` (`log-write-error`), `writing-context` (`missing-standard`, `empty-standard`, `standard-truncated`) | `health-check` session notice and report | `{ts, hook, node, kind, message}` | Best-effort append, newest 200 kept |
| `hooks-disabled.json` entry | `health-check` | `guard()`, `transform()` | `{<hook>: {reason, ts}}` | Atomic rewrite |
| `fsa-log.jsonl` record | `fsa-log` | `fsa-log`, `health-check` | See spec-hooks-fsa-log.md | Best-effort append, rotated by size |
| `audit.jsonl` record | `lib/health.js` and the logging hooks | `scripts/verify-audit-chain.js`, evidence export | See spec-hooks-audit.md | Best-effort append, hash-chained |

## Known limitations

KL-48 restates `docs/requirements/FR-NFR-run-context.md`.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-48 | CWE-693 | plugins/assist-plugin/hooks | A shell write of `.agent/context/**` or a `record` run built from a variable, run by another program, made through a symlink or piped script, or made through PowerShell (write verbs for a write) is not denied. Nor is a shell write that names a parent directory of the run folder only as `.` or a variable, whose target is made only of wildcards, or that runs `mkdir` and a copy into the new directory in one command, unless the destination names a protected directory or the command is a directory copy to a directory above a protected path (FR-223). | `decisions/20270101-19-the-write-bar-denies-store-writes-and-record-mode.md`; `decisions/20270101-29` |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| BR-006 | Requirement: Health log content, privacy, and cap | Log privacy scenario |
| BR-007 | Requirement: Failure path; Non-functional requirements addressed | Fail-open scenarios; SC-004 run with malformed input and Node older than 6 |
| UR-017 | Requirement: Failure path; Requirement: Disabled hooks pass through | Malformed input and disabled-guard scenarios |
| UR-018 | Requirement: Health log content, privacy, and cap | Line cap scenario; `/assist-plugin:health` report |
| FR-086 | Requirement: Hook registration | Registration count (29 across 22 scripts), timeout, and matcher tests on `hooks/hooks.json` (`tests/hooks/hooks-registration.test.js`); BRD count comparison |
| FR-087 | Requirement: Entry file and Node version gate | Node 4 and Node 18 runs of an entry file |
| FR-088 | Requirement: Guard decision and deny output; Requirement: Filter output | `ctx7 login` deny test; truthy-value test; reads-a-test-can-replace tests |
| FR-089 | Requirement: Failure path | Malformed input, throw, and closed-stdout tests |
| FR-090 | Requirement: Health log content, privacy, and cap | Secret-in-command and line-cap tests |
| FR-091 | Requirement: Disabled hooks pass through (consumer side) | Disabled guard and filter tests; producer side in spec-hooks-health-check.md |
| FR-104, FR-213 | Requirement: Guard decision and deny output | Scenario Prose-gate reads only the target file and the allowlist, with a stubbed `fs.statSync` that fails the test when called |
| FR-206 | Requirement: Guard decision and deny output (ask output); Requirement: Hook registration (row 16) | Ask-output, deny-wins, and truthy-ask tests of `guard()` (`tests/hooks/pr-post-ask-runtime.test.js`); child traceability in spec-hooks-pr-post-ask.md |
| FR-214, FR-242, NFR-035 | Requirements: Hook registration, Guard decision and deny output, Filter output | `pr-verdict-guard` listed as a guard and `confirmation-record` as a filter; self-test PASS lines in the health report (spec-hooks-health-check.md) |
| FR-217, FR-223, FR-231 | Requirement: Failure path | Named as members of the NFR-028 security-critical class; each requirement's behavior is verified in its own spec |
| FR-219, FR-221, FR-224, FR-228, NFR-035 | Requirements: Hook registration, Filter output | `audit-log`, `gate-evidence`, and `goal-guard` listed as filters and registered; behavior and self-tests in spec-hooks-audit.md, spec-orchestration-review-gates.md, spec-hooks-goal-guard.md, and spec-hooks-health-check.md |
| FR-220, FR-238, NFR-035 | Requirements: Hook registration, Filter output | `code-scan` listed as a filter and registered; behavior in spec-hooks-code-scan.md and spec-hooks-health-check.md |
| FR-230, FR-232, FR-247, NFR-035 | Requirement: Filter output | `purpose-capture` and `data-access-log` listed as filters and registered; behavior in spec-hooks-compliance.md and spec-hooks-health-check.md |
| FR-233, FR-246, NFR-028 | Requirement: Guard decision and deny output | `phi-outbound-guard` and `ferpa-disclosure-guard` listed as guards with `failClosedFor(input)`; behavior in spec-hooks-compliance.md and spec-hooks-health-check.md |
| FR-237, FR-239, FR-241, NFR-034 | Components | `lib/severity.js`, `lib/sarif.js`, `lib/code-rules.js`, and the rule-mode and review-findings stores; behavior in spec-hooks-code-scan.md, spec-orchestration-review-gates.md, and spec-orchestration-dispatch.md |
| FR-245 | Components (project-root stores) | The protected stores are barred from subagent writes by `fsa-write-bar` (spec-hooks-fsa-write-bar.md) |
| FR-248, FR-249 | Sub-feature breakdown | spec-hooks-strict-json.md and spec-hooks-health-check.md |
| FR-385, NFR-052 | Requirements: Hook registration, Failure path | Registration test; spec-hooks-bash-guards.md |
| FR-418 | Failure modes | spec-hooks-fsa-write-bar.md, Requirement: .agent/context/** and `record` runs are main-session only |
| FR-423, FR-424 | Sub-feature breakdown | spec-orchestration-review-gates.md and spec-test-report.md, Requirements 9 and 11 |
| NFR-007 | Requirement: Watchdog | Stalled-stdin test |
| NFR-009 | Requirement: Failure path; Requirement: Watchdog | One test per failure kind, each asserting exit 0 and no deny outside the security-critical class |
| NFR-011, NFR-036 | Non-functional requirements addressed; Requirement: Hook registration | Merge policy review of `✓ LLM Security Clear` |
| NFR-014 | Requirement: Health log content, privacy, and cap | Line cap test; bounds in child specs |
| NFR-016 | Requirement: Health log content, privacy, and cap | Secret-in-command test |
| NFR-017 | Requirement: Entry file and Node version gate | Node 6.17.1 parse of every file under `hooks/` |
| NFR-025 | Non-functional requirements addressed | Median of 20 timed runs of `node hooks/pr-post-ask.js` on the `git status` input |
| NFR-026 | Requirement: Guard decision and deny output | A deny or ask appends a decision record (spec-hooks-audit.md, Requirement: Decision logging in every guard) |
| NFR-028 | Requirement: Failure path | A guard that throws on a guarded-class call denies; `ls` still proceeds |
