# Revision history: spec-hooks-bash-guards

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added the `consistency-check-only` fail-closed allowlist hook for the four planning-chain editors, pinning the invoked script to the resolved plugin path `${CLAUDE_PLUGIN_ROOT}/scripts/check-requirements-consistency.js` and admitting exactly one positional path plus an optional `--retired-terms` flag, and amended `sa-mermaid-only` to allow that same check command form for `solutions-architect` (FR-384, FR-385, FR-386, NFR-052, NFR-053). Prior changes are recorded in the in-spec Change Log sections. |
