# OQ-9 resolved; FERPA control reframed, HIPAA scope tightened

Source: DECISIONS.md:322-329

## 2026-10-28: OQ-9 resolved; FERPA control reframed, HIPAA scope tightened

Decision: Resolves OQ-9 from a read-only researcher verification against the cited regulation text (CFR 2023 editions on govinfo.gov: 34 CFR 99.32 at https://www.govinfo.gov/content/pkg/CFR-2023-title34-vol1/xml/CFR-2023-title34-vol1-sec99-32.xml ; 45 CFR 164.312(b) at https://www.govinfo.gov/content/pkg/CFR-2023-title45-vol2/xml/CFR-2023-title45-vol2-sec164-312.xml ).

HIPAA (45 CFR 164.312(b)): verified. The agent-level audit log of actions on PHI-tagged paths implements the Audit Controls standard's record function. The requirement wording is tightened: the standard requires mechanisms that record and examine activity, so the control must also support review of the log, and 164.312(b) is one required technical safeguard among several (access control, integrity, authentication, transmission security, plus administrative and physical safeguards), so the control is not described as full HIPAA compliance. The HIPAA audit control (FR-232) may be marked verified against 164.312(b) with this scope.

FERPA (34 CFR 99.32): the internal-access log does not implement 99.32. 99.32 governs recording disclosures of education-record PII to outside parties and requests for access, not an institution's internal reads; 99.32(d)(2) exempts a school official with legitimate educational interest (the analogue of an internal agent), and 99.32(a)(3)(ii) makes recording the party's legitimate interest mandatory, which conflicts with an optional "unstated" purpose. Chosen reframe (both): (1) keep the internal access log but recite it as general FERPA governance support, not 99.32 recordation; and (2) add a disclosure-recordation control on outbound education-record data, analogous to the PHI outbound guard: log each disclosure to an outside party with the receiving party and the legitimate interest, no "unstated" allowed, applying the 99.32(d) exceptions. The FERPA access requirement (FR-230) is split accordingly; the disclosure-recordation control is a new requirement, and only it is cited against 34 CFR 99.32. Outbound disclosure detection is imperfect and that limit is recorded with the new control.
Plan: .agent/main-plan/plan-harness-governance-20261028-0759.md
