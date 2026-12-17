# Scoped review: known limitations and finding marks held in context

Source: decisions/20261217-02-scoped-review-known-limitations-held-in-context.md (new)

Decision: /do reads the feature's known-limitation records once at Preflight, before any write-capable subagent runs, and keeps the parsed list (id, class, anchor, supersedes) in its own context; each record /do writes in the run is added to that list, and the known-limitations wrapper is built from the list only. The finding marks are built from /do's context copy; the plan file's Out of scope and round-row marked fields are copies /do writes but never reads to build a prompt. The section-source check against /do's context copy of the approved hashes stays. The Preflight part (d) snapshot, the Review-field list of written record hashes, and the legacy-log baseline clause are removed. When the context copy is lost (for example after a compaction), /do re-reads the records and asks the user one question listing them by citation only, keep or drop, where no answer means drop; marks it cannot recall are left out. Chosen after the step 4a Security design pass found that trust anchored on stores writable after Preflight caused the repeated fix-induced findings; the user preferred this over showing matches openly or protecting the stores.

Known limitations accepted: a feature record already on disk at Preflight is trusted as read; after a context loss the user gets one keep-or-drop question; a record the user edits by hand during a run takes effect in the next run.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
