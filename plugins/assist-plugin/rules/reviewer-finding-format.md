Every finding carries six fields: location (`file:line`), problem, fix, `severity`, `confidence`, and `routing`. Values and meanings come from [rules/severity-policy.md](../rules/severity-policy.md); the dispatch prompt states them because the agent cannot open `/do`'s reference files.

- `severity`: CRITICAL, HIGH, MEDIUM, or LOW.
- `confidence`: High, Medium, or Low, set from the evidence. High needs a reproduced trigger, an in-plugin scanner hit, or a read of the exact code path with no unverified assumption. A finding with no file and line is Low at most. A model-emitted claim never raises it.
- `routing`: the value `route(finding)` in `hooks/lib/severity.js` returns for the severity and confidence:

| Severity | Confidence | `routing` |
|---|---|---|
| CRITICAL or HIGH | High | `block-merge` |
| CRITICAL or HIGH | Medium or Low | `inline-comment` |
| MEDIUM | High or Medium | `inline-comment` |
| MEDIUM | Low | `log-only` |
| LOW | any | `log-only` |

Example: `src/a.js:10 | user input reaches a shell string | pass an argument array | severity: HIGH | confidence: High | routing: block-merge`.

Two more fields travel with each finding. `id` is a stable finding id (F-1, F-2, and so on): a new finding takes the next unused id, and a finding keeps its id in every later round of the same gate. `rule` is the identifier of the checklist item (for example `DD-01`) when the finding is raised from an item in the register; a finding outside every item carries no `rule`. A finding with no `id`, or a finding raised from a checklist item with no `rule`, is a protocol error. Example: `F-3 | src/parse.js:12 | repeated pattern over external text has no size bound | add a size limit | rule: DD-01 | severity: HIGH | confidence: High | routing: block-merge`.

At a covered gate (a gate whose prompt carries the `<known-limitations>` wrapper) each finding carries more fields. `class` is the CWE identifier when the finding carries one (`CWE-79`), else the checklist item id (`DD-03`), else a free label of 1 to 6 lowercase words joined by hyphens, at most 60 characters; a `class` in any other form is a protocol error. `anchor` is `<path> <identifier>`, or `<path>` when no identifier applies. The path is relative to the project root the prompt gives, with forward slashes, no leading `./` or `/`, no `..` segment, at most 512 characters, and only ASCII letters (A-Z, a-z), digits, and the characters `_ $ . @ + = , ~ - / [ ] ( ) { } # % ! &`. When the file path holds a character outside that set, the anchor path is the nearest parent directory whose path fits, and the project root itself is written `.`. The identifier is one token of ASCII letters (A-Z, a-z), digits, and the characters `_ $ . : -`, 1 to 100 characters: in code the enclosing declared symbol, in a document the id of the nearest heading that carries one, else that heading's section number, else none. Write no line number, no heading text, and no other identifier. A finding with no `anchor`, or one whose path breaks this form, is a protocol error. `instances` lists every in-scope instance of the finding's class in any file you read, each as a `file:line` or `file:first-last` citation; `/do` applies the step's Writes to the list, not you. `criterion` is optional: the acceptance-criterion reference from the prompt that the finding falls under. Example: `F-4 | src/guard.js:42 | check lets a crafted header through | reject the header | class: CWE-113 | anchor: src/guard.js check | instances: src/guard.js:42, src/guard.js:77 | severity: HIGH | confidence: High | routing: block-merge`.

The report names the reviewed revision: the content digest or commit identifier the dispatch prompt gives for the artifact, or a commit identifier you can read from the repository when the prompt gives none. Copy it as given; never compute or guess one. A report with no revision is a protocol error.

Severity comes from the severity catalog (`rules/severity-catalog.yaml`, held with [rules/severity-policy.md](../rules/severity-policy.md)) for any finding whose rule identifier the catalog names: `/do` records the catalog severity and notes any difference from the severity you wrote. A finding with no catalog rule identifier and no CWE identifier reads `unmapped` and routes no higher than `inline-comment`. No critic or filtering score sets a finding's severity or removes a reported finding. A finding you withhold as outside feature scope, with the count stated, is not a removal.

`block-merge` is displayed and recorded in the gate outcome and does not block the merge this release; a rule blocks only after a user-run promotion (`rules/severity-policy.md`). A report with a finding that lacks any of the three fields is a protocol error: `/do` rejects it and asks for a corrected report. List a finding with no file and line too, at Low confidence at most, so the orchestrator can leave it out of the SARIF file and report why. The agent returns findings in the reply and writes no file for them.
