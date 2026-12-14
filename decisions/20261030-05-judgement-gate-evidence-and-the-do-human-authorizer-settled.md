# Judgement-gate evidence and the /do human authorizer settled

Source: DECISIONS.md:367-376

## 2026-10-30: Judgement-gate evidence and the /do human authorizer settled

Decision: Settles two open items of the harness-governance evidence and attribution design (D-8/OQ-1 and OQ-7).

Evidence for judgement-based gates (D-8, OQ-1): a judgement-based gate (OWASP Clear, LLM Security Clear, Approved for merge) clears only on two pieces of evidence together, per FR-221: a scanner exit code and a verdict from a reviewer agent other than the producer carrying file:line findings. The required scanner exit code comes from the plugin's own scripts, which are always present: `check-fsa-tables.js`, `sync-writing-standard.js`, the FR-217 pattern/secret scanner, and the health self-tests. An external security scanner (for example semgrep or CodeQL) is optional: when one is installed its exit code is recorded as additional evidence, but a gate never depends on an external scanner being present, so it can always clear on the in-plugin exit code plus the reviewer verdict. A sign-off string emitted by a model never clears a gate, and the orchestrator, not the reviewer, writes the gate record; reviewers stay read-only (NFR-027).

Human authorizer under /do (OQ-7): the human authorizer recorded in the FR-227 attribution fields is the user who approved the plan, recorded as a reference to that approval (the plan's "Approved" decision or the approval message id), never the message text (NFR-031). Actions the approved plan authorizes carry that reference. An autonomous action, or one with no user approval, records the authorizer field as `none` with a reason; the field is never omitted (FR-229 scenario). This needs no per-action prompt.

These resolve OQ-1 and OQ-7 and unblock Steps 18 and 22. The requirements and the task plan are synced to these decisions in a follow-up batch.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
