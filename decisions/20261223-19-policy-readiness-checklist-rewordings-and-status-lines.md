# Policy readiness: checklist rewordings and Status lines

Source: decisions/20261223-19-policy-readiness-checklist-rewordings-and-status-lines.md (new)

Feature: policy-readiness-edits

Decision: The user approved the readiness review's recommended answers for the checklists (the request answer of 2026-12-23, before plan .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md). Every id is kept, so the severity catalog keeps its ids. The new Check and Evidence cells are:

- DD-05 (plugins/assist-plugin/rules/reviewer-checklists.md): Check "Identifiers match ASCII-only classes, and URLs pass a safe-URL check, including userinfo and look-alike host forms; a project with no safe-URL check is itself the finding"; Evidence "The check at file:line, or the URL handling at file:line that has none".
- DD-08: Check "A schema change declares its lock limit, and its revision does not collide with another migration in the tree on the same revision sequence"; Evidence "The declaration at file:line and the migration list".
- AS-04: Check "The author of a control change is not its only approver: the plan's User Decisions or a decision record names the user's approval, and a review verdict is recorded with Writer: orchestrator"; Evidence "The User Decisions line or the decision record".
- TI-06: Check "A count or list stated in prose matches the items it counts"; Evidence "The count compared with the items".
- CR-09 (code-review-checklist.md): Check "Changed behavior has a test, or the report states why none applies; whether the test matches the claimed behavior is TI-05"; Evidence unchanged.
- DRQ-01 (document-checklist-requirements.md): Check "Each requirement has one unique identifier; each FR and NFR states its obligation with an RFC 2119 keyword (MUST, MUST NOT, SHALL, SHALL NOT, SHOULD, SHOULD NOT, or MAY), and each BR and UR states one need"; Evidence unchanged.

Each of the five FR-371 checklist files gets this Status line opening, with its existing Source and Traces sentences kept: "**Status:** Live under FR-315: the content ships and runs at the review gates. A change needs a user-approved edit and a decision record (FR-315); adding or removing an item also changes the severity catalog, which raises the severity-policy version (FR-371, decisions/20261223-17)." reviewer-checklists.md gets the same opening with "(Group B approved in decisions/20261126-01-approve-group-b-reviewer-machinery-unblock-track-b-for-merge.md)" after "Live under FR-315", and its Traces adds FR-351, FR-354, and FR-361. No Status line states an approval of the content. The spec-reviewer-machinery.md Requirement 1 table stays initial content and is not reworded (decisions/20261223-10).

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
