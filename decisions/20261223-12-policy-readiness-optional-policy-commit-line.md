# Policy readiness: optional Policy commit line in the approval record

Source: decisions/20261223-12-policy-readiness-optional-policy-commit-line.md (new)

Feature: policy-readiness-edits

Decision: A severity-policy approval record may carry a line naming the commit that holds the approved policy text, so the approval names exact content. The line is optional, the promote-rule parser ignores it, and records already written still parse. /do writes it in each new approval record.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
