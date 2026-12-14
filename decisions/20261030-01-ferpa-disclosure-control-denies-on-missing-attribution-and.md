# FERPA disclosure control denies on missing attribution and is fail-closed

Source: DECISIONS.md:331-334

## 2026-10-30: FERPA disclosure control denies on missing attribution and is fail-closed

Decision: Specializes the FERPA disclosure-recordation control (FR-246), added under the 2026-10-28 "OQ-9 resolved; FERPA control reframed, HIPAA scope tightened" decision. When the control cannot record the receiving party or the legitimate interest for an outbound disclosure of education-record data, it denies the outbound send rather than logging and flagging, matching the PHI outbound guard (FR-233) chosen as its analogue and the "no unstated allowed" wording. Because it is deny-capable and guards student-record data leaving the session, FR-246 is added to the NFR-028 security-critical set, so it fails closed on an error, timeout, or unreadable configuration, as FR-233 does. This is the outbound-disclosure dimension; it does not change the internal FERPA access log (FR-230), which stays a log control that never denies on a missing purpose (OQ-6).
Plan: .agent/main-plan/plan-harness-governance-cleanup-20261030-0617.md
