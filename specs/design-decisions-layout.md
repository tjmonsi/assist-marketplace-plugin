# design-decisions-layout

Design reference for the DECISIONS.md per-decision migration.
Behaviour and scenarios are in [spec-decisions-layout.md](spec-decisions-layout.md); this file holds the algorithm and implementation detail only (FR-324).
A task plan links to this file and does not restate the algorithm (FR-324).

## Contents

- Inputs and outputs
- Entry-split algorithm
- Id and slug derivation
- Per-decision file format
- Index generation
- Idempotence and re-run
- Citation preservation

## Inputs and outputs

Input: the frozen `DECISIONS.md` text and the repository root.
Output: one `decisions/<ID>.md` file per legacy entry, each with a `Source: DECISIONS.md:A-B` header and the entry's preserved text, plus `decisions/index.md`.
The generator never writes `DECISIONS.md` (NFR-047) and never modifies an existing `decisions/<ID>.md` (the write-once rule).

## Entry-split algorithm

1. Read the frozen `DECISIONS.md` as UTF-8.
2. Split into entries at each top-level decision heading; a legacy decision entry begins at a date-stamped heading line and runs to the line before the next such heading or to end of file.
3. For each entry, record its 1-based start line A and end line B in the frozen log.
4. Preserve the entry's text verbatim, including its heading and trailing blank lines, so a per-decision file reproduces the frozen bytes for that range.

The heading-detection rule is fixed at build time from the frozen file's actual heading convention and is the only parse decision; a line that does not start a new entry stays part of the current entry.

## Id and slug derivation

1. Parse the entry date from its heading; when the heading gives only a date range or a bare date, use that date as `YYYYMMDD`.
2. Assign `NN` as the entry's 1-based order within its date, zero-padded to two digits.
3. Derive `<slug>` from the heading text: lowercase, replace each run of non-alphanumeric characters with a single hyphen, trim leading and trailing hyphens, and cut to a fixed maximum length on a hyphen boundary.
4. The id is `YYYYMMDD-NN-<slug>`; a collision (same date, same slug) is resolved by the `NN` sequence, which is unique within the date.

A new decision `/do` writes at run time uses the current date, the next free `NN` for that date in `decisions/`, and a slug from the decision heading, by the same rule.

## Per-decision file format

```markdown
# <heading text>

Source: DECISIONS.md:A-B

<preserved entry text>
```

The `Source:` header records the line range in the frozen log so a reader cross-references the legacy `DECISIONS.md:N` citations.
A new decision file written at run time carries the same shape with a `Source: decisions/<ID>.md (new)` header, since it has no frozen-log range.
The file is written once and never modified (the append-only rule); a correction is a new file that cites the earlier id.

## Index generation

1. List `decisions/*.md` except `index.md`.
2. Sort by id ascending (date, then `NN`).
3. Write `decisions/index.md` with one table row per decision: id, date, heading, and the source range (the frozen range for a migrated entry, or `new` for a run-time decision).
4. Overwrite `index.md` in full on each regeneration; the index is the one file in `decisions/` that is not write-once.

`/do` regenerates the index in the same step it writes a new `decisions/<ID>.md`, and the migration writes it once for the legacy set.

## Idempotence and re-run

The migration is idempotent on the legacy set: a second run derives the same ids from the same frozen entries, writes the same per-decision files, and regenerates the same index.
Because each per-decision file is write-once, a re-run that would rewrite an existing file instead leaves it in place; only `index.md` is overwritten.

## Citation preservation

The frozen `DECISIONS.md` is never edited, so every `DECISIONS.md:N` citation already in the requirements and specs resolves against the same bytes (NFR-047).
A new citation to a decision uses `decisions/<ID>.md`; a reader that holds a legacy `DECISIONS.md:A-B` range finds the matching per-decision file through the `Source:` header or the index's source-range column.
The migration adds no path or glob that any tool reads from the frozen log (FR-191 keeps SpecGate from taking a path out of `DECISIONS.md`).
