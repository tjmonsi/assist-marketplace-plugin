# spec-skills-health

## Metadata

| Field | Value |
|---|---|
| **Feature** | Hook health skill: `/health` |
| **Parent feature** | spec-skills.md |
| **Sub-features** | None |
| **Requirement refs** | BR-007, UR-018, UR-055, UR-065, UR-067, FR-104, FR-166, FR-118, FR-206, FR-213, FR-220, FR-238, FR-225, FR-228, FR-229, NFR-027, NFR-030, NFR-031, NFR-035 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths that start with `skills/` or `hooks/` are relative to `plugins/assist-plugin/`.

## Description

`/health` runs the plugin's health-check script, then summarizes the result in a few lines and pairs each finding with its fix. The script itself (self-tests, auto-disable, the report sections, the attribution-settings check, and `--clear`) belongs to Area B (FR-091, FR-118 to FR-120); this spec covers what the skill runs, how it reads the output, and what it tells the user. The script self-tests `writing-context` (report-only: a failure is reported and never disables the hook) and the `pr-post-ask` guard (a false ask disables it, a missed ask reports weak protection; FR-118, FR-206, Area B), and the skill's overview and findings table carry the matching text and fix rows.

The skill also runs two read-only modes of the same script: verification of the governance audit chain, and a control-evidence export for a date range.

The skill's overview says both prose hooks skip only files under the system temp directory and allowlisted paths, and says in a separate sentence that files under `docs/tts/` are judged like other prose, with fenced blocks exempt (FR-104, FR-213; OP-2).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | `/health [--clear \| --verify-audit \| --export-evidence --from YYYY-MM-DD --to YYYY-MM-DD]` (`skills/health/SKILL.md`, `argument-hint`); `README.md` uses `/assist-plugin:health` | The user wants hook status, or a hook warning or session-start notice pointed here |
| Fix follow-up | A finding's fix says to run `/assist-plugin:health` again (`skills/health/SKILL.md`, findings table) | After the user fixed a cause |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| `--clear` | Argument | Flag | Passed on only when the user typed it |
| `--verify-audit` | Argument or request | Flag | Passed on when the user asks to verify the audit chain |
| `--export-evidence` with a date range | Argument or request | Flag and two dates | Passed on when the user asks for a control-evidence export |
| `.agent/logs/governance/audit.jsonl` | Project | JSONL | The governance audit log that the verify-audit mode walks, rotated segments included |
| `${CLAUDE_PLUGIN_ROOT}` | Claude Code | Path | Locates `hooks/health-check.js` |
| `${CLAUDE_PLUGIN_DATA}` | Claude Code | Path | Data directory holding `hook-health.jsonl`, `fsa-log.jsonl`, `hooks-disabled.json` |
| Script output | `hooks/health-check.js` | Text report, or `{"systemMessage": ...}` | Node version, self-test results, disabled guards, recent health-log entries, recent `fsa-log` problem rows, attribution-settings section, push-grant section (only when it has a finding), governance-profile section |
| Findings and fixes table | `skills/health/SKILL.md`, findings table | Table | One fix per finding kind |
| FSA problem codes | `skills/health/SKILL.md`, FSA problem codes | Table | `no-block`, `fsa-mismatch`, `bad-state`, and ten more |

## Behavior

### Requirement: Run the health check with the user's flag

The `/health` skill SHALL run `node "${CLAUDE_PLUGIN_ROOT}/hooks/health-check.js" --data-dir "${CLAUDE_PLUGIN_DATA}"`, adding `--clear` only when the user passed it.

**Requirement refs:** FR-166, FR-225, FR-229, UR-018, NFR-027 | **Status:** Built; the `--verify-audit` and `--export-evidence` forms since 1.14.0 | **Source:** `skills/health/SKILL.md` (`allowed-tools`, Steps)

The skill's grants allow exactly four command forms plus Read: the plain form, the `--clear` form, the `--verify-audit` form (Requirement: Verify the governance audit chain), and the `--export-evidence` form with its date-range arguments (Requirement: Export control evidence), each named exactly in `allowed-tools`, not a bare `Bash` (NFR-027). With `--clear` the script shows the logs first and then truncates `hook-health.jsonl`; it never truncates `fsa-log.jsonl` (Area B FR-119).

#### Scenario: Plain run

- **GIVEN** the user runs `/health`
- **WHEN** the skill runs the check
- **THEN** the command SHALL be the form without `--clear`

#### Scenario: Clear requested

- **GIVEN** the user runs `/health --clear`
- **WHEN** the skill runs the check
- **THEN** the command SHALL be the form with `--clear`

#### Scenario: Long log without the flag

- **GIVEN** the user runs `/health` and the report shows many old log entries
- **WHEN** the skill finishes
- **THEN** it SHALL NOT run the `--clear` form; it MAY suggest `/assist-plugin:health --clear` once the entries are handled

### Requirement: Verify the governance audit chain

The `/health` skill SHALL, when the user asks to verify the audit chain, run `node "${CLAUDE_PLUGIN_ROOT}/hooks/health-check.js" --data-dir "${CLAUDE_PLUGIN_DATA}" --verify-audit`, and SHALL report to the user the count of verified lines when the chain is intact (the command exits 0) or the first line where the chain breaks when it is not (the command exits 1), following the chain across rotated segments and flagging any `unidentified` record.

**Requirement refs:** FR-225, NFR-030, NFR-027, UR-065, UR-018 | **Status:** Built (1.14.0) | **Source:** `docs/requirements/FR-NFR-harness-governance.md`, FR-225; `scripts/verify-audit-chain.js`; the `--verify-audit` mode of `hooks/impl/health-check.js`; `skills/health/SKILL.md` (Verify the audit chain) and `metadata.json`

The verification runs as a mode of the existing `/assist-plugin:health` skill, not a new skill, so the skill count and the "Keeping counts in sync" list do not change. The `allowed-tools` entry names the exact `--verify-audit` command, not a bare `Bash` (NFR-027), and `skills/health/metadata.json` mirrors the `allowed-tools` and `argument-hint` (`tests/skills/metadata-mirror.test.js`). The algorithm, the 100,000-line time budget, and the rotation handling are in spec-hooks-audit.md (NFR-030).

#### Scenario: Intact chain

- **GIVEN** an unmodified governance audit log of 500 lines across one or more rotated segments
- **WHEN** the user runs the verify-audit mode
- **THEN** the skill SHALL report the chain as verified and name the count of verified lines

#### Scenario: Edited line

- **GIVEN** line 7 of the audit log was edited after it was written
- **WHEN** the user runs the verify-audit mode
- **THEN** the skill SHALL report the chain as broken and name line 7 as the first break

### Requirement: Export control evidence

The `/health` skill SHALL, when the user asks for a control-evidence export over a date range, run `node "${CLAUDE_PLUGIN_ROOT}/hooks/health-check.js" --data-dir "${CLAUDE_PLUGIN_DATA}" --export-evidence` with the date-range arguments, and SHALL report the counts and records of denies, asks, gate evidence, approvals, disclosures, and logged disablements by type together with the chain-verification result, naming the first broken line and marking the range unverified when the chain breaks at or before the end of the range.

**Requirement refs:** FR-229, NFR-030, NFR-027, UR-067, UR-018 | **Status:** Built (1.14.0) | **Source:** `docs/requirements/FR-NFR-harness-governance.md`, FR-229; `scripts/export-control-evidence.js`; `skills/health/SKILL.md` (Export control evidence) and `metadata.json`; spec-hooks-health-check.md, Requirement: Control evidence export

The export runs as a mode of the existing `/assist-plugin:health` skill, not a new skill, so the skill count and the "Keeping counts in sync" list do not change. The `allowed-tools` entry names the exact `--export-evidence` command with the date-range flags, not a bare `Bash` (NFR-027), and `skills/health/metadata.json` mirrors the `allowed-tools` and `argument-hint` (`tests/skills/metadata-mirror.test.js`). The export algorithm, the rotated-segment reading, and the chain-verification result are in spec-hooks-health-check.md and spec-hooks-audit.md.

#### Scenario: Export for a verified range

- **GIVEN** the chain is intact through the end of the date range the user names
- **WHEN** the user runs the export mode
- **THEN** the skill SHALL list the control events by type and report the chain as verified

#### Scenario: Range with a break

- **GIVEN** the chain breaks at or before the end of the named date range
- **WHEN** the user runs the export mode
- **THEN** the skill SHALL mark the range unverified and name the first broken line

### Requirement: Short summary with a fix per finding

The `/health` skill SHALL summarize the status in a few lines and give each finding its fix from the findings table.

**Requirement refs:** FR-166, FR-104, FR-118, FR-206, FR-213, FR-220, FR-225, FR-228, FR-238, NFR-031, NFR-035, UR-018, UR-055, BR-007 | **Status:** Built: the `writing-context` row since 1.12.0; the `pr-post-ask` overview and rows since 1.13.0; the prose-hook overview sentences since 1.13.1; the audit, gate-evidence, goal-guard, and code-scan text since 1.14.0 | **Source:** `skills/health/SKILL.md` (overview, Steps, findings table)

The summary starts with the overall status (healthy or needs attention), then one entry per finding. A clean report prints `PASS` for every hook and `Disabled guards: none`. For an attribution-settings finding the fix tells the user to set `{"attribution": {"commit": "", "pr": ""}}` in the file the report names; neither the skill nor the script edits a settings file.

Findings rows for `writing-context` and `pr-post-ask` (`skills/health/SKILL.md`, findings table):

| Finding | Meaning | Fix |
|---|---|---|
| `pr-post-ask` self-test FAIL, "known-safe command was ASKED" | The hook was auto-disabled, so PR posting commands run with no prompt from it and only the calling flow's own confirmation applies | Report the bug with the report output; after a plugin update, run `/assist-plugin:health` again, and a passing self-test re-enables it |
| `pr-post-ask` self-test FAIL, "known posting command was NOT ASKED" | The hook stays enabled with weak protection | Report the bug with the report output |
| `writing-context` self-test FAIL | The hook stays enabled, and sessions and subagents may start without the writing standard | Restore `rules/writing-standard-compact.md` by reinstalling or updating the plugin, then run `/assist-plugin:health` again; report the bug when the plugin files are unmodified. `writing-context` never appears under disabled guards |

The overview names `pr-post-ask` among the PreToolUse guards and says that it asks before `gh pr review`, `merge`, `comment`, and `close`, `bkt pr approve`, `comment`, `decline`, `close`, and `merge`, and a `bkt api` call that may write (an option it does not recognize counts as a possible write), in every session; that it asks and never denies and fails open; that it is best-effort and a bypass form found later is added to its list; and its known gaps, exactly as spec-hooks-pr-post-ask.md, Requirement 9, lists them, and no other. It lists no `bkt api` gap, because an unrecognized `bkt api` option asks. It also states the permission behavior found by the build's research (`DECISIONS.md`, 2026-10-22): with several PreToolUse hooks a deny from another hook beats this ask; the ask prompts in default and acceptEdits modes and forces a prompt in auto mode; in a non-interactive `-p` run with no one to answer, the call is denied; whether the ask prompts in bypassPermissions mode or plan mode, and whether an installed mod can approve a call the hook would prompt for, is unverified. The overview also says `writing-context` has a self-test whose failure is reported and never disables the hook.

The findings table also covers the logging filters and the audit log:

| Finding | Meaning | Fix |
|---|---|---|
| `audit-log`, `gate-evidence`, or `goal-guard` self-test FAIL | The filter stays enabled (a filter is not auto-disabled for a missed log) and its logging or detection is weak | Report the bug with the report output |
| `code-scan` self-test FAIL | The filter stays enabled (a report-only filter is not auto-disabled for a missed finding) and its insecure-code scanning is weak | Report the bug with the report output |
| Broken audit chain (`--verify-audit` reports a first broken line) | The log was changed after it was written, unless the reason is an incomplete last line, which a crash can leave and the next append truncates | Name the first broken line, its segment, and the reason |
| Unverified export range (`--export-evidence`) | The chain breaks at or before the end of the range, so the counts are not confirmed; the log was changed after it was written, unless the reason is an incomplete last line | Name the first broken line, its segment, and the reason |
| Log kind `audit-no-root` | A governed action ran with no resolvable project root, so the governance audit log under `.agent/logs/governance/` could not be located and the append was skipped (fail-open: the action proceeds and the skill reports the skip) | Report the bug with the log line if it appears in a normal session; the skill changes no settings or state file |

The overview describes the governance audit log and its privacy rule: the log holds a rule id, decision, tool name, and a path with its data-class tag, and never command text, file contents, or secret values (NFR-031). It describes `code-scan` as an advisory check that records a would-deny finding and blocks nothing this release, and names the rule-mode store that governs when a rule turns blocking after a user-run promotion (FR-238).

#### Scenario: Healthy

- **GIVEN** every self-test passes and no guard is disabled
- **WHEN** the user runs `/health`
- **THEN** the skill SHALL report the healthy result in one line

#### Scenario: Guard disabled by a failed self-test

- **GIVEN** the report lists `doc-cli-guard` under disabled guards after a "known-safe command was DENIED" failure
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say the guard passes commands unchecked and give the fix: report the bug with the report output, and run `/assist-plugin:health` again after a plugin update

#### Scenario: Attribution setting not empty

- **GIVEN** the report says `attribution.commit` is unset in `~/.claude/settings.json`
- **WHEN** the skill summarizes
- **THEN** the entry SHALL name the file and key and show `{"attribution": {"commit": "", "pr": ""}}`
- **AND** no settings file SHALL change

#### Scenario: FSA problem rows

- **GIVEN** the report lists `fsa-log.jsonl` rows with the code `illegal-transition: Intake>Review` for `reviewer`
- **WHEN** the skill summarizes
- **THEN** the entry SHALL explain the code from the problem-code table and point at the agent's `## States` table

#### Scenario: Failed writing-context self-test

- **GIVEN** the report shows the `writing-context` self-test failed because `rules/writing-standard-compact.md` is unreadable
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say `writing-context` stays enabled and sessions may start without the writing standard, and SHALL give the fix: restore the file by reinstalling or updating the plugin, then run `/assist-plugin:health` again
- **AND** the entry SHALL NOT list `writing-context` under disabled guards, and no settings or `hooks-disabled.json` file SHALL change because of the skill

#### Scenario: Passing writing-context self-test

- **GIVEN** every self-test, the `writing-context` one included, passes and no guard is disabled
- **WHEN** the user runs `/health`
- **THEN** the skill SHALL report the healthy result in one line and SHALL NOT mention `writing-context`

#### Scenario: Ask hook disabled by a false ask

- **GIVEN** the report lists `pr-post-ask` under disabled guards after "known-safe command was ASKED"
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say that PR posting commands run with no prompt from the hook and that only the calling flow's own confirmation applies, and SHALL give the fix: report the bug with the report output, then run `/assist-plugin:health` again after a plugin update

#### Scenario: Ask hook misses a posting command

- **GIVEN** the report shows "known posting command was NOT ASKED" for `pr-post-ask`
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say the hook stays enabled with weak protection and give the fix: report the bug with the report output

#### Scenario: Overview describes the writing-context self-test

- **GIVEN** `skills/health/SKILL.md`
- **WHEN** a test reads the overview
- **THEN** it SHALL say `writing-context` has a self-test whose failure is reported and never disables the hook, and SHALL NOT say the hook has no self-test

#### Scenario: Overview lists the hook and its gaps

- **GIVEN** `skills/health/SKILL.md`
- **WHEN** a test reads the overview
- **THEN** it SHALL name `pr-post-ask` among the guards, name the commands it asks before, say it covers every session, say it is best-effort, and list its known gaps exactly as spec-hooks-pr-post-ask.md, Requirement 9, lists them, and no other:
  - a program word taken from a variable or an expression, and PowerShell splatting;
  - `gh api` with any method, `gh pr edit`, `gh pr ready`, `gh pr reopen`, a `gh` alias or extension that expands to a posting command, and `bkt pr` subcommands other than `approve`, `comment`, `decline`, `close`, and `merge`;
  - a command string run by another program (`bash -c`, `sh -c`, `pwsh -Command`, `cmd /c`, `eval`, `Invoke-Expression`, `xargs`, `find -exec`, and the other forms Requirement 9 names), and argv wrappers outside the wrapper list (`setsid`, `doas`, `ionice`, `stdbuf --output`);
  - a posting command inside a command substitution in another program's argument (`echo $(gh pr merge 1)`), while a substitution in the program word or in a word before it is judged and asks;
  - a Bash program name in another case (`GH`), `.cmd`, `.bat`, and `.ps1` shims, shell aliases, and renamed or linked binaries;
  - an option with a separate value ahead of the verb that the option lists do not name (`gh --body x pr comment 1`, `gh pr --body x comment 1`, `gh pr -b x comment 1`, `gh pr --body-file f review 1 --approve`, `bkt pr --text x comment 1`);
  - a redirection the shared lexer splits into separate parts (`gh 2>&1 pr merge 1`, `gh >&2 pr merge 1`, `gh &>/dev/null pr merge 1`, `gh >| out pr merge 1`, `bkt 2>&1 pr approve 1`, `gh < <(true) pr merge 1`);
  - a PowerShell array or script block in the verb position (`gh pr @('merge') 1`, `gh pr {merge} 1`), and a PowerShell comment that hides an opening parenthesis;
  - the quoting forms `$"gh"` and `$'g\x68'`, brace expansion, a glob in the program word, `(( x = 1 << 2 ))` read as a heredoc, and `sudo --user` with a separate value (the shared-parser forms `doc-cli-guard` lists);
  - the PowerShell forms listed for `doc-cli-guard` (typographic quotes, block comments, the dot-source operator, typed, scoped, and compound assignments), and a redirection before the program;
  - a REST request through `curl`, another HTTP client, or an MCP tool.
- **AND** the text SHALL list no `bkt api` gap, because an unrecognized `bkt api` option asks

#### Scenario: Health description lists the hook

- **GIVEN** the frontmatter `description` of `skills/health/SKILL.md`, which names "guard" self-tests in general
- **WHEN** a reviewer reads it
- **THEN** it SHALL cover `pr-post-ask` with the word "guard", because `pr-post-ask` is a guard and its self-test is a guard self-test

#### Scenario: Overview names no docs/tts skip

- **GIVEN** `skills/health/SKILL.md`
- **WHEN** a test reads the overview
- **THEN** it SHALL hold a sentence that names the temp-directory and allowlist exemptions of the prose hooks and holds no `docs/tts/`
- **AND** it SHALL hold, as its own sentence, one that contains `docs/tts/`, "like other prose", and "fenced", and no sentence that meets F1 to F4 of spec-skills.md, Requirement: Documents describe voice scripts as gated prose

#### Scenario: Prose-gate disabled after an upgrade

- **GIVEN** the report lists `prose-gate` under disabled guards after the line `    known-safe write was DENIED: <label>` for a `docs/tts/` case (the `prose-gate` nouns in `hooks/impl/health-check.js`)
- **WHEN** the skill summarizes
- **THEN** the entry SHALL use the existing disabled-guard fix row: the guard passes writes unchecked, report the bug with the report output, and run `/assist-plugin:health` again after a plugin update

#### Scenario: Audit-log self-test fails

- **GIVEN** the report shows the `audit-log` self-test failed
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say the hook stays enabled and its logging may be incomplete, and SHALL give the fix: report the bug with the report output

#### Scenario: Broken chain reported in the summary

- **GIVEN** the verify-audit mode reported a first broken line whose reason is an edited, removed, or reordered line
- **WHEN** the skill summarizes
- **THEN** the entry SHALL name the first broken line and say the log was changed after it was written

#### Scenario: Code-scan self-test fails

- **GIVEN** the report shows the `code-scan` self-test failed
- **WHEN** the skill summarizes
- **THEN** the entry SHALL say the hook stays enabled and its insecure-code scanning may be incomplete, and SHALL give the fix: report the bug with the report output

#### Scenario: Code-scan blocks nothing this release

- **GIVEN** the user asks whether `code-scan` denies a write
- **WHEN** the skill answers from the overview
- **THEN** it SHALL say `code-scan` runs advisory-only, records a would-deny finding, and blocks nothing until a rule is promoted to blocking by a user-run operation

### Requirement: System message read as the finding

The `/health` skill SHALL treat a `{"systemMessage": ...}` printed in place of a report as the finding and apply the matching fix row.

**Requirement refs:** FR-166, UR-018 | **Status:** Built | **Source:** `skills/health/SKILL.md` (Steps, findings table)

#### Scenario: Unsupported Node

- **GIVEN** the script prints a `systemMessage` naming `unsupported-node`
- **WHEN** the skill reads it
- **THEN** the skill SHALL report that guards pass every command unchecked and give the fix: install or upgrade Node to the minimum shown, then run `/assist-plugin:health` again

#### Scenario: Node missing

- **GIVEN** the command fails with `node: command not found`
- **WHEN** the skill reads the output
- **THEN** the skill SHALL report that guards cannot run and point at the Node row in `README.md`

#### Scenario: Data directory unset

- **GIVEN** `CLAUDE_PLUGIN_DATA` is not set
- **WHEN** the skill reads the output
- **THEN** the skill SHALL report that failures cannot be logged and guards cannot be auto-disabled, and tell the user to run through Claude Code with the plugin installed

## Algorithmic steps

1. Read whether the user passed `--clear`, or asked to verify the audit chain or export control evidence. For an export with no range, ask for the start and end dates.
2. Run the matching command form. For `--verify-audit` or `--export-evidence`, report that command's result and stop.
3. If the output is a `systemMessage`, treat it as the finding and go to step 5.
4. Read the report sections: Node version, self-test results, disabled guards, health-log entries, `fsa-log` problem rows and count since the last report, attribution settings, push grants (only when there is a finding), governance profile.
5. Report the overall status; when healthy, stop at one line; otherwise list one entry per finding with its fix row.

```mermaid
flowchart TD
  S(["/health, optional flag"]) --> M{"Audit verification or evidence export?"}
  M -->|"yes"| V(["Run that one command; report the chain result, and for an export also the counts by type"])
  M -->|"no"| C{"User passed --clear?"}
  C -->|"no"| R1["node health-check.js --data-dir plugin data dir"]
  C -->|"yes"| R2["Same command with --clear"]
  R1 --> O{"Output is a systemMessage?"}
  R2 --> O
  O -->|"yes"| F["Treat the message as the finding; apply the matching fix row"]
  O -->|"no"| P["Read the report: Node, self-tests, disabled guards, logs, attribution settings, push grants, governance profile"]
  P --> H{"Healthy?"}
  H -->|"yes"| One(["One-line healthy result"])
  H -->|"no"| Fx(["Status line, then one entry per finding with its fix"])
  F --> Fx
```

Render source: `specs/spec-skills-health.mmd`. Rendering skipped: see the note in `spec-skills.md`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Health summary | Chat | One line when healthy; otherwise status plus one entry per finding with its fix |
| Audit verification result | Chat | Verified line count, or the first broken line; `unidentified` records flagged |
| Control-evidence export | Chat | Control events by type with the chain result |
| Truncated `hook-health.jsonl` | State change | Only with `--clear`, done by the script after it shows the log |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| `audit-log`, `gate-evidence`, `goal-guard`, or `code-scan` self-test failed | Report weak logging or scanning and the bug-report fix | Hook stays enabled |
| Audit chain broken, or export range unverified | Name the first broken line | The user is told the log was changed after it was written, or, for an incomplete last line, that it is not necessarily tampering |
| Exit 2 from either mode | Tell the user the message | Nothing was verified or exported |
| `audit-no-root` log entry | Report the skipped append and the fix | The action proceeds |
| Script prints a `systemMessage` | Treat it as the finding | Matching fix row |
| `node` missing | Report the Node row fix | User installs Node |
| `CLAUDE_PLUGIN_DATA` unset | Report the fix row | User runs through Claude Code with the plugin installed |
| Guard self-test denied a known-safe case | Report the disabled guard and the bug-report fix | Guard stays disabled until a passing self-test |
| Guard self-test allowed a known-prohibited case | Report weak protection | Guard stays enabled |
| `pr-post-ask` self-test asked on a known-safe case | Report that the hook was auto-disabled and that PR posting commands run with no prompt from it; give the bug-report fix | Hook stays disabled until a passing self-test; the calling flow's own confirmation still applies |
| `pr-post-ask` self-test missed a posting command | Report weak protection and the bug-report fix | Hook stays enabled |
| `writing-context` self-test failed | Report that the hook stays enabled and sessions may start without the standard; give the restore fix | Hook never listed under disabled guards |
| Attribution setting unset or not `""` | Name the file and key; show the setting | No settings file edited |
| Health-log kinds (`exception`, `timeout`, `missing-standard`, `standard-truncated`, `log-write-error`, and others) | Report each with its fix row (`skills/health/SKILL.md`, findings table) | The user acts on the fix |

## Events emitted (if applicable)

Not applicable: the skill reports in chat and emits no events.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `hooks/health-check.js` | Runtime | yes | Area B FR-091, FR-118 to FR-120 |
| Node.js 6 or newer | External | yes | Without it the script cannot run (`README.md`, the Node row) |
| `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` | Runtime | yes | Set by Claude Code (FR-NFR section 7) |
| Health and FSA logs | Runtime | no | Area B FR-090 and FR-115 fix their content and line caps |
| Tool grants | Runtime | yes | The four exact Bash forms and Read (`skills/health/SKILL.md`, `allowed-tools`); `metadata.json` mirrors them (NFR-027) |

## Sub-feature breakdown (if applicable)

Not applicable: this spec has no sub-features.

## Submodule scope (if applicable)

Not applicable: the repository has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-166 | Requirement: Run the health check with the user's flag; Requirement: Short summary with a fix per finding; Requirement: System message read as the finding | Manual `/health` and `/health --clear` runs with a healthy state, a disabled guard, an unset attribution key, and Node below 6; command log shows only the plain and `--clear` forms |
| UR-018 | All requirements | As above |
| BR-007 | Requirement: Short summary with a fix per finding | As above |
| FR-166, FR-118 | Requirement: Short summary with a fix per finding (`writing-context` row; Scenarios Failed writing-context self-test, Passing writing-context self-test, Overview describes the writing-context self-test) | `/health` run with `rules/writing-standard-compact.md` made unreadable: the summary names the failed `writing-context` self-test, says the hook stays enabled, gives the restore fix, and `hooks-disabled.json` holds no `writing-context` entry; read of the findings table for the row |
| FR-206, FR-166, UR-055 | Requirement: Short summary with a fix per finding (`pr-post-ask` rows and overview; Scenarios Ask hook disabled by a false ask, Ask hook misses a posting command, Overview lists the hook and its gaps, Health description lists the hook) | Read of the `skills/health/SKILL.md` overview against spec-hooks-pr-post-ask.md, Requirement 9 (`tests/skills/contracts-bump-health-followup.test.js`); read of the two findings rows |
| FR-213, FR-104, FR-166 | Requirement: Short summary with a fix per finding (Scenario: Overview names no docs/tts skip) | Read of the `skills/health/SKILL.md` overview; `tests/docs/self-hosted-layout.test.js` per spec-skills.md, Scenario: Hook descriptions name no docs/tts skip |
| FR-225, NFR-030 | Requirement: Verify the governance audit chain | `/health --verify-audit` on an intact log reports the verified count; on an edited log names the first broken line (spec-hooks-audit.md verifies the algorithm) |
| FR-229, NFR-030 | Requirement: Export control evidence | `/health --export-evidence` on a verified range lists control events by type and shows the chain verified; on a range with a break names the first broken line (spec-hooks-health-check.md verifies the export module) |
| NFR-027 | Requirement: Run the health check with the user's flag | `allowed-tools` names the four exact commands; `metadata.json` mirrors them |
| FR-228, NFR-035, NFR-031 | Requirement: Short summary with a fix per finding | Findings rows for the logging filters and a broken chain; the overview states the audit log's privacy rule |
| FR-220, NFR-035 | Requirement: Short summary with a fix per finding | A failed `code-scan` self-test reports weak scanning with the hook left enabled; the overview says `code-scan` is advisory-only and blocks nothing this release (read of `skills/health/SKILL.md`) |
| FR-238 | Requirement: Short summary with a fix per finding | The overview names the rule-mode store and the user-run promotion that governs when a rule turns blocking |
