# Build-time open items resolved (PN-1, PN-7, Step 18, Step 34, Step 3 binding)

Source: DECISIONS.md:394-409

## 2026-10-30: Build-time open items resolved (PN-1, PN-7, Step 18, Step 34, Step 3 binding)

Decision: Settles five build-time open items of the harness-governance task plan, grounded in a read-only check of the current Claude Code hooks documentation (https://code.claude.com/docs/en/hooks). The documentation check corrected one plan premise: command hooks are not offline and not on a 5-second timeout (the documented command-hook default timeout is 600 seconds, 30 on UserPromptSubmit), and built-in `prompt` (single-turn model eval), `agent`, and `http` hook types exist, so a hook can call a model; label the specific routing and id facts below directional until verified by logging a live hook payload.

PN-1 (FR-219 goal-alignment guardrail): the alignment check stays rule-based and advisory-first (FR-238), not a model-calling hook, even though a `prompt`-type hook could call a model. Reason: the check reads attacker-controlled text (PR, web, tool output), so a model-eval hook would itself be a prompt-injection surface; a deterministic rule-based check is kept and may be revisited after a baseline. This updates the earlier "hooks are deterministic/no-model" premise to "model hooks exist, but FR-219 deliberately stays rule-based"; FR-219's requirement wording is corrected accordingly in a follow-up sync.

PN-7 (exit status for FR-221/Step 17): PostToolUse input carries no exit code (only `tool_response` with stdout/stderr/interrupted/isImage). The plugin reads a command's exit status from the PostToolUseFailure event's `error` field (leading "Exit code N") and treats a PostToolUse success event as exit 0. No wrapper script is added. The success/failure routing is directional until verified by logging; if a precise success-path exit code is ever needed, a wrapper is the fallback.

Step 18 (judgement-gate evidence scanners, FR-221): the in-plugin scanner exit code per gate is fixed as an explicit mapping, not left a proposal: OWASP-for-LLM Clear rests on `check-fsa-tables.js` plus `sync-writing-standard.js` plus the health self-tests (and the FR-217 scanner); the code Security/OWASP Clear rests on the FR-217 pattern/secret scanner; Coverage >= 70% rests on the test runner's coverage exit; Approved-for-merge rests on the aggregate of those plus a verdict from a code-reviewer other than the producer. The rule text states this mapping. An external scanner stays optional additional evidence (per the earlier D-8 decision).

Step 34 (SARIF upload governance, FR-241): uploading the SARIF file to GitHub stays governed by the FR-214 confirmation rule in the PR-review flow document as a posting action; no new deny guard is added and the Step 4 PR-verdict guard is not widened to the upload command. Recorded as a known limit: enforcement rests on the flow being followed, not on a hook deny.

Step 3 (FR-242 confirmation binding): the UserPromptSubmit confirmation hook ties a typed confirmation to a specific PR and verdict using a per-action token, because the hook sees only the prompt text and session_id (no documented correlation field) and a pasted or injected affirmative can look like a typed one. When /do shows the PR+verdict draft it writes a pending-action record (PR, verdict, a short random token, session_id) to the confirmation store; the user confirms by including the token; the hook matches the token to the pending record before writing the confirmation. An affirmative without the matching token does not confirm (fail-closed against injected or pasted text), consistent with FR-242's rule that a subagent and PR/web/file text cannot create a confirmation.

These resolve PN-1 and PN-7 and settle the Step 18, Step 34, and Step 3 judgement calls. The task plan and the FR-219 requirement wording are synced to these decisions in a follow-up batch.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
