# Revision history: spec-orchestration

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-17 (PR flow hardening), 2026-10-22, 2026-10-22 (fold), 2026-11-05, 2026-11-06, 2026-11-19, and 2026-12-21 into the body. Replaced the 500-line log cap with the built size rotation (NFR-032), and brought the PR confirmation, agent count, and decision-record statements up to date. |
| 1.21.0 review fix | 2027-01-01 | Toni-Jan Keith Monserrat | Added the finding store to the symlink-guard table and gave it, and the search-terms write outside a step, the run-level `Error(policy-rejection)`. |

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
