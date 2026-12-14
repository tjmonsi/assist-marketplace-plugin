# Broadened .agent-hygiene negation scan sources (backport follow-up item 2)

Source: DECISIONS.md:589-592

## 2026-11-20: Broadened .agent-hygiene negation scan sources (backport follow-up item 2)

Decision: the release-check .agent-hygiene section's negated-rule check scans the root .gitignore, nested .gitignore files under the repository, .git/info/exclude, and the global core.excludesFile (resolved via git config), flagging any negated rule that targets .agent or a path under it from any of these sources. Including the global excludes file makes release-check results machine-dependent (the same commit can pass on one machine and fail on another); the user accepted this trade-off. This broadens the as-built root-only scan; FR-253 and spec-release-check Requirement 7 already state "each negated rule whose pattern targets .agent" without limiting the source, so this is a spec-scenario and data-table delta, not a requirement change.
Plan: .agent/main-plan/plan-assist-pi-backport-followups-20261120-0753.md
