# Unanchored confirming approval at the planning review gate

Source: decisions/20261231-01-unanchored-confirming-approval-at-planning-gate.md (new)

Decision: At a two-approval planning review gate, an approval counts toward the pass only when one of the two is an unanchored whole-set confirming pass: reviewer and document-reviewer read every file of the feature's spec set on the current revision, return only new findings that /do matches to prior ids, and receive no prior-findings, diff, changed-paths, or required-sites inputs, while keeping the known-limitation and disputed-point blocks. /do dispatches it as the confirming review after the first delta-scope approval; it counts toward the cap of 10; the FR-359 final-review confirming review is unanchored too; planning gates only, with code and OWASP for LLM gates unchanged. The re-review prompt wording that had drifted to delta-only scope is corrected. The change tightens NFR-044 and is not a relaxation. RCA item 5.
Plan: .agent/main-plan/plan-review-gate-spec-misses-20261231-0800.md
