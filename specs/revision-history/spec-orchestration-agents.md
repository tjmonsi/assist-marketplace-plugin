# Revision history: spec-orchestration-agents

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-17 (PR flow hardening), 2026-12-13, 2026-12-14, 2026-12-14 (edit over rewrite and minimal output), 2026-12-21, 2026-12-30, and 2026-12-31 into the body; renamed "Requirement: Ship 16 agent files with model, effort, and tools" to "Requirement: Ship 20 agent files with model, effort, and tools"; removed the scenario "Fix pass" of "Task-planner writes only its task-plan file", replaced by "Fix pass edits hunks"; renamed the Known limitations row AKL-1 to SKL-45; changed "Reviewer drafts a PR review and ends Done" (`code-reviewer` writes the posted draft; Bitbucket remotes), the scenario "Planning document" of "Reviewers mark the static scan as skipped", and the hook rows under Dependencies |

## Removed text

### Task-planner writes only its task-plan file :: Fix pass (4803a0d, replaced in 1.11.1) (removed 2027-01-01)

```markdown
#### Scenario: Fix pass (4803a0d, replaced in 1.11.1)

- **GIVEN** a planning-gate finding on `task-plan-auth-20261012-101500.md` and a fix prompt that names that file
- **WHEN** the agent runs WritePlan
- **THEN** it SHALL overwrite that file and create no second task-plan file
```
