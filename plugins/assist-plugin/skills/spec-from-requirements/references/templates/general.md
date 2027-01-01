# General Template

Use when the requirement does not fit architecture, API endpoint, frontend action, functionality, or UI/UX design. This covers configuration, infrastructure-as-code, tooling, integrations, policies, and cross-cutting concerns.

Unique to this template: the **Dependencies** table, and a **Feature type** field that names the specific category instead of a fixed value.

A spec holds no Revision history table (it lives in `revision-history/<document file name>` beside the spec).
When the capability has a substantial algorithm, write `specs/design-[capability].md` and link it from **Algorithmic steps**; otherwise write no design reference and no link.
Write new and touched text one sentence or one table row per line.

**Contents**

Contents of this reference file, not part of the template.

- [Template](#template)

## Template

````markdown
# spec-[feature-name]

## Metadata

| Field | Value |
|---|---|
| **Feature** | [Human-readable feature name] |
| **Parent feature** | [spec-[parent].md, or "None" if top-level] |
| **Sub-features** | [Comma-separated spec-[child].md files, or "None"] |
| **Requirement refs** | [BR-NNN, UR-NNN, FR-NNN, NFR-NNN: the IDs this spec satisfies] |
| **Feature type** | [Configuration / Infrastructure / Integration / Policy / Tooling / Other: specify] |
| **Status** | Draft |

Status values: Draft, Review, Approved, Implemented.

## Description

[2-4 sentences: what this feature does, why it exists, and what triggers it or what it supports.]

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| [User action, system event, configuration change, deployment, manual process] | [Source system or actor] | [When or under what condition] |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| [Data element name] | [Where it comes from] | [Data type] | [Constraints, validation rules, defaults] |

## Behavior

Express each verifiable behavior as a Requirement with Scenarios. Keep the numbered step list below for setup or ordering detail that is not itself testable.

### Requirement: [Behavior name, e.g. Secret rotation on schedule]

The [system/pipeline/policy] SHALL [action] [object] [under condition].

#### Scenario: [Expected case]

- **GIVEN** [starting state or configuration]
- **WHEN** [the trigger fires]
- **THEN** the [system] SHALL [observable outcome]
- **AND** [additional observable outcome]

#### Scenario: [Failure or exception case]

- **GIVEN** [the state that prevents success]
- **WHEN** [the trigger fires]
- **THEN** the [system] SHALL [fail safely, alert, or fall back]
- **AND** the [system] SHALL leave [state] unchanged

## Algorithmic steps

[Design reference, only when one exists: [design-[capability].md](design-[capability].md). Keep this section to ordering and behavior; the algorithm lives in the design reference. Delete this line when none exists.]

Numbered processing or setup logic, when ordering matters.

1. [Step description]
2. [Step description]
3. [Step description]

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| [What is produced or changed] | [Artifact, state change, configuration, report] | [Details] |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| [What can go wrong] | [How the system responds] | [What the user, caller, or operator sees] |

## Events emitted (if applicable)

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| [event.name] | [Key fields] | [Consumers] | [Condition] |

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| [Service, library, config, or other feature] | [Runtime / Build-time / External] | [yes/no] | [Version, fallback, or alternative] |

## Sub-feature breakdown (if applicable)

| Sub-feature | Spec file | Description |
|---|---|---|
| [Name] | [spec-[sub-feature].md] | [One-line summary] |

## Submodule scope (if applicable)

| Submodule | Capabilities | Spec location |
|---|---|---|
| [Submodule name] | [High-level capabilities] | [submodule/specs/] |

## Known limitations

Write this section when the feature is on an OWASP for LLM gate trigger path (as the repository `CLAUDE.md` defines them) or the plan or the requirements name any guard, filter, or hook; otherwise it is optional.
List the accepted bypass routes before building.
Class is the CWE id when the route has one (`CWE-79`), else the checklist id (`DD-03`), else 1 to 6 lowercase hyphen-joined words, at most 60 characters; an entry with no Class suppresses nothing.
Anchor is a path relative to the project root with forward slashes, of ASCII letters (A-Z, a-z), digits, and `_ $ . @ + = , ~ - / [ ] ( ) { } # % ! &` only (when the file path holds another character, use the nearest parent directory whose path fits; write the project root as `.`), then an optional identifier of one token of ASCII letters (A-Z, a-z), digits, and `_ $ . : -` (in a document, the heading id, else its section number); it may be empty.
An ID repeats the requirements entry it restates, or is an ID no requirements entry of the feature uses.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| [KL-N or SKL-N] | [Class] | [path, path identifier, or empty] | [The accepted bypass route] | [Reason it is accepted] |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| [BR-NNN] | [Requirement: [behavior name]] | [Test, review, or acceptance criteria reference] |
| [NFR-NNN] | [Dependencies / Error handling] | [Audit or operational check reference] |
````
