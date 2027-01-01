# spec-evaluation-harness

## Metadata

| Field | Value |
|---|---|
| **Feature** | Evaluation benchmark harness for the coding and spec-writing agents (Group A) |
| **Parent feature** | None |
| **Sub-features** | None |
| **Requirement refs** | BR-023; UR-077, UR-078, UR-079, UR-080; FR-254 to FR-287; NFR-037, NFR-038, NFR-039; SC-023, SC-024, SC-025; BR-024, NFR-048, SC-029; FR-330, FR-349 |
| **Feature type** | Architecture |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Citation note: paths that start with `plugins/assist-plugin/` are relative to that directory's position under the repository root; `docs/`, `specs/`, and `evals/results/` resolve against the repository root; `evals/` without the plugin prefix means `plugins/assist-plugin/evals/`.
"The research report" is `docs/records/research-eval-benchmarks-coding-spec-20261124.md`.
Requirement IDs (`FR-254` and so on) cite `docs/requirements/FR-NFR-harness-governance.md`; `UR-` IDs cite `URD-harness-governance.md`; `BR-` and `SC-` IDs cite `BRD-harness-governance.md`.
Group A is Approved in the requirements documents, and the harness shipped in 1.15.0.
OQ-14 is provisionally settled: the five benchmark config numbers take the values in "Configured values (provisionally settled)".
OQ-15 is settled in principle: the oracle (reference solutions and hidden suites) lives outside the published repo, which closes the FR-261 published-repo conflict (D-16); the concrete location stays provisional (a local directory reached through an environment variable or an uncommitted override, a private repository later).

## Description

This architecture measures the `developer` agent (code from specs) and the `requirements-gatherer` and `solutions-architect` agents (requirements and specs) on in-house golden tasks, release over release. It extends the `claude plugin eval` suites already under `evals/` and the `tests/` runner; it adds no second runner (FR-263; `evals/README.md`, introduction). Code is graded by execution (a hidden test suite's exit code), specs by a deterministic checklist plus an optional LLM-as-judge whose score stays separate from the structural score. Two properties shape the structure: the hidden oracle content is secret, so it lives in a separate private location the harness reads at run time and never ships in the published marketplace repo; and a full run is estimated at $25 to $75 (BRD A-12), so the benchmark runs on request only. The quality attributes it supports are reproducibility of the deterministic scores (NFR-037, SC-023), contamination resistance (FR-257, FR-258, SC-025), and a release-keyed trend (FR-276, SC-024).

## Components

| Component | Responsibility | Owns data | Technology |
|---|---|---|---|
| Golden-task catalog (public) | Hold each case as a `prompt.md`, a `graders/` folder, task metadata (provenance, creation date, valid-against cutoff), and, for a spec case, a rubric that separates deterministic from subjective items | Public task material under `evals/dev/<case>/` and `evals/spec/<case>/` | Markdown, JSON, `claude plugin eval` case layout |
| Oracle-location configuration (public) | Name the private location where reference solutions and hidden suites live; a pointer, never a secret and never oracle content | The pointer value only | JSON under `evals/` |
| Private oracle store | Hold each reference solution and hidden test suite out of the published repo | Reference solutions, hidden test suites | A separate private repository or configured private path |
| Oracle resolver and workspace preparer | Read the configured private location, admit a coding task only after its reference passes the hidden suite, prepare the agent workspace with the oracle withheld, and leak-check it | Transient run workspace | Node script invoked by the harness |
| Eval runner (reused) | Run each case (`prompt.md` plus `graders/`) with the agent under test, k times, in the existing layout | None (reused) | `claude plugin eval` (`evals/README.md`, Run) |
| Coding grader (deterministic) | Run the hidden suite and read its exit code as pass or fail, with no model call | Per-run pass/fail | Node `--test` programmatic `run()` or the `run-test` language command (`run-test/SKILL.md`, Test Execution) |
| Spec structural grader (deterministic) | Score the fraction of checklist items that pass, reusing `spec-from-requirements` review checks and `gather-requirements` criteria, with no model call | Structural score per case | Node script |
| Spec judge grader (optional) | Score each subjective rubric item with an LLM-as-judge, run only after the structural checklist clears | Judge score per case | LLM-as-judge grader |
| Scoring and aggregation | Compute pass@1 over k runs, keep structural and judge scores separate, flag flaky hidden-suite tests, and record cost and elapsed time | Run result JSON | Node script |
| Gate-case reader | Read the `Round:` rows of a recorded plan file and write the gate-case result, with no live `/do` run | Gate-case result | `plugins/assist-plugin/scripts/eval-harness/gate-rounds.js`; cases under `evals/gate/` |
| Results sink | Hold each run's JSON result, cost, and elapsed time | Run results | `evals/results/` (git-ignored, `evals/.gitignore`) |
| Scoreboard | Hold, under version control, one aggregate row per release and suite (version, pass@1, structural score, judge score) and one per-case score record per release, suite, and case (version, suite, case id, per-case pass/fail or numeric score, run count), so the release comparison can run over the cases present in both releases; a per-case record holds scores only and no reference solution, hidden-test content, or agent output text (within NFR-039; FR-276's field list is a minimum) | Per-release suite scores and per-release per-case scores | Version-controlled file in the repository |
| Release-check benchmark section | On request, run the suites and compare each suite's score with the stored previous-release score; absent a request, report the last stored scoreboard without running the suites | None (reads the scoreboard) | A section of `release-check.js` defined by FR-250 in `FR-NFR-assist-plugin.md`: report the last stored scoreboard, no auto-run, suites on request only through the Group A harness (FR-273, FR-274), D-15 |

## Component boundaries

| Boundary | What crosses it | Protocol | Auth |
|---|---|---|---|
| Golden-task catalog to eval runner | The case `prompt.md` and `graders/` | File read in the case layout | Local filesystem |
| Oracle-location configuration to oracle resolver | The private location pointer | File read | Local filesystem |
| Private oracle store to oracle resolver | Reference solution and hidden test suite | Read at run time from the configured private location | The private location's own access control; never through the published repo |
| Oracle resolver to agent workspace | The prepared workspace, with the oracle withheld | Directory preparation plus a leak check | Local filesystem |
| Agent under test to graders | The candidate code or spec | File read of the agent's output | Local filesystem |
| Graders to scoring | Per-run pass/fail, structural fraction, per-item judge score | In-process return or JSON | Local |
| Scoring to results sink and scoreboard | Run result JSON; a scoreboard aggregate row and the per-case score records, both keyed to the plugin version | File write | Local; the scoreboard is version-controlled |
| Release-check benchmark section to scoreboard | The previous-release aggregate scores and per-case scores it compares against | File read | Local |

## Data flow

Required start-to-end data-flow flowchart. The agent renders it with mermaid-cli (`mmdc`), which is available on the maintainer's machine.

![Evaluation benchmark harness data flow](spec-evaluation-harness-flow.png)

Render source: [spec-evaluation-harness-flow.mmd](spec-evaluation-harness-flow.mmd). To regenerate: `mmdc -i specs/spec-evaluation-harness-flow.mmd -o specs/spec-evaluation-harness-flow.png`.

Each flow below is a Requirement with Scenarios covering the primary path, an edge path, and a failure path.

### Requirement: Golden-task contents and case validation

The harness SHALL accept a coding golden task only when it holds a task prompt, a reference solution, and a hidden test suite, and a spec golden task only when it holds a task prompt, a reference requirements set or reference spec, and a rubric that lists its deterministic checklist items apart from its subjective items; the harness SHALL reject a task that is missing a part and name the missing part. Each test in a hidden suite SHALL carry its acceptance-criteria scenario identifier in the `[AC-n | spec | FR-n]` form the repository's own tests use (the test "a PostToolUse success of npm run test:coverage records exit 0, the parsed coverage 82, and the allowlist identifier" in `tests/hooks/gate-evidence.test.js`), and each case SHALL run in the existing `claude plugin eval` layout (a `prompt.md` and a `graders/` folder under `evals/`).

#### Scenario: Complete coding task accepted

- **GIVEN** a coding golden task directory with a prompt, a reference solution, and a hidden test suite
- **WHEN** the harness loads it
- **THEN** the harness SHALL accept the task

#### Scenario: Missing hidden suite rejected

- **GIVEN** a coding task directory with a prompt and a reference solution and no hidden test suite
- **WHEN** the harness loads it
- **THEN** the harness SHALL reject the task
- **AND** the rejection SHALL name the missing hidden test suite

#### Scenario: Spec rubric separates its two item groups

- **GIVEN** a spec task whose rubric lists structural items and subjective items in separate groups
- **WHEN** the harness loads it
- **THEN** the harness SHALL accept the task

#### Scenario: Spec rubric mixes the two item groups

- **GIVEN** a spec task whose rubric mixes structural and subjective items in one list
- **WHEN** the harness loads it
- **THEN** the harness SHALL reject the task

#### Scenario: Hidden test carries its scenario identifier

- **GIVEN** a hidden test named `[AC-2 | spec-foo | FR-045] rejects an empty name`
- **WHEN** the harness loads the suite
- **THEN** the harness SHALL accept the test

#### Scenario: Hidden test without a scenario identifier

- **GIVEN** a hidden test whose name holds no scenario identifier
- **WHEN** the harness loads the suite
- **THEN** the harness SHALL reject the task
- **AND** the rejection SHALL name the test

#### Scenario: Task without a graders folder

- **GIVEN** a golden task directory with a `prompt.md` and no `graders/` folder
- **WHEN** the harness loads it
- **THEN** the harness SHALL reject the task

### Requirement: Contamination controls on golden tasks

The harness SHALL require each golden task to record its provenance (in-house or private repository), its creation date, and the model cutoff date it is valid against, and SHALL reject a task that is derived from a public benchmark dataset or that records no valid-against cutoff.

#### Scenario: Complete provenance accepted

- **GIVEN** a golden task whose metadata holds provenance, creation date, and valid-against cutoff
- **WHEN** the harness loads it
- **THEN** the harness SHALL accept the task

#### Scenario: Missing cutoff rejected

- **GIVEN** a golden task whose metadata holds no valid-against cutoff
- **WHEN** the harness loads it
- **THEN** the harness SHALL reject the task

#### Scenario: In-house task accepted

- **GIVEN** a golden task whose provenance reads in-house
- **WHEN** the harness loads it
- **THEN** the harness SHALL accept the task

#### Scenario: Public-dataset task rejected

- **GIVEN** a golden task whose provenance names a public benchmark dataset
- **WHEN** the harness loads it
- **THEN** the harness SHALL reject the task

### Requirement: Reference-solution admission

The harness SHALL admit a coding golden task only after its reference solution passes its hidden test suite in each of a configured number of consecutive runs, and SHALL report the failing run when the reference does not pass every run.

#### Scenario: Stable reference admitted

- **GIVEN** the configured count is 3 and the reference solution passes the hidden suite on 3 consecutive runs
- **WHEN** the harness validates the task
- **THEN** the harness SHALL admit the task

#### Scenario: Reference fails once

- **GIVEN** the configured count is 3 and the reference solution fails the hidden suite on run 2
- **WHEN** the harness validates the task
- **THEN** the harness SHALL NOT admit the task
- **AND** the report SHALL name the failing run

### Requirement: Private oracle resolution and withholding

The harness SHALL read each reference solution and hidden test suite from the configured private location at run time, SHALL keep every reference solution and hidden test suite out of the agent's workspace and out of every published artifact, and SHALL abort a run whose prepared workspace holds a file from the oracle. The published marketplace repo holds prompts, graders, metadata, rubrics, and the oracle-location pointer only; the private location holds the oracle content. That the oracle lives outside the published marketplace repo is the settled design decision, which closes the FR-261 in-repo conflict; the concrete private location stays provisional (a local directory now, reached by an environment variable or an uncommitted override, a private repository later; OQ-15, D-16 split). The "Private oracle location unreachable" scenario below is a design-level elaboration of that private-location decision realizing FR-260 and FR-261; FR-260 governs withholding the oracle from the agent and FR-261 keeping it out of published artifacts, and neither specifies resolution-failure handling, so the spec adds it here to keep the decision implementable.

#### Scenario: Agent workspace holds no oracle

- **GIVEN** a coding run for a golden task
- **WHEN** the harness prepares the agent's workspace
- **THEN** the workspace SHALL hold no reference solution and no hidden test suite file

#### Scenario: Leak detected before the run

- **GIVEN** a prepared workspace that holds a file from the oracle
- **WHEN** the harness checks the workspace before the run
- **THEN** the harness SHALL abort the run
- **AND** the report SHALL name the leaked path

#### Scenario: Published package holds no oracle material

- **GIVEN** the list of files in a published plugin package
- **WHEN** the list is searched for reference-solution and hidden-suite paths
- **THEN** the search SHALL find none

#### Scenario: Oracle path in the published package

- **GIVEN** a published package list that holds a reference-solution or hidden-suite path
- **WHEN** the harness validates the package list
- **THEN** the validation SHALL fail
- **AND** the result SHALL name the path

#### Scenario: Private oracle location unreachable

- **GIVEN** the configured private location is absent or cannot be read
- **WHEN** the harness resolves the oracle for a run
- **THEN** the harness SHALL report an error and SHALL NOT score the run as pass or fail
- **AND** the error SHALL name the unreachable location and SHALL NOT read as a benchmark score

### Requirement: Coding run scoring by execution and pass@1

The harness SHALL score a coding run as pass when the hidden test suite exits 0 and as fail when it exits non-zero, with no model call in the scoring; SHALL report a run as not-run (never pass or fail) when the sandbox backend the run's Write, Edit, and Bash grant requires is unavailable; and SHALL report pass@1 for a coding case as c divided by k, where k is the number of completed runs and c is the number of those runs that pass, stating k, c, and the harness version beside each pass@1 value. A not-run or error run counts in neither c nor k.

#### Scenario: Suite passes

- **GIVEN** a coding run whose hidden suite exits 0
- **WHEN** the harness scores the run
- **THEN** the run SHALL score pass
- **AND** the scoring SHALL make no model call

#### Scenario: Suite fails

- **GIVEN** a coding run whose hidden suite exits non-zero
- **WHEN** the harness scores the run
- **THEN** the run SHALL score fail

#### Scenario: Sandbox backend absent

- **GIVEN** a coding case that needs a shell grant and a machine with no sandbox backend
- **WHEN** the harness runs the case
- **THEN** the run SHALL read not-run
- **AND** the run SHALL count in neither c nor k

#### Scenario: Three of five pass

- **GIVEN** a coding case run 5 times with 3 passes
- **WHEN** the harness reports pass@1
- **THEN** the value SHALL read 0.6
- **AND** the result SHALL state k = 5, c = 3, and the harness version beside it

#### Scenario: No completed run

- **GIVEN** a coding case whose every run read not-run
- **WHEN** the harness reports pass@1
- **THEN** the value SHALL read absent
- **AND** the value SHALL NOT read 0, so the c-divided-by-k computation never divides by zero

#### Scenario: Result without a harness version

- **GIVEN** a result that holds a pass@1 value and no harness version
- **WHEN** the result is validated
- **THEN** the validation SHALL fail

### Requirement: Flaky hidden-suite tests reported, not silenced

The harness SHALL report a hidden-suite test that gives different results on repeated runs of the same candidate as flaky, without skipping or retrying it, and SHALL keep the test in the suite result; the harness SHALL reject a configuration that retries a failing hidden test until it passes.

#### Scenario: Flaky test flagged

- **GIVEN** a hidden test that passes on run 1 and fails on run 2 for the same candidate
- **WHEN** the harness reports the suite
- **THEN** the report SHALL list the test as flaky
- **AND** the test SHALL still count in the suite result

#### Scenario: Retry-until-pass configuration rejected

- **GIVEN** a configuration that retries a failing hidden test until it passes
- **WHEN** the harness loads the configuration
- **THEN** the harness SHALL reject the configuration

### Requirement: Spec structural scoring

The harness SHALL score a spec run as the fraction of its deterministic checklist items that pass, with no model call in the scoring; the checklist SHALL be built from the checks that `spec-from-requirements` review mode (`spec-from-requirements/SKILL.md`, Review mode) and the `gather-requirements` quality criteria (`gather-requirements/SKILL.md`, Quality criteria) already define, and SHALL confirm that each requirement identifier, scenario, and error path of the reference appears in the output. The structural score SHALL be identical on every repetition over one spec output (NFR-037). When the reference is unreadable or the checklist cannot run, the run SHALL read error and the structural score SHALL NOT read 0.

#### Scenario: Partial score

- **GIVEN** a spec run that passes 8 of 10 deterministic checklist items
- **WHEN** the harness scores the run
- **THEN** the structural score SHALL read 0.8

#### Scenario: Checklist item has an existing source

- **GIVEN** a checklist item "every Requirement has a Scenario"
- **WHEN** the harness validates the checklist
- **THEN** the harness SHALL accept the item because `spec-from-requirements` review mode defines it

#### Scenario: Checklist item has no existing source

- **GIVEN** a checklist item that no existing check or quality criterion defines
- **WHEN** the harness validates the checklist
- **THEN** the harness SHALL reject the item

#### Scenario: Reference coverage full

- **GIVEN** a reference with FR-1 to FR-3 and one error path each, and an output that holds all of them
- **WHEN** the checklist runs
- **THEN** the reference-coverage items SHALL pass

#### Scenario: Missing error path

- **GIVEN** an output that omits the error path of FR-3
- **WHEN** the checklist runs
- **THEN** the item for that error path SHALL fail
- **AND** the result SHALL name FR-3

#### Scenario: Repeated scoring is identical

- **GIVEN** one spec output and the deterministic checklist
- **WHEN** the harness scores it 10 times
- **THEN** all 10 structural scores SHALL be equal

#### Scenario: Checklist cannot run

- **GIVEN** a spec run whose reference file is unreadable
- **WHEN** the harness scores the run
- **THEN** the run SHALL read error
- **AND** the structural score SHALL NOT read 0

### Requirement: Spec judge grading, separation, and bias mitigations

The harness MAY score the subjective rubric items of a spec case with an LLM-as-judge grader, and SHALL run the judge only on a case that cleared the structural checklist (every deterministic item passed, A-13). It SHALL report the structural score and the judge score as two separate values and SHALL NOT combine them into one number. The judge SHALL score each subjective rubric item separately against the text of that item; WHEN the judge compares two texts it SHALL run the comparison in both orders and report the mean; and each judge score SHALL be the mean of a configured number of judge runs with that number stated. WHEN the judge shares the agent's model family, the three bias mitigations are candidate-order randomization (FR-284), rubric anchoring (FR-283), and the human-agreement check (FR-286); the mean over runs (FR-285) is variance reduction, not a bias mitigation. The harness SHALL record the judge model family and the agent model family in the run result (FR-282). WHERE a human-labeled sample of spec outputs exists, the harness SHOULD report the judge's agreement with the human scores as Spearman rho or Cohen kappa (the requirements record a provisional judge-agreement floor of Spearman rho at least 0.7 or Cohen kappa at least 0.6, labeled provisional and still overridable; `FR-NFR-harness-governance.md` section 5). The current judge runs in the same model family as the agent under test, with the bias mitigations above; a different-family judge is a future enhancement, not a requirement of this version (settled design decision consistent with FR-282; see Design decisions and the FR-282 note in Error handling).

#### Scenario: Judge off

- **GIVEN** a spec case and no judge configured
- **WHEN** the harness scores the case
- **THEN** the result SHALL hold a structural score
- **AND** the judge score SHALL read absent

#### Scenario: Judge on

- **GIVEN** a spec case and a judge configured
- **WHEN** the harness scores the case
- **THEN** the result SHALL hold both a structural score and a judge score

#### Scenario: Cleared case judged

- **GIVEN** a spec case with every deterministic item passed and a judge configured
- **WHEN** the harness scores the case
- **THEN** the judge grader SHALL run

#### Scenario: Uncleared case not judged

- **GIVEN** a spec case with one deterministic item failed and a judge configured
- **WHEN** the harness scores the case
- **THEN** the judge grader SHALL NOT run
- **AND** the judge score SHALL read absent

#### Scenario: Two separate values

- **GIVEN** a spec case with a structural score 0.9 and a judge score 0.6
- **WHEN** the result is written
- **THEN** the result SHALL hold 0.9 and 0.6 as two values

#### Scenario: Combined field rejected

- **GIVEN** a result that holds a field averaging the two scores
- **WHEN** the result is validated
- **THEN** the validation SHALL fail and name the field

#### Scenario: Per-item scores

- **GIVEN** a rubric with 3 subjective items
- **WHEN** the judge scores a spec
- **THEN** the result SHALL hold 3 item scores

#### Scenario: One overall score rejected

- **GIVEN** a judge result that holds a single overall score and no item scores
- **WHEN** the result is validated
- **THEN** the validation SHALL fail

#### Scenario: Both comparison orders averaged

- **GIVEN** a judge comparison of an output against the reference
- **WHEN** the harness runs it
- **THEN** the harness SHALL run output-then-reference and reference-then-output
- **AND** the reported result SHALL be the mean of the two

#### Scenario: One order only rejected

- **GIVEN** a comparison result built from one order
- **WHEN** the result is validated
- **THEN** the validation SHALL fail

#### Scenario: Judge score is a mean over runs

- **GIVEN** a configured count of 3 and judge runs scoring 0.6, 0.7, and 0.8
- **WHEN** the result is written
- **THEN** the judge score SHALL read 0.7
- **AND** the result SHALL state 3 runs

#### Scenario: Judge run count not stated

- **GIVEN** a result that holds a judge score and no run count
- **WHEN** the result is validated
- **THEN** the validation SHALL fail

#### Scenario: Result records the judge family and the agent family

- **GIVEN** a spec case scored by a same-family judge
- **WHEN** the run result is written
- **THEN** the result SHALL record the judge model family and the agent model family

#### Scenario: Labeled sample reported

- **GIVEN** a labeled sample of 20 spec outputs with human scores
- **WHEN** the harness reports the judge
- **THEN** the report SHOULD hold a Spearman rho or a Cohen kappa for the sample

#### Scenario: No labeled sample

- **GIVEN** no labeled sample
- **WHEN** the harness reports the judge
- **THEN** the report SHOULD state that no agreement figure exists

#### Scenario: Judge unavailable

- **GIVEN** a cleared spec case with a judge configured and the judge model unavailable at run time
- **WHEN** the harness scores the case
- **THEN** the judge score SHALL read absent
- **AND** the structural score SHALL still be reported

### Requirement: Benchmark section and release-over-release comparison

The release-check runner SHALL provide a benchmark section that, when the user requests it, runs the coding and spec suites and compares each suite's score (the mean pass@1 of a coding suite, the mean structural score of a spec suite) with the previous release's score computed over the cases present in both releases; absent a request the section SHALL NOT run the suites. Each stored result SHALL be keyed to the plugin version the run records, and the repository SHALL hold a version-controlled scoreboard that holds one aggregate row per release and suite (version, pass@1, structural score, judge score) and one per-case score record per release, suite, and case (version, suite, case id, per-case pass/fail or numeric score, run count). The section SHALL compute each release's comparison score from the per-case records of the two releases, restricted to the case ids present in both, so a case absent from either release enters neither score; a per-case record SHALL hold scores only and no reference solution, hidden-test content, or agent output text (within NFR-039; the FR-276 field list is a minimum, not a cap). The section SHALL report a regression finding (yielding release-check exit 1) when a suite's structural or pass@1 score is below the previous release's by more than a configured margin, SHALL report a judge-score decline as advisory only, and SHALL run its held-out cases only in this section. The harness SHOULD add at least one new golden task to each suite in each release that runs the section.

#### Scenario: Comparison reported

- **GIVEN** stored scores for the previous release and a benchmark request
- **WHEN** the benchmark section runs
- **THEN** the section SHALL report, for each suite, the current score and the previous score

#### Scenario: No previous release

- **GIVEN** no stored scores for a previous release
- **WHEN** the benchmark section runs
- **THEN** the section SHALL report no baseline
- **AND** the section SHALL NOT report a regression finding

#### Scenario: Plain release check does not run the suites

- **GIVEN** a release check started with no benchmark request
- **WHEN** the runner runs its sections
- **THEN** the benchmark section SHALL NOT run the suites
- **AND** every other section SHALL behave as before

#### Scenario: Requested run

- **GIVEN** a release check started with the benchmark request
- **WHEN** the runner runs its sections
- **THEN** the benchmark section SHALL run the suites

#### Scenario: Result keyed to the plugin version

- **GIVEN** a run result that records plugin version 1.14.7
- **WHEN** the harness stores the result
- **THEN** the stored result SHALL be keyed to 1.14.7

#### Scenario: Result without a plugin version refused

- **GIVEN** a run result that records no plugin version
- **WHEN** the harness stores the result
- **THEN** the harness SHALL refuse to store it

#### Scenario: Scoreboard row added for a release

- **GIVEN** a completed benchmark section for version 1.14.7
- **WHEN** the scoreboard is read
- **THEN** it SHALL hold a row for 1.14.7 for each suite run

#### Scenario: Scoreboard row missing

- **GIVEN** a completed benchmark section and a scoreboard with no row for that version
- **WHEN** the benchmark section ends
- **THEN** the section SHALL report a finding that names the version

#### Scenario: Drop beyond the margin

- **GIVEN** a margin of 0.05, a previous suite score of 0.80, and a current score of 0.70
- **WHEN** the benchmark section compares them
- **THEN** the section SHALL report a regression finding for that suite

#### Scenario: Drop within the margin

- **GIVEN** a margin of 0.05, a previous suite score of 0.80, and a current score of 0.78
- **WHEN** the benchmark section compares them
- **THEN** the section SHALL report no regression finding

#### Scenario: Judge decline alone is advisory

- **GIVEN** a judge score down 0.2 and structural scores within the margin
- **WHEN** the benchmark section compares releases
- **THEN** the section SHALL report an advisory note
- **AND** the section SHALL report no regression finding

#### Scenario: Structural score drops too

- **GIVEN** a judge score down 0.2 and a structural score down beyond the margin
- **WHEN** the benchmark section compares releases
- **THEN** the section SHALL report a regression finding for the structural score

#### Scenario: Per-case scores stored for a release

- **GIVEN** a completed benchmark section for a suite with cases c1 and c2
- **WHEN** the scoreboard is written
- **THEN** the scoreboard SHALL hold a per-case score record for c1 and for c2 keyed to the release version
- **AND** each per-case record SHALL hold scores only and no reference solution, hidden-test content, or agent output text

#### Scenario: Added case excluded from the comparison

- **GIVEN** the current release holds a case whose id the previous release's per-case records lack
- **WHEN** the benchmark section compares scores
- **THEN** the section SHALL compute each suite score over the case ids present in both releases
- **AND** the added case SHALL NOT enter either score

#### Scenario: Removed case excluded from the comparison

- **GIVEN** the previous release's per-case records hold a case id the current release lacks
- **WHEN** the benchmark section compares scores
- **THEN** the section SHALL compute each suite score from the stored per-case records over the case ids present in both releases
- **AND** the removed case SHALL NOT enter either score

#### Scenario: Held-out case excluded from an ordinary eval run

- **GIVEN** a case flagged held-out
- **WHEN** an ordinary `claude plugin eval` run lists cases
- **THEN** the harness SHALL exclude the held-out case

#### Scenario: Held-out case included in the release benchmark

- **GIVEN** a case flagged held-out and a benchmark request
- **WHEN** the benchmark section runs
- **THEN** the section SHALL include the held-out case

#### Scenario: New task added

- **GIVEN** a release that runs the benchmark section and a suite with one case not present in the previous release
- **WHEN** the scoreboard is compared with the previous release
- **THEN** the check SHALL find a new case in that suite

#### Scenario: No new task

- **GIVEN** a suite with no new case in a benchmark release
- **WHEN** the benchmark section runs
- **THEN** the section SHALL report an advisory note that names the suite

#### Scenario: Empty suite

- **GIVEN** a suite with no admitted case, or whose every run read not-run
- **WHEN** the benchmark section computes the suite score
- **THEN** the suite score SHALL read absent
- **AND** the section SHALL NOT report a regression finding for that suite from an absent score

### Requirement: Oracle-location resolution from an uncommitted override

The harness SHALL resolve the private oracle location from an environment variable `ASSIST_EVAL_ORACLE_DIR` or the uncommitted local override file `harness.config.local.json` beside the config file, taking a present override in preference to the committed value, the same override-wins shape the judge-agreement floor uses (`resolveFloor` in `config.js`). The committed `oracleLocation` in `plugins/assist-plugin/evals/harness.config.json` SHALL be a non-sensitive placeholder that holds no machine path and no private URL (FR-261, NFR-039). WHEN neither an override source nor a usable committed location resolves, the harness SHALL report a clear error, SHALL score nothing, and SHALL NOT substitute a default; the error SHALL state that the oracle location is unset and SHALL NOT read as a benchmark score. This is the design-level resolution mechanism for FR-260 and FR-261, which fix withholding and non-publication but leave the resolution source and its failure handling to this spec.

Required start-to-end data-flow flowchart for the resolution path. The agent renders it with mermaid-cli (`mmdc`), which is available on the maintainer's machine.

![Oracle-location resolution data flow](spec-evaluation-harness-oracle-resolution.png)

Render source: [spec-evaluation-harness-oracle-resolution.mmd](spec-evaluation-harness-oracle-resolution.mmd). To regenerate: `mmdc -i specs/spec-evaluation-harness-oracle-resolution.mmd -o specs/spec-evaluation-harness-oracle-resolution.png`.

#### Scenario: Environment variable resolves the location

- **GIVEN** `ASSIST_EVAL_ORACLE_DIR` names a readable oracle directory
- **WHEN** the harness resolves the oracle location
- **THEN** the harness SHALL use the environment-variable location

#### Scenario: Uncommitted override resolves the location

- **GIVEN** no environment variable and an uncommitted local override that names a readable oracle directory
- **WHEN** the harness resolves the oracle location
- **THEN** the harness SHALL use the override location

#### Scenario: Override preferred over the committed placeholder

- **GIVEN** a committed `oracleLocation` placeholder and an override that names a real location
- **WHEN** the harness resolves the oracle location
- **THEN** the harness SHALL use the override location
- **AND** the harness SHALL NOT treat the committed placeholder as a real path

#### Scenario: No override and no usable committed location

- **GIVEN** no environment variable, no uncommitted override, and the committed `oracleLocation` is the non-sensitive placeholder
- **WHEN** the harness resolves the oracle location for a run
- **THEN** the harness SHALL report an error and SHALL score nothing
- **AND** the error SHALL state that the oracle location is unset

#### Scenario: Committed config holds no machine path

- **GIVEN** the committed `plugins/assist-plugin/evals/harness.config.json`
- **WHEN** its `oracleLocation` value is read
- **THEN** the value SHALL be a non-sensitive placeholder
- **AND** the value SHALL hold no machine path and no private URL

### Requirement: Worked-sample task as the golden-task template

The harness repository SHALL ship exactly one clearly-marked worked sample task, end to end, as the template the maintainer follows to author the production golden tasks, because an agent cannot author a trustworthy hidden suite from the public repo. The sample SHALL be marked a template and SHALL NOT be counted as a production benchmark task. The public parts (`prompt.md`, `task.json`, `rubric.json`, and `graders/`) SHALL sit under `plugins/assist-plugin/evals/<suite>/<sample>/` and be committed; the private parts (the reference solution and the hidden test suite) SHALL sit in the gitignored local oracle directory `plugins/assist-plugin/evals/oracle-local/<suite>/<sample>/` under `reference/` and `hidden/`, the private layout the oracle resolver `oracle.js` reads; a README template SHALL accompany the sample and mark it a template excluded from production benchmark scoring. The committed public parts SHALL pass `package-check.js` (no oracle path in the published package, FR-261), and the sample's reference solution SHALL pass its hidden suite on the configured number of consecutive runs (FR-259). The maintainer SHALL author the production set from the sample: 1 to 3 in-house tasks per suite with at least one held out (FR-258, FR-259, FR-281).

#### Scenario: Public parts committed, private parts gitignored

- **GIVEN** the worked-sample task
- **WHEN** the repository is inspected
- **THEN** the sample's `prompt.md`, `task.json`, `rubric.json`, and `graders/` SHALL be committed under `plugins/assist-plugin/evals/<suite>/<sample>/`
- **AND** the sample's reference solution and hidden suite SHALL sit only in the gitignored `plugins/assist-plugin/evals/oracle-local/<suite>/<sample>/`

#### Scenario: Sample marked a template

- **GIVEN** the worked-sample task and its README
- **WHEN** they are read
- **THEN** they SHALL mark the sample a template
- **AND** they SHALL state that it is excluded from production benchmark scoring

#### Scenario: Sample public parts pass the package check

- **GIVEN** a published package file list that holds the sample's committed public parts
- **WHEN** `package-check.js` validates the list
- **THEN** the check SHALL find no oracle path and SHALL report clean

#### Scenario: Sample reference passes its hidden suite

- **GIVEN** the sample's reference solution, its hidden suite, and the configured reference-validation run count
- **WHEN** the harness validates the sample
- **THEN** the reference solution SHALL pass the hidden suite on each consecutive run
- **AND** the harness SHALL admit the sample

#### Scenario: Production set authored from the sample

- **GIVEN** the worked sample as the template
- **WHEN** the maintainer authors the production golden tasks
- **THEN** each suite SHALL hold 1 to 3 in-house tasks
- **AND** at least one task per suite SHALL be held out

### Requirement: Review rounds per covered gate in a gate case

For a gate case, a harness case that reads the Review field of a recorded plan file (a fixture, or the plan file of a real `/do` run that the user names), the harness SHALL report in a gate-case result the number of review rounds of each covered gate, per step and gate, counted from the round rows of the form below, SHALL run no live `/do`, and SHALL set no target on that number.

**Requirement refs:** NFR-048, SC-029, BR-024, FR-330, FR-349 | **Status:** Built (1.17.0) | **Source:** NFR-048 in `docs/requirements/FR-NFR-harness-governance.md`; SC-029 in `BRD-harness-governance.md`; `decisions/20261216-06-scoped-review-gate-case-reads-recorded-plan-file.md`; `plugins/assist-plugin/scripts/eval-harness/gate-rounds.js`; the gate case under `plugins/assist-plugin/evals/gate/`; `plugins/assist-plugin/skills/do/references/plan-format.md` ("Reviewer gate record")

The covered gates and the per-round gate record are defined in spec-orchestration-review-gates.md and spec-reviewer-machinery.md.
The user settled that review rounds are reported with no numeric speed target.

The figures compare releases, each read from the plan file of that release, which the user names because a plan header records no plugin version (plan-format.md, header fields); no regression finding is raised on them, because no target exists.
A covered gate with no round row in any step of the recorded plan file reads "no round data" in the gate-case result, never 0.
The Report Quality Gate is not a covered gate, so the gate-case result lists no round count for it.
The Testing Gate is a covered gate: its rounds come from the round rows `/do` writes for `qa`'s reports (spec-reviewer-machinery.md, Requirement 27).
The harness runs no live `/do`, because a live run stops at plan approval with no user to answer, so the rounds describe the recorded run and the harness measures none of its own (SKL-9).

The gate-case reader reads one fixed round-row form in the step's Review field, defined here once.
From 1.17.0 this form is the per-round statuses row of the reviewer gate record (plan-format.md, "Reviewer gate record"), the round row that spec-reviewer-machinery.md, Requirement 27, and spec-orchestration-review-gates.md, Requirement 21, name.
`/do` writes one such row per round after every pass, the Testing Gate's pass included; the withheld count in it is the one of spec-reviewer-machinery.md (Requirement 27), and the `marked` field holds the markers and answers of spec-orchestration-review-gates.md (Requirement 21).
The per-round statuses row of earlier releases names no step and no gate, so the reader ignores it, and it ignores every other line of the Review field.

| Field | Value |
|---|---|
| step | The id of the plan step (for example `4a`) |
| gate | One of the covered gates, written `Pre-Test`, `Security`, `OWASP for LLM`, `Testing`, `Code Review`, or `Planning Document Review` |
| round | The round number, a positive integer |
| new | The count of findings the round tagged new or fix-induced, as `roundHistory` in `plugins/assist-plugin/hooks/lib/review-gate.js` counts them |
| fix-induced | The count of the fix-induced findings among those counted in `new` |
| fixed, open, withdrawn | The counts of prior findings with each status in the round (a withdrawn finding counts once, as spec-reviewer-machinery.md, Requirement 7 states), or the words `no status data` in all three fields for a round whose report held no statuses (every first round), as `roundHistory` in `plugins/assist-plugin/hooks/lib/review-gate.js` gives null for them, never 0 |
| withheld | The withheld count of the round (at the Code Review Gate, the sum of the lane counts); always 0 at the `Security` and `OWASP for LLM` gates, where every finding is a security finding |
| marked | The finding ids marked `out-of-scope-security` in the round, each followed by the user's answer (`fix`, `fix (unclear answer)`, or `known limitation`) once asked, separated by commas, or `none` when the round has none |
| loopGuard | On a re-review only: `quiet`, `design-pass`, `early-stop`, or `not run` (spec-orchestration-review-gates.md, Requirement 42) |

Each row is its own `- ` list item that starts `- Round:` under the Review field; a row inside a table cell or after other text on a line is not a row.
A re-review row reads `- Round: step 4a; gate Code Review; round 2; new 1; fixed 2; open 0; withdrawn 0; fix-induced 0; withheld 3; marked F-2 fix, F-5; loopGuard quiet`.
A first round ends at the `marked` field and has no `loopGuard` field.
A first round whose report held no statuses reads `- Round: step 4a; gate Pre-Test; round 1; new 3; fixed no status data; open no status data; withdrawn no status data; fix-induced 0; withheld 0; marked none`.
The reader counts a row by its `- Round:` prefix and its step and gate fields, and reads no other field for the count, so a row with no status data or with marked findings counts as one round.
The count of a gate is the number of rows with its step and its gate name, so the counts are per step and gate; a gate that ran in several steps gives one entry for each step.
A plan file written before 1.17.0 holds no row in this form, so every covered gate of it reads "no round data" (SKL-10).

#### Scenario: Rounds reported [NFR-048]

- **GIVEN** a gate case whose recorded plan file holds, in one step's Review field, 3 round rows for the Pre-Test gate and 2 for the Security gate
- **WHEN** the harness reads the plan file and the gate-case result is read
- **THEN** it SHALL state 3 rounds for the Pre-Test gate and 2 for the Security gate

#### Scenario: Rounds per step and gate [NFR-048]

- **GIVEN** a recorded plan file whose step 2 holds 2 round rows for the Security gate and whose step 4a holds 3 round rows for the Security gate
- **WHEN** the harness reads the plan file
- **THEN** the gate-case result SHALL state 2 rounds for the Security gate of step 2 and 3 for the Security gate of step 4a

#### Scenario: Gate with no round data [NFR-048]

- **GIVEN** a gate case whose recorded plan file holds no round row for a covered gate in any step
- **WHEN** the harness writes the gate-case result
- **THEN** the result SHALL read "no round data" for that gate and SHALL NOT read 0

#### Scenario: Plan file from before 1.17.0 [NFR-048]

- **GIVEN** a recorded plan file written before 1.17.0, whose Review fields hold per-round statuses rows in the earlier form, with no step and no gate
- **WHEN** the harness writes the gate-case result
- **THEN** the result SHALL read "no round data" for every covered gate

#### Scenario: Round with no status data or with marked findings [NFR-048]

- **GIVEN** a recorded plan file whose Review field holds, for the Pre-Test gate of step 4a, a first round with `fixed`, `open`, and `withdrawn` reading `no status data` and `marked none`, and a second round whose `marked` field holds a finding id and its answer
- **WHEN** the harness reads the plan file
- **THEN** the gate-case result SHALL state 2 rounds for the Pre-Test gate of step 4a

## Topology

Component topology. The agent renders it with mermaid-cli (`mmdc`), which is available on the maintainer's machine.

![Evaluation benchmark harness topology](spec-evaluation-harness-topology.png)

Render source: [spec-evaluation-harness-topology.mmd](spec-evaluation-harness-topology.mmd). To regenerate: `mmdc -i specs/spec-evaluation-harness-topology.mmd -o specs/spec-evaluation-harness-topology.png`.

## Cloud boundaries

Not applicable: the harness runs on the maintainer's machine or in CI against a local repository and a configured private location; no component spans more than one cloud or region.

## Failure modes

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| Private oracle location unreachable | No run can be scored | The oracle resolver cannot read the configured location | Report an error, score nothing, name the location; do not read as a benchmark score (design-level elaboration of the private-location decision realizing FR-260/FR-261, which do not specify resolution-failure handling) |
| Oracle file leaks into the agent workspace | The agent could read the answer, inflating the score | The pre-run workspace leak check | Abort the run and name the leaked path (FR-260) |
| Oracle path ships in a published package | Secret content is exposed and scores become meaningless | The package-list validation (FR-261) | Fail validation and name the path; keep oracle content only in the private location |
| Sandbox backend absent for a coding case | The agent cannot write or run code | The runner refuses the shell grant (`evals/README.md`, Limits and skills that need care) | Report the run as not-run; exclude it from c and k (FR-264, FR-271) |
| Every coding run reads not-run | k = 0, so c divided by k would divide by zero | The scoring step sees no completed run | Report pass@1 as absent, not 0 (FR-271) |
| Spec reference unreadable or checklist cannot run | The structural score cannot be computed | The structural grader cannot read the reference | Report the run as error; do not report the structural score as 0 (FR-265) |
| Judge model unavailable | No judge score | The judge grader cannot reach the model | Report the judge score as absent; keep the structural score (FR-268, FR-270) |
| Hidden-suite test is flaky | A candidate's score is unstable | Different results on repeated runs of the same candidate | Flag the test flaky, keep it in the result, never skip or retry (FR-287) |
| A suite has no admitted case or no completed run | No suite score | The benchmark section computes over an empty set | Report the suite score as absent; raise no regression finding from an absent score |
| No previous-release scores | No comparison baseline | The benchmark section finds no stored scores | Report no baseline; raise no regression finding (FR-273) |

## Non-functional requirements addressed

| NFR | Target | How this architecture achieves it |
|---|---|---|
| NFR-037 | 100% identical structural score over 10 repeated scorings of one output | The structural grader is deterministic and makes no model call (FR-265); the judge, which is stochastic, is kept out of the structural score |
| NFR-038 | Total model cost (USD) and elapsed time recorded in 100% of run results | The scoring step writes cost and elapsed time into each run result in `evals/results/`; the recorded 8-case run cost about $4.85 in 165 seconds (research report, introduction), and a full run of 10 coding and 10 spec cases at k = 5 is estimated at $25 to $75 (research report, Cost and effort estimate, and a phased rollout), an estimate not measured on this repository |
| NFR-039 | The scoreboard and logs hold 0 reference or output strings | The version-controlled scoreboard (aggregate rows and per-case score records) and the benchmark logs hold scores, identifiers (case id, suite), and versions only. The oracle content (reference solutions and hidden-suite text) is secret and lives only in the private location, never in the published repo. Agent output text stays in the git-ignored `evals/results/` run JSON, which is uncommitted rather than secret. Neither the secret oracle content nor the git-ignored run JSON enters the version-controlled scoreboard |

## Design decisions

| Decision | Options considered | Chosen | Rationale |
|---|---|---|---|
| Where the oracle lives (OQ-15, D-16) | Commit `reference/` under the shipped plugin tree (research report, Harness layout); a separate private repository or configured private path; encrypt in-repo | A separate private location the harness reads at run time | The marketplace repo is published, so committing reference solutions or hidden suites would expose the oracle and break FR-261 and NFR-039. The public repo holds prompts, graders, configuration, and a pointer; the oracle content stays private. That the oracle lives outside the published repo is the settled design decision, which closes the FR-261 in-repo conflict; the concrete private location stays provisional (a local directory now, reached by an environment variable or an uncommitted override, a private repository later; OQ-15, D-16 split) |
| When the benchmark runs (OQ-13) | Run on every release check; run on request only; opt-in CI | On request only (manual or opt-in CI); a plain release check reports the last stored scoreboard and does not auto-run the suites | A full run is estimated at $25 to $75 (BRD A-12, research report, Cost and effort estimate, and a phased rollout), too costly to run on every check (FR-274). FR-250 in `FR-NFR-assist-plugin.md` carries the benchmark-scoreboard section (D-15, FR-273, FR-274): a plain release check reports the last stored scoreboard and runs no suite, and a requested run starts the Group A harness and adds no second runner |
| Judge model family (OQ-16) | A different-family judge; a same-family judge with bias mitigations (FR-282); no judge | A same-family judge with the three FR-282 bias mitigations (candidate-order randomization FR-284, rubric anchoring FR-283, human-agreement check FR-286), plus FR-285 mean-over-runs as variance reduction, not a fourth bias mitigation; a different-family judge is a future enhancement | The plugin's agents run on one vendor's models today, so a second family may be unavailable (OQ-16). The judge stays advisory (FR-279) and never gates a merge, so same-family bias is tolerable with the mitigations. This matches FR-282, which requires the three bias mitigations when the judge shares the agent's model family and the recording of the judge family and the agent family in the result; a different-family judge is a future enhancement, not a requirement of this version (settled design decision) |
| Structural and judge scores combined or separate | One combined quality number; two separate scores | Two separate scores, never averaged (FR-270) | A deterministic floor and a noisy judge measure different things; averaging hides a structural failure behind a judge score (research report, Metrics) |
| One runner or a new one | Build a benchmark runner; reuse `claude plugin eval` and `tests/` | Reuse the existing runner and case layout; add no second runner (FR-263) | The case layout, ablation arms, and `results/` sink already exist (`evals/README.md`); a second runner is parallel infrastructure (research report, Harness layout) |

## Configured values (provisionally settled)

The user provisionally settled these OQ-14 numeric values on 2026-11-26 at the estimates below (`DECISIONS.md`, 2026-11-26, "Settle OQ-14 (provisional) and OQ-15 (local oracle via override) for the benchmark run"; `FR-NFR-harness-governance.md` section 5, "Provisional values (OQ-14)"; `URD-harness-governance.md`, OQ-14). Each value is provisional and revisable with run-to-run variance data, the same treatment as the OQ-17 provisional values; none has an empirical basis yet. Each stays a configured value the harness reads; the loader still errors naming any field that is unset or non-numeric and substitutes no default (`loadConfig` in `config.js`). A scenario in the requirements that shows a figure is an example, not a hard-coded default (A-14).

| Value | Requirement | Provisional setting | Basis |
|---|---|---|---|
| Run count k for pass@1 (`runCount`) | FR-271 | 5 | Provisional, no empirical basis yet. The report's full-run cost estimate assumes k = 5 (research report, Cost and effort estimate, and a phased rollout); larger k costs more, smaller k gives a noisier pass@1 |
| Regression margin (`regressionMargin`) | FR-277 | 0.05 | Provisional, to be revised with data. The margin used in the FR-277 scenario; tune against observed run-to-run variance |
| Reference-solution validation run count (`referenceValidationRuns`) | FR-259 | 3 | Provisional, to be revised with data. The count used in the FR-259 scenario |
| Judge run count (`judgeRuns`) | FR-285 | 3 | Provisional, to be revised with data. The count used in the FR-285 scenario; averaging more runs cuts judge variance at more cost |
| New golden tasks per benchmark release (`newTasksPerRelease`) | FR-281 | 1 per suite | Provisional, to be revised with data. The count of one that FR-281 states as an estimate to confirm |

## Sub-feature breakdown

Not applicable: the harness is one architecture built from the components above; no component needs its own feature-level spec in this release.

## Submodule scope

Not applicable: the repository has no submodules. The private oracle location is a separate store the harness reads, not a submodule of this repository.

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Private oracle location absent or unreadable | Report an error and score nothing | No benchmark score; the error names the location (design-level elaboration of the private-location decision realizing FR-260/FR-261, which do not specify resolution-failure handling) |
| Oracle file in the prepared workspace | Abort the run before it starts | The run does not execute; the report names the leaked path (FR-260) |
| Oracle path in a published package | Fail the package-list validation | The result names the path; the package is not published with oracle content (FR-261) |
| Coding case needs a shell grant and the sandbox backend is absent | Report the run as not-run | The run counts in neither c nor k (FR-264, FR-271) |
| Division by zero in pass@1 (k = 0) | Report pass@1 as absent | pass@1 does not read 0 and the computation never divides by zero (FR-271) |
| Spec reference unreadable or checklist cannot run | Report the run as error | The structural score is not reported as 0 (FR-265) |
| Judge model unavailable | Report the judge score as absent | The structural score stands; the judge is advisory (FR-268, FR-270, FR-279) |
| Flaky hidden-suite test | Flag flaky, keep in the result, never skip or retry | The suite result still counts the test (FR-287) |
| Retry-until-pass configuration | Reject the configuration | The harness does not load a config that hides flakiness (FR-287) |
| Empty suite (no admitted case or no completed run) | Report the suite score as absent | No regression finding from an absent score |
| No previous-release scores | Report no baseline | No regression finding (FR-273) |
| FR-282 alignment (same-family judge) | The harness runs a same-family judge with the three bias mitigations FR-282 requires (candidate-order randomization, rubric anchoring, human-agreement check) | Consistent with FR-282; a different-family judge is a future enhancement, not a requirement of this version |

## Events

Not applicable: the harness writes files (run results, the scoreboard) and a release-check exit code; it emits and consumes no event. This mirrors `release-check.js`, which emits no event (`spec-release-check.md`, Events emitted).

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-254 | Requirement: Golden-task contents and case validation | Test: a complete coding task is accepted; a task with no hidden suite is rejected and names the missing part |
| FR-255 | Requirement: Golden-task contents and case validation | Test: a rubric that separates its two groups is accepted; a mixed rubric is rejected |
| FR-256 | Requirement: Golden-task contents and case validation | Test: an `[AC-n \| spec \| FR-n]`-named test is accepted; an unnamed test rejects the task and names the test |
| FR-257 | Requirement: Contamination controls on golden tasks | Test: complete provenance is accepted; a task with no cutoff is rejected |
| FR-258 | Requirement: Contamination controls on golden tasks; Requirement: Worked-sample task as the golden-task template | Test: an in-house task is accepted; a public-dataset task is rejected; each suite holds 1 to 3 in-house tasks with at least one held out, authored from the sample |
| FR-259 | Requirement: Reference-solution admission; Requirement: Worked-sample task as the golden-task template | Test: a reference that passes 3 of 3 runs is admitted; a reference that fails run 2 is not admitted and names the failing run; the sample is marked a template, its public parts pass the package check, and its reference passes the hidden suite |
| FR-260 | Requirement: Private oracle resolution and withholding; Requirement: Oracle-location resolution from an uncommitted override | Test: the workspace holds no oracle; a leak aborts the run and names the path; an unreachable private location scores nothing (this last case is a design-level elaboration realizing FR-260/FR-261, not stated by either requirement); environment variable and override file resolve the location; with neither and a null committed value the run reports the location as unset and scores nothing; the committed value holds no machine path |
| FR-261 | Requirement: Private oracle resolution and withholding; Requirement: Oracle-location resolution from an uncommitted override; Requirement: Worked-sample task as the golden-task template | Test: a published package holds no oracle path; a package with one fails validation and names the path; the committed `oracleLocation` is a placeholder; the private parts sit only in the gitignored oracle directory |
| FR-262 | Requirement: Coding run scoring by execution and pass@1 | Test: exit 0 scores pass with no model call; exit non-zero scores fail |
| FR-263 | Requirement: Golden-task contents and case validation; Topology | Test: a case with `prompt.md` and `graders/` is listed by `claude plugin eval`; a task with no `graders/` is rejected |
| FR-264 | Requirement: Coding run scoring by execution and pass@1 | Test: no sandbox backend reads not-run and the run counts in neither c nor k; a backend present reads pass or fail |
| FR-265 | Requirement: Spec structural scoring | Test: 8 of 10 items reads 0.8; an unreadable reference reads error and not 0 |
| FR-266 | Requirement: Spec structural scoring | Test: a review-mode item is accepted; an item with no existing source is rejected |
| FR-267 | Requirement: Spec structural scoring | Test: full reference coverage passes; a missing error path fails and names the FR |
| FR-268 | Requirement: Spec judge grading, separation, and bias mitigations | Test: judge off reads structural only; judge on reads both |
| FR-269 | Requirement: Spec judge grading, separation, and bias mitigations | Test: a cleared case is judged; an uncleared case is not judged and judge reads absent |
| FR-270 | Requirement: Spec judge grading, separation, and bias mitigations | Test: two scores are held as two values; a combined field fails validation and names the field |
| FR-271 | Requirement: Coding run scoring by execution and pass@1 | Test: 3 of 5 reads 0.6; every run not-run reads absent, not 0 |
| FR-272 | Requirement: Coding run scoring by execution and pass@1 | Test: a pass@1 value states k, c, and the harness version; a result with no version fails validation |
| FR-273 | Requirement: Benchmark section and release-over-release comparison | Test: a comparison reports current and previous per suite; no previous release reports no baseline and no regression |
| FR-274 | Requirement: Benchmark section and release-over-release comparison | Test: a plain release check does not run the suites; a requested run does |
| FR-275 | Requirement: Benchmark section and release-over-release comparison | Test: a result recording version 1.14.7 is keyed to 1.14.7; a result with no version is refused |
| FR-276 | Requirement: Benchmark section and release-over-release comparison | Test: an aggregate row and a per-case score record exist per suite for a release; a missing row is a finding that names the version |
| FR-277 | Requirement: Benchmark section and release-over-release comparison | Test: a 0.10 drop beyond a 0.05 margin is a regression; a 0.02 drop within it is not |
| FR-278 | Requirement: Benchmark section and release-over-release comparison | Test: per-case scores are stored per release, and the section recomputes each suite score from the stored per-case records over the case ids present in both releases, so an added case and a removed case each stay out of both scores |
| FR-279 | Requirement: Benchmark section and release-over-release comparison | Test: a judge decline alone is advisory; a structural drop beyond the margin is a regression |
| FR-280 | Requirement: Benchmark section and release-over-release comparison | Test: a held-out case is excluded from an ordinary run and included in the release benchmark |
| FR-281 | Requirement: Benchmark section and release-over-release comparison; Requirement: Worked-sample task as the golden-task template | Test: a new case is found in a suite; a suite with no new case gets an advisory note; the maintainer authors the production set from the sample |
| FR-282 | Design decisions; Error handling (FR-282 alignment); Requirement: Spec judge grading, separation, and bias mitigations | Design review: the judge is same-family with the three FR-282 bias mitigations (candidate-order randomization FR-284, rubric anchoring FR-283, human-agreement check FR-286), with FR-285 mean-over-runs as variance reduction, not a fourth mitigation; Test: the run result records the judge family and the agent family; a different-family judge is a future enhancement, not a requirement of this version (consistent with FR-282) |
| FR-283 | Requirement: Spec judge grading, separation, and bias mitigations | Test: a 3-item rubric yields 3 item scores; a single overall score fails validation |
| FR-284 | Requirement: Spec judge grading, separation, and bias mitigations | Test: a pairwise comparison runs both orders and reports their mean; a one-order result fails validation |
| FR-285 | Requirement: Spec judge grading, separation, and bias mitigations | Test: a mean of 0.6, 0.7, 0.8 reads 0.7 with 3 runs stated; a judge score with no run count fails validation |
| FR-286 | Requirement: Spec judge grading, separation, and bias mitigations | Test: a 20-output labeled sample yields a Spearman rho or Cohen kappa; no sample states that no figure exists |
| FR-287 | Requirement: Flaky hidden-suite tests reported, not silenced | Test: a test with different results across runs is flagged flaky and still counts; a retry-until-pass config is rejected |
| NFR-048, SC-029 | Requirement: Review rounds per covered gate in a gate case | The gate-case result's round count per step and covered gate equals the round rows in the recorded plan file's Review field; a gate with no rows, and every gate of a plan file from before 1.17.0, reads "no round data"; a row with no status data or with marked findings counts as one round; the reader counts by the `- Round:` prefix plus step and gate; the harness runs no live `/do` |
| FR-330, FR-349 | Requirement: Review rounds per covered gate in a gate case | Reference only: they define the covered gates and the gate record that the reader counts from; both are verified in spec-reviewer-machinery.md, Requirements 26 and 32 |
| NFR-037 | Requirement: Spec structural scoring; Non-functional requirements addressed | Test: 10 repeated scorings of one output are equal |
| NFR-038 | Non-functional requirements addressed | Test: a completed run result holds total cost and elapsed time |
| NFR-039 | Requirement: Private oracle resolution and withholding; Non-functional requirements addressed; Requirement: Oracle-location resolution from an uncommitted override | Content test: a scoreboard row holds version, suite, and scores only and no hidden-suite text; the committed config holds no machine path or private URL |
| UR-077 | Requirement: Golden-task contents and case validation; Requirement: Contamination controls on golden tasks | The maintainer defines in-house coding and spec golden tasks, each with a reference and a grader |
| UR-078 | Requirement: Coding run scoring by execution and pass@1; Requirement: Spec structural scoring; Requirement: Spec judge grading, separation, and bias mitigations | The maintainer reads pass@1 for coding and a structural score and a separate judge score for specs |
| UR-079 | Requirement: Benchmark section and release-over-release comparison | The maintainer sees at release time whether a suite's score fell against the previous release |
| UR-080 | Requirement: Contamination controls on golden tasks; Requirement: Reference-solution admission; Requirement: Private oracle resolution and withholding; Requirement: Flaky hidden-suite tests reported, not silenced; Requirement: Spec judge grading, separation, and bias mitigations | The maintainer relies on scores not inflated by contamination, overfitting, judge bias, or flaky tests |
| BR-024 | Requirement: Review rounds per covered gate in a gate case | The gate-case result reports the review rounds of each covered gate |
| BR-023 | All Requirements | The business measures the coding and spec-writing agents on in-house golden tasks and tracks the scores release over release |
| SC-023 | Requirement: Spec structural scoring; Requirement: Coding run scoring by execution and pass@1 | 100% identical structural scores over 10 repetitions; every coding run set's pass or fail set by a suite exit code |
| SC-024 | Requirement: Benchmark section and release-over-release comparison | 100% of benchmark releases have a scoreboard row per suite |
| SC-025 | Requirement: Contamination controls on golden tasks; Requirement: Private oracle resolution and withholding | 100% of tasks record provenance, creation date, and cutoff; 0 tasks derived from a public dataset |

## Out-of-scope dependencies

These items this spec names but does not define, so a later spec or delta owns them:

- The release-check wiring of the benchmark section. FR-250 in `FR-NFR-assist-plugin.md` defines it (report the last stored scoreboard, no auto-run, suites on request only through the Group A harness, FR-273 and FR-274; D-15), and the runner spec `spec-release-check.md` owns the section in the `release-check.js` section list. This spec states the section's behavior. The two names are distinct: the Group A benchmark section (FR-273, FR-274) in this spec is the suite runner that runs the coding and spec suites and compares releases when the user requests it; the benchmark scoreboard section of `release-check.js` (FR-250) is the reporting view that shows the last stored scoreboard in a default run and starts the Group A runner only on request (OQ-13 settled).
- FR-282 in the requirements. It requires the three bias mitigations for a same-family judge, which this spec applies, and names a different-family judge a future enhancement, not a requirement of this version. This spec changes no requirement.
- The exact private location (a private repository, a path, or another store) and its access control. The settled decision fixes that the oracle lives outside the published repo and the harness reads it at run time; the concrete location is a configuration value.

## Known limitations

The round count serves a feature that edits `skills/` and `agents/` (FR-343).
This capability adds no accepted bypass route; the table holds two spec-only rows, SKL-9 and SKL-10, which the requirements do not list, so they take IDs the requirements do not use (spec-skills-requirements-specs.md, Requirement: Templates gain the Known limitations section).
Each row names the gate-case reader module as its Anchor, and its requirement is Requirement: Review rounds per covered gate in a gate case.
The feature's other entries are in spec-reviewer-machinery.md, spec-orchestration-review-gates.md, spec-orchestration-dispatch.md, spec-decisions-layout.md, and spec-skills-requirements-specs.md.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-9 | no-live-gate-run | plugins/assist-plugin/scripts/eval-harness/gate-rounds.js | The harness runs no live `/do`, so the rounds of a gate case come only from a recorded plan file and describe that run, not a run the harness made (Requirement: Review rounds per covered gate in a gate case) | A live `/do` run stops at plan approval with no user to answer, so a harness-run gate case could not reach a gate (`decisions/20261216-06-scoped-review-gate-case-reads-recorded-plan-file.md`) |
| SKL-10 | pre-row-form-plan-file | plugins/assist-plugin/scripts/eval-harness/gate-rounds.js | A plan file written before 1.17.0 has no round-row form, so every covered gate of it reads "no round data" (Requirement: Review rounds per covered gate in a gate case) | The reader reads the fixed round-row form only, and the per-round statuses row of an older plan file names no gate, so no round can be assigned to a gate; the form first appears in plan files that `/do` writes from 1.17.0 |
