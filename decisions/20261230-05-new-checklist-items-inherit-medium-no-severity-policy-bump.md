# New requirements-checklist items inherit MEDIUM, no severity-policy bump

Source: decisions/20261230-05-new-checklist-items-inherit-medium-no-severity-policy-bump.md (new)

Feature: review-gate-consistency

Decision: The user chose that the two new requirements-checklist items this feature adds (the Markdown/JSON mirror check and the one-status-per-fact check, from FR-388) inherit the MEDIUM severity of the existing traceability and mirror checklist items, and do not bump the severity-policy version (currently draft-5). No separate severity-policy entry and no re-approval of the policy is created for 1.19.0. The task-plan open point O1 is resolved on these terms: the two items are added to the requirements checklist at MEDIUM, and the build proceeds without a severity-policy version change. A later release may give them explicit policy entries if the policy is revised.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
