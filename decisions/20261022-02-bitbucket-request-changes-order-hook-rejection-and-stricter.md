# Bitbucket request-changes order, hook rejection, and stricter checks

Source: DECISIONS.md:228-231

## 2026-10-22: Bitbucket request-changes order, hook rejection, and stricter checks

Decision: refines the earlier 2026-10-22 entry. On Bitbucket Cloud a returned verdict posts the findings as a comment first and then makes the request-changes call; when the comment fails, no request-changes call is made. Rejecting the ask-hook prompt after a /do confirmation leaves the step completed with the post recorded as declined, no retry, and the PR files removed; when only the second prompt of a Bitbucket approve-then-comment pair is rejected, the approval is recorded as posted and the comment as declined. `/bump --path` also rejects a segment made only of dots and is normalized before validation. Cleanup matches `pr-<N>.*` and `pr-<N>-*` only. The ask hook also asks on a `bkt api` call with a body flag and no method, until the bkt default method is confirmed. Requirements: FR-143, FR-195, FR-206, FR-208, FR-209 (docs/requirements/FR-NFR-assist-plugin.md, section 9 open points 3, 5, 6, 7, 9).
Plan: .agent/main-plan/plan-post-1-12-0-followups-20261017-0406.md
