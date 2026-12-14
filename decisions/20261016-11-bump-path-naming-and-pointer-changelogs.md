# /bump --path naming and pointer changelogs

Source: DECISIONS.md:123-126

## 2026-10-16: /bump --path naming and pointer changelogs

Decision: `/bump --path <dir>` commits `chore: bump <dir> to X.Y.Z` and tags `<dir-with-slashes-as-dashes>-vX.Y.Z`. When the target CHANGELOG is a pointer to another changelog, /bump writes the release entry into the file it points to. `--no-commit` creates no tag.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
