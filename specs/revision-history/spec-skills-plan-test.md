# Revision history: spec-skills-plan-test

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16 and 2026-12-13 into the body and removed the Change Log. Removed Scenarios "First run (4803a0d)" and "Rework (4803a0d)" of Requirement: Task-plan file output, relabelled the planned items as built, and turned line citations into names. Changed Requirement: Task-plan delta form (driven by the changed identifiers) and Requirement: New and touched task-plan text is one item per line (an existing Revision history table stays in place). |

## Removed text

### Task-plan file output :: First run (4803a0d) (removed 2027-01-01)

````markdown
#### Scenario: First run (4803a0d)

- **GIVEN** an approved spec and no task-plan path in the prompt
- **WHEN** WritePlan runs
- **THEN** a new file `task-plan-<feature-slug>-<timestamp>.md` SHALL exist at the root and the outcome SHALL be `written`
````

### Task-plan file output :: Rework (4803a0d) (removed 2027-01-01)

````markdown
#### Scenario: Rework (4803a0d)

- **GIVEN** the prompt names `task-plan-user-api-20261012-101500.md` for rework
- **WHEN** WritePlan runs
- **THEN** the skill SHALL overwrite that file and keep its name
````
