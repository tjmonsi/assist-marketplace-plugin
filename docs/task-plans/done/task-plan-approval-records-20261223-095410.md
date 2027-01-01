# Task Plan: Approval records (release 1.18.1)

**Target Language:** JavaScript (Node, no dependencies, ES2015 syntax for the scripts) plus markdown
**Target Framework:** none
**Generated:** 2026-12-23 09:54:10

---

## Specification Summary

- **Spec ID:** none (the six specs carry no SPEC-NNN id; each is cited by file name and its Change Log 2026-12-23 (approval records) entry)
- **Linked Requirements:** FR-237, FR-244, FR-315, NFR-036, NFR-047 (`docs/requirements/FR-NFR-harness-governance.md`; NFR-047, FR-327, FR-328, and FR-128 are in `docs/requirements/FR-NFR-assist-plugin.md`)
- **Use Cases:** none
- **Design references:** `specs/design-decisions-layout.md` (the decision-id format and the two layouts)
- **Decisions:** `decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md`, `-08-approval-records-profile-opt-out-records-in-decisions.md`, `-09-approval-records-parse-each-record-separately.md`

A severity-policy approval and a profile opt-out become decision records readable from `decisions/` and the frozen `DECISIONS.md`, and every user-facing line stops sending the user to `DECISIONS.md`.

Settled, not re-asked: each text is parsed on its own; `judge()` accepts a list of texts or one text; both sources are read; a misnamed file is ignored; an unreadable record or unlistable `decisions` path is exit 2 in `promote-rule.js` and counts as no record in the health check; the policy stays `draft-4`; the draft-4 approval and the fold of each delta into its spec body are out of scope.

Spec entries read: `spec-hooks-code-scan.md` (CS), `spec-hooks-health-check.md` (HC), `spec-hooks-compliance.md` (HCo), `spec-reviewer-machinery.md` (RM), `spec-decisions-layout.md` (DL), `spec-hooks-fsa-table-check.md` (FT).

---

## Acceptance Criteria

Scenarios are listed by entry in the test map under Step 6. Short form:

| Scenario | GIVEN | WHEN | THEN |
|---|---|---|---|
| CS promotion gate (12 new, 4 kept) | approval records in `decisions/`, `DECISIONS.md`, both, or neither | a rule is switched to blocking | switch succeeds, or refuses with missing-policy (naming both places), or exits 2 with the store unchanged |
| HC and HCo undecided profile | a profile is off and a heading may sit in `decisions/`, `DECISIONS.md`, both, or neither | the health report runs | the profile is listed only when no readable matching file or `DECISIONS.md` heading records the opt-out; the report always completes |
| DL record and readers | a severity-policy approval or an opt-out is recorded | a reader runs | the named file shape is read, a misnamed file is ignored, a migrated duplicate changes nothing, `DECISIONS.md` stays byte-identical |
| RM Requirement 24 | a checklist retirement and a decision record in either source | the merge policy review runs | accepted with a record, reported unapproved without one |
| FT protected path drift | a code-only protected file or a drifted task-plan glob, or a markdown-only value | `check-fsa-tables.js --check` runs | the decision-record line prints for the first two and not for the third |

---

## Implementation Steps

The `developer` owns Steps 1 to 5 (one build step, 4a, in `/do`); Step 6 is a separate `developer-tester` step. Tests of Steps 1 to 5 are not written by the developer.

### Step 1: Promotion gate reads both sources

- **Files:** `plugins/assist-plugin/scripts/promote-rule.js` (modify)
- **Satisfies:** [FR-237 -> spec-hooks-code-scan.md MODIFIED Requirement: Promotion gate], [NFR-047], [FR-237 -> spec-decisions-layout.md Requirement: Readers of decision records read both layouts]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `traceability-comment-format.md`
- **Notes:** Add a reader that lists `<root>/decisions/` entries whose name matches `^\d{8}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$` (`DECISION_FILE`, `scripts/migrate-decisions.js:38`; `index.md` never matches), sorted by file name, each read through `readText` (an entry that is not a regular file or is over the size limit counts as unreadable, exit 2), and reads `DECISIONS.md` first, so `inputs.decisionsText` becomes a list of texts, `DECISIONS.md` first.
- **Notes:** `approvalEntries` and `latestApproval` run once per text, so fence state and body end reset per text; the winner is the latest heading date, then the later text, then the later position.
- **Notes:** `judge()` treats a string as a list of one and an array as is, stays pure, and every approval-related `missing-policy` message (no text at all, and texts present but none approving the current version, `promote-rule.js:145`) names `decisions/` and `DECISIONS.md` and points to a `decisions/` record as the place to record the approval.
- **Notes:** A matching file that cannot be read, a `decisions` path that is a regular file, or a directory that cannot be listed returns `cannot(...)` (exit 2) before any write; no `decisions/` folder or no `DECISIONS.md` reads the other alone.
- **Notes:** Keep exit codes, the check order, the 90% integer bar, and the atomic store write. Header comments `:12-20` name `decisions/` and `DECISIONS.md` and a `decisions/` record as the place a new approval goes. Export the new reader if a test needs it. See `specs/design-decisions-layout.md`.
- **Acceptance checks:** `node plugins/assist-plugin/scripts/promote-rule.js` against a temp root with only `decisions/20261223-01-severity-policy-approved.md` (current version) and a complete baseline exits 0; the same root with the file renamed `severity-policy-approved.md` exits 1 with `missing-policy`; a `decisions` regular file exits 2 and leaves `rule-modes.json` absent; the existing `tests/scripts/promote-rule.test.js` still passes (its fixtures use `DECISIONS.md` alone).

### Step 2: Undecided-profile report reads both sources

- **Files:** `plugins/assist-plugin/hooks/impl/health-check.js` (modify)
- **Satisfies:** [FR-244 -> spec-hooks-health-check.md MODIFIED Requirement: Governance profile report], [FR-244 -> spec-hooks-compliance.md MODIFIED Requirement: Profile disablement is logged and recorded], [NFR-036], [NFR-047], [FR-237 -> shared file set]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `traceability-comment-format.md`
- **Notes:** `undecidedProfiles` (`:2754-2765`) reads the heading lines (`^#{1,6}\s`) of `DECISIONS.md` and each `decisions/` file whose name matches `DECISION_FILE` (`^\d{8}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$`, `scripts/migrate-decisions.js:38`), with the existing name and opt-out patterns; entry bodies stay unread.
- **Notes:** Each file read is guarded on its own: an unreadable file or an unlistable `decisions/` records no disablement and the report completes. A misnamed file is ignored; `index.md` is excluded.
- **Notes:** Give `governanceReport` an injectable `readDir` option (default `fs.readdirSync`) beside `readFile`, so a test can fail the listing without a real permission change.
- **Notes:** The findings at `:2841` and `:2844` name a `decisions/` record as the place to record the decision and no longer name `DECISIONS.md` as the place to add one; `DECISIONS_FILE` stays as a name to read. Header comment `:130-134` names both sources.
- **Notes:** Leave the OK line at `:2861` as is: the spec names no change to it.
- **Acceptance checks:** `governanceReport({root, readFile, readDir})` on a fixture root with the HIPAA profile off lists the profile with no record in either source, omits it with `decisions/20261223-10-hipaa-profile-opt-out.md` headed `# HIPAA profile opt-out`, lists it when that file sits at `decisions/hipaa-opt-out.md`, and still returns lines when `readFile` or `readDir` throws.

### Step 3: Advice line and header comments in two scripts

- **Files:** `plugins/assist-plugin/scripts/check-fsa-tables.js` (modify `:15-18`, `:46`), `plugins/assist-plugin/scripts/reviewer-precision-report.js` (modify `:15`, `:187`)
- **Satisfies:** [NFR-036 -> FR-128 -> spec-hooks-fsa-table-check.md MODIFIED Requirement: Protected path drift check], [FR-315 -> NFR-036 -> spec-reviewer-machinery.md Files that change with this entry]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** `DECISION_NOTE` reads exactly `this write guard change needs a user decision recorded in a decisions/ file or a DECISIONS.md entry before lib/fsa-paths.js follows the markdown`. It adds no problem to the count, still prints for any `TASK_PLAN_GLOB` drift, and the script still reads neither source. The header comment says so.
- **Notes:** In `reviewer-precision-report.js`, `:15` and the report heading at `:187` say "a decision record (a `decisions/` file)" in place of "a DECISIONS.md entry"; the report output names a `decisions/` file and no `DECISIONS.md` entry.
- **Acceptance checks:** `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` exits 0 on the repository; the checklist-change report heading line contains `decisions/` and not `DECISIONS.md`.

### Step 4: Markdown wording in rules, skills, and docs

- **Files:** `plugins/assist-plugin/rules/severity-policy.md` (`:5`, `:9-15`), `plugins/assist-plugin/rules/reviewer-checklists.md` (`:7`), `plugins/assist-plugin/rules/assist-plugin-rule.md` (`:158`, `:366`, `:376`, `:464`, `:546`, `:629`, `:634`), `plugins/assist-plugin/skills/do/references/review-protocol.md` (`:106`), `plugins/assist-plugin/skills/health/SKILL.md` (`:36`, `:122`, `:123`), `plugins/assist-plugin/docs/PROMOTION_RUNBOOK.md` (`:15`, `:19`), `plugins/assist-plugin/skills/do/references/decision-records.md` (add a subsection)
- **Satisfies:** [FR-237 -> spec-decisions-layout.md Requirement: A severity-policy approval is a decision record], [FR-237 -> spec-hooks-code-scan.md Files that change with this entry], [FR-244 -> spec-hooks-health-check.md Files that change with this entry], [FR-315 -> NFR-036 -> spec-reviewer-machinery.md Files that change with this entry], [NFR-036 -> spec-hooks-fsa-table-check.md Files that change with this entry], [NFR-047]
- **Code references:** none (markdown only; follow `plugins/assist-plugin/rules/writing-standard.md`: no em dash; replace each clause in place and keep each file's line count for the listed line edits; the `decision-records.md` section is the one exception and adds lines)
- **Notes:** `severity-policy.md:5` and `:9-15` tell the user to record an approval as a `decisions/` record (`decisions/YYYYMMDD-NN-severity-policy-approved.md` with the heading, `Policy version: draft-N`, the policy path, and `Approved by: user`); `:15` names both sources and per-record parsing, as `assist-plugin-rule.md:634` does. `:7` stays `**Policy version:** draft-4`, and the exact heading regex stays.
- **Notes:** `assist-plugin-rule.md`: `:158` reads "a decision record holds the approval", written only by the user or the orchestrator; `:366` and `:376` name a decision record in either source (`:376` names `decisions/` and `DECISIONS.md`); `:464` reads "recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry)"; `:546` tells the user to record the opt-out as a `decisions/` record whose heading names the profile and says opt-out, disable, or off, and says the check reads both; `:629` reads "approved in a decision record"; `:634` reads the latest approval from `decisions/` records and `DECISIONS.md`. Leave the `draft-2` version token at `:629` unchanged (stale, outside this change).
- **Notes:** `reviewer-checklists.md:7` and `review-protocol.md:106` name a `decisions/` record (a `decisions/` file once the layout is in effect). `PROMOTION_RUNBOOK.md:15` names both sources; `:19` reads "record a fresh approval as a `decisions/` record first". `health/SKILL.md:36` names both sources; `:122` and `:123` name a `decisions/` record, and `:123` names a decision record in either source.
- **Notes:** `decision-records.md` gains a short new `##` section, "Severity-policy approval records", inserted after `:125` and before "## Root notes (FR-188)" at `:127`, so the Known-limitation records section (`:66-125`) stays whole; model it on that section (`:66-79`). It gives the file name `decisions/YYYYMMDD-NN-severity-policy-approved.md`, the heading `## YYYY-MM-DD: Severity policy approved`, the line `Policy version: draft-N`, the policy path `plugins/assist-plugin/rules/severity-policy.md`, the line `Approved by: user`, and that `/do` writes it only on the user's explicit approval (spec-decisions-layout.md `:250`, `:262-267`). It also covers the legacy case (`spec-decisions-layout.md:258`, scenario `:281-286`): where the per-decision layout is not in effect, `/do` appends the same `## YYYY-MM-DD: Severity policy approved` heading and body lines (policy path, `Policy version: draft-N`, `Approved by: user`) to `DECISIONS.md`, with no `Source:` line, in the style of `decision-records.md:96`. The wording test checks both cases.
- **Notes:** Each `rules/` and `skills/` change needs `✓ LLM Security Clear` (NFR-036); `/do` runs that gate, not this step. Do not edit `DECISIONS.md` or any spec.
- **Acceptance checks:** Grep of each listed line shows the new wording; `severity-policy.md:7` still reads `draft-4`; `git diff HEAD -- DECISIONS.md` prints nothing; `decision-records.md` names the file name, heading, version line, path, and `Approved by: user`.

### Step 5: Release 1.18.1 and the repository checklist item

- **Files:** `plugins/assist-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `CLAUDE.md`, `README.md`, `MARKETPLACE.md`, `CHANGELOG.md`
- **Satisfies:** [NFR-036 -> spec-hooks-fsa-table-check.md Files that change with this entry (`CLAUDE.md` item)], release 1.18.1 named by each Change Log entry
- **Code references:** none (version strings and markdown)
- **Notes:** Set `1.18.1` in `plugin.json` and `marketplace.json`, the Plugin line of `CLAUDE.md` (`:10`), the `### assist-plugin v` heading of `README.md` (`:28`), the heading and Versioning sentence of `MARKETPLACE.md` (`:7`, `:76`), and a new newest heading `## [1.18.1] - 2026-12-23` in `CHANGELOG.md` that lists the readers, the wording changes, and the advice line.
- **Notes:** In `CLAUDE.md` Keeping counts in sync, the `check-fsa-tables.js --check` item reads "needs a user decision recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry) first". Counts of agents and skills do not change.
- **Acceptance checks:** Grep for `1.18.0` in the six files finds only the old CHANGELOG heading; `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` and `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` exit 0.

### Step 6: Tests (owner: developer-tester; paths only)

- **Files:** `tests/scripts/promote-rule-approval-records.test.js` (create), `tests/hooks/health-check-approval-records.test.js` (create), `tests/docs/approval-records-wording.test.js` (create), `tests/scripts/promote-rule.test.js` (modify header comments `:19-29`), `tests/scripts/check-fsa-tables.test.js` (modify `:43`, add assertions), `tests/skills/contracts-reviewer-machinery.test.js` (modify `:149-167`), `tests/scripts/reviewer-precision-report.test.js` (add a case), `tests/hooks/fsa-write-bar-decisions-dir.test.js` (add a case)
- **Satisfies:** every Requirement of Steps 1 to 5, by the map below
- **Code references:** `languages/javascript.md` (the `create-test` skill owns the test conventions)
- **Notes:** Existing tests that pin changing text: `tests/scripts/check-fsa-tables.test.js:43` (`DECISION`, used at `:790` and wherever it is asserted) pins the old advice line. `tests/skills/contracts-reviewer-machinery.test.js:149-167` pins `assist-plugin-rule.md:158` ("is reported as unapproved unless the user approved it and DECISIONS.md holds the entry", "The DECISIONS.md entry is written only by the user."), `review-protocol.md:106` ("A change to the register needs the user's approval and a DECISIONS.md entry; no agent applies a checklist-change report."), and `reviewer-checklists.md:7` ("a user-approved edit and a DECISIONS.md entry (FR-315)"). Update each to the new wording.
- **Notes:** Searched and found no pin: `tests/` for `governanceReport`, `undecidedProfiles`, `is off with no`, `no user approval or no`, `Approval entry`, the `PROMOTION_RUNBOOK` lines, and the `CLAUDE.md` item. `tests/scripts/promote-rule.test.js` behavior cases keep passing; its fixtures use `DECISIONS.md` alone and the current `draft-4` policy, so only its header comments change.
- **Notes:** Re-run `tests/skills/contracts-scoped-review.test.js` (`:577-589` pin `decision-records.md`) after Step 4; it must still pass.
- **Notes:** The new `promote-rule-approval-records.test.js` stands in for the `promote-rule.test.js` cases the spec traceability row names (`spec-hooks-code-scan.md:634`) until the spec fold.
- **Notes:** Test the unlistable folder with a regular file named `decisions` (portable); chmod-based cases skip as root and on win32. The health tests pass `readFile` and `readDir` stubs for unreadable cases.
- **Acceptance checks:** `node --test` on each listed file passes; each scenario in the map has a named test or the stated reason.

---

## Scenario to test map

| Entry and scenario | Test (file, Step 6) or reason |
|---|---|
| CS Policy approved | promote-rule-approval-records: `DECISIONS.md` approval of current version, exit 0 |
| CS Policy approved in a decisions file | same file: `DECISIONS.md` approves draft-2 only, the `decisions/` file approves current, exit 0 |
| CS Decisions folder without DECISIONS.md | same file: no `DECISIONS.md`, exit 0 |
| CS No decisions folder | same file: `DECISIONS.md` alone, exit 0 |
| CS Unreadable approval record | same file: record stubbed unreadable (a directory named like a record), exit 2, store unchanged |
| CS Decisions path that cannot be listed | same file: `decisions` regular file, exit 2, store unchanged; chmod 000 directory case skips as root and on win32 |
| CS Approval body ends at its own file | same file: draft-3 approval then a later note file naming draft-4, refused `missing-policy` |
| CS Misnamed decisions file | same file: `decisions/severity-policy-approved.md` ignored, refused `missing-policy` |
| CS Approval for an older version only | same file: only older approvals in both sources, refused; the message names `decisions/` and `DECISIONS.md` and a `decisions/` record (same check on the misnamed-file case) |
| CS Migrated duplicate | same file: same approval in both sources, exit 0 (same as one) |
| CS Heading inside a fenced block | same file: fenced heading only, refused; plus a case where an earlier text ends inside an open fence and a later `decisions/` file holds only a fenced approval heading, refused (fence state resets per text) |
| CS Policy missing | same file: neither source, refused, message names `decisions/` and `DECISIONS.md` |
| CS `judge()` single text and list | same file: unit cases call `judge` with a string and with an array |
| CS kept scenarios (baseline, precision, store, 90%) | existing `promote-rule.test.js`, unchanged and re-run |
| DL New approval written as a decision file | markdown-only for the write (`/do` writes the record and the index, no script does): `approval-records-wording.test.js` checks the `decision-records.md` subsection and the `severity-policy.md` wording; a promote-rule case reads a record in exactly that form (name, heading, `Policy version: draft-N`, path, `Approved by: user`), exit 0 |
| DL Policy approved in a decisions file | same as CS Policy approved in a decisions file |
| DL Subagent writes an approval record | `fsa-write-bar-decisions-dir.test.js`: add `decisions/20261223-09-severity-policy-approved.md` denied for a subagent |
| DL Legacy project appends the approval | promote-rule-approval-records: no `decisions/` and no `index.md`, `DECISIONS.md` entry read, exit 0 |
| DL Misnamed decisions file, Migrated duplicate | as CS rows of the same names |
| DL Decision recorded in a decisions file | health-check-approval-records (HC row below) |
| DL Frozen log unchanged by the readers | promote-rule and health tests hash `DECISIONS.md` before and after a run (equal) |
| HC No decision entry | health-check-approval-records: neither source holds the heading, profile listed, finding names a `decisions/` record |
| HC Decision recorded in a decisions file | same: `decisions/20261223-10-hipaa-profile-opt-out.md`, not listed |
| HC Decision recorded in DECISIONS.md | same: FERPA off, no `decisions/`, not listed |
| HC Opt-out in a misnamed decisions file | same: `decisions/hipaa-opt-out.md`, listed |
| HC Ignored personal flag names a decisions record | same: local-only flag, finding names a `decisions/` record |
| HC Decisions folder without DECISIONS.md | same: not listed |
| HC Unreadable decision file | same: `readFile` throws for that file, listed, report completes |
| HC Unreadable decisions folder | same: `readDir` throws, listed, report completes |
| HC kept (Malformed profile.json, Ignored personal flag) | one smoke case: the report still emits both lines |
| HCo No decision entry, Decision recorded in a decisions file | covered by the HC rows of the same names |
| HCo Disablement logged (kept) | existing `tests/hooks/data-class.test.js` (FR-244 cases), re-run |
| RM Approved edit, Edit without approval | markdown-only: the merge policy review is model-run, so no script judges it; `contracts-reviewer-machinery.test.js` pins the new wording of `assist-plugin-rule.md:158`, `:366`, `:376`, `review-protocol.md:106`, `reviewer-checklists.md:7` |
| RM report heading and header comment | `reviewer-precision-report.test.js`: heading names a `decisions/` file, not a `DECISIONS.md` entry |
| RM flowchart node N | `approval-records-wording.test.js`: `specs/spec-reviewer-feedback-loop.mmd` node N names a decision record (already edited in the spec pass; no build change) |
| FT Extra protected file | `check-fsa-tables.test.js`: code-only protected file prints the new line naming both sources, exit 1 |
| FT New protected file in the markdown | same: markdown-only value, exit 1, line absent |
| FT other scenarios | existing cases re-run with the `DECISION` constant updated |
| Wording-only lines (SKILL, runbook, rule, policy, CLAUDE.md) | `approval-records-wording.test.js`: text assertions per line; markdown-only, no behavior to run |

---

## Ordering Rationale

- **Steps 1 and 2:** the two readers, independent of each other, each a self-contained script change.
- **Step 3:** advice and heading strings in two scripts, which Step 6 pins.
- **Step 4:** markdown wording that names behavior Steps 1 to 3 now provide.
- **Step 5:** release files last, so the version matches a finished build.
- **Step 6:** tests, owned by `developer-tester`, list test paths only.

Each later step can depend on earlier outputs.

---

## Notes for Developer

- Reference the `code` skill (`languages/javascript.md`) before Steps 1 to 3.
- Load traceability comments per `plugins/assist-plugin/skills/code/references/traceability-comment-format.md`.
- Edit in place; do not rewrite a file the step touches by line.
- Run `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` and `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` before hand-back.
- The document-budget check for this plan (task-plan: 300 lines, 6000 tokens, 400 characters per line) is advisory; the plan stays in one part.
