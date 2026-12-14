# FR-219 (goal-guard) joins the NFR-028 fail-closed set in blocking mode

Source: DECISIONS.md:505-508

## 2026-11-13: FR-219 (goal-guard) joins the NFR-028 fail-closed set in blocking mode

Decision: The user chose to formally add FR-219 (the goal-guard hijack guardrail), in its post-promotion blocking mode only, to the NFR-028 fail-closed membership set, mirroring the 2026-10-30 FR-246 addition. Surfaced by the Tranche 5 planning gate (finding M1): the goal-guard Tranche 5 delta specified blocking-mode fail-closed and cited NFR-028, but the FR-NFR-harness-governance.md NFR-028 enumeration (section 3.2) did not name FR-219, and this repo changes that set only by explicit decision. Effect: in blocking mode, when the goal-guard check errors or times out after reading its input on a would-block result, it withholds the result rather than letting it through (fail closed), consistent with the other blocking guards (pr-verdict-guard, phi-outbound-guard, ferpa-disclosure-guard, and code-scan FR-220). Advisory mode is unchanged and still fails open (NFR-026). Carry-through: the FR-NFR-harness-governance.md NFR-028 enumeration is updated to add FR-219 (blocking mode) in the Tranche 5 documentation sync (plan Step 8); the control register's CTL-219 row reflects fail-closed in blocking mode; the goal-guard spec cites this decision as the basis.
Plan: .agent/main-plan/plan-tranche5-control-register-20261113-1829.md
