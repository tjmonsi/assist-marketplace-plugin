# Revision history: spec-hooks-health-check

| Version | Date | Author | Change |
|---|---|---|---|
| 1.9 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | The self-test corpora of `consistency-check-only` and `sa-mermaid-only` gain permitted and rule-breaking read-only searches, their case counts become minimums, and the `consistency-check-only` wrapper takes a `findGitRoot` stub (FR-385, NFR-035), per `decisions/20261231-09-editor-agents-get-read-only-search.md`. Prior changes are recorded in the in-spec Change Log sections. |
| 1.10 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Every search case of `consistency-check-only` and `sa-mermaid-only` stubs `isRegularFile` and `readDenyRuleApplies` as well as `findGitRoot`, and both wrappers throw for one that lacks a stub. Three deny cases added per guard (a folder `grep` under a Read deny rule, a zero value, an over-long command), so the minimum deny counts rise from 16 to 19 and from 36 to 39 (FR-385, NFR-035), per `decisions/20261231-12-recursive-search-denied-under-read-deny-rules.md`. |
