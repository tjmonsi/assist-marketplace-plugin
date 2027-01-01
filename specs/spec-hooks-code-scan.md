# spec-hooks-code-scan

## Metadata

| Field | Value |
|---|---|
| **Feature** | Insecure generated-code scan, and the shift-left severity-routing mechanism (routing policy, rule-mode store, advisory baseline, and promotion gate) it runs on |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-018, BR-022, UR-062, UR-071, UR-072, FR-220, FR-237, FR-238, FR-239, FR-219, NFR-028, NFR-029, NFR-034, NFR-027, NFR-035, FR-245, NFR-047, FR-327 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths that start with `hooks/`, `scripts/`, or `rules/` are relative to `plugins/assist-plugin/`; the `.agent/` stores resolve against the session's git root. The mechanism is built (harness-governance Tranches 4 and 5).

## Description

`code-scan` is a PreToolUse hook on `Write`, `Edit`, and `MultiEdit` that pattern-matches the written text of a code file against a rule catalog (`hooks/lib/code-rules.js`) and routes each finding through the shared severity policy. The hook is the first blocking-capable check built on the shift-left severity-routing mechanism, so this spec is the home for that mechanism: the pure routing function `route(finding)` (`hooks/lib/severity.js`), the rule-mode store that marks each rule advisory or blocking (`.agent/governance/rule-modes.json`), the advisory baseline and its precision report (`.agent/governance/review-findings.jsonl`, `scripts/label-findings.js`, `scripts/baseline-report.js`), and the promotion gate (`scripts/promote-rule.js`). The goal-hijack guardrail of FR-219 (spec-hooks-goal-guard.md) is the second rule that uses the same mechanism; it references the requirements below.

Release posture is advisory-only. Every rule starts advisory, the caller downgrades a `block-merge` routing to `inline-comment` while a rule is advisory, and the hook records a would-deny finding and allows. The denial (rule id and line) and the fail-closed deny of the code-file class (NFR-028, FR-220 is a member) apply only after a user-run promotion, which no release performs. An absent or malformed rule-mode configuration means advisory for every rule and never fails open into blocking (`DECISIONS.md`, "2026-10-31: Severity policy approved", permits a blocking rule only after the FR-238 advisory baseline).

The severity policy itself is `rules/severity-policy.md` (approved in a decision record, a `decisions/` file or a `DECISIONS.md` entry), a rules document and not part of this feature; this spec cites it as the basis `route(finding)` applies. The hook registration and counts are in spec-hooks-platform.md (Requirement: Hook registration); the rule-mode store's write protection is in spec-hooks-fsa-write-bar.md (Requirement: Rule-mode store protected from subagents).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Event | PreToolUse, matcher `Write\|Edit\|MultiEdit` (spec-hooks-platform.md, Requirement: Hook registration) | Every `Write`, `Edit`, or `MultiEdit` that targets a code file |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Written text and path | Hook input `tool_input` | Text and path | The text the pattern rules read, and the file extension that decides the code-file class |
| Code rules | `hooks/lib/code-rules.js` | Rule catalog | Each rule carries an id, a pattern, a severity, and a confidence; the code-extension set lives here too |
| Rule mode | `.agent/governance/rule-modes.json` | JSON | Advisory or blocking per rule; absent or malformed means advisory |
| Severity policy basis | `rules/severity-policy.md` | Rules document (read by `route`) | CRITICAL, HIGH, MEDIUM, LOW and the block rule (confidence High and severity HIGH or CRITICAL) |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The call is a `Write`, `Edit`, or `MultiEdit` | Matcher and `tool_name` | Not judged |
| The target is a code file | Extension in the code set and not excluded (Requirement: Code-file class and no overlap with prose-gate) | Allowed, not judged |
| Platform preconditions | spec-hooks-platform.md | Fail open |

## Algorithmic steps

Start-to-end flow of one advisory scan. Source: [spec-hooks-code-scan-flow.mmd](spec-hooks-code-scan-flow.mmd).

```mermaid
flowchart TD
  S(["PreToolUse: Write, Edit, or MultiEdit"]) --> C{"Code-file write?<br/>extension in the code set,<br/>not .md/.json/.yaml/.yml/.txt/docs/**"}
  C -->|"no"| OK(["Allow; not judged; no overlap with prose-gate"])
  C -->|"yes"| P["Pattern-match the written text<br/>against hooks/lib/code-rules.js (no model, no network)"]
  P --> M{"A code rule matched?"}
  M -->|"no"| OK
  M -->|"yes"| R["route(finding) in lib/severity.js:<br/>block-merge only at confidence High and<br/>severity HIGH or CRITICAL; else inline-comment or log-only"]
  R --> RM["Read the rule-mode store<br/>.agent/governance/rule-modes.json<br/>(absent or malformed means advisory)"]
  RM --> ADV{"Rule advisory?"}
  ADV -->|"yes (the default)"| REC["Downgrade block-merge to inline-comment;<br/>record a would-deny finding (rule id, severity,<br/>confidence, file:line) to .agent/governance/review-findings.jsonl"]
  REC --> OK
  ADV -->|"blocking (only after a user-run promotion)"| DENY["Deny the write, naming the rule id and line,<br/>when routing is block-merge"]
```

![Code-scan advisory scan flow](spec-hooks-code-scan-flow.png)

**Note:** Rendered with `mmdc -i specs/spec-hooks-code-scan-flow.mmd -o specs/spec-hooks-code-scan-flow.png`. The `.mmd` source is the record; re-render it after any edit.

### Requirement: Advisory scan of a code-file write

The `code-scan` hook SHALL pattern-match the written text of a `Write`, `Edit`, or `MultiEdit` on a code file against the rules of `hooks/lib/code-rules.js` and, while the rule is advisory, SHALL record a would-deny finding (rule id, severity, confidence, and the file and line) to the advisory baseline store and SHALL allow the write; it SHALL deny the write, naming the rule id and line, only for a finding that routes `block-merge` while the rule is blocking, which this release does not enable.

**Requirement refs:** FR-220, FR-238, FR-239, UR-062 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-220 (section 2.7), FR-238 (section 2.25, advisory run); `hooks/code-scan.js`, `hooks/impl/code-scan.js` (`run`, `scanCall`)

In advisory mode the hook records a finding and does not block (FR-238). FR-220 is a `Should` requirement. The scan is pattern-based (rule matching on the written text), imports no model client, and makes no network call, so it fits the per-write budget of NFR-029.

#### Scenario: Injection-prone code recorded, advisory

- **GIVEN** the rule mode is advisory (the default) and a `Write` to `src/db.js` builds an SQL string from request input
- **WHEN** the hook scans the write
- **THEN** the hook SHALL record a would-deny finding naming the rule id and the line to the advisory baseline store
- **AND** the hook SHALL allow the write

#### Scenario: Safe code passes

- **GIVEN** a `Write` to `src/db.js` that uses a parameterized query
- **WHEN** the hook scans the write
- **THEN** no rule SHALL match, the hook SHALL record no finding, and the hook SHALL allow the write

#### Scenario: Denial only when blocking (not this release)

- **GIVEN** a write whose SQL-from-input finding routes `block-merge` and the rule is blocking after a user-run promotion
- **WHEN** the hook scans the write
- **THEN** the hook SHALL deny the write and name the rule id and line
- **AND** this release SHALL enable no blocking, so the rule stays advisory until a user-run promotion

### Requirement: Code-file class and no overlap with prose-gate

The `code-scan` hook SHALL judge only a write whose target has a code extension in the standard set (`js`, `mjs`, `cjs`, `ts`, `tsx`, `jsx`, `py`, `sh`, `bash`, `sql`, `go`, `java`, `rb`, `php`, `pl`, `ps1`), held in `hooks/lib/code-rules.js`, and SHALL NOT judge a write to a `.md`, `.json`, `.yaml`, `.yml`, or `.txt` file or to any path under `docs/`, so it never overlaps `prose-gate`.

**Requirement refs:** FR-220, NFR-029, NFR-027 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-220 (section 2.7), NFR-029 (section 3.1); `CODE_EXTENSIONS` and `isCodeFile` in `hooks/lib/code-rules.js`

The set holds sixteen extensions (`CODE_EXTENSIONS`). The rule catalog (`hooks/lib/code-rules.js`) holds 14 rules, each a `{id, severity, confidence, pattern, needles, fix}` record. A needle pre-filter runs first: a rule names lower-case `needles`, at least one of which must appear in the lower-cased text before any line is matched against that rule, so a file with no SQL word never runs a SQL pattern. The per-write cost is bounded by `MAX_TEXT` 1,000,000 characters (the text is capped), `MAX_LINE` 1000 characters (each line is cut), `MAX_FINDINGS` 10 (the scan stops at ten findings), and `TIME_BUDGET_MS` 15 (the scan stops and returns what it has found) (NFR-029).

The code-extension set is the guarded fail-closed class of NFR-028 (Requirement: Fail-closed class is defined and dormant while advisory). A write outside the set is allowed with no scan, so the hook adds no cost to a prose or data write and `prose-gate` keeps sole ownership of prose files (FR-103, spec-hooks-prose-hooks.md).

#### Scenario: Code file judged

- **GIVEN** a `Write` to `src/app.py`
- **WHEN** the hook evaluates it
- **THEN** the hook SHALL run the pattern scan, because `py` is in the code set

#### Scenario: Prose file not judged

- **GIVEN** a `Write` to `docs/guide.md` and a `Write` to `config/data.json`
- **WHEN** the hook evaluates each
- **THEN** the hook SHALL allow each with no scan, because `.md` and `.json` are excluded and `docs/**` is out of the class

#### Scenario: No overlap with prose-gate

- **GIVEN** a `Write` to a `.md` file that `prose-gate` judges
- **WHEN** both PreToolUse hooks run
- **THEN** `code-scan` SHALL add no decision for that write, so only `prose-gate` judges it

### Requirement: Severity routing policy function

The routing function `route(finding)` in `hooks/lib/severity.js` SHALL be a pure policy function that returns one of `block-merge`, `inline-comment`, or `log-only`, returning `block-merge` only when the finding's confidence is High and its severity is HIGH or CRITICAL under the severity policy, and, while the rule is advisory, the caller SHALL downgrade a `block-merge` routing to `inline-comment` and leave an `inline-comment` or a `log-only` routing unchanged.

**Requirement refs:** FR-239, FR-237, FR-238 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-239 (section 2.26), FR-237 (section 2.24); `hooks/lib/severity.js`; `DECISIONS.md`, "2026-10-30: Severity-policy basis and SARIF writer settled" (the block rule and the four levels)

`route(finding)` reads only the finding's severity and confidence and the fixed policy basis; it makes no I/O, starts no process, and holds no mode. The caller (the `code-scan` hook or the `/do` orchestrator) applies the mode with `applyMode(routing, mode)`: while the mode is not exactly `"blocking"` (advisory, the default) it turns a `block-merge` into `inline-comment` and leaves every other routing unchanged, so only the first row of the policy changes between modes. The severity policy is `rules/severity-policy.md`, approved in a decision record; this function applies its block rule and is the single routing authority the `code-scan` hook, the goal-hijack guardrail (FR-219), and the reviewer-finding routing (spec-orchestration-review-gates.md) share.

Besides `route` and `applyMode`, `hooks/lib/severity.js` exports `parseRuleModes(text)` and `modeOf(modes, ruleId)`, which read the rule-mode store defensively (an absent, malformed, or oddly shaped store, and any value other than `"blocking"`, read as advisory); `labelOf(record)`, which returns a finding's boolean label or null; and `checkFinding(record)`, the single validator every reader and writer of the baseline shares, which normalizes a record of the shape `{id, rule_id, severity, confidence, file, line, timestamp, review_id?, label?}` and returns null for any record that does not match.

#### Scenario: Critical, high confidence routes block-merge

- **GIVEN** a finding with severity CRITICAL and confidence High
- **WHEN** `route(finding)` runs
- **THEN** it SHALL return `block-merge`

#### Scenario: High severity, low confidence does not block

- **GIVEN** a finding with severity HIGH and confidence Low
- **WHEN** `route(finding)` runs
- **THEN** it SHALL return `inline-comment` or `log-only` and SHALL NOT return `block-merge`

#### Scenario: Advisory caller downgrades to inline-comment

- **GIVEN** a finding that `route(finding)` routes `block-merge` and the rule is advisory
- **WHEN** the caller applies the mode
- **THEN** the caller SHALL downgrade the routing to `inline-comment` and record the finding without blocking

### Requirement: Rule-mode store governs advisory versus blocking

The rule-mode store `.agent/governance/rule-modes.json` SHALL hold the advisory or blocking mode of each check, and an absent or malformed store SHALL mean advisory for every rule and SHALL NOT fail open into blocking; a hook, the `/do` orchestrator, or the user-run `scripts/promote-rule.js` MAY write the store, and every subagent SHALL be denied a write to it.

**Requirement refs:** FR-238, FR-245 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-238 (section 2.25), FR-245 (section 2.32); `hooks/lib/rule-mode-store.js`; `DECISIONS.md`, "2026-10-30: Proposed governance file names and store paths approved (PN-8)"

The store is a flat JSON object that maps a rule id to the string `"advisory"` or `"blocking"`. Only the exact value `"blocking"` marks a rule blocking: any other value, a rule the store does not name, a non-object, or malformed JSON reads as advisory (`modeOf`, `parseRuleModes`). The store is the sixth of the six FR-245 protected paths. Its write protection is enforced by `fsa-write-bar` (spec-hooks-fsa-write-bar.md, Requirement: Rule-mode store protected from subagents): a subagent write of the store is denied, while a hook, the orchestrator, or the user-run `promote-rule.js` writes it. The fail-open-into-advisory default is the safe direction: a missing or corrupt store never silently turns a rule blocking, which keeps the advisory-only release from ever denying a write on a store defect.

#### Scenario: Absent store means advisory

- **GIVEN** `.agent/governance/rule-modes.json` does not exist
- **WHEN** the `code-scan` hook reads the mode of its rule
- **THEN** the mode SHALL be advisory, and the hook SHALL record findings and block nothing

#### Scenario: Malformed store means advisory

- **GIVEN** `.agent/governance/rule-modes.json` is invalid JSON
- **WHEN** the hook reads the mode
- **THEN** the mode SHALL be advisory, and the hook SHALL NOT treat the defect as blocking

#### Scenario: Subagent write denied

- **GIVEN** a subagent session with an `agent_id` writes `.agent/governance/rule-modes.json`
- **WHEN** `fsa-write-bar` evaluates it
- **THEN** the write SHALL be denied (spec-hooks-fsa-write-bar.md)

### Requirement: Advisory baseline and precision from user labels

Each advisory finding SHALL be recorded to `.agent/governance/review-findings.jsonl`, the user-run `scripts/label-findings.js` SHALL set a true or false label on each finding, and `scripts/baseline-report.js` SHALL compute the finding counts and the precision over 14 days or 20 reviews, whichever is later, from the user-set labels only; an unlabelled finding SHALL be shown as unlabelled and SHALL NOT be counted as an agent judgment.

**Requirement refs:** FR-238, NFR-034 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-238 (section 2.25), NFR-034 (section 3.5); `scripts/baseline-report.js`, `scripts/label-findings.js`; `DECISIONS.md`, "2026-10-30: Baseline precision labeller settled (PN-3)"

A `label` is a real boolean only: the string `"true"`, a number, or any other non-boolean value reads as unlabelled and is never counted (`labelOf`, NFR-034). `review-findings.jsonl` is not one of the six FR-245 protected paths: it holds advisory findings and the user's labels, and `baseline-report.js` counts only the user-set labels, so an unlabelled or forged finding cannot inflate precision. The 14-day-or-20-review window is an estimate (BRD A-5) until measured. The precision bar for a promotion to blocking is at least 90% (NFR-034, estimate, BRD A-6), checked by `promote-rule.js` (Requirement: Promotion gate), not by the baseline report, which only reports.

#### Scenario: Unlabelled finding is not counted

- **GIVEN** a baseline finding with no user label and an agent judges it true
- **WHEN** `baseline-report.js` computes precision
- **THEN** the report SHALL NOT count the agent's judgment as a label
- **AND** the report SHALL show the finding as unlabelled

#### Scenario: Precision from the user's labels

- **GIVEN** the user has labelled each baseline finding true or false with `label-findings.js`
- **WHEN** `baseline-report.js` runs over a window of at least 14 days or 20 reviews, whichever is later
- **THEN** the report SHALL compute the precision from those labels and list the finding counts

### Requirement: Promotion gate

The `scripts/promote-rule.js` script SHALL refuse a switch of a rule to blocking, in order, with the store-unreadable reason when the existing rule-mode store is not a JSON object (overwriting it would destroy it), the missing-policy reason when no approval record in the per-decision files under `decisions/` or in the frozen `DECISIONS.md` names the policy file's current version, the missing-baseline reason when the rule has no finding, its baseline window is still open, or no finding carries a user label, and the precision reason, with the precision value, when the baseline precision is under 90%.

**Requirement refs:** FR-237, FR-238, NFR-034, NFR-047, FR-327 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-237 (section 2.24), FR-238 (section 2.25), NFR-034 (section 3.5); D-4 (section 4, dependencies table); `decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md`; `decisions/20261223-09-approval-records-parse-each-record-separately.md`; `scripts/promote-rule.js` (`judge`, `readDecisionTexts`)

The approval is matched by the heading pattern and the policy file's current version (its "Policy version" line) in the record body, in the `decisions/` files and the frozen `DECISIONS.md`, so editing the policy raises its version and the old approval no longer covers it (`DECISIONS.md`, "2026-10-30: Severity policy approved"). A new approval cannot go in the frozen `DECISIONS.md` (NFR-047). A severity policy must exist and be approved for the current version before any rule blocks (FR-237); every blocking-capable rule must also have run advisory, produced a baseline, and met the precision bar (FR-238, NFR-034). The 90% bar is an integer comparison (`labelledTrue * 10 >= (labelledTrue + labelledFalse) * 9`), so a precision of exactly 90% passes and no rounding moves a value across the bar. A baseline is complete only when the rule has findings, its window is complete (14 days AND 20 distinct `review_id` values, the later of the two moments), and at least one finding is user-labelled (`baselineFor` and `windowOf`, `scripts/baseline-report.js`). On success the script writes the rule-mode store atomically, through a temporary file in the same directory and a rename. It exits 0 (the rule is blocking, switched now or already blocking), 1 (refused, reason printed), or 2 (cannot run: bad arguments, an unknown project root, or an unreadable or unwritable file). `promote-rule.js` is the only writer of a blocking mode in the rule-mode store, and running it is a user-run operation.

The sources are each file directly in `decisions/` whose name matches the decision-id format `YYYYMMDD-NN-slug.md` (spec-decisions-layout.md, Decision-id format), `decisions/index.md` excluded, and the frozen `DECISIONS.md`.
A file in `decisions/` whose name does not match the format is ignored and never read.
An approval record is a `## YYYY-MM-DD: Severity policy approved` heading line outside a fenced block, with a body that ends at the next `## ` heading or at the end of its own text and that names `severity-policy.md` and the policy file's current version token; a heading inside a fenced block stays ignored.
Each source is parsed on its own: no approval body runs into another file, and the fence state resets at the start of each text.
The latest approval that names the current version wins (the later heading date, then the later text in the list, then the later position in its text); an approval that names only an older version refuses with the missing-policy reason.
A migrated `decisions/` copy that duplicates a `DECISIONS.md` approval gives the same outcome as one approval.
With no `decisions/` folder the script reads `DECISIONS.md` alone; with a `decisions/` folder and no `DECISIONS.md` it reads `decisions/` alone; with neither it refuses with the missing-policy reason.
A matching file that cannot be read stops the script as cannot-run with exit 2, and the script writes nothing.
A `decisions/` path that exists but cannot be listed, or is not a directory, also stops the script with exit 2, and the script writes nothing.
A symlinked `decisions` path or record, more than 10,000 matching files, or more than 16 MiB of records in total also stops it with exit 2.
The reader passes `judge()` a list of texts, `DECISIONS.md` first and then each matching file in file-name order, as `inputs.decisionsText`; `judge()` still accepts one text, which it treats as a list of one, and stays pure.
The missing-policy refusal message names both places looked in, `decisions/` and `DECISIONS.md`.
The header comments of `promote-rule.js` name a `decisions/` record as the place a new approval goes.
A new approval is `decisions/YYYYMMDD-NN-severity-policy-approved.md`, written only by the user or the orchestrator (spec-decisions-layout.md).

#### Scenario: Policy missing refuses the switch

- **GIVEN** no approval record in `decisions/` or `DECISIONS.md` matches the approval heading for the policy's current version
- **WHEN** a rule is switched to blocking through `promote-rule.js`
- **THEN** the switch SHALL be refused with the missing-policy reason

#### Scenario: No baseline refuses the switch

- **GIVEN** an approved policy and no baseline report for the rule
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the missing-baseline reason

#### Scenario: Low precision refuses the switch

- **GIVEN** an approved policy, a baseline report, and a baseline precision of 70% from the user's labels
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the precision value

#### Scenario: Unreadable store refuses the switch

- **GIVEN** an approved policy, a complete baseline above 90%, and a `.agent/governance/rule-modes.json` that is not a JSON object
- **WHEN** a rule is switched to blocking through `promote-rule.js`
- **THEN** the switch SHALL be refused with the store-unreadable reason, and the store SHALL be left unchanged

#### Scenario: Exactly 90% passes

- **GIVEN** an approved policy, a complete baseline, and a precision of exactly 90% from the user's labels
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be allowed, because the bar is an integer comparison and 90% is not under 90%

In every scenario below the rule has a complete baseline with a precision at or above 90%, so only the policy check decides the outcome.

#### Scenario: Policy approved

- **GIVEN** the policy file states version `draft-3` and an approval record names `severity-policy.md` and `draft-3`
- **WHEN** a rule is switched to blocking through `promote-rule.js`
- **THEN** the switch SHALL succeed and the script SHALL exit 0

#### Scenario: Policy approved in a decisions file

- **GIVEN** the policy file states version `draft-3`, `DECISIONS.md` approves only `draft-2`, and `decisions/20261223-09-severity-policy-approved.md` holds the heading `## 2026-12-23: Severity policy approved`, the line `Policy version: draft-3`, the policy path, and `Approved by: user`
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL succeed and the script SHALL exit 0

#### Scenario: Decisions folder without DECISIONS.md

- **GIVEN** the project holds a `decisions/` folder with an approval record naming the current policy version and holds no `DECISIONS.md`
- **WHEN** a rule is switched to blocking
- **THEN** the script SHALL read `decisions/` alone and the switch SHALL succeed

#### Scenario: No decisions folder

- **GIVEN** the project holds no `decisions/` folder and `DECISIONS.md` alone holds the approval of the current policy version
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL succeed

#### Scenario: Unreadable approval record

- **GIVEN** `decisions/20261223-09-severity-policy-approved.md` exists and cannot be read
- **WHEN** a rule is switched to blocking
- **THEN** the script SHALL exit 2 and SHALL leave `.agent/governance/rule-modes.json` unchanged

#### Scenario: Decisions path that cannot be listed

- **GIVEN** `decisions` exists in the project root as a regular file, or as a directory that cannot be listed
- **WHEN** a rule is switched to blocking
- **THEN** the script SHALL exit 2 and SHALL leave `.agent/governance/rule-modes.json` unchanged

#### Scenario: Approval body ends at its own file

- **GIVEN** the policy file states version `draft-4`, `decisions/20261223-01-severity-policy-approved.md` approves `draft-3`, and a later file `decisions/20261223-02-policy-note.md` holds no `## ` line and names `severity-policy.md` and `draft-4`
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the missing-policy reason, because the `draft-3` approval body ends at the end of its own file

#### Scenario: Misnamed decisions file

- **GIVEN** the only approval of the current policy version is in `decisions/severity-policy-approved.md`, whose name does not match `YYYYMMDD-NN-slug.md`
- **WHEN** a rule is switched to blocking
- **THEN** the script SHALL ignore the file and SHALL refuse the switch with the missing-policy reason

#### Scenario: Approval for an older version only

- **GIVEN** the policy file states version `draft-3` and every approval record in `decisions/` and `DECISIONS.md` names `draft-2`
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the missing-policy reason

#### Scenario: Migrated duplicate

- **GIVEN** a migrated `decisions/` record duplicates the `DECISIONS.md` approval of the current policy version
- **WHEN** a rule is switched to blocking
- **THEN** the outcome SHALL be the same as with the `DECISIONS.md` approval alone: the switch succeeds with exit 0

#### Scenario: Heading inside a fenced block

- **GIVEN** the only approval heading for the current version sits inside a fenced block of a `decisions/` file
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the missing-policy reason

#### Scenario: Policy missing

- **GIVEN** neither `decisions/` nor `DECISIONS.md` exists in the project
- **WHEN** a rule is switched to blocking
- **THEN** the switch SHALL be refused with the missing-policy reason
- **AND** the refusal message SHALL name both `decisions/` and `DECISIONS.md` as the places looked in

### Requirement: Promotion is a user-run operation and this release enables no blocking

This release SHALL build the severity-routing, baseline, and promotion mechanism only and SHALL enable no blocking; `scripts/promote-rule.js` SHALL be the user-run operation that switches a rule to blocking, and both FR-219 (the goal-hijack guardrail) and FR-220 (the code scan) SHALL ship advisory-only.

**Requirement refs:** FR-238, FR-219, FR-220 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-238 (section 2.25); `scripts/promote-rule.js`; `plugins/assist-plugin/docs/PROMOTION_RUNBOOK.md`

The rule-mode store defaults every rule to advisory (Requirement: Rule-mode store governs advisory versus blocking), so a fresh install enforces no severity-based deny. Promotion of FR-219 and FR-220 to blocking is run by the user (`plugins/assist-plugin/docs/PROMOTION_RUNBOOK.md`) after the baseline period (14 days or 20 reviews, whichever is later) and a precision at or above 90%; for FR-219 the `PostToolUse` output shape that withholds a result is confirmed before the switch (spec-hooks-goal-guard.md). This spec builds the mechanism; it enables no rule.

#### Scenario: Fresh install enforces no severity deny

- **GIVEN** a fresh install with no rule-mode store
- **WHEN** a code-file write matches a HIGH-severity rule
- **THEN** the hook SHALL record the finding and allow the write, because every rule is advisory

#### Scenario: Promotion is user-run

- **GIVEN** the mechanism is built
- **WHEN** no user has run `promote-rule.js`
- **THEN** no rule SHALL be blocking, and neither FR-219 nor FR-220 SHALL deny a call on severity

### Requirement: Fail-closed class is defined and dormant while advisory

The `code-scan` hook SHALL define its NFR-028 guarded fail-closed class as a write of a code file (the code-extension set of Requirement: Code-file class and no overlap with prose-gate), and the fail-closed denial of that class SHALL be dormant while the rule is advisory and SHALL activate only after the user-run promotion; while advisory, an evaluation error or a timeout SHALL let the write proceed and SHALL record the failure in `hook-health.jsonl`; an unreadable or malformed rule-mode store SHALL read as advisory, with no `hook-health.jsonl` record (the health check reports a store the strict parser rejects, FR-249).

**Requirement refs:** NFR-028, FR-220 | **Status:** Built | **Source:** FR-NFR-harness-governance.md NFR-028 (section 3.2), FR-220 (section 2.7); `failClosedFor` and `blockingFailClosedFor` in `hooks/impl/code-scan.js`; `DECISIONS.md`, "2026-10-28: Compliance profile flags, enforced by default" (D-1)

FR-220 is a member of the NFR-028 security-critical class (spec-hooks-platform.md, Requirement: Failure path). The fail-closed denial of that class is held until promotion, because the release is advisory-only and an absent or malformed rule-mode configuration means advisory (Requirement: Rule-mode store governs advisory versus blocking; the advisory-baseline-first mandate of FR-238 governs when any denial, fail-closed or routine, turns on). The activation path is Requirement: Fail-closed activation when the rule is promoted to blocking.

#### Scenario: Advisory error lets the write proceed

- **GIVEN** the rule is advisory and the scan throws or times out while judging a code-file write
- **WHEN** the hook returns
- **THEN** the hook SHALL let the write proceed and SHALL record the failure in `hook-health.jsonl`

### Requirement: Fail-closed activation when the rule is promoted to blocking

While the rule-mode store `.agent/governance/rule-modes.json` marks at least one code rule `"blocking"`, set by a user-run promotion, the `code-scan` hook SHALL deny a code-file write that has a finding of a blocking rule routing `block-merge`, naming the rule id and line, and SHALL deny a code-file write when it errors or times out after it has parsed its input while judging that write (fail closed for the code-file class, NFR-028); when the store is absent, unreadable, malformed, or marks no code rule blocking, the hook SHALL stay advisory, record a would-deny finding and allow, and fail open.

**Requirement refs:** FR-220, FR-238, NFR-028 | **Status:** Built | **Source:** FR-NFR-harness-governance.md FR-220 (section 2.7), NFR-028 (section 3.2); `DECISIONS.md`, "2026-11-13: Harness-governance Tranche 5 (control register) approved for build, with FR-219 wiring and a release" (choice 3); `blockingFailClosedFor` and `main` in `hooks/impl/code-scan.js`

The hook runs on one runtime in both modes, `health.transform`, and passes it the classifier `blockingFailClosedFor(input)`, which is true for a code-file write (`failClosedFor(input)`) while the store marks at least one code rule blocking. The mode is chosen from the parsed input, not at start-up, because the store lives under the project root that only the input's `cwd` names. In the fail-closed state an evaluation error, an uncaught exception, an unhandled rejection, or a timeout denies the write (the PreToolUse deny, exit 0), and the failure is noted in `hook-health.jsonl` with a decision record under the rule id `code-scan.fail-closed`. A write outside the code set, input that cannot be read or parsed, a disabled hook, and a mode that cannot be read still proceed. Promotion is the user-run `scripts/promote-rule.js` (Requirement: Promotion gate); no release performs one, so the code scan ships advisory-only.

#### Scenario: Blocking rule denies a block-merge finding

- **GIVEN** a user-run promotion marked the code-scan rule blocking and a `Write` to `src/db.js` builds an SQL string from request input whose finding routes `block-merge`
- **WHEN** the hook scans the write
- **THEN** the hook SHALL deny the write and name the rule id and line

#### Scenario: Blocking evaluation error denies the code-file write

- **GIVEN** the code-scan rule is blocking and the scan throws or times out while judging a write to `src/app.py`
- **WHEN** the hook returns
- **THEN** the hook SHALL deny the code-file write, because `blockingFailClosedFor(input)` is true for that write

#### Scenario: Non-promoting store keeps the hook advisory

- **GIVEN** the rule-mode store is absent, malformed, or does not mark the code-scan rule `"blocking"`
- **WHEN** a code-file write matches a HIGH-severity rule
- **THEN** the hook SHALL record a would-deny finding and allow the write
- **AND** an evaluation error on that write SHALL let the write proceed (fail open)

### Requirement: No write tools, no new grant, and a self-test

The `code-scan` hook SHALL hold no write tools, SHALL introduce no new unscoped `Bash` grant, and SHALL ship a self-test corpus with a known-prohibited sample (an SQL string built from request input) and a known-safe sample (a parameterized query), reported through `/assist-plugin:health`.

**Requirement refs:** NFR-027, NFR-035, NFR-029 | **Status:** Built | **Source:** FR-NFR-harness-governance.md NFR-027 and NFR-029 (section 3.2 and 3.1), NFR-035 (section 3.3); the `code-scan` corpus in `hooks/impl/health-check.js`

The hook ships an ES5 entry file, an explicit short `timeout` in `hooks.json` for the NFR-029 budget, and a self-test corpus reported through `/assist-plugin:health` (NFR-035; spec-hooks-health-check.md, Requirement: Self-tests). The per-write cost stays within the NFR-029 budget (at most 30 ms added at the median, 150 ms total), confirmed by measurement; a heavier scan would need a revised budget (FR-220 Constraint).

#### Scenario: Guard holds no write tools

- **GIVEN** the `code-scan` hook and its registration
- **WHEN** a reviewer reads its implementation
- **THEN** it SHALL write no file through a tool and SHALL add no unscoped `Bash` grant

#### Scenario: Self-test corpus

- **GIVEN** the `code-scan` self-test with an SQL-from-input sample and a parameterized-query sample
- **WHEN** the health check runs
- **THEN** the SQL-from-input sample SHALL produce a would-deny finding and the parameterized-query sample SHALL produce none

## Business rules

| Rule ID | Rule | Traces to | Applied at |
|---|---|---|---|
| RULE-001 | Advisory mode records a would-deny finding and blocks nothing | FR-220, FR-238 | Requirement: Advisory scan of a code-file write |
| RULE-002 | Only a code-file write is judged; prose and data files stay with `prose-gate` | FR-220, NFR-029 | Requirement: Code-file class and no overlap with prose-gate |
| RULE-003 | `route(finding)` blocks only at confidence High and severity HIGH or CRITICAL; while advisory the caller downgrades `block-merge` to `inline-comment` | FR-239, FR-237 | Requirement: Severity routing policy function |
| RULE-004 | An absent or malformed rule-mode store means advisory and never fails open into blocking | FR-238, FR-245 | Requirement: Rule-mode store governs advisory versus blocking |
| RULE-005 | Precision is computed from the user's labels only; an unlabelled finding is never counted | FR-238, NFR-034 | Requirement: Advisory baseline and precision from user labels |
| RULE-006 | A switch to blocking is refused without an approval record (a `decisions/` file or a `DECISIONS.md` entry) of the policy's current version, a baseline, and precision at or above 90% | FR-237, FR-238, NFR-034 | Requirement: Promotion gate |
| RULE-007 | The fail-closed deny of the code-file class is dormant while advisory and activates only at promotion | NFR-028, FR-220 | Requirement: Fail-closed class is defined and dormant while advisory |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Written text of a code file | Pattern-match against `code-rules.js` | A finding (rule id, severity, confidence, file:line), or none | No model, no network |
| A finding | `route(finding)` then the mode | `block-merge`, `inline-comment`, or `log-only`, with `block-merge` downgraded to `inline-comment` while advisory | `lib/severity.js` and the rule-mode store |
| An advisory finding | Append to `review-findings.jsonl` | A baseline record `{id, rule_id, severity, confidence, file, line, timestamp, review_id}` awaiting a user label; `review_id` is the session id, so a session counts as one review | Not an FR-245 protected path. The record holds the path relative to the project root and the line number, never the matched text, the written text, or a prompt (NFR-031) |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Would-deny finding | `review-findings.jsonl` line | A rule matched; advisory mode blocks nothing |
| No stdout | Exit 0 | A code-file write proceeds in advisory mode; a non-code write is not judged |
| Deny JSON | PreToolUse output | Only after promotion, for a `block-merge` finding on a blocking rule, or a failed scan of a code-file write while a code rule is blocking |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Scan throws, times out, or cannot read its rules while advisory | Platform failure path; record in `hook-health.jsonl` | The write proceeds (fail open while advisory) |
| Rule-mode store absent or malformed | Treat as advisory | The write proceeds; no store defect turns a rule blocking |
| Baseline append fails | Record the failure in `hook-health.jsonl` | The write proceeds; no finding is stored |
| Scan error or timeout while a code rule is blocking | Fail closed for the code-file class | The write is denied |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| Would-deny finding | `{id, rule_id, severity, confidence, file, line, timestamp, review_id}` | `baseline-report.js`, `label-findings.js` | A code rule matched in advisory mode |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| PreToolUse (`Write`, `Edit`, `MultiEdit`) | Claude Code | `tool_input` text and path | Code-file check, pattern scan, advisory record |

## Sub-feature breakdown

Not applicable: a leaf feature of spec-hooks-platform.md. The severity-routing mechanism (`route`, the rule-mode store, the baseline, and the promotion gate) is documented here because the `code-scan` hook is its first consumer; the goal-hijack guardrail (FR-219) references these requirements.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Per-write cost (NFR-029) | At most 30 ms added at the median, 150 ms total | An explicit short `timeout` in `hooks.json`; a pattern-match pass over the written text, no model and no network; a non-code write returns before any scan |

## Known limitations

`scripts/promote-rule.js` is the gate that switches the `code-scan` and `goal-guard` hooks to blocking, so FR-343 requires this section.
The rows are spec-only: the requirements hold no such entries.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| SKL-1 | CWE-345 | plugins/assist-plugin/scripts/promote-rule.js | The check matches record text and verifies no author, so a main-session write of a `decisions/` file with the approval heading, the current version, and `Approved by: user` passes the policy check without a user approval | Every subagent is denied `decisions/**` (FR-328), the orchestrator writes a record only on the user's approval, `DECISIONS.md` carried the same trust before, and the baseline and precision checks still gate the switch |
| SKL-3 | approval-revocation-not-read | plugins/assist-plugin/scripts/promote-rule.js | A later record that withdraws an approval is not read, so an approval of the current version stays in force until the version changes | The user withdraws an approval by editing the policy, which raises its version (FR-237 Origin), and promotion is a user-run step |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-220 | Requirement: Advisory scan of a code-file write; Requirement: Code-file class and no overlap with prose-gate | SQL-from-input sample records a would-deny and allows; a parameterized sample records none; a `.md` and a `.json` write are not judged; `CODE_EXTENSIONS` holds sixteen extensions, `jsx` included; 14 rules; the needle pre-filter and the `MAX_TEXT`, `MAX_LINE`, `MAX_FINDINGS`, and `TIME_BUDGET_MS` budgets (`tests/hooks/code-scan.test.js`) |
| FR-239, FR-237, FR-238 | Requirement: Severity routing policy function | CRITICAL and High routes `block-merge`; HIGH and Low routes `inline-comment` or `log-only`; the advisory caller downgrades `block-merge` to `inline-comment`; `route`, `applyMode`, `parseRuleModes`, `modeOf`, `labelOf`, and `checkFinding` are exported and pure; the store is a flat map and only `"blocking"` marks a rule blocking (`tests/hooks/severity.test.js`) |
| FR-238, FR-245 | Requirement: Rule-mode store governs advisory versus blocking | An absent or malformed store reads advisory; a subagent write is denied (spec-hooks-fsa-write-bar.md) |
| FR-238, NFR-034 | Requirement: Advisory baseline and precision from user labels | An unlabelled finding is shown unlabelled and not counted; precision is computed from the user's labels (`tests/scripts/baseline-report.test.js`) |
| FR-237, FR-238, NFR-034, D-4 | Requirement: Promotion gate | A switch is refused with the store-unreadable, missing-policy, missing-baseline, or precision reason; exactly 90% passes; the three-part baseline-complete test; the atomic write and exit codes 0/1/2; approval in `decisions/`, in `DECISIONS.md`, and in `decisions/` with no `DECISIONS.md`; neither source; unreadable record (exit 2, store unchanged); unlistable or non-directory `decisions` path (exit 2, store unchanged); symlinked `decisions` path or record, more than 10,000 matching files, or more than 16 MiB in total (exit 2, store unchanged); approval body ending at its own file; misnamed file; older version only; migrated duplicate; fenced heading; the refusal text naming both places; a `judge()` unit case with a single text and one with a list of texts (`tests/scripts/promote-rule.test.js`, `tests/scripts/promote-rule-approval-records.test.js`, `tests/scripts/promote-rule-unreadable-records.test.js`) |
| FR-238, FR-219, FR-220 | Requirement: Promotion is a user-run operation and this release enables no blocking | A fresh install enforces no severity deny; no rule is blocking without a user-run promotion |
| NFR-028, FR-220, FR-238 | Requirement: Fail-closed class is defined and dormant while advisory; Requirement: Fail-closed activation when the rule is promoted to blocking | An advisory evaluation error lets the write proceed; a blocking store denies a `block-merge` finding and a failed scan; no promotion is performed, so the default stays advisory (`tests/hooks/code-scan.test.js`, `tests/hooks/code-scan-failclosed.test.js`) |
| NFR-047 | Requirement: Promotion gate | `git diff <freeze-commit> -- DECISIONS.md` prints nothing |
| NFR-027, NFR-035, NFR-029 | Requirement: No write tools, no new grant, and a self-test | Tool review; the self-test corpus reports through `/assist-plugin:health`; the per-write budget holds |
