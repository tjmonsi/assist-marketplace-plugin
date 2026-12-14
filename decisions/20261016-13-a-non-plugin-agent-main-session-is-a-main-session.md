# A non-plugin --agent main session is a main session

Source: DECISIONS.md:133-136

## 2026-10-16: A non-plugin --agent main session is a main session

Decision: refines the 2026-10-13 protected-path entry. fsa-write-bar treats a call with an `agent_type` but no `agent_id` (a main session started with `--agent`) as the main session, so /do running under a custom main agent can still write `DECISIONS.md` and `.agent/main-plan/**`. Subagents (an `agent_id` present) stay denied.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
