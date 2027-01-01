# Model routing review: can assist-plugin lower model tiers and effort?

Date: 2026-12-14. Scope: decision support only. This document applies no change; it recommends per-agent and per-skill options for the user to decide.

## Bottom line

Yes, there is room to lower settings, but the cost case is smaller than the plugin's own notes claim, and most of the safe gain comes from lowering effort rather than dropping a model tier. On the current generation an Opus-to-Sonnet downgrade saves about 2x on tokens, not the "roughly 5x" the routing file still states (`model-routing.md:144`), because Opus 5.5 input is $4/MTok and Sonnet 5.5 is $2/MTok ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), accessed 2026-12-14). The large savings live in the Haiku tier (about 20x cheaper than Sonnet) and in effort reduction, which Anthropic measures as about 40% cheaper than running everything at `high` when you re-run only the failures at higher effort, at the same pass rate ([optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence), accessed 2026-12-14). The headline estimate: adopting the conservative column below (mostly effort reductions on the Sonnet development agents, keeping the three premium gates and the orchestrator as they are) plausibly trims a typical multi-gate `/do` build run by a mid-teens percentage of model spend. That figure is an estimate; its basis is the effort and tier price ratios cited here applied to the current routing, not a measured run on this plugin. Anthropic's standing guidance is to measure on your own evals (the `do`, `code`, and `debug` suites under FR-218) before changing anything, comparing cost per completed task rather than cost per token.

## Current models and pricing

The plugin's agent frontmatter uses the generic aliases `opus`, `sonnet`, and `haiku`, which Claude Code resolves to the current generation. That generation is the Claude 5.5 family (Opus 5.5, Sonnet 5.5, Haiku 5.5), with Fable 5.2 as a separate frontier tier above Opus. All prices below are standard first-party API list prices per million tokens (MTok), from the Anthropic pricing page, accessed 2026-12-14.

| Model | Input $/MTok | Output $/MTok | Default effort | Capability summary |
|---|---|---|---|---|
| Claude Fable 5.2 | 8 | 40 | high | Frontier tier. Anthropic's "most capable generally available model for technical fields"; for demanding reasoning and long-horizon multi-day agentic work. Not a cheap or fast tier; Anthropic recommends Opus 5.5 for ordinary coding and knowledge work. Safeguards route some cyber and biology work to a less capable model. |
| Claude Opus 5.5 | 4 | 20 | medium | Top everyday tier and Anthropic's recommended starting point for most agent workloads. Leads Anthropic's coding benchmarks. |
| Claude Sonnet 5.5 | 2 | 10 | high | "Best combination of speed and intelligence." Strong agentic coding at a cheaper middle price. |
| Claude Haiku 5.5 (prompt up to 100K tokens) | 0.10 | 0.50 | medium | High-volume, latency-sensitive work with checkable outputs (classification, extraction, routing, search). On GPQA Diamond it scored 85% against 91% for Opus 5.5 and Sonnet 5.5. |
| Claude Haiku 5.5 (prompt over 100K tokens) | 0.50 | 2.50 | medium | Same model, long-context price band. |

Sources: [model pricing table](https://platform.claude.com/docs/en/about-claude/pricing), [Fable 5.2 page](https://www.anthropic.com/claude/fable), [effort defaults](https://platform.claude.com/docs/en/build-with-claude/effort), [tier guidance and GPQA figure](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence). All accessed 2026-12-14.

Prior-generation prices, since the current numbers imply a change and the routing file still cites the old ratios:

| Model | Input $/MTok | Output $/MTok | Note |
|---|---|---|---|
| Claude Opus 5 | 5 | 25 | Opus 5.5 is a 20% cut from Opus 5. |
| Claude Sonnet 5 | 2 | 10 | Unchanged into Sonnet 5.5. |
| Claude Haiku 4.5 | 1 | 5 | Haiku 5.5 is a 10x cut for prompts up to 100K tokens. |
| Claude Fable 5.1 | 10 | 50 | Fable 5.2 is a 20% cut from Fable 5.1. |

Source: [model pricing table](https://platform.claude.com/docs/en/about-claude/pricing), accessed 2026-12-14.

The Opus-to-Sonnet ratio now matters most for this decision. Opus 5.5 input is 2x Sonnet 5.5 ($4 vs $2) and output is 2x ($20 vs $10). The routing file's claim that "Opus pricing is roughly 5x Sonnet's for input tokens" (`model-routing.md:144`) and its figures "Haiku: ~$0.08 per 1M input tokens" and "Opus: ~$15 per 1M input tokens" (`model-routing.md:157`) describe an earlier generation and overstate today's savings from a tier downgrade. Fable 5.2 sits above Opus at 2x Opus input and output; nothing in this plugin would move up to it, so it only enters the discussion as a tier the plugin does not need (see the Fable subsection).

### Effort levels and Anthropic's guidance

The effort parameter trades response thoroughness for token efficiency. Levels, cheapest to most capable: `low`, `medium`, `high`, `xhigh`, `max` ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), accessed 2026-12-14). The plugin uses `low`, `medium`, `high`, and `xhigh`; it never uses `max`. Default effort is `high` on every model except Opus 5.5 and Haiku 5.5, which default to `medium`. Setting a model's default level is identical to omitting the parameter.

Anthropic's relevant guidance, all accessed 2026-12-14:

- Start with Opus 5.5 at its default (`medium`) for most agent workloads; try a lower effort level, then Sonnet 5.5, then Haiku 5.5, and compare cost per completed task ([pricing, cost optimization](https://platform.claude.com/docs/en/about-claude/pricing); [optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)).
- Sweep effort on your own workload before adding or switching models; the effort curve is the baseline any alternative must beat. Lower effort and cheaper models make sense when outputs are checkable, then re-run failures at higher effort, measured at about 40% less than running everything at `high` for the same pass rate ([optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)).
- For Sonnet 5.5 agentic coding, start at `medium` for well-specified tasks and move to `high` for harder or longer ones; use `xhigh` or `max` only where evals show a gain ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)).
- For Haiku 5.5, start at `medium` for most work including agentic coding; use `low` for simple, high-volume, latency-sensitive requests, with the caveat that in long agent prompts the model is more likely to skip a search, stop early, or skip a check at `low` ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)).

On the crux question (does a newer smaller model match or beat a prior larger one), the official page makes no such blanket claim. It reports a same-generation cross-tier result: Opus 5.5 at `low` effort matched Sonnet 5.5 at its default `high` on SWE-bench Pro within run-to-run noise, for about 7% more per solved task. It also reports each newer model solved at least as many coding tasks as the one before it, most at lower cost per solved task, and a same-tier generational jump for Haiku (Managed Agents task attempts passed rose from 62% on Haiku 4.5 to 93% on Haiku 5.5) ([optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence), accessed 2026-12-14). The Haiku generational jump is the strongest evidence that Haiku-tier roles can take on more than the routing file assumes, since the file describes Haiku as "no reasoning" (`model-routing.md:50`, `:89`).

## Per-agent recommendations

Current values verified against each `agents/*.md` frontmatter and against `model-routing.md` on 2026-12-14. The conservative column keeps the two security/approval gates (reviewer, code-reviewer) and the orchestrator at their premium tier and effort; the aggressive column challenges even those and states the evidence that would justify the change. "Both tables" below means the Model Tier Assignment table (`model-routing.md:25-44`) and the Effort Level Assignment table (`model-routing.md:72-91`).

| Agent | Current (model, effort) | Conservative proposal | Aggressive proposal | Pros of lowering | Cons / risk | Exact change needed |
|---|---|---|---|---|---|---|
| orchestrator (`do` skill) | Opus, xhigh | Keep Opus, xhigh | Opus, high | xhigh is above Opus 5.5's default; orchestration prompts are already cached, so a step down mostly cuts thinking tokens | Routing or synthesis error cascades across every gate; hardest to detect | `skills/do/SKILL.md` frontmatter `effort` + both tables + migration section |
| ask | Sonnet, medium | Keep Sonnet, medium | Haiku, medium | Read-only Q&A and repo retrieval suit Haiku; ~20x cheaper | Hard research and synthesis degrade on Haiku; routing already allows an Opus upgrade for hard questions | `agents/ask.md` + both tables |
| code-reviewer | Opus, high | Keep Opus, high | Opus, medium | medium is Opus 5.5's default; sign-off reads a bounded diff | A missed defect passes final sign-off to merge | `agents/code-reviewer.md` + Effort table; override matrix (currently No) |
| developer | Sonnet, high | Sonnet, medium | Sonnet, medium (Haiku for trivial, already an allowed override) | Anthropic starts well-specified agentic coding at Sonnet `medium`; fixes are narrow | Harder implementation and debugging benefit from `high` | `agents/developer.md` `effort` + Effort table |
| developer-tester | Sonnet, high | Sonnet, medium | Sonnet, medium | Tests from explicit acceptance criteria are well-specified | Black-box coverage completeness can slip at lower effort | `agents/developer-tester.md` `effort` + Effort table |
| devops | Sonnet, high | Sonnet, medium | Sonnet, medium | Standard infra setup is well-specified; upgrade path to Opus stays | Complex infra reasoning wants `high` | `agents/devops.md` `effort` + Effort table |
| explore | Haiku, low | Keep Haiku, low | Keep Haiku, low (consider raising to medium) | Already the floor; nothing to lower | At `low` in long prompts Haiku may skip a search or stop early, so the risk is quality, not cost; raising to medium costs more | No lowering change; a quality-driven raise would touch `agents/explore.md` + Effort table |
| general-purpose | Sonnet, medium | Keep Sonnet, medium | Haiku, medium | Ad-hoc, often checkable work suits Haiku | Loses headroom for the occasional hard ad-hoc task; override to upgrade exists | `agents/general-purpose.md` + both tables |
| intake-reviewer | Sonnet, medium | Keep Sonnet, medium | Haiku, medium | Read-only review and conflict-check against a checklist are structured and checkable | Subtle conflict detection may degrade on Haiku | `agents/intake-reviewer.md` + both tables; override matrix (currently No) |
| planner | Sonnet, xhigh | Sonnet, high | Sonnet, high | Plans are reviewed and revised regardless of model; Anthropic reserves `xhigh` for measured gains; Opus upgrade stays for high-stakes work | A weak first-pass architecture costs a review loop | `agents/planner.md` `effort` + Effort table |
| qa | Sonnet, high | Sonnet, medium | Sonnet, medium | Test planning from criteria is well-specified; Opus upgrade stays for critical planning | Pentest and integration planning can need `high` | `agents/qa.md` `effort` + Effort table |
| requirements-gatherer | Sonnet, medium | Keep Sonnet, medium | Haiku, medium | Elicitation and drafting against IEEE 29148 and RFC 2119 templates are structured | Requirements phrasing and completeness need judgment; weak input here propagates downstream | `agents/requirements-gatherer.md` + both tables; override matrix (currently No) |
| researcher | Opus, high | Opus, medium | Sonnet, high | Web research is retrieval-heavy; Sonnet 5.5 is strong and ~2x cheaper than Opus | Deep multi-source synthesis is where Opus earns its price | `agents/researcher.md` + both tables; override matrix (currently No) |
| reviewer | Opus, xhigh | Keep Opus, xhigh | Opus, high | xhigh is above Opus 5.5's default; security review of a bounded diff may not need the top level | A missed OWASP or security defect is the worst failure mode; this is the primary quality gate | `agents/reviewer.md` `effort` + Effort table |
| solutions-architect | Opus, xhigh | Opus, high (Sonnet for simple specs, already an allowed override) | Sonnet, high | Simple, well-defined specs already allow a Sonnet downgrade; xhigh is above default | Complex API and schema design is a founding decision; errors are expensive | `agents/solutions-architect.md` + both tables |
| task-planner | Sonnet, high | Sonnet, medium | Sonnet, medium | Converting an approved spec to ordered steps is well-specified; Opus upgrade stays for large multi-module specs | Large plans with tricky dependency ordering benefit from `high` | `agents/task-planner.md` `effort` + Effort table |
| worker | Sonnet, high | Sonnet, medium | Sonnet, medium | Small features are often well-specified | Cross-cutting work can need `high`; upgrade path exists | `agents/worker.md` `effort` + Effort table |
| orchestrator/commit/branch routing tiers | see below | | | | | |
| commit (routing tier) | Haiku, low (model pinned `haiku`) | Keep Haiku, low | Keep Haiku, low | Already the floor; mechanical formatting | None to lower; raising would waste money | No change; pin lives in `skills/commit/SKILL.md` + both tables |
| branch (routing tier) | effort low; model inherited | Keep low | Keep low | Already the floor | None to lower | No change; effort in `skills/branch/SKILL.md`; see discrepancy note |

Discrepancy to fix in this review's own understanding, not in the files: the task brief lists `branch` as an `Opus`/`Haiku` routing tier "Haiku/low" in `model-routing.md`, but the file carries no `branch` row in either table. Only `orchestrator` and `commit` appear as non-agent rows; `branch` sets `effort: low` in `skills/branch/SKILL.md` and pins no model, so it inherits the session model. If the user wants `branch` governed by `model-routing.md`, adding the row is a separate editorial choice, not a lowering decision.

## Per-skill recommendations

Most skills set only `effort` and inherit their model from whichever agent or session runs them. Only `commit` pins a model (`model: haiku`). The `code` skill sets no effort (it is internal, preloaded by `developer`, and runs at the developer's effort). Changing a skill's `effort` affects the skill when a user invokes it directly; when an agent preloads the skill, the agent's effort governs the run. Current values verified against each `skills/*/SKILL.md` on 2026-12-14.

| Skill | Current effort (model if pinned) | Conservative proposal | Aggressive proposal | Pros | Cons / risk |
|---|---|---|---|---|---|
| do | xhigh | xhigh | high | Mirrors the orchestrator; most spend is cached context | Same cascade risk as the orchestrator |
| ask | medium | medium | low | Read-only Q&A is checkable | Hard questions degrade at low |
| debug | high | high | medium | Root-cause from a described symptom can start at medium | Deep multi-step debugging wants high |
| bump | medium | low | low | Mechanical version and changelog edits | Misreading a changelog section; low risk |
| pr-review | medium | medium | low | Reads a bounded diff | Missing a real PR issue; this feeds a review verdict |
| commit | low (`haiku`) | low | low | Mechanical; already the floor | None |
| branch | low | low | low | Mechanical; already the floor | None |
| map-project | medium | low | low | Structured discovery output | Missing a dependency edge |
| technical-writing | medium | medium | low | Doc generation from a known source | Prose quality and accuracy drop at low |
| review-md | medium | medium | low | Checklist-driven report review | Missing a consistency defect |
| gather-requirements | high | medium | medium | Template-driven elicitation | Weak requirements propagate downstream |
| spec-from-requirements | high | high | medium | Spec from approved requirements | A weak spec feeds the whole build chain |
| task-plan | medium | medium | low | Ordered steps from an approved spec | Dependency ordering errors |
| create-test | high | high | medium | Tests from explicit acceptance criteria | Coverage completeness slips at lower effort |
| health | low | low | low | Deterministic self-tests; already the floor | None |
| deslop | high | medium | medium | Pattern-based prose cleanup | Over- or under-editing prose tells |
| voice-script | medium | medium | low | TTS script from a chosen model's tag set | Tag and pacing quality drop at low |
| clarify | medium | medium | low | Explains unclear points with evidence | Weak clarification needs a re-ask |
| code (internal) | none (inherits) | inherit | inherit | Runs at the developer's effort | Governed by the developer decision above |
| pentest (internal) | high | high | high | Security testing; keep high | Missing a vulnerability class |
| integrated-test (internal) | high | high | medium | Integration and E2E patterns | Flaky or shallow integration coverage |
| run-test (internal) | high | medium | medium | Running suites and capturing coverage is mostly mechanical | Misreporting a coverage gate |

## The four non-negotiables

The plugin pins four settings as non-negotiable: orchestrator, reviewer, and code-reviewer at their premium tier/effort, and the fix phase always on Sonnet (`model-routing.md:113-127`, `fix-phase-rules.md:19-38`). Do 5.5-generation capability gains justify relaxing them?

- **Orchestrator (Opus, xhigh).** Relaxing effort to `high` is plausible, because xhigh sits above Opus 5.5's `medium` default and the orchestrator's largest token cost is cached context rather than fresh reasoning. Dropping the model tier is not advisable: the orchestrator plans routing, merges findings, and decides gate outcomes, so an error here is the one with no later gate to catch it. Concrete risk if wrong: a misrouted step or a mis-synthesized findings set sends a fix to the wrong agent or closes a gate that should stay open. Justify an effort drop only with a green `do` eval suite (FR-218) at `high`.

- **Reviewer (Opus, xhigh).** This is the primary security and quality gate. An effort drop to `high` is the most defensible relaxation, since `high` still "spends as many tokens as the task needs for excellent results" per Anthropic and the review target is a bounded diff. A tier drop to Sonnet is not advisable. Concrete risk if wrong: a missed OWASP or injection defect reaches code-reviewer sign-off and merge. Justify only with an eval showing the reviewer catches the same seeded defects at `high`.

- **Code-reviewer (Opus, high).** Already at Opus 5.5's default effort, so the only relaxation left is a tier drop to Sonnet, which removes the deliberate two-model check (Sonnet writes, Opus signs off). Not advisable without evidence. Concrete risk if wrong: final sign-off authority approves a defect the reviewer and developer both missed.

- **Fix phase (always Sonnet).** The rule already excludes Opus (cost) and Haiku (scope discipline) (`fix-phase-rules.md:34-38`). The one 5.5-era argument for relaxing is Haiku 5.5's large generational jump (62% to 93% on Managed Agents tasks), which weakens the "Haiku lacks scope discipline" premise for one-line fixes. It stays risky: the fix gate fails the whole submission on any unrelated edit, and a model with weaker scope discipline raises the rejected-iteration count against the cap of 10. Keep Sonnet unless an eval shows Haiku 5.5 holds scope on the plugin's own fix cases. An effort reduction here is already implicit, since fixes are narrow.

## Fable 5.2

Fable 5.2 does not fit anywhere in this plugin as a cost or routing move. It is Anthropic's frontier tier at $8/$40 per MTok, 2x the price of Opus 5.5, positioned for demanding reasoning and multi-day agentic work, and Anthropic explicitly recommends Opus 5.5 (not Fable) for ordinary coding and knowledge work ([Fable 5.2](https://www.anthropic.com/claude/fable), accessed 2026-12-14). The brief's candidate roles (explore, commit, branch, ask, requirements-gatherer) are all at or below the Sonnet tier; moving any of them to Fable would raise cost by 4x to 80x for work Anthropic says does not need even Opus. Evidence for: none of the plugin's roles are multi-day frontier engineering tasks. Evidence against using it: every candidate role is routine, checkable, or mechanical, which is the opposite of Fable's stated strength. Recommendation: do not route any agent or skill to Fable 5.2. The only conceivable future use is a one-off `researcher` or `solutions-architect` override for a genuinely frontier design problem, and even that should wait until an Opus 5.5 pass at `xhigh` is measured to fall short.

## Estimated savings

All figures here are estimates. Their basis is the list-price ratios cited above applied to the current routing, not a measured run on this plugin; treat them as direction, not a budget.

- **Effort reductions on the Sonnet development agents (the conservative column).** Lowering `developer`, `developer-tester`, `devops`, `qa`, `task-planner`, `worker` from `high` to `medium`, and `planner` from `xhigh` to `high`, cuts output and thinking tokens on the highest-frequency steps of a build. Anthropic's own measurement of the analogous pattern (lower effort, re-run failures higher) is about 40% less than all-`high` at the same pass rate ([optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence), accessed 2026-12-14). Applied only to these agents' output spend, the per-run effect is an estimated low-to-mid tens of percent reduction on those steps, which is a mid-teens percentage of total model spend on a typical multi-gate `/do` build, assuming the premium gates and orchestrator dominate the rest.
- **Aggressive tier drops to Haiku (ask, general-purpose, intake-reviewer, requirements-gatherer).** Each such role moved from Sonnet to Haiku 5.5 cuts that role's token cost by about 20x (input $2 to $0.10, output $10 to $0.50 for prompts up to 100K tokens). These are low-frequency roles in a build, so the absolute saving per build is small; the saving is larger for standalone `/ask` and `/gather-requirements` sessions.
- **Opus-to-Sonnet drops (researcher, solutions-architect for simple specs).** About 2x on the affected role's tokens, not the ~5x the routing file implies. Modest.
- **Per-month direction.** For a user running a handful of `/do` builds and many `/ask` and `/commit` calls per day, the dominant realizable saving is the effort reduction on the development agents plus the already-cheap Haiku routing on `explore` and `commit`. Dropping premium gates is where the risk, not the saving, concentrates, because they are already a minority of calls. Net direction: a modest monthly reduction, concentrated in effort, with diminishing returns from tier drops. Measure before committing.

## How to apply (if the user decides yes)

This is an instruction set for a later run.

1. For each agent you change, edit two or three places and keep them consistent (FR-010 requires each step's model and effort to come from `model-routing.md`, and an agent whose Can Override is `No` to keep its default):
   - the agent's `agents/<name>.md` frontmatter `model` and/or `effort`;
   - the Model Tier Assignment table (`model-routing.md:25-44`) if the model changes;
   - the Effort Level Assignment table (`model-routing.md:72-91`) if the effort changes.
2. For the orchestrator, also edit `skills/do/SKILL.md` frontmatter `effort`. For a skill effort change, edit that `skills/<name>/SKILL.md` frontmatter; `commit`'s pinned `model: haiku` lives there too.
3. Any change that moves an agent's default off its routing-file value, or relaxes a non-negotiable, needs the plugin's spec-first path: the migration section of `model-routing.md` (`:166-174`) stays proposal-only under FR-219 until a recorded user decision, so record a decision under `decisions/` (write-once, per the layout in CLAUDE.md) before editing frontmatter or tables. FR-219 also means the two proposed migration-section defaults (Opus 5.5 `medium`, Sonnet 5.5 `high`) must not change without that recorded decision; adopting them is itself a decision.
4. If relaxing a non-negotiable (reviewer, code-reviewer, orchestrator, or the fix-phase Sonnet rule), update the Override Decision Matrix (`model-routing.md:95-127`) and, for the fix phase, `fix-phase-rules.md:19-38`, so the documented rule matches the frontmatter. A mismatch between the matrix and frontmatter is an FR-010 defect.
5. Run `node plugins/assist-plugin/scripts/check-fsa-tables.js --check` as a safety check. Note: per CLAUDE.md this script validates the `## States` tables, the Write-scope tables, the write-guard lists, and the terminal-block examples, not the model and effort frontmatter or the `model-routing.md` tier and effort tables. Model and effort consistency is governed by FR-010 and verified by review, so a model-routing edit will not trip `check-fsa-tables.js`; keep the frontmatter and the two tables aligned by hand.
6. FR-010's status note shows the `ask` row and the `general-purpose` body were 1.12.0 changes; confirm any `ask` or `general-purpose` edit stays consistent with that requirement's source lines.
7. Before adopting, run the `do`, `code`, and `debug` eval suites (FR-218) at the proposed settings and compare cost per completed task and pass rate against the current settings, per Anthropic's guidance. Adopt only where quality holds.

## Sources

- [Anthropic model pricing, effort defaults, caching, and cost-optimization guidance](https://platform.claude.com/docs/en/about-claude/pricing) (accessed 2026-12-14)
- [Anthropic effort parameter, levels, and per-model recommendations](https://platform.claude.com/docs/en/build-with-claude/effort) (accessed 2026-12-14)
- [Anthropic, optimizing for cost and intelligence: tier guidance, SWE-bench Pro and GPQA figures, Haiku generational jump](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence) (accessed 2026-12-14)
- [Anthropic Claude Fable 5.2 model page: positioning and pricing](https://www.anthropic.com/claude/fable) (accessed 2026-12-14)

```fsa
fsa
state: Done
trace: not checked (researcher has no States table)
artifact: docs/model-routing-review-20261214.md
verdict: Decision-support document written. All pricing and effort-default facts verified against official Anthropic pages (platform.claude.com/docs and anthropic.com/claude/fable), accessed 2026-12-14. No agent frontmatter, model-routing.md, requirements, or DECISIONS.md changed.
skipped: none
out_of_scope: Routing changes I judge worth making (applying changes was out of scope): (1) lower developer, developer-tester, devops, qa, task-planner, worker from high to medium effort and planner from xhigh to high, the safest and largest realizable saving; (2) correct the stale cost claims in model-routing.md:144 ("roughly 5x") and :157 ("Haiku ~$0.08", "Opus ~$15") to the current 2x Opus-to-Sonnet ratio and current per-MTok prices; (3) relax reviewer and orchestrator from xhigh to high effort only after a green do/code/debug eval at high; (4) resolve the branch routing-tier discrepancy (no branch row exists in model-routing.md though the brief treats it as one). Each requires a recorded decision under decisions/ per FR-219 and the spec-first rule.
error_class: none
questions: none
resume_at: n/a
notes: All pricing and capability facts were verified against official Anthropic pages; none are unverified estimates. The savings percentages in the Estimated savings section are explicitly labeled estimates derived from published price ratios applied to current routing, not from a measured run on this plugin; they are the only numbers in the document not taken directly from a source.
```
