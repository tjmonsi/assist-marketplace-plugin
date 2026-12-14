# Severity policy approved

Source: DECISIONS.md:389-392

## 2026-10-30: Severity policy approved

Decision: The user approves the severity policy at `plugins/assist-plugin/rules/severity-policy.md`, version `draft-1`, as written. This is the formal approval that FR-237 and the 2026-10-30 "Severity-policy basis and SARIF writer settled" entry left pending (D-4), and it completes D-4. The policy may now back a blocking rule, subject to the advisory-baseline-first promotion gate it defines (FR-238): a rule still runs advisory first, produces a baseline report, meets the precision bar, and is promoted by a user-recorded step before it blocks. The approved draft resolves its open items as written: gaps 2 and 3 are rated HIGH (not CRITICAL) because a control stands in the path; a finding blocks only at confidence High and severity HIGH or CRITICAL (a CRITICAL at Medium confidence routes to an inline comment, not a block); no per-level `security-severity` score is added for the GitHub Security tab (CRITICAL and HIGH share the SARIF `error` level, with the severity name carried in the result properties bag); no demotion rule from blocking back to advisory is added (the requirements define none); and the `llm-security-checklist.md` gap table is not re-rated to these levels. Editing `severity-policy.md` after this raises its version and needs a fresh approval entry. The approval entry was created by the orchestrator at the user's explicit direction, not by a subagent (subagents are denied writes to `DECISIONS.md`).
Plan: .agent/main-plan/plan-govdocs-sync-severity-20261030-0920.md
