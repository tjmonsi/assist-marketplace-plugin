# Delta Format

`delta` mode rewrites a spec in place: the affected text changes where it stands, and the history file records the change.
This file also holds the merge rules (M1 to M8) for a document that still has a `## Change Log` heading, called an unmerged document.
It applies to requirements documents, specs, and design references.

**Contents**

- [When to use delta instead of create](#when-to-use-delta-instead-of-create)
- [In-place delta](#in-place-delta)
- [Identifiers](#identifiers)
- [History file](#history-file)
- [Unmerged documents](#unmerged-documents)
- [Merge rules](#merge-rules)
- [Where each part of an entry goes](#where-each-part-of-an-entry-goes)

## When to use delta instead of create

| Situation | Mode |
|---|---|
| New feature, no spec file exists | `create` |
| Existing spec, a requirement changed, was added, or was removed | `delta` |
| Existing spec, the feature was redesigned end to end | `create` over the file; each requirement or scenario it drops moves to the history file, the run adds the history row, sets Status to `Review` until approved, and returns the identifiers added, changed, and removed |
| Existing spec, a Status, typo, or wording change with no behavior change | Direct edit in place, with a history row |

## In-place delta

1. Edit only the requirements the change names. Rewrite the affected text where it stands.
2. Write no Change Log, delta overlay, ADDED, MODIFIED, or REMOVED listing, and no note that something was superseded or used to differ.
3. Name the source. A change in behavior cites the requirement IDs (`BR/UR/FR/NFR-NNN`) and the document version that triggered it in its history row. A change with no requirement source is a design change in disguise; get it approved as a requirement first.
4. Keep the body format: `### Requirement:` with `#### Scenario:` GIVEN/WHEN/THEN blocks.
5. Update Requirement refs in the metadata block: add the newly satisfied IDs and remove the retired ones.
6. Set the spec's Status to `Review` until the change is approved.
7. Put an algorithm change in `specs/design-<capability>.md` when it exists, rewritten in place, and keep the spec to behavior and Scenarios, with a link to it.
8. Keep the Known limitations table in the spec file. A spec in either case of FR-343 (a trigger path read from the repository `CLAUDE.md`, or a named guard, filter, or hook) gets one `## Known limitations` section when it is missing. In an unmerged document, an entry that points to a design reference keeps its table in the `spec-*.md` file, never in the design reference.
9. Write new and touched text one sentence or one table row per line, and leave untouched lines as they are.
10. Return the identifiers added, changed, and removed.

## Identifiers

Identify an item as this table states, and never reuse a removed identifier.

| Item | Identifier |
|---|---|
| Requirement in a requirements document | Its `FR-`, `NFR-`, `UR-`, or `BR-` id |
| Requirement in a spec | `Requirement N` when the heading has a number, a letter suffix included (`Requirement 1a`), else the heading title |
| Scenario | `<requirement identifier> :: <scenario name>`; two requirements may use one scenario name |
| Known limitations row | Its ID cell |
| Business rule | Its `RULE-` id |

- A trailing status label such as `(Built 1.11.1)` or `(PLANNED (1.12.0))` and a trailing tag such as `[FR-359]` are not part of a name.
- Number a new item one above the highest in the document, its design reference, and their history files. For requirements documents, count every document and history file of `docs/requirements/` and, in an older project, in the root-level `BRD-*.md`, `URD-*.md`, and `FR-NFR-*.md` documents and the history files in `revision-history/` at the root.
- When two Change Log entries added different requirements under one number, give the later one the next free number, with a history row, and re-point its citations.
- A renamed item keeps its content, is not removed, and has its old and new names in the history row.
- When a change removes a requirement or scenario or renames an item, remove or re-point every citation of it in the document being rewritten; `/do`, `developer`, and `developer-tester` handle the other documents, code, and tests.

## History file

The history file is `<folder of the document>/revision-history/<document file name>`, one per document.
Create it when it is missing.
It holds only the change table and the removed text:

````markdown
| Version | Date | Author | Change |
|---|---|---|---|
| 1.2 | YYYY-MM-DD | [Author] | Changed Requirement 4; added Requirement 7; removed Requirement 4 :: Bound reached (FR-052, FR-NFR-order-checkout.md v1.2) |

## Removed text

### Requirement 4 :: Bound reached (removed YYYY-MM-DD)

```markdown
[the old text]
```
````

- Every change to a requirements document or spec adds one table row naming the identifiers.
- Put only an item whose identifier leaves the document under `## Removed text`: a `### <identifier> (removed YYYY-MM-DD)` heading, then the old text in a block fenced longer than any fence inside it.

## Unmerged documents

A `delta` or `create` that edits an unmerged document runs under `/do`, which merges it first as its own step and checks the result for lost items.
A run outside `/do` writes nothing, stops, and tells the user to use `/do`.

- The merging editor, and every reader of an unmerged document, applies M1 to M8 to each item (a sentence, list item, table row, scenario, business rule, or diagram label), using only the document, its design reference section, and the files the prompt names.
- The design reference section is the section of a `design-*.md` file whose heading names the spec. It is part of that spec's Change Log when an entry points to it.
- A reader writes nothing to an unmerged document unless its step merges it. It reports text that M6 leaves unclear as unresolved, and asks the user when it builds from that text.
- When M6 applies, the editor ends in `NeedsInput` with one question per unclear item. The document stays exactly as it was until every one of its questions is answered.
- The merging editor adds one history row that names the merged entries by date, then removes the Change Log and the spec's design reference section. A table row that points to that section goes with it, the other sections keep their numbers, and `/do` deletes a design reference whose last section is removed.
- A merged spec reads `Review` until sign-off.
- The editor restores each item the loss check reports as `missing`, or returns a reason for it.

## Merge rules

| Rule | Case | Result |
|---|---|---|
| M1 | Order of entries | By heading date, oldest first; for one date, by position in the file, later is newer. A design reference section has the date of the entry that points to it. A later note inside an entry that corrects or reconciles it is newer than the rest of that entry. Text that states where the current form is wins over both |
| M2 | An entry and the body differ | Each differing part is judged alone. An entry states replaced text in its `Was:` text or its "supersedes" list, and a REMOVED entry states the item it names. Unless folded for it, an item that names a body place (a row, sentence, or diagram node) replaces only the text there that it states as replaced or, when it states none, contradicts. Entries that each replace the result of an earlier one form a chain. While the body matches, in meaning, the replaced text of an entry or of an earlier link, or the result of an earlier link, the entry wins. Otherwise the body wins only when the entry states replaced text for that part or is folded for it; a fold mark counts only for the parts it names. An ADDED item the body already holds in other words is not added again |
| M3 | Two entries differ | The newer wins |
| M4 | An item only one text holds, the body or one entry (a `Was:` text holds none, nor does a part marked as folded into a requirement the body holds) | It stays, even when the rest of that text lost under M2 or M3, unless winning text (won under M2 or M3) removes or contradicts it. An item that winning text contradicts is replaced though nothing names it |
| M5 | A kept item whose requirement is gone, with no REMOVED entry | The order is unclear (M6) |
| M6 | The body contradicts a part for which the entry states no replaced text and names no body place, which is not folded, and which M4 does not settle; or M1 to M5 and M7 give no one answer | Ask the user |
| M7 | An open point, or a point the other rules would ask about, that a decision settles: one the document cites, or one the merge or reading prompt names | Written as decided; M7 applies before M6 |
| M8 | A status label | It reads `Built` if its release is at or below the current version the prompt names, else `Planned (<release>)`. A label naming no release takes one from the changelog, by the prompt's label map: a slug or tranche, its listed one; a bare `Draft` or `PLANNED`, the earliest dated on or after its entry's date (outside an entry, the first history date), reading `Built` unasked if all such are current or older. With no single match, M6 asks, once per slug, else once per entry. A label never changes behavior |

Under M7, a cited decision counts only when it is a file directly in `<root>/decisions/` or an entry of `<root>/DECISIONS.md`.

A `Now:` text or "supersedes" item written as an addition ("the Was text, plus ...") is composed into the text it names.

## Where each part of an entry goes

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
