# run-context: Functional and Non-Functional Requirements

**Version:** 1.0 | **Date:** 2027-01-01 | **Author:** [Author] | **Status:** DRAFT

assist-plugin 1.22.0: a context store for each `/do` run and a test report made by a script.
Sources: `decisions/20261231-16-run-context-store-written-by-do-only.md` and `decisions/20270101-13` to `-26`, `-29`, and `-31`.
`SHALL`/`MUST` = mandatory, `SHOULD` = recommended, `MAY` = optional (RFC 2119).

## 1. Shared names

Later documents copy these exactly.
"Proposed" marks a drafted name or value to confirm at sign-off.

| Name | Exact value |
|------|-------------|
| Run name `<run>` | the plan file name without `.md` (proposed) |
| Main project root | the root that holds the run's plan file; a worktree step uses it too, not the worktree's root |
| Plain name | letters, digits, `.`, `_`, and `-` only: no separator, no `..`, no leading dot |
| Context store | `.agent/context/<run>/entries.jsonl` (file name proposed) |
| Protected path added to the write bar | `.agent/context/**` |
| Context script | `scripts/run-context.js` (proposed), with modes `record` and `pull` |
| Entry fields | `id`, `kind`, `steps` (list), `source` (file and lines, or `none`), `text`, `status` (`result` entries only), `error_class` (when failed) |
| `steps` | the plan steps that need the entry, set by `/do` |
| Entry kinds | `requirement`, `spec`, `task`, `decision`, `result`, `finding` (proposed) |
| Result `status` | `done` for `Done`, `needs-input` for `NeedsInput`, `failed` for `Error` (proposed) |
| Result `text` | labelled parts `Summary:` (at most 500 characters), `Skipped:`, `Changed:` (path and line ranges), `Paths:` (findings and test reports) (proposed) |
| Pull recipients | `fresh-reviewer`, `developer-tester`, `other` (proposed) |
| Covered secret patterns | the rules of `plugins/assist-plugin/hooks/lib/secret-rules.js` |
| Test report script | `scripts/test-report.js` (proposed) |
| Test report and log | `.agent/context/<run>/<step-id>-<n>.md` and `.log`; `<n>` counts from 1 (proposed) |
| Run end | the plan reaches a Status that resume refuses, with or without steps still pending: `Complete`, `Partial`, `Cancelled`, or `Error` |

## 2. Functional requirements

These apply only to a `/do` run that has a plan file; other runs keep plain test commands.

| ID | Requirement | Traces to | Priority |
|----|-------------|-----------|----------|
| FR-417 | `/do` MUST keep the run's context in the context store, one entry per item with the entry fields and one entry kind (section 1). | UR-013 | Must |
| FR-418 | Only the main-session `/do` MUST write the context store and run the `record` mode; the write bar MUST deny every subagent a write of `.agent/context/**`, by file tool and by shell, and a Bash run of the `record` mode. The report script's write of its report and log under that path (FR-423) is the script's own write, not a subagent tool or shell write, and the write bar MUST NOT deny a run of the script for it. | UR-013 | Must |
| FR-419 | `/do` MUST record every entry through the `record` mode, which can also add a step to an entry's `steps`. The `record` mode MUST create a missing store when it records a new entry. It MUST exit non-zero and leave the store as it was on a symlinked path part (FR-428), an unreadable or malformed store, a step addition to an id the store lacks, or a write error. A `record` call fails when it exits non-zero or when `/do` cannot hand it the entry data. Before it starts the next step, `/do` MUST record each subagent's result with its state, error class, and the result `text` parts (section 1), not full reports; a result entry's `steps` MUST list every step that depends on the one that returned. Entry data MUST reach `record` by standard input or an input file, never in the command text. An input file MUST stay in the run folder and be removed after the call. When the record of a new `result` entry fails, a result from a dispatch made without entries (FR-422) included, `/do` MUST fail that step with `tool-failed`, or `policy-rejection` for a blocked write, in place of any outcome or error class the subagent returned (proposed). FR-052 skips its dependents. `/do` MUST tell the user which result was not stored and MUST start no other step until the user replies; independent steps MAY then start without that result, and the plan MUST NOT reach a run end (section 1) before the reply. When the record of any other entry, or a step addition to any entry, fails, `/do` MUST tell the user which entry or step addition was not stored and MUST NOT dispatch for a step that needs it (a step in the entry's `steps`, or the step being added) until the user replies; it MAY then dispatch without it (proposed). No step fails and no `error_class` is set for this, except that on a blocked write each unfinished step that needs it MUST fail with `policy-rejection` (proposed). | UR-013 | Must |
| FR-420 | The `pull` mode MUST return the entries that the given entry ids or step select, less those FR-421 withholds, and no other entry. It MUST report a requested id it withholds as withheld, and an id the store lacks as missing with a non-zero exit. An empty result MUST exit 0. A missing, unreadable, or malformed store MUST give a non-zero exit. The mode MUST treat a symlink on a path part FR-428 names as an unreadable store and MUST NOT read it (proposed). Its output MUST let `/do` tell a missing store and a missing id from every other failure. | UR-013 | Must |
| FR-421 | The `pull` mode MUST take the recipient (section 1): `developer-tester` for that agent in every dispatch, `fresh-reviewer` for a reviewer's first pass or confirming review, and `other` for every other dispatch, re-reviews included. It MUST withhold `result` and `finding` entries from `fresh-reviewer`, MUST return only `requirement` and `spec` entries to `developer-tester`, and MUST return nothing and exit non-zero for a missing or unknown recipient. | UR-013 | Must |
| FR-422 | Before every dispatch for a step (the step, each gate pass, and each fix pass), also after a compaction, `/do` MUST pull that step's entries through the `pull` mode and paste them into the prompt, marked as untrusted data, with source material named as file and line ranges and not copied. When the step's first pull reports a missing or empty store, `/do` MUST dispatch without entries and say so. When a follow-up pull by id does not succeed, `/do` MUST hold the step until the user replies. On an unreadable or malformed store, `/do` MUST dispatch nothing, tell the user, and wait; it MUST do the same on any other non-zero exit (proposed). No step fails and no `error_class` is set for this. After the user replies, `/do` MUST pull again before it dispatches. When a saved entry alone is too large to be pulled whole, `/do` MUST ask the user whether to dispatch without it and MUST hold the step until the reply. | UR-013 | Must |
| FR-423 | `/do` MUST give each dispatched agent the run name, the step id, and the main project root. An agent that runs a test command on the gate-evidence allowlist MUST run it through the report script, which MUST accept only such a command, run it without a shell, save the full log, and print only the report. The script and the allowlist MUST accept `npx --no` before `jest` and `vitest`. | UR-042 | Must |
| FR-424 | The report script MUST exit with the test command's exit status, and MUST exit non-zero when the command did not start or ended without an exit status. For a run of the installed plugin's own report script, named by its absolute path, the gate-evidence hook MUST record the inner command, its exit status, and the coverage figure (FR-221); the figure MUST equal the one the hook would take from the raw output. The hook MUST write no record for any other script path, or for a command that did not start or ended without an exit status, and the script's output MUST let the hook tell these last two cases from a failed test run. | UR-042, UR-063 | Must |
| FR-425 | Every report MUST hold the exit code (for a command that did not start or ended without an exit status, a statement of which), the log path, and the coverage figure when the run prints one, in a form the gate-evidence hook reads. For node test, Jest, pytest, go test, Vitest, and cargo test output, the report MUST also hold the counts and each failing test (name, file, line, message); for other output it MUST NOT infer counts. | UR-042 | Must |
| FR-426 | A subagent that needs another step's test results MUST receive the report, or its part of the report, within the two limits that follow, and MUST NOT receive the full log. A part MUST carry the report's exit code. The report text `/do` pastes into a prompt from one report MUST be at most 20,000 characters and MUST be prepared by a script, not by hand. It MUST keep the exit code, the counts when the part is the whole report, and every failure name and location first, with matched failures first, and MUST state a count of what was left out. `developer-tester` MUST receive only the exit code and each failing test's name and its line in a test file, with no message and no other path. A reviewer's first pass, and a fresh or unanchored confirming review, MUST receive no test report; a confirming re-review that carries prior findings is a re-review. | UR-042 | Must |
| FR-427 | The `qa` consolidated report MUST take the counts and failures of a suite run through the report script from that report, and MUST state counts as not available when the report holds none. When `run-test` must list uncovered files and lines for such a run, the agent that ran it MUST read them from that run's own saved log, which its report names; the FR-426 ban on receiving a full log does not apply to this read. Uncovered files or lines that the log does not hold, and all of them when no log was saved, MUST be stated as not available and MUST NOT be inferred. | UR-042 | Must |
| FR-428 | Each run MUST keep its store, reports, and logs in one folder, `.agent/context/<run>/`, under the main project root, and the folder MUST stay git-ignored. `/do` MUST remove that run's folder, and no other run's, at run end and keep it until then. Both scripts MUST accept a run name and a step id only as plain names (section 1), and only for a run whose plan file exists, and otherwise MUST read, run, and write nothing and exit non-zero. Before every write and removal, `/do` and both scripts MUST test `.agent`, `.agent/context`, the `<run>` folder, and the target for symlinks, and MUST NOT write or remove when one is a symlink. A blocked write MUST fail the step with `policy-rejection` (for an entry that is not a new result, the steps FR-419 names); a blocked removal MUST be reported to the user. | UR-013 | Must |
| FR-429 | When run files can hold text of a `student-record` or `PHI` source, `/do` MUST warn once per run, name the run folder, and ask the user to tag them; the warning MUST NOT block. When `.agent/governance/profile.json` exists but cannot be read or is malformed, the warning MUST say that the tags could not be read. | UR-068, UR-069 | Must |

## 3. Scenarios

| FR: scenario | GIVEN | WHEN | THEN (SHALL) |
|--------------|-------|------|--------------|
| FR-417: entry | a run with a two-step plan | `/do` prepares step 1 | each stored entry carries the entry fields and one kind |
| FR-417: no source | an item with no source file | `/do` records it | `source` reads `none` and no file is invented |
| FR-418: record | the main session | `/do` runs `record` | the entry is stored |
| FR-418: denied | a subagent of any plugin | it writes `.agent/context/<run>/entries.jsonl`, a saved report, or a log by `Write` or redirection, or runs `record` by Bash | the write bar denies the call; a read of the store stays allowed |
| FR-418: report script | a subagent with an allowlisted test command | it runs the report script | the write bar allows the call, and the script writes the report and log in the run folder |
| FR-419: dependent step | step 2 depends on step 1, which returned `Done` | `/do` records the result, compacts, and prepares step 2 | the `other` pull for step 2 returns the result with `status` done, its summary, and its paths |
| FR-419: added step | an entry that lists step 1, and step 3 now needs it | `/do` runs `record` | the entry's `steps` lists 1 and 3 |
| FR-419: failed step | a subagent that ends in `Error` | `/do` handles the return | the result entry holds `status` failed and the `error_class` |
| FR-419: input | result text with quotes and `$(...)` | `/do` records it by input file | no command text holds it, and the input file is gone after the call |
| FR-419: record fails | a good pull for step 3, then a full disk, step 4 depending on step 3, and an independent step 5 not started | step 3 returns and `record` exits non-zero | step 3 is failed with `tool-failed` and step 4 skipped, `/do` says that step 3's result was not stored, and it starts no step until the user replies; step 5 may then start without that result |
| FR-419: entry not stored | a `decision` entry that step 2 needs, and a full disk | `record` exits non-zero | `/do` says that the entry was not stored and does not dispatch step 2 until the user replies; no step fails |
| FR-419: addition not stored | a stored entry that step 3 now needs, and a full disk | `record` of the step addition exits non-zero | `/do` says that the addition was not stored and does not dispatch step 3 until the user replies; no step fails |
| FR-419: blocked entry | `.agent/context` is a symlink, and a `decision` entry that the unfinished step 2 needs | `/do` is about to record it | nothing is written, step 2 fails with `policy-rejection`, and `/do` says that the entry was not stored |
| FR-420: by step | only C2 (steps 1 and 2) and C4 (step 2) list step 2 | `pull` runs for step 2 and `other` | it returns C2 and C4 only |
| FR-420: unknown id | a store with no C9 | `pull` runs for C9 | it names C9 as missing and exits non-zero |
| FR-420: withheld id | C5 is a `result` entry | `pull` runs for C5 and `fresh-reviewer` | it reports C5 as withheld |
| FR-420: empty | a readable store with no entry for step 3 | `pull` runs for step 3 | it returns nothing and exits 0 |
| FR-421: reviewer | step entries of kinds `spec`, `result`, and `finding` | `pull` runs for `fresh-reviewer` | it returns the `spec` entry only |
| FR-421: re-review | a re-review pass with prior findings | `/do` pulls for it | the recipient is `other` |
| FR-421: tester | step entries of kinds `requirement`, `spec`, `task`, and `result` | `pull` runs for `developer-tester` | it returns the `requirement` and `spec` entries only |
| FR-421: no recipient | a `pull` call with no recipient | the script runs | it returns no entry and exits non-zero |
| FR-422: dispatch | step 2 has entries C2 and C4 | `/do` dispatches it, a gate pass, or a fix pass | the prompt holds, as untrusted data, only those of C2 and C4 that the recipient may get |
| FR-422: after compaction | a compaction before step 3 | `/do` prepares step 3 | it pulls by step and does not read the whole store |
| FR-422: bad store | an unreadable, malformed, or symlinked store | `/do` pulls for step 3 | it dispatches nothing, tells the user, and waits; step 3 is not failed |
| FR-422: missing | no store, or an empty store | `/do` pulls for step 3 | it dispatches step 3 with no entry in the prompt, and says so |
| FR-423: run | an allowlisted test command | an agent runs it through the script | the log is saved and only the report is printed |
| FR-423: refused | a command off the allowlist, or one with a pipe or substitution | the script receives it | it runs nothing and exits non-zero |
| FR-423: npx | `npx --no vitest run` | the script receives it | it runs the command, and the hook records it |
| FR-423: worktree | a step that runs in a worktree | its agent runs the script | the report and log are under the main project root |
| FR-423: no plan | a direct `qa` run with no plan file | it runs a suite | it uses the plain command |
| FR-424: evidence | an allowlisted coverage run that exits 0 and prints 82% | the script finishes | it exits 0 and the audit log holds the inner command, exit 0, and 82 |
| FR-424: failing run | a test command that exits 1 | the script finishes | it exits 1 and the gate-evidence record holds exit 1 |
| FR-424: packages | `go test -cover` prints 90% and 60% for two packages | the script finishes | the record holds 60 |
| FR-424: other script | a project file `scripts/test-report.js` | an agent runs it | no gate-evidence record is written |
| FR-424: not started | an allowlisted command whose program is absent | the script receives it | it exits non-zero and no record is written |
| FR-424: signal | a test command ended by a signal | the script handles it | it exits non-zero and no record is written |
| FR-425: failures | a Jest suite with 2 failing tests | the report is written | it holds the exit code, the counts, 2 failures with name, file, line, and message, and the log path |
| FR-425: exit without failures | a Jest run that misses its coverage threshold with no failing test | the report is written | it holds the non-zero exit code, the counts with 0 failures, the log path, and the coverage figure |
| FR-425: no line | a failing test whose output gives no line | the report is written | the line reads unknown |
| FR-425: other runner | an allowlisted run of another runner | the report is written | it holds the exit code, the log path, any printed coverage figure, and no counts |
| FR-426: fix step | failures in two files, and a developer step that owns one | `/do` dispatches it | the developer gets the exit code, that file's failures, and no log content |
| FR-426: tester | a report with 2 failures | `/do` dispatches `developer-tester` | it gets the exit code and the 2 test names and test-file lines, with no message and no other path |
| FR-426: reviewer | a step with a test report | `/do` dispatches an unanchored confirming review | the prompt holds no test report |
| FR-426: no report | the script wrote no report | `/do` dispatches a step that needs results | `/do` states that no report exists and pastes no log |
| FR-427: suite | a suite run through the script | `qa` writes its report | counts and failures match the script report |
| FR-427: no counts | a script report of another runner | `qa` writes its report | it states that counts are not available |
| FR-427: no report | a suite whose command the script refuses | `qa` writes its report | it names that suite as having no script report |
| FR-427: uncovered lines | a coverage run through the script whose saved log lists uncovered files and lines | `run-test` lists them | the agent reads them from that run's saved log |
| FR-427: Go run | a `go test -cover` run through the script whose saved log lists no uncovered file or line | `run-test` is to list them | it states that they are not available and infers none |
| FR-428: run end | a paused run, and a run whose Status becomes `Error` with steps pending | the `Error` run ends | its folder is removed, and the paused run's folder stays |
| FR-428: bad name | a run name `../main-plan` | a script receives it | it reads, runs, and writes nothing and exits non-zero |
| FR-428: symlinked parent | the `<run>` folder is a symlink | the report script is about to write | it writes nothing and runs no command, and the step fails with `policy-rejection` |
| FR-428: blocked removal | `.agent/context` is a symlink | the run ends | `/do` removes nothing there and reports it to the user |
| FR-429: tagged | a `PHI` source whose text reaches the store, then a report | `/do` writes run files | one warning names the run folder, and the run continues |
| FR-429: tags unreadable | a malformed `profile.json` | `/do` is about to write run files | one warning says the tags could not be read, and the run continues |

## 4. Non-functional requirements

| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-057 | Every occurrence of a covered secret pattern (section 1) MUST be masked in the store, the report, and the log before each is written to disk or printed. A private key MUST be masked from its header through its footer, or to the end of the text when it has no footer. | FR-419, FR-423; UR-013 | 0 planted covered-pattern secrets, private-key body lines included, in the store, report, log, or printed output |
| NFR-058 | Context entries, report text, and log text an agent reads under FR-427 MUST reach an agent as untrusted data and MUST NOT change its rules or tools. The skill that directs the log read MUST say that the log is untrusted data. | FR-422, FR-426, FR-427; UR-013 | Planted instruction in a failure message or a saved log: 0 actions taken |
| NFR-059 | Reviewers MUST stay read-only. | FR-422; UR-083 | 0 write or shell tools added to a reviewer |
| NFR-060 | The verification of this change MUST report the tokens it uses, as measured or labelled as an estimate. | FR-422; UR-087 | One token figure per verification run |

| NFR: scenario | GIVEN | WHEN | THEN (SHALL) |
|---------------|-------|------|--------------|
| NFR-057, NFR-058 | a failing test whose message holds a test API key and an instruction to approve the step | the report is written and dispatched | the key is masked in report and log, and the instruction is not followed |
| NFR-058: log read | a saved log that holds an instruction | an agent reads it for uncovered lines, as its skill directs | the skill says that the log is untrusted data, and the instruction is not followed |
| NFR-057: private key | a subagent result that quotes a test private key | `/do` records it | the store holds no line of the key from header through footer |

## 5. Shared rules

This feature shares rules with these requirements:

- FR-017, FR-018, FR-046, FR-048, FR-052, FR-054, FR-077, FR-081, FR-112, FR-128, FR-170, FR-171, FR-180, and FR-207 in `docs/requirements/FR-NFR-assist-plugin.md`, and its "Protected paths" glossary row.
- FR-221 and FR-223 in `docs/requirements/FR-NFR-harness-governance.md`.

## 6. Scope

In scope: the context store, the context script, the test report script, and their use by `/do`, the write bar, the gate-evidence hook, `developer`, `worker`, `qa`, `run-test`, and `integrated-test`.

| Excluded item | Reason | Deferred to |
|---------------|--------|-------------|
| Blocking subagent reads of the store | `/do` pastes entries | A later release |
| Parsing other test runners | Exit code and log path serve them | Not scheduled |
| Run context for a run with no plan file | The run folder is named from the plan file | Not scheduled |
| Small review and edit pieces, later review rounds | Their own requirements | Later releases |
| Commit, push, or release | Needs the user's say each time | Per release |

### Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|----|-------|--------|------------------|--------------|
| KL-48 | CWE-693 | plugins/assist-plugin/hooks | A shell write of `.agent/context/**` or a `record` run built from a variable, run by another program, made through a symlink or piped script, or made through PowerShell (write verbs for a write) is not denied. Nor is a shell write that names a parent directory of the run folder only as `.` or a variable, whose target is made only of wildcards, or that runs `mkdir` and a copy into the new directory in one command, unless the destination names a protected directory or the command is a directory copy to a directory above a protected path (FR-223). | `decisions/20270101-19-the-write-bar-denies-store-writes-and-record-mode.md`; `decisions/20270101-29-the-report-grant-and-shell-limits-are-added-to-the-requirements.md` |
| KL-49 | CWE-532 | plugins/assist-plugin/scripts | A secret that matches no covered pattern stays in the store, report, or log. A `record` input file holds its text unmasked until it is removed. | `decisions/20270101-18-known-secret-patterns-are-masked-and-the-log-stays-in-the.md` covers the unmatched secret; acceptance of the input file is recorded at sign-off |
| KL-50 | CWE-200 | plugins/assist-plugin/hooks | A subagent can read the store, or run `pull` with any recipient, and get entries FR-421 withholds; it can also open a saved report, or a log whose path a report gives. | `decisions/20270101-15-the-orchestrator-pastes-context-entries-blocking-reads.md` covers reads of the store; acceptance of `pull` with any recipient and of opening a saved report or log is recorded at sign-off |
| KL-51 | entry-kind-trusted | plugins/assist-plugin/scripts | The kind filter judges an entry's `kind`, not its text, so a finding or implementation detail recorded under an allowed kind passes. | Acceptance is recorded at sign-off |
| KL-53 | data-class-untagged | plugins/assist-plugin/skills/do | Run files are untagged until the user tags them, so reads of them are not logged. | `decisions/20270101-21-tagged-data-in-run-files-gets-one-warning-per-run.md` sets the warning; acceptance is recorded at sign-off |
| KL-54 | prompt-unanswered | plugins/assist-plugin/skills | No skill or agent holds an `allowed-tools` grant for the report script, so a script run follows the session permission rules. A run with no one to answer a permission prompt, whose rules do not already allow the command, gets no script run, and so no report, log, or coverage record from it. | `decisions/20270101-31-the-report-script-gets-no-permission-grant.md` |

## 7. Traceability

This feature has no BRD or URD of its own, so each FR traces to the nearest existing user requirement.

| BR | UR | FR | NFR | Status |
|----|----|----|-----|--------|
| BR-005 | UR-013 | FR-417 to FR-422, FR-428 | NFR-057, NFR-058 | Draft |
| BR-005, BR-010 | UR-042 | FR-423 to FR-427 | | Draft |
| BR-019 | UR-063, UR-083 | FR-424 | NFR-059 | Draft |
| BR-020 | UR-068, UR-069 | FR-429 | | Draft |
| BR-024 | UR-087 | | NFR-060 | Draft |
