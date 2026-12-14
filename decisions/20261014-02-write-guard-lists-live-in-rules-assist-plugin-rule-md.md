# Write guard lists live in rules/assist-plugin-rule.md

Source: DECISIONS.md:68-71

## 2026-10-14: Write guard lists live in rules/assist-plugin-rule.md

Decision: the protected paths, auto-loaded file names, and the task-planner glob that fsa-write-bar enforces are listed in one `## Write guard lists` section of `plugins/assist-plugin/rules/assist-plugin-rule.md`, one table per list with the exact code string in backticks; `agents/task-planner.md` carries a one-row Write scope table for its glob. `check-fsa-tables.js --check` compares these tables with `hooks/lib/fsa-paths.js`, and the markdown wins.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
