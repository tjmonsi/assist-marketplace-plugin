# 1 MiB fail-closed byte cap on confirmation-store readRecords (backport follow-up item 1)

Source: DECISIONS.md:594-597

## 2026-11-20: 1 MiB fail-closed byte cap on confirmation-store readRecords (backport follow-up item 1)

Decision: confirmation-store readRecords caps its file read at 1 MiB, matching data-class MAX_FILE_BYTES. An over-cap file yields no records, so the fail-closed pr-verdict-guard (NFR-028 class) denies rather than reading a partial or oversized file. This extends the original backport's parseLines-only confirmation-store change to the readRecords read path.
Plan: .agent/main-plan/plan-assist-pi-backport-followups-20261120-0753.md
