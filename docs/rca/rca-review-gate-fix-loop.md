# RCA: the planning review gate did not converge on a requirements update

Date: 2026-12-30. Plugin: assist-plugin 1.18.2. Session: 72067357-7802-45a8-839d-4c91e8dc39b3. Plan: `debug-files/plan-ciel-mvp-requirements-update-2-20261230-053831.md`, step 2.

Written for the assist-plugin repo. It names the plugin files that need a change. The Ciel requirements content is not at issue here.

## What happened

**Root cause:** Every fix pass changed one fact in about ten places across seven files by hand, and nothing in the loop checked those places mechanically. The editing agent has no shell, the two reviewers have no shell, and `/do` ran no comparison script. Each pass therefore left a few places out of step, and the next review found them. Seven contributing causes follow in the table.

**Observed behavior.** A requirements-gatherer step updated seven files (three Markdown documents, one JSON projection, three revision histories, about 3,700 lines of Markdown and 750 lines of JSON). The Planning Document Review Gate (`reviewer` plus `document-reviewer`, both Opus) then ran 14 reviewer dispatches (7 rounds) and 7 fix passes. It reached the cap of 10 iterations at fix pass 5. The user chose "up to 2 more rounds" twice, and the gate still had not produced two approvals in a row on one revision. In round 11 the document-reviewer approved and the reviewer returned.

**Expected behavior.** Findings fall each round, each fix closes its finding without opening another, and the gate ends on two consecutive approvals within 10 iterations.

**Evidence.** Findings reported per round (from the gate record, `debug-files/findings-2-planning-document-review.md`, which `/do` removes at Cleanup; this table keeps the history):

| Round | Revision (first 8 hex) | reviewer (RV-F) | document-reviewer (DR-F) | Notes |
|---|---|---|---|---|
| 1 | 9fc3d992 | 17 findings, 8 HIGH | 13 findings | Statuses, stale limits, JSON drift, source conflicts |
| 2 | de36a14a | 9 new (RV-F18 to 26), 2 HIGH | 6 new (DR-F14 to 19) | Mostly caused by fix pass 1 and the database-file rename |
| 3 | 2d6624ee | 5 new (RV-F27 to 31) | 5 new (DR-F20 to 24) | Caused by fix pass 2 |
| 4 | 8a807ea5 | 3 new, 1 reopened | 1 new, 1 reopened | Texts-file rule scope |
| 5 | badde532 | 3 (one reopened) | 1 (reopened) | Missing Proposed marks |
| 11 | e77cde85 | 1 reopened (RV-F28) | approved | First approval of the run |
| 13 | 4c37f745 | 5 new (RV-F37 to 41) | 2 new (DR-F26, 27) | All caused by fix pass 6 |

RV-F28 (the kept-example rule) was reported in round 3 and still open in round 4. It was marked fixed in round 5, reopened in round 11, and its sibling slips filled round 13. Each time a different instance of the same fact was still wrong.

Fix passes: 7. Scenario count after pass 7: 327 in both files. Mechanical checks the orchestrator ran after each pass (JSON parse, scenario counts, specs and decisions hashes) passed every time. They did not look at statement text, status words or sources.

**Reproduction.**

1. Take a requirements set with a Markdown document and a JSON projection (`json-output-format.md:5` says the Markdown is the source of truth and `:163` says to regenerate the JSON whenever the Markdown changes).
2. Make one cross-cutting rule that has three statuses (Decided, Proposed, Open) and appears in five rows (statement, status cell, source cell, scenario, JSON copy).
3. Run the gate with an editing agent that has Read, Write, Edit, Grep and Glob only (`agents/requirements-gatherer.md:7`), and reviewers that have Read, Grep, Glob and LSP only (`agents/reviewer.md:7`, `agents/document-reviewer.md:7`).
4. Expected result: the loop does not converge, because every edit of the rule leaves one or two of its places unchanged.

## Root causes, each with its evidence

| # | Cause | Evidence |
|---|---|---|
| RC1 | Two hand-kept copies (Markdown and JSON) plus the same fact restated in many rows. The plugin tells the agent to keep them in step but gives it no way to check. | `skills/gather-requirements/references/json-output-format.md:163-165`. Mirror drift findings: RV-F12, DR-F8 (round 1), RV-F29, DR-F23, RV-F33 (rounds 3 and 4), RV-F39, DR-F27 (round 13). |
| RC2 | The fix is scoped by the reviewer's `instances` list, which a model compiled by hand and which is incomplete. Nothing expands the finding's class by search. | `skills/do/references/fix-phase-rules.md:73` and `:88-89` (the fix closes every listed instance and touches nothing else). RV-F28 returned three times with new instances. The orchestrator forwarded the lists as given and added only a prose "be exhaustive". |
| RC3 | The diff check is one-way. It rejects a hunk that no finding covers (over-editing). Nothing checks that every listed instance got a hunk, or that the changed text is consistent with its neighbours (under-editing and fix-induced slips). | `skills/do/references/change-check.md:25-44`. In this run the step sat in a non-build plan, so the orchestrator took only git-status and hash baselines, and no chain-document snapshot or hunk check ran. |
| RC4 | The reviewers cannot compare mechanically, and the checklist asks them to. DRQ-04 (no contradictions) and DRQ-07 (derived counts) need a full cross-document read of 3,700 lines. Coverage differs per pass: the round 1 reviewer said it read only the sections its findings cite. The requirements checklist has no item for Markdown and JSON mirroring and none for "one fact, one status everywhere". | `rules/document-checklist-requirements.md:20-27` (DRQ-01 to DRQ-08, no mirror item). `agents/reviewer.md:141` (no Bash, so a JSON parse is listed as `not-run`). Round 1 reviewer's `skipped: json-parse not-run`. |
| RC5 | A status is stored as free text inside a prose cell, so there is no grammar to lint. Each fix rewrites prose and adds sentences, and a new sentence arrives without its status mark (RV-F37, DR-F27, DR-F25, RV-F35). Fix passes 4, 6 and 7 each added text to fix text. | FR-065, NFR-018 and NFR-036 status cells across rounds 5 to 13. |
| RC6 | The re-review prompt carries file paths for "changed paths", not the hunks. A reviewer cannot tell which lines the last pass changed, so it either re-reads everything (costly, uneven) or spot-checks. Fix-induced slips sit exactly in the changed lines. | `skills/do/references/review-protocol.md:128` (the changed-paths list). Round 4 to 13 reports say "spot checks". |
| RC7 | The iteration cap counts a fix pass as an iteration, so 10 iterations gives 5 reviews and 5 fixes, and the two-approval rule resets on any later edit. After the cap, "2 more rounds" gave one review and one fix, so the user had to be asked again after each. | `skills/do/references/dispatch.md:97` and the Loops table in `skills/do/SKILL.md`. |

A related input problem made the statuses flip. The plan marks some lists as proposed under a heading while a sentence inside them records the user's agreement (`ciel-mvp-architecture-and-plan-20261230.md:1123-1126`). Three passes moved the same point between Decided and Proposed (RV-F32, DR-F21, DR-F25). Nothing records, once, which source mark wins for each disputed point.

What worked: the hunk rejection and the Writes check kept the editing agent inside the seven files, `specs/` and `decisions/` stayed byte-identical, and both reviewers caught real contradictions (the FR-094 and FR-082 source conflicts, the backup coverage of a deleted company file, the Claude-on-Google-Cloud scenario).

## Why it matters

**Impact:** medium to high. The gate spent 14 Opus review dispatches and 7 Sonnet fix passes on one requirements update, asked the user the cap question three times, and still ended without two approvals. Any plan whose documents carry a second copy (JSON, OpenAPI, a revision history, a traceability matrix) hits the same loop.

**Affected components:**

- `agents/requirements-gatherer.md` (tools and instructions)
- `agents/reviewer.md` and `agents/document-reviewer.md` (no way to run checks)
- `rules/document-checklist-requirements.md` (DRQ items)
- `skills/gather-requirements/references/json-output-format.md`
- `skills/do/references/fix-phase-rules.md`, `change-check.md`, `review-protocol.md`, `dispatch.md`
- `scripts/` (no consistency script exists; `check-document-budget.js` is the precedent)

## What to do next

Suggested fixes, in the order that removes the most loops. None needs a model change.

1. **Add `scripts/check-requirements-consistency.js`** (precedent: `check-document-budget.js`, run by the gate before it dispatches reviewers, `review-protocol.md:454-465`). Inputs: the requirements folder and an optional retired-terms file. It checks, per ID: statement text, source and status words of the Markdown row against the JSON entry; scenario titles and counts; ID sets equal on both sides; counts stated in a revision row against the items listed; every cross-reference resolves; the status-cell grammar (each part is Decided, Proposed, Open or Suggested, each Proposed or Open part cites a defined source key); a retired-terms list. It prints one line per mismatch and exits non-zero on any. `/do` runs it before the first review pass and after every fix pass, advisory like the budget check.
2. **Feed the result to both sides as data.** The fix prompt gets the mismatch lines as its required edit sites. The reviewer prompts get "mechanical checks passed or failed", so reviewers stop spending effort on mirroring and counting.
3. **Expand the finding's class by search before the fix pass, and close it after.** `/do` greps the Writes for the finding's class terms to build a required-sites list, adds it to the fix prompt, and repeats the same search after the pass. A site still present fails the pass before any re-review. This closes the gap in `fix-phase-rules.md:73` and `:88-89`.
4. **Make the diff check two-way.** In `change-check.md:42`, besides rejecting a hunk no finding covers, report each listed instance that has no hunk (or a stated reason). The snapshot and `diff -U0` are already there.
5. **Pass the last pass's hunks to the re-review prompt.** Put the unified diff of the fix pass in the Send data wrapper next to the changed-paths list. Tell reviewers to check the hunks first for fix-induced defects, and to read the whole artifact only on the first pass and the last.
6. **Checklist and authoring changes.** Add to `document-checklist-requirements.md`: a mirror item that the script owns, and "a fact stated in several rows has one status everywhere". In `gather-requirements`, add the rule: state a cross-cutting rule once in the owning requirement and let other rows point to it by ID. Prefer a structured status (parts with clause, status and source) from which both the Markdown cell and the JSON note are rendered, and ship `scripts/render-requirements.js` so the JSON is generated and never edited by hand.
7. **Cap accounting and source marks.** Count review rounds, not fix passes, against the cap of 10, or raise the cap for a gate whose mechanical checks pass. Before the first fix pass, record once a table of each disputed point with the source mark that wins and its line citation, so passes cannot flip a status.

Optional: a narrow Bash grant for `requirements-gatherer` limited to running the consistency script (`Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check-requirements-consistency.js *)`), so the editing agent can see its own mismatches. This is a plugin decision for the assist-plugin maintainers.

**Risk level:** low for items 1, 2 and 5 (advisory, read-only). Medium for items 3, 4 and 7 (they change gate flow and the cap). Medium for item 6 (it changes the authoring contract and the JSON generation).

## Limits of this analysis

- Round counts come from my reading of the gate record during the run. The `fsa-log` rows were not consulted.
- I did not rerun the gate with a script in place, so the benefit is an estimate: items 1 to 3 would have flagged the mirror and mark slips listed under RC1, RC2 and RC5 before the reviewers saw them. Status correctness (Decided or Proposed) cannot be scripted, and a reviewer must still judge it.
- The change check for this plan used git-status and hash baselines only, so I cannot say whether a hunk check would have rejected anything.

## Approval

- [x] User reviewed and approved
- [x] Ready to send to the assist-plugin repo
