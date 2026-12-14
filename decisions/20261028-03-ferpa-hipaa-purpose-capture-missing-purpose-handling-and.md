# FERPA/HIPAA purpose capture, missing-purpose handling, and governance path protection

Source: DECISIONS.md:309-320

## 2026-10-28: FERPA/HIPAA purpose capture, missing-purpose handling, and governance path protection

Decision: Settles three compliance open items for the harness-governance roadmap.

Purpose capture (OQ-11, D-11): a hook writes the FERPA/HIPAA session purpose record from a purpose the user declares, and the access-logging hooks read that record. The writer is a hook, not the orchestrator, so model output or file and PR text in context cannot forge the stated purpose (the same trust model as the PR confirmation store). When the user declares no purpose, the access log records the purpose as `unstated` and flags the record.

Missing purpose (OQ-6): an access to a tagged path with no recorded purpose is logged as `unstated` and flagged, never denied on the missing purpose alone. A read-time hook sees a path, not a purpose, so a deny would block legitimate work; this keeps the FERPA access control (FR-230) a log control, not a deny control, on the purpose dimension.

Governance path protection (D-2, remaining paths): the confirmation store, `.agent/logs/governance/**`, the session purpose record, and the rule-mode store are added to the Write guard lists and protected from every subagent write, so a subagent cannot tamper with governance evidence or toggles. This settles the remaining D-2 paths; the `.claude/settings.json` and `.agent/governance/profile.json` paths were settled in the earlier 2026-10-28 entry as D-12.

OQ-9 (verify FERPA 34 CFR 99.32 and HIPAA 45 CFR 164.312(b) text): the user chose to verify now by a researcher pass; the verification outcome is recorded in a later entry. Until it lands, both controls stay labeled "to verify" per NFR-033.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
