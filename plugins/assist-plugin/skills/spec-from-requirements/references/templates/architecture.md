# Architecture Template

Use when the requirement defines system structure, component boundaries, service topology, data flows, or infrastructure layout.

Unique to this template: the **Design decisions** section (Decision / Options considered / Chosen / Rationale) and the **Topology** diagram. Consult [../cloud-patterns.md](../cloud-patterns.md) when the architecture involves GCP or AWS services.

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
| **Feature type** | Architecture |
| **Status** | Draft |

Status values: Draft, Review, Approved, Implemented.

## Description

[2-4 sentences: what architectural concern this addresses, why this structure was chosen, and which quality attributes it supports.]

## Components

| Component | Responsibility | Owns data | Technology |
|---|---|---|---|
| [Component name] | [What it does: single responsibility] | [Which data entities it owns] | [Language, framework, runtime] |

## Component boundaries

| Boundary | What crosses it | Protocol | Auth |
|---|---|---|---|
| [Component A → Component B] | [Data or commands that flow across] | [REST, gRPC, event bus, direct call] | [How the caller authenticates] |

## Data flow

Required: Start-to-end data-flow flowchart (Mermaid; PNG if mmdc available). See [../diagram-generation.md](../diagram-generation.md).

Each flow is a Requirement with Scenarios. Cover the primary path, the retry path, and the failure path.

### Requirement: [Flow name, e.g. Message routing from producer to consumer]

The system SHALL [route/transform/persist] [data] from [source] to [destination] with [delivery or consistency guarantee].

#### Scenario: Successful path

- **GIVEN** [initial state: components healthy, consumer registered, data valid]
- **WHEN** [the producer emits the data / the trigger fires]
- **THEN** the system SHALL [deliver or process it, naming the observable result]
- **AND** the system SHALL [record, acknowledge, or emit the downstream signal]

#### Scenario: Retry after transient failure

- **GIVEN** [the destination is temporarily unavailable]
- **WHEN** [the system attempts the operation]
- **THEN** the system SHALL retry [N] times with [backoff strategy]
- **AND** the system SHALL [preserve the message / hold the transaction] until the retries are exhausted

#### Scenario: Permanent failure

- **GIVEN** [the retries are exhausted or the data is invalid]
- **WHEN** [the final attempt fails]
- **THEN** the system SHALL [dead-letter, reject, compensate]
- **AND** the system SHALL [alert, log with correlation ID, surface the failure to the operator]

Repeat per distinct flow.

## Topology

Required: Mermaid diagram showing component connections and data flow direction. See [../diagram-generation.md](../diagram-generation.md) for conventions. If mmdc (mermaid-cli) is available, render to PNG; otherwise embed the Mermaid source.

```mermaid
flowchart LR
  A["Component A<br/>Producer"] -->|REST| GW["API Gateway"]
  GW -->|gRPC| B["Component B<br/>Processor"]
  GW -->|event| EB["Event Bus"]
  EB --> C["Component C<br/>Consumer"]
  B --> DB[(Database)]
```

Alternative (if using ASCII or text description):
```
[Component A] --REST--> [API Gateway] --gRPC--> [Component B]
                                      --event--> [Event Bus] --> [Component C]
```

## Cloud boundaries

Use when components span more than one cloud or more than one region. Name which components live where and why.

| Component | Cloud / Region | Reason |
|---|---|---|
| [Component name] | [GCP us-central1 / AWS eu-west-1] | [Trigger, consumer, data residency, or cost driver that pins it here] |

## Failure modes

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| [What fails: component, network, dependency] | [What breaks downstream] | [Health check, timeout, alert] | [Retry, fallback, circuit breaker, graceful degradation] |

## Non-functional requirements addressed

| NFR | Target | How this architecture achieves it |
|---|---|---|
| [NFR-NNN: scalability / availability / latency / security] | [Measurable target, e.g. 99.9% uptime, under 200ms p95] | [Which architectural decision supports this] |

## Design decisions

| Decision | Options considered | Chosen | Rationale |
|---|---|---|---|
| [Decision topic] | [Option A, Option B, Option C] | [Which one] | [Trade-offs, constraints, requirements that decided it] |

## Sub-feature breakdown

Use when the architecture decomposes into feature-level specs.

| Sub-feature | Spec file | Description |
|---|---|---|
| [Name] | [spec-[sub-feature].md] | [One-line summary] |

## Submodule scope

Use when the architecture spans submodules. Each submodule gets a high-level capability description here; detailed specs live in the submodule's own `specs/` folder.

| Submodule | Capabilities | Spec location |
|---|---|---|
| [Submodule name] | [High-level capabilities] | [submodule/specs/] |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| [What can go wrong at the architectural level] | [How the system responds] | [What the end user or upstream caller sees] |

## Events

| Event name | Producer | Consumer(s) | Payload summary | Guarantee |
|---|---|---|---|---|
| [event.name] | [Which component emits it] | [Which components consume it] | [Key fields] | [At-least-once, exactly-once, best-effort] |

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
| [FR-NNN] | [Requirement: [flow name]] | [Integration test, design review, or acceptance criteria reference] |
| [NFR-NNN] | [Non-functional requirements addressed] | [Load test, chaos test, or audit reference] |
````
