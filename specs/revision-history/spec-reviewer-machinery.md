# Revision history: spec-reviewer-machinery

| Version | Date | Author | Change |
|---|---|---|---|
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Added the confirming-review reviewer behavior (`reviewer` and `document-reviewer` read the whole spec set and return only new findings), the rule that a delta-scoped re-review never narrows or drops an unresolved prior finding, the confirming-review exceptions to the changed-paths list and the fix-induced mark, and the FR-300 design pass raised to SHALL with `document-reviewer` running it at the Planning Document Review gate and `code-reviewer` at every other gate (FR-390, FR-391, FR-295, FR-298, FR-299, FR-300). Prior changes are recorded in the in-spec Change Log sections. |
| 1.9 cleanup merge (1.21.0) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-12-16, 2026-12-21, 2026-12-23 (approval records), 2026-12-23 (policy readiness), and 2026-12-31, with section 1 of design-scoped-review.md, into the body. |

## Removed text

### Requirement 1 :: Lane applied in its gate (removed 2027-01-01)

```markdown
#### Scenario: Lane applied in its gate

- **GIVEN** the Security Gate runs on a code change
- **WHEN** the reviewer audits it
- **THEN** the reviewer SHALL evaluate the defect-depth items that apply to a code artifact
```

### Requirement 4 :: Three lanes at once (removed 2027-01-01)

```markdown
#### Scenario: Three lanes at once

- **GIVEN** a gate with three lane reviews ready
- **WHEN** the orchestrator dispatches them
- **THEN** the orchestrator MAY run all three at once
- **AND** the gate outcome SHALL state three reviewer dispatches
```

### Requirement 4 :: Fourth dispatch held (removed 2027-01-01)

```markdown
#### Scenario: Fourth dispatch held

- **GIVEN** three reviewer dispatches running
- **WHEN** a fourth reviewer dispatch is ready
- **THEN** the orchestrator SHALL hold it until one dispatch ends
```

### Requirement 18 :: Catalog discarded as malformed (removed 2027-01-01)

```markdown
#### Scenario: Catalog discarded as malformed

- **GIVEN** a severity catalog the strict reader discards as malformed
- **WHEN** the orchestrator reads a report whose finding rule identifier would otherwise map a catalog entry
- **THEN** the orchestrator SHALL keep the reviewer's severity from the approved policy text
- **AND** the orchestrator SHALL NOT override it from the catalog
```
