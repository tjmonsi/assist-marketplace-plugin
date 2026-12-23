# Approval records: compliance-profile opt-out records read from decisions/ too

Source: decisions/20261223-08-approval-records-profile-opt-out-records-in-decisions.md (new)

Feature: approval-records

Decision: The planning review of the approval-records requirements found (RV-F4, outside the original scope, security) that FR-244 requires each compliance-profile disablement to have its own DECISIONS.md entry and the health check reads only DECISIONS.md headings, so a new HIPAA or FERPA opt-out recorded under decisions/ after the freeze would show as undecided. The user chose to fix it in this change: FR-244, UR-075, NFR-036, D-2, and the BRD rows name a decision record (a decisions/ file or a DECISIONS.md entry), the JSON mirrors follow, and the health check's undecided-profile reader also reads the headings of the decisions/ files, with its messages naming a decisions/ record. Step 4a's Writes gain plugins/assist-plugin/hooks/impl/health-check.js.
Plan: .agent/main-plan/plan-approval-records-20261223-1900.md
