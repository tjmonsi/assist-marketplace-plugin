# spec-skills-manifests-docs

## Metadata

| Field | Value |
|---|---|
| **Feature** | Marketplace manifests, release metadata, and repository documents |
| **Parent feature** | spec-skills.md |
| **Sub-features** | spec-release-check.md |
| **Requirement refs** | BR-011, BR-014, BR-016, BR-017, UR-045, UR-046, UR-047, UR-048, UR-052, UR-053, FR-172, FR-173, FR-174, FR-178, FR-193, FR-194, FR-201, FR-215, FR-251, FR-405, FR-415, NFR-020, NFR-022, NFR-023 |
| **Feature type** | Configuration |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths are relative to the repository root unless they start with `skills/` or `agents/`, or with `docs/` other than `docs/requirements/`, `docs/task-plans/`, and `docs/records/`; those are relative to `plugins/assist-plugin/`.

## Description

The repository is the Claude Code marketplace `assist-plugin-marketplace`, holding one plugin, `assist-plugin`. Its identity lives in `.claude-plugin/marketplace.json` and `plugins/assist-plugin/.claude-plugin/plugin.json`; existing installs depend on the names never changing. Eight documents state the agent and skill counts, two document the install commands, and the release process keeps the version equal in six places. The repository keeps its own requirements in `docs/requirements/`, task plans in `docs/task-plans/`, and specs under `specs/`, where `/do` SpecGate looks (FR-174, FR-187), and its dated reports in `docs/records/`, which SpecGate does not search (FR-415); `plugins/assist-plugin/CHANGELOG.md` is a pointer to the root changelog (FR-178).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Release | The maintainer releases a version (`CLAUDE.md`, Keeping counts in sync; UC-005 in `docs/requirements/URD-assist-plugin.md`) | Every release |
| Catalog change | An agent or skill is added or removed (`CLAUDE.md`, Keeping counts in sync) | Counts and lists change |
| Install | A user runs `/plugin marketplace add tjmonsi/assist-marketplace-plugin` and `/plugin install assist-plugin@assist-plugin-marketplace` | Any new install |
| Spec-first build | `/do` SpecGate globs for documents (Area A FR-019, FR-020; FR-187) | A build request in this repository |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Marketplace manifest | `.claude-plugin/marketplace.json` | JSON | `$schema` `https://anthropic.com/claude-code/marketplace.schema.json`, `name`, `owner`, one entry in `plugins` |
| Plugin entry | `.claude-plugin/marketplace.json`, `plugins` | JSON | `name`, `source`, `description`, `version`, `author`, `homepage`, `license` `AGPL-3.0-or-later`, `category`, `keywords` |
| Plugin manifest | `plugins/assist-plugin/.claude-plugin/plugin.json` | JSON | `name`, `version`, `description`, `repository`, `license` `AGPL-3.0-or-later`, `engines` |
| Count documents | The eight files in the counts table | Markdown, JSON | 20 agents, 22 skills |
| Release logs | `CHANGELOG.md`, `plugins/assist-plugin/CHANGELOG.md` | Markdown | The plugin file is a pointer with no release entry |
| Self-hosted documents | `./docs/requirements/BRD-*.md`, `./docs/requirements/URD-*.md`, `./docs/requirements/FR-NFR-*.md`, `./docs/task-plans/task-plan-*.md`, `./specs/spec-*.md` | Markdown | Globbed by SpecGate (FR-187; the patterns are listed under FR-020 in `docs/requirements/FR-NFR-assist-plugin.md`) |
| Skill metadata | `skills/<name>/metadata.json` | JSON | Mirror of the `SKILL.md` frontmatter (Requirement: Skill metadata mirrors the SKILL.md frontmatter) |

## Behavior

### Requirement: Marketplace manifest identity

The repository SHALL publish `.claude-plugin/marketplace.json` with `name` `assist-plugin-marketplace` and one plugin entry named `assist-plugin` with source `./plugins/assist-plugin`.

**Requirement refs:** FR-172, UR-047, BR-011 | **Status:** Built | **Source:** `.claude-plugin/marketplace.json` (`name`, `plugins`); `CLAUDE.md` (Repository)

GitHub URLs and `/plugin marketplace add` use the repository path `tjmonsi/assist-marketplace-plugin`; install ids use the marketplace name (`CLAUDE.md`, Repository).

#### Scenario: Install id

- **GIVEN** the marketplace manifest
- **WHEN** a user runs `/plugin install assist-plugin@assist-plugin-marketplace`
- **THEN** the id SHALL resolve to the plugin entry whose source is `./plugins/assist-plugin`

#### Scenario: Source path exists

- **GIVEN** the plugin entry's `source`
- **WHEN** a test resolves it against the repository root
- **THEN** `plugins/assist-plugin/.claude-plugin/plugin.json` SHALL exist

#### Scenario: Rename attempt

- **GIVEN** a change that sets another marketplace `name`
- **WHEN** the change is reviewed
- **THEN** the reviewer SHALL reject it because a rename breaks existing installs

### Requirement: Names stay stable across releases

The marketplace name `assist-plugin-marketplace`, the plugin name `assist-plugin`, and the install id `assist-plugin@assist-plugin-marketplace` SHALL stay unchanged across releases.

**Requirement refs:** NFR-022, BR-011, FR-172 | **Status:** Built | **Source:** `.claude-plugin/marketplace.json` (`name`, `plugins`); `plugins/assist-plugin/.claude-plugin/plugin.json` (`name`); `docs/requirements/BRD-assist-plugin.md` (5. Constraints)

#### Scenario: Release keeps the id

- **GIVEN** a release candidate
- **WHEN** the manifests are compared with the three names
- **THEN** the names SHALL match and the release SHALL proceed

#### Scenario: Plugin renamed in one manifest

- **GIVEN** a change that sets `plugin.json` `name` to `assist`
- **WHEN** the release check compares the names
- **THEN** the check SHALL fail and name the file and field

### Requirement: Manifest versions agree at release

The `version` in `plugins/assist-plugin/.claude-plugin/plugin.json` and the plugin entry's `version` in `.claude-plugin/marketplace.json` SHALL be equal at every release, and both SHALL agree with the `CLAUDE.md` Plugin line, the `README.md` `### assist-plugin v` heading, the `MARKETPLACE.md` heading and Versioning sentence, and the newest heading of the root `CHANGELOG.md`, for a six-place version agreement.

**Requirement refs:** FR-173, FR-251, UR-046, BR-011 | **Status:** Built | **Source:** `plugins/assist-plugin/.claude-plugin/plugin.json` (`version`); `.claude-plugin/marketplace.json` (the plugin entry's `version`); `docs/requirements/FR-NFR-assist-plugin.md` (FR-173, FR-251)

The release checklist names every one of these places (Requirement: Release checklist names every file that carries the version), and the release-check runner compares them ([spec-release-check.md](spec-release-check.md)).

#### Scenario: Equal

- **GIVEN** both files read 1.11.0
- **WHEN** a release check compares them
- **THEN** the check SHALL pass

#### Scenario: Different

- **GIVEN** `plugin.json` reads 1.11.1 and `marketplace.json` reads 1.11.0
- **WHEN** a release check compares them
- **THEN** the check SHALL fail

#### Scenario: Manifests equal, another file differs

- **GIVEN** both manifests read the same version and the `README.md` heading reads an older version
- **WHEN** the version-agreement check compares the six places
- **THEN** the check SHALL fail and name `README.md`

#### Scenario: Changelog heading optional with no release

- **GIVEN** the root `CHANGELOG.md` holds no heading for the manifest version and no release is requested
- **WHEN** the version-agreement check runs
- **THEN** the check SHALL NOT fail for `CHANGELOG.md`

### Requirement: Agent and skill counts agree in eight files

The agent and skill counts and lists SHALL agree in `plugin.json`, `marketplace.json`, `README.md`, `MARKETPLACE.md`, `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `docs/SPECIFICATION.md`, and `skills/do/references/agent-registry.md`.

**Requirement refs:** NFR-020, UR-045, BR-016, FR-130 | **Status:** Built | **Source:** `CLAUDE.md` (Keeping counts in sync); `docs/requirements/FR-NFR-assist-plugin.md` (NFR-020); the counts below

The reference for "agree" is the repository itself: the number of `agents/*.md` files and of `skills/*/SKILL.md` files, the number of skill files with and without `user-invocable: false`, and the names of those files and directories. The requirements state the counts in FR-065 and FR-130. The agent count is checked in all eight files and the skill total in the seven files other than `skills/do/references/agent-registry.md`, which states no skill total. The table shows what each document states.

| File | Agent count stated | Skill count and lists stated |
|---|---|---|
| `plugins/assist-plugin/.claude-plugin/plugin.json` | 20 (`description`) | 22 (`description`) |
| `.claude-plugin/marketplace.json` | 20 (plugin entry `description`) | 22 (plugin entry `description`) |
| `README.md` | 20, with list | 18 user-invocable, 4 internal, 22 |
| `MARKETPLACE.md` | 20, with list | 22, 18, 4, with lists |
| `CLAUDE.md` | 20, with table | 22, 18, 4, with tables |
| `plugins/assist-plugin/Claude.md` | 20, with table | 22, with table |
| `docs/SPECIFICATION.md` | 20 | 22 |
| `skills/do/references/agent-registry.md` | 20, with table | No skill total; agent-specific skills only |

#### Scenario: Stated counts match the directories

- **GIVEN** the eight files and the `agents/` and `skills/` directories at the same commit
- **WHEN** a test counts `agents/*.md`, `skills/*/SKILL.md`, and the skill files with and without `user-invocable: false`, and compares each count stated in the eight files
- **THEN** every stated agent count SHALL equal the `agents/*.md` count, every stated skill total SHALL equal the `skills/*/SKILL.md` count, and every stated user-invocable or internal subtotal SHALL equal its file count

#### Scenario: Stated lists match the directories

- **GIVEN** the files that list agent or skill names (`README.md`, `MARKETPLACE.md`, `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `skills/do/references/agent-registry.md`)
- **WHEN** a test compares each list with the names of the `agents/*.md` files and the `skills/*/` directories
- **THEN** each agent list SHALL hold every agent name exactly once and no other, and each full skill list SHALL do the same for skill names

#### Scenario: Count drift

- **GIVEN** a new agent file and a `README.md` that still states the earlier agent count
- **WHEN** a maintainer runs the counts checklist in `CLAUDE.md`
- **THEN** the checklist SHALL flag `README.md` as out of date

#### Scenario: Registry states no skill total

- **GIVEN** `skills/do/references/agent-registry.md` lists 20 agents and states no skill total
- **WHEN** a maintainer runs the skill-count check of NFR-020
- **THEN** the check SHALL compare the 22-skill total with the seven other files only and SHALL NOT flag the registry for a missing skill total

#### Scenario: Registry agent count drifts

- **GIVEN** a twenty-first agent file and a registry that still lists 20 agents
- **WHEN** a maintainer runs the agent-count check
- **THEN** the check SHALL flag `skills/do/references/agent-registry.md`

### Requirement: Install commands documented exactly

`README.md` and `MARKETPLACE.md` SHALL document installation with `/plugin marketplace add tjmonsi/assist-marketplace-plugin` and `/plugin install assist-plugin@assist-plugin-marketplace`.

**Requirement refs:** NFR-023, UR-047, BR-011 | **Status:** Built | **Source:** `README.md` (Quick Start, Installation); `MARKETPLACE.md` (Installation)

#### Scenario: Both strings in both files

- **GIVEN** `README.md` and `MARKETPLACE.md`
- **WHEN** a test searches each for the two exact strings
- **THEN** each file SHALL contain both

#### Scenario: Wrong name in docs

- **GIVEN** a document that gives the repository path where the install id belongs, such as `/plugin install assist-plugin@tjmonsi/assist-marketplace-plugin`
- **WHEN** a reviewer compares it with the two strings
- **THEN** the reviewer SHALL flag the line

### Requirement: Self-hosted requirements, specs, and plans

The repository SHALL keep its requirements (`BRD-*.md`, `URD-*.md`, `FR-NFR-*.md`) in `docs/requirements/`, its task plans (`task-plan-*.md`) in `docs/task-plans/`, its finished task plans in `docs/task-plans/done/`, its dated reports in `docs/records/`, and its specs under `specs/`.

**Requirement refs:** FR-174, FR-405, FR-415, UR-048, BR-014 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-174); `DECISIONS.md` (2026-10-14: assist-plugin follows its own spec-first rule; 2026-10-16: Requirements in docs/requirements/, task plans in docs/task-plans/, which corrects the location part of the first); [spec-current-state.md](spec-current-state.md), Requirements: Move a finished task plan when a run closes; Write new dated reports to the records folder

The requirements and specs cover the whole plugin; the task plans directly in `docs/task-plans/` cover only work still to do. SpecGate finds these documents (Area A FR-187) and skips `docs/task-plans/done/`.

| Document type | Required location and pattern |
|---|---|
| Requirements | `docs/requirements/BRD-*.md`, `URD-*.md`, `FR-NFR-*.md` |
| Open task plans | `docs/task-plans/task-plan-*.md` |
| Finished task plans | `docs/task-plans/done/task-plan-*.md` |
| Dated reports | `docs/records/` |
| Specs | `specs/spec-*.md` |

#### Scenario: SpecGate search

- **GIVEN** `docs/requirements/BRD-assist-plugin.md` exists
- **WHEN** `/do` SpecGate globs `./docs/requirements/BRD-*.md`
- **THEN** the file SHALL appear in the documents found

#### Scenario: Scope of documents

- **GIVEN** the requirements and specs for the plugin
- **WHEN** they are read
- **THEN** they SHALL cover the whole plugin and the task plans directly in `docs/task-plans/` SHALL cover only work still to do

#### Scenario: Task plan outside the task-plans folder

- **GIVEN** a task plan saved as `docs/task-plan-auth.md`, whatever `DECISIONS.md` says
- **WHEN** SpecGate globs `./docs/task-plans/task-plan-*.md`
- **THEN** the file SHALL NOT appear in the documents found

#### Scenario: Repository layout after the documents are committed

- **GIVEN** the commit that brings this repository's requirements, specs, and task plans under version control
- **WHEN** a test globs `./docs/requirements/BRD-*.md`, `./docs/requirements/URD-*.md`, `./docs/requirements/FR-NFR-*.md`, `./specs/spec-*.md`, and the root patterns `./BRD-*.md`, `./URD-*.md`, `./FR-NFR-*.md`, `./task-plan-*.md`
- **THEN** each of the three requirement patterns under `docs/requirements/` and the spec pattern SHALL match at least one file
- **AND** none of the four root patterns SHALL match a file, because this repository keeps no legacy root-level documents (`DECISIONS.md`, 2026-10-16: Requirements in docs/requirements/, task plans in docs/task-plans/)

### Requirement: Plugin changelog is a pointer

The file `plugins/assist-plugin/CHANGELOG.md` SHALL be a short pointer to the root `CHANGELOG.md`, the only release log.

**Requirement refs:** FR-178, UR-052, BR-017 | **Status:** Built | **Source:** `DECISIONS.md` (2026-10-14: assist-plugin follows its own spec-first rule); `plugins/assist-plugin/CHANGELOG.md` (a heading and one link to `../../CHANGELOG.md`, no release heading)

For illustration only: the pointer is the kind of file that `spec-skills-git.md`, Requirement: Pointer changelog definition and bounded follow, defines (FR-200). If the plugin directory held a version file (it has none, and `.claude-plugin/plugin.json` is not a version source under FR-137), `/bump --path ./plugins/assist-plugin` would write its entry into the root `CHANGELOG.md` through this pointer; the releases of this repository set the manifests by hand (Requirements: Manifest versions agree at release; Release checklist names every file that carries the version).

#### Scenario: Pointer only

- **GIVEN** the plugin changelog file
- **WHEN** a test reads it
- **THEN** it SHALL link to the root `CHANGELOG.md` and hold no `## [x.y.z]` release headings

#### Scenario: New release

- **GIVEN** a maintainer releases 1.11.1
- **WHEN** release notes are written
- **THEN** the notes SHALL go into the root `CHANGELOG.md` only

#### Scenario: Release entry in the plugin file

- **GIVEN** a release entry written into `plugins/assist-plugin/CHANGELOG.md`
- **WHEN** a reviewer reads the file
- **THEN** the reviewer SHALL reject the entry and the entry SHALL move to the root `CHANGELOG.md`

### Requirement: Skill metadata mirrors the SKILL.md frontmatter

Each `skills/<name>/metadata.json` SHALL mirror the fields of its `SKILL.md` frontmatter (`name`, `description`, `effort`, `allowed-tools`, `argument-hint`, and `model` where the frontmatter sets it) with equal values, the `SKILL.md` frontmatter being the source, so that a field present on only one side fails the test.

**Requirement refs:** FR-193, UR-053, BR-016 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-193); `DECISIONS.md` (2026-10-16: skills metadata.json mirrors SKILL.md frontmatter; 2026-10-16: LLM gate path anchor, metadata source, PowerShell aliases, writing-context self-test)

The `description` comparison uses the folded frontmatter value: YAML `>-` joins the lines with single spaces. Six skills have no `metadata.json`: `task-plan`, `create-test`, `code`, `pentest`, `integrated-test`, and `run-test`. A `metadata.json` file is on the LLM surface, so a change to one runs the OWASP for LLM gate (NFR-011; FR-199, Area A).

#### Scenario: Equal fields

- **GIVEN** a skill whose `metadata.json` holds the same `name`, `description`, `effort`, `allowed-tools`, and `argument-hint` values as its `SKILL.md` frontmatter
- **WHEN** a test compares them
- **THEN** the test SHALL pass for that skill

#### Scenario: Field differs

- **GIVEN** `skills/commit/metadata.json` whose `description` differs from the frontmatter `description` of `commit`
- **WHEN** a test compares them
- **THEN** the test SHALL fail and name `commit` and `description`

#### Scenario: Field on one side only

- **GIVEN** a skill whose `metadata.json` holds `effort` and whose `SKILL.md` frontmatter has no `effort`
- **WHEN** a test compares them
- **THEN** the test SHALL fail and name the skill and the field `effort`

#### Scenario: Debug effort

- **GIVEN** the `debug` skill, whose `SKILL.md` frontmatter and `metadata.json` set `effort: high`
- **WHEN** a test compares them
- **THEN** the test SHALL pass the `effort` field for `debug`, because the frontmatter is the source and both sides agree

#### Scenario: Skill without metadata

- **GIVEN** the six skills that have no `metadata.json`
- **WHEN** the test runs
- **THEN** it SHALL list them by name and SHALL NOT fail because of them

#### Scenario: Model field

- **GIVEN** the `commit` frontmatter sets `model: haiku` (`spec-skills-git.md`, Requirement: Commit skill sets its model in frontmatter)
- **WHEN** the test compares `commit`
- **THEN** `skills/commit/metadata.json` SHALL hold `"model": "haiku"`, and the test SHALL fail while it does not

#### Scenario: Gated change

- **GIVEN** a change to only one `metadata.json`
- **WHEN** `/do` chooses the gates for the step
- **THEN** `/do` SHALL run the OWASP for LLM Gate (FR-199)

```mermaid
flowchart TD
  S(["Test run over every skills/name directory"]) --> H{"metadata.json exists?"}
  H -->|"no"| L(["List the skill as without metadata; no failure"])
  H -->|"yes"| F["Read the SKILL.md frontmatter, the source"]
  F --> C{"name, description, effort, allowed-tools, argument-hint, model: each present on both sides with equal values, or absent on both?"}
  C -->|"yes"| P(["Pass for this skill"])
  C -->|"no"| X(["Fail: name the skill and the field; fix metadata.json from the frontmatter"])
```

Render source: `specs/spec-skills-metadata-mirror.mmd`. Rendering skipped: see the note in `spec-skills.md`.

### Requirement: Release checklist names every file that carries the version

The release checklist in `CLAUDE.md` SHALL name every file that carries the plugin version: `plugins/assist-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `CLAUDE.md`, `README.md`, `MARKETPLACE.md` (in both places it states the version), and the newest heading of the root `CHANGELOG.md`, so the version agreement spans six places.

**Requirement refs:** FR-194, FR-251, UR-046, BR-011 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-194, FR-251); `CLAUDE.md` (Keeping counts in sync, the release instruction)

FR-173 keeps the six places equal; this requirement puts each of them in the checklist.

#### Scenario: Stale version in a listed file

- **GIVEN** a release to 1.12.0 where the `MARKETPLACE.md` Versioning sentence still reads 1.11.1
- **WHEN** the maintainer works through the checklist
- **THEN** the checklist SHALL flag `MARKETPLACE.md` as out of date

#### Scenario: Unlisted file with the version

- **GIVEN** a new file that states the plugin version and is absent from the checklist
- **WHEN** a reviewer compares the checklist with a search for the version string
- **THEN** the reviewer SHALL flag the file

#### Scenario: Sixth file in the checklist

- **GIVEN** the release checklist
- **WHEN** a maintainer reads it
- **THEN** it SHALL name the two manifests, `CLAUDE.md`, `README.md`, `MARKETPLACE.md` (both places), and the root `CHANGELOG.md` newest heading

#### Scenario: Stale changelog heading at release

- **GIVEN** a release to a version whose root `CHANGELOG.md` newest heading reads the prior version
- **WHEN** the maintainer works through the checklist or runs the release-check runner
- **THEN** the check SHALL flag `CHANGELOG.md` as out of date

### Requirement: Repository documents match the skills, scripts, and tag form

The repository documents `plugins/assist-plugin/docs/SPECIFICATION.md` and `MARKETPLACE.md` SHOULD state the current `technical-writing` subcommands, the maintenance scripts, and the `vX.Y.Z` tag form that `/bump` creates.

**Requirement refs:** FR-201, UR-045 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-201); `skills/technical-writing/SKILL.md` (`argument-hint`); `MARKETPLACE.md` (Marketplace Structure, Versioning)

The requirement is a SHOULD, so a deviation needs a documented reason (`skills/gather-requirements/SKILL.md`, the `SHOULD` row of the keyword table).

#### Scenario: Technical-writing subcommands

- **GIVEN** `plugins/assist-plugin/docs/SPECIFICATION.md`
- **WHEN** a reviewer compares its `technical-writing` entry with `skills/technical-writing/SKILL.md`
- **THEN** the entry SHOULD list all four subcommands (`docs`, `readme`, `guide`, `api`)

#### Scenario: Scripts listed

- **GIVEN** `MARKETPLACE.md`
- **WHEN** a reviewer compares its scripts line with the files in `plugins/assist-plugin/scripts/`
- **THEN** the line SHOULD name both `sync-writing-standard.js` and `check-fsa-tables.js`

#### Scenario: Tag form

- **GIVEN** `MARKETPLACE.md`
- **WHEN** a reviewer reads its version-tag example
- **THEN** the example SHOULD use the `vX.Y.Z` form (for example `v1.1.0`) and SHOULD NOT show `assist-plugin--v1.1.0`

#### Scenario: Drift left without a reason

- **GIVEN** a release candidate whose `MARKETPLACE.md` still shows `assist-plugin--v1.1.0` and records no reason
- **WHEN** a reviewer applies this requirement
- **THEN** the reviewer SHOULD flag the line and ask for the fix or a documented reason

### Requirement: Plugin manifest declares a supported Claude Code range

`plugins/assist-plugin/.claude-plugin/plugin.json` SHALL set `engines["claude-code"]` to `>=2.1.323`, the Claude Code version that introduced the `engines` field.

**Requirement refs:** FR-215, UR-046 | **Status:** Built | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-215); `docs/records/research-cc-skills-token-opt-20261118.md` (at the repository root), "Recent Claude Code updates relevant to this plugin"

FR-173 keeps the `plugin.json` `version` equal to the marketplace entry's `version`; this requirement adds the `engines` range beside it and changes neither the marketplace name nor the install id (NFR-022).

#### Scenario: Floor declared

- **GIVEN** `plugins/assist-plugin/.claude-plugin/plugin.json`
- **WHEN** a reviewer parses the file as JSON and reads `engines["claude-code"]`
- **THEN** the value SHALL equal `>=2.1.323`

#### Scenario: Manifest stays valid

- **GIVEN** the manifest
- **WHEN** `claude plugin validate` runs on the plugin
- **THEN** the command SHALL report no error for the `engines` field

#### Scenario: Release version

- **GIVEN** a release candidate
- **WHEN** FR-173 and FR-194 are checked
- **THEN** every file the release checklist names SHALL read the release version and the install id SHALL stay `assist-plugin@assist-plugin-marketplace` (NFR-022)

## Algorithmic steps

Release, in order (`CLAUDE.md`, Keeping counts in sync; UC-005):

1. Set the new version in `plugin.json`, the `marketplace.json` plugin entry, the `CLAUDE.md` Plugin line, the `README.md` heading, the `MARKETPLACE.md` heading and Versioning sentence, and a new root `CHANGELOG.md` heading.
2. Confirm the marketplace name, plugin name, and source are unchanged.
3. When the catalog changed, update the counts and lists in the eight files.
4. Run `node plugins/assist-plugin/scripts/sync-writing-standard.js --check`, `node plugins/assist-plugin/scripts/check-fsa-tables.js --check`, and `node plugins/assist-plugin/scripts/check-control-register.js --check`; all three exit 0. `release-check.js --release` runs them with the other release checks ([spec-release-check.md](spec-release-check.md)).
5. Write the release notes in the root `CHANGELOG.md` (the only log, FR-178).
6. Commit with no AI attribution (`spec-skills-git.md`, Requirement: No AI attribution in commit and bump messages).

```mermaid
flowchart TD
  S(["Release X.Y.Z"]) --> B["Set the version in plugin.json, the marketplace.json plugin entry, CLAUDE.md, README.md, MARKETPLACE.md in both places, and a new root CHANGELOG.md heading"]
  B --> EQ{"Both manifest versions equal?"}
  EQ -->|"no"| F1(["Release check fails"])
  EQ -->|"yes"| VS{"Every place the checklist names reads X.Y.Z, and no unlisted file states the version?"}
  VS -->|"no"| F4(["Flag the stale or unlisted file"])
  VS -->|"yes"| N{"Marketplace name, plugin name, and source unchanged?"}
  N -->|"no"| F2(["Reject: a rename breaks existing installs"])
  N -->|"yes"| CT{"Agent counts match in 8 files and skill counts in the 7 files other than agent-registry.md?"}
  CT -->|"no"| F3(["Fix the stale file before release"])
  CT -->|"yes"| SC["sync-writing-standard.js --check, check-fsa-tables.js --check, and check-control-register.js --check exit 0"]
  SC --> CL["Release notes in the root CHANGELOG.md"]
  CL --> C(["Commit with no AI attribution"])
```

Render source: `specs/spec-skills-manifests-docs.mmd`. Rendering skipped: see the note in `spec-skills.md`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Released manifests | Configuration | Equal versions; unchanged names |
| Other version places | Documentation | The same version as the manifests |
| Count documents | Documentation | Stated counts and lists equal the agent and skill files in the repository |
| Root `CHANGELOG.md` entry | Documentation | `## [X.Y.Z] - YYYY-MM-DD` |
| `plugins/assist-plugin/CHANGELOG.md` | Documentation | Pointer to the root log (FR-178) |
| Self-hosted documents | Documentation | Requirements in `docs/requirements/`, task plans in `docs/task-plans/` and `done/`, dated reports in `docs/records/`, specs in `specs/` (FR-174, FR-405, FR-415) |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Manifest versions differ | Release check fails | No release until fixed |
| Another version place differs from the manifests | The version-agreement check names the file | Fixed before release |
| A name changes | Review rejects the change | Existing installs keep working |
| A count document is stale | Counts checklist flags it | Fixed before release |
| Install docs give the wrong id form | Review flags the line | Docs corrected |
| Release entry written to the plugin changelog | Review rejects it; entry moves to the root log | One release log (FR-178) |
| Task plan saved outside `docs/task-plans/` and outside the old root pattern | SpecGate does not find it (FR-187), whatever `DECISIONS.md` says, because SpecGate never takes a path from `DECISIONS.md` (`DECISIONS.md`, 2026-10-16: Legacy location records are notes, not search input) | Save it in `docs/task-plans/` as `task-plan-*.md` |
| A requirements document or task plan reappears at the repository root | The layout scenario fails | Move it back to `docs/requirements/` or `docs/task-plans/` |
| A maintenance script exits 1 | Fix the drift first | No release |

## Events emitted (if applicable)

Not applicable: manifests and documents are static files.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| Claude Code marketplace schema | External | yes | `.claude-plugin/marketplace.json`, `$schema` |
| `sync-writing-standard.js`, `check-fsa-tables.js`, `check-control-register.js` | Build-time | yes | Area B FR-121 to FR-124; `spec-governance-control-register.md` |
| `/bump` | Build-time | no | Detects version from `package.json`, `pyproject.toml`, `Cargo.toml`, `pubspec.yaml`, `VERSION`, or tags (`skills/bump/SKILL.md`, Version Detection), so `plugin.json` and `marketplace.json` are set by hand at release; FR-137 states the manifest is not a version source (`spec-skills-git.md`, Requirement: Version detection and bump type) |
| `/do` SpecGate | Runtime | no | Area A FR-019, FR-020; FR-187, FR-188, and FR-191 give the `docs/requirements/` and `docs/task-plans/` patterns under the session's git root and keep the old root patterns; a kept root location gets a plain decision note that SpecGate never parses (`DECISIONS.md`, 2026-10-16: Legacy location records are notes, not search input; docs/requirements/ and docs/task-plans/ resolve against the session's git root) |
| License | Legal | yes | AGPL-3.0-or-later in both manifests; releases up to v1.6.1 were MIT (`README.md`, License) |

## Sub-feature breakdown (if applicable)

| Sub-feature | Spec file | Description |
|---|---|---|
| Release-check runner | spec-release-check.md | Independent-section runner for the release checks, the six-place version agreement, the staged-secret scan, and `.agent` hygiene (FR-250 to FR-253) |

## Submodule scope (if applicable)

Not applicable: the repository has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-172 | Requirement: Marketplace manifest identity | JSON read of `marketplace.json` `name`, plugin `name`, and `source`; install run |
| FR-173 | Requirement: Manifest versions agree at release | JSON read of both `version` fields; version comparison across the six places, where a disagreeing non-manifest file fails |
| FR-174 | Requirement: Self-hosted requirements, specs, and plans | After the documents are committed: glob of `./docs/requirements/BRD-*.md`, `./docs/requirements/URD-*.md`, `./docs/requirements/FR-NFR-*.md`, `./docs/task-plans/task-plan-*.md`, `./docs/task-plans/done/task-plan-*.md`, and `./specs/spec-*.md`, plus the four root patterns, which must match nothing; SpecGate run |
| FR-178 | Requirement: Plugin changelog is a pointer | Read of `plugins/assist-plugin/CHANGELOG.md`: a link and no `## [x.y.z]` heading |
| NFR-020 | Requirement: Agent and skill counts agree in eight files | Count of `agents/*.md`, `skills/*/SKILL.md`, and the `user-invocable: false` subset compared with every stated count, the skill total in seven files and the agent total in eight; agent and skill name lists compared with the directory names |
| NFR-022 | Requirement: Names stay stable across releases | Name comparison at each release |
| NFR-023 | Requirement: Install commands documented exactly | Exact-string search in `README.md` and `MARKETPLACE.md` |
| UR-045, UR-046, UR-047, UR-048, UR-052 | Requirements above, by their refs | As listed per requirement |
| BR-011, BR-014, BR-016, BR-017 | Requirements above, by their refs | As listed per requirement |
| FR-193, UR-053 | Requirement: Skill metadata mirrors the SKILL.md frontmatter | `node` test under `tests/` that compares each `skills/*/metadata.json` with its frontmatter and lists the skills without one |
| FR-194 | Requirement: Release checklist names every file that carries the version | Read of the `CLAUDE.md` release checklist, the root `CHANGELOG.md` entry included; search of the repository for the version string against the checklist; a stale changelog heading is flagged |
| FR-201 | Requirement: Repository documents match the skills, scripts, and tag form | Read of the `technical-writing` entry in `docs/SPECIFICATION.md` against `skills/technical-writing/SKILL.md` (`argument-hint`); read of the `MARKETPLACE.md` scripts line against `plugins/assist-plugin/scripts/`; read of the `MARKETPLACE.md` tag example |
| FR-251 | Requirement: Manifest versions agree at release; spec-release-check.md, Requirements 4 and 5 | The runner's version-agreement section |
| FR-215 | Requirement: Plugin manifest declares a supported Claude Code range | JSON parse of `plugins/assist-plugin/.claude-plugin/plugin.json` for `engines["claude-code"]` equal to `>=2.1.323`; `claude plugin validate` reports no `engines` error |
| FR-405, FR-415 | Requirement: Self-hosted requirements, specs, and plans | Glob of `docs/task-plans/done/`; dated reports found in `docs/records/` |
