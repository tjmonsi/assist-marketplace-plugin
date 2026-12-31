# Revision history: spec-orchestration-dispatch

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added the renderer as a named generated-file exception, extended the fix-pass snapshot to every pass with a two-way diff, and added the last fix diff file path plus the mismatch lines, searched sites, and disputed-point table to the re-review prompt as untrusted data (FR-383, FR-380, FR-381, FR-379, FR-389, NFR-054). Prior changes are recorded in the in-spec Change Log sections. |
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Extended the re-review and confirming-review prompt construction: the confirming-review prompt carries no prior findings, diff path, changed-paths list, or required sites and keeps the known-limitation and disputed-point blocks, and a spec or design document's gate prompt carries the spec-check mismatch lines and the "spec checks" line as untrusted data (FR-390, FR-391, FR-397, FR-381, NFR-054). Prior changes are recorded in the in-spec Change Log sections. |
