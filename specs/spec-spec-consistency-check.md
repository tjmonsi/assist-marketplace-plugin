# spec-spec-consistency-check

## Metadata

| Field | Value |
|---|---|
| **Feature** | Mechanical consistency for a spec or design document: the spec consistency check |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | None |
| **Requirement refs** | FR-396, NFR-053, KL-23; supports FR-397, NFR-054 |
| **Feature type** | General |
| **Status** | Draft |

Status values: Draft, Review, Approved, Implemented.

## Description

This feature gives the planning review-fix loop a mechanical check for a spec or design document, the way `scripts/check-requirements-consistency.js` already checks a requirements set (spec-requirements-consistency-check.md).
`scripts/check-spec-consistency.js` reads a spec or design document and prints one line per mismatch it finds; it is advisory, writes no file, and never blocks.
It answers the spec-gate misses recorded in `docs/records/rca-review-gate-spec-misses-20261231.md` (cause C6): the reviewers had no mechanical check for a spec, so a searchable slip such as a stale status mark, a closed question shown as open, a numeric limit off its registry, or an enumeration out of step across files surfaced one review round at a time.
Only the requirement-id-existence check runs on every spec; the other four checks run when the spec carries the marker they read and are skipped-and-reported when it does not (FR-396, KL-23); two of the four also need a JSON projection to compare against.
How `/do` runs the script at the planning gate and gives each reviewer the "spec checks" line is in spec-orchestration-review-gates.md (FR-397); this spec holds the script contract.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Manual process or tooling | `/do` orchestrator (main session) | At a planning gate on a spec or design document, before the first review pass and after every fix pass (FR-397) |

Only the main-session `/do` runs the script; no subagent and no scoped editor grant runs it (FR-397).

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Project root | `--root <dir>`, which `/do` passes; else the nearest git root above the document | Directory | The project whose requirements sets the script reads (FR-396) |
| Spec or design document | A path argument | Markdown | The document under review; read-only, hostile data (NFR-053); read only up to the per-file cap of 5 MiB (5,242,880 bytes) that applies to every input file (FR-396, NFR-053) |
| Requirements sets | Files found by name in `<root>/docs/requirements/` and directly in `<root>` | JSON projection, or Markdown for a set with no projection | Every requirements set of the checked document's project; the source of the valid requirement-id set and each requirement's status |
| Valid requirement-id set | Union of the id sets of every requirements set found | Set of ids | Used by the unconditional requirement-id-existence check; ids come from a set's JSON projection, or from the requirement headers of a Markdown-only set; a set whose chosen file cannot be read is skipped and reported, and does not make every id invalid; while a set is skipped, an id absent from the union is uncertain, not unknown (FR-396) |
| Check configuration | A file bundled beside the script under the plugin | Config | The id prefixes, the per-file cap, the two requirements-set caps (64 files, 20 MiB in total), and the marker vocabulary; it names no requirements set; resolved from the script's own plugin location (FR-396, mirroring FR-376) |

## Behavior

### Requirement: The spec check runs mechanical checks on a spec or design document

The spec consistency check SHALL run mechanical checks on a spec or design document, SHALL check on every run that every requirement id the document cites exists in the valid requirement-id set, SHALL take that set from the requirements sets of the checked document's project (Requirement: The spec check reads the checked project's requirements sets), and SHALL resolve its configuration from its own plugin location.
The valid requirement-id set is the union of the id sets of every requirements set found, read from the JSON projection or, for a Markdown-only set, from its requirement headers; a set the script cannot read is skipped and reported, not treated as making every id invalid (FR-396).
A set whose chosen file is unreadable (including one over the size cap or with unparseable JSON), or whose files define no id, is skipped and reported, and the run continues on the readable sets.
While a set is skipped, the script does not report as unknown an id that set could define: it lists each id absent from the readable sets as uncertain pending the skipped set, in the skip report that names the set, not as a mismatch line.

**Requirement refs:** FR-396, NFR-053 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); `docs/records/rca-review-gate-spec-misses-20261231.md` cause C6; the contract mirrors the requirements check (FR-376)

The requirement-id-existence check is unconditional: it runs whether or not the document carries any optional marker.
The script does not judge whether a status or a behavior is correct; a reviewer judges that (as for the requirements check, FR-375).
It reads only; it runs no content of its arguments or input files and writes no file (NFR-053).

#### Scenario: Unknown requirement id

- **GIVEN** a spec with no optional marker that cites a requirement id that no requirements set of its project defines
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the unknown id, SHALL report the four marker checks as skipped, and SHALL exit 0

#### Scenario: Id absent while a set is skipped

- **GIVEN** one requirements set that cannot be read, another that can, and a spec citing an id absent from the readable set
- **WHEN** the script runs
- **THEN** the script SHALL report the id as uncertain, name the skipped set, print no unknown-id mismatch line for it, and exit 0

#### Scenario: Configuration from the plugin location

- **GIVEN** the script run from any working directory
- **WHEN** it resolves its marker vocabulary, id prefixes, and caps
- **THEN** it SHALL read them from its own plugin location, not from the working directory or the checked project

### Requirement: The spec check reads the checked project's requirements sets

The spec consistency check SHALL read its requirements sets from the project root given by `--root`, or from the nearest git root above the document when `--root` is absent, and SHALL NOT read the plugin's own requirements in place of a missing set.

**Requirement refs:** FR-396, FR-397 | **Status:** PLANNED (1.20.1) | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); `decisions/20261231-10-spec-check-reads-the-checked-project.md`; `decisions/20261231-11-spec-check-root-is-passed-by-do.md`

Usage: `node scripts/check-spec-consistency.js [--root <dir>] <document>`.
The flag and the document come in either order; a second document, a second `--root`, a missing or empty value, a value that starts with `-`, or another flag is a usage error (exit 2).

1. **Root.** A relative `--root` resolves against the working directory. A `--root` that is not an existing directory is an operational error; the script does not fall back to a git root. With no `--root`, the script walks up from the document's folder with the rule of `hooks/lib/git-root.js` (the first folder that holds a `.git` entry, no `git` process), and finding none is an operational error.
2. **Candidate files.** The script lists the regular files directly in `<root>/docs/requirements/` and directly in `<root>`, and enters no subfolder of either. A file is a candidate when its name is `BRD-<name>.md`, `URD-<name>.md`, `FR-NFR-<name>.md`, or `requirements-<name>.json`, compared with case. `<name>` is the set name.
3. **Caps.** Before it reads any requirements file, the script counts every file whose name matches in either folder, so two files of one name count twice and a JSON file that the precedence rule later ignores still counts.
   More than 64 files, or more than 20 MiB (20,971,520 bytes) in total, is an operational error: the script reports that the check is not run and exits 2.
   A file over the per-file cap of 5 MiB counts as one of the 64 files, is skipped unread, and adds nothing to the 20 MiB.
   The checked document counts toward neither cap unless it is itself a candidate file.
   The 64-file and 20 MiB values are the drafter's, to confirm at document sign-off (FR-396).
4. **Precedence.** The script applies these steps in this order:
   1. A JSON file that parses but lacks the projection's shape (an object whose `requirements` array holds at least one entry with a string `id`) is no candidate, so it hides no other file.
   2. When one file name is in both places, the file in `docs/requirements/` is used and the root-level one is ignored.
   3. The remaining files of one set name form one set, whichever place each is in.
   4. A set that holds a JSON file is read from the JSON only; any other set is read from all of its Markdown files.

   So a root-level `requirements-shop.json` is used over `docs/requirements/FR-NFR-shop.md`: the two have different file names, so step 2 does not apply, and step 4 picks the JSON.
   A chosen JSON file over the per-file cap skips its whole set: the script does not read the set's Markdown files in its place.
5. **No set.** With no candidate file, or when every set is skipped, the script reports that the check is not run and exits 2.

#### Scenario: Installed plugin checks another project

- **GIVEN** the plugin folder copied to a place with no `docs/requirements/` beside it, and a project whose `docs/requirements/FR-NFR-shop.md` defines `FR-001`
- **WHEN** the script checks a spec of that project that cites `FR-001` and `FR-002`
- **THEN** it SHALL print one unknown-id line for `FR-002`, none for `FR-001`, and exit 0

#### Scenario: Submodule spec with the root passed

- **GIVEN** an outer repository that defines `FR-001`, and a submodule folder that holds a `.git` file and a spec that cites `FR-001`
- **WHEN** the script runs with `--root` set to the outer repository
- **THEN** it SHALL print no unknown-id line

#### Scenario: Submodule spec with no root passed

- **GIVEN** the same two folders, and no requirements set in the submodule
- **WHEN** the script runs with no `--root`
- **THEN** it SHALL stop at the submodule's git root, report that the check is not run, and exit 2

#### Scenario: Root JSON with Markdown in docs/requirements

- **GIVEN** a root-level `requirements-shop.json` that defines `FR-001`, and `docs/requirements/FR-NFR-shop.md` that defines `FR-002`
- **WHEN** the script checks a spec that cites both ids
- **THEN** it SHALL read the JSON only, print one unknown-id line for `FR-002`, and print none for `FR-001`

#### Scenario: Same file name in both places

- **GIVEN** `FR-NFR-shop.md` at the root that defines `FR-001`, and a file of the same name in `docs/requirements/` that defines `FR-002`
- **WHEN** the script checks a spec that cites both ids
- **THEN** it SHALL print one unknown-id line for `FR-001` and none for `FR-002`

#### Scenario: Markdown files of one set in two places combine

- **GIVEN** a root-level `BRD-shop.md` that defines `BR-001`, and `docs/requirements/FR-NFR-shop.md` that defines `FR-001`
- **WHEN** the script checks a spec that cites both ids
- **THEN** it SHALL print no unknown-id line

#### Scenario: JSON without the projection's shape

- **GIVEN** `requirements-shop.json` that holds `{"flask": "3.0"}`, and `FR-NFR-shop.md` that defines `FR-001`
- **WHEN** the script checks a spec that cites `FR-001`
- **THEN** it SHALL ignore the JSON, read the Markdown, and print no unknown-id line

#### Scenario: Too many requirements set files

- **GIVEN** 65 files that match a set name across `docs/requirements/` and the root, where preferring JSON would leave fewer than 64 to read
- **WHEN** the script runs
- **THEN** it SHALL report that the check is not run and exit 2

#### Scenario: Requirements set files too large in total

- **GIVEN** five requirements set files of 4.5 MiB each, so each is within the per-file cap and the total is over 20 MiB
- **WHEN** the script runs
- **THEN** it SHALL report that the check is not run and exit 2

#### Scenario: Files at both caps

- **GIVEN** 64 requirements set files, each within the per-file cap, that total exactly 20 MiB, one of which defines `FR-001`
- **WHEN** the script checks a spec that cites `FR-001`
- **THEN** it SHALL run the check, print no unknown-id line, and exit 0

#### Scenario: File over the per-file cap is not counted in the total

- **GIVEN** `FR-NFR-big.md` of 21 MiB, and `FR-NFR-shop.md` that defines `FR-001`
- **WHEN** the script checks a spec that cites `FR-001`
- **THEN** it SHALL report the set `big` as skipped for size, print no unknown-id line, and exit 0

#### Scenario: Oversized JSON skips its whole set

- **GIVEN** `requirements-shop.json` over 5 MiB, `FR-NFR-shop.md` that defines `FR-001`, and a readable set `other` that does not define it
- **WHEN** the script checks a spec that cites `FR-001`
- **THEN** it SHALL report the set `shop` as skipped for size with `FR-001` uncertain, print no unknown-id line, and exit 0

#### Scenario: No requirements set

- **GIVEN** a project with no candidate file
- **WHEN** the script runs
- **THEN** it SHALL report that the check is not run and exit 2, and SHALL print no result from the plugin's own requirements

#### Scenario: No project root

- **GIVEN** a document with no `.git` entry above it and no `--root`, or a `--root` that does not exist
- **WHEN** the script runs
- **THEN** it SHALL report that the check is not run and exit 2

### Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise

The spec consistency check SHALL run each of these checks when the document holds the marker it reads and the check has the source it compares against, and SHALL report the check as skipped otherwise: a Decided mark on a spec line against the requirement's status in the requirements JSON; a closed question shown as open or Suggested; numeric limits against a registry the spec declares; and an enumeration declared once and listed wherever it recurs.

**Requirement refs:** FR-396, KL-23 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); KL-23

A document that holds no marker for a check gets no mechanical result for it, so the defect that check would find is left to the reviewers (KL-23).
The status-mark and closed-question checks compare against a JSON projection, so when their marker is present and no readable set is a JSON projection, the script SHALL report each of them as skipped with the reason `no-requirements-json`.
A skipped check SHALL read as skipped, never as passed, so the reviewer line of FR-397 never reads passed for a check that did not run.
Two sets disagree on an id when both record a status for it and the first words of those statuses, compared without case, differ.
The status-mark check SHALL NOT compare such an id: it prints no mismatch line for it and prints one line, `skipped check status-mark conflicting-status ids=<ID,ID>`, that lists each such id the document marks Decided.
Other ids are compared as usual.

#### Scenario: Status mark differs

- **GIVEN** a spec line marked Decided for a requirement whose status in the requirements JSON differs
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the status mark

#### Scenario: Sets disagree on a status

- **GIVEN** two JSON sets that record `FR-001` as Decided and as Open, one of which records `FR-002` as Open, and a spec that marks both ids Decided
- **WHEN** the script runs
- **THEN** it SHALL print one mismatch line for `FR-002`, none for `FR-001`, and one skipped-check line that names `FR-001`

#### Scenario: Closed question shown as open

- **GIVEN** a spec that carries the question marker and shows a question the requirements JSON records as closed as open or Suggested
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the question

#### Scenario: Numeric limit off its registry

- **GIVEN** a spec that declares a numeric registry and a limit stated elsewhere in the spec that the registry does not match
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the limit

#### Scenario: Enumeration out of step

- **GIVEN** a spec that declares an enumeration once and lists a different set where it recurs
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the enumeration

#### Scenario: Marker absent

- **GIVEN** a spec that holds none of the four optional markers
- **WHEN** the script runs
- **THEN** the script SHALL report all four marker checks as skipped and SHALL run the requirement-id-existence check

#### Scenario: Markers present with Markdown-only sets

- **GIVEN** a project whose only readable set is `FR-NFR-shop.md`, which defines `FR-001`, and a spec that marks `FR-001` Decided and holds a well-formed open-question marker
- **WHEN** the script runs
- **THEN** it SHALL print `skipped check status-mark no-requirements-json` and `skipped check closed-question no-requirements-json`, print no mismatch line for either check, and exit 0

### Requirement: The spec check prints one line per mismatch, exits 0 or 2, and writes no file

The spec consistency check SHALL print one line per mismatch, SHALL exit 0 when it ran, SHALL exit 2 on an operational error, SHALL NOT exit 1, and SHALL write no file.

**Requirement refs:** FR-396, NFR-053 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); the shape follows the requirements check (FR-376)

Each mismatch line SHALL name the check that failed and a `file:line` citation, and SHALL hold no document prose beyond the short token the mismatch names, so the line carries no instruction a reader could act on (NFR-054).
"It ran" means the script read the document and at least one requirements set and finished the comparison, whether or not it found mismatches; an unreadable document, a missing or incomplete configuration, no project root, no readable set, or requirements set files over the 64-file or 20 MiB cap is an operational error.
A document over the per-file cap, or one that does not parse, is likewise an operational error: the script exits 2 and the check reports not run, not a mismatch (NFR-053, NFR-054).
A set whose chosen file is unreadable, over the per-file cap, or unparseable is skipped and reported, and is not an operational error while another set is readable.

#### Scenario: Mismatches found

- **GIVEN** a document with three mismatches
- **WHEN** the script runs
- **THEN** the script SHALL print three mismatch lines and exit 0

#### Scenario: No mismatch exits 0

- **GIVEN** a document that passes every check that ran
- **WHEN** the script runs
- **THEN** the script SHALL print no mismatch line and exit 0, not exit 1

#### Scenario: Unreadable input

- **GIVEN** a checked document that cannot be read
- **WHEN** the script runs
- **THEN** the script SHALL exit 2 and SHALL write no file

### Requirement: The spec check treats its arguments and input files as hostile data

The spec consistency check SHALL treat its arguments and input files as hostile data, SHALL NOT execute any of their content, and SHALL NOT write a file.

**Requirement refs:** NFR-053, FR-396 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md NFR-053 (section 3.10); OWASP LLM01, LLM06

The parser that the script shares with the requirements check (`scripts/lib/requirements-markdown.js`) expands an id range such as `FR-001 to FR-002` and returns at most 10,000 ids, so repeated ranges cannot grow the work without bound.
In this script the expansion reads only the status line of a Markdown requirements file, where the 10,000 ids are the limit for the whole line.
The limit removes no id from the valid requirement-id set, which comes from the requirement definitions and not from cited ids.
The script expands no range in the checked document; it checks each id that is written out there.

The spec parser (`scripts/lib/spec-markdown.js`) bounds each declaration, so a use marker cannot ask for unbounded work:

- A `spec-check:limit` value holds at most 100 characters, counted after inline markup is removed and whitespace is collapsed.
- A `spec-check:enum` list holds at most 500 distinct members.

A declaration over its bound is reported as `malformed-marker` and declares nothing.
A use marker of a name with no valid declaration is then reported as `undeclared`, as long as the document holds another valid declaration of the same kind.
When it holds none, the script prints the `malformed-marker` line, reports the check as skipped with the reason `no-marker`, and prints no line for the use markers.
The 100-character and 500-member values are the drafter's, to confirm at document sign-off.

Each path of the spec parser and of the shared requirements parser takes time linear or near linear in the size of its input, so a crafted file within the size caps cannot stall the run.

#### Scenario: Id ranges over the limit

- **GIVEN** a Markdown-only set that defines `FR-001` and whose status line cites ranges that would expand to more than 10,000 ids
- **WHEN** the script checks a spec that cites `FR-001`
- **THEN** the parser SHALL return at most 10,000 ids for the status line, and the script SHALL print no unknown-id line and exit 0

#### Scenario: Declarations at and over their bounds

- **GIVEN** a spec that declares one limit of 100 characters and one of 101, and one enumeration of 500 distinct members and one of 501, each under its own name with one use marker whose line states the declared value or lists the declared members
- **WHEN** the script runs
- **THEN** it SHALL print one `malformed-marker` line and one `undeclared` line for the 101-character limit, the same two lines for the 501-member enumeration, no line for the other two, and exit 0

#### Scenario: Hostile argument

- **GIVEN** a file name that holds shell metacharacters
- **WHEN** the script receives it
- **THEN** the script SHALL run no command from it and SHALL write no file

#### Scenario: No file written by a run

- **GIVEN** any script run, with or without mismatches
- **WHEN** the run ends
- **THEN** the number of files the run wrote SHALL be zero

### Requirement: The spec check ships with tests

The plugin SHALL ship tests for the spec consistency check that cover the unconditional requirement-id-existence check, each marker-gated check present and absent, the source, caps, and precedence of the requirements sets, the exit codes, and the no-file-written rule.
Each test of the requirements-set source builds a synthetic project in a temporary folder and reads nothing of this repository's own requirements.

**Requirement refs:** FR-396 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166), "It MUST ship with tests."

#### Scenario: Tests present

- **GIVEN** the plugin's test suite
- **WHEN** it runs
- **THEN** it SHALL hold at least one test for the requirement-id-existence check, one per marker-gated check present and absent, one per scenario of the requirements-set source, the exit codes, and the no-file-written rule

#### Scenario: Regression tests fail on the earlier script

- **GIVEN** the tests for Installed plugin checks another project, Submodule spec with the root passed, and Root JSON with Markdown in docs/requirements
- **WHEN** they run against the script at commit f54b29a
- **THEN** each SHALL fail, because that script takes no `--root` and reads the sets beside the plugin

## Algorithmic steps

Start-to-end data flow. Source: [spec-spec-consistency-check-flow.mmd](spec-spec-consistency-check-flow.mmd).

![Spec-consistency-check data flow](spec-spec-consistency-check-flow.png)

The script is deterministic and dependency-free; it calls no model and no network.
The algorithm is expressed by the behavior Requirements above and holds no substantial algorithm beyond them, so this feature has no `design-*` reference.

1. `/do` runs the spec consistency check on a spec or design document at the planning gate and passes its project root (FR-397).
2. The script reads its configuration from its own plugin location, takes the project root from `--root` or from the nearest git root above the document, stops with exit 2 when that project's requirements set files are over a cap, and builds the valid requirement-id set from that project's requirements sets (FR-396).
3. The script runs the requirement-id-existence check unconditionally and each marker-gated check whose marker the document holds, reporting as skipped a check with no marker, and a status-mark or closed-question check with no JSON projection to compare against.
4. The script prints one line per mismatch and exits 0 when it ran or 2 on an operational error.
5. `/do` reads the exit code and the lines and gives each reviewer a "spec checks" line that reads passed, failed, or not run, carrying the mismatch lines and the skipped checks as data (FR-397, spec-orchestration-review-gates.md).

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Mismatch lines | stdout, one line per mismatch | Each names the failed check and a `file:line`; no document prose beyond the named token |
| Skipped-check report | stdout | Each marker-gated check whose marker is absent, the status-mark and closed-question checks when their marker is present but no readable set is a JSON projection, and the ids whose status the sets disagree on, reported as skipped |
| Check exit code | Process exit | 0 when it ran, 2 on an operational error, never 1 (FR-396) |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Document unreadable, over the per-file cap, or unparseable; configuration missing or incomplete; no project root, or a `--root` that is not a directory; no requirements set found or readable; or more than 64 requirements set files or 20 MiB in total | Exit 2, print no mismatch line as a pass | `/do` reads exit 2 as "not run"; the reviewer line reads not run (FR-397); the gate continues (advisory) |
| A requirements set whose chosen file is unreadable, over the per-file cap, or unparseable, with another set readable | Skip and report the set, run on the readable sets; an id absent from them is uncertain, not unknown | Exit 0; the skip report names the set |
| A marker a check reads is absent, or a status-mark or closed-question marker is present and no readable set is a JSON projection | Report the check as skipped, run the rest | The reviewer line never reads passed for a skipped check (FR-397); the defect that check would find is left to the reviewers (KL-23) |
| A mismatch line that quotes an instruction | The line reaches an agent only as untrusted data (NFR-054) | The agent cites the text by its location and never acts on it |
| Hostile argument or input (metacharacters, embedded commands) | The script runs no content of the input and writes no file (NFR-053) | No command executed, no file written |

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `scripts/check-requirements-consistency.js` | Build-time (precedent) | no | The advisory shape (exit code, `/do` run point, configuration from the plugin location) mirrors it (FR-376, spec-requirements-consistency-check.md) |
| The checked project's requirements sets | Runtime | yes | Source of the valid requirement-id set; a status comes from a JSON projection only; found under the project root (FR-396) |
| `hooks/lib/git-root.js` | Runtime | yes | The walk that finds the git root when `/do` passes no root |
| `/do` orchestrator | Runtime | yes | Runs the script and routes the "spec checks" line (FR-397, spec-orchestration-review-gates.md) |

## Known limitations

The feature names a new script, so FR-343 (case b) applies and this section is required.
KL-23 is restated from `docs/requirements/FR-NFR-harness-governance.md` (its owning requirements entry).
The others are limits this spec accepts; each uses an ID no requirements entry of the feature uses.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-23 | spec-marker-absent | plugins/assist-plugin/scripts | A spec that holds no marker for a marker-gated check of FR-396 gets no mechanical result for it, so the defect that check would find is left to the reviewers. | The user settled the markers as optional conventions that are skipped and reported when absent (`decisions/20261231-04-spec-consistency-script-and-reviewer-skipped-honesty.md`, FR-NFR-harness-governance.md KL-23). |
| SSK-1 | status-correctness-unchecked | plugins/assist-plugin/scripts | The script compares a Decided mark against the requirements JSON status and the question, limit, and enumeration markers against their declared sources; it does not judge whether a behavior a spec states is the right one, so a wrong but well-formed spec passes. | A reviewer still judges correctness (FR-375, FR-396); the script removes only the mechanical slips its markers name. |
| SSK-2 | advisory-not-a-gate | plugins/assist-plugin/scripts | A mismatch the script misses, or one it reports that the fix pass leaves open, does not fail the step: the check is advisory and clears no gate, counts as no approval, and changes no two-approval rule. | `/do`'s run feeds the reviewers a datapoint, and the reviewers plus the two-approval rule remain the gate's guarantee (FR-397). |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-396 | Requirement: The spec check runs mechanical checks on a spec or design document; Requirement: The spec check reads the checked project's requirements sets; Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise; Requirement: The spec check prints one line per mismatch, exits 0 or 2, and writes no file; Requirement: The spec check ships with tests | Unknown-id, id-absent-while-skipped, configuration, the fourteen requirements-set source scenarios, status-mark, sets-disagree, closed-question, numeric-limit, enumeration, marker-absent, markers-with-Markdown-only-sets, mismatch-count, no-mismatch, unreadable-input, and tests-present scenarios |
| NFR-053 | Requirement: The spec check treats its arguments and input files as hostile data | Id-ranges-over-the-limit, declaration-bounds, hostile-argument, and no-file-written scenarios |
| KL-23 | Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise; Known limitations | Marker-absent scenario |
| NFR-054 | Output / Outcome; Error handling | Mismatch-line content check: one check, one `file:line`, no actionable prose |
| FR-397 | Algorithmic steps (cross-ref spec-orchestration-review-gates.md) | Gate-run and spec-checks-line scenarios there |
