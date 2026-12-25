# Code Review Checklist: assist-plugin

**Purpose:** Hold the checklist that `code-reviewer` applies at the Code Review gate and in a PR review run. The `CR-` items cover the five Code Review dimensions of `agents/code-reviewer.md` (correctness, performance, readability, architecture, testability) and none of the lane items of `rules/reviewer-checklists.md`. Each item has an identifier, a check, and the evidence that clears it.

**Status:** Live under FR-315: the content ships and runs at the review gates. A change needs a user-approved edit and a decision record (FR-315); adding or removing an item also changes the severity catalog, which raises the severity-policy version (FR-371, decisions/20261223-17). Source: `specs/spec-reviewer-machinery.md`, Change Log 2026-12-21, Requirements 34 to 36. Traces to FR-352 and FR-370.

**Scope of this file:** Because this file sits under `rules/`, a change to it is on the LLM surface and needs the OWASP for LLM gate (`llm-security-checklist.md`) and `✓ LLM Security Clear` before merge. A change to the content needs a user-approved edit and a decision record (FR-315).

## Reading the register

- `ID` is the stable item identifier. A finding raised from an item carries that identifier as its rule identifier (FR-290).
- `Check` is what the reviewer verifies. `Evidence that clears it` is what the reviewer cites to clear the item.
- `Applies to` lists the artifact types the item covers, from the five canonical types: code, config, test, pipeline, planning document.
- The register has no severity column. Severity is fixed by `rules/severity-catalog.yaml`, which holds one entry for every item here before a review uses it (FR-371).

## Register

| ID | Check | Evidence that clears it | Applies to |
|----|-------|-------------------------|------------|
| CR-01 | Each change does what its spec, acceptance criterion, or request states, with no behavior left out and none added | The criterion and the code line that meets it | code, config, pipeline |
| CR-02 | Each error path and edge input (empty, maximum, malformed) ends in a defined outcome, not a crash or a silent wrong result | The path at file:line or a test that reaches it | code |
| CR-03 | A changed public contract (inputs, outputs, errors) still matches every caller | The callers read at file:line | code, config |
| CR-04 | No avoidable repeated work, unbounded growth, or blocking call sits on a hot path or inside a loop | The path at file:line or a stated measure | code |
| CR-05 | Names, structure, and comments state intent, and no dead or duplicated code stays in the change | The lines read | code, config, test |
| CR-06 | The change sits in the module that owns the concern and adds no new cross-layer dependency | The module boundary at file:line | code, config |
| CR-07 | The change reuses an existing helper or pattern of the repository instead of a second copy | The existing helper at file:line | code |
| CR-08 | New or changed behavior can be tested without a live external system, because its dependencies are passed in or replaced at one point | The seam at file:line | code |
| CR-09 | Changed behavior has a test, or the report states why none applies; whether the test matches the claimed behavior is TI-05 | The test at file:line or the stated reason | code, test |
