# Known limitation: lane reviewers, hand-written inline-comment posts not fully judged (CWE-693)

Source: decisions/20261223-02-known-limitation-lane-reviewers-cwe-693.md (new)

Feature: lane-reviewers

Class: CWE-693

Anchor: `plugins/assist-plugin/hooks/lib/pr-verdict.js`

Reason: The user chose to accept that phi-outbound-guard and ferpa-disclosure-guard judge the inline-comment post in the form /do writes (gh api or bkt api with an explicit POST method and an --input file that reads as a regular file) and not every hand-written variant: a call with no method flag or two method flags, a -p value, a # fragment, a -F @file field, a bkt -F field, stdin or process-substitution input, a payload file the hook cannot resolve or read, and JSON escapes scanned raw (security findings RV-F17, RV-F18, RV-F19). Predicting every shell form from command text has no end; the guard docs state the covered form and these limits.

Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
