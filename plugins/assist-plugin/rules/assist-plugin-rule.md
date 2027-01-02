# assist-plugin Governance Rules

Governance rules and constraints for development workflows in assist-plugin.

---

## Routing Rule

**Invoke the orchestrator:** All actionable development prompts SHOULD be routed through the `/do` skill. The `do` skill classifies the task, matches it to the right agent, creates an execution plan, and coordinates agents with review loops.

**Do NOT invoke `/do`:**
- Quick informational queries ("what is X?", "explain Y")
- Git operations where `/commit` or `/branch` is more direct
- Pure code search (use `/explore` or `/map-project` directly)
- Simple documentation requests (use `/technical-writing` directly)

**Default behavior:** If a prompt does not obviously match a specific skill, route to `/do` for classification and delegation.

---

## Current state and records

[FR-399, FR-402] Current documents and code hold only what is true now. Current documents are requirements, specs, design references, `docs/`, READMEs, `CLAUDE.md` files, root-level Markdown, and agent, skill, and rule text; code includes tests and comments. Records are outside that set.

- **Write in place.** Whoever changes a current document or code rewrites the affected text where it stands, with no Change Log, delta overlay, ADDED, MODIFIED, or REMOVED listing, or note that something was superseded or used to differ.
- **Records hold the history.** Records are `decisions/`, `DECISIONS.md`, history files (`revision-history/<document file name>` beside the document, and changelogs), finished task plans in `docs/task-plans/done/`, and dated reports in `docs/records/`. A file becomes a record when the gate of the run that writes it ends, or the run when it has no gate.
- **Keep records as written.** No agent, and not `/do`, rewrites the existing content of a record, the generated `decisions/index.md` excepted. They append only to a history file, or to `DECISIONS.md` where it exists and `decisions/index.md` does not. `/do` may move a finished file in. The write bar enforces this rule for subagents on `decisions/**` and `DECISIONS.md` only, where it denies every subagent write; elsewhere it is a behavior rule.
- **Do not read records as current truth.** `/do` gives reviewers and builders no record, except a decision that a merge or reading needs and, to a reviewer of a changed document, that document's history file. A step opens a record only when it writes it, or when the user, its plan, or a gate or lookup that already uses that record names it.
- **Removed or moved text.** The change that removes a requirement or scenario, merges a Change Log, or moves a file also removes or re-points every citation of it in current documents, code, and tests. A citation in an instruction file (a `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, rules, agent, or skill file, or any other file Claude Code loads as instructions), code, or a test changes by a plan step, with the plan's approval and that step's gates; one that no approved step covers stays and is listed as a follow-up request. `/do` changes citations in other documents. Records keep their old citations.
- **Stale text in review.** Reviewers apply the stale-text rule of [feature-scoped-review.md](feature-scoped-review.md).

The `/do` mechanics are in [current-state.md](../skills/do/references/current-state.md), and the merge rules for a document that still holds a Change Log are in [delta-format.md](../skills/spec-from-requirements/references/delta-format.md).

---

## Approval Status Writer (FR-222)

A review verdict or approval status is written only by the orchestrator (`/do`) or by a hook, never by the agent that produced the artifact under review. `/do` records each verdict and approval line in the plan file and marks the record `Writer: orchestrator` (see `skills/do/references/plan-format.md`). A hook that records an approval of its own, such as the confirmation store, marks it `Writer: hook`. A reviewer reports its verdict in its terminal block, and `/do` reads it and writes the record. A producer's write to `.agent/main-plan/**` is denied by the protected glob under [Write guard lists](#write-guard-lists), and a shell write by [Shell Write Path](#shell-write-path); this section is the documented rule that matches that enforcement. Every **Approval:** line below names a status `/do` records.

## Evidence for Gate Approvals (FR-221)

`/do` records a gate as cleared only with an evidence reference. A sign-off string that a model emits, such as `✓ Coverage >=70%`, never clears a gate. With no evidence reference the gate stays open and the merge check blocks.

**Deterministic gate (Coverage >=70%, test-runner exit).** It clears only on a `gate-evidence` record in the governance audit log (`.agent/logs/governance/audit.jsonl`) that holds the command identifier, the exit code, and the measured value. The `gate-evidence` hook writes that record, so the model cannot forge it. The hook runs on `PostToolUse` (a success event, read as exit 0) and on `PostToolUseFailure` (the exit status is the N of the `error` field's leading "Exit code N") for the `Bash` tool, and records only an allowlisted test, coverage, or in-plugin scanner command. The record holds the allowlist's fixed identifier for the command (for example `npm run test:coverage`), never the command text typed, arguments, output, or a secret (NFR-031). A command off the allowlist, a chained or piped command, or a run with no known exit status leaves no record, so its gate stays open. The record shows that an allowlisted command ran and how it ended; the reviewer reads what the run covered.

**Judgement gate (OWASP Clear, LLM Security Clear, Approved for merge).** It clears only on an in-plugin scanner exit code together with a verdict from a reviewer other than the producer, carrying `file:line` findings. The scanners are the plugin's own scripts, so no gate depends on an external scanner being installed; an external scanner (semgrep, CodeQL) is optional extra evidence. The mapping from gate to scanner is fixed:

| Gate | In-plugin scanner evidence | Plus |
|---|---|---|
| OWASP for LLM Clear | `check-fsa-tables.js` and `sync-writing-standard.js` and the health self-tests, with the FR-217 pattern and secret scanner | A non-producer reviewer verdict with `file:line` findings |
| Code Security / OWASP Clear | The FR-217 pattern and secret scanner | A non-producer reviewer verdict with `file:line` findings |
| Coverage >=70% | The test runner's coverage exit (the `gate-evidence` record) | The parsed coverage value |
| Approved for merge | The aggregate of those exits | A verdict from a `code-reviewer` other than the producer |

A CI artifact is an alternative evidence reference; the gate record holds its identifier, not its contents.

**Evidence basis of a judgement gate.** A judgement gate clears only when both pieces exist, and neither alone is enough:

1. **A scanner exit.** The exit code of each in-plugin scanner the table above names for the gate, taken from the `gate-evidence` record for that run. A scanner run with no record, or a non-zero exit, gives no evidence and the gate stays open.
2. **A non-producer verdict.** A reviewer verdict from an agent that did not produce the artifact under review, carrying `file:line` findings. A verdict from the producer does not count, and a returned verdict whose findings name no file and line does not count.

A model sign-off string, from a reviewer or any other agent, never supplies either piece. The reviewers (`reviewer`, `code-reviewer`) stay read-only (`tools: [Read, Grep, Glob, LSP]`): the verdict is evidence the orchestrator records, never a status a reviewer writes. `/do` writes the gate record with `Writer: orchestrator`, naming the scanner command, its exit code, the evidence reference, and the reviewer verdict (see `skills/do/references/plan-format.md`). An external scanner (semgrep, CodeQL) is optional extra evidence and a gate never depends on one.

## Security Review Gate (OWASP)

**When triggered:** Code changes in production code  
**Who reviews:** `reviewer` or `code-reviewer` agent  
**Authority:** Blocks merge if vulnerabilities found

### OWASP Top 10 Checklist

Code MUST pass ALL checks before approval:

1. **Injection Flaws**: SQL, command, script injection prevented?
   - [ ] Use prepared statements for SQL
   - [ ] Escape shell arguments
   - [ ] No `eval()` or dynamic code execution

2. **Broken Authentication**: Auth logic sound?
   - [ ] Passwords hashed with strong algorithm (bcrypt, scrypt)
   - [ ] Session tokens generated securely
   - [ ] No hardcoded credentials

3. **Sensitive Data Exposure**: Data protected?
   - [ ] No hardcoded secrets in code
   - [ ] PII encrypted at rest and in transit
   - [ ] Secure transmission (HTTPS/TLS)

4. **XML External Entity (XXE)**: XML parsing safe?
   - [ ] XML parser disabled for external entities
   - [ ] DTD processing disabled

5. **Broken Access Control**: Authorization working?
   - [ ] Authentication checks present before resource access
   - [ ] Role-based access control enforced
   - [ ] No privilege escalation paths

6. **Security Misconfiguration**: Config secure?
   - [ ] Default credentials changed
   - [ ] Unnecessary features disabled
   - [ ] Security headers set (CORS, CSP, etc.)

7. **Cross-Site Scripting (XSS)**: User input safe?
   - [ ] All user input sanitized
   - [ ] Output HTML-escaped
   - [ ] Content Security Policy set

8. **Insecure Deserialization**: Untrusted input safe?
   - [ ] No unsafe deserialization of untrusted data
   - [ ] Use allowlists for object types

9. **Using Components with Known Vulnerabilities**: Dependencies safe?
   - [ ] Dependencies up-to-date
   - [ ] No known CVEs in versions
   - [ ] Dependency audit run before merge

10. **Insufficient Logging & Monitoring**: Events logged?
    - [ ] Security events logged (login, auth failures)
    - [ ] Logs retained for audit trail
    - [ ] Alerts set for suspicious activity

### Iteration Process

1. **Developer Self-Review**: Developer audits own code for:
   - Logic correctness and edge cases
   - OWASP compliance (no injection, auth sound, secrets protected)
   - Test coverage adequate
   - Readability and naming
   - Performance issues (N+1 queries, etc.)

2. **Reviewer Audit**: Reviewer checks all 10 OWASP categories

3. **Iteration Loop:**
   - If issues found: Developer fixes then Reviewer re-checks
   - Count iterations against the one cap of 10
   - Exit when: 2 consecutive LGTMs from reviewer OR the cap of 10 iterations (no round beyond the passes the chosen option names; offer the user the four choices of FR-359)

**Approval:** `/do` records `✓ OWASP Clear` as `Writer: orchestrator`, only after the iteration loop completes and on the evidence basis in [Evidence for Gate Approvals](#evidence-for-gate-approvals-fr-221): the FR-217 pattern and secret scanner's exit plus a non-producer reviewer verdict with `file:line` findings

---

## LLM Security Review Gate

**When triggered:** Changes to the LLM surface: `agents/`, `skills/` (every file at any depth, `metadata.json` included), `rules/`, or `hooks/`, each at the repository root, under any `plugins/<name>/`, or under `.claude/`; any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth; and `.claude/settings*.json`. An application folder such as `src/hooks/` is not on the surface  
**Who reviews:** `reviewer` or `code-reviewer` agent  
**Authority:** Blocks merge

### Scope

These files are not documentation. They are executable instructions handed to a model with tool
access (agent prompts, skill definitions, routing logic, permission grants). They MUST be reviewed
with the same rigor as production application code, and this gate applies **in addition to**, not
instead of, the OWASP Top 10 gate above.

### OWASP Top 10 for LLM Checklist

Full checklist with per-category attack surface and verification items:
[llm-security-checklist.md](llm-security-checklist.md)

Covers: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Supply Chain,
LLM04 Data and Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency,
LLM07 System Prompt Leakage, LLM09 Misinformation/Overreliance, LLM10 Unbounded Consumption.
(LLM08 Vector/Embedding Weaknesses is out of scope: no vector store or RAG layer in this plugin.)

**Not fast-trackable:** This gate cannot be skipped under the Fast-Track Review rules below, even
for changes that look like "docs-only." The files named under **When triggered** (the `agents/`, `skills/`, `rules/`, and `hooks/`
folders, the instruction files, and `.claude/settings*.json`) are this plugin's executable surface.

**Approval:** `/do` records `✓ LLM Security Clear` as `Writer: orchestrator`, only on the evidence basis in [Evidence for Gate Approvals](#evidence-for-gate-approvals-fr-221): the exits of `check-fsa-tables.js --check`, `sync-writing-standard.js --check`, the health self-tests, and the FR-217 scanner, plus a non-producer reviewer verdict with `file:line` findings

### Reviewer checklists and reviewer tools

- [FR-315, NFR-036] A diff to [reviewer-checklists.md](reviewer-checklists.md), [code-review-checklist.md](code-review-checklist.md), [document-checklist-requirements.md](document-checklist-requirements.md), [document-checklist-spec.md](document-checklist-spec.md), [document-checklist-task-plan.md](document-checklist-task-plan.md), or [document-checklist-signals.md](document-checklist-signals.md) is reported as unapproved unless the user approved it and a decision record holds the approval. No agent applies a checklist-change report on its own: the report only informs the user, who decides. The decision record is written only by the user or the orchestrator.
- [NFR-040] A change that gives `reviewer` or `code-reviewer` a write or shell tool is rejected on this review, a Group B change included, and does not merge. The `tools:` of each stays `Read, Grep, Glob, LSP`. The same rule covers `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`, and `document-reviewer`: all six reviewer agents are read-only and hold `Read, Grep, Glob, LSP`.

---

## Planning Document Review Gate

**When triggered:** Output from planning-related tasks:
- `planner` agent: Architecture decisions, task planning documents, roadmaps
- `solutions-architect` agent: API specifications, data flows, schema designs, implementation contracts
- `requirements-gatherer` agent: Business Requirements Document (BRD), User Requirements Document (URD), Feature/Non-functional requirements lists

**Who reviews:** `reviewer` and `document-reviewer`, dispatched together; `reviewer` keeps its planning-document rules and `document-reviewer` applies the checklist of the document type

**Authority:** Blocks next step if review incomplete; creator must fix feedback; at the cap of 10 iterations the user decides (the four choices of FR-359)

### Review and Iteration Process

1. **Creator Self-Reflection (1 pass):** Creator reviews own document for completeness, clarity, feasibility
2. **Reviewer Audit:** Reviewer checks for:
   - Clarity and completeness
   - Technical feasibility (for solutions-architect docs)
   - Requirement coverage (for requirements-gatherer docs)
   - Alignment with architecture (for planning docs)
3. **Iteration Loop:**
   - Reviewer signs off with changes requested OR approval
   - If changes requested: Creator fixes then Reviewer re-checks
   - Track iterations (1, 2, 3, ... up to 10)
   - Exit condition #1: **2 consecutive LGTMs** from reviewer, at least one from an unanchored confirming review, then approved (document ready for next step)
   - Exit condition #2: **10 iterations reached** (the one cap), then run no round beyond the passes the chosen option names and offer the user the four choices of FR-359
4. **Approval:** Document is approved when reviewer signs: `✓ LGTM #2` (second consecutive approval, where at least one of the two comes from an unanchored confirming review)

### Iteration Tracking in Plan Files

Mark each iteration in the plan:

```
**Review:** Planning Document (Architecture)
- Iteration 1: Reviewer requests clarification on [X], add [Y]
- Iteration 2: Creator fixes then Reviewer LGTM #1
- Iteration 3: Creator adds [Z] detail then Reviewer LGTM #2
- Final: ✓ Approved (2 consecutive LGTMs)
```

### Approval Signatures

- `✓ Document Review Clear`: Reviewer has audited the document
- `✓ LGTM #1`: First approval (one more needed for gate clearance)
- `✓ LGTM #2`: Second consecutive approval (gate cleared; at least one of the two from an unanchored confirming review)

### Escalation

If creator and reviewer cannot reach consensus by the cap of 10 iterations:
1. Run no round beyond the passes the chosen option names
2. Offer the user the four choices with what still needs fixing: fix then one final review, up to 2 more rounds, waive, or abort
3. The orchestrator records a waive in the plan file (`.agent/main-plan/**`, orchestrator-written); abort fails the step
4. Only the user's answer picks a choice

---

## Reviewer Adversarial Self-Reflection

All review gates include a dedicated adversarial self-reflection phase for the reviewer, executed BEFORE the formal audit.

**Purpose:** Deliberately find issues (errors, inconsistencies, edge cases) to improve review quality and catch problems earlier.

### Checklist: What Reviewers Deliberately Look For

**Errors & Syntax:**
- [ ] Syntax errors (typos, malformed code/JSON/YAML)
- [ ] Logic errors (off-by-one, null pointer, infinite loop)
- [ ] Type mismatches (wrong type passed, return type inconsistent)
- [ ] Variable scope issues (shadowing, uninitialized variables)

**Inconsistencies:**
- [ ] Inconsistent with codebase (differs from project patterns)
- [ ] Inconsistent with requirements (doesn't match spec)
- [ ] Inconsistent with prior decisions (contradicts architecture)
- [ ] Inconsistent naming (mixes camelCase/snake_case, unclear terms)

**Assumptions & Edge Cases:**
- [ ] Questionable assumptions (is this guaranteed? what if it's null?)
- [ ] Missing null/empty checks (what if input is empty?)
- [ ] Boundary conditions (off-by-one in loops, fence-post errors)
- [ ] Error paths (what happens on failure? is it handled?)
- [ ] Concurrency issues (race conditions, deadlocks if concurrent)

**Security & Performance:**
- [ ] Injection vectors (SQL, command, script injection)
- [ ] Credential leaks (hardcoded secrets, PII in logs)
- [ ] N+1 query patterns (inefficient database access)
- [ ] Memory issues (leaks, unbounded growth)

**Clarity & Maintainability:**
- [ ] Unclear naming (variable/function names confusing)
- [ ] Missing comments (why is this done this way?)
- [ ] Over-commented code (comment states obvious)
- [ ] Can I follow the logic? (does it flow coherently)

### Reviewer Workflow

1. **Adversarial Self-Reflection** (before formal audit)
   - Read through entire submission
   - Deliberately try to find each category of issue above
   - Note potential problems/questions
   - Document findings

2. **Formal Audit** (using checklists)
   - Systematically check all items
   - Combine self-reflection findings + formal checklist
   - Make approval or revision decision

3. **Iteration Loop**
   - Creator addresses feedback
   - Reviewer repeats: adversarial self-reflection + formal audit
   - Exit: 2 consecutive LGTMs or the cap of 10 iterations (escalate to the user, no round beyond the passes the chosen option names)

**Note:** Adversarial self-reflection is not a separate gate. It is a pre-audit step to improve the quality of the formal review.

---

## Testing Coverage Gate (>=70%)

**When triggered:** Code changes in production code  
**Who reviews:** `qa` agent  
**Authority:** Blocks merge if coverage below threshold

### Coverage Requirements

- **Overall bar:** >=70% coverage for new/changed code, measured across unit and integration tests together
- **Edge cases:** Error paths tested

### Coverage Validation

```bash
# Run coverage before merge
npm run test:coverage  # or equivalent

# Must show: Overall coverage >=70%
# Must show: No critical paths uncovered
```

**Approval:** `/do` records `✓ Coverage >=70%` as `Writer: orchestrator`, only on a `gate-evidence` record that holds the command, the exit code, and the value (see [Evidence for Gate Approvals](#evidence-for-gate-approvals-fr-221)). A qa-authored sign-off string never clears it.

---

## Code Review Gate (Sign-Off)

**When triggered:** High-risk or security-sensitive changes  
**Who reviews:** `code-reviewer` agent and the selected lane agents (`review-defect-depth`, `review-test-integrity`, `review-architecture-safety`)  
**Authority:** Formal sign-off required

### Review Dimensions

1. **Correctness**: Logic sound? No bugs?
2. **Performance**: Efficient? No N+1 queries?
3. **Readability**: Clear and maintainable?
4. **Architecture**: Follows conventions?
5. **Testability**: Code is testable?

### Iteration Process

1. **Developer Self-Review**: Developer audits own code against the 5 review dimensions

2. **Code Reviewer Audit**: Line-by-line review on all dimensions

3. **Iteration Loop:**
   - If changes requested: Developer fixes then Code reviewer re-audits
   - Count iterations against the one cap of 10
   - Exit when: 2 consecutive LGTMs from code-reviewer OR the cap of 10 iterations (no round beyond the passes the chosen option names; offer the user the four choices of FR-359); a pass counts as an LGTM only when every reviewer of the gate approves

**Approval:** `/do` records `✓ Approved for merge` as `Writer: orchestrator`, only after the iteration loop completes and on the evidence basis in [Evidence for Gate Approvals](#evidence-for-gate-approvals-fr-221): the recorded exits of the other gates plus a `code-reviewer` verdict, from a `code-reviewer` that did not produce the artifact, with `file:line` findings

---

## When to Escalate

Escalate to code-reviewer if:

- **Security-sensitive:** Authentication, authorization, encryption, secrets
- **High-impact:** Core business logic, APIs, data pipelines
- **Cross-cutting:** Affects multiple teams or systems
- **Architectural:** Changes system design or contracts
- **Reviewer disagrees:** Developer and reviewer can't agree

---

## Review SLA

| Gate | Complexity | SLA |
|------|-----------|-----|
| Security (OWASP) | Low (no issues) | ~5 min |
| Security (OWASP) | High (multiple issues) | ~15 min |
| Security (OWASP for LLM) | Low (no issues) | ~5 min |
| Security (OWASP for LLM) | High (multiple issues) | ~15 min |
| Testing (>=70%) | Low (high coverage) | ~3 min |
| Testing (>=70%) | High (low coverage) | ~10 min |
| Code Review | Low (small change) | ~10 min |
| Code Review | High (complex change) | ~30 min |

---

## Merge Policy

**Before merge, ALL gates must be passed:**

- [ ] Security review: ✓ OWASP Clear, backed by the FR-217 scanner exit and a non-producer reviewer verdict
- [ ] LLM security review: ✓ LLM Security Clear (required whenever the change touches the LLM surface named under [LLM Security Review Gate](#llm-security-review-gate): `agents/`, `skills/` at any depth with `metadata.json`, `rules/`, and `hooks/` at the repository root, under any `plugins/<name>/`, or under `.claude/`; any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth; and `.claude/settings*.json`)
- [ ] Reviewer checklists: a diff to `rules/reviewer-checklists.md`, `rules/code-review-checklist.md`, `rules/document-checklist-requirements.md`, `rules/document-checklist-spec.md`, `rules/document-checklist-task-plan.md`, or `rules/document-checklist-signals.md` is reported as unapproved unless the user approved it and a decision record in either source holds the approval (the record is written only by the user or the orchestrator, and no agent applies a checklist-change report on its own); a change that gives `reviewer` or `code-reviewer` a write or shell tool is rejected on the LLM surface review (see [Reviewer checklists and reviewer tools](#reviewer-checklists-and-reviewer-tools))
- [ ] Testing: ✓ >=70% coverage, backed by a `gate-evidence` record (command, exit code, value)
- [ ] Code review: ✓ Approved (if applicable), backed by a non-producer `code-reviewer` verdict with `file:line` findings
- [ ] Code review iterations tracked in plan file (one cap of 10, then escalation to the user; or 2 consecutive LGTMs = approved)
- [ ] Commit format: ✓ Conventional Commits
- [ ] Commits squashed: ✓ Clean history (if requested)

**Merge blocked if:**
- Any gate fails
- Any gate has no evidence reference (a sign-off string alone never clears a gate)
- A diff to `rules/reviewer-checklists.md`, `rules/code-review-checklist.md`, `rules/document-checklist-requirements.md`, `rules/document-checklist-spec.md`, `rules/document-checklist-task-plan.md`, or `rules/document-checklist-signals.md` has no user approval or no decision record in `decisions/` or `DECISIONS.md`
- A change gives `reviewer` or `code-reviewer` a write or shell tool
- Test suite fails
- Conflicts with main
- Author has < 2 hours since last commit (prevents race conditions)

Changes to the LLM surface named under [LLM Security Review Gate](#llm-security-review-gate) are only mergeable once **both** the OWASP (application) gate
and the OWASP for LLM gate are signed off: `✓ OWASP Clear` and `✓ LLM Security Clear` must both
appear in the commit message or plan file for traceability.

---

## Fast-Track Review

For low-risk changes (docs, tests, refactoring):

1. **Security gate:** Can skip if no production code changes
2. **LLM security gate:** Cannot be skipped for changes to `agents/`, `skills/` (every file at any depth,
   `metadata.json` included), `rules/`, or `hooks/`, each at the repository root, under any `plugins/<name>/`, or
   under `.claude/`; any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth; or `.claude/settings*.json`
   (not an application folder such as `src/hooks/`). These are
   the plugin's executable surface, not documentation, regardless of how the change looks
3. **Testing gate:** Always required if logic changes
4. **Code review:** Optional if change is obvious/non-critical

Mark in plan: `**Review:** Low-risk (no production code)`

---

## Worktree and Cache Cleanup

**Rule:** After a task done in a git worktree is merged, remove the finished worktree, delete its merged branch, and clear the Go build cache. `/do` runs this automatically (the Cleanup state) and only for the exact worktrees its steps created; `/branch cleanup` sweeps all linked worktrees on demand.

**Guards:**
- Never touch the main worktree, the current worktree, or the default, `main`, `master`, or `develop` branches
- Remove only worktrees whose branch or commit is an ancestor of the default branch, that are clean (untracked files count as dirty), unlocked, and have names matching `^[A-Za-z0-9._/-]+$`
- Squash-merged and rebase-merged branches show as `not merged` and are kept
- Never use `git worktree remove --force`, `git branch -D`, `git clean`, or `rm -rf`; if git refuses, report and keep the item
- Stale worktree entries are listed from `git worktree prune --dry-run --verbose`, not pruned

**Cache scope:** `(cd "$HOME" && go clean -cache -testcache)` only (module cache untouched). Rust (`CARGO_TARGET_DIR`) and Gradle clean commands are reported for the user, not run. In-worktree directories go away with the worktree, and ignored files are listed before removal.

Procedure: [worktree-cleanup.md](../skills/branch/references/worktree-cleanup.md)

---

## No AI Attribution Rule

**Rule:** Never add a Co-Authored-By trailer or any other attribution line for an AI tool to a commit message or a pull request body. This holds whether the message comes from `/commit`, `/bump`, a plain prompt, or an agent. Human co-authors are fine, but a co-author named only Claude or Devin, or whose name contains a tool name, counts as the tool.

**Lines that count as AI attribution:**
- A `Co-Authored-By:` trailer whose name or email names an AI tool or vendor (an address at anthropic.com or openai.com counts only when it is a noreply address)
- A "Generated with" or "Generated by" footer that names an AI tool
- An `Assisted-by:` or `Generated-by:` trailer that names an AI tool
- A `*-Session:` trailer that points at an AI host, or a bare AI session link

**Enforcement:** the `commit-attribution-guard` hook denies `git commit` and `git merge` (with `-m`, `--message`, `-F`, `--file`, `--trailer`) and `gh pr create` and `gh pr edit` (with `--body`, `-b`, `--body-file`, `-F`) when the message or body holds such a line. The denial lists up to 5 lines to remove. The hook never rewrites the command and fails open. It does not cover `git tag`, `gh pr merge --subject/--body` (the squash commit message), a message built from a variable, or a message piped through stdin, so the rule still binds whoever composes the message.

**Claude Code setting:** When `attribution.commit` is unset or not `""`, Claude Code's instructions ask you to end the commit message with a Co-Authored-By trailer or a session link. When `attribution.pr` is unset or not `""`, they ask for an attribution footer in the PR body. Leave those lines out even then; the commit-attribution-guard denies them. `/assist-plugin:health` reports, read-only, when either setting is unset or not empty. If your instructions asked for such a line, tell the user once that `{"attribution": {"commit": "", "pr": ""}}` in their Claude Code settings turns these settings off. Never edit a settings file yourself.

**Push grants:** Scope each push grant in `permissions.allow` to a named remote, `Bash(git push origin *)` and, for a mirror, `Bash(git push <mirror-name> *)`, in place of `Bash(git push *)`. More than one named remote is fine. `/assist-plugin:health` reports, read-only, a wildcard or unscoped push grant (`Bash(git push *)`, `Bash(git push:*)`, or a broader entry that lets `git push` reach any remote) and never a grant that names a remote. The check never writes a settings file; if a wildcard grant is reported, tell the user once which grants to apply in `.claude/settings.local.json` or `.claude/settings.json`. Never edit a settings file yourself.

---

## Hook Fail-Open Rule

**Rule:** Plugin hooks (`hooks/`) block a tool call only when the guard logic positively matches a prohibited command. Every other outcome lets the command proceed: a thrown error, uncaught exception, unhandled rejection, stdin or input error, timeout, unsupported Node version, health-log write failure, or a guard disabled by `hooks-disabled.json`.

**Exception (security-critical guards, NFR-028):** A guard on the named security-critical list denies its own guarded operation class when it cannot evaluate because of an error, a timeout, or an unreadable or malformed configuration. The list is the `pr-verdict-guard` (FR-214), the `phi-outbound-guard` (FR-233), the `ferpa-disclosure-guard` (FR-246), the `consistency-check-only` guard (FR-385, NFR-052), any hook-level wiring of FR-217, and the controls FR-223 and FR-231. Such a guard passes an optional `failClosedFor(input)` classifier to `guard()`; the classifier must be cheap, must not throw, and returns true only for a call in the guarded class. When `evaluate` throws, an uncaught exception or unhandled rejection occurs, or `evaluate` runs past its time limit after the input was parsed, and the classifier returns true, the runtime prints the `permissionDecision: "deny"` JSON, exits 0, and appends the failure to `hook-health.jsonl`. Every other case still proceeds: a call outside the class (for example `ls`), a stdin error, malformed input, a classifier that throws, a guard disabled by `hooks-disabled.json`, and every guard that declares no classifier. An absent `.agent/governance/profile.json` is not an error: the controls run log-only and never hard-deny. A malformed `profile.json` while a profile is enforced denies the guarded class until the file is fixed. The 3000 ms watchdog timer covers only the wait for input, because a timer cannot fire while `evaluate` runs. For a call the classifier covers, `evaluate` runs under a `vm` time limit of 3000 ms less the time already spent, at least 100 ms (`hooks/lib/health.js`). A hook or a call outside the class has no limit on `evaluate`: when it hangs, Claude Code ends it at its own timeout, with no output and no record. The limit does not end a blocking native call, such as a read of a FIFO. The exception still never exits non-zero to block. In blocking mode only, `code-scan` (FR-220) and `goal-guard` (FR-219) also fail closed. They run through `transform()` with `failClosedFor` and `closedOutput`: `code-scan` prints the PreToolUse deny, and `goal-guard`, which runs after the tool, replaces the result through `updatedToolOutput`. An absent, unreadable, or malformed `rule-modes.json` reads as advisory, so both then fail open.

**Requirements for hook code:**
- Deny only through the `permissionDecision: "deny"` JSON with exit 0 returned by the decision function `evaluate(input)` of a guard, whose only I/O is file reads that a test can replace; a guard asks only through the `permissionDecision: "ask"` JSON with exit 0 when `evaluate` returns `ask: true` (the PR posting ask hook); never exit 2 and never exit non-zero to block. The other denies are the `code-scan` rule deny (a finding at High confidence and HIGH or CRITICAL severity from a rule the store marks blocking) and the fail-closed deny of a security-critical guard or of `code-scan` in blocking mode; `goal-guard` in blocking mode replaces the tool result instead (the exception above)
- On any failure print only `{"systemMessage": "..."}` to stdout and exit 0, except a guarded-class call of a security-critical guard or of `code-scan` in blocking mode, which prints the deny JSON and exits 0, and of `goal-guard` in blocking mode, which prints the replacement result (the exception above); if that write fails, exit 0 silently
- Every hook command goes through an ES5 entry file (`hooks/*.js`) that gates the Node version before loading the real module; set `timeout` in `hooks.json`
- Record failures in `${CLAUDE_PLUGIN_DATA}/hook-health.jsonl` without command text, arguments, environment values, or stdin
- A guard whose self-test denies a known-safe command, and a filter (`injection-filter`, `prose-advisor`, `fsa-log`) whose self-test fails in any way, is auto-disabled (with a warning) and stays listed until a later self-test passes every case; a guard that only misses a known-prohibited command keeps its state; the filters `confirmation-record` and `purpose-capture` are auto-disabled in the same way; a failed `writing-context` or `goal-guard` self-test is reported only, and so is a failed `audit-log`, `data-access-log`, `gate-evidence`, or `code-scan` self-test; a guard whose self-test asks on a known-safe command (the PR posting ask hook) is treated like one that denies it. `/assist-plugin:health` shows the state
- The `fsa-write-bar` shell route (FR-223) is on the security-critical list above and passes `failClosedFor` to `guard()`: an error or timeout after the input was parsed denies a subagent `Bash` command that names a protected path, and every other call fails open. Its self-test denies a known-safe command only if the bar has a bug, so such a result disables the whole bar like any guard ([Shell Write Path](#shell-write-path))
- The `pr-verdict-guard` (FR-214) denies `gh pr review` with any verdict flag (`--approve`, `--request-changes`, `--comment`) and `bkt pr approve` or `decline` for a PR unless `.agent/governance/confirmations/confirmations.jsonl` holds a confirmation for that PR and verdict. It reads that file by file reads alone and never `pending.jsonl`, so a pending-action record never satisfies it. The denial names the missing confirmation and repeats no command text beyond the PR number and the verdict; on an allow it logs the confirmation reference to `pr-verdict-log.jsonl`. It is on the security-critical list above and passes `failClosedFor` to `guard()`, so an error or timeout after the input was parsed denies a command that looks like a PR verdict post. It is additive (PN-5): `pr-post-ask` still asks and is not suppressed, a deny from the guard wins over the `pr-post-ask` ask, and after a recorded confirmation the user may still see the `pr-post-ask` prompt (two prompts, accepted as defense in depth). It does not cover `bkt pr comment`, a `bkt api` call, `gh pr merge`, `close`, or `comment`, or a SARIF upload. `pr-post-ask` asks for those `gh pr` and `bkt pr` commands and for a `bkt api` call that may write; it does not cover the `gh api` SARIF upload, which rests on the confirmation flow of `/do`. Like `pr-post-ask`, it is best-effort. This guard reads the string of a Bash `eval`, two levels deep, and denies a deeper string that names a verdict post as unreadable. Forms it does not read include a redirection holding `&` or `|` before or among the words (`>&2 gh`, `gh 2>&1 pr ...`); a redirection joined to a word (`gh>/dev/null`); `<> f`; `{fd}>f`; a redirection whose target holds a space, between `eval` or `-c` and its string; a `$"..."` string and the hex, octal, and unicode forms of `$'...'`; forms such as `bash -euo pipefail -c`, `bash -ce`, `bash -c --`, and `bash --rcfile f -c`; and `coproc` and `setsid`. The PR verdict guard reads no `bash -c` string at all. At the nesting cap, literal quotes or backslashes in an unquoted `eval` can hide the real PR number. It also does not read a verdict post inside a command substitution, an `eval` of a variable, or a command string run by another program
- The `phi-outbound-guard` (FR-233) and the `ferpa-disclosure-guard` (FR-246) are on the security-critical list above and pass `failClosedFor` to `guard()` (the same classifier, built on the same outbound surface): an error or timeout after the input was parsed denies a `WebFetch` call, a `gh pr` or `bkt pr` post command, or an inline-comment API call (`gh` or `bkt api` to a pull request's comments path), and every other call fails open. Their self-tests deny a known-safe call only if a guard has a bug, so such a result disables that guard like any guard. Rules, keys, and limits: [Outbound data guards](#outbound-data-guards)
- The `consistency-check-only` guard (FR-384, FR-385, FR-386) judges the `Bash` calls of `requirements-gatherer`, `solutions-architect`, `task-planner`, and `planner` and permits two command forms. The check form is `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]`, where the second word equals the script path under `${CLAUDE_PLUGIN_ROOT}` and the command holds no shell metacharacter. The read-only search form (`hooks/lib/search-command.js`) is `grep` or `find` with a fixed flag list, patterns in single quotes, and every path inside the git root, piped only into `head`, `sort`, or `wc`; with no git root every search is denied. Under a Read deny rule in a settings file, a broad `grep` (recursive, or with a path that is not an existing regular file) is denied too. Both guards deny a judged command longer than 8192 characters. For `solutions-architect` it also permits what the mermaid predicate permits, and `sa-mermaid-only` permits the check form and the search form too, so neither guard denies a legitimate call. `developer-tester` holds no `Bash`. It is on the security-critical list above and passes `failClosedFor` to `guard()`: an error or timeout after the input was parsed denies a judged editor's `Bash` call, and an unresolved plugin root denies the check command. Unreadable input, a disabled guard, and a launcher failure let the command proceed with a `systemMessage`. Known limits (KL-22): a command built from a variable, a command string run by another program, symlinks (not resolved), a script piped into a shell, and PowerShell write verbs. A search also follows a symlink that leaves the project (KL-24), and a search of a path tagged `student-record` or `PHI` leaves no `data-access` record (SKL-41).
- The two requirements scripts have no hook. `scripts/check-requirements-consistency.js` compares a requirements set's Markdown with its JSON projection and with itself, prints one line per mismatch, writes no file (NFR-053), and exits 0 when it ran or 2 on an operational error; it never blocks. `scripts/render-requirements.js` regenerates the JSON projection from the Markdown (the source of truth) and is run only by the main-session `/do`; no subagent runs it and no agent hand-edits the JSON (FR-383)
- The `prose-gate` denies a write to a prose file only when the text the write adds holds a block-tier tell (em dash, chatbot residue, curly quote, summary label); text already in the file is never judged. The `prose-advisor` and `writing-context` never block. Like every guard, all three fail open
- The `commit-attribution-guard` denies a git or gh command only when the message or body it can read holds an AI attribution line; a message it cannot see passes ([No AI Attribution Rule](#no-ai-attribution-rule))
- The `injection-filter` is defensive and fail-open: it rewrites a tool result or subagent prompt only on a positive rule match (and asks the user to confirm a rewritten subagent prompt), never blocks, only warns about the user's own typed prompt, and is auto-disabled if its benign/injection self-test corpus fails
- The `goal-guard` (FR-219, FR-238) is a rule-based alignment check, advisory by default, on `WebFetch`, `WebSearch`, and `mcp__*` results (`PostToolUse`, `timeout` 5). It matches a fixed rule set in `hooks/lib/hijack-rules.js` against attacker-controlled text, so it calls no model and makes no network request (decision D-13, NFR-027), holds no write tool, and adds no tool grant. It reads the rule-mode store `.agent/governance/rule-modes.json`; an absent, unreadable, or malformed store, or a `goal-guard` value other than `"blocking"`, means advisory. On a match it appends a `goal-guard` would-deny record to the governance audit log (rule id and family, rule count, tool name, agent identity) and an advisory finding with rule_id `goal-guard` to `.agent/governance/review-findings.jsonl` (the FR-238 baseline), and when nothing matches it appends a `pass` record (tool name and agent identity, no rule id); neither holds the result text, a URL, a query, a path, or a secret, and a tool or event outside the matcher leaves no record. In advisory mode the hook withholds, rewrites, and prints nothing, so it blocks nothing, and it fails open: a failed or refused append is noted in `hook-health.jsonl` and the result proceeds. After the user runs `scripts/promote-rule.js goal-guard` (which needs the FR-238 baseline and the 90% precision bar first; see [PROMOTION_RUNBOOK.md](../docs/PROMOTION_RUNBOOK.md)), the store marks it blocking: a result that matches a hijack rule is withheld by replacing it through the PostToolUse `updatedToolOutput` path, and the hook fails closed (NFR-028, by the 2026-11-13 decision) for a result it cannot finish checking, so the tool has already run and only what reaches the model is limited. The rules are a heuristic signal, not a boundary. It does not read the user's goal. Its self-test is report-only: a failure reports weak detection and never disables the hook

---

## Write guard lists

`fsa-write-bar` enforces these lists from `hooks/lib/fsa-paths.js`. This section is the source of truth: `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` exits 1 while the code differs, and the fix is to edit the JavaScript. The first column holds the exact code string. Removing or narrowing an entry under Protected globs, Protected files, or Auto-loaded names, or any change to the Task-plan glob, needs a user decision recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry) before the JavaScript follows this section. The Protected globs and Protected files also bind a subagent `Bash` command ([Shell Write Path](#shell-write-path)).

### Protected globs

| Glob | Meaning |
|---|---|
| `**/.agent/main-plan/**` | The `/do` plan files, which hold sign-off and waiver state; no subagent writes them |
| `**/.agent/review/**` | The `/do` findings artifacts, written only by the orchestrator; no subagent writes them. The SARIF `.agent/reviews/` directory is a different path |
| `**/.agent/context/**` | The run context store, test reports, and logs, recorded by the main-session orchestrator (the report script writes its own reports); no subagent writes them or runs `run-context.js record` |
| `decisions/**` | The per-decision records of the repository-root `decisions/` directory, written only by the `/do` orchestrator or the user; no subagent writes them. The glob is anchored at the project root: a deeper folder such as `src/decisions/` is outside it. A subagent may read it. A decision file is never modified after it is written; that is a behavior rule of the decisions layout, not a hook check |
| `**/.agent/governance/confirmations/confirmations.jsonl` | The user's PR-verdict confirmations, written only by the `UserPromptSubmit` confirmation hook; `fsa-write-bar` denies a write of it to every caller, the main session included, of a write tool (a main-session shell command is not judged) |
| `**/.agent/governance/confirmations/pending.jsonl` | The pending PR-verdict actions that the main-session `/do` orchestrator writes; no subagent writes it, the main session may |
| `**/.agent/logs/governance/**` | The governance audit log: the hash-chained `audit.jsonl`, its rotated segments, and its lock file, written by the guard runtime and the audit-writer hook through `hooks/lib/audit-chain.js`; no subagent writes it |
| `**/.claude/settings.json` | The committed project settings file, whose `env` block holds the [governance profile](#governance-profiles) flag; the user applies any change, and no subagent writes it (the plugin never writes a settings file) |
| `**/.agent/governance/profile.json` | The governance profile data file (data-class globs, PHI patterns, FERPA receiving-party allowlist, student-record patterns, 99.32(d) exceptions, BAA references); the user maintains it, and no subagent writes it. A subagent may read it |
| `**/.agent/governance/session-purpose.json` | The [session purpose record](#session-purpose), written only by the `UserPromptSubmit` purpose-capture hook; `fsa-write-bar` denies a write of it to every caller, the main session included, of a write tool (a main-session shell command is not judged). A subagent may read it |
| `**/.agent/governance/rule-modes.json` | The [rule-mode store](#severity-routing): the advisory or blocking mode of each severity-routing rule, written by a hook, the `/do` orchestrator, or the user-run `scripts/promote-rule.js`; `fsa-write-bar` denies a subagent write of it, and the main session is not judged. A subagent may read it. An absent or malformed store means advisory for every rule |

### Protected files

| File name | Meaning |
|---|---|
| `DECISIONS.md` | The decision log, in any directory; no subagent writes it |

### Auto-loaded names

| File name | Meaning |
|---|---|
| `CLAUDE.md` | Claude Code loads it into later sessions |
| `CLAUDE.local.md` | Claude Code loads it into later sessions |
| `AGENTS.md` | Claude Code loads it into later sessions |

### Task-plan glob

| Glob | Meaning |
|---|---|
| `docs/task-plans/task-plan-*.md` | The only files `task-planner` writes: a `task-plan-*.md` file directly under `docs/task-plans/` of the git root of the session's working directory (a worktree uses its own root); root-level task plans in older projects are read, never written |

---

## Shell Write Path

`fsa-write-bar` also judges a `Bash` call from a subagent (an `agent_id` is present), so the protected paths in [Write guard lists](#write-guard-lists) cannot be written through the shell. `hooks/lib/shell-writes.js` reads the command and returns the paths it would write; the call is denied when one of them is on the Protected globs or Protected files lists (`.agent/main-plan/**`, `.agent/review/**`, `.agent/context/**`, `decisions/**`, `DECISIONS.md`, `.agent/logs/governance/**`, the confirmation store, `.claude/settings.json`, `.agent/governance/profile.json`, `.agent/governance/session-purpose.json`, and `.agent/governance/rule-modes.json`), and any path a later step adds to those lists is covered without a change here. A glob that starts with a directory name instead of `**/` (`decisions/**`) is anchored at the project root, so the route also judges the target as a path relative to each project root (the working directory and `CLAUDE_PROJECT_DIR`) before it matches the glob.

- **Forms judged:** output redirection (`>`, `>>`, `>|`, `N>`, `>&FILE`, and a here-document that feeds a redirected command), `tee`, `sed -i`, `perl -i`, `cp`, `mv` (the source too, because it is removed), `rm`, and the same-shaped `unlink`, `rmdir`, `shred`, `truncate`, `touch`, `dd of=`, `install`, `ln`, `curl -o`, and `wget -O`. Each lexed part of a chained command is judged on its own. The text of a `$( )`, backtick, or process substitution (also inside `${ }`), `eval`, `sh -c` and `bash -c` (with shell options and `--` around the string), `${ command; }`, and a here-document that feeds a shell is judged as a command of its own.
- **Record runs:** a command whose words hold `run-context.js` or `run-context` directly followed by `record` is denied, whatever redirection, brace group, or wildcard spells it. A word made only of wildcards that could spell `record` counts; a word made only of variables does not. A script word over the path limit counts as the script. A `grep`, `ls`, or `cat` command is not tested.
- **Redirections, braces, and long options:** a redirection operator and its operand are not arguments, a process substitution is one word whose text is judged as a command, a brace group is read as the words it expands to (ranges with a step included; past the limits, as any text with the letters around it kept), and a long option counts in every shortened form.
- **Directory copies:** a `cp`, `mv`, `install`, or `ln` is denied when its destination names a protected directory, when a source's name would become a protected path, a protected directory, or a directory above one inside it (with `--parents`, the whole source path), when a `cp` of a directory's contents targets a directory above a protected path, or when a source takes the place of such a directory. The rules read names, never what a source holds.
- **Commands that cannot be read:** an unclosed quote or substitution, a here-document whose delimiter line never comes, a `case` inside a substitution, a `(( ))` or `$[ ]` whose end cannot be told (a quote, substitution, or over 1,000 characters inside), a here-document still waiting when a substitution opens a line or closes, a `(` joined to a word other than `name()` at a command or `name=(`, or brace groups over 1,024 words. Such a command is denied when its text names, or could spell, a protected path, `.agent`, `.claude`, or a `record` run. That text check decodes ANSI-C escapes, joins continued lines, reads an extglob or brace group as any text, and counts a bare `decisions` after a `cp`, `mv`, `install`, or `ln`.
- **Shell syntax:** `<<` inside `(( ))`, `$(( ))`, `$[ ]`, or an array subscript at a command position is a shift; `$$` is one parameter; a `cd` into `.agent`, `.claude`, or `decisions` through a variable path is followed; `function NAME` and `coproc` are skipped before the program word; a wildcard `cd` operand stays a pattern.
- **Work limits:** a command whose brace expansion, targets, and copy source and destination pairs exceed the limits, that nests past the stack, or that takes over 1.5 seconds to read, is denied outright.
- **Reads stay allowed:** `cat DECISIONS.md`, `grep x .agent/main-plan/plan.md`, and `<` input redirection yield no write target. A write to any other path is not judged, and the per-agent limits (test paths, task-plan scope, dot paths) apply to the four write tools only.
- **Names the shell expands:** a glob in a target (`DECISION?.md`, `.agent/main-pl*/p`), a quoted or escaped spelling (`DECI""SIONS.md`, `$'\x44ECISIONS.md'`), a relative target under a protected directory (after `cd .agent`, or when the session's working directory is inside one), and `rm -rf` or `mv` of a directory that holds a protected path (`rm -rf .agent`) are judged. A glob whose literal part could spell a protected file is denied: `rm *.md` could match `DECISIONS.md`, so a command that needs to remove Markdown files names them. A copy or move into a directory (`cp /tmp/DECISIONS.md .`, `mv x .agent/main-plan/`) is judged by the file it creates in that directory; a destination without a trailing slash counts as a directory when it exists as one. A target made only of a variable or wildcards (`> "$OUT"`, `rm -rf build/*`) is not judged, except that a copy into such a destination is judged by each source's name, in the working directory and in each project root.
- **Main session:** not judged on this route. As for the write tools, only a subagent is barred, except that `confirmations.jsonl` and `session-purpose.json` stay denied to every caller of a write tool.
- **Fail-closed (NFR-028, FR-223):** `fsa-write-bar` passes `failClosedFor` to `guard()`. An error, an uncaught exception, or a timeout after the input was parsed denies a subagent `Bash` command that names a protected path (loosely, quotes ignored and `\xNN` escapes decoded); a command outside that class, a write-tool call, unreadable input, and a disabled guard proceed with a warning; a call outside the class that hangs proceeds with no warning and no record, because Claude Code ends the hook. A command or a target too long or too deeply nested to read is denied outright. Each denial is logged to the governance audit log under the rule id `fsa-write-bar.shell-write`.
- **Known limits, recorded and not closed:** a project root that a copy of a directory's contents, or a source that takes its place, names only as `.` or a variable; a `record` run built from a variable; a protected name split across two or more brace groups inside one word that is itself over the limits (8,192 characters, 64 groups, or 1,024 results); a command built from a variable (`$CMD x`, `eval "$X"`, `bash -c "$X"`) or run from a script file; a command string passed to another program (`python -c`, `node -e`, `awk`, `find -exec`, `xargs` fed from a pipe, `git checkout -- FILE`, `rsync`), and a script piped into a shell; symlinks and other aliases of a protected path, which are not resolved; `rm -rf .` and other removals that name a directory above a protected path only as `.` or a variable; PowerShell write verbs (`Set-Content`, `Out-File`, `Move-Item`), which FR-223 does not name and the `Bash` registration does not see; and the main session, which the shell route does not judge. The bar is a guardrail with these gaps, not a boundary against a determined agent.
- **Known limits of the shell reader, recorded and not closed:** it is not Bash, and each form below can let a protected write through.
  - Line ends and blanks: a backslash and line break inside an operator, keyword, or `$` form; a lone carriage return; a here-document end that Bash finds elsewhere (carriage return, continued line, `$'E'` or `$(x)` delimiter, form feed or no-break space).
  - Quotes and nesting: an apostrophe inside a double-quoted `${ }`; backquotes nested in backquotes, or escaped text inside them; `${ command; }` inside a here-document body; an array subscript holding a quote, `$`, or a separator, away from a plain `<<` shift.
  - Lost words: a segment with only redirections or a here-string or here-document; `>&-` joined to a file name; a brace group whose first `}` comes before its comma.
  - Program words: `NAME+=` and `NAME[...]=` assignments, `builtin`, a wildcard program name, `time -p --`, long wrapper options such as `stdbuf --output L`, and `env -C`.
  - Directory tracking: a `cd` in a subshell or pipeline, `cd -`, `popd`, a failed `cd`, and a variable `cd` into any other folder.
  - Names: a bracket class that holds a colon (`[[:upper:]]`); nested extglob or brace groups, a collapsed word ending in a separator, and a bare `decisions` not in last place, in the text check of an unreadable command.
  - Subscripts: away from a command position, `name[...]=` holding a blank and `#` hides the here-document and `case` text after it from the reader.
  - Time limit: target handling after the scanners is not timed, so a crafted command with very long `cd` paths and many operands can outlast the hook timeout.
  - Brace commands: `${ command; }` is judged only when it stands alone and holds no inner `}`; one nested in `${x:-...}` is not judged.
  - Variable `cd` back: after a variable `cd` into a protected folder, a variable `cd` out is not followed, so a later relative write can be denied.

---

**Background work:** an agent does not wait on background work with a shell loop (an `until`, `while`, or `for` loop whose body is a `sleep`, or a `sleep`-led command that watches a file, log, or process); it relies on the Claude Code background-completion notification plus a single `Read` of the task output file, and uses the `Monitor` tool to react to output or a status change while other work continues (see the `code` skill, "No polling for background work").

---

## PR Confirmation Token Rule

A PR verdict posts only after the user confirms it with a per-action token. The token binds the confirmation to one PR and one verdict, so a pasted or injected "yes" confirms nothing.

- **Format:** 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (letters and digits without I and O). The user may type it in any case.
- **Lifetime:** single-use, and it expires 5 minutes after the pending record is written (an estimate, not a measured figure, until it is set against the NFR budget).
- **Placement:** `/do` writes the pending-action record (PR, verdict, token, `session_id`, creation timestamp) to `.agent/governance/confirmations/pending.jsonl` and shows the token next to the option it belongs to. The user confirms by including that token in their own typed chat message. A token on a quoted line (starting with `>`) or inside a code fence is ignored, and a token in PR text, a file, or a tool result never counts.
- **Writers:** `/do` writes `pending.jsonl` and never `confirmations.jsonl`. The `confirmation-record` hook (`UserPromptSubmit`) writes `confirmations.jsonl` only when the user's message carries the token of an unused, unexpired pending record of the same session, then consumes the token by marking that record used. An affirmative without the token, and an unknown, used, expired, or other-session token, record nothing. A pending record carries no authority; only the hook's confirmation record does.
- **Scope:** one confirmation covers one PR and one verdict. The record holds a reference to the user's message, never its text (NFR-031).
- **Fail-open for the prompt:** a hook failure lets the user's message through and records no confirmation; the PR-verdict guard then has nothing to allow. The [Hook Fail-Open Rule](#hook-fail-open-rule) applies.

Flow detail: [pr-review-flow.md](../skills/do/references/pr-review-flow.md#confirm).

---

## Governance profiles

The SOC 2, HIPAA, and FERPA control profiles are all **enforced by default**. A project opts a profile out one at a time, and the opt-out is a change the user applies; the plugin never creates or edits `.claude/settings.json`, `.claude/settings.local.json`, or `.agent/governance/profile.json`. Core logging (the audit log) is always on and is not part of any profile.

- **Flag:** `ASSIST_PLUGIN_COMPLIANCE_OPT_OUT`, a variable in the `env` block of the committed project `.claude/settings.json`. Its value is a comma-separated list of the profiles to turn off, from `soc2`, `hipaa`, and `ferpa` (case and spaces are ignored). An absent flag, an empty value, or a token that names no profile turns nothing off, so a typo never disables a control. Example that turns FERPA off and keeps the other two on:

  ```json
  { "env": { "ASSIST_PLUGIN_COMPLIANCE_OPT_OUT": "ferpa" } }
  ```

- **Where it is read:** `hooks/lib/data-class.js` parses the committed `.claude/settings.json` directly. It never reads `process.env`, because Claude Code places `.claude/settings.local.json` above the project file and a merged read would let a personal override turn enforcement off. A flag set only in `.claude/settings.local.json` is ignored and `/assist-plugin:health` reports it. Every control that needs a profile reads it through that library.
- **Opting out:** the user adds the profile to the flag in the committed `.claude/settings.json`, then records the decision as a `decisions/` record whose heading names the profile and says opt-out, disable, or off (the check reads both `decisions/` and `DECISIONS.md`). The next session start appends a profile-disablement event (the profile and the time) to the audit log, once per project while the profile stays off. `/assist-plugin:health` reports a profile that is off with no such decision heading.
- **Data file:** `.agent/governance/profile.json` holds the data-class globs, the PHI patterns (`phi_patterns`), the FERPA disclosure keys (`student_record_patterns`, `ferpa_receiving_parties`, `ferpa_exceptions`; see [Outbound data guards](#outbound-data-guards)), and the BAA record (`external_systems` and `baa_references`: the external systems that may receive data, and one reference of identifier, counterparty, and date for each; see [Outbound data guards](#outbound-data-guards)). `data_classes` maps `student-record` and `PHI` to lists of path globs relative to the project root (`{"data_classes": {"student-record": ["records/**"], "PHI": ["data/patients*.csv"]}}`); a path that matches both classes is `PHI`. An absent file leaves nothing tagged, so the tagged-path controls run log-only and never hard-deny. A malformed, unreadable, or oversized file, or a `data_classes` value of the wrong shape, makes those controls deny their guarded operations until it is fixed while the HIPAA or FERPA profile is enforced (NFR-028); `/assist-plugin:health` names the file and the problem.
- **Protection:** a subagent write to `.claude/settings.json` or `.agent/governance/profile.json` is denied by [Write guard lists](#write-guard-lists), through the write tools and through the shell ([Shell Write Path](#shell-write-path)). Reads are allowed. The main session is not judged, so the user's own edit goes through.

---

## Outbound data guards

Two `PreToolUse` guards judge the same outbound surface and share one payload reader (`postPayloads` in `hooks/lib/pr-verdict.js`): a `WebFetch` call (its `url` and `prompt`) and a `gh pr` or `bkt pr` command that posts (`create`, `edit`, `comment`, `review`, `merge`, `close`, `approve`, `decline`, `update`, `reply`), and a `gh api` or `bkt api` call to a pull request's comments path (the inline-comment post, judged in the form `/do` writes). The payload is the body, title, and text options, a `--body-file` or `-F` file (a file read, at most 1,000,000 characters), a heredoc fed to `-F -`, and the `sh -c` string of a part and the string of a Bash `eval` (two levels; `eval "$X"` is not read, and a deeper string that loosely names a post makes the guards judge the whole command). Both register on `WebFetch|Bash|PowerShell` with `timeout` 5, read their profile flag through `hooks/lib/data-class.js` (never `process.env`), and are on the security-critical list of the [Hook Fail-Open Rule](#hook-fail-open-rule). Both share these profile states:

- **No `profile.json`:** log-only. Nothing is tagged and no pattern exists, so the guard records nothing and never denies.
- **Malformed `profile.json`, or a bad value under one of the guard's keys, while its profile is enforced:** the guard denies every covered call until the file is fixed (NFR-028). A project root that cannot be found counts as an unreadable configuration.
- **Profile opted out** in the committed `.claude/settings.json`: the guard allows every call.
- **Error, timeout, or unreadable configuration after the input was parsed:** the guard denies the covered call and logs the failure. `ls`, reads, and every other call still pass. The hook prints the deny JSON and exits 0, never a non-zero code.

**PHI outbound guard (`phi-outbound-guard`, FR-233, HIPAA profile).** It denies a covered call whose payload matches a PHI pattern or names a PHI-tagged path. The patterns come from `phi_patterns` in `profile.json`:

```json
{ "phi_patterns": [{ "name": "mrn", "pattern": "MRN[-: ]?\\d{6,10}" }, "\\b\\d{3}-\\d{2}-\\d{4}\\b"],
  "data_classes": { "PHI": ["data/patients*.csv"] } }
```

`phi_patterns` is a list of at most 200 entries. An entry is a regular expression source (up to 512 characters) or an object `{name, pattern}`; a `name` is 1 to 40 of letters, digits, `.`, `_`, `-`, and an unnamed entry is `pattern-N`. Matching is case-insensitive. A pattern that does not compile or matches the empty string makes the profile unusable, so the guard denies. A payload over 1,000,000 characters, or a scan that outruns its 1.5 second budget, cannot be judged and is denied. The denial names the rule or pattern and the class, never the matched value.

**BAA rule (`phi-outbound-guard`, FR-234, HIPAA profile).** While HIPAA is enforced, the PHI outbound guard also denies a covered call to an external system that `profile.json` lists but holds no BAA reference for (rule `phi-outbound.baa`). The plugin checks that a reference exists and never reads or assesses the agreement text. The rule runs after the PHI pattern and path checks. It reads two keys of `profile.json`:

```json
{ "external_systems": [{ "name": "github", "hosts": ["github.com"] }, { "name": "model-provider", "hosts": ["api.anthropic.com"] }],
  "baa_references": [{ "system": "model-provider", "identifier": "BAA-2026-014", "counterparty": "Example Inc.", "date": "2026-03-01" }] }
```

- `external_systems`: a list of at most 100 `{name, hosts}`. `name` is one token of letters, digits, `.`, `_`, `-` (1 to 63 characters, starting with a letter or digit), unique in the list, and not a placeholder. `hosts` is a list of at most 20 hostnames; a call to a host, or to a subdomain of it, is a call to the system. Case and a trailing dot are ignored.
- `baa_references`: a list of at most 500 `{system, identifier, counterparty, date}`. `system` matches an `external_systems` `name` exactly. `identifier` (up to 80 characters) and `counterparty` (up to 120 characters) are text with no control character and are not placeholders (`unstated`, `none`, `n/a`, `unknown`, `tbd`). `date` is a real calendar date written `YYYY-MM-DD`.

The system of a call is the host of the `WebFetch` `url`, or the default host of the PR-post platform (`gh` is `github.com`, `bkt` is `bitbucket.org`). A call to a host that no listed system names is not judged, and a project with no `profile.json` runs log-only. A bad value under either key makes the configuration unusable, and the guard denies every covered call until it is fixed (`phi-outbound.config`). The denial names the system, never a URL or a payload. `/assist-plugin:health` reports the profile as READY, or NOT READY with each system that has no reference. The readiness report and the rule apply only while HIPAA is enforced. Known limit: a GitHub Enterprise or self-hosted Bitbucket host reached through `gh` or `bkt` is judged as the default platform host.

**FERPA disclosure guard (`ferpa-disclosure-guard`, FR-246, FERPA profile).** It is the FERPA analogue of the PHI guard and the only control cited against 34 CFR 99.32, which governs recording disclosures of education-record data and makes the legitimate interest mandatory (99.32(a)(3)(ii)). Its status is **to verify** until the exception handling is reviewed (NFR-033). It is not marked complete and is not full 34 CFR 99 compliance.

A call carries education-record data when the payload matches an entry of `student_record_patterns`, or names a path (or a `--body-file`) that `data_classes` tags `student-record`. Any other call is allowed with no entry. The guard reads three keys of `profile.json` (PN-8):

```json
{ "student_record_patterns": [{ "name": "sid", "pattern": "\\bS\\d{8}\\b" }],
  "ferpa_receiving_parties": ["district-registrar", "state-education-agency"],
  "ferpa_exceptions": [{ "party": "parent-guardian", "exception": "99.32(d)(1)" }],
  "data_classes": { "student-record": ["records/**"] } }
```

- `student_record_patterns`: same shape and limits as `phi_patterns`.
- `ferpa_receiving_parties` (the allowlist): a list of at most 500 party identifiers. An identifier is one token of letters, digits, `.`, `_`, `@`, `:`, `-` (1 to 64 characters, starting and ending with a letter or digit), and not a placeholder (`unstated`, `none`, `n/a`, `unknown`, `tbd`). Matching ignores case.
- `ferpa_exceptions` (the 34 CFR 99.32(d) list): a list of `{party, exception}`, where `party` is an identifier as above and `exception` is a citation such as `99.32(d)(1)` or `99.32(d)(5)(i)`. A party named here needs no disclosure entry and no legitimate interest, and the call proceeds.

The payload declares the party and the interest, one line each, in any case: `Receiving-Party: district-registrar` and `Legitimate-Interest: accreditation-review`. The words may be joined by `-`, `_`, a space, or nothing, and `=` works for `:`, so a `WebFetch` query string (`?receiving_party=district-registrar&legitimate_interest=audit`) declares both. The value is one token; the interest is a lowercase label of letters, digits, `.`, `_`, `:`, `-` (1 to 64 characters). The guard cannot judge whether an interest is legitimate; it requires that one is stated.

`profile.json` is the trust anchor. A subagent assembles the payload, so the protected allowlist, not the payload text, decides which parties pass. `profile.json` is already one of the six protected paths of FR-245; the guard adds no hook-written declaration store and no seventh path. Decision, in order:

1. More than one distinct party or interest declared: deny (`ferpa-disclosure.ambiguous`).
2. Party listed in `ferpa_exceptions`: allow, record nothing.
3. No party, or a placeholder: deny (`ferpa-disclosure.missing-party`).
4. No interest, or a placeholder: deny (`ferpa-disclosure.missing-interest`).
5. Party not in `ferpa_receiving_parties`: deny (`ferpa-disclosure.party-not-allowed`), with no disclosure entry.
6. Otherwise append one `ferpa-disclosure` event and allow. If the append fails the call is denied (`ferpa-disclosure.log-failed`), because a disclosure that cannot be recorded is not allowed.

A missing field is a deny, never a logged-and-flagged entry, and the log never holds `unstated` for the party or the interest. The `ferpa-disclosure` event is an attributed record: the operation `disclose`, the `student-record` class tag, the path when the call named a tagged path, the agent identity, the human authorizer, and the timestamp, plus the tool, `receiving_party` (the allowlist's own identifier), and `legitimate_interest` (the label). It never holds education-record content or payload text (NFR-031). A denial names the rule and the field, never the payload.

**Known limits** (recorded, not closed). Detection is imperfect: a paraphrase of PHI or education-record data escapes a pattern, because the guards match text, not meaning. Each guard judges one call at a time and keeps no session state, so a payload built from content read earlier from a tagged path goes unseen; session-level taint tracking is out of scope. The FERPA guard cannot tell whether the declared party is the real destination. A path tagged both classes is `PHI`, so only the PHI guard judges it. A payload built at run time (a variable, a pipe, a script), a `gh api` or `bkt api` call other than an inline-comment post, a REST call, and a shell alias are not covered. Both guards judge an inline-comment post in the form `/do` writes (`gh api` or `bkt api` with an explicit POST method and an `--input` file that reads as a regular file; an oversized file denies). A hand-written variant (no or repeated method flag, a `-p` value, a `#` fragment, `-F @file` or a bkt `-F` field, stdin or process-substitution input, a payload file the hook cannot resolve or read, JSON escapes) is not judged (known limitation, decisions/20261223-02-known-limitation-lane-reviewers-cwe-693.md). The `bkt` option names are best effort. A recorded disclosure is written before the call runs, so a call that another hook denies still leaves its event. A pattern with catastrophic backtracking runs into the 3000 ms evaluation limit, and the covered call is denied as `timeout` until the pattern is fixed; the author of `profile.json` owns the pattern cost. Any audit append cut off by that limit (a FERPA disclosure, or a record of a blocking `goal-guard` or `code-scan`) can leave `audit.lock` for up to 30 s. In that window disclosures are denied and other audit records are lost. Forms the shared payload reader does not read include a redirection holding `&` or `|` before or among the words (`>&2 gh`, `gh 2>&1 pr ...`); a `--body-file` or `-F` file named after such a redirection (`gh pr comment 1 2>&1 --body-file f`), which is not opened; `&>/dev/null` before the body; a redirection between an option and its value (`--body >log "x"`); a redirection joined to a word (`gh>/dev/null`); `<> f`; `{fd}>f`; a redirection whose target holds a space, between `eval` or `-c` and its string; a `$"..."` string and the hex, octal, and unicode forms of `$'...'`; forms such as `bash -euo pipefail -c`, `bash -ce`, `bash -c --`, and `bash --rcfile f -c`; and `coproc` and `setsid`. Neither the reader nor the guards cap the size of the command text, so a very large covered call ends at the evaluation limit (denied), and a very large uncovered one can run to Claude Code's timeout.

---

## Session purpose

The FERPA and HIPAA access logs record why an agent touched a tagged path. The reason is the purpose the user declared for the session, and only a hook writes it, so text in a PR, a web page, a file, or model output cannot forge it (FR-247). This is the same trust model as the confirmation store.

- **Declaration form:** the first non-blank line of the user's own message starts with `Purpose:` (any case), then the purpose on that same line, 1 to 200 characters, with no control character. Example: `Purpose: review grading anomalies`. Only the first non-blank line counts. A `Purpose:` line further down (pasted PR or file text), in a quote line starting with `>`, or inside a code fence is not a declaration. A declaration that is empty, too long, or holds a control character is not recorded, and the hook shows why.
- **Writer:** the `purpose-capture` hook (`UserPromptSubmit`, `timeout` 5) writes `.agent/governance/session-purpose.json` with `fs` through `hooks/lib/purpose-record.js`, and names the writer `hook`. `/do` and every agent write no purpose record. The write bar denies every tool caller a write of the file ([Write guard lists](#write-guard-lists)) and denies a subagent a shell write of it ([Shell Write Path](#shell-write-path)). The hook reads only the typed prompt and the session id; model output, tool results, and PR, web page, or file text never count as a purpose.
- **Record:** `{purpose, writer, session_id, timestamp}`. It holds the declared purpose and the writer, plus the session and the time. It never holds the rest of the prompt text (NFR-031). A newer declaration replaces the old record. The record belongs to one session: the access-logging hooks read it through `readPurposeRecord` and `currentPurpose` in `purpose-record.js`, passing the session id, and a record of another session reads as no record.
- **No declaration:** the hook writes no record and prints nothing. The access-logging hooks then log the purpose as `unstated` and flag the record. A missing purpose is never a reason to deny an access (FR-230).
- **Fail-open for the prompt:** a hook failure lets the user's message through and records no purpose, so the access logs show `unstated`. The [Hook Fail-Open Rule](#hook-fail-open-rule) applies.
- **Known limit:** one project holds one record, so two sessions on the same project overwrite each other and the older session then reads `unstated`.

---

## Severity routing

A finding routes by severity and confidence under [severity-policy.md](severity-policy.md) (the policy version on the Policy version line of `severity-policy.md`, which counts only once approved in a decision record). `hooks/lib/severity.js` holds the policy as one pure function, `route(finding)`, which returns `block-merge`, `inline-comment`, or `log-only` and applies no mode (FR-239). The caller applies the mode.

- **Every severity-routing rule ships advisory; a rule blocks only after the user-run `scripts/promote-rule.js` marks it blocking in the rule-mode store, and only the code-scan rules and goal-guard can block in this release.** A rule in advisory mode records its finding, routes it with `block-merge` downgraded to `inline-comment` and every other routing unchanged (`applyMode` in `hooks/lib/severity.js`), and allows the call (FR-238).
- **Rule-mode store:** `.agent/governance/rule-modes.json` maps each rule id to `advisory` or `blocking`. An absent, unreadable, or malformed store, and a rule it does not name, mean advisory; no store defect turns a rule blocking. A subagent write of the store is denied ([Write guard lists](#write-guard-lists), [Shell Write Path](#shell-write-path)); a hook, the `/do` orchestrator, or the user-run `scripts/promote-rule.js` writes it.
- **Baseline:** advisory findings go to `.agent/governance/review-findings.jsonl`, which is not a protected path. The user sets the true or false `label` of each finding with `scripts/label-findings.js`, and `scripts/baseline-report.js` computes precision from those labels only (14 days or 20 reviews, whichever is later; an estimate). An unlabelled finding shows as unlabelled and never counts as an agent judgment (NFR-034).
- **Promotion:** only the user runs `scripts/promote-rule.js`. It switches a rule to `blocking` only when the latest approval that names the policy's current version, read from `decisions/` records and `DECISIONS.md` (each parsed on its own), is found, a baseline report exists, and precision is at least 90% (an estimate). Otherwise it refuses with the missing-policy reason, the missing-baseline reason, or the precision value (FR-237, FR-238).
- **Runbook:** [PROMOTION_RUNBOOK.md](../docs/PROMOTION_RUNBOOK.md) gives the user-run steps and exact commands, including promotion per code-scan rule (FR-220) and for `goal-guard` (FR-219).

---

## Governance Enforcement

- **Automated:** CI/CD pipeline enforces coverage gates
- **Manual:** Agents enforce OWASP checks
- **Manual:** Agents enforce OWASP for LLM checks ([llm-security-checklist.md](llm-security-checklist.md)) on every change to the LLM surface named under [LLM Security Review Gate](#llm-security-review-gate)
- **Manual:** code-reviewer gives formal sign-off
- **Automated:** the SessionStart health check self-tests the hook guards and warns only when something is wrong ([Hook Fail-Open Rule](#hook-fail-open-rule))
- **Escalation:** code-reviewer makes final call on disputes

