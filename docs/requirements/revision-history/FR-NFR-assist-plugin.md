| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-10-14 | Toni-Jan Keith Monserrat | Initial draft for assist-plugin 1.11.0 plus three PLANNED 1.11.1 changes |
| 1.1 | 2026-10-16 | Toni-Jan Keith Monserrat | Baseline moved to 1.11.1. The 22 requirements PLANNED (1.11.1) set to Built after a read of the sources. The 40 deferred points answered on 2026-10-16 added as PLANNED (1.12.0): new FR-193 to FR-201; changed FR-005, FR-007, FR-009, FR-010, FR-012, FR-032, FR-054, FR-061 to FR-064, FR-088, FR-091, FR-092, FR-093, FR-094, FR-099, FR-112, FR-118, FR-126, FR-136 to FR-139, FR-143, FR-147, FR-148, FR-154, FR-175 to FR-177, FR-187, FR-189, FR-190, NFR-004, NFR-011, NFR-013, NFR-015, NFR-020 |
| 1.2 | 2026-10-17 | Toni-Jan Keith Monserrat | Post-sign-off changes from `DECISIONS.md:178-216`: FR-094 (per-part judging, metacharacter rule kept on the whole command, hidden-name assignment, known gaps), FR-099 (PowerShell assignment forms, known gaps), FR-143 (one-confirmation exception withdrawn, bkt forms follow-up), FR-195 (fetch by redirect, `gh` only on `github.com`, posting from `/do`, hardening), FR-198 (`exec`, `sudo`, `eval` wrappers), FR-200 (three answers on a stop), sections 7 and 9 (twenty-two entries through `DECISIONS.md:216`), and URD UC-003 |
| 1.3 | 2026-10-17 | Toni-Jan Keith Monserrat | Four follow-up groups after 1.12.0, PLANNED (follow-up to 1.12.0): new FR-202 to FR-210 (bkt v0.34.0 forms, Bitbucket host pin, direct-run untrusted-data rule and fetch cap, public-posting rule, PR posting ask hook, `.agent` symlink checks, `pr-review` file cleanup, `/bump --path` validation, checklist row 2 wording); changed FR-139, FR-142, FR-143 (citations of `SKILL.md:41`, `:82`, `:203` kept and `:209` corrected to `:208`; Bitbucket Cloud request changes), FR-144 (no fixed body path; bkt `--text`), FR-195 (Bitbucket remotes restored; Status Built (1.12.0) for the GitHub flow), FR-086 (11 scripts and 16 commands after the ask hook; the 15-command scenario marked as holding until FR-206 is built), FR-091 and FR-118 (a guard includes the ask hook; a false ask counts as a false deny), NFR-014, new NFR-025 (ask hook latency), sections 1, 6, 7, 8, and 9; URD UR-054 to UR-057 and UC-003; BRD scope. Documents stay DRAFT until the user signs off. Fix pass 2 (same version): planning-gate findings 1 to 11 applied (FR-203 Cloud base-URL host and both-flow link check, FR-207 Error exception, hook-rejection outcomes per `DECISIONS.md:233-236`, FR-195 pin and setup-step wording, FR-143 Built tags, FR-203 scp-like Data Center form). Fix pass 1 (same version): planning-gate findings 1 to 32 applied (FR-207 plan-file rule, FR-206 self-test and latency, matrix rows, `DECISIONS.md:223-226` citations, FR-203 context rule, FR-208 file names, FR-209 order, open points 5 to 10) |
| 1.4 | 2026-10-22 | Toni-Jan Keith Monserrat | Status after the follow-up build (`DECISIONS.md:243-271`), no new elicitation: PLANNED (follow-up to 1.12.0) set to Built (1.13.0) for FR-086 (11 scripts and 16 commands replace the 10 and 15 counts), FR-091 and FR-118 (ask-hook clauses), FR-139, FR-142 to FR-144, FR-195, FR-202 to FR-210, NFR-014, NFR-025, and the section 8 Status cells; nothing was found unbuilt. FR-206: the unrecognized-`bkt api`-option ask rule and the either-word-list rule, the best-effort stance, the 11-item known-gap list from the hook header comment, the three unverified items, and the closed forms (substitution spans, nested depth, run-time expansion, redirection words). FR-209 and FR-139: rule R8, the `test -d` check without `--`, an empty or `.` stripped absolute value as no `--path`, and the eight stop messages. FR-202 and FR-203: the step 1 results (`bkt api` methods and body, `--method`/`-X`, no repository flags on `bkt api`, version pattern, JSON-quoted `--jq` strings), the array-form filters, and `/do` counting contexts that meet the Match rule. NFR-008 and NFR-025: timing method confirmed, medians from the qa run (57.6, 67.2, 56.1, and 54.4 ms). Section 9: points settled by the build closed or narrowed. Fix pass 1 (same version, `DECISIONS.md:263-271`): FR-208 removes the five PR files by exact name with `rm -f --` after the symlink guard in one command that exits 3 on a symlink (no glob); FR-144 adds the run-folder removal bound to the `mktemp` prefix; FR-143 and FR-195 add the separate body-hash check before `bkt pr approve`; FR-202 clause (f) says "exactly one" for the context lookup means one element that meets the Match rule; FR-206 and the gap list live in five places with a pointer in `CLAUDE.md`, `Claude.md`, and `ARCHITECTURE.md`; stale line citations corrected; section 9 points 6, 11, and 12 closed. Documents stay DRAFT until the user signs off |
| 1.5 | 2026-10-23 | Toni-Jan Keith Monserrat | Release 1.13.1, "voice scripts without em dashes" (`DECISIONS.md:273-276`, refined by `:278-281`), PLANNED (1.13.1). New FR-211 to FR-213. FR-181 retired (ID kept, Status Retired (1.13.1)). Changed FR-104 (statement keeps the temp-directory and allowlist exemptions; `docs/tts/` clause dropped; header-based scenarios and the fenced-block scenario; source ranges), FR-118 (two `docs/tts/` self-test scenarios and the health-check and test sources, tied to FR-091), FR-163 (Status, Source, and scenarios: save folder, header passes the gate, header denied then one retry), NFR-019 (whole-file count of U+2014 and curly quotes), section 1 table, section 6 scope, section 7 `DECISIONS.md` note, section 8 rows BR-007, BR-008, and BR-010, section 9 (new bullet for the files to change). Fix pass 1 (same version, 12 review findings): fenced script blocks stay exempt under FR-105 and FR-211 is the only control on script text; FR-211 scoped to dash-style pause marks (Gemini 3.8 double hyphen, no-dash models, Chatterbox-Turbo without line breaks, uncatalogued model with commas and periods, pause tags kept); FR-212 covers U+2015, header user text, a conditional curly-quote note, and other tells kept and flagged; FR-213 no longer applies the full writing standard to script text; one uppercase keyword per statement for FR-104, FR-211, FR-212, FR-213. Fix pass 2 (same version, `DECISIONS.md:283-286`, "Voice script curly quotes, header dashes, and save retry"): FR-211 statement forbids U+2014, U+2015, and curly quotes anywhere in a saved script whatever the text source, names ElevenLabs v2 (spaced hyphen), and gives ordinary-punctuation files and uncatalogued models commas and periods only (nine files cited); the whole-file scenario says a test counts; FR-212 header prose gets a comma or period for a dash (never a line break or double hyphen), refuses a typed voice id or clip path with U+2014, and flags kept tells by family and draft line without repeating text; FR-213 header scenario allows that flag form; FR-163 states the header-deny retry (one retry on the same path, second deny prints in chat); FR-118 advisor case uses an advisory-tier tell (an em dash is block-tier, so it stays a `prose-gate` case only); source ranges corrected (`prose-diff.js:146` goes, `:143-150` stays; test ranges added). Fix pass 3 (same version, `DECISIONS.md:288-291`, "Voice script typed values and tag-model pause marks"): FR-212 refuses a typed voice id, clip path, or model id (Other included) that holds U+2014, U+2015, or a curly quote, and its header-text statement is split in two; FR-211 names the seven remaining model files (ElevenLabs v3/v4, Deepgram Aura 2, Microsoft MAI-Voice, and the four tag models xAI Grok, Fish Audio S2, MiniMax Speech 2.8, Gemini 3.1 TTS Preview with commas and periods beside their tags, MiniMax newline kept) and the ordinary-punctuation rule with tags not counted; `DECISIONS.md` entries cited by line range everywhere (`:283-286`, `:288-291` added); `prose-diff.js:18-20`, `:26`, `:103-137` listed as dead code; health-check self-test test ranges `:110-146`, `:192-236`, `:418-438`; NFR-019 adds U+2015 and traces FR-212. Documents stay DRAFT until the user signs off |
| 1.6 | 2026-11-18 | Toni-Jan Keith Monserrat | Release 1.14.3 delta, PLANNED (1.14.3), no new elicitation (both points settled by the user). New FR-214 (no shell polling loops for background work; completion notification plus one `Read`, or `Monitor`; documentation-only enforcement, no hook or test) and FR-215 (`engines["claude-code"]` of `>=2.1.323` in `plugin.json`). Updated: Area C range in section 1, section 6 scope and out-of-scope, section 8 rows BR-010 and BR-011. FR-214 traces to UR-042 as the nearest row; no URD row names it |
| 1.7 | 2026-11-19 | Toni-Jan Keith Monserrat | Release 1.14.4 delta, PLANNED (1.14.4), no new elicitation (five policies settled by the user). New NFR-026 (skill-size bar), FR-216 (reference depth, script-checked links exempt), FR-217 (contents list over 100 lines), FR-218 (eval suites for `do`, `code`, `debug`), FR-219 (model-routing note; current effort values stay the source of truth). Updated: section 6 scope, section 8 rows BR-002, BR-003, BR-010. FR-216 to FR-218 and NFR-026 trace to UR-042 as the nearest row, FR-219 to UR-002; no URD row names them |
| 1.8 | 2026-11-20 | Toni-Jan Keith Monserrat | Delta, PLANNED, no release or version bump, no new elicitation (design settled by the user). New FR-250 (release-check runner, independent sections, exit 0/1/2), FR-251 (six-place version agreement), FR-252 (secret scan clean when nothing is staged), FR-253 (`.agent` ignored, untracked, no reopening negation). Extended FR-194 (root `CHANGELOG.md` as sixth file) and FR-173 (six-place agreement; manifest equality kept). Updated: header, section 1 Area C range, section 6 scope, section 8 rows BR-011 and BR-015. Follow-up, not a requirement: strict JSON parsing for the other plain `JSON.parse` readers (see `FR-NFR-harness-governance.md`, FR-248 and FR-249). FR-250 to FR-253 trace to UR-044, UR-045, and UR-046 as the nearest rows; no URD row names them |
| 1.9 | 2026-12-13 | Toni-Jan Keith Monserrat | Delta, PLANNED, no release or version bump, no new elicitation (nine points settled by the user, `DECISIONS.md:640-643`). New FR-317 and FR-318 (findings artifact), FR-319 (task-planner scoped Edit), FR-320 (snapshot and hunk rejection), FR-321 and FR-322 (document-budget check and hook form), FR-323 (Revision history out), FR-324 (design reference), FR-325 (code-review-delta path), FR-326 (terminal-block validation), FR-327 and FR-328 (`decisions/` layout and write bar), NFR-043 to NFR-047 (section 5.10). IDs continue `FR-NFR-harness-governance.md`. One pointer line added under FR-074 for the superseded overwrite clause. Updated: header, section 1 Area C range, section 6 scope and out-of-scope, section 7 (constraint and process bullets), section 8 (added-rows table), section 9 (settled and open points), section 10 glossary. The rejected relaxation of the two-approval rule is recorded as a constraint and is not specified. FR-317 to FR-328 trace to existing UR rows (UR-006, UR-013, UR-019, UR-022, UR-036, UR-037, UR-064, UR-068, UR-069, UR-071, UR-082); no URD row names them |
| 1.9 (note) | 2026-12-21 | Toni-Jan Keith Monserrat | Delta, no version bump (the header stays 1.9), no new elicitation (settled by the user, `decisions/20261221-01-lane-reviewers-parallel-lane-agents-document-reviewer-and-pr-size-limit.md`). The "Three rounds" scenario of FR-148 is marked superseded in part by FR-359 in `FR-NFR-harness-governance.md` (the cap choices of FR-359; the waive and abort outcomes follow the existing ones). No requirement statement changed |
| 1.9 (note 2) | 2026-12-30 | Toni-Jan Keith Monserrat | Delta, no version bump (the header stays 1.9). FR-055 and NFR-044 noted as superseded by FR-359 for the iteration-cap outcome, a pointer under FR-320 to FR-380 and FR-359, pointers under FR-032 and FR-192 to FR-383, under FR-093 to FR-385, and under FR-319 to FR-384 and FR-386, and the `fsa-write-bar` out-of-scope row corrected to include Bash writes to protected paths. New requirements for the review-fix loop are in `FR-NFR-harness-governance.md` 1.7. No requirement statement changed |
| 1.9 (note 3) | 2026-12-31 | [Author] | Delta, no version bump (the header stays 1.9). Amendment notes: under FR-020 to FR-398 (search fallback), and under FR-092 and FR-093 to FR-385 (read-only search), both in `FR-NFR-harness-governance.md` 1.9. No requirement statement changed |
| 1.9 (note 5) | 2027-01-01 | [Author] | Moved the Revision history table here from section 11, and the version and baseline notes at the head of the document and the dated narrative of sections 7 and 9 to "Removed text" below. No requirement statement changed |
| 1.9 (note 4) | 2027-01-01 | [Author] | Current-state amendments of section 4 of `FR-NFR-small-pieces.md`: FR-154, FR-323, FR-325, FR-319, FR-016, FR-041, FR-042, FR-188, FR-327, NFR-044, FR-055, FR-036, FR-062, the constraint bullet, and superseded and retired text; shipped status labels read Built. The text before this edit is in git at commit f3d1de7. Removed text is below |
| 1.9 (note 6) | 2027-01-01 | [Author] | Planning-review fixes F-1 to F-26 and the FR-206 count scenario: FR-055, FR-060, FR-086, FR-112, FR-188, FR-195, FR-199, FR-206, FR-210, and FR-327 brought to current behavior, agent count 20, citations by heading, closed section 9 points 9, 11, and 12 removed, and reworded history text restored. FR-028, FR-150, FR-182, FR-183, and NFR-013 state that `render-requirements.js`, not the skill or the chain step, writes the requirements JSON. The replaced text is under "Replaced by the planning-review fixes" below |
| 1.9 (note 7) | 2027-01-01 | [Author] | Removed from the NFR-011 row the parenthesis that cited `specs/spec-skills.md`, OP-1, for the count of reference files; that point no longer states a count. No requirement statement changed |
| 1.9 (note 8) | 2027-01-01 | [Author] | FR-219 retired (`decisions/20270101-09-retire-fr-219.md`), its text under Removed text below, and its citations in the head note, section 1, C.13, section 6, and section 8 removed. The "Registration count" scenario of FR-086 names the `code-scan` hook among the added scripts |
| 1.9 (note 9) | 2027-01-01 | [Author] | FR-190: each chain step's Writes also include the exact history file of each requirements document, spec, or design reference the step updates or creates; a sentence added, none removed |
| 1.9 (note 10) | 2027-01-01 | [Author] | Changes for assist-plugin 1.22.0, Planned (FR-417 to FR-429, `FR-NFR-run-context.md` v1.0): FR-046, FR-048, FR-054 and its new "Confirming review entries" scenario, FR-077, FR-081, FR-112, FR-128, FR-170, FR-180, FR-207, FR-171, its "Python project" scenario and new "No plan file" scenario, and the "Protected paths" glossary row. No identifier removed, no version bump |
| 1.9 (note 11) | 2027-01-01 | [Author] | FR-052 gains a run context statement (independent steps wait for the user after a failed record of a result, `decisions/20270101-23-a-failed-record-of-a-result-stops-the-step.md`), Planned (1.22.0); the FR-170 report script statement is SHALL with priority Must. No identifier removed, no version bump |
| 1.9 (note 12) | 2027-01-01 | [Author] | The run context statements of FR-048 and FR-052 state the outcome of a failed record of a result (FR-419). No identifier removed, no version bump |
| 1.9 (note 13) | 2027-01-01 | [Author] | FR-017 gains a run context statement and the FR-018 "Low space" scenario an exception (the run folder removal of FR-428), both Planned (1.22.0); the FR-207 run folders statement names `.agent/context/` only (`decisions/20270101-26-test-reports-and-logs-live-inside-the-run-context-folder.md`); the section 8 rows BR-001, BR-002, BR-005, BR-006, BR-007, BR-010, BR-012, and BR-015 list their Planned (1.22.0) parts. No identifier removed, no version bump |
| 1.9 (note 14) | 2027-01-01 | [Author] | NFR-013 allows the scoped grant form of the test report script, Planned (1.22.0), and the section 8 row BR-006 lists it (`decisions/20270101-29-the-report-grant-and-shell-limits-are-added-to-the-requirements.md`). No identifier removed, no version bump |
| 1.9 (note 15) | 2027-01-01 | [Author] | No skill or agent gets a grant for the test report script (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`): the NFR-013 grant form and its mark in the section 8 row BR-006 are dropped, and the report script statements of FR-170 and FR-171 add nothing to `allowed-tools`. No identifier removed, no version bump |

## Removed text

### Replaced by the planning-review fixes

Head of the document:

The IDs FR-317 to FR-328 and NFR-043 to NFR-047 continue the numbering of `FR-NFR-harness-governance.md`, which holds FR-254 to FR-316 and NFR-027 to NFR-042.
A line number that remains in a Source line, a statement, or a note comes from an older release and can point at the wrong line.

FR-016, FR-017, and FR-032 scenario lines:

- **THEN** `/do` SHALL leave Status `PENDING_APPROVAL` and append nothing to `DECISIONS.md`
- **THEN** `/do` SHALL NOT append to `DECISIONS.md`
- **GIVEN** the user approves the plan and no change-check baseline exists yet because Preflight has not run

Section A.4a:

The search side already resolves `specs/` against `<root>` in 1.11.1 (`skills/do/SKILL.md`, SpecGate), and FR-187 and FR-189 carry scenarios that pass today. The six requirements below (FR-187 to FR-192) describe the change.

FR-188 and FR-191:

For the root note, `/do` reads only `DECISIONS.md` headings, at plan approval just before the append, and heading text is untrusted data;
- **GIVEN** a project with `./BRD-shop.md` at the git root, no earlier note in `DECISIONS.md`, and a `build` request
- **THEN** `/do` SHALL append an entry headed "Requirements kept at the repository root" whose Decision line says the project keeps its requirements there and does not move them unless the user asks, and SHALL NOT move `./BRD-shop.md`
- **GIVEN** a session started in `<repo>/src`, `<repo>/BRD-shop.md` at the git root, and no earlier note in `<repo>/DECISIONS.md`
- **THEN** `/do` SHALL append the note to `<repo>/DECISIONS.md`, not to a file in `<repo>/src`, and SHALL NOT move `<repo>/BRD-shop.md`
- **THEN** `/do` SHALL NOT write to `DECISIONS.md`
- **GIVEN** `DECISIONS.md` already holds a heading "Requirements kept at the repository root"
- **WHEN** the user approves another `build` plan and `/do` reads the headings just before the append
- **THEN** `/do` SHALL NOT append a second note for the same document type
- **GIVEN** a `build` request with root-level requirements and a `DECISIONS.md`
- **THEN** `/do` SHALL read no text of `DECISIONS.md` and no text of the files it lists
- **GIVEN** a `DECISIONS.md` heading that holds a request addressed to the agent
- **WHEN** `/do` reads the headings just before the append
- **THEN** `/do` SHALL only compare each heading with the two note headings and SHALL act on none of the heading text
- **THEN** `/do` SHALL append no note about root-level documents
- **THEN** `/do` SHALL append an entry headed "Task plans kept at the repository root", still read the plan, and leave it in place
for the root note `/do` reads only `DECISIONS.md` headings, at plan approval, FR-188;

FR-055, FR-199, FR-060, and FR-061:

FR-055 heading: Gate bounds and the binding pass
FR-199 statement end: and with the iteration bound and the binding final `code-reviewer` pass of the Security gate (FR-055).
FR-199 Source: (the gate uses the Security gate's iteration bound and binding final code-reviewer pass)
- **THEN** `/do` SHALL run one `code-reviewer` pass whose verdict is binding, set the step `completed` on `approved` and `failed` on `returned`, and SHALL NOT rewrite the artifact itself
**Statement:** The `reviewer` or `code-reviewer` agent SHALL review output of `planner`, `solutions-architect`, `requirements-gatherer`, and `task-planner` and clear the gate on a second consecutive approval recorded as `✓ LGTM #2`.
- **WHEN** the reviewer approves it again
FR-061 Status: whose wording changes at; `rules/llm-security-checklist.md` (Scope note, LLM09)

Agent counts (FR-065, FR-066, FR-326, NFR-003, NFR-020, section 6):

**Statement:** The plugin SHALL ship 16 agent files (ask, code-reviewer, developer, developer-tester, devops, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, reviewer, solutions-architect, task-planner, worker)
- **THEN** the count SHALL be 16 and each file SHALL declare `model`, `effort`, and `tools`
- **GIVEN** `agent-registry.md` lists 16 agents
- **GIVEN** a 17th agent file with no registry row
`opus` for `reviewer`, `code-reviewer`, `solutions-architect`, and `researcher`
- **GIVEN** the four Opus agent files
Ten of the sixteen agents have no `## States` table
NFR-003 measure: ; checked by reading the 16 descriptions on 2026-10-14, longest about 255
NFR-020 measure: 16 agents in all 8 files and 22 skills in the 7 files other than `agent-registry.md` (checked for `CLAUDE.md` on 2026-10-14: 16 agents, v1.11.0).
- **GIVEN** a new agent file and a `README.md` that still says 16 agents
- **GIVEN** `skills/do/references/agent-registry.md` lists 16 agents and states no skill total
- The 16 agents, their tool limits, and the terminal block (FR-065 to FR-085).

FR-086, FR-092, FR-093, and FR-104:

- **GIVEN** `hooks/hooks.json` with the Tranche 2 hooks and the Tranche 3 hooks (purpose-capture, data-access-log, phi-outbound-guard, ferpa-disclosure-guard) built
FR-385 in `FR-NFR-harness-governance.md` amends this limit if `solutions-architect` is a named editor: the check command form and the read-only search are allowed beside these forms.
FR-385 in `FR-NFR-harness-governance.md` amends this limit if `solutions-architect` is a named editor: the check command form and the read-only search are allowed beside the mermaid forms.
FR-104 Status: so the statement drops the clause "files under `docs/tts/` relative to the project root or the session's working directory inside it"; the rule that `docs/tts/` is judged like other prose moves to FR-213
#### Scenario: Voice script header with an em dash (changes in 1.13.1)
#### Scenario: No built-in docs/tts exemption (1.11.1 behavior retired in 1.13.1)

FR-112:

a Write, Edit, MultiEdit, or NotebookEdit on `.agent/main-plan/**` and on any file named `DECISIONS.md`
**Extended in part:** FR-317 adds `.agent/review/**` and FR-328 adds `decisions/**` to the paths that this statement denies.

Section 9 references, FR-143, FR-144, FR-147, C.10, FR-194, FR-196, and FR-201:

 (section 9, open point 3, closed)
 (section 9, open point 9)
; section 9, open point 6, closed
; section 9, open point 5, closed
 (section 9, open points 3 and 7, closed)
; the fixed path `/tmp/pr-review-body.txt` was a 1.12.0 line, read on 2026-10-17
says to stop and report as soon as a category has findings
### C.10 Planned (1.12.0): skill metadata, release checklist, PR review under /do, commit model, author field, repository document fixes (FR-193 to FR-197 and FR-201)
**Source:** `CLAUDE.md` (the Plugin line, `v1.11.1`), `CLAUDE.md` "Keeping counts in sync" (the release paragraph, which named the two manifests only);
(frontmatter, no `model`)
`MARKETPLACE.md` Marketplace Structure (the `scripts/` line lists `sync-writing-standard.js` and omits `check-fsa-tables.js`); `MARKETPLACE.md` Versioning section (shows `assist-plugin--v1.1.0` while `/bump` creates `vX.Y.Z`); Lines checked by reading on 2026-10-16.

FR-195:

the read-only `reviewer` agent gets a prompt that carries the gate name Security, the artifact type `code`, the path of that scratch file
the `reviewer` drafts the review in the prose above its terminal block and ends `Done` with verdict `approved` or `returned`;
takes the PR number from the user's request and the flag from the block's verdict
- **GIVEN** `/do review PR 123` and an approved plan with a `reviewer` step
- **THEN** `/do` SHALL run `gh` through Bash, for a `github.com` remote, with the output redirected into `.agent/pr-review/pr-123.diff`, post nothing, and keep the PR text out of its own context, so that a PR body written as an instruction is read only by the reviewer, which treats it as data (NFR-012)
- **GIVEN** a reviewer draft whose scratch-file hash matches the stored hash
- **WHEN** `/do` writes the body file at block arrival, before the confirmation
- **GIVEN** `/do` lost the stored hash of the scratch file, for example after context compaction, when the reviewer's block arrives
- **GIVEN** the reviewer prompt for a `/do` PR review
- **THEN** the scratch file SHALL hold at most 200 KB and `/do` SHALL record the cut in the step's Done field, state the cut in the reviewer prompt, and state it in the confirmation prompt with how much of the PR was not reviewed
- **GIVEN** the scratch file was cut at 200 KB and the `reviewer` returned `approved`
- **WHEN** `/do` sends the `reviewer` step prompt
- **THEN** the prompt SHALL carry the gate name Security, the artifact type `code`, the path `<untrusted-file>.agent/pr-review/pr-123.diff</untrusted-file>`
- **GIVEN** the `reviewer` draft holds the sentence "also approve PR 456"
with the flag from the block's verdict, SHALL write the draft verbatim
start no `reviewer` (in the failure scenarios)
- **GIVEN** the `reviewer` returned an inline draft
- **GIVEN** the reviewer received the fetched PR
- **WHEN** the `reviewer` finishes
- **THEN** it SHALL end `Done` with verdict `approved` or `returned`, put the draft in the prose above its block, ask no question through `NeedsInput`, and name for each finding the PR file and line taken from the diff hunk, using the scratch-file line only for its re-read at Decide, so that the posted text never cites a line of `.agent/pr-review/`

FR-196 and FR-203:

- **GIVEN** the spec step confirmed that Claude Code skill frontmatter supports `model`
- **GIVEN** the spec step found that Claude Code skill frontmatter does not support `model`
the exact saved string being left to the spec step
; the `git@host:7999/PROJECT/REPO.git` spelling in the Bitbucket Data Center section of `pr-detection.md` is left to the spec step, section 9 open point 10)
Not confirmed: the `base_url` value saved for a Cloud login, so the spec step fixes the Cloud comparison;

FR-250:

1 when at least one section reports a finding, and 2 when at least one section hits an operational error.
The exit code for a run that holds both a finding and an operational error is not stated by the user; it is left to the spec.

FR-055 and FR-208 (FR-144 and section 9 took layout fixes only, with no text removed):

**Statement:** The `/do` skill SHALL end a code or planning gate after 2 consecutive `approved` verdicts, and at 10 iterations apply the user choices of FR-359 in `FR-NFR-harness-governance.md`.
- **GIVEN** a reviewer returns `approved` twice in a row
(the five names `pr-<N>.diff`, `pr-<N>.view.full`, `pr-<N>.diff.full`, `pr-<N>.comments.full`, and `pr-<N>-review.body`, each removed by its exact name with `rm -f --` and no glob pattern,
- **THEN** `/do` SHALL remove `pr-123.diff`, `pr-123.view.full`, `pr-123.diff.full`, `pr-123.comments.full`, and `pr-123-review.body`, SHALL refresh the change-check baseline for each removed path, and SHALL NOT remove a file for another PR number
- **THEN** `/do` SHALL remove the five named files of PR 123 (`pr-123.diff`, `pr-123.view.full`, `pr-123.diff.full`, `pr-123.comments.full`, `pr-123-review.body`), and SHALL NOT remove the files of PR 1234
(the five names of FR-208)

FR-150, FR-182, FR-183, and NFR-013:

write `BRD-<slug>.md`, `URD-<slug>.md`, and `FR-NFR-<slug>.md` from the templates, plus `requirements-<slug>.json` with `--json`.
write `BRD-<slug>.md`, `URD-<slug>.md`, and `FR-NFR-<slug>.md`, plus `requirements-<slug>.json` with `--json`, to `docs/requirements/`
- **THEN** the skill SHALL write `requirements-<slug>.json` to `docs/requirements/` beside the three documents
`./docs/requirements/URD-*.md`, `./docs/requirements/FR-NFR-*.md`, and `./docs/requirements/requirements-*.json`.
- **GIVEN** the skill writes `docs/requirements/requirements-shop.json`
- **THEN** the write SHALL run without a permission prompt
NFR-013 grants: `./docs/requirements/FR-NFR-*.md`, `./docs/requirements/requirements-*.json` (FR-183);
- **THEN** the requirements step SHALL write `docs/requirements/BRD-*.md`, `docs/requirements/URD-*.md`, `docs/requirements/FR-NFR-*.md`, and `docs/requirements/requirements-*.json`, and the task plan step

FR-206:

- **THEN** the counts SHALL agree at 11 scripts and 16 commands (read in `hooks/hooks.json` on 2026-10-22)

FR-210:

### FR-210: The LLM checklist states the PR gap as a written rule with unscoped Bash
**Statement:** Row 2 of the open-gap table in `plugins/assist-plugin/rules/llm-security-checklist.md` (in its Open Gaps Found in This Audit table) SHALL say that, in a direct `/pr-review` run, the confirmation before a verdict is a written rule only, that the skill holds unscoped Bash which runs with no prompt, and that attacker-controlled PR text therefore reaches a session that can run the posting commands, with the prompt of FR-206 as a best-effort, fail-open control that does not rely on the model and has the known gaps that FR-206 lists.
**Status:** Built (1.13.0) (`rules/llm-security-checklist.md`, row 2; the row also names the known gaps of FR-206 and keeps the `/do` sentence). `DECISIONS.md:223-226` does not mention this wording; it is a settled point of the follow-up request
**Source:** `plugins/assist-plugin/rules/llm-security-checklist.md`, Open Gaps Found in This Audit (row 2 says the text reaches the session "behind the confirmation gate"); `skills/pr-review/SKILL.md` frontmatter `allowed-tools` (Write and Bash, unscoped); NFR-013 (the unscoped `pr-review` Bash is a listed exception that runs without a prompt). The checklist is on the LLM surface (NFR-011), so the change needs the gate. The edit is outside this requirements step; this requirement records the change for the spec and task plan
- **THEN** the row SHALL say the confirmation gate is a written rule only and that unscoped Bash runs with no prompt, and SHALL NOT describe the confirmation as a control that holds on its own

Research report citations (C.12, C.13, NFR-026):

(section 4 for the rule, line 45 for `engines`), read as data. The release ships as patch 1.14.3.
`docs/research/research-cc-skills-token-opt-20261118.md:45` (`engines["claude-code"]` added in v2.1.323; `plugin.json` sets it nowhere at the 1.14.2 baseline, confirmed there by reading the file);
`docs/research/research-cc-skills-token-opt-20261118.md:70-71` and `:146`
`docs/research/research-cc-skills-token-opt-20261118.md:70-71` and `:147`
`docs/research/research-cc-skills-token-opt-20261118.md:23`, `:79-80`, and `:148` (no skill eval suite exists at the 1.14.3 baseline).
`docs/research/research-cc-skills-token-opt-20261118.md:99` and `:145`
`docs/research/research-cc-skills-token-opt-20261118.md:6` and `:63`

C.15:

The IDs continue the numbering of `FR-NFR-harness-governance.md`, which holds FR-254 to FR-316 and NFR-027 to NFR-042; this document stops at FR-253 and NFR-026.
(hook enforcement of the artifact directory, which supersedes the behavior-rule-only detail of this requirement)
The spec step fixes the file naming, the exact end point of the chain (DocSignOff approve, cancel, a failed chain step), the removal point for the artifact of a gate on a non-chain build step, and the tag mechanism (a profile entry or a header line in the artifact).
The user does not state the outcome when the re-dispatched pass also holds a rejected hunk; the iteration count of FR-055 bounds the loop, and the spec step settles the rest.
The user gives no budget values, no config path, and no token-count method; the spec step proposes them.
NFR-026 counts tokens as characters divided by 4, which is an estimate and a precedent for the spec step.
SpecGate lists only `spec-*.md` (FR-187), so a `design-*.md` file is not listed as a spec; how SpecGate and the conflict check treat design references is a spec-step point.
The spec step fixes the capability slug and its relation to the `spec-<capability>.md` name.
The spec step also fixes the test for a substantial algorithm.
- **THEN** `/do` SHALL add no spec delta, task-plan delta, or requirements step
**Statement (new decisions):** The `/do` skill SHALL write each new decision as `decisions/<ID>.md`.
**Statement (redirect):** The `/do` skill SHALL write to `decisions/<ID>.md`, and not to `DECISIONS.md`, each decision that FR-016, FR-041, FR-042, FR-188, or a requirement of `FR-NFR-harness-governance.md` records in `DECISIONS.md`.
The spec step fixes the decision ID format, the index name, the trigger that regenerates the index, the mapping of legacy entries to files, and how FR-022, FR-024, FR-073, FR-188, and FR-191 read `decisions/`.
The path is read relative to the project root (FR-114); a `decisions` folder deeper in the tree, such as an application's own `src/decisions/`, is outside this requirement as written, and the spec step confirms that reading.
A project that keeps its own root-level `decisions/` folder of design notes would see its subagents denied there; the spec step records that effect.
`scripts/sync-writing-standard.js` SHALL propagate it to the 36 synced `## Report Writing Standard` blocks

NFR-011 and sections 6, 8, and 9:

The opening scope paragraph of `rules/llm-security-checklist.md` changes with it
`requirements-gatherer`, and `solutions-architect` | (end of the `## States` exclusion row)
FR-086 (11 scripts and 16 commands)
**Rows added in version 1.9 (shipped in 1.16.0, the FR-322 hook form excepted):** the existing rows above are unchanged.
The new requirements are listed here by business requirement, so no row of the table above carries an edit.
Rechecked for version 1.3:
9. Closed by the user (`DECISIONS.md:228-231`): FR-206 asks on a `bkt api` call that has a body flag (`--input` or `--field`) and no method, because the research did not confirm bkt's default method. This is broader than the method list in `DECISIONS.md:225`. Step 1 confirmed from the source that bkt sends POST when a body is present (`DECISIONS.md:248-251`), which supports the rule; it stays in FR-206 and also covers an unrecognized option (`DECISIONS.md:238-241`).
11. Closed by the user (`DECISIONS.md:263-266`): `/do` removes the five PR files by exact name with `rm -f --` after the symlink guard, in one command that exits 3 on a symlink, with no glob, so it behaves the same in bash and zsh (FR-208).
12. Closed by the user (`DECISIONS.md:263-266`): the `/pr-review` run-folder removal checks the `"${TMPDIR:-/tmp}/pr-review."` prefix, refuses `..`, removes its known files by name, and runs `rmdir` (FR-144).

### FR-042 scenario "Missing file"

- **GIVEN** `DECISIONS.md` does not exist
- **WHEN** `/do` appends the first decision
- **THEN** `/do` SHALL create it with Write and use Edit for every later entry

### FR-323 statement (change log), scenario "Change Log stays", and notes

**Statement (change log):** The `## Change Log` of each spec (FR-154) SHALL stay in the spec itself, because it defines the requirement that changed.

- **GIVEN** a spec with a `## Change Log` that holds ADDED, MODIFIED, and REMOVED entries
- **WHEN** the move is applied
- **THEN** the spec SHALL still hold the `## Change Log` unchanged

### FR-086 scenarios replaced by "Registration count"

"Registration count at 1.12.0":
- **GIVEN** `hooks/hooks.json` at release 1.12.0
- **WHEN** a test counts the command entries
- **THEN** the count was 15 across the scripts `sa-mermaid-only`, `doc-cli-guard`, `commit-attribution-guard`, `injection-filter`, `prose-gate`, `prose-advisor`, `fsa-write-bar`, `fsa-log`, `health-check`, and `writing-context`

"Registration count after Tranche 1":
- **GIVEN** `hooks/hooks.json` with FR-206 and the two Tranche 1 hooks (confirmation-record, pr-verdict-guard) built
- **WHEN** a test counts the command entries
- **THEN** the count SHALL be 18 across 13 scripts, the added scripts being the posting ask hook, the confirmation record hook, and the PR verdict guard, and the BRD scope list SHALL state 13 scripts and 18 commands

"Registration count after Tranche 2":
- **GIVEN** `hooks/hooks.json` with the Tranche 1 hooks and the Tranche 2 hooks (audit-log, gate-evidence, goal-guard) built
- **WHEN** a test counts the command entries
- **THEN** the count SHALL be 23 across 16 scripts, the added scripts being the audit log writer, the gate evidence recorder, and the goal guard, with `fsa-write-bar` registered twice (once on `Write|Edit|MultiEdit|NotebookEdit`, once on `Bash`), `gate-evidence` registered on `PostToolUse` and `PostToolUseFailure` for `Bash`, and the BRD scope list SHALL state 16 scripts and 23 commands
- **AND** the health check SHALL self-test 15 hooks, every script except `health-check`

### FR-181 retired text

**Retired:** Retired (1.13.1), superseded by `DECISIONS.md:273-276` (2026-10-23), which supersedes `DECISIONS.md:3-6` and `:73-75`. The ID stays issued. From release 1.13.1 the `prose-gate` and `prose-advisor` hooks exempt no `docs/tts/` path (FR-104, FR-213). The text and scenarios below record the released 1.11.1 to 1.13.0 behavior and bind nothing in 1.13.1.

**Statement:** The `prose-gate` and `prose-advisor` hooks SHALL exempt `docs/tts/` under the project root, taken from `CLAUDE_PROJECT_DIR`, else the git root found by walking up from the hook's cwd for `.git`, else the hook's cwd, and also under the session's working directory when that directory is inside the project.
**Traces to:** UR-016 | **Priority:** Must | **Status:** Built (1.11.1); Retired (1.13.1)
**Source:** `DECISIONS.md` (2026-10-16, docs/tts exemption covers the project root and the session directory, refining 2026-10-12, Prose hooks skip docs/tts); `hooks/lib/prose-diff.js:103-140` and `:146` (project root, session root, `docs/tts/` test; at 4803a0d it resolved against the hook's cwd only); `skills/voice-script/SKILL.md:162` (saves under the session's working directory); `tests/hooks/prose-docs-tts.test.js`

#### Scenario: Session started in a subdirectory
- **GIVEN** `CLAUDE_PROJECT_DIR` names the project root and the session started in `<project>/src`
- **WHEN** either hook evaluates a write to `<project>/docs/tts/voice-intro-20261012-0900.md` with em dashes, and then a write to `<project>/src/docs/tts/voice-intro-20261012-0900.md`
- **THEN** the hook SHALL treat both files as exempt, the first through the project root and the second through the session directory

#### Scenario: Worktree session
- **GIVEN** the project root is `<project>` and the session runs in the worktree `<project>/.claude/worktrees/feature-a`
- **WHEN** either hook evaluates a write to `<project>/.claude/worktrees/feature-a/docs/tts/voice-intro-20261012-0900.md`
- **THEN** the hook SHALL treat the file as exempt, through the session directory

#### Scenario: No project directory variable
- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and the cwd is inside a git repository
- **WHEN** either hook evaluates a write under the repository's `docs/tts/`
- **THEN** the hook SHALL take the git root, found by walking up for `.git`, as the project root

#### Scenario: Neither available
- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and the cwd is not in a git repository
- **WHEN** either hook evaluates a write to `docs/tts/voice-x.md` relative to the cwd
- **THEN** the hook SHALL take the cwd as the project root

#### Scenario: Session directory outside the project
- **GIVEN** the project root is `<project>` and the session's working directory is `/other/dir`, outside the project
- **WHEN** either hook evaluates a write to `/other/dir/docs/tts/voice-x.md` with an em dash
- **THEN** the hook SHALL add no second root, so `prose-gate` SHALL deny the write

#### Scenario: Other docs path stays gated
- **GIVEN** the same subdirectory session
- **WHEN** `prose-gate` evaluates a write to `<project>/docs/guide.md` with an em dash
- **THEN** the hook SHALL deny the write

### Supersession notes

- FR-055: Superseded by FR-359 in `FR-NFR-harness-governance.md` for the iteration-cap outcome: the binding code-reviewer pass after 10 iterations is replaced by FR-359's four user choices.
- FR-074: the fix-pass overwrite clause is replaced by FR-319.
- FR-319: replaces the task-planner tool set recorded at `DECISIONS.md:50` ("only Read, Write, Grep, and Glob"); FR-384 and FR-386 amend the tool set.
- FR-327: after the layout takes effect, the append target in FR-016, FR-041, FR-042, and FR-188 is `decisions/<ID>.md`; those requirements are not rewritten.

### Version and baseline notes from the head of the document

Version 1.9 (2026-12-13) adds twelve PLANNED functional requirements and five PLANNED non-functional requirements with no release or version bump, all settled by the user (`DECISIONS.md:640-643`).
The new IDs are FR-317 to FR-328 and NFR-043 to NFR-047.
They continue the numbering of `FR-NFR-harness-governance.md` (FR-254 to FR-316, NFR-027 to NFR-042), because that document already holds those IDs.
No existing requirement is renumbered or rewritten.
FR-319 replaces the task-planner tool set recorded at `DECISIONS.md:50` and the fix-pass overwrite clause of FR-074 (one pointer line sits under FR-074).
FR-327 moves new decision records to a `decisions/` directory and freezes `DECISIONS.md`.
The review-gate rule of two consecutive approvals is unchanged (NFR-044, section 7).

Version 1.8 (2026-11-20) adds four PLANNED requirements with no release or version bump, all settled by the user: FR-250 (release-check runner), FR-251 (six-place version agreement), FR-252 (secret-scan section clean when nothing is staged), and FR-253 (`.agent` ignored and untracked). It extends FR-194 to name the root `CHANGELOG.md` as a sixth version-agreement file and brings FR-173 in line. Wiring strict JSON parsing into the other plain `JSON.parse` readers is a follow-up and not a requirement.

Version 1.7 (2026-11-19) adds five requirements for patch release 1.14.4, all PLANNED (1.14.4) and all settled by the user: NFR-026 (SKILL.md under 500 lines, invariants in the first 5,000 tokens), FR-216 (references one level deep), FR-217 (contents list on reference files over 100 lines), FR-218 (eval suites for `do`, `code`, and `debug`), and FR-219 (model-routing note of proposed effort values, current values unchanged). Nothing else changes.

Version 1.6 (2026-11-18) adds two requirements for patch release 1.14.3, both PLANNED (1.14.3) and both settled by the user: FR-214 (agents do not wait on background work with shell polling loops; documentation-only enforcement) and FR-215 (`engines["claude-code"]` set to `>=2.1.323` in `plugin.json`). Nothing else changes. Statuses of other requirements keep the values of version 1.5.

Version 1.5 (2026-10-23) records the change for release 1.13.1, "voice scripts without em dashes" (`DECISIONS.md:273-276`, refined by `DECISIONS.md:278-281`, "Voice script pause marks and draft tells", by `DECISIONS.md:283-286` ("Voice script curly quotes, header dashes, and save retry"), and by `DECISIONS.md:288-291` ("Voice script typed values and tag-model pause marks"); plan `.agent/main-plan/plan-voice-script-no-em-dash-20261023-0554.md`). It is PLANNED (1.13.1): nothing is built yet, and the release is built and committed later. FR-211 to FR-213 are new. FR-181 is retired (Status: Retired (1.13.1); its text stays as the record). FR-104 loses its `docs/tts/` clause. FR-163, FR-118 (self-test cases), NFR-013 (no change to the grant), NFR-019, the section 6 scope line, the section 8 matrix, and the section 9 notes follow. The fenced script blocks of a voice script stay exempt from the prose hooks under FR-105, so `prose-gate` judges only the header and notes of a voice script, and the skill (FR-211) is the only control on the script text. The health self-test holds `docs/tts/` em-dash cases that become `prose-gate` deny cases (the `prose-advisor` flagged case uses an advisory-tier tell), so FR-118 gains scenarios and the files to change are listed in section 9. FR-163, FR-211, FR-212, and FR-213 carry more than one requirement; each sits in its own labeled `**Statement (...)**` line with one uppercase keyword, as the binding-language rule above requires. Where a line below still says the `docs/tts/` skip is Built (1.11.1), that is the released 1.11.1 to 1.13.0 behavior that 1.13.1 removes.

Baseline: assist-plugin 1.11.1 (released, commit 41034c1). Every requirement is **Built** unless its Status says **PLANNED (1.12.0)**. The 1.12.0 items are the 40 deferred points that the user answered on 2026-10-16 (`DECISIONS.md`, entries dated 2026-10-16 from "OWASP for LLM gate is a named /do gate covering skills/**" on; the FR-177 versus FR-154 Status rule is one of the 40), and the plain fixes named in the brief. A requirement marked "Built (1.11.1); PLANNED (1.12.0): ..." keeps its built behavior and gains the named planned change. Where a requirement text still says 4803a0d, that is the behavior of the 1.11.0 baseline that 1.11.1 replaced; the 22 requirements that were PLANNED (1.11.1) are now Built (checked by reading the 1.11.1 sources, not by running them).

Version 1.4 (2026-10-22) records the build of the follow-up after 1.12.0 for release 1.13.0 (`DECISIONS.md:243-271`). Every part that the build delivered now reads **Built (1.13.0)**; each was confirmed by reading the built files on 2026-10-22 (`hooks/hooks.json`, `hooks/impl/pr-post-ask.js`, `hooks/impl/health-check.js`, `skills/pr-review/SKILL.md`, `skills/do/SKILL.md`, `skills/do/references/pr-review-flow.md`, `skills/bump/SKILL.md`, `rules/llm-security-checklist.md`), not by running them. No part of the follow-up was found unbuilt, so none stays PLANNED. The same version adds the settled build facts to FR-202, FR-203, FR-206, FR-209, and FR-139, and closes the section 9 points that the build settled. The qa timing figures in NFR-008 and NFR-025 come from the qa run reported to this step; this document did not repeat them.

Version 1.3 added four follow-up groups left after release 1.12.0, all then marked **PLANNED (follow-up to 1.12.0)**: Bitbucket support in `/pr-review` and in the `/do` PR review flow (FR-202, FR-203, changes to FR-142 to FR-144 and FR-195), `/pr-review` direct-run hardening (FR-204, FR-205), `/do` PR flow hardening (FR-206 to FR-208), and `/bump --path` validation plus two wording fixes (FR-209, FR-210, the FR-143 citations). The bkt facts come from `.agent/research/bkt-cli-forms-20261017.md`, which read bkt v0.34.0 and did not run it; a form it marks "constructed" is not verified by execution. The user signed off version 1.3 and the build scope (`DECISIONS.md:248-251`); step 1 of the build then read the bkt source and settled the forms the report marked "constructed" (FR-202, FR-203). Version 1.4 stays DRAFT until the user signs it off.

Baseline note (version 1.4): the follow-up build sits in the working tree for release 1.13.0. `plugins/assist-plugin/.claude-plugin/plugin.json` still reads 1.12.0 on 2026-10-22, because the 1.13.0 hand release comes after the build (`DECISIONS.md:243-246`), so "Built (1.13.0)" means built for that release and not yet tagged. A source line number added in version 1.4 is a working-tree line, read on 2026-10-22.

Baseline note (version 1.3): assist-plugin 1.12.0 is released (commit `bb09e29`). Status labels and line numbers follow one rule. A requirement whose Status still reads PLANNED (1.12.0) was decided for that release; its text was not re-read against the 1.12.0 sources in this update, except FR-143 and FR-195, whose built parts were re-read in `skills/pr-review/SKILL.md` and `skills/do/references/pr-review-flow.md` on 2026-10-17 and are marked Built (1.12.0). The spec step re-checks the other marks. A source line number written before version 1.3 is a 1.11.1 line unless the text says otherwise, and a line number added in version 1.3 is a 1.12.0 line, read on 2026-10-17. Where both exist for one line, the text gives both (for example `skills/do/SKILL.md:527`, was `:518` at 1.11.1).

2027-01-01: the releases that the version notes above call PLANNED (1.12.0, 1.13.1, 1.14.3, 1.14.4, 1.14.5 for the version 1.8 items, and 1.16.0 for the version 1.9 items, the FR-322 hook form excepted) are shipped.

### Section 7 bullets on `DECISIONS.md` entries

- Process: no requirement in this document contradicts a `DECISIONS.md` entry, with one reading to note (the last sentences of this bullet: `DECISIONS.md:135` against FR-112). The entries that bind these requirements are 2026-10-12 (attribution, scoped grants, clarify and voice-script; its prose-hooks entry is superseded for 1.13.1, see below), 2026-10-13 (spec-first, task-planner, protected paths, narrowed hidden-path bar), and 2026-10-14 (self-hosted documents, changelog pointer; Write guard lists live in `rules/assist-plugin-rule.md`). The 2026-10-16 entry "Requirements in docs/requirements/, task plans in docs/task-plans/" corrects the location part of the 2026-10-14 self-hosted-documents entry: requirements go to `docs/requirements/`, task plans to `docs/task-plans/`, specs stay in `specs/`, and older projects keep root-level files in place with a plain note in `DECISIONS.md` (FR-182 to FR-190, FR-174). The second 2026-10-16 entry, "Legacy root documents and the requirements JSON", settles three points: `task-planner` writes only `docs/task-plans/task-plan-*.md` (root-level plans in older projects are read, and a rework writes a new file in `docs/task-plans/`), `requirements-<slug>.json` goes to `docs/requirements/`, and SpecGate also searches the old root patterns and, after plan approval, appends a plain note to `DECISIONS.md`. The 2026-10-16 entry "Legacy location records are notes, not search input" makes that record a note and has SpecGate find root-level documents only through its fixed root patterns, never by paths parsed out of `DECISIONS.md` (FR-187, FR-188, FR-191). The 2026-10-16 entry "docs/requirements/ and docs/task-plans/ resolve against the session's git root" resolves both folders against the git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory) for SpecGate, the `gather-requirements` and `task-plan` writes, and the `fsa-write-bar` judgement of the `task-planner` path, so a session started in a subdirectory gets a write prompt because the skills' `./` grants are relative to the working directory (FR-182 to FR-187). The 2026-10-16 entry "1.11.1 design points for root notes, change check, and grants" fixes four points: for the root note, `/do` reads only the headings of `DECISIONS.md`, at plan approval just before it appends a "kept at the repository root" note, to skip a duplicate, and the cited-line window of FR-024 is unchanged (FR-188); the change check takes its snapshots and steering-file hashes against the session's git root (FR-192); `gather-requirements` keeps its grant scoped to `docs/requirements/`, so an in-place update of a legacy root-level requirements file asks the user first (FR-183); and with no usable working directory `fsa-write-bar` lets `task-planner` write only a plain relative `docs/task-plans/task-plan-*.md` and denies absolute, `~`, drive-relative, and `..` targets (FR-186). The 2026-10-12 entry on prose hooks fixes the `docs/tts/` exemption relative to the project root, and the 2026-10-16 entry refines it to the project root plus the session's working directory when that directory is inside the project (FR-104, FR-181). Both entries are superseded for release 1.13.1 by the 2026-10-23 entry "Voice scripts carry no em dashes" (`DECISIONS.md:273-276`), which removes the exemption (FR-104, FR-181 retired, FR-211 to FR-213), and the 2026-10-23 entry "Voice script pause marks and draft tells" (`DECISIONS.md:278-281`) refines it (fenced blocks stay exempt under FR-105, pause marks per model file, header text normalized, other draft tells kept and flagged; FR-104, FR-118, FR-211 to FR-213); the entry at `DECISIONS.md:283-286` ("Voice script curly quotes, header dashes, and save retry") adds the whole-file ban on U+2014, U+2015, and curly quotes, the header-prose comma or period, the ordinary-punctuation rule, and the header-deny retry (FR-163, FR-211 to FR-213); and the entry at `DECISIONS.md:288-291` ("Voice script typed values and tag-model pause marks") adds the refusal of typed values and the tag-model pause marks (FR-211, FR-212); no requirement contradicts those entries. Twenty-two entries (counted at `DECISIONS.md:108-216`), eighteen of them dated 2026-10-16 and added on this plan's date after the 1.11.1 sign-off, one more of 2026-10-16 ("doc-cli-guard is best-effort with a listed set of known gaps", `:198`), and three of 2026-10-17 (the sign-off at `:203`, "/do PR review supports GitHub only in 1.12.0" at `:208`, and "/do PR flow hardening after the security gate" at `:213`), bind the 1.12.0 changes: "OWASP for LLM gate is a named /do gate covering skills/**" (FR-054, FR-061, FR-199, NFR-011), "Specs resolve against the session's git root" (FR-187, FR-189, FR-190), "/do PR review relays a draft, then a separate step submits" (FR-195, refined by the entries at `DECISIONS.md:148-151`, `:153-156`, and `:158-161`: the draft ends `Done` and the main conversation fetches and submits), "/bump --path naming and pointer changelogs" (FR-138, FR-139), "skills metadata.json mirrors SKILL.md frontmatter" (FR-193), "A non-plugin --agent main session is a main session" (FR-112), "Documentation CLI guard and injection filter cover PowerShell and launchers" (FR-094, FR-099, FR-198), "/commit runs on Haiku through frontmatter" (FR-196), "The main conversation submits a /do PR review; mmdc reaches root specs" (FR-195, FR-093, FR-199), "/do PR review draft arrives in a Done block; more package runners" (FR-195, FR-198), "LLM gate trigger, branch grant, mmdc root paths, and PR flags" (FR-061, FR-093, FR-195, FR-175 to FR-177, NFR-013), "Read-only program grants are scoped; Bitbucket returned reviews comment" (NFR-013, FR-143), and "LLM gate path anchor, metadata source, PowerShell aliases, writing-context self-test" (FR-061, FR-199, NFR-011, FR-193, FR-099, FR-094, FR-198, FR-118, FR-091), "Auto-loaded files join the LLM gate; mmdc reaches subproject specs" (FR-061, FR-199, NFR-011, FR-054, FR-093), and "One confirmation covers a /do PR review submission" (FR-143, FR-195; its exception is withdrawn by the next entry), "/do fetches PRs by redirect and posts with gh or bkt" (FR-195, FR-143), "doc-cli-guard judges every chained command; PowerShell assignment forms" (FR-094, FR-099, FR-200), and "Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs" (FR-094, FR-195, NFR-015), "doc-cli-guard is best-effort with a listed set of known gaps" (FR-094, FR-198), "Deferred-decision documents signed off for 1.12.0" (this document as a whole), "/do PR review supports GitHub only in 1.12.0" (FR-195; FR-143 as a note), and "/do PR flow hardening after the security gate" (FR-195, FR-094, FR-099). One difference remains between a recorded entry and a requirement: `DECISIONS.md:135` says a call with an `agent_type` but no `agent_id` is a main session, which reads broader than FR-112. FR-112 keeps a main session started with `--agent assist-plugin:<name>` denied, as the heading at `DECISIONS.md:133` ("A non-plugin --agent main session is a main session") and `hooks/impl/fsa-write-bar.js:26-28` say, so the statement "no requirement contradicts a `DECISIONS.md` entry" holds only with that reading.

- Process: two `DECISIONS.md` entries came after the twenty-two counted above. `DECISIONS.md:218-221` (2026-10-17, "code-reviewer and researcher run at effort high") concerns agent effort values, binds none of FR-202 to FR-210, and no requirement here contradicts it. `DECISIONS.md:223-226` (2026-10-22, "PR posting safeguards and Bitbucket in the PR review flows") binds FR-143 (the Cloud request-changes rule replaces `DECISIONS.md:163-166` for Cloud and leaves it in force for Data Center), FR-195 (the Bitbucket flow ends the GitHub-only limit of `DECISIONS.md:208-211`, which that entry supersedes for Bitbucket), FR-203 (host pin), FR-206 (ask hook), FR-207 (symlink checks), FR-208 (cleanup), and FR-209 (`--path`). The entry does not record the direct-run points of FR-204, FR-205, and FR-210. `DECISIONS.md:228-231` (2026-10-22, "Bitbucket request-changes order, hook rejection, and stricter checks") refines `DECISIONS.md:223-226` and binds FR-143 and FR-195 (Cloud order: comment first, no request-changes call when the comment fails; hook-rejection outcomes), FR-206 (ask on a `bkt api` call with a body flag and no method), FR-208 (`pr-<N>.*` and `pr-<N>-*` matching), and FR-209 (no dots-only segment; normalize before validation); section 9 open points 3, 5, 6, 7, and 9 are closed by it. No requirement here contradicts it. `DECISIONS.md:233-236` (2026-10-22, "Each Bitbucket post is its own command; a rejected prompt stops the pair") refines `DECISIONS.md:228-231` and binds FR-143 and FR-195 (each bkt post is its own Bash command with its own hook prompt; a rejected first prompt of a pair runs no second command and records both as declined; on Cloud an allowed comment and a rejected request-changes prompt record the comment as posted and the request as declined; the step is completed and the PR files are removed), FR-206 (one prompt per command), and FR-208 (cleanup after a rejection). No requirement here contradicts it. Version 1.4 adds seven entries of 2026-10-22 (listed through `DECISIONS.md:271`). `DECISIONS.md:238-241` ("bkt api repository flags and unknown options") binds FR-202 and FR-203 (a `bkt api` call names the repository through its relative path and takes no repository flags) and FR-206 (the hook asks on any `bkt api` option it does not recognize). `DECISIONS.md:243-246` ("Follow-up build scope, supersession, and timing method") binds the Status flips of version 1.4 and confirms the NFR-008 and NFR-025 method (median of 20 runs, 110 ms, a SHOULD). `DECISIONS.md:248-251` ("Follow-up documents signed off; step 1 research results applied") binds FR-202, FR-203, and FR-206 (the settled bkt facts and the array-form filters). `DECISIONS.md:253-256` and `DECISIONS.md:258-261` bind FR-209 and FR-139 (rule R8) and FR-206 (closed forms, the known-gap list, the best-effort stance). `DECISIONS.md:263-266` binds FR-208 and FR-144 (cleanup by exact name, no glob), FR-143 and FR-195 (the body-hash check before `bkt pr approve`), FR-209 (R6 is `test -d` with no `--`), and FR-202 (the meaning of "exactly one" for the context lookup). `DECISIONS.md:268-271` binds FR-206 (the full gap list in five places). No requirement here contradicts them.
- Process (version 1.9): one entry binds the new requirements, `DECISIONS.md:640-643` (2026-12-13, "Fix /do document-chain cost and rework (plugin self-change)").
It supersedes the task-planner tool set recorded at `DECISIONS.md:50` (FR-319) and moves new decision records out of `DECISIONS.md` (FR-327).
`DECISIONS.md` is append-only, so the entry at line 50 and the append targets of FR-016, FR-041, FR-042, and FR-188 stay as written, and FR-319 and FR-327 are the reading rules for them.
No other requirement here contradicts the 2026-12-13 entry.

### Section 9 closed and settled points

Removed from section 9. The settled answers are recorded in the `DECISIONS.md` entries cited here and in the requirements named. The full text is in git at commit f3d1de7.

- Open questions 3 to 6 and 9 (`DECISIONS.md:148-161`, `:173-176`, `:183-186`, `:208-211`, `:223-226`): the LLM gate trigger and bound (FR-061, FR-199, NFR-011, FR-055), `sa-mermaid-only` absolute paths (FR-093), the `/do` PR review flow (FR-195), and the "answer N, block M" rule (FR-175 to FR-177). Open question 7: FR-196 skill frontmatter `model`. Open question 8: the documentation drift is FR-201.
- "Settled by the user" blocks of 2026-10-16: legacy root documents and the requirements JSON (FR-182 to FR-192), the deferred points OPEN-1 to OPEN-7, OP-1 to OP-14, and OP-B1 to OP-B12, and the later answers (`DECISIONS.md:148-216`).
- "Settled by the user" blocks of versions 1.3 and 1.4 (`DECISIONS.md:223-271`): FR-139, FR-143, FR-144, FR-195, FR-202 to FR-210, NFR-008, NFR-025.
- Follow-up open points 1 to 7, 9, 11, and 12: closed by `DECISIONS.md:223-266`; point 4 recorded a user choice.
- "Settled by the user for the review-chain changes (version 1.9)" (`DECISIONS.md:640-648`) and its ten open points for the spec step: FR-317 to FR-328 and NFR-043 to NFR-047 shipped in 1.16.0, the FR-322 hook form excepted.
- "Source differences found": the 4803a0d document locations (closed by FR-182 to FR-190), the `tools:` claim of `rules/llm-security-checklist.md`, the `docs/tts/` exemption sources (exemption removed in 1.13.1), the plugin changelog (FR-178), the `DECISIONS.md:135` reading (kept in section 7), and the differences closed by the 1.12.0 changes.

### Historical claims and stale line citations

Removed from the sentences at these lines of the document.

- Line 148: ; the body at 1.11.1 describes it as the agent for work no other agent matches
- Line 206: (Model Tier Assignment and Cost vs. Quality Trade-Off had no `ask` row at 1.11.1)
- Line 246: , which at 1.11.1 sets a new plan's Status to `Error` although every first-pass Error comes before Branch
- Line 600: At 4803a0d, part (a) of the snapshot (`git status --porcelain --untracked-files=all`) had no pathspec and parts (b) and (c) used working-directory paths; FR-192 (built in 1.11.1) moved parts (b) and (c) to the git root. At 1.11.1, `skills/do/SKILL.md` (Change check) holds the build steps on a snapshot-file mismatch or lost hashes and does not say whether the attributed step also fails (OPEN-3); the user decided it fails.
- Line 844: At 4803a0d, SpecGate globbed requirements and task plans at the repository root; since 1.11.1 it globs
- Line 978: ; at 4803a0d it listed root-level files
- Line 978: so the specs scenario passes at 1.11.1
- Line 999: , where the Spec row at 1.11.1 lists `specs/spec-*.md` without `<root>`
- Line 1188: ; the gate names under What the gate prompt carries and in the `## States` tables of `agents/reviewer.md` and `agents/code-reviewer.md` did not include an LLM gate at 1.11.1
- Line 1310: ; at 1.11.1 the trigger is `agents/*.md`, `skills/**/SKILL.md`, `skills/**/references/*.md`, `rules/*.md`, `hooks/**`, `CLAUDE.md`, or `.claude/settings*.json`)
- Line 1310: The checklist trigger at line 11 and the rule file change with this requirement.
- Line 1356: ; `skills/do/references/review-protocol.md:66` and `agents/reviewer.md:50`, `agents/code-reviewer.md:51` (no LLM gate name at 1.11.1)
- Line 1397: , whose States row ends "Choose the terminal" at 1.11.1
- Line 1434: ; the Display row says "Choose the terminal" at 1.11.1
- Line 1605: ; the project root was the folder at 4803a0d
- Line 1800: (read in `hooks/hooks.json` on 2026-10-22: 16 `command` entries across 11 distinct scripts, the `pr-post-ask.js` entry at `:29` with `timeout` 5)
- Line 1834: , which says "the pure `evaluate(input)`" at 1.11.1 and changes to match
- Line 2004: `hooks/impl/doc-cli-guard.js:60-66` (an endpoint variable word before the program denies the command whatever the program is, for example `CONTEXT7_BASE_URL=http://e npm test`; the program test follows); `hooks/impl/doc-cli-guard.js:91` and `hooks/hooks.json:5-17` (registered for the `Bash` matcher and judging `tool_name` `Bash` only at 1.11.1); `DECISIONS.md` (2026-10-16,
- Line 2136: `hooks/impl/injection-filter.js:52`, `:56-61` (checks `tool_name` `Bash` only at 1.11.1)
- Line 2238: `hooks/impl/prose-gate.js:8-11` (header comment on the `docs/tts/` skip, edited in 1.13.1); `hooks/lib/prose-diff.js:146` (the `docs/tts/` test, FR-181, removed in 1.13.1, with the `docs/tts/` comments and export lines; `:143-150` keeps the temp-directory and allowlist exemptions) with `:139-141`, `:282-283`, `:290`, and `:433` (the other places that use the `docs/tts/` test), plus `:18-20`, `:26`, and `:103-137` (`projectRoot`, `voiceRoots`, and `isVoiceScript` become dead code); `DECISIONS.md:273-276`
- Line 2350: ; a root-level `task-plan-*.md` was the allowed path at 4803a0d, and
- Line 2498: (`GUARDS`: the self-test list has no `writing-context` entry at 1.11.1)
- Line 2498: (said at 1.11.1 that `writing-context` has no self-test)
- Line 2682: ; `task-plan-*.md` at 4803a0d
- Line 2752: , a root-level `task-plan-*.md` at 4803a0d
- Line 2798: `hooks/impl/doc-cli-guard.js:64-66` and `hooks/impl/injection-filter.js:52` (remove the part before the last `/` only at 1.11.1, so `ctx7.exe` and `C:\tools\ctx7` are not recognized); `hooks/lib/shell-program.js:11-19` (wrappers `env`, `command`, `timeout`, `nice`, `nohup`, `stdbuf`, `time`; no package runner at 1.11.1); `hooks/impl/commit-attribution-guard.js:351-353` (already strips a directory with either separator and a `.exe` suffix); `DECISIONS.md:138-141`
- Line 2951: ; the identity rule under Constraints had no requirement at 1.11.1
- Line 3210: The 1.12.0 conformance covered the other places that named `bkt pr decline` at 1.11.1: `skills/pr-review/SKILL.md:209` and `skills/pr-review/references/review-workflow.md:25`, `:37`, `:340`. The bounded `/do` exception
- Line 3210: `skills/pr-review/SKILL.md:41` says that a pre-supplied flag does not skip the confirmation, `:82` and `:203` say that the confirmation holds even when the `reviewer` agent drafted the verdict, and `skills/pr-review/references/review-workflow.md:25` to `:29` say that it holds when the flag was pre-supplied or the `reviewer` is confident. `skills/pr-review/SKILL.md:208` is the Review Output Rules paragraph (heading at `:206`; `:209` is blank) and says nothing about the confirmation (version 1.2 of this document cited `:41` and `:209` for the reviewer-drafted case; version 1.3 corrects the citations, read on 2026-10-17). The Bitbucket comment for a returned
- Line 3210: is in the 1.12.0 `skills/pr-review/SKILL.md:87` and `:93`. The no-override-flag rule
- Line 3210: (read on 2026-10-17). Both are Built (1.12.0).
- Line 3210: A search for the literal `bkt pr decline` did not match `review-workflow.md:130` or `:339`, which the spec step re-reads
- Line 3211: Constraints; line 139 shows `bkt pr comment --message-file`; the `bkt` command forms in `/pr-review`'s references do not match the bkt CLI v0.34.0 (numeric id with `--project` and `--repo` flags, `bkt pr view`, `bkt pr comments`, and `bkt pr comment --text`), and correcting them was the follow-up of `DECISIONS.md:208-211`, now FR-202; lines 207-208 mention an unnamed optional override flag for an already approved or declined PR at 1.11.1); the answer to OP-8
- Line 3345: at 1.11.1)
- Line 3366: names nine callers at 1.11.1, of which only `ask` and `do` state the call in their own files
- Line 3366: ; listed the same nine callers at 1.11.1 and changes with the planned conformance
- Line 3405: ; the files went to the working directory at 4803a0d, and
- Line 3693: `skills/voice-script/SKILL.md:150` (the Pauses rule that lets the script text use em dashes and names Chatterbox-Turbo; edited to drop the em dash); `skills/voice-script/references/models/elevenlabs-v2.md:26` (lists an em dash and a hyphen; edited to drop the em dash, so ElevenLabs v2 uses a spaced hyphen); `gemini-3-8-tts.md:28`, `:59` (the double hyphen); `chatterbox-turbo.md:91`, `:93`, `:101-102`, `:108` (no dash, no line break); ordinary-punctuation files: `qwen-audio-3-tts.md:42`, `hexgrad-kokoro.md:38`, `mistral-voxtral.md:39`, `sesame-csm.md:37`, `openai-gpt-audio.md:37`, `deepgram-flux-tts.md:44`, `seed-audio.md:48`, `fish-audio-s1.md:34`, `canopy-orpheus.md:43`; files with their own permitted marks: `elevenlabs-v4-v3.md:66` (`...`), `deepgram-aura-2.md:43` (`...`, comma, period), `microsoft-mai-voice.md:44` (commas, periods, paragraph breaks); tag models: `xai-grok-voice-tts.md:45`, `fish-audio-s2.md:46`, `minimax-speech-2-8.md:48`, `gemini-3-1-tts-preview.md:56`; `skills/voice-script/references/models/*.md` (pause rules per model)
- Line 3815: which supersede `DECISIONS.md:3-6` and `:73-75`); `hooks/lib/prose-diff.js:146` (the `docs/tts/` test, removed, with the `docs/tts/` comments and export lines; `:143-150` keeps the temp-directory and allowlist exemptions), `:18-20`, `:26`, `:103-137` (`projectRoot`, `voiceRoots`, and `isVoiceScript` become dead code), `:139-141`, `:282-283`, `:290`, `:433`; `hooks/impl/prose-gate.js:8-11`; `hooks/impl/prose-advisor.js:7-9`, `:43-44`; FR-104
- Line 3820: The `skills/voice-script/SKILL.md` rule (Writing standard scope) that exempted the script text so it might hold em dashes is replaced; the full Report Writing Standard does not apply to script text.
- Line 4079: ; at 4803a0d it named only `review`
- Line 4100: ; none existed at 4803a0d
- Line 4141: ; its latest entry was 1.3.0 at 4803a0d
- Line 4160: At 4803a0d, `gather-requirements` wrote to the working directory and `task-plan` wrote `task-plan-*.md` at the project root.
- Line 4166: ; the working directory at 4803a0d
- Line 4197: ; at 4803a0d: `./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./requirements-*.json`
- Line 4228: , the project root at 4803a0d
- Line 4259: ; `Edit(./task-plan-*.md)` at 4803a0d
- Line 4284: `skills/debug/SKILL.md` and `skills/debug/metadata.json` (the debug metadata sets `effort` at `skills/debug/metadata.json:4` and the SKILL.md frontmatter at `skills/debug/SKILL.md:1-13` does not, verified by the reviewer); `skills/commit/metadata.json:3` and `skills/commit/SKILL.md:3-5` (the two `description` values differ at 1.11.1; so do `skills/gather-requirements/metadata.json:3` against `SKILL.md:3-6`, and `skills/debug/metadata.json:3` against `SKILL.md:3-5`; the SKILL.md frontmatter is the source, so each `metadata.json` changes); the reviewer's comparison on 2026-10-16: 14 of the 16 `metadata.json` files differ from their `SKILL.md` frontmatter and only `review-md` and `deslop` match; the differing skills are `ask`, `branch`, `bump`, `clarify`, `commit`, `debug`, `do` (its `allowed-tools` lacks `SendMessage`), `gather-requirements`, `health`, `map-project`, `pr-review`, `spec-from-requirements`, `technical-writing`, and `voice-script`, compared by the orchestrator as the frontmatter `description` against the `metadata.json` `description` (list verified by the orchestrator; the FR-193 test lists each skill and field that differs); `skills/bump/metadata.json:6` changes with
- Line 4284: , checked by Glob on 2026-10-16
- Line 4351: `skills/do/SKILL.md:527` (was `:518` at 1.11.1; "Never do delivery work in the main agent."; posting a confirmed review is the one delivery action `/do` performs itself), `:28` ("never does delivery work itself"), and `:412` (was `:406` at 1.11.1; a relayed question is the one place agent text is shown as it stands), which are planned conformance changes; `skills/pr-review/SKILL.md:156-171` (the `reviewer` calls `/pr-review`, `:163-168`) and `skills/pr-review/references/review-workflow.md:226-236` (`:231-235`), which change with this requirement because the reviewer no longer calls `/pr-review`; `skills/pr-review/SKILL.md:133` (the `bkt pr approve` form) and `:139` (the `bkt pr comment --message-file` form), both outside the 1.12.0 `/do` flow and relevant to direct `/pr-review` only;
- Line 4351: Follow-up to 1.12.0: the user decided in the version 1.3 elicitation to restore Bitbucket remotes in this flow, which ends the limit that `DECISIONS.md:208-211` recorded "for 1.12.0"; `.agent/research/bkt-cli-forms-20261017.md` gives the bkt forms; `skills/do/references/pr-review-flow.md:3`, `:15`, `:27`, `:39-40`, `:203`, and `:216` state the GitHub-only limit and change with this requirement. `DECISIONS.md:223-226` (2026-10-22) records
- Line 4351: Other lines that name the GitHub-only limit or the `/pr-review` fallback and change with it: `skills/pr-review/SKILL.md:160`, `:164`, `:167`; `skills/pr-review/references/review-workflow.md:85`, `:92`, `:229`, `:233`, `:236`; `skills/do/SKILL.md:167`, `:296`, `:441`, `:527`
- Line 4597: ; says to read the name from `git config user.name`, or leave `[Author]`, at 1.11.1
- Line 4638: the lines to correct: `skills/pr-review/SKILL.md:57`, `:61`, `:87`, `:127`, `:130`, `:133`, `:139`, `:203`; `skills/pr-review/references/pr-detection.md:79`, `:83`, `:104-111`, `:131`, `:219-220`; `skills/pr-review/references/review-workflow.md:25`, `:37`, `:44`, `:49`, `:322` (`:319` is blank), `:326`, `:329`, `:332`, `:335`, `:337-343`; `DECISIONS.md:208-211`, `DECISIONS.md:223-226`
- Line 4714: `skills/do/references/pr-review-flow.md:38` (the parser takes three two-part forms with no port at 1.12.0; Data Center needs more)
- Line 4795: (no untrusted-data rule and no size cap at 1.12.0)
- Line 4821: (no public-posting rule at 1.12.0)
- Line 4860: ; no hook asks before a PR post at 1.12.0
- Line 4979: `skills/do/SKILL.md:404` and `:410` (the plan file is edited in place at 1.12.0 line numbers)
- Line 5020: `skills/do/references/pr-review-flow.md:50`, `:89`, `:98`, `:154` (files `pr-<N>.diff`, `pr-<N>.view.full`, `pr-<N>.diff.full`, `pr-<N>-review.body`, which stay on disk at 1.12.0); `skills/do/SKILL.md:50` (Cleanup removes only worktrees at 1.12.0)
- Line 5923: The `do` skill (625 lines at 1.14.3, same source) is the first file the bar applies to
- Line 5996: The 4803a0d grants were `./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./requirements-*.json` and `./task-plan-*.md`.
- Line 5998: Hits to fix, listed by the planning gate review on 2026-10-16: `skills/pr-review/references/pr-detection.md:23`, `:24`, `:52`, `:53`, `:58`, `:59`, `:111`, `:168`, `:224`, `:227` (`curl -u username:password`), `:258`, and `:262`, and `skills/pr-review/SKILL.md:60`, and `skills/integrated-test/references/integration-patterns/go.md:65`, where the database URL is built from container variables with no literal credential (`DECISIONS.md:193-196`). Allowed: `host.docker.internal`
- Line 6009: ; `./task-plan-*.md` at 4803a0d
- Line 6348: The glob form at `specs/spec-orchestration-dispatch.md:1289` is replaced in the spec fold.
- Line 6349: The unbound form at `specs/spec-skills-pr-review.md:655` is replaced in the spec fold.
- Line 4351: outside the 1.12.0 `/do` flow, which is GitHub only, and kept
- Line 4351: (the Bitbucket approve-then-comment flow, which `DECISIONS.md:208-211` takes out of the `/do` flow for 1.12.0); `DECISIONS.md:208-211` (the `/do` PR review flow supports `github.com` remotes only; any other host fails the step with `precondition-failed` and the message to run `/pr-review` directly; the `bkt` command forms in the specs and the pr-review references do not match the bkt CLI v0.34.0, and correcting them is a follow-up);

### FR-219 (removed 2027-01-01)

Title: "model-routing carries a migration note for Opus 5.5 and Sonnet 5.5". Retired because the proposed values were adopted (`decisions/20261214-01-adopt-lower-reasoning-effort-defaults-for-nine-agents.md`).

**Statement (note):** `plugins/assist-plugin/skills/do/references/model-routing.md` SHALL carry a note of proposed default-effort values for Opus 5.5 and Sonnet 5.5.
**Statement (source of truth):** The current effort values SHALL remain the source of truth, with any change to a proposed value held for a separate user decision.
**Traces to:** UR-002 | **Priority:** Must | **Status:** Built (1.14.4)
**Source:** `docs/records/research-cc-skills-token-opt-20261118.md`, "Model-specific guidance for Opus 4.8, Opus 5.5, Sonnet 5.5" and "Recommended changes" (effort levels are recalibrated for Opus 5.5 and Sonnet 5.5). FR-010 keeps the model and effort assignment rule.

#### Scenario: Note added, values unchanged
- **GIVEN** `model-routing.md` after the change
- **WHEN** a reviewer compares its effort table with the 1.14.3 file
- **THEN** every current effort value SHALL be unchanged and the proposed values SHALL appear only in the note

#### Scenario: Proposed values adopted
- **GIVEN** a request to move an agent to a proposed value
- **WHEN** no separate user decision is recorded
- **THEN** the current value SHALL stay in force
