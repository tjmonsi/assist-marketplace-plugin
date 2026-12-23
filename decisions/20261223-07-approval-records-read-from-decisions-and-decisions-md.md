# Approval records: promote-rule reads decisions/ and DECISIONS.md

Source: decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md (new)

Feature: approval-records

Decision: scripts/promote-rule.js reads the severity-policy approval from both the per-decision records under decisions/ (files named YYYYMMDD-NN-slug.md, index.md excluded) and the frozen DECISIONS.md; the latest approval naming the current policy version wins, and migrated duplicates are harmless. A new approval record is decisions/YYYYMMDD-NN-severity-policy-approved.md with the same dated "Severity policy approved" heading line the script matches, a Policy version line, the policy path, and Approved by: user. With no decisions/ folder the script reads DECISIONS.md alone; an unreadable record stops it with exit 2; a misnamed file is ignored. Every doc, message, requirement, and spec that tells the user to record approvals in DECISIONS.md is updated; FR-315 approvals change in wording only. The draft-4 approval is not part of this change. DECISIONS.md stays frozen (NFR-047).
Plan: .agent/main-plan/plan-approval-records-20261223-1900.md
