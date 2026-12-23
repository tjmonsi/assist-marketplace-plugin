# Lane reviewers: PHI and FERPA guards cover inline PR comments

Source: decisions/20261223-01-lane-reviewers-disclosure-guards-cover-inline-comments.md (new)

Feature: lane-reviewers

Decision: Security finding RV-F13 (CWE-201) showed that the new inline PR comments post through gh api and bkt api calls that phi-outbound-guard and ferpa-disclosure-guard do not judge. The user chose to extend both guards (through the shared post-payload reader in hooks/lib/pr-verdict.js) so they read the payload file of the gh api pulls comments call and of the bkt api comments call, keeping inline comments everywhere; the guards stay fail-closed for the covered class. Security finding RV-F16 (CWE-706, outside the feature scope) is fixed: the direct-run branch search pins --repo like every other direct-run gh call.
Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
