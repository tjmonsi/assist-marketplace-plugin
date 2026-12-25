# Document Content-Signal Checklist: assist-plugin

**Purpose:** Hold the content-signal items that `document-reviewer` adds to the type checklist when a document carries the signal. An algorithmic or technical design takes the group measurable soundness (`SGM-`). A solutions-architecture spec takes the groups security (`SGS-`), networking (`SGN-`), component soundness (`SGC-`), and compliance (`SGP-`). Each item has an identifier, a check, and the evidence that clears it.

**Status:** Live under FR-315: the content ships and runs at the review gates. A change needs a user-approved edit and a decision record (FR-315); adding or removing an item also changes the severity catalog, which raises the severity-policy version (FR-371, decisions/20261223-17). Source: `specs/spec-reviewer-machinery.md`, Change Log 2026-12-21, Requirements 34 to 36. Traces to FR-363 and FR-371. The agent judges the signals itself (KL-17) and names each group it applied.

**Scope of this file:** Because this file sits under `rules/`, a change to it is on the LLM surface and needs the OWASP for LLM gate (`llm-security-checklist.md`) and `✓ LLM Security Clear` before merge. A change to the content needs a user-approved edit and a decision record (FR-315).

## Reading the register

- `ID` is the stable item identifier. A finding raised from an item carries that identifier as its rule identifier (FR-290).
- `Check` is what the reviewer verifies. `Evidence that clears it` is what the reviewer cites to clear the item.
- `Applies to` lists the artifact types the item covers, from the five canonical types: code, config, test, pipeline, planning document.
- The register has no severity column. Severity is fixed by `rules/severity-catalog.yaml`, which holds one entry for every item here before a review uses it (FR-371).

## Register

| ID | Group | Check | Evidence that clears it | Applies to |
|----|-------|-------|-------------------------|------------|
| SGM-01 | measurable soundness | Each numeric limit or target states its unit and the basis it comes from, and an estimate is labeled as one | The value, unit, and basis read | planning document |
| SGM-02 | measurable soundness | Each algorithm step or loop has a stated bound or end condition, so the algorithm ends on any input | The bound or end condition read | planning document |
| SGM-03 | measurable soundness | Each success claim names the measure that shows it and the threshold | The measure and threshold read | planning document |
| SGM-04 | measurable soundness | Each rule that picks a value (a merge, a rank, a tie) gives the same result for the same input and states how a tie breaks | The rule and its tie order | planning document |
| SGS-01 | security | Each entry point states how the caller is authenticated | The authentication statement | planning document |
| SGS-02 | security | Each action on a resource states how the caller is authorized for that resource | The authorization statement | planning document |
| SGS-03 | security | Each input from outside the trust boundary has a stated validation and size limit | The validation statement | planning document |
| SGS-04 | security | No secret or credential is stored, logged, or passed in a place that outlives its use | The handling statement | planning document |
| SGS-05 | security | A failed security check denies the operation and says what the caller sees | The failure statement | planning document |
| SGN-01 | networking | Each outbound call states its timeout, its retry rule, and what happens when it fails | The call entry | planning document |
| SGN-02 | networking | Each connection states its transport protection and how the peer's identity is checked | The transport statement | planning document |
| SGN-03 | networking | Each host, port, or network path that the design opens is listed with the reason | The listing | planning document |
| SGN-04 | networking | Each request or message that may arrive twice, or out of order, states how a repeat or a reorder is handled | The handling statement | planning document |
| SGC-01 | component soundness | Each component states what it owns and what it does not, and no two components own the same data | The ownership statement | planning document |
| SGC-02 | component soundness | Each failure of a component states how the others keep working | The isolation statement | planning document |
| SGC-03 | component soundness | Each data flow names its source, its sink, and the format that crosses | The flow entry | planning document |
| SGC-04 | component soundness | No component depends on another in a cycle, and each dependency is listed | The dependency listing | planning document |
| SGP-01 | compliance | Each kind of regulated or personal data the design handles is named and classified | The classification entry | planning document |
| SGP-02 | compliance | Retention and deletion of each kind of data are stated | The retention statement | planning document |
| SGP-03 | compliance | Each access to regulated data leaves an audit record that names who, what, and why | The audit statement | planning document |
| SGP-04 | compliance | Each regulation the design claims to meet is named with the control that meets it, and an unverified claim is labeled | The control mapping | planning document |
