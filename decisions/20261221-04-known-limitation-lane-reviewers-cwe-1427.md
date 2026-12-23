# Known limitation: lane reviewers, PR review spec scope from the PR's own copy (CWE-1427)

Source: decisions/20261221-04-known-limitation-lane-reviewers-cwe-1427.md (new)

Feature: lane-reviewers

Class: CWE-1427

Anchor: `specs/design-lane-reviewers.md`

Reason: The user chose that a PR review's spec scope uses the spec file as the PR has it, so a spec the PR adds or edits counts; the spec text is always passed to reviewers as untrusted data. A hostile PR can still shape its own review scope through that spec (finding S-8 at specs/design-lane-reviewers.md:195-200).

Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
