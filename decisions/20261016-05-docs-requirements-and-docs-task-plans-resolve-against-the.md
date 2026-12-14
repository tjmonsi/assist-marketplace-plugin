# docs/requirements/ and docs/task-plans/ resolve against the session's git root

Source: DECISIONS.md:93-96

## 2026-10-16: docs/requirements/ and docs/task-plans/ resolve against the session's git root

Decision: `docs/requirements/` and `docs/task-plans/` resolve against the git root of the session's working directory (a worktree uses its own root), falling back to the working directory outside a git repository. SpecGate searches there, gather-requirements and task-plan write there, and fsa-write-bar judges task-planner's `docs/task-plans/task-plan-*.md` against that root. A session started in a subdirectory gets a write prompt, because the skills' `./` grants are relative to the working directory.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
