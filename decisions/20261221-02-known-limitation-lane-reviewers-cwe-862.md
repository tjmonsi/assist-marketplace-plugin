# Known limitation lane-reviewers CWE-862

Source: decisions/20261221-02-known-limitation-lane-reviewers-cwe-862.md (new)

Decision: The user accepted class CWE-862 at `plugins/assist-plugin/hooks/impl/pr-verdict-guard.js` as a known limitation: the Bitbucket Cloud request-changes verdict posted through a bkt api call is not checked by the PR-verdict guard; the pr-post-ask prompt still applies.
Feature: lane-reviewers
Class: CWE-862
Anchor: `plugins/assist-plugin/hooks/impl/pr-verdict-guard.js`
Reason: `plugins/assist-plugin/hooks/impl/pr-verdict-guard.js:7` user chose known limitation at the step 1 Planning Document Review gate, pass 1 (R-18)
Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
