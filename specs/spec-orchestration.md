# spec-orchestration

## Metadata

| Field | Value |
|---|---|
| **Feature** | `/do` orchestration: the Communicator state machine, its agents, and its review gates |
| **Parent feature** | None |
| **Sub-features** | spec-orchestration-planning.md, spec-orchestration-plan-approval.md, spec-orchestration-spec-first.md, spec-orchestration-dispatch.md, spec-orchestration-review-gates.md, spec-orchestration-terminal-block.md, spec-orchestration-agents.md, spec-current-state.md, spec-decisions-layout.md, spec-requirements-consistency-check.md, spec-spec-consistency-check.md, spec-run-context.md |
| **Requirement refs** | FR-428, UR-013, BR-001, BR-002, BR-004, BR-005, BR-006, BR-007, BR-012, BR-013, BR-003, UR-001, UR-002, UR-003, UR-004, UR-005, UR-006, UR-008, UR-009, UR-012, UR-014, UR-019, UR-022, UR-031, UR-042, UR-054, UR-055, UR-064, FR-001, FR-002, FR-003, FR-004, FR-009, FR-011, FR-012, FR-013, FR-016, FR-019, FR-020, FR-024, FR-025, FR-028, FR-030, FR-032, FR-037, FR-041, FR-042, FR-047, FR-052, FR-062, FR-063, FR-064, FR-192, FR-195, FR-199, FR-203, FR-206, FR-207, FR-208, FR-214, FR-216, FR-218, FR-222, FR-241, FR-242, FR-304, FR-305, FR-359, FR-390, NFR-003, NFR-010, NFR-011, NFR-012, NFR-014, NFR-015, NFR-020, NFR-021, NFR-024, NFR-026, NFR-032, NFR-036 |
| **Feature type** | Architecture |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths are relative to `plugins/assist-plugin/` unless they start at the repository root (`DECISIONS.md`, `decisions/`, `docs/`). Area B (hooks, `specs/spec-hooks*`) and Area C (skills, `specs/spec-skills*`) are cited by FR ID only.

FR-214 and FR-218 are the requirements of `docs/requirements/FR-NFR-harness-governance.md`; FR-216 and NFR-026 are those of `docs/requirements/FR-NFR-assist-plugin.md` (both documents use these ids).
FR-428 is a requirement of `docs/requirements/FR-NFR-run-context.md`.

## Description

`/do` is the plugin's one orchestrator: a finite-state Communicator that runs in the main session, turns a prompt into a plan the user approves, dispatches registry agents as `assist-plugin:<name>`, reads each agent's terminal block, runs the review gate that fits each artifact, and reports. The structure separates three roles: the user approves (plans, documents, waivers, decisions), `/do` records (the plan file and the decision records), and agents deliver inside the Writes the plan approved. It supports three quality attributes: every loop is bounded (NFR-010), document text reaches agents only as marked untrusted data (NFR-012), and reads, questions, and rounds stay under fixed caps (NFR-014).

## Components

| Component | Responsibility | Owns data | Technology |
|---|---|---|---|
| `/do` Communicator | Runs the `## States` table of `skills/do/SKILL.md`: ingest, classify, decompose, clarify, route, plan, approve, dispatch, gate, sign off, display, clean up. Never does delivery work itself, with two user-confirmed exceptions: it posts a PR review with `gh` on a `github.com` remote or with `bkt` on a Bitbucket remote (FR-195), and uploads a review's SARIF file with `gh api` (FR-241). Its must-hold dispatch invariants (`run_in_background: true` on every send, the hold before a `Build: yes` step) stand once near the top of the skill | Plan file, decision records, change-check snapshot files and their sha256 values, the `Documents approved` value it last wrote, approved-document hashes | Claude Code skill, Opus, effort xhigh (`skills/do/references/model-routing.md`); tools Read, Edit, Write, Grep, Glob, Bash, Agent, SendMessage, AskUserQuestion (the skill's `allowed-tools`) |
| User | Approves or cancels plans, documents, waivers, and decisions; answers Clarify and relayed questions | Answers | AskUserQuestion, chat |
| Registry agents (20) | Deliver one step each and end with a terminal block | Artifacts inside the step's Writes | `agents/*.md`, dispatched as `assist-plugin:<name>` (`skills/do/references/agent-registry.md`) |
| intake-reviewer | Pre-approval, read-only `review` of a user file and `conflict-check` of a build request | None (findings are inline) | `agents/intake-reviewer.md`, tools Read, Grep, Glob |
| Gate reviewers | reviewer (code gates, Planning Document Review gate, OWASP for LLM Gate, PR review runs), code-reviewer (code gates, OWASP for LLM Gate, FR-199, PR review runs and their draft), the three lane agents (Code Review Gate and PR review runs), document-reviewer (Planning Document Review gate), qa (Testing Gate), `review-md` (Report Quality Gate) | None | `skills/do/references/review-protocol.md` |
| Plan file | The run's record: steps, approvals, Spec-First values, statuses. Each review verdict and approval is marked `Writer: orchestrator` | Plan Status, step Status, User Decisions | Markdown that Branch writes at `<root>/.agent/main-plan/plan-[slug]-[timestamp].md` per `skills/do/references/plan-format.md`; every Write or Edit of it follows the plan-file symlink guard and never an `rm -f` (FR-207; Requirement: /do guards every .agent write against a symlink) |
| Decision records | Write-once record of architectural decisions, and of every answer to a merge's or a build's question about an unmerged document, at the root of the project the plan changes | Dated decision entries | `decisions/<ID>.md`, or `DECISIONS.md` where it exists and `decisions/index.md` does not (`skills/do/references/decision-records.md`) |
| Change-check snapshots | Baseline and window snapshots of git status and content hashes around document-chain steps | Sorted snapshot files | Session scratchpad, else `'<root>/.agent/change-check/'` behind the snapshot symlink guard, each write starting with `rm -f --` of its file (`skills/do/references/symlink-guards.md`; FR-207) |
| PR review files | The fetched PR diff, title, body, and comments (at most 200 KB) for the reviewers, and the confirmed draft and its inline comments for the post | The scratch, body, call, and comment files of a PR review step | Under `<root>/.agent/pr-review/`, behind a symlink guard, removed after a post, a declined post, or a "do not post" answer, and swept at Cleanup (FR-195, FR-208; `skills/do/references/pr-review-flow.md`; spec-orchestration-dispatch.md, Requirements 14, 15, and 27) |
| `/do` reference files | Routing, model, plan, terminal-block, review, and fix rules, and the Dispatch, Read-each-result, Change-check, symlink-guard, and decision-record bodies, that `/do` reads and agents cannot open | Static tables | `skills/do/references/*.md`, one level deep |
| Hooks (Area B) | Bar subagent writes to protected and out-of-role paths, limit mmdc, filter injection, log terminal blocks, and ask the user before each `gh pr` or `bkt` posting command (`pr-post-ask`, in every session, `/do`'s own posts included) | `fsa-log.jsonl`, `hook-health.jsonl` | Node hooks; FR-092, FR-093, FR-099, FR-100, FR-108 to FR-117, FR-206 |

## Component boundaries

| Boundary | What crosses it | Protocol | Auth |
|---|---|---|---|
| `/do` to agent | Self-contained task prompt, `untrusted-file` wrappers, model, effort, the "Dispatch prompt text" | Agent tool, `run_in_background: true`, agent named `assist-plugin:<name>` | Claude Code subagent runtime; hooks read the qualified `agent_type` to apply role rules (FR-108 to FR-113, Area B) |
| Agent to `/do` | Final message ending in one fenced `fsa` block | Agent result | None; `/do` validates the block (spec-orchestration-terminal-block.md) |
| `/do` to running agent | User answers, `resume_at`, the "Dispatch prompt text"; or a block retry | SendMessage to the agent ID | Same agent ID only |
| `/do` to user | Step table, Order line, questions with options | Chat and AskUserQuestion, at most 4 questions per call | The user's own answer; no agent message is approval |
| `/do` to plan file and decision records | Plan creation, status updates, approvals, sign-off value, decision entries | Write, Edit | `/do` is the writer of approval status; a producer agent never writes its own artifact's status, and a hook writes the confirmation store (FR-222, FR-242). fsa-write-bar denies every subagent a write of these paths (FR-112, Area B) |
| `/do` to git | `git status` and content hashes for the change check | Bash | Local repository |
| `/do` to the PR host | Before a PR review, the PR diff, title, body, and comments, redirected by Bash into `.agent/pr-review/` (200 KB cap) without entering `/do`'s context; after the user confirms, the draft and its inline comments from the same folder | Host and repository from the `origin` URL, credentials stripped. A `github.com` remote selects `gh`, every `gh pr` call pinned with `--repo 'github.com/<owner>/<repo>'` and every inline-comment `gh api` call with `--hostname 'github.com'` and the repository in its path. A Bitbucket remote selects `bkt` after the host pin of FR-203. Any other host fails the step with `precondition-failed`. A SARIF upload uses `gh api` under its own confirmation (FR-241). No `/pr-review` call (FR-195; `skills/do/references/pr-review-flow.md`; spec-orchestration-dispatch.md, Requirement 14) | A confirmation the user gives by typing a token, recorded by a hook; `pr-verdict-guard` denies a verdict post with no record (FR-214, FR-242), and `pr-post-ask` may prompt for each posting command, where a rejected prompt is a declined post (FR-206). The PR number comes from the user's request and the flag from the merged verdict; no subagent posts |
| Agent to project files | Artifacts | Write, Edit, Bash (by agent tools) | Agent `tools` frontmatter (FR-065, FR-067); fsa-write-bar and sa-mermaid-only (Area B) |
| Agent to `fsa-log.jsonl` | Checked block fields, problem codes | SubagentStop, SubagentHandback, Agent results | fsa-log hook (FR-115, Area B), warn only |

## Data flow

Required start-to-end flowchart. It shows every state of the `## States` table of `skills/do/SKILL.md` and every outcome edge.

```mermaid
flowchart TD
  Start(["User runs /do"]) --> Ingest{"Ingest"}
  Ingest -->|"stop"| DStop["Dispatch, stop mode"]
  Ingest -->|"refused"| Err(["Error: plan-invalid;<br/>a plan file only if Branch wrote one"])
  Ingest -->|"resume"| PA["PlanApproval"]
  Ingest -->|"new"| SG{"SpecGate"}
  SG -->|"non-build or build-empty"| Dec["Decompose"]
  SG -->|"build-docs"| DConf["Dispatch, conflict mode:<br/>intake-reviewer conflict-check"]
  DConf -->|"conflict-done"| Dec
  DConf -->|"conflict-failed"| Err
  Dec -->|"build-found"| SG
  Dec -->|"ambiguous, rounds below limit"| Cl["Clarify"]
  Cl -->|"answered, rounds + 1"| Dec
  Dec -->|"ambiguous at limit, build"| Err
  Dec -->|"ok, or ambiguous at limit, non-build"| DA["DependencyAnalysis"]
  DA -->|"cycle"| Err
  DA -->|"ok"| AS["AgentSelection"]
  AS -->|"unmatched, rounds below limit"| Cl
  AS -->|"unmatched at limit"| Err
  AS -->|"all-matched"| Br["Branch: plan-file guard, then write the plan file<br/>at root/.agent/main-plan/"]
  Br -->|"direct"| PF["Preflight"]
  Br -->|"intake"| DInt["Dispatch, intake mode"]
  Br -->|"approve"| PA
  DInt -->|"intake-done"| PA
  PA -->|"edit"| Dec
  PA -->|"rerun"| DInt
  PA -->|"cancel"| Can(["Cancelled"])
  PA -->|"approve or waive"| PF
  PF -->|"stop"| Can
  PF -->|"ok"| DFull["Dispatch, full mode"]
  DFull -->|"docs-ready"| DS["DocSignOff"]
  DS -->|"approve or edit"| DFull
  DS -->|"cancel"| Disp["Display: results;<br/>chooses no terminal"]
  DFull -->|"all-settled"| Disp
  DStop -->|"all-settled"| Disp
  Disp -->|"shown"| Clean{"Cleanup: sweeps the PR files, moves finished plans,<br/>prints its own report, chooses the terminal"}
  Clean -->|"stopped"| Pau(["Paused"])
  Clean -->|"some-failed-or-skipped"| Par(["Partial"])
  Clean -->|"all-completed"| Com(["Complete"])
  Ingest -->|"unsafe-path, on resume"| ErrP(["Error: policy-rejection;<br/>no Status written, shown in the reply only"])
  Br -->|"unsafe-path"| ErrP
  PA -->|"unsafe-path"| ErrP
  PF -->|"unsafe-path"| ErrP
  DInt -->|"unsafe-path"| ErrP
  DFull -->|"unsafe-path"| ErrP
  DStop -->|"unsafe-path"| ErrP
  DS -->|"unsafe-path"| ErrP
  Clean -->|"unsafe-path, tested first"| ErrP
```

![/do orchestration data flow](spec-orchestration-dataflow.png)

Source: [spec-orchestration-dataflow.mmd](spec-orchestration-dataflow.mmd).

The Display and Cleanup edges follow the States table: Display presents the results and chooses nothing, and Cleanup sweeps the PR files, moves finished task plans (spec-current-state.md, Requirement: Move a finished task plan when a run closes), prints its own cleanup report after the Display reply, and chooses the terminal (FR-062 to FR-064). A run that ends in Error before Branch writes no plan file (FR-012). The `unsafe-path` edges are the outcome of the plan-file and snapshot symlink guards (FR-207; Requirement: /do guards every .agent write against a symlink): a non-zero guard exit takes `unsafe-path` ahead of every other outcome of the state, and the Cleanup row lists it first. The conflict-mode Dispatch writes no plan file and draws no such edge, and a symlinked PR folder draws none either: it fails only the PR step.
A symlinked run folder draws no such edge, because its outcome is a step outcome.

### Requirement: Request flow from Ingest to one terminal state

The `/do` skill SHALL move every run through the states of the `## States` table of `skills/do/SKILL.md` in table order, pick each next state only from the current state's outcome, end the run in exactly one of `Complete`, `Partial`, `Paused`, `Cancelled`, or `Error` with Cleanup choosing among `Complete`, `Partial`, and `Paused`, write no plan file for a run that ends in `Error` before Branch, and write no Status for a run that ends in `Error(policy-rejection)` raised by the plan-file or snapshot symlink guard, a terminal whose Status write that guard blocks included.

**Requirement refs:** FR-001, FR-002, FR-012, FR-013, FR-064, FR-207

**Status:** Built

In Cleanup, `/do` moves each finished task plan of the run to `docs/task-plans/done/`. The move, and each citation `/do` replaces with its history row, are named write exceptions of `/do` (spec-current-state.md, Requirements: Move a finished task plan when a run closes; Keep citations true).

#### Scenario: Non-build request runs to Complete

- **GIVEN** the prompt "review src/auth.ts for security issues" in a project where `src/auth.ts` exists, no Clarify question is needed, and at least 2G of disk is free
- **WHEN** the user runs `/do` with it, approves the plan, and the one `reviewer` step reaches `completed`
- **THEN** the plan file's `**Status:**` line SHALL read `PENDING_APPROVAL`, then `Approved`, then `In Progress`, then `Complete`
- **AND** `/do` SHALL make exactly one approval AskUserQuestion call and exactly one Agent call, naming `assist-plugin:reviewer`

#### Scenario: Single read-only step skips approval

- **GIVEN** a prompt that decomposes into exactly one `ask` step of effect `read`
- **WHEN** Branch runs
- **THEN** `/do` SHALL go to Preflight without an approval question
- **AND** `## User Decisions` SHALL read "None (single read-only step, approval skipped)"

#### Scenario: Plan-invalid on an edit pass ends a new plan in Error

- **GIVEN** a new (not resumed) plan whose file Branch wrote with Status `PENDING_APPROVAL`, and an Edit steps answer that makes steps 2 and 3 depend on each other
- **WHEN** DependencyAnalysis runs on the edited steps
- **THEN** `/do` SHALL name steps 2 and 3 to the user and dispatch no agent
- **AND** the plan file's Status SHALL read `Error`

A first pass that ends in Error stops before Branch has written any plan file, and such a run writes no plan file (FR-012).

#### Scenario: Refused resume leaves the plan file unchanged

- **GIVEN** a plan file whose Status reads `Complete`
- **WHEN** the user sends `resume <that plan>`
- **THEN** `/do` SHALL name the failed check and end in Error with class `plan-invalid`
- **AND** the plan file SHALL be byte-for-byte unchanged

#### Scenario: First-pass Error writes no plan file

- **GIVEN** a `build` request with one point still open after Clarify round 5, and no plan file for the request yet
- **WHEN** Decompose runs again
- **THEN** `/do` SHALL end in `Error` with class `plan-invalid` and list the open point
- **AND** no new file SHALL appear under `.agent/main-plan/`

#### Scenario: Error on a resumed plan

- **GIVEN** a resumed plan with Status `Paused` and an Edit steps answer that makes two steps depend on each other
- **WHEN** DependencyAnalysis ends in `Error` with class `plan-invalid`
- **THEN** the plan file's Status SHALL still read `Paused`

#### Scenario: Cleanup chooses the terminal

- **GIVEN** a run whose steps all reached `completed`
- **WHEN** Display has shown the results
- **THEN** Cleanup SHALL set the plan Status to `Complete`, and the plan file's Status SHALL change only after the Display reply is shown

#### Scenario: Guard Error writes no Status

- **GIVEN** an approved plan in Dispatch and a `<root>/.agent/main-plan` that has become a symlink
- **WHEN** `/do` is about to record a step result
- **THEN** the run SHALL end in `Error` with `policy-rejection`, the plan file's Status line SHALL be unchanged, and the reply SHALL name the symlinked path

### Requirement: Build steps start only after document sign-off or waiver

The `/do` skill SHALL dispatch a `Build: yes` step only while the plan file's `Documents approved` holds a timestamp that `/do` wrote at DocSignOff or the value `waived` that `/do` wrote at PlanApproval. (FR-019, FR-028, FR-030, FR-037, FR-041)

#### Scenario: Primary build path

- **GIVEN** the build request "implement user authentication in the backend" in a git repository
- **WHEN** the user approves the plan with Keep spec-first, the requirements, spec, and task-plan steps reach `completed`, and the user picks Approve documents
- **THEN** `/do` SHALL write "YYYY-MM-DD HH:mm" to `Documents approved` and only then treat the `Build: yes` steps as ready
- **AND** no `Build: yes` step SHALL have been dispatched before that write

#### Scenario: Waived build path

- **GIVEN** the same build request
- **WHEN** the user answers Approve and Skip spec-first in one approval call
- **THEN** the plan SHALL hold no `Chain: yes` step and `Documents approved` SHALL read `waived`
- **AND** a decision record SHALL hold the waiver and the plan path

#### Scenario: Chain failure skips every build step

- **GIVEN** a build plan whose spec step ends in `Error` with class `missing-input`
- **WHEN** `/do` marks the failure
- **THEN** the task-plan step and every `Build: yes` step SHALL read `skipped` with "Skipped: depends on failed step N"
- **AND** no DocSignOff question SHALL be asked and the plan SHALL end `Partial`

### Requirement: One retry for a missing terminal block

The `/do` skill SHALL read a final message without a valid `fsa` block as `Error` with class `no-terminal-block`, send one SendMessage retry that carries the "Dispatch prompt text", and fail the step if the retry also lacks a valid block. (FR-047)

#### Scenario: Retry recovers the block

- **GIVEN** a `developer` step whose final message ends without a fenced `fsa` block
- **WHEN** `/do` sends the retry and the agent resends its final message with a valid `Done` block
- **THEN** `/do` SHALL act on the `Done` block and run the step's review gate

#### Scenario: Retry exhausted

- **GIVEN** the same step after one retry whose reply still has no valid block
- **WHEN** `/do` reads the reply
- **THEN** `/do` SHALL set the step `failed` with `no-terminal-block` in its Done field
- **AND** `/do` SHALL send no second retry

### Requirement: Failure isolation between steps

The `/do` skill SHALL mark every step that depends on a failed step, directly or through other steps, `skipped`, and keep dispatching steps that do not depend on it. (FR-052)

#### Scenario: Independent step keeps running

- **GIVEN** step 2 fails, step 3 depends on step 2, and step 4 depends on nothing
- **WHEN** `/do` marks the failure
- **THEN** step 3 SHALL read `skipped` with "Skipped: depends on failed step 2" and step 4 SHALL still be dispatched

#### Scenario: Intake review failure skips nothing

- **GIVEN** an intake review step ends in `Error` before approval
- **WHEN** `/do` marks it `failed`
- **THEN** every step that depends on it SHALL stay `pending`

### Requirement: Stop and resume path

The `/do` skill SHALL, on `stop`, start no new step and no review gate and end the plan `Paused` while a step is `pending`, and, on `resume <plan>`, set each `in_progress` or `waiting-user` step back to `pending` and ask for approval again before any dispatch. (FR-003, FR-004)

#### Scenario: Stop then resume

- **GIVEN** a plan with one step running and two `pending`
- **WHEN** the user sends `stop`, the running step reports `Done`, and the user later sends `resume <plan>`
- **THEN** the first run SHALL end `Paused` with the reported step back in `pending` because its gate did not run
- **AND** the resumed run SHALL show the three not-completed steps at PlanApproval and dispatch none before the user answers

#### Scenario: Stop with nothing running

- **GIVEN** a plan with no running step
- **WHEN** the user sends `stop`
- **THEN** `/do` SHALL reach Display at once and dispatch nothing

### Requirement: Dispatch by qualified agent name

The `/do` skill SHALL dispatch each registry agent as `assist-plugin:<name>` and each discovered agent by its own qualified name, and only after the agent appears in a plan the user approved. (FR-009, FR-011)

#### Scenario: Registry agent

- **GIVEN** a Task plan step assigned to `task-planner`
- **WHEN** Dispatch sends it
- **THEN** the Agent call SHALL name `assist-plugin:task-planner`

#### Scenario: Discovered agent not approved

- **GIVEN** AgentSelection matched an agent from another installed plugin and the user picks Cancel at PlanApproval
- **WHEN** the plan ends
- **THEN** `/do` SHALL NOT dispatch that agent

### Requirement: Plan and decision records flow only through /do

The `/do` skill SHALL be the only writer of the plan file and the decision records, recording a decision no earlier than the user's Approve; the orchestrator SHALL record every review verdict and approval status in the plan file, marking the record `Writer: orchestrator`, and the agent that produced an artifact SHALL NOT write that artifact's approval status. Approval status SHALL be written by the orchestrator or by a hook (the confirmation store of FR-242), never by a producer agent. (FR-016, FR-042, FR-222, UR-019, UR-064, BR-012, NFR-036)

**Status:** Built

The records also hold every answer to a merge's or a build's question about an unmerged document, architectural or not (spec-current-state.md, Requirement: Ask when the current text is unclear). A decision goes to one new file `decisions/<ID>.md`, or, where `DECISIONS.md` exists and `decisions/index.md` does not, to an entry appended to `DECISIONS.md`. Once the per-decision layout is in effect, `DECISIONS.md` stays byte-identical. Besides these records and the plan file, `/do` writes project documents only as named exceptions, the finished-plan move and its citation replacements included (Requirement: Request flow from Ingest to one terminal state).

#### Scenario: Decision appended at Approve

- **GIVEN** the user chose "opaque session tokens" at Clarify
- **WHEN** the user picks Approve
- **THEN** the new decision record SHALL hold a title, the date, a `Decision:` line, and a `Plan:` line naming the plan file

#### Scenario: Orchestrator records the verdict

- **GIVEN** a reviewer returns an approving verdict for a developer's artifact
- **WHEN** the orchestrator updates the plan file
- **THEN** the review-outcome record SHALL mark `Writer: orchestrator`

#### Scenario: Producer self-approval blocked

- **GIVEN** a developer agent tries to set its artifact's status to approved by writing the plan file
- **WHEN** `fsa-write-bar` evaluates the write
- **THEN** the write SHALL be denied, through the `**/.agent/main-plan/**` protected glob for a write-tool call and through the Bash route for a shell command
- **AND** the deny SHALL be logged (spec-hooks-audit.md)

#### Scenario: Subagent write to a record is denied

- **GIVEN** any subagent issues a Write to `.agent/main-plan/plan-x.md`, to `decisions/<ID>.md`, or to `DECISIONS.md`
- **WHEN** fsa-write-bar evaluates it (FR-112, Area B)
- **THEN** the write SHALL be denied

#### Scenario: Bash write to DECISIONS.md during a chain step

- **GIVEN** a git repository, a session started at the repository's root, and a document-chain step that rewrites `DECISIONS.md` through a Bash form that fsa-write-bar does not judge (for example a command string run by another program)
- **WHEN** the step leaves `in_progress` and `/do` runs the change check
- **THEN** the changed `DECISIONS.md` hash SHALL count as an unexpected change, because `DECISIONS.md` matches no chain step's Writes
- **AND** the hashed `DECISIONS.md` SHALL be the one at the session's git root in a subdirectory session too (spec-orchestration-chain-signoff.md, Requirement 1a)

### Requirement: /do SKILL.md hoists its invariants and moves three bodies to one-level references

The `/do` skill SHALL state its must-hold invariants once, near the top of `skills/do/SKILL.md`, and SHALL move the Dispatch, Read-each-result, and Change-check bodies into reference files one level deep under `skills/do/references/`, keeping the Communicator's states, outcome edges, and component boundaries identical.

**Requirement refs:** NFR-026, FR-216, UR-042, BR-003

**Status:** Built

The invariants stated once are `run_in_background: true` on every send and the Build-gate hold before a `Build: yes` step (Requirement: Build steps start only after document sign-off or waiver). The dispatch side is spec-orchestration-dispatch.md, Requirement 18.

#### Scenario: Communicator behavior unchanged

- **GIVEN** the Communicator state machine and its Data flow outcome edges
- **WHEN** the restructure hoists the invariants and moves the three bodies to references
- **THEN** every state, outcome edge, and component boundary SHALL be unchanged

#### Scenario: References one level deep

- **GIVEN** each of the Dispatch, Read-each-result, and Change-check bodies after the move
- **WHEN** a reviewer applies FR-216
- **THEN** each reference file SHALL sit directly under `skills/do/references/` and SHALL link to no other reference, except a `check-fsa-tables.js` or `sync-writing-standard.js` table link

### Requirement: /do itself posts a confirmed PR review, and no subagent posts

The `/do` skill SHALL fetch a pull request by a Bash redirect that keeps the PR text out of its context and, after the user confirms the draft, post that draft itself, with `gh` on a `github.com` `origin` or with `bkt` on a Bitbucket `origin` after the host pin of FR-203, as a delivery action of its own, so that no subagent posts to the PR host; a PR review on any other `origin` fails with `precondition-failed`, and the PR's files are removed after use (FR-208).

**Requirement refs:** FR-195, FR-203, FR-206, FR-208, FR-214, FR-242, FR-304, FR-305, UR-031, UR-054, UR-055

**Status:** Built. The full flow is spec-orchestration-dispatch.md, Requirements 14, 15, and 23 to 29.

The user confirms by typing the token of one option in their own message, a hook records it, and `pr-verdict-guard` denies `gh pr review` and `bkt pr approve` or `decline` without that record (FR-214, FR-242). The draft is built from the merged findings of the run's reviewers, and one confirmation covers the body, the verdict, and every inline comment.

#### Scenario: Draft confirmed and posted

- **GIVEN** `/do review PR 123` with the `origin` fetch URL `https://github.com/acme/shop.git`, an approved plan with one PR review step, and a merged verdict of `approved` with a draft
- **WHEN** the user confirms the draft that `/do` shows with the token of the approve option
- **THEN** `/do` SHALL run `gh pr review '123' --repo 'github.com/acme/shop' --approve --body-file '<root>/.agent/pr-review/pr-123-review.body'` and SHALL call no `/pr-review`
- **AND** no subagent SHALL run `gh pr review` during the run

#### Scenario: Draft not confirmed

- **GIVEN** the same plan and a user who declines the draft
- **WHEN** `/do` settles the plan
- **THEN** `/do` SHALL post nothing to the PR host and SHALL record in the step's Done field that the draft was not posted

#### Scenario: Post fails

- **GIVEN** the user confirmed the draft and `gh pr review '123' --repo 'github.com/acme/shop' --approve` exits with an error
- **WHEN** `/do` posts
- **THEN** the step SHALL read `failed` with `error_class` `tool-failed`, `/do` SHALL show the draft and the error, and SHALL NOT retry, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-orchestration-dispatch.md, Requirement 14)

#### Scenario: GH_HOST does not redirect the post

- **GIVEN** `GH_HOST=ghe.example.com` in the session's environment, the `origin` fetch URL `https://github.com/acme/shop.git`, and a draft the user confirmed with verdict `approved`
- **WHEN** `/do` posts
- **THEN** `/do` SHALL run `gh pr review '123' --repo 'github.com/acme/shop' --approve --body-file '<root>/.agent/pr-review/pr-123-review.body'`, and no call SHALL go to `ghe.example.com`

#### Scenario: Bitbucket remote

- **GIVEN** `/do review PR 123` with the `origin` `https://bitbucket.org/acme/shop.git`, exactly one context `cloud-prod` of kind `cloud`, none of `BKT_TOKEN`, `BKT_HOST`, and `BKT_CONFIG_DIR` set, and a merged verdict of `approved`
- **WHEN** the user confirms the draft with its token and allows both ask-hook prompts
- **THEN** `/do` SHALL run `bkt pr approve '123' --context 'cloud-prod' --workspace 'acme' --repo 'shop'` and then the comment command with `--text`, each as its own Bash command, and SHALL call no `/pr-review`
- **AND** no subagent SHALL run `bkt` or `gh` during the run

#### Scenario: Unsupported host

- **GIVEN** `/do review PR 123` with a GitHub Enterprise `origin` and no `bkt` context for its host
- **WHEN** the step starts
- **THEN** the step SHALL read `failed` with `precondition-failed` and the message SHALL name both options, and no reviewer SHALL be dispatched

### Requirement: /do guards every .agent write against a symlink

Before every write that `/do` makes under `<root>/.agent/` (the writes of the table below), the `/do` skill SHALL test with `test ! -L` that `<root>/.agent` and the folder it writes into are not symlinks (and, for the plan file, the review files, the finding store, and the SARIF file, that the file itself is not a symlink), SHALL write nothing when one is a symlink, with the outcome the table gives, taking the outcome `unsafe-path` ahead of every other outcome of the state when the plan-file or snapshot guard exits non-zero, and SHALL remove an existing target with `rm -f` before it writes a file it creates fresh (the snapshot files, the PR files, and the call files), never the plan file, which it edits in place; for the run folder, it SHALL test every path part that spec-run-context.md, Requirement 2, names, before each write and each removal. (FR-207, FR-032, FR-195, FR-241, FR-428, UR-055, UR-019, BR-012)

**Status:** Built (run folder guard: FR-428, UR-013)

Guard commands, each one Bash command run on its own just before the write (`skills/do/references/symlink-guards.md`; flow source [spec-orchestration-agent-write-guard.mmd](spec-orchestration-agent-write-guard.mmd)):

| Write | Guard | Then | On a symlink |
|---|---|---|---|
| Plan file, each Write or Edit (Branch, a resume at Ingest, PlanApproval, Preflight, Dispatch, DocSignOff, Cleanup, and a terminal Status) | `test ! -L '<root>/.agent' && test ! -L '<root>/.agent/main-plan' && test ! -L '<plan path>'` | The Write or Edit; no `rm -f` | Outcome `unsafe-path`: the plan ends in `Error` with `policy-rejection` at that state; no Status is written |
| Snapshot file, only when the session has no scratchpad (`'<root>/.agent/change-check/'`) | `test ! -L '<root>/.agent' && test ! -L '<root>/.agent/change-check'` | The command that writes the snapshot starts its `&&` chain with `rm -f --` of that file | The same `unsafe-path` outcome |
| Snapshot file in the session scratchpad | none: outside `<root>/.agent` | The write, with no guard | Not applicable |
| PR files | `<guard>` of the PR flow, with `mkdir -p` (`pr-review-flow.md`, Fetch) | `rm -f --` of each target | The PR step fails with `policy-rejection` (spec-orchestration-dispatch.md, Requirement 14) |
| Review files under `.agent/review/` (findings artifact, fix-diff file, earlier-version and sign-off diff files, search-terms file), each write and removal | `test ! -L` on `<root>/.agent`, `<root>/.agent/review`, and the file (`dispatch.md`, Findings artifact) | The write, or `rm -f --` of the file by exact name | On a write, nothing is written and the gated step fails with `policy-rejection`; at the final removal, nothing is removed and no terminal changes (spec-orchestration-dispatch.md, Requirement 19); a search-terms write outside a step ends the run in `Error` with `policy-rejection` |
| Call files `.agent/review/call-<step-id>-<k>.json` | `test ! -L` on `<root>/.agent` and `<root>/.agent/review`, then `mkdir -p --` (`dispatch.md`, Lane dispatch, merge, and records) | `rm -f --` of the file, then the Write | Nothing is written; the check that reads the file did not run, and the gate stays open |
| Finding store `.agent/governance/review-findings.jsonl`, each append | `test ! -L` on `<root>/.agent`, `<root>/.agent/governance`, and the file (`symlink-guards.md`) | The append | Nothing is written; the run ends in `Error` with `policy-rejection` |
| SARIF file under `.agent/reviews/` | `test ! -L` on `<root>/.agent`, `<root>/.agent/reviews`, and the file (`dispatch.md`, SARIF file) | The Write | Nothing is written; the step's Done field notes it, and the gate outcome stays |
| Run folder `.agent/context/<run>/`: `/do`'s setup of the folder and its ignore file before the first input file, its write and removal of the input file, and its removal of the folder at run end | `test ! -L` on the path parts that spec-run-context.md, Requirement 2, names, with the ignore file as the target for the setup | The setup command in spec-run-context.md, Requirement 2, the write, or the removal; the folder removal is one command with its guard (spec-run-context.md, Requirement 14) | On a write, nothing is written and the steps that spec-run-context.md, Requirement 6, names fail with `policy-rejection`; on a removal, nothing is removed, `/do` tells the user, and no terminal changes |

`test ! -L` on a path that does not exist exits 0, so a first write into a missing folder proceeds, and the folder is created; the plan-file and snapshot guards add no `mkdir`. A non-zero exit of the plan-file or snapshot guard means a symlink, because `test` has no other failure for these operands. Known limit, as for the PR guard: a folder swapped for a symlink after the guard and before the write is not caught; `fsa-write-bar` resolves no symlinks, so a symlinked alias of a protected path escapes its Bash judge too (FR-NFR section 6).

The `Error(policy-rejection)` of this requirement belongs to no step. It writes no Status to the plan file, because that write is the unsafe one, and the reply names the symlinked path and the state. In Dispatch, `/do` then sends no new dispatch and no SendMessage, names the steps still running in the reply, and ends; their results are not recorded, because the plan file cannot be written safely. A terminal Status write that the plan-file guard blocks is reported as `Error(policy-rejection)` in place of the terminal it was about to write, with no Status written: `Complete`, `Partial`, and `Paused` from Cleanup; `Cancelled` from the PlanApproval cancel and the Preflight stop; and an `Error` of another class, the `Error(plan-invalid)` rows included.

Scope of the outcome: a symlink found by the plan-file guard, the snapshot guard, the finding-store guard, or a guard that no file gives another outcome (the search-terms write outside a step) raises `Error(policy-rejection)` for the run. The finding-store guard and a guard that no file gives another outcome count as a plan-file guard for every rule of this spec and of the States rows. A symlink found by the PR-file guard fails only the PR step with `policy-rejection` (`pr-review-flow.md`, Failures; spec-orchestration-dispatch.md, Requirement 14), and one found by the Cleanup sweep or the removal after a post is reported in the cleanup report or the reply and changes no terminal (spec-orchestration-dispatch.md, Requirements 12 and 15). Neither the review-file guard on a gated step or a removal nor the SARIF guard raises the run-level Error. Giving each guard one outcome keeps each state's outcomes exclusive (rule T2 of `references/fsa-template.md`).
The run folder guard raises no run-level Error either, and a `blocked-path` result of either script (spec-run-context.md and spec-test-report.md, Status lines and exit codes) has the same step-level outcome.
When `<root>/.agent` itself is the symlink, the plan-file guard finds it at the next plan-file write, and that guard's outcome then ends the run.

In the `## States` table of `skills/do/SKILL.md`, the rows Ingest (on `resume`; the guard runs before the step Status reset), Branch, PlanApproval, Preflight, Dispatch, DocSignOff, and Cleanup carry the outcome `unsafe-path (the plan-file or snapshot guard found a symlink) -> Error(policy-rejection)`, Cleanup lists it first, and the terminal row states the no-Status rule. `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` SHALL exit 0 (NFR-021).

#### Scenario: Symlinked .agent at Branch

- **GIVEN** `<root>/.agent` is a symlink to another directory
- **WHEN** `/do` reaches Branch and is about to write the plan file at `<root>/.agent/main-plan/`
- **THEN** `/do` SHALL write nothing, the run SHALL end in `Error` with `error_class` `policy-rejection` at Branch, and the reply SHALL name `<root>/.agent`
- **AND** no file SHALL appear under the symlink's target

#### Scenario: Plan file at the git root in a subdirectory session

- **GIVEN** a session started in `<repo>/src`, git root `<repo>`, and no symlink on the path
- **WHEN** Branch writes the plan file
- **THEN** the plan file SHALL be under `<repo>/.agent/main-plan/`, and the plan-file guard SHALL test `<repo>/.agent`, `<repo>/.agent/main-plan`, and that file

#### Scenario: Plan file edited in place

- **GIVEN** `<root>/.agent`, `<root>/.agent/main-plan`, and the plan file are not symlinks
- **WHEN** `/do` updates a step Status during Dispatch
- **THEN** `/do` SHALL run the plan-file guard before the Edit and SHALL NOT run `rm -f` on the plan file

#### Scenario: Plan file is a symlink

- **GIVEN** the plan file is a symlink to another file, found when `/do` is about to set a step `in_progress`
- **WHEN** the guard exits non-zero
- **THEN** `/do` SHALL write nothing, SHALL write no Status to the plan file, SHALL end the plan in `Error` with `policy-rejection`, and SHALL show it in the reply only
- **AND** the link's target file SHALL be byte-for-byte unchanged

#### Scenario: Unsafe path ahead of resume

- **GIVEN** `resume <plan>` for a plan whose Status is `Paused` and whose approval is recorded, and `<root>/.agent/main-plan` is a symlink
- **WHEN** Ingest runs the plan-file guard before the step Status reset
- **THEN** the outcome SHALL be `unsafe-path`, not `resume`: the run SHALL end in `Error` with `policy-rejection`, no step Status SHALL be reset, and PlanApproval SHALL NOT run

#### Scenario: Cleanup tests unsafe-path first

- **GIVEN** every step is `completed` and the plan file has become a symlink when Cleanup is about to write the terminal Status
- **WHEN** the plan-file guard exits non-zero
- **THEN** Cleanup SHALL take `unsafe-path` before `all-completed`, write no Status, and report the run as `Error(policy-rejection)`, not `Complete`

#### Scenario: Cancel with a symlinked plan folder

- **GIVEN** Branch wrote the plan file, `<root>/.agent/main-plan` then became a symlink, and the user answers Cancel at PlanApproval
- **WHEN** `/do` is about to write the Status `Cancelled` and the plan-file guard exits non-zero
- **THEN** `/do` SHALL write no Status, SHALL report the run as `Error` with `policy-rejection`, and the reply SHALL name the symlinked path and SHALL NOT report `Cancelled`

#### Scenario: Plan-invalid error with a symlinked plan file

- **GIVEN** an edit pass whose Decompose reaches `Error(plan-invalid)` on a plan file that Branch wrote in the same run, and the plan file has become a symlink
- **WHEN** `/do` is about to write the Status and the plan-file guard exits non-zero
- **THEN** `/do` SHALL write no Status and SHALL report the run as `Error` with `policy-rejection`, which replaces the `plan-invalid` class

#### Scenario: Symlinked PR folder fails only the PR step

- **GIVEN** a PR review step in Dispatch and `<root>/.agent/pr-review` is a symlink when the PR-file guard runs, while `<root>/.agent`, `<root>/.agent/main-plan`, and the plan file are not symlinks
- **WHEN** the PR-file guard exits non-zero with no `mkdir` message
- **THEN** the PR step SHALL read `failed` with `policy-rejection`, Dispatch SHALL go on to its usual outcome, and the run SHALL NOT end in `Error(policy-rejection)` for that symlink

#### Scenario: Symlinked PR folder at Cleanup

- **GIVEN** every step is `completed`, the plan-file guard exits 0, and `<root>/.agent/pr-review` is a symlink when Cleanup sweeps the PR files
- **WHEN** Cleanup runs
- **THEN** the sweep SHALL remove nothing, the cleanup report SHALL name the symlink, and the plan SHALL end `Complete`

#### Scenario: Symlinked run folder fails only the step

- **GIVEN** step 3 returned `Done`, the run folder is a symlink, and `<root>/.agent`, `<root>/.agent/main-plan`, and the plan file are not symlinks
- **WHEN** the run folder guard exits non-zero before `/do` writes the input file for step 3's result
- **THEN** `/do` SHALL write nothing in the run folder, step 3 SHALL read `failed` with `policy-rejection`, and the reply SHALL name the result that was not stored
- **AND** the run SHALL NOT end in `Error(policy-rejection)` for that symlink

#### Scenario: Symlinked snapshot folder without a scratchpad

- **GIVEN** a session with no scratchpad directory, so snapshots go to `<root>/.agent/change-check/`, and that folder is a symlink
- **WHEN** `/do` takes the Preflight snapshot
- **THEN** `/do` SHALL write no snapshot, and the plan SHALL end in `Error` with `policy-rejection` at Preflight

#### Scenario: Snapshots in the scratchpad

- **GIVEN** the session has a scratchpad directory and `<root>/.agent/change-check` is a symlink
- **WHEN** `/do` takes a snapshot
- **THEN** `/do` SHALL write the snapshot to the scratchpad and SHALL NOT run the snapshot guard, because the files are outside `<root>/.agent`

#### Scenario: Planted file at a snapshot target

- **GIVEN** no scratchpad, plain folders, and `<root>/.agent/change-check/<snapshot name>` is a symlink to `~/.bashrc`
- **WHEN** `/do` writes that snapshot
- **THEN** the write command SHALL remove the link with `rm -f --` first, and `~/.bashrc` SHALL be unchanged

#### Scenario: Plain folders

- **GIVEN** `<root>/.agent` and every target folder are ordinary directories
- **WHEN** `/do` writes
- **THEN** the write SHALL proceed

### Requirement: Every loop is bounded

The `/do` skill SHALL bound every loop by a named counter, maximum, and exhausted target, except the loops that only the user's answer exits. (NFR-010, FR-199, FR-218, FR-359, FR-390)

| Loop | Counter | Maximum | Exhausted target |
|---|---|---|---|
| Decompose, Clarify, AgentSelection | clarify rounds | 5 for `build`, 2 for `non-build` | `non-build`: DependencyAnalysis with assumptions recorded; `build`: Error(plan-invalid) listing the open points; unmatched agent: Error(plan-invalid) |
| Decompose to SpecGate | reclassifications | 1 | Not reachable: the second SpecGate pass is `build` |
| PlanApproval to Decompose | none | the user's Approve or Cancel | Only the user exits |
| PlanApproval rerun of an intake review | none | the user's Approve, Edit steps, or Cancel | Only the user exits |
| DocSignOff to Dispatch (edit) | document edits | 3 | Edit option withdrawn; Approve documents or Cancel |
| DocSignOff to Dispatch (value mismatch or changed document) | none | the user's Approve documents or Cancel | Only the user exits |
| Review gate (code, planning, OWASP for LLM) | review and fix iterations | 2 consecutive `approved` or 10 iterations; at the planning gate at least one approval comes from an unanchored confirming review | The four choices of FR-359: fix then one final review, up to 2 more rounds, waive, or abort (no round beyond the passes the chosen option names) |
| Report Quality Gate | rounds | 3 | The four choices of FR-359: fix then one final review, up to 2 more rounds, waive, or abort; waive keeps the current outcome (completed with findings attached, or failed for a wrong claim or a missing path or ID) |
| NeedsInput relay, per phase | relay count, reset when `resume_at` moves later | 3 | Step `failed` |
| NeedsInput relay, total | relay count per step | 10 | Step `failed` |
| Missing terminal block | SendMessage retries | 1 | Step `failed` |

Source: the loops table of `skills/do/SKILL.md`; `skills/do/references/review-protocol.md`. Agent loops are bounded in their own `## States` tables (spec-orchestration-terminal-block.md).

#### Scenario: Relay total reached

- **GIVEN** a step whose total NeedsInput relay count is 10
- **WHEN** the step ends in `NeedsInput` again
- **THEN** `/do` SHALL set the step `failed` and SHALL NOT ask the user

#### Scenario: Cap reached offers the four choices [FR-359]

- **GIVEN** a review gate (code, planning, or OWASP for LLM) that reaches 10 iterations without 2 consecutive `approved` verdicts
- **WHEN** `/do` ends the gate
- **THEN** `/do` SHALL present what still needs fixing with fix then one final review, up to 2 more rounds, waive, and abort
- **AND** `/do` SHALL NOT offer continue

#### Scenario: Build ambiguity at the limit

- **GIVEN** a `build` request with one point still open after Clarify round 5
- **WHEN** Decompose runs again
- **THEN** `/do` SHALL end in Error with class `plan-invalid`, list the open point, and record no assumption

### Requirement: Read and question caps

The `/do` skill SHALL keep its own document lists, document reads, and questions within the caps below: the orchestration caps of NFR-014, the citation window of FR-024, and the change-check line limit of `skills/do/references/change-check.md`. (NFR-014, FR-020, FR-024, FR-025)

| Cap | Value | Enforced by | Spec |
|---|---|---|---|
| Document paths passed per type (requirements, specs, task plans) | 20, newest first, user-named first; the same cap covers the planned patterns of FR-187, all resolved against the session's git root, with no path taken from `DECISIONS.md` | `/do` SpecGate | spec-orchestration-spec-first.md, Requirements 2 and 14 |
| Lines `/do` reads around a cited line | 5 before and 5 after, listed paths only | `/do` Clarify | spec-orchestration-spec-first.md |
| Questions per AskUserQuestion call | 4 | `/do` Clarify, PlanApproval, relay | spec-orchestration-planning.md, spec-orchestration-dispatch.md |
| Changed lines brought into context per change-check comparison | 50 plus a count of the rest | `/do` change check | spec-orchestration-chain-signoff.md |
| PR text `/do` fetches for a PR review | 200 KB (204,800 bytes) kept in `<root>/.agent/pr-review/pr-<N>.diff`, the diff first, then the title, body, and comments; the diff's own byte count and how much of it was cut are named in the confirmation; `/do` reads none of the text | `/do` PR fetch (Bash redirect, `wc -c`, `head -c`) | spec-orchestration-dispatch.md, Requirement 14 |

The conflict check's read cap (10 documents in full, 2000 lines each plus Grep hits, the last 200 lines of `DECISIONS.md`) is intake-reviewer's own and is specified in spec-orchestration-agents.md (FR-073). The 64 KB message-file cap and the 200-line health-log cap belong to Area B hooks (FR-098, FR-090). `fsa-log.jsonl` has no line cap: it rotates by size at 1 MiB (NFR-032, FR-115).

#### Scenario: Spec list cut

- **GIVEN** 37 files match `./specs/spec-*.md`
- **WHEN** SpecGate passes the list to the conflict check
- **THEN** the prompt SHALL hold 20 spec paths and Documents found SHALL read "specs: 20 of 37, newest first"

#### Scenario: Too many questions for one call

- **GIVEN** six open points in one Clarify round
- **WHEN** `/do` asks them
- **THEN** no AskUserQuestion call SHALL carry more than 4 questions

#### Scenario: PR fetch cut

- **GIVEN** a PR whose diff takes 300 KB and whose title, body, and comments take 50 KB
- **WHEN** `/do` fetches it for a review
- **THEN** `<root>/.agent/pr-review/pr-<N>.diff` SHALL hold the first 200 KB of the diff, written by `head -c 204800` from the diff's temp file with no pipe, and the confirmation SHALL name the diff's 300 KB byte count and the 100 KB of diff not reviewed

## Topology

```mermaid
flowchart LR
  User(["User"]) <-->|"AskUserQuestion, chat"| Do["/do Communicator<br/>main session, Opus"]
  Refs["/do references<br/>agent-registry, model-routing,<br/>plan-format, fsa-template,<br/>review-protocol, fix-phase-rules"] -->|"Read"| Do
  Do -->|"Write, Edit"| Plan[("Plan file<br/>.agent/main-plan/")]
  Do -->|"Write once per decision"| Dec[("decisions/")]
  Do -->|"Bash: git status, hashes"| Snap[("Change-check snapshots<br/>session scratchpad")]
  Do -->|"Agent, run_in_background"| Agents["Registry agents<br/>assist-plugin:name"]
  Do -->|"SendMessage: answers, retry"| Agents
  Agents -->|"final message, fsa block"| Do
  Agents -->|"Write, Edit within Writes"| Files[("Project files")]
  Do -.->|"Bash: gh, or bkt after the host pin; fetch,<br/>then post the confirmed draft"| PR[("PR host<br/>github.com or Bitbucket")]
  PR -.->|"Bash redirect, 200 KB cap,<br/>never in /do's context"| PRS[(".agent/pr-review/<br/>pr-N.diff, pr-N-review.body;<br/>removed after use")]
  PRS -.->|"Read by the reviewers"| Agents
  AskHook["pr-post-ask hook, Area B"] -.->|"ask before gh pr and bkt posts"| Do
  Hooks["Hooks, Area B<br/>fsa-write-bar, sa-mermaid-only,<br/>injection-filter, fsa-log"] -.->|"deny or warn"| Agents
  Agents -.->|"SubagentStop, handback"| Log[("fsa-log.jsonl")]
```

![/do orchestration topology](spec-orchestration-topology.png)

Source: [spec-orchestration-topology.mmd](spec-orchestration-topology.mmd).

## Cloud boundaries

Not applicable: `/do` and its agents run inside the user's local Claude Code session; no component is placed in a cloud or region.

## Failure modes

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| Agent ends without a valid terminal block | `/do` cannot read the step's state | Block parse in Read each result | One SendMessage retry, then the step fails and its dependents are skipped (FR-047, FR-052) |
| Agent writes outside its Writes or to a steering file during a chain step | Planted instructions could reach later sessions or build steps | Change check (git status and content hashes) | Attributable change fails the step with `policy-rejection`; otherwise an "unexpected change" row at DocSignOff; nothing is reverted (FR-033) |
| Subagent overwrites a snapshot file | A tampered baseline could hide a change | Re-hash of snapshot files against sha256 values kept in context | Treated as an unexpected change; every `Build: yes` step held (FR-032). When exactly one step ran since the last snapshot, that step also fails with `policy-rejection`; when several ran, no single step is blamed and DocSignOff shows an "unexpected change" row (spec-orchestration-chain-signoff.md, Requirement 4) |
| `/do` loses its context copy of `Documents approved` or the snapshot hashes (for example after compaction) | Sign-off state is unknown | `/do` cannot recall the value | Treat the value as `pending`, hold build steps, confirm again at DocSignOff (FR-040) |
| Plan file edited by hand after sign-off | A forged approval could release build steps | Compare the file's value with the value `/do` last wrote | Treat as `pending`, hold, tell the user, do not repair the file (FR-040) |
| Approved document changed after sign-off | Build would run on unapproved text | Recompute each approved document's hash before every build send | Write `Documents approved: pending`, hold, name the document, return to DocSignOff (FR-040) |
| Conflict check fails or returns an unknown verdict | Clarify would miss conflicts | Block state and verdict check | Error(plan-invalid); the user starts a new request (FR-023) |
| Reviewer never approves | Gate would loop | Iteration counter | At the cap the orchestrator offers the four choices of FR-359: fix then one final review, up to 2 more rounds, waive, or abort |
| Hook fails or is disabled (Area B) | A write bar does not deny | Hook health warning (FR-089, FR-091) | The write-tool checks fail open. The Bash route of `fsa-write-bar` fails closed for a subagent command that names a protected path. A disabled hook blocks nothing. The `/do` change check and approved-document hashes remain as orchestrator-side checks |
| Under 2G free disk at Preflight | Agents could fail mid-write | `df -h .` | Ask the user; delete nothing; `Cancelled` if the user stops (FR-018) |
| Project is not a git repository | No change check | Preflight | Record `skipped: change-check not-run (no git)` and show it at PlanApproval and Display (FR-034) |
| PR review asked for on a host that is neither `github.com` nor a Bitbucket remote by FR-203 | `/do` cannot fetch or post the PR | Classification of the `origin` URL when the step starts | The step fails with `precondition-failed` and a message that names both options (run `/pr-review` directly where it supports the host, or set up a `bkt` context for a Data Center host); no fetch runs and no reviewer is dispatched (spec-orchestration-dispatch.md, Requirement 14) |
| Bitbucket host pin fails | `/do` could post to the wrong host or account | A set `BKT_TOKEN`, `BKT_HOST`, or `BKT_CONFIG_DIR`; no or several matching `bkt` contexts; a Cloud PR link that names another repository | The step fails with `precondition-failed` (or `policy-rejection` for a link mismatch) before any `bkt pr` or `bkt api` call reads the PR (FR-203; spec-orchestration-dispatch.md, Requirement 14) |
| PR fetch fails before a PR review step | No PR text for the reviewer | `gh` or `bkt` is absent (`tool-missing`) or exits with an error, a partial diff included (`tool-failed`) | The step fails, no reviewer is dispatched, nothing is posted, nothing is retried (spec-orchestration-dispatch.md, Requirement 14) |
| PR post fails after the user confirmed | The review is not on the PR | `gh pr review` or a `bkt` post exits with an error | The step fails with `tool-failed`; `/do` shows the draft and the error, states which command stands, and retries nothing (FR-195), except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-orchestration-dispatch.md, Requirement 14) |
| The user rejects the ask-hook prompt for a post (FR-206) | The review, or its second part, is not on the PR | A Bash result that reports the call was not allowed, with no command exit status | The post is recorded as declined, no later post command runs, nothing is retried, the step settles `completed`, and the PR files are removed (`decisions/20261022-02-bitbucket-request-changes-order-hook-rejection-and-stricter.md`, `decisions/20261022-03-each-bitbucket-post-is-its-own-command-a-rejected-prompt.md`) |
| Scratch or body file changed before `/do` uses it | A tampered diff could mislead the review, or a tampered body could post text the user did not see | sha256 kept by `/do` when it writes each file, re-checked when the reviewer's block arrives and right before posting; a hash `/do` cannot recall counts as a mismatch (`decisions/20261017-03-do-pr-flow-hardening-after-the-security-gate.md`) | The step fails with `policy-rejection`; nothing is posted (spec-orchestration-dispatch.md, Requirement 14) |
| PR review folder is a symlink, or a target file is a planted symlink | A redirect or the body write could land outside the repository | `test ! -L` on `<root>/.agent` and `<root>/.agent/pr-review` before `mkdir -p`, before each write; `rm -f` of each target file at the head of each write chain | A symlinked folder fails the step with `policy-rejection` and nothing is written; a planted link at a target file is removed, not followed (`decisions/20261017-03-do-pr-flow-hardening-after-the-security-gate.md`) |
| `<root>/.agent`, `<root>/.agent/main-plan`, the plan file, or `<root>/.agent/change-check` is a symlink (FR-207) | A plan-file or snapshot write could land outside the repository, or a forged plan file could be written through the link | The plan-file guard before every plan-file Write or Edit; the snapshot guard before a snapshot write when the session has no scratchpad | Outcome `unsafe-path`, ahead of every other outcome of the state: the run ends in `Error(policy-rejection)`, nothing is written, no Status is written, and the reply names the path (Requirement: /do guards every .agent write against a symlink) |
| The run folder or a path part above it is a symlink | A context entry, test report, or log could land outside the repository, or a removal could reach another folder | The run folder guard before each write and removal by `/do`; the same test in both scripts (spec-run-context.md, Requirement 2) | Nothing is written or removed; on a blocked entry or input file write, the steps named in spec-run-context.md, Requirement 6, fail with `policy-rejection`; a blocked report script run fails its step with `policy-rejection` (spec-test-report.md, Error handling); a symlink found by `pull` gives `bad-store`, which fails no step: `/do` dispatches nothing, tells the user, and waits (spec-run-context.md, Requirement 8); a blocked removal is reported to the user (Requirement: /do guards every .agent write against a symlink) |
| Draft exposes local data | The public review could show local file contents, environment values, secrets, or quoted instruction-like PR text | The public-draft rule of the reviewer and drafting prompts; the user reads the draft before any post | The draft holds only findings on the diff; nothing is posted without the user's typed token (`decisions/20261017-03-do-pr-flow-hardening-after-the-security-gate.md`) |
| PR text or draft addressed to `/do` | A planted request could make `/do` run a command or post on another PR | Not detected; prevented by design | The PR text goes into the scratch file by redirect and never enters `/do`'s context; `/do` treats the draft as data, takes the PR number from the user's request and the flag from the merged verdict, and runs no other command because of the draft (FR-195) |
| The user does not confirm a PR review draft | A review the user did not accept could be posted | The confirmation answer after `/do` shows the draft | Nothing is posted; the step's Done field records that the draft was not submitted, and the PR files are removed (FR-195, FR-208) |

## Non-functional requirements addressed

| NFR | Target | How this architecture achieves it |
|---|---|---|
| NFR-010 | 100% of loops name a counter, maximum, and exhausted target, except user-exited loops | The loops table of `skills/do/SKILL.md` and every agent `## States` table (Requirement: Every loop is bounded; spec-orchestration-terminal-block.md) |
| NFR-012 | 100% of document paths in chain, build, gate, and fix prompts inside the `untrusted-file` wrapper | `/do` builds every such prompt with the Send wrapper and escapes `<` (spec-orchestration-dispatch.md) |
| NFR-014 | 20 paths per type, 10 full reads, 2000 lines, last 200 lines of `DECISIONS.md`, 4 questions per call, 200 KB of fetched PR text | `/do`'s own caps: Requirement: Read and question caps; intake-reviewer's read cap: spec-orchestration-agents.md; the PR fetch cap: spec-orchestration-dispatch.md, Requirement 14 |
| NFR-011 | `✓ LLM Security Clear` before merge of plugin-surface changes | The LLM Security merge rule of `rules/assist-plugin-rule.md` (spec-orchestration-review-gates.md, Requirement 12); `/do` runs the named OWASP for LLM Gate on every step that changes the LLM surface (FR-199; spec-orchestration-review-gates.md, Requirement 13) |
| NFR-024 | At least 70% coverage of new and changed code | Testing Gate (spec-orchestration-review-gates.md) |
| NFR-003 | Agent `description` at most 400 characters | spec-orchestration-agents.md |
| NFR-015 | No hardcoded token, key, or internal hostname in agent files | spec-orchestration-agents.md |
| NFR-020 | 20 agents in every count document | spec-orchestration-agents.md |

## Design decisions

| Decision | Options considered | Chosen | Rationale |
|---|---|---|---|
| D1: approval exception | Approve every plan; skip approval for read-only plans | Skip only for exactly one step of effect `read` whose agent is ask or explore | Those two agents have no write tools; a researcher or inserted intake step still needs approval |
| D2: unmatched work | Fall back to `general-purpose`; let the main agent do it; ask the user | Ask at Clarify; Error(plan-invalid) at the limit | The main agent never delivers, and `general-purpose` takes a step only when its responsibilities match. `/do` performs two user-confirmed delivery actions itself: posting a PR review, with `gh` on a `github.com` remote or with `bkt` on a Bitbucket remote (FR-195), and uploading a review's SARIF file with `gh api` (FR-241) |
| D3: failed steps | Stop the plan; skip dependents only | Skip dependents, keep independent steps running; intake review exempt | Independent work stays useful; an intake failure comes before approval |
| D4: intake review | Trust user files; review read-only before planning writes | One read-only intake-reviewer step per user file before any write step | User files can carry planted text; the review cannot change anything |
| D5: decision records | Write at decision time; write at Approve | Keep in the plan until Approve, then write the record | A cancelled or edited plan writes no decision record |
| S1: empty project | Run the conflict check on nothing; skip it | Skip; record `skipped (no documents)` | The check would only restate that every document is missing |
| S2: Spec-first question | Fold into the approval options; separate question | A second question in the same call | The first question keeps its 4 options, including Change models |
| S3: cancel at sign-off | End `Cancelled`; end `Partial` | `Partial` | The chain ran and left documents on disk |
| Spec-first for build requests (`DECISIONS.md`, 2026-10-13) | Optional documents; mandatory chain with waiver | Mandatory chain, conflict check, Clarify up to 5 rounds, sign-off, Skip spec-first waiver recorded as a decision record | Recorded user decision |
| Task plan on `task-planner`; only `/do` writes plan files and decision records (`DECISIONS.md`, 2026-10-13) | developer runs task-plan; dedicated agent | Dedicated agent (tools in spec-orchestration-agents.md); fsa-write-bar limits it to `docs/task-plans/task-plan-*.md` | Recorded user decision |
| Protected paths cover every subagent; qualified dispatch (`DECISIONS.md`, 2026-10-13) | assist-plugin agents only; every subagent | Every subagent; registry agents dispatched as `assist-plugin:<name>` | Recorded user decision |
| Hidden-path bar narrowed (`DECISIONS.md`, 2026-10-13) | All agents but developer; pre-sign-off chain agents and developer-tester | requirements-gatherer, solutions-architect, task-planner, developer-tester | Recorded user decision: devops, worker, qa, general-purpose, and developer write CI and config dot paths |
| Requirements in `docs/requirements/`, task plans in `docs/task-plans/` (`DECISIONS.md`, 2026-10-16) | Keep the root locations of the 2026-10-14 entry; move to the two folders | The two folders; specs stay in `specs/`; an older project's root-level files stay in place. The entry's recorded-location and search-recorded-locations parts are replaced by the later entry "Legacy location records are notes, not search input" (row below) | Recorded user decision: FR-187, FR-188, FR-190, FR-191 (spec-orchestration-spec-first.md, Requirements 14 to 17), FR-189 (spec-orchestration-agents.md) |
| Legacy root documents and the requirements JSON (`DECISIONS.md`, 2026-10-16) | Move legacy files; keep them in place | task-planner writes only `docs/task-plans/task-plan-*.md`; root-level plans stay and are read, and a rework writes a new file in `docs/task-plans/`; `requirements-<slug>.json` goes to `docs/requirements/`; SpecGate also searches the old root patterns, and after plan approval `/do` appends a plain note (as the later entry below defines it) | Recorded user decision: FR-187, FR-188, FR-190 in Area A; FR-182, FR-184, FR-186 in Areas B and C |
| Legacy location records are notes, not search input (`DECISIONS.md`, 2026-10-16) | A `Location:` line form that SpecGate parses; a plain note for people | A plain note entry headed "Requirements kept at the repository root" or "Task plans kept at the repository root"; SpecGate finds root-level documents only through its fixed root patterns and never parses paths out of `DECISIONS.md`; the `Location:` line form is dropped | Recorded user decision: FR-188, FR-191 (spec-orchestration-spec-first.md, Requirements 15 and 16); FR-020 holds without exception |
| `docs/requirements/` and `docs/task-plans/` resolve against the session's git root (`DECISIONS.md`, 2026-10-16) | Resolve against the working directory; resolve against the git root | The git root of the session's working directory (a worktree uses its own root; outside a git repository, the working directory) for SpecGate, the skills' writes, and the task-planner write bar; a subdirectory session gets a write prompt because the skills' `./` grants are relative to the working directory | Recorded user decision: FR-187 (every SpecGate pattern), FR-188 (the `DECISIONS.md` at that root), FR-190 (chain Writes) in Area A; FR-182 to FR-186 in Areas B and C |
| Specs resolve against the session's git root (`decisions/20261016-09-specs-resolve-against-the-session-s-git-root.md`) | Keep the Spec step's `specs/` relative to the working directory; resolve it against the git root like `docs/requirements/` and `docs/task-plans/` | The git root: the Spec chain step writes and names `<root>/specs/...`, so specs, requirements, and task plans share one root in a subdirectory session | Recorded user decision: FR-190 (spec-orchestration-spec-first.md, Requirement 17); the SpecGate `specs/` search (FR-187) and the conflict-check path list (FR-189) resolve against `<root>` too |
| PR review under `/do` (`decisions/20261016-23-do-fetches-prs-by-redirect-and-posts-with-gh-or-bkt.md` and the later 2026-10-17 and 2026-10-22 entries) | The reviewer submits after a relayed confirmation; a separately approved step by an agent with Bash submits; the main conversation fetches and submits through `/pr-review`; `/do` fetches by redirect and posts with `gh` or `bkt` | `/do` fetches by redirect so the PR text never enters its context, and posts the confirmed draft itself with `gh` (`github.com`) or `bkt` (Bitbucket, after the host pin), calling no `/pr-review`; each `bkt` post is its own command, a post rejected at the ask-hook prompt is declined rather than failed, and no subagent posts | Recorded user decision (spec-orchestration-dispatch.md, Requirements 14 and 15) |
| OPEN-1 (closed): how `/do` dispatches the OWASP for LLM gate | Run it as a named gate on reviewer or code-reviewer; fold it into the Security gate; another path the user names | A named "OWASP for LLM Gate" on reviewer or code-reviewer, in addition to the artifact-type gate, on every step whose artifacts change the LLM surface (the anchors of the "LLM gate path anchor" row below), with artifact type `code` and the code gates' bound and choices at the cap | FR-199, FR-061, FR-054; spec-orchestration-review-gates.md, Requirement 13 |
| OPEN-2 (closed): Display and Cleanup order, and which state chooses the terminal | Display chooses and Cleanup reports separately; Cleanup chooses and its report joins the Display reply | Display presents the results and chooses nothing; Cleanup chooses the terminal and prints its own cleanup report after the Display reply | FR-062, FR-063, FR-064; spec-orchestration-dispatch.md, Requirements 11 to 13, and spec-orchestration-chain-signoff.md, Requirement 12 |
| OPEN-3 (closed): outcome of a snapshot-file mismatch or lost snapshot hashes | Fail the attributed step under the one-step rule; hold only the build steps | With exactly one chain step since the last snapshot, that step fails with `policy-rejection` and every `Build: yes` step is held; with several steps, every `Build: yes` step is held, no single step is blamed, and DocSignOff shows an "unexpected change" row | FR-032; spec-orchestration-chain-signoff.md, Requirement 4 |
| OPEN-4 (closed): `ask` row in `model-routing.md` | Add a row with a Can Override value; leave `ask` outside the table | An `ask` row with model Sonnet, effort medium, and Can Override `Yes` | FR-010; spec-orchestration-planning.md, Requirement 10 |
| OPEN-5 (closed): fallback wording in `agents/general-purpose.md` | Correct the agent body to match FR-007; keep it | The body matches FR-007 and states no fallback | FR-007; spec-orchestration-planning.md, Requirement 9 |
| OPEN-6 (closed): plan file on a first-pass Error | Write a plan file with Status `Error`; write no file | Write no plan file; set Status `Error` only on a plan file that Branch wrote in the same run (an edit pass), and leave a resumed plan's Status unchanged | FR-012; spec-orchestration-plan-approval.md, Requirement 1 |
| OPEN-7 (closed): registry agent versus discovered agent when both match | Registry first; best match wins | Registry first; a discovered agent takes only a step that no registry agent matches | FR-009; spec-orchestration-planning.md, Requirements 8 and 11 and RULE-005 |
| OPEN-8 (closed): form of a location record in `DECISIONS.md` | A `Location:` line that SpecGate parses; a plain note for people | A plain note; no `Location:` line form | `DECISIONS.md` 2026-10-16, "Legacy location records are notes, not search input", replaces the proposed line form; FR-NFR-assist-plugin records it as settled. spec-orchestration-spec-first.md Requirements 15 and 16 and the plan-approval entry-layout note follow it |
| OPEN-9 (closed): when `/do` reads `DECISIONS.md` headings to find an earlier root note | At Approve, when it appends; in SpecGate, which would need an exception to FR-020 for heading text | For the root note, only the headings, only at plan approval, just before the append, to skip a duplicate; Clarify's cited-line window (FR-024) is unchanged; SpecGate reads none of the files it lists; heading text is untrusted | `DECISIONS.md` 2026-10-16, "1.11.1 design points for root notes, change check, and grants"; FR-188 states it. FR-020 holds without exception. spec-orchestration-spec-first.md Requirement 15 and the plan-approval Requirement 9 note follow it |
| OPEN-10 (closed): which root the change-check snapshot and steering-file hashes use | The working directory for parts (b) and (c); the session's git root | The session's git root (a worktree uses its own root) | `DECISIONS.md` 2026-10-16, "1.11.1 design points for root notes, change check, and grants"; FR-192; all three snapshot parts run against `<root>`. spec-orchestration-chain-signoff.md Requirements 1, 1a, and 6 and the Scenario "Bash write to DECISIONS.md during a chain step" in this spec follow it |
| 1.11.1 design points for root notes, change check, and grants (`DECISIONS.md`, 2026-10-16) | Read `DECISIONS.md` headings in SpecGate or at approval; keep the change check on the working directory or move it to the git root; widen the requirements grant or keep it | Headings only, at approval; change check against the git root; `gather-requirements` grant stays scoped to `docs/requirements/`, so an in-place update of a legacy root-level requirements file asks the user first; with no usable working directory, fsa-write-bar lets task-planner write only a plain relative `docs/task-plans/task-plan-*.md` | Recorded user decision: FR-188 and FR-192 in Area A (spec-orchestration-spec-first.md Requirement 15; spec-orchestration-chain-signoff.md Requirement 1a); FR-183 and FR-186 in Areas C and B |
| LLM gate path anchor and instruction files (`decisions/20261016-20-llm-gate-path-anchor-metadata-source-powershell-aliases.md`, `decisions/20261016-21-auto-loaded-files-join-the-llm-gate-mmdc-reaches-subproject.md`) | Match `agents/`, `skills/`, `rules/`, and `hooks/` as a folder anywhere in a changed path; match them at fixed anchors | The fixed anchors: `agents/`, `skills/`, `rules/`, and `hooks/` at the repository root, under any `plugins/<name>/`, and under `.claude/`; any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth, because Claude Code loads them into the model's context; and `.claude/settings*.json`. An application folder such as `src/hooks/` does not trigger the gate | Recorded user decision: FR-054, FR-061, FR-199, NFR-011 (spec-orchestration-review-gates.md, Requirements 12 and 13) |

## Sub-feature breakdown

| Sub-feature | Spec file | Description |
|---|---|---|
| Ingest, decomposition, and routing | spec-orchestration-planning.md | Control words, resume and stop, step fields, non-build Clarify, dependencies, agent and model selection, discovery, active pentest commands |
| Plan file, approval, preflight, and decision records | spec-orchestration-plan-approval.md | Plan file format, intake review, approval exception and prompt, edit loop, Approve and Cancel, Preflight, decision records |
| Spec-first gate and document chain | spec-orchestration-spec-first.md | SpecGate, conflict check, build Clarify, never-quote rule, chain steps, reuse, build hold, waiver; document locations under the session's git root, root notes, and no path from `DECISIONS.md` (FR-187, FR-188, FR-190, FR-191); the Spec step's `<root>/specs/` Writes (FR-190) |
| Change check and document sign-off | spec-orchestration-chain-signoff.md (child of spec-orchestration-spec-first.md) | Snapshots, unexpected changes, artifact validation, DocSignOff, approved-document recheck; the snapshot-file outcome and the Dispatch-only compare-before-write rule (FR-032) |
| Dispatch, results, and completion | spec-orchestration-dispatch.md | Ready steps, prompt content, untrusted wrappers, block handling, relays, out-of-scope, failures, Display, Cleanup, terminal state; Cleanup's terminal choice and report (FR-062 to FR-064), the PR review flow on `github.com` and Bitbucket remotes (FR-195, FR-202, FR-203, FR-206), and the PR file removal (FR-207, FR-208) |
| Review gates and fix phase | spec-orchestration-review-gates.md | Gate choice and prompt, bounds, the four choices at the cap, fix routing, OWASP, Testing, Code Review, and Planning gates, and the LLM Security merge rule; the named OWASP for LLM Gate (FR-199) |
| Terminal-block contract | spec-orchestration-terminal-block.md | Ten-field block, agent `## States` tables, NeedsInput protocol |
| Agent catalog | spec-orchestration-agents.md | 20 agent files, models, tools, and per-agent behavior |
| Current state and records | spec-current-state.md | Current documents and code hold only what is true; merge rules, records, finished-plan moves |
| Decisions layout | spec-decisions-layout.md | Frozen legacy log, per-decision `decisions/` files, generated index |
| Requirements consistency check | spec-requirements-consistency-check.md | The requirements consistency check and the JSON renderer in the review-fix loop |
| Spec consistency check | spec-spec-consistency-check.md | The advisory consistency check for a spec or design document |
| Run context | spec-run-context.md | The run's context store, and the run folder that holds it and the test reports and logs |
| Test report | spec-test-report.md (child of spec-run-context.md) | The test report script, its report, and who may receive which part of it |

## Submodule scope

Not applicable: assist-plugin has no submodules. SpecGate globs `./*/specs/spec-*.md` only to find a project's submodule specs (spec-orchestration-spec-first.md).

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| `resume` on a missing plan, a Status other than `Paused` or `In Progress`, or no approval line | Name the failed check; change nothing | Error(plan-invalid); plan file unchanged |
| Dependency cycle | Name the steps in the cycle | Error(plan-invalid) |
| Step unmatched after the clarify limit | No fallback agent | Error(plan-invalid) |
| `build` point open after Clarify round 5 | List the open points; record no assumption | Error(plan-invalid) |
| Conflict check not `Done` with `clear` or `needs-clarification`, or block missing after one retry | Tell the user the `error_class` | Error(plan-invalid) |
| Agent `Error` block | Record `error_class` in the step's Done field | Step `failed`; dependents `skipped` |
| No valid block after one retry | Read as `no-terminal-block` | Step `failed` |
| Change check finds an attributable unexpected change, or artifact validation fails | Fail the step | `policy-rejection`; later chain and build steps `skipped` |
| Relay maximum reached (3 per phase or 10 total) | Ask no more | Step `failed` |
| Gate bound reached without approval | Offer the four choices of FR-359 | Fix then one final review, up to 2 more rounds, waive, or abort; no round beyond the passes the chosen option names |
| Error on a new plan versus a resumed plan | Set Status `Error` on a new plan whose file exists (an edit pass); leave a resumed plan's Status unchanged; a first-pass Error writes no plan file (FR-012) | User sees the error class and reason |
| The plan-file or snapshot symlink guard exits non-zero | Outcome `unsafe-path`, ahead of every other outcome of the state; write nothing more; in Dispatch, send nothing more and name the running steps | `Error(policy-rejection)` with no Status written, shown in the reply only (FR-207; Requirement: /do guards every .agent write against a symlink) |
| The run folder guard exits non-zero | Write or remove nothing there; tell the user | On a write, the steps named in spec-run-context.md, Requirement 6, `failed` with `policy-rejection`; on a removal, no Status changes; no run-level Error (FR-428; Requirement: /do guards every .agent write against a symlink) |
| PR fetch or post fails | Retry nothing, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-orchestration-dispatch.md, Requirement 14); show the draft, when there is one, and the error, and state which `bkt` command stands; after a fetch failure dispatch no reviewer | Step `failed` with `tool-missing` or `tool-failed` (spec-orchestration-dispatch.md, Requirement 14) |
| PR post declined at the ask-hook prompt | Run no later post command; retry nothing; remove the PR files | Step `completed` with the decline recorded (FR-206; spec-orchestration-dispatch.md, Requirement 14) |
| PR review on a host that is neither `github.com` nor a Bitbucket remote by FR-203 | Run no fetch; name both options (run `/pr-review` directly where it supports the host, or set up a `bkt` context for a Data Center host) | Step `failed` with `precondition-failed` (spec-orchestration-dispatch.md, Requirement 14) |
| Bitbucket host pin fails | Run no `bkt pr` or `bkt api` call | Step `failed` with `precondition-failed`, `policy-rejection` (Cloud link mismatch), or `tool-failed` (failed link check) (spec-orchestration-dispatch.md, Requirement 14) |

## Events

| Event name | Producer | Consumer(s) | Payload summary | Guarantee |
|---|---|---|---|---|
| Terminal block | Each dispatched agent's final message | `/do` Read each result; fsa-log hook (FR-115, Area B) | Ten fields: `fsa`, `state`, `trace`, `artifact`, `verdict`, `skipped`, `out_of_scope`, `error_class`, `questions`, `resume_at` | One per final message; `/do` retries once when missing |
| NeedsInput relay | An agent block with `state: NeedsInput` | `/do`, which asks the user and resumes the same agent | Numbered `questions`, `resume_at` | At most 3 per phase and 10 per step |
| Resume message | `/do` | The same agent ID | The user's answers, `resume_at`, the "Dispatch prompt text" | One per relay |
| SubagentStop, SubagentHandback | Claude Code runtime | fsa-log hook (FR-115 to FR-117, Area B) | Final message | Warn only; never blocks |
| PR draft confirmation | `/do`, after the draft is written; the step reads `waiting-user` until the answer | The user | The target repository and PR number, the merged verdict, the draft body and every inline comment exactly as written, what was cut or not read, and the choices with each post option's token and command | One confirmation per draft; nothing is posted before a hook records the token; the step becomes `completed` after its post commands ran, a post declined at the hook prompt, or a "do not post" answer (FR-195, FR-214) |
| PR review post | `/do`, through Bash | The PR host | `gh pr review '<N>' --repo 'github.com/<owner>/<repo>'` with `--approve`, `--request-changes`, or `--comment` and `--body-file`, or the `bkt` commands of the Bitbucket flow, each its own Bash command; then each inline comment (`pr-review-flow.md`, Post) | Only with a recorded confirmation and while the posted files match the hashes `/do` kept and, on GitHub, while the PR head has not moved (FR-304); each command may meet an ask-hook prompt; no retry on failure, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-orchestration-dispatch.md, Requirement 14); no `/pr-review` call (FR-195, FR-206, FR-214) |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-001, FR-064 | Requirement: Request flow from Ingest to one terminal state | Scenario run of `/do` on a non-build prompt; plan file Status inspection; plan Status write order after Display |
| FR-012, FR-207 | Requirement: Request flow from Ingest to one terminal state (first-pass Error, guard Error) | `.agent/main-plan/` listing after a first-pass Error; plan file Status line unchanged after a guard Error |
| FR-207, UR-055, NFR-021 | Requirement: /do guards every .agent write against a symlink | Fixtures with a symlinked `.agent`, `.agent/main-plan`, plan file, and `.agent/change-check` (with and without a scratchpad), and a planted snapshot target: run terminal, plan file bytes, and the link targets' bytes before and after (`tests/skills/contracts-do-followup.test.js`); `check-fsa-tables.js --check` exit 0 |
| FR-428, UR-013 | Requirement: /do guards every .agent write against a symlink (run folder row) | Fixture with a symlinked run folder: step status and class, run terminal, and the link target's bytes before and after; removal in spec-orchestration-dispatch.md, Requirement 13 |
| FR-195, FR-203, FR-206, FR-208, FR-214, FR-242, FR-304, FR-305, UR-031, UR-054 | Requirement: /do itself posts a confirmed PR review, and no subagent posts | Agent and Bash call log of a `/do review PR` run: a redirected fetch, one post per command after the recorded confirmation, no `/pr-review` call; spec-orchestration-dispatch.md, Requirements 14 and 15 |
| FR-241 | Components; Requirement: /do guards every .agent write against a symlink (SARIF row) | spec-orchestration-dispatch.md, Requirement 16 |
| NFR-014, FR-195 | Requirement: Read and question caps (PR fetch row) | Size of `.agent/pr-review/pr-<N>.diff` after a 350 KB PR; confirmation text |
| FR-062, FR-063 | Requirement: Request flow from Ingest to one terminal state | Display reply and Cleanup report order |
| FR-002 | Requirement: Request flow from Ingest to one terminal state (Refused resume) | `resume` on a `Complete` plan; file hash before and after |
| FR-013 | Requirement: Request flow from Ingest to one terminal state (Single read-only step) | Plan file `## User Decisions` inspection |
| FR-019, FR-028, FR-030, FR-037, FR-041 | Requirement: Build steps start only after document sign-off or waiver | Plan file `Documents approved` checked before each `Build: yes` dispatch (SC-002) |
| FR-047 | Requirement: One retry for a missing terminal block | Scenario with an agent reply lacking the block |
| FR-052 | Requirement: Failure isolation between steps | Plan with a failing step and an independent step |
| FR-003, FR-004 | Requirement: Stop and resume path | `stop` during a run, then `resume <plan>` |
| FR-009, FR-011 | Requirement: Dispatch by qualified agent name | Agent call inspection |
| FR-016, FR-042, UR-019, BR-012, FR-192 | Requirement: Plan and decision records flow only through /do | Decision record written after Approve; fsa-write-bar deny corpus (SC-011); change-check hash of the git root's `DECISIONS.md` in a subdirectory session |
| NFR-010, FR-199 | Requirement: Every loop is bounded | Review of the loops table of `skills/do/SKILL.md` and every `## States` table; gate iteration count on a `hooks/` change |
| FR-218, FR-359, FR-390 | Requirement: Every loop is bounded | The loops table names the four choices; spec-orchestration-review-gates.md, Requirements 4, 30, and 39 |
| FR-222, UR-064, NFR-036 | Requirement: Plan and decision records flow only through /do | The review outcome marks `Writer: orchestrator`; a producer write to the plan file is denied (`tests/skills/contracts-approval-writer.test.js`) |
| NFR-026, FR-216, UR-042, BR-003 | Requirement: /do SKILL.md hoists its invariants and moves three bodies to one-level references | `skills/do/SKILL.md` under 500 lines with its must-hold invariants in the first 5,000 tokens (estimate); bodies one level deep (spec-orchestration-dispatch.md, Requirement 18) |
| NFR-014, FR-020, FR-024, FR-025 | Requirement: Read and question caps | SpecGate list count; AskUserQuestion call inspection; Read offsets on cited lines |
| NFR-012, NFR-011, NFR-024, NFR-003, NFR-015, NFR-020 | Non-functional requirements addressed | Sub-spec traceability tables |
| BR-001, BR-002, BR-004, BR-005, BR-006, BR-007, BR-013 | Description, Components, Sub-feature breakdown | Design review against `docs/requirements/BRD-assist-plugin.md` |
| UR-001, UR-002, UR-003, UR-004, UR-005, UR-006, UR-008, UR-009, UR-012, UR-014, UR-022 | Data flow requirements and sub-specs | Sub-spec traceability tables |

## Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| none | | | No entry applies to the loops table; the review gates' rows are in spec-orchestration-review-gates.md | Not applicable |
