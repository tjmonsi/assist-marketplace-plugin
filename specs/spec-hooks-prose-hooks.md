# spec-hooks-prose-hooks

## Metadata

| Field | Value |
|---|---|
| **Feature** | Prose hooks: `prose-gate` (block tier) and `prose-advisor` (advisory tier), with voice scripts under `docs/tts/` judged like other prose |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-003, BR-008, UR-016, UR-058, FR-103, FR-104, FR-105, FR-091, FR-106, FR-118, FR-213, NFR-005, NFR-008, NFR-009, NFR-019 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

Two hooks apply the writing standard (`rules/writing-standard.md`) to prose that agents and the main session write. `prose-gate` (PreToolUse) denies a write only when the text the call adds holds a block-tier tell: an em dash, chatbot residue, a curly quote, or a summary label. `prose-advisor` (PostToolUse) returns the advisory-tier tells in the added text as a short note and never blocks. Text already in the file is never judged, so files with old tells stay editable. Both share `lib/prose-diff.js` and `lib/prose-rules.js` and skip temp files and allowlisted paths. A voice script under `docs/tts/` is judged like other prose (Requirement: Voice scripts judged like other prose files).

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Event | PreToolUse, matcher `Write\|Edit\|MultiEdit\|NotebookEdit` (`hooks/hooks.json`, `prose-gate.js`) | `prose-gate`, before the write |
| Event | PostToolUse, same matcher (`hooks/hooks.json`, `prose-advisor.js`) | `prose-advisor`, after the write; it also requires `hook_event_name` `PostToolUse` (`evaluate` in `impl/prose-advisor.js`) |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| `tool_name`, `tool_input` | Hook input | string, object | `file_path`, `content`, `old_string`, `new_string`, `replace_all`, `edits`, `notebook_path`, `cell_id`, `cell_type`, `edit_mode`, `new_source` |
| `tool_response.originalFile`, `tool_response.type` | Hook input (PostToolUse) | string or null | File contents before the call |
| `cwd` | Hook input | string | Base for relative target paths when it is a non-empty absolute path |
| Target file contents | Local file system (PreToolUse) | UTF-8 text | Not judged above 4,000,000 bytes |
| `prose-gate-allowlist.json` | `${CLAUDE_PLUGIN_DATA}` | JSON array of strings | At most 200 entries of 1 to 500 characters; missing or malformed means empty |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| Target is a prose file or a markdown notebook cell | Requirement: Prose file selection | No judgment, no output |
| Target is not exempt | Requirement: Path exemptions as built | No judgment, no output |
| Platform preconditions | spec-hooks-platform.md | Fail open |

## Algorithmic steps

Start-to-end flow. Source: [spec-hooks-prose-hooks-flow.mmd](spec-hooks-prose-hooks-flow.mmd).

```mermaid
flowchart TD
  S(["Write, Edit, MultiEdit, or NotebookEdit"]) --> A["Resolve target: absolute as given, relative against the input cwd only when that cwd is absolute"]
  A --> B{"Prose file or markdown notebook cell?"}
  B -->|no| NONE["Not judged: no output"]
  B -->|yes| C{"Under the system temp directory?"}
  C -->|yes| NONE
  C -->|no| E{"Path holds a prose-gate-allowlist.json entry, or the entry is *?"}
  E -->|yes| NONE
  E -->|no| F["Build before and after text pairs; a docs/tts/ voice script is judged like any prose file"]
  F --> G["Added lines: after lines with no equal line left in before"]
  G --> H["Blank exempt regions (fenced script blocks of a voice script included), scan the tier's rules, count hits on added lines minus hits on removed lines"]
  H --> I{"Which hook"}
  I -->|"prose-gate, PreToolUse"| J{"Block-tier hits?"}
  J -->|yes| DENY["Deny: hits by family with line, rule id, fix"]
  J -->|no| NONE
  I -->|"prose-advisor, PostToolUse"| K{"Advisory-tier hits?"}
  K -->|yes| ADV["additionalContext: one line per family, 10 lines at most"]
  K -->|no| NONE
```

**Note:** The `.mmd` source is the record and no PNG is committed. Render with `mmdc -i specs/spec-hooks-prose-hooks-flow.mmd -o specs/spec-hooks-prose-hooks-flow.png`.

### Requirement: Prose file selection

Both hooks SHALL judge a Write, Edit, MultiEdit, or NotebookEdit call only when its target is a prose file (extension `.md`, `.mdx`, `.txt`, `.rst`, or `.adoc`, compared without regard to case) whose base name does not start with `changelog`, `license`, or `notice` (any case) and whose path has no `node_modules` or `.git` directory, or a markdown cell of a notebook whose path would be a prose file with `.md` in place of `.ipynb`.

**Requirement refs:** FR-103, FR-106, UR-016
**Status:** Built
**Source:** `PROSE_EXTENSIONS`, `EXCLUDED_BASENAME`, `EXCLUDED_DIRECTORIES`, and `isProseFile` in `hooks/lib/prose-rules.js`; `targetPath`, `isProseNotebook`, and `changes` in `hooks/lib/prose-diff.js`

Target resolution (`targetPath` in `hooks/lib/prose-diff.js`): `file_path` (or `notebook_path`) as given when absolute or when the input `cwd` is not a non-empty absolute path; otherwise resolved against the input `cwd`. A relative target with a missing, empty, or relative `cwd` stays as written; the temp-directory test and the file read then resolve it against the process directory (the plugin root). A notebook cell counts as markdown when `cell_type` says so or, without it, when the existing cell found by `cell_id` is markdown; `edit_mode: "delete"` is never judged. A file with any other extension is not judged and needs no exemption; for example the `/do` PR review files of FR-195 (Area C), the scratch file `.agent/pr-review/pr-<N>.diff` and the body file `.agent/pr-review/pr-<N>-review.body`, end in `.diff` and `.body`.

#### Scenario: Prose file

- **GIVEN** a Write of `notes.md` that adds a sentence with an em dash (U+2014)
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL judge the added text and deny the write

#### Scenario: Changelog and code files

- **GIVEN** a Write of `CHANGELOG.md` and a Write of `a.js`, each adding an em dash
- **WHEN** `prose-gate` evaluates each
- **THEN** the hook SHALL allow both with no output

#### Scenario: Notebook code cell

- **GIVEN** a NotebookEdit on `a.ipynb` with `cell_type` `code` whose new source holds an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow it with no output

### Requirement: Path exemptions as built

Both hooks SHALL NOT judge a target under the system temp directory (or its resolved real path), or a target whose path contains an entry of `${CLAUDE_PLUGIN_DATA}/prose-gate-allowlist.json`, where the entry `*` exempts every path.

**Requirement refs:** FR-104, UR-016
**Status:** Built
**Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-104); `isExempt`, `isUnder`, and `loadAllowlist` in `hooks/lib/prose-diff.js`

Matching rules: both paths are resolved and compared at a path-separator boundary, without regard to case on Windows; dot segments are normalized first; symlinks are not resolved. An allowlist entry matches when the path, as given or with backslashes turned into slashes, contains it. The allowlist is separate from `hooks-disabled.json`, so a self-test never changes it.

#### Scenario: Voice script from the project root

- **GIVEN** a session whose `cwd` is the project root and a Write to `docs/tts/voice-intro-20261012-0900.md` whose header adds an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write

#### Scenario: Voice script from a session started in a subdirectory

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>`, no allowlist entry for the path, a session started in `<project>/src`, and a Write to `<project>/docs/tts/voice-intro-20261012-0900.md` whose header adds an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write, because the project root gives no exemption

#### Scenario: Listed path stays exempt

- **GIVEN** `prose-gate-allowlist.json` holds `["docs/tts/"]`
- **WHEN** a Write to `<project>/docs/tts/a.md` adds an em dash to its header
- **THEN** both hooks SHALL emit nothing, because the path matches an allowlist entry

#### Scenario: Other docs path

- **GIVEN** a Write to `docs/guide.md` with an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write

#### Scenario: Path that climbs out

- **GIVEN** a session at the project root and a Write to `docs/tts/../README.md` with an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write

#### Scenario: Allowlist entry star

- **GIVEN** `prose-gate-allowlist.json` holds `["*"]`
- **WHEN** a Write to any prose file adds an em dash
- **THEN** both hooks SHALL emit nothing

### Requirement: Voice scripts judged like other prose files

Both hooks SHALL judge a Write, Edit, MultiEdit, or NotebookEdit to a prose file under a `docs/tts/` directory like any other prose file, after blanking fenced blocks and the other exempt regions of Requirement: Exempt text regions.

**Requirement refs:** FR-213, FR-104, FR-105, UR-016, UR-058, BR-008, NFR-019
**Status:** Built
**Source:** `docs/requirements/FR-NFR-assist-plugin.md` (FR-213, FR-104); `DECISIONS.md`, 2026-10-23: Voice scripts carry no em dashes, and 2026-10-23: Voice script pause marks and draft tells

A voice script that `/voice-script` saves holds a header table, a Notes list, and one fenced `text` block per segment (`skills/voice-script/references/output-template.md`). The gate therefore judges the header and the notes. The fenced script text is blanked before any rule runs, so neither hook sees it, and the skill's rule that a saved voice script holds no U+2014, U+2015, or curly quote (FR-211, spec-skills-deslop-voice-clarify.md) is the only control on that text (`DECISIONS.md`, 2026-10-23: Voice script pause marks and draft tells). Inline code in the header, such as the model id in backticks, is exempt in the same way. Only added text is judged (Requirement: Added-text extraction), so an existing voice script with em dashes in its header stays editable: an Edit that adds no new tell passes. The allowlist still exempts any path a user lists in `prose-gate-allowlist.json` (FR-104); the plugin adds no `docs/tts/` entry. `/voice-script` saves under the session's working directory (FR-163).

#### Scenario: Voice script header with an em dash

- **GIVEN** a session whose `cwd` is the project root and a Write to `docs/tts/voice-intro-20261012-0900.md` whose header, outside the fenced block, adds an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write and list the hit with its line, rule id `em-dash/char`, and fix, as for any prose file

#### Scenario: Voice script without a tell

- **GIVEN** a session started in `<project>/src` and a Write to `<project>/docs/tts/voice-intro-20261012-0900.md` whose added text holds no block-tier tell outside fences
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write with no output

#### Scenario: Fenced script block stays exempt

- **GIVEN** a Write to `docs/tts/voice-intro-20261012-0900.md` whose only block-tier tell is an em dash inside the fenced `text` block
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write with no output, under FR-105

#### Scenario: No built-in exemption from a subdirectory session

- **GIVEN** no entry for the path in `prose-gate-allowlist.json`, a project outside the system temp directory, and a session started in `<project>/src`
- **WHEN** `prose-gate` evaluates a Write to `<project>/src/docs/tts/voice-intro-20261012-0900.md` whose header holds an em dash
- **THEN** the hook SHALL deny the write

#### Scenario: Worktree session

- **GIVEN** a session running in `<project>/.claude/worktrees/feature-a` and a Write to its `docs/tts/voice-x.md` with an em dash in the header
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write

#### Scenario: Advisor on a voice script header

- **GIVEN** a PostToolUse Write to `docs/tts/voice-intro-20261012-0900.md` (`tool_response.type` `create`) whose header adds an advisory-tier tell, such as the hedge rule `hedge/should-be-noted`
- **WHEN** `prose-advisor` runs
- **THEN** the advisor SHALL add its advisory note, as for any prose file

#### Scenario: Advisory tell only inside the fence

- **GIVEN** the same Write, whose only advisory-tier tell sits inside the fenced `text` block
- **WHEN** `prose-advisor` runs
- **THEN** the advisor SHALL emit nothing

### Requirement: Self-test isolation for the project root

Every prose self-test case in `impl/health-check.js` SHALL give the same result whatever the session's `CLAUDE_PROJECT_DIR`, the `.git` entries above the check's working directory, the real temp directory, and the user's `prose-gate-allowlist.json`.

**Requirement refs:** FR-118, FR-091, FR-104
**Status:** Built
**Source:** `diskReader`, `proseIn`, `postIn`, and `TTS_TMP` in `hooks/impl/health-check.js`; spec-hooks-health-check.md

Neither prose hook reads `CLAUDE_PROJECT_DIR` or walks for `.git`. Each case gets a stub file reader, an explicit allowlist (empty by default), and an optional temp directory through `diskReader`, so a user's setup cannot change a result: a false deny would disable `prose-gate` (FR-091). The fixed temp directory `TTS_TMP` serves the cases with a relative target: a relative target with no usable `cwd` stays relative, and the temp-directory test resolves it against the check's own working directory, which may sit under the real temp directory. spec-hooks-health-check.md owns the case list.

#### Scenario: Real project variable during SessionStart

- **GIVEN** SessionStart runs with `CLAUDE_PROJECT_DIR=/home/u/app`
- **WHEN** the self-test runs every `prose-gate` and `prose-advisor` case
- **THEN** every case SHALL give its expected result, and neither hook SHALL be added to `hooks-disabled.json`

#### Scenario: Case without the project-root keys

- **GIVEN** a prose case with neither a `projectDir` nor a `findGitRoot` key
- **WHEN** the self-test runs it
- **THEN** the case SHALL run and give its expected result, and the report SHALL NOT list it under "case threw"

### Requirement: Added-text extraction

Both hooks SHALL judge only the text a call adds, counting per rule the hits on added lines minus the hits on removed lines and reporting a hit only when that count is above zero.

**Requirement refs:** FR-103, FR-106, UR-016
**Status:** Built
**Source:** the header comment, `changes`, and `addedFindings` of `hooks/lib/prose-diff.js`

Steps:
1. Build (before, after) text pairs. When the whole file is known, the pair is the whole file before and after the call. `prose-gate` reads the file from disk (a missing file is empty for a Write); `prose-advisor` uses `tool_response.originalFile` (`null` or `type: "create"` means empty; a Write with neither is not judged). An Edit or MultiEdit is applied in order the way the Edit tool does (`replace_all` honored; an empty `old_string` only on an empty file). When an `old_string` is not found in `originalFile`, `prose-advisor` takes the file on disk as the "after" text. When no whole-file pair can be built (`prose-gate` does not find an `old_string` or cannot read the file, or the advisor has no `originalFile` or cannot read the disk file), each edit becomes its own `old_string`/`new_string` pair. A NotebookEdit pairs the old cell source (insert mode, or the advisor: empty) with `new_source`.
2. Added lines are lines of "after" with no equal line left in "before"; removed lines are the reverse (a multiset match, so moved lines count as unchanged).
3. The tier's rules run over the whole of each text with exempt regions blanked; only hits on added and removed lines count.
4. When only some hits of a rule are new, the reported ones are those whose surrounding 12 characters on each side do not appear in the removed lines, checked for rules with at most 100 hits.
5. A side longer than 1,000,000 characters, or a target file over 4,000,000 bytes, is not judged.

Hit locations: `line N` for a whole-file pair, `new_string line N` for one fragment, `edit K, line N` for several, `cell line N` for a notebook cell.

#### Scenario: Old text untouched

- **GIVEN** a file that already holds an em dash and an Edit that adds clean text elsewhere
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write

#### Scenario: Reworded line keeps its tell

- **GIVEN** a file line with one em dash and a Write that rewords that line and keeps the one em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write

#### Scenario: Second em dash added to a line

- **GIVEN** an Edit whose `old_string` holds one em dash and whose `new_string` holds two
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write and report one hit

### Requirement: Exempt text regions

Both hooks SHALL blank, before any rule runs, fenced code (any indentation, unclosed fences to the end), blockquote lines, inline code of 1 to 3 backticks up to 500 characters, traceability markers such as `[SPEC-003 -> FR-045]`, link and image targets, reference link definitions, autolinks and bare URLs, straight or curly double-quoted runs of 1 to 300 characters on one line (the quote marks themselves stay judged), and an en or em dash between a digit and a number or numbered id.

**Requirement refs:** FR-105, UR-016
**Status:** Built
**Source:** `MAX_QUOTED` and `blankExempt` in `hooks/lib/prose-rules.js`; `rules/writing-standard.md` (Exemptions)

Blanking keeps the text length and line breaks, so offsets and line numbers still point into the original text.

#### Scenario: Verbatim quotation

- **GIVEN** a write that adds `The log says "retry` plus an em dash plus `giving up" twice.`
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write

#### Scenario: Traceability marker

- **GIVEN** a write that adds `[SPEC-003 -> FR-045]`
- **WHEN** both hooks evaluate it
- **THEN** neither hook SHALL flag the arrow

#### Scenario: Long quotation

- **GIVEN** a write that adds a double-quoted run of 301 characters holding an em dash
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write, because the run is longer than 300 characters

### Requirement: Block-tier judgment and deny reason

`prose-gate` SHALL deny a write whose added text holds a hit of a block-tier rule, with a reason that groups the hits by family and gives each hit's location, rule id, and surrounding text, and each rule's fix once.

**Requirement refs:** FR-103, NFR-019, UR-016, BR-008
**Status:** Built
**Source:** `describe` and `evaluate` in `hooks/impl/prose-gate.js`; the block-tier rules of `hooks/lib/prose-rules.js`

Block-tier rules: `em-dash/char` (U+2014 and U+2015); `chatbot-residue/` `hope-it-helps`, `let-me-know`, `feel-free`, `happy-to-help`, `great-question`, `as-an-ai`, `anything-else`, `exclaimed-opener`, `apology`; `curly-quote/char` (U+2018, U+2019, U+201C, U+201D); `summary-label/` `opener`, `takeaway`, `bottom-line`, `heading`.

Reason format:
1. `assist-plugin prose-gate denied this write to <base name>: the added text has tells that are not allowed in prose by the writing standard.`
2. Per family: `<family>, <N> hit[s]:`, then at most 6 lines `- <location> (<rule id>) at "<surrounding text>"`, with `: <fix>` after the first hit of each rule id, then `- <K> more <family> hit[s] in the added text.` when more remain. Surrounding text is up to 20 characters each side, one line, control characters removed.
3. `Rewrite only the flagged text; the standard is at <plugin root>/rules/writing-standard.md.`
4. `Text that must stay verbatim (a quotation, the user's own words, a title) passes inside double quotes, a blockquote, or a code span; or ask the user to add the path to prose-gate-allowlist.json.`

The hook never rewrites the write.

#### Scenario: Added em dash

- **GIVEN** an Edit that adds a sentence with an em dash to `notes.md`
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL deny the write and list the hit with its line, rule id `em-dash/char`, and fix

#### Scenario: Advisory tells only

- **GIVEN** a Write whose added text holds only intensifiers and hedges
- **WHEN** `prose-gate` evaluates it
- **THEN** the hook SHALL allow the write

#### Scenario: Clean prose

- **GIVEN** an agent writes a report to `report.md` with no block-tier tell
- **WHEN** `prose-gate` evaluates the write
- **THEN** the hook SHALL allow it with no output

### Requirement: Advisory note

`prose-advisor` SHOULD, after a write to a prose file, return the advisory-tier tells in the added text as `additionalContext`, each family once with its count, one example, its location, and its fix, in at most 10 lines, without blocking or changing the write.

**Requirement refs:** FR-106, UR-016
**Status:** Built
**Source:** `describe` and `evaluate` in `hooks/impl/prose-advisor.js`; the advisory-tier rules of `hooks/lib/prose-rules.js`

Advisory families: `em-dash` (rule `spaced-double-hyphen`), `hedge`, `intensifier`, `ai-vocabulary`, `throat-clearing`, `binary-contrast`, `en-dash`, `unicode-arrow` (a single arrow on a line that is not a table row).

Note format: first line `assist-plugin prose-advisor: the text just written to <base name> has advisory writing-standard tells (the write was not blocked; see rules/writing-standard.md):`, then at most 9 lines `- <family> (<count>): "<example>" on <location>. <fix>`. The example is the matched phrase, or the surrounding text when the match is shorter than 4 characters, cut to 60 characters with `...`.

#### Scenario: Hedge added

- **GIVEN** a write that adds a sentence opening with the hedge rule `hedge/should-be-noted`
- **WHEN** the advisor runs
- **THEN** the advisor SHALL add a note naming the `hedge` family and its fix

#### Scenario: Clean text

- **GIVEN** a write that adds no advisory tell
- **WHEN** the advisor runs
- **THEN** the advisor SHALL emit nothing

#### Scenario: Unknown earlier contents

- **GIVEN** a PostToolUse Write whose `tool_response` has neither `originalFile` nor `type: "create"`
- **WHEN** the advisor runs
- **THEN** the advisor SHALL emit nothing, because the added text cannot be told apart

### Requirement: No output on clean writes

Neither prose hook SHALL return any text to the model when the added text holds no tell of its tier.

**Requirement refs:** NFR-005, BR-003
**Status:** Built
**Source:** `evaluate` in `hooks/impl/prose-gate.js` and `hooks/impl/prose-advisor.js`

#### Scenario: Clean write adds no tokens

- **GIVEN** a write to a prose file whose added text has no tell
- **WHEN** `prose-gate` and `prose-advisor` run
- **THEN** both SHALL print nothing to stdout

#### Scenario: Hook failure on a clean write

- **GIVEN** `prose-advisor` throws on a clean write
- **WHEN** the runtime handles it
- **THEN** the only output SHALL be the platform `systemMessage` warning, and the write SHALL stand

## Business rules

| Rule ID | Rule | Traces to | Applied at step | Example |
|---|---|---|---|---|
| RULE-001 | Only text the call adds is judged | FR-103, FR-106 | Requirement: Added-text extraction | Old em dashes stay editable |
| RULE-002 | Block-tier tells deny; advisory tells only advise | FR-103, FR-106 | Requirement: Block-tier judgment and deny reason | Intensifiers never deny |
| RULE-003 | Quotations, code, markers, links, and numeric ranges are not prose | FR-105 | Requirement: Exempt text regions | `"retry ... giving up"` |
| RULE-004 | A voice script under `docs/tts/` is judged like any prose file; its fenced script blocks are exempt as every fence is | FR-104, FR-105, FR-213 | Requirement: Voice scripts judged like other prose files | `docs/tts/voice-intro-20261012-0900.md` |
| RULE-005 | Changelogs, licenses, notices, `node_modules`, and `.git` are not judged | FR-103 | Requirement: Prose file selection | `CHANGELOG.md` |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Tool input and file contents | Build before and after pairs | `{file, pairs: [{before, after, where}]}` | `changes()` |
| Pair | Multiset line diff, blank exempt regions, scan, subtract removed hits | Findings `{id, family, tier, line, where, excerpt, snippet, fix}` | `addedFindings()` |
| Findings | Group by family | Deny reason or advisory note | Per hook format |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Deny decision | PreToolUse JSON | `prose-gate` only |
| `additionalContext` | PostToolUse JSON | `prose-advisor` only, `hookEventName` `PostToolUse` |
| Nothing | No stdout | Clean, exempt, or not prose |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Target file unreadable | Treated as missing (Write: empty before; Edit: fragment pairs) | Judgment on the call's own text |
| File over 4,000,000 bytes or text over 1,000,000 characters | Not judged | No output; the write proceeds |
| Allowlist malformed | Treated as empty | Normal judgment |
| Thrown error, malformed input, timeout | Platform failure path | Warning; the write proceeds unchecked |
| Hook disabled | Platform disabled path | `prose-gate` warns on every call; `prose-advisor` warns once per disable event |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| PreToolUse deny | Reason listing hits | Claude Code; the writer retries with the flagged text rewritten | Block-tier hit in added text |
| PostToolUse note | `additionalContext` | The model | Advisory-tier hit in added text |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| PreToolUse (`Write`, `Edit`, `MultiEdit`, `NotebookEdit`) | Claude Code | `tool_name`, `tool_input`, `cwd` | `prose-gate` |
| PostToolUse (same tools) | Claude Code | `tool_name`, `tool_input`, `tool_response`, `cwd` | `prose-advisor` |

## Sub-feature breakdown

Not applicable: a leaf feature of spec-hooks-platform.md.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Per-write latency (NFR-008) | At most 110 ms, measured as the median wall-clock time of 20 runs of `node hooks/<hook>.js` on a `Write` that creates a 2 KB clean `.md` file at `notes/a.md` (method confirmed by the user, `DECISIONS.md`, 2026-10-16: 1.11.1 documents signed off; tests folder and latency method) | One file read, linear line diff, bounded regexes |
| Self-test | 38 deny and 24 allow cases for `prose-gate`; 12 flagged and 10 clean cases for `prose-advisor` (the `PROSE_*` corpora of `impl/health-check.js`) | Fixed inputs with stub file readers |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| BR-003 | Requirement: No output on clean writes | Clean-write scenario |
| BR-008 | Requirement: Block-tier judgment and deny reason; Requirement: Voice scripts judged like other prose files | Self-test corpora |
| UR-016 | Requirement: Prose file selection | Self-test corpora |
| FR-103 | Requirement: Prose file selection; Requirement: Added-text extraction; Requirement: Block-tier judgment and deny reason | `prose-gate` deny and allow corpora (`PROSE_GATE_DENY`, `PROSE_GATE_ALLOW`) |
| FR-104 | Requirement: Path exemptions as built | Temp-directory and allowlist cases; the `docs/tts/` deny cases of spec-hooks-health-check.md |
| FR-105 | Requirement: Exempt text regions | Quotation, marker, fence, range cases |
| FR-106 | Requirement: Advisory note; Requirement: Added-text extraction | `prose-advisor` corpora (`PROSE_ADVISOR_FLAGGED`, `PROSE_ADVISOR_CLEAN`) |
| FR-213, UR-058 | Requirement: Voice scripts judged like other prose files | Hook tests: a header em dash denied, a fenced em dash allowed, a subdirectory and a worktree session denied, an advisor note on a header tell and none for a fenced one |
| FR-118, FR-091 | Requirement: Self-test isolation for the project root | `tests/hooks/health-check-selftest.test.js`: no "case threw" with the counts of Performance considerations |
| NFR-005 | Requirement: No output on clean writes | Clean-write scenario |
| NFR-008 | Performance considerations | Median of 20 timed runs per hook |
| NFR-009 | Error handling | Platform failure-path tests |
| NFR-019 | Requirement: Block-tier judgment and deny reason; Requirement: Voice scripts judged like other prose files | 0 block-tier hits in added text, the header and notes of a saved voice script included, as `prose-gate` judges it |
