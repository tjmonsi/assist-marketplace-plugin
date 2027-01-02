# Revision history: spec-run-context

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2027-01-01 | solutions-architect | Created with Requirements 1 to 16 (FR-417 to FR-429, NFR-057 to NFR-060, FR-NFR-run-context.md v1.0). |
| 1.0 fix pass | 2027-01-01 | solutions-architect | Entry: `error_class` also accepts `no-terminal-block`. Requirements 7 and 12: the unanchored confirming review and the confirming re-review are told apart; Requirement 12 gains the re-review row and the read of uncovered lines from the run's own log (`decisions/20270101-29-the-report-grant-and-shell-limits-are-added-to-the-requirements.md`). Requirement 15: a `record` run is judged after redirections are removed. Consumer changes: rows for spec-hooks-platform.md and spec-hooks-health-check.md, and the tagged-data warning in the dispatch row. KL-48: three more shell forms. Tool grant: NFR-013 now names the grant form, so the argument for it was shortened. No identifier added or removed. |
| 1.0 grant removal | 2027-01-01 | solutions-architect | Removed the section "Tool grant for the report script" and SKL-49; Commands now states that the report script has no grant (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`). Removed NFR-013 from Requirement refs and Traceability, and the "Grant rows" row of Consumer changes; changed the FR-423 traceability row. Requirements 7 and 12: a fresh or unanchored confirming review gets no report, and a confirming re-review with prior findings is a re-review. Requirement 12: uncovered files and lines that the log does not hold, or whose log was not saved, are stated as not available. |
| 1.0 split and review fixes | 2027-01-01 | solutions-architect | Moved Requirements 9 to 12, SKL-47, and SKL-48 to spec-test-report.md with their numbers (`decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`); removed UR-063 and FR-424 to FR-427 from Requirement refs. Changed Requirement 2 (folder setup before the first input file), Requirement 3 (decoded values are masked), Requirement 4 (size limits, input file exceptions), Requirement 5 (`/do` shortens the text), Requirement 15 (script name without `.js`, wildcards, brace groups), the meaning of `input=`, the input file row of Error handling, and Consumer changes. Added the scenarios Requirement 2 :: First input file, Requirement 3 :: Secrets that JSON would escape, and Requirement 4 :: Text over the limit (FR-418, FR-419, FR-428, NFR-057, FR-NFR-run-context.md v1.0). |
| 1.0 fixes after the split | 2027-01-01 | solutions-architect | Requirement 8: the pull also covers the class-test dispatch of `developer-tester` (FR-422). KL-48 takes the limitation text of `docs/requirements/FR-NFR-run-context.md`, with both exceptions to its `mkdir` clause (FR-223). No identifier added or removed. |
| 1.0 second fix pass | 2027-01-01 | solutions-architect | Entry: the 8,000-character limit of `text` applies to the input, not to a stored line (FR-417, FR-419). Requirement 15 and its scenario Subagent calls: a command whose program is `grep`, `ls`, or `cat` is no `record` run (FR-418; `decisions/20270101-36-the-run-context-specs-get-a-second-fix-pass-and-check.md`). No identifier added or removed. |
| 1.0 pull ids | 2027-01-02 | solutions-architect | Status lines: the `pull` line also lists the returned ids in `ids=` (`decisions/20270102-09-add-script-commands-for-report-parts-and-pulls.md`). Requirement 8: a cut pull is completed by `--ids` in smaller groups, one entry still cut is a question to the user, `/do` accepts a report made under the id of an earlier step of this run, and report text arrives escaped from the `part` mode. Added its scenarios Pull cut by the output limit, One entry still cut, and Report of an earlier step. Changed Requirement 2 and its scenario Symlinked run folder (the `part` mode reports a symlink as `bad-report`), Requirement 7 :: Fresh reviewer (`ids=C2`), Sub-feature breakdown, Error handling, and Traceability (FR-420, FR-422, FR-426, FR-428, FR-NFR-run-context.md v1.0). Status set to Review. No identifier removed. |
| 1.0 pull ids review fixes | 2027-01-02 | solutions-architect | Preconditions: one use of `input.json` at a time, for `record` and `part`. Requirement 6: a row for the input file of a `part` call. Requirement 8 and its scenario One entry still cut: the step stays held on no, and a follow-up pull that is not `ok` counts as any other status (FR-422, FR-428, FR-NFR-run-context.md v1.0). No identifier added or removed. |
| 1.0 pull ids, second review fixes | 2027-01-02 | solutions-architect | Requirement 8: `missing-id` leaves the row that dispatches without entries, because a pull by step id cannot give it; after the user agrees to go without an entry, the pull before that dispatch leaves its id out (FR-422, FR-NFR-run-context.md v1.0). No identifier added or removed. |
| 1.0 built | 2027-01-02 | solutions-architect | Release set to Built (1.22.0). Requirement 4 and the status lines `refused` and `bad-store`: the store file is capped at 5,242,880 bytes. Requirement 3: only the report script handles escape sequences and control characters (FR-418, FR-419, NFR-057, FR-NFR-run-context.md v1.0). No identifier added or removed. |
| 1.0 control bytes and escaped pull | 2027-01-02 | solutions-architect | Requirement 3: the context script now handles escape sequences and control characters as the report script does, on record, store rewrite, and pull, and refuses a step id that matches a pattern. Requirement 4: `refused` when masking leaves `text` or `source` empty. Requirements 7 and 8: `pull` prints `<` as `&lt;`, and `/do` pastes entries unchanged (`decisions/20270102-13-fix-two-security-items-before-commit.md`; FR-419, FR-420, FR-422, NFR-057, FR-NFR-run-context.md v1.0). Added the scenarios Requirement 3 :: Color code inside a key and Requirement 7 :: Less-than sign in an entry. No requirement identifier added or removed. |

## Removed text

### Tool grant for the report script (removed 2027-01-01)

````markdown
### Tool grant for the report script

`run-test` and `integrated-test` hold one grant for each listed command that the allowlist names as a test command (proposed form):

```text
Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/test-report.js" --root * --run * --step * -- npm test)
```

Check against NFR-013: it names this form as scoped, because only the three option values vary, and the script validates each.
An open form that ends in `test-report.js" *` is not scoped.
A listed command off the allowlist, such as `./gradlew test`, keeps its plain grant and runs without the script.
`developer` and `worker` get no grant, so the session's permission rules decide their calls (proposed).
````

### SKL-49 (removed 2027-01-01)

```markdown
| SKL-49 | grant-wildcard-wide | plugins/assist-plugin/skills | A `*` in the grant may match more than one word, so a crafted call can name another allowlisted command (not verified) | The script runs allowlisted test commands only; at sign-off |
```
