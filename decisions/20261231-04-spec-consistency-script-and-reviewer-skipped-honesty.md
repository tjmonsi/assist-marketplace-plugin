# Spec-consistency script and reviewer skipped/FR-343 honesty

Source: decisions/20261231-04-spec-consistency-script-and-reviewer-skipped-honesty.md (new)

Decision: Add scripts/check-spec-consistency.js on the requirements-script contract (one line per mismatch, exit 0 or 2 never 1, writes nothing, ships with tests, run by /do only). Its markers (a Decided mark, a closed or Suggested question, a numeric-limit registry, an enumeration-declared-once) are optional conventions skipped and reported when absent; the requirement-id-existence check ships unconditionally; results reach reviewers through a new "spec checks: passed|failed|not run" prompt line. A reviewer lists in skipped any checklist or prompt-named rule it could not read and returns returned; an absent optional file such as a repository CLAUDE.md is listed without blocking. With no repository CLAUDE.md the FR-343 trigger paths come from rules/llm-security-checklist.md with its absolute path passed, and both FR-343 cases are stated in words in the prompt with the id kept as a label; applied across all seven reviewer agents including qa. RCA items 6 and 7.
Plan: .agent/main-plan/plan-review-gate-spec-misses-20261231-0800.md
