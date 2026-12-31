# RCA: why the spec review gate missed defects and why fix passes did not catch the next set

Date: 2026-12-31. Plugin: assist-plugin 1.19.0. Session: 72067357-7802-45a8-839d-4c91e8dc39b3. Plan: `.agent/main-plan/plan-ciel-mvp-spec-update-20261231-054145.md`, step 1 (specs updated to requirements 1.3). Follows `rca-review-gate-fix-loop-20261230.md`, which covered the requirements gate. This one covers the spec gate and its two open questions: why earlier reviews did not see the defects, and why fix passes kept leaving the next set.

"Transcript line N" below means line N of `debug-files/debug-01.jsonl`. "fpN" means the snapshot of `specs/` taken before a fix pass, kept in the session scratchpad.

## What happened

**Root cause:** the gate's pass condition tests two things: prior findings are closed, and the last diff added no new defect. Five of the seven reviews were scoped that way. The spec set holds a defect class those reviews cannot reach: lists and rules stated in one file that must agree with every other file that produces or consumes them, plus old text that a Change Log supersedes. Nothing outside the reviewers' own reading expanded a finding to its class, and nothing recorded once what to do with superseded text. Old defects therefore surfaced one or two per round, in whichever review next read that part of the set in full.

**Observed behavior.** The gate ran 7 review rounds (14 Opus dispatches) and 5 fix passes plus one split pass. At the cap, the final review approved from both reviewers on revision `c4297bd0…`. The confirming review of the same revision returned two MEDIUM findings (RV-F1 round limit, RV-F2 Notice kinds). The gate has not closed.

**Expected behavior.** A revision that two reviews approve contains no defect a reviewer would report on a full read.

**Evidence.**

Tally of the 27 finding groups reported after the first review (labels are the reviewers' own, summed from my earlier table; I spot-checked four against the files, listed under C5):

| Review | Groups | Fix-induced | Earlier fix incomplete | Already in the text, missed |
|---|---|---|---|---|
| 2 | 10 | 5 | 0 | 5 |
| 3 | 9 | 3 | 3 | 3 |
| 4 | 4 | 4 | 0 | 0 |
| 5 | 2 | 0 | 1 | 1 |
| Confirming | 2 | 0 | 0 | 2 |
| Total | 27 | 12 | 4 | 11 |

Review 1 (whole set, first draft) reported 19 findings, 2 HIGH. After it no HIGH finding returned.

### Why earlier reviews missed the defects

| # | Cause | Evidence |
|---|---|---|
| C1 | Five of seven reviews were delta reviews. The prompts for passes 3, 4, 5 and the final review tell the reviewer to verify each prior finding against the diff and look for fix-induced defects. Pass 2 does the same for the 19 findings of pass 1. Only pass 1 (whole set, no earlier diff) and the confirming review (whole set, not only the last diff) say to examine everything. Both approvals that ended the final review came from delta-scope reviews. The whole-set review of the same revision then returned two findings. | Transcript lines 13465, 13783, 14022, 14238, 14428 (delta wording); 12980 and 14555 (whole set). |
| C2 | Each reviewer covers part of the set, and the overlap is low. In pass 1, 15 of 19 merged findings came from one reviewer only (8 document-reviewer, 7 reviewer; 4 from both), counted from the findings file. At the confirming review the document-reviewer approved and the reviewer found both defects. A reviewer's statement that it read every file does not show it checked every cross-reference: the final reviewer wrote that it read all 31 files and approved. | `debug-files/findings-1-planning-document-review.md` pass 1 table (Aliases column). Transcript lines 14510 and 14693. |
| C3 | Reviewer self-reports contain errors the files disprove. The confirming reviewer states every spec has a Known limitations section. `debug-files/spec-ciel-mvp-review-rounds.md` and `debug-files/spec-ciel-mvp-traceability.md` have none (grep count 0 each). The final reviewer reports the two files without it correctly. Both reports end with `skipped: none`, although the final reviewer wrote that it could not read FR-343. The prompts point the reviewer to FR-343 and to a repository CLAUDE.md, and this repository has no CLAUDE.md. Whether those two specs need the section is unresolved, and two reviews answered it differently. | Transcript lines 14693 (confirming), 14510 (final). `ls CLAUDE.md` in the repo root fails. |
| C4 | The rule for superseded text was never fixed in writing. The spec set uses a delta format: old body text stays and a Change Log in the same file replaces it. Pass 1 reported the old text as HIGH (F-1). The pass 4 document-reviewer says passes 1 to 3 accepted the convention. The final and confirming prompts tell reviewers to leave such text alone. In pass 4 both reviewers judged `windows-client.md:60` (a line about the PC deleting no daily copy until a closed question is answered) as superseded and fine. In pass 5 the reviewer reported the same line as MEDIUM (K-2). Every prompt of the gate carries "Disputed points: none", although plugin 1.19.0 has a disputed-points block for a rule like this (`review-protocol.md:499-505`). | Transcript lines 14123 and 14159 (pass 4 treatment), 14238 and the findings file (K-2), prompts at 14428 and 14555. |
| C5 | The two open findings and two earlier ones were in the text from the start. RV-F1: the round-limit node in `spec-ciel-mvp-review-rounds.md` has the same wording in fp1 through fp10. Pass 1 reported the nearby missing edge (F-6) at the same lines, the fix added one edge, and no later review compared the escalation round with the FR-008 and FR-023 scenarios, which escalate after round 11 or 12 (`FR-NFR-ciel-mvp.md:300-305`, `:693-697`). RV-F2: the four Notice kinds at `spec-ciel-mvp-link.md:353` and the company-files Notice rows are in fp1. Fix passes 3 and 4 edited link.md:340, 353 and 357, and two reviewers re-read those lines to check the edited claim, not whether the list covers every spec that sends a Notice. K-2: `windows-client.md:60` is in the pre-update spec (`specs-before`). H-5: the 600 s proj.test limit is in the pre-update spec (3 matches), and pass 1 had already reported the same class at other sites (F-17). | Snapshot diffs under `sp1/fp1` to `fp10` and `sp1/specs-before`. |
| C6 | No mechanical check exists for specs. The consistency script covers requirements only, so every spec prompt says `mechanical checks: not run`. The checks the orchestrator ran by hand (ids unique, every requirement has a scenario, budgets, traceability coverage, file hashes) cannot see an enumeration, a numeric limit or a status mark. Many late findings are searchable: a closed question shown as open (G-1, K-2), 600 s (F-17, H-5), $1.50 (G-2), a Decided mark above the requirement's own status (F-2, G-8, H-3). RV-F1 and RV-F2 are not searchable without a list of producers and consumers. | Prompt text at transcript lines 12980 and 14555. |
| C7 | The whole-artifact pass the plugin specifies was never triggered. `dispatch.md:163` runs one whole-artifact pass before the next fix pass when consecutive passes each return a fix-induced finding (default count 2). Reviews 2, 3 and 4 each had fix-induced findings by the reviewers' labels, so the count would have been reached after review 3. The transcript holds no call to `loopGuard`. | `dispatch.md:160-163`; transcript search for `loopGuard` between lines 12900 and 14700 finds no call. |

### Why fix passes did not catch the next set

| # | Cause | Evidence |
|---|---|---|
| C8 | The required-sites list came from the reviewers' `instances` field. A fix that moves a rule leaves a second copy elsewhere, and the next review finds it. Twelve of 27 groups were fix-induced, four more were an earlier fix that stopped short. The weekly-copy removal rule alone took four passes. | Findings file, G-7, H-2, J-1, K-2. Fix prompts at transcript lines 13207, 13685, 14187, 14362. |
| C9 | The plugin assigns the class search to `/do` (`fix-phase-rules.md:101-102`: Grep over the step's Writes for each finding's class terms). In this gate the class search was left to the editing agent, which the prompts ask to search and list instances. The transcript shows no `/do` Grep on class terms before any fix pass: 22 search calls in the window, all snapshot, budget or structure checks. | Transcript lines 12900 to 14560. Fix prompts, "search every spec file" sentences. |
| C10 | The hunk rule rejects an edit outside the required sites, and passes 4 and 5 were marked narrow ("do not widen the scope"). The editor can therefore list an instance it found and not fix it. In pass 3 the editor reported leaving `windows-client.md:60` unchanged. The orchestrator forwarded that as a "judge it" note in the pass 4 reviewer prompt, not as a required site of pass 4. Both reviewers accepted the line, it returned as K-2 in pass 5, and pass 5 fixed it. Six reviews passed over it first (it existed in the pre-update spec). | Transcript line 14022 (note in prompt), 14123 and 14159 (both accept), 14238 (K-2). |
| C11 | Passing the editor's own list of unread ranges to reviewers did not widen the reviews. In pass 4 the prompt listed the ranges the editor did not re-read. The document-reviewer checked those ranges only against the topics pass 3 touched. | Transcript line 14123, "Sections the editor did not re-read" paragraph. |

**Reproduction.**

1. Take a 31-file spec set written as a delta: old bodies kept, Change Logs superseding them, one enumeration (Notice kinds) defined in one file and produced in two others.
2. Run the gate with reviewers that read the whole set only in the first review and verify the last diff afterwards.
3. Fix each finding at the sites the reviewer lists, with the class search left to the editor.
4. Expected result: each round returns a few findings in text no earlier review read against its other copies, and a whole-set review at the end returns more.

## Why it matters

**Impact:** medium. Nothing is committed and no code exists. A builder or tester reading one child spec can still be led to the wrong behavior (RV-F1: a twelfth review round the user never granted; RV-F2: Notice kinds missing from the stage 0 message set, which FR-068 forbids adding later). The cost so far is 14 Opus review dispatches, 6 edit passes and two questions to the user about the cap.

**Affected components:**

- `skills/do/references/review-protocol.md` (re-review prompt scope, confirming review, disputed points)
- `skills/do/references/fix-phase-rules.md` and `dispatch.md` (class search, required sites, designPass)
- `agents/reviewer.md` and `agents/document-reviewer.md` (`skipped` field, FR-343 reference)
- `scripts/` (no spec consistency script)
- The Ciel spec set under `specs/` and the process that updates it

## What to do next

**For this gate (needs the user's choice at the cap, so nothing here runs yet):**

1. Build the next fix pass's required sites with Grep from `/do`, not from the reviewers' instance lists. Terms: the round numbers 9, 10, 11 and 12 across `review-rounds.md`, the design, the requirements scenarios and `backups.md`; every `Notice` row and "Notice" mention across link, groups-and-web, company-files and windows-client; each Notice kind named in a scenario.
2. Record the superseded-text rule once, before the next pass, in the Scope line and in a decision record. Proposal for the user: a scenario that a Change Log replaces gets edited in place, because a tester can run it; stale prose in a Trace line or a table row may stand if the same file's Change Log withdraws it by name. If the user prefers to accept every superseded line, say so, and reviewers stop reporting them from the first pass.
3. Make at least one of the two final approvals a whole-set review with no prior-findings text, and add every instance an editor reports as left unchanged to the next pass's required sites.
4. Resolve the Known limitations question for `review-rounds.md` and `traceability.md` from the plugin rule, since the repository has no CLAUDE.md to cite.

**For the assist-plugin repo:**

5. At a two-approval planning gate, count an approval toward the pass only when at least one of the two comes from a whole-set review with no anchoring on prior findings (`review-protocol.md:83`, `:197`, `:203`).
6. Add `scripts/check-spec-consistency.js` with the checks that are mechanical: a Decided mark on a spec line against the requirement's status in `requirements-*.json`; a closed question shown as open or Suggested; numeric limits (seconds, dollars, counts) against a registry the spec declares; every cited requirement id exists; enumerations declared once and listed wherever they recur. Feed the result to reviewers as `mechanical checks`, as the requirements script already does.
7. Require the reviewer to list in `skipped:` any rule or file the prompt names that it could not read, and make the FR-343 instruction state what to do when no repository CLAUDE.md exists.
8. Put an editor's "left unchanged" list into the next fix pass's required sites automatically, and apply `designPass` at planning gates with `document-reviewer` (`dispatch.md:163` names `code-reviewer` only).
9. Treat superseded text as a documented convention: either a prompt field `<superseded-text-rule>` carried by every prompt of the gate, or the disputed-points block widened to cover it.

**Risk level:** low for items 1 to 4 (prompts and records only). Low for 6 and 7 (advisory script, report field). Medium for 5, 8 and 9 (they change when a gate ends).

## Limits of this analysis

- The 27-group tally uses the reviewers' own fix-induced and pre-existing labels. I verified four against the files: RV-F1 and RV-F2 (in fp1 and unchanged), K-2 and H-5 (in the pre-update spec). The rest I did not re-derive line by line.
- C1 rests on one pair: the final review (delta scope) approved revision `c4297bd0…` and the confirming review (whole set) returned two findings on the same revision. The two prompts differ in scope wording and the model is not deterministic, so part of the difference may be sampling variance. I did not rerun either review to separate the two effects.
- C7 is an estimate. I did not call `loopGuard` on reconstructed rounds, and the fix-induced counts are reviewer labels.
- C9 rests on the tool calls in the transcript. The editing agent's own searches are not visible, so I cannot say how complete they were.
- I did not review RV-F1 and RV-F2 for correctness beyond reading the reviewer's cited lines. RV-F1 may turn on how FR-008 is read (round 11 after one more round, or the case where round 12 cannot give two approvals in a row). The requirements text I read at `FR-NFR-ciel-mvp.md:300-305` supports escalation after round 11 or 12.

## Approval

- [ ] User reviewed and approved
- [ ] Ready to send to the assist-plugin repo
