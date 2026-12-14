# spec-document-budget-check

## Metadata

| Field | Value |
|---|---|
| **Feature** | Advisory document-budget check for chain documents |
| **Parent feature** | spec-orchestration-review-gates.md |
| **Sub-features** | None |
| **Requirement refs** | UR-006, UR-013, UR-071, FR-060, FR-321, FR-322, NFR-029, NFR-043, NFR-045 |
| **Feature type** | Functionality |
| **Status** | Draft |

Status values: Draft, Review, Approved, Implemented.

Baseline: PLANNED, no release number (`docs/requirements/FR-NFR-assist-plugin.md:5476`, section C.15).
Paths that start with `skills/`, `hooks/`, or `scripts/` are relative to `plugins/assist-plugin/`; paths that start with `docs/`, `specs/`, or `.agent/` are relative to the repository root.
The algorithm of this check lives in [design-document-budget-check.md](design-document-budget-check.md); this spec holds the behaviour and the scenarios and does not restate the algorithm (FR-324).

## Description

The document-budget check measures each chain document a planning gate reviews against three budgets: a line budget, a token budget, and a per-line character budget (FR-321).
It runs inside the Planning Document Review Gate (FR-060; spec-orchestration-review-gates.md, Requirement: Choose the gate by artifact type) and never blocks a write or fails a step (FR-321).
The token budget decides whether a chain document is routed to a split before `/do` dispatches review for it; the line count and the per-line character flag are informational only (FR-321).
The three budgets live in one version-controlled configuration file so a maintainer tunes them in a commit (FR-321).
A PreToolUse hook form of the check is added only after its added per-write cost is measured within the NFR-029 budget and a user runs `scripts/promote-rule.js` for it (FR-322, NFR-043); this release ships the advisory gate check only.
The feature exists so a chain document that would exceed the context budget is caught and split before it reaches a reviewer, reducing the review and build cost a long document carries (UR-006, UR-013).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Called by feature | Planning Document Review Gate | `/do` is about to review a chain document (requirements, spec, or task plan) |
| Later release | PreToolUse hook on a write | Only after the measurement and promotion of FR-322 |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Chain document text | The file the gate reviews | Markdown | Read once per gate pass |
| Line budget, token budget, per-line character budget | The configuration file `plugins/assist-plugin/rules/document-budgets.json` | JSON | Version-controlled at a tracked path outside `.agent/`; read before the check runs |
| Budget starting values | This spec, Requirement: Budget values are a tunable starting proposal | Numbers | A proposal, not a measured bar |

## Configuration file

The three budgets live in `plugins/assist-plugin/rules/document-budgets.json`, a version-controlled file committed with the repository (FR-321).
The file sits beside the tracked `plugins/assist-plugin/rules/severity-catalog.yaml` and outside `.agent/`, which `.gitignore` excludes whole, so a commit tracks the file and it needs no gitignore exception.
It is a committed configuration file that the maintainer edits, not the git-ignored findings artifact of FR-317.
The `.agent` hygiene finding of FR-253 does not apply to it, because its path is outside `.agent/`.
The schema is one JSON object with a `documents` key whose value holds one entry per document kind, each with `lineBudget`, `tokenBudget`, and `perLineCharBudget` integer fields.

```json
{
  "documents": {
    "spec": { "lineBudget": 400, "tokenBudget": 8000, "perLineCharBudget": 400 },
    "design": { "lineBudget": 600, "tokenBudget": 12000, "perLineCharBudget": 400 },
    "task-plan": { "lineBudget": 300, "tokenBudget": 6000, "perLineCharBudget": 400 }
  }
}
```

A missing or malformed file makes the check report that it could not read the budgets and block nothing (FR-321).

### Requirement: Document-budget check runs inside the planning gate and never blocks

The `/do` skill SHALL run the document-budget check on each chain document the Planning Document Review Gate reviews, and the check SHALL report its flags without blocking the write, failing the step, or ending the gate.

**Requirement refs:** FR-321, FR-060, NFR-045 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5640-5681` (FR-321)

The check reports three independent flags: a line flag, a token flag, and a per-line character flag.
A flag is advisory: it changes no step Status and no gate verdict, and the gate's two-approval rule of FR-055 (spec-orchestration-review-gates.md, Requirement: End a code or planning gate at two approvals or ten iterations; NFR-044) is unchanged by it.
The one effect a flag has is the token flag's routing to a split, stated in the next requirement.

#### Scenario: Within every budget

- **GIVEN** a chain document inside its line, token, and per-line character budgets
- **WHEN** the planning gate runs the check
- **THEN** the check SHALL report no flag and SHALL change no step Status or gate verdict

#### Scenario: Over the line budget only

- **GIVEN** a chain document over its line budget and inside its token budget
- **WHEN** the planning gate runs the check
- **THEN** the check SHALL report the line count as informational and `/do` SHALL NOT require a split

#### Scenario: Over the per-line character budget

- **GIVEN** a chain document with one line over the per-line character budget and inside its token budget
- **WHEN** the planning gate runs the check
- **THEN** the check SHALL report an advisory flag naming that line and SHALL block nothing

### Requirement: The token budget routes a document to a split before review

The `/do` skill SHALL, when the token budget flags a chain document, have the document split before it dispatches review for that document, and the line and per-line character flags SHALL NOT by themselves trigger a split.

**Requirement refs:** FR-321, UR-006 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5643-5666` (FR-321, the token-governs and split statements)

The split is guidance, not a hard failure: the token flag routes the document to a split before review, and the gate itself still never blocks or fails on the flag (FR-321).
A split follows the one-file-per-feature rule of the `spec-from-requirements` skill (spec-skills-requirements-specs.md) and the per-capability design-reference convention of FR-324, which moves algorithm detail out of the spec and into `specs/design-<capability>.md`.

#### Scenario: Over the token budget

- **GIVEN** a chain document over its token budget
- **WHEN** the planning gate runs the check
- **THEN** the check SHALL flag it and `/do` SHALL have it split before it dispatches review for it

#### Scenario: Line over budget but token within budget

- **GIVEN** a chain document over its line budget and inside its token budget
- **WHEN** the planning gate runs the check
- **THEN** `/do` SHALL dispatch review without a split, because the line flag does not trigger a split

### Requirement: Token count by the characters-over-four estimate

The document-budget check SHALL count a document's tokens as its character count divided by four, an estimate, and SHALL label the token figure an estimate.

**Requirement refs:** FR-321, NFR-045 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5648-5649` (FR-321 names the estimate); NFR-026 and NFR-004 set the precedent (`:5944`, `:5941`)

The estimate is the same characters-over-four method NFR-026 and NFR-004 use (`docs/requirements/FR-NFR-assist-plugin.md:5944`, `:5941`), chosen because the check is advisory and needs no exact tokenizer.
The exact count method, the fenced-block handling, and the per-line character measurement are in [design-document-budget-check.md](design-document-budget-check.md).

#### Scenario: Token estimate from characters

- **GIVEN** a chain document of 32,000 characters and a token budget of 8,000
- **WHEN** the check estimates the token count
- **THEN** the estimate SHALL be about 8,000 (32,000 divided by 4), labeled an estimate, and the document SHALL sit at the budget

### Requirement: Budget values are a tunable starting proposal

The document-budget configuration SHALL ship with a starting proposal of a spec budget of about 400 lines and 8,000 tokens, a design-reference budget of about 600 lines and 12,000 tokens, a task-plan budget of about 300 lines and 6,000 tokens, and a per-line character budget of 400 characters outside tables, and these values SHALL be a tunable starting proposal, not a measured bar.

**Requirement refs:** FR-321, NFR-045 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5648` (FR-321 leaves the values to the spec step); the values are the spec step's reasoned proposal and are marked tunable

The per-line character budget applies outside Markdown table rows, because the one-item-per-line rule of NFR-045 exempts a table row and a table row can exceed 400 characters without a sentence running long.
A maintainer changes a value in `plugins/assist-plugin/rules/document-budgets.json` in a commit; the check reads the new value on its next run (FR-321).

#### Scenario: Budgets read from the config

- **GIVEN** the configuration file sets a lower token budget in a commit
- **WHEN** the check runs on the same document
- **THEN** the check SHALL judge the document against the new budget

#### Scenario: Table row exempt from the per-line character budget

- **GIVEN** a Markdown table row of 520 characters in a chain document
- **WHEN** the check measures per-line characters
- **THEN** the check SHALL NOT flag the table row, because the per-line character budget applies outside tables

### Requirement: A missing or malformed configuration blocks nothing

The document-budget check SHALL, when its configuration file is missing or malformed, report that it could not read the budgets and SHALL NOT block the gate.

**Requirement refs:** FR-321, NFR-029 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5678-5681` (FR-321, scenario Config unreadable)

#### Scenario: Config unreadable

- **GIVEN** the configuration file is missing or holds invalid JSON
- **WHEN** the planning gate runs the check
- **THEN** the check SHALL report that it could not read the budgets and SHALL NOT block the gate

### Requirement: The hook form follows measurement and promotion

The plugin SHALL add a PreToolUse hook form of the document-budget check only after the check's median added cost per write is measured within the NFR-029 budget of 30 ms added per write and 150 ms total per write, and a user runs `scripts/promote-rule.js` for it; the hook form SHALL follow the advisory-then-promote path of `code-scan` and `goal-guard`, where an absent or malformed rule-mode store means advisory.

**Requirement refs:** FR-322, NFR-029, NFR-043 | **Status:** PLANNED | **Source:** `docs/requirements/FR-NFR-assist-plugin.md:5683-5711` (FR-322); `:6177` (NFR-043); FR-238 and NFR-029 in `FR-NFR-harness-governance.md`

The advisory gate check of the requirements above ships first; the hook form is a later step gated on a measurement and a promotion (FR-322).
The measurement is the NFR-008 method: the median wall-clock time of 20 runs on a fixed input (NFR-043; `docs/requirements/FR-NFR-assist-plugin.md:6177`).
No measurement of this check exists yet, so no hook form is proposed this release.

#### Scenario: Not measured

- **GIVEN** no measurement of the check's added cost per write
- **WHEN** the hook form is proposed
- **THEN** the plugin SHALL NOT add it

#### Scenario: Over the per-write budget

- **GIVEN** a measured median of 42 ms added per write
- **WHEN** the hook form is proposed
- **THEN** the plugin SHALL NOT add it

#### Scenario: Measured but not promoted

- **GIVEN** a measured median of 12 ms and no run of `scripts/promote-rule.js` for the rule
- **WHEN** the hook form is proposed
- **THEN** the plugin SHALL NOT add it

#### Scenario: Measured and promoted

- **GIVEN** a measured median of 12 ms, total per-write cost at or below 150 ms, and a promotion by `scripts/promote-rule.js`
- **WHEN** the hook form is added
- **THEN** the hook SHALL read the rule-mode store and SHALL treat an absent or malformed store as advisory

## Algorithmic steps

Start-to-end data flow of one gate-time run.
Source: [spec-document-budget-check-flow.mmd](spec-document-budget-check-flow.mmd).
The algorithm itself (the token estimate, the table-row exemption, and the flag logic) is in [design-document-budget-check.md](design-document-budget-check.md).

```mermaid
flowchart TD
  S(["Planning gate about to review a chain document"]) --> RD["Read plugins/assist-plugin/rules/document-budgets.json"]
  RD --> OK{"Config readable and valid?"}
  OK -->|"no"| NOTE["Report: could not read budgets; block nothing"]
  OK -->|"yes"| M["Measure: line count, token estimate chars/4, longest non-table line"]
  M --> LF{"Over line budget?"}
  LF -->|"yes"| LFLAG["Line flag: informational only"]
  LF -->|"no"| PC
  LFLAG --> PC{"Any non-table line over per-line char budget?"}
  PC -->|"yes"| PCFLAG["Per-line flag: advisory; names the line"]
  PC -->|"no"| TK
  PCFLAG --> TK{"Over token budget?"}
  TK -->|"yes"| SPLIT["Route the document to a split before review"]
  TK -->|"no"| REVIEW
  SPLIT --> REVIEW["Dispatch review (never blocked by a flag)"]
  NOTE --> REVIEW
```

![Document-budget check data flow](spec-document-budget-check-flow.png)

Rendered with `mmdc -i specs/spec-document-budget-check-flow.mmd -o specs/spec-document-budget-check-flow.png`.
The `.mmd` source is the record; re-render it after any edit.

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Configuration file missing or malformed | Report; block nothing | The gate proceeds; no split required |
| Document unreadable at gate time | The gate's own read-error path handles it | No budget flag; the gate's existing handling applies |
| Token estimate exceeds the budget | Route to a split before review | Advisory; no step failure |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-321 | Requirement: Document-budget check runs inside the planning gate and never blocks; Requirement: The token budget routes a document to a split before review | Gate fixtures within budget, over the line budget only, over the per-line character budget, and over the token budget |
| FR-321 | Requirement: Token count by the characters-over-four estimate; Requirement: Budget values are a tunable starting proposal | A 32,000-character document at an 8,000-token budget; a 520-character table row not flagged |
| FR-321 | Requirement: A missing or malformed configuration blocks nothing | Missing-config and malformed-config fixtures |
| FR-322, NFR-043, NFR-029 | Requirement: The hook form follows measurement and promotion | Not-measured, over-budget, measured-but-not-promoted, and measured-and-promoted fixtures |
| NFR-045 | Requirement: Budget values are a tunable starting proposal | Per-line character budget applied outside tables |
