# Revision history: spec-orchestration-spec-first

| Version | Date | Author | Change |
|---|---|---|---|
| 1.1 merge (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the entries dated 2026-10-16 and 2026-12-13 into the body; changed Requirements 2, 4, 9, 10, 13, 14, 15, 16, and 17, RULE-012, and RULE-014; added Requirements 18 and 19; removed the Scenario "Chain writes (4803a0d, replaced in 1.11.1)" of Requirement 10. Applied the approved current-state row for Requirements 17, 18, and 19 (in-place deltas, submodule history folder in the Spec Writes). |
| 1.21.0 review fix | 2027-01-01 | Toni-Jan Keith Monserrat | Requirement 17: a chain step's Writes take the history file only of a requirements or spec document its prompt names for update. |
| 1.21.0 history Writes | 2027-01-01 | [Author] | Requirement 17: the Writes of the requirements and spec chain steps name the exact history file of each document the step updates or creates, in place of the `revision-history/*.md` globs. |

## Removed text

### Requirement 10 :: Chain writes (4803a0d, replaced in 1.11.1) (removed 2027-01-01)

````markdown
#### Scenario: Chain writes (4803a0d, replaced in 1.11.1)

- **GIVEN** the chain steps are decomposed
- **WHEN** `/do` copies each row's writes
- **THEN** the requirements step SHALL write `BRD-*.md`, `URD-*.md`, `FR-NFR-*.md`, and `requirements-*.json`, and the task plan step SHALL write `task-plan-<feature>-<timestamp>.md` at the project root; since FR-190 was built in 1.11.1, Requirement 17 holds instead
````
