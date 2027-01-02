| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2027-01-01 | [Author] | Added FR-417 to FR-429, NFR-057 to NFR-060, and KL-48 to KL-53 |
| 1.0 (note) | 2027-01-01 | [Author] | FR-419 states the outcome of a failed record of a result, with new scenario "FR-419: record fails"; the "Run end" row of section 1, the KL-50 acceptance cell, the decision range in the head, and the section 5 list (FR-052) are updated (`decisions/20270101-22` to `-24`). No identifier removed, no version bump |
| 1.0 (note 2) | 2027-01-01 | [Author] | FR-419, FR-420, FR-422, and FR-428 state one outcome for each failure of `record` and `pull` (`decisions/20270101-25-a-damaged-run-store-stops-dispatch.md`); scenarios "FR-419: record fails" and "FR-422: bad store" changed; added "FR-419: entry not stored", "FR-419: addition not stored", "FR-419: blocked entry", and "FR-422: missing"; the decision range in the head is updated. No identifier removed, no version bump |
| 1.0 (note 3) | 2027-01-01 | [Author] | Reports and logs move into `.agent/context/<run>/` (`decisions/20270101-26-test-reports-and-logs-live-inside-the-run-context-folder.md`): the "Test report and log" row, FR-418, FR-428, FR-429, and their scenarios, with new scenario "FR-418: report script"; FR-425 puts the exit code in every report, with new scenario "FR-425: exit without failures"; FR-426 and its scenarios carry the exit code; section 5 adds FR-017 and FR-018; removed KL-52; the decision range in the head is updated. No version bump |
| 1.0 (note 4) | 2027-01-01 | [Author] | FR-427 states that uncovered files and lines are read from the run's own saved log; KL-48 adds three shell write forms (`decisions/20270101-29-the-report-grant-and-shell-limits-are-added-to-the-requirements.md`). No identifier removed, no version bump |
| 1.0 (note 5) | 2027-01-01 | [Author] | Added KL-54 for the report script having no permission grant (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`); FR-426 and its reviewer scenario name the unanchored confirming review; FR-427 states how missing uncovered files and lines are reported, with new scenarios "FR-427: uncovered lines" and "FR-427: Go run"; NFR-058 covers log text read under FR-427, with new scenario "NFR-058: log read"; decisions -29 and -31 join the head. No identifier removed, no version bump |
| 1.0 (note 6) | 2027-01-01 | [Author] | KL-48 narrows its `mkdir` clause to the cases the directory-copy rules of FR-223 leave open (`decisions/20270101-33-release-2-fixes-the-shipped-write-bar-gaps.md`). No identifier removed, no version bump |
| 1.0 (note 7) | 2027-01-02 | [Author] | FR-426 caps the report text pasted from one report at 20,000 characters, states what it keeps first, and has a script prepare it; FR-422 states that `/do` asks the user about a saved entry too large to be pulled whole (`decisions/20270102-08-cap-the-pasted-test-report.md`, `decisions/20270102-09-add-script-commands-for-report-parts-and-pulls.md`). No identifier removed, no version bump |
| 1.0 (note 8) | 2027-01-02 | [Author] | FR-426 keeps the counts first only when the part is the whole report; FR-422 limits dispatch without entries to the step's first pull and holds the step when a follow-up pull by id does not succeed. No identifier removed, no version bump |
| 1.0 (note 9) | 2027-01-02 | [Author] | FR-422 drops the missing id from the first-pull case, since a pull by step cannot report one. No identifier removed, no version bump |
| 1.0 (note 10) | 2027-01-02 | [Author] | The GIVEN of scenario "FR-422: missing" names no store or an empty store. No identifier removed, no version bump |

## Removed text

### KL-52 (removed 2027-01-01)

```markdown
| KL-52 | CWE-732 | plugins/assist-plugin/hooks | A subagent can change a saved report or log. | Acceptance is recorded at sign-off; gates clear on the hook's record (FR-221), not on the report |
```
