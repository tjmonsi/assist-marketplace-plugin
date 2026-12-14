# 1.11.1 design points for root notes, change check, and grants

Source: DECISIONS.md:98-101

## 2026-10-16: 1.11.1 design points for root notes, change check, and grants

Decision: /do reads only the headings of DECISIONS.md, at plan approval just before it appends a "kept at the repository root" note, to skip a duplicate; SpecGate still reads none of the files it lists, and heading text is untrusted. The change check takes its snapshots and steering-file hashes (`.claude/settings*.json`, `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `DECISIONS.md`) against the session's git root. gather-requirements keeps its grant scoped to `docs/requirements/`, so an in-place update of a legacy root-level requirements file asks the user first. When a hook input has no usable working directory, fsa-write-bar lets task-planner write only a plain relative `docs/task-plans/task-plan-*.md` and denies absolute, `~`, drive-relative, and `..` targets.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
