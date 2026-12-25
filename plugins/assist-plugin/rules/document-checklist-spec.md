# Spec and Design Checklist: assist-plugin

**Purpose:** Hold the checklist that `document-reviewer` applies to a spec or a design reference. The `DSP-` items apply to the document type `spec or design`. Each item has an identifier, a check, and the evidence that clears it.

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
| DSP-01 | Each requirement of the spec has at least one scenario in Given, When, Then form | The scenario under the requirement | planning document |
| DSP-02 | Each requirement and scenario names the requirement identifiers it satisfies, and each identifier exists in the requirements document | The resolved identifiers | planning document |
| DSP-03 | Each interface states its inputs, outputs, types, limits, and error outcomes | The interface entry | planning document |
| DSP-04 | Each failure mode has a stated outcome, and no failure path ends open or unstated | The failure row | planning document |
| DSP-05 | Each bound, cap, or timeout states its value and its unit, and the same value reads the same in every place it appears | The value in each place compared | planning document |
| DSP-06 | The spec does not contradict another spec, design, or decision it cites | The two passages compared | planning document |
| DSP-07 | Each open question names an owner or the decision that settles it | The open-question row | planning document |
| DSP-08 | The traceability table covers every requirement, and each row cites a scenario or a stated reason | The table row | planning document |
