# Task Plan: Lower reasoning-effort defaults for nine agents (1.16.1)

**Target Language:** Markdown and JSON (agent frontmatter, routing reference, docs, plugin manifests)  
**Target Framework:** none  
**Generated:** 2026-12-14 11:30:00

---

## Specification Summary

- **Spec IDs:** no SPEC-NNN ids exist, so steps cite the spec file and its Requirement title or number.
- **Specs:** [specs/spec-orchestration-agents.md](../../specs/spec-orchestration-agents.md) (Requirement "Ship 16 agent files with model, effort, and tools", Change Log 2026-12-14, line 850) and [specs/spec-orchestration-planning.md](../../specs/spec-orchestration-planning.md) (Requirement 10 "Assign model and effort", Change Log 2026-12-14, line 584). Both already carry the adopted values, so this plan edits no spec.
- **Decision:** `decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md` (settled; the user's recorded approval).
- **Linked Requirements:** FR-010 (`docs/requirements/FR-NFR-assist-plugin.md:223`, which lists the adopted values by pointer to the decision), FR-065 (agent catalog, line 1476), FR-219 (migration note, line 5333, left as history by the decision).
- **Design references:** None.
- **Paths:** `agents/`, `skills/`, `rules/`, `docs/`, `.claude-plugin/` below are relative to `plugins/assist-plugin/` unless a step names the repository root.

The build lowers the default reasoning effort of nine agents with no model-tier change, corrects the cost prose in `model-routing.md` to the current prices, and ships the result as patch 1.16.1.

Adopted effort values (from the decision):

| Agent | Was | Now |
|---|---|---|
| developer, developer-tester, devops, qa, task-planner, worker | high | medium |
| planner, solutions-architect | xhigh | high |
| researcher (stays on Opus) | high | medium |

Unchanged: ask, general-purpose, intake-reviewer, requirements-gatherer, code-reviewer, reviewer, explore, commit, and the orchestrator (`do`).

---

## Acceptance Criteria

| Scenario | GIVEN | WHEN | THEN |
|---|---|---|---|
| Catalog complete (spec-orchestration-agents.md) | the `agents/` directory after steps 1 and 2 | a test counts the `.md` files and reads `model`, `effort`, `tools` | the count is 16 and each file declares all three; no `model` or `tools` value changed |
| Default assignment (spec-orchestration-planning.md, Requirement 10) | a step assigned to `solutions-architect` | the plan is built from `model-routing.md` | `/do` shows model Opus and effort high |
| Effort agreement (decision 20261214-01) | the nine agent files and the Effort Level Assignment table | each value is read | the frontmatter, the body `**Effort:**` line, and the table row agree with the adopted values in the table above |
| Example rows agree (decision 20261214-01) | the two illustrative plan tables in `skills/do/SKILL.md` and `skills/do/references/plan-format.md` | the `solutions-architect` row is read | its Effort cell reads high, and the `reviewer` rows still read xhigh |
| Cost prose (decision 20261214-01) | the current prices Opus 4, Sonnet 2, Haiku 0.10 $/MTok input | a reader checks each price-derived number and claim in `model-routing.md:137-160` | each number matches the arithmetic in step 4, and no sentence claims a saving the numbers do not show |
| No test edits | the suites under `tests/` | grep for per-agent effort pins | none found; no test file changes in this plan |

The agents spec scenario "Registry agrees" compares the Tools column only, so it is unaffected.
The planning spec scenario "Refused override" concerns Can Override cells, which do not change.

---

## Open Points

Each row has a plan default that the steps follow until the named person rules otherwise.
OP-1 to OP-4 were raised at the first draft and are now ruled; OP-5 and OP-6 stand.

| OP | Point | Plan default | Decider |
|---|---|---|---|
| OP-1 (ruled: in scope) | Each of the nine agent files repeats its effort in a body line (`**Effort:** high  `, for example `agents/planner.md:22`), which the request did not name | Step 2 updates those nine lines | User, ruled |
| OP-2 (ruled: reword honestly) | At the current prices one 20K-token Sonnet pass costs $0.04 and one Sonnet review/fix iteration brings the Sonnet total to $0.08, about one Opus pass ($0.08) | Step 4 removes "well under a single Opus pass" (`model-routing.md:147`) and "at a fraction of the cost" (`:143`), states the 2x per-token gap, and bases the planner-on-Sonnet rationale on the iterative review/fix loop, not a price gap. The planner stays on Sonnet; only its effort drops | User, ruled |
| OP-3 | The `explore` saving "~$0.10 per typical call" (`model-routing.md:160`) names no token count | Step 4 recomputes it on the 10K-token basis of `:157`, which gives about $0.04, and states that basis in the sentence | User |
| OP-4 (ruled: add) | The illustrative plan rows in `skills/do/SKILL.md:295` and `skills/do/references/plan-format.md:238` show `solutions-architect` at xhigh | Step 6 changes xhigh to high in those two rows only and leaves the reviewer rows untouched | User, ruled |
| OP-5 | `model-routing.md:79` (planner Reason cell) was to change "if its wording states the old effort", and `SPECIFICATION.md` was to be fixed where stale | Both are verify-only: the planner Reason cell names no effort, and `SPECIFICATION.md` holds no per-agent effort value (step 7). No edit is expected in either | None |
| OP-6 | Other illustrative effort values now disagree with the adopted defaults and sit outside the ruled scope: the `solutions-architect` block `**Effort:** xhigh` at `plan-format.md:289`; the `developer`, `task-planner`, and `qa` example cells reading `high` at `SKILL.md:296` and `plan-format.md:239`, `:240`, `:241`; and the cost-adjacent line "Sonnet + iterate beats one Opus pass for 80% of tasks" at `model-routing.md:130` | Not planned; the user's ruling names the two `solutions-architect` rows only | User, to rule whether a follow-up pass covers them |

---

## Requirement Coverage

| Requirement | Steps |
|---|---|
| FR-010 (effort assignment from `model-routing.md`), spec-orchestration-planning.md Requirement 10 | 3, 5, 6, 8, 10 |
| FR-065 (agent catalog), spec-orchestration-agents.md "Ship 16 agent files with model, effort, and tools" | 1, 2, 7 |
| Decision 20261214-01 (adopted values, cost prose correction, patch 1.16.1) | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 |
| FR-219 (migration note, left as history) | 5 |

---

## Implementation Steps

### Step 1: Set the nine agents' frontmatter effort

- **Files:** `plugins/assist-plugin/agents/developer.md`, `plugins/assist-plugin/agents/developer-tester.md`, `plugins/assist-plugin/agents/devops.md`, `plugins/assist-plugin/agents/qa.md`, `plugins/assist-plugin/agents/task-planner.md`, `plugins/assist-plugin/agents/worker.md`, `plugins/assist-plugin/agents/planner.md`, `plugins/assist-plugin/agents/researcher.md`, `plugins/assist-plugin/agents/solutions-architect.md` (modify)
- **Satisfies:** [FR-010 -> spec-orchestration-planning.md Requirement 10 -> Scenario "Default assignment"], [FR-065 -> spec-orchestration-agents.md "Ship 16 agent files with model, effort, and tools" -> Scenario "Catalog complete"], [decisions/20261214-01]
- **Code references:** none apply; the `code` skill (`skills/code/references/languages/`) holds no Markdown or YAML reference, and this step edits agent configuration only.
- **Notes:** Change line 6 (`effort:`) only, in each file.
- **Notes:** developer, developer-tester, devops, qa, task-planner, worker: `high` to `medium`.
- **Notes:** planner, solutions-architect: `xhigh` to `high`.
- **Notes:** researcher: `high` to `medium`.
- **Notes:** Change no `model`, `tools`, or `skills` line. Frontmatter lines before the edit: `model: sonnet` for seven files and `model: opus` for researcher and solutions-architect (planner is `model: sonnet`).
- **Notes:** Use one Edit per file with the exact line, for example `effort: xhigh` in `planner.md` (unique per file).
- **Notes:** This path is on the OWASP-for-LLM surface (`agents/`); the output takes the OWASP-for-LLM gate and a code review gate.

### Step 2: Match the body `**Effort:**` line in the same nine files

- **Files:** the nine files named in step 1 (modify)
- **Satisfies:** [decisions/20261214-01], [FR-065 -> spec-orchestration-agents.md "Ship 16 agent files with model, effort, and tools" -> Scenario "Catalog complete"]
- **Code references:** none apply (see step 1).
- **Notes:** Each file holds a body line `**Effort:** <value>  ` (two trailing spaces) between the `**Model:**` and `**Tools:**` lines: `developer.md:29`, `developer-tester.md:24`, `devops.md:23`, `planner.md:22`, `qa.md:32`, `researcher.md:23`, `solutions-architect.md:38`, `task-planner.md:23`, `worker.md:23`.
- **Notes:** Set each to the value step 1 gave that file and keep the two trailing spaces.
- **Notes:** In scope by the user's ruling on OP-1; step 1 does not depend on it.
- **Notes:** Same gate as step 1.

### Step 3: Update the Effort Level Assignment table in `model-routing.md`

- **Files:** `plugins/assist-plugin/skills/do/references/model-routing.md` (modify, table at lines 72-91)
- **Satisfies:** [FR-010 -> spec-orchestration-planning.md Requirement 10 -> Scenario "Default assignment"], [decisions/20261214-01]
- **Code references:** none apply (see step 1).
- **Notes:** Change the Effort cell of nine rows and nothing else in each row: developer (line 76), developer-tester (77), qa (81), task-planner (85), devops (86), worker (91) to `medium`; researcher (87) to `medium`; planner (79) and solutions-architect (82) to `high`.
- **Notes:** Leave the Reason cells as they are (OP-5: the planner Reason cell names no effort, so no edit there).
- **Notes:** Leave the orchestrator, ask, reviewer, commit, requirements-gatherer, intake-reviewer, code-reviewer, explore, and general-purpose rows as they are.
- **Notes:** Keep the table lines at the same line numbers so later line citations in steps 4 and 5 hold.
- **Notes:** `model-routing.md` is on the OWASP-for-LLM surface (`skills/` at any depth); the output takes the OWASP-for-LLM gate and a code review gate.

### Step 4: Recompute and reword the cost prose in `model-routing.md`

- **Files:** `plugins/assist-plugin/skills/do/references/model-routing.md` (modify, lines 137-160)
- **Satisfies:** [decisions/20261214-01] (corrects the cost prose to the current prices), [FR-010]
- **Code references:** none apply (see step 1).
- **Notes:** Source for the prices: `docs/model-routing-review-20261214.md:16-18`. Input $/MTok: Opus 4, Sonnet 2, Haiku 0.10 (prompt up to 100K tokens). Output $/MTok: Opus 20, Sonnet 10, Haiku 0.50.
- **Notes:** Correct every price-derived number in the range, as the user chose; the arithmetic is tokens divided by 1,000,000 times the input price.
- **Notes:** Line 144: "roughly 5x" becomes "roughly 2x" (4 / 2). Replace "so the per-plan savings are substantial" with the figure the numbers give: a single Sonnet pass over 10K to 30K tokens costs $0.02 to $0.06 less than an Opus pass (10K: $0.02 vs $0.04; 30K: $0.06 vs $0.12).
- **Notes:** Line 147: 20K tokens costs $0.04 on Sonnet (0.02 MTok x 2) and $0.08 on Opus (0.02 MTok x 4); the old $0.06 and $0.30 are replaced.
- **Notes:** Lines 143 and 147 (OP-2, ruled): delete "at a fraction of the cost" and "well under a single Opus pass". State that one Sonnet pass plus one Sonnet review/fix iteration costs about $0.08 on input tokens, roughly one Opus pass ($0.08), so the saving is the gap between a single Sonnet pass and a single Opus pass.
- **Notes:** Lines 141-143 (rationale, ruled): the planner-on-Sonnet case rests on the iterative review/fix loop (plans are reviewed and revised before execution whatever the model), not on a 5x price gap. Keep the planner on Sonnet; only its effort changes in this work. Keep Opus available as an override.
- **Notes:** Do not overclaim: no sentence may say Sonnet is cheaper overall once the loop runs, and none may repeat "same plan quality" as measured; the prices are list prices and the figures are estimates, not a measured run.
- **Notes:** Line 155: Haiku `~$0.08` becomes `$0.10` per 1M input tokens. Line 156: Opus `~$15` becomes `$4` per 1M input tokens.
- **Notes:** Line 157: for a 10K-token task Haiku = $0.001 (0.01 MTok x 0.10) and Opus = $0.04 (0.01 MTok x 4); the old $0.0008 and $0.15 are replaced.
- **Notes:** Line 160 (OP-3): the saving of routing `explore` to Haiku is $0.04 - $0.001, about $0.04 on the 10K-token basis of line 157; replace "~$0.10 per typical call" and state the basis.
- **Notes:** Keep the headings "Planner Cost Savings (Sonnet default)" and "Cost Savings vs. Token Context" unchanged, because the table of contents (lines 19-20) and `agent-registry.md:126` link to their anchors.
- **Notes:** Same gate as step 3.

### Step 5: Rewrite the Opus 5.5 / Sonnet 5.5 migration note as a record of the adoption

- **Files:** `plugins/assist-plugin/skills/do/references/model-routing.md` (modify, lines 166-174)
- **Satisfies:** [FR-219] (the note stays under its heading; FR-219 is left as history), [FR-010 -> spec-orchestration-planning.md Requirement 10], [decisions/20261214-01]
- **Code references:** none apply (see step 1).
- **Notes:** Keep the heading "When migrating to Opus 5.5 or Sonnet 5.5", because the table of contents (line 21) links to its anchor.
- **Notes:** Remove the sentences "It changes nothing today." and "Until then, no agent frontmatter, tier, or override changes.", and the statement that adoption "needs a separate recorded user decision", which the decision now satisfies.
- **Notes:** State that the per-agent effort values in the Effort Level Assignment table were adopted on 2026-12-14 by user decision, citing `decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md`, and that the table stays the source of truth.
- **Notes:** State that no model tier changed, and that the orchestrator, `reviewer`, `code-reviewer`, and the always-Sonnet fix phase are unchanged (from the decision).
- **Notes:** The two proposed family defaults (Opus 5.5 medium, Sonnet 5.5 high) may stay as the earlier proposal, marked as superseded by the per-agent values; the developer picks the wording so the note does not read as an open proposal.
- **Notes:** Same gate as step 3.

### Step 6: Update the two illustrative `solutions-architect` rows

- **Files:** `plugins/assist-plugin/skills/do/SKILL.md` (modify, line 295), `plugins/assist-plugin/skills/do/references/plan-format.md` (modify, line 238)
- **Satisfies:** [FR-010 -> spec-orchestration-planning.md Requirement 10 -> Scenario "Default assignment"] (`solutions-architect` shows effort high), [decisions/20261214-01]
- **Code references:** none apply (see step 1).
- **Notes:** `SKILL.md:295` reads `| 1b | Draft the token refresh spec | solutions-architect | Opus | xhigh | Wave 1, parallel with 1a | no | docs/auth.md |`. Change the Effort cell `xhigh` to `high`.
- **Notes:** `plan-format.md:238` reads `| 2 | API Specification | solutions-architect | Opus | xhigh | After step 1 | no | specs/spec-auth.md |`. Change the Effort cell `xhigh` to `high`.
- **Notes:** Change those two cells only. Leave the reviewer example rows (`SKILL.md:297`, `plan-format.md:242`) at xhigh, because `reviewer` stays xhigh, and leave the frontmatter `effort: xhigh` at `SKILL.md:12` (the orchestrator).
- **Notes:** Other stale-looking example values are out of this step (OP-6).
- **Notes:** `skills/` is on the OWASP-for-LLM surface; the output takes the OWASP-for-LLM gate and a code review gate, together with steps 3 to 5.

### Step 7: Check `SPECIFICATION.md` for stale per-agent effort (verify-only)

- **Files:** `plugins/assist-plugin/docs/SPECIFICATION.md` (modify only if a stale value turns up)
- **Satisfies:** [decisions/20261214-01], [FR-065 -> spec-orchestration-agents.md "Ship 16 agent files with model, effort, and tools"]
- **Code references:** none apply (see step 1).
- **Notes:** Planner finding at plan time: the file holds no per-agent effort value. The Agents section (lines 13-190) lists `Model default` per agent only, and the `**Effort:**` lines at 214, 246, 266, 282, 297, 312, 329, 354, 377, and 396 belong to skills (do, debug, commit, branch, map-project, technical-writing, gather-requirements, spec-from-requirements, review-md, health).
- **Notes:** Re-grep `effort|xhigh` in the file; if a per-agent value for any of the nine agents appears, set it to the adopted value. Otherwise make no edit and record "no change" in the step report.
- **Notes:** Do not change the skills' `**Effort:**` lines; the decision does not touch skills.

### Step 8: Update the xhigh count in `llm-security-checklist.md`

- **Files:** `plugins/assist-plugin/rules/llm-security-checklist.md` (modify, lines 331-332)
- **Satisfies:** [decisions/20261214-01] (planner and solutions-architect leave xhigh), [FR-010]
- **Code references:** none apply (see step 1).
- **Notes:** Line 331 reads "`effort: xhigh` is set on `do`, `reviewer`, `planner`, `solutions-architect`. Four of the" and line 332 "most-invoked paths run at the highest reasoning budget."
- **Notes:** Change the list to `do` and `reviewer` and "Four" to "Two", keeping the two-line wrap.
- **Notes:** Leave lines 340-341 (the verification checkbox on model tier and effort) as they are; they stay true.
- **Notes:** `rules/` is on the OWASP-for-LLM surface; the output takes the OWASP-for-LLM gate and a code review gate.

### Step 9: Bump the version to 1.16.1 in the five version files

- **Files:** `plugins/assist-plugin/.claude-plugin/plugin.json` (line 3, `"version"`), `.claude-plugin/marketplace.json` (line 14, `"version"`), `CLAUDE.md` (line 10, the Plugin line `(v1.16.0)`), `README.md` (line 28, the `### assist-plugin v` heading), `MARKETPLACE.md` (line 7, the heading, and line 76, the Versioning sentence) (modify; the last three are at the repository root)
- **Satisfies:** [decisions/20261214-01] (ships spec-first as patch 1.16.1)
- **Code references:** none apply (see step 1).
- **Notes:** Replace `1.16.0` with `1.16.1` in each place. A repo grep for `1.16.0` outside `CHANGELOG.md` finds exactly these five files.
- **Notes:** Leave `CHANGELOG.md` to step 10 and change no counts (no agent or skill is added or removed).
- **Notes:** Do not rename the marketplace (`assist-plugin-marketplace`).
- **Notes:** `CLAUDE.md` is on the OWASP-for-LLM surface; the output takes the OWASP-for-LLM gate and a code review gate.

### Step 10: Add the CHANGELOG entry

- **Files:** `CHANGELOG.md` (modify, new heading above `## [1.16.0] - 2026-12-14` at line 5)
- **Satisfies:** [decisions/20261214-01], [FR-010]
- **Code references:** none apply (see step 1).
- **Notes:** Add `## [1.16.1] - 2026-12-14` with a `### Changed` list, one item per line, in the style of the 1.16.0 entry.
- **Notes:** Item 1: default reasoning effort lowered for nine agents (developer, developer-tester, devops, qa, task-planner, worker, and researcher from high to medium; planner and solutions-architect from xhigh to high), with no model-tier change and the orchestrator, `reviewer`, `code-reviewer`, and fix phase unchanged; cite the decision file.
- **Notes:** Item 2: the cost prose in `model-routing.md` corrected to the current per-million-token prices (Opus-to-Sonnet input ratio roughly 2x), the planner-on-Sonnet rationale restated, and the migration note rewritten as a record of the adoption.
- **Notes:** Item 3: the two illustrative `solutions-architect` plan rows and the `llm-security-checklist.md` xhigh count (now `do` and `reviewer`, two agents) corrected.
- **Notes:** Write no em dashes or curly quotes (the prose gate denies them).

---

## Ordering Rationale

- **Step 1-2:** The agent files are the values the routing table and the docs describe.
- **Step 3-5:** The routing reference follows the agent files; the table (3) precedes the cost prose (4) and the migration note (5) that sit below it, and the three steps keep the table's line numbers stable.
- **Step 6-8:** Documents and examples that quote effort values follow the routing reference.
- **Step 9-10:** The version bump and the changelog come last, after the content they describe is final.
- **Tests:** No step. No test file needs editing, because the suites do not pin per-agent effort (grep of `tests/` finds only `tests/skills/contracts-do-1-12-0.test.js:208`, which checks the `ask` row, and `tests/skills/metadata-mirror.test.js`, which checks skill frontmatter and a fixture). If a test step is added later, `developer-tester` owns it and lists test paths only.

A new plan carries no Revision history table.

---

## Notes for Developer

- Edit only the files and lines named above; a hunk outside them needs a user decision.
- Steps 1, 2, 3, 4, 5, 6, 8, and 9 touch the OWASP-for-LLM surface (`agents/`, `skills/`, `rules/`, `CLAUDE.md`), so the parent plan's step 4 output takes the OWASP-for-LLM gate and a code review gate. Steps 7 and 10 touch `docs/` and `CHANGELOG.md`, which are outside that surface.
- The parent plan's verify step runs the full suite plus `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`, `node plugins/assist-plugin/scripts/check-control-register.js --check`, `node plugins/assist-plugin/scripts/sync-writing-standard.js --check`, and `node plugins/assist-plugin/scripts/release-check.js`. This plan edits none of the inputs of the first three, and the last one reads the version files from step 9.
- The prose-gate denies an em dash, a curly quote, or a summary-label phrase in any file written here; write one sentence per line in new text.
- Subagents are denied writes under `decisions/**`; do not edit the decision file.
