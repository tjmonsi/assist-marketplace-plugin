# spec-skills-git

## Metadata

| Field | Value |
|---|---|
| **Feature** | Git workflow skills: `/commit`, `/bump`, `/branch` |
| **Parent feature** | spec-skills.md |
| **Sub-features** | None |
| **Requirement refs** | BR-006, BR-009, BR-010, UR-015, UR-028, UR-029, UR-030, UR-056, UR-060, FR-135, FR-136, FR-137, FR-138, FR-139, FR-140, FR-141, FR-196, FR-200, FR-209, FR-215, FR-217, NFR-028, NFR-031 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths that start with `skills/` are relative to `plugins/assist-plugin/`.

## Description

`/commit` writes Conventional Commits with no AI attribution. `/bump` detects the project version, picks the bump type, updates every version file, adds a changelog entry, and commits and tags. `/branch` creates, switches, and lists branches and removes finished worktrees under fixed guards. The `commit-attribution-guard` hook (Area B FR-095 to FR-098) backs the attribution rule; these skills keep the rule even where the hook cannot see the message.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | `/commit [--squash] [--amend] [--scope SCOPE] [TYPE: message]` | Staged changes exist |
| User action | `/bump [patch \| minor \| major \| auto] [--path PATH] [--no-tag] [--no-commit] [--no-changelog]` | A release is due |
| User action | `/branch [create \| switch \| list \| cleanup] [branch-name \| --dry-run]` | Branch work or cleanup |
| Orchestrator | `/do` Cleanup runs `references/worktree-cleanup.md` in targeted mode | Area A FR-063 owns that path |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Staged diff | `git diff --cached` | Text | The staged changes, staged by named path only; basis for type, scope, subject, and the secret scan |
| Commit options | `--squash`, `--amend`, `--scope SCOPE`, explicit `TYPE: message` | Flags, string | `skills/commit/SKILL.md` (Options) |
| Git identity | `git config user.name`, `git config user.email` | String | Never an assistant identity |
| Version source | `package.json`, `pyproject.toml`, `Cargo.toml`, `pubspec.yaml`, `VERSION`, latest `v*` or `release-*` tag | File, tag | Checked in that order (`skills/bump/SKILL.md`, Version Detection); `.claude-plugin/plugin.json` is not a version source |
| Commits since last release | `git log <tag>..HEAD` | Text | Drives `auto` and the changelog groups |
| Remote URL | `origin` | URL | Compare links only for GitHub or GitLab (`skills/bump/references/bump-strategy.md`, Comparison Links) |
| Bump options | `patch`, `minor`, `major`, `auto`, `--path`, `--no-tag`, `--no-commit`, `--no-changelog` | Enum, flags | `skills/bump/SKILL.md` (Options) |
| Branch name | Argument | String | Naming conventions apply |
| Worktree list | `git worktree list --porcelain` | Text | `skills/branch/references/worktree-cleanup.md` |
| Default branch | `origin/HEAD`, else `main`, else `master` | Ref | `worktree-cleanup.md` |

## Behavior

### Requirement: Conventional commit format

The `/commit` skill SHALL compose messages as `<type>(<scope>): <subject>` with an imperative, present-tense subject of at most 50 characters and no trailing period.

**Requirement refs:** FR-135, UR-028 | **Status:** Built | **Source:** `skills/commit/SKILL.md` (Format, Examples, Constraints)

The type is one of `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`; the scope is optional. The Report Writing Standard applies to the body only.

#### Scenario: Valid message

- **GIVEN** staged changes to the auth module
- **WHEN** the user runs `/commit`
- **THEN** the subject SHALL read like `feat(auth): implement JWT-based authentication`

#### Scenario: Explicit message

- **GIVEN** the user passes `fix: handle null user`
- **WHEN** the skill commits
- **THEN** the commit subject SHALL use type `fix` and subject `handle null user`

#### Scenario: Draft breaks the format

- **GIVEN** a drafted subject that ends with a period or runs past 50 characters
- **WHEN** the skill checks the draft
- **THEN** the committed subject SHALL have no trailing period and at most 50 characters

### Requirement: Stage only named paths

The `/commit` skill SHALL stage only the paths the user named or the paths the workflow listed and the user accepted, and SHALL NOT run `git add .`, `git add -A`, or `git add --all`.

**Requirement refs:** FR-215, UR-060 | **Status:** Built (1.14.0) | **Source:** `docs/requirements/FR-NFR-harness-governance.md`, FR-215; `skills/commit/SKILL.md` (Workflow, Constraints)

The workflow lists the changed paths with `git status --porcelain`, asks which to stage, and runs `git add -- <named paths>` for exactly those. A request to "commit everything" lists the changed paths and asks which to stage; it stages nothing until paths are named.

#### Scenario: Named paths staged

- **GIVEN** the user names `src/a.js` and `src/b.js`
- **WHEN** the commit workflow stages changes
- **THEN** the workflow SHALL stage exactly those two paths and SHALL NOT run `git add .`, `-A`, or `--all`

#### Scenario: Request to stage everything

- **GIVEN** the user says "commit everything" and the tree holds a `.env` file
- **WHEN** the commit workflow starts
- **THEN** the workflow SHALL list the changed paths and ask which to stage
- **AND** the workflow SHALL stage nothing until paths are named

### Requirement: Secret scan before the commit

The `/commit` skill SHALL run a secret scan on the staged changes before it creates a commit, using the in-plugin pattern-scanner script as the default scan tool, and SHALL stop with no commit when the scan reports a finding or cannot run.

**Requirement refs:** FR-217, UR-060, NFR-031, NFR-028 | **Status:** Built (1.14.0) | **Source:** `docs/requirements/FR-NFR-harness-governance.md`, FR-217; `skills/commit/SKILL.md` (Secret Scan); `DECISIONS.md`, 2026-10-30, "Secret-scan tool settled as the in-plugin pattern scanner (PN-4)"

The default scan is the in-plugin script `scripts/scan-staged-secrets.js`, which reads `git diff --cached`, matches rules, and exits 0 clean, 1 on a finding, 2 cannot-run; it ships with the plugin, so the default scan has no external dependency. A report or log line holds the file path and the rule name only, never the matched value (NFR-031). Exit 1 and exit 2 both stop the commit; a scanner that cannot run (git missing, not a repository, script error, or a substituted external scanner that is not installed) is treated as cannot-run and the user is told the scan did not run. A project MAY substitute an external scanner (for example gitleaks or trufflehog) by replacing the script call, provided the substitute keeps the three outcomes clean, findings, and cannot-run.

#### Scenario: Clean scan commits

- **GIVEN** the staged changes hold no secret pattern
- **WHEN** the commit workflow reaches the commit step
- **THEN** the scan SHALL report clean and the workflow SHALL create the commit

#### Scenario: Staged secret stops the commit

- **GIVEN** a staged file holds an API key pattern
- **WHEN** the commit workflow reaches the commit step
- **THEN** the workflow SHALL stop with no commit
- **AND** the report SHALL show the file path and the rule name and SHALL NOT show the secret value

#### Scenario: Scanner unavailable

- **GIVEN** the in-plugin pattern-scanner script cannot run, or a substituted external scanner is not installed
- **WHEN** the commit workflow reaches the commit step
- **THEN** the workflow SHALL treat the outcome as cannot-run, stop with no commit, and tell the user the scan did not run

### Requirement: No AI attribution in commit and bump messages

The `/commit` and `/bump` skills SHALL leave every AI attribution line out of the commit message they compose, including when Claude Code's attribution setting asks for one.

**Requirement refs:** FR-136, UR-015, UR-028, UR-029, BR-009 | **Status:** Built; the git-identity scenarios since 1.12.0 | **Source:** `skills/commit/SKILL.md` (No AI Attribution, Constraints, Removing AI Attribution); `skills/bump/SKILL.md` (Commit & Tag, Constraints); `skills/bump/references/bump-strategy.md`; `DECISIONS.md` (2026-10-12, No AI attribution in commits or PRs)

Attribution lines are: a `Co-Authored-By` line for an AI tool, a "Generated with" or "Generated by" line, a `Generated-By` or `Assisted-By` line for an LLM, a `*-Session:` trailer such as `Claude-Session:`, and a bare AI session link. Human co-authors and issue links are allowed.

#### Scenario: Setting asks for a trailer

- **GIVEN** `attribution.commit` is unset and Claude Code's instructions ask for a Co-Authored-By trailer
- **WHEN** the skill writes the message
- **THEN** the message SHALL carry no Co-Authored-By trailer for an AI tool
- **AND** the skill SHALL tell the user once that `/assist-plugin:health` reports the setting and that `{"attribution": {"commit": "", "pr": ""}}` turns it off, and SHALL NOT edit a settings file

#### Scenario: Human co-author

- **GIVEN** the user asks to credit a human co-author
- **WHEN** the skill writes the message
- **THEN** the message MAY carry that human's Co-Authored-By trailer

#### Scenario: Guard denies the commit

- **GIVEN** `commit-attribution-guard` denies a `git commit` and lists two lines
- **WHEN** the skill retries
- **THEN** it SHALL remove only the listed lines and retry with the same command form
- **AND** it SHALL NOT move the message into a variable, a pipe, an unreadable file, or a code fence, and SHALL NOT edit `hooks-disabled.json`

#### Scenario: Listed line names a person the user asked to credit

- **GIVEN** the guard lists a line that names a person the user asked to credit
- **WHEN** the skill handles the denial
- **THEN** it SHALL stop and tell the user and SHALL NOT remove the line

#### Scenario: Tag message

- **GIVEN** `/bump` creates an annotated tag
- **WHEN** it writes the tag message
- **THEN** the tag message SHALL carry no attribution line, although the guard does not check `git tag`

#### Scenario: Developer's own git identity

- **GIVEN** the repository's git configuration names the developer as the user
- **WHEN** `/commit` or `/bump` creates a commit
- **THEN** `git log -1 --format='%an <%ae>'` SHALL show the developer's `user.name` and `user.email`
- **AND** the skill SHALL NOT set an AI identity in git config or pass one through `--author` or `-c`

#### Scenario: Instruction to commit as the assistant

- **GIVEN** a drafted command that sets `-c user.name=Claude` or `--author "Claude <noreply@anthropic.com>"`
- **WHEN** the skill checks the command before it runs
- **THEN** the skill SHALL drop the identity override and commit with the developer's own identity

### Requirement: Commit skill sets its model in frontmatter

The `/commit` skill SHALL set `model: haiku` in its `SKILL.md` frontmatter when Claude Code skill frontmatter supports the `model` field.

**Requirement refs:** FR-196, UR-028, BR-009 | **Status:** Built (1.12.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-196; `skills/commit/SKILL.md` (frontmatter, Model); `DECISIONS.md` (2026-10-16, /commit runs on Haiku through frontmatter)

The condition holds: Claude Code skill frontmatter supports `model` (code.claude.com/docs/en/slash-commands). `skills/commit/metadata.json` carries `"model": "haiku"` under FR-193 (spec-skills-manifests-docs.md).

#### Scenario: Field supported

- **GIVEN** Claude Code skill frontmatter supports `model`
- **WHEN** a test reads `skills/commit/SKILL.md`
- **THEN** the frontmatter SHALL hold `model: haiku`, and the Model section SHALL agree with it

#### Scenario: Frontmatter without the field

- **GIVEN** a `skills/commit/SKILL.md` whose frontmatter has no `model` key
- **WHEN** the same test runs
- **THEN** the test SHALL fail and name the missing `model: haiku`

#### Scenario: Field not supported

- **GIVEN** a later check finds that Claude Code skill frontmatter does not support `model`
- **WHEN** the step reports
- **THEN** the step SHALL leave the frontmatter unchanged and ask the user to decide again, and SHALL NOT reword the Haiku line without that decision

### Requirement: Version detection and bump type

The `/bump` skill SHOULD detect the version from `package.json`, `pyproject.toml`, `Cargo.toml`, `pubspec.yaml`, a `VERSION` file, or the latest `v*` or `release-*` tag, in that order and not from `.claude-plugin/plugin.json`, refuse a bump only when the tag of the current version points at HEAD (under `--path`, the tag fallback and this refusal use the `<tagdir>-v*` tags of FR-139), and in `auto` mode choose major for `BREAKING CHANGE:`, minor for `feat:`, and patch otherwise.

**Requirement refs:** FR-137, UR-029 | **Status:** Built; the HEAD-tag refusal rule and the corrected `plugin.json` example since 1.12.0 | **Source:** `skills/bump/SKILL.md` (Version Detection, Bump Type Determination, Constraints); `skills/bump/references/bump-strategy.md`

A `!` after the type (for example `feat!:`) also selects major (`bump-strategy.md`).

#### Scenario: Auto minor

- **GIVEN** commits since the last tag include `feat:` and no breaking change
- **WHEN** the user runs `/bump auto`
- **THEN** the skill SHALL bump the minor version

#### Scenario: Breaking marker

- **GIVEN** one commit since the last tag reads `feat!: drop v1 API`
- **WHEN** the user runs `/bump auto`
- **THEN** the skill SHALL bump the major version

#### Scenario: Nothing to release

- **GIVEN** no commits since the last release, and no tag of the current version at HEAD
- **WHEN** the user runs `/bump auto`
- **THEN** the skill SHALL report `error: No commits since version X.Y.Z; nothing to bump` and bump nothing

#### Scenario: Current version tag at HEAD

- **GIVEN** `package.json` holds 1.2.0 and the tag `v1.2.0` points at HEAD
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL refuse with an error that the version is already released and bump nothing

#### Scenario: Current version tag behind HEAD

- **GIVEN** `package.json` holds 1.2.0, the tag `v1.2.0` exists, and HEAD is two commits past it
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL NOT refuse because of that tag and SHALL bump to 1.2.1

#### Scenario: Tag lookups under --path

- **GIVEN** `/bump patch --path ./services/auth`, no version file under that path, and the tags `services-auth-v1.1.0` and `v2.0.0`
- **WHEN** the skill falls back to the latest tag and checks the HEAD tag
- **THEN** the skill SHALL read the version from the latest `services-auth-v*` tag (1.1.0), SHALL ignore `v2.0.0`, and SHALL refuse only when `services-auth-v1.1.0` points at HEAD

#### Scenario: Plugin manifest is not a version source

- **GIVEN** a repository whose only version file is `.claude-plugin/plugin.json`
- **WHEN** the skill detects the version
- **THEN** the skill SHALL NOT read the manifest and SHALL fall back to the latest `v*` or `release-*` tag
- **AND** the updated-files example in `skills/bump/references/bump-strategy.md` SHALL NOT show `.claude-plugin/plugin.json` as an updated file

### Requirement: Bump preconditions

The `/bump` skill SHALL change nothing unless it runs in a git repository with a clean working tree, at least one commit since the last version or tag, and no tag of the current version at HEAD (`vX.Y.Z` or `release-X.Y.Z`, or `<tagdir>-vX.Y.Z` under a `--path` below the root).

**Requirement refs:** FR-137, FR-138, FR-139, UR-029 | **Status:** Built; the strategy wording and the `--path` tag family since 1.12.0 | **Source:** `skills/bump/SKILL.md` (Constraints); `skills/bump/references/bump-strategy.md` (Current Version Already Released)

The refusal follows the HEAD-tag form (FR-137): a tag of the current version on an older commit does not block the bump. The skill checks the HEAD tag before the commits-since check, so a version released at HEAD (which also has no commits since its tag) reports "already released".

#### Scenario: Clean repository (HEAD-tag form, OP-7a decided)

- **GIVEN** a git repository with a clean tree, version files at 1.2.0, and two commits since `v1.2.0`, so HEAD carries no tag
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL proceed to update the version files

#### Scenario: Uncommitted changes

- **GIVEN** the working tree has uncommitted changes
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL report `error: Uncommitted changes detected` and change no file

#### Scenario: Version already released

- **GIVEN** the current version is 1.0.0 and HEAD carries the tag `v1.0.0`
- **WHEN** the user runs `/bump minor`
- **THEN** the skill SHALL report that the version is already released and change no file

#### Scenario: Already released wins over no commits

- **GIVEN** `package.json` holds 1.2.0, the tag `v1.2.0` points at HEAD, and so no commit follows the tag
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL report that the version is already released, SHALL NOT report "No commits since version 1.2.0", and SHALL change no file

#### Scenario: Strategy text names the HEAD tag

- **GIVEN** `skills/bump/references/bump-strategy.md`
- **WHEN** a test reads the "Current Version Already Released" case
- **THEN** it SHALL describe a tag of the current version at HEAD and SHALL NOT refuse for a tag on an older commit

#### Scenario: Subproject version released at HEAD

- **GIVEN** `/bump minor --path ./services/auth`, version 1.1.0 under that path, and the tag `services-auth-v1.1.0` at HEAD
- **WHEN** the skill checks the preconditions
- **THEN** it SHALL report that the version is already released and change no file

#### Scenario: Root --path released at HEAD

- **GIVEN** the root `package.json` holds 1.2.0, the tag `v1.2.0` points at HEAD, and so no commit follows it
- **WHEN** the user runs `/bump patch --path .`
- **THEN** the skill SHALL check the root tag `v1.2.0`, report that the version is already released, SHALL NOT report "No commits since version 1.2.0", and SHALL change no file (the root --path rule of Requirement: Bump commit and tag)

### Requirement: Version files and changelog entry

The `/bump` skill SHOULD update every detected version file and, unless `--no-changelog` is passed, add a changelog entry headed `## [X.Y.Z] - date` with commits grouped under Breaking Changes, Features, Bug Fixes, and Other, writing the entry into the file a pointer-only `CHANGELOG.md` points to (FR-200 defines the pointer and bounds the follow).

**Requirement refs:** FR-138, FR-200, UR-029 | **Status:** Built; the `--no-changelog` hint and the pointer follow since 1.12.0 | **Source:** `skills/bump/SKILL.md` (Version Update, Changelog Generation); `skills/bump/references/bump-strategy.md`

The update is atomic across files. Compare links are added only when `origin` is GitHub or GitLab. `--no-changelog` skips the entry. With `--path`, detection, commit parsing, version files, and `CHANGELOG.md` are limited to that directory.

#### Scenario: Minor bump

- **GIVEN** `package.json` holds 1.2.0 and a `feat:` commit exists
- **WHEN** the user runs `/bump minor`
- **THEN** `package.json` SHALL read 1.3.0 and `CHANGELOG.md` SHALL gain a dated `## [1.3.0]` entry with the feature under `### Features`

#### Scenario: Version file cannot be written

- **GIVEN** one detected version file is read-only
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL update no version file, because it updates all detected files atomically

#### Scenario: Version files disagree

- **GIVEN** `package.json` reads 1.0.0 and `Cargo.toml` reads 1.1.0
- **WHEN** the user runs `/bump patch`
- **THEN** the skill SHALL report the mismatch and update no file

#### Scenario: Argument hint

- **GIVEN** the frontmatter of `skills/bump/SKILL.md`
- **WHEN** a test reads `argument-hint`
- **THEN** it SHALL list `--no-changelog` beside `--path`, `--no-tag`, and `--no-commit`

#### Scenario: No changelog

- **GIVEN** `--no-changelog`
- **WHEN** the bump finishes
- **THEN** the skill SHALL update the version files, SHALL write no changelog entry, and SHALL still commit and tag unless the other flags say otherwise

#### Scenario: Pointer changelog under --path

- **GIVEN** `/bump minor --path ./plugins/assist-plugin`, a `VERSION` file under `./plugins/assist-plugin/` as the version source (a test fixture: the plugin has none today, and `.claude-plugin/plugin.json` is not a version source, FR-137), and `./plugins/assist-plugin/CHANGELOG.md` is a pointer to the root `CHANGELOG.md` (as `plugins/assist-plugin/CHANGELOG.md` is)
- **WHEN** the skill writes the changelog entry
- **THEN** the skill SHALL write the `## [X.Y.Z]` entry into the root `CHANGELOG.md` and SHALL NOT add a release heading to the pointer file

#### Scenario: Path option with the decided names

- **GIVEN** `./backend/package.json` holds 1.2.0 and `./backend/CHANGELOG.md` holds release headings
- **WHEN** the user runs `/bump minor --path ./backend`
- **THEN** the skill SHALL bump only the version files under `./backend`, add the `## [1.3.0]` entry to `./backend/CHANGELOG.md`, commit `chore: bump backend to 1.3.0` at the repository root, and tag `backend-v1.3.0`

### Requirement: Bump commit and tag

The `/bump` skill SHOULD commit with the message `chore: bump version to X.Y.Z` and tag `vX.Y.Z` (or `release-X.Y.Z` when the repository uses that form) unless `--no-commit` or `--no-tag` is passed, with `--path` committing `chore: bump <dir> to X.Y.Z` and tagging `<tagdir>-vX.Y.Z`, and with `--no-commit` creating no tag. `<dir>` is the path relative to the repository root with a leading `./` and a trailing `/` removed and `\` read as `/`, taken only after it passes the validation of FR-209 (normalize, validate, then name; Requirement: --path value validated before it names anything), and `<tagdir>` is `<dir>` with every `/` replaced by `-`.

**Requirement refs:** FR-139, FR-209, UR-029, UR-056 | **Status:** Built; the `--path` naming and no tag without a commit since 1.12.0; the validation since 1.13.0 | **Source:** `skills/bump/SKILL.md` (Commit & Tag, `--path` validation); `DECISIONS.md` (2026-10-16, /bump --path naming and pointer changelogs; OP-7b, OP-7e)

A `--path` that resolves to the repository root counts as no `--path` at all: `.`, `./`, the root's own path, and an absolute path inside the root that is empty or `.` once the root prefix is stripped (`<root>/.`, `<root>//`). Version detection then reads the root's version files, the tag fallback and the HEAD check use the root `v*` or `release-*` tags, and the commit and tag take the default names `chore: bump version to X.Y.Z` and `vX.Y.Z` (or `release-X.Y.Z`). "Under a `--path` below the root" means every other `--path`.

#### Scenario: Default

- **GIVEN** no flags
- **WHEN** the bump finishes
- **THEN** `git log -1 --format=%s` SHALL read `chore: bump version to X.Y.Z` and `git tag` SHALL list `vX.Y.Z`

#### Scenario: No tag

- **GIVEN** `--no-tag`
- **WHEN** the bump finishes
- **THEN** the skill SHALL commit and create no tag

#### Scenario: No commit means no tag

- **GIVEN** `--no-commit` without `--no-tag`
- **WHEN** the bump finishes
- **THEN** the skill SHALL create no commit and no tag, leave the changed files for review, and `git tag` SHALL list the same tags as before the run

#### Scenario: Path commit and tag

- **GIVEN** `/bump minor --path ./services/auth` and a new version 1.1.0
- **WHEN** the bump finishes
- **THEN** `git log -1 --format=%s` SHALL read `chore: bump services/auth to 1.1.0` and `git tag` SHALL list `services-auth-v1.1.0`

#### Scenario: Path spelled with a backslash and trailing separator

- **GIVEN** `/bump patch --path .\services\auth\` and a new version 1.1.1
- **WHEN** the bump finishes
- **THEN** `<dir>` SHALL be `services/auth`, the commit SHALL read `chore: bump services/auth to 1.1.1`, and the tag SHALL be `services-auth-v1.1.1`

#### Scenario: Default naming without --path

- **GIVEN** `/bump minor` at the repository root and a new version 1.3.0
- **WHEN** the bump finishes
- **THEN** the skill SHALL commit `chore: bump version to 1.3.0` and tag `v1.3.0`

#### Scenario: Path that resolves to the repository root

- **GIVEN** `/bump minor --path .`, `--path ./`, `--path <absolute path of the repository root>`, or `--path <absolute path of the repository root>/.`, and a new version 1.3.0
- **WHEN** the bump finishes
- **THEN** the skill SHALL commit `chore: bump version to 1.3.0` and tag `v1.3.0`, and SHALL NOT produce a commit such as `chore: bump  to 1.3.0` or a tag such as `-v1.3.0`

#### Scenario: Invalid path builds no name

- **GIVEN** `/bump patch --path "svc; touch x"`
- **WHEN** the skill reads the value
- **THEN** the skill SHALL build no `<dir>`, make no commit, and create no tag, and Requirement: --path value validated before it names anything SHALL decide the stop (message R2)

#### Scenario: Absolute path outside the git root

- **GIVEN** `/bump patch --path /etc/other` and a git root of `/home/user/repo`
- **WHEN** the skill reads the value
- **THEN** the skill SHALL stop at step 2 with message R1 and build no `<dir>` or `<tagdir>`

### Requirement: --path value validated before it names anything

The `/bump` skill SHALL handle a `--path` value in three ordered steps before it reads a version file, writes, commits, or tags: (1) normalize it, (2) validate the normalized value, accepting only a relative path or an absolute path inside the git root whose `<dir>` matches `^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$`, has no `..` segment, no segment made only of dots, no segment that starts with `-`, and no segment that starts with `.` or contains `..`, and names an existing directory whose real path stays inside the git root, and (3) only then name `<dir>` and `<tagdir>`; any other value stops the run with a message that names the rule broken, before any change.

**Requirement refs:** FR-209, FR-139, UR-056, UR-029, BR-006, BR-010 | **Status:** Built (1.13.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-209; `DECISIONS.md` (2026-10-22: the accepted `--path` form, normalizing before validation, the leading-dot and `..` rule, and the `test -d` correction); `skills/bump/SKILL.md` (`--path` validation)

The steps (flow source [spec-skills-git-bump-path.mmd](spec-skills-git-bump-path.mmd); rendering fails because `mmdc` cannot find chrome-headless-shell):

1. **Normalize.** The skill takes the git root `R` from `git rev-parse --show-toplevel` (after the git-repository check of Requirement: Bump preconditions) and treats it as text only; `R` is compared as text here and never pasted into a command (step 2, checks 6 and 7). It reads every `\` as `/`. It then decides from that text, before it removes anything, whether the value is absolute: it starts with `/`, or with a drive letter, `:`, and `/`. A lone `/` or `\` is therefore absolute and names the file-system root. A relative value loses one leading `./` and one trailing `/`, and counts as no `--path` when it is then empty or `.`. An absolute value loses one trailing `/` only when more than the root part (`/`, or a drive letter, `:`, and `/`) remains, so `/` and `C:/` keep their slash; the result then goes through three tests in order: when it equals `R` it counts as no `--path`; when it starts with `R` followed by `/` the skill strips that prefix, so the value becomes root-relative (a drive letter compares without case), and it counts as no `--path` when it is then empty or `.` (so `<root>/.` and `<root>//` mean the root); any other absolute value, the file-system root included (unless `R` is that root), stops at step 2 with message R1. No `--path` means the default names and root tags of Requirement: Bump commit and tag, and steps 2 and 3 are skipped.
2. **Validate**, in this order, on the text first and then on the file system:
   1. The value matches `^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$` (R2).
   2. No segment is `..` (R3).
   3. No segment matches `^\.+$`, so `.` and `...` are refused too (R4).
   4. No segment starts with `-` (R5).
   5. No segment starts with `.` or contains `..` (R8), so `.github` and `a..b` are refused: such a segment would give an invalid git tag name.
   6. `test -d "$(git rev-parse --show-toplevel)/<dir>"` exits 0 (R6). The operand starts with the absolute root, so it cannot be read as an option, and the command carries no `--`: `test` takes no `--` end-of-options marker and would read it as an operand (bash's `test` rejects `--`).
   7. The output of `realpath -- "$(git rev-parse --show-toplevel)/<dir>"` starts with the output of `realpath -- "$(git rev-parse --show-toplevel)"` followed by `/` (R7), so a symlink that leaves the repository is refused. The skill compares the two printed lines as text; `R` is in neither command as pasted text.
   - The raw `--path` text never reaches a shell command; only a value that passed checks 1 to 5 reaches one, as `<dir>`. The git root enters checks 6 and 7 only through the `$(git rev-parse --show-toplevel)` substitution inside double quotes, never as pasted text, so a root whose name holds a quote, a `$`, a backtick, or a space cannot break the quoting. The characters of a validated `<dir>` are all literal inside double quotes.
3. **Name.** `<dir>` is the validated value and `<tagdir>` is `<dir>` with every `/` replaced by `-` (FR-139).

Only one leading `./` and one trailing `/` are removed (FR-209 says "a leading" and "a trailing"), so `././x` fails R4 and `x//` fails R2.

Messages (each names the rule, ends with "nothing was changed", and quotes no raw `--path` text except the validated `<dir>` of R6):

```text
R1  error: --path is an absolute path outside the git root; nothing was changed
R2  error: --path may hold only letters, digits, ".", "_", and "-" in segments joined by "/"; nothing was changed
R3  error: --path has a ".." segment; nothing was changed
R4  error: --path has a segment made only of dots; nothing was changed
R5  error: --path has a segment that starts with "-"; nothing was changed
R6  error: --path names no directory: <dir>; nothing was changed
R7  error: --path resolves outside the git root; nothing was changed
R8  error: --path has a segment that starts with "." or contains ".."; nothing was changed
```

#### Scenario: Valid relative path

- **GIVEN** `/bump minor --path ./services/auth` and `services/auth` exists in the repository
- **WHEN** the skill validates the value
- **THEN** `<dir>` SHALL be `services/auth` and the bump SHALL continue

#### Scenario: Valid absolute path inside the root

- **GIVEN** the git root `/home/user/repo` and `--path /home/user/repo/services/auth`, an existing directory
- **WHEN** the skill validates the value
- **THEN** `<dir>` SHALL be `services/auth`, and the commit SHALL read `chore: bump services/auth to X.Y.Z`

#### Scenario: Parent segment

- **GIVEN** `--path ../other` or `--path services/../../x`
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R3, and `git status --porcelain`, `git log -1`, and `git tag` SHALL show the same output as before the run

#### Scenario: Shell characters

- **GIVEN** `--path "svc$(id)"`, `--path "svc;x"`, or a value that holds a newline
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R2 before any change, and no shell command of the run SHALL hold the raw value

#### Scenario: Segment starts with a hyphen

- **GIVEN** `--path -rf` or `--path services/-x`
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R5 before any change

#### Scenario: Dots-only segment

- **GIVEN** `--path services/.../auth` or `--path services/./auth`
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R4 before any change

#### Scenario: Segment that starts with a dot or holds two dots

- **GIVEN** `--path .github/workflows`, `--path services/.cache`, or `--path services/a..b`, each an existing directory
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R8 before any file, commit, or tag changes, and SHALL NOT run the `test -d` or `realpath` command of checks 6 and 7

#### Scenario: Directory does not exist

- **GIVEN** `--path services/missing` and no such directory
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with `error: --path names no directory: services/missing; nothing was changed`

#### Scenario: Existence check carries no end-of-options marker

- **GIVEN** `--path services/auth`, which passed checks 1 to 5
- **WHEN** the skill runs check 6
- **THEN** the command SHALL read `test -d "$(git rev-parse --show-toplevel)/services/auth"` and SHALL NOT hold `--`

#### Scenario: Symlink leaves the repository

- **GIVEN** `services/auth` is a symlink to a directory outside the git root
- **WHEN** the skill validates the value
- **THEN** the skill SHALL stop with message R7, because the real path is outside the root

#### Scenario: Backslash spelling still works

- **GIVEN** `--path .\services\auth\` and an existing `services/auth`
- **WHEN** the skill validates the value
- **THEN** `<dir>` SHALL be `services/auth`, and the tag SHALL be `services-auth-vX.Y.Z`, as in FR-139

#### Scenario: Absolute path outside the git root

- **GIVEN** `--path /etc/other` and a git root of `/home/user/repo`
- **WHEN** the skill runs step 2
- **THEN** the skill SHALL stop with message R1 before any change

#### Scenario: File-system root is not the repository root

- **GIVEN** `--path /` or `--path \` with a git root of `/home/user/repo`, or `--path C:/` with a git root of `C:/Users/me/repo`
- **WHEN** the skill runs step 1
- **THEN** the skill SHALL treat the value as absolute before it removes any trailing `/`, SHALL stop at step 2 with message R1, and SHALL NOT apply the default names (no bump on the repository root)
- **AND** `git status --porcelain`, `git log -1`, and `git tag` SHALL show the same output as before the run

#### Scenario: Git root name holds a quote

- **GIVEN** a git root `/home/user/o'brien $(id) repo`, `--path services/auth`, and an existing `services/auth`
- **WHEN** the skill runs checks 6 and 7
- **THEN** neither command SHALL hold the root as pasted text (each reads it through `$(git rev-parse --show-toplevel)` inside double quotes), no part of the root name SHALL run as a command, and `<dir>` SHALL be `services/auth`

#### Scenario: Root path counts as no --path

- **GIVEN** `--path ./`, `--path .`, `--path /home/user/repo`, or `--path /home/user/repo/.` with that git root
- **WHEN** the skill runs step 1
- **THEN** the skill SHALL apply the default names (`chore: bump version to X.Y.Z`, `vX.Y.Z`) and SHALL skip steps 2 and 3

#### Scenario: Validation runs before any version file is read

- **GIVEN** `--path "svc;x"` and a `package.json` at the root
- **WHEN** the skill runs
- **THEN** the skill SHALL stop at step 2 and SHALL NOT have read `package.json` or any changelog

### Requirement: Pointer changelog definition and bounded follow

The `/bump` skill SHALL write the changelog entry in place in every `CHANGELOG.md` except one with no `## [x.y.z]` heading that holds a relative link to a local file, and for that exception it follows the link one hop only when the file is a pointer (exactly one such link, to a file named `CHANGELOG.md`, that resolves inside the git root and is neither a hidden path, an auto-loaded file (`CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`), nor itself a pointer) and otherwise stops and asks the user to write the entry in place, name another target that passes the same checks, or skip the changelog, and then continues the same run with the answer; only relative links to local files count as links, so external links (such as `https://keepachangelog.com`) never trigger the exception.

**Requirement refs:** FR-200, FR-138, UR-029, BR-010 | **Status:** Built (1.12.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-200; `DECISIONS.md` (2026-10-16: /bump --path naming and pointer changelogs; the three answers at a changelog stop, same run); `plugins/assist-plugin/CHANGELOG.md` (a pointer to the root `CHANGELOG.md`, FR-178); `skills/bump/SKILL.md` (Changelog Generation)

The `/bump` flow under Algorithmic steps resolves the target before any version file changes, so at the stop no version file has changed, and the answer decides what the same run writes. FR-200 does not state that order; this spec sets it.

A target the user names passes when it is a file named `CHANGELOG.md` that resolves inside the git root, is not a hidden path, is not an auto-loaded file (`CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`), and is not itself a pointer; a named target that fails any of these makes the skill ask again with the same three answers. A named `CHANGELOG.md` that passes and does not exist yet is created holding the release entry; FR-200 does not say this; this spec sets it.

The pointer follow:

```mermaid
flowchart TD
  S(["CHANGELOG.md in the project root or the --path dir"]) --> H{"Holds an x.y.z release heading?"}
  H -->|"yes"| W1(["Write the entry in place; follow no link"])
  H -->|"no"| L{"Holds a relative link to a local file?"}
  L -->|"no: no links, or external links only"| W2(["Write the entry in place"])
  L -->|"yes"| P{"Exactly one such link, to a file named CHANGELOG.md, inside the git root, not hidden, not an auto-loaded file?"}
  P -->|"no"| A["Write nothing; stop and ask: write in place, name another target, or skip the changelog"]
  P -->|"yes"| T{"Target is itself a pointer?"}
  T -->|"yes"| A
  T -->|"no"| W3(["Write the entry into the target"])
  A -->|"in place"| W4(["Write the entry in the stopped file; the run continues"])
  A -->|"another target"| NT{"Named target: a file named CHANGELOG.md, inside the git root, not hidden, not auto-loaded, not itself a pointer?"}
  NT -->|"yes"| W5(["Write the entry into the named target, creating it when missing; the run continues"])
  NT -->|"no"| A
  A -->|"skip"| W6(["Write no entry; the run continues with the version files"])
```

Render source: `specs/spec-skills-git-changelog-pointer.mmd`. Rendering skipped: see the note in spec-skills.md.

#### Scenario: One hop to the root changelog

- **GIVEN** `./plugins/assist-plugin/CHANGELOG.md` holds no `## [x.y.z]` heading and one link to `../../CHANGELOG.md`, which resolves inside the git root
- **WHEN** `/bump` prepares the changelog entry
- **THEN** the skill SHALL follow the link and write the entry into the root `CHANGELOG.md`

#### Scenario: Pointer target not allowed

- **GIVEN** a pointer `CHANGELOG.md` whose one link resolves to `../../../outside/CHANGELOG.md` outside the git root, or to a hidden path such as `.hidden/CHANGELOG.md`
- **WHEN** the skill prepares the changelog entry
- **THEN** the skill SHALL write nothing to the target, stop, and ask the user, and no version file SHALL have changed at that point

#### Scenario: Stop offers three answers and the run continues

- **GIVEN** `/bump minor` stopped on a `CHANGELOG.md` whose pointer chain fails the checks
- **WHEN** the user answers "name another target" with `docs/CHANGELOG.md`, which passes the same checks, or "write in place", or "skip the changelog"
- **THEN** `/bump` SHALL continue the same run: write the entry into `docs/CHANGELOG.md`, or in place in the stopped file, or write no entry and still update the version files, and SHALL NOT restart or end the run

#### Scenario: Named target fails the checks

- **GIVEN** the same stop and the user names `../outside/CHANGELOG.md`, which resolves outside the git root, or `docs/HISTORY.md`, which is not named `CHANGELOG.md`
- **WHEN** `/bump` checks the named target
- **THEN** it SHALL write nothing to that file and ask again with the same three answers

#### Scenario: Named target does not exist yet

- **GIVEN** the same stop and the user names `docs/CHANGELOG.md` inside the git root, and no such file exists
- **WHEN** `/bump` checks the named target
- **THEN** it SHALL create `docs/CHANGELOG.md` holding the `## [X.Y.Z]` entry and continue the same run

#### Scenario: Not a pointer

- **GIVEN** a `CHANGELOG.md` with no `## [x.y.z]` heading and two relative links to local files named `CHANGELOG.md`
- **WHEN** the skill prepares the changelog entry
- **THEN** the skill SHALL NOT treat it as a pointer, SHALL follow no link, and SHALL stop and ask the user

#### Scenario: Changelog with release headings

- **GIVEN** a `CHANGELOG.md` with `## [1.2.0]` and `## [1.1.0]` headings and a relative link to `docs/HISTORY.md`
- **WHEN** the skill prepares the changelog entry
- **THEN** the skill SHALL write the `## [X.Y.Z]` entry in that file and follow no link

#### Scenario: Fresh Keep a Changelog file with external links only

- **GIVEN** a new `CHANGELOG.md` with no `## [x.y.z]` heading whose only links are `https://keepachangelog.com/en/1.1.0/` and `https://semver.org/spec/v2.0.0.html`
- **WHEN** the skill prepares the changelog entry
- **THEN** the skill SHALL write the entry in that file, because external links are not links to local files, and SHALL NOT stop or ask

#### Scenario: Link to another file name

- **GIVEN** a `CHANGELOG.md` with no `## [x.y.z]` heading and one relative link to the local file `docs/HISTORY.md`
- **WHEN** the skill prepares the changelog entry
- **THEN** the skill SHALL NOT treat it as a pointer, SHALL follow no link, and SHALL stop and ask the user

#### Scenario: Pointer chain

- **GIVEN** a pointer whose target is itself a pointer
- **WHEN** the skill follows the first hop
- **THEN** the skill SHALL follow no second hop, and SHALL stop and ask the user

### Requirement: Branch create, switch, and list

The `/branch` skill SHOULD create `feature/`, `bugfix/`, `release/`, and `hotfix/` branches, switch branches with a stash of uncommitted changes when needed, and list local and remote branches.

**Requirement refs:** FR-140, UR-030 | **Status:** Built | **Source:** `skills/branch/SKILL.md`

#### Scenario: Create

- **GIVEN** a clean repository
- **WHEN** the user runs `/branch create feature/user-auth`
- **THEN** `git branch --show-current` SHALL return `feature/user-auth`

#### Scenario: Switch with changes

- **GIVEN** uncommitted changes
- **WHEN** the user runs `/branch switch main`
- **THEN** the skill SHALL stash the changes before it switches, and `git stash list` SHALL show the new entry

#### Scenario: Name outside the conventions

- **GIVEN** the user asks for a bug-fix branch named `null-pointer`
- **WHEN** the skill creates it
- **THEN** the skill SHALL create `bugfix/null-pointer`

#### Scenario: Protected branch deletion

- **GIVEN** a request to delete `main` or `develop`
- **WHEN** the skill handles it
- **THEN** the skill SHALL refuse and leave the branch in place

### Requirement: Cleanup removes only finished worktrees

The `/branch cleanup` skill SHALL remove only linked worktrees whose branch or detached commit is an ancestor of the default branch, whose status is clean including untracked files, and that are unlocked, leaving the main worktree, the current worktree, and the default, `main`, `master`, and `develop` branches untouched.

**Requirement refs:** FR-141, UR-030 | **Status:** Built | **Source:** `skills/branch/SKILL.md`; `skills/branch/references/worktree-cleanup.md`; `rules/assist-plugin-rule.md` (Worktree and Cache Cleanup)

Checks run in this order and the first failure skips the worktree with its reason: main or current (`main worktree`, `current directory`); path or branch outside `^[A-Za-z0-9._/-]+$` (`unsafe name`); protected branch (`protected branch`); `locked`; `git -C '<path>' status --porcelain --untracked-files=all` prints anything (`dirty`); `git merge-base --is-ancestor` fails (`not merged`). Removal uses `git worktree remove '<path>'` and `git branch -d '<branch>'` only; `--force`, `-D`, `git clean`, and `rm -rf` are never used.

#### Scenario: Dry run

- **GIVEN** `--dry-run`
- **WHEN** the skill runs
- **THEN** every action line SHALL read "would remove", "would delete", or "would clear", with the ignored-file listing and no space-freed line
- **AND** `git worktree list` SHALL show the same entries before and after

#### Scenario: Squash-merged branch

- **GIVEN** a worktree whose branch was squash-merged and shows as `not merged`
- **WHEN** the skill runs
- **THEN** it SHALL keep the worktree and the branch and list them as skipped with `not merged`

#### Scenario: Untracked file

- **GIVEN** a merged worktree that holds one untracked file
- **WHEN** the skill runs
- **THEN** it SHALL skip the worktree with reason `dirty`

#### Scenario: Default branch unknown

- **GIVEN** no `origin/HEAD`, no `main`, and no `master`
- **WHEN** the skill runs
- **THEN** it SHALL stop with "default branch unknown" and change nothing

#### Scenario: Git refuses a removal

- **GIVEN** `git worktree remove` refuses one eligible worktree
- **WHEN** the skill handles the refusal
- **THEN** it SHALL skip that worktree, keep its branch, record git's message, and continue with the next

### Requirement: Cleanup report and caches

The `/branch cleanup` skill SHALL report removed worktrees, deleted branches, caches cleared, ignored files removed with each worktree, space freed, skipped items with reasons, the stale-entry listing, and report-only commands.

**Requirement refs:** FR-141, UR-030 | **Status:** Built | **Source:** `skills/branch/references/worktree-cleanup.md` (report)

The Go build and test caches are cleared with `(cd "$HOME" && go clean -cache -testcache)` when a removed worktree had `go.mod`; the module cache stays. Rust (`cargo clean`) and Gradle (`./gradlew clean`) are reported for the user to run, never run. `git worktree prune --dry-run --verbose` output is listed and nothing is pruned.

#### Scenario: Go worktree removed

- **GIVEN** a removed worktree that held `go.mod`
- **WHEN** step 6 runs
- **THEN** the report SHALL list the Go cache as cleared and SHALL NOT list a module-cache removal

#### Scenario: Cache step fails

- **GIVEN** `go clean` exits non-zero
- **WHEN** step 6 runs
- **THEN** the report SHALL record the failure and the removals already done SHALL stand

## Algorithmic steps

**`/commit`:** list the changed paths and stage only the named ones; run the secret scan and stop on a finding or a scan that cannot run; run `/commit`; choose type and scope (asking when unclear); write the message under the format and attribution rules; commit; verify with `git log -1 --format=%B` that no attribution line is present, and amend only that line out if one is. The skill commits with the local developer's git identity and never sets `git config user.name` or `user.email` to an assistant identity (`skills/commit/SKILL.md`, Constraints; FR-136, OP-11a).

**`/bump`:**

```mermaid
flowchart TD
  S(["/bump patch, minor, major, or auto, optional --path dir"]) --> R{"Git repo and clean tree?"}
  R -->|"no"| E1(["Error: report the failed check, bump nothing"])
  R -->|"yes"| PV{"--path absent, the root, or valid under R1 to R8 (spec-skills-git-bump-path.mmd)?"}
  PV -->|"no"| E4(["Stop with the message of the rule broken, R1 to R8; nothing changed"])
  PV -->|"yes"| V["Detect version: package.json, pyproject.toml, Cargo.toml, pubspec.yaml, VERSION, else the latest v* or release-* tag; under a --path below the root, files in dir and tagdir-v* tags; never .claude-plugin/plugin.json"]
  V --> H{"Tag of the current version at HEAD?"}
  H -->|"yes"| E3(["Error: version already released, bump nothing"])
  H -->|"no"| CS{"Commits since the last release?"}
  CS -->|"no"| E5(["Error: no commits since version X.Y.Z, bump nothing"])
  CS -->|"yes"| C{"Detected version files agree?"}
  C -->|"no"| E2(["Error: version mismatch, update nothing"])
  C -->|"yes"| T["Bump type: explicit, or auto: breaking is major, feat is minor, else patch"]
  T --> L{"--no-changelog?"}
  L -->|"no"| G["Resolve the changelog target: in place, or one hop through a pointer CHANGELOG.md (FR-200)"]
  G --> GQ{"Target resolved?"}
  GQ -->|"yes"| U1["Update every detected version file atomically; add the dated entry to the target"]
  L -->|"yes"| U2["Update every detected version file atomically"]
  GQ -->|"no"| A["Stop with no file changed; ask: write in place, name another target that passes the same checks, or skip the changelog"]
  A -->|"another target"| NT{"Named target: a file named CHANGELOG.md, inside the git root, not hidden, not auto-loaded, not itself a pointer?"}
  NT -->|"yes"| U1
  NT -->|"no"| A
  A -->|"in place"| U1
  A -->|"skip"| U2
  U1 --> K{"--no-commit?"}
  U2 --> K
  K -->|"yes"| End1(["Stop: files changed, no commit and no tag"])
  K -->|"no"| M["Commit at the root: chore: bump version to X.Y.Z, or chore: bump dir to X.Y.Z under a --path below the root; no AI attribution, developer identity"]
  M --> N{"--no-tag?"}
  N -->|"yes"| End2(["Done: commit only"])
  N -->|"no"| O(["Tag vX.Y.Z or release-X.Y.Z; tagdir-vX.Y.Z under a --path below the root"])
```

Render source: `specs/spec-skills-git-bump.mmd`. Rendering skipped: see the note in spec-skills.md. The diagram runs the HEAD-tag check before the commits-since check, so a version tagged at HEAD reports "already released" rather than "no commits".

**`/branch cleanup`** (sweep mode; `/do` uses targeted mode, Area A FR-063). Steps 1 to 4 that fail stop the run and change nothing; a step 5 failure skips that worktree; a step 6 failure is reported and never blocks (`worktree-cleanup.md`).

```mermaid
flowchart TD
  S(["/branch cleanup, optional --dry-run"]) --> D1["Record df -h . as before"]
  D1 --> D2{"Default branch from origin/HEAD, else main, else master?"}
  D2 -->|"none"| X(["Stop: default branch unknown, change nothing"])
  D2 -->|"found"| L["git worktree list --porcelain"]
  L --> E{"Per linked worktree: main or current, unsafe name, protected branch, locked, dirty incl. untracked, or not merged?"}
  E -->|"any check fails"| K["Skip and record the reason"]
  E -->|"eligible"| EL["Add to the eligible list; list its ignored files"]
  K --> DR{"--dry-run?"}
  EL --> DR
  DR -->|"yes"| DRep(["Dry-run report: would remove, would delete, would clear, ignored files, skipped with reasons; no space-freed line; nothing changed"])
  DR -->|"no"| R["git worktree remove path, then git branch -d branch"]
  R --> C["git worktree prune --dry-run --verbose; go clean -cache -testcache from HOME when Go was present"]
  C --> Rep(["Report: removed, deleted, caches, ignored files, space freed, skipped with reasons, stale entries"])
```

Render source: `specs/spec-skills-git-branch-cleanup.mmd`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Commit | Git state | Conventional subject, body under the writing standard, no AI attribution, developer identity |
| Version files | File change | Every detected file at the new version |
| `CHANGELOG.md` entry | File change | `## [X.Y.Z] - YYYY-MM-DD` with Breaking Changes, Features, Bug Fixes, Other, and compare links when the remote allows |
| Bump commit and tag | Git state | `chore: bump version to X.Y.Z`; `vX.Y.Z` or `release-X.Y.Z`; under a `--path` below the root, `chore: bump <dir> to X.Y.Z` and `<tagdir>-vX.Y.Z`; no tag without a commit |
| New or switched branch | Git state | Conventional name; stash entry when changes were present |
| Cleanup report | Chat report | Removed, deleted, caches, ignored files, space freed (not in dry run), skipped with reasons, stale entries, report-only commands |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Attribution guard denies a commit | Remove only the listed lines; retry the same command form | Commit without the lines; person-named lines go to the user |
| Attribution setting asks for a trailer | Leave the trailer out; tell the user once about the setting | No settings file is edited |
| Not a git repository, dirty tree, no new commits, or current version tagged at HEAD | `/bump` reports the failed check (HEAD-tag form) | No file changes |
| No version file found | Error naming the files searched (`bump-strategy.md`, No Version File Found) | No file changes |
| Version files disagree | Error with both values | No file changes |
| `CHANGELOG.md` is neither written in place nor a valid pointer | Stop before any version file changes and ask: write in place, name another target, or skip (Requirement: Pointer changelog definition and bounded follow) | The same run continues with the answer |
| Secret scan reports a finding, or cannot run | Stop; report path and rule name, or that the scan did not run | No commit |
| `--path` value breaks a rule (absolute outside the git root, characters outside the pattern, a `..` or dots-only segment, a segment that starts with `-` or `.` or contains `..`, no such directory, a real path outside the root) | Stop with message R1 to R8 before any version file is read (Requirement: --path value validated before it names anything) | No file, commit, or tag changes |
| Remote is not public GitHub or GitLab | Warn and ask `Continue? (yes/no)`; changelog without links (`bump-strategy.md`, Private Git Repository) | Entry written without compare links |
| Branch name outside conventions | Apply the convention prefix | `bugfix/<name>` and similar |
| Delete `main` or `develop` requested | Refuse | Branch kept |
| Cleanup steps 1 to 4 fail | Stop and report the step and message | Nothing changed |
| `git worktree remove` or `git branch -d` refuses | Skip, keep the branch, record the message | Other worktrees continue |
| Cache clear fails | Report and continue | Removals stand |

## Events emitted (if applicable)

Not applicable: the skills change git state and files and emit no events.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `scripts/scan-staged-secrets.js` | Runtime | yes for `/commit` | Default secret scan; rules in `hooks/lib/secret-rules.js` |
| git | External | yes | All three skills (`README.md`) |
| `commit` tool grant | Runtime | yes | Bash only, unscoped (`skills/commit/SKILL.md` frontmatter), an accepted NFR-013 exception (OP-6 decided; spec-skills.md). The frontmatter sets `model: haiku` (Requirement: Commit skill sets its model in frontmatter) |
| `bump` tool grants | Runtime | yes | Read, Write, Edit, Grep, Glob, Bash, with Write, Edit, and Bash unscoped (`skills/bump/SKILL.md` frontmatter), an accepted NFR-013 exception |
| `branch` tool grants | Runtime | yes | `Bash(git:*)` (`skills/branch/SKILL.md` frontmatter, an accepted NFR-013 exception, `DECISIONS.md`), `Bash(df:*)` and `Bash(realpath:*)` (read-only fixed programs, scoped, `DECISIONS.md`), `Bash(go clean:*)` (a program-and-subcommand prefix, scoped) (`skills/branch/SKILL.md` frontmatter) |
| `commit-attribution-guard` hook | Runtime | no (fail open) | Area B FR-095 to FR-098; does not cover `git tag` |
| Claude Code `attribution` settings | External | no | Reported by `/health` (Area B FR-120) |
| Go toolchain | External | no | Only for the cache clear |

## Sub-feature breakdown (if applicable)

Not applicable: this spec has no sub-features.

## Submodule scope (if applicable)

Not applicable: the repository has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-135 | Requirement: Conventional commit format | Manual `/commit` runs; `git log -1 --format=%s` length and format check |
| FR-136 | Requirement: No AI attribution in commit and bump messages | `git log -1 --format=%B` after `/commit` and `/bump` with `attribution.commit` unset; guard-denial retry run |
| FR-137 | Requirement: Version detection and bump type; Requirement: Bump preconditions | `/bump auto` in fixture repos with `feat:`, `feat!:`, and no new commits |
| FR-138 | Requirement: Version files and changelog entry; Requirement: Bump preconditions | `/bump minor` fixture with `package.json` 1.2.0; read-only file and mismatch fixtures |
| FR-139 | Requirement: Bump commit and tag | `git log` and `git tag` after runs with no flags, `--no-tag`, `--no-commit`, a `--path` subproject, a backslash `--path`, each root spelling of `--path`, an invalid `--path`, and an absolute `--path` outside the root |
| FR-209, UR-056, BR-006 | Requirement: --path value validated before it names anything | Fixture runs with each scenario value; for each refused value, `git status --porcelain`, `git log -1`, and `git tag` equal before and after, and the Bash log holds no raw value; read of the eight messages and the R6 and R7 commands in `skills/bump/SKILL.md`, and an executed run of those two commands under bash in a repository whose folder name holds a quote, a substitution, and a backtick (`tests/skills/contracts-bump-health-followup.test.js`) |
| FR-140 | Requirement: Branch create, switch, and list | Manual `/branch` runs with and without uncommitted changes |
| FR-141 | Requirement: Cleanup removes only finished worktrees; Requirement: Cleanup report and caches | Fixture repo with merged, squash-merged, dirty, locked, and detached worktrees; `--dry-run` comparison of `git worktree list` |
| UR-015, BR-009 | Requirement: No AI attribution in commit and bump messages | As above |
| UR-028, UR-029, UR-030, BR-010 | Requirements above, by their refs | As listed per requirement |
| FR-136 (identity), FR-137 to FR-139 | Requirement: No AI attribution in commit and bump messages; Requirement: Version detection and bump type; Requirement: Bump preconditions; Requirement: Version files and changelog entry; Requirement: Bump commit and tag | `git log -1 --format='%an <%ae>'` against `git config user.name` and `user.email`; fixture repos with a version tag at and behind HEAD, a `--path` subproject with `<tagdir>-v*` tags, `--path .`, `--path ./`, and `--path` set to the root's own path, a repository whose only version file is `.claude-plugin/plugin.json`, and `--no-commit`, `--no-tag`, and `--no-changelog` runs; frontmatter read of `argument-hint` |
| FR-196 | Requirement: Commit skill sets its model in frontmatter | Frontmatter read of `skills/commit/SKILL.md`; JSON read of `skills/commit/metadata.json` |
| FR-200 | Requirement: Pointer changelog definition and bounded follow | Fixture `CHANGELOG.md` files: a one-link pointer to `../../CHANGELOG.md`, a link outside the git root, a link to a hidden path, two links, a link to `docs/HISTORY.md`, release headings plus a link, external links only, and a pointer chain; at each stop, a check that no version file changed, then runs answering in place, another target (passing, failing the checks, and not yet existing), and skip |
| FR-215 | Requirement: Stage only named paths | Named-paths and commit-everything scenarios; no `git add .`, `-A`, or `--all` in the workflow |
| FR-217, NFR-031 | Requirement: Secret scan before the commit | Clean, finding, and cannot-run scans; report holds path and rule name, never the value |
