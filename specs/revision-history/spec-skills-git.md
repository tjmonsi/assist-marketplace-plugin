# Revision history: spec-skills-git

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-22, 2026-10-22 (fold), and 2026-11-05 into the body and removed the Change Log. Relabelled the planned items as built, replaced the body `/bump` flow and `spec-skills-git-bump.mmd` with the planned flow, deleted `spec-skills-git-bump-planned.mmd`, and turned line citations into names. Renamed "Path that resolves to the repository root (spec reading)" to "Path that resolves to the repository root", "Root --path released at HEAD (spec reading)" to "Root --path released at HEAD", and "Named target does not exist yet (spec reading)" to "Named target does not exist yet". |

## Removed text

### Version files and changelog entry :: Path option (commit subject and tag in the Change Log) (removed 2027-01-01)

Replaced by "Path option with the decided names" (entry of 2026-10-16).

````markdown
- **GIVEN** the user passes `--path ./backend` and `./backend/package.json` holds 1.2.0
- **WHEN** the skill runs `/bump minor --path ./backend`
- **THEN** it SHALL bump only the version files under `./backend` and write `./backend/CHANGELOG.md`
- **AND** it SHALL commit and tag at the repository root (`skills/bump/SKILL.md:119`; `bump-strategy.md:262-263`)

At 1.11.1 the sources disagree on the commit subject and tag name of a `--path` bump: FR-139 gave `chore: bump version to X.Y.Z` and `vX.Y.Z`, `bump-strategy.md:263` gives `subproject-v1.1.0` or `v1.1.0-subproject`, and `bump-strategy.md:275-276` uses `chore: bump services/auth to 1.1.0` and `services-auth-v1.1.0`. OP-7b is decided for the last form (`DECISIONS.md:123-126`); Requirement: Bump commit and tag carries it (folded on 2026-10-22), so this scenario asserts no name.
````
