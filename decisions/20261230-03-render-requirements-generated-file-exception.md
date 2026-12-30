# The requirements JSON is generated, run as a /do exception

Source: decisions/20261230-03-render-requirements-generated-file-exception.md (new)

Feature: review-gate-consistency

Decision: The user approved shipping scripts/render-requirements.js, which generates the requirements JSON projection from the Markdown source so the JSON is never hand-edited. Markdown stays the single source of truth; the renderer reads Markdown and writes only the JSON. `/do` runs it as a named generated-file exception, the same shape as the advisory document-budget check it already runs, and this decision records the exception so the write is attributed and not flagged as an unexpected change. No subagent runs the renderer. The script contract and the exact run points are settled in the spec step.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
