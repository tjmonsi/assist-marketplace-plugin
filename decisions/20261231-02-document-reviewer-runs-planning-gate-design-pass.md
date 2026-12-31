# Document-reviewer runs the planning-gate design pass

Source: decisions/20261231-02-document-reviewer-runs-planning-gate-design-pass.md (new)

Decision: At planning gates the whole-artifact design pass runs document-reviewer in place of code-reviewer, over the whole artifact set with the type checklist; code and OWASP for LLM gates keep code-reviewer. spec-reviewer-machinery Req 12 rises from SHOULD to SHALL to match FR-300. The editor's left-unchanged list carries forward automatically as required sites the reviewer must rule on, limited to in-scope file:line entries, never out-of-Writes, user-set-aside, or disputed-point entries. /do records the loopGuard result in the round row after each re-review. RCA item 8.
Plan: .agent/main-plan/plan-review-gate-spec-misses-20261231-0800.md
