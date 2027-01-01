# Document Workflow

Break gathered requirements into categorized documents. Produces three Markdown files. `/do`'s `render-requirements.js`, the single writer, produces the JSON file from them. Used by `/gather-requirements document`.

## Inputs

- `$1+`: Path to an existing requirements summary, elicitation notes, prompt, or source documents
- If no argument: use the requirements gathered in the current conversation

## Prerequisite

Requirements must already exist (from `elicit`, from conversation, from documents, or from an existing artifact). Do not generate requirements from nothing. If no input exists, halt and redirect to `/gather-requirements elicit`.

## Workflow

### 1. Load and parse input

- File path given: read and parse it.
- Prompt or multiple documents: read all provided input.
- Elicitation happened in conversation: use those requirements.
- Read `CLAUDE.md` and any directory-structure doc for project context and naming conventions.

### 2. Extract requirement candidates

Identify every statement that expresses:

- A business goal, outcome, or strategic need is a candidate BR
- A user need, capability, or workflow is a candidate UR
- A system behavior, feature, or function is a candidate FR
- A quality attribute, constraint, or performance target is a candidate NFR
- An explicit exclusion or deferral is a candidate out-of-scope item

### 3. Categorize and assign IDs

Assign unique sequential IDs per category: `BR-NNN`, `UR-NNN`, `FR-NNN`, `NFR-NNN`. Start at `001`. Scan `docs/requirements/` under the git root and, in an older project, the root-level `BRD-*.md`, `URD-*.md`, and `FR-NFR-*.md` files. If the project already has requirement documents in either place, continue numbering from the highest ID found there instead of restarting, so every ID stays unique.
Read the history files too, in `docs/requirements/revision-history/` and, beside root-level documents, in `revision-history/` at the root: an id under `## Removed text` is issued and is never reused.

### 4. Apply sentence templates

Rewrite each requirement using the canonical forms in [SKILL.md](../SKILL.md#requirement-sentence-templates). Use RFC 2119 keywords in uppercase for FR and NFR statements: `SHALL`/`MUST` mandatory, `SHOULD` recommended, `MAY` optional.

### 5. Write scenarios for every FR

Each FR gets at least one `#### Scenario:` block in GIVEN/WHEN/THEN form, covering one happy path and one failure path. A scenario that cannot be written is a sign the FR is not yet testable; send it back to elicitation rather than inventing an outcome.

### 6. Establish traceability

- Every FR traces to at least one UR.
- Every UR traces to at least one BR.
- An NFR traces to an FR, UR, or BR depending on where it originates.
- Flag orphans (no parent) and dead ends (a BR with no derived UR) in the traceability matrix.

### 7. Categorize out-of-scope items

| Exclusion type | Destination |
|---|---|
| Business-level | BRD out-of-scope section |
| User-facing | URD out-of-scope section |
| System or technical | FR-NFR out-of-scope section |

Each exclusion records: item, reason, deferred to (phase/version/never).

Write a "Known limitations" section in the FR-NFR document, listing the accepted bypass routes before building, when the feature is on an OWASP for LLM gate trigger path (read the trigger paths from the repository `CLAUDE.md`, Governance, "LLM security", and copy no path list) or the plan or the requirements name a guard, filter, or hook.
Any other feature may carry the section.
Each entry names a Class and may name an Anchor, as [fr-nfr-template.md](fr-nfr-template.md) shows.
Leave the BRD, the URD, and the JSON projection without this section.

### 8. Write output files

Write every file to `docs/requirements/` under the git root of the session's working directory (see "Finding the git root" in [SKILL.md](../SKILL.md#finding-the-git-root)), creating the folder when it is missing. A root-level document the prompt names for update is updated in place and never copied.

| File | Template | Contains |
|---|---|---|
| `BRD-<project-slug>.md` | [brd-template.md](brd-template.md) | Business requirements, scope, constraints, assumptions, success criteria |
| `URD-<project-slug>.md` | [urd-template.md](urd-template.md) | User and stakeholder requirements, stakeholder map, use case summaries |
| `FR-NFR-<project-slug>.md` | [fr-nfr-template.md](fr-nfr-template.md) | Functional requirements with scenarios, non-functional requirements, traceability matrix |
| `requirements-<project-slug>.json` | [json-output-format.md](json-output-format.md) | Machine-readable projection; produced by `/do`'s `render-requirements.js`, its single writer. This workflow does not write it |

A new document is written with no Revision history table.
Its table goes to `revision-history/<document file name>` beside the document (see "Revision history file" in [SKILL.md](../SKILL.md#revision-history-file)).
An existing document is changed in place, as [SKILL.md](../SKILL.md#changing-an-existing-document) states: one history row per change, removed items under `## Removed text`, and no write to an unmerged document in a run outside `/do`.
Write new and touched text one sentence or one table row per line.

Use the project name or topic in kebab-case as `<project-slug>`. Write `[Author]` in the **Author** field of a new document and leave the name for the user; on an update keep the existing Author value.

### 9. Quality pass

Run every requirement against [quality-checklist.md](quality-checklist.md). Record failures in the relevant document rather than silently rewriting a requirement the user supplied.

### 10. Present for approval

Report: count per category (BR/UR/FR/NFR), quality issues flagged, out-of-scope items, open questions, and the file paths created.

## Constraints

- Do not invent requirements absent from the input.
- Keep requirements implementation-free: what, not how.
- Every FR traces to at least one UR; every UR to at least one BR.
- Out-of-scope items must appear in the relevant document's exclusion section.
- Do not renumber existing IDs when updating a document; append new ones.
