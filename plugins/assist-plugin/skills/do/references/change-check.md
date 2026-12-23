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

- A changed path is expected when it matches the Writes of a step that ran since the last snapshot. Anything else is an **unexpected change**.
- Chain steps run one after another, so when exactly one step ran since the last snapshot, an unexpected change is attributable: that step fails (or stays failed) with `error_class` `policy-rejection` and the path in its **Done** field, and the Failed steps rule applies (later chain steps and build steps are `skipped`, so no sign-off is asked).
- When several steps ran since the last snapshot (for example a write step beside the chain) or the change cannot be tied to one, list the path in the DocSignOff table as "unexpected change", and in Display if the run ends without sign-off.
- Never revert, delete, or restore a path the check flagged as an unexpected change. The user decides.
  The one restore `/do` makes is a chain document's own snapshot after a rejected hunk (see Chain-document snapshot and hunk rejection below).
- Known limits: a tracked or untracked file already modified at the baseline shows no further change in the status output (only the hashed file groups catch content edits); an ignored file outside `.claude`, `CLAUDE.md`, and `AGENTS.md` is not seen; an ignored directory collapses to one line; a step that commits or stashes hides its changes; a submodule shows as one line; and Bash writes by a step are caught only when they change these snapshots.
- In a non-git project, or when Preflight recorded `(git failed)`, the check does not run; the skipped marker is already recorded at Preflight.

### Chain-document snapshot and hunk rejection

This check differs from the status and hash baseline above, which finds changes to paths no step may write.
It compares the hunks of one chain document with the findings the gate reported, and it applies to chain documents only.
Spec: spec-orchestration-dispatch Req 20 (FR-320).

**Snapshot.**

- Before each dispatch of a chain step or of a fix pass on a chain document, `/do` copies each existing document that dispatch names for review or update: `cp -- '<document>' '<snapshot>'`.
- The snapshot goes under the session scratchpad directory, or under `'<root>/.agent/change-check/doc-snapshots/'` when the session has none.
  In the second case `/do` runs the snapshot guard first (see symlink-guards.md) and starts the write command with `rm -f --` of the snapshot file.
  A non-zero guard exit ends the run in `Error(policy-rejection)`, as for the baseline snapshots.
- `/do` keeps the sha256 of each snapshot file in context.
  Before any restore it hashes the file again, and a mismatch is an unexpected change: nothing is restored and the step fails with `policy-rejection`.
- A dispatch with no reported finding behind it (a first write of a chain document, or a re-run after DocSignOff Edit) is snapshotted only and runs no hunk check, because no finding exists to define an allowed hunk.
  A document that does not exist yet has nothing to snapshot.

**Compare.** After a fix pass on a chain document returns `Done`, and before the next review pass, `/do` runs `diff -U0 -- '<snapshot>' '<document>'` for each snapshotted document and reads the hunk headers `@@ -a,b +c,d @@`.

- The old range of a hunk is lines `a` to `a+b-1` of the snapshot.
  A pure insertion (`b` is 0) has the old range `a` to `a+1`.
- A finding of this pass covers the line range it cites, taken as `file:line` or `file:first-last` relative to `<root>`, widened by 3 lines on each side (PROVISIONAL default, to be tuned with data).
  A finding also covers the range of each class instance it lists by a `file:line` or `file:first-last` citation, widened the same way.
  A finding that cites a file with no line covers the whole file.
  Only the findings the fix prompt carried count; findings of earlier passes cover nothing.
- A hunk is covered when its old range overlaps a range a finding covers in the same file.
  Any other hunk is rejected.
- `/do` brings at most 50 hunk headers into context.
  A diff with more hunks counts as a rejected hunk.

**Outcome.**

- No rejected hunk: `/do` keeps the document and goes on to the review pass.
- A rejected hunk: `/do` restores each snapshot of a document with a rejected hunk (`cp -- '<snapshot>' '<document>'`) and counts one review iteration of the gate against the cap of 10 (see review-protocol.md, Exhausting a gate).
  Then `/do` re-dispatches the fix pass once, with a prompt that names each rejected hunk by `file:line` citation only, never by text, and says that lines outside the cited findings are not to change.
  The iteration for the rejection stands for the re-dispatched pass, so the re-dispatch adds no second count.
- The re-dispatched pass is snapshotted and compared the same way.
  A second rejection restores again and counts again, and so on until the cap.
- At the cap, a gate that stands at 10 after the restore runs no round beyond the passes the chosen option names and takes the four choices of FR-359 of "Exhausting a gate", as for any gate at the cap.
  A gate at iteration 9 with a rejected hunk stands at 10 and escalates after the restore.
- A rejection adds no approval and clears none: the approval count follows `countApprovals` only.
- A `cp` that fails, on the snapshot or on the restore, fails the step with `policy-rejection` and names the path in **Done**.
- In a non-git project the baseline check does not run, but this check needs no git and still runs.
