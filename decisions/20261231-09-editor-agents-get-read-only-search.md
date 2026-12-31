# Editor agents keep Bash and get a read-only search form

Source: decisions/20261231-09-editor-agents-get-read-only-search.md (new)

Decision: The user chose that solutions-architect, task-planner, requirements-gatherer, and planner keep Bash and that their guards permit a fixed read-only grep and find form, with pipes into filter commands allowed. Removing Bash from them was declined. This widens the grant of decisions/20261230-01. Every /do search gets a fallback for sessions without Grep and Glob tools.
Plan: .agent/main-plan/plan-editor-search-and-spec-check-20261231-1610.md
