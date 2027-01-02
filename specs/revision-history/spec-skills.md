# Revision history: spec-skills

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-23, 2026-11-18, and 2026-11-19 into the body and removed the Change Log. Reduced Decided points to one pointer per point, relabelled the planned items as built, removed the four dotted `review-md` caller edges from the catalog diagram, removed Scenarios "Write outside the grant" and "Small description" (each repeated another scenario), and turned line citations into names. |
| 1.22.0 | 2027-01-01 | solutions-architect | Changed Requirement "Scoped write grants for the document and log skills" and the `integrated-test` and `run-test` rows of the Output table for the report script grants; added its Scenario "Report script grant"; added the Known limitations section with SKL-49 (FR-423, `FR-NFR-run-context.md` v1.0). No identifier removed. |
| 1.22.0 grant removal | 2027-01-01 | solutions-architect | Requirement "Scoped write grants for the document and log skills": removed the report script grants, its Scenario "Report script grant", and FR-423 (also from Requirement refs and Traceability); changed the `integrated-test` and `run-test` rows of the Output table; removed SKL-49, so Known limitations reads none (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`). |
| 1.22.0 review fixes | 2027-01-01 | solutions-architect | Added KL-54 to Known limitations in place of the "none" row; changed the `integrated-test` and `run-test` rows of the Output table for the report script's files and its missing grant (KL-54 and FR-423, `FR-NFR-run-context.md` v1.0; `decisions/20270101-31-the-report-script-gets-no-permission-grant.md`). No identifier removed. |
| 1.22.0 citation fix | 2027-01-01 | solutions-architect | Known limitations: the pointer to the report script's other rows names `spec-test-report.md` (KL-54; `decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`). No identifier added or removed. |
| 1.22.0 built | 2027-01-02 | solutions-architect | Changed the `integrated-test` and `run-test` rows of the Output table: the report script's files and its missing grant are stated as built (FR-423, `FR-NFR-run-context.md` v1.0). No identifier added or removed. |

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

### Scoped write grants for the document and log skills :: Report script grant (removed 2027-01-01)

````markdown
#### Scenario: Report script grant

- **GIVEN** `run-test` holds a report script grant that ends in `-- npm test)`, and another skill holds one that ends in `test-report.js" *)`
- **WHEN** a reviewer compares each with NFR-013
- **THEN** the reviewer SHALL pass the first as scoped and SHALL flag the second
````

### SKL-49 (removed 2027-01-01)

````markdown
| SKL-49 | grant-wildcard-wide | plugins/assist-plugin/skills | As SKL-49 (the `*` in the report script grant) | As SKL-49 |
````
