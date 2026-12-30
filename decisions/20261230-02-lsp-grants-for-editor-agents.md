# LSP grants for editor agents

Source: decisions/20261230-02-lsp-grants-for-editor-agents.md (new)

Feature: review-gate-consistency

Decision: The user approved adding the LSP tool to devops, worker, general-purpose, requirements-gatherer, solutions-architect, planner, and task-planner, so an editing agent sees language and structural diagnostics while it fixes code, the code-side analog of the consistency check. developer and qa already hold LSP, and all reviewers hold it. developer-tester is excluded: its contract forbids reading implementation bodies, and LSP definition and hover lookups can expose them, so a grant there would weaken the black-box guarantee. Each grant passes the OWASP for LLM gate.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
