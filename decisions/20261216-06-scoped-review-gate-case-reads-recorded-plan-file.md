# Scoped review: the harness gate case reads a recorded plan file

Source: decisions/20261216-06-scoped-review-gate-case-reads-recorded-plan-file.md (new)

Decision: The evaluation-harness gate case that reports review rounds per covered gate (NFR-048) reads the Review rows from a recorded plan file, either a fixture or the plan file of a real /do run the user names, and reports rounds per gate. The harness does not run /do live, because a live run stops at plan approval with no user to answer. No live gate run inside the harness is accepted as a known limitation.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
