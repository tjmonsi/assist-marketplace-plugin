# Apply the research report's remaining recommendations as a token-optimization restructure (1.14.4)

Source: DECISIONS.md:560-572

## 2026-11-19: Apply the research report's remaining recommendations as a token-optimization restructure (1.14.4)

Decision: Approved a build to apply the six remaining "Recommended changes" from `docs/research/research-cc-skills-token-opt-20261118.md` (items 2, 3, 4 shipped in 1.14.3), spec-first, shipping as patch 1.14.4. The architectural and policy choices that bind later work:

- Skill-size bar: a skill's SKILL.md stays under 500 lines and its must-hold invariants sit inside the first roughly 5,000 tokens. `skills/do/SKILL.md` (626 lines) is split by moving the Dispatch, Read-each-result, and Change-check bodies into one-level references, with the must-hold dispatch invariants (run_in_background on every send, the Build-gate hold) hoisted near the top of SKILL.md and stated once, never duplicated into a reference.
- Reference layout: references are one level deep (no reference links to another reference); the `do` references flatten reference-to-reference links and the cross-skill `../gather-requirements` link, but agent-file links and any table checked by check-fsa-tables.js or sync-writing-standard.js are left as links, never inlined, to avoid drift.
- Contents lists: every reference file over 100 lines under `skills/*/references/` carries a contents list of its existing headings.
- model-routing effort values: the current effort values in `skills/do/references/model-routing.md` stay the source of truth. The Opus 5.5 and Sonnet 5.5 default-effort values (proposed Opus 5.5 medium, Sonnet 5.5 high) are added as a migration note only and are not adopted as the agents' defaults without a separate validation with the user; no agent frontmatter changes this run.
- Behavior preservation: the `do` split changes no FSA state or outcome; moved text stays byte-identical apart from headings and links; check-fsa-tables.js and the full test suite stay green, and the contract tests that assert `do/SKILL.md` wording are repointed to the new references with assertions unchanged.
- Item 9 (prose-only invariants to hooks frontmatter) is an audit only this run; edits are deferred. Item 8 stands up eval suites for do, code, and debug under the plugin so they ship.

The conflict check (intake-reviewer, conflict-check mode) returned needs-clarification with no blocking conflict and no embedded instructions: nothing in the requirements, specs, or DECISIONS.md governs skill size, reference depth, contents lists, or evals, so the changes are net-new. The user kept spec-first, so the requirements and spec deltas and the task plan run and are signed off before the build steps. Ship as patch 1.14.4 with the six-file version sync, a root CHANGELOG entry, and no AI attribution.
Plan: .agent/main-plan/plan-skills-restructure-20261119-1545.md
