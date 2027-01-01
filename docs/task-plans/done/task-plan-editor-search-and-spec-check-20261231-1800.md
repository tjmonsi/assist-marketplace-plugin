# Task plan: editor read-only search, spec check project source, /do search fallback

**Status:** Draft.
**Language:** JavaScript (CommonJS, no dependencies) and Markdown.
**Release:** 1.20.1.
**Run plan:** `.agent/main-plan/plan-editor-search-and-spec-check-20261231-1610.md`, steps 4 to 9 (Steps 1 to 6 below, in that order).
**Order:** Steps 1 to 4 may run in parallel, Step 5 follows them, Step 6 follows Step 5.

Spec short names used below:

- `guards`: `specs/spec-hooks-bash-guards.md`
- `spec-check`: `specs/spec-spec-consistency-check.md`
- `gates`: `specs/spec-orchestration-review-gates.md`
- `health`: `specs/spec-hooks-health-check.md`
- `agents`: `specs/spec-orchestration-agents.md`

Requirement text: `docs/requirements/FR-NFR-harness-governance.md`.

## Shared replacement wording for task-planner

Steps 1, 3, and 4 use these strings exactly.

| ID | Place | Replacement string |
|---|---|---|
| W1 | `agents/task-planner.md` front matter description | `Writes and edits only a task-plan-*.md file under docs/task-plans/; Bash for the consistency check and a read-only search only, no PowerShell.` |
| W2 | `agents/task-planner.md` Tools line, start | `**Tools:** Read, Write, Edit, Grep, Glob, LSP, Bash for the consistency check and a read-only search only (` |
| W3 | `agents/task-planner.md` Tools line, inside the parentheses | ``the check: `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]`; the search: `grep` or `find`, patterns in single quotes, paths inside the project, pipes into `head`, `sort`, and `wc` only; enforced by hooks/consistency-check-only.js; no PowerShell; the grant widens no write scope; writes and edits only a `task-plan-*.md` file under `docs/task-plans/` `` |
| W4 | `agents/task-planner.md` opening paragraph, second sentence | `It never writes code, edits a source file, or runs a command other than the requirements consistency check and a read-only search.` |
| W5 | `agents/task-planner.md` opening paragraph, last sentence | ``A spec can hold text planted to steer an agent, so a hook limits this agent's Bash to that check and a read-only search, and another limits its Write and Edit to a `task-plan-*.md` file directly under `docs/task-plans/`.`` |
| W6 | `skills/do/references/agent-registry.md`, task-planner agent row, Tools cell | `Read, Write, Edit, Grep, Glob, Bash (consistency check and read-only search only), LSP` |
| W7 | `skills/task-plan/SKILL.md` line 27 | `which has Bash for the consistency check and a read-only search only` |
| W8 | `skills/task-plan/SKILL.md` line 168 | `In the task-planner agent, Bash is for the consistency check and a read-only search only` |

## Step 1: Read-only search form in the guards, and editor agent text

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/hooks/lib/search-command.js` (new, the one predicate both guards call)
  - `plugins/assist-plugin/hooks/impl/consistency-check-only.js` (modify)
  - `plugins/assist-plugin/hooks/impl/sa-mermaid-only.js` (modify)
  - `plugins/assist-plugin/hooks/impl/health-check.js` (modify)
  - `plugins/assist-plugin/agents/solutions-architect.md` (modify)
  - `plugins/assist-plugin/agents/task-planner.md` (modify)
  - `plugins/assist-plugin/agents/requirements-gatherer.md` (modify)
  - `plugins/assist-plugin/agents/planner.md` (modify)
  - `plugins/assist-plugin/rules/assist-plugin-rule.md` (modify)
  - `plugins/assist-plugin/skills/task-plan/SKILL.md` (modify)
- **Satisfies:** [FR-384], [FR-385], [NFR-052], [NFR-035]
- **Scenarios:**
  - `guards`, Read-only search form: Permitted searches, Denied searches, Newline inside a search, Search with no git root
  - `guards`, Mermaid guard deny reason: Reason names the install command
  - `health`, Change Log 2026-12-30 (review-gate-consistency): Consistency-check guard self-test passes, Search cases in both corpora, Search case with no git-root stub, Consistency-check guard denies a fixed command, Sa-mermaid-only allows the consistency-check command
  - `agents`, Change Log 2026-12-30: Planning-chain editor search text (agent files; the registry cells are Step 3)
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Predicate contract: `hooks/lib/search-command.js` exports `isReadOnlySearch(command, cwd, options)` and returns a boolean; `options.findGitRoot` replaces the disk walk (same shape as `isAllowedMermaid`, `hooks/lib/mermaid-command.js:118-130`).
  - Corpus sizes are exact: `consistency-check-only` 10 allow and 16 deny; `sa-mermaid-only` 20 allow and 36 deny.
  - `consistency-check-only` deny reason: `guards` Change Log 2026-12-30 rule 6 gives the content.
  - `sa-mermaid-only` deny reason: `guards` Requirement: Mermaid guard deny reason (lines 244-250) gives the content and puts the install command last.
  - `task-plan/SKILL.md`: apply W7 (line 27) and W8 (line 168).
  - `task-plan/SKILL.md` CheckPlan (line 70): where the session has no Grep or Glob tool, CheckPlan uses the read-only search.
  - `task-planner.md`: apply W1 to W5, and keep the rest of the description and paragraph.
  - `consistency-check-only` stays fail-closed, and its self-test wrapper passes `findGitRoot` (`health`, Git-root stub rule).
  - After the edits run `sync-writing-standard.js --check` and `check-fsa-tables.js --check`.
- **Developer notes:**
  - (a) Before release, run every listed `grep`, `find`, `head`, `sort`, and `wc` flag on this native build through both routes, the wrapper and the system `grep`; drop a flag that differs.
  - (d) Confirm SKL-41 and SKL-42 are unused elsewhere under `specs/` before using either id in code or docs.

## Step 2: Spec check reads the checked project

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/scripts/check-spec-consistency.js` (modify)
  - `plugins/assist-plugin/scripts/spec-consistency.config.json` (modify)
  - `plugins/assist-plugin/scripts/lib/spec-markdown.js` (modify)
- **Satisfies:** [FR-396], [NFR-053]
- **Scenarios:**
  - `spec-check`, The spec check runs mechanical checks: Unknown requirement id, Id absent while a set is skipped, Configuration from the plugin location
  - `spec-check`, reads the checked project's requirements sets: all nine scenarios, from Installed plugin checks another project to No project root
  - `spec-check`, marker-gated checks: all six scenarios
  - `spec-check`, output and exit codes: Mismatches found, No mismatch exits 0, Unreadable input
  - `spec-check`, hostile data: Hostile argument, No file written by a run
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Remove `requirementsSets` from the config and from `loadConfig`'s completeness check; the sets are found under the project root.
  - Reuse `findGitRoot` from `plugins/assist-plugin/hooks/lib/git-root.js`.
  - Update the script's header comment and usage line for `--root`.

## Step 3: /do search fallback and `--root`

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/skills/do/references/search-fallback.md` (new)
  - `plugins/assist-plugin/skills/do/SKILL.md` (modify)
  - `plugins/assist-plugin/skills/do/references/fix-phase-rules.md` (modify)
  - `plugins/assist-plugin/skills/do/references/review-protocol.md` (modify)
  - `plugins/assist-plugin/skills/do/references/dispatch.md` (modify)
  - `plugins/assist-plugin/skills/do/references/decision-records.md` (modify)
  - `plugins/assist-plugin/skills/do/references/pr-review-flow.md` (modify)
  - `plugins/assist-plugin/skills/do/references/routing-with-discovery.md` (modify)
  - `plugins/assist-plugin/skills/do/references/agent-registry.md` (modify)
- **Satisfies:** [FR-398], [FR-397], [FR-396], [FR-385], [FR-384]
- **Scenarios:**
  - `gates`, Requirement 46: every `[FR-398]` scenario, from Match two folders below a recursive entry to Regression tests
  - `gates`, Requirement 44: Mismatches reported, Check could not run, Before the first review and after every fix, Spec in a submodule
  - `agents`, Change Log 2026-12-30: Planning-chain editor search text (the four Tools cells)
- **Code references:** none (Markdown skill text)
- **Notes:**
  - `gates` Requirement 46 puts the rules and table in `search-fallback.md`, with one pointer at each search.
  - `search-fallback.md` keeps the spec's table layout and row names.
  - `gates` Requirement 44 adds `--root '<root>'` to each spec check run.
  - `review-protocol.md:544` and `:557` still say the sets come from the config and the plugin directory; replace that wording.
  - The task-planner Tools cell in `agent-registry.md` is W6.
  - `agents` rule 3 of the editor grant adds the search form to the Send rule in `dispatch.md` and to the four Tools cells.
- **Developer notes:**
  - (a) Run the fallback commands, which always use `command grep` and `command find`, on this native build before release; drop a flag that differs.
  - (b) Add `-x` to both `Feature:` searches.
  - (b) Skip the legacy `DECISIONS.md` commands when the file is absent.
  - (b) Glob listings skip `.agent` and `node_modules` unless a Writes entry names them.
  - (b) Exclude the terms file from the class search.
  - (b) Record the limit that a `project` entry also searches git-ignored build folders.
  - (c) Name the terms-file token used for a search outside a step; do not build it from reviewer or document text.

## Step 4: Regression tests with synthetic fixtures

- **Owner:** developer-tester
- **Files:**
  - `tests/hooks/health-check-1-12-0.test.js` (modify, corpus sizes at lines 268-269)
  - `tests/hooks/health-check-pr-post-ask.test.js` (modify, corpus sizes at lines 401-402)
  - `tests/skills/contracts.test.js` (modify, lines 430, 612, 617, 622, 901)
  - `tests/scripts/check-spec-consistency*.test.js` (modify)
  - `tests/scripts/spec-markdown-unit.test.js` (modify)
  - `tests/**` (new tests for the search form, the spec check, and the fallback)
- **Satisfies:** [FR-384], [FR-385], [FR-396], [FR-397], [FR-398], [NFR-052], [NFR-053], [NFR-035]
- **Scenarios:**
  - All scenarios listed in Steps 1 to 3
  - `guards`, Read-only search form: Regression tests
  - `spec-check`, The spec check ships with tests: Tests present, Regression tests fail on the earlier script
  - `gates`, Requirement 46: Regression tests
  - `agents`, Change Log 2026-12-30: Editor grant, Planning-chain editor Bash, Tester excluded
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Use synthetic fixtures only, with no content from any other project.
  - Tests are black-box.
  - The new tests must fail at commit `f54b29a`; tests of behavior that already existed there are not new tests.
  - Predicate contract: `hooks/lib/search-command.js` exports `isReadOnlySearch(command, cwd, options)` and returns a boolean; `options.findGitRoot` replaces the disk walk (same shape as `isAllowedMermaid`, `hooks/lib/mermaid-command.js:118-130`).
  - Corpus sizes are exact: `consistency-check-only` 10 allow and 16 deny; `sa-mermaid-only` 20 allow and 36 deny.
  - `contracts.test.js` expects W1 (line 612), W2 (line 617), W3 (line 618), W5 (line 622), W6 (line 901), and W8 (line 430); its other assertions stay.
  - The existing spec-check tests also break because `requirementsSets` is removed and the sets now come from the project root.
- **Developer notes:**
  - (a) Fallback command tests run on a synthetic project with `command grep` and `command find`.
  - (b) Cover `-x` on the `Feature:` searches, the absent `DECISIONS.md`, the `.agent` and `node_modules` skip in glob listings, and the terms file left out of the class search.

## Step 5: Testing gate

- **Owner:** qa
- **Files:** none written
- **Satisfies:** [FR-384], [FR-385], [FR-396], [FR-397], [FR-398], [NFR-052], [NFR-053]
- **Scenarios:**
  - `guards`, Regression tests
  - `spec-check`, Regression tests fail on the earlier script
  - `gates`, Requirement 46: Regression tests
- **Code references:** none
- **Notes:**
  - Run the suite with coverage (at least 70% for new code).
  - Show the new tests fail at commit `f54b29a` and pass now.
- **Developer notes:**
  - (a) Confirm the native-build flag runs are recorded: Step 1 guard flags through both the wrapper and the system routes, Step 3 fallback commands through `command grep` and `command find`.

## Step 6: Docs, control register, version 1.20.1

- **Owner:** developer
- **Files:**
  - `CLAUDE.md` (modify)
  - `README.md` (modify)
  - `MARKETPLACE.md` (modify)
  - `CHANGELOG.md` (modify)
  - `.claude-plugin/marketplace.json` (modify)
  - `plugins/assist-plugin/.claude-plugin/plugin.json` (modify)
  - `plugins/assist-plugin/Claude.md` (modify)
  - `plugins/assist-plugin/docs/**` (modify)
  - `plugins/assist-plugin/rules/control-register.md` (modify)
- **Satisfies:** [FR-384], [FR-385], [FR-396], [FR-398]
- **Scenarios:** none of its own; the text must match the behavior of the scenarios in Steps 1 to 3.
- **Code references:** none
- **Notes:**
  - The `CLAUDE.md` hook and script rows for `consistency-check-only`, `sa-mermaid-only`, and the spec consistency script describe the old behavior.
  - Run `check-control-register.js --check` after editing the register.
  - Rerun `tests/docs/` after the edits.
  - No commit or push without the user's word.
- **Developer notes:**
  - (a) Do not release until the flag runs of Steps 1 and 3 pass.
  - (d) Use SKL-41 and SKL-42 in docs only after the uniqueness check of Step 1.

## Delta: Read deny rules and code-review follow-ups

This section adds Steps 7 to 19.
Steps 1 to 6 stay as written, except that the corpus sizes of Steps 1 and 4 become 10 allow and 19 deny for `consistency-check-only`, and 20 allow and 39 deny for `sa-mermaid-only`.
Step 6's doc text must also match Steps 7 to 10.

**Order:**

- Steps 7, 8, and 10 may run in parallel.
- Step 9 follows Step 7.
- Steps 11 to 15 share no file and may run in parallel; they pass only after Steps 7 to 10.
- Step 16 follows Step 7.
- Step 17 follows Step 11 and passes only after Step 16.
- Step 18 shares no file with Steps 7 to 17 and may run in parallel with them.
- Step 19 follows Step 14 and passes only after Step 18.
- Step 5 runs again after Steps 15, 17, and 19, and Step 6 follows it.

The spec-check caps, the command length cap, and the non-zero flag values are built, so Steps 11 and 14 only test them.

## Step 7: Deny a broad grep under a Read deny rule

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/hooks/lib/read-deny-rules.js` (new, the settings lookup)
  - `plugins/assist-plugin/hooks/lib/search-command.js` (modify)
- **Satisfies:** [FR-384], [FR-385], [NFR-052]
- **Scenarios:** `guards`, Read-only search form: Broad grep under a Read deny rule, Other forms under a Read deny rule, Deny entries that are no Read rule, Each settings file counts, Rule in the enclosing project of a submodule, Unreadable settings file
- **Code references:** `languages/javascript.md`
- **Notes:**
  - `guards` rule 8 defines the broad `grep`, the `lstat` test, the settings files, and the cases that count as a rule.
  - The options are `isRegularFile`, `readDenyRuleApplies`, and `managedDir`, beside `findGitRoot`.
  - A `grep` that is not broad, a `find`, the check form, and a mermaid form read no settings file.
  - Both guards keep calling the one predicate.

## Step 8: Deny reason names the limit under a Read deny rule

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/hooks/impl/consistency-check-only.js` (modify)
  - `plugins/assist-plugin/hooks/impl/sa-mermaid-only.js` (modify)
- **Satisfies:** [FR-385], [NFR-052]
- **Scenarios:** `guards`, Mermaid guard deny reason: Reason names the install command
- **Code references:** `languages/javascript.md`
- **Notes:**
  - The limit sentence follows the search sentence: under a Read deny rule `grep` takes only named regular files and no `-r`, and `find` lists them.
  - The current example, `grep -rn 'FR-385' specs | head -n 20`, is a command rule 8 denies.
  - Use a `find` example, such as `find specs -type f -name '*.md' | head -n 20`, so the predicate accepts it under a Read deny rule.
  - The install command stays last in the `sa-mermaid-only` reason.

## Step 9: Health-check stubs and new deny cases

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/hooks/impl/health-check.js` (modify)
  - `plugins/assist-plugin/rules/assist-plugin-rule.md` (modify, line 455)
- **Satisfies:** [FR-384], [FR-385], [NFR-035], [NFR-052]
- **Scenarios:**
  - `health`, Change Log 2026-12-30 (review-gate-consistency): Search cases in both corpora, Search case with a missing stub
  - `guards`, Read-only search form: Self-test under a user's Read deny rule
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Every search case of both guards carries `findGitRoot`, `isRegularFile`, and `readDenyRuleApplies` stubs.
  - Both wrappers pass the three stubs as options and throw for a search case that lacks one.
  - Add the three deny cases of the `health` table to each guard: folder under a Read deny rule, zero value, over-long command.
  - The sizes are then 10 and 19 for `consistency-check-only`, and 20 and 39 for `sa-mermaid-only`.
  - In `assist-plugin-rule.md`, add to line 455 the limit on a broad `grep` under a Read deny rule and the 8192-character command cap.

## Step 10: Search fallback corrections

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/skills/do/references/search-fallback.md` (modify)
- **Satisfies:** [FR-398]
- **Scenarios:** `gates`, Requirement 46: every `[FR-398]` scenario that reads the Root notes row or the doubled terms file
- **Code references:** none (Markdown skill text)
- **Notes:**
  - Add the `test -f` condition to the Root notes row of the table.
  - Change the Root notes output cell to "A count; an absent file counts as 0".
  - At line 31, name `terms-run-crlf.lst` as the doubled file of a search outside a step.

## Step 11: Guard predicate tests

- **Owner:** developer-tester
- **Files:**
  - `tests/hooks/read-only-search.test.js` (modify)
  - `tests/hooks/read-only-search-deny-rules.test.js` (new)
- **Satisfies:** [FR-384], [FR-385], [NFR-052]
- **Scenarios:**
  - `guards`, Read-only search form: Permitted searches, Denied searches, and the six scenarios of Step 7
  - `guards`, Judged command length: Command at the limit, Command over the limit
  - `guards`, Mermaid guard deny reason: Reason names the install command
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Cover zero values and the over-length command.
  - Cover the path case comparison: case counts, except for a drive-letter root.
  - Each deny case isolates one rule, so no second rule can cause the deny.
  - The example in each deny reason passes the predicate, also with a Read deny rule in force.
  - No case reads the real settings: stub `readDenyRuleApplies`, or point `CLAUDE_PROJECT_DIR`, `CLAUDE_CONFIG_DIR`, `HOME` (`USERPROFILE` on Windows), and `managedDir` at temporary folders.
  - Guard cases call `evaluate(input, options)` in process, because a child-process hook gets no options.

## Step 12: Corpus sizes in the two older health tests

- **Owner:** developer-tester
- **Files:**
  - `tests/hooks/health-check-1-12-0.test.js` (modify, lines 268-269)
  - `tests/hooks/health-check-pr-post-ask.test.js` (modify, lines 401-402)
- **Satisfies:** [NFR-035]
- **Scenarios:** `health`, Change Log 2026-12-30: Consistency-check guard self-test passes
- **Code references:** `languages/javascript.md`
- **Notes:** Assert exactly 10 and 19 for `consistency-check-only`, and 20 and 39 for `sa-mermaid-only`.

## Step 13: Health-check search-case tests

- **Owner:** developer-tester
- **Files:**
  - `tests/hooks/health-check-search-cases.test.js` (modify)
- **Satisfies:** [FR-385], [NFR-035]
- **Scenarios:**
  - `health`, Change Log 2026-12-30: Search cases in both corpora, Search case with a missing stub, Consistency-check guard self-test passes
  - `guards`, Read-only search form: Self-test under a user's Read deny rule
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Assert the three deny kinds in each deny corpus: folder under a Read deny rule, zero value, over-long command.
  - Cover a missing stub for each of the three stubs and both guards.
  - Lines 85-86 assert the exact sizes of Step 12.

## Step 14: Spec-check tests

- **Owner:** developer-tester
- **Files:**
  - `tests/scripts/check-spec-consistency-root.test.js` (modify)
  - `tests/scripts/check-spec-consistency.test.js` (modify)
- **Satisfies:** [FR-396], [NFR-053]
- **Scenarios:**
  - `spec-check`, reads the checked project's requirements sets: all scenarios, caps included
  - `spec-check`, marker-gated checks: Sets disagree on a status
  - `spec-check`, output and exit codes: Unreadable input
  - `spec-check`, hostile data: Id ranges over the limit
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Cover the precedence steps, broken JSON, and hostile set names in the skip line.
  - In a printed set name, each character outside `A-Za-z0-9_.-` prints as `?`, and the name is cut at 60 characters.
  - Cover the status comparison: first word, without case.
  - Cover the usage error lines and the file, set-count, and total-size caps.

## Step 15: Search fallback tests

- **Owner:** developer-tester
- **Files:**
  - `tests/skills/search-fallback.test.js` (new)
  - `tests/skills/contracts.test.js` (modify)
- **Satisfies:** [FR-398]
- **Scenarios:** `gates`, Requirement 46: Regression tests, Escaped bar in a known limitations cell, and every `[FR-398]` scenario on fixed text, exclusions, and short rows
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Cover the fixed-text search, the terms-file exclusion, and a Known limitations row with fewer cells than its header.
  - A short row prints `?` for the missing Anchor cell.
  - For Escaped bar in a known limitations cell, `a\|b` prints as `a?b`.
  - Cover the Root notes `test -f` condition and `terms-run-crlf.lst`.
  - Assert one pointer to `search-fallback.md` at each search.

## Step 16: A settings file over 1 MiB counts as a Read deny rule

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/hooks/lib/read-deny-rules.js` (modify)
- **Satisfies:** [FR-385], [NFR-052]
- **Scenarios:** `guards`, Read-only search form: Oversized settings file
- **Code references:** `languages/javascript.md`
- **Notes:**
  - This step follows Step 7.
  - `guards` rule 8: a settings file larger than 1,048,576 bytes, measured after links are followed, denies a broad `grep`, whatever it holds.
  - A file of exactly 1,048,576 bytes is read and judged by its content.
  - Test the size before the file is read.
  - Step 5 runs again after Steps 15, 17, and 19, and Step 6 follows it.

## Step 17: Oversized settings file tests

- **Owner:** developer-tester
- **Files:**
  - `tests/hooks/read-only-search-deny-rules.test.js` (modify)
- **Satisfies:** [FR-385], [NFR-052]
- **Scenarios:** `guards`, Read-only search form: Oversized settings file
- **Code references:** `languages/javascript.md`
- **Notes:**
  - This step follows Step 11 and passes only after Step 16.
  - Cover both boundary sizes with `{}` padded with trailing spaces: 1,048,577 bytes denies `grep -rn 'x' specs`, and 1,048,576 bytes does not.
  - Run both cases on both guards.

## Step 18: Linear spec-check parsing and marker value caps

- **Owner:** developer
- **Files:**
  - `plugins/assist-plugin/scripts/lib/requirements-markdown.js` (modify)
  - `plugins/assist-plugin/scripts/lib/spec-markdown.js` (modify)
- **Satisfies:** [FR-396], [NFR-053]
- **Scenarios:**
  - `spec-check`, hostile data: Declarations at and over their bounds
  - `spec-check`, marker-gated checks: Numeric limit off its registry, Enumeration out of step
- **Code references:** `languages/javascript.md`
- **Notes:**
  - Remove the superlinear paths of both parsers, so parse time grows linearly with hostile input.
  - A `spec-check:limit` value over 100 characters is `malformed-marker`.
  - A `spec-check:enum` value with more than 500 distinct members is `malformed-marker`.
  - At planning time `spec-markdown.js` already defines both caps (lines 16-18, 276, 317), so keep them and change only what differs.
  - A use marker of a name with no valid declaration reports `undeclared` only when the document holds another valid declaration of the same kind.

## Step 19: Marker cap and parse time tests

- **Owner:** developer-tester
- **Files:**
  - `tests/scripts/check-spec-consistency-root.test.js` (modify)
- **Satisfies:** [FR-396], [NFR-053]
- **Scenarios:**
  - `spec-check`, hostile data: Declarations at and over their bounds
  - `spec-check`, marker-gated checks: Numeric limit off its registry, Enumeration out of step
- **Code references:** `languages/javascript.md`
- **Notes:**
  - This step follows Step 14 and passes only after Step 18.
  - Cover a `spec-check:limit` value of 100 characters (accepted) and 101 (`malformed-marker`).
  - Cover a `spec-check:enum` of 500 distinct members (accepted) and 501 (`malformed-marker`).
  - Time a field label line with many `):**` and a carriage return.
  - Time a long section heading over many lines.
  - Time a table header with many columns over many rows.
  - Time repeated enum declarations with many use markers.
  - A use marker of a name with no valid declaration reports `undeclared` only when the document holds another valid declaration of the same kind.
