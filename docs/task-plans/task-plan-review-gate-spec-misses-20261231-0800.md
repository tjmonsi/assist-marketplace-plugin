# Task Plan: Review-gate spec misses (RCA items 5-9)

**Target Language:** JavaScript (Node, plugin scripts and hook libraries) and Markdown (agents, skills, docs)  
**Target Framework:** none  
**Generated:** 2026-12-31 08:00:00

---

## Specification Summary

- **Specs:**
  - `specs/spec-orchestration-review-gates.md` (Change Log 2026-12-31, Requirements 39-45; MODIFIED Requirement 32, design-pass precheck)
  - `specs/spec-orchestration-dispatch.md` (Change Log 2026-12-31, MODIFIED Requirement 19)
  - `specs/spec-reviewer-machinery.md` (Change Log 2026-12-31, Requirement 39 and MODIFIED Requirements 7, 10, 11, 12; Requirement 38, planning-gate design-pass precheck)
  - `specs/spec-orchestration-agents.md` (Change Log 2026-12-31, unread rules and files in `skipped`)
  - `specs/spec-spec-consistency-check.md` (whole file)
- **Linked Requirements:** FR-295, FR-298, FR-299, FR-300, FR-303, FR-343, FR-359, FR-370, FR-371, FR-381, FR-390, FR-391, FR-392, FR-393, FR-394, FR-395, FR-396, FR-397, NFR-053, NFR-054, KL-23 (`docs/requirements/FR-NFR-harness-governance.md`)
- **Decisions:** `decisions/20261231-01` to `-04`, and `-07` (supersedes the finding-marks part of `-05` and `-06`)
- **Design references:** `specs/design-lane-reviewers.md` (design-pass precheck in the replacement text of section 5; finding ids in section 2). `specs/design-scoped-review.md` holds a superseded note only for this change.

This change tightens the planning review gate, adds an advisory spec consistency script, and makes reviewers report what they could not read.
RCA items 1-4 belong to the Ciel repository and are not in this plan.

---

## Acceptance Criteria

| Scenario | GIVEN | WHEN | THEN |
|---|---|---|---|
| Two delta-scope approvals do not pass | a Planning Document Review gate with two anchored approvals of one revision | approvals are counted | the gate does not pass |
| Confirming review after a delta-scope approval | an anchored re-review returned `approved` | `/do` dispatches the next review | the prompt has no prior findings, diff, changed paths, required sites, or `<finding-marks>`; it has the known-limitation and disputed-point blocks and the superseded-text field |
| Confirming review re-reports a settled finding | a match to a finding the user settled | `/do` reads the report | `/do` records it `withdrawn` under the prior id and does not count it |
| Code gate unchanged | a code gate with two approvals of one revision | approvals are counted | the gate passes with no confirming review |
| Unknown requirement id | a spec with no marker that cites a nonexistent id | the spec script runs | one mismatch line, four checks reported skipped, exit 0 |
| Unreadable input | an unreadable document | the spec script runs | exit 2, no file written |
| Unread checklist | a prompt names a checklist the reviewer cannot read | the reviewer reports | `skipped` names it and the verdict is `returned` |
| Design pass at planning gate | two consecutive fix-induced re-reviews | `/do` plans the next step | one `document-reviewer` pass over the whole spec set |
| In-scope entry carried | an in-scope left-unchanged `file:line` | `/do` builds the next required sites | the list holds it |
| loopGuard did not run | a failed `loopGuard` call | `/do` writes the round row | the row says it did not run, with no negative result |
| First pass carries the field | the first spec review pass | `/do` writes the prompt | the prompt holds the superseded-text field |
| Absent optional file | a repository with no `CLAUDE.md` and no other unread item or finding | the reviewer reports | `skipped` names the file and the verdict may be `approved` |
| Design-pass precheck | a planning-gate design pass with its document-type checklist missing | `/do` runs the precheck | the `document-reviewer` report counts toward no approval |

The `#### Scenario:` and `##### Scenario:` blocks of the listed Change Logs are the full acceptance set.

---

## Implementation Steps

### Step 1: Spec-check parsing library and configuration

- **Files:** `plugins/assist-plugin/scripts/lib/spec-markdown.js` (create), `plugins/assist-plugin/scripts/spec-consistency.config.json` (create)
- **Satisfies:** [FR-396], [NFR-053], [KL-23]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `traceability-comment-format.md`, `code-slop.md`
- **Notes:** Pure parsing and the five checks: cited-id existence (always), Decided mark against JSON status, closed question shown as open or Suggested, numeric limits against a declared registry, and enumeration declared once and listed where it recurs.
- **Notes:** Build the valid id set as the union of every declared set: the JSON projection, or requirement headers for a Markdown-only set through `lib/requirements-markdown.js`.
- **Notes:** Skip and report a set that is missing, unreadable, over 5 MiB, or unparseable; report an id absent from the readable sets as uncertain while a set is skipped.
- **Notes:** The config lists the declared sets (locations resolved from the script's own directory) and the marker vocabulary.
- **Notes:** No spec or requirement defines the marker syntax. Choose it, hold it in the config, and describe it in Step 4 so the tests can be written without reading the code.
- **Notes:** No spec defines which id forms count as a requirement id. Choose the prefixes, hold them in the config, and keep spec-only limitation ids (for example `SKL-28`, `SSK-1`) from reading as unknown ids.
- **Accept:** No dependencies, no child process, no network, no file write; a marker-gated check with no marker reports skipped, never passed.
- **Accept:** A mismatch names the check, `file:line`, and at most a short cleaned token, with no document prose (NFR-054).

### Step 2: `check-spec-consistency.js` command

- **Files:** `plugins/assist-plugin/scripts/check-spec-consistency.js` (create)
- **Satisfies:** [FR-396], [NFR-053]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `logging-standards.md`, `traceability-comment-format.md`
- **Notes:** Mirror `scripts/check-requirements-consistency.js`: exception handlers installed before any `require`, JSON error line on stderr, config read beside the script, `shortPath` and control-character cleaning.
- **Notes:** Usage is `node scripts/check-spec-consistency.js <document>`; the header states usage, exit codes, and output form.
- **Accept:** One line per mismatch; skipped checks and skipped sets are reported on stdout.
- **Accept:** Exit 0 when it ran, exit 2 for usage error, unreadable, oversized, or unparseable document, missing config, or no readable set; never exit 1; no file written.
- **Accept:** A file name with shell metacharacters runs nothing.
- **Notes:** The script is run by the main session only, so `consistency-check-only` and `sa-mermaid-only` stay unchanged.
- **Notes:** Locations resolved from the plugin directory reach `docs/requirements/` in this repository only; from an installed plugin cache no set is readable and the run exits 2 ("not run"). The spec requires plugin-relative resolution, so keep it and report this limit in Step 8.

### Step 3: Gate counting and loop-guard result

- **Files:** `plugins/assist-plugin/hooks/lib/review-gate.js` (modify)
- **Satisfies:** [FR-390], [FR-359], [FR-394], [FR-300]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** `countApprovals(rounds, currentRevision, options)`: with `options.requireUnanchored === true`, `ended` needs two consecutive approvals on the current revision and at least one of the last two marked `unanchored: true`; the result also carries `unanchored` (boolean).
- **Notes:** `unanchored` marks the planning-gate confirming reviews only (the FR-390 one and the FR-359 cap-path one), not a first pass and not the Requirement 22 confirming re-review that carries prior findings.
- **Notes:** `loopGuard` adds `ran: false` to the result it returns for unreadable or empty input and on a caught error, so `/do` can record "not run" instead of a negative result; a completed evaluation is unchanged.
- **Notes:** Correct the comments that name a `code-reviewer` design pass; the reviewer is `document-reviewer` at the planning gate and `code-reviewer` elsewhere. Document the `unanchored` round field in the header.
- **Notes:** Requirement 39 lists prose files under Changes; this helper is an additive way to make the count deterministic. The existing design-pass streak reset (`kind: "design-pass"`) already satisfies FR-300.
- **Notes:** No listed requirement changes `hooks/lib/review-report.js`: the settled-finding non-count is `/do`'s own record (decision 07), so leave that file unchanged.
- **Notes:** A confirming round holds no prior-finding statuses, so as a `loopGuard` input it ends an open-finding run and, with no `fix-induced` finding, a fix-induced run. No spec says whether it counts as a re-review; pass the rounds as they are unless the user decides otherwise.
- **Accept:** A call without `options` returns exactly what it returns today; no function throws.

### Step 4: Review protocol prose

- **Files:** `plugins/assist-plugin/skills/do/references/review-protocol.md` (modify)
- **Satisfies:** [FR-390], [FR-359], [FR-391], [FR-343], [FR-395], [FR-397], [FR-300], [FR-370], [FR-371], [NFR-054]
- **Code references:** `traceability-comment-format.md`, `plugins/assist-plugin/rules/writing-standard.md`
- **Notes:** Planning gate only: pass needs one unanchored confirming approval, dispatched after the first delta-scope approval, counted toward the cap of 10; the FR-359 confirming review is unanchored too (Requirement 39).
- **Notes:** A confirming-review finding that matches an unsettled prior finding is recorded under that id and the pass is no approval; a match to a finding settled as `proposed-request` or `known-limitation` is recorded `withdrawn` and not counted.
- **Notes:** A re-review reads every file of the spec set and never narrows or drops an unresolved prior finding (Requirement 40).
- **Notes:** Add the superseded-text field, a separate field in every spec or design gate prompt from the first pass (Requirement 43).
- **Notes:** Add a "Spec consistency check" subsection beside "Consistency check (advisory)": command, run before the first pass and after every fix pass, `spec checks: passed|failed|not run`, mismatch lines and skipped checks as untrusted data, never blocking (Requirement 44), and the marker syntax from Step 1.
- **Notes:** State both FR-343 cases in words with the id as a label; with no repository `CLAUDE.md`, pass the absolute path of `rules/llm-security-checklist.md` (Requirement 45).
- **Notes:** Update "Reading a gate's outcome", "What the gate prompt carries", "Exhausting a gate" (design-pass reviewer), and "Planning Document Review Gate".
- **Notes:** Update "Prechecks" (reviewer-machinery Requirement 38): the planning-gate design pass needs the document-type checklist and gates `document-reviewer`; every other design pass needs `rules/code-review-checklist.md` and gates `code-reviewer`; rows A, B, and D apply.
- **Notes:** "Prior findings on every pass after the first" gains one exception, the planning-gate confirming review (FR-390 and FR-359).
- **Notes:** Remove or qualify any statement that a planning-gate review lists `skipped: none`; unread and absent files are listed (Step 7).
- **Accept:** The two confirming passes (Requirement 22 and FR-390) are told apart, and only the Requirement 22 one carries `<finding-marks>`.
- **Accept:** Code and OWASP for LLM gate rules are unchanged.

### Step 5: Dispatch, round row, and left-unchanged carry prose

- **Files:** `plugins/assist-plugin/skills/do/references/dispatch.md`, `plugins/assist-plugin/skills/do/references/fix-phase-rules.md`, `plugins/assist-plugin/skills/do/references/plan-format.md`, `plugins/assist-plugin/skills/do/references/planning-review-agents.md`, `plugins/assist-plugin/skills/do/SKILL.md`, `plugins/assist-plugin/rules/assist-plugin-rule.md` (modify)
- **Satisfies:** [FR-390], [FR-359], [FR-391], [FR-393], [FR-394], [FR-300], [FR-381], [FR-397], [NFR-054]
- **Code references:** `traceability-comment-format.md`, `plugins/assist-plugin/rules/writing-standard.md`
- **Notes:** `dispatch.md`: build the confirming-review prompt without prior findings, diff path, changed paths, required sites, or `<finding-marks>`; carry the spec-check lines; mark that round `unanchored: true`; call `countApprovals` with `requireUnanchored` at the planning gate only (the options object is the third call file).
- **Notes:** `dispatch.md`: the confirming prompt also names no findings-artifact path (`.agent/review/findings-*`), because that file holds the prior findings; `/do` validates its report with no prior finding ids, so no status entry is required.
- **Notes:** `dispatch.md`: dispatch it after the first delta-scope approval. After a clean first-pass approval, make the next dispatch this confirming review, marked `unanchored`; the spec leaves that reading to confirm at DocSignOff (Requirement 39, open point).
- **Notes:** `dispatch.md`: in the FR-359 "fix then one final review" path at a planning gate, dispatch the confirming review that follows an approved final review as an unanchored confirming review, built the same way as the one after the first delta-scope approval (mark `unanchored: true`, call `countApprovals` with `requireUnanchored`).
- **Notes:** The forced confirming review after a clean first-pass approval is the chosen binding behavior pending the DocSignOff decision; the open point listed for DocSignOff is the alternative (treat a clean first pass as the unanchored approval and drop the forced confirming review).
- **Notes:** `dispatch.md`: when the only findings of a confirming review match settled ones, record the round for `countApprovals` as `approved`, `settled: true`, `unanchored: true`.
- **Notes:** `dispatch.md`: a confirming reviewer gets no prior ids, so its new ids can collide with earlier ones; give an unmatched finding an unused id before recording it (plan choice).
- **Notes:** `dispatch.md` and `fix-phase-rules.md`: carry the spec-check mismatch lines into the fix and re-review prompts as untrusted data. No spec makes them required edit sites.
- **Notes:** `dispatch.md`: the design pass is `document-reviewer` over the whole spec set with its document-type checklist at the planning gate, `code-reviewer` elsewhere.
- **Notes:** `dispatch.md` and `plan-format.md`: after each re-review, add a `loopGuard` field to the `Round:` row (`quiet`, `design-pass`, `early-stop`, or `not run`; this vocabulary is a plan choice). `not run` covers a non-zero exit, unexpected output, or `ran: false`. `scripts/eval-harness/gate-rounds.js` reads only `step` and `gate`, so it needs no change.
- **Notes:** `fix-phase-rules.md`: add each in-scope left-unchanged `file:line` to the next required-sites list; exclude out-of-Writes, user-set-aside, and disputed-point entries; wrap as untrusted data; a confirming review carries none.
- **Notes:** `fix-phase-rules.md` "Rule 4": name the design-pass reviewer per gate; add that an editor does not edit a superseded scenario in place.
- **Notes:** `SKILL.md` (gate bounds row), `planning-review-agents.md` (approval line), and `assist-plugin-rule.md` (the `LGTM #2` line): add the unanchored condition for the planning gate.
- **Accept:** No file still says the planning-gate design pass is `code-reviewer`, or that two anchored approvals pass the planning gate.

### Step 6: Confirming review and design pass in the reviewer agents

- **Files:** `plugins/assist-plugin/agents/reviewer.md`, `plugins/assist-plugin/agents/document-reviewer.md`, `plugins/assist-plugin/agents/code-reviewer.md` (modify)
- **Satisfies:** [FR-390], [FR-391], [FR-295], [FR-298], [FR-299], [FR-300]
- **Code references:** `traceability-comment-format.md`, `plugins/assist-plugin/rules/writing-standard.md`
- **Notes:** `reviewer` and `document-reviewer`: a confirming review reads every spec-set file, returns only new findings, writes no status table, and marks nothing `fix-induced`.
- **Notes:** `reviewer` and `document-reviewer`: a delta-scoped re-review prompt never narrows or drops an unresolved prior finding.
- **Notes:** The agent learns it is a confirming review from the prompt's own text outside any untrusted wrapper, even at a rework count above 0 with no prior findings. No spec names that line; define it here and use the same words in Step 5.
- **Notes:** `document-reviewer`: add the whole-artifact design pass (name the design cause in the first finding).
- **Notes:** `code-reviewer`: its design pass applies to gates other than Planning Document Review.
- **Accept:** Tool lists stay read-only and unchanged.

### Step 7: Honest `skipped` field in the seven reviewer agents

- **Files:** `plugins/assist-plugin/agents/reviewer.md`, `code-reviewer.md`, `document-reviewer.md`, `review-defect-depth.md`, `review-test-integrity.md`, `review-architecture-safety.md`, `qa.md` (all under `plugins/assist-plugin/agents/`, modify)
- **Satisfies:** [FR-392], [FR-343], [FR-303], [NFR-054]
- **Code references:** `traceability-comment-format.md`, `plugins/assist-plugin/rules/writing-standard.md`
- **Notes:** List each checklist and prompt-named rule or file that could not be read; `returned` when it is a checklist or a rule the prompt asked to apply.
- **Notes:** List an absent optional file such as a repository `CLAUDE.md` without blocking `approved`; take FR-343 trigger paths from the passed checklist path.
- **Notes:** Fix `document-reviewer.md`'s sentence that a planning document review lists `none` in `skipped`.
- **Accept:** The same rule appears in all seven files; `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` and `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` exit 0.

### Step 8: Docs, control register check, version 1.20.0, changelog

- **Files:** `plugins/assist-plugin/docs/SPECIFICATION.md`, `plugins/assist-plugin/docs/ARCHITECTURE.md`, `plugins/assist-plugin/Claude.md`, `CLAUDE.md`, `plugins/assist-plugin/rules/control-register.md` (only if a row is needed), `plugins/assist-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `MARKETPLACE.md`, `CHANGELOG.md` (modify)
- **Satisfies:** [FR-396], [FR-397], [FR-390]
- **Code references:** `traceability-comment-format.md`, `plugins/assist-plugin/rules/writing-standard.md`
- **Notes:** Document the spec script, its advisory contract, the plugin-relative set limit from Step 2, and the unanchored approval rule.
- **Notes:** The register holds no row for the requirements consistency check, so none is expected for the spec check.
- **Notes:** Version locations: `plugin.json`, `marketplace.json`, `CLAUDE.md` (Plugin line), `README.md` (`### assist-plugin v` heading), `MARKETPLACE.md` (heading and Versioning sentence), `CHANGELOG.md` (new top entry). Agent and skill counts stay 20 and 22.
- **Accept:** All six locations read 1.20.0; `node plugins/assist-plugin/scripts/check-control-register.js --check` exits 0.

### Step 9: Black-box tests for the spec script

- **Owner:** `developer-tester`
- **Files:** `tests/scripts/check-spec-consistency.test.js` (create)
- **Satisfies:** [FR-396], [NFR-053], [NFR-054], [KL-23]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** Work from `specs/spec-spec-consistency-check.md`, the config, and the Step 4 subsection; do not read the script or library.
- **Accept:** One test per scenario of that spec, traced by name, including each marker check present and absent, exit codes, hostile file name, no file written, and a mismatch line that carries no document prose.

### Step 10: Black-box tests for the gate-logic changes

- **Owner:** `developer-tester`
- **Files:** `tests/hooks/review-gate-unanchored.test.js` (create)
- **Satisfies:** [FR-390], [FR-394], [FR-300]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** Use the signatures in Step 3 and the scenarios of review-gates Requirements 39 and 42; do not read `review-gate.js`.
- **Accept:** Covers two anchored approvals (not ended), one unanchored of two (ended), a `settled: true` unanchored approval (counted), no option (ended, unchanged), stale revision, and `ran: false` for unreadable input.

### Step 11: Structural test updates

- **Owner:** `developer-tester`
- **Files:** `tests/skills/contracts-reviewer-machinery.test.js`, `tests/skills/contracts-scoped-review.test.js`, `tests/skills/contracts-do-1-12-0.test.js`, `tests/skills/lane-reviewer-agents.test.js`, `tests/hooks/review-gate.test.js`, `tests/hooks/review-gate-scoped.test.js`, `tests/hooks/hooks-registration.test.js`, `tests/hooks/health-check-selftest.test.js`, `tests/docs/contracts-docs-followup.test.js`, `tests/docs/checklist-id-sets.test.js` (modify, only where a change above breaks or extends an assertion)
- **Satisfies:** [FR-390], [FR-392], [FR-393], [FR-395], [FR-397]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** Update version assertions to 1.20.0 and the changed agent and prompt wording; add assertions for the carried left-unchanged sites, the superseded-text field, the spec-checks line, and the seven-agent `skipped` rule.
- **Notes:** Other files under `tests/` that Step 12 reports as failing belong to this step too.
- **Accept:** No assertion is deleted or loosened to pass; each changed one traces to a scenario.

### Step 12: Full suite, coverage, and repository checks

- **Files:** none (run only)
- **Satisfies:** [FR-396], [FR-390], [FR-392]
- **Code references:** `languages/javascript.md`
- **Notes:** Run `node --test --experimental-test-coverage "tests/**/*.test.js"` and the `--check` scripts from Steps 7 and 8; failures in code return to `developer`, failures in tests to `developer-tester`.
- **Notes:** `check-spec-consistency.js` runs as a child process in tests; confirm the coverage report includes it.
- **Accept:** The suite passes and new code has at least 70% coverage.

---

## Ordering Rationale

- **Steps 1-2:** The script comes first because the `/do` prose names its command and markers.
- **Step 3:** The gate functions come before the prose that calls them.
- **Steps 4-7:** `/do` references, then agents. Steps 6 and 7 edit shared agent files, so run them in sequence.
- **Step 8:** Docs and version precede the tests because existing tests assert the version.
- **Steps 9-11:** Tests owned by `developer-tester`, separate from implementation.
- **Step 12:** Verification.

---

## Notes for Developer

- Reference the `code` skill for JavaScript conventions before Steps 1-3.
- Load traceability comments per the `code` skill's `references/traceability-comment-format.md`.
- Steps 4-8 edit `skills/`, `agents/`, and `rules/`, so the OWASP for LLM Gate applies and the change needs `✓ LLM Security Clear`.

### Unverified items

| Item | Settled by |
|---|---|
| Optional spec-check marker syntax | Step 1 (described in Step 4) |
| Which id prefixes count as requirement ids | Step 1 |
| Whether a confirming round counts as a re-review for `loopGuard` | Step 3 (as written, unless the user decides otherwise) |
| Reassignment of colliding confirming-review finding ids | Step 5 |
| `loopGuard` round-row vocabulary | Step 5 (result from Step 3) |
| Clean-first-pass reading | DocSignOff (Step 5 holds the current behavior) |
