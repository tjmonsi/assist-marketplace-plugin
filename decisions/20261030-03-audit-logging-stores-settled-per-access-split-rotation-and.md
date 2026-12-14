# Audit-logging stores settled (per-access split, rotation and retention, confirmation-store writer)

Source: DECISIONS.md:341-352

## 2026-10-30: Audit-logging stores settled (per-access split, rotation and retention, confirmation-store writer)

Decision: Settles three open items of the harness-governance audit-logging design (D-5/OQ-4, D-6/OQ-3, D-10/OQ-10).

Per-access store and attribution split (D-5, OQ-4): the two-file design of FR-227 is ratified as written. The per-access audit log `audit.jsonl` records, per access event, the operation, the data accessed (path and data-class tag only, never content), the agent identity, the human authorizer, and the timestamp. The subagent log `fsa-log.jsonl`, written once per subagent report, adds only the agent identity and the human authorizer to each report row and holds no operation or data-accessed field. The two stores stay separate; no combined log.

Rotation and retention (D-6, OQ-3): the 500-line cap on `fsa-log.jsonl` is replaced by size-based rotation. Each log rotates at a configured byte size, and each new segment records the prior segment's final chain hash so the hash chain stays verifiable across the cut (NFR-030, NFR-032). Segments are retained at least 12 months to cover the SOC 2 window. The exact rotation size is an implementation value, labeled an estimate until measured against the NFR-030 verification-time target; it is not a hard figure fixed here. This applies to both the audit log and the subagent log where each is chained.

Confirmation-store writer and form (D-10, OQ-10): the FR-242 confirmation store is written by a hook on `UserPromptSubmit`, not by the orchestrator. The hook records each confirmation (the PR, the verdict, the timestamp, a reference to the user message it came from, and the writer marked `hook`) as JSONL under a path in `.agent/` that is already protected from every subagent write under FR-245. A hook's output cannot be forged by model text or by PR, web, or file content, which is the same trust model as the FR-247 purpose-capture hook and the FR-242 requirement that a subagent and PR/web/file text cannot create or alter a record. The FR-214 PR-posting guard reads the store with file reads alone. The hook ships with an ES5 entry file, a timeout, a self-test corpus (NFR-035), and the D-1 fail-closed behavior for its guarded class.

These resolve OQ-3, OQ-4, and OQ-10 and unblock Steps 2, 3, 4, 11, 12, 13, 22, and 29. The requirements and the task plan are synced to these decisions in a follow-up batch.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
