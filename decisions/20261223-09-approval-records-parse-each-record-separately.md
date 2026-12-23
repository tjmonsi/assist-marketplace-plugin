# Approval records: parse each record separately

Source: decisions/20261223-09-approval-records-parse-each-record-separately.md (new)

Feature: approval-records

Supersedes: the judge() single-text part of decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md

Decision: The spec review (RV-F1, CWE-863) showed that joining all records into one text lets an approval body run across file boundaries, because /do's decision files have no "## " line, so a later record naming the policy file and a newer version could count as an approval of that version. The user chose to parse each source separately: judge() accepts a list of texts (a single text is still accepted), an approval body ends at the next "## " heading or the end of its own text, and fence state resets for each text. Every other part of decision 07 stands. The fix scope also covers the remaining user-facing lines that send approvals, opt-outs, or write-guard narrowings to DECISIONS.md (docs/PROMOTION_RUNBOOK.md, rules/assist-plugin-rule.md, skills/health/SKILL.md, scripts/check-fsa-tables.js, the CLAUDE.md checklist item), within the user's earlier every-site scope.
Plan: .agent/main-plan/plan-approval-records-20261223-1900.md
