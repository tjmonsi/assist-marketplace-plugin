# Legacy root documents and the requirements JSON

Source: DECISIONS.md:83-86

## 2026-10-16: Legacy root documents and the requirements JSON

Decision: task-planner writes only `docs/task-plans/task-plan-*.md`; root-level task plans in older projects stay where they are and are still read, and a rework of one writes a new file in `docs/task-plans/`. `requirements-<slug>.json` goes to `docs/requirements/`. SpecGate also searches the old root patterns (`./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./requirements-*.json`, `./task-plan-*.md`); on a hit with no DECISIONS.md record, /do records the location after the user approves the plan and keeps the files in place.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
