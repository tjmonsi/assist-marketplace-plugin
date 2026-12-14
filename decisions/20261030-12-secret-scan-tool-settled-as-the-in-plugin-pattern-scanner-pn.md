# Secret-scan tool settled as the in-plugin pattern scanner (PN-4)

Source: DECISIONS.md:432-435

## 2026-10-30: Secret-scan tool settled as the in-plugin pattern scanner (PN-4)

Decision: The FR-217 scan tool is the in-plugin pattern-scanner script that task-plan Step 6 plans, so the scanner is always present with no external dependency, and its exit code is the in-plugin evidence Step 18 reads for the code Security and OWASP Clear. A project may still substitute an external scanner (for example gitleaks or trufflehog) by replacing the script call and keeping the same three outcomes (clean, findings, cannot-run). This settles PN-4.
Plan: .agent/main-plan/plan-commit-settle-notes-20261030-1838.md
