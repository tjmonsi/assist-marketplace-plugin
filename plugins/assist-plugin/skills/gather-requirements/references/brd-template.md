# BRD Template

Use this template when producing the BRD output file via `/gather-requirements document`.

Leave `[Author]` for the user to complete. Never hardcode a name.

The document holds no Revision history table.
Keep the table (Version, Date, Author, Changes) in `docs/requirements/revision-history/<document>.md`, one file per document, holding only that table.
Read that file only when the prompt names it.
An existing document that carries the table moves it there when the document is next touched; an untouched document is not rewritten.
Write new and touched text one sentence or one table row per line, and leave untouched lines as they are.

---

## [Project Name]: Business Requirements Document

**Version:** [1.0]
**Date:** [YYYY-MM-DD]
**Author:** [Author]
**Status:** DRAFT | REVIEW | APPROVED

---

### 1. Introduction

**Purpose:** [Why this document exists: what business problem or opportunity it addresses]

**Project overview:** [Brief description of the initiative]

### 2. Stakeholders

| Role | Name/Group | Interest | Influence |
|------|-----------|----------|-----------|
| [Business owner] | [name] | [what they care about] | High/Medium/Low |
| [End user] | [group] | [what they need] | High/Medium/Low |

### 3. Business requirements

Each requirement uses the sentence template:
> To [achieve organizational goal], the business must [deliver/accomplish] [strategic outcome].

| ID | Requirement | Priority | Success criteria |
|----|-------------|----------|-----------------|
| BR-001 | To [goal], the business must [outcome]. | Must/Should/May | [How to verify] |

### 4. Scope

#### In scope

- [Included capability]: [brief rationale]

#### Out of scope

| Excluded item | Reason | Deferred to |
|---------------|--------|-------------|
| [Item] | [Why excluded] | [Phase/version/never] |

### 5. Constraints

- [Business constraint: budget, timeline, organizational]
- [Regulatory constraint: compliance, legal]
- [Technical constraint: if imposed by business policy]

### 6. Assumptions

- [Assumption 1: what we are taking as given]
- [Assumption 2]

### 7. Success criteria

| ID | Criterion | Measurement | Target |
|----|-----------|-------------|--------|
| SC-001 | [What success looks like] | [How measured] | [Threshold] |

### 8. Glossary

| Term | Definition |
|------|-----------|
| [Term] | [Definition] |
