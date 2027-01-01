# spec-current-state-checks

## Metadata

| Field | Value |
|---|---|
| **Feature** | Lost-content check and leftover-marker check |
| **Parent feature** | spec-current-state.md |
| **Sub-features** | None |
| **Requirement refs** | FR-408, FR-411, NFR-055, NFR-056, KL-43, KL-44; UR-082 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

Two advisory scripts list what a merge may have lost and which change markers are left over.
The terms, the shared names (with the path base), and the merge rules they rely on are in [spec-current-state.md](spec-current-state.md).

## Triggered by

The Requirements below and [spec-current-state.md](spec-current-state.md), Requirement: Merge before the change, as its own dispatch, state when `/do` runs the scripts.
The feature's triggers are in that spec's Triggered by table.

## Required data

The earlier version and the design reference section are defined in [spec-current-state.md](spec-current-state.md), Required data.

## Behavior

### Requirement: Loss check script

`node scripts/check-merge-loss.js --before <file> --after <file> [--before-design <file> --spec <file name>] [--history <file>]` SHALL list each identifier of the earlier version that the merged version may have lost, and SHALL block nothing.

**Requirement refs:** FR-408, NFR-055, NFR-056, KL-44

- It gathers requirements, scenarios, Known limitations rows, and `RULE-` rows from the body and every Change Log entry of the `--before` file, plus the ids of its Requirement refs fields. `Requirement 1` and `Requirement 1a` are two identifiers.
- An id range in a Requirement refs field (`FR-399 to FR-410`) is expanded by `expandIds` of `scripts/lib/requirements-markdown.js`: a range of more than 1,000 ids keeps only its two ends, and at most 10,000 ids are read from one field.
- Fenced blocks are skipped, by the fence rules below.
- With `--before-design` it adds only the sections whose `## ` heading names the spec; `--spec` gives that name, because an earlier version has another file name. Only the last part of a path given to `--spec` counts.
- One run reads at most 200,000 identifier occurrences and 20,000,000 identifier characters, over the `--before`, `--before-design`, and `--after` files together. Only the parts of an identifier count as characters: for a scenario, its requirement identifier and its name, not the ` :: ` between them.
- An identifier may occur in several blocks (the body and each entry). The merged version needs as many occurrences as the largest single block has; fewer is a possible loss. A summary-table row does not count as an occurrence when the same block defines that requirement by a heading.
- With `--history`, an identifier that is absent and named by a `### <identifier> (removed YYYY-MM-DD)` heading under `## Removed text`, or whose requirement is, is `to-history`, not `missing`.

| Output line (stdout) | Meaning |
|---|---|
| `missing <kind> <file>:<line> <identifier>` | Absent from the merged version; `<kind>` is `requirement`, `scenario`, `limitation`, `rule`, or `ref`, and the location is in the earlier version |
| `to-history <kind> <file>:<line> <identifier>` | Absent, and its text is in the history file |
| `title-differs requirement <file>:<line> <identifier>` | One number has different titles in the earlier version |
| `checked <n> identifiers: <m> missing, <h> to-history, <t> title-differs` | Last line of every run |

Exit 0 means it ran, with or without lines; exit 2 means it did not, with the reason on stderr and nothing on stdout; no other code is used.
The causes of exit 2 are:

- Bad arguments: an unknown or repeated flag, a flag with no value, no `--before` or no `--after`, `--before-design` or `--spec` without the other, or a `--spec` that names no file.
- An argument file that is missing, unreadable, not a regular file, or over 5,242,880 bytes.
- A `--before-design` file with no `## ` heading that names the spec.
- More identifier occurrences or identifier characters than one run reads.
- An internal error.

The fence rules hold in both scripts and in `scripts/lib/requirements-markdown.js`:

- A block opens at a line that starts with three or more backticks or tildes, indented or after a list marker. A backtick run with another backtick later on its line is inline code and opens nothing.
- It ends only at a fence of the same character, at least as long, with only spaces after it, and indented at most 3 columns deeper than the opening fence, whose list marker counts as indentation.

Only the main-session `/do` runs the loss check.
At sign-off `/do` lists every `missing` and `to-history` line with its reason.
While the latest run lists a `missing` line, whatever its reason, or did not run, `/do` puts no Recommended mark on "Approve documents".

#### Scenario: Scenario left out

- **GIVEN** an earlier version with a scenario that the merged version and the history file lack
- **WHEN** the check runs
- **THEN** it SHALL print one `missing scenario` line with the requirement and the scenario name, and exit 0

#### Scenario: Same scenario name under two requirements

- **GIVEN** two requirements that each hold a scenario of the same name, and a merged version that keeps one of them
- **WHEN** the check runs
- **THEN** it SHALL report the other as missing

#### Scenario: Lettered requirement number

- **GIVEN** an earlier version with `Requirement 1` and `Requirement 1a`, and a merged version and history file without `Requirement 1a`
- **WHEN** the check runs
- **THEN** it SHALL print one `missing requirement` line for `Requirement 1a`

#### Scenario: Unreadable input

- **GIVEN** a `--before` path that does not exist
- **WHEN** the check runs
- **THEN** it SHALL exit 2, and `/do` SHALL show "loss check not run" with the reason at sign-off, with no Recommended mark on approval

#### Scenario: Missing item at sign-off

- **GIVEN** a loss check whose latest run lists one `missing` line, for which the editor gave a reason
- **WHEN** `/do` asks "Approve documents"
- **THEN** it SHALL list the line with its reason, and the option SHALL carry no Recommended mark

#### Scenario: Design reference without the spec

- **GIVEN** a `--before-design` file in which no `## ` heading names the `--spec` file
- **WHEN** the check runs
- **THEN** it SHALL exit 2 with the reason on stderr

#### Scenario: Exactly at the character cap

- **GIVEN** files whose identifier parts total 20,000,000 characters, and more with each ` :: ` counted
- **WHEN** the check runs
- **THEN** it SHALL exit 0, and with one more character in a name it SHALL exit 2

#### Scenario: Shorter or deeper fence inside a block

- **GIVEN** a block opened by four backticks that holds a line of three backticks, a line of four backticks indented 4 columns, and then a scenario heading, before its closing fence
- **WHEN** the check runs
- **THEN** it SHALL gather no identifier from that heading

### Requirement: Marker check script

`node scripts/check-change-markers.js [--root <dir>] [<file>...]` SHALL list leftover change markers in current documents, as an advisory result that blocks nothing.

**Requirement refs:** FR-411, NFR-056, KL-43

- `--root` defaults to the nearest git root above the working directory; with neither, the script exits 2.
- It checks the named files, or with none every `.md` and `.mmd` file and every code file (the extension set of `hooks/lib/code-rules.js`) under the root.
- It always leaves out records (`decisions/`, `DECISIONS.md`, any `CHANGELOG.md`, any `revision-history/`, `docs/task-plans/done/`, `docs/records/`), root-level `task-plan-*.md`, `*.review.md`, names that start with a dot, `node_modules/`, symlinks, and paths the root `.gitignore` names without a wildcard or `!`.

| Marker | Matches |
|---|---|
| `change-log-heading` | A heading that starts with "Change Log", or that names a spec file and "Change Log" |
| `delta-heading` | A heading that starts with ADDED, MODIFIED, or REMOVED and "Requirements" |
| `was-now` | A line that starts with `**Was:**` or `**Now:**` |
| `superseded` | "superseded by", "this entry supersedes", "at the next fold", or "Folded into the main body", any case |
| `previously` | The word "previously", any case |
| `removed-note` | "(removed YYYY-MM-DD)" with a real date |
| `change-log-citation` | "Change Log", "Change Logs", "Change Log entry", or "Change Log entries", then an optional "of" or "dated", then a real date, outside a heading |

A citation may wrap onto the next line at any space in it, the one between "Change" and "Log" included, or right before its date.
It is one match, at its first line; the indentation and one comment or quote mark that open the next line are ignored, and a Markdown heading there does not complete it.
In a Markdown file, fenced blocks are skipped, by the fence rules of Requirement: Loss check script.
It prints `<marker> <file>:<line>` per match, sorted by file and line, and `checked <n> files: <m> markers` last.
It prints `skipped <file>: <reason>` for a file it cannot read or that is over 5,242,880 bytes, and for a named file that an exclusion covers or that is, or lies under, a symlink.
Exit 0 means it ran; exit 2 means it did not, with the reason on stderr and nothing on stdout; no other code is used.
The causes of exit 2 are:

- No root: no `--root` and no git root, or a `--root` that is not an existing directory.
- Bad arguments: an unknown flag, or `--root` repeated or with no value.
- A named file outside the root.
- More than 10,000 files to check, or more than 200,000 markers.
- An internal error.

`/do` runs it on the changed files before each document sign-off, and shows the lines or the reason it did not run.

#### Scenario: Spec and record with the same heading

- **GIVEN** a current spec and a file in `docs/records/` that each hold a `## Change Log` heading
- **WHEN** the check runs
- **THEN** it SHALL print the spec's file and line and nothing for the record

#### Scenario: Nothing to report

- **GIVEN** a project with no marker
- **WHEN** the check runs
- **THEN** it SHALL print only the `checked` line, with 0 markers, and exit 0

#### Scenario: Citation wrapped between "Change" and "Log"

- **GIVEN** a code comment line that ends with "Change" and a next comment line that starts with "Log" and a real date
- **WHEN** the check runs
- **THEN** it SHALL print one `change-log-citation` line, at the first of the two lines

#### Scenario: Over the marker cap

- **GIVEN** a file with 200,001 markers
- **WHEN** the check runs
- **THEN** it SHALL exit 2 with the reason on stderr, and with 200,000 markers it SHALL print them all and exit 0

### Requirement: Both scripts treat content as data

Both scripts SHALL run no command, open no path that file content names, and write no file.

**Requirement refs:** NFR-056

- The loss check opens only its argument files; the marker check opens only files under the root and the root `.gitignore`.
- In printed output only, each part of an identifier (the requirement identifier, the scenario name) is cut to 60 characters; matching uses the uncut text. Printed paths are whole, and control characters in a path or identifier are printed as `?`.

#### Scenario: Hostile fixture

- **GIVEN** a spec within the caps of both scripts whose headings and rows hold shell syntax, paths such as `../../etc/passwd`, terminal escapes, and lines of 1,000,000 characters
- **WHEN** either script runs on it
- **THEN** it SHALL run no command, open no such path, leave every project file unchanged, and end with exit 0

#### Scenario: Hostile fixture over a cap

- **GIVEN** a spec with a requirement name of 1,000,000 characters and 1,000 scenarios under it
- **WHEN** the loss check runs on it
- **THEN** it SHALL end with exit 2 and the reason on stderr, and leave every project file unchanged

## Algorithmic steps

The path of a document change, which shows where `/do` runs the loss check:

![Path of a document change from request to finished plan](spec-current-state-flow.png)

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Check lines | Text on stdout | Loss lines go to editor, reviewer, and user; marker lines to the user |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| The loss check exits 2 | `/do` corrects the arguments and runs it once more; if it fails again the gate goes on | The sign-off says it did not run, with the reason, and approval carries no Recommended mark |

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| Node.js, built-in modules only | Runtime | yes | Both scripts |
| `hooks/lib/code-rules.js` | Runtime | yes | Extension set for the marker check |
| `scripts/lib/requirements-markdown.js` | Runtime | yes | Shared Markdown parsing and range expansion; gains the Removed text headings of a history file |

## Known limitations

The KL rows restate the requirements document.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-43 | stale-meaning | plugins/assist-plugin/scripts | The marker check finds markers, not stale meaning, and it reports a current sentence that uses a marker word, this spec's own marker table included | Meaning is left to reviewers; the check is advisory |
| KL-44 | same-name-content-loss | plugins/assist-plugin/scripts | The loss check passes a merge that keeps an identifier and changes its text, or loses an item with no identifier | The reviewer compares with the earlier version |
| SKL-43 | ignored-file-checked | plugins/assist-plugin/scripts | The marker check applies only plain names and paths of the root `.gitignore`, so a file ignored by a wildcard or by another ignore file may be reported | Running git would add a command; the extra line is advisory |

## Traceability

The NFR-055 row, which names the loss check, is in [spec-current-state.md](spec-current-state.md), Traceability.

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-408 | Requirement: Loss check script; [spec-current-state.md](spec-current-state.md), Requirements: Merge before the change, as its own dispatch; Keep the earlier version until sign-off | `tests/scripts/check-merge-loss.test.js`; missing-item scenario: skill contract tests |
| FR-411 | Requirement: Marker check script | `tests/scripts/check-change-markers.test.js` |
| NFR-056 | Requirement: Both scripts treat content as data | Hostile-fixture tests |
| KL-43, KL-44 | Known limitations | Document sign-off |
