# assist-marketplace-plugin

Claude Code marketplace hosting `assist-plugin`, a token-optimized software development plugin that orchestrates specialized agents and skills across the full development lifecycle.

## Repository

- **GitHub repo:** `tjmonsi/assist-marketplace-plugin`
- **Marketplace name:** `assist-plugin-marketplace` (from `.claude-plugin/marketplace.json`)
- **Install id:** `assist-plugin@assist-plugin-marketplace`
- **Plugin:** `plugins/assist-plugin` (v1.22.0)

GitHub URLs and `/plugin marketplace add` use the repo path (`tjmonsi/assist-marketplace-plugin`). Install ids (`/plugin install assist-plugin@assist-plugin-marketplace`) use the marketplace name (`assist-plugin-marketplace`). Do not rename the marketplace; it breaks existing installs.

## Quick Start

Use `/do` to route any development task to the right agent:

```
/do implement user authentication in the backend
/do review this PR for security issues
/do design the API schema for the new feature
```

## Agents (20)

| Agent | Purpose |
|-------|---------|
| **ask** | Answer questions using repo search and optional web research |
| **code-reviewer** | Formal line-by-line code review and sign-off |
| **developer** | Write, fix, and refactor code from specs |
| **developer-tester** | Write black-box acceptance-criteria tests without reading implementation |
| **devops** | CI/CD, infrastructure, deployment, monitoring |
| **review-defect-depth** | Read-only lane reviewer: defect-depth checklist at the Code Review Gate and in a PR review run |
| **review-test-integrity** | Read-only lane reviewer: test-integrity checklist (tests against spec scenarios) |
| **review-architecture-safety** | Read-only lane reviewer: architecture and failure-safety checklist |
| **document-reviewer** | Read-only reviewer for requirements, spec, and task-plan documents at the planning gate |
| **explore** | Fast read-only code search |
| **intake-reviewer** | Read-only intake review before `/do` plans write steps: `review` audits a user spec, requirements, or instructions file; `conflict-check` compares a build request with existing requirements, specs, task plans, and `DECISIONS.md` |
| **general-purpose** | Ad-hoc analysis and experimentation when /do explicitly matches it; unmatched work goes to Clarify |
| **planner** | Architecture, roadmaps, dependency and risk analysis |
| **qa** | Test plans, acceptance validation, pentest, integration and coverage checks |
| **requirements-gatherer** | Requirements elicitation, BRD/URD, FR and NFR |
| **researcher** | Web research, documentation audit, best practices |
| **reviewer** | Code review for bugs, security (OWASP), and quality |
| **solutions-architect** | Requirements to specs, APIs, schemas, data flows |
| **task-planner** | Turn an approved spec into an ordered task plan; writes and edits only `docs/task-plans/task-plan-*.md` |
| **worker** | Multi-discipline generalist for small features |

## Skills (22)

### User-invocable (18)

| Skill | Command | Purpose |
|-------|---------|---------|
| **do** | `/do [task description or prompt]` | Route a task to the best agent and orchestrate with review loops; a build request gets requirements, a spec, and a task plan approved first |
| **ask** | `/ask [--web] <question>` | Answer questions from the repo, optionally with web research |
| **debug** | `/debug [analyze \| fix \| review] [description \| file:line]` | Root cause analysis and iterative fixes |
| **bump** | `/bump [patch \| minor \| major \| auto] [--path PATH] [--no-tag] [--no-commit] [--no-changelog]` | Semantic version bump with changelog generation |
| **pr-review** | `/pr-review [PR#\|branch-name] [--approve\|--changes-requested\|--comment] [--message TEXT]` | Review GitHub or Bitbucket PRs with platform auto-detection |
| **commit** | `/commit [--squash] [--amend] [--scope SCOPE] [TYPE: message]` | Create conventional commits |
| **branch** | `/branch [create \| switch \| list \| cleanup] [branch-name \| --dry-run]` | Create, switch, and list git branches; clean up merged worktrees and branches, and clear the Go build cache |
| **map-project** | `/map-project` | Discover repo structure, tech stack, and dependencies |
| **technical-writing** | `/technical-writing [docs \| readme \| guide \| api] [topic \| file]` | Generate and update technical documentation |
| **review-md** | `/review-md <path-to-report.md>` | Review markdown reports for consistency, conciseness, and accuracy |
| **gather-requirements** | `/gather-requirements [elicit \| document \| review] [topic \| file]` | Elicit and document requirements (IEEE 29148, RFC 2119) |
| **spec-from-requirements** | `/spec-from-requirements [create \| delta \| review] [feature-name \| file-path]` | Write feature specs from requirements and change them in place |
| **task-plan** | `/task-plan <spec-file-or-prompt> [target-language]` | Turn a spec into ordered coding steps |
| **create-test** | `/create-test [spec-file \| feature-name] [language]` | Generate black-box acceptance-criteria tests (also used by developer-tester) |
| **health** | `/health [--clear]` | Check hook health: Node version, guard, injection-filter, prose-hook, FSA-hook, and writing-context self-tests, recent hook failures, subagent reports with terminal-block problems, disabled guards |
| **deslop** | `/deslop [edit \| detect] <file-or-text>` | Remove AI writing tells from prose; edit returns cleaned text, detect lists findings |
| **voice-script** | `/voice-script [topic \| draft-file]` | Write a paste-ready text-to-speech script for a chosen TTS model, using that model's own tags; saves it to `docs/tts/` |
| **clarify** | `/clarify [what is unclear]` | Explain unclear points from the discussion with evidence, ask the user about points only the user can settle, and append each to a daily log in `.agent/clarify/` |

### Internal (4)

| Skill | Preloaded by | Purpose |
|-------|-----------|---------|
| **code** | developer | Language and framework standards, logging, error handling, traceability |
| **pentest** | qa | OWASP Top 10 and LLM guardrail security testing |
| **integrated-test** | qa | Integration and E2E testing patterns (testcontainers, Playwright) |
| **run-test** | qa | Run test suites, capture coverage, produce consolidated reports |

## Documentation

- **[plugins/assist-plugin/Claude.md](plugins/assist-plugin/Claude.md)**: Plugin quick reference
- **[plugins/assist-plugin/docs/SPECIFICATION.md](plugins/assist-plugin/docs/SPECIFICATION.md)**: Full agent/skill catalog
- **[plugins/assist-plugin/docs/ARCHITECTURE.md](plugins/assist-plugin/docs/ARCHITECTURE.md)**: Design rationale and structure
- **[plugins/assist-plugin/docs/TOKEN_OPTIMIZATION.md](plugins/assist-plugin/docs/TOKEN_OPTIMIZATION.md)**: What's included/excluded and why
- **[plugins/assist-plugin/rules/writing-standard.md](plugins/assist-plugin/rules/writing-standard.md)**: Writing rules and AI-slop removal tiers (source of truth)
- **[plugins/assist-plugin/docs/DOCUMENTATION_STANDARD.md](plugins/assist-plugin/docs/DOCUMENTATION_STANDARD.md)**: Writing standards and conciseness checklist
- **[plugins/assist-plugin/docs/TRACING_MARKERS.md](plugins/assist-plugin/docs/TRACING_MARKERS.md)**: Requirement/spec traceability marker convention
- **[docs/requirements/](docs/requirements/)**: Requirements documents (BRD, URD, FR-NFR) written by `gather-requirements`
- **[specs/](specs/)**: Feature specs written by `spec-from-requirements`
- **[docs/task-plans/](docs/task-plans/)**: Task plans written by `task-plan`; finished plans move to `docs/task-plans/done/`
- **docs/records/**: dated reports (RCAs, research, audits), kept as written
- **[decisions/](decisions/)**: One write-once file per decision, plus a generated `index.md`; the legacy [DECISIONS.md](DECISIONS.md) is frozen once the layout is in effect
- **[plugins/assist-plugin/rules/document-budgets.json](plugins/assist-plugin/rules/document-budgets.json)**: Line, token, and per-line character budgets for the advisory document-budget check
- **[README.md](README.md)**: Marketplace overview and installation
- **[MARKETPLACE.md](MARKETPLACE.md)**: Marketplace details and versioning
- **[CHANGELOG.md](CHANGELOG.md)**: Release history

## Current state and records

Current documents and code hold only what is true now. A change rewrites old text in place, with no Change Log or delta overlay. History goes to records: `decisions/` (and the frozen `DECISIONS.md`), the `revision-history/` file beside a requirements document or spec, finished plans in `docs/task-plans/done/`, dated reports in `docs/records/`, and `CHANGELOG.md`. Two advisory scripts support it; each blocks nothing, writes no file, and exits 0 when it ran or 2 when it did not. `scripts/check-merge-loss.js` lists identifiers that a merge of an old Change Log may have lost. `scripts/check-change-markers.js` lists change markers left in current documents and code. The main-session `/do` runs them.

## Hooks and writing standard

[plugins/assist-plugin/rules/writing-standard.md](plugins/assist-plugin/rules/writing-standard.md) is the source of truth for how agents, skills, and hooks write. Edit rules there first, then update `rules/writing-standard-compact.md` and `hooks/lib/prose-rules.js` when the rule appears in them, then run `node plugins/assist-plugin/scripts/sync-writing-standard.js`.

- **prose-gate** (PreToolUse on `Write`, `Edit`, `MultiEdit`, `NotebookEdit`): denies only added block-tier tells (em dash, chatbot residue, curly quotes, summary-label phrases) in prose files. Files under `docs/tts/` are judged like other prose, with fenced blocks exempt.
- **prose-advisor** (PostToolUse on the same tools): adds an advisory note about the added advisory-tier tells; never blocks.
- **commit-attribution-guard** (PreToolUse on `Bash` and `PowerShell`): denies `git commit` and `git merge` (with `-m`, `--message`, `-F`, `--file`, `--trailer`) and `gh pr create` and `gh pr edit` (with `--body`, `-b`, `--body-file`, `-F`) when the message or body holds an AI attribution line: a Co-Authored-By trailer naming an AI tool or vendor (human co-authors pass), a "Generated with/by" footer, an Assisted-by or Generated-by trailer, or a `*-Session:` trailer or bare session link at an AI host. It lists up to 5 lines to remove, never rewrites the command, and does not cover `git tag` or a message built from a variable or stdin. `/assist-plugin:health` reports when Claude Code's `attribution.commit` or `attribution.pr` setting is unset or not `""`.
- **writing-context** (SessionStart and SubagentStart): injects `rules/writing-standard-compact.md` (about 1,195 characters, about 300 tokens per session and per subagent). The health check self-tests it; a failure is reported and never disables it.
- **fsa-write-bar** (PreToolUse on `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, and `Bash`): keeps `developer-tester` to test paths and `developer` out of them; limits `task-planner` to Write or Edit of `docs/task-plans/task-plan-*.md` under the session's git root; bars `developer-tester`, `task-planner`, `requirements-gatherer`, and `solutions-architect` from dot paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md`. Every subagent (any plugin, when `agent_id` is present) is denied `.agent/main-plan/**`, `.agent/review/**` (the `/do` findings artifacts), `.agent/context/**` (the run context store, test reports, and logs), `decisions/**` (the per-decision records, anchored at the project root so `src/decisions/` stays allowed), and `DECISIONS.md`, and every subagent is denied a path over 4096 characters or with a NUL character. A second registration on `Bash` denies a subagent shell command that writes a protected path (`.agent/main-plan/**`, `.agent/review/**`, `.agent/context/**`, `decisions/**`, `DECISIONS.md`, the governance audit log, the confirmation store, the rule-mode store, `.claude/settings.json`, `.agent/governance/profile.json`, `.agent/governance/session-purpose.json`) through redirection, `tee`, `sed -i`, `cp`, `mv`, or `rm`, or runs `run-context.js record`; reads stay allowed, the main session is not judged, and the route fails closed for a subagent command that names a protected path. The rule-mode store `.agent/governance/rule-modes.json` is the sixth protected governance path (FR-245): every subagent is denied a write of it, and the user-run `scripts/promote-rule.js` is its permitted writer. Known limits: a command built from a variable, a command string run by another program, symlinks (not resolved), a script piped into a shell, and PowerShell write verbs (KL-48).
- **Run context** (a `/do` record and two scripts, no hook of their own): each run keeps one store under `.agent/context/<run>/`, and `/do` pulls for each dispatch the entries its step and recipient may get (`scripts/run-context.js`). `scripts/test-report.js` runs an allowlisted test command, saves its full log and a report with secrets masked, and its `part` command cuts the text pasted to one receiver to at most 20,000 characters. See `skills/do/references/run-context.md`.
- **Review findings artifact** (a `/do` record, no hook of its own): each review gate writes its merged findings and every reviewer report to `.agent/review/findings-<step-id>-<gate>.md` after each pass, and each fix or re-review prompt (the confirming review excepted) names the file so the findings survive a context compaction. Only `/do` writes and removes it (at the chain end, or when the step settles); the file is git-ignored under `.agent/`, holds no quoted document text, and counts no approvals.
- **Planning gate approval** (`/do`, no hook of its own): the Planning Document Review gate passes on two consecutive approvals of the current revision, at least one of them from an unanchored confirming review (no prior findings, findings artifact path, diff, changed paths, required sites, or finding marks), which `/do` also runs after a clean first pass. The code and OWASP for LLM gates still pass on two consecutive approvals. At this gate `document-reviewer` runs the whole-artifact design pass, over the whole spec set. A gate prompt carries a `<superseded-text>` field only when it names an unmerged document (one that holds a `## Change Log` heading). Reviewers list unread checklists, rules, and files in `skipped`; an unread checklist or required rule makes the verdict `returned`, while an absent optional file does not block `approved`.
- **Document-budget check** (advisory gate step, no hook): the planning gate runs `scripts/check-document-budget.js --kind spec|design|task-plan <file>` against `rules/document-budgets.json` before it dispatches reviewers. It reports and never blocks; only the token flag (an estimate: characters divided by 4) routes a document to a split, and the line and per-line character flags are informational. A hook form (FR-322) is added only after a measured cost within the NFR-029 budget and a user-run `scripts/promote-rule.js`, so the health check self-tests no document-budget hook.
- **Terminal-block validation**: each dispatched agent checks its draft final message for a closed `fsa` block with all ten fields and a valid `state` (and a `trace` that follows its `## States` table) before hand-back. It complements `fsa-log` and the `/do` read of the block and replaces neither.
- **Code-review-delta chain**: a code-review finding that changes an approved spec reruns only the touched capability (requirements only when a SHALL changes, then a spec delta, then a task-plan delta the task-planner edits in hunks), with one DocSignOff question per delta document. `/do` snapshots a chain document before a fix pass and rejects an uncovered hunk (change-check.md states what covers one).
- **DECISIONS.md per-decision layout**: once `decisions/index.md` exists, each new decision is one write-once file `decisions/<YYYYMMDD-NN-slug>.md` written by the `/do` orchestrator, and `scripts/migrate-decisions.js` generates the index and runs the one-time extraction. The legacy `DECISIONS.md` is frozen byte-identical (NFR-047); existing `DECISIONS.md:N` citations keep resolving. Write-once is a behavior rule, not a hook check.
- **sa-mermaid-only** (PreToolUse on `Bash`): limits `solutions-architect` to `which mmdc`, `where mmdc`, `mmdc --version`, and `mmdc` with a fixed flag allowlist. `-i` takes a `.mmd` file and `-o` takes a `.svg`, `.png`, or `.pdf` file, each under `specs/` or `<dir>/specs/`, as a relative path or an absolute path under the git root. It also allows the one fixed consistency-check command and the read-only search form of `hooks/lib/search-command.js`, so a call passes when it matches the mermaid, consistency-command, or search predicate. It denies a command over 8192 characters.
- **consistency-check-only** (PreToolUse on `Bash`): limits the Bash grant of `requirements-gatherer`, `solutions-architect`, `task-planner`, and `planner` to the consistency-check command, `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]`, with the plugin root written as an absolute path, and a read-only search (`grep` or `find` with listed flags, patterns in single quotes, paths inside the git root, piped only into `head`, `sort`, or `wc`). It denies a broad `grep` (recursive, or with a path that is not a regular file) when a settings file holds a `Read` deny rule or cannot be checked (unreadable, or over 1,048,576 bytes), and denies a command over 8192 characters. When the session holds no Grep or Glob tool, `/do` searches through the commands in `skills/do/references/search-fallback.md`, and reports a failed search as not run. For `solutions-architect` it also allows what the mermaid predicate of `sa-mermaid-only` allows. Other agents and the main session are not judged. Security-critical (NFR-052): fails closed for a judged editor's `Bash` call when it errors or times out after reading its input. Known limits (KL-22): a command built from a variable, a command string run by another program, symlinks (not resolved), a script piped into a shell, and PowerShell write verbs. Search limits: a symlink can lead outside the project (KL-24), a `grep` that names a Read-denied file is not denied (KL-25), a deny rule from a source not read as a file is not seen (KL-26), a shell search of a `student-record` or `PHI` path leaves no `data-access` record (SKL-41), and with no git root every search is denied (SKL-42). The health check self-tests it as a guard.
- **Requirements consistency scripts** (no hook of their own): `scripts/check-requirements-consistency.js` compares a requirements set's Markdown with its JSON projection and with itself and prints one line per mismatch; it is advisory, writes no file, and exits 0 when it ran or 2 on an operational error. A history file may cite an id that a `## Removed text` heading of a history file in the same folder names. It cuts printed ids and tokens to 60 characters and has no file-size cap, so very large crafted range lists stay slow (linear time). `scripts/render-requirements.js` regenerates the JSON projection from the Markdown; only the main-session `/do` runs it, and no agent hand-edits the JSON.
- **Spec consistency script** (no hook of its own): the main-session `/do` runs `scripts/check-spec-consistency.js --root <root> <document>` at a planning gate on a spec or design document, before the first pass and after every fix pass. It checks that cited requirement ids exist, plus four marker-gated checks (Decided status marks, closed questions, numeric limits, enumerations) that are reported skipped without their marker. It is advisory: it never blocks or counts as an approval, writes no file, exits 0 when it ran and 2 on an operational error. It reads the checked project's requirements sets (BRD, URD, FR-NFR, and requirements JSON files directly in `<root>/docs/requirements/` and `<root>`; `<root>` is `--root`, else the git root above the document), so it also runs from an installed plugin cache. It exits 2 ("not run") when there is no project root or no readable set, or over a cap: 5,242,880 bytes per file (a larger set file is skipped, a larger document ends the run), 64 set files, 20,971,520 set bytes. A limit value over 100 characters or an enumeration over 500 distinct members is `malformed-marker`, and printed ids and tokens are cut to 60 characters.
- **doc-cli-guard** (PreToolUse on `Bash` and `PowerShell`): denies `ctx7` and `firecrawl` calls with output or endpoint flags, shell operators, or credential commands. Judges each chained part; reads Windows names, runners. Best-effort, known gaps.
- **pr-post-ask** (PreToolUse on `Bash` and `PowerShell`, every session and every agent): asks (never denies) before `gh pr review`, `merge`, `comment`, and `close`, `bkt pr approve`, `comment`, `decline`, `close`, and `merge`, and a `bkt api` call that may write. Best-effort, known gaps, fails open. The health check self-tests it as a guard. A deny from another hook wins over its ask. Unverified: whether the prompt appears in `bypassPermissions` mode or plan mode, and whether an installed mod can approve a call the hook would prompt for.
- **pr-verdict-guard** (PreToolUse on `Bash` and `PowerShell`, every session and every agent): denies `gh pr review` with any verdict flag and `bkt pr approve` or `decline` for a PR when `.agent/governance/confirmations/confirmations.jsonl` holds no confirmation for that PR and verdict. Reads that file only, never `pending.jsonl`; a pending record never satisfies it. Security-critical: fails closed for a command that looks like a PR verdict post when it errors or times out after reading its input. `pr-post-ask` still asks, a deny from this guard wins over its ask, and after a recorded confirmation the `pr-post-ask` prompt may still appear (two prompts). Does not cover `bkt pr comment`, `bkt api`, `gh pr merge`, `close`, or `comment`, or a SARIF upload. Best-effort for command forms, with known gaps. The health check self-tests it as a guard.
- **phi-outbound-guard** (PreToolUse on `WebFetch`, `Bash`, and `PowerShell`): denies a `WebFetch` call or a `gh pr` or `bkt pr` post command, or an inline-comment post in the form `/do` writes (`gh api` or `bkt api` with an explicit `--method POST` and an `--input` file; hand-written variants are not judged, see decisions/20261223-02-known-limitation-lane-reviewers-cwe-693.md), whose payload matches a `phi_patterns` entry or names a PHI-tagged path, and, while HIPAA is enforced, a call to an external system with no BAA reference in `profile.json`. Log-only without a `profile.json`. Security-critical: fails closed for a covered call when it errors or times out after reading its input. Detailed in the Outbound data guards section of `rules/assist-plugin-rule.md`. The health check self-tests it as a guard.
- **ferpa-disclosure-guard** (PreToolUse on `WebFetch`, `Bash`, and `PowerShell`): for a call that carries education-record data, requires a `Receiving-Party` on the `ferpa_receiving_parties` allowlist and a stated `Legitimate-Interest`, records one `ferpa-disclosure` event, and denies a call that cannot be recorded. It judges the same calls as `phi-outbound-guard`, with the same inline-comment limit. A party in `ferpa_exceptions` passes with no entry. Status: to verify; not full 34 CFR 99 compliance. Security-critical: fails closed for a covered call like `phi-outbound-guard`. The health check self-tests it as a guard.
- **injection-filter** (PreToolUse on `Agent`; PostToolUse on `WebFetch`, `WebSearch`, `mcp__*`, `Agent`, and `Bash` and `PowerShell` downloads; UserPromptSubmit): replaces injection phrasing with a marker; warns on typed prompts. Never blocks.
- **fsa-log** (SubagentStop, PostToolUse on `SubagentHandback` and `Agent`): checks each subagent's terminal block against its `## States` table and logs it to `fsa-log.jsonl`. Warn mode: never blocks.
- **audit-log** (PostToolUse on every tool): appends one access record per tool call (tool name, path relative to the project root when the tool names one, agent identity) to the hash-chained governance audit log `.agent/logs/governance/audit.jsonl`. The record never holds a command, prompt, file content, tool result, or secret. Always on, never blocks, fails open. The health check self-tests it as report-only. `scripts/verify-audit-chain.js` (or `/assist-plugin:health --verify-audit`) checks the chain. `/assist-plugin:health --export-evidence --from YYYY-MM-DD --to YYYY-MM-DD` (or `scripts/export-control-evidence.js`) skips the self-tests and counts the control events in the range by type: denies, asks, gate evidence, approvals, disclosures, and logged disablements. It verifies the chain first and reports `UNVERIFIED` on a break.
- **gate-evidence** (PostToolUse and PostToolUseFailure on `Bash`): records the exit code, and the coverage value when there is one, of an allowlisted test, coverage, or in-plugin scanner command as a `gate-evidence` event in the audit log, so a deterministic gate (Coverage >=70%, a test-runner exit) clears on a hook-written record. The record holds a fixed command identifier, never the command text or its output; a command off the allowlist leaves no record. Never blocks, fails open; the self-test is report-only.
- **goal-guard** (PostToolUse on `WebFetch`, `WebSearch`, and `mcp__*`): check of the tool result against a fixed hijack rule set in `hooks/lib/hijack-rules.js`; no model call and no network request. It reads the rule-mode store `.agent/governance/rule-modes.json`. Advisory is the default: a match appends a would-deny record to the audit log and an advisory finding under rule_id `goal-guard` to `.agent/governance/review-findings.jsonl` (the FR-238 promotion baseline), and a clean result appends a `pass` record; none holds result text, URL, or query. In advisory mode it withholds and rewrites nothing, and it fails open. After the user runs `scripts/promote-rule.js goal-guard`, the store marks it blocking: a result that matches a hijack rule is withheld through the PostToolUse `updatedToolOutput` path, and the hook fails closed (NFR-028) for a result it cannot finish checking. An absent or malformed store means advisory. The self-test is report-only.
- **purpose-capture** (UserPromptSubmit): when the first non-blank line of a typed message starts with `Purpose:` (any case) and holds 1 to 200 characters, writes the session purpose record with `fs`, the same trust model as the confirmation store. It reads only the typed prompt and the session id, never model output or a tool result, and the write bar denies every tool caller a write of the record. No declaration writes nothing, and the message always passes. Fails open.
- **data-access-log** (PreToolUse on `Read`, `Grep`, `Glob`, `Write`, `Edit`, `MultiEdit`, and `NotebookEdit`): appends one `data-access` record to the governance audit log for each call that touches a path tagged `student-record` (FERPA) or `PHI` (HIPAA) in `.agent/governance/profile.json`, with the path, data class, agent identity, human authorizer, tool, and the purpose from the session purpose record (`unstated` and flagged for review when none). It never denies and holds no file content. Report-only self-test, fails open.
- **code-scan** (PreToolUse on `Write`, `Edit`, and `MultiEdit`): pattern-based scan of the text a call writes to a code file (`hooks/lib/code-rules.js` holds the extension set and the rules; no model call and no network request) for insecure patterns. Advisory by default: a match records a would-deny finding (rule id, severity, confidence, path, line; never the matched text) to `.agent/governance/review-findings.jsonl` and allows the write. A rule blocks only after the user runs `scripts/promote-rule.js` (policy-version, baseline, and 90% precision checks) and writes `.agent/governance/rule-modes.json`; an absent or malformed rule-mode store means advisory. `scripts/label-findings.js` (user labels each finding true or false) and `scripts/baseline-report.js` (precision from those labels) work the baseline. A rule marked `"blocking"` denies a code-file write only for a finding at High confidence and HIGH or CRITICAL severity; while at least one code rule is blocking, the code-file write class fails closed (NFR-028) on an evaluation error or timeout, and with no rule blocking the hook fails open. The self-test is report-only.
- **Output style** `assist-plugin:terse`: opt-in, not applied to subagents.
- All hooks fail open except the security-critical guards, which always fail closed for their guarded class after reading input: the NFR-028 class (pr-verdict-guard, phi-outbound-guard, ferpa-disclosure-guard) and consistency-check-only (NFR-052); the `fsa-write-bar` subagent `Bash` route (NFR-028, FR-223) fails closed too. `goal-guard` and `code-scan` fail closed (NFR-028) only in blocking mode, after a user-run `scripts/promote-rule.js` promotion; they are advisory and fail open by default. See the pr-verdict-guard, phi-outbound-guard, ferpa-disclosure-guard, and consistency-check-only rows and the Hook Fail-Open Rule in `rules/assist-plugin-rule.md`. The per-write hooks cost about 80 to 110 ms per write. `code-scan` adds about 18 to 22 ms per code-file write, within budget.

## Governance

- **Security:** OWASP top 10 review on code changes
- **Testing:** >=70% coverage required for new code
- **Review:** Code reviewer sign-off required before merge
- **LLM security:** OWASP for LLM gate on changes to `agents/`, `skills/` (any depth, `metadata.json` included), `rules/`, or `hooks/` (each at the repository root, under any `plugins/<name>/`, or under `.claude/`), any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth, or `.claude/settings*.json`; not an application folder such as `src/hooks/` (see [plugins/assist-plugin/rules/llm-security-checklist.md](plugins/assist-plugin/rules/llm-security-checklist.md))
- See [plugins/assist-plugin/rules/assist-plugin-rule.md](plugins/assist-plugin/rules/assist-plugin-rule.md)

## Keeping counts in sync

When adding or removing a skill or agent, update the counts and lists in:

- [ ] `plugins/assist-plugin/.claude-plugin/plugin.json` (description)
- [ ] `.claude-plugin/marketplace.json` (description)
- [ ] `README.md`
- [ ] `MARKETPLACE.md`
- [ ] `CLAUDE.md`
- [ ] `plugins/assist-plugin/Claude.md`
- [ ] `plugins/assist-plugin/docs/SPECIFICATION.md`
- [ ] `plugins/assist-plugin/skills/do/references/agent-registry.md` (agent count only; it states no skill total)
- [ ] Run `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` (exits 1 while any `## Report Writing Standard` block differs from `rules/writing-standard-compact.md`, a `## Finding Format` block of `agents/reviewer.md`, `agents/code-reviewer.md`, `agents/qa.md`, or one of the four lane and document agents (`review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, `document-reviewer`) differs from `rules/reviewer-finding-format.md`, a `### Feature-scoped review` block of those seven differs from `rules/feature-scoped-review.md`, a `## Known limitations` block of a spec template differs from `rules/known-limitations-section.md`, the `#### Known limitations` block of `fr-nfr-template.md` differs from `rules/known-limitations-requirements.md`, or a listed target lacks its heading; drop `--check` to fix them)
- [ ] Run `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` after editing a `## States` table, the Write scope table in `agents/developer-tester.md`, the one-row Write scope table in `agents/task-planner.md`, the `## Write guard lists` in `rules/assist-plugin-rule.md`, or a terminal-block example (exits 1 while `hooks/lib/fsa-tables.js` or `hooks/lib/fsa-paths.js` differs from the markdown; the markdown wins, so edit the JavaScript to match, except that a write guard value found only in `lib/fsa-paths.js`, or a task-plan glob change, needs a user decision recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry) first (the script prints this line))
- [ ] Run `node plugins/assist-plugin/scripts/check-control-register.js --check` after editing `plugins/assist-plugin/rules/control-register.md` (exits 1 while a register row lacks an ASI id or a reasoned "not applicable", a NIST function of GOVERN, MEASURE, or MANAGE, an owner, or a cadence, or while the FR-230 or FR-232 row breaks its per-regulation check; exits 2 on an operational error)
- When an agent depends on a skill, list it in the agent's `skills:` frontmatter; never set `disable-model-invocation: true` on a skill an agent preloads.

When releasing, update the version in `plugins/assist-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `CLAUDE.md` (the Plugin line), `README.md` (the `### assist-plugin v` heading), and `MARKETPLACE.md` (the heading and the Versioning sentence), and the root `CHANGELOG.md` (the newest version heading).
