# spec-current-state

## Metadata

| Field | Value |
|---|---|
| **Feature** | Documents and code state only what is current |
| **Parent feature** | spec-orchestration.md |
| **Sub-features** | spec-current-state-checks.md |
| **Requirement refs** | FR-399 to FR-405, FR-407 to FR-410, FR-412, FR-413, FR-415, FR-416, NFR-055, KL-45 to KL-47; UR-006, UR-013, UR-036, UR-068, UR-069, UR-082 |
| **Feature type** | Policy and tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

Current documents and code hold only what is true now; history lives in records.
A change rewrites old text in place; a document that still holds a Change Log is merged, and read, by one set of rules.
Two advisory scripts list what a merge may have lost and which change markers are left over.
[spec-current-state-checks.md](spec-current-state-checks.md) specifies them.

The terms are those of section 1 of `docs/requirements/FR-NFR-small-pieces.md`.
An unmerged document is a requirements document, spec, or design reference that holds a `## Change Log` heading.

### Shared names

Plugin paths in this spec are relative to `plugins/assist-plugin/`; `<root>` is the project root that `/do` uses.

| Name | Value |
|---|---|
| Finished-plan folder | `<root>/docs/task-plans/done/` |
| Records folder | `<root>/docs/records/` |
| History file | `<folder of the document>/revision-history/<document file name>` |
| Loss check | `scripts/check-merge-loss.js` |
| Marker check | `scripts/check-change-markers.js` |
| Merge rules | M1 to M8 below; in the plugin they live only in `skills/spec-from-requirements/references/delta-format.md` |
| `/do` mechanics | `skills/do/references/current-state.md` |
| Run files | Under `<root>/.agent/review/`: earlier version `before-<plan slug>-<step id>-<slug>`, sign-off diff `signoff-<plan slug>-<step id>-<slug>.diff`; `<slug>` is the document's relative path with each character outside `A-Za-z0-9._-` replaced by `_` |
| Instruction file | A `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, rules, agent, or skill file, or any other file Claude Code loads as instructions |
| Cleanup report | The report `/do` prints in Cleanup, after the Display reply and not as part of it |

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Document change | `/do`, or a user running a document skill | A requirements document or spec changes |
| Reading | Any build, review, PR review, or audit | A document it reads holds a Change Log |
| Run end | `/do` Cleanup | A task plan may be finished |
| Report | `/do`, `debug`, `researcher` | A dated report is written to a file |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Earlier version | Copy of the document that `/do` keeps (Requirement: Keep the earlier version until sign-off) | File | Base of the loss check and the diff |
| Design reference section | The section of a `design-*.md` file whose heading names the spec | Markdown | Part of that spec's Change Log when an entry points to it |
| Current version and label map | Merge prompts, and the `<superseded-text>` field | Text | The map gives the release of each label that names none, from the changelog (M8) |
| Decision files | Those M7 names | Paths | |

## Behavior

### Requirement: Write changes in place

Whoever changes a current document (an agent or `/do`) SHALL rewrite the affected text where it stands, with no Change Log, delta overlay, ADDED, MODIFIED, or REMOVED listing, or note that something was superseded or used to differ.

**Requirement refs:** FR-399, FR-400, FR-401, FR-403, FR-409

- `delta` edits only the requirements the change names, sets the spec's Status to `Review` until it is approved, and returns the identifiers it added, changed, and removed.
- `create` over an existing spec does the same for the whole file, and moves each requirement it drops to the history file.
- Whoever changes a requirements document or spec adds one row to its history file's table (`Version`, `Date`, `Author`, `Change`), naming the identifiers. A citation-only replacement is a change too: `/do` adds one row to each such document it edits, one per move or change, however many citations it replaced.
- The editor puts only an item whose identifier leaves the document under `## Removed text` in the history file: a heading `### <identifier> (removed YYYY-MM-DD)`, then the old text in a block fenced longer than any fence inside it. A renamed item is not removed.

#### Scenario: Delta on a merged spec

- **GIVEN** a spec with no Change Log and an approved Status
- **WHEN** `/do` changes one requirement of it
- **THEN** the requirement SHALL be rewritten under the same identifier
- **AND** the spec SHALL read `Review` and its history file SHALL gain one row

#### Scenario: Removal with no history file

- **GIVEN** a spec with no history file
- **WHEN** its highest-numbered requirement is removed and a new one is added
- **THEN** the history file SHALL be created with the row and the old text
- **AND** the new requirement SHALL take a higher number than the removed one

### Requirement: Name items by stable identifiers

Tooling and agents SHALL identify an item as this table states and SHALL NOT reuse a removed identifier.

**Requirement refs:** FR-403, FR-409

| Item | Identifier |
|---|---|
| Requirement in a requirements document | Its `FR-`, `NFR-`, `UR-`, or `BR-` id |
| Requirement in a spec | `Requirement N` when the heading has a number, a letter suffix included (`Requirement 1a`), else the heading title |
| Scenario | `<requirement identifier> :: <scenario name>`; two requirements may use one scenario name |
| Known limitations row | Its ID cell |
| Business rule | Its `RULE-` id |

History headings and script output use these forms, as in the heading `### Requirement 4 :: Bound reached (removed 2026-12-31)` and the output line `missing scenario .agent/review/before-auth-3-specs_spec-a.md:171 Requirement 4 :: Bound reached`.

- A trailing status label such as `(Built 1.11.1)` or `(PLANNED (1.12.0))` and a trailing tag such as `[FR-359]` are not part of a name.
- The agent that adds an item numbers it one above the highest in the document, its design reference, and their history files; for requirements documents, in every document and history file of `docs/requirements/`.
- When two Change Log entries added different requirements under one number, the merging editor gives the later one the next free number, with a history row; citations follow Requirement: Keep citations true.
- The agent that renames an item keeps its content, and the history row names the old and the new name.

#### Scenario: Highest number was removed

- **GIVEN** a requirements set whose highest id appears only under `## Removed text` of a history file
- **WHEN** a new requirement is numbered
- **THEN** it SHALL take the next number above that id

### Requirement: Merge a Change Log by one set of rules

The merging editor, and every reader of an unmerged document, SHALL apply rules M1 to M8 to each item (a sentence, list item, table row, scenario, business rule, or diagram label), using only the document, its design reference section, and the files its prompt names.

**Requirement refs:** FR-407, FR-408, FR-413, NFR-055

| Rule | Case | Result |
|---|---|---|
| M1 | Order of entries | By heading date, oldest first; for one date, by position in the file, later is newer. A design reference section has the date of the entry that points to it. A later note inside an entry that corrects or reconciles it is newer than the rest of that entry. Text that states where the current form is wins over both |
| M2 | An entry and the body differ | Each differing part is judged alone. An entry states replaced text in its `Was:` text or its "supersedes" list, and a REMOVED entry states the item it names. Unless folded for it, an item that names a body place (a row, sentence, or diagram node) replaces only the text there that it states as replaced or, when it states none, contradicts. Entries that each replace the result of an earlier one form a chain. While the body matches, in meaning, the replaced text of an entry or of an earlier link, or the result of an earlier link, the entry wins. Otherwise the body wins only when the entry states replaced text for that part or is folded for it; a fold mark counts only for the parts it names. An ADDED item the body already holds in other words is not added again |
| M3 | Two entries differ | The newer wins |
| M4 | An item only one text holds, the body or one entry (a `Was:` text holds none, nor does a part marked as folded into a requirement the body holds) | It stays, even when the rest of that text lost under M2 or M3, unless winning text (won under M2 or M3) removes or contradicts it. An item that winning text contradicts is replaced though nothing names it |
| M5 | A kept item whose requirement is gone, with no REMOVED entry | The order is unclear (M6) |
| M6 | The body contradicts a part for which the entry states no replaced text and names no body place, which is not folded, and which M4 does not settle; or M1 to M5 and M7 give no one answer | Ask the user (Requirement: Ask when the current text is unclear) |
| M7 | An open point, or a point the other rules would ask about, that a decision settles: one the document cites, or one the merge or reading prompt names | Written as decided; M7 applies before M6 |
| M8 | A status label | It reads `Built` if its release is at or below the current version the prompt names, else `Planned (<release>)`. A label naming no release takes one from the changelog, by the prompt's map: a slug or tranche, its listed one; a bare `Draft` or `PLANNED`, the earliest dated on or after its entry's date (outside an entry, the first history date), reading `Built` unasked if all such are current or older. With no single match, M6 asks, once per slug, else once per entry. A label never changes behavior |

A `Now:` text or "supersedes" item written as an addition ("the Was text, plus ...") is composed into the text it names.

Where each part of an entry goes:

| Part | Place after the merge |
|---|---|
| ADDED or MODIFIED requirement | The body's Behavior section, headings at body level (`### Requirement`, `#### Scenario`), number kept |
| Item whose identifier leaves the document (REMOVED, replaced, or contradicted) | Its text under `## Removed text` of the history file |
| Replaced or contradicted text of an item that keeps its identifier | Dropped |
| Known limitations row | The one `## Known limitations` table of the spec; for one ID the newer row wins |
| Traceability row | The one Traceability table, by requirement id; the section cell names the requirement, not the entry |
| Business rule, output row, error row, diagram change | The body section that owns it |
| Requirement ids of the entry | The Requirement refs field |
| Source, reason, sign-off, file list, and direct-edit notes | Dropped; a rule stated only there goes to its requirement |
| Citation of a Change Log entry | The requirement identifier |

The merging editor adds one history row that names the merged entries by date, then removes the Change Log and the spec's design reference section; a table row that points to that section goes with it, the other sections keep their numbers, and `/do` deletes a design reference whose last section is removed.

#### Scenario: Body older than the entry

- **GIVEN** a body statement equal in meaning to the `Was:` text of an entry
- **WHEN** the document is merged
- **THEN** the body SHALL hold the entry's `Now:` text, or that of the newest entry of its chain

#### Scenario: Body newer than the entry

- **GIVEN** an entry with a `Was:` text, a body statement that matches neither it nor any earlier link of its chain, and a scenario only that entry holds
- **WHEN** the document is merged
- **THEN** the body statement SHALL stay as it is
- **AND** the scenario SHALL be added to the body, unless the body contradicts it

#### Scenario: Scenario replaced under another name

- **GIVEN** a newest entry whose `Was:` text the body statement matches, and a body scenario that contradicts its `Now:` text and a differently named scenario it adds for the same case
- **WHEN** the document is merged
- **THEN** the body SHALL hold the new scenario only, and the old text SHALL be in the history file

#### Scenario: Contradiction with no replaced text

- **GIVEN** a body sentence and an entry that contradict each other, where for that sentence the entry states no replaced text, names no body place, is not folded, and no winning text contradicts it
- **WHEN** the document is merged
- **THEN** neither SHALL be dropped, and the editor SHALL ask which is current

### Requirement: Ask when the current text is unclear

When M6 applies, or a rewrite cannot tell which of two texts is current, the editor SHALL end in `NeedsInput` with one question per unclear item, and `/do` SHALL ask the user.

**Requirement refs:** FR-407

- An unmerged document stays exactly as it was until every one of its questions is answered: no partial merge. `/do` may still re-point citations inside it that point elsewhere.
- In a document with no Change Log, the editor keeps both texts of the unclear passage and finishes the rest of the rewrite.
- `/do` records each answer, to a merge's or a build's question, as a decision at the project's current append target (`decisions/<ID>.md`, or `DECISIONS.md` where it exists and `decisions/index.md` does not). The decision names the document's path and the item.
- Every later prompt that reads or merges that document names the decision, in a later run or session too: whoever writes the prompt finds it by searching the decision records for the path.
- Until a question is answered, a builder that needs the text asks the user, and a reviewer reports it unresolved.

#### Scenario: One spec of a shared design reference waits

- **GIVEN** a design reference with sections of six specs, one of which waits on an answer
- **WHEN** the other five are merged
- **THEN** their sections and table rows SHALL be removed
- **AND** the waiting spec, its section and table row, and the file SHALL stay, and the marker check SHALL report them

#### Scenario: Build after one of two answers

- **GIVEN** an unmerged spec with one merge question answered and one open
- **WHEN** a build in a later session reads it
- **THEN** its prompt SHALL name the decision, and the build SHALL use the answered text
- **AND** the spec SHALL stay unchanged

### Requirement: Read an unmerged document by the merge rules

An agent that reads an unmerged document SHALL act on the result rules M1 to M8 give, and SHALL write nothing to it unless its step merges it.

**Requirement refs:** FR-413, FR-409

- Unmerged test: `/do`, or a direct `/pr-review` run itself, searches each requirements document, spec, and design reference that a prompt names for a `## Change Log` heading, and each named design reference for a section heading that names a spec and a Change Log. For each named spec the PR adds or edits, it also counts `+## Change Log` lines in the scratch file, reading no PR text; either match counts.
- When the test matches, that runner puts a `<superseded-text>` field in every build, review, PR review, and audit prompt. It names each unmerged file, says it is unmerged, and gives the current version, the label map (M8), and the absolute paths of the merge rules file and of the decision files M7 needs.
- The field also states that replaced body text is not a finding, that text M6 leaves unclear is reported as unresolved, and that no one edits the document to fix it.
- Only a `delta` or `create` that edits the document under `/do` merges it. A direct edit that is neither does not.
- For the sign-off table and gate prompts, `/do` takes Known limitations rows from the document's one section, and scenario citations from its body. An unmerged document that no step merged also gives the rows of its Change Log tables and the scenarios of its entries.

#### Scenario: Review of an unchanged unmerged spec

- **GIVEN** an unmerged spec that a build does not change
- **WHEN** a reviewer checks the build against it
- **THEN** the prompt SHALL carry the `<superseded-text>` field
- **AND** the reviewer SHALL judge against the merged result and leave the file unchanged

#### Scenario: Project with no Change Logs

- **GIVEN** a project in which no document holds a Change Log
- **WHEN** `/do` runs any change
- **THEN** no prompt SHALL carry the field, no merge or loss check SHALL run, and edits SHALL be in place

### Requirement: Merge before the change, as its own dispatch

When a `delta` or `create` edits an unmerged document, `/do` SHALL first dispatch the merge alone, run the loss check, and only then dispatch the change, under one review gate and one sign-off.

**Requirement refs:** FR-408, FR-410, FR-413

- A `delta` or `create` run outside `/do` on an unmerged document, and a direct `gather-requirements` run that would edit one, writes nothing, stops, and points to `/do`.
- The merge dispatch has no finding behind it, so it is not subject to the uncovered-hunk rejection (FR-320). In the code-review-delta chain, `/do` takes a new change-check snapshot after the merge, against which the change is checked.
- A merged spec's Status reads `Review` until sign-off.
- `/do` runs the loss check after the merge and after every later fix pass on the document until its sign-off is approved, and gives the latest lines, as untrusted data, to the editor and to every reviewer pass, the confirming review included.
- The editor restores each `missing` item or returns a reason for it.
- The reviewer compares the merged document with the earlier version for everything the check does not cover (KL-44).

#### Scenario: Code-review delta on an unmerged spec

- **GIVEN** a code-review finding that changes a `SHALL` in an unmerged spec
- **WHEN** the reduced chain runs
- **THEN** the merge SHALL be a separate dispatch with a loss check and no hunk rejection
- **AND** an uncovered hunk of the following change SHALL be rejected; `skills/do/references/change-check.md` states what covers a hunk

#### Scenario: Direct delta on an unmerged spec

- **GIVEN** an unmerged spec
- **WHEN** a user runs `delta` on it outside `/do`
- **THEN** the run SHALL write nothing and SHALL tell the user to use `/do`

### Requirement: Keep the earlier version until sign-off

Before a run first edits a document that a sign-off will cover and that has no recorded earlier version, `/do` SHALL copy it to its earlier-version run file and record that file's path and hash in the plan file.

**Requirement refs:** FR-408, FR-410, FR-416

- No other document gets a copy. A merged spec's sign-off also covers its design reference and history file, copied the same way.
- A recorded earlier-version path counts only when the file is directly in `.agent/review/` and its name starts with `before-`. `/do` treats any other path as no record, tells the user, and never reads, writes, or removes that file.
- A document has one earlier version between approvals: later steps, fix passes, sign-off edits, and resumed sessions use the recorded one. An approval clears the record, so a later edit in the run takes a new copy.
- `/do` gives every reviewer pass on the document, the confirming review included, the earlier version's path.
- `/do` runs the symlink guard of the Last fix diff file before it writes or removes a run file, and a name already recorded for another path takes a numeric suffix.
- `/do` removes an earlier version, and every plan-file record of it, only on an approved sign-off that covers it (a design reference copy another open sign-off needs stays), or on the yes below. The sign-off diff also goes on Cancel or a failed step.
- After Cancel or a failed step, Display names each kept version and its path for a loss check. A later run that rewrites the document finds its record by document path in the plan files, says so, uses it as its earlier version, and loss-checks it if it holds a Change Log.
- A recorded earlier version that is missing, or has another hash, fails the step with `precondition-failed`, and `/do` names the document. When an ended run recorded it, `/do` instead names the document and asks whether to drop the record and copy the current file: on yes the sign-off says the diff starts from that copy, and on no the step fails.

#### Scenario: Interrupted run resumed in a new session

- **GIVEN** a run interrupted after a document was rewritten
- **WHEN** a new session resumes it
- **THEN** `/do` SHALL use the recorded earlier version and SHALL NOT copy the rewritten file over it

#### Scenario: Earlier version gone

- **GIVEN** a run whose own record names an earlier version that no longer exists
- **WHEN** the step continues
- **THEN** the step SHALL stop, and `/do` SHALL name the document

#### Scenario: Ended run's copy gone

- **GIVEN** an ended run's record of an earlier version that is missing
- **WHEN** a later run is about to edit the document
- **THEN** `/do` SHALL ask whether to drop the record and copy the current file

### Requirement: Warn before writing run files of a tagged document

Before `/do` writes the earlier version or the sign-off diff of a document that `.agent/governance/profile.json` tags `student-record` or `PHI` to a run file that does not carry the document's tag, it SHALL tell the user in one warning that names each such run file, says it is untagged, and asks the user to tag it.
It SHALL also warn before it writes or moves text of such a document to either of exactly two other paths that do not carry the same tag, name that path, and ask the user to tag it: the revision-history file that receives removed text, and a plan moved to `docs/task-plans/done/`.

**Requirement refs:** FR-416, KL-47

- When `.agent/governance/profile.json` exists but cannot be read or is malformed, `/do` SHALL give the same warning for each document it is about to copy into run files, and before each other write or move that this requirement covers, and say that the tags could not be read. An absent `profile.json` gives no warning.
- No warning blocks: `/do` writes or moves the files whether or not the user tags them.
- One run-file warning covers both files, so `/do` gives it once, before the first of the two. It warns again only when it is about to write a run file at a path that no warning named, as when a later run reuses a recorded earlier version and writes its own diff.

#### Scenario: Copy of a tagged document

- **GIVEN** a document tagged `PHI` that a sign-off will cover, and run-file paths that do not carry the tag
- **WHEN** `/do` is about to write its earlier version
- **THEN** one warning SHALL first name the earlier-version and sign-off diff paths, say both are untagged, and ask the user to tag them
- **AND** `/do` SHALL write both files whether or not the user tags them

#### Scenario: Copy when the tags cannot be read

- **GIVEN** a `.agent/governance/profile.json` that exists but is malformed, and a document that a sign-off will cover
- **WHEN** `/do` is about to write its earlier version
- **THEN** one warning SHALL first name the earlier-version and sign-off diff paths, say both are untagged and that the tags could not be read, and ask the user to tag them
- **AND** `/do` SHALL write both files whether or not the user tags them

#### Scenario: Removed text of a tagged document

- **GIVEN** a document tagged `PHI` whose revision-history file does not carry that tag
- **WHEN** `/do` is about to write removed text to the history file
- **THEN** a warning SHALL first name the history file's path and ask the user to tag it
- **AND** the text SHALL be written whether or not the user does

#### Scenario: Finished plan of a tagged document

- **GIVEN** a finished plan tagged `student-record`, and a path under `docs/task-plans/done/` that does not carry the tag
- **WHEN** `/do` is about to move the plan
- **THEN** a warning SHALL first name the new path and ask the user to tag it
- **AND** the plan SHALL be moved whether or not the user does

### Requirement: Show the diff at every sign-off

With each sign-off question on a rewritten document, `/do` SHALL show that document's diff against its earlier version.

**Requirement refs:** FR-410

- `/do` writes `diff -u` output to the sign-off diff run file. A deleted document has `/dev/null` as its new side, and a moved one its new path.
- The question names the file and its added and removed line counts. `/do` prints a diff of at most 200 lines and 16000 bytes in the chat, in a fenced block, and gives a longer one by path with an offer to print it.
- `/do` shows the diff to the user only and puts its text in no agent prompt or question record.
- A document with no earlier version (new, or changed outside a step since its approval) has no diff, and the question says so.

#### Scenario: Code-review delta sign-off

- **GIVEN** a code-review finding that changed a requirement, a spec, and a task plan
- **WHEN** the chain reaches sign-off
- **THEN** each of the three questions SHALL show its own document's diff

### Requirement: Keep citations true

When a change removes a requirement or scenario, merges a Change Log, or moves a file, every citation of it in current documents, tracing markers included and the follow-up requests below excepted, SHALL be removed or re-pointed in the same change: by a plan step in instruction files, code, and tests, and by `/do` in other documents (the editor, in the one it is rewriting).

**Requirement refs:** FR-404, FR-412

| Case | Action |
|---|---|
| The behavior goes too | `developer` removes the code and its citations; `developer-tester` removes the test |
| The behavior stays | The citation names the requirement that owns it; when none does, `/do` asks the user before anything is removed |
| A Change Log entry was merged | The citation names the requirement or section of the body |
| A file moved | The new path replaces the exact old one |
| An item is renamed | The citation takes the new name |

- `/do` never edits a citation in an instruction file, code, or a test. It plans that change as an ordinary step, `developer` for instruction files and code and `developer-tester` for tests, with the plan's approval and that step's review gates.
- In the code-review-delta chain, the `developer` and `developer-tester` steps that follow the sign-off carry these citation changes.
- A citation of this kind that no step of the approved plan covers stays as it is. `/do` lists it as a follow-up request in the Display reply.
- One found in Cleanup, for example after a plan move, also stays as it is. `/do` lists it as a follow-up request in the Cleanup report, and it changes no terminal state.
- `/do` changes citations in other documents with no approval, except for the question in the table. It shows each one in the Display reply, or in the Cleanup report when it made the change in Cleanup.

No one re-points a record (KL-46).
`check-requirements-consistency.js` accepts, in a history file, a citation of an id that a `## Removed text` heading of a history file in the same folder names; the same citation in a current document is still a mismatch.

#### Scenario: Code header cites a merged entry

- **GIVEN** a code header that cites a Change Log entry of a spec
- **WHEN** that spec is merged
- **THEN** the header SHALL cite the requirement in the body

#### Scenario: Citation in an instruction file

- **GIVEN** a rule file and a README that cite a removed requirement whose behavior another requirement now owns
- **WHEN** `/do` plans and runs the change
- **THEN** a `developer` step of the approved plan SHALL re-point the rule file's citation and pass that step's gates, the OWASP for LLM gate included
- **AND** `/do` SHALL re-point the README's citation itself and show it in the Display reply

#### Scenario: Instruction-file citation found in Cleanup

- **GIVEN** a run whose steps are all `completed`, and a finished plan that a rule file and a README cite
- **WHEN** Cleanup moves the plan
- **THEN** `/do` SHALL re-point the README's citation and leave the rule file unchanged
- **AND** the Cleanup report SHALL list the rule file's citation as a follow-up request, and the run SHALL end `Complete`

### Requirement: Review stale text only where the change touches it

Reviewers SHALL treat stale text as in scope when it is about behavior the change alters and stands in a file the change touches, and SHALL withhold other stale text as outside feature scope.

**Requirement refs:** FR-399, FR-402; FR-330, FR-334, FR-353

- The step's producer fixes an in-scope finding of this kind under the normal gate; a PR review run reports it and fixes nothing.
- The rule stands in `rules/feature-scoped-review.md`.

#### Scenario: Stale comment beside the change

- **GIVEN** a change that alters a limit, and in a file it touches a comment with the old limit and another stale comment about something else
- **WHEN** a reviewer reviews it at a `/do` gate
- **THEN** the first comment SHALL be a finding and the second SHALL be withheld

### Requirement: Move a finished task plan when a run closes

In Cleanup, whatever terminal state the run ends in, `/do` SHALL move each task plan of the run that lies directly in `docs/task-plans/` and whose steps are all confirmed built to the finished-plan folder, under the same file name.

**Requirement refs:** FR-405

- A step is confirmed built when a `/do` plan file that names the task plan holds the matching step as `completed`, or when a changelog entry or decision file says the plan's work shipped and the files the step creates exist or a later change removed them.
- With any other step, the plan stays, and the Cleanup report names the step and what is missing.
- The move: run the symlink guard on `docs/`, `docs/task-plans/`, and `docs/task-plans/done/`; create the folder when missing; stop for this file when the target exists; `mv` the file, with nothing staged; re-point the citations that `/do` may change itself (Requirement: Keep citations true); refresh the change-check baseline; write the new path into the plan file, its approved-hash entry included.
- The move, and every citation replacement `/do` makes with its history row, are named write exceptions of `/do`, listed in its Constraints.
- The Cleanup report shows each move, the citations changed for it, the follow-up requests for those left unchanged, and each plan that stayed with the reason.
- `/do`'s task-plan search skips `done/` and still covers root-level `task-plan-*.md`.

#### Scenario: Last steps built in a run that ends Partial

- **GIVEN** a run that builds the last unbuilt steps of a plan in `docs/task-plans/` and ends in `Partial` for another reason
- **WHEN** Cleanup runs
- **THEN** the plan SHALL be in the finished-plan folder
- **AND** the Cleanup report SHALL show the move, and the Display reply SHALL NOT

#### Scenario: Move refused

- **GIVEN** a finished plan whose name already exists in the finished-plan folder, or a folder that is a symlink
- **WHEN** Cleanup runs
- **THEN** the plan SHALL stay, nothing SHALL be overwritten, and the Cleanup report SHALL name the reason

### Requirement: Keep records as written

No agent, and not `/do`, SHALL rewrite the existing content of a record, the generated `decisions/index.md` excepted.

**Requirement refs:** FR-402

- They append only to a history file, or to `DECISIONS.md` where it exists and `decisions/index.md` does not. `/do` may move a finished file in.
- `/do` gives reviewers and builders no record, except a decision that M7 needs and, to a reviewer of a changed document, that document's history file: the step's Writes name it, for checking the row and removed text, not as current truth. A step opens a record only when it writes it, or when the user, its plan, or a gate or lookup that already uses that record names it.

#### Scenario: Answer recorded under the per-decision layout

- **GIVEN** a project that holds `decisions/index.md` and `DECISIONS.md`
- **WHEN** `/do` records an answer
- **THEN** it SHALL write one new file under `decisions/`, and `DECISIONS.md` SHALL stay byte-identical

### Requirement: Write new dated reports to the records folder

Whoever writes a dated report to a file (a `/do` report step, `debug analyze`, `researcher`) SHALL write it to `docs/records/`, and no one edits it after its gate, or the run when it has no gate, ends.

**Requirement refs:** FR-402, FR-415

- `/do` puts the path in the Writes of a report step.

#### Scenario: Root-cause analysis saved

- **GIVEN** a `/debug analyze` run whose report the user wants as a file
- **WHEN** the report is written
- **THEN** it SHALL be in `docs/records/`

## Algorithmic steps

![Path of a document change from request to finished plan](spec-current-state-flow.png)

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Current document | Markdown or code | Holds what is true now |
| History file | Record | Change table and removed text |
| Run files | Files in `.agent/review/` | Removed as Requirement: Keep the earlier version until sign-off states |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| An earlier version cannot be written | The step fails with `policy-rejection`, as for a fix pass | No edit runs without an earlier version |

## Dependencies

[spec-current-state-checks.md](spec-current-state-checks.md), Dependencies, lists them.

## Known limitations

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-45 | uncited-code-behavior | | Code for a removed requirement with no tracing marker is not found by identifier search | Left to the reviewers |
| KL-46 | moved-path-in-record | | A record keeps the old path of a moved file | Records are never rewritten; the file name is unchanged |
| KL-47 | data-class-untagged | plugins/assist-plugin/skills/do | The earlier version and the sign-off diff of a `student-record` or `PHI` document are untagged until the user tags them, as are a history file and a finished plan's `docs/task-plans/done/` path that do not carry the document's tag, so reads of them are not logged. The PHI and FERPA path rules do not recognize an untagged copy used as `--body-file` (content patterns still apply). After Cancel or a failed step, the earlier version stays with no end date. Other untagged copies are not warned: the change-check snapshot, the last fix diff, the requirements JSON, and the history file written by a direct `/spec-from-requirements` or `gather-requirements` run | `/do` warns the user and names each path before it writes or moves the text |
| SKL-44 | plan-finished-by-record | | A plan is taken as built from a plan file, changelog, or decision, not from a new test of each step | Those records are written after the gates; a doubtful plan stays |

## Traceability

[spec-current-state-checks.md](spec-current-state-checks.md) traces FR-408, FR-411, NFR-056, KL-43, and KL-44.

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-399 | Requirements: Write changes in place; Review stale text only where the change touches it | Stale-comment scenario; marker check |
| FR-400, FR-401 | Requirement: Write changes in place | Delta-on-a-merged-spec scenario; skill contract tests |
| FR-402 | Requirements: Keep records as written; Write new dated reports to the records folder | Per-decision-layout scenario; prompt contract tests; review |
| FR-403 | Requirements: Write changes in place; Name items by stable identifiers | Removal and highest-number scenarios |
| FR-404 | Requirement: Keep citations true | Merged-entry, instruction-file, and found-in-Cleanup scenarios; code review |
| FR-405 | Requirement: Move a finished task plan when a run closes | Partial-run and move-refused scenarios; layout test |
| FR-407 | Requirement: Ask when the current text is unclear; rules M6 and M7 | Waiting-spec, two-answers, and no-replaced-text scenarios |
| FR-409 | Requirements: Write changes in place; Name items by stable identifiers; Keep citations true | Skill contract tests; consistency-check tests |
| FR-410 | Requirements: Keep the earlier version until sign-off; Show the diff at every sign-off | Resumed-run and code-review delta sign-off scenarios |
| FR-412 | Requirement: Keep citations true | Merged-entry citation scenario; marker check |
| FR-413 | Requirements: Read an unmerged document by the merge rules; Merge before the change, as its own dispatch | Unchanged-unmerged-spec and direct-delta scenarios |
| FR-415 | Requirement: Write new dated reports to the records folder | Saved-analysis scenario |
| FR-416 | Requirement: Warn before writing run files of a tagged document | Tagged-copy, unreadable-tags, removed-text, and finished-plan scenarios |
| NFR-055 | Requirement: Merge a Change Log by one set of rules; spec-current-state-checks.md, Requirement: Loss check script | Loss check, reviewer comparison, test suite |
| KL-45 to KL-47 | Known limitations | Document sign-off |
