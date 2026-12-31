# Revision history: spec-reviewer-machinery

| Version | Date | Author | Change |
|---|---|---|---|
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Added the confirming-review reviewer behavior (`reviewer` and `document-reviewer` read the whole spec set and return only new findings), the rule that a delta-scoped re-review never narrows or drops an unresolved prior finding, the confirming-review exceptions to the changed-paths list and the fix-induced mark, and the FR-300 design pass raised to SHALL with `document-reviewer` running it at the Planning Document Review gate and `code-reviewer` at every other gate (FR-390, FR-391, FR-295, FR-298, FR-299, FR-300). Prior changes are recorded in the in-spec Change Log sections. |
