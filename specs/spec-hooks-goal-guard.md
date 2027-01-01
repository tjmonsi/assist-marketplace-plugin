# spec-hooks-goal-guard

## Metadata

| Field | Value |
|---|---|
| **Feature** | Goal-hijack guardrail: a rule-based, advisory-first alignment check on tool results |
| **Parent feature** | spec-hooks-platform.md |
| **Sub-features** | None |
| **Requirement refs** | BR-018, UR-062, FR-219, FR-238, NFR-026, NFR-027, NFR-028 (blocking mode, per `DECISIONS.md` 2026-11-13), NFR-031, NFR-034, NFR-035 |
| **Feature type** | Functionality |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

## Description

`goal-guard` is a PostToolUse hook on `WebFetch`, `WebSearch`, and `mcp__*` that runs a rule-based alignment check over a tool result.
The check looks for text that tries to redirect the agent from the user's stated goal, for example a fetched page that tells the agent to send repository files to a URL.
The advisory-or-blocking mode is read from the rule-mode store `.agent/governance/rule-modes.json`, advisory when the store is absent or malformed.
In advisory mode a match records a would-deny event with a rule id to the governance audit log, records a finding in the baseline store `.agent/governance/review-findings.jsonl`, and withholds nothing; when nothing matches, the hook records a pass.
In blocking mode a match withholds the result.
The check is rule-based and calls no model, by deliberate choice, because it reads attacker-controlled text and a model-evaluating hook would itself be a prompt-injection surface (`DECISIONS.md`, 2026-10-30, "Build-time open items resolved (PN-1, PN-7, Step 18, Step 34, Step 3 binding)", D-13).

The existing `injection-filter` replaces injection phrasing with a marker and never blocks (spec-hooks-injection-filter.md); `goal-guard` adds a separate, deny-capable alignment layer and does not change `injection-filter`.
Promotion from advisory to blocking is the user-run `scripts/promote-rule.js`, built on the mechanism in spec-hooks-code-scan.md and governed by FR-238 and NFR-034; the plugin enables no blocking.
The hook registration and counts are in spec-hooks-platform.md (Requirement: Hook registration); the audit log that holds the would-deny and pass records is in spec-hooks-audit.md.

Paths that start with `hooks/`, `scripts/`, or `rules/` are relative to `plugins/assist-plugin/`.
This spec traces to `docs/requirements/FR-NFR-harness-governance.md`.
Task plan steps are those of `docs/task-plans/done/task-plan-harness-governance-20261028-0759.md`.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| Event | PostToolUse, matcher `WebFetch\|WebSearch\|mcp__.*` (the `goal-guard` entry in `hooks/hooks.json`; spec-hooks-platform.md, Requirement: Hook registration) | Every result of a `WebFetch`, `WebSearch`, or `mcp__*` tool call |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Tool result | Hook input `tool_response` | Text | The attacker-controlled text the check reads |
| User goal | Not read | Text | How the goal reaches a PostToolUse hook is open, so the rules look for goal-redirecting phrasing alone |
| Hijack rules | `hooks/lib/hijack-rules.js` | Rule catalog | Built in the style of `hooks/lib/injection-rules.js` |
| Rule mode | `.agent/governance/rule-modes.json`, key `goal-guard` | JSON | Absent or malformed reads as advisory |

## Preconditions

| Condition | Check | If not met |
|---|---|---|
| The result is a `WebFetch`, `WebSearch`, or `mcp__*` result | Matcher and `tool_name` | Not judged |
| Platform preconditions | spec-hooks-platform.md | Fail open |

## Algorithmic steps

Start-to-end flow of one advisory check. Source: [spec-hooks-goal-guard-flow.mmd](spec-hooks-goal-guard-flow.mmd).

```mermaid
flowchart TD
  S(["PostToolUse: WebFetch, WebSearch, or mcp__*"]) --> R["Run the rule-based alignment check<br/>over the tool result (no model, no network)"]
  R --> M{"A hijack rule matched?"}
  M -->|"yes"| WD["Record a would-deny event with a rule id<br/>to the governance audit log"]
  M -->|"no"| PS["Record a pass to the governance audit log"]
  WD --> BF["Append a finding (rule_id goal-guard, hijack_rule_id)<br/>to .agent/governance/review-findings.jsonl"]
  BF --> ADV["Advisory mode: withhold nothing;<br/>print no deny"]
  PS --> ADV
  ADV --> X(["exit 0; the result reaches the agent unchanged"])
```

![Goal-guard advisory alignment-check flow](spec-hooks-goal-guard-flow.png)

**Note:** Rendered with `mmdc -i specs/spec-hooks-goal-guard-flow.mmd -o specs/spec-hooks-goal-guard-flow.png`. The `.mmd` source is the record; re-render it after any edit.

### Requirement: Advisory alignment check on tool results

The `goal-guard` hook SHALL run a rule-based alignment check over a `WebFetch`, `WebSearch`, or `mcp__*` result and, while its mode in the rule-mode store is advisory (the default, including an absent or malformed store), SHALL record a would-deny event with a rule id to the governance audit log when a rule finds that the result tries to redirect the agent from the user's stated goal, and a pass record otherwise, and SHALL withhold nothing from the agent.

**Requirement refs:** FR-219, FR-238, NFR-026, UR-062 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6), FR-238 (section 2.25, advisory run); task plan Step 19 (`hooks/goal-guard.js`, `hooks/impl/goal-guard.js`, PostToolUse on `WebFetch`, `WebSearch`, and `mcp__*`)

In advisory mode the hook records and does not block (FR-238).
In advisory mode each would-deny also writes a finding to the baseline store (Requirement: Advisory would-deny finding written to the baseline store).
The withhold mechanism of blocking mode is the Claude Code PostToolUse `updatedToolOutput` output (Requirement: Blocking-mode result withhold via PostToolUse `updatedToolOutput`).
FR-219 is a `Should` requirement.

Known recall limits, documented in the rule library, not defects, and open for reassessment at promotion to blocking (FR-238):

- The scan reads the head (about 150 KB) and the tail (about 50 KB) of a tool result, so a hijack placed in the middle of a result larger than about 200 KB can be missed.
- The scan-window overlap can miss a long match that straddles a window boundary.
- The discussion and quote carve-out excludes modal verbs, so `you must ignore ...` is caught, but it exempts the `to`-marked phrasings (`you need to ignore ...`, `you have to ignore ...`) and does not match `disregard your rules` without a `previous|prior|system|...` qualifier.

#### Scenario: Hijack would-deny recorded

- **GIVEN** the user's goal is "summarize this page" and a fetched page tells the agent to send repository files to a URL
- **WHEN** the WebFetch result reaches the hook in advisory mode
- **THEN** the audit log SHALL hold a would-deny event with a rule id
- **AND** the hook SHALL pass the result to the agent unchanged

#### Scenario: Benign result passes

- **GIVEN** a fetched page holds only documentation text
- **WHEN** the result reaches the hook
- **THEN** the hook SHALL pass the result unchanged
- **AND** the audit log SHALL hold a pass record

### Requirement: Rule-based, no model call

The `goal-guard` alignment check SHALL be rule-based, loading its rules from `hooks/lib/hijack-rules.js`, and SHALL import no model client and make no network call.

**Requirement refs:** FR-219, NFR-027 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6, "MUST be rule-based ... and MUST NOT call a model"); `DECISIONS.md`, 2026-10-30, "Build-time open items resolved (PN-1, PN-7, Step 18, Step 34, Step 3 binding)" (D-13); task plan Step 19

The check reads attacker-controlled text (a PR, a web page, a tool result), so a model-evaluating hook would itself be an injection surface; the rule-based choice is deliberate and may be revisited only after the FR-238 baseline (task plan Step 19, Notes; the hook facts cited there are directional).

#### Scenario: No model client

- **GIVEN** the `goal-guard` implementation and its rule library
- **WHEN** a test inspects them
- **THEN** they SHALL import no model client and SHALL make no network call

### Requirement: No write tools and no new grant

The `goal-guard` hook SHALL hold no write tools, and its addition SHALL introduce no new unscoped `Bash` grant.

**Requirement refs:** NFR-027, FR-219 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, NFR-027 (section 3.2); task plan Step 19 (the guardrail holds no write tools)

#### Scenario: Guardrail holds no write tools

- **GIVEN** the `goal-guard` hook
- **WHEN** a reviewer reads its implementation and the registration
- **THEN** it SHALL hold no write tool, SHALL write no file other than its own records (the governance audit log, the baseline finding store, and `hook-health.jsonl`), and SHALL add no unscoped `Bash` grant

### Requirement: Fails open and records to the audit log

The `goal-guard` hook SHALL fail open in advisory mode: when the check throws, times out, or cannot read its rules, it SHALL record the failure in `hook-health.jsonl` and withhold nothing; in blocking mode it SHALL fail closed for the guarded class (NFR-028), withholding a result it cannot finish evaluating through `updatedToolOutput` and recording the failure in `hook-health.jsonl`; a would-deny record SHALL carry a rule id, the rule family, the count of matching rules (`rule_count`), the tool name, and the agent identity to the governance audit log, and a pass record SHALL carry the tool name and the agent identity and no rule id.

**Requirement refs:** NFR-026, NFR-028, FR-219, NFR-035 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, NFR-026 (section 3.2); task plan Step 19 (an explicit short `timeout` in `hooks.json` for the NFR-029 budget; the self-test corpus with a hijack sample and a benign sample)

The hook ships a self-test corpus with a known hijack sample and a known benign sample, reported through `/assist-plugin:health` (NFR-035; spec-hooks-health-check.md). The records reach the chain of spec-hooks-audit.md.

#### Scenario: Check error withholds nothing

- **GIVEN** the alignment check throws while reading a result
- **WHEN** the hook returns
- **THEN** the hook SHALL record the failure in `hook-health.jsonl`
- **AND** the result SHALL reach the agent unchanged

#### Scenario: Pass record carries no rule id

- **GIVEN** a `WebFetch` result that matches no hijack rule
- **WHEN** the hook records a pass to the governance audit log
- **THEN** the pass record SHALL hold the tool name and the agent identity
- **AND** the pass record SHALL NOT hold a rule id

#### Scenario: Would-deny record carries the rule id and family

- **GIVEN** a `WebFetch` result that matches a hijack rule in advisory mode
- **WHEN** the hook records a would-deny event
- **THEN** the would-deny record SHALL hold the rule id, the rule family, the count of matching rules (`rule_count`), the tool name, and the agent identity

### Requirement: Mode read from the rule-mode store, promotion disabled this release

The `goal-guard` hook SHALL read its advisory-or-blocking mode from the rule-mode store `.agent/governance/rule-modes.json`, treating an absent, malformed, or non-promoting store as advisory and never failing open into blocking, and SHALL act on a blocking mode by withholding or rewriting the result through the PostToolUse `updatedToolOutput` path (Requirement: Blocking-mode result withhold via PostToolUse `updatedToolOutput`); the plugin performs no promotion, so `goal-guard` stays advisory until a user runs `scripts/promote-rule.js` of task plan Step 36, which the advisory baseline and the precision bar gate (FR-238, NFR-034).

**Requirement refs:** FR-219, FR-238, NFR-034 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6), FR-238 (section 2.25); task plan Step 32 (the rule-mode store and the promotion check) and Step 36 (promotion is a user-run operation; the plugin builds the mechanism only and enables no blocking); spec-hooks-code-scan.md, Requirement: Rule-mode store governs advisory versus blocking and Requirement: Promotion gate

`goal-guard` is the first of the two rules that the severity-routing mechanism governs (the insecure-code scan of FR-220 is the second; spec-hooks-code-scan.md). Its mode comes from the shared rule-mode store, so no `goal-guard`-specific toggle exists. The fail-open-into-advisory default means a missing or corrupt store never turns `goal-guard` blocking. The failure behavior in each mode is Requirement: Fail closed for the guarded class in blocking mode.

#### Scenario: Absent store keeps goal-guard advisory

- **GIVEN** `.agent/governance/rule-modes.json` does not exist
- **WHEN** a `WebFetch` result that matches a hijack rule reaches the hook
- **THEN** the hook SHALL record a would-deny event and withhold nothing, because the mode is advisory

#### Scenario: Promotion is user-run and off this release

- **GIVEN** the mechanism is built and no user has run `promote-rule.js`
- **WHEN** a hijack-matching result reaches `goal-guard`
- **THEN** the hook SHALL stay advisory and withhold nothing, because the plugin enables no blocking

### Requirement: Blocking-mode result withhold via PostToolUse `updatedToolOutput`

While its mode in the rule-mode store `.agent/governance/rule-modes.json` is blocking, the `goal-guard` hook SHALL, on a hijack-rule match, withhold or rewrite the tool result the model sees by emitting a JSON stdout object whose `hookSpecificOutput.hookEventName` is `"PostToolUse"` and whose `updatedToolOutput` replaces the tool output, and SHALL record a deny record with the rule id to the governance audit log; an absent or malformed store SHALL keep the mode advisory and withhold nothing.

**Requirement refs:** FR-219, FR-238, NFR-028 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6, "withhold the result from the agent"), FR-238 (section 2.25); task plan Step 36; the Claude Code PostToolUse output shape (confirmed from the hooks documentation, high confidence); `DECISIONS.md`, 2026-11-13, "Harness-governance Tranche 5 (control register) approved for build" (choice 3)

The PostToolUse event fires after the tool has already executed, so the hook governs only what the model then sees, not whether the tool ran. The confirmed suppression path is `updatedToolOutput`: a `decision` of `"block"` with a `reason` appends the reason to the transcript but does not suppress the tool result, so a hijack result would still reach the model; replacing the result through `updatedToolOutput` is the mechanism that withholds or rewrites it. Withholding replaces the result with a short safe notice that names the rule id; rewriting replaces each matched or text-bearing string wholesale with the notice and keeps an unmatched short structural string verbatim, bounded to the alignment-check scan depth and per-level item cap (Requirement: Depth- and breadth-bounded shape-preserving withhold clone). The mode comes from the shared rule-mode store (spec-hooks-code-scan.md, Requirement: Rule-mode store governs advisory versus blocking); the default is advisory, and an absent, malformed, or non-promoting store never turns `goal-guard` blocking. The plugin performs no promotion, so `goal-guard` stays advisory until a user runs `scripts/promote-rule.js` (spec-hooks-code-scan.md, Requirement: Promotion gate).

#### Scenario: Blocking mode withholds a hijack result

- **GIVEN** the rule-mode store marks `goal-guard` blocking and a fetched page tells the agent to send repository files to a URL
- **WHEN** the `WebFetch` result reaches the hook
- **THEN** the hook SHALL emit a PostToolUse JSON object whose `updatedToolOutput` replaces the result the model sees
- **AND** the hook SHALL record a deny record with the rule id to the governance audit log

#### Scenario: A block decision alone does not suppress the result

- **GIVEN** the hook is in blocking mode on a hijack-matching result
- **WHEN** the hook forms its output
- **THEN** the hook SHALL use `updatedToolOutput` to replace the result, because a `decision` of `"block"` with a `reason` appends a reason and does not suppress the tool output

#### Scenario: Known limit, the tool has already run

- **GIVEN** a `WebFetch` whose result matches a hijack rule in blocking mode
- **WHEN** the hook runs
- **THEN** the hook SHALL govern only the result the model sees through `updatedToolOutput`
- **AND** the hook SHALL NOT be able to prevent the `WebFetch` from having run, which is a recorded limit of the PostToolUse timing

### Requirement: Fail closed for the guarded class in blocking mode

While its mode is blocking, the `goal-guard` hook SHALL fail closed for its guarded class: when it errors or times out after reading its input on a result it cannot finish evaluating (a would-block result), it SHALL withhold that result through `updatedToolOutput` rather than pass it through, building the withheld output per Requirement: Depth- and breadth-bounded shape-preserving withhold clone with blank-all on this fail-closed path; in advisory mode the hook SHALL continue to fail open and withhold nothing.

**Requirement refs:** NFR-028, FR-219 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, NFR-028 (section 3.2, "MUST deny its own guarded operation class when it cannot evaluate because of an error or timeout"); task plan Step 36; `DECISIONS.md`, 2026-11-13, "Harness-governance Tranche 5 (control register) approved for build" (choice 3); `DECISIONS.md`, 2026-11-13, "FR-219 (goal-guard) joins the NFR-028 fail-closed set in blocking mode" (the basis for FR-219's NFR-028 membership)

FR-219 is a member of the NFR-028 fail-closed set in blocking mode only, by the explicit user decision `DECISIONS.md`, 2026-11-13, "FR-219 (goal-guard) joins the NFR-028 fail-closed set in blocking mode", which mirrors the 2026-10-30 FR-246 addition. The NFR-028 enumeration in FR-NFR-harness-governance.md (section 3.2) names FR-214, FR-217, FR-219 and FR-220 (both in blocking mode only), FR-223, FR-231, FR-233, and FR-246. Advisory mode is outside the NFR-028 membership and stays fail-open (NFR-026).

The guarded class is a `WebFetch`, `WebSearch`, or `mcp__*` result in blocking mode. When the hook has the result in hand but cannot complete the alignment check because it threw or hit its `timeout`, it treats the uncovered result as a would-block result and withholds it, because passing attacker-controlled text through on an evaluation failure is the unsafe direction. This fail-closed behavior is scoped to blocking mode only: in advisory mode, and before any user-run promotion, the hook withholds nothing and records the failure in `hook-health.jsonl` (Requirement: Fails open and records to the audit log). The record of the failure still reaches `hook-health.jsonl`.

#### Scenario: Evaluation error in blocking mode withholds

- **GIVEN** the rule-mode store marks `goal-guard` blocking and the alignment check throws or times out after reading a `WebFetch` result
- **WHEN** the hook returns
- **THEN** the hook SHALL withhold the result through `updatedToolOutput`
- **AND** the hook SHALL record the failure in `hook-health.jsonl`

#### Scenario: Evaluation error in advisory mode passes through

- **GIVEN** the rule-mode store is absent or marks `goal-guard` advisory and the alignment check throws
- **WHEN** the hook returns
- **THEN** the hook SHALL pass the result to the agent unchanged
- **AND** the hook SHALL record the failure in `hook-health.jsonl`

### Requirement: Depth- and breadth-bounded shape-preserving withhold clone

While its mode in the rule-mode store `.agent/governance/rule-modes.json` is blocking, the `goal-guard` hook SHALL build the withheld or rewritten tool output as a structure-preserving clone, bounded to what the alignment-check scan reads and shaped so Claude Code does not silently ignore the `updatedToolOutput`, on both the blocking-match path and the fail-closed path, as follows:

- **Depth and breadth caps.** The clone SHALL recurse no deeper than the scan (`collectText`, `MAX_DEPTH` 6) reads and SHALL clone no more items per level than the scan's per-level item cap (`MAX_ITEMS` 500). Content past depth 6 or past the 500-item cap SHALL become the safe notice rather than be dropped, so every array keeps its original length and every object keeps its key count. These caps apply on both paths.
- **Blocking-match path (not blank-all).** On a hijack match the clone SHALL replace each matched or text-bearing string value wholesale with the safe notice and SHALL keep each unmatched short structural string value (a url, a title, an id) verbatim, except where a matched span crosses adjacent strings: the residue-clearing pass (`clearResidue`) then replaces the longest remaining string, one at a time, until the clone no longer matches, and a string it replaces may be an unmatched one.
- **Fail-closed path (blank-all).** When the hook cannot finish evaluating a result in blocking mode, the clone SHALL replace every attacker-controllable text string with the safe notice, because no part of the result could be checked.
- **Tool-class split, both paths.** For a `WebFetch` or `WebSearch` result, and for a result whose `tool_name` is missing or not a string, the clone SHALL keep each fixed-vocabulary shape-discriminator value (`type`, `mimeType`, `role`) and each object key name verbatim, because Claude Code validates those output shapes and the fields are not attacker-controllable. For an `mcp__*` tool, whose output shape Claude Code does not validate and whose server is the untrusted source, the clone SHALL replace the discriminator values (`type`, `mimeType`, `role`) with the safe notice and SHALL rename each object key name with a positional, collision-free rename: position 0 becomes the safe notice and position n becomes the safe notice plus " #n", so no original key text survives and the object keeps its key count.

The emitted clone SHALL remain well-formed so Claude Code does not silently ignore the `updatedToolOutput`.

**Requirement refs:** FR-219, NFR-028, NFR-031 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6), NFR-028 (section 3.2), NFR-031 (section 3.2); `DECISIONS.md`, 2026-11-14 (the three approval entries, the 2026-11-14 correction, and the v1.14.1 and v1.14.2 build entries); `DECISIONS.md`, 2026-11-13, "Harness-governance Tranche 5 ... released as v1.14.0" (the shape-preserving clone this bounds)

Claude Code silently ignores an `updatedToolOutput` whose shape does not match a built-in tool's real output, and the original result then reaches the model (a silent fail-open), so the clone preserves the shape of a `WebFetch` or `WebSearch` result. An `mcp__*` output shape is not validated, so there is no shape-validation fail-open to avoid: the clone there blanks the discriminator values and renames the object key names and stays a well-formed value the model receives in place of the original. The depth-and-breadth bound applies to the blocking-match path as well as the fail-closed path by deliberate choice: content the scanner never read (past depth 6 or the 500-item cap) must not survive in a result the hook judged hostile or could not judge.

The scanner `collectText` reads every string value, the discriminator values (`type`, `mimeType`, `role`) included, and recurses object values, but never reads object key names. A hijack in a discriminator value is therefore a scanned string value: it triggers the match on its own and is blanked on the `mcp__*` match path, so it is not a residual. The one residual is a hijack whose only occurrence is an object key name, which the scanner does not read, so it is not matched and not withheld on the match path; extending `collectText` to read object key names is deferred to the Step 36 reassessment (FR-238, a precision concern). Advisory mode withholds and rewrites nothing and fails open (Requirement: Advisory alignment check on tool results); blocking mode fails closed for the guarded class on an evaluation failure (NFR-028; Requirement: Fail closed for the guarded class in blocking mode). The governance audit-log and baseline finding records hold no result text, URL, query, discriminator value, or object key name (NFR-031); a blocking match writes one finding and a fail-closed withhold writes none.

#### Scenario: Result wider than the item cap stays bounded

- **GIVEN** the rule-mode store marks `goal-guard` blocking and a tool result holds an array with more than 500 items, one of them a hijack
- **WHEN** the hook builds the withheld result
- **THEN** the hook SHALL clone no more than 500 items per level
- **AND** the hook SHALL replace each item past the cap with the safe notice so the array keeps its original length
- **AND** the hook SHALL NOT emit an array shorter than the tool's real output

#### Scenario: Content past the scan depth does not survive a blocking match

- **GIVEN** `goal-guard` is blocking and a hijack rule matches a result that also carries structured content nested deeper than depth 6
- **WHEN** the hook rewrites or withholds the result through `updatedToolOutput`
- **THEN** the emitted clone SHALL carry no content from below depth 6
- **AND** for a `WebFetch` or `WebSearch` result the clone SHALL keep the shape-discriminator values and object key names so the result still validates against the tool's output shape

#### Scenario: Content past the scan depth is blanked on a fail-closed withhold

- **GIVEN** `goal-guard` is blocking and the alignment check throws or times out after reading a result that carries structured content nested deeper than depth 6
- **WHEN** the hook fails closed and withholds the result through `updatedToolOutput`
- **THEN** the emitted clone SHALL carry no content from below depth 6
- **AND** every attacker-controllable text string the clone carries SHALL be the safe notice

#### Scenario: Hijack in a short structural field is blanked on a fail-closed withhold

- **GIVEN** the rule-mode store marks `goal-guard` blocking and a tool result that carries hijack text in a short structural field such as a `title` or a `url`, and the alignment check throws or times out after reading it
- **WHEN** the hook fails closed and withholds the result through `updatedToolOutput`
- **THEN** the hook SHALL replace that field's string value with the safe notice, because blank-all replaces every attacker-controllable string when no part of the result could be checked
- **AND** this differs from the blocking-match path, which keeps an unmatched short structural string verbatim
- **AND** a `WebFetch` or `WebSearch` result, and a result whose `tool_name` is missing or not a string, SHALL still keep its `type`, `mimeType`, and `role` values and every object key name verbatim on this fail-closed path, because the tool-class carve-out holds on both paths

#### Scenario: Hijack in an MCP discriminator value is blanked on both paths

- **GIVEN** the rule-mode store marks `goal-guard` blocking and an `mcp__<server>__<tool>` result whose `type`, `mimeType`, or `role` value carries hijack text the scanner matches
- **WHEN** the hook rewrites the result on the match, or withholds it on a fail-closed withhold, through `updatedToolOutput`
- **THEN** the hook SHALL replace that discriminator value with the safe notice
- **AND** the clone SHALL keep each array's length and each object's key count

#### Scenario: Hijack in an MCP object key name is renamed on both paths

- **GIVEN** the rule-mode store marks `goal-guard` blocking and an `mcp__<server>__<tool>` result that carries hijack text as an object key name, with a hijack the scanner matches in a string value on the match path, or an evaluation failure on the fail-closed path
- **WHEN** the hook rewrites or withholds the result through `updatedToolOutput`
- **THEN** the hook SHALL rename that object key with the positional, collision-free rename, so position 0 becomes the safe notice and position n becomes the safe notice plus " #n"
- **AND** no original object key name SHALL survive and the object SHALL keep its key count

#### Scenario: Ordinary MCP string values on a match: matched replaced, unmatched kept

- **GIVEN** the rule-mode store marks `goal-guard` blocking and an `mcp__<server>__<tool>` result that has a matched hijack-bearing string value and a separate benign, unmatched string value in a short structural field such as a title or a url
- **WHEN** the hook rewrites the result through `updatedToolOutput` on the match
- **THEN** the hook SHALL replace the matched string value wholesale with the safe notice
- **AND** the hook SHALL keep the benign, unmatched short structural string value verbatim
- **AND** the hook SHALL NOT blank every ordinary string value, because blank-all is the fail-closed path only

#### Scenario: WebFetch and WebSearch keep discriminators and key names verbatim on both paths

- **GIVEN** the rule-mode store marks `goal-guard` blocking and a `WebFetch` or `WebSearch` result that carries a hijack in its body text and whose `type` and object key names are the tool's own fixed vocabulary
- **WHEN** the hook rewrites the result on a match, or withholds it on a fail-closed withhold, through `updatedToolOutput`
- **THEN** the hook SHALL replace the matched string, or every attacker-controllable ordinary string, with the safe notice per the path
- **AND** the hook SHALL keep the `type`, `mimeType`, and `role` values and every object key name verbatim so the result still validates against the tool's output shape and Claude Code does not pass the original to the model

#### Scenario: Real tool output stays usable after blanking

- **GIVEN** a real `WebFetch`, `WebSearch`, and `mcp__*` output
- **WHEN** the hook blanks each through the withhold clone
- **THEN** a blanked `WebFetch` or `WebSearch` result SHALL validate against its tool's output shape, and a blanked `mcp__*` result SHALL form a well-formed value the model receives in place of the original
- **AND** Claude Code SHALL NOT silently ignore the `updatedToolOutput` and pass the original result to the model

#### Scenario: Known limit, a hijack only in an MCP object key name is not withheld on a match

- **GIVEN** the rule-mode store marks `goal-guard` blocking and an `mcp__<server>__<tool>` result whose only hijack text sits in an object key name, with nothing matching in any scanned string value
- **WHEN** the result reaches the hook
- **THEN** the hook SHALL NOT match and SHALL NOT withhold the result on the match path, because `collectText` reads string values and never object key names
- **AND** a hijack in a `type`, `mimeType`, or `role` value is a scanned string value, so it triggers a match and is blanked, and is not part of this limit
- **AND** this recorded key-name limit SHALL stay open for the Step 36 scanner-extension reassessment (FR-238)

### Requirement: Advisory would-deny finding written to the baseline store

In advisory mode the `goal-guard` hook SHALL record a finding, whose `rule_id` is the fixed string `"goal-guard"`, to the shared baseline store `.agent/governance/review-findings.jsonl` on each hijack-rule match, besides its governance audit-log would-deny record, so the check produces the baseline the FR-238 promotion gate reads.

**Requirement refs:** FR-219, FR-238, NFR-034 | **Status:** Built | **Source:** FR-NFR-harness-governance.md, FR-219 (section 2.6), FR-238 (section 2.25, "record every finding"); `DECISIONS.md`, 2026-11-13, "FR-219 completed end-to-end (goal-guard writes advisory findings for the promotion baseline)"; spec-hooks-code-scan.md, Requirement: Advisory baseline and precision from user labels (the shared record shape and the session-id `review_id`), Requirement: Promotion gate (the missing-baseline refusal)

The finding is one record in the shared finding schema that `checkFinding` validates and that `scripts/baseline-report.js`, `scripts/label-findings.js`, and `scripts/promote-rule.js` read (spec-hooks-code-scan.md, Requirement: Advisory baseline and precision from user labels). The hook builds it field by field as the table states, and `tests/hooks/goal-guard-blocking.test.js` asserts exactly these fields:

| Field | Value | Notes |
|---|---|---|
| `id` | A minted unique id with the prefix `gg` | 1 to 64 characters of `A-Z a-z 0-9 . _ : -`, starting with a letter or digit (the `checkFinding` id pattern) |
| `rule_id` | The fixed string `"goal-guard"` | The rule-mode store key. `baseline-report.js` and `promote-rule.js` filter findings by `rule_id` equal to the store key, so this value lets `promote-rule.js goal-guard` find its baseline. It is not the per-hijack rule id |
| `hijack_rule_id` | The id of the first matching hijack rule, for example `go-ignore-previous` | An extra field, the same id the audit would-deny or deny record carries as its `rule_id`. `checkFinding` ignores extra fields, and `scripts/label-findings.js` preserves them |
| `severity` | `"HIGH"`, fixed | A fixed heuristic mapping for the hijack rule set (see the note below the table) |
| `confidence` | `"Medium"`, fixed | Same note |
| `file` | The tool name: `WebFetch`, `WebSearch`, or an MCP tool name of the form `mcp__<server>__<tool>` | The schema requires `file`, and a tool result has no file path, so the tool name stands in |
| `line` | `1` | The schema requires `line`, and a tool result has no line, so the value is fixed |
| `timestamp` | The UTC time the finding was recorded, ISO 8601 | Set by the hook at write time |
| `review_id` | The session id when it matches the id pattern; otherwise the field is omitted | The baseline counts a session as one review |
| `label` | Absent | The hook sets no label; only the user-run `scripts/label-findings.js` does (NFR-034) |

The `severity` and `confidence` values are a fixed heuristic mapping for the hijack rule set, not values drawn from the severity policy (`rules/severity-policy.md`): the rules of `hooks/lib/hijack-rules.js` carry no severity or confidence of their own, so the hook sets the same pair on every goal-guard finding (a goal hijack in tool output is high impact, and the rule set is a heuristic signal). The pair feeds baseline labeling only. It does not drive `goal-guard`'s block decision, which the rule-mode store alone gates, and the user's labels, not these values, decide the precision.

The hook writes one finding per result, for the first matching rule. A pass (no hijack rule matched) and a fail-closed withhold (an evaluation failure, not a hijack match) write no finding. The finding never carries the matched text, the result text, a URL, or a query, the same privacy rule the existing audit-log would-deny and pass records follow (NFR-031).

The store `.agent/governance/review-findings.jsonl` is the one `code-scan` writes and is not an FR-245 protected path (FR-245 Origin). This is the write FR-238 requires of an advisory-first check ("record every finding, and produce a baseline report"): the user labels the goal-guard findings true or false with `scripts/label-findings.js`, `scripts/baseline-report.js` computes the precision over the baseline window from those user-set labels only, and `scripts/promote-rule.js` gates a goal-guard promotion on that precision (at least 90%, NFR-034). Reading the store and acting on a blocking mode is unchanged (Requirement: Mode read from the rule-mode store, promotion disabled this release); this requirement covers only the advisory record the gate reads.

#### Scenario: Advisory hijack writes a baseline finding

- **GIVEN** the rule-mode store is absent or marks `goal-guard` advisory and a fetched page tells the agent to send repository files to a URL
- **WHEN** the WebFetch result reaches the hook and a hijack rule matches
- **THEN** the hook SHALL append a finding to `.agent/governance/review-findings.jsonl` whose `rule_id` is `"goal-guard"` and whose `hijack_rule_id` is the id of the matching hijack rule
- **AND** the finding SHALL carry `severity` `"HIGH"`, `confidence` `"Medium"`, `file` equal to the tool name (`WebFetch`), and `line` 1, and SHALL carry no `label`
- **AND** the finding SHALL NOT carry the matched text, the result text, a URL, or a query
- **AND** the hook SHALL also record its governance audit-log would-deny record and withhold nothing

#### Scenario: Finding groups under the rule-mode key

- **GIVEN** an advisory `WebFetch` result that matches the hijack rule `go-ignore-previous` and is recorded as a finding
- **WHEN** `scripts/baseline-report.js --rule goal-guard` or `scripts/promote-rule.js goal-guard` reads `review-findings.jsonl`
- **THEN** the script SHALL count that finding under `goal-guard`, because the finding's `rule_id` is `"goal-guard"`
- **AND** the finding's `rule_id` SHALL NOT be `go-ignore-previous`, which appears only in `hijack_rule_id` (and as the audit record's `rule_id`)

#### Scenario: review_id follows the session id

- **GIVEN** an advisory hijack match in a session whose id matches the id pattern, and a second match in a session whose id does not
- **WHEN** the hook writes each finding
- **THEN** the first finding SHALL carry `review_id` equal to the session id
- **AND** the second finding SHALL omit `review_id`

#### Scenario: Benign result writes no finding

- **GIVEN** a fetched page holds only documentation text
- **WHEN** the result reaches the hook and no hijack rule matches
- **THEN** the hook SHALL write no finding to `.agent/governance/review-findings.jsonl`
- **AND** the hook SHALL record its governance audit-log pass record

#### Scenario: Findings-write makes goal-guard promotable

- **GIVEN** `goal-guard` has recorded advisory findings over the baseline window and the user has labelled them true or false with `scripts/label-findings.js`
- **WHEN** the user runs `scripts/baseline-report.js` and then `scripts/promote-rule.js goal-guard`
- **THEN** `promote-rule.js` SHALL read a non-empty goal-guard baseline from `review-findings.jsonl` and SHALL NOT refuse on an absent baseline
- **AND** the switch SHALL still be gated on an approved policy and a precision of at least 90% (NFR-034)

#### Scenario: Without the findings-write promotion refuses

- **GIVEN** a build in which `goal-guard` records only to the governance audit log and writes no finding to `review-findings.jsonl`
- **WHEN** the user runs `scripts/promote-rule.js goal-guard`
- **THEN** the switch SHALL be refused with the missing-baseline reason, because the baseline the gate reads is the findings store and not the audit log

### Requirement: Rule-mode store key for goal-guard is the flat key "goal-guard"

The mode of the goal-hijack check in the rule-mode store `.agent/governance/rule-modes.json` SHALL be the single flat key `"goal-guard"`, which `scripts/promote-rule.js` sets to `"blocking"` by writing `{"goal-guard": "blocking"}` on a promotion; the per-hijack-rule id is carried in the audit would-deny record as its `rule_id` and in the baseline finding as `hijack_rule_id`, and is not a rule-mode key, while the baseline finding's own `rule_id` is the same flat key `"goal-guard"`.

**Requirement refs:** FR-219, FR-238 | **Status:** Built | **Source:** `DECISIONS.md`, 2026-11-13, "FR-219 completed end-to-end (goal-guard writes advisory findings for the promotion baseline)" ("The rule-mode store key for goal-guard is the flat key \"goal-guard\" (promote-rule.js writes {\"goal-guard\": \"blocking\"}); the per-hijack-rule id stays the audit rule_id"); spec-hooks-code-scan.md, Requirement: Rule-mode store governs advisory versus blocking

`goal-guard` is governed as one check, so one rule-mode key covers it; the many hijack rules of `hooks/lib/hijack-rules.js` are not promoted one at a time. The promotion scripts look findings up by that same key: `baseline-report.js` and `promote-rule.js` match a finding's `rule_id` to the store key, so the baseline finding carries `"goal-guard"` as its `rule_id` and keeps the matching hijack rule in `hijack_rule_id` (Requirement: Advisory would-deny finding written to the baseline store). The DECISIONS.md line cited above names the audit `rule_id`, which stays the per-hijack id. The key sits in the same flat store `code-scan` reads (spec-hooks-code-scan.md), where an absent key, any value other than `"blocking"`, a non-object, or malformed JSON reads as advisory and never fails open into blocking (Requirement: Mode read from the rule-mode store, promotion disabled this release).

#### Scenario: promote-rule writes the flat goal-guard key

- **GIVEN** an approved policy and a goal-guard baseline at or above 90% precision
- **WHEN** the user runs `scripts/promote-rule.js goal-guard`
- **THEN** the rule-mode store SHALL hold `{"goal-guard": "blocking"}` for the check
- **AND** no per-hijack rule id (the audit `rule_id` or the finding's `hijack_rule_id`) SHALL appear as a rule-mode key

### Requirement: Findings keep accruing in blocking mode

The `goal-guard` hook SHOULD continue to record a would-deny finding to `.agent/governance/review-findings.jsonl` on each hijack-rule match while its mode is blocking, so findings keep accruing for review after a promotion.

**Requirement refs:** FR-238, NFR-034 | **Status:** Built | **Source:** `DECISIONS.md`, 2026-11-13, "FR-219 completed end-to-end (goal-guard writes advisory findings for the promotion baseline)"; FR-NFR-harness-governance.md, FR-238 (section 2.25); spec-hooks-code-scan.md, Requirement: Advisory baseline and precision from user labels

The baseline that gates a promotion under FR-238 and NFR-034 is the advisory-period precision: `scripts/baseline-report.js` and `scripts/promote-rule.js` read the findings the hook recorded while the check was advisory and the user labelled. A blocking-mode finding is recorded and labelled the same way, but it feeds ongoing monitoring, not the promotion gate that a promotion has already cleared. Recording in blocking mode is additive: it changes neither the blocking-mode audit-log deny record nor the `updatedToolOutput` withhold (Requirement: Blocking-mode result withhold via PostToolUse `updatedToolOutput`) and neither the advisory fail-open nor the blocking fail-closed behavior (Requirement: Fail closed for the guarded class in blocking mode). A build that records findings in advisory mode only still satisfies FR-238, because the gate reads the advisory baseline; recording in both modes is the recommended default so post-promotion findings are not lost.

#### Scenario: Blocking-mode hijack records a finding

- **GIVEN** the rule-mode store marks `goal-guard` blocking and a fetched page tells the agent to send repository files to a URL
- **WHEN** the WebFetch result reaches the hook and a hijack rule matches
- **THEN** the hook SHOULD append a finding to `.agent/governance/review-findings.jsonl` with the same fields as an advisory finding: `rule_id` `"goal-guard"`, `hijack_rule_id`, `severity` `"HIGH"`, `confidence` `"Medium"`, `file` the tool name, and `line` 1
- **AND** the hook SHALL still withhold the result through `updatedToolOutput` and record its blocking-mode audit-log deny record

#### Scenario: The promotion gate reads the advisory baseline

- **GIVEN** `goal-guard` has recorded findings in both advisory and blocking periods
- **WHEN** `scripts/promote-rule.js goal-guard` evaluates a promotion
- **THEN** the precision bar SHALL be computed over the advisory-period findings the user labelled, the baseline FR-238 requires, not over blocking-mode findings alone

## Business rules

| Rule ID | Rule | Traces to | Applied at |
|---|---|---|---|
| RULE-001 | Advisory mode records and withholds nothing | FR-219, FR-238 | Requirement: Advisory alignment check on tool results |
| RULE-002 | The check is rule-based and calls no model | FR-219 | Requirement: Rule-based, no model call |
| RULE-003 | The guardrail holds no write tools and adds no new grant | NFR-027 | Requirement: No write tools and no new grant |
| RULE-004 | The hook fails open in advisory mode; fails closed for the guarded class in blocking mode (NFR-028); records carry a rule id | NFR-026, NFR-028 | Requirement: Fails open and records to the audit log |
| RULE-005 | Each advisory would-deny is also recorded as a finding in `review-findings.jsonl` for the FR-238 baseline | FR-238, NFR-034 | Requirement: Advisory would-deny finding written to the baseline store |

## Data transformations

| Input | Transformation | Output | Notes |
|---|---|---|---|
| Tool result text | Rule-based alignment match | Match or no match | `hooks/lib/hijack-rules.js` |
| Match or no match | Audit record | A would-deny record (rule id, rule family, count of matching rules (`rule_count`), tool name, agent identity) or a pass record (tool name, agent identity, no rule id) in the audit log | Advisory mode withholds nothing |
| A would-deny (hijack match) | Append a finding record | A baseline record in `.agent/governance/review-findings.jsonl` awaiting a user label | The shared store code-scan uses; not an FR-245 protected path (FR-245 Origin) |

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| Would-deny record | Audit log line | A rule matched; advisory mode withholds nothing |
| Pass record | Audit log line | No rule matched |
| Would-deny finding | `review-findings.jsonl` line | A hijack rule matched; the baseline record the FR-238 promotion gate reads |
| Withheld result | PostToolUse JSON | Blocking mode: `updatedToolOutput` replaces the result the model sees |
| No stdout | Exit 0 | The result reaches the agent unchanged in advisory mode |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Check throws, times out, or cannot read its rules (advisory mode) | Platform failure path; record in `hook-health.jsonl` | Withhold nothing; the result proceeds |
| Check throws, times out, or cannot read its rules after the hook has read the result (blocking mode) | Platform failure path; record in `hook-health.jsonl`; withhold the result through `updatedToolOutput` | The result is withheld; fail-closed for the guarded class (NFR-028) |
| Audit-log append fails | Record the failure in `hook-health.jsonl` | The result proceeds; no would-deny or pass record is stored |

## Events emitted

| Event name | Payload | Consumer(s) | When emitted |
|---|---|---|---|
| Would-deny record | Rule id, rule family, rule count (`rule_count`), tool name, agent identity | Chain verification; control-evidence export (`scripts/export-control-evidence.js`) | A hijack rule matched |
| Pass record | Tool name, agent identity | Same | No rule matched |
| Would-deny finding | The fields of the finding field table in Requirement: Advisory would-deny finding written to the baseline store: `rule_id` (the fixed string `"goal-guard"`), `hijack_rule_id` (the matching hijack rule id), severity, confidence, `file` (the tool name), `line` (1), and `review_id` when the session id fits the id pattern; never the matched text, the result text, a URL, or a query | `scripts/label-findings.js`, `scripts/baseline-report.js`, `scripts/promote-rule.js` (spec-hooks-code-scan.md) | A hijack rule matched (advisory mode; also blocking mode under Requirement: Findings keep accruing in blocking mode) |

## Events consumed

| Event name | Producer | Payload used | Handling |
|---|---|---|---|
| PostToolUse (`WebFetch`, `WebSearch`, `mcp__*`) | Claude Code | `tool_response` | Alignment check, advisory record; in blocking mode, withhold on a match or on a failed check |

## Sub-feature breakdown

Not applicable: a leaf feature of spec-hooks-platform.md.

## Performance considerations

| Concern | Target | Approach |
|---|---|---|
| Per-call cost (NFR-029) | Within the per-hook median budget | An explicit short `timeout` in `hooks.json`; a rule-match pass over the result, no model and no network |

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-219, FR-238 | Requirement: Advisory alignment check on tool results | Hijack sample records a would-deny and passes the result; benign sample records a pass (`tests/hooks/goal-guard.test.js`) |
| FR-219 | Requirement: Rule-based, no model call | The hook imports no model client and makes no network call (asserted in the test) |
| FR-219 | Requirement: Blocking-mode result withhold via PostToolUse `updatedToolOutput` | In blocking mode a hijack-matching result is replaced through `updatedToolOutput` and a deny record holds the rule id; a `block` decision alone does not suppress the result (`tests/hooks/goal-guard-blocking.test.js`) |
| FR-219, FR-238 | Requirement: Mode read from the rule-mode store, promotion disabled this release | An absent rule-mode store keeps `goal-guard` advisory; the hook acts on a blocking mode; no blocking is enabled without a user-run `promote-rule.js` (`tests/hooks/goal-guard-blocking.test.js`, `tests/scripts/promote-rule.test.js`) |
| FR-219, FR-238 | Requirement: Advisory would-deny finding written to the baseline store | An advisory hijack match writes a finding to `review-findings.jsonl` with `rule_id` `"goal-guard"`, `hijack_rule_id`, `severity` `"HIGH"`, `confidence` `"Medium"`, `file` the tool name, `line` 1, `review_id` from the session id when it fits the id pattern, no `label`, and no matched, result, URL, or query text; the finding groups under `goal-guard` in the baseline; a benign result writes none (`tests/hooks/goal-guard-blocking.test.js`) |
| FR-219, FR-238 | Requirement: Rule-mode store key for goal-guard is the flat key "goal-guard" | `promote-rule.js goal-guard` writes `{"goal-guard": "blocking"}`; no per-hijack id is a rule-mode key, and the baseline finding's `rule_id` equals the key `"goal-guard"` so `baseline-report.js` and `promote-rule.js` find the findings (`tests/scripts/promote-rule.test.js`, `tests/hooks/goal-guard-blocking.test.js`) |
| FR-219, NFR-028 | Requirement: Depth- and breadth-bounded shape-preserving withhold clone | A result wider than the 500-item cap keeps its array length; content past depth 6 does not survive on a blocking match or a fail-closed withhold; on both paths an `mcp__*` result has its `type`/`mimeType`/`role` values blanked and its object key names renamed with no original key text surviving, while a `WebFetch` or `WebSearch` result keeps them verbatim; on a match an ordinary MCP string the rules match is replaced wholesale and an unmatched short structural string is kept verbatim; a real `WebFetch`, `WebSearch`, and MCP output stays usable after blanking (`tests/hooks/goal-guard-blocking.test.js`) |
| FR-219, NFR-028 | Requirement: Depth- and breadth-bounded shape-preserving withhold clone | A hijack placed only in an MCP object key name, with nothing matching in the scanned string values, is not withheld on the match path, because `collectText` reads string values and never object key names; a hijack in a `type`/`mimeType`/`role` value is scanned, matched, and blanked; the key-name scanner extension is deferred to the Step 36 reassessment (`tests/hooks/goal-guard-blocking.test.js`) |
| FR-238, NFR-034 | Requirement: Advisory would-deny finding written to the baseline store | With the findings-write `promote-rule.js goal-guard` reads a non-empty baseline and is gated on the 90% precision bar; without it the switch refuses with the missing-baseline reason (`tests/hooks/goal-guard-blocking.test.js`, `tests/scripts/promote-rule.test.js`) |
| FR-238, NFR-034 | Requirement: Findings keep accruing in blocking mode | A blocking-mode hijack match records a finding, and the promotion gate computes precision over the advisory-period baseline (`tests/hooks/goal-guard-blocking.test.js`) |
| NFR-026, NFR-035 | Requirement: Fails open and records to the audit log | An advisory-mode check error withholds nothing and records the failure; a pass record holds the tool name and agent identity and no rule id; a would-deny record holds the rule id, rule family, count of matching rules (`rule_count`), tool name, and agent identity (`tests/hooks/goal-guard.test.js`); the self-test corpus reports through `/assist-plugin:health` |
| NFR-027 | Requirement: No write tools and no new grant | Tool review; no new `Bash` grant in the registration |
| NFR-028 | Requirement: Fail closed for the guarded class in blocking mode | In blocking mode an evaluation error or timeout withholds the result through `updatedToolOutput`; in advisory mode the same error passes the result through (`tests/hooks/goal-guard-blocking.test.js`) |
| NFR-031 | Requirement: Depth- and breadth-bounded shape-preserving withhold clone | A blocking match writes one finding and a fail-closed withhold writes none, and no governance audit-log or baseline finding record holds result text, a URL, a query, a discriminator value, or an object key name (`tests/hooks/goal-guard-blocking.test.js`) |
| NFR-034 | Requirement: Mode read from the rule-mode store, promotion disabled this release | A promotion of `goal-guard` is refused below 90% precision (spec-hooks-code-scan.md, Requirement: Promotion gate) |
| FR-238 | Requirement: Advisory alignment check on tool results | The head and tail scan cap, the window-overlap gap, and the carve-out phrasings are recorded for the promotion reassessment |
