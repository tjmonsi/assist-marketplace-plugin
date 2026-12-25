# Task Plan Checklist: assist-plugin

**Purpose:** Hold the checklist that `document-reviewer` applies to a task plan. The `DTP-` items apply to the document type `task plan`. Each item has an identifier, a check, and the evidence that clears it.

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
| DTP-01 | Each step names the files it changes and the mode of each (create, modify, or refactor) | The step's Files line | planning document |
| DTP-02 | Each step cites the requirement or scenario it satisfies, and each requirement of the spec maps to at least one step | The Satisfies line and the mapping read | planning document |
| DTP-03 | Steps are ordered so that no step needs the output of a later step | The dependency read | planning document |
| DTP-04 | Each step has an acceptance check that names an observable result | The check line | planning document |
| DTP-05 | Each test path belongs to a test step owned by the tester, and no implementation step writes under a test path | The Files lines compared | planning document |
| DTP-06 | No step adds work the spec does not state | The step compared with the spec | planning document |
| DTP-07 | A sentence that an existing test or checker matches is named with its exact replacement, or stays unchanged | The pinned-text row | planning document |
| DTP-08 | Each unverified item or choice awaiting the user is listed, with the step that checks it | The list entry | planning document |
