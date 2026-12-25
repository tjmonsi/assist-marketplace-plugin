# Policy readiness: the no-in-place-edit rule is enforced by review only

Source: decisions/20261223-18-policy-readiness-no-in-place-edit-rule-enforced-by-review-only.md (new)

Feature: policy-readiness-edits

Decision: The user accepted as a known limitation, after a correction of the premise, that the rule of decisions/20261223-17 (a released policy version is never edited in place) has no script or release test. An edit to rules/ made through a /do build step passes the OWASP for LLM gate; an edit made outside /do (a hand edit, a direct commit, a merged outside pull request, or a /bump release commit) gets no review, and only the Policy sha256 and Catalog sha256 lines of an approval record show the change, to a reader who compares them by hand. No release hash test is added.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
