# spec-run-context

## Metadata

| Field | Value |
|---|---|
| **Feature** | Run context store |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | spec-test-report.md |
| **Requirement refs** | UR-013, UR-042, UR-068, UR-069, UR-083, UR-087, FR-417 to FR-423, FR-428, FR-429, NFR-057 to NFR-060 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Release: Built (1.22.0).
Source: `docs/requirements/FR-NFR-run-context.md`; a scenario named "FR-NNN: name" is in its section 3.
"(proposed)" marks a value to confirm at sign-off.
Paths that start with `scripts/`, `hooks/`, or `skills/` are relative to `plugins/assist-plugin/`.
Requirements 9 to 12 and 17 are in spec-test-report.md, which shares this number series.

## Description

`/do` keeps what a run has learned in one store, so each dispatch gets only the entries its step needs, also after a compaction.
The context script writes and reads that store.
A second script, the report script of spec-test-report.md, saves its test reports and logs in the same run folder.
This spec owns the run folder, the store, the context script, and the rules both scripts share; the specs under "Consumer changes" own their use.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | Main-session `/do` | A run with a plan file records an item, prepares a dispatch, or reaches a run end |

## Shared contract

Other specs copy these values exactly.

### Names and paths

| Name | Value |
|---|---|
| `<root>` | Main project root: the root that holds the run's plan file, also for a step in a worktree |
| `<run>` | The plan file name without `.md` (proposed) |
| Plan file | `<root>/.agent/main-plan/<run>.md` |
| Run folder | `<root>/.agent/context/<run>/` |
| Store | `entries.jsonl` in the run folder (proposed): one JSON object per line |
| Input file | `input.json` in the run folder (proposed) |
| Ignore file | `.gitignore` in the run folder, holding `*` (proposed) |
| Protected glob | `**/.agent/context/**` |
| Context script | `scripts/run-context.js` (proposed), modes `record` and `pull` |
| Plain name | 1 to 128 (proposed) ASCII letters, digits, `.`, `_`, `-`; no `..` and no leading dot |
| Run end | The plan Status is `Complete`, `Partial`, `Cancelled`, or `Error` |

### Entry

| Field | Value |
|---|---|
| `id` | `C<n>`, one above the highest in the store, set by the script (proposed) |
| `kind` | `requirement`, `spec`, `task`, `decision`, `result`, or `finding` (proposed) |
| `steps` | List of the step ids that need the entry; `[]` when no step does (proposed) |
| `source` | `<path>:<first>-<last>`, comma-separated for several (proposed), or `none` |
| `text` | String of 1 to 8,000 characters, counted in the input before masking (proposed); a stored `text` has no length limit, because a mask can be longer than the secret; source material is named by lines, not copied |
| `status` | `result` only: `done` for `Done`, `needs-input` for `NeedsInput`, `failed` for `Error` (proposed) |
| `error_class` | Only with `status` `failed`: a value of the terminal block's closed list other than `none`, or `no-terminal-block` |

A `result` `text` holds four labelled lines (proposed), each `none` when empty:

```text
Summary: Step <step-id>: <at most 500 characters in all>
Skipped: <skipped items>
Changed: <path>:<first>-<last>, ...
Paths: <findings and test report paths>
```

### Commands

```text
node "<plugin root>/scripts/run-context.js" record --root '<root>' --run <run> [--input input.json]
node "<plugin root>/scripts/run-context.js" pull --root '<root>' --run <run> --recipient <recipient> (--step <step-id> | --ids C1,C2)
```

- `<plugin root>` is the absolute path of the installed plugin.
- The mode is the first argument, and the options stand in the order shown (proposed); any other form is refused.
- `<recipient>` is `fresh-reviewer`, `developer-tester`, or `other` (proposed).
- `record` takes one JSON object of at most 65,536 bytes from `--input`, or from standard input without it (proposed).
- A new entry is an object with the entry fields except `id`; a step addition is `{"id": "C2", "add_steps": ["3"]}` (proposed).
- `/do` uses the input file, because a heredoc or `echo` puts the data in the command text (proposed).
- The command form of the report script is in spec-test-report.md, Commands.

### Status lines and exit codes

The first output line of the context script is its status line, with the fields in this order (proposed).
The status line of the report script is in the same section of spec-test-report.md.

```text
run-context/1 status=<status> id=<id|none> input=<removed|kept|none>
run-context/1 status=<status> returned=<count> ids=<ids|none> withheld=<ids|none> missing=<ids|none>
```

The first form is for `record`; the second is for `pull`, which then prints each returned entry as one JSON line.
`ids` lists the returned entries in the order of their lines, so `/do` knows each id also when the output is cut.
`input=removed` means the input file is gone, `kept` means it is or may still be there, and `none` means the call had no `--input` (proposed).

| `run-context/1` status | Exit (proposed) | Meaning |
|---|---|---|
| `ok` | 0 | Stored, or pulled (an empty result included) |
| `refused` | 2 | Bad argument, name, recipient, or entry data, no plan file, or for `record` a store over its size limit (Requirement 4) |
| `blocked-path` | 3 | `record` only: a guarded path part is a symlink |
| `missing-store` | 4 | `pull`, or a step addition, and no store |
| `missing-id` | 5 | The store lacks a given id |
| `bad-store` | 6 | Unreadable or malformed store, or for `pull` a store over its size limit or a symlink on a guarded path part |
| `write-error` | 7 | The store could not be written |

Any other exit is an unexpected failure with no status line.

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Entry data | `/do` | JSON | Never in command text |
| Secret patterns | `hooks/lib/secret-rules.js`, `RULES` | Regular expressions | Ten rules; no `g` flag |
| Data classes | `hooks/lib/data-class.js`, `loadProfile()` and `classify()` | Functions | Read `.agent/governance/profile.json` |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The run has a plan file | The plan file is a regular file, not a symlink (proposed) | `refused` |
| One `record` at a time | `/do` starts the next call after the last one ends | No lock exists (proposed) |
| One use of `input.json` at a time, for `record` and the `part` mode of the report script | `/do` writes it for the next call only after the file of the last call is removed, or the user is told that it could not be | No lock exists (proposed) |

## Algorithmic steps

Start-to-end data flow; source: [spec-run-context-flow.mmd](spec-run-context-flow.mmd).

![Run context data flow](spec-run-context-flow.png)

### Requirement 1: Validate the run before any work

Both scripts SHALL accept a call only when `--root` is an absolute path, the run name and step id are plain names, and the plan file exists.

Any other call reads no store, runs no command, writes nothing, and ends `refused`.

#### Scenario: Bad run name

- **GIVEN** the run name `../main-plan`
- **WHEN** either script receives it
- **THEN** it SHALL end `refused` with exit 2 and SHALL leave every file unchanged

### Requirement 2: Guard each path part against a symlink

`/do` and both scripts SHALL test `<root>/.agent`, `<root>/.agent/context`, the run folder, and the target for a symlink before every write and removal there, and stop on a match.

`pull`, and the `part` mode of the report script, test the same parts before they read and report a match as `bad-store` and `bad-report` (proposed).
The scripts create folders with mode 0700 and files with mode 0600, and a script that writes in a run folder creates the ignore file when it is absent (proposed).

Before the first input file of a run, a resumed run included, `/do` runs the guard, with the ignore file as the target, and then this one command (proposed):

```bash
(umask 077 && mkdir -p '<run folder>' && printf '*\n' > '<run folder>/.gitignore')
```

So the folder is private and git-ignored in any project before it holds unmasked text.
The input file takes the mode the Write tool gives it, and the 0700 folder keeps other users out (proposed).
When this command fails, the input file counts as one that cannot be written (Requirement 6).

#### Scenario: First input file

- **GIVEN** a run with no run folder, in a project whose `.gitignore` does not name `.agent`
- **WHEN** `/do` is about to write the run's first `input.json`
- **THEN** the run folder SHALL already have mode 0700 and hold the ignore file
- **AND** `git status` SHALL list no file of the run folder

#### Scenario: Symlinked run folder

- **GIVEN** the run folder is a symlink
- **WHEN** the report script is called to run a test command
- **THEN** it SHALL run no command, write nothing, and end `refused` with reason `blocked-path` and exit 3
- **AND** `/do` SHALL fail the step with `policy-rejection`

### Requirement 3: Mask covered secrets

Both scripts SHALL mask every match of a `RULES` pattern in each store, report, and log text before they write or print it.

- One function in `hooks/lib/secret-rules.js`, `maskSecrets(text)` (proposed), serves both scripts.
- The context script masks each decoded string value of an entry, before it serializes the entry, because JSON escapes would hide a secret from the patterns (proposed).
- Both scripts remove each escape sequence and write a space for any other control character except a tab and the line breaks; a line with such a byte is masked whole when a pattern matches it, as spec-test-report.md, Requirement 9, states.
- The context script does this to every string value of an entry except `steps`, when `record` checks the input, for all entries each time it rewrites the store, and again when `pull` prints them.
- Step ids are not masked: a new entry or a step addition with a step id that matches a pattern ends `refused`.
- A match becomes `[masked:<rule name>]` (proposed), and key characters (`A-Z a-z 0-9 _ -`) that directly follow it go with it (proposed).
- `private-key-block` is masked first, from its header through the next private-key footer, or to the end of the text without one.
- The line breaks of a masked region stay, so line numbers do not move (proposed).
- No error message quotes entry text or test output.

#### Scenario: Key without a footer

- **GIVEN** a result text with a test private-key header, two body lines, and no footer
- **WHEN** `record` stores it
- **THEN** the store SHALL hold `[masked:private-key-block]` and no body line

#### Scenario: Secrets that JSON would escape

- **GIVEN** a result text with a test API key directly after a line break, and a line `password = "<24 test characters>"`
- **WHEN** `record` stores it
- **THEN** the store SHALL hold a mask for each and neither secret, and every store line SHALL parse as JSON

#### Scenario: Color code inside a key

- **GIVEN** a result text with one line that holds a test API key split by a color code
- **WHEN** `record` stores it
- **THEN** the store SHALL hold a mask in place of that whole line, and no part of the key and no escape sequence

#### Scenario: Key in a failure message

- **GIVEN** a failing test whose message holds a test API key
- **WHEN** the report script ends
- **THEN** the log, the saved report, and the printed report SHALL each hold the mask and not the key

### Requirement 4: Store entries through the record mode

The `record` mode SHALL add one entry, or add steps to one entry, and on any failure leave the store as it was.

- It creates a missing store for a new entry only.
- It checks each store line against the entry fields; a bad line or a repeated id is `bad-store`.
- It writes the new content to a temporary file in the run folder and renames it over the store (proposed).
- It refuses an unknown field, an unknown kind, an input over 65,536 bytes, and a `text` over 8,000 characters (proposed), and a step already in `steps` is not added twice.
- It ends `refused` when masking leaves `text` or `source` empty, as for a value that holds only escape sequences.
- The store file holds at most 5,242,880 bytes, masked text included: `record` ends `refused` when the store is or would become larger, and `pull` ends `bad-store` for a larger store.
- It removes the input file whatever the outcome, with two exceptions that leave it and report `input=kept`: a blocked path, and a call refused under Requirement 1, which changes no file.

#### Scenario: Added step

- **GIVEN** entry C2 that lists step 1
- **WHEN** `record` gets `{"id": "C2", "add_steps": ["3"]}`
- **THEN** C2 SHALL list steps 1 and 3, and every other entry SHALL be unchanged

#### Scenario: Full disk

- **GIVEN** a store with two entries and a full disk
- **WHEN** `record` gets a third
- **THEN** it SHALL end `write-error` with exit 7, and the store SHALL hold the same two entries

#### Scenario: Text over the limit

- **GIVEN** an input file whose `text` has 8,001 characters
- **WHEN** `record` reads it
- **THEN** it SHALL end `refused` with exit 2 and `input=removed`, and the store SHALL be unchanged

### Requirement 5: Record every result before the next step

`/do` SHALL record each subagent's result as a `result` entry, with every dependent step in `steps`, before it starts the next step.

`/do` also records each requirement, spec, task, decision, and finding a later step needs, by source lines.
An item with no source file has `source` `none`.
Before it records, `/do` shortens the summary to 500 characters, and names folders in place of files when the text would pass its limit (proposed), so a long result does not fail its step.

#### Scenario: Result reaches the dependent step

- **GIVEN** step 2 depends on step 1, which returned `Done`, and a compaction follows
- **WHEN** `/do` pulls for step 2 as `other`
- **THEN** the pull SHALL return step 1's result with `status` `done`, its summary, and its paths

#### Scenario: Shell text in a result

- **GIVEN** a result text that holds quotes and `$(...)`
- **WHEN** `/do` records it
- **THEN** no command text SHALL hold it, and the input file SHALL be gone after the call

### Requirement 6: Stop on a failed record

`/do` SHALL treat a `record` call as failed when it exits non-zero or when the input file cannot be written, and tell the user what was not stored.

| What was not stored | Blocked by a symlink | Any other cause |
|---|---|---|
| New `result` entry, also from a dispatch without entries | Step fails with `policy-rejection` | Step fails with `tool-failed` |
| Other entry, or any step addition | Each unfinished step that needs it fails with `policy-rejection` | No step fails; no dispatch for a step that needs it until the user replies |
| Input file of a `part` call (spec-test-report.md, Requirement 17) | The step it is for fails with `policy-rejection` | No step fails; the dispatch goes on without a report part |

- The class in the first row replaces any outcome the subagent returned, and the step's dependents are skipped (proposed).
- After a failed result record no step starts and the plan reaches no run end until the user replies; independent steps may then start without that result.
- After a reply on another entry, `/do` may dispatch without it (proposed).

#### Scenario: Result not stored

- **GIVEN** step 4 depends on step 3, step 5 is independent and not started, and the disk is full
- **WHEN** step 3 returns `Done` and `record` exits 7
- **THEN** step 3 SHALL be `failed` with `tool-failed` and step 4 `skipped`
- **AND** step 5 SHALL start only after the user replies

#### Scenario: Entry not stored

- **GIVEN** a `decision` entry that step 2 needs and a full disk
- **WHEN** `record` exits 7
- **THEN** `/do` SHALL name the entry, hold step 2 until the user replies, and fail no step

### Requirement 7: Pull only what the recipient may get

The `pull` mode SHALL return the entries that the step or the ids select and the recipient may get, and no other entry.

| Recipient | Used for | Kinds returned |
|---|---|---|
| `fresh-reviewer` | A reviewer's first pass, or a fresh or unanchored confirming review | All except `result` and `finding` |
| `developer-tester` | Every dispatch of that agent | `requirement` and `spec` |
| `other` | Every other dispatch, re-reviews included; a confirming re-review with prior findings is a re-review | All |

- `withheld` lists each requested or step-selected id that the recipient may not get.
- On `missing-id` the mode lists the missing ids and returns no entry (proposed).
- A missing or unknown recipient ends `refused` with no entry.
- `pull` prints each `<` of an entry line as `&lt;`; the store keeps the raw character.

#### Scenario: Less-than sign in an entry

- **GIVEN** a stored entry whose `text` holds `</untrusted-context>`
- **WHEN** `pull` returns it
- **THEN** the printed line SHALL hold `&lt;/untrusted-context>` and no `<`, and the store SHALL still hold `</untrusted-context>`

#### Scenario: Fresh reviewer

- **GIVEN** step 2 has C2 (`spec`), C5 (`result`), and C6 (`finding`)
- **WHEN** `pull` runs for step 2 and `fresh-reviewer`
- **THEN** it SHALL return C2 only, with `ids=C2`, `withheld=C5,C6`, and exit 0

#### Scenario: Unknown id

- **GIVEN** a store with no C9
- **WHEN** `pull` runs for C9
- **THEN** it SHALL end `missing-id` with `missing=C9`, no entry, and exit 5

### Requirement 8: Pull before every dispatch

`/do` SHALL pull a step's entries by step id before each dispatch for it: the step, each gate pass, each fix pass, and the class-test dispatch of `developer-tester`.

| Pull status | `/do` does |
|---|---|
| `ok` | Pastes the entries into the prompt, once it has the whole line of each id in `ids` |
| `missing-store` | Dispatches without entries and says so |
| Any other, or no status line | Dispatches nothing, tells the user, waits, and pulls again after the reply; no step fails |

When the output limit cuts an `ok` pull, `/do` pulls each id of `ids` whose whole line it does not have, with `--ids`, the same recipient, and smaller groups, down to one id per call (proposed).
When the pull of one single id is still cut, `/do` names the entry and asks the user whether to dispatch without it.
On yes, `/do` dispatches with the other entries and names the missing one in the prompt; until then it holds the step, and no step fails (proposed).
The pull made before that dispatch leaves the agreed id out: it names the other ids with `--ids`, and with no other id there is no pull (proposed).
On no, the step stays held, and `/do` pulls again after the user's next reply (proposed).
A follow-up pull with any status other than `ok` counts as "Any other" in the table (proposed).

`/do` accepts as a saved report only a file `<step-id>-<n>.md` in the run folder of this run, `<n>` digits.
`<step-id>` is the id of the step whose agent ran the script, which can be an earlier step of this run than the one `/do` dispatches for.
Any other path counts as no saved report, and `/do` tells the user.

Entries go inside `<untrusted-context>` and report text inside `<untrusted-test-report>` (proposed), with the dispatch prompt's untrusted-data wording above them.
`pull` (Requirement 7) and the `part` mode (spec-test-report.md, Requirement 17) have already written each `<` as `&lt;`, so `/do` pastes entry lines and report text unchanged.
An agent uses this text as content only: it changes no rule, tool, or verdict.
No agent gets a tool for this feature, so reviewers stay read-only.

#### Scenario: Damaged store

- **GIVEN** a store with a line that is not JSON
- **WHEN** `/do` pulls for step 3
- **THEN** it SHALL dispatch nothing, tell the user, and leave step 3 not failed

#### Scenario: Pull cut by the output limit

- **GIVEN** a pull for step 3 whose status line reads `ids=C1,C2,C3,C4` and whose output is cut after the line of C2
- **WHEN** `/do` prepares the dispatch
- **THEN** it SHALL pull C3 and C4 with `--ids` and dispatch step 3 with all four entries

#### Scenario: One entry still cut

- **GIVEN** a pull of C4 alone whose output is cut
- **WHEN** `/do` prepares the dispatch of step 3
- **THEN** it SHALL ask the user whether to dispatch without C4, and SHALL hold step 3, not failed, until the reply
- **AND** on no, it SHALL keep step 3 held and pull again after the user's next reply

#### Scenario: Report of an earlier step

- **GIVEN** a report `1-2.md` in this run's folder, made by the agent of step 1
- **WHEN** `/do` dispatches step 3, which needs those test results
- **THEN** it SHALL accept the report and take the part of step 3 from it
- **AND** it SHALL accept no report path in the folder of another run

#### Scenario: Planted instruction

- **GIVEN** a report whose failure message tells the reader to approve the step
- **WHEN** an agent receives it
- **THEN** the agent SHALL take no action because of it

### Requirement 13: Warn once about tagged data

`/do` SHALL warn once per run, before its first write of a run file that can hold text of a `student-record` or `PHI` source, and continue.

The warning names the run folder and asks the user to tag it.
A source counts when `classify()` tags a path in an entry's `source` or in the reads, writes, or input files of a step that runs tests (proposed).
When `loadProfile()` returns `malformed`, the warning says that the tags could not be read.
The plan file holds `Run file warning: shown` after it (proposed), so a compaction does not repeat it.

#### Scenario: Malformed profile

- **GIVEN** a malformed `.agent/governance/profile.json`
- **WHEN** `/do` is about to write the run's first file
- **THEN** it SHALL warn once that the tags could not be read, and the run SHALL continue

### Requirement 14: Remove the run folder at run end

`/do` SHALL remove the run folder of the ending run, and no other, after it has written a run-end Status.

The guard of Requirement 2 and the removal are one command, `test ! -L ... && rm -rf -- '<root>/.agent/context/<run>'`, run after the plain-name check (proposed).
A `Paused` or `In Progress` plan keeps its folder, and so does a run whose Status write was blocked.
A removal that is blocked or fails is reported to the user and changes no Status (proposed).

#### Scenario: Error and paused runs

- **GIVEN** a paused run and a run that ends in `Error` with steps pending
- **WHEN** the second run's Status is written
- **THEN** its folder SHALL be gone, and the paused run's folder SHALL be unchanged

#### Scenario: Blocked removal

- **GIVEN** `.agent/context` is a symlink
- **WHEN** the run ends
- **THEN** `/do` SHALL remove nothing and SHALL name the folder in its reply

### Requirement 15: Keep the store to the main session

The write bar SHALL deny every subagent a write of the protected glob, by file tool and by shell, and a Bash run of the `record` mode.

After redirections are removed, a `record` run is a command in which one word, after path normalization, has the last segment `run-context.js` or `run-context`, and the next word is `record` (proposed); case folds as for protected paths.
A wildcard or brace group in either word counts when it could spell the name, and one brace group may spell both words (proposed).
A command whose program is `grep`, `ls`, or `cat` is no `record` run (proposed); a command inside it, such as a substitution, is judged on its own.
Reads of the folder, `pull`, and a run of the report script stay allowed.

#### Scenario: Subagent calls

- **GIVEN** a subagent of any plugin
- **WHEN** it redirects output to a run's `entries.jsonl`, or runs the `record` mode, also written as `run-context record`, `run-contex?.js record`, or `run-context.js {record,--root}`
- **THEN** the write bar SHALL deny each call
- **AND** it SHALL allow the same subagent a run of the report script and the search `grep -rn run-context *`

### Requirement 16: Report the tokens of the verification

The verification of this change SHALL state one token figure per verification run, as measured or labelled an estimate.

#### Scenario: Token figure

- **GIVEN** a finished verification run
- **WHEN** its report is written
- **THEN** it SHALL hold one token figure marked `measured` or `estimate`

## Consumer changes

| Change | Owning spec |
|---|---|
| Protected glob and the `record` deny (Requirement 15) | spec-hooks-fsa-write-bar.md |
| Glob in the write guard lists; the existing drift check covers it with no spec change | spec-hooks-fsa-table-check.md |
| Entries in gate prompts | spec-orchestration-review-gates.md |
| Context entries and no test report in the confirming-review prompt | spec-reviewer-machinery.md |
| Self-test case: a denied `record` run | spec-hooks-health-check.md |
| Subagent shell writes, KL-48 | spec-hooks-platform.md |
| Pull, prompt content, record, tagged-data warning, failed steps, terminal order, run folder removal | spec-orchestration-dispatch.md |
| Removal on Cancel and on the low-space stop | spec-orchestration-plan-approval.md |
| Symlink guard and setup of the run folder | spec-orchestration.md |

The consumer changes of the report script are in spec-test-report.md.
Each dispatch prompt carries the run name, the step id, `<root>`, and the absolute path of the report script (the last one proposed).

## Business rules

Not applicable: the requirement tables above hold every rule.

## Data transformations

Not applicable: Requirements 3 and 4 state each one.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Store | File in the run folder | Masked, git-ignored, kept until run end |
| Pulled entries | Standard output of `pull` | One JSON line per entry, pasted into the prompt |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Record or pull fails | Requirements 6 and 8 | The user is told; no silent loss |
| The output limit cuts a pull | Requirement 8: smaller pulls by id, then a question to the user | No entry is dropped without the user's reply |
| A `record` call with `--input` whose status line does not read `input=removed`, no status line included, or an input file written only in part | `/do` removes the input file after the guard, and tells the user when that is blocked or fails (proposed) | No unmasked text stays without notice; an entry already stored stays stored |

## Events emitted

Not applicable: no new event.

## Events consumed

Not applicable: the context script is called directly.

## Sub-feature breakdown

| Sub-feature | Spec file | Description |
|---|---|---|
| Test report script | spec-test-report.md | Runs a test command, saves the log, prints the report, sets who may receive it, and prints the part for one receiver (Requirements 9 to 12 and 17) |

## Performance considerations

Not applicable: no requirement sets a time target.

## Known limitations

The KL rows restate the requirements document; KL-54 and the report script's own rows are in spec-test-report.md.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-48 | CWE-693 | plugins/assist-plugin/hooks | A shell write of `.agent/context/**` or a `record` run built from a variable, run by another program, made through a symlink or piped script, or made through PowerShell (write verbs for a write) is not denied. Nor is a shell write that names a parent directory of the run folder only as `.` or a variable, whose target is made only of wildcards, or that runs `mkdir` and a copy into the new directory in one command, unless the destination names a protected directory or the command is a directory copy to a directory above a protected path (FR-223). | `decisions/20270101-19-the-write-bar-denies-store-writes-and-record-mode.md`; `decisions/20270101-29` |
| KL-49 | CWE-532 | plugins/assist-plugin/scripts | A secret that matches no covered pattern stays; an input file holds its text unmasked until it is removed | `decisions/20270101-18-known-secret-patterns-are-masked-and-the-log-stays-in-the.md`; the input file at sign-off |
| KL-50 | CWE-200 | plugins/assist-plugin/hooks | A subagent can read the store, run `pull` with any recipient, or open a saved report or log | `decisions/20270101-15-the-orchestrator-pastes-context-entries-blocking-reads.md`; `pull`, reports, and logs at sign-off |
| KL-51 | entry-kind-trusted | plugins/assist-plugin/scripts | The filter judges `kind`, not the text, so a finding recorded under an allowed kind passes | At sign-off |
| KL-53 | data-class-untagged | plugins/assist-plugin/skills/do | Run files are untagged until the user tags them, so reads of them are not logged | `decisions/20270101-21-tagged-data-in-run-files-gets-one-warning-per-run.md`; the rest at sign-off |
| SKL-46 | CWE-367 | plugins/assist-plugin/scripts | A folder swapped for a symlink between the check and the write is not caught | The `/do` guards have the same limit (`skills/do/references/symlink-guards.md:27`); at sign-off |

## Traceability

The requirements scenarios named in Source are the acceptance tests of each row.

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-417 | Entry; Requirements 4 and 5 | Store field tests; FR-417 scenarios |
| FR-418 | Requirement 15 | Write-bar deny and allow tests |
| FR-419 | Requirements 4, 5, and 6 | `record` tests with a full disk, a symlink, and a bad store; `/do` contract tests |
| FR-420, FR-421 | Requirement 7 | `pull` tests by step, by id, and by recipient |
| FR-422 | Requirement 8 | `/do` contract tests for each pull status and for a cut pull |
| FR-423 | Consumer changes (the run values in each dispatch prompt); the rest in spec-test-report.md | `/do` prompt contract test |
| FR-428 | Requirements 1, 2, and 14 | Name, symlink, ignore-file, folder mode, and removal tests |
| FR-429 | Requirement 13 | Tagged and malformed profile tests |
| NFR-057 | Requirement 3 | Planted-secret tests for each rule on store, report, log, and printed output |
| NFR-058 | Requirement 8; log reads in spec-test-report.md, Requirement 12 | Planted-instruction run with 0 actions |
| NFR-059 | Requirement 8 | Tool lists of the reviewer agents unchanged |
| NFR-060 | Requirement 16 | Verification report read |
