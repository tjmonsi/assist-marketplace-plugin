# Revision history: spec-skills

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-23, 2026-11-18, and 2026-11-19 into the body and removed the Change Log. Reduced Decided points to one pointer per point, relabelled the planned items as built, removed the four dotted `review-md` caller edges from the catalog diagram, removed Scenarios "Write outside the grant" and "Small description" (each repeated another scenario), and turned line citations into names. |

## Removed text

### Scoped write grants for the document and log skills :: Write outside the grant (removed 2027-01-01)

````markdown
#### Scenario: Write outside the grant

- **GIVEN** `task-plan` needs to write `notes/plan.md`
- **WHEN** the skill writes
- **THEN** Claude Code SHALL ask the user first, because the grant covers only the documented task-plan path (`./docs/task-plans/task-plan-*.md`, FR-185)
````

### Token budget for a new skill :: Small description (removed 2027-01-01)

````markdown
#### Scenario: Small description

- **GIVEN** a proposed skill whose `description` and `argument-hint` total 160 characters (an estimated 40 tokens at 4 characters per token)
- **WHEN** the reviewer checks the change
- **THEN** the change SHALL pass this check
````
