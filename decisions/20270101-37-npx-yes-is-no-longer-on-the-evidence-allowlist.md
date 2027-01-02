# npx yes is no longer on the evidence allowlist

Source: decisions/20270101-37-npx-yes-is-no-longer-on-the-evidence-allowlist.md (new)

Decision: The test and coverage allowlist no longer accepts npx --yes before jest or vitest, because it can download and run packages. npx --no and --no-install stay accepted. The spec and the release notes state the rule.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
