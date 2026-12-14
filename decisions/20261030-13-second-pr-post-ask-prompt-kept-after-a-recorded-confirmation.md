# Second pr-post-ask prompt kept after a recorded confirmation (PN-5)

Source: DECISIONS.md:437-440

## 2026-10-30: Second pr-post-ask prompt kept after a recorded confirmation (PN-5)

Decision: The FR-214 confirmation deny guard is additive. `pr-post-ask` stays unchanged and keeps its tested no-deny contract, so after a recorded confirmation the user may still see the `pr-post-ask` prompt (two prompts on a PR review, approve, or decline), accepted as defense in depth. The guard does not suppress `pr-post-ask` and the two hooks are not coupled. This settles PN-5: FR-214's "the deny replaces the current ask" is read as the confirmation guard taking over the deny decision for the posting action, not as removing the `pr-post-ask` prompt.
Plan: .agent/main-plan/plan-commit-settle-notes-20261030-1838.md
