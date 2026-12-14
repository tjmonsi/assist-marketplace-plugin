# Legacy location records are notes, not search input

Source: DECISIONS.md:88-91

## 2026-10-16: Legacy location records are notes, not search input

Decision: when /do finds an older project's requirements or task plans at the repo root, it appends a plain DECISIONS.md entry saying the project keeps them there, so they are not moved unless the user asks. SpecGate finds them through its fixed root patterns and never parses paths out of DECISIONS.md. This replaces the proposed `Location:` line form.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
