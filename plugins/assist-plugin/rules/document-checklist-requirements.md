# Requirements Document Checklist: assist-plugin

**Purpose:** Hold the checklist that `document-reviewer` applies to a requirements document (BRD, URD, or FR-NFR). The `DRQ-` items apply to the document type `requirements`. Each item has an identifier, a check, and the evidence that clears it.

**Status:** Live under FR-315: the content ships and runs at the review gates. A change needs a user-approved edit and a decision record (FR-315); adding or removing an item also changes the severity catalog, which raises the severity-policy version (FR-371, decisions/20261223-17). Source: `specs/spec-reviewer-machinery.md`, Change Log 2026-12-21, Requirements 34 to 36. Traces to FR-360, FR-362, and FR-371.

**Scope of this file:** Because this file sits under `rules/`, a change to it is on the LLM surface and needs the OWASP for LLM gate (`llm-security-checklist.md`) and `✓ LLM Security Clear` before merge. A change to the content needs a user-approved edit and a decision record (FR-315).

## Reading the register

- `ID` is the stable item identifier. A finding raised from an item carries that identifier as its rule identifier (FR-290).
- `Check` is what the reviewer verifies. `Evidence that clears it` is what the reviewer cites to clear the item.
- `Applies to` lists the artifact types the item covers, from the five canonical types: code, config, test, pipeline, planning document.
- The register has no severity column. Severity is fixed by `rules/severity-catalog.yaml`, which holds one entry for every item here before a review uses it (FR-371).

## Register

| ID | Check | Evidence that clears it | Applies to |
|----|-------|-------------------------|------------|
| DRQ-01 | Each requirement has one unique identifier; each FR and NFR states its obligation with an RFC 2119 keyword (MUST, MUST NOT, SHALL, SHALL NOT, SHOULD, SHOULD NOT, or MAY), and each BR and UR states one need | The identifier and statement read | planning document |
| DRQ-02 | Each requirement is testable: a reader can name an observable result that shows it met | The scenario or measure that shows it | planning document |
| DRQ-03 | Each requirement names the parent need it traces to (business, user, or other requirement) | The parent identifier cited | planning document |
| DRQ-04 | No two requirements contradict, and no requirement states a design or a solution where a need belongs | The two statements compared | planning document |
| DRQ-05 | Each non-functional requirement has a number, a unit, and a way to measure it | The measure stated | planning document |
| DRQ-06 | Each term used with a special meaning is defined once, and each cross-reference resolves to an existing identifier | The definition or the resolved reference | planning document |
| DRQ-07 | A count or list stated in prose matches the items it counts | The derived count compared | planning document |
| DRQ-08 | Each known limitation has an identifier, a class, and a recorded decision | The limitation entry and its decision | planning document |
| DRQ-09 | The requirements Markdown and its JSON projection mirror each other; the item is recorded from the reviewer's "mechanical checks" line and is never passed when that line reads "not run" | The "mechanical checks" line quoted | planning document |
| DRQ-10 | A fact stated in several rows has one status in every row | The rows and their statuses compared | planning document |
