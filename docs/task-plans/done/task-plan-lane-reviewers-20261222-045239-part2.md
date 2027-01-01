# Task Plan: Lane reviewers, document reviewer, and PR size limit (lane-reviewers), part 2 of 2

**Target Language:** JavaScript (Node, CommonJS, `node:test`) for hooks and scripts; markdown for agents, skills, and rules  
**Target Framework:** none  
**Generated:** 2026-12-22 04:52:39

---

## Specification Summary

- **Part 3:** [task-plan-lane-reviewers-20261222-045239-part3.md](task-plan-lane-reviewers-20261222-045239-part3.md) holds the pinned-sentence rows P1 to P20 that Steps 8, 9, 14, and 15 cite, and the rule that a sentence an existing test matches stays byte-identical.
- **Part 1:** [task-plan-lane-reviewers-20261222-045239.md](task-plan-lane-reviewers-20261222-045239.md) holds the summary, the sign-off choices, the unverified items, and Steps 1 to 7; this part holds Steps 8 to 15 and depends on all of them.
- **Spec abbreviations:** RM `specs/spec-reviewer-machinery.md`, RG `specs/spec-orchestration-review-gates.md`, DI `specs/spec-orchestration-dispatch.md`, AG `specs/spec-orchestration-agents.md`, OR `specs/spec-orchestration.md`, PR `specs/spec-skills-pr-review.md`; each cites its 2026-12-21 Change Log entry as `<abbr> Req <n>`.
- **Linked Requirements:** as in part 1 (FR-351 to FR-374, NFR-041, NFR-050, NFR-051, KL-12 to KL-21, and the others listed there).
- **Design references:** `specs/design-lane-reviewers.md`, cited per step as "Design".
- **User decisions carried (settled), under `decisions/`:** `20261221-01` to `20261221-04` and `20261222-01`.

Paths are relative to `plugins/assist-plugin/` unless they start at the repository root or at `tests/`.
Code references legend: **M** = `references/traceability-comment-format.md` (markdown steps, no language reference); **J** = `languages/javascript.md`, `references/error-handling-standards.md`, `references/logging-standards.md`, `references/traceability-comment-format.md`.

---

## Acceptance Criteria

Scenarios live in the 2026-12-21 Change Log entries of the six specs, in each Requirement's Scenarios and its "Traceability added" table; each step's Satisfies line names the Requirement and its acceptance checks name the observable result.

---

## Implementation Steps

### Step 8: `/do` gate references: dispatch, review-protocol, and cap copies
- **Files:** `skills/do/references/dispatch.md` (modify `:92`, `:102`, `:105`, `:115`, `:128-135`, "Review gates", exact text in part 3 rows P12 to P14: dispatch set, caps 4, 5, 3, `dispatchLimit(running, ready, cap)`, prefixes, prechecks, the `after_cap` round field and `mergeFindings` inputs of Steps 5 and 6)
- **Files:** planning-gate reviewer lines: `skills/do/references/planning-review-agents.md` (`:12`, `:22`, `:33`, `:44`), `rules/assist-plugin-rule.md` (`:159` all six reviewer agents read-only, `:170`), `skills/do/references/review-protocol.md` (`:88`; its "Lanes and gates" edit names the same gates per lane as the Step 1 register table)
- **Files:** `rules/llm-security-checklist.md` (`:236-240`: count 20, the four new agents with `Read, Grep, Glob, LSP`)
- **Files:** `skills/do/references/review-protocol.md` (modify "Lanes and gates", "Reading the verdict", the re-review prompt, the Planning Document Review Gate and document-type table, merge and merged verdict, contradiction question)
- **Files:** `skills/do/references/review-protocol.md` (four cap choices at `:184-196`, `:318`, `:333`, `:383-390`, `:425`, `:484`, `:571`)
- **Files:** `skills/do/SKILL.md` (`:71`), `skills/do/references/fix-phase-rules.md` (`:161` and the contradiction rule: no fix before the answer, set-aside finding absent from the fix prompt)
- **Files:** `skills/do/references/planning-review-agents.md` (`:72`), `skills/do/references/reviewer-adversarial-reflection.md` (`:100`)
- **Files:** `skills/do/references/agent-registry.md` (`:29`, the code-reviewer row; the four new rows come in Step 13), `rules/assist-plugin-rule.md` (`:121`, `:172`, `:187`, `:212`, `:327`), `rules/llm-security-checklist.md` (`:329-330`, `:339`, `:373` fourth cell only; part 3 row P22), `skills/do/references/change-check.md` (`:63`; row P21)
- **Satisfies:** [RG Req 26 -> FR-355 -> FR-354], [RG Req 27 -> FR-352 -> FR-356 -> SC-031], [RG Req 28 -> FR-357 -> FR-218], [RG Req 29 -> FR-358], [RG Req 30 -> FR-359 -> FR-148 -> FR-301 -> FR-302 -> SC-033]
- **Satisfies:** [RG Req 31 -> FR-360 -> FR-362 -> FR-370], [RG Req 32 -> FR-370 -> FR-371], [RG MODIFIED Req 4, 5, 13 -> FR-359], [RM MODIFIED Req 4 -> FR-356 -> NFR-041], [KL-14], [KL-16], [KL-17]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 1 to 5 and 10; link the design where it holds the algorithm and restate none of it.
- **Notes:** Re-read each file and line before editing. Change every old cap choice (continue, waive, or abort) at the cap to the exact text of part 3 rows P1 to P8, P11 to P18, P21, and P22, and leave the FR-301 early-stop text with its own three choices; a sentence a test matches changes only as its row says.
- **Notes:** Passes after the cap are recorded in the step's Review field, each marked "after cap".
- **Acceptance checks:** `llm-security-checklist.md:236-240` reads 20 agents and lists the four new agents with `Read, Grep, Glob, LSP`; `assist-plugin-rule.md:159` names all six reviewer agents read-only; the planning-gate lines name `reviewer` and `document-reviewer`; `Grep` for "continue, waive, or abort" returns only FR-301 early-stop lines; every cap copy lists the four named options (fix then one final review, up to 2 more rounds, waive, abort) or says "the four choices of FR-359", or says "the four choices" on a line that points to "Exhausting a gate"; caps read 4, 5, 3 in every copy; the Planning Document Review gate names `reviewer` and `document-reviewer`; the Security, Testing, and OWASP for LLM gates dispatch no lane agent.

### Step 9: Plan format and the loops rows
- **Files:** `skills/do/references/plan-format.md` (modify `:222`, the dispatch-count field and the Review field text)
- **Satisfies:** [DI Req 22 -> FR-356 -> NFR-041], [RG Req 27 -> FR-356], [OR MODIFIED Req (Every loop is bounded) -> NFR-010 -> FR-218 -> FR-359]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` section 10.
- **Notes:** The `:222` replacement is part 3 row P19 (exact text); the spec bodies fold at the next spec fold, and the build changes no file under `specs/`.
- **Acceptance checks:** `plan-format.md` states 4 at the Code Review gate, 5 in a PR review run, 3 elsewhere, and the per-setting dispatch-count example.

### Step 10: PR review flow reference
- **Files:** `skills/do/references/pr-review-flow.md` (modify: States section P1 to P15 mapping every existing section; Standing rules `:33-34`; Plan; Size check; Split; scope step in Send; drafting prompt rules; Read the result; Confirm; Post; Paths and Cleanup with the twenty comment file names; Status; Failures)
- **Satisfies:** [DI Req 23 -> FR-372], [DI Req 24 -> FR-364 -> FR-365 -> FR-369 -> SC-032], [DI Req 25 -> FR-366 -> FR-214 -> FR-242], [DI Req 26 -> FR-353 -> FR-373 -> FR-357 -> NFR-051], [DI Req 27 -> FR-374]
- **Satisfies:** [DI Req 28 -> FR-369], [DI Req 29 -> FR-370 -> FR-371], [RM Req 37 -> FR-353 -> FR-368], [KL-12], [KL-15], [KL-18], [KL-19], [KL-20], [KL-21], [SKL-14]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 6 to 10 and 6.1; the file keeps the command forms and links the design for the algorithms.
- **Notes:** Label every `gh` and `bkt` size-check and inline-comment form unverified until checked on a live host, or carry the label to the CHANGELOG (Step 14).
- **Notes:** A second reviewer `NeedsInput` maps to `missing-input` in a new Failures row; Paths lists `pr-<N>-comment-01.json` to `-20.json`; Cleanup removes each by exact name with `rm -f --`, no glob; "Change the draft" removes all twenty first.
- **Notes:** Each prompt's first line names its mode (`scope-step`, `review`, `draft`) and the setting "PR review run" outside any untrusted wrapper, and each reviewer prompt names its finding-id prefix.
- **Acceptance checks:** the States section lists P1 to P15 in order with the precheck between P8 and P9 and maps every existing section; Send names the cap 5; the twenty names appear in Paths and Cleanup; the withheld count is stated as chat and Done-field only; the SARIF upload stays a separate action.

### Step 11: `pr-review` skill and workflow reference
- **Files:** `skills/pr-review/SKILL.md` (modify `:276` Workflow Integration, sections 1 to 4, the Size check section, the run folder and its glob-free `case` cleanup command with the twenty comment names, the Constraints line at `:323`)
- **Files:** `skills/pr-review/references/review-workflow.md` (modify: injection-safe posting for comment files)
- **Satisfies:** [PR Req (Direct run follows the PR review run states) -> FR-372 -> FR-370 -> FR-371 -> NFR-041], [PR Req (Size check and split in a direct run) -> FR-364 -> FR-365 -> FR-366 -> FR-369]
- **Satisfies:** [PR Req (Reviewer set, scope, and drafting in a direct run) -> FR-353 -> FR-355 -> FR-356 -> FR-357 -> FR-358 -> FR-368 -> FR-373]
- **Satisfies:** [PR Req (Inline comments through the body's route) -> FR-373 -> FR-374 -> FR-144], [PR Req (A direct run ends at the post) -> FR-369]
- **Satisfies:** [PR MODIFIED Req (Verdict confirmation gate; Skill text matches the /do PR review flow) -> FR-374 -> FR-195 -> FR-372], [KL-12], [KL-15], [KL-18], [KL-19], [KL-20], [KL-21], [SKL-14]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` sections 6.2, 7, and 9.
- **Notes:** The direct run pins every `gh` call to `<host>/<owner>/<repo>` (name checks `^[A-Za-z0-9.-]+$` and `^[A-Za-z0-9._-]+$`) and the inline-comment call to `--hostname '<host>'`.
- **Notes:** The skill drafts nothing itself; the Workflow Integration example names `reviewer`, `code-reviewer`, the lane agents, the merge, and the `code-reviewer` draft; `allowed-tools` is not widened.
- **Acceptance checks:** Workflow Integration names the reviewer set and the merge; the cap reads 5; the run folder and cleanup name `comment-01.json` to `comment-20.json`; the size-check and inline-comment forms carry the "unverified" label until verified.

### Step 12: FSA table verification
- **Files:** `scripts/check-fsa-tables.js` (modify only if its run shows a need; no edit planned), `hooks/lib/fsa-tables.js` and `hooks/lib/fsa-paths.js` (no change planned)
- **Satisfies:** [AG ADDED Req (Four read-only review agents) -> FR-367 -> NFR-050]
- **Code references:** J
- **Notes:** Design: `specs/design-lane-reviewers.md` section 11 (no `fsa-tables.js` change); the shipped-checklist catalog lookup is the Step 15 test, not a `release-check.js` edit (design section 5, step 4; RM Req 36).
- **Notes:** The four agents carry no `## States` table, so run `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` to confirm; change a file only if it exits 1.
- **Acceptance checks:** `check-fsa-tables.js --check` exits 0 with the four agents present.

### Step 13: Registry and model routing
- **Files:** `skills/do/references/agent-registry.md` (modify: four rows whose Tools column matches the frontmatter, count 20), `skills/do/references/model-routing.md` (modify: the four Opus agents)
- **Satisfies:** [AG ADDED Req (Four read-only review agents) -> FR-367 -> FR-326], [AG MODIFIED Req (Declare the default models) -> FR-066 -> FR-367]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` section 11.
- **Notes:** Eight agents read `opus` after the change: `reviewer`, `code-reviewer`, `solutions-architect`, `researcher`, and the four new ones.
- **Acceptance checks:** each new agent has one registry row; each row's Tools column equals its frontmatter `tools`; `model-routing.md` states Opus at high effort for the four.

### Step 14: Agent count 16 to 20 and release 1.18.0
- **Files:** `plugins/assist-plugin/.claude-plugin/plugin.json` (description count, version), `.claude-plugin/marketplace.json` (description count, version), `README.md` (agents count at `:364`, the `### assist-plugin v` heading)
- **Files:** `MARKETPLACE.md` (list and count at `:14` and `:45`, version heading, Versioning sentence), `CLAUDE.md` (Agents heading and table with four rows, the Plugin line), `plugins/assist-plugin/Claude.md`, `plugins/assist-plugin/docs/SPECIFICATION.md`
- **Files:** `plugins/assist-plugin/docs/ARCHITECTURE.md` (`:7`, `:61-85`, `:93`, `:293`), `plugins/assist-plugin/docs/TOKEN_OPTIMIZATION.md` (`:11`, `:12-15`); both list the four new agents and the Opus count of 8
- **Files:** `skills/do/references/agent-registry.md` (agent count only, with Step 13), `CHANGELOG.md` (newest heading 1.18.0, entries for the four agents, the caps, the PR run, and the unverified command forms)
- **Satisfies:** [AG MODIFIED Req (Ship 16 agent files with model, effort, and tools) -> FR-065 -> FR-367], [AG Change Log 2026-12-21 -> FR-367], [decisions/20261221-01 -> release 1.18.0]
- **Code references:** M
- **Notes:** Design: `specs/design-lane-reviewers.md` section 11 (count text).
- **Notes:** The tests that pin the count of 16 agents change with this step (part 3 row P20).
- **Notes:** Update every place on the `CLAUDE.md` "Keeping counts in sync" checklist; the skill count (22) does not change.
- **Notes:** "16 agents" sits in `.claude-plugin/marketplace.json:13`, `MARKETPLACE.md:14,45`, `README.md:364`, `plugin.json:4`; check `CLAUDE.md`, `Claude.md`, and `docs/SPECIFICATION.md` for other forms.
- **Acceptance checks:** `Grep` for "16 agent" and "Agents (16)" returns nothing in the listed files; every version file reads 1.18.0; `sync-writing-standard.js --check` and `check-fsa-tables.js --check` exit 0; the CHANGELOG newest heading reads 1.18.0.

### Step 15: Tests, owned by `developer-tester` (4b)
- **Files:** test paths only, black-box from the specs: `tests/hooks/review-gate.test.js`, `tests/hooks/review-gate-scoped.test.js` (extend: caps 4, 5, 6, default 3, no early stop after the cap)
- **Files:** `tests/hooks/review-report.test.js` (extend: prefixes, merged id and aliases, merged status, own-lane exemption)
- **Files:** `tests/hooks/confirmation-store.test.js`, `tests/hooks/confirmation-record.test.js` (extend: additive `review_hash`), `tests/hooks/severity-catalog.test.js` (extend: every shipped checklist identifier has an entry)
- **Files:** `tests/scripts/sync-writing-standard-blocks.test.js` (extend: four new agent targets), `tests/scripts/check-fsa-tables.test.js` (confirm unchanged)
- **Files:** existing tests that pin replaced text, each paired in [part 3](task-plan-lane-reviewers-20261222-045239-part3.md) with its exact new text or "no change expected" (rows P1 to P20; retire the FR-218 cap assertions that FR-359 supersedes): `tests/skills/contracts-revision-cap.test.js` (`:148-176`, `:228-283`), `tests/skills/contracts-do-1-12-0.test.js` (`:448`, `:495`, `:522`, `:531`)
- **Files:** `tests/skills/contracts-scoped-review.test.js` (`:490`, row P14), `tests/skills/contracts-reviewer-machinery.test.js` (`:465-468`, `:472`, `:522-528`, `:556-564`, `:570-583`; no change expected at `:199-209`, `:237-240`, `:511-514`), `tests/skills/contracts-skills-1-12-0.test.js` (`:868-876`, 20 agents, row P20)
- **Files:** tests for Step 7a beside the existing label and precision-report tests; text checks for `llm-security-checklist.md:236-240` and `assist-plugin-rule.md:159` (Step 8)
- **Files:** new files under `tests/` beside them for the four agent frontmatters, the registry-to-directory match, agent count 20 and Opus count 8, the read-only tool lists of nine agents, and the "Keeping counts in sync" places reading 20
- **Satisfies:** [RM Req 33 to 37 and MODIFIED Req 1, 2, 4, 5, 25 -> traceability table], [RG Req 26 to 32 -> traceability table], [DI Req 22 to 29 -> traceability table], [AG 2026-12-21 -> traceability table], [PR 2026-12-21 -> traceability table], [NFR-041], [NFR-050]
- **Code references:** J
- **Notes:** `developer-tester` owns every path in this step; the `developer` writes none.
- **Notes:** Targets by Scenario title: "Cap passed to the library", "Cap out of range", "Fifth dispatch held" (`dispatchLimit`); "Duplicate finding across reviewers", "Reviewer ids do not collide" (merge); "Body-only review bound by the hash" (store and hook); "Shipped checklists all mapped" (catalog); "Registry rows", "Catalog complete", "Opus agents", "Count out of sync" (agents); "Synced blocks in a lane agent" (sync).
- **Notes:** Markdown-text behavior is read through file-content assertions on the `/do` references and skill text; a live `gh` or `bkt` run is not a test target.
- **Acceptance checks:** `node --test` over all of `tests/` exits 0 after Steps 1 to 14 land, with no retired FR-218 cap assertion left; each Scenario in the traceability tables has one named test or a stated reason it is a markdown-text check.

---

## Ordering Rationale

- **Step 8-11:** `/do` references, PR flow, skill. **Step 12-14:** Release check, registry, counts, version.
- **Step 15:** Tests, owned by `developer-tester`; test paths only (the developer never writes test paths).

---

## Notes for Developer

- Read `languages/javascript.md` of the `code` skill before each JavaScript step; add traceability comments per `references/traceability-comment-format.md`.
- Run `sync-writing-standard.js --check` and `check-fsa-tables.js --check` (under `plugins/assist-plugin/scripts/`) at the end.
- The change edits `agents/`, `skills/`, `rules/`, and `hooks/`, so the OWASP for LLM gate applies (FR-061, FR-199, NFR-036).
- The build writes no file under `specs/`, `docs/requirements/`, or `decisions/`.
