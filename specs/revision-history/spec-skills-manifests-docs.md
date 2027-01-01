# Revision history: spec-skills-manifests-docs

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-11-18, and 2026-11-20 into the body and removed the Change Log. Labelled FR-173, FR-193, FR-194, FR-201, FR-215, and NFR-020 as built, added `done/` and `docs/records/` to the self-hosted requirement, replaced the body release flow and `spec-skills-manifests-docs.mmd` with the planned flow plus the `CHANGELOG.md` heading, deleted `spec-skills-manifests-docs-planned.mmd`, and turned line citations into names. Changed the stated agent count from 16 to 20. Removed the scenario "Checklist complete", which "Sixth file in the checklist" covers. |

## Removed text

### Release checklist names every file that carries the version :: Checklist complete (removed 2027-01-01)

Covered by "Sixth file in the checklist".

````markdown
#### Scenario: Checklist complete

- **GIVEN** the release checklist
- **WHEN** a maintainer reads it
- **THEN** it SHALL name both manifests, `CLAUDE.md`, `README.md`, and `MARKETPLACE.md` with its two places
````
