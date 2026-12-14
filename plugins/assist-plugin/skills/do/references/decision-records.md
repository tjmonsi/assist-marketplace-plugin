# Decision records

An architectural decision is a choice that binds later work: technology, structure, interface, data model, or policy. Step edits, model overrides, and scheduling answers are not architectural. Whenever the user makes one (at Clarify, PlanApproval, DocSignOff, a NeedsInput relay, or the Skip spec-first waiver):

1. Record it under `## User Decisions` in the plan file.
2. Before the user approves, keep it in the plan only. A cancelled or edited plan must write no decision record.
3. At Approve, write the architectural decisions recorded so far (see Where a decision goes). Write each later decision (a NeedsInput answer) when it arrives.

Each record carries the decision and the plan file path; its date is in the id (per-decision files) or the heading (the legacy log). The decision text follows the never-quote rule under Clarify: /do's wording of the chosen option plus citations, never document text.

## Where a decision goes

Layout in effect: `<root>/decisions/index.md` exists, or `<root>/DECISIONS.md` does not exist (see Project root for `<root>`).
Check with Glob; it reads file names only.

- Layout in effect: write a per-decision file (below). `DECISIONS.md` is frozen and is never written again.
- `DECISIONS.md` exists and `decisions/index.md` does not (the one-time migration has not run): append to `DECISIONS.md` as the legacy form below shows, so the plugin can ship before the migration run.

## Per-decision files

Each decision is one file, `<root>/decisions/<id>.md`.

- The id is `YYYYMMDD-NN-<slug>`.
- `YYYYMMDD` is today's date.
- `NN` is the highest two-digit number already used for that date in `decisions/`, plus one, or `01` when none is used. Find it with Glob on `<root>/decisions/<YYYYMMDD>-*.md`.
- `<slug>` is the lowercase heading with each run of non-alphanumeric characters turned into one hyphen, no leading or trailing hyphen, at most 60 characters, cut on a hyphen.
- Write the file with Write. The id is new, so the file does not exist; if Glob shows it does, take the next `NN`. Never use Edit on a file under `decisions/`.
- Write the heading and the source line the generator uses for a run-time decision, then the decision and plan lines.

```markdown
# Use opaque session tokens

Source: decisions/20261012-01-use-opaque-session-tokens.md (new)

Decision: Sessions use opaque tokens stored server-side; no JWT.
Plan: .agent/main-plan/plan-auth-20261012.md
```

- Regenerate the index in the same step: `node ${CLAUDE_PLUGIN_ROOT}/scripts/migrate-decisions.js index --root <root>` (the plugin-root value is stated under Dispatch in SKILL.md).
- The index lists every decision file, one row each, and is the one file in `decisions/` that is overwritten.
- A non-zero exit from the generator is reported to the user; the decision file stays as written.
- Readers find a decision through `decisions/index.md`, then open the named file.

## Append-only rules

- An existing decision file is never modified. This is a behavior rule; no hook checks it.
- A correction or reversal is a new decision file that names the earlier id on its Decision line.
- `DECISIONS.md` is frozen once the layout is in effect: never Edit, Write, or append to it, and never reformat it.
- Existing `DECISIONS.md:N` citations stay as they are and keep resolving; a new citation names `decisions/<id>.md`.
- Only the main session writes `decisions/**`. `fsa-write-bar` denies every subagent a write there, so a subagent reports a decision in its result and `/do` records it.
- The one-time migration is run by `/do` or the user with `migrate-decisions.js extract --root <root>`; it writes one file per legacy entry, each with a `Source: DECISIONS.md:A-B` line, and the index.

## Legacy append (migration not yet run)

Add entries with the Edit tool, at the end of `DECISIONS.md`. The file is append-only: never edit or remove an earlier entry.

```markdown
## 2026-10-12: Use opaque session tokens

Decision: Sessions use opaque tokens stored server-side; no JWT.
Plan: .agent/main-plan/plan-auth-20261012.md
```

## Root notes (FR-188)

When SpecGate recorded that a listed requirements or task-plan path came from an old root pattern, Approve writes a plain note for that document type; a cancelled or edited plan writes nothing. SpecGate reads no text for this. At Approve, for each such type, immediately before the write, run a Grep with output mode `count`, using only the note title for that type, anchored after the date prefix (the heading form is `## YYYY-MM-DD: <title>`):

- requirements: `^## [0-9]{4}-[0-9]{2}-[0-9]{2}: Requirements kept at the repository root\r?$`
- task plans: `^## [0-9]{4}-[0-9]{2}-[0-9]{2}: Task plans kept at the repository root\r?$`

Grep `<root>/DECISIONS.md` with that pattern.
When `decisions/index.md` exists, also Grep it with the index-row form of the same title, which holds the title between pipes:

- requirements: `\| [0-9]{4}-[0-9]{2}-[0-9]{2} \| Requirements kept at the repository root \|`
- task plans: `\| [0-9]{4}-[0-9]{2}-[0-9]{2} \| Task plans kept at the repository root \|`

Use the match counts and no heading text. A total above 0 skips the note for that type; no other heading is read, and heading text triggers nothing. A total of 0 writes one note headed with that title, whose Decision line says the project keeps those documents at the repository root and does not move them unless the user asks. Where it is written follows Where a decision goes: a per-decision file when the layout is in effect, an appended entry otherwise. The note holds no `Location:` line and no path or pattern for any tool, and no later search reads it. The files stay in place; a move happens only when the user asks, shown as its own step at PlanApproval. The append runs before Preflight takes the change-check baseline, so the baseline already holds it. A per-decision file write runs at the same point.
