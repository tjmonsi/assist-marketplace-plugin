# Strict JSON parsing for governance-config readers (backport item 2)

Source: DECISIONS.md:579-582

## 2026-11-20: Strict JSON parsing for governance-config readers (backport item 2)

Decision: a dependency-free strict JSON parser for the governance-config readers rejects a duplicate key at any nesting depth and caps nesting at 32 levels, and its error carries a position but never a piece of the input (aligns with the NFR-016 no-echo rule at specs/spec-hooks-platform.md:458 and :548). A strict-parse rejection routes through each reader's existing malformed-file path, not a new state: rule-modes.json falls to all-advisory and profile.json denies guarded operations (FR-231 / NFR-028), and the health check reports the strict-parse failure so it is not silent. This release wires only the three named readers (severity.js parseRuleModes, data-class.js profile.json, confirmation-store.js records); the other plain JSON.parse readers are recorded as follow-ups.
Plan: .agent/main-plan/plan-assist-pi-backport-20261120-0314.md
