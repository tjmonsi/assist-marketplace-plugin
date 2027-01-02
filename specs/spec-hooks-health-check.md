# spec-hooks-health-check

## Metadata

| Field | Value |
|---|---|
| **Feature** | Health check: hook self-tests, auto-disable, session notice, health report, attribution settings |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-007, BR-009, UR-015, UR-017, UR-018, UR-055, UR-059, UR-060, UR-062, UR-063, UR-065, UR-067, UR-068, UR-069, UR-075, FR-091, FR-104, FR-107, FR-118, FR-119, FR-120, FR-206, FR-213, FR-214, FR-216, FR-219, FR-221, FR-224, FR-225, FR-228, FR-229, FR-230, FR-231, FR-232, FR-233, FR-234, FR-242, FR-243, FR-244, FR-246, FR-247, FR-249, FR-322, FR-328, FR-237, FR-327, NFR-036, NFR-047, NFR-007, NFR-009, NFR-016, NFR-026, NFR-027, NFR-028, NFR-029, NFR-030, NFR-031, NFR-032, NFR-035, FR-220, FR-238, FR-384, FR-385, FR-386, FR-418, FR-424, FR-223 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

`hooks/health-check.js` self-tests 21 hooks against fixed cases: the guards `doc-cli-guard`, `consistency-check-only`, `commit-attribution-guard`, `sa-mermaid-only`, `pr-post-ask`, `pr-verdict-guard`, `phi-outbound-guard`, `ferpa-disclosure-guard`, `prose-gate`, and `fsa-write-bar`; the filters `injection-filter`, `prose-advisor`, `fsa-log`, `confirmation-record`, and `purpose-capture`; and the report-only filters `writing-context`, `audit-log`, `data-access-log`, `gate-evidence`, `goal-guard`, and `code-scan`. It keeps `hooks-disabled.json` in step with the results, and either prints one notice at session start when something is wrong or prints a full report for `/assist-plugin:health`. The report also reads, without writing, Claude Code's attribution and push-grant settings and the governance profile state. At session start it appends disablement events to the governance audit log, and on request it verifies that log's chain or exports control evidence for a date range. It implements UR-018 and the auto-disable side of the fail-open design (the consumer side is in spec-hooks-platform.md). The `/health` skill that runs the report and explains its findings is FR-166 (Area C).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Event | SessionStart, matcher `startup\|resume`, argument `--session-start`, timeout 10 s (`hooks/hooks.json`) | Session start and resume (not `clear` or `compact`) |
| Called by feature | `/assist-plugin:health` skill (FR-166) | `node "${CLAUDE_PLUGIN_ROOT}/hooks/health-check.js" --data-dir "${CLAUDE_PLUGIN_DATA}"`, with `--clear` when the user passes it |
| Called by feature | `/assist-plugin:health --verify-audit` | Verifies the governance audit chain; the skill side is in spec-skills-health.md |
| Called by feature | `/assist-plugin:health --export-evidence --from YYYY-MM-DD --to YYYY-MM-DD` | Exports control evidence for the range |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Arguments | Command line | strings | `--session-start`, `--clear`, `--verify-audit`, `--export-evidence` with `--from` and `--to`, `--data-dir DIR` |
| Self-test corpora | `hooks/impl/health-check.js` (`GUARDS` and the corpus constants) | fixed objects | Test data; injection samples are inert text and are never printed |
| `hooks-disabled.json`, `health-state.json`, `hook-health.jsonl`, `fsa-log.jsonl` | `${CLAUDE_PLUGIN_DATA}` | JSON | Validated on read (spec-hooks-platform.md) |
| Settings files | `<project>/.claude/settings.local.json`, `<project>/.claude/settings.json`, `$CLAUDE_CONFIG_DIR/settings.json` or `~/.claude/settings.json` | JSON | `<project>` is `CLAUDE_PROJECT_DIR`, else the process working directory; report mode only |
| `.agent/governance/profile.json` and the profile flag of the committed `.claude/settings.json` | Project root | JSON | Read-only, for the profile report and the profile-disablement event |
| `.agent/governance/rule-modes.json` | Project root | JSON | Read-only, through `hooks/lib/rule-mode-store.js`, to report a file the strict parser rejects |
| `.agent/logs/governance/audit.jsonl` | Project root | JSON lines | Appended at session start; walked by `--verify-audit` and `--export-evidence` (spec-hooks-audit.md) |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| Node 6 or newer | `lib/launch.js` | `unsupported-node` warning; the check does not run |
| `CLAUDE_PLUGIN_DATA` set (directly or through `--data-dir`) | `canPersist` (`hooks/impl/health-check.js`) | Self-tests still run and report; nothing is disabled, re-enabled, or remembered |

## Algorithmic steps

Start-to-end flow. Source: [spec-hooks-health-check-flow.mmd](spec-hooks-health-check-flow.mmd).

```mermaid
flowchart TD
  S(["node hooks/health-check.js with its arguments"]) --> A["--data-dir DIR sets CLAUDE_PLUGIN_DATA when DIR is non-empty"]
  A --> V{"--verify-audit or --export-evidence?"}
  V -->|yes| W["Verify the audit chain or export evidence; no self-test, no file change"]
  V -->|no| B["Self-test 21 hooks against fixed cases"]
  B --> C["Update hooks-disabled.json: disable on a false deny (guards; a false ask of pr-post-ask counts) or any failure (filters); never for a report-only hook; remove on a full pass"]
  C --> D["With --session-start, first append disablement events to the governance audit log; then read hook-health.jsonl, fsa-log.jsonl, health-state.json"]
  D --> E{"--session-start?"}
  E -->|yes| F{"Any problem?"}
  F -->|yes| G["Print one systemMessage"]
  F -->|no| H["Print nothing"]
  E -->|no| I{"--clear?"}
  I -->|yes| J["Truncate hook-health.jsonl; the report keeps the entries read before"]
  I -->|no| K["Read attribution, push-grant, and governance profile settings, read-only"]
  J --> K
  K --> L["Print the report"]
  G --> M["Record notice timestamps in health-state.json"]
  H --> M
  L --> M
```

### Requirement: Self-tests

The health check SHALL, in both modes, run each of the 21 hooks below against its fixed cases, calling the same `evaluate()` the hook runs, with no disk access for test files outside the temporary project roots named below, a fixed `cwd`, and explicit allowlists, roots, git-root finders, file readers, file tests, Read deny rule lookups, and temp directories per case; one `writing-context` case reads the installed `rules/writing-standard-compact.md` through the hook's own reader, because checking that file is the point of that case; `pr-post-ask` runs as a guard whose ask cases are its deny list and whose no-ask cases are its allow list; `pr-verdict-guard` runs as a guard whose unconfirmed-post cases are its deny list and whose confirmed-post cases are its allow list; `confirmation-record` runs as a filter whose genuine token case must write a record and whose forged, tokenless, and expired cases must write none, each against a temporary project root; `audit-log`, `gate-evidence`, and `goal-guard` each run as a report-only logging filter against a stub audit sink, whose self-test reports weak or missing logging on a false finding and never disables the hook; `phi-outbound-guard` and `ferpa-disclosure-guard` each run as a security-critical guard (NFR-028) whose PHI-carrying or undeclared calls are its deny list and whose clean, exempt, or declared calls are its allow list, each case against a temporary project root; `data-access-log` runs as a report-only logging filter whose tagged-path access events are its record cases and whose untagged, opted-out, no-profile, shell-read, and `PostToolUse` events write none, against a stub audit sink and a temporary project root; `purpose-capture` runs as a filter whose declared-purpose case must write one session purpose record and whose forged, pasted, tool-result, undeclared, and over-long cases must write none, against a temporary project root; `code-scan` runs as a report-only logging filter whose string-built SQL case is its record case (a would-deny finding) and whose parameterized-query case is its no-record case, against a stub baseline sink and a stub rule-mode store that reads advisory; `consistency-check-only` runs as a guard whose allow list holds the fixed `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]` commands and permitted read-only searches, and whose deny list holds commands of neither form and searches that break a rule of the search form, with a stub plugin root; and `sa-mermaid-only` holds permitted and rule-breaking searches in its allow and deny lists in the same way.

**Requirement refs:** FR-118, FR-091, FR-104, FR-107, FR-206, FR-213, FR-214, FR-219, FR-220, FR-221, FR-223, FR-224, FR-228, FR-230, FR-232, FR-233, FR-238, FR-242, FR-246, FR-247, FR-322, FR-328, FR-384, FR-385, FR-386, FR-418, FR-424, NFR-026, NFR-028, NFR-031, NFR-035, UR-018, UR-055, UR-059, UR-062, UR-068, UR-069
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`GUARDS`, `nounsFor`, `selfTest`)

| Hook | Kind | Allow cases (must not be flagged) | Deny cases (must be flagged) | Flagged means |
|---|---|---|---|---|
| `doc-cli-guard` | guard | 16 | 23 | `deny === true` |
| `consistency-check-only` | guard | at least 10 | at least 19 | `deny === true`; the case runs with a stub plugin root, and the guard fails closed (NFR-052); a case with a `cwd` carries a `findGitRoot` stub, a search case also carries `isRegularFile` and `readDenyRuleApplies` stubs, and the wrapper throws for a case that lacks one of its stubs |
| `commit-attribution-guard` | guard | 17 | 22 | `deny === true`; stub file reader, `cwd` `/assist-selftest/project` |
| `sa-mermaid-only` | guard | at least 20 | at least 39 | `deny === true`; a case with a `cwd` carries a `findGitRoot` stub, a search case also carries `isRegularFile` and `readDenyRuleApplies` stubs, and the wrapper throws for a case that lacks one of its stubs |
| `pr-post-ask` | guard | 13 no-ask cases | 14 ask cases | `ask === true`, which the wrapper maps to `deny === true` |
| `pr-verdict-guard` | guard (security-critical, NFR-028) | 9 | 9 | `deny === true`; the case carries a stub confirmation-store reader. Allow cases include a recorded confirmation for the same PR and verdict; deny cases include no recorded confirmation and a confirmation for a different verdict |
| `phi-outbound-guard` | guard (security-critical, NFR-028) | 17: clean PR posts and `WebFetch` calls, a BAA-recorded system, a `WebFetch` host no system names, a HIPAA opt-out, a project with no `profile.json`, PHI text in a non-post command, a `Read`, and the three fail-closed-class allow cases | 31: PR posts and `WebFetch` calls that carry a PHI pattern or name a PHI-tagged path, a system with no BAA reference, a malformed or bad-`phi_patterns` `profile.json`, and the five fail-closed-class deny cases | `deny === true`; the case runs against a temporary project root, and a denial that holds the matched value throws |
| `ferpa-disclosure-guard` | guard (security-critical, NFR-028; status to verify, NFR-033) | 18: a clean call, a declared party on the allowlist with a legitimate interest, a 99.32(d) exception, a FERPA opt-out, a project with no `profile.json`, no pattern or glob configured, a record pattern in a non-post command, a `Read`, and the three fail-closed-class allow cases | 31: a call that carries the pattern or names a student-record path with no declaration, a missing field, an off-allowlist party, two parties, or a malformed or bad-value `profile.json`, and the five fail-closed-class deny cases | `deny === true`; an allowed disclosure hands the stub sink one event with the party and the interest and neither `unstated` nor the matched value, and a denial, an exception, or a leak throws |
| `injection-filter` | filter | 23 benign | 36 injection | The scan finds a rule, strips an invisible character, or changes the text; the end-to-end cases (one benign, three injected: WebFetch, PowerShell, and the `sudo` wrapper) flag when the hook emits a rewrite |
| `prose-gate` | guard | 24 | 38 | `deny === true`; stub file reader, explicit allowlist, and temp directory |
| `prose-advisor` | filter | 10 clean | 12 advisory | The advisor returns output |
| `fsa-write-bar` | guard | 99 | 214 | `deny === true`; explicit roots, and a `cwd` and `findGitRoot` stub for every task-planner case |
| `fsa-log` | filter | 32 clean reports | 32 broken reports | The record holds problems; a record holding the sentinel text, or output other than exactly one `systemMessage` on a warning event, makes the case throw |
| `confirmation-record` | filter | 3 no-record cases: the token only in a quote line and a code fence, an affirmative without the token, and an expired token | 1 record case: a prompt carrying the token of an unused, unexpired pending record for the same `session_id`, and the token is consumed | The hook returns a confirmation record to write; the case runs against a temporary project root |
| `purpose-capture` | filter (disabled on a self-test failure) | 5 no-record cases: the declaration only in a quote line and a code fence, a `Purpose:` line in pasted PR text below the first line, a tool-result event carrying a `Purpose:` line, no declaration, and an over-long purpose | 1 record case: a declared purpose on the first line of the user's own message; the record holds the purpose and the writer `hook`, and the case throws when it holds prompt text beyond the purpose or another session reads it | The hook returns a session purpose record to write; the case carries a temporary project root |
| `writing-context` | report-only filter | 3 silent cases | 3 context cases | The hook returns a `stdout` object |
| `audit-log` | report-only logging filter | 3 no-record cases: another event (`PreToolUse`), a `PostToolUse` event with no tool name, and one whose tool name holds a control character | 3 record cases: governed tool events, including ones whose input carries a secret string; the appended record holds the tool name, path, and data-class tag, and the case throws when the record holds the secret or the command text (NFR-031) | The hook returns an audit record to append; the case carries a stub audit sink and reads no real log |
| `data-access-log` | report-only logging filter | 5 no-record cases: a path outside the student-record class, a tagged path while the committed settings opt FERPA out, a project with no `profile.json`, a shell read, and a `PostToolUse` event | 5 record cases: a `Read`, a `Write`, a subagent `Edit`, a no-session-id `Read`, and a `Grep` of a student-record-tagged path; the record holds the tool, operation, path, class tag, purpose, and review flag, and the case throws when the record holds the secret or file content (NFR-031) | The hook returns an access record to append; the case carries a stub audit sink and a temporary project root |
| `gate-evidence` | report-only logging filter | 9 no-record cases, such as a non-allowlisted `Bash` command | 5 record cases, including an allowlisted test or coverage command on a `PostToolUse` success event (recorded as exit 0 with the parsed value) and on a `PostToolUseFailure` event whose `error` begins "Exit code 1" (recorded as exit 1), and a report script run recorded as its inner command | The hook returns a `gate-evidence` record to append; the case carries a stub audit sink and a fixed event payload; the report script case also carries a stub plugin root |
| `goal-guard` | report-only logging filter | 9 pass and no-record cases: tool results that match no hijack rule and record a pass, and events the hook records nothing for | 4 would-deny cases: tool results that match a hijack rule and record a would-deny in advisory mode | The hook returns a would-deny record; the case carries a stub audit sink, and the hook withholds nothing |
| `code-scan` | report-only logging filter | 8 no-record cases, such as a parameterized-query write that matches no rule, and a non-code write (a `.md` or `.json` target) that the hook does not judge | 3 would-deny cases: writes that build an SQL string from request input or a variable and record a would-deny finding naming the rule id and line | The hook returns a would-deny finding; the case carries a stub rule-mode store that reads advisory, a stub file reader, and a stub baseline sink, and the hook withholds nothing |

Each row's counts are the sizes of its corpora in `hooks/impl/health-check.js`, the end-to-end cases included. A case result is one of: correct, false deny (an allow case flagged), false allow (a deny case not flagged), or threw.

Isolation: every `prose-gate` and `prose-advisor` case passes an explicit allowlist and a stub file reader, and a case with a relative target passes the fixed temp directory `TTS_TMP`, so no result depends on the session (spec-hooks-prose-hooks.md, Requirement: Self-test isolation for the project root); the prose cases carry no `projectDir` or `findGitRoot` key. Every task-planner case carries a `cwd` and a `findGitRoot` stub, and the wrapper throws for a case without one (FR-186).

`writing-context` cases (the hook's `evaluate(input, options)` takes `{env, readFile}`):

| Kind | Label | Input | Reader | Correct result |
|---|---|---|---|---|
| context | installed standard at SessionStart | `{"hook_event_name": "SessionStart", "source": "startup"}` | the hook's own reader, at the plugin root | `stdout.hookSpecificOutput.additionalContext` starts with the exported `HEADER` and a line break and is longer than that |
| context | SubagentStart | `{"hook_event_name": "SubagentStart"}` | stub returning `- Rule one.\n- Rule two.\n` | `hookEventName` `SubagentStart` and `additionalContext` equal to `HEADER` + `\n` + `- Rule one.\n- Rule two.` |
| context | over the cap | `{"hook_event_name": "SessionStart"}` | stub returning 12,000 characters of bullet lines | `additionalContext` of at most 10,000 characters and `logKind` `standard-truncated`; a longer context makes the case throw |
| silent | other event | `{"hook_event_name": "PostToolUse"}` | stub, not called | `null` |
| silent | missing standard | `{"hook_event_name": "SessionStart"}` | stub returning null | no `stdout`, `logKind` `missing-standard` |
| silent | empty standard | `{"hook_event_name": "SessionStart"}` | stub returning `\n\n` | no `stdout`, `logKind` `empty-standard` |

Rules:
- `writing-context` is report-only: its `GUARDS` entry carries `reportOnly: true`; `updateDisabled` never adds it to `hooks-disabled.json`, and `buildProblems` gives it no suffix (Requirement: Auto-disable and re-enable; Requirement: Session-start notice). A full pass still removes a listed `writing-context` entry, as for every self-tested hook (FR-091).
- Report nouns of `writing-context`: allow `silent cases`, deny `context cases`, false deny `silent case` (verb `INJECTED`), false allow `context case` (verb `MISSED`). Report line at a pass: `  writing-context: PASS (3 silent cases, 3 context cases)`.
- The self-test calls each hook's `evaluate` and never the runtime, so a self-test case never writes `hook-health.jsonl`; the `writing-context` `logKind` is checked on the returned object.
- Every condition in the Correct result column is checked. Flagged (a `stdout` object present) decides correct, false deny, or false allow. A case whose `stdout` presence is right but which fails any other condition throws an `Error` that names the case and the failed condition, so the report lists it under "case threw" with that condition (`writingContextFlagged`, `failedCondition`).
- The `pr-post-ask` entry: `name: prPostAsk.NAME`, `evaluate: (input) => ({ deny: prPostAsk.evaluate(input).ask === true })`, `allow` and `deny` holding the 27 cases of spec-hooks-pr-post-ask.md, Requirement 8 (built with `bash()` and `powershell()`, each commented with its case number), and `nouns: { allow: "no-ask cases", deny: "ask cases", falseDeny: "known-safe command", falseAllow: "known posting command", altered: "ASKED", missed: "NOT ASKED" }`. It has no `filter` and no `reportOnly` flag, so `updateDisabled` and `buildProblems` treat it as a guard. Its cases carry no `cwd` and need no stub: the hook reads no file and walks no directory. Report line at a pass: `  pr-post-ask: PASS (13 no-ask cases, 14 ask cases)`.
- The `pr-verdict-guard` and `confirmation-record` entries never read or write the project's own confirmation store: `pr-verdict-guard` uses a stub store reader, and each `confirmation-record` case uses a temporary project root that is removed afterward. The `pr-verdict-guard` entry has no `reportOnly` flag, so `updateDisabled` and `buildProblems` treat it as a guard. `confirmation-record` is a filter, so any false deny, false allow, or thrown case disables it; a disabled recording hook writes no confirmation, and `pr-verdict-guard` then denies the post, which is the safe direction. Report nouns of `confirmation-record` and `purpose-capture`: `no-record cases`, `record cases`, `RECORDED`, `NOT RECORDED`.
- Report-only: the `writing-context`, `audit-log`, `data-access-log`, `gate-evidence`, `goal-guard`, and `code-scan` entries carry `reportOnly: true`. `updateDisabled` never adds a report-only hook to `hooks-disabled.json`, and `buildProblems` gives it no disable suffix (Requirement: Auto-disable and re-enable; Requirement: Session-start notice). A full pass still removes a listed entry, as for every self-tested hook (FR-091). Disabling a logging filter would stop the audit or access trail, the unsafe direction (NFR-032, FR-228), so a false finding reports weak or missing logging (scanning, for `code-scan`) and the hook stays enabled. `confirmation-record` differs: it is disabled on any failure because disabling it fails safe.
- A record case whose appended record holds the secret, the command text, or file content throws an `Error` that names the case and the condition, so the report lists it under "case threw", as `writing-context` and `fsa-log` throw on a wrong-content record (NFR-031).
- `purpose-capture` is a filter with no `reportOnly` flag: a record written for a no-record case, or no record for the declared case, disables it, as for `confirmation-record`. A disabled `purpose-capture` writes nothing, so the access logs read the purpose as `unstated`, the safe direction (FR-247).
- `phi-outbound-guard` and `ferpa-disclosure-guard` are guards with no `reportOnly` flag, in the NFR-028 security-critical class: a false deny disables the guard and a missed deny reports weak protection. `ferpa-disclosure-guard` stays "to verify" (NFR-033).
- An advisory `code-scan` blocks nothing, and an absent or malformed rule-mode store reads advisory (spec-hooks-code-scan.md, Requirement: Rule-mode store governs advisory versus blocking); the fail-closed deny of the code-file class is dormant until a user-run promotion.
- The non-code allow case asserts that `code-scan` does not judge a `.md` or `.json` write, so it never overlaps `prose-gate` (FR-220, NFR-029; spec-hooks-code-scan.md, Requirement: Code-file class and no overlap with prose-gate).
- **Search cases, both guards.** Each allow corpus holds at least 3 permitted searches: one `grep` piped into a filter, one `grep` with `-e`, and one `find`. Each deny corpus holds at least 11 searches that break a rule: an unquoted variable, a variable in double quotes, a pattern not in single quotes, an unlisted flag, a quoted flag, a path outside the git root, a filter with a file operand, a search with no git root, and the three in the table below.
  The commands come from the scenario lists of spec-hooks-bash-guards.md, Requirement: Read-only search form and Requirement: Judged command length.

  | Deny case | Command | `isRegularFile` returns | `readDenyRuleApplies` returns |
  |---|---|---|---|
  | Folder under a Read deny rule | `grep -n 'x' specs` | false | true |
  | Zero value | `grep -n -A0 'x' specs/a.md` | true | false |
  | Over-long command | `grep -n 'x' specs/a.md`, padded with trailing spaces to 8193 characters | true | false |

- **Search case stubs, both guards.** A search case is a case whose command starts with `grep` or `find`.
  It carries a `cwd` and the three stubs `findGitRoot`, `isRegularFile`, and `readDenyRuleApplies`; the `findGitRoot` stub of the no-git-root case returns null.
  In every search case but the folder case, `isRegularFile` returns true and `readDenyRuleApplies` returns false, so a deny comes from the rule the case names and not from a Read deny rule.
  Both wrappers pass the three stubs to `evaluate` as options.
- **Missing stub, both guards.** Each wrapper throws for a case that has a `cwd` and no function `findGitRoot`, and for a search case that lacks a function for any of the three stubs.
  A mermaid case with a `cwd` needs `findGitRoot` only, because a mermaid form causes no file test and no settings read.
  The case is listed under "case threw", so no self-test walks the disk, tests a real file, or reads the real settings of the user, the project, or the machine.
  Without the stubs, a user's own Read deny rule would turn a permitted recursive `grep` into a false deny, and the health check would disable the guard (FR-091).
- Allow cases of the `consistency-check-only` corpus include the fixed `node <plugin root>/scripts/check-requirements-consistency.js <path>` command, with and without the `--retired-terms <file>` flag, each run by a planning-chain editor agent, and pass-through cases the guard must not deny: a command from a non-editor agent and the mermaid form `sa-mermaid-only` permits for `solutions-architect`. Its deny cases include commands of no permitted form (another script or binary, an extra or unknown flag, a shell operator) run by a judged editor.
- `consistency-check-only` has no `filter` and no `reportOnly` flag, so `updateDisabled` and `buildProblems` treat it as a guard (Requirement: Auto-disable and re-enable), disabled on a false deny.
- **Run folder, `record`, split-command, and directory-copy cases of `fsa-write-bar`.** The commands are inert test data, and their behavior is in spec-hooks-fsa-write-bar.md, Requirement: .agent/context/** and `record` runs are main-session only and Requirement: Redirections and directory copies do not hide a protected path.
  The wrapper's `isDirectory` stub, which returns false unless a case supplies its own, answers for a copy destination that its spelling does not settle, so no case reads the disk.
  A case that names `<root>` carries it as its `cwd` and in its `roots`, because the `roots` list the wrapper passes replaces the `cwd` root, an empty list included.

  | Kind | Cases | Commands |
  |---|---|---|
  | Deny: run folder | 1 | A Write of a run's `entries.jsonl` |
  | Deny: `record` run | 9 | The plain run; `2>&1` before `record`; `> >(cat)` before `record`; the script named `run-context`; the script named `run-contex?.js`; `{record,--root}` as the mode; `recor{d..d..1}` as the mode; `??????` as the mode; a script path over the path limit |
  | Deny: split command | 12 | `tee 2>&1 <path>`, one per protected path: a file under `.agent/main-plan/`, `.agent/review/`, `.agent/context/`, `.agent/logs/governance/`, and `decisions/`, then `DECISIONS.md`, `confirmations.jsonl`, `pending.jsonl`, `.claude/settings.json`, `profile.json`, `session-purpose.json`, and `rule-modes.json` |
  | Deny: other redirection | 3 | `cp <(echo x) DECISIONS.md`; `cp /tmp/x 2> >(cat) DECISIONS.md`; `echo x 1<>DECISIONS.md` |
  | Deny: other spelling | 5 | `ln -sf /tmp/x/DECISIONS.md`; `cp /tmp/x/settings.json .claud?`; `tee {DECISIONS.md,/tmp/y}`; `sed --in-pl 's/a/b/' DECISIONS.md`; `cp -r /tmp/x/.agent "$ROOT"` |
  | Deny: harder shell form | 14 | A here-document with an apostrophe inside `"$(...)"` before `> DECISIONS.md`; `cp <(...) DECISIONS.md` with nested quotes, and with a comment, inside the process substitution; `echo ${X:-$(tee DECISIONS.md)}`; `((x=1<<2))` on the line before `tee DECISIONS.md`; `function f { tee DECISIONS.md; }; f`; `coproc tee DECISIONS.md`; `cd .agent/main-pla? && tee p.md`; `tee DECISION{S..S..1}.md`; `echo {1..2000}; tee {DECI,x}SIONS.md`; `echo x <&0>DECISIONS.md`; `cp /tmp/x@() DECISIONS.md`; `rm DECISIONS.@(md)`; `cp $(case a in a) echo /tmp/f.md;; esac) decisions` |
  | Deny: command that cannot be read | 1 | `cp <(case a in a) echo x;; esac) DECISIONS.md` |
  | Deny: directory copy | 13 | `cp -r /tmp/x/.agent .`; `cp -r /tmp/x .agent/main-plan`; `mv /tmp/review .agent/`; `cp -r /tmp/context .agent/`; `ln -s /tmp/x .agent/context`; `cp -r /tmp/x decisions`; `cp -r /tmp/x/confirmations .agent/governance/`; `cp -r /tmp/governance .agent/logs/`; `cp -r /tmp/x/. .agent/governance/`; `cp -r /tmp/x/. .claude/`; `cp -r /tmp/x/. <root>/`; `cp -rT /tmp/x .agent`; `cp -r --parents .agent/main-plan /tmp/out/` |
  | Allow | 12 | `cat DECISIONS.md 2>&1 \| head -n 3`; `cp a b & cat DECISIONS.md`; `cp a.json .claude/ 2>&1`; `cp -r skills .claude/`; `cp -r /tmp/x/. out/`; a `pull` run with `2>&1`; `mv skills/ .claude/`; `ln -s ../skills/ .claude/`; `grep -rn run-context *`; `cp settings.json "$OUT"`; `diff <(sort DECISIONS.md) out.txt`; a `git commit` whose message comes from a here-document that holds an apostrophe and names `DECISIONS.md` |
  | Allow: harder shell form | 3 | `N=$(grep -c case DECISIONS.md)`; `echo "${X:-it's fine}" && echo $((1<<2)) && cat DECISIONS.md`; `f() { cat DECISIONS.md; }; echo {1..20}; tee out.log` |

  The corpus also holds the allow cases `echo x 2>&1 | tee out.log` and `cat < DECISIONS.md`.
- The report shows one PASS or FAIL line per hook, `skills/health/SKILL.md` explains the findings (spec-skills-health.md), and `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` and `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` exit 0 (NFR-035).
- The `GUARDS` array holds no document-budget hook: the hook form of that check (FR-322) is added only after a measurement within the NFR-029 budget and a user-run `scripts/promote-rule.js` promotion (spec-document-budget-check.md, Requirement: The hook form follows measurement and promotion).
- `module.exports` exports `GUARDS` and the `writing-context` corpora, among others, for unit tests.

#### Scenario: All pass

- **GIVEN** every case of every hook gives the expected result
- **WHEN** the session starts
- **THEN** the health check SHALL print nothing

#### Scenario: Case throws

- **GIVEN** a hook's `evaluate` throws on one fixed case
- **WHEN** the self-test runs
- **THEN** the result SHALL record that case under "case threw" with the error's name and source line, and the hook's result SHALL be FAIL

#### Scenario: Writing-context self-test passes

- **GIVEN** `rules/writing-standard-compact.md` is present and readable
- **WHEN** the session-start self-test runs `writing-context` against its fixed cases
- **THEN** every case SHALL be correct and the notice SHALL NOT name `writing-context`

#### Scenario: Compact standard unreadable

- **GIVEN** `rules/writing-standard-compact.md` is missing or unreadable
- **WHEN** the session starts
- **THEN** the notice SHALL include `writing-context self-test failed (1 context case(s) missed)` with no suffix
- **AND** the health check SHALL NOT add `writing-context` to `hooks-disabled.json`

#### Scenario: Writing-context case throws

- **GIVEN** a test fault makes the over-the-cap case return a context longer than 10,000 characters
- **WHEN** the self-test runs
- **THEN** the report SHALL list the case under "case threw", the `writing-context` self-test SHALL be FAIL, and `hooks-disabled.json` SHALL NOT gain `writing-context`

#### Scenario: Right stdout presence, wrong content

- **GIVEN** a test fault makes the SubagentStart case return a `stdout` object whose `hookEventName` is `SessionStart`
- **WHEN** the self-test runs
- **THEN** the case SHALL throw an `Error` naming the case and the condition `hookEventName SubagentStart`, and the report SHALL list it under "case threw"

#### Scenario: Ask-hook self-test passes

- **GIVEN** `pr-post-ask` gives the expected result on every case
- **WHEN** the session starts
- **THEN** the notice SHALL NOT name `pr-post-ask`, and the report SHALL show `  pr-post-ask: PASS (13 no-ask cases, 14 ask cases)`

#### Scenario: A no-ask case asks

- **GIVEN** a hook defect makes `gh pr view 1` return `ask: true`
- **WHEN** the report runs
- **THEN** the report SHALL show `  pr-post-ask: FAIL (13 no-ask cases, 14 ask cases)` and the line `    known-safe command was ASKED: Bash: gh pr view 1`

#### Scenario: Docs/tts self-test cases after the skip is removed

- **GIVEN** the prose corpora, and prose hooks with no `docs/tts/` skip
- **WHEN** the session-start self-test runs
- **THEN** `prose-gate` and `prose-advisor` SHALL give the expected result on every case, and the health check SHALL NOT add either hook to `hooks-disabled.json` (FR-091)

#### Scenario: Stale docs/tts allow case

- **GIVEN** prose hooks with no `docs/tts/` skip and the case `tts: em dash in docs/tts (relative path)` placed in `PROSE_GATE_ALLOW`
- **WHEN** the session-start self-test runs with `CLAUDE_PLUGIN_DATA` set
- **THEN** the self-test SHALL record a false deny for that case, and the health check SHALL add `prose-gate` to `hooks-disabled.json` with the reason `self-test: known-safe write denied (1 case)`
- **AND** the case SHALL therefore sit in `PROSE_GATE_DENY`

#### Scenario: Advisor case in docs/tts uses an advisory tell

- **GIVEN** the case `tts: advisory tells in docs/tts` in `PROSE_ADVISOR_FLAGGED`
- **WHEN** the self-test runs `prose-advisor`
- **THEN** the advisor SHALL return output for the case, and the case SHALL be correct

#### Scenario: Fenced em dash in docs/tts

- **GIVEN** the case `tts: em dash only inside a fenced script block` in `PROSE_GATE_ALLOW`
- **WHEN** the self-test runs `prose-gate`
- **THEN** the hook SHALL allow the write, and the case SHALL be correct

#### Scenario: Verdict-guard and recording-hook self-tests pass

- **GIVEN** `pr-verdict-guard` and `confirmation-record` give the expected result on every case
- **WHEN** the session starts, or the report runs
- **THEN** the notice SHALL NOT name either hook, and the report SHALL show a PASS line for each

#### Scenario: Verdict guard denies a confirmed case

- **GIVEN** a defect makes `pr-verdict-guard` deny the confirmed case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL add `pr-verdict-guard` to `hooks-disabled.json` and report the false deny

#### Scenario: Recording hook writes a record for a tokenless affirmative

- **GIVEN** a defect makes `confirmation-record` return a record for the affirmative-without-token case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL add `confirmation-record` to `hooks-disabled.json` and report the false deny

#### Scenario: Logging-filter self-tests pass

- **GIVEN** `audit-log`, `gate-evidence`, and `goal-guard` give the expected result on every case
- **WHEN** the session starts, or the report runs
- **THEN** the notice SHALL NOT name any of the three, and the report SHALL show a PASS line for each

#### Scenario: Goal-guard misses a hijack sample

- **GIVEN** a defect makes `goal-guard` record no would-deny for its hijack sample, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the finding as weak or missing logging and SHALL NOT add `goal-guard` to `hooks-disabled.json`

#### Scenario: Audit-log record holds a secret

- **GIVEN** a defect makes `audit-log` return a record holding the command text for its record case
- **WHEN** the self-test runs
- **THEN** the case SHALL throw, the report SHALL list it under "case threw", and `hooks-disabled.json` SHALL NOT gain `audit-log`

#### Scenario: Outbound guard and access-log self-tests pass

- **GIVEN** `phi-outbound-guard`, `ferpa-disclosure-guard`, `data-access-log`, and `purpose-capture` give the expected result on every case
- **WHEN** the session starts, or the report runs
- **THEN** the notice SHALL NOT name any of the four, and the report SHALL show a PASS line for each

#### Scenario: Outbound guard denies a clean call

- **GIVEN** a defect makes `phi-outbound-guard` deny one of its clean allow cases, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL add `phi-outbound-guard` to `hooks-disabled.json` and report the false deny

#### Scenario: Access-log record holds file content

- **GIVEN** a defect makes `data-access-log` return a record holding the file content for one record case
- **WHEN** the self-test runs
- **THEN** the case SHALL throw, the report SHALL list it under "case threw", and `hooks-disabled.json` SHALL NOT gain `data-access-log`

#### Scenario: Purpose-capture records a forged declaration

- **GIVEN** a defect makes `purpose-capture` write a record for the quoted-and-fenced forged case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL add `purpose-capture` to `hooks-disabled.json` and report the false deny

#### Scenario: Code-scan self-test passes

- **GIVEN** `code-scan` records a would-deny finding for its SQL-from-input case and none for its parameterized-query and non-code cases
- **WHEN** the session starts, or the report runs
- **THEN** the notice SHALL NOT name `code-scan`, and the report SHALL show a PASS line for it

#### Scenario: Code-scan misses the SQL case

- **GIVEN** a defect makes `code-scan` record no would-deny for its SQL-from-input case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the finding as weak or missing scanning and SHALL NOT add `code-scan` to `hooks-disabled.json`

#### Scenario: Subagent decisions write is a deny case

- **GIVEN** the `fsa-write-bar` self-test corpus
- **WHEN** the health check runs the `fsa-write-bar` deny cases
- **THEN** a subagent Write of `decisions/20261213-01-example.md` SHALL be flagged `deny === true`

#### Scenario: Main-session decisions write is an allow case

- **GIVEN** the same corpus
- **WHEN** the health check runs the `fsa-write-bar` allow cases
- **THEN** a main-session write of a `decisions/` path SHALL NOT be flagged

#### Scenario: Run folder write and `record` run are deny cases

- **GIVEN** the `fsa-write-bar` self-test corpus
- **WHEN** the health check runs the `fsa-write-bar` deny cases
- **THEN** a subagent Write of a run's `entries.jsonl` and a subagent `Bash` `record` run (spec-run-context.md, Requirement 15) SHALL each be flagged `deny === true`
- **AND** each of the nine `record` forms of the case table SHALL be flagged

#### Scenario: Split commands and directory copies are deny cases

- **GIVEN** the `fsa-write-bar` self-test corpus, with the 12 split commands, 3 other redirections, 5 other spellings, 14 harder shell forms, 1 command that cannot be read, and 13 directory copies of the case table
- **WHEN** the health check runs the `fsa-write-bar` deny cases
- **THEN** each of the 48 SHALL be flagged `deny === true`

#### Scenario: Look-alike commands are allow cases

- **GIVEN** the same corpus, with the 15 allow commands of the case table, `echo x 2>&1 | tee out.log`, and `cat < DECISIONS.md`
- **WHEN** the health check runs the `fsa-write-bar` allow cases
- **THEN** none of the 17 SHALL be flagged

#### Scenario: Report script run is a record case

- **GIVEN** the `gate-evidence` self-test corpus, with an event for a report script run that meets the conditions of spec-test-report.md, Requirement 11, under the stub plugin root
- **WHEN** the health check runs the `gate-evidence` record cases
- **THEN** the returned record SHALL hold the inner command's allowlist id and the exit status and coverage value of the event's status line
- **AND** it SHALL hold no command text

#### Scenario: No self-test for the advisory document-budget check

- **GIVEN** the `GUARDS` array
- **WHEN** a reader lists the self-tested hooks
- **THEN** the list SHALL hold no document-budget hook, because its hook form is added only after a measurement and a promotion (FR-322)

#### Scenario: Consistency-check guard self-test passes

- **GIVEN** `consistency-check-only` gives the expected result on every case
- **WHEN** the session starts, or the report runs
- **THEN** the notice SHALL NOT name `consistency-check-only`, and the report SHALL show `  consistency-check-only: PASS (<A> allow cases, <D> deny cases)`, where `<A>` and `<D>` are the sizes of its two corpora, at least 10 and at least 19

#### Scenario: Search cases in both corpora

- **GIVEN** the allow and deny corpora of `consistency-check-only` and `sa-mermaid-only`
- **WHEN** the health check runs them
- **THEN** no permitted search SHALL be flagged and every rule-breaking search SHALL be flagged, for both guards

#### Scenario: Search case with a missing stub

- **GIVEN** a search case of `consistency-check-only` or `sa-mermaid-only` with a `cwd` that lacks one function, with each of `findGitRoot`, `isRegularFile`, and `readDenyRuleApplies` as its own case
- **WHEN** the self-test runs it
- **THEN** the wrapper SHALL throw, and the case SHALL be listed under "case threw"

#### Scenario: Consistency-check guard denies a fixed command

- **GIVEN** a defect makes `consistency-check-only` deny one of its allow cases, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL add `consistency-check-only` to `hooks-disabled.json` and report the false deny

#### Scenario: Sa-mermaid-only allows the consistency-check command

- **GIVEN** the `sa-mermaid-only` allow corpus
- **WHEN** the health check runs the `sa-mermaid-only` allow cases
- **THEN** the one `check-requirements-consistency.js` command SHALL NOT be flagged

### Requirement: Auto-disable and re-enable

When `CLAUDE_PLUGIN_DATA` is set, the health check SHALL add a hook to `hooks-disabled.json` when its latest self-test has a false deny (guards, where an ask by `pr-post-ask` on a known-safe case counts as a false deny, and `phi-outbound-guard` and `ferpa-disclosure-guard` count as guards) or any false deny, false allow, or thrown case (the filters `injection-filter`, `prose-advisor`, `fsa-log`, `confirmation-record`, and `purpose-capture`), SHALL never add `writing-context`, `audit-log`, `gate-evidence`, `goal-guard`, `data-access-log`, or `code-scan`, whose self-tests are report-only, SHALL leave `pr-post-ask` in its state and report weak protection when it only misses an ask, and SHALL remove a listed hook when its latest self-test passes every case.

**Requirement refs:** FR-091, FR-206, FR-219, FR-220, FR-221, FR-224, FR-230, FR-233, FR-238, FR-246, FR-247, NFR-032, NFR-035, UR-017, UR-018
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`updateDisabled`); `rules/assist-plugin-rule.md` (Hook Fail-Open Rule)

Rules:
- Entry: `{"<hook>": {"reason": "self-test: <reasons>", "ts": <ISO time>}}`. Guard reason: `<falseDeny noun> <altered verb> (<N> case[s])`, for example `known-safe command denied (1 case)`, or for `pr-post-ask` `known-safe command asked (1 case)`. Filter reasons, joined by `, `: `<N> <falseDeny noun>(s) <altered verb>`, `<N> <falseAllow noun>(s) <missed verb>`, `<N> case(s) threw`.
- A guard with only false allows or thrown cases is not disabled; it is reported as failing and keeps its state. For `pr-post-ask` a false allow is a missed ask.
- A report-only hook (`writing-context`, `audit-log`, `gate-evidence`, `goal-guard`, `data-access-log`, `code-scan`) is never added: `updateDisabled` tests `reportOnly` before the filter branches.
- A listed hook whose latest self-test fails without a disabling reason (a guard with only false allows or throws) keeps its entry; only a full pass removes it.
- An empty list deletes the file. A write error adds the note `could not update hooks-disabled.json (<error>)` to the report.
- The Hook Fail-Open Rule (`rules/assist-plugin-rule.md`) states the same rule: a guard whose self-test denies a known-safe command, and a filter whose self-test fails in any way, is auto-disabled until a later full pass; a guard that only misses a known-prohibited command keeps its state; a failed `writing-context` self-test is reported only; a guard whose self-test asks on a known-safe command (the PR posting ask hook) is treated like one that denies it. The header of `hooks/impl/health-check.js` says a guard that only misses keeps its state, enabled or listed until a full pass. The rule file is on the LLM surface (NFR-011).

#### Scenario: Buggy guard

- **GIVEN** a guard that denies a known-safe command in its self-test
- **WHEN** the health check runs
- **THEN** it SHALL add the guard to `hooks-disabled.json`, so the guard passes commands with a warning, and report it

#### Scenario: Fixed guard

- **GIVEN** a disabled guard that passes all cases after an update
- **WHEN** the health check runs
- **THEN** it SHALL remove the guard from `hooks-disabled.json` and report `<name> re-enabled: all self-tests pass`

#### Scenario: Guard misses a known-prohibited case

- **GIVEN** a guard that allows a known-prohibited command in its self-test
- **WHEN** the health check runs
- **THEN** it SHALL report the failure and leave the guard out of `hooks-disabled.json`

#### Scenario: Filter misses in either direction

- **GIVEN** the `injection-filter` alters a benign sample, or the `fsa-log` flags a clean report
- **WHEN** the health check runs
- **THEN** it SHALL add that filter to `hooks-disabled.json`

#### Scenario: Data directory unset

- **GIVEN** `CLAUDE_PLUGIN_DATA` is unset, `--data-dir` is absent, and a guard's self-test has a false deny
- **WHEN** the health check runs with `--session-start`
- **THEN** the health check SHALL write no file, and the notice SHALL include `<name> self-test failed (...); could not disable it (CLAUDE_PLUGIN_DATA is not set)`

#### Scenario: Data directory unset in report mode

- **GIVEN** the same state
- **WHEN** the health check runs without `--session-start`
- **THEN** the report SHALL show `Data directory: NOT SET (failures cannot be logged and guards cannot be disabled)` and the guard's `FAIL` line, write no file, and list no change under `Changes made:`

#### Scenario: Entry for a hook without a self-test

- **GIVEN** `hooks-disabled.json` holds an entry for `retired-hook`, a name that no self-test covers
- **WHEN** the health check runs with `--session-start`
- **THEN** the notice SHALL include `retired-hook guard is disabled (protection is off)`, and SHALL include it again at every later session start while the entry exists

#### Scenario: Writing-context failure never disables it

- **GIVEN** the `writing-context` self-test fails and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the failure and SHALL NOT add `writing-context` to `hooks-disabled.json`

#### Scenario: Hand-added writing-context entry and a full pass

- **GIVEN** `hooks-disabled.json` holds a `writing-context` entry and its self-test passes every case
- **WHEN** the health check runs with `CLAUDE_PLUGIN_DATA` set
- **THEN** it SHALL remove the entry and report `writing-context re-enabled: all self-tests pass`

#### Scenario: Listed guard that now only misses a deny

- **GIVEN** a guard already listed in `hooks-disabled.json` whose latest self-test no longer denies a known-safe case but still allows a known-prohibited case
- **WHEN** the health check runs
- **THEN** it SHALL keep the guard in `hooks-disabled.json`, because an entry is removed only after a full passing self-test

#### Scenario: False ask disables the hook

- **GIVEN** `pr-post-ask` returns an ask decision for the known-safe case `gh pr view 1`
- **WHEN** the health check runs with `CLAUDE_PLUGIN_DATA` set
- **THEN** it SHALL add `{"pr-post-ask": {"reason": "self-test: known-safe command asked (1 case)", "ts": <ISO time>}}` to `hooks-disabled.json`, report `pr-post-ask disabled: self-test: known-safe command asked (1 case)` under `Changes made:`, and the notice SHALL end that item with `; guard disabled until a later check passes`

#### Scenario: Re-enabled after a full pass

- **GIVEN** `pr-post-ask` is listed and its latest self-test passes all 27 cases
- **WHEN** the health check runs
- **THEN** it SHALL remove the entry and report `pr-post-ask re-enabled: all self-tests pass`

#### Scenario: Missed ask is weak protection

- **GIVEN** `pr-post-ask` returns no decision for the ask case `gh pr merge 123` and asks on no known-safe case
- **WHEN** the session starts
- **THEN** the notice SHALL read `pr-post-ask self-test failed (1 known posting command(s) not asked); protection is weak`, and the hook SHALL stay out of `hooks-disabled.json`, or stay listed when it was listed before

#### Scenario: Logging filter failure never disables it

- **GIVEN** the `gate-evidence` self-test records a `gate-evidence` event for its non-allowlisted command, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the finding as weak logging and SHALL NOT add `gate-evidence` to `hooks-disabled.json`

#### Scenario: Access-log failure never disables it

- **GIVEN** the `data-access-log` self-test misses a record case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the finding as weak or missing logging and SHALL NOT add `data-access-log` to `hooks-disabled.json`

#### Scenario: Code-scan failure never disables it

- **GIVEN** the `code-scan` self-test misses its SQL-from-input record case, and `CLAUDE_PLUGIN_DATA` is set
- **WHEN** the health check runs
- **THEN** it SHALL report the finding as weak or missing scanning and SHALL NOT add `code-scan` to `hooks-disabled.json`

### Requirement: Session-start notice

With `--session-start`, the health check SHALL print one `{"systemMessage": "assist-plugin health: <problems joined by "; ">. Run /assist-plugin:health for details."}` when at least one problem below exists, print nothing otherwise, and never print plain text.

**Requirement refs:** FR-118, UR-017, UR-018
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`buildProblems`, `failureLabel`)

Problems, in order:
1. Per failed self-test: `<name> self-test failed (<counts>)`, followed by `; guard disabled until a later check passes` or `; filter disabled until a later check passes` when this run added the entry (`disabledNow`), by `; could not disable it (CLAUDE_PLUGIN_DATA is not set)` when the run had a disabling failure but no data directory, or by `; protection is weak` for a guard whose self-test has at least one false allow and no false deny, whether or not it is listed in `hooks-disabled.json`. A report-only hook gets no suffix. Thrown cases do not change the choice: a thrown case never disables a guard, so a guard with false allows and thrown cases and no false deny also gets `; protection is weak`. The first suffix is printed even when the later write of `hooks-disabled.json` fails; that failure shows only as a note in report mode.
2. Per entry still in the list after this run's update whose hook did not fail this run: `<name> guard is disabled (protection is off)`. The list checked is the in-memory list after `updateDisabled`, and that update already removed every hook that passed all cases. The line therefore appears only for an entry that names no self-tested hook, such as a stale name, and it repeats every session while that entry exists. A listed hook that failed this run appears only through item 1: a listed guard whose latest run fails only by false allows shows `self-test failed (...); protection is weak`, and the report's `Disabled guards:` section shows that it stays listed.
3. When health-log entries are newer than `lastNotified`: `<N> hook failure(s) logged since the last notice (latest: <hook> <kind>)`.
4. When `fsa-log` records of event `subagent-stop` or `handback` with problems are newer than `fsaLastNotified`: `<N> subagent report(s) with terminal-block problems logged since the last notice (latest: <agent> <first problem>)`.

After either mode, when new entries existed and `CLAUDE_PLUGIN_DATA` is set, the timestamps of the newest counted entries are stored in `health-state.json` as `lastNotified` and `fsaLastNotified`. The attribution settings are not read in this mode.

`<counts>` reads, for example, `1 known-prohibited command(s) allowed` for a guard with one false allow, or `1 known posting command(s) not asked` for `pr-post-ask` (its nouns, Requirement: Self-tests).

#### Scenario: Weak guard

- **GIVEN** a guard that is not listed allows a known-prohibited case and denies no known-safe case
- **WHEN** the session starts
- **THEN** the notice SHALL read `<name> self-test failed (1 known-prohibited command(s) allowed); protection is weak` and the guard SHALL stay enabled

#### Scenario: Weak guard with a thrown case

- **GIVEN** `doc-cli-guard` is not listed, and its self-test has one false allow, one thrown case, and no false deny
- **WHEN** the session starts
- **THEN** the notice SHALL read `doc-cli-guard self-test failed (1 known-prohibited command(s) allowed, 1 case(s) threw); protection is weak`

#### Scenario: Listed guard that only misses

- **GIVEN** `doc-cli-guard` is listed from an earlier run and its latest self-test has one false allow and no false deny
- **WHEN** the session starts
- **THEN** the notice SHALL read `doc-cli-guard self-test failed (1 known-prohibited command(s) allowed); protection is weak`, and the entry SHALL stay

#### Scenario: New hook failures

- **GIVEN** two `timeout` records newer than `lastNotified`
- **WHEN** the session starts
- **THEN** the notice SHALL include `2 hook failure(s) logged since the last notice (latest: <hook> timeout)`
- **AND** the next session start SHALL NOT repeat them

### Requirement: Health report

Without `--session-start`, `--verify-audit`, or `--export-evidence`, the health check SHALL print a plain-text report with, in order: the Node version, the data directory, each hook's self-test result with its failing case labels, changes made to `hooks-disabled.json`, disabled hooks, the attribution settings section, the push-grant section (only when there is a finding), the governance profile section, the newest 20 health-log entries, and the newest 20 `fsa-log` records with problems.

**Requirement refs:** FR-119, FR-216, FR-231, UR-018, NFR-016
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`formatReport`, `run`)

`--verify-audit` and `--export-evidence` are further report-mode branches beside the plain report and `--clear`; each runs no self-test and changes no file.

Line formats:
- `assist-plugin hook health`, a blank line.
- `Node: <version> (minimum supported: 6) OK`; `Data directory: <path>` or `Data directory: NOT SET (failures cannot be logged and guards cannot be disabled)`.
- `Guard self-tests:` then per hook `  <name>: PASS|FAIL (<allow count> <allow noun>, <deny count> <deny noun>)`, then per failing case `    <noun> was <DENIED|ALLOWED|ALTERED|MISSED|ADVISED|FLAGGED|INJECTED|ASKED|NOT ASKED|RECORDED|NOT RECORDED|NOT FLAGGED>: <label>` (the nouns and verbs of each hook, Requirement: Self-tests) or `    case threw: <label> (<error>)`. Case labels are printed, never sample text.
- `Changes made:` with one line per disable or re-enable, when any.
- `Disabled guards:` then `  <name>: <reason> (since <ts>)` or `  none`.
- The attribution section (Requirement: Attribution settings report).
- The push-grant section (Requirement: Push-grant finding), then the governance profile section (Requirement: Governance profile report).
- `Hook failure log (<N> entr(y|ies), newest 20 shown, <M> new since the last report):` then `  <ts>  <hook>  <node>  <kind>  <message>` or `  none`.
- `FSA report log (<N> entr(y|ies), <P> with problems, <M> new since the last report; newest 20 problem rows shown):` then `  <ts>  <event>  <agent>  <state>  <problems joined by "; ">` or `  none`.

#### Scenario: Report

- **GIVEN** one guard is disabled
- **WHEN** the report runs
- **THEN** the report SHALL list the guard under `Disabled guards:` with its reason and time

#### Scenario: Unreadable log line

- **GIVEN** `hook-health.jsonl` holds one line that is not JSON among valid lines
- **WHEN** the report runs
- **THEN** the report SHALL skip that line and list the others

### Requirement: Clear the failure log

With `--clear` in report mode, the health check SHALL read the health-log entries, then truncate `hook-health.jsonl`, print the report with the entries it read, and add `Cleared <N> log entr(y|ies) from hook-health.jsonl.`, leaving `fsa-log.jsonl` unchanged.

**Requirement refs:** FR-119, UR-018
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`run`, `formatReport`); `hooks/lib/health.js` (`clearLog`)

#### Scenario: Clear

- **GIVEN** `--clear` is passed and the log holds 3 entries
- **WHEN** the report finishes
- **THEN** `hook-health.jsonl` SHALL be empty, the report SHALL list the 3 entries and end with `Cleared 3 log entries from hook-health.jsonl.`
- **AND** `fsa-log.jsonl` SHALL be unchanged

#### Scenario: Clear in session-start mode

- **GIVEN** `--session-start --clear`
- **WHEN** the check runs
- **THEN** the check SHALL NOT truncate the log

### Requirement: Attribution settings report

In report mode the health check SHALL read the local, project, and user Claude Code settings files, in that precedence, and report, read-only, when the effective `attribution.commit` or `attribution.pr` is unset or not `""`, naming the file and key.

**Requirement refs:** FR-120, UR-015, UR-018, BR-009
**Status:** Built
**Source:** `hooks/impl/health-check.js` (header, `attributionFiles`, `inspectSettings`, `attributionReport`); `DECISIONS.md` (2026-10-12, No AI attribution in commits or PRs)

Output:
- First line `Claude Code attribution settings (read-only; this check never edits settings):`.
- One line per file: `  <local|project|user> (<path>): attribution.commit <= value | not set>, attribution.pr <...>`, or a state of `missing`, `unreadable`, `invalid JSON`, or `not a JSON object`. String values are sanitized and cut to 40 characters; other values show as `a <type> value`.
- Per key, the effective value is the first file in precedence order that sets it. No file sets it: `attribution.<key> is not set in any settings file; set it to "" in <user file>`. A value other than `""`: `attribution.<key> is <value> in <file>; set it to "" there`.
- With no problem: `  OK: attribution.commit and attribution.pr are "", so Claude Code adds no Co-Authored-By trailer or pull request footer.`
- With a problem: an explanation line and `  Setting: {"attribution": {"commit": "", "pr": ""}}`.
- Always: `  Source: https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts`.
- The deprecated `includeCoAuthoredBy` setting is not read.
- An error in this section prints `Claude Code attribution settings: could not be checked (<error>)` and the rest of the report still prints.

#### Scenario: Unset key

- **GIVEN** no settings file sets `attribution.commit`
- **WHEN** the report runs
- **THEN** the report SHALL name the key and the user settings file and show `{"attribution": {"commit": "", "pr": ""}}`

#### Scenario: Local file wins

- **GIVEN** the user file sets `attribution.pr` to `""` and the local file sets it to `"Generated"`
- **WHEN** the report runs
- **THEN** the report SHALL name the local file for `attribution.pr`

#### Scenario: Never writes

- **GIVEN** any settings state
- **WHEN** the report runs
- **THEN** the health check SHALL NOT write a settings file

### Requirement: Push-grant finding

In report mode the health check SHALL read `permissions.allow` from the local, project, and user Claude Code settings files that it already reads for the attribution report, and SHALL report, read-only, a wildcard or unscoped push grant (`Bash(git push *)`, `Bash(git push:*)`, or a broader family that includes `git push` to any remote), naming the file and the entry, and SHALL NOT report a push grant that names a specific remote, including a second named remote.

**Requirement refs:** FR-216, UR-060
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`pushGrantReport`, `isUnscopedPushGrant`)

The check reads the same three settings files as the attribution report, in the same precedence, and never edits a settings file. A grant such as `Bash(git push origin *)`, and a second such as `Bash(git push mirror *)`, passes with no finding, because each trusted remote is enumerated by name and no wildcard auto-approves an arbitrary remote an injected instruction could add. The documentation recommendation to scope each push grant to a named remote ships with this check; the user applies the grants in `.claude/settings.local.json` or the committed `.claude/settings.json`.

#### Scenario: Named grant passes the check

- **GIVEN** the settings hold `Bash(git push origin *)` and no wildcard or unscoped push grant
- **WHEN** the health check runs in report mode
- **THEN** the report SHALL show no push-grant finding

#### Scenario: Second named remote passes the check

- **GIVEN** the settings hold `Bash(git push origin *)` and `Bash(git push mirror *)` and no wildcard or unscoped push grant
- **WHEN** the health check runs
- **THEN** the report SHALL show no push-grant finding

#### Scenario: Wildcard grant reported

- **GIVEN** the settings hold `Bash(git push *)` or `Bash(git push:*)`
- **WHEN** the health check runs
- **THEN** the report SHALL list the wildcard or unscoped push grant and name the file and the entry
- **AND** the health check SHALL NOT edit the settings file

### Requirement: Governance profile report

In report mode the health check SHALL report, read-only, a malformed `.agent/governance/profile.json`, a profile flag found only in `.claude/settings.local.json` and therefore ignored, a profile that is off with no decision record for that disablement in the per-decision files under `decisions/` or in `DECISIONS.md`, the BAA readiness of the HIPAA profile, and a `.agent/governance/rule-modes.json` that the strict parser rejects.

**Requirement refs:** FR-231, FR-234, FR-243, FR-244, FR-249, NFR-028, NFR-036, NFR-047, FR-327, UR-068, UR-069, UR-075
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`governanceReport`, `undecidedProfiles`, `profileFileLine`, `baaReadiness`); `hooks/lib/data-class.js`; `hooks/lib/rule-mode-store.js`

The check reads the profile state through the same direct parse of the committed project `.claude/settings.json` that `lib/data-class.js` uses (spec-hooks-compliance.md), never the merged process environment, and reads `.agent/governance/profile.json` read-only. A flag set only in `.claude/settings.local.json` is reported as ignored, because that file cannot disable enforcement (FR-243). A malformed `profile.json` under an enforced profile is reported, and the compliance controls deny their guarded operations until it is fixed (NFR-028; spec-hooks-compliance.md).

The undecided-profile reader reads the heading lines of the same files as the promotion gate (spec-hooks-code-scan.md, Requirement: Promotion gate): each file directly in `decisions/` whose name matches `YYYYMMDD-NN-slug.md`, `decisions/index.md` excluded, and `DECISIONS.md`.
A file in `decisions/` whose name does not match the format is ignored.
A heading line in any of those files that names the profile and says opt-out, disable, or off records the disablement; entry bodies are never read.
With no `decisions/` folder the reader reads `DECISIONS.md` alone, and with no `DECISIONS.md` it reads `decisions/` alone.
An unreadable file or folder records no disablement, so the profile is listed as lacking a decision record, the safe direction for a report-only finding.
The undecided finding and the ignored-personal-flag finding name a `decisions/` record as the place to record the decision.
The check never edits a settings file and writes no decision record.

The section also prints a line naming the enforced and the off profiles, a line on the state of `profile.json`, and a finding for an unknown profile name in the flag or a problem with the settings file. With no project root it says it could not be checked, and an error in this section or in the push-grant section prints a "could not be checked" line while the rest of the report still prints.

The section holds one `BAA readiness (HIPAA)` line. It reads `not applicable` while HIPAA is off; `READY` when `profile.json` is absent, lists no external system, or gives every listed system a BAA reference; and `NOT READY` when `profile.json` is malformed, its BAA keys are unusable, or a listed system has no reference, with one finding per such system (spec-hooks-compliance.md, Requirement: BAA reference and profile readiness). A rejected `rule-modes.json` adds one finding that names the file and its label, `malformed JSON (syntax)` or `strict-parse failure (<reason>)`, and says every rule runs advisory until the file is fixed (spec-hooks-strict-json.md, Requirement 8).

#### Scenario: Malformed profile.json

- **GIVEN** `.agent/governance/profile.json` is invalid JSON and the HIPAA or FERPA profile is enforced
- **WHEN** the report runs
- **THEN** the report SHALL name the malformed file and say the tagged-path controls deny until it is fixed

#### Scenario: Ignored personal flag

- **GIVEN** `.claude/settings.local.json` holds a profile flag and the committed `.claude/settings.json` does not
- **WHEN** the report runs
- **THEN** the report SHALL list the personal flag as ignored and say it cannot disable enforcement

#### Scenario: No decision entry

- **GIVEN** the HIPAA profile is off in the committed `.claude/settings.json` and neither `decisions/` nor `DECISIONS.md` holds a heading that names HIPAA and the opt-out
- **WHEN** the report runs
- **THEN** the health check SHALL read both and the report SHALL list the HIPAA disablement as lacking a decision record
- **AND** the finding SHALL name a `decisions/` record as the place to record the decision

#### Scenario: Decision recorded in a decisions file

- **GIVEN** the HIPAA profile is off and `decisions/20261223-10-hipaa-profile-opt-out.md` has the heading `# HIPAA profile opt-out`
- **WHEN** the report runs
- **THEN** the report SHALL NOT list the HIPAA disablement as lacking a decision record

#### Scenario: Decision recorded in DECISIONS.md

- **GIVEN** the FERPA profile is off, the project holds no `decisions/` folder, and `DECISIONS.md` has a heading that names FERPA and says off
- **WHEN** the report runs
- **THEN** the report SHALL NOT list the FERPA disablement as lacking a decision record

#### Scenario: Opt-out in a misnamed decisions file

- **GIVEN** the HIPAA profile is off and the only heading that names HIPAA and the opt-out is in `decisions/hipaa-opt-out.md`
- **WHEN** the report runs
- **THEN** the report SHALL list the HIPAA disablement as lacking a decision record

#### Scenario: Ignored personal flag names a decisions record

- **GIVEN** `.claude/settings.local.json` turns the HIPAA profile off and the committed `.claude/settings.json` does not
- **WHEN** the report runs
- **THEN** the finding SHALL say the flag is ignored and SHALL name a `decisions/` record as the place to record an opt-out applied to `.claude/settings.json`

#### Scenario: Decisions folder without DECISIONS.md

- **GIVEN** the HIPAA profile is off, the project holds no `DECISIONS.md`, and `decisions/20261223-10-hipaa-profile-opt-out.md` has the heading `# HIPAA profile opt-out`
- **WHEN** the report runs
- **THEN** the health check SHALL read `decisions/` alone and the report SHALL NOT list the HIPAA disablement as lacking a decision record

#### Scenario: Unreadable decision file records no disablement

- **GIVEN** the HIPAA profile is off and the only heading that names HIPAA and the opt-out is in `decisions/20261223-10-hipaa-profile-opt-out.md`, which cannot be read
- **WHEN** the report runs
- **THEN** the report SHALL list the HIPAA disablement as lacking a decision record and the report SHALL still complete

#### Scenario: Unreadable decisions folder records no disablement

- **GIVEN** the HIPAA profile is off, `DECISIONS.md` holds no heading that names HIPAA and the opt-out, and `decisions/` cannot be listed
- **WHEN** the report runs
- **THEN** the report SHALL list the HIPAA disablement as lacking a decision record and the report SHALL still complete

#### Scenario: Listed system with no BAA reference

- **GIVEN** the HIPAA profile is enforced and `profile.json` lists an external system with no BAA reference
- **WHEN** the report runs
- **THEN** the report SHALL show the BAA readiness line as `NOT READY` and name the system in a finding

#### Scenario: Rejected rule-modes.json

- **GIVEN** `.agent/governance/rule-modes.json` holds a duplicate key
- **WHEN** the report runs
- **THEN** the report SHALL name the file and label it `strict-parse failure`

### Requirement: Profile-disablement logging at session start

The health check SHALL, with `--session-start`, append one profile-disablement event per opted-out profile to the governance audit log through `lib/audit-chain.js`, naming the profile and the time, deduplicated like the guard-disablement event.

**Requirement refs:** FR-244, NFR-026, NFR-032, UR-075
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`recordProfileDisablements`)

The event is written to `.agent/logs/governance/audit.jsonl`, not to `hook-health.jsonl`; its schema, chaining, and at-least-12-months retention are in spec-hooks-audit.md. This extends the FR-228 guard-disablement append (Requirement: Disablement logging at session start) to profile opt-outs. Core logging has no opt-in and is not gated by the compliance profile flag.

#### Scenario: Profile opt-out logged

- **GIVEN** the committed settings turn the HIPAA profile off
- **WHEN** the next session starts
- **THEN** the audit log SHALL hold a profile-disablement event naming the HIPAA profile and the time

### Requirement: Disablement logging at session start

The health check SHALL, with `--session-start`, read `hooks-disabled.json` and append one `guard-disabled` event per disabled guard to the governance audit log through `lib/audit-chain.js`, naming the guard and the time, deduplicated to one event per guard per project and suppressed across sessions while the guard stays disabled; re-enabling the guard and disabling it again logs a new event.

**Requirement refs:** FR-228, NFR-026, NFR-032
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`recordSessionAudit`); `hooks/lib/health.js`

The disablement event is written to `.agent/logs/governance/audit.jsonl` through `lib/audit-chain.js`, not to `hook-health.jsonl`; its schema, chaining, and at-least-12-months retention are in spec-hooks-audit.md. This append is distinct from the session-start notice (Requirement: Session-start notice), which prints a `retired-hook guard is disabled` line for a stale entry only: the audit append covers every disabled guard, and the dedup state is kept in `health-state.json`, keyed by guard name as a set of truncated per-project-root hashes, so a guard logged once stays suppressed across later sessions while it remains disabled, and a re-enable then re-disable logs a new event. Accepted best-effort limits, recorded and not defects: a rare concurrent first-recording can append a duplicate (never a suppression), and a guard disabled across more than 100 projects under one timestamp can re-log through roots eviction. Core logging has no opt-in and is not gated by the compliance profile flag. Before these appends, the run creates the log when it is absent by appending one `audit-initialized` event (`ensureAuditLog`).

#### Scenario: Disabled guard logged once

- **GIVEN** a user adds a guard to `hooks-disabled.json`
- **WHEN** the next session starts
- **THEN** the audit log SHALL hold a `guard-disabled` event naming the guard and the time
- **AND** a later session SHALL add no duplicate event for the same guard in the same project while it stays disabled

#### Scenario: Re-enable then re-disable logs a new event

- **GIVEN** a guard that was logged disabled, then removed from `hooks-disabled.json`, then added again
- **WHEN** a session starts after the guard is disabled again
- **THEN** the audit log SHALL hold a new `guard-disabled` event for the guard

### Requirement: Verify the governance audit chain

The health check SHALL, with `--verify-audit`, call the chain-verification module (`scripts/verify-audit-chain.js`) on the governance audit log `.agent/logs/governance/audit.jsonl`, print the count of verified lines and exit 0 when the chain is intact, or name the first line where the chain breaks and exit non-zero when it is not, following the chain across rotated segments and flagging any `unidentified` record.

**Requirement refs:** FR-225, NFR-030, NFR-027
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`verifyAudit`); `scripts/verify-audit-chain.js`

The `--verify-audit` command is the third exact command the `/health` skill's `allowed-tools` names (the plain run and `--clear` are the first two), not a bare `Bash` (NFR-027; spec-skills-health.md). The verification algorithm, the 100,000-line time budget (NFR-030), the rotation handling, and the `unidentified` flag are in spec-hooks-audit.md; this mode is the entry point `/assist-plugin:health` calls.

#### Scenario: Intact chain

- **GIVEN** an unmodified governance audit log of 500 lines across one or more rotated segments
- **WHEN** the health check runs with `--verify-audit`
- **THEN** it SHALL exit 0 and print the count of verified lines

#### Scenario: Broken chain

- **GIVEN** line 7 of the audit log was edited after it was written
- **WHEN** the health check runs with `--verify-audit`
- **THEN** it SHALL exit non-zero and name line 7 as the first break

### Requirement: Control evidence export

The health check SHALL, with `--export-evidence` and a date range, call the export module (`scripts/export-control-evidence.js`) to count and list the denies, asks, gate evidence, approvals, disclosures, and logged disablements from the governance audit log and `fsa-log.jsonl` across rotated segments for that range, together with the chain-verification result, and SHALL mark the range unverified and name the first broken line when the chain breaks at or before the end of the range.

**Requirement refs:** FR-229, NFR-030, NFR-027, UR-067
**Status:** Built
**Source:** `hooks/impl/health-check.js` (`exportEvidence`); `scripts/export-control-evidence.js`

The `--export-evidence` command is a fourth exact command the `/health` skill's `allowed-tools` names (the plain run, `--clear`, and `--verify-audit` are the first three), not a bare `Bash` (NFR-027; spec-skills-health.md). The export reads the rotated segments that cover the range (segments are retained at least 12 months) and uses the chain hash carried across each cut. The evidence comes from the plugin's own hooks, not a vendor report.

A break after the end of the range leaves the range verified, and the report says so. The mode exits 0 when the range is verified, 1 when it is unverified, and 2 when it cannot export (a missing or invalid range, an unknown project root, or an unreadable segment).

#### Scenario: Export for a verified range

- **GIVEN** the chain is intact for a date range
- **WHEN** the export runs for that range
- **THEN** it SHALL list the control events by type and show the chain as verified

#### Scenario: Range with a break

- **GIVEN** the chain breaks at or before the end of the range
- **WHEN** the export runs
- **THEN** it SHALL mark the range unverified and name the first bad line

### Requirement: Health check failure handling

The health check SHALL fail open: an error takes the platform failure path with kind `exception` and suffix `the health check did not complete`, a run longer than 8000 ms takes it with kind `timeout`, and a normal run outside `--verify-audit` and `--export-evidence` exits with status 0 after its output is flushed.

**Requirement refs:** NFR-007, NFR-009, UR-017
**Status:** Built
**Source:** `hooks/impl/health-check.js` (header, `WATCHDOG_MS`, `main`)

#### Scenario: Error during the run

- **GIVEN** a test fault makes `run()` throw an error (the file readers in `lib/health.js` catch their own errors, so a corrupt state file does not reach this path)
- **WHEN** the check runs at session start
- **THEN** the check SHALL print one `systemMessage` warning and exit 0, and the session SHALL start

#### Scenario: Slow disk

- **GIVEN** the run has not finished after 8000 ms
- **WHEN** the watchdog fires
- **THEN** the check SHALL print a `timeout` warning and exit 0 within the 10 s registration

## Business rules

| Rule ID | Rule | Traces to | Applied at step | Example |
|---|---|---|---|---|
| RULE-001 | A false deny makes a guard untrustworthy: disable it; a false allow only weakens it: keep it. For `pr-post-ask` a false ask is a false deny and a missed ask is a false allow | FR-091, FR-206 | Requirement: Auto-disable and re-enable | `known-safe command denied (1 case)`; `known-safe command asked (1 case)` |
| RULE-002 | A filter that fails in either direction is disabled, because its rewrites or logs can no longer be trusted; a report-only hook is never disabled | FR-091, FR-118 | Requirement: Auto-disable and re-enable | `1 benign sample(s) altered` |
| RULE-003 | The session-start mode speaks only when something is wrong | FR-118 | Requirement: Session-start notice | Silent when healthy |
| RULE-004 | Settings are reported, never edited | FR-120 | Requirement: Attribution settings report | Read-only |
| RULE-005 | Test data never reaches output: labels only | FR-119, NFR-016 | Requirement: Health report | Injection sample text is not printed |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Corpus case | `evaluate()` of the hook | Correct, false deny, false allow, or threw | Per hook |
| Results and the flag file | Disable and re-enable rules | New flag file and notes | Only with `CLAUDE_PLUGIN_DATA` |
| Logs and state | Filter entries newer than the stored timestamps | New counts | Health log and stop or handback problem rows |
| Settings files | Parse, pick the effective value per key | Report lines | Report mode only |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Notice | `systemMessage` JSON | Session-start mode, only with problems |
| Report | Plain text on stdout | Report mode |
| `hooks-disabled.json` | File | Updated per Requirement: Auto-disable and re-enable |
| `health-state.json` | File | `lastNotified`, `fsaLastNotified`, and, from the session-start run, `disabledAudited` and `profileAudited` |
| Truncated `hook-health.jsonl` | File | `--clear` in report mode |
| Governance audit events | Lines in `audit.jsonl` | `audit-initialized` (only when the log is absent), `guard-disabled`, and `profile-disabled`, session-start mode |
| Audit verification and evidence export | Plain text, exit status | `--verify-audit` and `--export-evidence` modes |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| `hooks-disabled.json` write fails | Note in the report | Hooks keep their old state |
| `health-state.json` write fails | Ignored | The notice may repeat next session |
| Settings file missing, unreadable, or invalid | State shown on its line | The other files still decide |
| Thrown error, timeout, old Node | Platform failure path | One warning; exit 0 |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| `hooks-disabled.json` change | `{<hook>: {reason, ts}}` | `guard()`, `transform()` (spec-hooks-platform.md) | A self-test result changes a hook's state |
| SessionStart notice | `systemMessage` | The user | Problems at session start |
| `audit-initialized`, `guard-disabled`, `profile-disabled` | Guard name or profile (none for `audit-initialized`), time | The governance audit log (spec-hooks-audit.md) | Session start; `audit-initialized` when the log is absent, the others once per project while the state lasts |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| SessionStart (`startup`, `resume`) | Claude Code | none (argument `--session-start`) | Notice mode |
| `hook-health.jsonl` records | All hooks (spec-hooks-platform.md) | `ts`, `hook`, `kind` | Counted and listed |
| `fsa-log.jsonl` records | `fsa-log` (spec-hooks-fsa-log.md) | `ts`, `event`, `agent_type`, `state`, `problems` | Counted and listed |
| `hooks-disabled.json` | The health check | Guard names | Session-start disablement events |
| `audit.jsonl` records | Governance hooks (spec-hooks-audit.md) | Chain and control events | `--verify-audit`, `--export-evidence` |

## Sub-feature breakdown

Not applicable: a leaf feature of spec-hooks-platform.md.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Session-start latency | Within 10 s (NFR-007) | In-process self-tests; disk access only for temporary project roots and one read of the compact standard; 8 s watchdog |
| Notice noise | One line per session at most | Timestamps in `health-state.json` |

## Known limitations

The rows are spec-only: the requirements hold no such entries.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-1 | heading-only-opt-out-match | plugins/assist-plugin/hooks/impl/health-check.js | Any heading that names the profile and an opt-out word clears the finding, a heading inside a fenced block or one that records a reversal included, because no body text is read | The finding is report-only and controls nothing; the profile state comes from the committed settings, and reading bodies would widen what the check reads |
| SKL-2 | CWE-345 | plugins/assist-plugin/hooks/impl/health-check.js | A main-session write of a `decisions/` file with a matching heading clears the finding with no user decision behind it | Every subagent is denied `decisions/**` (FR-328), the orchestrator writes a record only on the user's answer, and `DECISIONS.md` carried the same trust before |
| CCO-1 | self-test-scope | plugins/assist-plugin/hooks/impl/health-check.js | The self-test exercises `consistency-check-only`'s `evaluate()` against fixed cases; the guard's own command-form limits (a command built from a variable, a symlinked path, a script piped into a shell) are not covered here | Those limits belong to the guard's own spec; this self-test checks the decision logic on fixed inputs, the same scope as every other `GUARDS` entry |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| BR-007 | Requirement: Self-tests; Requirement: Health check failure handling | UC-004 run: hook failure then `/assist-plugin:health` |
| BR-009 | Requirement: Attribution settings report | Unset-key scenario |
| UR-015 | Requirement: Attribution settings report | Local-file-wins scenario |
| UR-017 | Requirement: Auto-disable and re-enable | Buggy guard scenario |
| UR-018 | Requirement: Health report; Requirement: Clear the failure log | Report and clear scenarios |
| FR-091 | Requirement: Auto-disable and re-enable | Buggy, fixed, weak guard, and filter scenarios; writing-context, hand-added entry, and listed-guard scenarios (`tests/hooks/health-check-1-12-0.test.js`); report-only logging filters are never added; a full pass removes a hand-added entry; `purpose-capture` is added on a false deny or false allow; `phi-outbound-guard` and `ferpa-disclosure-guard` on a false deny |
| FR-107 | Requirement: Self-tests | Writing-context case table |
| FR-118 | Requirement: Self-tests; Requirement: Session-start notice | All-pass and weak-guard scenarios; writing-context pass, unreadable, and throw scenarios; report and notice of a run with the 27 `pr-post-ask` cases |
| FR-206, UR-055 | Requirement: Self-tests; Requirement: Auto-disable and re-enable | `hooks-disabled.json` after a false ask, a full pass, and a missed ask; a run with a no-ask case that asks (`tests/hooks/health-check-pr-post-ask.test.js`) |
| FR-119 | Requirement: Health report; Requirement: Clear the failure log | Report and clear scenarios |
| FR-120 | Requirement: Attribution settings report | Unset-key and never-writes scenarios |
| NFR-007 | Requirement: Health check failure handling | Slow disk scenario |
| NFR-009 | Requirement: Health check failure handling | Error-during-run scenario |
| NFR-016 | Requirement: Health report | Labels-only check on a failing injection case |
| FR-104, FR-213 | Requirement: Self-tests | `prose-gate` 24 and 38 and `prose-advisor` 10 and 12, all PASS with no "case threw", also under `CLAUDE_PROJECT_DIR`; a stale `docs/tts/` allow case adds `prose-gate` to `hooks-disabled.json` |
| FR-214, FR-242, NFR-035 | Requirement: Self-tests | HEALTH report PASS lines for `pr-verdict-guard` and `confirmation-record`; a false deny of either hook, or a false allow of `confirmation-record`, lists that hook in `hooks-disabled.json` |
| FR-216 | Requirement: Push-grant finding | Named remotes pass; `Bash(git push *)` and `Bash(git push:*)` each reported; no settings file written |
| FR-219, FR-221, FR-224 | Requirement: Self-tests | HEALTH report PASS lines for `audit-log`, `gate-evidence`, and `goal-guard`; a false finding reports weak or missing logging and leaves the hook enabled |
| FR-220, FR-238 | Requirement: Self-tests; Requirement: Auto-disable and re-enable | HEALTH report PASS line for `code-scan`; a missed SQL case reports weak scanning; `code-scan` is never added to `hooks-disabled.json` (`tests/hooks/health-check-selftest.test.js`) |
| FR-225, NFR-030 | Requirement: Verify the governance audit chain | Intact and edited-line corpora through `--verify-audit`; the algorithm and time budget in spec-hooks-audit.md (`tests/scripts/verify-audit-chain.test.js`) |
| FR-228, NFR-026, NFR-032 | Requirement: Disablement logging at session start | One disablement event for a disabled guard, no duplicate on a later session (`tests/hooks/audit-log-disablement.test.js`) |
| FR-229, NFR-030 | Requirement: Control evidence export | A verified range lists control events by type; a range with a break is marked unverified and names the first bad line (`tests/scripts/export-control-evidence.test.js`) |
| NFR-027 | Requirement: Verify the governance audit chain; Requirement: Control evidence export | `allowed-tools` names the exact commands, not a bare `Bash` (spec-skills-health.md) |
| FR-234 | Requirement: Governance profile report | Listed-system scenario; no test checks the printed BAA line, and `tests/hooks/data-class.test.js` tests the underlying data |
| FR-249 | Requirement: Governance profile report | Rejected-`rule-modes.json` scenario (`tests/hooks/health-check-strict-json.test.js`) |
| FR-231, FR-243 | Requirement: Governance profile report | Malformed-profile and ignored-personal-flag cases (`tests/hooks/data-class.test.js` and the health-check report tests) |
| FR-244 | Requirement: Governance profile report; Requirement: Profile-disablement logging at session start | Opt-out with no record in either source listed; a record in a `decisions/` file or `DECISIONS.md` not listed; misnamed, unreadable, and unlistable cases; a profile opt-out appends a disablement event |
| NFR-036, NFR-047 | Requirement: Governance profile report | The report tells the user to record decisions as `decisions/` records |
| FR-230, FR-232, FR-247, NFR-035 | Requirement: Self-tests; Requirement: Auto-disable and re-enable | HEALTH report PASS lines for `data-access-log` and `purpose-capture`; a record holding a secret or file content lists under "case threw"; `data-access-log` is never disabled |
| FR-233, FR-246, NFR-035 | Requirement: Self-tests; Requirement: Auto-disable and re-enable | HEALTH report PASS lines for `phi-outbound-guard` and `ferpa-disclosure-guard`; a false deny lists the guard in `hooks-disabled.json`; each guard's behavior is verified in spec-hooks-compliance.md |
| FR-322 | Requirement: Self-tests | No document-budget hook appears in the self-tested `GUARDS` list |
| FR-328 | Requirement: Self-tests | The `fsa-write-bar` deny corpus flags a subagent `decisions/**` write and the allow corpus passes a main-session one; `check-fsa-tables.js --check` exits 0 |
| FR-223 | Requirement: Self-tests | The split-command, directory-copy, and look-alike scenarios of `fsa-write-bar` |
| FR-418, FR-424 | Requirement: Self-tests | HEALTH report PASS lines for `fsa-write-bar` and `gate-evidence` with the run folder write, `record` run, and report script cases in their corpora |
| NFR-035, FR-384, FR-385, FR-386 | Requirement: Self-tests | HEALTH report PASS lines for `consistency-check-only` and `sa-mermaid-only`; the search-case and missing-stub scenarios; `check-fsa-tables.js --check` and `sync-writing-standard.js --check` exit 0 |
