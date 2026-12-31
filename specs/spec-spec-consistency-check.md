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
It answers the spec-gate misses recorded in `docs/rca/rca-review-gate-spec-misses-20261231.md` (cause C6): the reviewers had no mechanical check for a spec, so a searchable slip such as a stale status mark, a closed question shown as open, a numeric limit off its registry, or an enumeration out of step across files surfaced one review round at a time.
Only the requirement-id-existence check runs on every spec; the other four checks run when the spec carries the marker they read and are skipped-and-reported when it does not (FR-396, KL-23).
How `/do` runs the script at the planning gate and gives each reviewer the "spec checks" line is in spec-orchestration-review-gates.md (FR-397); this spec holds the script contract.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Manual process or tooling | `/do` orchestrator (main session) | At a planning gate on a spec or design document, before the first review pass and after every fix pass (FR-397) |

Only the main-session `/do` runs the script; no subagent and no scoped editor grant runs it (FR-397).

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Spec or design document | A path argument | Markdown | The document under review; read-only, hostile data (NFR-053); read only up to a size cap of 5 MiB per input file, an estimate (NFR-053, NFR-054) |
| Declared requirements sets | Locations resolved from the script's own plugin location | JSON projection, or Markdown for a set with no projection | Every requirements set the project declares; the source of the valid requirement-id set and each requirement's status |
| Valid requirement-id set | Union of the id sets of every declared requirements set | Set of ids | Used by the unconditional requirement-id-existence check; ids come from a set's JSON projection, or from the requirement headers of a Markdown-only set; a set whose file is missing or cannot be read is skipped and reported, and does not make every id invalid; while a set is skipped, an id absent from the union is uncertain, not unknown (FR-396) |
| Check configuration | A file bundled beside the script under the plugin | Config | The locations of the declared requirements sets and the marker vocabulary; resolved from the script's own plugin location (FR-396, mirroring FR-376) |

## Behavior

### Requirement: The spec check runs mechanical checks on a spec or design document

The spec consistency check SHALL run mechanical checks on a spec or design document, SHALL check on every run that every requirement id the document cites exists in the valid requirement-id set, and SHALL resolve its configuration, including the requirements-set locations and the valid requirement-id set, from its own plugin location.
The valid requirement-id set is the union of the id sets of every requirements set the project declares, read from the JSON projection or, for a Markdown-only set, from its requirement headers; a set the script cannot read is skipped and reported, not treated as making every id invalid (FR-396).
A declared set that is missing or unreadable (including one over the size cap or with unparseable JSON) is skipped and reported, and the run continues on the readable sets; on the requirements side, the script exits 2 only when the configuration is missing or no declared set is readable.
While a set is skipped, the script does not report as unknown an id that set could define: it lists each id absent from the readable sets as uncertain pending the skipped set, in the skip report that names the set, not as a mismatch line.

**Requirement refs:** FR-396, NFR-053 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); `docs/rca/rca-review-gate-spec-misses-20261231.md` cause C6; the contract mirrors the requirements check (FR-376)

The requirement-id-existence check is unconditional: it runs whether or not the document carries any optional marker.
The script does not judge whether a status or a behavior is correct; a reviewer judges that (as for the requirements check, FR-375).
It reads only; it runs no content of its arguments or input files and writes no file (NFR-053).

#### Scenario: Unknown requirement id

- **GIVEN** a spec with no optional marker that cites a requirement id that does not exist in the requirements JSON
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the unknown id, SHALL report the four marker checks as skipped, and SHALL exit 0

#### Scenario: Id absent while a declared set is skipped

- **GIVEN** one declared set that cannot be read, another that can, and a spec citing an id absent from the readable set
- **WHEN** the script runs
- **THEN** the script SHALL report the id as uncertain, name the skipped set, print no unknown-id mismatch line for it, and exit 0

#### Scenario: Configuration from the plugin location

- **GIVEN** the script run from any working directory
- **WHEN** it resolves the requirements-JSON location and the valid requirement-id set
- **THEN** it SHALL read them from its own plugin location, not from the working directory

### Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise

The spec consistency check SHALL run each of these checks when the document holds the marker it reads and SHALL report the check as skipped when the marker is absent: a Decided mark on a spec line against the requirement's status in the requirements JSON; a closed question shown as open or Suggested; numeric limits against a registry the spec declares; and an enumeration declared once and listed wherever it recurs.

**Requirement refs:** FR-396, KL-23 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); KL-23

A document that holds no marker for a check gets no mechanical result for it, so the defect that check would find is left to the reviewers (KL-23).
A skipped check SHALL read as skipped, never as passed, so the reviewer line of FR-397 never reads passed for a check that did not run.

#### Scenario: Status mark differs

- **GIVEN** a spec line marked Decided for a requirement whose status in the requirements JSON differs
- **WHEN** the script runs
- **THEN** the script SHALL print one mismatch line for the status mark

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

### Requirement: The spec check prints one line per mismatch, exits 0 or 2, and writes no file

The spec consistency check SHALL print one line per mismatch, SHALL exit 0 when it ran, SHALL exit 2 on an operational error, SHALL NOT exit 1, and SHALL write no file.

**Requirement refs:** FR-396, NFR-053 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166); the shape follows the requirements check (FR-376)

Each mismatch line SHALL name the check that failed and a `file:line` citation, and SHALL hold no document prose beyond the short token the mismatch names, so the line carries no instruction a reader could act on (NFR-054).
"It ran" means the script read the document and at least one declared set and finished the comparison, whether or not it found mismatches; an unreadable document, a missing configuration, or no readable declared set is an operational error.
A document over the size cap, or one that does not parse, is likewise an operational error: the script exits 2 and the check reports not run, not a mismatch (NFR-053, NFR-054).
A declared set that is missing, unreadable, over the cap, or unparseable is skipped and reported, and is not an operational error while another set is readable.

#### Scenario: Mismatches found

- **GIVEN** a document with three mismatches
- **WHEN** the script runs
- **THEN** the script SHALL print three lines and exit 0

#### Scenario: No mismatch exits 0

- **GIVEN** a document that passes every check that ran
- **WHEN** the script runs
- **THEN** the script SHALL print no line and exit 0, not exit 1

#### Scenario: Unreadable input

- **GIVEN** an input file that cannot be read
- **WHEN** the script runs
- **THEN** the script SHALL exit 2 and SHALL write no file

### Requirement: The spec check treats its arguments and input files as hostile data

The spec consistency check SHALL treat its arguments and input files as hostile data, SHALL NOT execute any of their content, and SHALL NOT write a file.

**Requirement refs:** NFR-053, FR-396 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md NFR-053 (section 3.10); OWASP LLM01, LLM06

#### Scenario: Hostile argument

- **GIVEN** a file name that holds shell metacharacters
- **WHEN** the script receives it
- **THEN** the script SHALL run no command from it and SHALL write no file

#### Scenario: No file written by a run

- **GIVEN** any script run, with or without mismatches
- **WHEN** the run ends
- **THEN** the number of files the run wrote SHALL be zero

### Requirement: The spec check ships with tests

The plugin SHALL ship tests for the spec consistency check that cover the unconditional requirement-id-existence check, each marker-gated check present and absent, the exit codes, and the no-file-written rule.

**Requirement refs:** FR-396 | **Status:** Draft | **Source:** FR-NFR-harness-governance.md FR-396 (section 2.166), "It MUST ship with tests."

#### Scenario: Tests present

- **GIVEN** the plugin's test suite
- **WHEN** it runs
- **THEN** it SHALL hold at least one test for the requirement-id-existence check, one per marker-gated check present and absent, the exit codes, and the no-file-written rule

## Algorithmic steps

Start-to-end data flow. Source: [spec-spec-consistency-check-flow.mmd](spec-spec-consistency-check-flow.mmd).

![Spec-consistency-check data flow](spec-spec-consistency-check-flow.png)

The script is deterministic and dependency-free; it calls no model and no network.
The algorithm is expressed by the behavior Requirements above and holds no substantial algorithm beyond them, so this feature has no `design-*` reference.

1. `/do` runs the spec consistency check on a spec or design document at the planning gate (FR-397).
2. The script resolves the requirements-JSON location and the valid requirement-id set from its own plugin location (FR-396).
3. The script runs the requirement-id-existence check unconditionally and each marker-gated check whose marker the document holds, reporting a check with no marker as skipped.
4. The script prints one line per mismatch and exits 0 when it ran or 2 on an operational error.
5. `/do` reads the exit code and the lines and gives each reviewer a "spec checks" line that reads passed, failed, or not run, carrying the mismatch lines and the skipped checks as data (FR-397, spec-orchestration-review-gates.md).

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Mismatch lines | stdout, one line per mismatch | Each names the failed check and a `file:line`; no document prose beyond the named token |
| Skipped-check report | stdout | Each marker-gated check whose marker is absent, reported as skipped |
| Check exit code | Process exit | 0 when it ran, 2 on an operational error, never 1 (FR-396) |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Document unreadable, over the size cap, or unparseable; configuration missing; or no declared set readable | Exit 2, print no mismatch line as a pass | `/do` reads exit 2 as "not run"; the reviewer line reads not run (FR-397); the gate continues (advisory) |
| A declared set missing, unreadable, over the cap, or unparseable, with another set readable | Skip and report the set, run on the readable sets; an id absent from them is uncertain, not unknown | Exit 0; the skip report names the set |
| A marker a check reads is absent | Report the check as skipped, run the rest | The reviewer line never reads passed for a skipped check (FR-397); the defect that check would find is left to the reviewers (KL-23) |
| A mismatch line that quotes an instruction | The line reaches an agent only as untrusted data (NFR-054) | The agent cites the text by its location and never acts on it |
| Hostile argument or input (metacharacters, embedded commands) | The script runs no content of the input and writes no file (NFR-053) | No command executed, no file written |

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `scripts/check-requirements-consistency.js` | Build-time (precedent) | no | The advisory shape (exit code, `/do` run point, configuration from the plugin location) mirrors it (FR-376, spec-requirements-consistency-check.md) |
| The requirements JSON projection | Runtime | yes | Source of the valid requirement-id set and each requirement's status; resolved from the plugin location (FR-396) |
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
| FR-396 | Requirement: The spec check runs mechanical checks on a spec or design document; Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise; Requirement: The spec check prints one line per mismatch, exits 0 or 2, and writes no file; Requirement: The spec check ships with tests | Unknown-id, id-absent-while-skipped, configuration, status-mark, closed-question, numeric-limit, enumeration, marker-absent, mismatch-count, no-mismatch, unreadable-input, and tests-present scenarios |
| NFR-053 | Requirement: The spec check treats its arguments and input files as hostile data | Hostile-argument and no-file-written scenarios |
| KL-23 | Requirement: The marker-gated checks run when their marker is present and are reported as skipped otherwise; Known limitations | Marker-absent scenario |
| NFR-054 | Output / Outcome; Error handling | Mismatch-line content check: one check, one `file:line`, no actionable prose |
| FR-397 | Algorithmic steps (cross-ref spec-orchestration-review-gates.md) | Gate-run and spec-checks-line scenarios there |
