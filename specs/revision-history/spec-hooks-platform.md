# Revision history: spec-hooks-platform

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-22, 2026-10-22 (fold), 2026-10-23, 2026-11-05, 2026-11-06, 2026-11-06 (Tranche 3), 2026-11-13 (Tranche 4), and 2026-11-20 into the body and removed the Change Log. Added registration row 29 (`consistency-check-only`) and brought the counts, guard and filter lists, and log bounds to the built code. Renamed the scenarios "Registration count after the ask hook" to "Registration count", "Registration count after Tranche 1" to "Confirmation hook registrations", "Registration count after Tranche 2" to "Audit, gate, and goal hook registrations", "Registration count after Tranche 3" to "Compliance hook registrations", "Registration count after Tranche 4" to "Code scan registration", and "Timeouts with the ask hook" to "Registration timeouts". Removed the per-release count and timeout scenarios below. |
| 1.21.0 cleanup | 2027-01-01 | developer | Refreshed the quoted Hook Fail-Open Rule sentence to the current text of `rules/assist-plugin-rule.md`: it names the `code-scan` rule deny and the fail-closed deny, and the `goal-guard` result replacement. |
| 1.21.0 | 2027-01-01 | developer | Requirement: Watchdog: the 3000 ms timer covers the wait for input; `evaluate` runs under its own limit for a call in a fail-closed class (decisions/20270101-07). Added the Not covered list and one scenario. |

## Removed text

### Hook registration :: Count unchanged (removed 2027-01-01)

From the entry of 2026-10-16.

````markdown
- **GIVEN** the same file
- **WHEN** a test counts the entries whose `type` is `command`
- **THEN** the count SHALL be 15, and every timeout SHALL be as in the registration table
````

### Hook registration :: Count holds until the hook is built (removed 2027-01-01)

From the entry of 2026-10-22.

````markdown
- **GIVEN** `hooks/hooks.json` at 1.12.0 (commit `bb09e29`)
- **WHEN** the registration test runs before FR-206 is built
- **THEN** the count SHALL be 15 across 10 scripts, as FR-086's first scenario states (`:1806-1809`)
````

### Hook registration :: Timeouts with the two new hooks (removed 2027-01-01)

From the entry of 2026-11-05.

````markdown
- **GIVEN** the same file
- **WHEN** a test reads each entry's `timeout`
- **THEN** every entry SHALL read 5, `confirmation-record` and `pr-verdict-guard` included, except `health-check.js --session-start`, which SHALL read 10
````

### Hook registration :: Count holds until the hooks are built (removed 2027-01-01)

From the entry of 2026-11-05.

````markdown
- **GIVEN** `hooks/hooks.json` before task plan Steps 3 and 4 are built
- **WHEN** the registration test runs
- **THEN** the count SHALL be 16 across 11 scripts, as in the main body
````

### Hook registration :: Timeouts with the Tranche 2 hooks (removed 2027-01-01)

From the entry of 2026-11-06.

````markdown
- **GIVEN** the same file
- **WHEN** a test reads each entry's `timeout`
- **THEN** every entry SHALL read 5, the five new entries included, except `health-check.js --session-start`, which SHALL read 10
````

### Hook registration :: Count holds until the hooks are built (removed 2027-01-01)

From the entry of 2026-11-06.

````markdown
- **GIVEN** `hooks/hooks.json` before task plan Steps 12, 15, 17, and 19 are built
- **WHEN** the registration test runs
- **THEN** the count SHALL be 18 across 13 scripts, as in the Change Log 2026-11-05
````

### Hook registration :: Timeouts with the Tranche 3 hooks (removed 2027-01-01)

From the entry of 2026-11-06, Tranche 3.

````markdown
- **GIVEN** the same file
- **WHEN** a test reads each entry's `timeout`
- **THEN** every entry SHALL read 5, the four new entries included, except `health-check.js --session-start`, which SHALL read 10
````

### Hook registration :: Count holds until the hooks are built (removed 2027-01-01)

From the entry of 2026-11-06, Tranche 3.

````markdown
- **GIVEN** `hooks/hooks.json` before task plan Steps 24, 25, 27, 27a, and 27b are built
- **WHEN** the registration test runs
- **THEN** the count SHALL be 23 across 16 scripts, as in the Change Log 2026-11-06 (Tranche 2)
````

### Hook registration :: Timeouts with the Tranche 4 hook (removed 2027-01-01)

From the entry of 2026-11-13, Tranche 4.

````markdown
- **GIVEN** the same file
- **WHEN** a test reads each entry's `timeout`
- **THEN** every entry SHALL read 5, `code-scan` included, except `health-check.js --session-start`, which SHALL read 10
````

### Hook registration :: Count holds until the hook is built (removed 2027-01-01)

From the entry of 2026-11-13, Tranche 4.

````markdown
- **GIVEN** `hooks/hooks.json` before task plan Step 35 is built
- **WHEN** the registration test runs
- **THEN** the count SHALL be 27 across 20 scripts, as in the Change Log 2026-11-06 (Tranche 3)
````
