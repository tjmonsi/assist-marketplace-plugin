# Revision history: spec-orchestration-review-gates

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added the advisory consistency check at the planning gate, result routing to the fix agent and reviewers, class search before the fix pass, the two-way diff on every fix pass, the last fix diff as a file path in the re-review prompt, and the disputed-point source table (FR-377 to FR-381, FR-389, NFR-054); the two-approval rule and the cap of 10 unchanged. Prior changes are recorded in the in-spec Change Log sections. |
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Added the unanchored confirming review that passes the planning gate, the whole-set re-review prompt, the carry of in-scope left-unchanged sites into the next required-sites list, the loopGuard result in the round row, the superseded-text rule as its own gate-prompt field, the advisory spec consistency check with a "spec checks" reviewer line, and the OWASP-for-LLM trigger-path source in the gate prompt (FR-390, FR-391, FR-393, FR-394, FR-395, FR-397, FR-343, NFR-054); the two-approval rule and the cap of 10 unchanged. Prior changes are recorded in the in-spec Change Log sections. |
| 1.9 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Added Requirement 46, a fallback for every `/do` search in a session without the Grep or Glob tool (FR-398), and `/do` passes its project root to the spec consistency check (Requirement 44, FR-397), per `decisions/20261231-09-editor-agents-get-read-only-search.md` and `decisions/20261231-11-spec-check-root-is-passed-by-do.md`. |
| 1.9 delta, fix pass 1 (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Requirement 46: the class search reads each Writes entry at every depth and reports an entry that matches nothing (rule 7), the terms file is a `.lst` file, and document discovery orders all paths of a type in one call (FR-398). |
| 1.9 delta, fix pass 2 (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Requirement 46: one `find` pattern covers every `**/` of a glob; `project` leaves out `.agent` and `node_modules` unless a Writes entry names them; an entry that exists as written is not a glob; an entry with `..`, outside the root, or a symlink is not searched; no operand means no command; the legacy log is read only within the matched entries (FR-398). |
| 1.9 delta, fix pass 3 (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Requirement 46 matches the built `search-fallback.md`: the `Feature:` searches match whole lines through a CRLF-doubled terms file built by a fixed command; the class search leaves out the terms file; a glob listing skips `.agent` and `node_modules` unless a Writes entry names them; a trailing carriage return is dropped from printed lines; an escaped bar in a known limitations cell prints as `?`; a search outside a step names its terms files with the fixed token `run`; the legacy log is read only when `DECISIONS.md` exists; four scenarios added. Ahead of the built file: the Root notes count runs only when its file exists, and an absent file counts as 0 (FR-398). |
| 1.10 cleanup merge (1.21.0) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-11-05, 2026-11-06, 2026-11-13 (Tranche 4), 2026-12-13, 2026-12-16, 2026-12-21, 2026-12-23 (policy readiness), 2026-12-30, and 2026-12-31, with section 2 of design-scoped-review.md, into the body. Renamed Requirement 43 from "Carry the superseded-text rule in every spec or design gate prompt" to "Carry the superseded-text field in each gate prompt that names an unmerged document". |
| 1.11 delta (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed Requirements 2, 6, 14, and 39 and Requirement 39 :: Confirming review after a delta-scope approval for the run context and the report script, Planned (1.22.0); added Requirement 2 :: Context entries by pass, Requirement 14 :: Coverage run through the report script, and Requirement 14 :: Report script run with no exit status (FR-421, FR-422, FR-423, FR-424, FR-426, NFR-058, FR-NFR-run-context.md v1.0). |
| 1.11 delta, fix pass 1 (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed Requirements 2, 6, and 24: which confirming reviews count as re-reviews, the trimmed findings text for `developer-tester`, and the context entries of the class-test dispatch; added Requirement 6 :: Findings in a tester fix prompt and SKL-50; re-pointed the citations of Requirements 11 and 12 of spec-run-context.md to spec-test-report.md (FR-318, FR-421, FR-422, FR-426, FR-NFR-run-context.md v1.0; `decisions/20270101-34-the-tester-gets-trimmed-findings.md`, `decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`). |
| 1.11 delta, fix pass 2 (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed Requirement 6 and Requirement 6 :: Findings in a tester fix prompt: the required sites and the artifact paths in a `developer-tester` fix prompt name test files only. Brought the refs and status lines of Requirements 6 and 24 and the run-context traceability row in line with the text (FR-318, FR-421, FR-422, FR-423, FR-426, FR-NFR-run-context.md v1.0; `decisions/20270101-34-the-tester-gets-trimmed-findings.md`). |
| 1.12 built (Review) | 2027-01-02 | solutions-architect | Changed Requirements 2, 6, 14, 24, and 39 and SKL-50: the run context and report script behavior is stated as built, and Requirement 14 names each `npx` form the allowlist accepts and that `npx --yes` is not one (FR-421, FR-422, FR-423, FR-424, FR-426, FR-NFR-run-context.md v1.0). No identifier added or removed. |

## Removed text

### Requirement 4 :: Bound reached (removed 2027-01-01)

```markdown
#### Scenario: Bound reached

- **GIVEN** a gate reaches 10 iterations without approval
- **WHEN** `/do` runs the binding code-reviewer pass
- **THEN** `/do` SHALL set the step `completed` on `approved` and `failed` on `returned`, and SHALL NOT rewrite the artifact itself
```

### Requirement 5 :: Missing ID after three rounds (removed 2027-01-01)

```markdown
#### Scenario: Missing ID after three rounds

- **GIVEN** a findings document that still cites `FR-999`, which no requirements document defines, after 3 rounds
- **WHEN** the gate ends
- **THEN** the step SHALL read `failed`
```

### Requirement 13 :: Gate exhausted (removed 2027-01-01)

```markdown
##### Scenario: Gate exhausted (PLANNED, 1.12.0)

- **GIVEN** the OWASP for LLM Gate reached 10 iterations without 2 consecutive `approved` verdicts
- **WHEN** `/do` ends the gate
- **THEN** `/do` SHALL run one `code-reviewer` pass whose verdict is binding, set the step `completed` on `approved` and `failed` on `returned`, and SHALL NOT rewrite the artifact itself
```
