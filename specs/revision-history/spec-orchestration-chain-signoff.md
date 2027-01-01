# Revision history: spec-orchestration-chain-signoff

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-12-13, and 2026-12-17 into the body; added to Requirements 9, 11, 15 and RULE-005 the loss check, sign-off diff, and recording rules of spec-current-state.md; removed the scenario "Terminal state" of Requirement 12, replaced by "Terminal state chosen by Cleanup (Built 1.12.0)"; added `decisions/index.md` to the hashed files of Requirements 1 and 1a and RULE-001; added to Requirement 6 the per-decision layout rule and the scenario "Index changed by someone else", and limited its four `DECISIONS.md` append scenarios to the legacy layout; corrected the planning-gate reviewers under Events consumed |

## Removed text

### Requirement 12 :: Terminal state (removed 2027-01-01)

```markdown
#### Scenario: Terminal state

- **GIVEN** build steps were skipped at sign-off
- **WHEN** the run reaches its terminal state
- **THEN** `/do` SHALL end `Partial` and SHALL NOT end `Cancelled`
```
