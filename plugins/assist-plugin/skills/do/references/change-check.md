# Change check

### Change check

Chain steps write documents only, but a step can touch other paths, and fsa-write-bar judges a subagent `Bash` write only to its protected paths (see the Dispatch section of dispatch.md for the limits). Its other limits, as the hook states them: it denies every subagent's Write, Edit, MultiEdit, and NotebookEdit calls on `.agent/main-plan/**` and `DECISIONS.md`; it bars requirements-gatherer and solutions-architect from dot paths, `CLAUDE.md`, `CLAUDE.local.md`, and `AGENTS.md`; its mermaid rule lets `mmdc` read only `.mmd` input and write only `.svg`, `.png`, or `.pdf` output under `specs/` or `<dir>/specs/`, as a relative path or an absolute path under `<root>`; and task-planner may write only a `task-plan-*.md` directly under `docs/task-plans/`. The status output and the content hashes cover the files that steer the agents: presence alone misses an edit to an existing ignored file such as `.claude/settings.local.json`, so a changed hash counts as a change.

When the project is a git repo and Preflight recorded no `(git failed)` marker, take the same snapshot against `<root>` (to new scratchpad files), hashing the same files as the window's baseline, including the Writes-matching document hashes added when the chain step's window opened, so an untouched pre-existing document reads as unchanged and cannot pass artifact validation, and compare it with the baseline whenever a document-chain step leaves `in_progress` or `waiting-user` for any reason: Done after its gate, Error, no valid block, a gate that ends `returned`, the NeedsInput relay limit, or a stop returning it to `pending`. Compare again before DocSignOff, and once more before Display on a stop. Before each comparison, re-hash the baseline files and compare with the sha256 values kept in context: a subagent can overwrite a snapshot file, so a snapshot-file mismatch is an unexpected change under the attribution rules below, and every `Build: yes` step is held. If /do lost those hashes (for example after context compaction), treat the check as failed the same way: lost hashes also count as an unexpected change and hold every `Build: yes` step. With exactly one step run since the last snapshot, that step fails with `policy-rejection`, the mismatch is named in its **Done** field, and the Failed steps rule skips the task plan step and every `Build: yes` step, so no sign-off is asked. With several steps run, no step is blamed and DocSignOff shows an "unexpected change" row. Compare with `diff` or `comm` on the sorted files, bring at most 50 changed lines into context plus a count of the rest, and treat a larger set as an unexpected change to list by count. Then make the new snapshot the baseline.

**Refresh after /do's own writes.** Every comparison and refresh uses the same `<root>`. Just before each /do write to `<root>/DECISIONS.md` during Dispatch, compare the file's hash with the baseline; a mismatch is an unexpected change, reported and not absorbed. The window runs from the Preflight baseline to the end of the run, DocSignOff included. The appends at Approve (decisions, the waiver, the root note) come before the baseline exists and compare nothing. Then write and refresh. After each /do write to the plan file or to `DECISIONS.md` during Dispatch (a Status update, a NeedsInput answer recorded in `DECISIONS.md`, a sign-off timestamp), and after each /do write or removal under `<root>/.agent/pr-review/` for a PR review (Cleanup included), refresh that file's status line and, for `DECISIONS.md` and the PR review files, its hash in the baseline, so /do's own writes are never attributed to a step.

A known-limitation record write (see decision-records.md, Known-limitation records) refreshes the baseline the same way, and the record is never charged to the gated step.
In the per-decision layout, just before the write, compare the hash of `<root>/decisions/index.md` with its part (c) baseline entry (Preflight records one when the file exists); a mismatch is an unexpected change, reported and not absorbed.
Then write the new decision file, regenerate `decisions/index.md`, and refresh the baseline for the new file and the regenerated index.
In the legacy layout, compare the log file's hash as above, append the entry, and refresh.
The check then reports no unexpected change for the record, and the gated step, a chain step included, does not fail for it.

**Merge, citations, moves, and run files.** In the code-review-delta chain, `/do` takes a new snapshot after a merge, and the change is checked against it.
After each citation replacement or removal, history row, plan move, and design reference deletion that `/do` makes ([current-state.md](current-state.md)), `/do` refreshes the baseline for those paths, so none is charged to a step.

**Generated requirements JSON (FR-383).** `render-requirements.js` is the one writer of `requirements-<slug>.json`, and only the main-session `/do` runs it (see dispatch.md, "Requirements renderer and consistency check").
Right after each run, `/do` refreshes the baseline status line for the JSON path, and its content hash when the baseline holds one.
The write is then an expected change attributed to `/do`, not to the gated step.
`/do` never hunk-checks or restores the renderer's JSON.

- A changed path is expected when it matches the Writes of a step that ran since the last snapshot. Anything else is an **unexpected change**.
- Chain steps run one after another, so when exactly one step ran since the last snapshot, an unexpected change is attributable: that step fails (or stays failed) with `error_class` `policy-rejection` and the path in its **Done** field, and the Failed steps rule applies (later chain steps and build steps are `skipped`, so no sign-off is asked).
- When several steps ran since the last snapshot (for example a write step beside the chain) or the change cannot be tied to one, list the path in the DocSignOff table as "unexpected change", and in Display if the run ends without sign-off.
- Never revert, delete, or restore a path the check flagged as an unexpected change. The user decides.
  The one restore `/do` makes is a fix pass's own snapshot after a rejected hunk (see Fix-pass snapshot and hunk rejection below).
- Known limits: a tracked or untracked file already modified at the baseline shows no further change in the status output (only the hashed file groups catch content edits); an ignored file outside `.claude`, `CLAUDE.md`, and `AGENTS.md` is not seen; an ignored directory collapses to one line; a step that commits or stashes hides its changes; a submodule shows as one line; and Bash writes by a step are caught only when they change these snapshots.
- In a non-git project, or when Preflight recorded `(git failed)`, the check does not run; the skipped marker is already recorded at Preflight.

### Fix-pass snapshot and hunk rejection

This check differs from the status and hash baseline above, which finds changes to paths no step may write.
It compares the hunks of one fix pass with the findings the gate reported, and the required sites with the hunks.
It applies to every fix pass at every gate: build and non-build steps, documents and code (FR-380).
Spec: spec-orchestration-dispatch Req 20 (FR-320, FR-380); spec-orchestration-review-gates Req 36.

**Snapshot.**

- Before each fix pass, `/do` copies each existing file the pass may change (the files matching the step's Writes, and any other file the fix prompt names, such as a test path routed to `developer-tester`): `cp -- '<file>' '<snapshot>'`.
  Every pass takes a new snapshot, not only the first write.
- Before each dispatch of a chain step, `/do` copies each existing document that dispatch names for review or update the same way.
- The snapshot goes under the session scratchpad directory, or under `'<root>/.agent/change-check/doc-snapshots/'` when the session has none.
  In the second case `/do` runs the snapshot guard first (see symlink-guards.md) and starts the write command with `rm -f --` of the snapshot file.
  A non-zero guard exit ends the run in `Error(policy-rejection)`, as for the baseline snapshots.
- `/do` keeps the sha256 of each snapshot file in context.
  Before any restore it hashes the file again, and a mismatch is an unexpected change: nothing is restored and the step fails with `policy-rejection`.
- A dispatch with no reported finding behind it (a first write, a merge of an unmerged document, a re-run after DocSignOff Edit, or a class-test dispatch) is snapshotted only and runs no hunk check, because no finding exists to define an allowed hunk.
  A file that does not exist yet has nothing to snapshot.

**Compare.** After a fix pass returns `Done`, and before the next review pass, `/do` runs `diff -U0 -- '<snapshot>' '<file>'` for each snapshotted file and reads the hunk headers `@@ -a,b +c,d @@`.

- The old range of a hunk is lines `a` to `a+b-1` of the snapshot.
  A pure insertion (`b` is 0) has the old range `a` to `a+1`.
- A finding of this pass covers the line range it cites, taken as `file:line` or `file:first-last` relative to `<root>`, widened by 3 lines on each side (PROVISIONAL default, to be tuned with data).
  A finding also covers the range of each class instance it lists by a `file:line` or `file:first-last` citation, widened the same way.
  A finding that cites a file with no line covers the whole file.
  A required site taken from a consistency-check line covers its line, widened the same way.
  Only the findings and required sites the fix prompt carried count; findings of earlier passes cover nothing.
- A searched site (see fix-phase-rules.md, Required sites) covers nothing until the reviewer confirms it.
  A hunk that only an unconfirmed searched site covers is pending: `/do` keeps the file and its snapshot, and the re-review prompt asks the reviewer to confirm or reject the site.
  A confirmed site covers the hunk. A rejected site, or one the report does not mention, makes the hunk a rejected hunk.
- A hunk is covered when its old range overlaps a covering range in the same file.
  A hunk no range covers is covered too when it lies in the rewritten document (its design reference included) or its history file, inside the step's Writes, and every added and removed line of it is one of the kinds below. `/do` reads both sides of the hunk, as data, to decide this.
  A covered change is a change of this pass that a covering range covers, or the restoring of a `missing` item.
  The kinds: a line of an item restored because a `missing` line of the `<loss-findings>` block of the change prompt or the fix prompt names it; the history row or removed text of a covered change of the same pass; the document's Status line, when its new value is `Review` or `Draft`, or its Requirement refs line; the removal or re-pointing of a citation of an item the change removed or renamed; the move of that document's Revision history table to its history file; and a Known limitations section that the document rules require and that was missing.
  Blank lines and the heading of a section named here count with it.
  A citation in any other file is not the fixing agent's to change: the agent lists it under `out_of_scope`, and `/do` or a planned step changes it as current-state.md, Citations, states.
  Any other hunk that is not pending is rejected.
- A file the fix pass created is covered when a finding requires a new file or names it, or when it is the history file of a covered change or receives the rewritten document's moved Revision history table (inside the step's Writes).
  Any other new file is an unexpected change, and `/do` never deletes it.
- `/do` brings at most 50 hunk headers into context.
  A diff with more hunks counts as a rejected hunk.

**Listed instances with no hunk.** The same comparison runs the other way.
The listed instances are those each finding lists and every required site (from the check or the search) inside the Writes.
An instance that no hunk overlaps, and for which the fixing agent's final message gives no reason, is missed: `/do` reports it by `file:line` in the step's Review field and in chat, and names it in the re-review prompt.
The report rejects no hunk and adds no iteration.

**Outcome.**

- No rejected hunk: `/do` keeps the files and goes on to the review pass.
- A rejected hunk: `/do` restores each snapshot of a file with a rejected hunk (`cp -- '<snapshot>' '<file>'`) and counts one review iteration of the gate against the cap of 10 (see review-protocol.md, Exhausting a gate).
  Then `/do` re-dispatches the fix pass once, with a prompt that names each rejected hunk by `file:line` citation only, never by text, and says that lines outside the cited findings are not to change.
  The iteration for the rejection stands for the re-dispatched pass, so the re-dispatch adds no second count.
- The re-dispatched pass is snapshotted and compared the same way.
  A second rejection restores again and counts again, and so on until the cap.
- At the cap, a gate that stands at 10 after the restore runs no round beyond the passes the chosen option names and takes the four choices of FR-359 of "Exhausting a gate", as for any gate at the cap.
  A gate at iteration 9 with a rejected hunk stands at 10 and escalates after the restore.
- A rejection adds no approval and clears none: the approval count follows `countApprovals` only.
- A `cp` that fails, on the snapshot or on the restore, fails the step with `policy-rejection` and names the path in **Done**.
- In a non-git project the baseline check does not run, but this check needs no git and still runs.
