# Checklist items at MEDIUM; bump severity policy to draft-6 (supersedes decision 05)

Source: decisions/20261230-07-checklist-items-medium-and-severity-policy-draft-6.md (new)

Feature: review-gate-consistency

Supersedes: decisions/20261230-05-new-checklist-items-inherit-medium-no-severity-policy-bump.md. Decision 05 rested on two errors the task-plan step surfaced and the orchestrator verified against the files: (1) it called the existing traceability and mirror checklist items MEDIUM, but severity-catalog.yaml rates DRQ-03 (traceability), DRQ-06 (cross-references), and DRQ-07 (counts) LOW; and (2) it assumed the two new items could be added with no severity-policy version bump, but FR-371 requires every new document-checklist item to have a severity-catalog entry before use, and severity-policy.md makes any catalog edit after a version first ships (draft-5 shipped in 1.18.2) raise the version and need the FR-237 re-approval.

Decision: The user chose, after the correction, to include the two new requirements-checklist items (the Markdown/JSON mirror check and the one-status-per-fact check, FR-388) in 1.19.0 at MEDIUM severity, above the LOW severity of their nearest siblings (DRQ-03, DRQ-06, DRQ-07). Rationale the user accepted: the two items guard the exact one-fact-stated-in-many-places inconsistency this whole feature targets, so they warrant MEDIUM rather than the LOW of the plain traceability and count checks. The build adds the two catalog entries (DRQ-09, DRQ-10 at MEDIUM) to severity-catalog.yaml, bumps severity-policy.md from draft-5 to draft-6 with the matching change note, and at build end /do writes the draft-6 "Severity policy approved" record (dated heading, Policy version draft-6, the /do-computed Policy sha256 and Catalog sha256, the policy path, Approved by: user). The user's choice here is the authorization that record attests. The severity-policy.md and severity-catalog.yaml edits are rules/ edits and pass the OWASP for LLM gate at build.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
