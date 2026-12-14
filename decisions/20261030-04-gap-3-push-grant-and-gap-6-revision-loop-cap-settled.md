# Gap-3 push grant and gap-6 revision-loop cap settled

Source: DECISIONS.md:354-365

## 2026-10-30: Gap-3 push grant and gap-6 revision-loop cap settled

Decision: Settles the two remaining Tranche 1 gap-closure items of the harness-governance roadmap (D-3 and D-7/OQ-2).

Push grant (D-3, gap 3): the project standardizes on the grant `Bash(git push origin *)` in place of the broad `Bash(git push *)`, matching FR-216. The plugin never edits a settings file; the user applies the narrow grant in `.claude/settings.local.json`, and `/assist-plugin:health` flags any `permissions.allow` entry that grants `git push` without `origin` or a broader family that includes it. The health-check code and the documentation recommendation ship regardless (Step 7); gap 3 is marked closed (Step 10) only after the user has applied the narrow grant.

Revision/review iteration cap value (D-7, OQ-2, gap 6): the documents standardize on a cap of 10 iterations, with two consecutive LGTMs as the normal pass, which is the review-protocol behavior already in force. FR-218's roadmap default of 3 is raised to 10 so the requirement and the review protocol agree on one number; the scattered "max 10" / "10 iterations" mentions stay at 10 and are reconciled to this single value.

At-cap behavior (D-7, OQ-2): FR-218 wins over the review protocol's "Exhausting a gate" step. At the cap the orchestrator runs no further developer or reviewer round; it presents the unresolved findings to the user with the choices continue, waive, or abort, and records a waive in the plan file the way other waiver state is recorded (`.agent/main-plan/**`, orchestrator-written). The review protocol's "one binding code-reviewer pass at the bound" is amended to this escalation, so the two no longer conflict.

These resolve OQ-2 and unblock Steps 7, 8, and 10 (gaps 3 and 6). The requirements (FR-216 already states the grant; FR-218's cap default) and the task plan and the review-protocol documents are synced to these decisions in a follow-up batch; the review-protocol change is on the LLM surface, so its implementation (Step 8) takes the OWASP-for-LLM gate.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
