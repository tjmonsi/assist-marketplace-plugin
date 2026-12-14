# Requirements in docs/requirements/, task plans in docs/task-plans/

Source: DECISIONS.md:78-81

## 2026-10-16: Requirements in docs/requirements/, task plans in docs/task-plans/

Decision: corrects the location part of the 2026-10-14 "assist-plugin follows its own spec-first rule" entry. gather-requirements writes BRD, URD, and FR-NFR documents to `docs/requirements/`, and task-plan writes task plans to `docs/task-plans/`; specs stay in `specs/`. In an older project that keeps these files at the repo root, /do records their location in DECISIONS.md and leaves them there unless the user asks to move them; SpecGate searches the new folders plus any location DECISIONS.md records. This repo's requirements move to `docs/requirements/`.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
