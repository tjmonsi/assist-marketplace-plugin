# Revision history: spec-skills-internal

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entry of 2026-12-14 into the body and removed the Change Log. Labelled FR-329 as built, removed the baseline notes, and turned line citations into names. |
| 1.22.0 | 2027-01-01 | solutions-architect | Added Requirement "Test commands run through the report script in a plan run" with Scenarios "Suite in a plan run", "No plan file", "Counts not available", and "Suite without a script report"; added the Known limitations section with SKL-47 and SKL-49; changed the `integrated-test` and `run-test` grant rows (FR-170 and FR-171, `FR-NFR-assist-plugin.md` v1.9; FR-423 and FR-427, `FR-NFR-run-context.md` v1.0). No identifier removed. |
| 1.22.0 fix pass | 2027-01-01 | solutions-architect | Requirement "Test commands run through the report script in a plan run": the read of uncovered files and lines from the run's saved log is decided, no longer proposed (`decisions/20270101-29-the-report-grant-and-shell-limits-are-added-to-the-requirements.md`). No identifier added or removed. |
| 1.22.0 grant removal | 2027-01-01 | solutions-architect | Removed the report script grants from Requirement "Test commands run through the report script in a plan run" and from the `integrated-test` and `run-test` grant rows; removed SKL-49 (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`). |
| 1.22.0 review fixes | 2027-01-01 | solutions-architect | Requirement "Test commands run through the report script in a plan run": uncovered files and lines that the log lacks are stated as not available, and both skills call the log and the report untrusted data; added its Scenarios "Uncovered lines not in the log" and "Planted instruction in test output"; its citations of Requirements 9, 10, and 12 point to `spec-test-report.md`. Changed Requirement "Run existing suites without installing" and its Scenario "Coverage below the bar", the `run-test` flowchart, and the coverage error row for the not-available case. Added NFR-058 to the refs and Traceability (FR-427 and NFR-058, `FR-NFR-run-context.md` v1.0; `decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`). No identifier removed. |
| 1.22.0 citation fix | 2027-01-01 | solutions-architect | Requirement "Test commands run through the report script in a plan run" and the SKL-47 pointer name `spec-test-report.md` (`decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`); the coverage label of `spec-skills-internal.mmd` matches the `run-test` flowchart. No identifier added or removed. |
| 1.22.0 built | 2027-01-02 | solutions-architect | Changed Requirement "Test commands run through the report script in a plan run", Requirement "Run existing suites without installing" with its Scenario "Coverage below the bar", and the coverage error row: the report script behavior is stated as built (FR-170, FR-171, FR-423, FR-427, `FR-NFR-run-context.md` v1.0). No identifier added or removed. |

## Removed text

### SKL-49 (removed 2027-01-01)

```markdown
| SKL-49 | grant-wildcard-wide | plugins/assist-plugin/skills | As SKL-49 (the `*` in the grant) | As SKL-49 |
```
