# Revision history: spec-orchestration

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-17 (PR flow hardening), 2026-10-22, 2026-10-22 (fold), 2026-11-05, 2026-11-06, 2026-11-19, and 2026-12-21 into the body. Replaced the 500-line log cap with the built size rotation (NFR-032), and brought the PR confirmation, agent count, and decision-record statements up to date. |
| 1.21.0 review fix | 2027-01-01 | Toni-Jan Keith Monserrat | Added the finding store to the symlink-guard table and gave it, and the search-terms write outside a step, the run-level `Error(policy-rejection)`. |
| 1.22.0 delta (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "/do guards every .agent write against a symlink" for the run folder guard and its step-level outcome, Planned (1.22.0); added "/do guards every .agent write against a symlink :: Symlinked run folder fails only the step"; added spec-run-context.md to the sub-features (FR-428, FR-NFR-run-context.md v1.0). |
| 1.22.0 delta, fix pass 1 (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "/do guards every .agent write against a symlink": the run folder clause covers every guarded path part, each write, and each removal. Changed the run folder rows of the failure-mode and error-handling tables and the flow source: a blocked write fails the steps that spec-run-context.md, Requirement 6, names, and a symlink found by `pull` fails none. Added spec-test-report.md to the sub-feature breakdown and to the `blocked-path` citation (FR-428, FR-NFR-run-context.md v1.0; `decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`). |
| 1.22.0 delta, fix pass 2 (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "/do guards every .agent write against a symlink": the run folder row of the guard table and the flow source add the setup of the folder and its ignore file before the first input file (FR-428, FR-NFR-run-context.md v1.0). |
| 1.22.0 delta, input file wording (Review) | 2027-01-02 | solutions-architect | Changed the run folder row of the failure-mode table: a blocked input file write also fails the steps that spec-run-context.md, Requirement 6, names (FR-428, FR-NFR-run-context.md v1.0). No identifier added or removed. |
| 1.22.0 built (Review) | 2027-01-02 | solutions-architect | Changed "/do guards every .agent write against a symlink", the failure-mode, sub-feature, error-handling, and traceability tables, and the flow source: the run folder guard is stated as built (FR-428, FR-NFR-run-context.md v1.0). No identifier added or removed. |

## Removed text

### Every loop is bounded :: OWASP for LLM Gate exhausted (removed 2027-01-01)

```markdown
#### Scenario: OWASP for LLM Gate exhausted (PLANNED, 1.12.0)

- **GIVEN** a step that changed `hooks/lib/fsa-paths.js` and whose OWASP for LLM Gate reached 10 iterations without 2 consecutive `approved` verdicts
- **WHEN** `/do` ends the gate
- **THEN** `/do` SHALL run one code-reviewer pass whose verdict is binding and SHALL dispatch no eleventh review pass
```

### Every loop is bounded :: Cap reached escalates (removed 2027-01-01)

```markdown
#### Scenario: Cap reached escalates

- **GIVEN** a review gate (code, planning, or OWASP for LLM) that reaches 10 iterations without 2 consecutive `approved` verdicts
- **WHEN** `/do` ends the gate
- **THEN** `/do` SHALL run no further developer or reviewer round and SHALL present the unresolved findings to the user with the choices continue, waive, or abort
```
