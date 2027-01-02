# Plan Format

Template and format for execution plans created by the `do` orchestrator.

**Contents**

- [Plan Structure](#plan-structure)
- [Field Definitions](#field-definitions)
- [Example Plan](#example-plan)
- [Best Practices](#best-practices)

## Plan Structure

```markdown
# Execution Plan: [Task Slug]

**Created:** YYYY-MM-DD HH:mm  
**Status:** PENDING_APPROVAL | Approved | Cancelled | In Progress | Complete | Partial | Paused | Error  
**User:** [GitHub username or email]

## Summary

Brief 1-2 sentence summary of what this plan accomplishes.

## Steps

| # | Step | Agent | Model | Effort | Runs | Build | Files |
|---|---|---|---|---|---|---|---|
| 1 | [Action title] | [agent-name] | [Opus / Sonnet / Haiku] | [effort] | [Runs value] | [yes / no] | [key files] |
| 2 | ... | ... | ... | ... | ... | ... | ... |

Order: [one line, for example "1a and 1b in parallel, then 2, then 3"]

## User Decisions

- Approved: YYYY-MM-DD HH:mm Writer: orchestrator
- [Answer the user gave during clarification or approval]

## Intake Findings

[Findings from each intake review, by file: citations (`file:line`) and descriptions only, never quoted file text. Omit the section when no intake review ran. Never applied without a user edit.]

## Spec-First

[Build plans only; omit for a non-build plan.]

**Build:** yes  
**Documents found:** [requirements: path or missing; spec: path or missing; task plan: path or missing; DECISIONS.md: path or missing. Paths resolve against the git root of the session's working directory (the working directory outside a git repository); mark a path that came from an old root pattern. Name any cut, for example `specs: 20 of 37, newest first`]  
**Conflict findings:** [By group (missing documents, request versus documents, contradictions inside documents, gaps): citations and descriptions only, never quoted text, each with the user's answer or `open`. `none` when the check found nothing; `skipped (no documents)` on an empty project. Also list any `not read (cap)` paths the reviewer reported, so a `clear` run still shows them]  
**Change check:** git | skipped: change-check not-run (no git) | skipped: change-check not-run (git failed)  
**Approved hashes:** [content hash per approved document, written at DocSignOff Approve; empty before approval and when waived]  
**Documents approved:** pending | YYYY-MM-DD HH:mm | waived

---

## Earlier Versions

[Omit when no sign-off document was edited and no plan moved.]

- `[document path]` | `[earlier-version run file]` | `[sha256]`
- Moved: `[old task-plan path]` to `[new path]`

---

## Step Details

### Step 1: [Action Title]

**Goal:** [What this step achieves]  
**Agent:** [agent-name]  
**Model:** [Opus | Sonnet | Haiku]  
**Effort:** [low | medium | high | xhigh]  
**Background:** [yes | no]  
**Effect:** [read | write]  
**Chain:** [yes for a document-chain step of a build plan; omit otherwise]  
**Build:** [yes | no]  
**Writes:** [paths, globs, or `project`; `none` for a read step]  
**Reads:** [paths and globs this step reads]  
**Active tests:** [exact commands and the authorized target for a qa step that runs active pentest tests; omit otherwise]  
**Relevant Files:** [List key files this agent will read/write]

**Details:**
- Task breakdown
- Key inputs
- Expected outputs

**Status:** pending | in_progress | waiting-user | completed | failed | skipped  
**Done:** [YYYY-MM-DD HH:mm]: [Brief summary of what was accomplished]  
**Review:** [LGTM (N approvals) | Revision requested | N/A; for a reviewer gate also the gate record: merged findings, per-round statuses, dispatch count, reviewed revision]  
**Writer:** orchestrator  
**Out of scope:** [Work the agent reported but may not do; omit when none]

### Step 2: [Next Step Title]
...

---

## Review Gates

**Security (OWASP):** [Gate status]  
**Testing (>=70% coverage):** [Gate status]  
**Code Review (sign-off):** [Gate status]

---

## Success Criteria

- [ ] All steps completed
- [ ] All review gates passed
- [ ] User approved final result
```

---

## Field Definitions

### Header Fields
- **Created:** Timestamp when plan was created
- **Status:** Plan lifecycle state
  - `PENDING_APPROVAL`: Awaiting user approval before execution
  - `Approved`: User approved; ready to execute
  - `Cancelled`: User cancelled at approval or preflight; nothing runs
  - `In Progress`: Executing steps
  - `Complete`: Every step completed
  - `Partial`: The run ended with at least one `failed` or `skipped` step and no step left to run
  - `Paused`: The user stopped the run; undispatched steps stay `pending`. `resume <plan>` accepts a plan in `Paused` or `In Progress` whose User Decisions record an approval, shows the remaining steps, asks for approval again, and then runs Preflight
  - `Error`: The plan could not run, for example a dependency cycle, an unmatched agent after the clarify limit, a build request with open points after five clarify rounds, or a failed conflict check. A run that ends in `Error` before Branch writes no plan file, so no Status is set; `Error` is set only on a plan file that Branch already wrote in the same run, and a resumed plan keeps its Status
- **User:** GitHub username or email of requester
- **Run file warning: shown:** a line `/do` adds under the header after its one tagged-data warning ([run-context.md](run-context.md#tagged-data-warning))

After a run-end Status (`Complete`, `Partial`, `Cancelled`, `Error`), `/do` removes the run's folder ([run-context.md](run-context.md#remove-the-run-folder)). Once the run's store holds an entry, an edit (of a resumed plan too) keeps the id of every existing step, because entries name their steps by id: no renumbering. An added or inserted step gets the next id above every id the run has used, and the id of a dropped step is never reused.

### Step Table and Order Line

The table under `## Steps` is the canonical step summary. The `do` skill prints the same table and Order line in chat before asking for approval, and reprints both after every edit.

- **#:** Execution order. Steps in the same wave may share a number with letter suffixes (1a, 1b).
- **Step:** Action title, matching the `### Step N` heading below.
- **Agent, Model, Effort:** Same values as the step's detail fields. Model and Effort come from [model-routing.md](model-routing.md), or the user's override.
- **Runs:** Where the step sits in the execution order:
  - `Wave N, parallel with X`: starts together with step X
  - `After step N`: waits for step N to finish
  - `After steps X and Y`: waits for both steps to finish
  - `After wave N`: waits for every step in wave N to finish
  - `Starts first`: a lone first step
  - `Running now`: already in flight when the plan is shown
- **Build:** `yes` or `no`, from the step's Build field. Show the column for every plan; a reader sees at approval which steps wait for document sign-off.
- **Files:** Key files only, comma-separated.
- **Order line:** One line under the table that reads the waves in sequence, for example "Order: 1a and 1b in parallel, then 2, then 3 to 5 in parallel, then 6."

Example of the table and Order line as printed in chat:

```markdown
| # | Step | Agent | Model | Effort | Runs | Build | Files |
|---|---|---|---|---|---|---|---|
| 1a | Find every call site of the old auth helper | explore | Haiku | low | Wave 1, parallel with 1b | no | `src/` |
| 1b | Draft the token refresh spec | solutions-architect | Opus | high | Wave 1, parallel with 1a | no | `docs/auth.md` |
| 2 | Implement token refresh | developer | Sonnet | medium | After wave 1 | yes | `src/auth/` |
| 3 | Review the implementation | reviewer | Opus | xhigh | After step 2 | no | `src/auth/` |

Order: 1a and 1b in parallel, then 2, then 3.
```

### User Decisions

One bullet per answer the user gave: clarifications, step edits, model overrides, plan-specific choices, and answers to an agent's `NeedsInput` questions. A bullet holds citations (`file:line`) and /do's own wording of the option the user chose, never text from a document or the reviewer's paraphrase of it (the user's own typed words may be kept). The first bullet is "Approved: YYYY-MM-DD HH:mm", written at Approve with the marker `Writer: orchestrator` (a plan that skipped approval reads "None (single read-only step, approval skipped)"). `resume` checks for it. The orchestrator records the other answers as they arrive. A waived intake review is a bullet too, and so is a spec-first waiver ("Spec-first waived: YYYY-MM-DD HH:mm"), which is also recorded as a decision. The bullet is a record only; `/do` reads the waiver state from `Documents approved` in the Spec-First section, never from a bullet. The document sign-off timestamp is not a bullet either. Architectural decisions stay in this section until the user approves; then each is recorded as [decision-records.md](decision-records.md), "Where a decision goes", states, citing this plan file, and later ones are recorded as they arrive. An answer is recorded the same way when it is architectural or when it answers a question about an unmerged document.

Two bullets have a fixed form: the lane answer "Lanes: <lanes>, plan <slug>, YYYY-MM-DD HH:mm", written once at the first Code Review Gate (review-protocol.md, "Reading the lane question"), and one bullet for each answer to a contradiction question (review-protocol.md, "Contradiction question"), which names the chosen finding id and the finding set aside.

### Earlier Versions

One line per document that has a recorded earlier version: the document path, the run file, and its sha256. `/do` alone writes it, never writes over a recorded copy, and removes a line only as [current-state.md](current-state.md#earlier-versions) states. A later run finds a record by document path. A run file that is not directly in `<root>/.agent/review/` with a name starting `before-` is no record, and `/do` tells the user. A moved task plan has a `Moved:` line, and its new path replaces the old one in the plan file, the approved-hash entry included.

### Intake Findings

The intake-reviewer's findings for each user-provided file, shown to the user at PlanApproval. Each finding holds a citation and a description, never text quoted from the file. Findings stay here. The plan and the file change only when the user edits them.

### Spec-First

Present for a build plan. A build step writes code, config, pipelines, infrastructure, or tests. Such a plan carries three `chain` steps ahead of every build step: requirements (requirements-gatherer), spec (solutions-architect), and task plan (task-planner). `Documents approved` is the gate, and `/do` reads waiver and sign-off state only from it, comparing it with the value `/do` itself last wrote: a `Build: yes` step stays held while it reads `pending` or while the two disagree (the mismatch is treated as `pending` and shown to the user), and the Spec-first question is asked only while it reads `pending`. Only `/do` writes this file: fsa-write-bar denies every subagent's Write, Edit, MultiEdit, and NotebookEdit calls on `.agent/main-plan/**` and `DECISIONS.md`; a subagent `Bash` command that writes either path (redirection, `tee`, `sed -i`, `cp`, `mv`, `rm`) is denied too, and that route fails closed for a command naming a protected path. Known limits: a command built from a variable, a command string run by another program, a script piped into a shell, symlinks (not resolved), and PowerShell write verbs; the main session is not judged. `Documents found` lists at most 20 paths per document type, newest first, and names any cut. `Change check` records whether `/do` could compare git status and content-hash snapshots around the document chain; without git it reads `skipped: change-check not-run (no git)`, and when `.git` exists but a snapshot command fails it reads `skipped: change-check not-run (git failed)`. `Documents approved` becomes a timestamp when the user approves the three documents at DocSignOff (with `Approved hashes` written beside it; a later change to an approved document resets it to `pending`), or `waived` when the user picks Skip spec-first at PlanApproval (the chain steps are then removed). Only that answer waives; a Clarify or NeedsInput answer never does. On resume the only correction is a reset to `pending`, which Branch writes; a typed edit never sets a timestamp or `waived`. A reused document has no chain step; its path is under Documents found. An unresolved finding stays `open` until a Clarify answer settles it; after round 5 an open finding ends the run in Error(plan-invalid).

### Step Fields
- **Goal:** What this step accomplishes in 1-2 sentences
- **Agent:** Name of agent to invoke (from agent-registry.md)
- **Model:** Model tier for this agent (from model-routing.md)
- **Effort:** Effort level (low/medium/high/xhigh)
- **Background:** Whether to run in background (`yes`/`no`)
  - `yes`: Run parallel with other background steps (Runs is `Wave N, parallel with X`)
  - `no`: Block on this step before proceeding
- **Effect:** `read` when the step changes no file; `write` otherwise. The orchestrator uses it, with Writes and Reads, to order steps and to decide whether the plan may skip approval.
- **Active tests:** For a qa step that runs active pentest tests, the exact commands and the authorized target. The agent runs no other command, and the plan approval covers only these. Omit for every other step.
- **Writes:** Paths or globs the step may change, or `project` when it can touch anything. `none` for a read step.
- **Reads:** Paths and globs the step reads. A step whose Reads overlap another step's Writes runs after it, unless both run in worktrees.
- **Relevant Files:** Files the agent will need (1 per line)
- **Details:** Bullet points with task breakdown, inputs, outputs
- **Build:** `yes` when Writes include code, config, pipelines, infrastructure, tests, or `project`; a mixed step counts as `yes`; `no` otherwise (a read step, a docs-only step, a document-chain step). Decompose records it for every step. Dispatch holds every `Build: yes` step until `Documents approved` holds a timestamp or `waived`. In a build plan, a write step that is not a chain step and has no clear Build value is held as `yes`.
- **Chain:** `yes` on a document-chain step of a build plan; omit otherwise. A step marked `chain` is not a build step. The Details of a chain step cite the Clarify answers it must not re-ask.
- **Status:** Current execution state. A step whose Runs value is `Running now` starts as `in_progress`.
  - `pending`: not started
  - `in_progress`: dispatched and running
  - `waiting-user`: the agent ended in `NeedsInput`; the orchestrator is asking the user. It also covers the open draft confirmation of a PR review step. A stop returns it to `pending`
  - `completed`: the agent ended in `Done` and passed its review gate. A PR review step runs no gate: it is `completed` after a post, a post the user declined at the hook prompt, or a "do not post" answer
  - `failed`: the agent ended in `Error`, sent no terminal block after one retry, reached a relay maximum (3 in one phase or 10 in total), or left review findings unresolved at the gate's cap and the user chose `abort` (no further round runs at the cap). A PR review step is also `failed` on a fetch, link-check, or post error
  - `skipped`: a step it depends on failed, or the user cancelled at DocSignOff ("Skipped: documents not approved"). An intake review step that fails skips nothing
- **Done:** Completion timestamp + summary (added by orchestrator when the step finishes). A `failed` step records its `error_class` and reason here. A `skipped` step records "Skipped: depends on failed step N". Any `skipped:` marker from the agent's terminal block is copied here.
- **Review:** Review outcome if applicable (LGTM, Revision requested, N/A). For a gate that ran `reviewer` or `code-reviewer`, or the Testing Gate run by `qa` (round rows only), it also holds the gate record fields listed under "Reviewer gate record" below. `/do` writes them; no reviewer writes any of them
- **Writer:** Who recorded the Review outcome and the gate record, always `orchestrator`. The orchestrator (`/do`) writes every review verdict and approval status in the plan file and marks each record `Writer: orchestrator`. A producer agent never writes the status of the artifact it produced, so no record names a producer as its writer. A hook may write an approval record of its own, such as the confirmation store, and marks it `Writer: hook`. The write bar already denies a subagent's write to `.agent/main-plan/**`; the `Writer:` field makes the sole writer visible in the record.
- **Out of scope:** Work the agent reported in `out_of_scope` but may not do. The orchestrator does not dispatch it; Display raises it as a new request. Each finding or listed class instance that the Writes check recorded here names its finding id and its `file:line` citation, and `/do` writes it as a copy and never reads it to build a prompt (review-protocol.md, Source check). A fix answer on a path outside the Writes is recorded here and listed at Display as a proposed new request.

### Writing the Summary and Details Fields

- **Summary:** State what the plan accomplishes, not that a plan exists. State the outcome, not "This plan will..."
- **Details:** Each bullet states one fact once. Do not repeat a bullet's content in the Goal field above it or in the Done summary below it.
- Use active voice with the important subject first: "Developer implements JWT signing" not "JWT signing will be implemented by the developer."
- No hedges ("this should probably cover..."), no filler, no em-dashes.
- The **Done** field follows the three-part pattern when it reports a non-trivial outcome: what was done, why it matters (if not obvious), what remains (if anything).

### Review Gates
- **Security (OWASP):** Must pass OWASP top 10 checks (reviewed by `reviewer` or `code-reviewer`, never the producer). The gate clears on the FR-217 scanner's recorded exit plus that reviewer's verdict with `file:line` findings, not on a sign-off string
- **Testing (>=70% coverage):** Code coverage must meet minimum (validated by `qa`). The gate clears only on the `gate-evidence` hook's record of the run (command, exit code, value), never on a qa sign-off string
- **Code Review (sign-off):** Formal approval required (from a `code-reviewer` that did not produce the artifact). The gate clears on the recorded exits of the other gates plus that verdict with `file:line` findings

Each gate that ran `reviewer` or `code-reviewer` also records the reviewer gate record below, and the Testing Gate run by `qa` records its round rows.

### Reviewer gate record

For a gate that ran `reviewer` or `code-reviewer`, and for the Testing Gate run by `qa` (its round rows only), `/do` records these fields in the step's **Review** field, marked `Writer: orchestrator`. No reviewer writes any of them:

- **merged findings:** the findings of the pass after `mergeFindings`, each with its stable id, rule id, `file:line`, normalized `anchor`, severity, confidence, and routing, never finding text beyond the citation
- **per-round statuses:** one round row per round, written by `/do` only, after every pass, the Testing Gate's pass included, each row on its own line as a `- ` list item under the step's **Review** field.
  A row is the line `- Round: step ...`; a row inside a table cell or after other text on the line is not a row.
  This is the one round-row form, and it is the contract that `scripts/eval-harness/gate-rounds.js` reads.
  The form is `Round: step <id>; gate <gate>; round <n>; new <n>; fixed <n>; open <n>; withdrawn <n>; fix-induced <n>; withheld <n>; marked <list>; loopGuard <result>`.
  A first round ends at `marked <list>`, with no `loopGuard` field.
  Example: `Round: step 4a; gate Code Review; round 2; new 1; fixed 2; open 0; withdrawn 0; fix-induced 0; withheld 3; marked F-2 fix, F-5; loopGuard quiet`.
  A Security or OWASP for LLM row always shows `withheld 0`: every finding at those gates is a security finding and none is withheld.
  A first round whose report held no statuses: `Round: step 4a; gate Pre-Test; round 1; new 3; fixed no status data; open no status data; withdrawn no status data; fix-induced 0; withheld 0; marked none`.
  A per-round statuses line without the `Round:` prefix is not a round row.
- **round row fields:**

  | Field | Value |
  |---|---|
  | step | The id of the plan step (for example `4a`) |
  | gate | Exactly one of `Pre-Test`, `Security`, `OWASP for LLM`, `Testing`, `Code Review`, `Planning Document Review` |
  | round | The round number, a positive integer |
  | new | The count of findings the round tagged new or fix-induced, as `roundHistory` counts them |
  | fix-induced | The count of the fix-induced findings among those counted in `new` |
  | fixed, open, withdrawn | The counts of prior findings with each status in the round (a withdrawn finding counts once), or the words `no status data` in all three together, never 0, for a round whose report held no statuses |
  | withheld | The withheld count of the round (at the Code Review Gate, the sum of the lane counts) |
  | marked | The finding ids marked `out-of-scope-security` in the round, each followed by the user's answer (`fix`, `fix (unclear answer)`, or `known limitation`) once asked, separated by commas, or `none`; a copy `/do` never reads to build a prompt (review-protocol.md, Source check) |
  | loopGuard | On a re-review only: the `loopGuard` result, one of `quiet`, `design-pass`, `early-stop`, or `not run` (a failed call, unexpected output, or `ran: false`; no negative result is recorded) |

- **verdicts:** the reviewer's verdict of each pass and, for a pass that `/do` settled, the settled verdict `approved` (see review-protocol.md, "Reading a gate's outcome")
- **design pass:** one line `Design pass: step <id>; gate <gate>; round <n>` for each design pass that ran, and none for a gate that ran none (`document-reviewer` runs it at the Planning Document Review gate, `code-reviewer` elsewhere)
- **unanchored:** at the planning gate, the round number of each confirming review marked `unanchored`, one line `Unanchored: step <id>; round <n>`
- **dispatch count:** the number of reviewer dispatches the gate used (at most four run at once at the Code Review Gate, five in a PR review run, three elsewhere). A Code Review Gate pass writes, for example, "4 reviewer dispatches" with the gate total; a PR review run writes its count in the Done field, for example "4 reviewer dispatches, 1 scope dispatch, 1 drafting dispatch, 6 in all"
- **after cap:** each pass run after the round cap, which the user's choice at "Exhausting a gate" named (`final-review` or `more-rounds`), is recorded in the Review field with the words "after cap", so `roundHistory` counts it
- **disputed points:** at a planning gate, recorded once before the first fix pass and never reversed by a later pass (FR-389): one line per point, `Disputed: <point in /do's words>; wins <source mark>; <file:line>`, or `Disputed: none`
- **required sites:** for each fix pass, the sites reported only (outside the Writes or feature scope) and the missed instances (no hunk and no reason), by `file:line` only
- **reviewed revision:** the revision the counted verdicts name, which must equal the artifact's current revision for an approval to count
- **Writer:** `orchestrator`

See dispatch.md ("Lane dispatch, merge, and records") for how `/do` computes each field.

### Gate Record (FR-221)

A gate is cleared only with an evidence reference; a sign-off string that a model emits never clears it, and a gate with no evidence reference stays open so the merge check blocks. The orchestrator writes each gate record with these fields:

- **command:** the command identifier (for example `npm run test:coverage`) or the in-plugin scanner script (for example `check-fsa-tables.js --check`)
- **exit code:** the command's exit code
- **value:** the measured value, such as the parsed coverage percentage (omitted for a scanner)
- **evidence reference:** the pointer to the record: the `gate-evidence` event in the governance audit log (`.agent/logs/governance/audit.jsonl`, with its `tool_use_id`), or a CI artifact identifier (never its contents)
- **reviewer verdict (judgement gates only):** the verdict of a reviewer other than the producer (`reviewer` or `code-reviewer`), the reviewer's name, and its `file:line` findings. The orchestrator copies the verdict from the reviewer's terminal block; the reviewer, being read-only, writes none of the record

A deterministic gate (Coverage >=70%, a test-runner exit) takes these four fields from the `gate-evidence` hook's record. The orchestrator dedupes the records that share a `tool_use_id` and prefers the failure: if any record for that `tool_use_id` reports a non-zero exit code, or comes from a `PostToolUseFailure` event, the gate does not clear, whatever an exit-0 sibling says; only an unambiguous success (exit 0, no failure sibling) clears. A judgement gate (OWASP Clear, LLM Security Clear, Approved for merge) takes its command, exit code, and evidence reference from the in-plugin scanner runs (one set of fields per scanner the mapping below names) and adds the reviewer verdict field: the verdict of a reviewer other than the producer, with `file:line` findings. The gate stays open when any scanner run lacks a record or exited non-zero, or when the reviewer verdict is missing, comes from the producer, or is a sign-off string alone. The mapping is fixed: OWASP for LLM Clear rests on `check-fsa-tables.js`, `sync-writing-standard.js`, and the health self-tests, with the FR-217 pattern and secret scanner; Code Security / OWASP Clear on the FR-217 scanner; Coverage >=70% on the test runner's coverage exit; Approved for merge on the aggregate of those exits plus a `code-reviewer` verdict. No gate needs an external scanner installed. See `review-protocol.md`.

---

## Example Plan

```markdown
# Execution Plan: user-auth-impl

**Created:** 2026-08-27 14:30  
**Status:** PENDING_APPROVAL  
**User:** tjmonsi

## Summary

Implement JWT-based user authentication with register/login endpoints, test coverage, and OWASP security review.

## Steps

| # | Step | Agent | Model | Effort | Runs | Build | Files |
|---|---|---|---|---|---|---|---|
| 1 | Requirements | requirements-gatherer | Sonnet | medium | Starts first | no | `docs/requirements/FR-NFR-auth.md` |
| 2 | API Specification | solutions-architect | Opus | high | After step 1 | no | `specs/spec-auth.md` |
| 3 | Task Plan | task-planner | Sonnet | medium | After step 2 | no | `docs/task-plans/task-plan-auth-*.md` |
| 4 | Implementation | developer | Sonnet | medium | After step 3 | yes | `src/auth/`, `src/middleware/`, `src/types/auth.ts` |
| 5 | Test Suite | qa | Sonnet | medium | Wave 5, parallel with 6 | yes | `tests/auth/`, `tests/integration/` |
| 6 | Security Review | reviewer | Opus | xhigh | Wave 5, parallel with 5 | no | `src/auth/`, `src/middleware/` |

Order: 1, then 2, then 3, then document sign-off, then 4, then 5 and 6 in parallel.

## User Decisions

- None yet (plan awaiting approval)

## Spec-First

**Build:** yes  
**Documents found:** requirements: missing; spec: missing; task plan: missing; DECISIONS.md: missing  
**Conflict findings:** skipped (no documents)  
**Change check:** git  
**Approved hashes:**  
**Documents approved:** pending

---

## Step Details

### Step 1: Requirements

**Goal:** Document the authentication requirements with acceptance criteria  
**Agent:** requirements-gatherer  
**Model:** Sonnet  
**Effort:** medium  
**Background:** no  
**Effect:** write  
**Chain:** yes  
**Build:** no  
**Writes:** docs/requirements/FR-NFR-auth.md, docs/requirements/revision-history/FR-NFR-auth.md  
**Reads:** none  
**Relevant Files:**
- docs/requirements/FR-NFR-auth.md

**Details:**
- Run `gather-requirements` `elicit`, then `document`
- Skip the points the user settled at Clarify

**Status:** pending

### Step 2: API Specification

**Goal:** Design authentication API schema (endpoints, payloads, error codes)  
**Agent:** solutions-architect  
**Model:** Opus  
**Effort:** high  
**Background:** no  
**Effect:** write  
**Chain:** yes  
**Build:** no  
**Writes:** specs/spec-auth.md, specs/revision-history/spec-auth.md, specs/spec-auth.json, specs/openapi/*, specs/*.mmd, specs/*.png, specs/*.svg, specs/*.pdf  
**Reads:** docs/requirements/FR-NFR-auth.md  
**Relevant Files:**
- specs/spec-auth.md

**Details:**
- Define POST /auth/register endpoint
- Define POST /auth/login endpoint
- Design JWT token structure
- Error response codes (400, 401, 500)

**Status:** pending

### Step 3: Task Plan

**Goal:** Turn the spec into ordered coding steps  
**Agent:** task-planner  
**Model:** Sonnet  
**Effort:** medium  
**Background:** no  
**Effect:** write  
**Chain:** yes  
**Build:** no  
**Writes:** docs/task-plans/task-plan-auth-*.md  
**Reads:** specs/spec-auth.md  
**Relevant Files:**
- docs/task-plans/task-plan-auth-*.md

**Details:**
- Run `task-plan` on `specs/spec-auth.md`; a fix pass overwrites the same task-plan file only when it is already in `docs/task-plans/`

**Status:** pending

### Step 4: Implementation

**Goal:** Write authentication service, controllers, middleware  
**Agent:** developer  
**Model:** Sonnet  
**Effort:** medium  
**Background:** no  
**Effect:** write  
**Build:** yes  
**Writes:** src/auth/, src/middleware/, src/types/auth.ts  
**Reads:** docs/task-plans/task-plan-auth-*.md, specs/spec-auth.md  
**Relevant Files:**
- src/auth/
- src/middleware/
- src/types/auth.ts

**Details:**
- Implement JWT signing/verification
- Implement register/login endpoints
- Add password hashing (bcrypt)
- Run local tests

**Status:** pending

### Step 5: Test Suite

**Goal:** Write unit + integration tests for auth flows  
**Agent:** qa  
**Model:** Sonnet  
**Effort:** medium  
**Background:** yes  
**Effect:** write  
**Build:** yes  
**Writes:** tests/auth/, tests/integration/  
**Reads:** src/auth/, src/middleware/  
**Relevant Files:**
- tests/auth/
- tests/integration/

**Details:**
- Unit tests for JWT handling
- Integration tests for register/login
- Error case coverage
- Target >=70% coverage

**Status:** pending

### Step 6: Security Review

**Goal:** OWASP review for authentication code  
**Agent:** reviewer  
**Model:** Opus  
**Effort:** xhigh  
**Background:** yes  
**Effect:** read  
**Build:** no  
**Writes:** none  
**Reads:** src/auth/, src/middleware/  
**Relevant Files:**
- src/auth/
- src/middleware/

**Details:**
- Check for SQL injection (prepared statements)
- Validate password security (bcrypt, salt)
- Check for CSRF/XSS in endpoints
- Verify JWT security (signing, expiry)

**Status:** pending

---

## Review Gates

**Security (OWASP):** ⏳ Pending  
**Testing (>=70% coverage):** ⏳ Pending  
**Code Review (sign-off):** ⏳ Pending

---

## Success Criteria

- [ ] Requirements, spec, and task plan approved by user at document sign-off
- [ ] Code passes security review
- [ ] Test coverage >=70%
- [ ] Reviewer sign-off obtained
```

---

## Best Practices

1. **Name steps clearly:** Use action verbs (Implement, Review, Test, Design)
2. **Keep the table and details in sync:** Every edit updates both the step table and the matching `### Step N` section
3. **Keep goals concise:** 1-2 sentences max
4. **List only relevant files:** Don't list the entire repo
5. **Break into parallel steps:** Mark `Background: yes` for independent work
6. **Always set Model:** Never leave model field blank
7. **Always set Effort:** Effort level guides token budgeting
8. **Review gates:** Explicitly call out security, testing, and approval gates
9. **Tag completion immediately:** Don't batch step completions
10. **Fill Effect, Writes, Reads, and Build:** The orchestrator derives step order and the sign-off hold from them

