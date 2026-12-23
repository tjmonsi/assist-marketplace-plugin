# Task Plan: Lane reviewers (lane-reviewers), part 3 of 3: pinned sentences and their exact text

**Parts:** [part 1](task-plan-lane-reviewers-20261222-045239.md) (Steps 1 to 7a), [part 2](task-plan-lane-reviewers-20261222-045239-part2.md) (Steps 8 to 15), this part (the pinned-text rows P1 to P20 that Steps 4, 8, 9, and 15 cite).
**Rule:** a sentence an existing test or checker matches stays byte-identical unless a row below gives its exact replacement; the source and the test line change in the same step.
Paths are relative to `plugins/assist-plugin/` unless they start at `tests/`; line numbers were re-read on 2026-12-22, and the developer re-reads each before editing.
FR-359 text used below: the four choices are fix then one final review, up to 2 more rounds, waive, abort. FR-301 early stop keeps continue, waive, or abort.

## Rows by source

### P1: `skills/do/references/review-protocol.md:100-102` (Lanes and gates rows), Step 8
- **Replace the three rows with:** `| defect-depth (DD) | Pre-Test Code Review Gate; Security Gate; Code Review Gate (`review-defect-depth`, also in a PR review run when selected) |`
- **Replace the three rows with:** `| test-integrity (TI) | Testing Gate, applied by `qa` (D-17); Code Review Gate (`review-test-integrity`, also in a PR review run when selected); Planning Document Review Gate (TI-05, TI-06, by `document-reviewer` only) |`
- **Replace the three rows with:** `| architecture-safety (AS) | Code Review Gate (`review-architecture-safety`, also in a PR review run when selected); Planning Document Review Gate (AS-04, by `document-reviewer` only) |`
- **Add after the table (`:104`), in a new sentence:** "At most four reviewer dispatches run at once at the Code Review Gate, five in a PR review run, and three elsewhere." It holds no digit before "iterations" and no "cap 3, 5, 15, or 20", so the scan of `revision-cap.test.js:119-135` (patterns `\b(3|5|15|20) (review )?iterations\b` and `(max|maximum|cap)( of)? (3|5|15|20)`) still passes.
- **Tests:** `tests/skills/contracts-reviewer-machinery.test.js:181-197` and `:199-209` (the four-gate comparison with the register) and `:237-240` (register row keeps "Testing Gate (applied by qa, D-17)"): no change expected; the defect-depth row holds no "Testing Gate", the architecture-safety row holds no Testing, Security, or Pre-Test text, and both tables agree on the four gates.
- **Keep byte-identical:** `:96` ("holds the register of 23 checklist items in three lanes (DD, TI, AS)", "so the register adds no gate and no cap (the cap of 10 stays)", pinned at `:212-213`), and `rules/reviewer-checklists.md:52` ("No new gate and no new cap is added. The cap of FR-218 and every gate bound stay unchanged.", pinned at `:214`).

### P2: `review-protocol.md:186` (Exhausting a gate), Step 8
- **Replace the end of the paragraph:** "`/do` runs no further developer or reviewer round, dispatches no `code-reviewer` pass, and never rewrites the artifact itself. It escalates to the user, presenting the unresolved findings with three choices." becomes "`/do` runs no round beyond the passes the chosen option names, and never rewrites the artifact itself. It offers the user four choices, presenting what still needs fixing."
- **Keep byte-identical:** "A gate that reaches the cap without approval ends the loop" and "never rewrites the artifact itself" (`revision-cap.test.js:142`, `:145`).
- **Tests:** `tests/skills/contracts-revision-cap.test.js:143` becomes `/`\/do` runs no round beyond the passes the chosen option names/`; `:144` (no `code-reviewer` pass) is retired, because the chosen option may dispatch `code-reviewer`; `:149` becomes `/It offers the user four choices, presenting what still needs fixing/`.

### P3: `review-protocol.md:190-192` (choice table), Step 8
- **Replace the `continue` row with:** `| `final-review` | One fix pass for the listed findings, then one final review; at a gate that needs two approvals, one confirming review with no fix pass follows an approved final review. A finding in either review ends the choice with no further fix pass, and `/do` offers the four choices again |`
- **Add after it:** `| `more-rounds` | At most two more rounds, each a fix pass and a review; a round after an approved review runs the review with no fix pass. After the second round without the gate's pass rule met, `/do` offers the four choices again |`
- **Keep byte-identical:** the `waive` row (`:193`) and the `abort` row (`:194`).
- **Tests:** `revision-cap.test.js:150` filter becomes `(final-review|more-rounds|waive|abort)`, `:152` becomes `/^\| `([\w-]+)` \|/` (a hyphenated label fails `\w+`), the expected list at `:153` becomes `["final-review", "more-rounds", "waive", "abort"]`, and `:160` becomes `/^\| `(final-review|more-rounds|waive|abort)` \|/`; `:163-164` become `/One fix pass for the listed findings, then one final review/` on `final-review` and `/At most two more rounds/` on `more-rounds`; `:165-166` unchanged; `tests/skills/contracts-reviewer-machinery.test.js:465-468` rows become `"| final-review |"`, `"| more-rounds |"`, `"| waive |"`, `"| abort |"` and the test title reads "the four escalation choices".

### P4: `review-protocol.md:198` (Early stop), Step 8
- **Replace:** "escalates with the same three choices, `continue`, `waive`, or `abort`, and the same rules above" becomes "escalates with the three early-stop choices, `continue`, `waive`, or `abort`, and the same rules above. `continue` resumes the loop with the same prompt and the findings; at the cap the four choices apply instead" (the early-stop `continue` is defined here because the cap table no longer holds a `continue` row; `dispatch.md:132` and `fix-phase-rules.md:124` keep their text).
- **Test:** `reviewer-machinery.test.js:472` expected text becomes "When the same finding stays open across consecutive passes and the re-review cites no new evidence for it, /do stops the loop and escalates with the three early-stop choices, continue, waive, or abort".
- **Keep byte-identical:** the rest of `:198` (`:476`, `:482-484`, `:489-490`, `:494`).

### P5: `review-protocol.md:318`, `:425`, `:484`, `:571`, Step 8
- **`:318` and `:425`:** "10 iterations reached: no further round; escalate to the user with continue, waive, or abort (see "Exhausting a gate")" becomes "10 iterations reached: no round beyond the passes the chosen option names; escalate to the user with the four choices of FR-359 (see "Exhausting a gate")" (keeps "10 iterations", "reached", "escalat" that `revision-cap.test.js:191-197` counts).
- **`:484`:** "`/do` runs no further developer or reviewer round and asks the user to continue, waive, or abort (see "Exhausting a gate")" becomes "`/do` runs no round beyond the passes the chosen option names and offers the user the four choices of FR-359 (see "Exhausting a gate")".
- **`:571`:** "at the cap, no further round and escalation to the user: continue, waive, or abort (see "Exhausting a gate")" becomes "at the cap, no round beyond the passes the chosen option names and escalation to the user with the four choices of FR-359 (see "Exhausting a gate")".
- **Other "no further round" cap clauses** (`:278`, `:359`, `:480`; `rules/assist-plugin-rule.md:273`): replace "no further round" with "no round beyond the passes the chosen option names", keeping the words "escalat" and "10 iterations"; `:359` keeps "escalates to the user with the last qa report and the unresolved findings".
- **Tests:** none pin `:484` or `:571`; grep `tests/` first; `:199-226` need no change (they read "escalat" and the cross-reference count).

### P6: `review-protocol.md:333` (OWASP for LLM Gate), Step 8
- **Replace:** "at the cap of 10 iterations run no further round and escalate to the user with continue, waive, or abort (see "Exhausting a gate")" becomes "at the cap of 10 iterations run no round beyond the passes the chosen option names and escalate to the user with the four choices (see "Exhausting a gate")".
- **Tests:** `revision-cap.test.js:230` pattern ends "...at the cap of 10 iterations run no round beyond the passes the chosen option names and escalate to the user with the four choices"; `tests/skills/contracts-do-1-12-0.test.js:448` pattern becomes `/at the cap of 10 iterations run no round beyond the passes the chosen option names and escalate to the user with the four choices \(see "Exhausting a gate"\)/`.

### P7: `skills/do/SKILL.md:71` (loops row), Step 8
- **Replace:** "escalate to the user at the cap of 10 (continue, waive, or abort; no further developer or reviewer round)" becomes "escalate to the user at the cap of 10 (fix then one final review, up to 2 more rounds, waive, or abort; no round beyond the passes the chosen option names)".
- **Keep byte-identical:** "`waive` completes the step with the waiver recorded", "`abort` marks it `failed`", "2 consecutive approvals, or the cap of 10 per gate".
- **Test:** `revision-cap.test.js:238` pattern becomes the new parenthesis text (escape the parentheses).

### P8: `dispatch.md:92` (Review gates), Step 8
- **Replace:** "runs no further developer or reviewer round and dispatches no code-reviewer pass. `/do` escalates to the user with the unresolved findings and the choices continue, waive, or abort." becomes "runs no round beyond the passes the chosen option names. `/do` offers the four choices with what still needs fixing: fix then one final review, up to 2 more rounds, waive, or abort."
- **Keep byte-identical:** "A gate that reaches its cap of 10 iterations without approval (the OWASP for LLM Gate included)", `waive`, `abort`, "Only the user's answer picks a choice", "The main agent never rewrites the artifact itself".
- **Tests:** `revision-cap.test.js:245` and `contracts-do-1-12-0.test.js:492` patterns become `/A gate that reaches its cap of 10 iterations without approval \(the OWASP for LLM Gate included\) runs no round beyond the passes the chosen option names/`; `revision-cap.test.js:246` and do-1-12-0 `:495` become `/`\/do` offers the four choices with what still needs fixing: fix then one final review, up to 2 more rounds, waive, or abort/`; `:247-248` unchanged.

### P9: `agents/code-reviewer.md:129`, Step 4
- **Replace the second sentence:** "At the cap of 10 iterations `/do` dispatches no further pass to this agent; it escalates to the user with continue, waive, or abort." becomes "At the cap of 10 iterations `/do` offers the user the four choices of FR-359 and dispatches this agent only for the passes the chosen option names."
- **Tests:** `revision-cap.test.js:260` and `contracts-do-1-12-0.test.js:522` patterns (`The OWASP for LLM Gate also reaches this agent as a gate reviewer. At the cap of 10 iterations ...`) take the new second sentence; do-1-12-0 `:523` (no "as the binding final pass") unchanged.

### P10: `agents/code-reviewer.md` (sibling sentence), Step 4
- **Replace:** "`/do` owns the one cap of 10 iterations and, at the cap, escalates to the user instead of dispatching another pass" becomes "`/do` owns the one cap of 10 iterations and, at the cap, offers the user the four choices of FR-359 instead of dispatching another pass on its own".
- **Test:** `revision-cap.test.js:261` pattern becomes `/`\/do` owns the one cap of 10 iterations and, at the cap, offers the user the four choices of FR-359 instead of dispatching another pass on its own/`.

### P11: `skills/do/references/agent-registry.md:29`, Step 8
- **Replace the parenthesis:** "(at the cap of 10 iterations `/do` escalates to the user: continue, waive, or abort; no further round and no binding final pass)" becomes "(at the cap of 10 iterations `/do` offers the user the four choices: fix then one final review, up to 2 more rounds, waive, or abort; no round beyond the passes the chosen option names and no binding final pass)".
- **Test:** `revision-cap.test.js:267` pattern takes the new parenthesis text.

### P12: `dispatch.md:102` and `:115`, Step 8
- **`:102`:** "`mergeFindings(reports)`" becomes "`mergeFindings(reports, pairs)`" and "`dispatchLimit(running, ready)`" becomes "`dispatchLimit(running, ready, cap)`"; a function that takes one argument still gets no fourth argument, and `pairs` is the same-defect pairs `/do` judged.
- **`:115`:** keep "merges findings that share a file, a line, and a rule id into one finding at the highest severity among them and keeps findings on different lines apart" byte-identical (pinned `reviewer-machinery.test.js:567`); change the call text to "`mergeFindings(reports, pairs)`" and add a new sentence after the merge sentence naming the cross-reviewer same-defect merge, the merged id, and the aliases (design section 2).
- **Tests:** `reviewer-machinery.test.js:581` list entries become "mergeFindings(reports, pairs)" and "dispatchLimit(running, ready, cap)"; `:579-580` and `:582` unchanged.

### P13: `dispatch.md:105` (cap), Step 8
- **Heading:** "**Lane dispatch and the cap of three.**" becomes "**Lane dispatch and the cap.**".
- **Replace:** "At most three reviewer dispatches run at once, the number of lanes. Before starting dispatches, `/do` calls `dispatchLimit(running, ready)`:" becomes "At most four reviewer dispatches run at once at the Code Review Gate, at most five in a PR review run, and at most three elsewhere. Before starting dispatches, `/do` calls `dispatchLimit(running, ready, cap)` with the cap of the setting:".
- **Keep byte-identical:** `/do` adds `record` to the gate's dispatch count ... for example "3 reviewer dispatches".
- **Tests:** `reviewer-machinery.test.js:557` and `:563` take the new sentences; `:558-559` unchanged.

### P14: `dispatch.md:132`, `:134`, `:135`, Step 8
- **`:132`:** no change expected: the early stop keeps "escalates with continue, waive, or abort" (`reviewer-machinery.test.js:523`).
- **`:134`:** "The cap of 10 and the three escalation choices do not change." becomes "The cap of 10 does not change. The early stop keeps its three choices, and the cap offers the four choices of FR-359." Test `:527` takes the new text; `:524-526` unchanged.
- **`:135`:** "{round, revision, verdict, settled?, kind?, withheld, findings, statuses}" becomes "{round, revision, verdict, settled?, kind?, after_cap?, withheld, findings, statuses}", and a new sentence says `after_cap: true` marks a round run after the cap and `loopGuard` returns neither `earlyStop` nor `designPass` for it (Step 5). Test `tests/skills/contracts-scoped-review.test.js:490` takes the new brace text; `:491` unchanged.

### P15: `rules/assist-plugin-rule.md:212` (Escalation) and copies, Step 8
- **`:212`:** "Escalate to the user with the unresolved findings and three choices: continue, waive, or abort" becomes "Offer the user the four choices with what still needs fixing: fix then one final review, up to 2 more rounds, waive, or abort".
- **`:211`:** "1. Run no further creator or reviewer round, and dispatch no `code-reviewer` pass" becomes "1. Run no round beyond the passes the chosen option names"; test `revision-cap.test.js:253` pattern becomes `/Run no round beyond the passes the chosen option names/`.
- **`:121`, `:327`:** "(no further round; escalate to the user: continue, waive, or abort)" becomes "(no round beyond the passes the chosen option names; offer the user the four choices of FR-359)"; **`:187`:** "then run no further round and escalate to the user: continue, waive, or abort" becomes "then run no round beyond the passes the chosen option names and offer the user the four choices of FR-359"; **`:172`:** "(continue, waive, or abort)" becomes "(the four choices of FR-359)"; none is pinned by a test found; grep first.
- **Test:** `revision-cap.test.js:254` pattern becomes `/fix then one final review, up to 2 more rounds, waive, or abort/`; `:255-256` unchanged (`:253` changes per the `:211` entry above).

### P16: `fix-phase-rules.md:161`, Step 8
- **Replace:** "no further developer or reviewer round, and escalation to the user with continue, waive, or abort" becomes "no developer or reviewer round beyond the passes the chosen option names, and the four choices of FR-359 offered to the user".
- **Tests:** `revision-cap.test.js:272` takes the new sentence; `:271` unchanged. `fix-phase-rules.md:124` and the Rule 4 sentences pinned at `reviewer-machinery.test.js:508` and `:513` stay byte-identical (early-stop text; no change expected).

### P17: `planning-review-agents.md:72`, Step 8
- **Replace:** "Escalate to the user with the unresolved findings and the choices continue, waive, or abort (see "Exhausting a gate" in review-protocol.md)" becomes "Offer the user the four choices fix then one final review, up to 2 more rounds, waive, or abort (see "Exhausting a gate" in review-protocol.md)".
- **`:71`:** "- Run no further creator or reviewer round, and dispatch no `code-reviewer` pass" becomes "- Run no round beyond the passes the chosen option names".
- **Tests:** `revision-cap.test.js:277` pattern becomes `/Run no round beyond the passes the chosen option names/`; `:278` takes the new `:72` text; `:276` and `:279` unchanged.

### P18: `reviewer-adversarial-reflection.md:100`, Step 8
- **Replace the parenthesis:** "(no further round; escalate to the user: continue, waive, or abort)" becomes "(no round beyond the passes the chosen option names; offer the user the four choices: fix then one final review, up to 2 more rounds, waive, or abort)".
- **Test:** `revision-cap.test.js:283` takes the full new "Exit when: ..." sentence.

### P19: `plan-format.md:222`, Step 9
- **Replace the parenthesis:** "(at most three run at once)" becomes "(at most four run at once at the Code Review Gate, five in a PR review run, three elsewhere)".
- **Test:** `reviewer-machinery.test.js:574` takes the new text; `:570-573` unchanged.

### P20: agent count, Step 14
- **Tests:** `tests/skills/contracts-skills-1-12-0.test.js:868-876` title and `:875` become "22 skills and 20 agents" and `20`; `tests/skills/contracts-do-1-12-0.test.js:531` `files.length` becomes `20`.
- **Other agent-count pins:** grep `tests/` for "16" near `agents` and update each in the same step.

### P21: `skills/do/references/change-check.md:63`, Step 8
- **Replace:** "runs no further developer or reviewer round and takes the escalation of "Exhausting a gate", as for any gate at the cap." becomes "runs no round beyond the passes the chosen option names and takes the four choices of FR-359 of "Exhausting a gate", as for any gate at the cap."
- **Tests:** none pin `:63`; grep `tests/` first. `:64` ("A gate at iteration 9 with a rejected hunk stands at 10 and escalates after the restore.") stays byte-identical.

### P22: `rules/llm-security-checklist.md:329-330`, `:339`, `:373`, Step 8
- **`:329-330`:** "At the cap `/do` runs no further developer or reviewer round and escalates to the user with continue, waive, or abort (FR-218)." becomes "At the cap `/do` runs no round beyond the passes the chosen option names and offers the user the four choices of FR-359 (FR-218)."
- **`:339`:** "and an escalation-to-human path (continue, waive, or abort) when exhausted." becomes "and an escalation-to-human path (the four choices of FR-359) when exhausted."
- **`:373`:** change only the fourth cell: "escalates to the user with continue, waive, or abort at the cap" becomes "offers the user the four choices of FR-359 at the cap"; the first three cells (`6`, `Closed (was Medium)`, `LLM10`) are pinned by `tests/docs/contracts-docs-followup.test.js:260-262` and stay byte-identical.
- **Tests:** none pin `:329-330` or `:339`; grep `tests/` first.

## Acceptance checks for the rows

- Each row's source sentence and its test line change together, and `node --test` over all of `tests/` exits 0 with no retired FR-218 cap assertion left.
- `Grep` of `tests/` and `scripts/` for each sentence a step edits finds no unchanged match, and each "no change expected" row is confirmed by that run.
