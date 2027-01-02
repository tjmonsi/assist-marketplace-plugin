# Changelog

All notable changes to assist-plugin-marketplace are documented in this file.

## [1.22.0] - 2027-01-02

### Added

- Per-run context store: `/do` records what a run learns under `.agent/context/<run>/` (`scripts/run-context.js record`) and pulls for each dispatch only the entries its step and recipient may get (`pull`), also after a compaction. The pasted entries are marked as untrusted data, and the folder is removed when the run ends (a paused or in-progress plan keeps it).
- `scripts/test-report.js`: a run command starts an allowlisted test command, saves its full log, and prints a short report in place of the output. A `part` command selects, cuts, and escapes the text of a saved report for one receiver; the pasted part holds at most 20,000 characters. Known secret patterns are masked, and a line with control bytes that matches one is masked whole.
- `gate-evidence` records a report script run as its inner test command, and takes coverage from the script's status line only.

### Changed

- `npx --yes <runner>` is no longer on the `gate-evidence` allowlist, because it can install a package. `npx --no` and `npx --no-install` are accepted.

### Security

- `.agent/context/**` is a protected path: no subagent may write it or run `run-context.js record`.
- The `fsa-write-bar` shell route now reads through redirections and brace groups that split a command, counts shortened long options, judges directory copies into protected folders, and denies a command it cannot finish reading within its work limits.

### Known limitations

- The shell route still misses some writes of the run folder and other protected paths, among them a command built from a variable or run by another program, a symlink, a piped script, and PowerShell write verbs (KL-48).
- No skill or agent holds a permission grant for the report script, so a run with no one to answer a permission prompt, whose rules do not already allow the command, gets no report, log, or coverage record (KL-54).

## [1.21.0] - 2027-01-01

### Added

- Documents and code state only what is current: a change rewrites old text in place, and history goes to records (`decisions/`, `revision-history/` files, `docs/task-plans/done/`, `docs/records/`). Two advisory scripts support it: `scripts/check-merge-loss.js` lists identifiers a merge may have lost, and `scripts/check-change-markers.js` lists leftover change markers.

### Changed

- A direct `/spec-from-requirements` `delta` or `create`, or a direct `gather-requirements` edit, on a document holding a Change Log stops and points to `/do`.
- `delta` rewrites the spec in place and appends no Change Log.
- `/do` moves finished task plans to `docs/task-plans/done/` in Cleanup.
- DocSignOff shows a diff of each rewritten document.
- The requirements consistency check accepts a removed id cited in a history file.
- `/do` warns before it writes the earlier-version copy or sign-off diff of a `student-record` or `PHI` document to a run file without the document's tag, names each such path, and asks the user to tag it. When `profile.json` exists but cannot be read or is malformed, it gives that warning for each document it is about to copy and says the tags could not be read; an absent `profile.json` gives no warning. The warning does not block. It also fires for exactly two other paths without the same tag, before text is written or moved there (the revision-history file that receives removed text, a plan moved to `docs/task-plans/done/`), names that path, and asks the user to tag it.
- "Approve documents" carries no Recommended mark while the loss check lists a missing item or has not run.
- `/do` changes citations in instruction files, code, and tests only through plan steps.

### Security

- `/do` accepts an earlier-version path recorded in a plan file only when the file is directly in `.agent/review/` and its name starts with `before-`; any other path is never read, written, or removed, and the user is told.
- A check that runs too long in a fail-closed class (`pr-verdict-guard`, `phi-outbound-guard`, `ferpa-disclosure-guard`, `consistency-check-only`, the `fsa-write-bar` shell route, and blocking `code-scan` and `goal-guard`) now denies after 3 s. Before, its timer could not fire while the check ran.
- The PHI, FERPA, and PR verdict guards read the string of a Bash `eval`, quoted or not. A leading `>`, `>>`, or `<` redirection and `builtin` no longer hide a command from them. The PHI and FERPA guards also scan a post cut by `2>&1` after its verb, and open a `--body-file` path with a redirection joined to it (`f.txt>log`).

### Known limitations

- The earlier-version copy and the sign-off diff of a `student-record` or `PHI` document are untagged until the user tags them, as are a history file and a finished plan's `docs/task-plans/done/` path that do not carry the document's tag, so reads of them are not logged. The PHI and FERPA path rules do not recognize an untagged copy used as `--body-file` (content patterns still apply). After Cancel or a failed step, the earlier version stays with no end date. Other untagged copies are not warned: the change-check snapshot, the last fix diff, the requirements JSON, and the history file written by a direct `/spec-from-requirements` or `gather-requirements` run (KL-47).
- The evaluation limit does not end a blocking native call, such as a read of a FIFO. `eval "$X"` and other commands built from variables are not read.
- Forms the PHI, FERPA, and PR verdict guards do not read include a redirection holding `&` or `|` before or among the words (`>&2 gh`, `gh 2>&1 pr ...`); a `--body-file` or `-F` file named after such a redirection (`gh pr comment 1 2>&1 --body-file f`), which is not opened; `&>/dev/null` before the body; a redirection between an option and its value (`--body >log "x"`); a redirection joined to a word (`gh>/dev/null`); `<> f`; `{fd}>f`; a redirection whose target holds a space, between `eval` or `-c` and its string; a `$"..."` string and the hex, octal, and unicode forms of `$'...'`; forms such as `bash -euo pipefail -c`, `bash -ce`, `bash -c --`, and `bash --rcfile f -c`; and `coproc` and `setsid`. The PR verdict guard reads no `bash -c` string at all. At the nesting cap, literal quotes or backslashes in an unquoted `eval` can hide the real PR number.
- The three guards do not cap the size of the command text they read.
- Any audit append cut off by the limit (a FERPA disclosure, or a record of a blocking `goal-guard` or `code-scan`) can leave `audit.lock` for up to 30 s. In that window disclosures are denied and other audit records are lost.

## [1.20.1] - 2026-12-31

### Added

- A read-only search for the four planning-chain editor agents (`requirements-gatherer`, `solutions-architect`, `task-planner`, `planner`): a fixed `grep` or `find` form, piped only into `head`, `sort`, or `wc`, on paths inside the project's git root. `consistency-check-only` and `sa-mermaid-only` allow it beside the consistency check (and `mmdc` for `solutions-architect`), and the health check self-tests it.
- A search fallback in `/do` (`skills/do/references/search-fallback.md`) for a session without the Grep or Glob tool. A search that fails is reported as not run, never as no match.

### Changed

- `scripts/check-spec-consistency.js` reads the requirements sets of the checked project, root-level files included, and no longer exits 2 only because the project is not this plugin. `/do` passes its project root with `--root`; without it the script uses the nearest git root above the document.
- The spec check exits 2 over 64 requirements files or 20 MiB (20,971,520 bytes) in total, and skips a set with a file over 5 MiB (5,242,880 bytes).
- A `spec-check` limit value is at most 100 characters and an enumeration at most 500 distinct members; over either, the check reports `malformed-marker`.

### Security

- When the Claude settings that apply to the project hold a Read deny rule, or a settings file cannot be checked (for example unreadable, or over 1 MiB, 1,048,576 bytes), the editor guards deny a broad `grep` (recursive, or on a path that is not a regular file).
- The editor guards deny a command over 8192 characters.
- The `planner` agent now has an "Untrusted input" section like the other editor agents.
- The parsers of `check-spec-consistency.js` and `check-requirements-consistency.js` no longer have quadratic paths on hostile files, and printed ids and tokens are cut to 60 characters.

### Known limitations

- A symlink inside the project that points outside it lets a search read outside the project (KL-24).
- A `grep` that names a Read-denied file directly is not denied (KL-25).
- A Read deny rule from a source the hook cannot read as a file, such as the command line or a managed policy not delivered as a file, is not seen (KL-26).
- A shell search of a path tagged `student-record` or `PHI` leaves no `data-access` record (SKL-41).
- In a project with no git root every editor search is denied, so an editor there has the Read tool only (SKL-42).
- `check-requirements-consistency.js` has no file-size cap; very large crafted range lists stay slow (time grows linearly).

## [1.20.0] - 2026-12-31

### Added

- `scripts/check-spec-consistency.js`, an advisory check for spec and design documents that `/do` runs at the planning gate. It checks cited requirement ids and, where the document holds their markers, status marks, closed questions, numeric limits, and enumerations. It never blocks and writes no file. From an installed plugin cache it finds no requirements set and exits 2 (not run).

### Changed

- The Planning Document Review gate needs at least one of its two approvals from an unanchored confirming review that sees no prior findings or diff. The code and OWASP for LLM gates are unchanged.
- At the planning gate, `document-reviewer` runs the whole-artifact design pass over the whole spec set, and re-reviews read every file of that set.
- The seven reviewer agents list unread checklists, rules, and files in `skipped`; an unread checklist or required rule returns the pass.
- Spec and design gate prompts carry a superseded-text rule.
- Each re-review round row records the loop-guard result, or `not run`, and in-scope sites an editor leaves unchanged carry into the next required-sites list.

## [1.19.0] - 2026-12-30

### Added

- `scripts/check-requirements-consistency.js`, an advisory requirements-consistency check that `/do` runs at planning review gates and that four planning-chain editor agents can run.
- `scripts/render-requirements.js`, the single writer of the requirements JSON projection; no agent edits that file by hand.
- A PreToolUse `Bash` hook, `consistency-check-only`, that limits those four editors to the one fixed check command and fails closed (NFR-052). `sa-mermaid-only` also allows that command.
- LSP for seven editor agents (`requirements-gatherer`, `solutions-architect`, `task-planner`, `planner`, `devops`, `worker`, `general-purpose`) and scoped `Bash` for `requirements-gatherer`, `task-planner`, and `planner`. `developer-tester` stays black-box, with no LSP and no `Bash`.
- Control register row CTL-384.

### Changed

- At the planning gate, `/do` runs the consistency check beside the document-budget check. It snapshots and hunk-checks every fix pass on documents and code, passes the first-read diff focus as a path, and keeps a disputed-point table.
- Checklist items DRQ-09 and DRQ-10 are MEDIUM, and the severity policy is version draft-6.
- The health check self-tests 21 hooks, including `consistency-check-only`.

## [1.18.2] - 2026-12-23

### Changed

- The severity policy is version draft-5: approvals of draft-4 no longer match; record an approval of draft-5 (through `/do`). The policy wording is corrected, and seven catalog values (SGS-01 to SGS-05, SGN-02, and SGP-01) are lowered from HIGH to MEDIUM.
- A review that uses a checklist runs the precheck at the Pre-Test Code Review, Security, Testing, Code Review, and Planning Document Review gates and in a PR review run. A catalog that is absent, malformed, or over the size cap, or a catalog read that fails, stops it before any reviewer runs.
- A released policy version is never edited in place; a change after a version first ships raises the version.
- A severity-policy approval record carries `Policy sha256:` and `Catalog sha256:` lines that `/do` computes with the approval-hash command and rechecks before it writes the record.
- The six reviewer checklists are live under FR-315, and the wording of DD-05, DD-08, AS-04, TI-06, CR-09, and DRQ-01 is corrected.

## [1.18.1] - 2026-12-23

### Changed

- `scripts/promote-rule.js` reads a severity-policy approval from `decisions/` records and the frozen `DECISIONS.md`, each text parsed on its own; `judge()` takes one text or a list. An unreadable record or an unlistable `decisions/` path exits 2 with the store unchanged.
- The health check's undecided-profile report reads opt-out headings from `decisions/` files and `DECISIONS.md`; an unreadable file counts as no record. `governanceReport` takes an injectable `readDir`.
- User-facing lines in the severity policy, reviewer checklists, rules, `/health` skill, promotion runbook, and `check-fsa-tables.js` and `reviewer-precision-report.js` output name a decision record (a `decisions/` file or a `DECISIONS.md` entry) instead of `DECISIONS.md` alone; the checklist-change report prints "a decision record (a decisions/ file)".
- A symlinked record or `decisions/` folder, a non-regular file, more than 10000 records, or more than 16 MiB in total stops `promote-rule.js` with exit 2. The health check counts such a record, or one over 1 MiB, as no record.
- `decision-records.md` documents the severity-policy approval record.

## [1.18.0] - 2026-12-22

### Added

- Four read-only Opus review agents: `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`. The agent count is 20.
- `/do` asks a lane question and dispatches the selected lane reviewers in parallel with `reviewer` and `code-reviewer`, then merges their findings across reviewers (`mergeFindings(reports, pairs)`).
- At most four reviewer dispatches run at once at the Code Review Gate, five in a PR review run, and three elsewhere (`dispatchLimit(running, ready, cap)`).
- The round cap now offers four choices: fix then one final review, up to 2 more rounds, waive, or abort. A round run after the cap is marked `after_cap` and starts no early stop. The FR-301 early stop keeps continue, waive, or abort.
- New checklists: `code-review-checklist.md` and the requirements, spec, task-plan, and signals document checklists, all DRAFT until the user records approval. The severity policy is version draft-4 with 54 new catalog entries.
- A PR review run follows fifteen states: a size check (6,000 changed lines, with a split recommendation), a scope step, the lane question, parallel reviewers, a merge, one drafting dispatch, one confirmation with a review hash, and the post with up to 20 inline comments.
- The confirmation record carries an optional `review_hash`.

### Changed

- The planning gate reviews with `reviewer` and `document-reviewer` together.
- The size-check and inline-comment `gh` and `bkt` forms are labeled unverified until run against a live host.
- `phi-outbound-guard` and `ferpa-disclosure-guard` now judge the inline-comment post form `/do` writes (`gh api` or `bkt api` with an explicit `--method POST` and an `--input` file), and fail closed (NFR-028) for an inline-comment API call to a pull request's comments path. Hand-written variants are not judged (known limitation `decisions/20261223-02-known-limitation-lane-reviewers-cwe-693.md`).
- The direct-run branch search in the `pr-review` skill carries a `--repo '<host>/<owner>/<repo>'` pin.

## [1.17.0] - 2026-12-17

### Added

- `/do` review gates are now feature-scoped, and known limitations are recorded before building in a "Known limitations" section of the requirements and the spec.
- The section is required for a feature on an OWASP for LLM trigger path or one that names a guard, filter, or hook.
- A known-limitation record is written at the user's answer.
- Each covered gate prompt carries the feature scope (step requirement IDs and acceptance-criterion references, or the plan's User Decisions and the step goal).
- Each covered gate prompt also carries a `<known-limitations>` wrapper and a `<finding-marks>` block of `/do`'s own marks about prior findings.
- Reviewers report only in-scope findings and a withheld count.
- An out-of-scope security finding is reported with its reasoning and put to the user once per pass as a fix-or-known-limitation question.
- The question round adds no iteration to the cap of 10.
- Each finding names a `class` and an `anchor` and lists every instance of its class, so a fix closes the whole class.
- `/do` dispatches `developer-tester` once with the fixed classes before the Testing Gate.
- `validateReport` rejects a report with no withheld count, a class in the wrong form, a missing anchor, or a missing out-of-scope security field.
- Each review pass writes one `Round:` row in the step's Review field.
- `scripts/eval-harness/gate-rounds.js` reports the rounds of each covered gate per step from a recorded plan file, with no target and no live run.

### Changed

- The Rule 4 design pass is required after the configured number of consecutive fix-induced re-reviews, and it is recorded in the step's Review field.
- The fix-induced streak restarts after each design pass.
- Every review pass after the first carries the prior findings with their ids, whatever the rework count.
- A reviewer's scope withholding, with the count reported, is not a removal under the critic-score rule.
- PR-review scoping (FR-341, FR-342) is deferred and is not part of this release.
- `validateReport` rejects a report that withdraws a prior security finding as outside feature scope (`security-withdrawn-outside-scope`), and a `scope: outside` status entry that lacks its out-of-scope fields.
- The DocSignOff table lists the Known limitations entries of the shown documents, and the Approve documents option keeps its Recommended mark only when no listed entry is new or changed since the last approval.
- The anchor rule names "ASCII letters A-Z, a-z" in the finding format, the Known limitations rules, the requirements template, and the review protocol.

## [1.16.2] - 2026-12-14

### Changed

- Nine Edit-holding agents (developer, worker, devops, solutions-architect, requirements-gatherer, general-purpose, planner, qa, researcher) and the `code` skill now change an existing file with a targeted Edit rather than a full-file Write, and keep result output minimal. A new file, `developer` `create` mode, and a rewrite the prompt names stay allowed. The rule is a behavior rule the reviewer checks, with no hook; `developer-tester` is exempt. Recorded in `decisions/20261214-02-edit-over-rewrite-and-terser-subagent-output.md`
- The "Minimal output" section of the Report Writing Standard now says minimal is not the same as short and asks for high-signal results with no echo of full files or large diffs. The compact standard carries it within its character cap and the sync propagates it to the synced blocks

## [1.16.1] - 2026-12-14

### Changed

- Default reasoning effort lowered for nine agents: developer, developer-tester, devops, qa, task-planner, worker, and researcher from high to medium; planner and solutions-architect from xhigh to high. No model tier changed, and the orchestrator, `reviewer`, `code-reviewer`, and the fix phase are unchanged. Recorded in `decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md`
- Cost prose in `skills/do/references/model-routing.md` corrected to the current per-million-token list prices (Opus-to-Sonnet input ratio roughly 2x), the planner-on-Sonnet rationale restated on the review/fix loop, and the Opus 5.5 / Sonnet 5.5 migration note rewritten as a record of the adoption
- The two illustrative `solutions-architect` plan rows and the `llm-security-checklist.md` xhigh count (now `do` and `reviewer`, two agents) corrected

## [1.16.0] - 2026-12-14

### Added

- Review findings artifact: each review gate writes its merged findings and reviewer reports to `.agent/review/findings-<step-id>-<gate>.md`, and fix and re-review prompts name the file so the findings survive a context compaction. Only `/do` writes and removes it, and it counts no approvals
- Advisory document-budget gate check: the planning gate runs `scripts/check-document-budget.js` on each spec, design reference, and task plan against `rules/document-budgets.json`. It never blocks, and only the token flag routes a document to a split
- Per-capability design reference: a capability with a substantial algorithm gets `specs/design-<capability>.md`, and the spec holds behavior and Scenarios and links to it
- Code-review-delta path: a code-review finding that changes an approved spec reruns only the touched capability (requirements when a SHALL changes, spec delta, task-plan delta), with one DocSignOff question per delta document
- Terminal-block validation: each dispatched agent checks its draft final message for a closed `fsa` block with all ten fields and a valid state before hand-back
- DECISIONS.md per-decision layout: new decisions are write-once `decisions/<YYYYMMDD-NN-slug>.md` files with a generated `decisions/index.md`, built by `scripts/migrate-decisions.js`; the legacy `DECISIONS.md` stays frozen
- Control register rows CTL-317, CTL-321, CTL-327, and CTL-328 (35 rows in total) for the findings artifact, the document-budget gate, the decisions layout, and the `decisions/**` write bar
- Health self-test cases for the `decisions/**` and `.agent/review/**` write bar in the `fsa-write-bar` corpus

### Changed

- `task-planner` gains the Edit tool, scoped by `fsa-write-bar` to `docs/task-plans/task-plan-*.md`, and `/do` snapshots a chain document before a fix pass and rejects a hunk that no reported finding covers
- Revision history moves out of a spec into `specs/revision-history/<spec>.md` and out of a requirements document into `docs/requirements/revision-history/<document>.md`; a new document holds no Revision history table
- Chain-document prose follows a one-item-per-line rule: one sentence or one table row per line for new and touched text
- `fsa-write-bar` denies every subagent a write under `.agent/review/**` and `decisions/**`, in the Write, Edit, MultiEdit, and NotebookEdit tools and in a subagent `Bash` command, with the same protection as `.agent/main-plan/**` and `DECISIONS.md`

## [1.15.0] - 2026-11-26

### Added

- Evaluation benchmark harness (Group A) for the developer, requirements-gatherer, and solutions-architect agents, graded release over release. Coding tasks are scored by a hidden suite's exit code (pass@1). Spec tasks are scored by a deterministic structural checklist plus an optional same-family LLM judge, kept as a separate score with both-orders bias mitigation. Reference solutions and hidden suites resolve from a configured private location and never enter this repo, and the scoreboard stores scores, identifiers, and versions only. The code lives in `scripts/eval-harness/`, with `evals/harness.config.json` and `evals/README.md`
- `release-check.js` reports the stored benchmark scoreboard by default and starts no suite. A `--benchmark` request runs the harness. The config numbers (OQ-14) ship unset, and the config loader errors until they are set
- Reviewer machinery (Group B) for `reviewer` and `code-reviewer`: three lane checklists (defect-depth, test-integrity, architecture-safety) in `rules/reviewer-checklists.md`, a finding-level iteration record across rounds, revision-tied approvals, and PR head-check and review read-back guards. `qa` applies the test-integrity lane in the Testing Gate. Reviewers stay read-only and the orchestrator writes every record
- Iteration guards and deterministic review rules as pure libraries under `hooks/lib`: report completeness and merge (`review-report.js`), gate and approval counting (`review-gate.js`), and label precision and checklist-change candidates (`review-labels.js`). New scripts `check-reviewer-checklists.js` and `reviewer-precision-report.js`. The provisional thresholds (escalation 2, retirement floor 0.5, minimum 10 labeled findings, addition count 3) are labeled provisional and can be overridden
- Severity catalog `rules/severity-catalog.yaml`, read by a dependency-free parser in `severity.js`. It maps each rule id to a fixed severity with a recorded basis, and an unmapped finding clamps to inline-comment

### Changed

- The requirements and spec now mark the severity catalog as implemented and active (Requirement 18, FR-306, FR-307), and the catalog-not-yet-implemented scenario is replaced by the shipped malformed-fallback behavior
- The PR-review head-check (FR-304, FR-305) is scoped to the GitHub `gh` path. Bitbucket is out of scope
- Eval harness `labeledSamplePath` validation errors now cite FR-286 instead of the shared FR-260 tag. No behavior change beyond the reason string
- Group A (Theme 5) and Group B (Theme 6) requirements and specs move from DRAFT to Approved across the BRD, URD, FR-NFR, and JSON files. OQ-14 and OQ-15 stay open operational items. No requirement statement changed. The FR-248/FR-249 traceability row now reads Approved, and the reviewer-machinery task plan catalog wording matches the shipped state

## [1.14.6] - 2026-11-23

### Changed

- The confirmation-store 1 MiB read cap now also covers the `markPendingUsed` read path, which was uncapped before. An over-cap store file is refused fail-closed, so `markPendingUsed` marks nothing and returns false (FR-249, NFR-028)
- The confirmation-store `store-read-failed` and `store-write-failed` diagnostics no longer record the OS error message, which could embed an absolute path. They carry the store file basename and the errno code only (NFR-016)

### Fixed

- Doc: fixed an en dash in the README savings bullet

## [1.14.5] - 2026-11-21

### Added

- Strict JSON parser at `hooks/lib/strict-json.js`: a dependency-free, single-pass scanner that rejects duplicate keys at any depth and caps nesting depth. Its error messages carry a fixed string and an integer position only, never input text
- Release-check runner at `plugins/assist-plugin/scripts/release-check.js`: one command that runs six release-gate sections (`sync-writing-standard --check`, `check-fsa-tables --check`, `check-control-register --check`, `scan-staged-secrets`, version agreement, and `.agent` hygiene). It exits 0 when clean, 1 on a finding, and 2 on an operational error
- Six-place version-agreement check in the release-check runner
- Four-source `.agent` hygiene negation check in the release-check runner. It reads the root `.gitignore`, nested `.gitignore` files, `.git/info/exclude`, and the global `core.excludesFile`; a finding from the global file is flagged as machine-dependent

### Changed

- The strict JSON parser is wired into the `profile.json` reader (a rejection fails closed to the malformed/strict state), the severity rule-mode parser, and the confirmation-store line parser. The health check now tells plain syntax errors apart from strict-parse failures (duplicate key or depth)
- The confirmation store caps a read at 1 MiB and fails closed above the cap

### Fixed

- Five pre-existing tracked files under `.agent/` are untracked (kept on disk), so `.agent` stays ignored

### Compatibility

- No agent or skill was added: 16 agents and 22 skills

## [1.14.4] - 2026-11-19

### Added

- `claude plugin eval` suites under `plugins/assist-plugin/evals/` for the `do`, `code`, and `debug` skills. Each suite holds trigger-rate indicators and task cases. The `debug` suite is limited where the sandbox backend for its on-load git commands is absent

### Changed

- The `do` skill's `SKILL.md` was split into reference files (Dispatch, Read-each-result, Change-check, Symlink guards, and Decision records) to bring it under 500 lines and lower token cost. Behavior is unchanged: the FSA states, outcomes, and all invariants stay as they were
- Reference files over 100 lines now carry a contents list
- Reference-to-reference links in the `do` references were flattened to one level
- The `model-routing.md` reference adds a note with proposed Opus 5.5 and Sonnet 5.5 effort defaults. The current effort values are unchanged and remain the source of truth

### Compatibility

- No hook or runtime behavior change
- The `do` contract tests were repointed to the moved reference text with their assertions unchanged, and the full suite stays green
- No agent or skill was added: 16 agents and 22 skills

## [1.14.3] - 2026-11-19

### Added

- Skills and rules now forbid polling a background task to wait for it. Instead of polling, an agent relies on the Claude Code background-completion notification and reads the task output file once, or uses the Monitor tool to react to output while other work continues
- The plugin manifest declares `engines["claude-code"]` as `>=2.1.323`, the minimum Claude Code version the plugin supports

### Compatibility

- No hook, test, or script was added. Hook behavior and test coverage are unchanged
- No agent or skill was added: 16 agents and 22 skills

## [1.14.2] - 2026-11-14

### Changed

- `goal-guard` (FR-219) blocking-match withhold now blanks MCP discriminator values (`type`, `mimeType`, `role`) and renames object key names for `mcp__*` tools on a hijack match too, symmetric with the fail-closed path shipped in 1.14.1
- Ordinary strings keep whole-string match replacement. `WebFetch` and `WebSearch` keep the verbatim carve-out so the validated output shape holds

### Compatibility

- The scanner is unchanged, so a key-name-only hijack stays a known limit deferred to the blocking-mode promotion. Blocking mode stays off by default
- No agent or skill was added: 16 agents and 22 skills

## [1.14.1] - 2026-11-14

### Changed

- `goal-guard` (FR-219) blocking-mode withhold clone is bounded: depth matches the alignment-check scan depth (6) and each level keeps at most 500 items, on both the blocking-match path and the fail-closed path
- The fail-closed withhold blanks every attacker-controllable text string in the result
- For `mcp__*` tools the withhold also blanks discriminator values (`type`, `mimeType`, `role`) and object key names. `WebFetch` and `WebSearch` keep them verbatim so the validated output shape holds

### Compatibility

- Advisory mode, the user-run promotion, and the audit and finding records are unchanged. Blocking mode stays off by default
- No agent or skill was added: 16 agents and 22 skills

## [1.14.0] - 2026-11-13

### Added

- Control register `rules/control-register.md`: 31 rows, each mapping a harness-governance control to an OWASP Agentic AI Top 10 item (or a reasoned "not applicable"), a NIST AI RMF function, an owner role, a review cadence with an escalation path, and a status (FR-235, FR-236)
  - The ASI mapping is directional (NFR-033); HIPAA FR-232 is verified against 45 CFR 164.312(b) as one safeguard only, FERPA FR-230 is general support with no disclosure-recordation citation, and FERPA FR-246 stays "to verify"
- `scripts/check-control-register.js [--check] [--root DIR]` validates the register: an ASI id or a reasoned "not applicable", a NIST function, an owner, and a cadence per row, plus the per-regulation checks. Exit 0 clean, 1 on a problem under `--check`, 2 on an operational error
- `docs/PROMOTION_RUNBOOK.md`: the user-run procedure for switching an advisory rule to blocking (accrue findings, label them, check the baseline, run `promote-rule.js`, verify), with notes for `code-scan` (FR-220) and `goal-guard` (FR-219). The runbook promotes nothing

### Changed

- `goal-guard` (FR-219) reads the rule-mode store `.agent/governance/rule-modes.json`. Advisory stays the default and fails open. In blocking mode, after a user-run promotion, it withholds a matching result through the PostToolUse `updatedToolOutput` path and fails closed (NFR-028) for a result it cannot finish checking
- `goal-guard` records each advisory would-deny match as a finding with rule_id `goal-guard` in `.agent/governance/review-findings.jsonl`, so `baseline-report.js` and `promote-rule.js` find its FR-238 baseline
- `code-scan` (FR-220) fails closed on a code-file write while at least one code rule is blocking (NFR-028); with no rule blocking it still fails open
- FR-219 joins the NFR-028 fail-closed set in blocking mode only (`docs/requirements/FR-NFR-harness-governance.md`); the requirements document Status reads Approved
- LLM security checklist gap 4 is closed (evidence-backed gates, protected approval paths, and the hash-chained audit log from Tranche 2) and the checklist links the control register

### Compatibility

- No rule is promoted and no blocking is enabled by default: an absent or malformed rule-mode store means advisory for every rule
- Per-write hook cost shows no regression in the Tranche 5 measurement (a clean code-file write took about 44 to 49 ms; estimate from one measurement run)
- No agent or skill was added: 16 agents and 22 skills

## [1.13.1] - 2026-10-23

### Changed

- `/voice-script` writes no U+2014, U+2015, or curly quote anywhere in a saved script
  - Pause marks follow a per-model pause-mark table in the skill: a spaced hyphen for ElevenLabs v2, a double hyphen for Gemini 3.8, the listed marks or tags for other catalogued models, and commas and periods for ordinary-punctuation and uncatalogued models
  - Draft and header em dashes are swapped and counted in a fixed header note
  - Curly quotes are straightened, with a note
  - Kept draft tells are flagged by family and line
  - A typed voice id, clip path, or model id with a banned character is refused
  - When `prose-gate` denies header text, the skill makes one same-path retry, else it prints the script in chat
- `prose-gate` and `prose-advisor` no longer skip `docs/tts/`: voice scripts are judged like other prose, with fenced blocks exempt (FR-181 retired). The prose hooks no longer read `CLAUDE_PROJECT_DIR` or walk for `.git`.
- The `/health` self-test corpus is now `prose-gate` 24 allow and 38 deny, `prose-advisor` 10 clean and 12 flagged.

### Documentation

- `CLAUDE.md`, `Claude.md`, `README.md`, `SPECIFICATION.md`, and the `/health` overview describe the new behavior
- Requirements v1.5 (FR-211 to FR-213, UR-058), spec deltas, the task plan, and `DECISIONS.md` entries dated 2026-10-23

### Compatibility

- A `docs/tts/` file written before 1.13.1 with an em dash in its header is now denied on edit
- The AtticAI claude kit's `banned-phrase-gate` no longer conflicts with saved voice scripts

### Tests

- 1586 tests: 1584 pass, 0 fail, 2 skipped (zsh not installed)
- Not yet verified: live `/voice-script` runs per pause-mark row with a whole-file character count, draft fixtures, and a header deny with retry; zsh runs of the two cleanup tests; a Node 6 parse; Mermaid PNG and SVG rendering (needs `npx puppeteer browsers install chrome-headless-shell`)

### Follow-ups

- Spec fold for PH:800 (`prose-diff` also reads the allowlist and `os.tmpdir`)
- Task-plan line 252 numeric-range wording (the skill follows the spec: the model's pause mark)

## [1.13.0] - 2026-10-23

### Added

- **`pr-post-ask` hook** (PreToolUse on `Bash` and `PowerShell`): asks before `gh pr review`, `gh pr merge`, `gh pr comment`, and `gh pr close`; before `bkt pr approve`, `comment`, `decline`, `close`, and `merge`; and before a `bkt api` call that may write
  - It runs in every session and for every agent, and it asks and never denies
  - It is best-effort string matching and fails open; Claude Code's permission prompts and each skill's own confirmation stay the main control
  - The known gaps are listed in the `/health` overview and in `README.md`
  - A 27-case self-test runs in `/health`; a false ask disables the hook like a false deny, and a missed ask is reported as weak protection
  - Hook counts are now 11 scripts registered as 16 commands
- **Bitbucket support in the `/do` PR review flow** (Cloud and Data Center)
  - Host classification from `origin`, and a host pin: the flow refuses when `BKT_TOKEN`, `BKT_HOST`, or `BKT_CONFIG_DIR` is set, and the chosen `bkt` context must match the `origin` host
  - On Cloud, a link check before the fetch: the PR link from `bkt pr view` must match the `origin` workspace and repository (compared without case), or the step fails with `policy-rejection`
  - Fetch through `bkt` to files, so `/do` does not read the diff text
  - Each post (approve, comment, the Cloud request-changes call) runs as its own command with its own prompt; a rejected prompt records the post as declined and runs no second command
  - The flow removes the PR files by exact name after a post or a "do not post" answer, and Cleanup sweeps leftovers; no glob pattern is used

### Changed

- `/pr-review` uses the `bkt` v0.34.0 command forms: a numeric PR id with `--workspace` (Cloud) or `--project` (Data Center) and `--repo`, and `--text` only for comment text
- `/pr-review` run directly treats the fetched PR text as untrusted data and caps it at 204,800 bytes, read in pages
- `/pr-review` applies a public-posting rule to drafted text: the posted text holds only findings on the diff
- `/pr-review` writes its scratch files to a per-run `mktemp` folder, with no fixed `/tmp` path, and removes the files by name and the folder with `rmdir` after checking that the folder path starts with the `mktemp` template prefix
- On Bitbucket, a body-hash check runs as its own command before `bkt pr approve`, so a changed body file stops the post before the approval
- `/do` checks every `.agent` write for a symlink. A symlink at the plan file, or at the snapshot folder when the session has no scratchpad, ends the run in `Error(policy-rejection)`. A symlink at the PR-file guard fails only that PR review step. At PR-file cleanup (after a post and at the Cleanup sweep) a symlink removes nothing and changes no terminal.
- The guard runtime prints an `ask` decision; a `deny` from any guard wins over an `ask`
- The `/health` check treats a false `ask` on a known-safe case like a false `deny`
- `rules/llm-security-checklist.md`: row 2 and the LLM05 wording match the new posting rules and the `--text` form

### Fixed

- `/bump --path` validates its value before any change: the path is normalized, validated against rules R1 to R8, and only then used to name the commit and tag. The rules reject a segment that starts with `.` or holds `..`, which gives an invalid git tag name. The git root is never pasted into a command.

### Security

- The posting and path changes above add a prompt before each PR post, validate `/bump --path` before any file, commit, or tag changes, and guard `.agent` writes against symlinks
- Gate results recorded 2026-10-22 for the build lanes: `✓ OWASP Clear` and `✓ LLM Security Clear`
- `pr-post-ask` is best-effort like `doc-cli-guard`; the hook header, the hook spec, `README.md`, and `/health` list its known gaps

### Not yet verified

- Manual matrix rows 1 to 13: they need an interactive session, a Bitbucket account, or a real `bkt` binary
- Rows 14 to 18: the command-level stub checks passed; the skill-driven part has not run
- The `zsh` run of both cleanup commands: `zsh` is not installed, and the bash runs pass
- The exact Claude Code rejection text (row 2) and the Bitbucket Cloud link case (row 3)
- Hook `ask` behavior in `bypassPermissions` and plan mode, and whether an installed mod can approve (row 10)
- The Node 6 parse of the new hook
- Mermaid PNG rendering of the changed diagrams (`npx puppeteer browsers install chrome-headless-shell`)

### Known follow-ups

- `skills/pr-review/SKILL.md:118`: the summary row omits the body-hash check
- `skills/do/references/pr-review-flow.md:291`: the table title says two-command
- `doc-cli-guard` and `pr-post-ask` remain best-effort, each with its listed gaps

## [1.12.0] - 2026-10-17

### Added

- **`/do` PR review flow** (GitHub only): "review PR N" runs one `reviewer` step on a diff that `/do` fetches without reading it, then shows the draft and asks before posting
  - The fetch redirects `gh pr diff` and `gh pr view` to files, and every `gh` call pins `--repo 'github.com/<owner>/<repo>'` taken from `origin`
  - A symlink guard refuses a linked `.agent` or `.agent/pr-review` folder before any write
  - Tamper hashes cover the scratch diff and the body file; a changed file fails the step with `policy-rejection` and nothing is posted
  - The review draft is capped at 16,000 bytes
  - The confirmation names the repository, the PR, the verdict, and the command behind each option
  - A `bitbucket.org` remote or any other host fails with `precondition-failed` and a pointer to `/pr-review`
- OWASP for LLM named gate: `/do` runs it on any step whose artifacts change the LLM surface (`agents/`, `skills/` with `metadata.json`, `rules/`, `hooks/`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, and `.claude/settings*.json`); the path set is under "LLM Security Review Gate" in `rules/assist-plugin-rule.md`
- `doc-cli-guard` judges PowerShell commands and each part of a chained command, reads Windows program names and package-runner launch forms, and skips `sudo`, `exec`, `eval`, and shell keywords to find the program. It is best-effort string matching, and Claude Code's permission prompts stay the main control. Known gaps remain; rule 9 of `specs/spec-hooks-bash-guards.md` lists them, and the header of `hooks/impl/doc-cli-guard.js` gives examples
- `injection-filter` covers PowerShell downloads and skips `sudo`, `exec`, and `eval` to find the program. It does not catch a PowerShell download inside a `{ }` script block; the header of `hooks/impl/injection-filter.js` states this gap
- `sa-mermaid-only` accepts absolute paths under the git root
- `writing-context` self-test in `/health`. A failed self-test is reported and never disables the hook. When `rules/writing-standard-compact.md` is missing, the session-start notice reports the failed writing-context self-test.
- A guard whose self-test only misses known-prohibited cases gets "; protection is weak" and keeps its state
- Shared lexer `hooks/lib/shell-lex.js` for `commit-attribution-guard` and `doc-cli-guard`
- `/bump` refuses only when a tag of the current version is at HEAD. It names the commit and tag for `--path` (`chore: bump services/auth to X.Y.Z`, tag `services-auth-vX.Y.Z`) and makes no tag under `--no-commit`. A pointer `CHANGELOG.md` is followed one hop to the `CHANGELOG.md` it names inside the git root. When the changelog target is unclear, `/bump` asks whether to write in place, name another `CHANGELOG.md` (checked the same way), or skip, and continues the same run. `--no-changelog` is in the argument hint
- `ask` row in `skills/do/references/model-routing.md`

### Changed

- `/commit` runs on `model: haiku`
- `code-reviewer` and `researcher` run at `effort: high` (was `xhigh`); `model-routing.md`, the agent files, and the security checklist match
- `/review-md` checks all three categories (consistency, conciseness, accuracy)
- `/pr-review` on Bitbucket: a `returned` verdict posts a comment and does not decline the PR
- Every `metadata.json` mirrors its `SKILL.md` frontmatter
- `gather-requirements` leaves `[Author]` as a placeholder
- Spec-first specs are written under `specs/` at the git root, also when the session starts in a subdirectory
- The `/health` catalog rows mention the writing-context self-test
- `/do` Cleanup prints its own report after Display and chooses the terminal state
- An `Error` before the Branch state writes no plan file
- A snapshot-file mismatch or lost hashes fails the one step that ran (`policy-rejection`); with several steps running, `/do` holds the build steps and adds an "unexpected change" row
- The three untrusted-input rules number citations as answer N and block M: 1-based, per run, one per answered question

### Fixed

- `rules/llm-security-checklist.md` no longer says every skill grants unrestricted `Bash`: `health`, `pentest`, `code`, `run-test`, `branch`, `clarify`, `voice-script`, and `integrated-test` use scoped grants; `bump`, `commit`, `debug`, `do`, `map-project`, and `pr-review` keep bare `Bash` as accepted NFR-013 exceptions; the rest grant no `Bash`

### Security

- The PR review flow treats the PR body, comments, and diff as untrusted data: `/do` does not read the diff text, the reviewer gets it by file path, and the posted body is the draft written verbatim to a file, never text built into a shell string
- `doc-cli-guard` now judges PowerShell commands and each part of a chained command, and reads Windows program names, package runners, and `sudo`, `exec`, and `eval`, which the 1.11.1 check missed. `injection-filter` (which already split chained Bash commands in 1.11.1) now also reads PowerShell downloads and `sudo`, `exec`, and `eval`. Both are best-effort string matching with known gaps, and permission prompts stay the main control. Each hook lists its own gaps: `doc-cli-guard` in rule 9 of `specs/spec-hooks-bash-guards.md`; `injection-filter` in rule 7 of `specs/spec-hooks-injection-filter.md` and the header of `hooks/impl/injection-filter.js`

### Not yet verified

- The 22-row manual `/do` checklist ran no row. All 22 rows are `not-run`: (1) FR-195 post a GitHub PR review; (2) FR-195 body edited before the post; (3) FR-195 `upstream` remote; (4) FR-195 no `origin`, Enterprise `origin`, no PR number; (5) FR-195 Bitbucket `origin`; (6) FR-199 OWASP for LLM Gate path set; (7) FR-062, FR-063, FR-064 Cleanup report order; (8) FR-012 clarify limit ends in `Error`; (9) FR-032 overwritten snapshot file; (10) FR-190, FR-093 spec step from a subdirectory; (11) FR-094, FR-099 PowerShell guard and `iwr` filter; (12) FR-137, FR-138, FR-139, FR-200 `/bump` scratch repos; (13) FR-118, FR-091 missing `writing-standard-compact.md`; (14) FR-195 `origin` URL with `$(id)`; (15) FR-195 token-bearing `origin` URL; (16) FR-195 PR URL for another repository; (17) FR-195 scratch diff edited during the review; (18) FR-195 instruction-like text in a draft; (19) FR-195 symlinked `.agent/pr-review`; (20) FR-195 `GH_HOST` set; (21) FR-195 body written with one Write call; (22) FR-195 body hash lost before the post. The reason is the same for each: a subagent cannot drive `/do` in scratch repositories or reach a PR host.
- The PowerShell tool result shape is unverified, so the `injection-filter` handling of PowerShell results has not been checked on a host with the PowerShell tool

### Known follow-ups

- Follow-up: `bkt` command forms for `/pr-review`, and Bitbucket support in the `/do` PR review flow

## [1.11.1] - 2026-10-16

### Changes

- Requirements go to `docs/requirements/` (`gather-requirements`: BRD, URD, FR-NFR, and the optional JSON) and task plans go to `docs/task-plans/` (`task-plan`), both under the git root of the session's working directory; specs stay in `specs/`
  - SpecGate searches the new folders and the old root patterns (`./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./requirements-*.json`, `./task-plan-*.md`)
  - In an older project that keeps these files at the repo root, `/do` appends a plain note to `DECISIONS.md` after plan approval and leaves the files in place; a rework of a root-level task plan is written as a new file in `docs/task-plans/`
  - The change check takes its snapshots and steering-file hashes against the session's git root
- `prose-gate` and `prose-advisor` skip `docs/tts/` under the project root (`CLAUDE_PROJECT_DIR`, else the git root, else the hook's working directory) and under the session's working directory when that directory is inside the project; `/voice-script` still saves under the session directory
- `check-fsa-tables.js` makes three new comparisons: `verdictByStep` against the Decide and Verify rows of the `intake-reviewer` `## States` table; the protected paths and the auto-loaded names against the new `## Write guard lists` section in `rules/assist-plugin-rule.md`; and the task-plan glob against that section and the Write scope table in `agents/task-planner.md`
- The plugin `CHANGELOG.md` is a pointer to this file and holds no release entries
- Counts: 16 agents, 22 skills

### Security

- `requirements-gatherer`, `gather-requirements`, and `spec-from-requirements` are told to treat the files they read as untrusted data and to report instruction-like text only as a file:line citation (a prompt rule, not a hook)
- `fsa-write-bar` limits `task-planner` to `docs/task-plans/task-plan-*.md` under the session's git root; with no usable working directory in the hook input, only a plain relative `docs/task-plans/task-plan-*.md` passes
- `gather-requirements` pre-approves edits only to `docs/requirements/`, so an in-place update of a root-level requirements file asks the user first
- `task-plan` pre-approves edits only to `./docs/task-plans/task-plan-*.md` (was `./task-plan-*.md`), so a write at the root or from a session started in a subdirectory now prompts

## [1.11.0] - 2026-10-14

### New Features

- **Spec-first `/do`**: a request that writes code, config, pipelines, infrastructure, or tests now gets requirements, a spec, and a task plan, approved by the user, before any build step runs
  - SpecGate classifies the request as `build` or not; docs-only edits, reviews, questions, and commits are exempt
  - For a build, a read-only `intake-reviewer` `conflict-check` compares the request with existing requirements, specs, task plans, and `DECISIONS.md`; an empty project skips the check
  - Build Clarify runs up to 5 rounds (2 for other requests), each question with /do's recommended answer and the assumption /do would otherwise make, except a question about instruction-like text in a document, which has no recommended option; a point still open after round 5 ends the run in `Error(plan-invalid)`
  - A requirements, spec, and task-plan chain (`requirements-gatherer`, `solutions-architect`, `task-planner`) runs ahead of every `Build: yes` step, and the plan file gets a Spec-First section
  - DocSignOff asks the user to approve the documents (Approve documents, Edit documents up to 3 times, or Cancel) before any `Build: yes` step starts
  - PlanApproval offers "Skip spec-first", recorded in `DECISIONS.md`
- **New agent `task-planner`** (Read, Write, Grep, Glob; preloads `task-plan`): writes only a root-level `task-plan-*.md`, treats the spec and every document it reads as untrusted data, and reports as `task-planner/1` with verdict `steps=N`. The plugin now has 16 agents. The `developer` agent no longer runs `task-plan`
- **`intake-reviewer` `conflict-check` mode**: reports missing documents, request versus documents, contradictions between documents, and gaps, each with a question, a recommended answer, and the assumption that applies otherwise; verdict `clear` or `needs-clarification`

### Changes

- `/do` runs, in a git repo, a change check (`git status` plus content hashes of `.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, and `DECISIONS.md`) around each chain step, validates each chain artifact against the step's writes, and stores a hash of each approved document that it rechecks before every build send
- `/do` wraps document paths as untrusted data in chain, build, gate, and fix prompts, and dispatches registry agents as `assist-plugin:<name>`
- `task-plan` pre-approves edits only to `./task-plan-*.md` and no longer lists `Write`; a fix pass overwrites the task-plan file named in the prompt
- The `review-protocol` reference lists the reviewer and code-reviewer tools correctly (Read, Grep, Glob, LSP; no write, no shell) and routes a fix only for findings on the gated step's writes
- `mmdc` examples in `solutions-architect` and `diagram-generation.md` read a `.mmd` file and write a `.svg`, `.png`, or `.pdf` file under `specs/`
- Counts: 16 agents, 22 skills

### Security

- `fsa-write-bar` limits `task-planner` to a root-level `task-plan-*.md` inside the project
- `fsa-write-bar` bars `requirements-gatherer` and `solutions-architect` from dot paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md`; `developer-tester` is now also barred from `CLAUDE.local.md`
- `fsa-write-bar` denies every subagent (any plugin, when `agent_id` is present) writes to `.agent/main-plan/**` and `DECISIONS.md`, matched without regard to case, trailing dots or spaces, or a `:stream` suffix, and denies subagents a path over 4096 characters or with a NUL character (Write, Edit, MultiEdit, and NotebookEdit calls only; Bash writes are not covered; the hook fails open)
- `sa-mermaid-only` accepts `mmdc` only with a `.mmd` input and a `.svg`, `.png`, or `.pdf` output under `specs/` or `<dir>/specs/`
- Fast-Track never applies to a change in `agents/`, `skills/`, `rules/`, `hooks/`, `CLAUDE.md`, or `.claude/settings*.json`

## [1.10.2] - 2026-10-13

### Bug Fixes

- The `developer-tester` terminal block in `agents/developer-tester.md` is labelled as an example of a `Done` run, so an agent fills in its own state, trace, paths, and counts
- `check-fsa-tables.js` lists the files it checks for example blocks in its own `EXAMPLE_FILES` constant

## [1.10.1] - 2026-10-13

### Bug Fixes

- `developer-tester` reports keep their terminal block after context compaction
  - `agents/developer-tester.md` now holds the literal ten-field ```` ```fsa ```` block; it used to link to the create-test template, which compaction could drop with the dispatch prompt
  - `/do` resume messages after `NeedsInput` now carry the dispatch prompt text, as retries already did
  - `check-fsa-tables.js` now checks the example block in `agents/developer-tester.md`

## [1.10.0] - 2026-10-12

### New Features

- **New user-invocable `voice-script` skill**: `/voice-script [topic | draft-file]` writes a paste-ready text-to-speech script for a chosen TTS model
  - Asks for the model, voice, length, delivery, and a topic or draft, then saves `docs/tts/voice-<slug>-YYYYMMDD-HHmm.md` with that model's own paralinguistic tags
  - Catalog of Chatterbox-Turbo, 32 OpenRouter speech models, and OpenAI gpt-audio and gpt-audio-mini, with a live OpenRouter check
- **New user-invocable `clarify` skill**: `/clarify [what is unclear]` turns unclear points in the current discussion into explanations and settled answers
  - Explains Claude's own unclear output with evidence, then asks the user about points only the user can settle through `AskUserQuestion`
  - Appends each clarification to `.agent/clarify/clarify-YYYYMMDD.md`, a daily append-only log; never writes `/do` plan files or `DECISIONS.md`
  - The plugin now has 22 skills (18 user-invocable)
- **`commit-attribution-guard` hook**: PreToolUse on `Bash` and `PowerShell` denies a `git commit`, `git merge`, `gh pr create`, or `gh pr edit` command whose commit message or PR body holds AI attribution
  - Denies a Co-Authored-By trailer that names an AI tool or vendor (human co-authors pass), a "Generated with/by" footer, an Assisted-by or Generated-by trailer naming an AI tool, and a `*-Session:` trailer or bare session link at an AI host
  - Reads `-m`, `--message`, `-F`, `--file`, `--trailer`, `--body`, `-b`, `--body-file`, chained commands, heredocs, and PowerShell; does not cover `git tag` or a message built from a variable or stdin
  - Lists up to 5 lines to remove, never rewrites the command, and fails open
- **Health check reports Claude Code's attribution setting**: `/assist-plugin:health` runs the new guard's self-test and reports, read-only, when `attribution.commit` or `attribution.pr` is unset or not `""` in the user, project, or local settings file; the README shows the snippet `{"attribution": {"commit": "", "pr": ""}}`

### Changes

- `prose-gate` and `prose-advisor` skip files under `docs/tts/` in the hook's working directory (not the git root), so voice scripts may use em dashes as pause marks
- The `health` skill now lists `docs/tts/` among the paths the prose hooks skip
- The `commit` and `bump` skills and `rules/assist-plugin-rule.md` state the no-AI-attribution rule: no Co-Authored-By trailer or other attribution line for an AI tool in a commit message or PR body; human co-authors are fine
- The `gather-requirements`, `technical-writing`, and `spec-from-requirements` skills pre-approve writes only to their documented output paths through scoped `Edit(...)` rules in `allowed-tools`, replacing plain `Write` and `Edit`; a write to any other path now asks the user first
  - `gather-requirements`: `./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./requirements-*.json`
  - `spec-from-requirements`: `./specs/spec-*.md`, `./specs/spec-*.json`, `./specs/openapi/*.json`, `./specs/openapi/*.yaml`, `./*/specs/spec-*.md`, `./*/specs/spec-*.json`
  - `technical-writing`: `./README.md` only

## [1.9.0] - 2026-10-12

### New Features

- **/do as a deterministic Communicator state machine**: Ingest, Decompose (structured steps with effect, writes, reads), Clarify, DependencyAnalysis (no shared writes in a wave), AgentSelection, Branch, PlanApproval, Preflight, Dispatch, Display, Cleanup; terminals Complete, Partial, Paused, Cancelled, Error
  - Approval is skipped only for a single ask or explore step; unmatched work goes to Clarify; a failed step skips only its dependents; stop and resume go back through approval
  - Every dispatch carries a 10-field fsa terminal block; relayed questions are verbatim and never widen an approved step; out-of-scope items become new requests
  - Read-only intake review of user-provided spec files before approval; architectural decisions append to `DECISIONS.md` after approval
- **FSA state tables and terminal blocks** for developer-tester, reviewer, code-reviewer, developer, task-plan, and create-test; qa reports an approved or returned Testing Gate verdict
- **New agent `intake-reviewer`** (Read, Grep, Glob only) that reviews user files as untrusted data
- **FSA hooks**: `fsa-write-bar` (developer-tester writes only test paths, never dot folders, `CLAUDE.md`, or `AGENTS.md`; developer never writes test paths) and `fsa-log` (records parsed terminal blocks without message text and warns on illegal traces); `scripts/check-fsa-tables.js` keeps hook tables in sync with the markdown

### Changes

- One coverage bar of >=70% everywhere
- debug and technical-writing tasks route to developer through a named-skill intake; general-purpose is no longer a fallback
- pentest active tests under /do run only commands listed in the approved plan
- Counts: 15 agents, 20 skills

## [1.8.0] - 2026-10-12

### New Features

- **Injection filter hook** (`hooks/injection-filter.js`): a deterministic, fail-open filter for prompt-injection text in untrusted content
  - PostToolUse on `WebFetch`, `WebSearch`, `mcp__*` tools, `Agent` results, and Bash `firecrawl`/`curl`/`wget`/`ctx7`: matching sentences are replaced with a visible marker, invisible Unicode is stripped, and the result is returned in its original shape with a factual note listing rule ids
  - PreToolUse on `Agent`: a matching subagent prompt is rewritten and returned with an `ask` decision; UserPromptSubmit only warns (the typed prompt is never changed or blocked)
  - Eight rule families (instruction override, role reassignment, system-prompt or secret exfiltration, fake chat delimiters, hidden-instruction carriers, tool hijack, data-exfiltration links, concealment); plugin files and sources in `injection-allowlist.json` are skipped
  - `lib/health.js` gains `transform()` (fail-open runtime for filter hooks); the health check self-tests the filter with a known-injection and known-benign corpus and disables it if a benign sample is altered or an injection sample is missed
- **Writing standard and de-slop layer**: one source of truth for how the plugin writes, with hooks, a skill, and a style that apply it
  - `rules/writing-standard.md` holds every rule with its reason and examples; `rules/writing-standard-compact.md` holds the always-on bullets; `scripts/sync-writing-standard.js` rewrites every `## Report Writing Standard` block in `agents/` and `skills/` from the compact file (`--check` exits 1 on drift)
  - `prose-gate` (PreToolUse on `Write`, `Edit`, `MultiEdit`, `NotebookEdit`) denies a prose write only when the text it adds holds a block-tier tell: em dash, chatbot residue, curly quote, or summary-label phrase. Text already in the file is not judged
    - The prose hooks skip files under the system temp directory and any path listed in `prose-gate-allowlist.json` in the plugin data directory (the entry `"*"` disables the gate for all paths). The deny reason names the standard by absolute path and says how to keep verbatim text
  - `prose-advisor` (PostToolUse on the same tools) adds a short advisory note for hedges, intensifiers, AI vocabulary, throat-clearing, binary contrast, en dashes, and prose arrows. It never blocks
  - `writing-context` (SessionStart and SubagentStart) injects the compact standard (about 1,195 characters, about 300 tokens) into the session and into each subagent
  - `hooks/lib/prose-rules.js` is the tell catalog and `hooks/lib/prose-diff.js` finds the added text; all three hooks fail open, only `prose-gate` and `prose-advisor` are self-tested by the health check, and the per-write hooks add about 80 to 110 ms per write
  - Opt-in `assist-plugin:terse` output style (`output-styles/terse.md`): answer first, no preamble, recap, or sign-off. Subagents do not use it
  - New user-invocable `deslop` skill: `/deslop [edit | detect] <file-or-text>` removes AI writing tells from prose; `edit` returns cleaned text and `detect` lists findings. The plugin now has 20 skills (16 user-invocable)
  - New `code` reference `code-slop.md` and a stricter TypeScript rule: `unknown` only at trust boundaries, narrowed immediately; concrete types inside the codebase
  - Review output rules in `do/references/review-protocol.md`, `agents/reviewer.md`, `agents/code-reviewer.md`, and `skills/pr-review`: terse, three-part findings
  - De-slop pass over the plugin's agents, skills, rules, docs, and READMEs: em dashes, curly quotes, prose arrows, and filler words removed

## [1.7.0] - 2026-10-12

### License

- Relicense the marketplace and assist-plugin from MIT to the GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`): both LICENSE files carry the verbatim AGPL v3 text, manifests use the SPDX identifier, hook sources carry SPDX headers, and NOTICE keeps the original MIT notice for derived components. Releases up to and including v1.6.1 remain available under MIT.

## [1.6.1] - 2026-10-12

### Bug Fixes

- Ship `plugins/assist-plugin/hooks/lib/` (`launch.js`, `health.js`). The root `.gitignore` rule `lib/` excluded them from v1.6.0, so installed guards failed open with a launch-error warning on every Bash call; the rule is now anchored to the repo root (`/lib/`).

## [1.6.0] - 2026-10-12

### New Features

- **Fail-open guard hooks and health reporting**
  - Add PreToolUse guards: `sa-mermaid-only` (solutions-architect may run only mermaid-cli with allowlisted flags and relative paths) and `doc-cli-guard` (blocks firecrawl/ctx7 output, endpoint, and shell-operator forms)
  - Guards deny only on a positive match; crashes, unsupported Node (below 6), timeouts, and disabled guards let the command run with a `systemMessage` warning and never exit 2
  - Add SessionStart self-test (silent when healthy; auto-disables a guard that blocks known-safe commands) and `health` skill (`/assist-plugin:health [--clear]`)
- **Worktree and cache cleanup**
  - Add `/branch cleanup [--dry-run]`: removes only merged, clean, unlocked, non-protected worktrees; never `--force` or `-D`; clears the Go build and test cache
  - `/do` runs targeted cleanup for worktrees its own steps created and checks free disk space (asks under 2G) before dispatching agents
- **Pentest references**
  - Web checklist moves to OWASP Top 10:2025 and LLM checklist to the 2026 OWASP LLM Top 10, with mapping tables
  - Dependency-audit table for every ecosystem with read-only commands and mutating flags to avoid
  - Add `tooling.md` (ZAP, Nuclei, Semgrep, CodeQL, garak, promptfoo, PyRIT) and `zap.md` (Docker runbook)

### Changes

- Agents preload dependent skills via `skills:`; internal skills drop `disable-model-invocation`
- researcher gains WebSearch/WebFetch; solutions-architect gains mmdc-only Bash; developer, qa, reviewer, code-reviewer gain LSP; Tools lines match frontmatter
- researcher and solutions-architect route as Opus; planner documented as Sonnet
- Pre-approved commands narrowed to exact forms; anything that runs repo code or installs software prompts; `npx --no` everywhere
- Python guidance prefers uv with pip/pipx fallback; garak and PyRIT documented as global tools and per-repo dev dependencies

### Documentation

- GitHub URLs use `tjmonsi/assist-marketplace-plugin`; root `Claude.md` renamed to `CLAUDE.md` and rewritten
- README adds Recommended CLI Tools, hook health, and corrected installs (bkt from avivsinai/bitbucket-cli, ZAP via Docker)
- Counts updated to 14 agents and 19 skills (15 user-invocable)

## [1.5.0] - 2026-09-24

### New Features

- **Complete Spec-to-Shipped Pipeline**
  - Add `task-plan` skill: Convert feature specifications to ordered implementation steps with file names, requirement IDs, and code skill references
  - Add `code` skill: Shared standards library for developer agent covering 7 languages, 7 frameworks, 35 patterns, plus mandatory logging and error-handling standards
  - Add `create-test` skill: Black-box test generation from acceptance criteria with no implementation knowledge
  - Add `developer-tester` agent: Specialized test writer using create-test skill for behavior-driven testing

- **Security & Quality Assurance Enhancement**
  - Add `pentest` skill: OWASP Top 10 and LLM OWASP Top 10 security testing with numbered reproduction steps
  - Add `integrated-test` skill: Integration and E2E testing patterns with Playwright detection (CLI/MCP availability check)
  - Add `run-test` skill: Test execution, coverage capture (90% target), and consolidated test report generation

### Standards & Doctrines

- **Code Standards (code skill)**
  - Mandatory structured logging with PII/secret redaction (Pino/logging/slog/tracing per language)
  - Defensive error handling at system boundaries with process-level handlers (Node/Python/Go/Rust/C++/Kotlin)
  - Full-chain code traceability comments: `[SPEC-NNN -> FR-NNN -> UC-NNN -> AC-N]`
  - 7 language guides (Go, Rust, Python, TypeScript, JavaScript, Kotlin, C++)
  - 7 framework guides (FastAPI, Fastify, Go-Fiber, NestJS, Nuxt, Vue, Vite)
  - 35 idiomatic patterns covering CRUD, pagination, retry, auth, and background jobs

- **Testing Standards (create-test skill)**
  - Input-space enumeration: valid, invalid, boundary, null/empty, type-mismatch, injection payloads
  - Black-box methodology: test acceptance criteria only, never implementation details
  - Traceability to AC/SPEC/FR/UC requirement IDs in test comments

- **Diagram Generation (solutions-architect enhancement)**
  - Mermaid flowcharts for architecture and data flows (PNG via mermaid-cli when available)
  - Required diagrams in all feature specs with start-to-end data flow visualization

### Agent Enhancements

- **developer agent**: Added persona ("Code is maintainable, readable, elegant"), workflow with code skill standards, pre-test review gate
- **qa agent**: Added pentest/integrated-test/run-test orchestration, Playwright availability detection
- **solutions-architect agent**: Added diagram generation with mermaid-cli detection and fallback

### Governance & Routing

- **Pre-Test Code Review Gate**: Syntactic and semantic consistency check after developer implements, before tester/qa
- **Agent Registry Update**: All 6 new skills documented in agent-registry.md routing table
- **Model Routing**: developer-tester assigned to Sonnet/high effort tier

### Agent & Skill Count Updates

- Total agents increased to 14 (added `developer-tester` agent)
- Total skills increased to 18 (added `task-plan`, `code`, `create-test`, `pentest`, `integrated-test`, `run-test`)
- Version bumped to 1.5.0

## [1.4.0] - 2026-09-24

### Agent & Skill Count Updates

- Total agents increased to 14 (added `developer-tester` agent)
- Total skills increased to 18 (added task-plan, code, create-test, pentest, integrated-test, run-test)
- (Note: Version was immediately bumped to 1.5.0 on same day)

## [1.3.0] - 2026-09-14

### New Features

- **Ask Skill & Agent**
  - Add `/ask [--web] <question>` skill for answering questions using repository + optional web research
  - New `ask` agent to handle research and information retrieval across codebase and internet
  - Integration with router discovery for intelligent agent selection

### Router & Model Optimization

- **Router Plugin Discovery**
  - Enhanced router to auto-discover plugin capability and route complex tasks across specialized agents
  - Improved model assignment strategy based on task complexity and agent role

- **Model Routing Optimization**
  - Assign Sonnet tier to planner agent for better architectural reasoning
  - Assign Haiku tier to commit skill for efficient git message composition
  - Right-size model selection across all agents for token efficiency

### Governance Improvements

- **Review-Fix Protocol Enhancement**
  - Streamline resolution of code review blockers with adversarial self-reflection
  - Apply iteration-loop review process to developer code changes
  - Consistent exit criteria across all review gates

### Documentation Standards

- **Documentation Standard Formalization**
  - Add DOCUMENTATION_STANDARD.md covering AI-slop removal, conciseness, and clarity
  - Establish consistent writing guidelines across all plugin documentation
  - Remove unnecessary verbosity from documentation and specifications

### Bug Fixes

- Em-dash contradiction in ask answer-format template (changed to colon separator)
- Conflicting revision workflow removed (single iteration path per fix-phase-rules)

### Breaking Changes

- **LLM Co-Authorship Removal**
  - Remove Claude/AI tool co-authorship tags from commit messages (human-focused commits)
  - Streamline Git history for better human readability and compliance

### Agent & Skill Count Updates

- Total agents increased to 13 (added `ask` agent)
- Total skills increased to 9 (added `ask` skill)

## [1.2.0] - 2026-08-28

### Governance Enhancements

- **Planning Document Review Gates with Iteration Loops**
  - Add review gates for planner, solutions-architect, requirements-gatherer outputs
  - Creator self-reflection → Reviewer audit → Iteration loop (max 10 or 2 consecutive LGTMs)
  - Reference: planning-review-agents.md with typical iteration counts per agent/document type

- **Developer Code Review Iteration Loops**
  - Extend iteration-based review to OWASP and Code Review gates (same as planning docs)
  - Developer self-reflection step before reviewer audit
  - Exit conditions: 2 consecutive LGTMs OR 10 iterations (escalate to code-reviewer)
  - Reference: developer-self-review.md with pre-submission checklist

- **Reviewer Adversarial Self-Reflection**
  - Add adversarial self-reflection phase for reviewers (before formal audit)
  - Five-category checklist: Errors, Inconsistencies, Assumptions/Edge Cases, Security/Performance, Clarity
  - Applied to all review gates (OWASP, Code Review, Planning Documents)
  - Reference: reviewer-adversarial-reflection.md with examples and workflow

### Documentation & References

- Create planning-review-agents.md: Map planning agents to document types and typical iterations
- Create developer-self-review.md: Pre-submission checklist for developer code quality
- Create reviewer-adversarial-reflection.md: Guide for deliberate issue-finding before formal audit
- Update assist-plugin-rule.md: Add Planning Document Review Gate and Reviewer Adversarial Self-Reflection sections
- Update review-protocol.md: Integrate self-reflection phases into all review workflows

### Improvements

- Unified review process across all deliverables (code and documents)
- Quality improves through multiple iteration cycles (typical: 2-3, max: 10)
- Earlier issue detection via adversarial self-reflection phase
- Clear escalation path after 10 iterations
- Version bump infrastructure (commit tracking)

## [1.1.0] - 2026-08-27

### Security

- **Close 3 HIGH-severity LLM security gaps:**
  - Add `tools:` frontmatter to all 12 agents (restricts tool access per role)
  - Sandbox pr-review skill with mandatory confirmation gate before state changes
  - Fix shell injection vectors in pr-review (use `--body-file` instead of inline strings)
  - Restrict git command wildcards in settings.local.json (`push origin *`, `add -- .`)

### Features

- Add OWASP Top 10 for LLM security checklist (llm-security-checklist.md)
  - 9 LLM-specific security categories with verification steps
  - Explicit audit of agent definitions, skill prompts, routing logic
  - Integration into governance framework as mandatory gate (`✓ LLM Security Clear`)
- Enhance pr-review skill with explicit user confirmation workflow
  - Draft verdict → Ask user for confirmation → Execute only on "yes"
  - Prevents unapproved PR state changes from attacker-controlled PR bodies

### Improvements

- Update token optimization documentation with concrete findings
  - 36.6% average token savings across primary scenarios
  - Defensible marketing claims backed by ground-truth analysis
  - Explanation of scenarios with intentional higher costs (pr-review GitHub support, bump changelog)
- Upgrade planner, solutions-architect, researcher to Opus model tier
- Fix marketplace compliance for `/plugin` discovery (marketplace.json schema)
- Resolve marketplace validation warnings (invalid fields, missing metadata)
- Remove duplicate root-level plugin files (consolidated to plugins/assist-plugin/)
- Restructure as proper Claude marketplace with semantic versioning

### Documentation

- Create comprehensive LLM security review checklist
- Expand governance rules with LLM security gate
- Add fast-track exclusions for prompt-surface files
- Include SLA and merge policy for security gates

## [1.0.0] - 2026-08-20

### Initial Release

- Token-optimized software development plugin
- 12 specialized agents (developer, reviewer, planner, qa, solutions-architect, requirements-gatherer, devops, researcher, code-reviewer, general-purpose, explore, worker)
- 8 skills (do, debug, bump, pr-review, commit, branch, map-project, technical-writing)
- OWASP Top 10 security review gate
- >70% test coverage requirement
- Code reviewer sign-off gate for merge
- Marketplace structure with semantic versioning
- MIT License
