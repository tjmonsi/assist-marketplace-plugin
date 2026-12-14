# Compliance flag is read from the committed settings file directly

Source: DECISIONS.md:304-307

## 2026-10-28: Compliance flag is read from the committed settings file directly

Decision: Corrects the read mechanism in the earlier 2026-10-28 entry "Compliance profile flags, enforced by default". That entry's first paragraph described the hooks reading the profile flag from the merged process environment, which contradicts its own fourth paragraph and FR-243. The authoritative mechanism is the direct read: the hooks parse the `env` block of the committed project `.claude/settings.json` themselves and never use the merged process environment, because Claude Code settings precedence (`mods/types/claude-code.d.ts`) places `.claude/settings.local.json` above the project file, so a merged process-environment read would carry a personal local override and silently disable enforcement. The flag's location is unchanged (the `env` block of the committed `.claude/settings.json`); only the read path is pinned to a direct parse of the committed project file. An absent flag in the committed file leaves all three profiles enforced. This supersedes the process-environment phrasing in the first paragraph of the earlier entry; the harness-governance requirements (FR-231, FR-243, the BRD technical constraint, and the JSON mirror) already state this direct read.
Plan: .agent/main-plan/plan-compliance-config-sync-20261028-1100.md
