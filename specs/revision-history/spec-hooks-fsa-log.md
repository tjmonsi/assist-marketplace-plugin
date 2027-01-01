# Revision history: spec-hooks-fsa-log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | Toni-Jan Keith Monserrat | Replaced the 500-line log cap with the built size-based rotation (NFR-032); NFR-032 replaces NFR-014 in the requirement refs and traceability. Named the Log rotation requirement, listed `plugin_version`, `authorizer`, and `authorizer_reason` in the record fields, turned `fsa-log.js` line citations into function names, and removed the commit baseline sentence. |

## Removed text

### Log cap (removed 2027-01-01)

````markdown
### Requirement: Log cap

The hook SHALL keep only the newest 500 lines of `fsa-log.jsonl`.

**Requirement refs:** NFR-014, FR-115
**Status:** Built
**Source:** `hooks/impl/fsa-log.js:30`, `:125-127`; `hooks/lib/health.js:196-206`

#### Scenario: Cap reached

- **GIVEN** `fsa-log.jsonl` holds 500 lines
- **WHEN** another report is logged
- **THEN** the file SHALL hold 500 lines, the oldest removed
````

### NFR-014 (removed 2027-01-01)

````markdown
| NFR-014 | Requirement: Log cap | 500-line test |
````
