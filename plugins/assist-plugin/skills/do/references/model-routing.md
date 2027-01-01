# Model Routing

Decision table for assigning Claude models to agents in the `do` orchestrator.

**Contents**

- [Model Tier Assignment](#model-tier-assignment)
- [Cost vs. Quality Trade-Off](#cost-vs-quality-trade-off)
  - [Low Cost (Haiku)](#low-cost-haiku)
  - [Medium Cost (Sonnet): Core Development](#medium-cost-sonnet-core-development)
  - [High Cost (Opus): Decisions & Architecture](#high-cost-opus-decisions--architecture)
- [Effort Level Assignment](#effort-level-assignment)
- [Override Decision Matrix](#override-decision-matrix)
  - [✓ YES, Can Downgrade to Sonnet](#-yes-can-downgrade-to-sonnet)
  - [↑ YES, Can Upgrade to Opus](#-yes-can-upgrade-to-opus)
  - [✗ NO, Keep Default (Non-Negotiable)](#-no-keep-default-non-negotiable)
  - [Fix Phase (Non-Negotiable)](#fix-phase-non-negotiable)
  - [Guidance](#guidance)
  - [Planner Cost Savings (Sonnet default)](#planner-cost-savings-sonnet-default)
  - [Cost Savings vs. Token Context](#cost-savings-vs-token-context)

## Model Tier Assignment

| Agent | Default Model | Can Override | Conditions |
|-------|---------------|--------------|-----------|
| **orchestrator** (`do` skill) | Opus | No | Always use Opus for orchestration |
| **ask** | Sonnet | Yes | Read-only question answering and repo research; can upgrade to Opus for hard research questions |
| **developer** | Sonnet | Yes | Can downgrade to Haiku for trivial changes |
| **developer-tester** | Sonnet | Yes | Creates black-box tests from acceptance criteria only |
| **reviewer** | Opus | No | Always Opus (security/quality gate) |
| **planner** | Sonnet | Yes | Can upgrade to Opus for high-stakes or highly ambiguous architecture |
| **qa** | Sonnet | Yes | Can upgrade to Opus for critical test planning |
| **solutions-architect** | Opus | Yes | Can downgrade to Sonnet for simple specs |
| **requirements-gatherer** | Sonnet | No | Sonnet sufficient for most requirements |
| **intake-reviewer** | Sonnet | No | Read-only `review` of a user file and read-only `conflict-check` of a build request against existing documents; Sonnet suffices and no override is needed |
| **task-planner** | Sonnet | Yes | Turns an approved spec into a task-plan file; can upgrade to Opus for a large multi-module spec |
| **devops** | Sonnet | Yes | Can upgrade to Opus for complex infrastructure |
| **researcher** | Opus | No | Opus + web search for comprehensive research |
| **code-reviewer** | Opus | No | Always use Opus for critical sign-off |
| **review-defect-depth**, **review-test-integrity**, **review-architecture-safety**, **document-reviewer** | Opus | No | Read-only lane and document reviewers; Opus at high effort, no override |
| **explore** | Haiku | No | Always Haiku (pure search, no reasoning) |
| **commit** (skill, not an agent) | Haiku | No | Always Haiku (`model: haiku` in `skills/commit/SKILL.md`; mechanical formatting) |
| **general-purpose** | Sonnet | Yes | Can upgrade based on task complexity |
| **worker** | Sonnet | Yes | Can upgrade for complex cross-cutting work |

---

## Cost vs. Quality Trade-Off

### Low Cost (Haiku)
- Minimal reasoning needed
- **Agents:** explore
- **Skills:** commit
- **Use case:** Code search, finding locations, mechanical commit formatting

### Medium Cost (Sonnet): Core Development
- Implementation, testing, requirements, DevOps, planning
- Good reasoning + cost efficiency balance
- **Agents:** ask, developer, developer-tester, qa, requirements-gatherer, intake-reviewer, task-planner, devops, general-purpose, worker, planner
- **Strategy:** Iterate + refine if first pass incomplete

### High Cost (Opus): Decisions & Architecture
- Design, quality gates, research, approval
- Critical decisions that determine project direction
- **Agents:** orchestrator, reviewer, code-reviewer, review-defect-depth, review-test-integrity, review-architecture-safety, document-reviewer, solutions-architect, researcher
- **Strategy:** Premium quality for foundational decisions
- **Note:** planner defaults to Sonnet; see Planner Cost Savings below

---

## Effort Level Assignment

| Agent | Effort | Reason |
|-------|--------|--------|
| orchestrator (`do`) | xhigh | Plan creation, routing, synthesis |
| ask | medium | Question answering, repo search, documentation lookup |
| developer | medium | Implementation, testing, debugging |
| developer-tester | medium | Test design (black-box), acceptance criteria coverage |
| reviewer | xhigh | Security + code quality (critical) |
| planner | high | Architecture, roadmap, risk analysis (Sonnet tier + iteration) |
| commit (skill) | low | Message formatting, staging (no reasoning) |
| qa | medium | Test design, coverage, validation |
| solutions-architect | high | API/schema design, complex specs (Opus tier) |
| requirements-gatherer | medium | Requirements elicitation |
| intake-reviewer | medium | Read-only `review` of a user file against the gather-requirements checklist, and read-only `conflict-check` of a build request against existing documents |
| task-planner | medium | Spec-to-task-plan conversion with traceable, ordered steps |
| devops | medium | Infrastructure, deployment, monitoring |
| researcher | medium | Research, documentation, best practices (Opus tier) |
| code-reviewer | high | Formal review, sign-off authority |
| review-defect-depth, review-test-integrity, review-architecture-safety, document-reviewer | high | Lane and document review against one checklist each (Opus tier) |
| explore | low | Pure search, no complex reasoning |
| general-purpose | medium | Ad-hoc, experimentation |
| worker | medium | Multi-discipline, end-to-end delivery |

---

## Override Decision Matrix

When should you override the default model?

### ✓ YES, Can Downgrade to Sonnet
- **solutions-architect:** Simple, well-defined specifications
- **developer:** Complex architectural decisions benefit from Opus, but Sonnet + iteration works
- **qa:** Non-critical testing strategy
- **devops:** Standard infrastructure setup
- **general-purpose:** Simple problems, Sonnet sufficient

### ↑ YES, Can Upgrade to Opus
- **planner:** High-stakes or highly ambiguous architecture where a wrong first pass is costly
- **qa:** Critical test planning
- **devops:** Complex infrastructure
- **solutions-architect:** Default is already Opus; stays there for complex specs
- **task-planner:** Large multi-module specs

### ✗ NO, Keep Default (Non-Negotiable)
- **orchestrator:** Always Opus (non-negotiable)
- **reviewer:** Always Opus (non-negotiable)
- **code-reviewer:** Always Opus (non-negotiable)
- **review-defect-depth, review-test-integrity, review-architecture-safety, document-reviewer:** Always Opus (non-negotiable)
- **explore:** Always Haiku (non-negotiable)
- **commit** (skill): Always Haiku (non-negotiable; mechanical formatting only)
- **researcher:** Always Opus (comprehensive research quality)
- **requirements-gatherer:** Sonnet by default (straightforward elicitation)
- **intake-reviewer:** Always Sonnet (read-only `review` and `conflict-check`; no override needed)

### Fix Phase (Non-Negotiable)
- **All fixing agents (including developer-tester):** Always Sonnet (non-negotiable)
- **Rationale:** Sonnet provides sufficient precision for applying specific identified fixes while saving cost
- **Scope constraint:** Fix phase only modifies code/docs related to reviewer's identified findings
- **See:** `fix-phase-rules.md` (same folder) for complete constraints and procedure

### Guidance
- Cost optimization: Sonnet + iterate beats one Opus pass for 80% of tasks
- Risk-critical work: Pay for Opus (security, architecture, approval)
- Time-sensitive: Use Opus for faster first-pass accuracy
- Exploratory: Start Sonnet, upgrade if needed

---

### Planner Cost Savings (Sonnet default)

The planner defaults to Sonnet.

**Why:**
- Architecture planning is iterative by nature: plans get reviewed and revised before execution starts, regardless of model.
- The review/fix loop is where plan quality is corrected, so the first pass can start on Sonnet.
- Opus pricing is roughly 2x Sonnet's per token (list price, $4 vs. $2 per MTok input). Planning documents are typically large (10K-30K tokens of repo context), so a single Sonnet pass costs $0.02 to $0.06 less than a single Opus pass (10K tokens: $0.02 vs. $0.04; 30K tokens: $0.06 vs. $0.12).
- Opus remains available as an override for genuinely high-stakes or ambiguous architecture (see Override Decision Matrix).

**Example:** A 20K-token planning pass costs approximately $0.04 on Sonnet vs. $0.08 on Opus (input tokens at list price).
One Sonnet pass plus one Sonnet review/fix iteration costs about $0.08, roughly one Opus pass, so the saving is the gap between a single Sonnet pass and a single Opus pass.
Each further iteration adds about $0.04.
These figures are list-price estimates, not a measured run.

### Cost Savings vs. Token Context

The 3-tier routing strategy (Haiku/Sonnet/Opus) optimizes **cost and latency**, not token footprint:

- **Token context is identical**: Haiku reads the same instruction context as Opus. Routing only changes which model processes it.
- **Cost difference is significant** (list-price estimates): 
  - Haiku: $0.10 per 1M input tokens
  - Opus: $4 per 1M input tokens
  - For a 10K-token task: Haiku = $0.001, Opus = $0.04
- **Latency also improves**: Smaller models typically return responses faster than Opus.

**Example:** Routing the `explore` agent (pure search, no reasoning) to Haiku saves about $0.04 per call on the 10K-token basis above (list-price estimate) vs. routing to Opus, while reading identical documentation/agent context.

For per-scenario token measurements and optimization strategy, see [../../../docs/TOKEN_OPTIMIZATION.md](../../../docs/TOKEN_OPTIMIZATION.md).
