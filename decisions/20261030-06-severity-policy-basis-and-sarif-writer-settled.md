# Severity-policy basis and SARIF writer settled

Source: DECISIONS.md:378-387

## 2026-10-30: Severity-policy basis and SARIF writer settled

Decision: Settles the two Tranche 4 items of the harness-governance roadmap (D-4 basis and D-9/OQ-8), with one part of D-4 deferred as noted.

Severity-policy basis (D-4, partial): FR-237 requires a severity policy approved in DECISIONS.md before any rule blocks on severity, but the policy text is not yet drafted, so it is not formally approved here. The basis the draft MUST follow is settled now: the four levels (CRITICAL, HIGH, MEDIUM, LOW) are aligned to a recognized rubric (OWASP risk rating or CVSS bands) and carry repo-specific examples drawn from this plugin's hook and LLM-surface risks; each finding carries a confidence level of High, Medium, or Low; and the SARIF result-level mapping is CRITICAL and HIGH to error, MEDIUM to warning, LOW to note. Step 31 drafts `rules/severity-policy.md` to this basis, and the user formally approves the concrete policy text with a later DECISIONS.md entry (whose exact heading Step 31 fixes so Step 32 can read it). Until that approval entry exists, no rule blocks on severity; the advisory-baseline-first rule of FR-238 still applies. This resolves the basis of D-4; the formal policy approval stays open.

SARIF writer (D-9, OQ-8): the component that writes the SARIF file is the /do orchestrator. The reviewer agents are read-only (Read, Grep, Glob, LSP) and cannot write, so a reviewer returns the SARIF content or the findings and the orchestrator writes the `.sarif` file, the same component that already writes plan files and gate records (consistent with the D-8 decision that the orchestrator, not the reviewer, writes the gate record). No subagent write path is added to the write bar. Uploading the SARIF to GitHub is a posting action and falls under the FR-214 confirmation rule. `lib/sarif.js` stays a pure converter (SARIF 2.1.0, result level from severity, location from file and line; a finding with no location is left out and listed as not exported with the reason).

D-9/OQ-8 is resolved and unblocks Step 34. D-4's basis unblocks the drafting of Step 31, with its formal approval still pending the drafted policy; Steps 32, 33, 35, 36 stay blocked on that approval. The requirements and the task plan are synced to these decisions in a follow-up batch.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
