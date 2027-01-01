# Revision history: spec-orchestration-dispatch

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added the renderer as a named generated-file exception, extended the fix-pass snapshot to every pass with a two-way diff, and added the last fix diff file path plus the mismatch lines, searched sites, and disputed-point table to the re-review prompt as untrusted data (FR-383, FR-380, FR-381, FR-379, FR-389, NFR-054). Prior changes are recorded in the in-spec Change Log sections. |
| 1.8 delta (Review) | 2026-12-31 | Toni-Jan Keith Monserrat | Extended the re-review and confirming-review prompt construction: the confirming-review prompt carries no prior findings, diff path, changed-paths list, or required sites and keeps the known-limitation and disputed-point blocks, and a spec or design document's gate prompt carries the spec-check mismatch lines and the "spec checks" line as untrusted data (FR-390, FR-391, FR-397, FR-381, NFR-054). Prior changes are recorded in the in-spec Change Log sections. |
| 1.9 merge (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the entries dated 2026-10-16, 2026-10-17 (two), 2026-10-22 (with the fold and its two rework notes), 2026-11-05, 2026-11-13, 2026-11-19, 2026-12-13, 2026-12-16, 2026-12-21, 2026-12-30, and 2026-12-31 into the body; removed Scenarios "Bitbucket remote" and "Unsupported host" and the closed Open question 1. Applied the approved current-state rows for Requirements 6, 11, 12, 19, 20, 21, and 26 and the review corrections against the shipped flow. |

## Removed text

### Requirement 14 :: Bitbucket remote (removed 2027-01-01)

````markdown
##### Scenario: Bitbucket remote (PLANNED, 1.12.0)

- **GIVEN** an `origin` fetch URL `https://bitbucket.org/acme/shop.git` and `/do review PR 123`
- **WHEN** the step starts
- **THEN** the step SHALL read `failed` with `error_class` `precondition-failed` and the message to run `/pr-review` directly (`DECISIONS.md:208-211`)
- **AND** no `bkt` command and no `gh` command SHALL run, `/do` SHALL start no reviewer, and nothing SHALL be posted
````

### Requirement 14 :: Unsupported host (removed 2027-01-01)

````markdown
##### Scenario: Unsupported host (PLANNED, 1.12.0)

- **GIVEN** an `origin` fetch URL on a Bitbucket Server host such as `https://bitbucket.example.com/scm/ACME/shop.git`
- **WHEN** the step starts
- **THEN** the step SHALL read `failed` with `error_class` `precondition-failed`, `/do` SHALL tell the user to run `/pr-review` directly, and `/do` SHALL run no fetch and start no reviewer
````

### Open question 1 (removed 2027-01-01)

````markdown
1. **Closed.** The removal command of Requirement 15 used unquoted globs (`pr-<N>'.*` and `pr-<N>'-*`), which fail under zsh, or bash with `failglob`, when a pattern matches no file. The user settled it on 2026-10-22: the cleanup uses no glob and removes the five PR files by exact name after the symlink guard (`DECISIONS.md:263-266`); Requirement 15 states the built command.
````
