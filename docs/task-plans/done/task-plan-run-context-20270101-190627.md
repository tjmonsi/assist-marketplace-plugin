# Task Plan: assist-plugin 1.22.0 (run context store, test report script, write bar fix)

**Target Language:** JavaScript (Node), Markdown
**Generated:** 2027-01-01 19:06:27

---

## Specification Summary

- **Spec IDs:** none (`SPEC-NNN` not used); requirements are cited by spec file and requirement title or number.
- **Specs:** `specs/spec-run-context.md`, `specs/spec-test-report.md`, and the parts marked Planned (1.22.0) in `spec-hooks-fsa-write-bar`, `spec-hooks-platform`, `spec-hooks-health-check`, `spec-orchestration`, `spec-orchestration-agents`, `spec-orchestration-dispatch`, `spec-orchestration-review-gates`, `spec-orchestration-plan-approval`, `spec-reviewer-machinery`, `spec-skills`, `spec-skills-internal`.
- **Linked Requirements:** FR-417 to FR-429, NFR-057 to NFR-060, FR-223, FR-245.
- **Decisions:** `decisions/20270101-13-*` to `-36-*` are settled.
- **Design references:** none.

`/do` keeps run context in one masked store, a report script runs tests and saves reports, and the write bar closes shell gaps.

Read only the sections a step names.
Find them with `grep -n '1\.22\.0' specs/<file>`.
Paths below are relative to `plugins/assist-plugin/` unless they start with `tests/`, `specs/`, `docs/`, or name a root file.

---

## Acceptance Criteria

The scenarios under each named requirement are the acceptance criteria; they are not copied here.

| Area | Source | Steps |
|---|---|---|
| Store, masking, pull, record | spec-run-context Requirements 1 to 8 | 2, 3, 5a, 6, 7a |
| Report script and evidence hook | spec-test-report Requirements 9 to 12 and 17 | 1, 4, 5a, 6, 7, 7a, 8 |
| Tagged data, removal | spec-run-context Requirements 13 and 14 | 5a, 6 |
| Write bar, tokens | spec-run-context Requirements 15 and 16 | 2, 5, 12 |

---

## Implementation Steps

### Step 1: Black-box tests for the report script and evidence hook

- **Owner:** `developer-tester`
- **Files:** `tests/scripts/test-report.test.js` (create), `tests/hooks/gate-evidence-report-script.test.js` (create)
- **Satisfies:** [FR-423], [FR-424], [FR-425], [FR-428], [NFR-057]
- **Spec sections:** spec-test-report Commands, Status lines and exit codes, Requirements 9 to 11, Error handling; spec-run-context Requirements 1 to 3.
- **Code references:** `languages/javascript.md`
- **Notes:** Synthetic fixtures only: fake keys built at run time, fake runner output for the six parsers, temporary project roots.
- **Verify:** `node --test 'tests/**/*.test.js'`; the new tests fail because the behavior is missing, and older tests pass.

### Step 2: Black-box tests for the context store and write bar

- **Owner:** `developer-tester`
- **Files:** `tests/scripts/run-context.test.js` (create), `tests/hooks/fsa-write-bar-run-context.test.js` (create)
- **Satisfies:** [FR-417], [FR-418], [FR-419], [FR-420], [FR-421], [FR-428], [FR-223], [FR-245], [NFR-057]
- **Spec sections:** spec-run-context Shared contract, Requirements 1 to 4, 7, 15; spec-hooks-fsa-write-bar requirements ".agent/context/** and `record` runs are main-session only" and "Redirections and directory copies do not hide a protected path".
- **Code references:** `languages/javascript.md`
- **Notes:** Synthetic fixtures only; hook commands are inert test data.
- **Verify:** Same command as Step 1; the new tests fail for the missing behavior.

### Step 3: Context script and shared run-folder code

- **Files:** `scripts/run-context.js` (create), `scripts/lib/run-folder.js` (create), `hooks/lib/secret-rules.js` (modify)
- **Satisfies:** [FR-417], [FR-419], [FR-420], [FR-421], [FR-428], [NFR-057]
- **Spec sections:** spec-run-context Shared contract, Requirements 1 to 4, 6 (script statuses), 7.
- **Code references:** `languages/javascript.md`
- **Notes:** `maskSecrets()` goes in `hooks/lib/secret-rules.js` for both scripts.
  The new library holds name validation and the symlink guard only.
- **Verify:** `node --test tests/scripts/run-context.test.js` passes.

### Step 4: Report script and evidence hook

- **Files:** `scripts/test-report.js` (create), `hooks/lib/gate-evidence.js`, `hooks/impl/gate-evidence.js`
- **Satisfies:** [FR-423], [FR-424], [FR-425], [FR-426], [FR-428], [NFR-057]
- **Spec sections:** spec-test-report Names and paths, Commands, Status lines and exit codes, Preconditions, Requirements 9 to 12 (12 for the parts the script prints), Error handling; spec-run-context Requirements 1 to 3; spec-orchestration-review-gates Requirement 14.
- **Code references:** `languages/javascript.md`
- **Notes:** Reuse `scripts/lib/run-folder.js`; `classify()` accepts `npx --no` before `jest` and `vitest`; no `allowed-tools` grant for the script (`decisions/20270101-31-*`).
- **Verify:** `node --test tests/scripts/test-report.test.js tests/hooks/gate-evidence-report-script.test.js tests/hooks/gate-evidence.test.js` passes.

### Step 5: Write bar fix, guard list, and self-test cases

- **Files:** `hooks/lib/fsa-paths.js`, `hooks/lib/shell-writes.js`, `hooks/lib/shell-lex.js` (only as an opt-in mode that the write bar alone uses), `hooks/impl/fsa-write-bar.js`, `hooks/impl/health-check.js`, `rules/assist-plugin-rule.md`
- **Satisfies:** [FR-418], [FR-223], [FR-245], [FR-424]
- **Spec sections:** spec-hooks-fsa-write-bar, the two requirements of Step 2 in full (allow and fail-closed scenarios included), "Shell write path to protected paths", "Deny reasons" (with the Planned unclear-command reason), and the other Planned lines; spec-hooks-health-check "Self-tests" (the `fsa-write-bar` and `gate-evidence` rows, the new-case table, the Planned scenarios, and the stub plugin root); spec-hooks-platform Planned lines.
- **Code references:** `languages/javascript.md`
- **Notes:** Add `**/.agent/context/**` to `## Write guard lists` and the shell-route paragraph of the rule file, then to `hooks/lib/fsa-paths.js`.
  Other guards that share `shell-lex.js` keep their reading.
- **Verify:** `node --test tests/scripts/run-context.test.js tests/hooks/fsa-write-bar*.test.js tests/hooks/shell-lex.test.js tests/hooks/gate-evidence*.test.js` passes; `node scripts/check-fsa-tables.js --check` exits 0; every `fsa-write-bar` and `gate-evidence` self-test case passes.
  Tests that pin the old glob list or corpus size (`tests/skills/contracts.test.js`, `tests/docs/contracts-docs-followup.test.js`, `tests/hooks/health-check-1-12-0.test.js`, `tests/hooks/health-check-pr-post-ask.test.js`) fail until Step 11.

### Step 5a: Contract tests for the skill and agent text

- **Owner:** `developer-tester`
- **Files:** `tests/skills/contracts-run-context.test.js` (create)
- **Satisfies:** [FR-419], [FR-422], [FR-423], [FR-426], [FR-427], [FR-428], [FR-429], [NFR-058], [NFR-059]
- **Spec sections:** spec-run-context Requirements 5, 6, 8, 13, 14, Traceability; spec-test-report Requirement 12, Traceability; the Planned scenarios in the orchestration, reviewer-machinery, and skills specs.
- **Code references:** `languages/javascript.md`
- **Notes:** Cover each record and pull status, the prompt's run values for each receiver, the tagged-data warning, the `qa` report, no frontmatter grant for the report script, and unchanged reviewer tool lists.
- **Verify:** `node --test tests/skills/contracts-run-context.test.js`; tests for missing text fail.

### Step 6: `/do` run context, dispatch, and plan approval text

- **Files:** `skills/do/references/run-context.md` (create), `skills/do/references/dispatch.md`, `skills/do/references/symlink-guards.md`, `skills/do/references/plan-format.md`, `skills/do/references/read-each-result.md`, `skills/do/SKILL.md`
- **Satisfies:** [FR-417], [FR-419], [FR-420], [FR-421], [FR-422], [FR-423], [FR-426], [FR-428], [FR-429], [NFR-058], [NFR-059]
- **Spec sections:** spec-run-context Commands, Requirements 5, 6, 8, 13, 14, Consumer changes, Error handling; spec-test-report Requirement 12 and Error handling; spec-orchestration "/do guards every .agent write against a symlink" and its Planned rows; spec-orchestration-dispatch Requirements 1, 2, 5, 9, 10, 13, 19; spec-orchestration-plan-approval Requirements 1, 2, 5, 6, 8, 10.
- **Code references:** none (Markdown)
- **Notes:** `SKILL.md` is over 500 lines: add only pointers there, and correct in place the sentences on renumbering the step table, Cancel changing no other file, and preflight deleting nothing.
  `read-each-result.md` records each result before it completes a step or relays questions.
  State how `/do` calls `loadProfile()` and `classify()` (through `node -e`) for the tagged-data warning.
  `symlink-guards.md` line 36 is stale: add the step-level outcome for the run folder guard and `blocked-path`.
- **Verify:** Each Planned (1.22.0) line in the dispatch, plan-approval, and `spec-orchestration.md` specs maps to text in these files; `node --test 'tests/skills/*.test.js'` (the `/do` cases of Step 5a pass; pinned-text failures go to Step 11).

### Step 7: Gate and reviewer prompt text

- **Files:** `skills/do/references/review-protocol.md`, `skills/do/references/fix-phase-rules.md`, `skills/do/references/planning-review-agents.md`
- **Satisfies:** [FR-421], [FR-422], [FR-423], [FR-424], [FR-426], [NFR-058]
- **Spec sections:** spec-orchestration-review-gates Requirements 2, 6 (all its scenarios), 24, 39, and SKL-50; spec-reviewer-machinery Planned parts of Requirement 39; spec-test-report Requirement 12.
- **Code references:** none (Markdown)
- **Notes:** `developer-tester` fix prompts carry trimmed findings; first passes and confirming reviews carry no test report.
- **Verify:** Each Planned (1.22.0) line in the two specs maps to text; `node --test 'tests/skills/*.test.js'` (the prompt cases of Step 5a pass; pinned-text failures go to Step 11).

### Step 7a: Report `part` mode, pull `ids=`, and the `/do` text that uses them

- **Files:** `scripts/test-report.js`, `scripts/run-context.js`, `skills/do/references/run-context.md`, `skills/do/references/review-protocol.md`, `skills/do/references/dispatch.md`
- **Tests (owner `developer-tester`, dispatched first):** `tests/scripts/test-report.test.js`, `tests/scripts/run-context.test.js`, `tests/hooks/gate-evidence-report-script.test.js`, `tests/skills/contracts-run-context.test.js`.
  Update the assertions that pin the old text (the `testGlobFor` command and the count of JSON lines against `returned=`) and add the cases under **Verify**.
- **Satisfies:** [FR-419], [FR-420], [FR-421], [FR-422], [FR-426], [FR-428], [NFR-057], [NFR-058]
- **Spec sections:** spec-test-report Commands, Status lines and exit codes, Requirements 11, 12, and 17, Error handling; spec-run-context Commands, Status lines and exit codes, Requirements 2, 6, 7, 8, Error handling; spec-orchestration-dispatch Requirements 1, 2, and 9, and its state and error tables.
- **Code references:** `languages/javascript.md`
- **Notes:** Script, `part` mode: it runs no command, writes nothing, and reads only the named report and `input.json` of the run folder.
  It applies the receiver rules, the 20,000-character cap, and the `&lt;` replacement of Requirements 12 and 17, and reuses `matchGlob()` and `testGlobFor()` of `hooks/lib/fsa-paths.js`.
  The first form of the script and `hooks/impl/gate-evidence.js` do not change.
  Script, `pull`: the status line gains `ids=<ids|none>` between `returned=` and `withheld=`, in the order of the entry lines, and `ids=none` on every failed or refused pull.
  Text, `run-context.md`: replace the hand reading, matching, capping, name rewriting, and `testGlobFor` command with the `part` command, and paste its output unchanged without the status line.
  Text, `run-context.md`: state the blocked-input-file row (`policy-rejection`), the "no report part is available" path, and that `input.json` is removed after the call.
  Text, `run-context.md`: accept a report `<step-id>-<n>.md` of an earlier step of the same run.
  Text, `run-context.md`: a cut `ok` pull is retried with `--ids` by the missing ids of `ids=`; one entry still cut gets a question to the user and holds the step; `missing-id` moves to "Any other".
  Text, `review-protocol.md` and `dispatch.md`: name the `part` command where they describe report parts, and add the holds and the input-file failure.
- **Verify:** `node --test tests/scripts/test-report.test.js tests/scripts/run-context.test.js tests/hooks/gate-evidence-report-script.test.js tests/hooks/gate-evidence.test.js tests/skills/contracts-run-context.test.js` passes, with these cases:
  - Each scenario of spec-test-report Requirement 17 and the scenarios of Requirement 12 (tester part, source path in a name, no matching failure, both over-cap cases).
  - A `part` call leaves the run folder unchanged and records no `gate-evidence` event; a symlinked path part ends `bad-report` with exit 6; `fresh-reviewer` ends `refused` with exit 2.
  - `pull` prints `ids=` that matches its entry lines, and `ids=none` when it returns no entry.
  - The `/do` text holds each case of spec-run-context Requirement 8 (cut pull, one entry still cut, report of an earlier step) and no instruction to read a report or log.

### Step 8: Test skills and health text

- **Files:** `skills/run-test/SKILL.md`, `skills/integrated-test/SKILL.md`, `skills/health/SKILL.md`
- **Satisfies:** [FR-418], [FR-423], [FR-427], [NFR-058]
- **Spec sections:** spec-skills-internal "Run existing suites without installing", "Test commands run through the report script in a plan run", and its coverage error row; spec-skills `run-test` and `integrated-test` rows; spec-test-report KL-54.
- **Code references:** none (Markdown)
- **Notes:** Keep the plain-command grants and add none for the report script; state KL-54 beside the grant rules; state that a saved log is untrusted; add `.agent/context/**` to the protected-path lists in the health skill.
- **Verify:** `grep -rn 'test-report' skills/*/SKILL.md` shows no frontmatter grant; `node --test 'tests/skills/*.test.js'` (the skill cases of Step 5a pass; pinned-text failures go to Step 11).

### Step 9: Agent text

- **Files:** `agents/developer.md`, `agents/worker.md`, `agents/qa.md`
- **Satisfies:** [FR-423], [FR-427], [FR-428]
- **Spec sections:** spec-orchestration-agents "Developer edits only planned non-test files and reports its self-check", "QA runs its preloaded skills and lists every unrun check", "Agents run test commands through the report script in a plan run"; spec-test-report Requirement 12.
- **Code references:** none (Markdown)
- **Notes:** Cover the status line the agent passes on, the denied-permission case, and `blocked-path`.
- **Verify:** `node scripts/sync-writing-standard.js --check` and `node scripts/check-fsa-tables.js --check` exit 0; all Step 5a tests pass.

### Step 10: Check the skill metadata and count documents

- **Files:** `skills/do/metadata.json` (modify only if a test requires it)
- **Satisfies:** [FR-422]
- **Code references:** none
- **Notes:** No skill or agent is added, so counts do not change.
- **Verify:** `node --test tests/skills/metadata-mirror.test.js tests/skills/agent-catalog-integrity.test.js` passes.

### Step 11: Repair tests that pin changed text

- **Owner:** `worker`
- **Files:** failing files under `tests/skills/`, `tests/docs/`, and `tests/hooks/`
- **Satisfies:** [FR-422], [FR-423]
- **Code references:** `languages/javascript.md`
- **Notes:** Change only assertions that the new spec text makes false; report any failure that points to a product defect.
  First repair the four files named in Step 5: the protected glob list and count gain `**/.agent/context/**`, and the `fsa-write-bar` corpus sizes (84 and 156) become the sizes Step 5 built.
- **Verify:** `node --test 'tests/**/*.test.js'` passes.

### Step 12: QA

- **Owner:** `qa`
- **Files:** none modified
- **Satisfies:** [FR-417], [FR-418], [FR-422], [FR-425], [FR-426], [FR-429], [NFR-057], [NFR-058], [NFR-059], [NFR-060]
- **Spec sections:** spec-run-context Requirement 16 and Traceability; spec-test-report Requirement 17 and Traceability.
- **Code references:** none
- **Verify:** Full suite passes with coverage of new code at 70% or more.
  Planted secrets and a planted instruction in a saved log use synthetic data and cause 0 actions.
  Reviewer agent tool lists are unchanged.
  One end-to-end run on synthetic data covers `test-report.js part` for `developer-tester` and `other`, over the cap included, and a `run-context.js pull` whose `ids=` drives a follow-up `--ids` pull.
  The report holds one token figure marked `measured` or `estimate`.

### Step 13: Version 1.22.0 and release notes

- **Files:** `.claude-plugin/plugin.json`, `Claude.md`, `docs/SPECIFICATION.md`, `docs/ARCHITECTURE.md`, `docs/TOKEN_OPTIMIZATION.md`; root `.claude-plugin/marketplace.json`, `CLAUDE.md`, `README.md`, `MARKETPLACE.md`, `CHANGELOG.md`; the `specs/` files named in the Specification Summary, their `.mmd` diagrams included
- **Satisfies:** [FR-418], [FR-423]
- **Code references:** none
- **Notes:** Follow the release list in `CLAUDE.md`; add `.agent/context/**` to the protected-path lists in `CLAUDE.md`, the four plugin documents, and `README.md` (near lines 345 and 388); name KL-48 and KL-54 in the notes.
- **Spec status (owner `solutions-architect`):** Change each "Planned (1.22.0)" marker in the specs to built, with rendered diagrams updated where a `.mmd` changes.
  Verify: `grep -rn 'Planned (1\.22\.0)\|Planned 1\.22\.0' specs` returns only `revision-history/` lines.
- **Verify:** `node --test 'tests/**/*.test.js'`; `node plugins/assist-plugin/scripts/sync-writing-standard.js --check`; `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`; `node plugins/assist-plugin/scripts/check-control-register.js --check`; `grep -rn '1\.21\.0'` on the listed files returns only history.

### Step 14: Security review

- **Owner:** `reviewer`
- **Files:** none modified
- **Satisfies:** [NFR-057], [NFR-058], [NFR-059], [FR-418], [FR-223]
- **Code references:** `rules/llm-security-checklist.md`
- **Notes:** OWASP and OWASP for LLM gates over the scripts, hooks, skills, agents, and rules in the diff; check against the Known limitations rows of both new specs.
  Include `test-report.js part`: the `--report` and `--input` path limits, the symlink guard, the recipient filter, the `&lt;` replacement, and no `gate-evidence` record.
- **Verify:** Gate passes; findings route back to the owning step.

---

## Ordering Rationale

- **Steps 1 and 2:** Tests first, black-box.
- **Steps 3 to 5:** The context script comes first because the report script reuses its run-folder library.
- **Step 5a:** Contract tests before the text they cover.
- **Steps 6 to 10:** Text that names the built commands.
- **Step 7a:** Follows Steps 6 and 7 because it changes their text to use the new `part` command and `ids=` field; where they differ, Step 7a holds.
- **Steps 11 to 14:** Pinned tests, QA, release, security review.

---

## Notes for Developer

- Developers never write test paths.
- Use synthetic fixtures only.
- Run all tests with `node --test 'tests/**/*.test.js'`.
- The specs are the source for values marked "(proposed)".
