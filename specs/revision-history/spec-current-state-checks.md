# Revision history: spec-current-state-checks

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-31 | [Author] | Split from `specs/spec-current-state.md` 1.1 with no change of meaning: Requirements "Loss check script", "Marker check script", and "Both scripts treat content as data", with their output and error rows, the Node.js and `hooks/lib/code-rules.js` dependency rows, KL-43, KL-44, SKL-43, and the traceability rows of FR-408, FR-411, NFR-056, KL-43, and KL-44 |
| 1.1 | 2026-12-31 | [Author] | Planning review fixes, round 2: Requirement "Loss check script" adds letter-suffixed numbers, range expansion with its limits, and the fence-length rule; the `scripts/lib/requirements-markdown.js` dependency row moved here |
| 1.2 | 2027-01-01 | [Author] | From FR-408 and the behavior of the two scripts: changed Requirement "Loss check script" (no Recommended mark while an item is missing, exit 2 causes, caps, fence rules), Requirement "Marker check script" (exit 2 causes, marker cap, wrapped citations), and scenario "Both scripts treat content as data :: Hostile fixture"; added scenarios "Loss check script :: Missing item at sign-off", ":: Design reference without the spec", ":: Exactly at the character cap", and ":: Shorter or deeper fence inside a block", "Marker check script :: Citation wrapped between "Change" and "Log"" and ":: Over the marker cap", and "Both scripts treat content as data :: Hostile fixture over a cap"; Status set to Review |
| 1.3 | 2027-01-01 | [Author] | Review fix: changed Requirement "Loss check script" (a summary-table row does not count when the same block defines the requirement by a heading) |
| 1.4 | 2027-01-01 | [Author] | Release-end edit: removed the cleanup wording from Requirement "Marker check script" |

## Removed text

### Cleanup wording of Requirement: Marker check script (removed 2027-01-01)

````markdown
`/do` runs it at the end of the cleanup and, on the changed files, before each document sign-off, and shows the lines or the reason it did not run.
````
