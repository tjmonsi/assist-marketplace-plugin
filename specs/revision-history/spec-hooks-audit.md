# Revision history: spec-hooks-audit

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the two Change Log entries dated 2026-11-06 (the disablement reconciliation and Tranche 3) into the body (FR-224 to FR-228, NFR-031, NFR-032); status labels read Built. Restated the disablement dedup limits, the writers of the log, and the verification limit as current behavior. |

## Removed text

### Logging from the first session and logged disablement :: Guard disabled (removed 2027-01-01)

````markdown
#### Scenario: Guard disabled

- **GIVEN** a user adds a guard to `hooks-disabled.json`
- **WHEN** the next session starts
- **THEN** the log SHALL hold a disablement event naming the guard and the time
- **AND** a second session SHALL add no duplicate event for the same disabled guard
````
