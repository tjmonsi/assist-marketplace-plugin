# spec-skills

## Metadata

| Field | Value |
|---|---|
| **Feature** | Area C: skill catalog, shared skill contract, manifests, and repository documents |
| **Parent feature** | None |
| **Sub-features** | spec-skills-ask-debug.md, spec-skills-git.md, spec-skills-pr-review.md, spec-skills-docs-review.md, spec-skills-requirements-specs.md, spec-skills-plan-test.md, spec-skills-deslop-voice-clarify.md, spec-skills-health.md, spec-skills-internal.md, spec-skills-manifests-docs.md, spec-skills-untrusted-input.md |
| **Requirement refs** | BR-003, BR-005, BR-006, BR-008, BR-010, BR-016, UR-019, UR-042, UR-045, UR-058, FR-061, FR-104, FR-130, FR-146, FR-152, FR-156, FR-158, FR-163, FR-165, FR-183, FR-185, FR-193, FR-199, FR-211, FR-213, FR-214, FR-216, FR-217, FR-218, NFR-004, NFR-011, NFR-013, NFR-015, NFR-018, NFR-019, NFR-026 |
| **Feature type** | Tooling |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Citation paths: a citation of this repository's own requirement documents (`docs/requirements/...`), research reports (`docs/research/...`), or `DECISIONS.md` is relative to this repository's root; other cited paths that start with `skills/`, `agents/`, `hooks/`, `rules/`, `scripts/`, `evals/`, or `docs/` are relative to `plugins/assist-plugin/`. That rule covers citations only. When a requirement names the skills' output folders `docs/requirements/` and `docs/task-plans/`, the folders resolve against the git root of the session's working directory, a worktree using its own root and the working directory serving outside a git repository (`DECISIONS.md`, 2026-10-16: docs/requirements/ and docs/task-plans/ resolve against the session's git root).

## Description

assist-plugin ships 22 skills under `skills/<name>/SKILL.md`: 18 that the user invokes as `/<name>` and 4 internal skills that agents preload. This parent spec fixes the catalog and the contract every skill file keeps: frontmatter, tool grants, write scope, the writing-standard block, prose quality, change control, and token cost. The eleven child specs specify each skill family, the manifests, the repository documents, and the untrusted-input rule. The `do` skill's behavior belongs to Area A (`specs/spec-orchestration*.md`); this spec covers `do` only as a catalog entry, as an invoker of `review-md`, and as the holder of one listed NFR-013 exception. Hooks belong to Area B (`specs/spec-hooks*.md`).

### Decided points (no open point remains)

The user settled every open point of this spec family. The ids stay because other documents cite them; the named requirement carries each answer.

- **OP-1: LLM gate scope.** Requirement: LLM security gate on skill changes.
- **OP-2: `docs/tts/` and the prose hooks.** The prose hooks exempt no `docs/tts/` path, and `/voice-script` saves under the session's working directory. Requirement: Documents describe voice scripts as gated prose; `spec-skills-deslop-voice-clarify.md`, Requirement: Saved voice-script file; `spec-skills-health.md`, Requirement: Short summary with a fix per finding.
- **OP-3: Callers of `review-md`.** Only `ask` and `do` invoke it on their reports. `spec-skills-docs-review.md`, Requirement: Automatic report review before presentation.
- **OP-4: `/do` PR reviews.** `/do` reviews a PR on a `github.com` or Bitbucket remote and posts the user-confirmed review itself; it calls no `/pr-review`, which always confirms on its own. `spec-skills-pr-review.md`, Requirements: Skill text matches the /do PR review flow, and Verdict confirmation gate.
- **OP-5: Token count method.** Requirement: Token budget for a new skill.
- **OP-6: Unscoped grants.** Requirement: Scoped write grants for the document and log skills.
- **OP-7: `/bump` rules.** `spec-skills-git.md`, Requirements: Bump preconditions, Version files and changelog entry, Bump commit and tag, and Pointer changelog definition and bounded follow.
- **OP-8: No override flag.** No flag overrides an already approved or declined PR. `spec-skills-pr-review.md`, Requirement: Verdict confirmation gate.
- **OP-9: Citation numbering.** `spec-skills-untrusted-input.md`, the three Untrusted-input requirements.
- **OP-10: Skill total in the agent registry.** `spec-skills-manifests-docs.md`, Requirement: Agent and skill counts agree in eight files.
- **OP-11: Commit rules.** `spec-skills-git.md`, Requirements: No AI attribution in commit and bump messages, and Commit skill sets its model in frontmatter.
- **OP-12: `review-md` checks every category.** `spec-skills-docs-review.md`, Requirement: Read-only review of markdown reports.
- **OP-13: Placeholders in the secret scan.** Requirement: No secrets or internal hosts in skill files.
- **OP-14: Documentation drift.** `spec-skills-manifests-docs.md`, Requirements: Release checklist names every file that carries the version, and Repository documents match the skills, scripts, and tag form.
- **OP-15: Legacy in-place updates ask first.** `spec-skills-requirements-specs.md`, Requirements: Requirements output folder, and Requirements write grant.
- **FR-177 against FR-154.** The delta rule sets the Status, and a planted line changes nothing. `spec-skills-untrusted-input.md`, Requirement: Untrusted-input rule in spec-from-requirements.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | The user types `/<name> [arguments]`; the namespaced form `/assist-plugin:<name>` also works (the README uses it for `health`) | Any of the 18 user-invocable skills |
| Model invocation | Claude Code matches a skill `description` to the request | No skill sets `disable-model-invocation: true` (all 22 frontmatter blocks read for this spec) |
| Agent preload | An agent's `skills:` frontmatter loads the skill into the subagent | The seven pairs in the preload table under Behavior |
| Maintenance | The maintainer adds, removes, or edits a skill | The checklist in `CLAUDE.md`, "Keeping counts in sync" |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Skill frontmatter | `skills/<name>/SKILL.md` | YAML | `name`, `description`, `allowed-tools`, `argument-hint` (user-invocable skills), `effort`, `model` (where set), and `user-invocable: false` (internal skills) |
| Catalog lists | the skill tables and lists of `CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `README.md`, `MARKETPLACE.md`, and `docs/SPECIFICATION.md` | Markdown | Names, commands, and argument hints shown to users |
| Agent preload lists | `agents/*.md` frontmatter `skills:` | YAML | See the preload table |
| Compact writing standard | `rules/writing-standard-compact.md` | Markdown | The text of every `## Report Writing Standard` block |
| LLM security checklist | `rules/llm-security-checklist.md` | Markdown | Gate for every change to a skill file |

## Behavior

### Requirement: Skill catalog of 22 skills

The plugin SHALL ship 22 skill directories under `skills/`, 18 user-invocable (`do`, `ask`, `debug`, `bump`, `pr-review`, `commit`, `branch`, `map-project`, `technical-writing`, `review-md`, `gather-requirements`, `spec-from-requirements`, `task-plan`, `create-test`, `health`, `deslop`, `voice-script`, `clarify`) and 4 internal (`code`, `pentest`, `integrated-test`, `run-test`) that set `user-invocable: false`.

**Requirement refs:** FR-130, UR-042, UR-045, BR-010 | **Status:** Built | **Source:** `CLAUDE.md`, "Skills (22)"; `user-invocable` in the `code`, `pentest`, `integrated-test`, and `run-test` `SKILL.md` frontmatter

#### Scenario: Skill file count

- **GIVEN** the `plugins/assist-plugin/skills/` directory
- **WHEN** a test counts the files that match `*/SKILL.md`
- **THEN** the count SHALL be 22

#### Scenario: Internal skills are hidden from the user

- **GIVEN** the four internal skill files
- **WHEN** a test reads their frontmatter
- **THEN** each SHALL set `user-invocable: false`
- **AND** none of the 18 user-invocable skill files SHALL set `user-invocable: false`

#### Scenario: Catalog table matches the directory

- **GIVEN** the user-invocable and internal tables in `CLAUDE.md`
- **WHEN** a test compares their skill names with the directory names under `skills/`
- **THEN** each of the 22 names SHALL appear exactly once across the two tables

#### Scenario: Unlisted skill directory

- **GIVEN** a 23rd `SKILL.md` that no catalog table lists
- **WHEN** the test compares the count with 22
- **THEN** the test SHALL fail and name the unlisted directory

### Requirement: Agents preload the skills they apply

Each agent that applies a skill SHALL list that skill in its `skills:` frontmatter, with `disable-model-invocation` left unset in the skill.

**Requirement refs:** UR-042, FR-130, FR-167, FR-169, FR-170, FR-171 | **Status:** Built | **Source:** `CLAUDE.md`, "Keeping counts in sync"; the `skills:` frontmatter of each agent in the table

| Agent | Preloaded skill |
|---|---|
| `developer` | `code` |
| `qa` | `pentest`, `integrated-test`, `run-test` |
| `developer-tester` | `create-test` |
| `task-planner` | `task-plan` |
| `requirements-gatherer` | `gather-requirements` |
| `intake-reviewer` | `gather-requirements` |
| `solutions-architect` | `spec-from-requirements` |

#### Scenario: qa carries its three skills

- **GIVEN** `agents/qa.md`
- **WHEN** a test reads its `skills:` list
- **THEN** the list SHALL hold `pentest`, `integrated-test`, and `run-test`

#### Scenario: Preload entry missing

- **GIVEN** a change that removes `run-test` from `agents/qa.md`
- **WHEN** a test compares the preload table above with the agent frontmatter
- **THEN** the test SHALL fail and name `qa` and `run-test`

#### Scenario: Preloaded skill blocks model invocation

- **GIVEN** a change that sets `disable-model-invocation: true` in `skills/code/SKILL.md`
- **WHEN** the change is reviewed against `CLAUDE.md`, "Keeping counts in sync"
- **THEN** the reviewer SHALL return the change

### Requirement: Writing-standard block equals the compact file

Every `## Report Writing Standard` block in a skill file SHALL equal `rules/writing-standard-compact.md`.

**Requirement refs:** NFR-018, BR-008 | **Status:** Built | **Source:** `CLAUDE.md`, "Keeping counts in sync"; `rules/writing-standard.md` (the synced block rule); Area B FR-123 and FR-124 own the sync script

#### Scenario: Blocks in sync

- **GIVEN** the skill files
- **WHEN** `node plugins/assist-plugin/scripts/sync-writing-standard.js --check` runs
- **THEN** it SHALL exit 0

#### Scenario: Block edited by hand

- **GIVEN** one bullet of the block in `skills/ask/SKILL.md` was reworded by hand
- **WHEN** the same check runs
- **THEN** it SHALL exit 1
- **AND** file-specific guidance SHALL move to another section of that file, because `rules/writing-standard.md` forbids hand edits to the block

### Requirement: Prose that skills write meets the block tier

Prose that a skill writes to a prose file SHALL contain no em dash, curly quote, chatbot residue, or summary label outside the exempt regions, where no `docs/tts/` path is exempt and a voice script that `/voice-script` saves holds 0 U+2014, 0 U+2015, and 0 curly quotes over the whole file, fenced blocks included.

**Requirement refs:** NFR-019, FR-211, FR-213, BR-008, UR-058 | **Status:** Built (1.13.1) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (NFR-019); `rules/writing-standard.md`; Area B FR-103, FR-104, FR-105, FR-213; `spec-skills-deslop-voice-clarify.md`, Requirement: No em dash, U+2015, or curly quote in a saved voice script

#### Scenario: Clean findings file

- **GIVEN** `review-md` writes `report.review.md` with no block-tier tell
- **WHEN** `prose-gate` evaluates the write
- **THEN** the write SHALL proceed

#### Scenario: Em dash in a finding

- **GIVEN** a skill drafts a finding that joins two clauses with an em dash
- **WHEN** it writes the finding to a `.md` file
- **THEN** `prose-gate` SHALL deny the write
- **AND** the skill SHALL rewrite the clause with a colon, period, comma, parentheses, or semicolon before it writes again

#### Scenario: Voice script pause marks

- **GIVEN** a voice script that `/voice-script` saved
- **WHEN** a test counts U+2014, U+2015, and the curly quotes U+2018, U+2019, U+201C, and U+201D over the whole file
- **THEN** each count SHALL be 0, the fenced `text` blocks included

#### Scenario: Fenced block still exempt from the gate

- **GIVEN** a hand-written `docs/tts/notes.md` whose fenced `text` block holds an em dash and whose other text holds no block-tier tell
- **WHEN** `prose-gate` evaluates the write
- **THEN** the write SHALL proceed, because a code fence is an exempt region (FR-105); the zero count of the voice-script clause is the skill's rule (FR-211), not the gate's

#### Scenario: Em dash left in a voice script header

- **GIVEN** a voice-script header whose delivery direction still holds an em dash when the skill writes the file
- **WHEN** `prose-gate` evaluates the write
- **THEN** the hook SHALL deny the write, because no `docs/tts/` path is exempt (FR-104, FR-213)
- **AND** the skill SHALL fix the header and retry once on the same path (FR-163)

### Requirement: Scoped write grants for the document and log skills

Every skill SHALL pre-approve only scoped grants for its documented output paths and commands, except the twelve listed exceptions; a scoped grant is a path pattern for Write and Edit, and a fixed command, a fixed program-and-subcommand prefix, or a fixed program that only reads (with no subcommand) for Bash.

**Requirement refs:** NFR-013, BR-006, UR-019, FR-146, FR-152, FR-156, FR-158, FR-163, FR-165, FR-183, FR-185 | **Status:** Built (1.12.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (NFR-013); `DECISIONS.md` (2026-10-12: Scoped write grants for document skills; clarify tool grants; voice-script tool grants; 2026-10-16: Requirements in docs/requirements/, task plans in docs/task-plans/; docs/requirements/ and docs/task-plans/ resolve against the session's git root; LLM gate trigger, branch grant, mmdc root paths, and PR flags; Read-only program grants are scoped; Bitbucket returned reviews comment)

The six document and log skills keep these scoped write grants in `allowed-tools`:

| Skill | Write grants |
|---|---|
| `gather-requirements` | `Edit(./docs/requirements/BRD-*.md)`, `Edit(./docs/requirements/URD-*.md)`, `Edit(./docs/requirements/FR-NFR-*.md)` (FR-183) |
| `spec-from-requirements` | `Edit(./specs/spec-*.md)`, `Edit(./specs/spec-*.json)`, `Edit(./specs/openapi/*.json)`, `Edit(./specs/openapi/*.yaml)`, `Edit(./*/specs/spec-*.md)`, `Edit(./*/specs/spec-*.json)` |
| `task-plan` | `Edit(./docs/task-plans/task-plan-*.md)` (FR-185) |
| `technical-writing` | `Edit(./README.md)` |
| `voice-script` | `Edit(./docs/tts/voice-*.md)` |
| `clarify` | `Edit(./.agent/clarify/clarify-*.md)` |

An `Edit(path)` rule covers both Edit and Write calls on that path (the write-grant note in the `clarify` and `voice-script` skill files). A write to any other path goes through Claude Code's permission prompt. A root-level `BRD-*.md` or `task-plan-*.md` write prompts. Every `./` grant is relative to the session's working directory, while the output folders resolve against the session's git root, so a session started in a subdirectory gets a write prompt for those folders; the user decided that this prompt is intended (`DECISIONS.md`, 2026-10-16: docs/requirements/ and docs/task-plans/ resolve against the session's git root). An in-place update of a legacy root-level requirements file also asks first, because the grant stays scoped to `docs/requirements/`; that prompt is intended too (`DECISIONS.md`, 2026-10-16: 1.11.1 design points for root notes, change check, and grants). The scenarios for these grants are in `spec-skills-requirements-specs.md` and `spec-skills-plan-test.md`.

The twelve listed exceptions:

| # | Skill | Unscoped grants |
|---|---|---|
| 1 | `bump` | Write, Edit, Bash |
| 2 | `code` | Write, Edit |
| 3 | `integrated-test` | Write, Edit |
| 4 | `pr-review` | Write, Bash |
| 5 | `review-md` | Write |
| 6 | `create-test` | Write |
| 7 | `run-test` | Write |
| 8 | `debug` | Bash |
| 9 | `map-project` | Bash |
| 10 | `commit` | Bash |
| 11 | `do` | Edit, Write, Bash |
| 12 | `branch` | `Bash(git:*)`: a program prefix with any subcommand |

Scoped under the read-only fixed-program rule, and so not exceptions: `branch` `Bash(df:*)` and `Bash(realpath:*)`, and `pentest` `Bash(govulncheck *)`.

#### Scenario: Write inside the grant

- **GIVEN** `/spec-from-requirements create` in a session whose working directory is the repository root
- **WHEN** the skill writes `specs/spec-auth.md`
- **THEN** Claude Code SHALL perform the write without a permission prompt

#### Scenario: Clarify stays in its log

- **GIVEN** the `clarify` skill finishes a run
- **WHEN** the files it wrote are listed
- **THEN** the list SHALL hold only `.agent/clarify/clarify-YYYYMMDD.md`
- **AND** it SHALL hold no `/do` plan file and no `DECISIONS.md`

#### Scenario: Accepted unscoped grant

- **GIVEN** `bump` holds Write, Edit, and Bash without a path or command pattern
- **WHEN** `/bump` writes `package.json`
- **THEN** the write SHALL run without a prompt, and a reviewer SHALL NOT flag the grant, because it is listed exception 1

#### Scenario: Unscoped grant not on the list

- **GIVEN** a skill outside the twelve listed exceptions gains an unscoped Write grant
- **WHEN** a reviewer compares the skill with NFR-013
- **THEN** the reviewer SHALL flag the grant

#### Scenario: Bash grant shapes

- **GIVEN** a skill grants `Bash(git status)`, another grants `Bash(npm test:*)`, and a third outside the exceptions grants `Bash(git:*)`
- **WHEN** a reviewer compares each with NFR-013
- **THEN** the reviewer SHALL pass the first (a fixed command) and the second (a fixed program-and-subcommand prefix), and SHALL flag the third, while `branch` keeps `Bash(git:*)` as listed exception 12

#### Scenario: Read-only fixed program

- **GIVEN** `branch` grants `Bash(df:*)` and `Bash(realpath:*)`, and `pentest` grants `Bash(govulncheck *)`
- **WHEN** a reviewer compares each with NFR-013
- **THEN** the reviewer SHALL pass all three as scoped, and SHALL flag a grant of a fixed program that writes, such as `Bash(rm:*)`, unless it is a listed exception

#### Scenario: Scoped document grant still prompts outside its path

- **GIVEN** `task-plan` needs to write `notes/plan.md`
- **WHEN** the skill writes
- **THEN** Claude Code SHALL ask the user first, because `task-plan` is not a listed exception and its grant covers `./docs/task-plans/task-plan-*.md` only

### Requirement: LLM security gate on skill changes

A change to any file under a `skills/` folder at the repository root, under any `plugins/<name>/`, or under `.claude/` (`SKILL.md`, reference files at any depth, and `metadata.json`), or to any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth, SHALL carry the signature `✓ LLM Security Clear` before merge, with no fast-track path; other files in a `skills/` folder elsewhere, such as one inside an application's `src/`, do not trigger it.

**Requirement refs:** NFR-011, FR-061, FR-193, FR-199, BR-005 | **Status:** Built (1.12.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (NFR-011, FR-061); `rules/llm-security-checklist.md` ("When triggered" and Merge Gate); `CLAUDE.md`, Governance; Area A FR-061 owns the gate

NFR-011 states one path set for the whole LLM surface (`agents/`, `skills/`, `rules/`, and `hooks/` with the three anchors, any `CLAUDE.md`, `CLAUDE.local.md`, or `AGENTS.md` at any depth, and `.claude/settings*.json`); this requirement holds its skill-file part plus the instruction files that can sit inside a skill folder, and Area A FR-061 and FR-199 hold the rest and the named `/do` gate. NFR-011 names `src/hooks/` as the application-folder example; the `src/skills/` scenarios below apply the same anchor rule to skill folders.

#### Scenario: Wording-only change

- **GIVEN** a change that edits only wording in `skills/commit/SKILL.md`
- **WHEN** the plan chooses a review path
- **THEN** the change SHALL receive the LLM gate and SHALL NOT be fast-tracked

#### Scenario: Signature missing

- **GIVEN** a change to `skills/voice-script/SKILL.md` without `✓ LLM Security Clear`
- **WHEN** the merge policy is checked
- **THEN** the merge SHALL be blocked

#### Scenario: Nested reference file

- **GIVEN** a change to `plugins/assist-plugin/skills/code/references/languages/go.md`, one directory below `references/`
- **WHEN** the merge policy is checked
- **THEN** the merge SHALL be blocked until `✓ LLM Security Clear` is recorded

#### Scenario: Metadata file only

- **GIVEN** a change to `plugins/assist-plugin/skills/commit/metadata.json` and no other file
- **WHEN** the plan chooses a review path
- **THEN** the change SHALL receive the LLM gate and SHALL NOT be fast-tracked

#### Scenario: Project skill under .claude

- **GIVEN** a change to `.claude/skills/release/SKILL.md` in a project
- **WHEN** the merge policy is checked
- **THEN** the merge SHALL be blocked until `✓ LLM Security Clear` is recorded

#### Scenario: Application folder named skills

- **GIVEN** a change to `src/skills/parser.ts` in an application, a folder outside the three anchors
- **WHEN** the plan chooses a review path
- **THEN** this requirement SHALL NOT demand `✓ LLM Security Clear`

#### Scenario: Instruction file inside an application folder

- **GIVEN** a change to `src/skills/AGENTS.md` in the same application
- **WHEN** the merge policy is checked
- **THEN** the merge SHALL be blocked until `✓ LLM Security Clear` is recorded, because an `AGENTS.md` at any depth is on the LLM surface

#### Scenario: Checklist trigger names the wide glob

- **GIVEN** `rules/llm-security-checklist.md`
- **WHEN** a test reads the "When triggered" line
- **THEN** it SHALL name every file under `skills/` with the three anchors and SHALL NOT name `skills/**/SKILL.md` and `skills/**/references/*.md` as the only skill globs

#### Scenario: File outside the plugin surface

- **GIVEN** a change to `specs/spec-skills.md` only
- **WHEN** the plan chooses a review path
- **THEN** this requirement SHALL NOT demand `✓ LLM Security Clear`, because the file is outside `skills/`

### Requirement: No secrets or internal hosts in skill files

No skill file SHALL contain a hardcoded token, an API key, a host ending in `.company.com` or `.internal` (other than `host.docker.internal`), or a `user:password`-style credential (a `-u` or `--user` value in the `x:y` form, or URL userinfo of the form `://x:y@`, whose parts are not `<...>` placeholders; `host:port` is not a credential); example hosts use `example.com`-style names and example credentials use `<user>:<token>` placeholders.

**Requirement refs:** NFR-015, BR-006 | **Status:** Built (1.12.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (NFR-015); `rules/llm-security-checklist.md` (LLM02, LLM07); `DECISIONS.md` (2026-10-16: Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs)

NFR-015 also covers agent files; this spec holds the skill-file part. Two strings are not hits: `host.docker.internal` is a Docker name, and `-u zap` in `skills/pentest/references/zap.md` is a container user with no colon. A `host:port` such as `localhost:7990` is not a credential either. A `-u` or `--user` value counts as a credential only in the `x:y` form.

#### Scenario: Clean scan

- **GIVEN** every file under `skills/`
- **WHEN** a reviewer scans for real tokens, API keys, and internal hostnames
- **THEN** the scan SHALL report 0 occurrences

#### Scenario: Key pasted into a reference

- **GIVEN** a change that adds a literal API key to `skills/debug/references/analyze.md`
- **WHEN** the LLM gate reviews it
- **THEN** the reviewer SHALL return the change and name the line

#### Scenario: Credential forms

- **GIVEN** skill reference files that show `curl -u <user>:<token> https://bitbucket.example.com`, `https://<user>:<token>@bitbucket.example.com`, `https://admin:hunter2@bitbucket.example.com`, `curl --user admin:hunter2 https://bitbucket.example.com`, `localhost:7990`, and `docker run -u zap`
- **WHEN** a reviewer scans the files under NFR-015
- **THEN** the scan SHALL pass the first two, the fifth, and the sixth, and SHALL flag the third and the fourth

#### Scenario: Database URL built from variables

- **GIVEN** `skills/integrated-test/references/integration-patterns/go.md`, whose DSN takes its user and password from the container's variables
- **WHEN** a reviewer scans the file under NFR-015
- **THEN** the scan SHALL find no literal `user:password` userinfo in the DSN line

#### Scenario: Placeholder host and credential

- **GIVEN** a skill reference file that shows `curl -u <user>:<token> https://bitbucket.example.com/rest/api/1.0/`
- **WHEN** a reviewer scans the file under NFR-015
- **THEN** the scan SHALL pass the host and the credential as placeholders

#### Scenario: Company-style host

- **GIVEN** a skill reference file that shows `curl -u username:password https://bitbucket.company.com/rest/api/1.0/`
- **WHEN** a reviewer scans the file under NFR-015
- **THEN** the scan SHALL flag the host and the credential and name the line

#### Scenario: Docker host name

- **GIVEN** `skills/pentest/references/zap.md` with `host.docker.internal`
- **WHEN** a reviewer scans the file under NFR-015
- **THEN** the scan SHALL NOT flag it

#### Scenario: Tree after the fix

- **GIVEN** every file under `skills/`
- **WHEN** a test searches for hosts ending in `.company.com` or `.internal` (other than `host.docker.internal`), for `-u` and `--user` values in the `x:y` form, and for `://x:y@` userinfo, each without `<...>` placeholders
- **THEN** the search SHALL report 0 hits, and SHALL NOT count `-u zap` in `skills/pentest/references/zap.md`

### Requirement: Token budget for a new skill

A new skill SHOULD add fewer than 50 tokens to the always-loaded plugin text, counting its frontmatter `description` plus its `argument-hint` and estimating tokens as the character count divided by 4.

**Requirement refs:** NFR-004, BR-003 | **Status:** Built (1.12.0) | **Source:** `docs/TOKEN_OPTIMIZATION.md` (Future Extensions); `docs/requirements/FR-NFR-assist-plugin.md` (NFR-004)

The figure is an estimate, not a measurement, and every report of it says so. Under 50 tokens means under about 200 characters.

#### Scenario: Within the budget

- **GIVEN** a new skill whose `description` and `argument-hint` together hold 180 characters
- **WHEN** a reviewer applies the budget
- **THEN** the reviewer SHALL report about 45 tokens (180 divided by 4, labeled an estimate) and SHALL pass the check

#### Scenario: Over the budget

- **GIVEN** a new skill whose `description` and `argument-hint` together hold 320 characters
- **WHEN** a reviewer applies the budget
- **THEN** the reviewer SHALL report about 80 tokens, flag the skill as over the 50-token budget, and require a documented reason before approving it, as `SHOULD` demands (the requirement keywords of `skills/gather-requirements/SKILL.md`)

#### Scenario: Estimate reported as a measurement

- **GIVEN** a review note that states "45 tokens" with no estimate label
- **WHEN** the LLM gate reviews the change
- **THEN** the reviewer SHALL return the note and ask for the estimate label

### Requirement: Documents describe voice scripts as gated prose

Each of the five hook-description files (`CLAUDE.md`, `plugins/assist-plugin/Claude.md`, `README.md`, `plugins/assist-plugin/docs/SPECIFICATION.md`, and `plugins/assist-plugin/skills/health/SKILL.md`) SHALL hold at least one required sentence, and none of the six files (those five and `plugins/assist-plugin/skills/voice-script/SKILL.md`) holds a forbidden sentence, both as the rules below define them.

**Requirement refs:** FR-104, FR-213, FR-211, UR-058, BR-008 | **Status:** Built (1.13.1) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (section 9 build list); `tests/docs/self-hosted-layout.test.js` (the voice-script document tests)

Rules (mechanical; every match is without regard to case):
1. **Sentence.** A sentence is counted as the sentence splitter of `tests/docs/self-hosted-layout.test.js` counts it: a line break ends one, and so does `.`, `!`, or `?` followed by white space and a capital letter, a backtick, a star, an opening parenthesis, or an opening bracket.
2. **Required sentence.** A sentence that contains `docs/tts/`, the phrase "like other prose", and the word "fenced", and is no forbidden sentence. At least one per hook-description file, as the test's "at least one" check counts. It stands as its own sentence: joined to the temp-directory and allowlist skip clause it would contain "skip" and meet F1. Recommended text: "Files under `docs/tts/` are judged like other prose, with fenced blocks exempt."
3. **Forbidden sentence**, any one of:
   - **F1:** contains `docs/tts/` and "skip".
   - **F2:** contains `docs/tts/` and "exempt", and does not contain "fenced". An "exempt" that refers to fenced blocks, in a sentence that holds "fenced", does not count.
   - **F3:** contains "may use em dashes" or "may hold em dashes", with or without `docs/tts/`.
   - **F4 (the five hook-description files only):** contains `docs/tts/` and either "project root" or a session-directory phrase: "session's working directory" (straight or curly apostrophe), "session working directory", or "session directory", as `PROJECT_ROOT_RE` and `SESSION_DIR_RE` of that test define them.
   - **F5 (`skills/voice-script/SKILL.md` only):** contains "prose-hook exemption".
4. F4 does not apply to `skills/voice-script/SKILL.md`, whose save-path sentence names `docs/tts/` and the session's working directory and stays.
5. The phrase "not the git root" stays absent from the five hook-description files.

#### Scenario: Hook descriptions name no docs/tts skip

- **GIVEN** the six files
- **WHEN** a test splits each into sentences by rule 1 and applies F1 to F5
- **THEN** no sentence SHALL be forbidden
- **AND** each of the five hook-description files SHALL hold at least one required sentence

#### Scenario: Fenced exemption sentence passes

- **GIVEN** `README.md` holds "Files under `docs/tts/` are judged like other prose, with fenced blocks exempt." as its own sentence
- **WHEN** the test applies the rules
- **THEN** the sentence SHALL count as required and SHALL NOT meet F2, because it holds "fenced"

#### Scenario: Required wording joined to the skip clause

- **GIVEN** `README.md` holds "Both per-write hooks skip files under the system temp directory, and files under `docs/tts/` are judged like other prose, with fenced blocks exempt." and no other sentence with `docs/tts/`
- **WHEN** the test runs
- **THEN** the sentence SHALL meet F1, and the test SHALL fail and name `README.md`

#### Scenario: Stale two-root sentence

- **GIVEN** a `README.md` sentence that says both per-write hooks skip files under `docs/tts/` in the project root and in the session's working directory, and that those files may use em dashes as pause marks
- **WHEN** the test runs
- **THEN** the sentence SHALL meet F1, F3, and F4, and the test SHALL fail and name `README.md`

#### Scenario: Stale Pauses rule

- **GIVEN** `skills/voice-script/SKILL.md` holds "The script text may use em dashes, ellipses, and line breaks as pause marks"
- **WHEN** the test runs
- **THEN** the sentence SHALL meet F3, and the test SHALL fail and name `skills/voice-script/SKILL.md`

#### Scenario: Voice-script save sentence stays

- **GIVEN** `plugins/assist-plugin/skills/voice-script/SKILL.md` which keeps "Path: `docs/tts/voice-<slug>-<stamp>.md` under the session's working directory" and holds no prose-hook exemption sentence
- **WHEN** the test applies the rules
- **THEN** no sentence SHALL meet F1, F2, F3, or F5, and the save-path sentence SHALL pass, because F4 does not apply to this file

### Requirement: Agents do not wait on background work with shell polling loops

The plugin's skills and rules SHALL state that an agent does not wait on background work with a shell polling loop: an `until`, `while`, or `for` loop whose body is a `sleep`, or a command that starts with `sleep` and watches a file, log, or process for a result. The same text SHALL tell the agent to rely on the Claude Code background-completion notification followed by a single `Read` of the task output file, and to use the `Monitor` tool when it must react to output while other work continues. Enforcement SHALL be by documentation only, with no hook and no test added to detect or deny a polling loop.

**Requirement refs:** FR-214, UR-042 | **Status:** Built (1.14.3) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-214); `docs/records/research-cc-skills-token-opt-20261118.md` ("Background-wait pattern and the no-polling bash rule"); `skills/code/SKILL.md` ("No polling for background work"); `rules/assist-plugin-rule.md` ("Background work")

The rule names no single owning skill; it stands in `skills/code/SKILL.md` and `rules/assist-plugin-rule.md`.

#### Scenario: Rule present in the rules

- **GIVEN** the plugin source
- **WHEN** a reviewer searches `plugins/assist-plugin/rules/` and `plugins/assist-plugin/skills/` for the no-polling rule
- **THEN** at least one rule file and one skill reference SHALL state the prohibition, the completion-notification-plus-`Read` behavior, and the `Monitor` alternative

#### Scenario: Required behavior is named

- **GIVEN** the text that states the rule
- **WHEN** a reviewer reads the behavior it requires
- **THEN** it SHALL name the background-completion notification, a single `Read` of the task output file, and the `Monitor` tool, and SHALL NOT name `TaskOutput`

#### Scenario: No enforcement added

- **GIVEN** `plugins/assist-plugin/hooks/hooks.json` and the test files
- **WHEN** a reviewer reads them
- **THEN** no hook entry and no test file SHALL exist whose purpose is to detect or deny a polling loop

#### Scenario: Governance gate on the change

- **GIVEN** an edit to this rule in `rules/` or `skills/`
- **WHEN** the merge policy is checked
- **THEN** the change SHALL carry `✓ LLM Security Clear` (NFR-011)

### Requirement: SKILL.md size and invariant-placement bar

Each `SKILL.md` under `plugins/assist-plugin/skills/` SHALL stay under 500 lines, with its must-hold invariants inside its first 5,000 tokens (the post-compaction retention window).

**Requirement refs:** NFR-026, BR-003, UR-042 | **Status:** Built (1.14.4) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (NFR-026); `docs/records/research-cc-skills-token-opt-20261118.md` ("Skill structure for lower token cost, measured against this plugin")

The line count is `wc -l`; the 5,000-token figure is an estimate (characters divided by 4). The bar applies to the `do` skill, whose detail sits in one-level reference files (`spec-orchestration-dispatch.md`, `spec-orchestration.md`); this requirement holds the catalog-wide bar only.

#### Scenario: Skill over the line bar

- **GIVEN** a `SKILL.md` of 625 lines
- **WHEN** a reviewer applies NFR-026
- **THEN** the reviewer SHALL flag it, and the invariants SHALL move into the first 5,000 tokens or the detail SHALL move to a reference

#### Scenario: Skill within the bar

- **GIVEN** a `SKILL.md` of 300 lines whose must-hold invariants sit in its first 5,000 tokens
- **WHEN** a reviewer applies NFR-026
- **THEN** the skill SHALL pass

### Requirement: Reference files are one level deep

A reference file under `plugins/assist-plugin/skills/*/references/` SHALL NOT link to another reference file, except that a link feeding a table checked by `scripts/check-fsa-tables.js` or `scripts/sync-writing-standard.js` SHALL stay a link.

**Requirement refs:** FR-216, UR-042, BR-003 | **Status:** Built (1.14.4) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-216); `docs/records/research-cc-skills-token-opt-20261118.md`

A partial read of a reference file can miss a nested link's target, so a reference cites one level only: the needed lines are inlined or the link is flattened. The script-checked tables stay linked, because the drift checks of NFR-021 (`check-fsa-tables.js`) and NFR-018 (`sync-writing-standard.js`) read those links.

#### Scenario: Nested link removed

- **GIVEN** a reference file that links to a second reference file
- **WHEN** a reviewer applies FR-216
- **THEN** the link SHALL be flattened to one level or the needed lines SHALL be inlined

#### Scenario: Script-checked link kept

- **GIVEN** a link that a `check-fsa-tables.js` or `sync-writing-standard.js` table reads
- **WHEN** a reviewer applies FR-216
- **THEN** the link SHALL stay and the reviewer SHALL NOT flag it

### Requirement: Long reference files carry a contents list

Every reference file over 100 lines under `plugins/assist-plugin/skills/*/references/` SHALL carry a contents list of its headings.

**Requirement refs:** FR-217, UR-042, BR-003 | **Status:** Built (1.14.4) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-217); `docs/records/research-cc-skills-token-opt-20261118.md`

A `head` read of a long file otherwise misses its later sections; the contents list names every heading so a partial read still finds them.

#### Scenario: Long file with a list

- **GIVEN** a reference file of 140 lines with a contents list naming its headings
- **WHEN** a reviewer applies FR-217
- **THEN** the file SHALL pass

#### Scenario: Long file without a list

- **GIVEN** a reference file of 140 lines with no contents list
- **WHEN** a reviewer applies FR-217
- **THEN** the reviewer SHALL flag it

### Requirement: The highest-traffic skills ship eval suites

The `do`, `code`, and `debug` skills SHALL each carry an eval suite under `plugins/assist-plugin/`, in a path that ships with the plugin, runnable with `claude plugin eval`.

**Requirement refs:** FR-218, UR-042, BR-003 | **Status:** Built (1.14.4) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-218); `docs/records/research-cc-skills-token-opt-20261118.md`; `evals/`

The suites sit under `evals/`, one folder per named skill. The `do` behavior the suite exercises belongs to Area A; this requirement records only the suite's presence and that it runs. This FR-218 is from `docs/requirements/FR-NFR-assist-plugin.md` (eval suites); it is a different requirement from the harness-governance FR-218 (the review-gate revision-loop cap) that the Area A specs cite.

#### Scenario: Suite present

- **GIVEN** the plugin source
- **WHEN** a reviewer lists the eval suites under `plugins/assist-plugin/`
- **THEN** one suite SHALL exist for each of `do`, `code`, and `debug`

#### Scenario: Suite runs

- **GIVEN** an eval suite for one of the three skills
- **WHEN** `claude plugin eval` runs on it
- **THEN** the command SHALL start the suite without a path or format error

## Algorithmic steps

Adding or removing a skill, in this order (`CLAUDE.md`, "Keeping counts in sync"):

1. Create or delete `skills/<name>/SKILL.md`. A new file carries `name`, `description`, `allowed-tools`, and `effort` (the `code` skill sets none), plus `argument-hint` for a user-invocable skill or `user-invocable: false` for an internal one. A `metadata.json` beside it mirrors those frontmatter values (FR-193; `spec-skills-manifests-docs.md`, Requirement: Skill metadata mirrors the SKILL.md frontmatter).
2. Grant writes by path (`Edit(./<glob>)`) when the skill writes a known output, as the six skills under the scoped-grant requirement do.
3. When an agent applies the skill, add it to that agent's `skills:` frontmatter and leave `disable-model-invocation` unset.
4. Run `node plugins/assist-plugin/scripts/sync-writing-standard.js` to write the `## Report Writing Standard` block; never type it by hand.
5. Update the counts and lists in the eight files that `spec-skills-manifests-docs.md` names.
6. Run `sync-writing-standard.js --check`, and `check-fsa-tables.js --check` when a `## States` table changed.
7. Pass the LLM security gate; then release with equal versions in every file the release checklist names (FR-194).

```mermaid
flowchart LR
  User(["User types /name args"])
  subgraph UI["User-invocable skills (18)"]
    Do["do (Area A)"]
    Ask["ask"]
    Dbg["debug"]
    Git["commit, bump, branch"]
    PR["pr-review"]
    Docs["map-project, technical-writing"]
    RMD["review-md"]
    Chain["gather-requirements, spec-from-requirements, task-plan, create-test"]
    Prose["deslop, voice-script, clarify"]
    Health["health"]
  end
  subgraph INT["Internal skills (4), user-invocable: false"]
    Code["code"]
    QA3["pentest, integrated-test, run-test"]
  end
  User --> UI
  ChainAgents["requirements-gatherer, intake-reviewer, solutions-architect, task-planner, developer-tester"] -->|"skills: frontmatter"| Chain
  Dev["developer agent"] -->|"skills: frontmatter"| Code
  QA["qa agent"] -->|"skills: frontmatter"| QA3
  Ask -->|"states the call; FR-148 caller"| RMD
  Do -->|"Report Quality Gate; FR-148 caller"| RMD
```

The two edges into `review-md` are the callers that FR-148 names; each states the call in its own files (`skills/ask/SKILL.md`; the Report Quality Gate of `skills/do/references/review-protocol.md`).

**Note:** PNG rendering needs mermaid-cli (`mmdc`) and its headless browser. Where no PNG sits beside a `.mmd` file under `specs/`, rendering was skipped; the `.mmd` source matches the inline block. To render, install the browser yourself (`npx puppeteer browsers install chrome-headless-shell`; the agent does not run it), then run, for example:

```bash
mmdc -i specs/spec-skills-catalog.mmd -o specs/spec-skills-catalog.png
```

Or use [Mermaid Live Editor](https://mermaid.live) to render online.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| 22 skill directories | Artifact | `skills/<name>/SKILL.md` plus `references/` |
| Catalog lists | Documentation | Counts and lists in eight files equal to the agent and skill files in the repository (`spec-skills-manifests-docs.md`) |
| Files each skill writes | State change | Summarized below; each child spec gives paths and conditions |

"Listed exception" in the table below means one of the twelve unscoped grant sets that NFR-013 accepts (Requirement: Scoped write grants for the document and log skills). A listed exception runs without a prompt, and in a main-session run no hook limits its writes (FR-113).

| Skill | Writes | Write-related grants in `allowed-tools` |
|---|---|---|
| `ask` | Nothing | Read, Grep, Glob, WebSearch, WebFetch |
| `debug` | Source edits during `fix`; an `analyze` report saved to a file, in `docs/records/` | Read, Grep, Glob, Bash, LSP. No Write or Edit grant, so Write and Edit calls prompt; Bash is unscoped and runs without a prompt (listed exception) |
| `commit` | A git commit | Bash, unscoped (listed exception) |
| `bump` | Version files, `CHANGELOG.md`, commit, tag | Write, Edit, and Bash, all unscoped (listed exception) |
| `branch` | Worktree removals, branch deletions, Go build cache | `Bash(git:*)` (listed exception), `Bash(df:*)` and `Bash(realpath:*)` (read-only fixed programs, scoped), `Bash(go clean:*)` (program-and-subcommand prefix, scoped) |
| `pr-review` | Files in a run folder it removes at the end; the posted review with its inline comments | Write and Bash, unscoped (listed exception) |
| `map-project` | `PROJECT_MAP.md` after approval | Read, Glob, Bash. No Write or Edit grant, so Write and Edit calls prompt; Bash is unscoped and runs without a prompt (listed exception) |
| `technical-writing` | `README.md`; other docs prompt | `Edit(./README.md)` |
| `review-md` | `<report-name>.review.md` | Write, unscoped (listed exception) |
| `gather-requirements` | `BRD-*.md`, `URD-*.md`, `FR-NFR-*.md` in `docs/requirements/` under the session's git root (FR-182); the history file in `revision-history/` | Scoped (table above); the history file prompts in a direct run |
| `spec-from-requirements` | `specs/spec-*` files; `specs/design-<capability>.md`; the history file in `specs/revision-history/` | Scoped (table above); the design reference and the history file prompt in a direct run |
| `task-plan` | `task-plan-*.md` in `docs/task-plans/` under the session's git root (FR-184) | Scoped (table above) |
| `create-test` | Test files | Write, unscoped (listed exception); the test-path bar applies only when `developer-tester` runs it (Area B FR-108) |
| `health` | Truncates `hook-health.jsonl` only with `--clear`, through the script | Four fixed Bash forms and Read |
| `deslop` | The named prose file in `edit` mode | No Edit grant, so each change prompts |
| `voice-script` | `docs/tts/voice-*.md` | Scoped (table above) |
| `clarify` | `.agent/clarify/clarify-*.md` | Scoped (table above) |
| `code` | Source files the developer edits | Fixed documentation-CLI Bash forms; Write and Edit, unscoped (listed exception) |
| `pentest` | Nothing; reports in the reply | Exact audit commands plus `Bash(govulncheck *)`, a read-only fixed program, so all scoped |
| `integrated-test` | Test files; in a `/do` run with a plan file, the run's report and log, through the report script | Write and Edit, unscoped (listed exception); no grant for the report script, so the session's permission rules decide each run of it (`decisions/20270101-31-the-report-script-gets-no-permission-grant.md`) |
| `run-test` | Test report, `coverage/`; in a `/do` run with a plan file, the run's report and log, through the report script | Write, unscoped (listed exception); no grant for the report script, as in the `integrated-test` row |
| `do` | Plan files; decision records (`decisions/<id>.md` and `decisions/index.md`, or `DECISIONS.md` where it exists and `decisions/index.md` does not); other record and run files in Area A | Edit, Write, and Bash, unscoped (listed exception); behavior in Area A |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Skill count or list drift | The counts checklist and a directory comparison test catch it | The test names the stale file or directory; the release waits |
| Writing-standard block drift | `sync-writing-standard.js --check` exits 1 | The maintainer runs the script without `--check` |
| Preload entry missing | Comparison of agent frontmatter with the preload table | The test names the agent and skill |
| Write outside a scoped grant | Claude Code's permission prompt | The user allows or denies the write; nothing is written silently |
| Block-tier tell in skill prose | `prose-gate` denies the write (FR-103) | The skill rewrites and writes again |
| Skill change without the LLM signature | Merge policy (FR-061) | The merge stays blocked |
| Secret or internal host in a skill file | LLM gate review | The change is returned with the line |

## Events emitted (if applicable)

Not applicable: skills emit no events. Files and commands each skill produces are listed under Output and in the child specs.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| Claude Code skill loader | Runtime | yes | Reads frontmatter, applies `allowed-tools` as permission rules, hides `user-invocable: false` skills |
| `scripts/sync-writing-standard.js` | Build-time | yes | Area B FR-123, FR-124 |
| `prose-gate`, `prose-advisor`, `writing-context` hooks | Runtime | no (fail open) | Area B FR-103 to FR-107 |
| `/do` Report Quality Gate and gate selection | Runtime | no | Area A FR-054; applies when skills run under `/do` |
| LLM security gate | Process | yes | Area A FR-061; `/do` runs it as the named OWASP for LLM Gate under FR-199 (Area A); `rules/llm-security-checklist.md` |

## Sub-feature breakdown (if applicable)

Each child spec's Requirement refs field lists its requirements.

| Sub-feature | Spec file | Description |
|---|---|---|
| Question and diagnosis skills | spec-skills-ask-debug.md | `/ask` and `/debug` |
| Git workflow skills | spec-skills-git.md | `/commit`, `/bump`, `/branch` |
| Pull request review | spec-skills-pr-review.md | `/pr-review` |
| Mapping, documentation, and report review | spec-skills-docs-review.md | `/map-project`, `/technical-writing`, `/review-md` |
| Requirements and specs | spec-skills-requirements-specs.md | `/gather-requirements`, `/spec-from-requirements` |
| Task plans and black-box tests | spec-skills-plan-test.md | `/task-plan`, `/create-test` |
| Prose cleanup, voice scripts, clarification | spec-skills-deslop-voice-clarify.md | `/deslop`, `/voice-script`, `/clarify` |
| Hook health | spec-skills-health.md | `/health`: hook status, audit-chain check, and control-evidence export |
| Internal skills | spec-skills-internal.md | `code`, `pentest`, `integrated-test`, `run-test`, traceability markers |
| Manifests and repository documents | spec-skills-manifests-docs.md | Marketplace identity, versions, counts, install docs, self-hosted documents, changelog pointer |
| Untrusted-input rule | spec-skills-untrusted-input.md | `requirements-gatherer`, `gather-requirements`, `spec-from-requirements` |

## Submodule scope (if applicable)

Not applicable: the repository has no submodules; every skill lives under `plugins/assist-plugin/skills/`.

## Known limitations

The row restates KL-54 of `docs/requirements/FR-NFR-run-context.md`; the report script's other rows are in `spec-test-report.md`.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-54 | prompt-unanswered | plugins/assist-plugin/skills | No skill or agent holds an `allowed-tools` grant for the report script, so a script run follows the session permission rules. A run with no one to answer a permission prompt, whose rules do not already allow the command, gets no script run, and so no report, log, or coverage record from it. | `decisions/20270101-31-the-report-script-gets-no-permission-grant.md` |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-130 | Requirement: Skill catalog of 22 skills; Requirement: Agents preload the skills they apply | File count of `skills/*/SKILL.md`; frontmatter read of the four internal skills; comparison with the `CLAUDE.md` skill tables |
| UR-042 | Requirement: Agents preload the skills they apply | Agent frontmatter read against the preload table |
| UR-045 | Requirement: Skill catalog of 22 skills | Catalog table comparison test |
| NFR-018 | Requirement: Writing-standard block equals the compact file | `sync-writing-standard.js --check` exit code |
| NFR-019, UR-058 | Requirement: Prose that skills write meets the block tier | `prose-gate` on skill-written files; a whole-file count of U+2014, U+2015, and the four curly quotes in saved voice scripts: 0; `prose-gate` deny of a header em dash in a voice script |
| NFR-013 | Requirement: Scoped write grants for the document and log skills | Frontmatter read of all 22 skills against the scoped-grant definition and the twelve listed exceptions; out-of-grant write prompts in a manual run |
| FR-183, FR-185, UR-019 | Requirement: Scoped write grants for the document and log skills (write grant table) | Frontmatter read of `gather-requirements` and `task-plan`; scenarios in `spec-skills-requirements-specs.md` and `spec-skills-plan-test.md` |
| NFR-011, FR-061, FR-193, FR-199 | Requirement: LLM security gate on skill changes | Merge record shows `✓ LLM Security Clear`; a change to a nested reference file, a `metadata.json`, a `.claude/skills/` file, or an `AGENTS.md` at any depth also carries it, and a change to `src/skills/parser.ts` does not need it |
| NFR-015 | Requirement: No secrets or internal hosts in skill files | Pattern scan of `skills/` for `.company.com`, `.internal` (other than `host.docker.internal`), and non-placeholder `-u` and `--user` values in the `x:y` form and `://x:y@` userinfo: 0 hits; `-u zap` in `skills/pentest/references/zap.md` is not a hit |
| NFR-004 | Requirement: Token budget for a new skill | Character count of the new skill's `description` plus `argument-hint`, divided by 4 and reported as an estimate |
| FR-104, FR-211, FR-213 | Requirement: Documents describe voice scripts as gated prose | `tests/docs/self-hosted-layout.test.js` |
| FR-214, UR-042 | Requirement: Agents do not wait on background work with shell polling loops | Search of `rules/` and `skills/` for the prohibition, the completion-notification-plus-`Read` behavior, and the `Monitor` alternative; a read of `hooks/hooks.json` and the tests for no added enforcement |
| NFR-026 | Requirement: SKILL.md size and invariant-placement bar | `wc -l` of each `skills/*/SKILL.md` under 500; must-hold invariants within the first 5,000 tokens (estimate) |
| FR-216 | Requirement: Reference files are one level deep | No reference-to-reference link under `skills/*/references/`, except a `check-fsa-tables.js` or `sync-writing-standard.js` table link |
| FR-217 | Requirement: Long reference files carry a contents list | Every `skills/*/references/` file over 100 lines carries a headings contents list |
| FR-218 | Requirement: The highest-traffic skills ship eval suites | An eval suite for `do`, `code`, and `debug` under `plugins/assist-plugin/`, started by `claude plugin eval` |
| BR-003, BR-005, BR-006, BR-008, BR-010, BR-016 | Requirements above, by their refs | As listed per requirement |
