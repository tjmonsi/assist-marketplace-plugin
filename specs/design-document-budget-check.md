# design-document-budget-check

Design reference for the advisory document-budget check.
Behaviour and scenarios are in [spec-document-budget-check.md](spec-document-budget-check.md); this file holds the algorithm and implementation detail only (FR-324).
A task plan links to this file and does not restate the algorithm (FR-324).

## Contents

- Inputs and outputs
- Token-count algorithm
- Line-count algorithm
- Per-line character algorithm
- Flag assembly and the split decision
- Configuration read and validation
- Later hook form

## Inputs and outputs

Input: one chain document's text, its document kind (`spec`, `design`, or `task-plan`), and the three budgets for that kind.
Output: three flags, each a small record with a kind (`line`, `token`, `per-line-char`), a measured value, the budget, and, for the per-line-char flag, the 1-based line number; plus one boolean `splitRequired` derived from the token flag alone.
The check returns these and withholds nothing; `/do` reads them at the planning gate and never blocks on them (FR-321).

## Token-count algorithm

1. Read the whole document as a UTF-8 string.
2. Count characters with `Array.from(text).length`, so a surrogate-pair character counts once.
3. Estimate tokens as `Math.ceil(charCount / 4)` (FR-321; the NFR-026 and NFR-004 precedent, `docs/requirements/FR-NFR-assist-plugin.md:5944`, `:5941`).
4. Set the token flag when the estimate exceeds the kind's `tokenBudget`.

The estimate counts the whole file, fenced code blocks included, because a long fenced block still costs context.
The figure is labeled an estimate wherever it is reported (FR-321).

## Line-count algorithm

1. Split the text on `\n`.
2. The line count is the number of resulting segments, with a trailing empty segment from a final newline dropped.
3. Set the line flag when the count exceeds the kind's `lineBudget`.

The line flag is informational: it never sets `splitRequired` (FR-321).

## Per-line character algorithm

1. For each line, decide whether it is a Markdown table row: a line whose first non-space character is `|` and that holds at least one more `|`.
2. Skip a table row (NFR-045 exempts a table row from the one-item-per-line rule, so a wide table row is not a long sentence).
3. For each non-table line, measure its character count with `Array.from(line).length`.
4. Set a per-line-char flag for each non-table line whose count exceeds `perLineCharBudget`, carrying the 1-based line number.

A fenced code-block line is measured like any other non-table line; a long data line inside a fence is reported, because the flag is advisory and informs the author, never blocks.

## Flag assembly and the split decision

1. Assemble the line flag, the per-line-char flags, and the token flag.
2. Set `splitRequired = tokenFlag !== null`.
3. The line flag and the per-line-char flags never change `splitRequired` (FR-321).
4. Return the flags and `splitRequired`; `/do` routes the document to a split before review when `splitRequired` is true, and dispatches review in every case (the check blocks nothing).

## Configuration read and validation

1. Read `plugins/assist-plugin/rules/document-budgets.json` with a strict JSON parse.
2. On a read error or a parse error, return a single `config-unreadable` note and no flags, so the gate proceeds (FR-321).
3. Validate that `documents[kind]` holds integer `lineBudget`, `tokenBudget`, and `perLineCharBudget` fields; a missing field for the kind under test is treated as a malformed configuration for that kind and yields the `config-unreadable` note.
4. The file is a committed configuration file at a tracked path outside `.agent/`, not the git-ignored findings artifact of FR-317, so it needs no gitignore exception and FR-253 does not flag it.

## Later hook form

The PreToolUse hook form of FR-322 reuses this algorithm unchanged and adds only the rule-mode read.
It follows the advisory-then-promote path of `code-scan` and `goal-guard`: an absent or malformed rule-mode store `.agent/governance/rule-modes.json` means advisory, and the hook blocks a write only after a user runs `scripts/promote-rule.js` for the rule (FR-322, FR-238 in `FR-NFR-harness-governance.md`).
The hook is added only after the median added cost per write is measured within the NFR-029 budget of 30 ms added per write and 150 ms total per write by the NFR-008 method (NFR-043; `docs/requirements/FR-NFR-assist-plugin.md:6177`).
In blocking mode the hook fails closed for a code-file write it cannot finish checking (NFR-028); in advisory mode it fails open.
