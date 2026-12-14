# Task Plan: /do document-chain cost fixes

**Target Language:** JavaScript (Node, CommonJS, ES2015 in hooks and scripts) and Markdown (skills, agents, rules)  
**Target Framework:** none (tests use node:test)  
**Generated:** 2026-12-13

---

## Specification Summary

- **Spec IDs:** no SPEC-NNN ids exist, so steps cite the spec file and its Requirement number or title.
- **Specs:** the 2026-12-13 Change Log entries of spec-orchestration-{dispatch,review-gates,spec-first,chain-signoff,terminal-block,agents}.md, spec-hooks-{fsa-write-bar,health-check}.md, spec-governance-control-register.md, spec-skills-{requirements-specs,plan-test}.md, plus spec-document-budget-check.md and spec-decisions-layout.md.
- **Linked Requirements:** FR-317 to FR-328 and NFR-043 to NFR-047 (`docs/requirements/FR-NFR-assist-plugin.md`, section C.15, line 5476).
- **Design references:** [specs/design-document-budget-check.md](../../specs/design-document-budget-check.md) (step 14) and [specs/design-decisions-layout.md](../../specs/design-decisions-layout.md) (step 16); this plan restates neither algorithm.
- **Paths:** `skills/`, `agents/`, `hooks/`, `rules/`, `scripts/` are relative to `plugins/assist-plugin/`; `tests/`, `docs/`, `specs/` are relative to the repository root.

The build cuts /do document-chain rework cost: a findings artifact, snapshot and hunk rejection, a code-review-delta chain, Edit hunks for task-planner, an advisory document-budget check, and a per-decision DECISIONS layout.

---

## Open Points

Every row has a plan default that the steps follow until the named person rules otherwise.

| OP | Point | Plan default | Decider |
|---|---|---|---|
| OP-1 | FR-320 scenario "Rejection at the bound" runs the FR-055 binding code-reviewer pass, but review-protocol.md (Exhausting a gate) and agent-registry.md say the cap escalates to the user with no binding pass | Step 2 follows the implemented escalation | User |
| OP-2 | The budget config has spec, design, and task-plan kinds only, so a requirements document gets a config-unreadable note | Step 14 follows the design reference; no requirements budget | User |
| OP-3 | History files under `docs/requirements/revision-history/` and `specs/revision-history/` match no chain-step Writes glob, so artifact validation and the change check would reject them | Step 3 adds both globs to the Writes | User |
| OP-4 | No path exists for a task-plan history file and the task-planner glob stays unchanged | Not planned; new task plans carry no history table | User |
| OP-5 | "Read-only touched capabilities guidance" has no FR or spec text | Step 4 reads it as FR-325 "other capabilities' specs and plans stay untouched" | User |
| OP-6 | The request asks to update the compact writing block and prose-rules.js, but NFR-046 bars the rule from the compact block | Step 8 edits writing-standard.md only and runs the sync check | User |
| OP-7 | The request asks for a write-once check in the hook, but the spec makes append-only a behavior rule and the hook denies every subagent write | Write-once sits in the generator and decision-records.md (steps 16, 17) | User |
| OP-8 | The request asks to rewrite citations, but NFR-047 keeps every DECISIONS.md:N citation valid by never editing the log | Existing citations stay; new text cites `decisions/<ID>.md` | User |
| OP-9 | The control-register spec asks whether C.15 rows belong in this register or a separate one | Step 19 waits for the ruling, then adds four rows here | User, before step 19 |
| OP-10 | The specs fix neither when the second delta approval is asked nor who performs a token-budget split | Steps 3 and 15 pick a sequence and record it | User at review |
| OP-11 | The specs show Status Draft or Review, and the request calls the set approved | The plan relies on the request | User |
| OP-12 | The running plugin is the cached 1.15.0 copy, so `decisions/**` protection is not live until the new version is installed | Step 18 waits for the install | User |

---

## Requirement Coverage

Scenario-level acceptance lives in each step's Acceptance lines and in the cited specs' Scenario blocks.

| Requirement | Steps |
|---|---|
| FR-317, FR-318, NFR-044 | 1, 24 |
| FR-319 | 4, 7, 9, 11, 23 |
| FR-320 | 2, 24 |
| FR-321, FR-322, NFR-043 | 13, 14, 15, 22 (hook form not planned, per FR-322) |
| FR-323 | 3, 5, 6 |
| FR-324 | 3, 5, 7, 15 |
| FR-325 | 3, 4, 7 |
| FR-326 | 10, 25 |
| FR-327, NFR-047 | 16, 17, 18, 25 |
| FR-328 | 11, 12, 23 |
| NFR-045 | 5, 6, 7, 8, 15 |
| NFR-046 | 8, 25 |

---

## Step Dependencies and Gates

LLM surface means the step touches agents, skills, rules, hooks, or CLAUDE.md, so `/do` runs the OWASP for LLM gate on it.

| Step | Depends on | LLM surface | Owner | Subagent can do |
|---|---|---|---|---|
| 1 | none | yes | developer | yes |
| 2 | 1 | yes | developer | yes |
| 3 | 1 | yes | developer | yes |
| 4 | 3 | yes | developer | yes |
| 5 | none | yes | developer | yes |
| 6 | none | yes | developer | yes |
| 7 | 3 | yes | developer | yes |
| 8 | 5, 6, 7 | yes | developer | yes |
| 9 | 4 | yes | developer | yes |
| 10 | none | yes | developer | yes |
| 11 | none | yes | developer | yes |
| 12 | 11 | yes | developer | yes |
| 13 | none | yes | developer | yes |
| 14 | 13 | no | developer | yes |
| 15 | 14 | yes | developer | yes |
| 16 | none | no | developer | yes (build only; never run in write mode on the repo root) |
| 17 | 16 | yes | developer | yes |
| 18 | 11, 12, 16, 17, 22 to 25, install | no | /do or the user | no (decisions/** and DECISIONS.md are orchestrator-only) |
| 19 | 11, OP-9 | yes | developer | yes |
| 20 | 1 to 17 | yes | developer | yes |
| 21 | 20 | yes | developer, then user runs /bump | yes (the version bump is the user's) |
| 22 | 14, 15 | no | developer-tester | yes |
| 23 | 9, 11, 12 | no | developer-tester | yes |
| 24 | 1, 2 | no | developer-tester | yes |
| 25 | 3 to 10, 16, 17, 19 | no | developer-tester | yes |
| 26 | 1 to 25 | n/a (gates) | /do review gates | no (reviewers and code-reviewer) |

Execution order is 1 to 17, 19 to 25, then 18, then 26; step 18 sits in Group 6 because it belongs to that subsystem.

Steps 1 to 4, 9, 10, 15, and 17 edit `skills/do/**`, so keep `skills/do/SKILL.md` under 500 lines (NFR-026; about 475 now) by putting detail in one-level references.

Steps 7, 9, 10, 11, and 12 change text or lists that existing tests assert, so the suite is red between them and step 25.

---

## Implementation Steps

## Group 1: /do skill and references

### Step 1: Findings artifact lifecycle

- **Files:** `skills/do/references/findings-artifact.md` (create), `skills/do/references/dispatch.md`, `skills/do/references/review-protocol.md`, `skills/do/references/fix-phase-rules.md`, `skills/do/references/symlink-guards.md`, `skills/do/SKILL.md`
- **Satisfies:** [FR-317, FR-318, NFR-012 -> spec-orchestration-dispatch Req 19], [FR-318, NFR-044 -> spec-orchestration-review-gates Req 18], [FR-207, FR-253 -> spec-orchestration-dispatch Req 19]
- **Code references:** none (Markdown only)
- **Notes:** findings-artifact.md holds the lifecycle and is linked one level deep from dispatch.md (FR-216).
- **Notes:** The artifact is `.agent/review/findings-<step-id>-<gate>.md`, written only by `/do`, holding merged findings and every reviewer report.
- **Notes:** It carries a `Data-class: <class>` header when `classify()` in `hooks/lib/data-class.js` tags the source document, and no header otherwise.
- **Notes:** The gate prompt Prior findings row, every fix prompt, and every re-review prompt name the artifact inside the untrusted-file wrapper and say to re-read it after a context compaction.
- **Notes:** symlink-guards.md gains the review-folder guard `test ! -L '<root>/.agent' && test ! -L '<root>/.agent/review'`, and a non-zero exit fails the gated step with `policy-rejection`.
- **Notes:** SKILL.md gets a pointer line only; removal happens at DocSignOff approve, DocSignOff cancel, a failed chain step, and Cleanup for a non-chain step.
- **Acceptance:** A second fix prompt names the artifact that holds the merged findings of both passes.
- **Acceptance:** No reviewer or fix prompt lets an agent write under `.agent/review/`.
- **Acceptance:** The artifact counts no approvals, and two consecutive `approved` verdicts still end a gate.
- **Acceptance:** `git ls-files .agent/review` lists nothing because `.agent/` stays ignored.

### Step 2: Snapshot and out-of-scope hunk rejection

- **Files:** `skills/do/references/change-check.md`, `skills/do/references/dispatch.md`, `skills/do/references/review-protocol.md`, `skills/do/references/symlink-guards.md`, `skills/do/SKILL.md`
- **Satisfies:** [FR-320, FR-055, FR-207 -> spec-orchestration-dispatch Req 20]
- **Code references:** none (Markdown only)
- **Notes:** change-check.md gains a section for the chain-document snapshot, distinct from the `git status` and hash baseline.
- **Notes:** `/do` snapshots each chain document a dispatch can write, compares after a fix pass, treats a hunk that no reported finding cites as rejected, restores the snapshot, re-dispatches once, and counts one review iteration per rejection.
- **Notes:** The first write of a chain document is snapshotted only and runs no hunk check.
- **Notes:** No design reference exists for the hunk comparison, so this step defines the line-range match of diff hunks against finding `file:line` citations in change-check.md.
- **Notes:** The old rules "Never revert, delete, or restore anything" (change-check.md) and "Never revert or delete a path the change check flagged" (SKILL.md) must be scoped to unexpected-change paths so the FR-320 restore is allowed.
- **Notes:** The "main agent never does delivery work" and "never rewrites the artifact itself" lines need a narrow exception for restoring a snapshot, and for nothing else.
- **Notes:** At iteration 9 plus a rejection the gate stands at 10 and takes the existing Exhausting-a-gate escalation (OP-1).
- **Acceptance:** A hunk inside a finding's cited lines is kept; a hunk outside is restored and the fix pass re-dispatched once.
- **Acceptance:** A second rejection restores again and counts again against the cap of 10.
- **Acceptance:** A snapshot written under `<root>/.agent/` passes the symlink guard first.

### Step 3: Code-review-delta path and chain Writes

- **Files:** `skills/do/SKILL.md`, `skills/do/references/dispatch.md`, `skills/do/references/read-each-result.md`, `skills/do/references/plan-format.md`
- **Satisfies:** [FR-325, FR-028 -> spec-orchestration-spec-first Req 18; spec-orchestration-dispatch Req 21; spec-orchestration-chain-signoff Req 15], [FR-324, FR-190 -> spec-orchestration-spec-first Req 19; spec-orchestration-chain-signoff Req 16], [FR-323 -> OP-3]
- **Code references:** none (Markdown only)
- **Notes:** Decompose lists the reduced chain (spec delta, then task-plan delta, each behind its own PlanApproval) only for a code-review finding that changes an approved spec, and adds the requirements step only when a SHALL changes.
- **Notes:** A new build keeps the three-step chain; a finding fixed in code adds no chain step; an unaffected capability gets no step.
- **Notes:** DocSignOff shows each delta document in its own sign-off, and the sequence of the two approvals is recorded in plan-format.md (OP-10).
- **Notes:** The Spec row Writes gain `<root>/specs/design-*.md`, SpecGate still lists only `spec-*.md`, and read-each-result.md accepts a reported `design-*.md` artifact.
- **Notes:** Both history-file globs join the Requirements and Spec Writes so artifact validation and the change check accept them (OP-3).
- **Acceptance:** A spec-only finding yields two delta steps, one approval each, and no requirements step.
- **Acceptance:** A SHALL change adds the requirements step ahead of the two deltas.
- **Acceptance:** A reported `specs/design-<capability>.md` passes artifact validation.

### Step 4: Task-planner fix-pass prompts and untouched-capability guidance

- **Files:** `skills/do/references/dispatch.md`, `skills/do/references/fix-phase-rules.md`
- **Satisfies:** [FR-319, FR-325 -> spec-orchestration-agents (MODIFIED task-planner writes only its task-plan file); spec-orchestration-dispatch Req 21]
- **Code references:** none (Markdown only)
- **Notes:** The Send chain-step bullet and Rule 1b change "overwrite" to "edit with hunks" for a task-planner fix pass, and a root-level plan still gets a new file path under `docs/task-plans/`.
- **Notes:** A delta-step prompt lists the affected capability's documents under Writes and every other capability's documents as read-only context, or leaves them out (OP-5).
- **Acceptance:** A task-planner fix prompt tells the agent to use Edit hunks and to leave untouched lines byte-identical.
- **Acceptance:** No delta-step prompt names another capability's spec or plan as writable.

## Group 2: Chain skills and writing standard

### Step 5: spec-from-requirements

- **Files:** `skills/spec-from-requirements/SKILL.md`, `skills/spec-from-requirements/references/delta-format.md`, `skills/spec-from-requirements/references/pseudo-code-gate.md`, `skills/spec-from-requirements/references/templates/general.md`, `skills/spec-from-requirements/references/templates/functionality.md`, `skills/spec-from-requirements/references/templates/api-endpoint.md`
- **Satisfies:** [FR-323, FR-324, NFR-045 -> spec-skills-requirements-specs (Revision history lives in a separate history file; Spec links to its per-capability design reference; New and touched chain text is one item per line)]
- **Code references:** none (Markdown only)
- **Notes:** A new or touched spec holds no Revision history table; the table goes to `specs/revision-history/<spec>.md`, and the spec's `## Change Log` stays in the spec.
- **Notes:** A capability with a substantial algorithm gets `specs/design-<capability>.md`, and the spec links to it and holds no algorithm text.
- **Notes:** The pseudo-code gate applies to the design reference the same way it applies to a spec.
- **Notes:** New and touched lines are one sentence or one table row per line; untouched lines are left alone.
- **Acceptance:** A touched spec's Revision history table sits in the history file and its Change Log is unchanged.
- **Acceptance:** A chain step whose prompt does not name the history file never reads it.

### Step 6: gather-requirements

- **Files:** `skills/gather-requirements/SKILL.md`, `skills/gather-requirements/references/brd-template.md`, `skills/gather-requirements/references/urd-template.md`, `skills/gather-requirements/references/fr-nfr-template.md`, `skills/gather-requirements/references/document-workflow.md`
- **Satisfies:** [FR-323, NFR-045 -> spec-skills-requirements-specs (Revision history lives in a separate history file; New and touched chain text is one item per line)]
- **Code references:** none (Markdown only)
- **Notes:** The three templates drop their Revision history section (brd 9, urd 9, fr-nfr 8, with their contents-list links) and point to `docs/requirements/revision-history/<document>.md`.
- **Notes:** An existing document moves its table when it is next touched; an untouched document is not rewritten.
- **Acceptance:** A new requirements document has no Revision history table.
- **Acceptance:** New and touched requirement text sits one sentence or one table row per line.

### Step 7: task-plan skill

- **Files:** `skills/task-plan/SKILL.md`, `skills/task-plan/references/task-plan-template.md`, `skills/task-plan/references/validation-rules.md`
- **Satisfies:** [FR-319, FR-325, FR-324, NFR-045 -> spec-skills-plan-test (Task-plan delta form; Task plan links to the design reference; New and touched task-plan text is one item per line)]
- **Code references:** none (Markdown only)
- **Notes:** The Routing text drops "no Edit tool", and the WritePlan row and step 5 say a rework of a plan already in `docs/task-plans/` changes it with Edit hunks.
- **Notes:** The frontmatter keeps `Edit(./docs/task-plans/task-plan-*.md)`, and a legacy root-level plan still gets a new file.
- **Notes:** A task-plan delta edits only the steps the spec delta requires and writes no second file.
- **Notes:** A step that implements a capability with a design reference links `specs/design-<capability>.md` in Code references or Notes and restates no algorithm.
- **Acceptance:** `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` exits 0 after the States table text changes.
- **Acceptance:** The template has a field for the design-reference link.

### Step 8: Writing standard

- **Files:** `rules/writing-standard.md`
- **Satisfies:** [NFR-045, NFR-046 -> spec-skills-requirements-specs (New and touched chain text is one item per line)]
- **Code references:** none (Markdown only)
- **Notes:** Add one rule: new and touched text of a chain document is one sentence or one table row per line, and untouched text is exempt.
- **Notes:** Do not edit `rules/writing-standard-compact.md` or `hooks/lib/prose-rules.js` (OP-6).
- **Acceptance:** `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` exits 0.
- **Acceptance:** The compact file holds no statement of the rule and stays at or under 1,195 characters.

## Group 3: Agents and registry

### Step 9: task-planner agent and registry

- **Files:** `agents/task-planner.md`, `skills/do/references/agent-registry.md`
- **Satisfies:** [FR-319 -> spec-orchestration-agents (Ship 16 agent files with model, effort, and tools; Task-planner writes only its task-plan file)], [FR-065 -> same]
- **Code references:** none (Markdown only)
- **Notes:** The frontmatter `tools` line reads `[Read, Write, Edit, Grep, Glob]`.
- **Notes:** The description (400-character limit, NFR-003), the opening paragraph, the Responsibilities fix-pass line, and the Tools line drop "no Edit" and say a fix pass edits hunks.
- **Notes:** The Write scope table row stays byte-identical so the glob does not change.
- **Notes:** Both task-planner rows of agent-registry.md name Edit and the hunk fix; the agent count stays 16.
- **Notes:** The agent wording must match the `/do` reference wording that step 4 sets.
- **Acceptance:** `check-fsa-tables.js --check` exits 0 and the glob reads `docs/task-plans/task-plan-*.md`.
- **Acceptance:** The description is at most 400 characters.

### Step 10: Terminal-block validation

- **Files:** `agents/ask.md`, `agents/code-reviewer.md`, `agents/developer.md`, `agents/developer-tester.md`, `agents/devops.md`, `agents/explore.md`, `agents/general-purpose.md`, `agents/intake-reviewer.md`, `agents/planner.md`, `agents/qa.md`, `agents/requirements-gatherer.md`, `agents/researcher.md`, `agents/reviewer.md`, `agents/solutions-architect.md`, `agents/task-planner.md`, `agents/worker.md`, `skills/do/references/fsa-template.md`
- **Satisfies:** [FR-326 -> spec-orchestration-terminal-block (Terminal-block validation before hand-back); spec-orchestration-agents (Each agent runs terminal-block validation before hand-back)], [FR-077]
- **Code references:** none (Markdown only)
- **Notes:** Each agent file names a "terminal-block validation" step: the final message ends in a closed `fsa` block with all ten fields, and a state that fits the agent's `## States` table where it has one, and the agent corrects each defect.
- **Notes:** The ten agents with no States table check the closed fence, the ten fields, and a state of Done, NeedsInput, or Error.
- **Notes:** `developer.md` keeps `self-check=pass`, `self-check=fail`, and `self-check=not-run` as the verdict values, and no file calls this step "self-check".
- **Notes:** fsa-template.md (Valid block and the Dispatch prompt text, which agents cannot open) carries the instruction, and the fsa-log backstop and the `no-terminal-block` read stay as written.
- **Notes:** Put the text outside each file's `## Report Writing Standard` block so `sync-writing-standard.js --check` still exits 0.
- **Acceptance:** All 16 agent files contain "terminal-block validation".
- **Acceptance:** The Dispatch prompt text still holds the ten-line block exactly once.

## Group 4: fsa-write-bar

### Step 11: decisions/** protection and task-planner Edit

- **Files:** `rules/assist-plugin-rule.md`, `hooks/lib/fsa-paths.js`, `hooks/impl/fsa-write-bar.js`, `scripts/check-fsa-tables.js` (only if the guard-list structure changes)
- **Satisfies:** [FR-328, FR-112, FR-113, FR-114, FR-128, FR-180, FR-223 -> spec-hooks-fsa-write-bar (decisions/** is orchestrator-only)], [FR-319, FR-110, FR-186 -> spec-hooks-fsa-write-bar (MODIFIED Task-planner write scope in docs/task-plans/)]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `traceability-comment-format.md`
- **Notes:** Edit the Protected globs table in `rules/assist-plugin-rule.md` first (the markdown wins), then add `decisions/**` to `PROTECTED_GLOBS`.
- **Notes:** The glob is root-anchored, so `src/decisions/` stays allowed, and a shell target joined to an absolute cwd needs a root-relative form before `protectedPatternRule`, `protectedAncestorRule`, and `protectedDirectoryRule` run.
- **Notes:** The Shell Write Path section says a path added to the lists is covered without change; correct that line for root-anchored globs.
- **Notes:** `judgePlanner` already judges Edit, so no hook change is needed for FR-319; keep `TASK_PLAN_GLOB` and the Write scope table as they are.
- **Notes:** `hooks/lib/fsa-tables.js` changes only if a States table changes, and none does.
- **Notes:** Write-once for `decisions/<ID>.md` is not a hook rule (OP-7).
- **Acceptance:** A subagent Write, Edit, MultiEdit, or NotebookEdit of `decisions/x.md`, and of `Decisions/x.md`, is denied.
- **Acceptance:** A subagent shell write through redirection, `tee`, `sed -i`, `cp`, `mv`, or `rm` of `decisions/**` is denied, with a relative or an absolute path under the root, and `cat decisions/index.md` is allowed.
- **Acceptance:** The main session writes `decisions/x.md`, and `src/decisions/notes.md` is not denied.
- **Acceptance:** Task-planner Edit of a file directly under `docs/task-plans/` matching `task-plan-*.md` is allowed, and Edit of `specs/spec-auth.md`, `docs/task-plan-auth.md`, or a root-level plan is denied.
- **Acceptance:** `check-fsa-tables.js --check` exits 0 and exits 1 when the two guard lists differ.

### Step 12: Health self-test corpus and docs

- **Files:** `hooks/impl/health-check.js`, `skills/health/SKILL.md`
- **Satisfies:** [FR-328, FR-118, NFR-035 -> spec-hooks-health-check (MODIFIED Self-tests)], [FR-322 -> same]
- **Code references:** `languages/javascript.md`, `traceability-comment-format.md`
- **Notes:** The fsa-write-bar deny corpus gains a subagent `decisions/` write and a subagent shell write, and the allow corpus gains a main-session write; recount the case totals from the corpus.
- **Notes:** `GUARDS` gains no document-budget entry.
- **Acceptance:** The self-test flags a subagent `decisions/20261213-01-example.md` write as deny and passes the main-session write.
- **Acceptance:** `check-fsa-tables.js --check` and `sync-writing-standard.js --check` exit 0.

## Group 5: Advisory document-budget check

### Step 13: Budget configuration

- **Files:** `rules/document-budgets.json` (create)
- **Satisfies:** [FR-321, NFR-045 -> spec-document-budget-check (Budget values are a tunable starting proposal; Configuration file)]
- **Code references:** none (JSON data)
- **Notes:** Use the schema and starting values in the spec's Configuration file section, version-controlled outside `.agent/`.
- **Acceptance:** The file parses as strict JSON with integer `lineBudget`, `tokenBudget`, and `perLineCharBudget` for `spec`, `design`, and `task-plan`.

### Step 14: Gate-check script

- **Files:** `scripts/check-document-budget.js` (create)
- **Satisfies:** [FR-321, NFR-043, NFR-045 -> spec-document-budget-check (Token count by the characters-over-four estimate; A missing or malformed configuration blocks nothing)]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `logging-standards.md`, `traceability-comment-format.md`
- **Notes:** Implement the token, line, per-line character, flag, split, and config-read algorithms of [design-document-budget-check.md](../../specs/design-document-budget-check.md) as exported pure functions plus a CLI that prints the flags and `splitRequired` as JSON.
- **Notes:** The CLI exits 0 for any flag or config note; a non-zero exit means a usage or operational error only (exit 2).
- **Notes:** The token figure is labeled an estimate, and no PreToolUse hook is added (FR-322).
- **Acceptance:** A 32,000-character spec at an 8,000-token budget sits at the budget and raises no token flag.
- **Acceptance:** A 520-character table row raises no per-line flag, and a 401-character prose line raises one with its 1-based line number.
- **Acceptance:** A missing or malformed config prints a `config-unreadable` note, no flags, and exits 0.

### Step 15: Wire the check into the planning gate

- **Files:** `skills/do/references/review-protocol.md`, `skills/do/references/dispatch.md`
- **Satisfies:** [FR-321, FR-054, FR-060, NFR-045 -> spec-orchestration-review-gates Req 17], [FR-324 -> spec-skills-plan-test (Task plan links to the design reference)]
- **Code references:** none (Markdown only)
- **Notes:** The Planning Document Review Gate runs the script on each chain document, kind chosen by path, before dispatching reviewers, using the plugin-root value SKILL.md states under Dispatch.
- **Notes:** A token flag has `/do` re-dispatch the producing chain agent with a split instruction before review (OP-10); line and per-line flags are reported only; no flag changes a step Status or the two-approval rule.
- **Notes:** The planning-gate prompt also asks reviewers to report an algorithm restated where a design reference exists and new or touched multi-sentence lines.
- **Acceptance:** A document over its token budget is split before review, and a document over its line budget only is reviewed unsplit.
- **Acceptance:** An unreadable config blocks nothing.
- **Acceptance:** No hook registration, `GUARDS` entry, or `promote-rule.js` rule exists for the check.

## Group 6: DECISIONS.md per-decision layout

### Step 16: Index-and-extract generator

- **Files:** `scripts/migrate-decisions.js` (create)
- **Satisfies:** [FR-327, FR-328, NFR-047 -> spec-decisions-layout (The migration is generated from the frozen log and run by the orchestrator or the user; The index lists every decision file and is regenerated; The legacy log is frozen and byte-identical)]
- **Code references:** `languages/javascript.md`, `error-handling-standards.md`, `logging-standards.md`, `traceability-comment-format.md`
- **Notes:** Implement the entry split, id and slug derivation, file format, index generation, and idempotence of [design-decisions-layout.md](../../specs/design-decisions-layout.md).
- **Notes:** Subcommands: `plan` (print the mapping table of entry, id, and source range, write nothing), `extract` (write the per-decision files and the index), `index` (regenerate only `decisions/index.md`), and `verify-frozen <ref>` (empty `git diff <ref> -- DECISIONS.md`).
- **Notes:** The script never writes `DECISIONS.md`, never rewrites an existing `decisions/<ID>.md`, overwrites only `index.md`, and refuses a symlinked `decisions/`.
- **Notes:** Take `--root` so tests write to a temp directory, and do not run `extract` or `index` against the repository root in this step.
- **Acceptance:** A fixture log of N entries yields N files and an index of N rows with `Source: DECISIONS.md:A-B` headers and preserved text.
- **Acceptance:** A second run rewrites no per-decision file and yields the same index.
- **Acceptance:** `verify-frozen` exits 0 on an unchanged log and non-zero on an appended line.

### Step 17: Going-forward decision records

- **Files:** `skills/do/references/decision-records.md`, `skills/do/SKILL.md`, `skills/do/references/plan-format.md`, `skills/do/references/change-check.md`, `skills/do/references/dispatch.md`, `skills/do/references/read-each-result.md`, `agents/intake-reviewer.md`, `rules/assist-plugin-rule.md`
- **Satisfies:** [FR-327, FR-016, FR-041, FR-042, FR-188, FR-191 -> spec-decisions-layout (New decisions are written as per-decision files)], [NFR-047 -> same]
- **Code references:** none (Markdown only)
- **Notes:** Each place that appends to `DECISIONS.md` now writes `decisions/<ID>.md` (id `YYYYMMDD-NN-<slug>`), runs the generator's `index`, and treats a stored file as write-once; a correction is a new file that cites the earlier id.
- **Notes:** The new path takes effect only when `decisions/index.md` exists, so the plugin can ship before the migration run.
- **Notes:** The FR-188 root-note duplicate check reads `decisions/index.md` headings as well as the frozen log, and the FR-042 "Missing file" case no longer creates `DECISIONS.md`.
- **Notes:** SpecGate lists `./decisions/index.md` beside `./DECISIONS.md` with no path taken from either file, and conflict-check reads the index plus Grep hits.
- **Notes:** Existing `DECISIONS.md:N` citations in documents are not rewritten (OP-8).
- **Acceptance:** After the layout is live, an approval and a Skip spec-first waiver write `decisions/<ID>.md` and leave `DECISIONS.md` byte-identical.
- **Acceptance:** No reference tells an agent to append to `DECISIONS.md` once the index exists.

### Step 18: Migration run (orchestrator or user only)

- **Files:** `decisions/` (generated, repository root), `DECISIONS.md` (read-only input, never edited)
- **Satisfies:** [FR-327, FR-328, NFR-047 -> spec-decisions-layout (The migration is generated from the frozen log and run by the orchestrator or the user)]
- **Code references:** none (generated data)
- **Notes:** No subagent runs this step; `fsa-write-bar` denies every subagent `decisions/**` and `DECISIONS.md` writes, and a generator run from a subagent shell is a known limit of the hook.
- **Notes:** First the user commits `DECISIONS.md` (modified and uncommitted today, with the entry at lines 640-643) as the freeze commit and records its hash.
- **Notes:** Then confirm steps 11, 12, 16, 17, and 22 to 25 are reviewed and the new version is installed, so the running hook carries `decisions/**` (OP-12).
- **Notes:** Run `migrate-decisions.js plan` and read the mapping table, run `extract` from the main session or the user's shell, then `verify-frozen <freeze-commit>`.
- **Notes:** Via `/do`, write `decisions/20261213-01-task-planner-edit-tool.md` recording that FR-319 supersedes `DECISIONS.md:50`, regenerate the index, and have the user commit `decisions/`.
- **Acceptance:** `decisions/` holds one file per frozen entry and the index lists each, plus the new decision.
- **Acceptance:** `git diff <freeze-commit> -- DECISIONS.md` prints nothing, and `DECISIONS.md:50` reads as before.

## Group 7: Docs, counts, version

### Step 19: Control register

- **Files:** `rules/control-register.md`
- **Satisfies:** [FR-317, FR-321, FR-322, FR-327, FR-328, NFR-043, NFR-047 -> spec-governance-control-register (C.15 review-chain hygiene control rows)]
- **Code references:** none (Markdown only)
- **Notes:** Add CTL-317, CTL-321, CTL-327, and CTL-328 with the ASI, NIST, owner, cadence, and status values in the spec table, and matching Control names entries.
- **Notes:** FR-322 and NFR-043 sit on the CTL-321 row, NFR-047 inside CTL-327, and none gets a row of its own.
- **Notes:** Wait for the OP-9 ruling before editing.
- **Acceptance:** `node plugins/assist-plugin/scripts/check-control-register.js --check` exits 0 with the four rows present.

### Step 20: Repository docs

- **Files:** `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `plugins/assist-plugin/docs/SPECIFICATION.md`, `plugins/assist-plugin/docs/ARCHITECTURE.md`, `README.md`, `MARKETPLACE.md`
- **Satisfies:** [FR-319, FR-321, FR-327, FR-328 -> spec-hooks-fsa-write-bar; spec-document-budget-check; spec-decisions-layout]
- **Code references:** none (Markdown only)
- **Notes:** In CLAUDE.md update the `fsa-write-bar` bullet (task-planner Edit scoped to its glob, `decisions/**` protected), the task-planner agent row, the Documentation list (`decisions/`, frozen `DECISIONS.md`, `rules/document-budgets.json`), and add the advisory document-budget gate with no hook.
- **Notes:** The other files change only where they list the task-planner tools, the protected paths, or the gate checks.
- **Notes:** Counts stay at 16 agents, 22 skills, and the twenty self-tested hooks; verify each file still agrees.
- **Acceptance:** No listed file says task-planner has no Edit tool, and each file that lists the `fsa-write-bar` protected paths names `decisions/**`.

### Step 21: Release notes and version

- **Files:** `CHANGELOG.md`, `plugins/assist-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `CLAUDE.md` (Plugin line), `README.md` (heading), `MARKETPLACE.md` (heading and Versioning sentence)
- **Satisfies:** [FR-319, FR-321, FR-327 -> release record for the C.15 change set]
- **Code references:** none (Markdown and JSON)
- **Notes:** Add the changelog entry, then the user runs `/bump minor` (proposed 1.16.0) to move the six version places together.
- **Notes:** Flipping PLANNED to Built in the requirements and specs happens at sign-off through the chain, not in this step.
- **Acceptance:** `node plugins/assist-plugin/scripts/release-check.js` exits 0.
- **Acceptance:** `sync-writing-standard.js --check`, `check-fsa-tables.js --check`, and `check-control-register.js --check` exit 0.

## Group 8: Acceptance tests (developer-tester)

### Step 22: Document-budget gate tests

- **Files:** `tests/scripts/check-document-budget.test.js`, `tests/skills/contracts-do-document-budget.test.js`
- **Satisfies:** [FR-321, FR-322, NFR-043, NFR-045 -> spec-document-budget-check (all Scenario blocks)]
- **Code references:** `languages/javascript.md`
- **Notes:** Cover within budget, over the line budget only, one over-long prose line, a 520-character table row, over the token budget with `splitRequired`, a 32,000-character document at 8,000, and a lower budget read from a changed config.
- **Notes:** Cover a missing and a malformed config, and assert that no hook registration or `GUARDS` entry exists for the check.
- **Acceptance:** Every scenario of the spec has a passing test, and the tests read the spec and the CLI output only.

### Step 23: fsa-write-bar tests

- **Files:** `tests/hooks/fsa-write-bar-task-plans.test.js`, `tests/hooks/fsa-write-bar-decisions.test.js` (create), `tests/hooks/fsa-write-bar-shell.test.js`, `tests/scripts/check-fsa-tables.test.js`, `tests/hooks/health-check-selftest.test.js`
- **Satisfies:** [FR-319, FR-328, FR-118 -> spec-hooks-fsa-write-bar (decisions/** is orchestrator-only; MODIFIED Task-planner write scope); spec-hooks-health-check (MODIFIED Self-tests)]
- **Code references:** `languages/javascript.md`
- **Notes:** Task-planner Edit allowed on its plan, denied on `specs/spec-auth.md`, `docs/task-plan-auth.md`, and a root-level plan with reason C-plan-scope.
- **Notes:** `decisions/**` is denied for subagent Write, Edit, MultiEdit, NotebookEdit, and the shell write verbs, allowed for `cat`, for the main session, and for `src/decisions/notes.md`, and folds `Decisions/x.md`.
- **Notes:** Guard-list drift exits 1, the glob stays `docs/task-plans/task-plan-*.md`, and the self-test corpus recount matches.
- **Acceptance:** Every scenario of the two fsa-write-bar Change Log requirements and the Self-tests requirement passes.

### Step 24: Findings-artifact lifecycle tests

- **Files:** `tests/skills/contracts-do-findings-artifact.test.js` (create), `tests/hooks/review-gate.test.js`
- **Satisfies:** [FR-317, FR-318, FR-320, NFR-044 -> spec-orchestration-dispatch Req 19, Req 20; spec-orchestration-review-gates Req 18]
- **Code references:** `languages/javascript.md`
- **Notes:** Assert on the `/do` references: artifact path pattern, the untrusted-file wrapper and re-read instruction in fix and re-review prompts, reviewers write nothing, removal points, the symlink guard with `policy-rejection`, and the `Data-class` header rule.
- **Notes:** Assert `.agent/review/` is git-ignored and `countApprovals` still needs two consecutive approvals, including after a LOW-only fix.
- **Notes:** Assert the snapshot and hunk-rejection rules: kept hunk, restored and re-dispatched once, repeat rejection counted, first write snapshot only.
- **Acceptance:** Every scenario of Req 19, Req 20, and Req 18 has a passing test.

### Step 25: Suite upkeep and remaining contracts

- **Files:** `tests/skills/contracts.test.js`, `tests/scripts/migrate-decisions.test.js` (create), `tests/scripts/check-control-register.test.js`, `tests/skills/contracts-agent-terminal-block.test.js` (create), `tests/docs/writing-standard-chain-rule.test.js` (create)
- **Satisfies:** [FR-326, FR-327, NFR-046, NFR-047 -> spec-orchestration-terminal-block; spec-decisions-layout; spec-governance-control-register; spec-skills-requirements-specs]
- **Code references:** `languages/javascript.md`
- **Notes:** Update the stale task-planner assertions in contracts.test.js (the overwrite and Tools-line tests and the agent-registry rows test) to the Edit and hunk wording.
- **Notes:** The generator tests cover N entries to N files, preserved text, source headers, idempotence, write-once, index overwrite, and `verify-frozen`, all in a temp directory.
- **Notes:** The control-register test adds the four ids and checks no CTL-322, NFR-043, or NFR-047 row exists.
- **Notes:** The terminal-block test checks all 16 agent files, the developer verdict words, and that no file calls the step "self-check".
- **Notes:** The writing-standard test checks the rule sits in `writing-standard.md` and not in the compact file.
- **Acceptance:** `node --test tests/` passes.

## Group 9: Final review

### Step 26: Code review and OWASP for LLM sign-off

- **Files:** every file changed in steps 1 to 25 (read-only)
- **Satisfies:** [FR-054, FR-061, FR-199, NFR-011 -> review of the whole change set]
- **Code references:** none (review gates)
- **Notes:** `/do` runs the Pre-Test Code Review, Security, OWASP for LLM, Testing, and Code Review gates; each needs two consecutive `approved` verdicts.
- **Notes:** The OWASP for LLM gate uses `rules/llm-security-checklist.md` over every changed file under `agents/`, `skills/`, `rules/`, `hooks/`, and `CLAUDE.md`.
- **Notes:** The Testing Gate checks at least 70% coverage of `scripts/check-document-budget.js` and `scripts/migrate-decisions.js`.
- **Acceptance:** `skills/do/SKILL.md` is under 500 lines and every `## Report Writing Standard` block still matches the compact file.
- **Acceptance:** No gate waiver exists for a changed LLM-surface file.

---

## Ordering Rationale

- **Steps 1 to 4:** `/do` reference changes first, since later skill and agent text points at them.
- **Steps 5 to 8:** chain skills, then the writing standard that they cite.
- **Steps 9 to 10:** agent files and the registry, after the `/do` text they match.
- **Steps 11 to 12:** write-bar protection before any decisions file exists.
- **Steps 13 to 15:** config, then script, then the gate wiring.
- **Steps 16 to 17:** generator, then the `/do` rules that call it; step 18 runs last among the builds.
- **Steps 19 to 21:** register, docs, and version after the behavior is fixed.
- **Steps 22 to 25:** tests owned by `developer-tester`, listing test paths only.
- **Step 26:** gates over the whole set.

---

## Notes for Developer

- Reference the `code` skill for language conventions before each JavaScript step, and load traceability comments per [references/traceability-comment-format.md](../../plugins/assist-plugin/skills/code/references/traceability-comment-format.md).
- Hook entry files use ES5 syntax and hook modules use ES2015, per `hooks/lib/launch.js`.
- The developer never writes test paths; tests belong to `developer-tester` in steps 22 to 25.
- No subagent writes `DECISIONS.md` or `decisions/`; step 18 belongs to `/do` or the user.
