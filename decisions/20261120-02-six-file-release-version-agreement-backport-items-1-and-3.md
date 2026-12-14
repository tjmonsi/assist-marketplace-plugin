# Six-file release version agreement (backport items 1 and 3)

Source: DECISIONS.md:584-587

## 2026-11-20: Six-file release version agreement (backport items 1 and 3)

Decision: the release-check runner's version-agreement section compares six places, the five FR-194 version files (plugin.json, marketplace.json, the CLAUDE.md Plugin line, the README heading, the MARKETPLACE heading and Versioning sentence) plus the newest root CHANGELOG heading when one is present; a mismatch is a finding and an absent heading is allowed when no release is requested. FR-194 is extended to name the root CHANGELOG as the sixth file, and FR-173 (plugin.json and marketplace.json equal) is brought in line. The runner reports each check as an independent section so one failing section never hides another, with exit codes 0 clean, 1 findings, and 2 operational error.
Plan: .agent/main-plan/plan-assist-pi-backport-20261120-0314.md
