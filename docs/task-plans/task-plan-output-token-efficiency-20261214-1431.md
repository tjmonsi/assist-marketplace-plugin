# Task Plan: Edit over rewrite and minimal output (1.16.2)

**Target Language:** Markdown, JSON, and one Node script run (agent files, a skill, rules, manifests, changelog)  
**Target Framework:** none  
**Generated:** 2026-12-14 14:31:00

---

## Specification Summary

- **Spec IDs:** no SPEC-NNN ids exist, so steps cite the spec file and the title of its Requirement in the Change Log of 2026-12-14.
- **Specs:** [specs/spec-orchestration-agents.md](../../specs/spec-orchestration-agents.md) (Change Log 2026-12-14, edit over rewrite and minimal output, line 856), [specs/spec-skills-internal.md](../../specs/spec-skills-internal.md) (Change Log 2026-12-14, line 307), and [specs/spec-hooks-writing-standard-sync.md](../../specs/spec-hooks-writing-standard-sync.md) (Change Log 2026-12-14, line 226). All three already carry the delta, so this plan edits no spec.
- **Decision:** `decisions/20261214-02-edit-over-rewrite-and-terser-subagent-output.md` (settled; the user's recorded approval).
- **Linked Requirements:** FR-329 (`docs/requirements/FR-NFR-assist-plugin.md:5958-5987`), with FR-319 (task-planner scoped-Edit precedent), FR-123 and FR-124 (sync and sync check), FR-107 (writing context injection), NFR-002 (compact cap), NFR-018 (sync check at release), UR-019, UR-025, and FR-061 and FR-199 (OWASP for LLM gate).
- **Design references:** None.
- **Paths:** every path below is relative to the repository root.

The build adds a targeted-Edit and minimal-output rule to nine agents and the `code` skill, re-tightens "Minimal output" in the Report Writing Standard within the compact cap, propagates it with `sync-writing-standard.js`, and ships patch 1.16.2.

The research basis (Anthropic sources: text-editor tool, SWE-bench Sonnet, reduce-latency, writing-tools-for-agents, context engineering; accessed 2026-12-14) is listed with URLs in FR-329 and the decision, and is not restated in the edited files.

Scope guard: only the edit groups below. `developer-tester` (exempt) and every read-only agent get no rule, and the edit-over-rewrite rule goes into no compact or synced text.

---

## Acceptance Criteria

| Scenario | GIVEN | WHEN | THEN |
|---|---|---|---|
| Targeted edit of an existing file (spec-orchestration-agents.md; spec-skills-internal.md "Edit over rewrite in a code change") | a `developer` prompt to fix one function in an existing file, with the `code` skill loaded | the agent changes the file | it uses a targeted Edit, every line outside the fix stays byte-identical, and the result is a condensed summary with no full-file echo |
| New file or named rewrite (both specs) | a prompt for a new file, a `developer` `create` run, or a rewrite the prompt names | the agent writes the file | it may use a whole-file Write and the reviewer does not flag it |
| Unprompted full-file overwrite (both specs) | an agent overwrites an existing file with Write and no carve-out applies | the reviewer checks the change | the reviewer reports a finding and no hook denies the write |
| Developer-tester exempt (spec-orchestration-agents.md) | the `developer-tester` agent, which has no Edit tool | the reviewer checks its writes | the edit-over-rewrite rule is not applied to it |
| Re-tightened guidance propagated (spec-hooks-writing-standard-sync.md) | the compact file carries the concise-result and no-echo practices | the sync runs without `--check` | every `## Report Writing Standard` block in `agents/` and `skills/` equals the compact bullets |
| Compact standard within the cap (spec-hooks-writing-standard-sync.md) | the compact file after the edit | the validation gate measures it | it is at or below 1,195 characters, under the 1,400-character hard stop, and the gate accepts it |
| Check green after propagation (spec-hooks-writing-standard-sync.md) | every block equals the compact file | `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` runs | it exits 0 |
| No test edits | the suites under `tests/` | a grep finds pins on the changed text | none pin it; no test file changes in this plan |

---

## Open Points

Each row has a plan default that the steps follow until the named person rules otherwise.

| OP | Point | Plan default | Decider |
|---|---|---|---|
| OP-1 | The compact file is documented at 1,195 characters (NFR-002), the cap, so it has about zero headroom. The planner could not measure it; a hand count puts the step 4 draft roughly 80 characters over against 60 to 80 of safe trims | Step 4 measures with `wc -m` and tightens existing bullets first. If a "minimal is not short" clause cannot fit, the compact file keeps only the no-echo, high-signal clause and `rules/writing-standard.md` keeps both. If that still does not fit, stop and ask; do not raise the 1,195 figure or the 1,400 hard stop (`scripts/sync-writing-standard.js:27`) | User, only if the fallback is reached |
| OP-2 | FR-329 keeps the edit-over-rewrite rule out of the compact standard, and the sync spec says the compact file carries the "concise-result and no-echo practices" | The compact file carries the report-side practices only, never "use Edit, not Write". `tests/docs/writing-standard-chain-rule.test.js:102-123` also bars the chain-document markers from the compact file and `prose-rules.js` | None |
| OP-3 | FR-329 names 36 synced blocks; a grep for the heading matches 37 files (some mention it in prose or fences) | The sync script's summary is the authority; if it reports another count, record it and leave FR-329 as written | None |
| OP-4 | `hooks/lib/prose-rules.js` changes "only if the changed rule is encoded there" | A grep of `hooks/` finds no Minimal-output wording; step 5 is verify-only | None |

---

## Requirement Coverage

| Requirement | Steps |
|---|---|
| FR-329 Statement (edit), (carve-out), (output), (exempt); spec-orchestration-agents.md "Edit-holding agents change a file with a targeted Edit and keep output minimal" | 1 |
| FR-329 Statement (edit), (carve-out), (output) for the `code` skill; spec-skills-internal.md "The code skill prefers a targeted Edit and keeps output minimal" | 2 |
| FR-329 Statement (standard); spec-hooks-writing-standard-sync.md "Propagate the re-tightened minimal-output guidance within the compact cap" (FR-123, FR-124, NFR-002, NFR-018) | 3, 4, 5, 6 |
| FR-329 Statement (placement), (enforcement) | 1, 2, 4 (no hook, no compact placement of the edit rule) |
| Decision 20261214-02 (patch 1.16.2) | 1, 2, 3, 4, 5, 6, 7, 8 |

---

## Implementation Steps

### Step 1: Add the edit-over-rewrite and minimal-output rule to nine agents

- **Files:** `plugins/assist-plugin/agents/developer.md`, `plugins/assist-plugin/agents/worker.md`, `plugins/assist-plugin/agents/devops.md`, `plugins/assist-plugin/agents/solutions-architect.md`, `plugins/assist-plugin/agents/requirements-gatherer.md`, `plugins/assist-plugin/agents/general-purpose.md`, `plugins/assist-plugin/agents/planner.md`, `plugins/assist-plugin/agents/qa.md`, `plugins/assist-plugin/agents/researcher.md` (modify)
- **Satisfies:** [FR-329 (edit, carve-out, output, exempt, enforcement) -> spec-orchestration-agents.md "Edit-holding agents change a file with a targeted Edit and keep output minimal" -> Scenarios "Targeted edit of an existing file", "New file or named rewrite", "Unprompted full-file overwrite", "Developer-tester exempt"], [decisions/20261214-02], [FR-319]
- **Code references:** none apply; the `code` skill (`skills/code/references/languages/`) holds no Markdown reference, and this step edits agent instructions only.
- **Notes:** Add one bullet to the end of each file's existing `**Responsibilities:**` list, and make no other change in the file.
- **Notes:** Use the same bullet in eight files: "- Change an existing file with a targeted Edit (a minimal diff) rather than a full-file Write. A whole-file Write stays allowed for a new file or a rewrite the prompt names. Keep result output minimal: return a condensed summary and echo no full file contents or large diffs. (FR-329)"
- **Notes:** In `developer.md` only, the second sentence reads "A whole-file Write stays allowed for a new file, `create` mode, or a rewrite the prompt names." The rest of the bullet is identical.
- **Notes:** The wording may be adjusted, but the nine bullets stay consistent and keep all three parts.
- **Notes:** Insertion points, as line numbers before the edit (insert after the named bullet; use that bullet as the unique `old_string`, and add the preceding bullet when the match is not unique):

| File | After line | Bullet to anchor on |
|---|---|---|
| `developer.md` | 21 | `- Ensure code follows project conventions` |
| `worker.md` | 20 | `- When splitting work creates overhead` |
| `devops.md` | 20 | `- Infrastructure as Code` |
| `solutions-architect.md` | 23 | `- Generate Mermaid diagrams for architecture and data flows` |
| `requirements-gatherer.md` | 22 | `- Identify scope and constraints` |
| `general-purpose.md` | 19 | `- Research and discovery` |
| `planner.md` | 19 | `- Identify critical path` |
| `qa.md` | 26 | ``- Report output uses `run-test`'s consolidated test report template`` |
| `researcher.md` | 20 | `- Documentation review` |

- **Notes:** Use one Edit per file, with the anchor bullet as `old_string` and the same bullet plus the new bullet as `new_string`. Do not rewrite any file with Write.
- **Notes:** Do not edit the `developer.md` `## States` table (the ProduceEdit row names Write and Edit): `check-fsa-tables.js --check` compares that table with `hooks/lib/fsa-tables.js`, and this change needs no table edit.
- **Notes:** Do not touch `developer-tester.md`, any read-only agent, `task-planner.md` (FR-319 covers it), or the `## Report Writing Standard` blocks (step 6).
- **Notes:** `agents/` is on the OWASP-for-LLM surface (FR-061, FR-199); the output takes the OWASP-for-LLM gate and a code review gate.

### Step 2: Add the same rule, one line, to the `code` skill

- **Files:** `plugins/assist-plugin/skills/code/SKILL.md` (modify, `## Principles` list at lines 44-49)
- **Satisfies:** [FR-329 (edit, carve-out, output) -> spec-skills-internal.md "The code skill prefers a targeted Edit and keeps output minimal" -> Scenarios "Edit over rewrite in a code change", "New file or named rewrite allowed", "Unprompted overwrite flagged"], [decisions/20261214-02], [UR-019]
- **Code references:** none apply (see step 1).
- **Notes:** Add principle 7 after line 49 (`6. **Spec-driven**: ...`): "7. **Edit over rewrite**: Change an existing file with a targeted Edit (a minimal diff), not a full-file Write; a new file, `create` mode, or a rewrite the prompt names may use Write. Return a condensed summary and echo no full file contents or large diffs."
- **Notes:** Match the `**Name**: text` form of principles 1 to 6, one line. Change nothing else: `allowed-tools` stay as they are, and the `## Report Writing Standard` block is step 6's.
- **Notes:** `skills/` is on the OWASP-for-LLM surface; same gate as step 1.

### Step 3: Re-tighten "Minimal output" in `rules/writing-standard.md`

- **Files:** `plugins/assist-plugin/rules/writing-standard.md` (modify, `## Minimal output` at lines 95-102)
- **Satisfies:** [FR-329 (standard) -> spec-hooks-writing-standard-sync.md "Propagate the re-tightened minimal-output guidance within the compact cap" -> Scenario "Re-tightened guidance propagated"], [decisions/20261214-02], [FR-123]
- **Code references:** none apply (see step 1).
- **Notes:** Add two bullets under `## Minimal output`, after the `**Length follows content.**` bullet (line 100), in the same `- **Label.** Sentence.` form. Draft wording:
- **Notes:** "- **Minimal is not the same as short.** Cut preamble, recap, and repetition, and keep the evidence, the numbers, and the next action the reader needs. When a bound helps, set it in sentences or paragraphs ("two paragraphs at most"), not in words."
- **Notes:** "- **High-signal results.** Return a condensed summary of what changed and what was found, with the file and line. Do not echo full file contents or large diffs; name the path and the changed lines instead."
- **Notes:** Leave everything else as it is, including `### One item per line in chain documents`, which `tests/docs/writing-standard-chain-rule.test.js` reads up to the next heading.
- **Notes:** Add no edit-over-rewrite sentence here (OP-2). Write no em dash or curly quote (the prose gate denies them).
- **Notes:** `rules/` is on the OWASP-for-LLM surface; same gate as step 1.

### Step 4: Carry the refinement in the compact file within 1,195 characters

- **Files:** `plugins/assist-plugin/rules/writing-standard-compact.md` (modify, 12 one-line bullets)
- **Satisfies:** [FR-329 (standard) -> spec-hooks-writing-standard-sync.md "Propagate the re-tightened minimal-output guidance within the compact cap" -> Scenario "Compact standard within the cap"], [NFR-002], [FR-107], [FR-123], [decisions/20261214-02]
- **Code references:** none apply (see step 1).
- **Notes:** Measure first with `wc -m plugins/assist-plugin/rules/writing-standard-compact.md` and record the figure. Aim at or below 1,195 by `wc -m` (the sync script ignores the trailing newline, `sync-writing-standard.js:35`).
- **Notes:** Reword existing bullets tighter and add words only where the budget allows. Constraints: only `- ` bullet lines (the script rejects any other line), at or below 1,195 characters (NFR-002), under the 1,400 hard stop.
- **Notes:** Unmeasured draft (the developer measures it; see OP-1). Bullet 2 becomes: "- Let content set the length; minimal is not short. A clean check is one line. Return conclusions and evidence, not full files or large diffs."
- **Notes:** Candidate trims to pay for it: bullet 1 to "- Put the answer or top finding first. No preamble, restated question, or closing recap."; drop the quoted examples after "Skip summary labels" in bullet 7; drop "; state what it is" from bullet 6. Keep every other rule intact in meaning.
- **Notes:** The file must still match `/em dash/i` (`tests/docs/writing-standard-chain-rule.test.js:110-114`), and must not gain "chain document", "one item per line", or "NFR-045" (lines 35-41 of that test).
- **Notes:** Add no edit-over-rewrite instruction; the compact file reaches read-only agents (OP-2). Hand-edit no synced block; step 6 does that.
- **Notes:** Run `wc -m` again and report both figures. If the fit fails, follow the OP-1 fallback.
- **Notes:** `rules/` is on the OWASP-for-LLM surface; same gate as step 3.

### Step 5: Check `hooks/lib/prose-rules.js` for the changed rule (verify-only)

- **Files:** `plugins/assist-plugin/hooks/lib/prose-rules.js` (modify only if the changed rule is encoded there)
- **Satisfies:** [FR-329 (standard) -> spec-hooks-writing-standard-sync.md "Propagate the re-tightened minimal-output guidance within the compact cap"], [decisions/20261214-02]
- **Code references:** `languages/javascript.md` applies only if an edit turns out to be needed.
- **Notes:** At plan time (OP-4) a grep of `plugins/assist-plugin/hooks` for `minimal`, `preamble`, `answer first`, and `recap` found no match; the catalog holds tell families, not the answer-first bullets.
- **Notes:** Re-grep. If the catalog encodes none of the wording changed in steps 3 and 4, make no edit and record "no change".
- **Notes:** Add no chain-document rule text (`tests/docs/writing-standard-chain-rule.test.js:116-123`). An edit here would touch `hooks/`, on the OWASP-for-LLM surface.

### Step 6: Propagate the block with `sync-writing-standard.js`

- **Files:** every `## Report Writing Standard` block in `plugins/assist-plugin/agents/*.md` and `plugins/assist-plugin/skills/**/*.md` (36 blocks by FR-329; the script's summary is the authority, OP-3). Modified by the script, never by hand.
- **Satisfies:** [FR-329 (standard) -> spec-hooks-writing-standard-sync.md "Propagate the re-tightened minimal-output guidance within the compact cap" -> Scenarios "Re-tightened guidance propagated", "Check green after propagation"], [FR-123 -> FR-124], [NFR-018], [decisions/20261214-02]
- **Code references:** none apply (see step 1).
- **Notes:** `scripts/sync-writing-standard.js` is the only way to change a synced block. Never hand-edit a `## Report Writing Standard` block (the standard file says so at `rules/writing-standard.md:13`); put file-specific guidance in another section.
- **Notes:** From the repository root run `node plugins/assist-plugin/scripts/sync-writing-standard.js` (no `--check`), then `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` and expect exit 0.
- **Notes:** Review the diff: the only changed lines per file are its step 1 or 2 bullet and its `## Report Writing Standard` block. Revert any other change. Edit nothing under `scripts/`.
- **Notes:** The blocks of `developer-tester.md` and the read-only agents also change, as expected; the exemption concerns the edit rule, not the standard.
- **Notes:** On the OWASP-for-LLM surface; same gate as step 1.

### Step 7: Bump the version to 1.16.2 in the five version files

- **Files:** `plugins/assist-plugin/.claude-plugin/plugin.json` (line 3, `"version"`), `.claude-plugin/marketplace.json` (line 14, `"version"`), `CLAUDE.md` (line 10, the Plugin line `(v1.16.1)`), `README.md` (line 28, the `### assist-plugin v` heading), `MARKETPLACE.md` (line 7, the heading, and line 76, the Versioning sentence) (modify; the last three are at the repository root)
- **Satisfies:** [decisions/20261214-02] (ships spec-first as patch 1.16.2)
- **Code references:** none apply (see step 1).
- **Notes:** Replace `1.16.1` with `1.16.2` with one targeted Edit per line; a grep outside `CHANGELOG.md`, `decisions/`, and `docs/task-plans/` finds exactly these six lines in five files. Change no counts and do not rename the marketplace.
- **Notes:** The "about 1,195 characters" figure in `CLAUDE.md` and `README.md` stays true while step 4 ends at or below 1,195; otherwise report it and leave the figures.
- **Notes:** `CLAUDE.md` is on the OWASP-for-LLM surface; same gate as step 1.

### Step 8: Add the CHANGELOG entry

- **Files:** `CHANGELOG.md` (modify, new heading above `## [1.16.1] - 2026-12-14` at line 5)
- **Satisfies:** [FR-329], [decisions/20261214-02]
- **Code references:** none apply (see step 1).
- **Notes:** Add `## [1.16.2] - 2026-12-14` with a `### Changed` list, one item per line, in the style of the 1.16.1 entry.
- **Notes:** Item 1: nine Edit-holding agents (developer, worker, devops, solutions-architect, requirements-gatherer, general-purpose, planner, qa, researcher) and the `code` skill now change an existing file with a targeted Edit rather than a full-file Write, and keep result output minimal; a new file, `developer` `create` mode, and a rewrite the prompt names stay allowed. It is a behavior rule the reviewer checks, with no hook. `developer-tester` is exempt. Cite the decision file.
- **Notes:** Item 2: the "Minimal output" section of the Report Writing Standard now says minimal is not the same as short and asks for high-signal results with no echo of full files or large diffs, and the compact standard carries it within its character cap and propagates to the synced blocks.
- **Notes:** Write no em dashes or curly quotes, and add no AI attribution line of any kind (no Co-Authored-By, "Generated with", or session link).

---

## Ordering Rationale

- **Step 1-2:** The behavior rule is independent of the standard; the sync later touches a different region of the same files.
- **Step 3-5:** The source of truth precedes the compact form and the catalog check.
- **Step 6:** The sync runs after the compact file is final, because it copies that file into every block.
- **Step 7-8:** The version bump and the changelog come last.
- **Tests:** No step. The rule is reviewer-checked with no hook, and the suites that read the standard (`tests/docs/writing-standard-chain-rule.test.js`, `tests/hooks/health-check-1-12-0.test.js:91`, `tests/skills/contracts-skills-1-12-0.test.js:722`) do not pin the "Minimal output" wording. A later test step belongs to `developer-tester`, which lists test paths only.

A new plan carries no Revision history table.

---

## Notes for Developer

- Edit only the files and lines named above; a hunk outside them needs a user decision. Use targeted Edits for steps 1 to 4, 7, and 8, never a full-file Write.
- `scripts/sync-writing-standard.js` is the ONLY way to change a synced `## Report Writing Standard` block. Never hand-edit one; a hand edit makes `--check` exit 1.
- The agent files, the `code` skill, `rules/`, `hooks/`, and `CLAUDE.md` are the OWASP-for-LLM surface. Steps 1, 2, 3, 4, 6, and 7 (and step 5 if it edits) take the OWASP-for-LLM gate plus a code review gate. Step 8 is outside that surface.
- The parent plan's verify step runs `node plugins/assist-plugin/scripts/sync-writing-standard.js --check`, `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`, `node plugins/assist-plugin/scripts/check-control-register.js --check`, the full suite (`node --test tests/`), and `node plugins/assist-plugin/scripts/release-check.js`. No test file is expected to change; the sync changes the synced blocks (36 by FR-329), and `release-check` reads the version files from step 7.
- The prose gate denies an em dash, a curly quote, or a summary-label phrase in a prose file; write one sentence per line in new text.
- Subagents are denied writes under `decisions/**`; do not edit the decision file.
