# Citations in instruction files, code, and tests change only through plan steps

Source: decisions/20270101-04-citations-in-instruction-code-test-files-only-through-steps.md (new)

Decision: /do never edits a citation in an instruction file (CLAUDE.md, CLAUDE.local.md, AGENTS.md, rules, agent, or skill file), code, or a test itself. During a run such a change is an ordinary plan step, with the plan's approval and that step's review gates. One found during end-of-run cleanup is listed in the Cleanup report as a follow-up request and left unchanged. /do still re-points citations in other documents itself.
Replaces: the approval-and-gate mechanics of item 1 of decisions/20270101-02 and the rule of decisions/20270101-03.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
