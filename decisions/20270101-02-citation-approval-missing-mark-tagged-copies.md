# Approval for instruction-file citations, no Recommended mark on a missing item, warning for tagged copies

Source: decisions/20270101-02-citation-approval-missing-mark-tagged-copies.md (new)

Decision: Three rules are added to the current-state change.
1. /do replaces a citation in a CLAUDE.md, CLAUDE.local.md, AGENTS.md, rules, agent, or skill file only after it lists each replacement and the user approves; the replaced files then pass the OWASP for LLM gate. Replacements in other documents stay automatic, and every replacement is shown to the user.
2. "Approve documents" carries no Recommended mark while the loss check lists a missing item.
3. Before /do copies a document tagged student-record or PHI as an earlier version, it tells the user the copy is untagged and asks the user to tag the copy's path; the gap is recorded as a known limitation.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
