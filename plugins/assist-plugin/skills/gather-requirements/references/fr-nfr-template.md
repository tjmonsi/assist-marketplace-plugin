# FR+NFR Template

Use this template when producing the combined functional and non-functional requirements output file via `/gather-requirements document`.

Leave `[Author]` for the user to complete. Never hardcode a name.

The document holds no Revision history table.
Keep the table (Version, Date, Author, Change) and the removed text in `revision-history/<document file name>` beside the document, one file per document, holding only the table and a `## Removed text` section.
Open that file only to write it, to number a new item, or when the prompt names it.
A change rewrites the affected text where it stands: the document holds no Change Log and no note that something was superseded or used to differ.
A direct run that would edit a document holding a `## Change Log` heading writes nothing, stops, and points to `/do`.
A new ID is one above the highest, removed ones included, in every document and history file of `docs/requirements/` and, in an older project, in the root-level `BRD-*.md`, `URD-*.md`, and `FR-NFR-*.md` documents and the history files in `revision-history/` at the root.
An existing document that carries the table moves it there when the document is next touched; an untouched document is not rewritten.
Write new and touched text one sentence or one table row per line, and leave untouched lines as they are.

**Contents**

Contents of this reference file, not part of the template.

- [\[Project Name\]: Functional and Non-Functional Requirements](#project-name-functional-and-non-functional-requirements)
  - [1. Introduction](#1-introduction)
  - [2. Functional requirements](#2-functional-requirements)
  - [3. Non-functional requirements](#3-non-functional-requirements)
  - [4. Scope](#4-scope)
  - [5. Constraints](#5-constraints)
  - [6. Traceability matrix](#6-traceability-matrix)
  - [7. Glossary](#7-glossary)

---

## [Project Name]: Functional and Non-Functional Requirements

**Version:** [1.0]
**Date:** [YYYY-MM-DD]
**Author:** [Author]
**Status:** DRAFT | REVIEW | APPROVED

---

### 1. Introduction

**Purpose:** [What this document specifies: system behaviors and quality attributes]

**Relationship to URD:** This document derives from [URD-<project-slug>.md]. Every functional requirement traces to at least one user requirement.

**Relationship to BRD:** Non-functional requirements may trace directly to business requirements when they originate from regulatory, compliance, or organizational policy.

**Binding language:** `SHALL`/`MUST` = mandatory, `SHOULD` = recommended, `MAY` = optional (RFC 2119). The keyword appears in uppercase inside every FR and NFR statement.

### 2. Functional requirements

Each requirement uses the IEEE 29148 canonical form:

> The [system] SHALL [action verb] [object] [qualifying conditions].

Or the conditional form:

> When [condition], the [system/component] SHALL [action] [object] [performance measure].

| ID | Requirement | Traces to | Priority | Acceptance criteria |
|----|-------------|-----------|----------|---------------------|
| FR-001 | The [system] SHALL [action] [object] [conditions]. | UR-NNN | Must/Should/May | See scenarios under 2.1 |

Acceptance criteria are not prose. Each FR gets one or more `#### Scenario:` blocks below, in GIVEN/WHEN/THEN form. The table's last column points at them.

#### 2.1 FR-001: [Short title]

**Statement:** The [system] SHALL [action] [object] [conditions].
**Traces to:** UR-NNN
**Priority:** Must | Should | May

##### Scenario: [Happy path name]

- **GIVEN** [initial state and preconditions]
- **WHEN** [the triggering action occurs]
- **THEN** the [system] SHALL [observable outcome]
- **AND** [additional observable outcome, if any]

##### Scenario: [Error or edge case name]

- **GIVEN** [initial state that makes the operation invalid]
- **WHEN** [the triggering action occurs]
- **THEN** the [system] SHALL [rejection or recovery behavior]
- **AND** [what the caller or user sees]

Repeat section 2.1 per functional requirement (2.2 for FR-002, and so on). Each FR needs at least one happy path and one failure path. If no scenario can be written, the requirement is not yet testable; return it to elicitation instead of guessing the outcome.

### 3. Non-functional requirements

Each requirement uses the form:

> The [system/component] SHALL [quality attribute] [measurable threshold] [under conditions].

Every NFR carries a number. Verify the threshold is measurable before writing it down.

#### 3.1 Performance

| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-001 | The system SHALL [performance target]. | FR-NNN / BR-NNN | [Measurable target] |

#### 3.2 Security

| ID | Requirement | Traces to | Standard/Compliance |
|----|-------------|-----------|---------------------|
| NFR-NNN | The system SHALL [security requirement]. | BR-NNN | [Standard] |

#### 3.3 Reliability and availability

| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-NNN | The system SHALL [reliability target]. | FR-NNN | [Measurable target] |

#### 3.4 Usability

| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-NNN | The system SHOULD [usability target]. | UR-NNN | [Task completion metric] |

#### 3.5 Scalability

| ID | Requirement | Traces to | Metric |
|----|-------------|-----------|--------|
| NFR-NNN | The system SHALL [scalability target]. | BR-NNN | [Capacity target] |

#### 3.6 Compliance

| ID | Requirement | Traces to | Regulation/Standard |
|----|-------------|-----------|---------------------|
| NFR-NNN | The system MUST [compliance requirement]. | BR-NNN | [Regulation] |

Add or remove NFR categories as appropriate. Not all categories apply to every project.

An NFR that constrains observable behavior (a timeout, a rate limit, a retention window) also gets a scenario, written in the same GIVEN/WHEN/THEN form as section 2.1.

### 4. Scope

#### In scope (system behaviors)

- [System capability included in this release]

#### Out of scope (system exclusions)

| Excluded item | Reason | Deferred to |
|---------------|--------|-------------|
| [System behavior excluded] | [Why] | [Phase/version/never] |

#### Known limitations

Write this section when the feature is on an OWASP for LLM gate trigger path (as the repository `CLAUDE.md` defines them) or the plan or the requirements name any guard, filter, or hook; otherwise it is optional.
List the accepted bypass routes before building.
Class is the CWE id when the route has one (`CWE-79`), else the checklist id (`DD-03`), else 1 to 6 lowercase hyphen-joined words, at most 60 characters; an entry with no Class suppresses nothing.
Anchor is a path relative to the project root with forward slashes, of ASCII letters (A-Z, a-z), digits, and `_ $ . @ + = , ~ - / [ ] ( ) { } # % ! &` only (when the file path holds another character, use the nearest parent directory whose path fits; write the project root as `.`), then an optional identifier of one token of ASCII letters (A-Z, a-z), digits, and `_ $ . : -` (in a document, the heading id, else its section number); it may be empty.

| ID | Class | Anchor | Known limitation | Why accepted |
|----|-------|--------|------------------|--------------|
| KL-NNN | [Class] | [path, path identifier, or empty] | [The accepted bypass route] | [Reason it is accepted] |

### 5. Constraints

- [Technical constraint: platform, language, integration]
- [Interface constraint: external systems, APIs]

### 6. Traceability matrix

| BR | UR | FR | NFR | Status |
|----|----|----|-----|--------|
| BR-001 | UR-001 | FR-001, FR-002 | NFR-001 | Draft |
| BR-002 | UR-003 | FR-005 | NFR-003 | Draft |

Orphans (a requirement with no parent) and dead ends (a BR with no derived UR) are listed below the matrix with the reason they exist.

### 7. Glossary

| Term | Definition |
|------|-----------|
| [Term] | [Definition] |
