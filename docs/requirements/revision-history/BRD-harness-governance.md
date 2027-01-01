| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-10-28 | [Author] | Initial draft |
| 1.1 | 2026-10-28 | [Author] | Align with the `DECISIONS.md` 2026-10-28 entry: A-9 flipped to enforced-by-default with opt-out; NFR-028 conflict settled; two-file compliance configuration; governed opt-out |
| 1.2 | 2026-10-30 | [Author] | Align with the `DECISIONS.md` 2026-10-28 entries on purpose capture and OQ-9: source reliability and scope updated for the verified HIPAA control and the reframed FERPA controls; constraints for hook-written purpose and protected governance paths; A-10 narrowed, A-11 added |
| 1.3 | 2026-10-30 | [Author] | Align with the `DECISIONS.md` 2026-10-30 entry on the revision-loop cap: A-4 states the cap of 10 (OQ-2 resolved) |
| 1.4 | 2026-11-24 | [Author] | BR-023 (Group A, evaluation benchmark harness) and BR-024 (Group B, reviewer and review machinery) added as DRAFT with SC-023 to SC-028, scope, constraints, A-12 to A-16, and glossary terms. Existing entries unchanged |
| 1.4 (note) | 2026-11-25 | [Author] | Status header aligned with `FR-NFR-harness-governance.md`. A-15 line anchor corrected (`llm-security-checklist.md:321-345`). A-12 and A-14 updated for OQ-13 settled and OQ-17 provisionally settled (`DECISIONS.md`, 2026-11-25). No version bump |
| 1.4 (note 2) | 2026-11-26 | [Author] | Group B (BR-024, Theme 6) approved per `DECISIONS.md`, 2026-11-26, "Approve Group B (reviewer machinery), unblock Track B for merge". The Status labels flip from DRAFT to Approved in the document status, the overview, the BR-024 row, the Theme 6 scope line, and A-16. Group A (Theme 5) stays DRAFT. No requirement text changed, no version bump |
| 1.4 (note 3) | 2026-11-26 | [Author] | Group A (BR-023, Theme 5) approved, with OQ-14 and OQ-15 carried as open operational items. The Status labels flip from DRAFT to Approved in the document status, the overview, the BR-023 row, the Theme 5 scope line, and A-16. No requirement text changed, no version bump |
| 1.4 (note 4) | 2026-11-26 | [Author] | OQ-14 and OQ-15 provisionally settled per `DECISIONS.md`, 2026-11-26, "Settle OQ-14 (provisional) and OQ-15 (local oracle via override) for the benchmark run". The Status line, A-14, and A-16 are updated: OQ-14 values (5, 0.05, 3, 3, 1) are provisional and to be revised with run-to-run variance data; the oracle lives in a local directory outside the published repository for now, a private git repository later, and the committed public configuration holds only a placeholder. No requirement text changed, no version bump |
| 1.5 | 2026-12-15 | [Author] | Feature-scoped review gates and accepted known limitations traced to BR-024 (BR-024 text unchanged): SC-029 and SC-030, a scope line, A-17, and glossary terms added, per `decisions/20261215-01-feature-scoped-review-gates-and-known-limitations.md`. The revision history table moved to this file |
| 1.5 (note) | 2026-12-16 | [Author] | SC-029 measure reads the gate-case result of the evaluation harness, read from a recorded plan file, per `decisions/20261216-06-scoped-review-gate-case-reads-recorded-plan-file.md`. No requirement text changed, no version bump |
| 1.6 | 2026-12-21 | [Author] | Lane reviewers, document reviewer, and PR size limit, settled by the user, per `decisions/20261221-01-lane-reviewers-parallel-lane-agents-document-reviewer-and-pr-size-limit.md`. BR-025, SC-031 to SC-033, A-18, a scope line, an out-of-scope row, a governance constraint, and two glossary terms added as Draft. A-15 notes that the parallel cap rises from three to four and cites its source lines (`dispatch.md:105`, `review-gate.js:28`). Fix pass 1 (2026-12-21): the scope line and SC-033 include the Report Quality Gate (cap 3) and the PR re-review loop, SC-031 names the PR review report as the record for a PR review, and the FR-341 out-of-scope row notes the narrowing. Fix pass 2 (2026-12-21): the PR re-review loop is dropped (a PR review run ends at the post and a re-review is a new run), so the scope line and SC-033 cover `/do` review gates only. BR-024 text unchanged. Version bumped to 1.6 in lockstep with the URD, FR-NFR, and JSON |
| 1.6 (note) | 2026-12-21 | [Author] | Fix pass 3 (2026-12-21), no version bump. The scope line, SC-031 to SC-033, and A-15 use the defined settings of "Settings and applicability (FR-351 to FR-374)" in `FR-NFR-harness-governance.md` ("capped `/do` gate", "PR review run") and cite the FR ids instead of restating conditions. SC-031 states the cap of four at the Code Review gate and five in a PR review run |
| 1.6 (note 2) | 2026-12-23 | [Author] | The Group B governance constraint names a user-approved decision record (a `decisions/` file once the per-decision layout is in effect) instead of a `DECISIONS.md` entry, per `decisions/20261223-07-approval-records-read-from-decisions-and-decisions-md.md`. Fix pass 1 (2026-12-23): SC-021 measure reads an approval record (a `decisions/` file or a `DECISIONS.md` entry) naming the current policy version, and the write-guard governance constraint and the Opt-out glossary row name a decision record, per `decisions/20261223-08-approval-records-profile-opt-out-records-in-decisions.md`. No requirement text changed, no version bump |
| 1.6 (note 3) | 2027-01-01 | [Author] | Current-state cleanup for 1.21.0, no version bump: status and shipped labels read Built; line citations became names; A-4, A-8, A-15, A-16, and the fail-closed constraint state current behavior. Review fixes: origin paragraph, Theme 6 scope line, Group A and Group B extension 2 constraints, A-9 (the sentence on the earlier opt-in assumption removed), A-17, and A-18 |

## Removed text

### Superseded status and assumption text (removed 2027-01-01)

```text
Status: Approved (Themes 1 to 6; Theme 5 / Group A carries OQ-14 and OQ-15 as provisionally settled operational items, 2026-11-26). The Theme 6 Group B extension (1.5), including SC-029 and SC-030, is Draft until the document chain is signed off. BR-025, SC-031 to SC-033, and A-18 (Group B extension 2, 1.6) are Draft on the same terms
Overview: Version 1.4 adds two clearly separated groups: Group A (theme 5, Approved 2026-11-26) and Group B (theme 6, Approved 2026-11-26).
A-4: the cap of 10 replaces the earlier default of 3 from the LLM security checklist.
A-8: `.agent/logs/governance/audit.jsonl` is named in the LLM security checklist, but a search of `plugins/assist-plugin/hooks/` found no code that writes it. This roadmap treats it as a log to create, not an existing one.
A-15: Version 1.6 raises the cap of three concurrent dispatches to four at the Code Review gate and to five in a PR review run.
A-16: Group B is approved (2026-11-26). Neither changes the status or the approved text of FR-214 to FR-249 or NFR-026 to NFR-036.
```

### Review-replaced text (removed 2027-01-01)

```text
Origin: the gap number and file line are cited.
Theme 6 scope: and four new agents on Opus at high effort.
Group A constraint: evals/README.md citation for the sandbox backend pointed at line 40.
Group B extension 2 constraint: the four new agents hold no write or shell tool; the agent count moves from 16 to 20 in every place that CLAUDE.md lists.
A-9: This replaces the earlier opt-in assumption for HIPAA and FERPA (`DECISIONS.md`, 2026-10-28, "Compliance profile flags, enforced by default").
A-17: `/pr-review` and the `/do` PR review step are deferred to a follow-up request.
A-18: The four new agents run on Opus at high effort.
```
