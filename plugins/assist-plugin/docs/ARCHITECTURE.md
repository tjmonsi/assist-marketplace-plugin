# Architecture

## Philosophy

assist-plugin follows these core principles:

1. **Orchestration over monolith**: One skill (`do`) routes to 20 specialized agents
2. **Agent specialization**: Each agent handles one domain; no overlapping responsibilities
3. **Model routing**: Task complexity determines model tier (Haiku/Sonnet/Opus)
4. **Review gates**: Security + testing + code review checkpoints before merge
5. **Token efficiency**: Centralized references, link-based docs, table-driven data

---

## System Architecture

```
┌─────────────────────────────────────────────┐
│         User Input / CLI (`/do`)            │
└────────────────┬────────────────────────────┘
                 │
        ┌────────▼────────┐
        │  Orchestrator   │
        │   (do skill)    │
        │  - Classify     │
        │  - Route        │
        │  - Plan         │
        │  - Delegate     │
        │  - Synthesize   │
        └────────┬────────┘
                 │
    ┌────────────┼────────────┬─────────────┬──────────────┐
    │            │            │             │              │
    ▼            ▼            ▼             ▼              ▼
┌────────┐  ┌──────────┐  ┌────────┐  ┌─────────┐  ┌──────────────┐
│Developer│  │Reviewer  │  │Planner │  │QA Agent │  │Requirements  │
│  Agent  │  │  Agent   │  │ Agent  │  │         │  │   Gatherer   │
└────────┘  └──────────┘  └────────┘  └─────────┘  └──────────────┘
    │            │            │             │              │
    └────────────┼────────────┴─────────────┴──────────────┘
                 │
        ┌────────▼────────────────────┐
        │   Review Gate               │
        │  - Security (OWASP)         │
        │  - Testing (>=70% coverage)  │
        │  - Code Review (sign-off)   │
        └────────┬────────────────────┘
                 │
        ┌────────▼────────────────────┐
        │   Merge / Synthesize        │
        │   Results                   │
        └─────────────────────────────┘
```

---

## Agent Taxonomy

### By Responsibility

#### Development Tier
- **developer**: Implement, fix, refactor code
- **reviewer**: Quality, security, performance checks
- **code-reviewer**: Formal line-by-line review (specialized)
- **review-defect-depth**, **review-test-integrity**, **review-architecture-safety**: Read-only lane reviewers (one checklist each) dispatched by `/do` at the Code Review Gate and in a PR review run
- **document-reviewer**: Read-only reviewer for requirements, spec, and task-plan documents at the planning gate

#### Architecture Tier
- **planner**: System design, roadmap, risk assessment
- **solutions-architect**: Feature specs, API design, data flow
- **task-planner**: Approved spec to an ordered task-plan file (writes and edits only `docs/task-plans/task-plan-*.md` under the session's git root)

#### Quality Tier
- **qa**: Test planning, acceptance validation
- **developer-tester**: Black-box tests from acceptance criteria
- **requirements-gatherer**: Requirements, BRD/URD, FR+NFR
- **intake-reviewer**: Read-only intake review of a user file, and conflict check of a build request against existing documents

#### Infrastructure Tier
- **devops**: CI/CD, infrastructure, deployment

#### Support Tier
- **researcher**: Web research, documentation, best practices
- **explore**: Fast code search and location discovery
- **ask**: Repository and optional web Q&A
- **general-purpose**: Ad-hoc analysis and experimentation when /do explicitly matches it; unmatched work goes to Clarify
- **worker**: Multi-discipline (code + review + test combined)

### By Model Tier

| Tier | Model | Agents | Use Cases |
|------|-------|--------|-----------|
| **Haiku** (low) | Haiku 4.5 | explore | Code search, fast lookup |
| **Sonnet** (medium) | Sonnet 5 | developer, developer-tester, planner (Opus available as override), ask, qa, requirements-gatherer, intake-reviewer, task-planner, devops, general-purpose, worker | Implementation, testing, planning, DevOps |
| **Opus** (high) | Opus 5 | orchestrator (`do`), reviewer, code-reviewer, review-defect-depth, review-test-integrity, review-architecture-safety, document-reviewer, solutions-architect, researcher | Architecture, design, research, security, decisions |

---

## Skill Tree

```
/do (Orchestrator)
 ├─► Route to developer
 │   └─► Use /debug [analyze|fix|review] for bugs
 ├─► Route to reviewer
 │   └─► Use review-protocol (built-in)
 ├─► Route to planner
 │   └─► Use /map-project for discovery
 ├─► Route to solutions-architect
 │   └─► Use /technical-writing [docs] for specs
 ├─► Route to task-planner
 │   └─► Runs the task-plan skill on an approved spec
 ├─► Route to qa
 │   └─► Use /technical-writing [docs] for test plans
 ├─► Route to requirements-gatherer
 │   └─► Use /technical-writing [docs] for BRD
 ├─► Route to devops
 │   └─► Use /commit for deployment tracking
 ├─► Route to researcher
 │   └─► Use /map-project for stack discovery
 ├─► Route to others
 │   └─► Agent-specific workflows
 └─► Report Quality Gate (all report-producing steps)
     └─► /review-md checks the drafted report before it reaches the user
```

---

## Data Flow: Task → Agent → Delivery

### Example: "Implement user authentication"

1. **User:** `/do implement user authentication in backend`

2. **Orchestrator classifies (SpecGate):**
   - The request writes code, so it is `build`
   - It searches for requirements, specs, task plans, and `DECISIONS.md`
   - When it finds documents, a read-only intake-reviewer runs `conflict-check` on the request and the documents
   - Clarify asks about each finding and each open detail (up to 5 rounds), with /do's recommended answer on every question, except a question about instruction-like text in a document, which has no recommended option

3. **Orchestrator creates plan:**
   ```
   ## Step 1: Requirements (chain)
   Agent: requirements-gatherer
   Model: Sonnet
   Files: docs/requirements/FR-NFR-auth.md

   ## Step 2: Spec (chain)
   Agent: solutions-architect
   Model: Opus
   Files: specs/spec-auth.md

   ## Step 3: Task plan (chain)
   Agent: task-planner
   Model: Sonnet
   Files: docs/task-plans/task-plan-auth-<timestamp>.md

   ## Step 4: Implement Authentication (Build: yes)
   Agent: developer
   Model: Sonnet
   Files: backend/auth.ts

   ## Step 5: Write Tests (Build: yes)
   Agent: developer-tester
   Model: Sonnet
   Files: tests/auth.test.ts

   ## Step 6: Review Code
   Agent: reviewer
   Model: Opus
   Files: (changed files from Steps 4 and 5)
   ```

4. **User approves plan.** The approval call also offers "Skip spec-first", which drops steps 1 to 3 and the sign-off below and records the waiver as a decision record (`decisions/`).

5. **Orchestrator delegates:**
   - Steps 1 to 3: the document chain runs in order, each step through its planning review gate and a change check
   - **Document sign-off:** the user approves the requirements, spec, and task plan; `/do` stores a hash of each, and Steps 4 to 6 stay held until then
   - Step 4: developer implements code
   - Step 5: developer-tester writes the tests
   - Step 6: reviewer checks security (OWASP) + tests (>=70%)

6. **Orchestrator synthesizes:** Presents documents + code + review

7. **Review gates:**
   - Security: ✓ No SQL injection, XSS, CSRF
   - Testing: ✓ 85% coverage
   - Code review: ✓ Approved

8. **User merges:** Ready for production

### Spec-first flow

A `build` request (one that writes code, config, pipelines, infrastructure, or tests) cannot reach a build step before its documents exist and the user approves them. Docs-only edits, reviews, questions, and commits are exempt.

| Stage | Who | What |
|-------|-----|------|
| SpecGate | `/do` | Classify `build` or `non-build`; list existing documents (at most 20 paths per type) |
| Conflict check | intake-reviewer (`conflict-check`, read-only) | Compare the request with the documents and `DECISIONS.md`: missing documents, request versus documents, contradictions, gaps |
| Clarify | `/do`, up to 5 rounds for `build` | Ask each finding and open detail with a recommended answer (none for instruction-like text in a document); an open point after round 5 ends the run |
| Document chain | requirements-gatherer, solutions-architect, task-planner | Requirements, then spec, then task plan, each through the planning review gate |
| DocSignOff | the user | Approve documents, Edit documents (up to 3 times), or Cancel |
| Build | developer, developer-tester, devops, and others | Steps marked `Build: yes` start only after approval or the waiver |

Guards around the chain:

- **Change check:** in a git repo, `/do` snapshots `git status` and content hashes of the files that steer agents (`.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md`) around each chain step and flags any change it cannot attribute. It validates each chain artifact against the step's writes.
- **Approved-document hashes:** `/do` recomputes the hash of each approved document before every build send and holds the build steps if one changed.
- **Findings artifact:** each review gate writes its merged findings and reviewer reports to `.agent/review/findings-<step-id>-<gate>.md`. Only `/do` writes and removes the file, and `fsa-write-bar` denies every subagent a write there.
- **Run context:** `/do` records what a run learns in one store per run under `.agent/context/<run>/` (`scripts/run-context.js`) and pulls for each dispatch only the entries its step and recipient may get. `scripts/test-report.js` runs the tests, keeps the full log on disk, and its `part` command selects and cuts the text a receiver gets, so `/do` reads no log.
- **Planning gate approval:** two consecutive approvals of the current revision, at least one from an unanchored confirming review, because anchored re-reviews read through the earlier findings. That review's prompt carries no prior findings, findings artifact path, diff, changed paths, required sites, or finding marks. The design pass at this gate is `document-reviewer` over the whole spec set.
- **Reviewer honesty:** reviewers list unread checklists, rules, and files in `skipped`; an unread checklist or required rule returns the pass. A prompt carries a `<superseded-text>` field only when it names an unmerged document.
- **Spec consistency check:** `scripts/check-spec-consistency.js` (advisory, no hook, writes no file) checks cited requirement ids and four marker-gated checks on a spec or design document. It reads the requirements sets of the checked project (`--root`, which `/do` passes, else the nearest git root above the document), in `docs/requirements/` and the root folder. Caps: 5,242,880 bytes per file, 64 set files, 20,971,520 set bytes in total. A limit value over 100 characters or an enumeration over 500 distinct members is reported as `malformed-marker`. Printed ids and tokens are cut to 60 characters.
- **Current state and records:** Current documents and code hold only what is true now. A change rewrites old text in place, with no Change Log or delta overlay. History goes to records: `decisions/` (and the frozen `DECISIONS.md`), the `revision-history/` file beside a requirements document or spec, finished plans in `docs/task-plans/done/`, dated reports in `docs/records/`, and `CHANGELOG.md`. Two advisory scripts support it; each blocks nothing, writes no file, and exits 0 when it ran or 2 when it did not. `scripts/check-merge-loss.js` lists identifiers that a merge of an old Change Log may have lost. `scripts/check-change-markers.js` lists change markers left in current documents and code. The main-session `/do` runs them.
- **Search fallback:** when the session has no Grep or Glob tool, `/do` searches with the `command grep` and `command find` forms of `skills/do/references/search-fallback.md`, and reports a failed search as not run, never as "no match".
- **Document-budget check:** the planning gate runs `scripts/check-document-budget.js` on each spec, design reference, and task plan. It is advisory and has no hook; only the token flag routes a document to a split.
- **Untrusted-data wrappers:** chain, build, gate, and fix prompts name every document path inside a data wrapper, so the agent is told to treat document text as content, not commands.
- **Write guards:** `fsa-write-bar` limits `task-planner` to Write or Edit of `docs/task-plans/task-plan-*.md` under the session's git root, bars `requirements-gatherer`, `solutions-architect`, `task-planner`, and `developer-tester` from dot paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md`, and denies every subagent `.agent/main-plan/**`, `.agent/review/**`, `.agent/context/**`, `decisions/**`, and `DECISIONS.md` (these rules cover `Write`, `Edit`, `MultiEdit`, and `NotebookEdit` and fail open; a second registration on `Bash` denies a subagent shell command that writes a protected path, and that route fails closed; it is best-effort, and its known limits are in `rules/assist-plugin-rule.md`, "Shell Write Path"). `sa-mermaid-only` lets `mmdc` read a `.mmd` file and write a `.svg`, `.png`, or `.pdf` file under `specs/` or `<dir>/specs/`, named by a relative path or an absolute path under the git root; it also allows the one fixed consistency-check command and the read-only search, so a call passes on any of the three predicates.
- **PR posting ask:** `pr-post-ask` (PreToolUse on `Bash` and `PowerShell`, every session and every agent) asks, and never denies, before `gh pr review`, `merge`, `comment`, and `close`, `bkt pr approve`, `comment`, `decline`, `close`, and `merge`, and a `bkt api` call that may write. It is a best-effort guardrail that fails open, lists its known gaps, and a deny from another hook wins over its ask. The health check self-tests it as a guard. Unverified: whether the prompt appears in `bypassPermissions` mode or plan mode, and whether an installed mod can approve a call the hook would prompt for.
- **Editor Bash grant:** `consistency-check-only` (PreToolUse on `Bash`) limits the planning-chain editors (`requirements-gatherer`, `solutions-architect`, `task-planner`, `planner`) to `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]` and a read-only search (for `solutions-architect`, also the mermaid forms). The search (`hooks/lib/search-command.js`) is `grep` or `find`, piped only into `head`, `sort`, or `wc`, with flags from a fixed list, patterns in single quotes, and every path under the project's git root. When a settings file holds a `Read` deny rule, or cannot be checked (unreadable, or over 1,048,576 bytes), a broad `grep` (recursive, or a path that is not a regular file) is denied (`hooks/lib/read-deny-rules.js`). The guard denies a command over 8192 characters. It is security-critical and fails closed (NFR-052). Known limits: a command built from a variable (a search that holds one is denied), a command string run by another program, unresolved symlinks, and PowerShell write verbs (KL-22); a symlink inside the project lets a search read outside it (KL-24); a `grep` that names a Read-denied file is not denied (KL-25); a Read deny rule from a source the hook cannot read as a file is not seen (KL-26); a shell search of a `student-record` or `PHI` path leaves no `data-access` record (SKL-41); a project with no git root gets no editor search (SKL-42).
- **Requirements consistency:** `scripts/check-requirements-consistency.js` reports mismatches between the Markdown and its JSON projection (advisory, writes no file). It cuts printed ids and tokens to 60 characters and has no file-size cap, so very large crafted range lists stay slow (linear time). `scripts/render-requirements.js`, run only by the main-session `/do`, regenerates the JSON from the Markdown.
- **Qualified dispatch:** `/do` dispatches each registry agent as `assist-plugin:<name>`.

---

## Governance Controls

### Control register
- **Source of truth:** `rules/control-register.md`, one row per harness-governance control (36 rows)
- **Format:** Table of seven fields: control id, requirement IDs, OWASP Agentic AI Top 10 item (directional) or a reasoned "not applicable", NIST AI RMF function, owner role, review cadence with escalation path, and status
- **Validated by:** `scripts/check-control-register.js --check` (exit 0 clean, 1 row problem, 2 operational error)

### Severity-routing rules and promotion
- **Advisory by default:** `code-scan` rules and `goal-guard` record findings to `.agent/governance/review-findings.jsonl` and block nothing. Both read the rule-mode store `.agent/governance/rule-modes.json`; an absent or malformed store means advisory, and every hook fails open in advisory mode.
- **Blocking after promotion:** the user runs `scripts/promote-rule.js <rule-id>`, which writes `"<rule-id>": "blocking"` to the store only after the severity policy is approved at its current version, the baseline window is complete, and labelled precision is at least 90% (an estimate). No hook, agent, or orchestrator runs it, and the write bar denies every subagent a write of the store.
- **Blocking behavior:** a blocking `code-scan` rule denies a code-file write for a finding at High confidence and HIGH or CRITICAL severity. A blocking `goal-guard` withholds a matching result by replacing it through the PostToolUse `updatedToolOutput` path; the tool has already run, so the control limits what reaches the model, not the call. Both fail closed (NFR-028) in blocking mode only.
- **Procedure:** [PROMOTION_RUNBOOK.md](PROMOTION_RUNBOOK.md) lists the steps, the refusal reasons, and how to return a rule to advisory.

---

## Reference Data Model

### agent-registry.md
- **Source of truth:** All agent metadata
- **Format:** Table (name, purpose, model, tools, responsibilities)
- **Used by:** `do` skill for routing, Claude.md for index

### model-routing.md
- **Source of truth:** Model assignment rules
- **Format:** Table (agent, default model, conditions for override)
- **Used by:** `do` skill for model selection

### plan-format.md
- **Source of truth:** Plan file structure
- **Format:** Markdown template
- **Used by:** `do` skill when creating plans

### review-protocol.md
- **Source of truth:** Review workflow
- **Format:** Procedural steps + gates
- **Used by:** `reviewer` agent and orchestrator

---

## Extension Points

### Add a New Skill
1. Create `skills/new-skill/SKILL.md`
2. Create `skills/new-skill/metadata.json`
3. Add references in `skills/new-skill/references/`
4. Update `Claude.md` skills table
5. Update plan/orchestrator if skill changes routing logic

### Add a New Agent
1. Create `agents/new-agent.md`
2. Add row to `agent-registry.md`
3. Update `model-routing.md` if applicable
4. Update `Claude.md` agents table

### Add a Governance Rule
1. Edit `rules/assist-plugin-rule.md`
2. Update review-protocol if it affects review gates
3. Update SPECIFICATION.md if user-facing
4. For a control (a guard, a record, or a policy), add or update its row in `rules/control-register.md` and run `node scripts/check-control-register.js --check`

---

## Token Efficiency

### Key Design Decisions

1. **Avoid re-definition:** All agent descriptions defined once in agent-registry.md
2. **Link, don't duplicate:** Skills link to SPECIFICATION.md for detailed workflows
3. **Tables for static data:** Model routing, agent index, skill mapping (compact)
4. **Prose only for logic:** `do` skill procedure, review gates (essential flow)
5. **Load references on demand:** a skill with long detail keeps it under `references/`

### Model Tier Optimization

**Distribution (Opus-prioritized for decisions):**
- **Haiku:** 1 agent (search only)
- **Sonnet:** 11 agents (developer, developer-tester, planner, ask, qa, requirements-gatherer, intake-reviewer, task-planner, devops, general-purpose, worker)
- **Opus:** 8 agents (reviewer, code-reviewer, review-defect-depth, review-test-integrity, review-architecture-safety, document-reviewer, solutions-architect, researcher), plus the orchestrator (`do`) counted separately

**Rationale:** Premium models for architectural decisions (solutions-architect, researcher) because these determine project quality and downstream costs. The planner runs on Sonnet by default; Opus is available as an override for complex planning.

### Result
- **Base plugin:** ~2.5k tokens
- **Full load (agents + skills + docs):** ~10-12k tokens
- **Model mix:** Opus-heavy for foundational decisions, Sonnet for execution
- **Comparison:** software-development plugin ~12-15k tokens
- **Cost vs. Quality:** Higher token cost for better architecture/design/research quality

