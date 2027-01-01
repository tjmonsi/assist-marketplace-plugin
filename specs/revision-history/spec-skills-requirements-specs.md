# Revision history: spec-skills-requirements-specs

| Version | Date | Author | Change |
|---|---|---|---|
| 1.7 delta (Review) | 2026-12-30 | Toni-Jan Keith Monserrat | Added the authoring rules for the generated JSON projection, stating a cross-cutting rule once, and the one-status and Markdown/JSON mirroring checklist items (FR-382, FR-387, FR-388). Prior changes are recorded in the in-spec Change Log sections. |
| 1.9 | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16, 2026-12-13, 2026-12-16 (with section 5 of design-scoped-review.md), and 2026-12-30 into the body. Replaced Requirement: Delta change log without rewrite with Delta rewrites in place, scenario JSON path with JSON path not granted, and scenario Delta in a design reference with Table in a design reference only; removed Three files (4803a0d) and Change Log stays |

## Removed text

### Delta change log without rewrite (removed 2027-01-01)

````markdown
### Requirement: Delta change log without rewrite

The `/spec-from-requirements delta` subcommand SHALL record an incremental change in a `## Change Log` entry with ADDED, MODIFIED, and REMOVED subsections without rewriting the file.

**Requirement refs:** FR-154, UR-036 | **Status:** Built (1.11.1), including the two Status scenarios that FR-154 now carries (Change Log 2026-10-16) | **Source:** `skills/spec-from-requirements/SKILL.md:26-34`; `skills/spec-from-requirements/references/delta-format.md:1-91`; `docs/SPECIFICATION.md:338`

The entry heading is `## Change Log: YYYY-MM-DD`, one per change event, appended at the end of the file, with a `**Source:**` line citing the requirement IDs and document version. Requirements in a delta sit one heading level deeper (`#### Requirement:`, `##### Scenario:`). MODIFIED shows `Was:`, `Now:`, and a reason; REMOVED shows the reason, the retiring requirement ref, and the migration. The Requirement refs field gains new IDs and keeps removed ones with `(removed YYYY-MM-DD)`. Status returns to `Review` unless the user approves the change in the same turn. Editorial changes and Status-only changes are direct edits with no delta.

#### Scenario: Added requirement

- **GIVEN** an existing spec and a new requirement
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL append an ADDED entry and leave every pre-existing line below the Metadata table byte-identical
- **AND** in the Metadata table only the Status and Requirement refs rows MAY change (`delta-format.md:75-76`)

#### Scenario: Default mode

- **GIVEN** no first argument and an existing spec for the feature
- **WHEN** the user runs the skill
- **THEN** the skill SHALL choose `delta`

#### Scenario: Removed requirement

- **GIVEN** an existing spec and a requirement that is dropped
- **WHEN** the user runs `delta`
- **THEN** the skill SHALL append a REMOVED entry with reason, requirement ref, and migration and SHALL NOT rewrite the file

#### Scenario: Change with no requirement source

- **GIVEN** a design change that no BR, UR, FR, or NFR ID backs
- **WHEN** the user asks for a delta
- **THEN** the skill SHALL NOT write the delta and SHALL ask for the change to be approved as a requirement first
````

### Requirements documents from gathered input :: Three files (4803a0d) (removed 2027-01-01)

````markdown
#### Scenario: Three files (4803a0d)

- **GIVEN** a confirmed requirements summary for project `checkout`
- **WHEN** the user runs `/gather-requirements document`
- **THEN** the working directory SHALL hold `BRD-checkout.md`, `URD-checkout.md`, and `FR-NFR-checkout.md`, until FR-182 is built
````

### Requirements write grant :: JSON path (removed 2027-01-01)

````markdown
#### Scenario: JSON path

- **GIVEN** the skill writes `docs/requirements/requirements-shop.json`
- **WHEN** Claude Code evaluates the write
- **THEN** the write SHALL run without a permission prompt
````

### Revision history lives in a separate history file :: Change Log stays (removed 2027-01-01)

````markdown
#### Scenario: Change Log stays

- **GIVEN** a spec with a `## Change Log` that holds ADDED, MODIFIED, and REMOVED entries
- **WHEN** the move is applied
- **THEN** the spec SHALL still hold the `## Change Log` unchanged
````

### Known limitations section where FR-343 requires one :: Delta in a design reference (removed 2027-01-01)

````markdown
#### Scenario: Delta in a design reference [FR-343]

- **GIVEN** a feature on a `hooks/` trigger path whose spec's Change Log entry points to a design reference and holds no "Known limitations" table
- **WHEN** the spec is reviewed by `spec-from-requirements review` or at the Planning Document Review Gate
- **THEN** the review SHALL report the missing section, whatever the design reference holds
````
