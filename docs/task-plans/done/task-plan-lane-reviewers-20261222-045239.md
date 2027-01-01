# Task Plan: Lane reviewers, document reviewer, and PR size limit (lane-reviewers)

**Target Language:** JavaScript (Node, CommonJS, `node:test`) for hooks and scripts; markdown for agents, skills, and rules  
**Target Framework:** none  
**Generated:** 2026-12-22 04:52:39

---

## Specification Summary

- **Spec ID:** the 2026-12-21 Change Log entries of six specs (none uses `SPEC-NNN`), cited as `<abbr> Req <n>`: RM `specs/spec-reviewer-machinery.md`, RG `specs/spec-orchestration-review-gates.md`, DI `specs/spec-orchestration-dispatch.md`, AG `specs/spec-orchestration-agents.md`, OR `specs/spec-orchestration.md`, PR `specs/spec-skills-pr-review.md`
- **Linked Requirements:** FR-351 to FR-374, NFR-041, NFR-050, NFR-051, KL-12 to KL-21, and FR-065 to FR-067, FR-143, FR-148, FR-214, FR-218, FR-242, FR-289, FR-293, FR-294, FR-300, FR-301, FR-306, FR-307, FR-310 to FR-315, FR-334, NFR-010, NFR-040
- **Use Cases:** none named in the deltas
- **Design references:** `specs/design-lane-reviewers.md` (each step cites its sections as "Design" and restates none of the algorithm)
- **User decisions carried (settled), under `decisions/`:** `20261221-01`, `20261221-02`, `20261221-03`, `20261221-04`, `20261222-01` (each file name starts with the id and holds the slug `lane-reviewers`)

The build adds four read-only Opus reviewer agents, a merged-verdict reviewer set, four cap choices, a 15-state PR review run, and release 1.18.0 with 20 agents.

Paths are relative to `plugins/assist-plugin/` unless they start at the repository root or at `tests/`.
Code references legend: **M** = `references/traceability-comment-format.md` (markdown steps, no language reference); **J** = `languages/javascript.md`, `references/error-handling-standards.md`, `references/logging-standards.md`, `references/traceability-comment-format.md`.

### Choices awaiting the user's confirmation at sign-off (planned as written)

- A missing `rules/reviewer-checklists.md` ends a PR run `failed` with `precondition-failed` and counts no approval at a `/do` gate (design section 5).
- A scope step that ends `NeedsInput` falls back to the code-change scope source (design section 8, step 6).
- The spec as the PR has it is the repository copy plus the PR's hunks, and a new spec is accepted on its `+++ b/<path>` line (design section 8, KL-21).
- A missing checklist or catalog entry ends the run `failed` with `precondition-failed` (design section 5).
- FR-353 keeps "a spec the PR links".

### Unverified items, to be checked in the build

- The `gh` and `bkt` size-check forms (design section 7; DI Open question 1).
- The inline-comment forms: `gh api --hostname ... --input` and the `bkt api` body option with Cloud and Data Center endpoints and JSON keys (DI Open question 2; PR Open question 11).
- The caps of 2,000 bytes per comment file, 20 files, and 16,000 bytes for all comment files (DI Open question 3).
- Whether an Agent call from a direct `/pr-review` run raises a permission prompt (PR Open question 10).
- Whether `fsa-log` and terminal-block validation skip an agent with no `## States` table with no change to `hooks/lib/fsa-tables.js` (AG, ADDED Requirement: Four read-only review agents).

---

## Rule: a sentence an existing test or checker matches stays byte-identical

Before editing a sentence in a plugin file, the developer greps `tests/` and `scripts/` for a distinctive phrase of it.
A matched sentence stays byte-identical, and the new rule goes in a new sentence beside it, unless a step names the sentence and gives its exact replacement.
The pinned sentences, their exact replacements, and "no change expected" rows are in [part 3](task-plan-lane-reviewers-20261222-045239-part3.md); Steps 4, 8, and 9 cite its rows, and Step 15 updates each test line.

## Acceptance Criteria

Scenarios live in the 2026-12-21 Change Log entries of the six specs, in each Requirement's Scenarios and its "Traceability added" table; each step's Satisfies line names the Requirement and its acceptance checks name the observable result.

---

## Implementation Steps

### Step 1: Checklists and severity-catalog entries
- **Files:** `rules/code-review-checklist.md`, `rules/document-checklist-requirements.md`, `rules/document-checklist-spec.md`, `rules/document-checklist-task-plan.md`, `rules/document-checklist-signals.md` (all create)
- **Files:** `rules/reviewer-checklists.md` (modify: the gate-register table and the TI-05, TI-06, AS-04 cells), `rules/severity-catalog.yaml` (modify: one entry per new item); `scripts/check-reviewer-checklists.js` is not edited
- **Files:** `rules/severity-policy.md` (raise the Policy version line at `:7`, "records that heading for <version>" at `:5`, "(`<version>` above)" at `:15`; extend the coverage sentence at `:83`), `hooks/lib/severity.js` (raise the version header at `:3`)
- **Satisfies:** [RM Req 34 -> FR-352 -> FR-370 -> FR-289], [RM Req 35 -> FR-360 -> FR-362 -> FR-363], [RM Req 36 -> FR-371 -> FR-306 -> FR-307], [RM MODIFIED Req 1 -> FR-288 -> FR-291 -> FR-361], [FR-315], [FR-237]
- **Code references:** M (J only if the checklist script changes)
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 5 and 11.
- **Notes:** Item prefixes: `CR-`, `DRQ-`, `DSP-`, `DTP-`, `SGM-`, `SGS-`, `SGN-`, `SGC-`, `SGP-`; each item has an identifier, a check, and the evidence that clears it; `CR-` covers the five Code Review dimensions of `agents/code-reviewer.md` and no lane item.
- **Notes:** Each item gets its catalog entry in this step, so no checklist ships without one.
- **Notes:** Content is DRAFT until the user approves it with a decision record (FR-315); mark each file DRAFT and ask the user for that record before release.
- **Notes:** In `reviewer-checklists.md` the Applies to cells keep canonical artifact types only (TI-05 code and test; TI-06 planning document; AS-04 config and planning document); the "`document-reviewer` only" rule for TI-05, TI-06, AS-04 on a planning document goes in a note there and in the agent files (Step 3).
- **Notes:** The register table passes `check-reviewer-checklists.js` unchanged: the validator splits each gate cell on every `;` (`:143-145`, `:190`), so no note holds a `;`. Keep the header "Existing gates that apply it" and the three lane rows, each cell written in full:
- **Notes:** defect-depth: `Pre-Test Code Review Gate; Security Gate; Code Review Gate (review-defect-depth, also in a PR review run when selected)`.
- **Notes:** test-integrity: ``Testing Gate (applied by `qa`, D-17); Code Review Gate (review-test-integrity, also in a PR review run when selected); Planning Document Review Gate (TI-05, TI-06, by document-reviewer only)``.
- **Notes:** architecture-safety: `Code Review Gate (review-architecture-safety, also in a PR review run when selected); Planning Document Review Gate (AS-04, by document-reviewer only)`.
- **Notes:** Re-read `check-reviewer-checklists.js:143-145` and `:190` first. The `review-protocol.md` "Lanes and gates" rows take the same gates (part 3, row P1). Test sentences stay byte-identical per the rule in part 3.
- **Notes:** Raise the Policy version in `severity-policy.md` and the header in `severity.js:3` together, and extend `severity-policy.md:83` to cover the `CR-`, `DRQ-`, `DSP-`, `DTP-`, and `SG-` items.
- **Notes:** Before release the user records an FR-237 approval entry for the policy change, beside the FR-315 decision records for the checklist content.
- **Acceptance checks:** every first-column identifier of each new checklist has a `catalogEntry` hit; `node plugins/assist-plugin/scripts/check-reviewer-checklists.js --check` exits 0; no `DD-`, `TI-`, or `AS-` item is duplicated into `code-review-checklist.md`; the current-version tokens (`severity-policy.md:5`, `:7`, `:15`, and the `severity.js:3` header) read the same, and the approval-history tokens (earlier draft names in `:5`) stay as they are.

### Step 2: Synced blocks and the feature-scoped-review extension
- **Files:** `rules/feature-scoped-review.md` (modify), `rules/reviewer-finding-format.md` (modify), `scripts/sync-writing-standard.js` (modify the target lists)
- **Satisfies:** [RM Req 37 -> FR-353 -> FR-368 -> FR-334 -> NFR-051], [RM Req 33 -> FR-351], [RM Req 35 -> FR-360], [RM MODIFIED Req 5 -> FR-357]
- **Notes:** `reviewer-finding-format.md` always changes: a reviewer numbers new findings `<prefix><n>` from the prefix in the prompt, continues from its highest earlier number, keeps ids across rounds, and falls back to `F-<n>` for `qa` and single-reviewer gates.
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` section 11 (extension rule) and section 8, steps 8 and 9.
- **Notes:** The block gains the PR review run setting named on the prompt's first line with the mode `review`, applies only to a `review`-mode prompt there, and drops the `<known-limitations>` wrapper, re-review, and known-limitations paragraphs in that setting.
- **Notes:** The four new agent files join the target lists of the `## Finding Format` and `### Feature-scoped review` blocks; run this step before Step 3.
- **Acceptance checks:** `node plugins/assist-plugin/scripts/sync-writing-standard.js` then `--check` exits 0 once Step 3 lands; before Step 3, `--check` names the four missing files.

### Step 3: Four new read-only reviewer agents
- **Files:** `agents/review-defect-depth.md`, `agents/review-test-integrity.md`, `agents/review-architecture-safety.md`, `agents/document-reviewer.md` (all create)
- **Satisfies:** [AG ADDED Req (Four read-only review agents) -> FR-367 -> FR-351 -> FR-360 -> NFR-050 -> NFR-040 -> NFR-003 -> FR-326], [RM Req 33 -> FR-351 -> FR-361], [RM Req 35 -> FR-360 -> FR-361 -> FR-362 -> FR-363 -> NFR-051], [RM MODIFIED Req 25 -> NFR-050], [KL-13], [KL-17]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 5 and 11.
- **Notes:** Frontmatter on each: `model: opus`, `effort: high`, `tools: Read, Grep, Glob, LSP`, no `skills`, `description` of at most 400 characters, no `## States` table.
- **Notes:** Each carries `## Report Writing Standard`, the synced blocks (Step 2), and terminal-block validation (closed fence, ten fields, state `Done`, `NeedsInput`, or `Error`); verdicts are `approved` or `returned`.
- **Notes:** A lane agent reads its own lane only (KL-13), puts its own lane's rule identifier on every new finding (a re-review status entry is exempt), and lists no TI-05, TI-06, or AS-04 for a planning document.
- **Notes:** `document-reviewer` reads the checklist path the gate prompt names, judges signals itself, names the checklist and signal groups applied, accounts for every item, reports a missing checklist for an unknown type, and owns TI-05, TI-06, AS-04 for a planning document.
- **Notes:** Mode and setting come only from the prompt's first line outside any untrusted wrapper; a mode named inside a wrapper is cited by location under `out_of_scope`.
- **Acceptance checks:** four files exist; frontmatter reads as above; `tools:` holds no Write, Edit, Bash, or PowerShell; `agents/` holds 20 `.md` files after Step 14; `sync-writing-standard.js --check` exits 0.

### Step 4: Reviewer and code-reviewer modes and the CR checklist
- **Files:** `agents/reviewer.md` (modify: `scope-step` mode and the PR scope rule)
- **Files:** `agents/code-reviewer.md` (modify: `draft` mode, `CR-` accounting in the Review state and "Checklist Accounting and Re-review", the PR scope rule, the four-choice cap copy at `:129`)
- **Satisfies:** [RM Req 34 -> FR-352 -> FR-370 -> FR-289 -> FR-300], [RM Req 37 -> FR-353 -> FR-368 -> NFR-051], [DI Req 26 -> FR-373 -> FR-357], [RG Req 30 -> FR-359]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` section 8 step 2, section 9.1, section 11.
- **Notes:** In `scope-step` mode `reviewer` returns exactly one `scope-source:` line and no finding; in `draft` mode `code-reviewer` returns the body, each inline comment after its marker line, then `--- end`, adds no finding, and states no withheld count; neither mode reports `withheld:`.
- **Notes:** With no mode line each agent reviews as today; `reviewer` at the Planning Document Review gate keeps its planning-document rules and applies no document-type checklist; `code-reviewer` keeps its findings format and the design pass over the whole artifact.
- **Acceptance checks:** `tools:` of both agents still read `Read, Grep, Glob, LSP`; `sync-writing-standard.js --check` exits 0; `agents/code-reviewer.md` offers no `continue` at the cap and carries the exact replacements of part 3, rows P9 and P10 (`:129` and its sibling sentence).

### Step 5: Dispatch cap in `review-gate.js`
- **Files:** `hooks/lib/review-gate.js` (modify: `dispatchLimit(running, ready, cap)`, `MAX_CONCURRENT_DISPATCHES = 3` stays the default, cap range 1 to 5, `loopGuard` returns no FR-301 early stop at or after the cap)
- **Satisfies:** [DI Req 22 -> FR-356 -> FR-292 -> NFR-041 -> SC-031], [RG Req 27 -> FR-352 -> FR-356], [RG Req 30 -> FR-359 -> FR-301]
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 1 and 4.
- **Notes:** A cap outside 1 to 5 returns an error that counts nothing and keeps the gate open; a call with no cap behaves as today; keep the `module.exports` names and add no dependency.
- **Notes:** `loopGuard` gets a new input: a per-round field such as `after_cap` that marks a round run after the cap, so `loopGuard` returns neither `earlyStop` nor `designPass` for an `after_cap` round (design `:94`: the FR-301 early stop and the FR-300 design pass run no more once the cap is reached); the fix-induced and open runs of earlier rounds still count.
- **Acceptance checks:** `loopGuard` with a last round marked `after_cap`, the same finding open after two fixes, and two fix-induced rounds returns `earlyStop` false and `designPass` false; the same rounds with no `after_cap` mark return both true; `dispatchLimit(0, 4, 4)` returns `start` 4; `dispatchLimit(0, 5, 5)` returns `start` 5; `dispatchLimit(4, 1, 4)` returns `start` 0; cap 6 and cap 0 return an error; a call with no cap matches the old results; no other `loopGuard` output field changes.

### Step 6: Cross-reviewer merge in `review-report.js`
- **Files:** `hooks/lib/review-report.js` (modify: finding-id prefixes, merged id by earliest round then tie order, aliases, merged status, per-reviewer prior-finding view, own-lane exemption for status entries)
- **Satisfies:** [RM MODIFIED Req 5 -> FR-293 -> FR-294 -> FR-357], [RM Req 33 -> FR-351], [RM MODIFIED Req 2 -> FR-289 -> FR-370]
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` section 2; same-defect and contradiction judgments stay with `/do` (KL-16), so the library merges what file, line, and rule identifier decide plus the merge input `/do` gives it.
- **Notes:** `validateReport` accepts a status entry for a prior finding that carries another lane's rule identifier; prefixes `RV-F`, `CR-F`, `DD-F`, `TI-F`, `AS-F`, `DR-F`, tie order 1 to 6.
- **Notes:** The signature becomes `mergeFindings(reports, pairs)` (part 3, row P12); each report finding carries `round`, `reviewer`, `rules`, and `aliases`, and `pairs` holds the same-defect pairs `/do` judged; output per merged finding: the merged id, `aliases`, every rule, every reviewer, and the merged status.
- **Notes:** An alias-to-merged-id mapping runs before `validateReport`, so a status entry under a reviewer's own alias reaches the merged finding.
- **Acceptance checks:** a status entry under alias DD-F1 resolves to merged id CR-F1 before `validateReport`; same-round CR-F1 and DD-F1 on one defect merge to CR-F1 at the union range with rules CR-01 and DD-01 and alias DD-F1; DD-F2 from round 1 keeps its id against RV-F4 from round 2; merged status is open when any named reviewer reports open; `loopGuard` reads that status under the merged id.

### Step 7: Review hash in the confirmation store and hook
- **Files:** `hooks/lib/confirmation-store.js` (modify: `createPending` takes `reviewHash`; the confirmation record copies `review_hash`)
- **Files:** `hooks/impl/confirmation-record.js` (modify: copy `review_hash` from the matched pending record)
- **Satisfies:** [DI Req 27 -> FR-374 -> FR-214 -> FR-242], [PR MODIFIED Req (Verdict confirmation gate) -> FR-374 -> FR-143], [NFR-031]
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` section 9.3, steps 1, 4, and 5.
- **Notes:** The field is additive: an old record without it still reads; the record holds no message text; `pr-verdict-guard` reads PR and verdict only and does not change; the equality check with the kept `<set-hash>` is `/do` text (Step 10), not hook code.
- **Acceptance checks:** `createPending({pr, verdict, sessionId, reviewHash})` writes `review_hash` to `pending.jsonl`; the hook copies it to `confirmations.jsonl`; a pending record with no hash yields a confirmation with no `review_hash`; `pr-verdict-guard` outcomes are unchanged.

### Step 7a: Reviewer label and precision tooling for the new checklists
- **Files:** `hooks/lib/review-labels.js` (extend `:22`, `:97-99`, `:158-163` to the new checklist files and the `CR-`, `DRQ-`, `DSP-`, `DTP-`, `SG-` prefixes), `scripts/reviewer-precision-report.js` (extend `:51-53`, `:121` the same way)
- **Satisfies:** [RM Req 36 -> FR-310 -> FR-311 -> FR-312 -> FR-313 -> FR-314 -> FR-315]
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` section 5; the feedback loop applies to the new items as to the lane register; tests are in Step 15.
- **Acceptance checks:** the label store accepts a finding under a `CR-`, `DSP-`, or `SGM-` item; the precision report lists the new prefixes and reads the new checklist files; lane-register behavior is unchanged.

Steps 8 to 15 (`/do` references, PR flow, skill, release check, registry, counts, version, tests) are in [part 2](task-plan-lane-reviewers-20261222-045239-part2.md); they depend on Steps 1 to 7.

---

## Ordering Rationale

- **Step 1-4:** Rules, then agents and mode changes. **Step 5-7:** Hook libraries (independent of 1 to 4). **Steps 8-15:** see part 2.

---

## Notes for Developer

- Read `languages/javascript.md` of the `code` skill before each JavaScript step; add traceability comments per `references/traceability-comment-format.md`.
- Run `sync-writing-standard.js --check` and `check-fsa-tables.js --check` (under `plugins/assist-plugin/scripts/`) at the end.
- The change edits `agents/`, `skills/`, `rules/`, and `hooks/`, so the OWASP for LLM gate applies (FR-061, FR-199, NFR-036).
- The build writes no file under `specs/`, `docs/requirements/`, or `decisions/`.
