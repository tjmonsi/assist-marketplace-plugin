# Lane reviewers: PR review file list and commands stated once

Source: decisions/20261223-04-lane-reviewers-pr-review-commands-stated-once.md (new)

Feature: lane-reviewers

Decision: After two consecutive fix-induced re-reviews in the OWASP for LLM Gate of the lane-reviewers build, a design pass found the cause: the PR review file list and the read-back, set check, post, and Cleanup commands were written by hand in several documents and again in each test. The user chose the design fix. The Paths section of plugins/assist-plugin/skills/do/references/pr-review-flow.md is the one list of fixed names, with the set files and comment files placeholders; one read-back command serves every run and prints the set hash on its last line; every fenced post command starts with the set check; one Cleanup command removes every fixed name. A copy in another document is allowed only when a test pins it to the canonical form after a stated substitution, and the tests run the Cleanup and the read-back with the set check under bash (tests/skills/contracts-pr-review-set-check.test.js).
Plan: .agent/main-plan/plan-lane-reviewers-20261221-1740.md
