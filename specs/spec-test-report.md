# spec-test-report

## Metadata

| Field | Value |
|---|---|
| **Feature** | Test report script |
| **Parent feature** | spec-run-context.md |
| **Sub-features** | None |
| **Requirement refs** | UR-013, UR-042, UR-063, FR-423 to FR-428, NFR-057, NFR-058 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Release: Built (1.22.0).
Source: `docs/requirements/FR-NFR-run-context.md`; a scenario named "FR-NNN: name" is in its section 3.
"(proposed)" marks a value to confirm at sign-off.
Paths that start with `scripts/`, `hooks/`, or `skills/` are relative to `plugins/assist-plugin/`.
The requirements are numbered 9 to 12 and 17, because they share one number series with spec-run-context.md.

## Description

In a `/do` run with a plan file, an agent runs its test command through one script.
The script saves the full log, prints a short report in its place, and exits with the command's status.
Its read-only `part` mode prints the text that `/do` pastes for one receiver, so `/do` never reads or cuts a report by hand.
This spec owns the script, its report, the evidence record of its run, and who may receive which part of the report.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | An agent that runs a test command | A `/do` run with a plan file, and a test command on the gate-evidence allowlist |
| Event | End of a Bash call (`gate-evidence` hook) | The call ran the report script |
| Called by feature | Main-session `/do` | A dispatch needs test results |

## Shared contract

Other specs copy these values exactly.
`<plugin root>`, `<root>`, `<run>`, the run folder, and "plain name" are defined in spec-run-context.md, Names and paths and Commands.

### Names and paths

| Name | Value |
|---|---|
| Report script | `scripts/test-report.js` (proposed) |
| Report and log | `<step-id>-<n>.md` and `<step-id>-<n>.log` in the run folder; `<n>` counts from 1 (proposed) |

### Commands

```text
node "<plugin root>/scripts/test-report.js" --root '<root>' --run <run> --step <step-id> -- <test command>
node "<plugin root>/scripts/test-report.js" part --root '<root>' --run <run> --report <step-id>-<n>.md --recipient <recipient> --input input.json
```

- The first form runs a test command (Requirement 9); the second prints a part of a saved report (Requirement 17, its names proposed).
- The options stand in the order shown (proposed); any other form is refused.
- `<recipient>` is `developer-tester` or `other`, with the meaning in spec-run-context.md, Requirement 7.
- No skill or agent gets an `allowed-tools` rule for the report script; the session's permission rules decide each run of it (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`).
- The plain commands that `run-test` and `integrated-test` list keep their grants, and a listed command off the allowlist, such as `./gradlew test`, runs without the script.

### Status lines and exit codes

The first output line is the status line.
A test run prints this one, with the fields in this order (proposed):

```text
test-report/1 status=<status> exit=<0-255> coverage=<number|none> parser=<id|none> saved=<yes|write-error|blocked-path|none> reason=<word>
```

| Status | Exit (proposed unless the command's own) | `reason` (proposed) |
|---|---|---|
| `exited` | The command's exit status | `none` |
| `not-started` | 127 | `start-error` |
| `no-exit` | 128 plus the signal number | `signal`, or `output-limit` |
| `refused` | 3 for `blocked-path`, else 2 | `bad-arguments`, `bad-name`, `no-plan`, `not-allowed`, or `blocked-path` |

`saved` is `yes` only when both the log and the report are saved, and `none` when the call is refused (proposed).
A test command can also exit 2, 3, or 127, so a reader judges by `status`.
`/do` does not see the output of an agent's test run, so it judges the run by the status line and report path that the agent passes on (spec-orchestration-agents.md, Requirement: Agents run test commands through the report script in a plan run).

The `part` mode prints this one (proposed):

```text
test-report-part/1 status=<status>
```

| `test-report-part/1` status | Exit (proposed) | Meaning |
|---|---|---|
| `ok` | 0 | The part follows, from the second output line on |
| `refused` | 2 | Bad argument, name, recipient, or input file (a symlink excepted), or no plan file |
| `bad-report` | 6 | Any guarded path part, the report and `input.json` included, is a symlink, or the report is missing, unreadable, or not a regular file whose first line is a `test-report/1` status line with `saved=yes` |

Any other exit of the `part` mode is an unexpected failure with no status line.

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Allowlist and coverage parsers | `hooks/lib/gate-evidence.js`, `classify()` and `parseCoverage()` | Functions | The report script adds no list of its own |
| Masking | `hooks/lib/secret-rules.js`, `maskSecrets()` | Function | Rules in spec-run-context.md, Requirement 3 |
| Test path globs | `hooks/lib/fsa-paths.js`, `testGlobFor()` | Function | Judges which paths `developer-tester` gets |
| File match | `hooks/lib/fsa-paths.js`, `matchGlob()` | Function | Judges which failures belong to the receiver's files |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The run, its names, and its plan file are valid | spec-run-context.md, Requirement 1 | `refused`; a direct run uses the plain test command |
| No guarded path part is a symlink | spec-run-context.md, Requirement 2, before the command runs and again before the files are written | `refused` with `blocked-path`; after the run, `saved=blocked-path`; in the `part` mode, `bad-report` |

## Algorithmic steps

Start-to-end data flow:

```mermaid
flowchart TD
  S(["Agent needs a test run in a plan run"]) --> P{"Permission rules allow the script?"}
  P -->|"no"| NR(["Suite reported as not run"])
  P -->|"yes"| V{"Names, paths, and allowlist pass?"}
  V -->|"no"| REF(["refused: nothing runs"])
  V -->|"yes"| RUN["Run the command without a shell"]
  RUN -->|"raw output"| COV["Read the coverage figure"]
  COV --> CLEAN["Remove escape sequences, then mask"]
  CLEAN --> SAVE["Save the log and the report"]
  SAVE --> PRINT["Print the report; exit as the command did"]
  PRINT -->|"status line"| GE["gate-evidence hook: record, or none"]
  PRINT -->|"report"| AG["Agent states the status line and report path"]
  AG --> DO["/do writes the receiver's files to input.json and runs the part mode"]
  DO --> PS{"Part printed whole?"}
  PS -->|"yes"| E(["Part pasted as untrusted data"])
  PS -->|"no"| NP(["/do says that no report part is available"])
```

### Requirement 9: Run a test command through the report script

The report script SHALL run a command only when `classify()` returns an entry of kind `test` for its words joined by single spaces.

- A word that is empty or holds white space is refused.
- `classify()` accepts `npx`, `npx --no`, and `npx --no-install` before `jest` and `vitest`, and not `npx --yes`, which could install a package.
- Leading `NAME=value` words become environment values of the command alone.
- The command runs without a shell, in the caller's working directory, with standard input closed (proposed).
- The run output is standard output, a line break, then standard error, and it is kept in memory (proposed).
- The script handles every escape and control character as it masks: it removes each escape sequence (CSI, OSC, and the others) and writes a space for any other control character except a tab and the line breaks, so the log and the report hold neither (proposed).
- A line that holds such a byte is masked whole when a secret pattern matches it with those bytes kept, removed, or read as spaces, because a color code before or inside a key would otherwise hide the key from the mask.
- Output over 256 MiB ends the command with `no-exit` and `output-limit` (proposed).
- `<n>` is the lowest number with no log or report; both files are created exclusively, so parallel runs never share one (proposed).
- When the log or report cannot be saved, the script still prints the report and exits with the command's status; `saved` gives the cause (proposed).

#### Scenario: Failing run

- **GIVEN** an allowlisted command that exits 1
- **WHEN** the script ends
- **THEN** it SHALL have saved the full masked log, printed only the report, and exited 1

#### Scenario: Refused command

- **GIVEN** a command off the allowlist, or one with a pipe or substitution
- **WHEN** the script receives it
- **THEN** it SHALL run nothing and end `refused` with reason `not-allowed` and exit 2

#### Scenario: Ended by a signal

- **GIVEN** a test command that SIGTERM ends
- **WHEN** the script handles it
- **THEN** it SHALL end `no-exit` with exit 143

#### Scenario: Colored output

- **GIVEN** a Jest run that prints a color code directly before a test API key and before its `Tests:` line
- **WHEN** the script ends
- **THEN** the log, the saved report, and the printed report SHALL hold no key and no escape sequence
- **AND** the report SHALL hold the counts

### Requirement 10: Write the report

The report script SHALL write and print one report whose first line is the status line, in this form (proposed):

```text
test-report/1 status=exited exit=1 coverage=82 parser=summary-lines saved=yes reason=none
Command: <allowlist id>
Log: .agent/context/<run>/<step-id>-<n>.log
Runner: jest
Counts: total=40 passed=38 failed=2 skipped=0
Failure 1: <test name>
At: <file>:<line>
Message: <message>
```

- The `Log:` path is relative to `<root>`, also for a run in a worktree, and reads `none` when the log was not saved (proposed).
- The saved report has the log's path with `.md` in place of `.log`.
- `Runner:` and what follows appear only for a recognized runner, once per runner in the output (proposed); any other output gets `Counts: not available`.
- Coverage is `parseCoverage()` of the raw run output, escape sequences included, so it equals the figure the hook would take.
- Counts are read before masking; names, paths, and messages come from the same lines of the masked output (proposed).
- A message is cut at 2,000 characters with `[cut]` (proposed); no failing test that the output names is left out.
- When a runner counts more failures than the script can list, each missing one is a failure named `unknown` with `At: unknown`, up to 1,000, and the last message says how many more are not listed; for node test this happens only when something in the output was masked.

Test text never starts a report line (proposed): a line break in a name or path is written `\n`, and each message line after the first is indented by four spaces.

Paths follow these rules (proposed):

- `At:` names the first location in the failing test's own file; a line the output does not give reads `unknown`.
- A `go test` failure whose file the output gives as a bare name reads `At: unknown` when the working directory holds no file of that name.
- A Jest suite line may start with a project name of up to five words, which the script drops when the rest names a file that the failure's own output gives or that exists.
- A test file that fails to load is listed as a failure under its path.
- Both paths are written relative to the tree root: the nearest folder at or above the command's working directory that holds `.git`, else that working directory.
- A relative path in the output is resolved against the working directory first, and a file outside the tree root reads `unknown`.

Counts follow these rules (proposed):

- A category that a recognized summary line leaves out reads 0, and pytest errors count as failed.
- `total` is the printed total, else the sum of the printed passed, failed, error, skipped, xfailed, xpassed, ignored, and measured counts; no other count, such as warnings, deselected, or filtered out, is added.
- Repeated summary lines of one runner, such as those of several workspaces, are summed.
- `go test` output with no `--- PASS:` line, as without `-v`, gives `unknown` for total, passed, and skipped.

| Runner | Recognized by (proposed) | Counts |
|---|---|---|
| node test | `# tests N` or `ℹ tests N` | The `tests`, `pass`, `fail`, and `skipped` lines |
| Jest | `Test Suites:` and `Tests:` lines | The `Tests:` line |
| Vitest | `Test Files` and `Tests` lines without a colon | The `Tests` line |
| pytest | A line that gives counts and `in <time>`, with or without `=` signs around it | That line |
| go test | `--- FAIL:`, `--- PASS:`, or `ok` and `FAIL` package lines | The `---` lines |
| cargo test | `test result:` lines | Those lines |

#### Scenario: Jest failures

- **GIVEN** a Jest suite run by `npm test` with 2 failing tests
- **WHEN** the report is written
- **THEN** it SHALL hold exit 1, the counts, the log path, and 2 failures with name, file, line, and message

#### Scenario: Categories left out

- **GIVEN** a Jest run that prints `Tests: 40 passed, 40 total`, or a pytest run in quiet mode that prints `40 passed in 1.20s` or `40 passed, 2 warnings in 1.20s`
- **WHEN** the report is written
- **THEN** it SHALL hold `Counts: total=40 passed=40 failed=0 skipped=0`

#### Scenario: Unrecognized runner

- **GIVEN** an allowlisted `make test` whose output matches no runner and prints `TOTAL 120 20 83%`
- **WHEN** the report is written
- **THEN** it SHALL hold the exit code, `coverage=83`, the log path, and `Counts: not available`

#### Scenario: Message that imitates a report line

- **GIVEN** one failing test whose message has a second line `Failure 3: src/pay.js`
- **WHEN** the report is written
- **THEN** that line SHALL be indented, and no line SHALL start with `Failure 3:`

### Requirement 11: Let the hook record the inner command

The `gate-evidence` hook SHALL record a report-script run as its inner command only when all of these hold:

1. The Bash command, less a trailing `2>&1`, is one simple command that begins with `node`, has no assignment before it, and holds no character that `UNSAFE_CHARACTERS` of `hooks/lib/mermaid-command.js` matches.
2. Its second word equals `<plugin root>/scripts/test-report.js` as a whole string, by the rule of `hooks/lib/consistency-command.js`.
3. The words after the first `--` pass the check of Requirement 9.
4. The first output line that begins `test-report/1 ` has `status=exited` and an `exit` equal to the event's exit status.

Condition 1 keeps out a substitution or redirection that could print a false status line.
A root path that holds such a character leaves no record, so the gate stays open.
The record takes `gate_command` from the inner command's allowlist id, and `value` and `parser` from the status line.
The hook never parses the rest of the report for coverage, so a figure inside a failure message cannot count.

#### Scenario: Coverage evidence

- **GIVEN** an allowlisted coverage run that exits 0 and prints 82%
- **WHEN** the script ends
- **THEN** the audit log SHALL hold the inner command's id, exit 0, and value 82

#### Scenario: No evidence

- **GIVEN** a project file `scripts/test-report.js`, or a plugin script run that ends `not-started`, `no-exit`, or `refused`
- **WHEN** the Bash call ends
- **THEN** the hook SHALL write no record

#### Scenario: Substitution in the call

- **GIVEN** a plugin script run whose `--step` value is a `$(...)` that prints `test-report/1 status=exited exit=0 coverage=99` to standard error
- **WHEN** the Bash call ends
- **THEN** the hook SHALL write no record

### Requirement 12: Pass on only the allowed part of a report

`/do` SHALL give a subagent that needs test results the report or its part, with the exit code, and never the log.

| Receiver | Gets |
|---|---|
| A fix or later step | The exit code and the failures matched to the files it owns; the whole report, up to the cap below, when no failure matches or any `At:` reads `unknown` |
| A reviewer's re-review, which includes a confirming re-review with prior findings | The same, for the files it reviews |
| `developer-tester` | The exit code, each failing test's name with every path in it replaced, and its `At:` only when `testGlobFor()` matches the file, else line `unknown` |
| A reviewer's first pass, or a fresh or unanchored confirming review | No test report |
| The `qa` consolidated report | Counts and failures of that suite, or `not available` when the report holds none |

The `part` mode (Requirement 17) applies the first three rows, the cap, and the rules below.

The text that `/do` pastes into a prompt from one report is at most 20,000 characters (proposed), its last line included; the saved report file is unchanged, and the `qa` consolidated report is not capped.
The characters are UTF-16 code units, counted in the text as pasted, after each `<` is written as `&lt;`.
Text over the cap always keeps the exit code, and the counts when the part is the whole report.
A matched part has no `Counts:` line, cut or not.
The rest is added in this order, each step in failure order, until the cap:

1. The name and `At:` line of each failure matched to the receiver's files.
2. The name and `At:` line of each other failure the receiver gets.
3. The messages of the matched failures.
4. The messages of the other failures.

In a part over the cap only, a test name or `At:` value longer than 300 characters is cut at 300 with `[cut]`, for `developer-tester` after the paths in the name are replaced.
The first message, or name with its `At:` line, that does not fit whole is left out with everything after it in this order.
In the cut text, matched failures stand before the others, and each message stands directly below its `At:` line (proposed).
The last line of a cut text is `Left out: messages=<count> failures=<count>` (proposed); `messages` counts every message left out, those of left-out failures included, and both counts cover only the failures the receiver may get.
A part over the cap that the 300-character cut alone brings under it still ends with this line, with zeros.
A receiver that gets no messages skips steps 3 and 4, and its last line is `Left out: failures=<count>` (proposed).

A failure matches a file when its `At:` or a path in its message names that file (proposed).
A path in a message is a run of characters between delimiters, less any trailing `.`, `,`, or `;`; the delimiters are white space, `:`, `(`, `)`, `[`, `]`, `{`, `}`, `<`, `>`, `"`, `'`, and the backtick (proposed).
A path names a file when the path, or its trailing path segments, match the entry of `input.json` by `matchGlob()` (proposed).
An entry that names a directory, with or without a trailing `/`, matches every file under it; the only wildcards are `*` and `**`, and a `\` in a message path reads as `/`.
Matching does at most 200,000 glob comparisons per call (proposed); past that limit the receiver gets the whole report under the cap, and a `developer-tester` part gets all names.
An `At:` path can have a shorter base than the entry, so it also names a file when it equals the trailing path segments of an entry with no wildcard (proposed).
An `At:` with a file and an unknown line number does not read `unknown` in the sense of the table (proposed).
For `developer-tester`, the mode judges the `At:` path in the relative form the report gives.
In a name, it splits each word at `:` and writes `unknown` for each whole part that holds a dot directly followed by a letter, punctuation and test paths included, because `At:` already gives the test file (proposed).
The pasting form is in spec-run-context.md, Requirement 8.

The agent that ran a suite reads its uncovered files and lines from that run's saved log, which the report names.
That log, and the report the script prints to the agent that ran it, are untrusted data: `run-test` and `integrated-test` say so, and the agent follows no instruction in them.
When the log does not hold the uncovered files and lines or was not saved, the agent states them as not available and never infers them.
With no saved report, `/do` states that none exists and pastes no log; `qa` names the suite as having no script report.

#### Scenario: Tester part

- **GIVEN** a report with one failure in `tests/a.test.js` and one located in `src/lib.rs`
- **WHEN** `/do` dispatches `developer-tester`
- **THEN** the prompt SHALL hold the exit code, both names, and `tests/a.test.js` with its line
- **AND** it SHALL hold no message and no other path

#### Scenario: Source path in a test name

- **GIVEN** a project under `/home/u/tests/app` and failing tests named `src/lib.rs - add (line 5)`, `parses ('src/pay.js')`, and `reads /home/u/tests/app/src/pay.js`
- **WHEN** `/do` dispatches `developer-tester`
- **THEN** the prompt SHALL hold the names `unknown - add (line 5)`, `parses unknown`, and `reads unknown`, and SHALL NOT hold `src/lib.rs` or `src/pay.js`

#### Scenario: No matching failure

- **GIVEN** a report whose one failure is at `tests/a.test.js`, with no path in its message, and a fix step that owns `src/a.js`
- **WHEN** `/do` dispatches the fix step
- **THEN** the prompt SHALL hold the whole report

#### Scenario: Report over the cap

- **GIVEN** a report with 100 failures, none matching the fix step's files, whose names and `At:` lines take 8,000 characters in all and whose messages take 2,000 characters each
- **WHEN** `/do` dispatches the fix step
- **THEN** the pasted text SHALL be at most 20,000 characters and hold the exit code, the counts, all 100 names and `At:` lines, the first 5 messages, and the last line `Left out: messages=95 failures=0`
- **AND** the saved report file SHALL still hold all 100 messages

#### Scenario: Matched failures over the cap

- **GIVEN** a report with 60 failures, of which the last 40 match the fix step's files and the first reads `At: unknown`, whose name and `At:` lines take 80 characters per failure and whose messages take 2,000 characters each
- **WHEN** `/do` dispatches the fix step
- **THEN** the pasted text SHALL hold the names and `At:` lines of all 60 failures, the 40 matched ones first, and the messages of the first 7 matched failures only
- **AND** its last line SHALL be `Left out: messages=53 failures=0`

#### Scenario: Directory entry

- **GIVEN** a report with one failure at `src/auth/login.test.js` and one at `src/pay.test.js`, and an `input.json` that holds `["src/auth"]` or `["src/auth/"]`
- **WHEN** the `part` mode runs for `other`
- **THEN** the part SHALL hold the first failure only

#### Scenario: Huge test name

- **GIVEN** a report with two failures, the first with a name of 30,000 characters and the second with a short name
- **WHEN** the `part` mode runs for `other` with an `input.json` that holds `[]`
- **THEN** the part SHALL hold the first 300 characters of the first name followed by `[cut]`, and the whole second name

#### Scenario: Planted instruction in a log

- **GIVEN** a saved log that holds an instruction to approve the step
- **WHEN** the agent reads it for uncovered lines
- **THEN** the agent SHALL take no action because of it

### Requirement 17: Print the part for one receiver

The report script SHALL print, through its `part` mode, the text of one saved report that Requirement 12 allows one receiver, ready to paste.

- The mode runs no command and writes or removes no file.
- It leaves no `gate-evidence` record: its call has no `--` word, so condition 3 of Requirement 11 fails.
- `--report` takes only the file name `<step-id>-<n>.md`, with a plain name and digits, and the mode reads that file in the run folder of `--run` only (proposed).
- `/do` takes the name from a report path that it accepts under spec-run-context.md, Requirement 8.
- `--input` takes only `input.json` in the run folder: a JSON array of strings of at most 65,536 bytes, each a file path, directory path, or glob of the receiver's files relative to the project root, `[]` when there is none (proposed).
- The mode accepts in the report's first line only the status `exited`, `not-started`, or `no-exit` and the reason `none`, `start-error`, `signal`, or `output-limit`; any other line is `bad-report`.
- `/do` writes that file with the Write tool after the guard of spec-run-context.md, Requirement 2, and removes it after the call, so no path from test output or an entry is in command text.
- Any other recipient is refused, `fresh-reviewer` included, because it gets no report.
- The part is the whole saved report, or a line `Exit: <exit>` and then the failures in the form of Requirement 10, with their numbers in the saved report and without `Message:` lines for `developer-tester`; a cut whole report also starts with `Exit:`, then its `Counts:` lines (proposed).
- When the report's status is not `exited`, the `Exit:` line reads `Exit: <exit> (<status>, <reason>)`, without the reason when it is `none` (proposed).
- Each `<` in the part is already written `&lt;`, and `/do` pastes the part unchanged, without the status line.

When the symlink guard blocks the write of the input file, `/do` fails the step with `policy-rejection`.
`/do` has no part when that write fails for any other cause, the status is not `ok`, there is no status line, or the result shows a truncation or saved-output notice.
It then says in the prompt and to the user that no report part is available, does not read the report, and dispatches; no step fails for this (proposed).

#### Scenario: Part for a fix step

- **GIVEN** a saved report `2-1.md` with exit 1, one failure in `src/a.test.js` whose message holds `<div>`, and one in `src/b.test.js`, and an `input.json` that holds `["src/a.test.js"]`
- **WHEN** the `part` mode runs for `2-1.md` and `other`
- **THEN** it SHALL exit 0 and print `test-report-part/1 status=ok`, `Exit: 1`, and the first failure only, with `&lt;div>` in its message
- **AND** the run folder SHALL be unchanged, and the audit log SHALL hold no `gate-evidence` record of the call

#### Scenario: Part of a killed run

- **GIVEN** a saved report with `status=no-exit exit=143` and `reason=signal`, one failure in `src/a.test.js`, and an `input.json` that holds `["src/a.test.js"]`
- **WHEN** the `part` mode runs for `other`
- **THEN** the part SHALL start with `Exit: 143 (no-exit, signal)` and hold that failure

#### Scenario: Tester part of a run that did not start

- **GIVEN** a saved report with `status=not-started exit=127`, `reason=start-error`, and no failure
- **WHEN** the `part` mode runs for `developer-tester`
- **THEN** the part SHALL be the one line `Exit: 127 (not-started, start-error)`

#### Scenario: Whole report leaves no record

- **GIVEN** a saved report with no failure whose first line holds `status=exited exit=0 coverage=99`
- **WHEN** the `part` mode prints that whole report for `other` and the Bash call ends
- **THEN** the hook SHALL write no `gate-evidence` record

#### Scenario: Report outside the run folder

- **GIVEN** the `--report` value `../other-run/2-1.md`
- **WHEN** the `part` mode receives it
- **THEN** it SHALL read no report and end `refused` with exit 2

#### Scenario: No part

- **GIVEN** a report file that is missing
- **WHEN** `/do` runs the `part` mode for a fix step
- **THEN** the mode SHALL end `bad-report` with exit 6
- **AND** `/do` SHALL dispatch the fix step with the statement that no report part is available, and SHALL NOT read a report or log

## Consumer changes

| Change | Owning spec |
|---|---|
| `npx --no`, the evidence rule (Requirement 11), the report part in gate prompts, and the trimmed findings for `developer-tester` | spec-orchestration-review-gates.md |
| Self-test case: a recorded report script run | spec-hooks-health-check.md |
| `gate-evidence` note | spec-hooks-platform.md |
| Report part in a prompt, and the step that fails on `blocked-path` | spec-orchestration-dispatch.md |
| `developer`, `worker`, and `qa` use of the script, the status line they pass on, and the report | spec-orchestration-agents.md |
| Report script use, and the untrusted-log statement, in `run-test` and `integrated-test` | spec-skills-internal.md |
| KL-54 beside the grant rules | spec-skills.md |

The values each dispatch prompt carries for the script are in spec-run-context.md, Consumer changes.

## Business rules

Not applicable: the requirement tables above hold every rule.

## Data transformations

Not applicable: Requirements 9, 10, 12, and 17 state each one.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Report and log | Files in the run folder | Masked, and kept until run end (spec-run-context.md, Requirement 14) |
| Printed report | Standard output | The same text as the saved report |
| Printed part | Standard output of `part` | The text `/do` pastes for one receiver, at most 20,000 characters after the status line |
| `gate-evidence` record | Audit log event | Same fields as for a plain test command |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| The status line reads `reason=blocked-path` or `saved=blocked-path`, whatever the exit status | `/do` fails the step | `policy-rejection` |
| `refused` for another reason | The agent corrects the call, or reports the suite as not run | No evidence record |
| `not-started` | The agent reports the suite as not run | No evidence record |
| `no-exit` | The agent counts the run as a failed check | No evidence record |
| A permission rule denies the script run, or nobody answers the prompt | The agent reports the suite as not run and does not fall back to the plain command (proposed) | No report, log, or evidence record |
| The Bash timeout or a kill ends the report script | No file and no status line (proposed) | Read as no report; no evidence record |
| The symlink guard blocks the write of `input.json` for a `part` call | `/do` fails the step (Requirement 17) | `policy-rejection` |
| The `part` mode gives no whole part, or that write fails for another cause | `/do` says that no report part is available and does not read the report (Requirement 17) | The dispatch goes on; no step fails |
| `input.json` cannot be removed after a `part` call | `/do` tells the user (proposed) | The file holds paths only, and goes with the run folder |

## Events emitted

Not applicable: no new event.

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| `PostToolUse`, `PostToolUseFailure` of `Bash` | Claude Code | Command, output, exit status | Requirement 11 |

## Sub-feature breakdown

Not applicable: one script.

## Performance considerations

Not applicable: no requirement sets a time target.

## Known limitations

KL-54 restates the requirements document.
KL-49, KL-50, and SKL-46 in spec-run-context.md cover the report and the log too.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-54 | prompt-unanswered | plugins/assist-plugin/skills | No skill or agent holds a grant for the report script, so a run with no one to answer a permission prompt, whose rules do not already allow the command, gets no report, log, or coverage record | `decisions/20270101-31-the-report-script-gets-no-permission-grant.md` |
| SKL-47 | report-count-spoofed | plugins/assist-plugin/scripts/test-report.js | A test that prints a runner-like summary line can change the counts | Exit code and coverage decide gates, not counts; at sign-off |
| SKL-48 | windows-shim-not-started | plugins/assist-plugin/scripts/test-report.js | On Windows, a runner installed as a `.cmd` shim, such as `npm`, may not start without a shell and ends `not-started` | A shell is excluded by FR-423; at sign-off |
| SKL-51 | CWE-200 | plugins/assist-plugin/skills/do | A word of a source path in a test name that holds no dot directly followed by a letter, such as `src/pay`, or `src/my` in `src/my file.js`, reaches `developer-tester` | Replacing every word with a slash would remove the names of `go test` subtests; at sign-off |

## Traceability

The requirements scenarios named in Source are the acceptance tests of each row.

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-423 | Requirement 9; Commands; Error handling | Report script tests; frontmatter read: no grant names the report script |
| FR-424 | Requirements 9 and 11 | Exit status and evidence record tests, one with a substitution |
| FR-425 | Requirement 10 | One fixture per runner, one in pytest quiet mode, one with repeated summaries, and one unrecognized |
| FR-426 | Requirements 12 and 17 | `part` tests for each receiver, over and under the cap, with a project under a folder named `tests`; `/do` prompt contract test for a missing part |
| FR-427 | Requirement 12 | `qa` report contract tests |
| FR-428 | Preconditions; Requirement 17; Error handling | Name and symlink tests of the report script, in both forms |
| NFR-057 | Requirement 9 | Planted-secret tests on log, report, and printed output, colored output included |
| NFR-058 | Requirement 12; spec-skills-internal.md | Planted instruction in a saved log with 0 actions |
