# Revision history: spec-hooks-health-check

| Version | Date | Author | Change |
|---|---|---|---|
| 1.9 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | The self-test corpora of `consistency-check-only` and `sa-mermaid-only` gain permitted and rule-breaking read-only searches, their case counts become minimums, and the `consistency-check-only` wrapper takes a `findGitRoot` stub (FR-385, NFR-035), per `decisions/20261231-09-editor-agents-get-read-only-search.md`. Prior changes are recorded in the in-spec Change Log sections. |
| 1.10 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Every search case of `consistency-check-only` and `sa-mermaid-only` stubs `isRegularFile` and `readDenyRuleApplies` as well as `findGitRoot`, and both wrappers throw for one that lacks a stub. Three deny cases added per guard (a folder `grep` under a Read deny rule, a zero value, an over-long command), so the minimum deny counts rise from 16 to 19 and from 36 to 39 (FR-385, NFR-035), per `decisions/20261231-12-recursive-search-denied-under-read-deny-rules.md`. |
| 1.11 cleanup merge (1.21.0) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-22, 2026-10-22 (fold), 2026-10-23, 2026-11-05, 2026-11-06, 2026-11-06 (Tranche 3), 2026-11-13 (Tranche 4), 2026-12-13, 2026-12-23 (approval records), and 2026-12-30 (review-gate-consistency) into the body. Renamed the scenario "Tranche 3 self-tests pass" to "Outbound guard and access-log self-tests pass". Corrected to the shipped behavior: the self-test case descriptions, the BAA readiness line and the rejected `rule-modes.json` finding (FR-234, FR-249), and the control evidence export's event types, break rule, and exit statuses (FR-229). |
| 1.12 delta (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "Self-tests" for the run context cases of `fsa-write-bar` and `gate-evidence`, Planned (1.22.0); added "Self-tests :: Run folder write and `record` run are deny cases" and "Self-tests :: Report script run is a record case" (FR-418, FR-424, FR-NFR-run-context.md v1.0). |
| 1.12 fix pass (Review) | 2027-01-01 | solutions-architect | Changed "Self-tests": a table of 30 more deny and 6 more allow cases for `fsa-write-bar`, and "Self-tests :: Run folder write and `record` run are deny cases" covers five `record` forms; added "Self-tests :: Split commands and directory copies are deny cases" and "Self-tests :: Look-alike commands are allow cases" (FR-223, FR-418; `decisions/20270101-33-release-2-fixes-the-shipped-write-bar-gaps.md`). "Self-tests :: Report script run is a record case" cites spec-test-report.md, Requirement 11 (`decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`). No identifier removed. |
| 1.12 fix pass 2 (Review) | 2027-01-01 | solutions-architect | Changed "Self-tests": the new `fsa-write-bar` cases rise from 30 to 41 deny and from 6 to 12 allow, a `<root>` case carries the root in its `roots` too, and the `isDirectory` stub answers for a destination its spelling does not settle. Changed "Self-tests :: Run folder write and `record` run are deny cases", "Self-tests :: Split commands and directory copies are deny cases", and "Self-tests :: Look-alike commands are allow cases" to the new counts (FR-223, FR-418). No identifier added or removed. |
| 1.13 built (Review) | 2027-01-02 | solutions-architect | Changed "Self-tests" to the shipped corpora: 99 allow and 214 deny cases for `fsa-write-bar` and 5 record cases for `gate-evidence`; the case table gains three `record` forms, 14 harder shell forms to deny, and 3 to allow. Changed its scenarios "Run folder write and `record` run are deny cases", "Split commands and directory copies are deny cases", and "Look-alike commands are allow cases" to those counts, and Traceability (FR-223, FR-418, FR-424). No identifier added or removed. |

## Removed text

### Governance profile report :: Opt-out without a decision entry (removed 2027-01-01)

````
##### Scenario: Opt-out without a decision entry

- **GIVEN** a profile is off in the committed `.claude/settings.json` and `DECISIONS.md` holds no entry for that disablement
- **WHEN** the report runs
- **THEN** the report SHALL list the disablement as lacking a decision entry
````
