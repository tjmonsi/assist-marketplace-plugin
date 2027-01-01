// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text contract tests that bind current-state rules of release 1.21.0 to exact sentences and lines. They tighten looser
// assertions in contracts-docsignoff-known-limitations.test.js and contracts-spec-check-prompts.test.js.
//
// Sources: specs/spec-current-state.md (Scenarios "Citation in an instruction file" and "Copy of a tagged document") and
// specs/spec-current-state-checks.md (Scenario "Missing item at sign-off"). The shipped files are prompt text, so the
// tests assert binding strings.
//
// Run: node --test tests/skills/contracts-current-state-round2.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const CURRENT_STATE = "skills/do/references/current-state.md";
const SKILL = "skills/do/SKILL.md";

// Code ticks and bold markers removed, white space collapsed.
function plain(text) {
  return text.replace(/`/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function raw(rel) {
  return fs.readFileSync(path.join(PLUGIN, rel), "utf8");
}

// Lines under `heading` up to the next line that matches `stop`.
function section(rel, heading, stop = /^## /) {
  const lines = raw(rel).split(/\r?\n/);
  const at = lines.indexOf(heading);
  assert.ok(at !== -1, rel + ": heading not found: " + heading);
  let end = at + 1;
  while (end < lines.length && !stop.test(lines[end])) end += 1;
  return lines.slice(at + 1, end);
}

function expectIn(label, lines, sentence) {
  assert.ok(plain(lines.join("\n")).includes(sentence), label + " must state: " + sentence);
}

test("[Missing item at sign-off | spec-current-state-checks | FR-408] the sign-off lists every missing and to-history line with its reason", () => {
  expectIn(
    "current-state.md Loss check",
    section(CURRENT_STATE, "## Loss check"),
    "At sign-off, /do lists every missing and to-history line with its reason."
  );
});

test("[Copy of a tagged document | spec-current-state | FR-416 | KL-47] one warning comes before the first of the two run files", () => {
  const lines = section(CURRENT_STATE, "## Earlier versions");
  expectIn(
    "current-state.md Earlier versions",
    lines,
    "Before /do writes the first of its two run files, the earlier version or the sign-off diff, it gives the user one warning that covers both."
  );
  expectIn(
    "current-state.md Earlier versions",
    lines,
    "The warning names both paths, says both files are untagged, and asks the user to tag them."
  );
});

test("[Copy when the tags cannot be read | spec-current-state | FR-416 | KL-47] an unreadable or malformed profile.json warns, an absent one does not", () => {
  const lines = section(CURRENT_STATE, "## Earlier versions");
  const start = lines.findIndex((l) => l.startsWith("**Tagged documents.**"));
  assert.ok(start !== -1, "current-state.md Earlier versions: Tagged documents paragraph not found");
  const end = lines.indexOf("", start);
  const paragraph = plain(lines.slice(start, end === -1 ? lines.length : end).join("\n"));
  const sentences = paragraph.split(/(?<=\.)\s+/);

  const unreadable = sentences.find(
    (s) => s.includes("profile.json") && /\b(cannot|can't) be read\b/i.test(s) && /\bmalformed\b/i.test(s) && /\bwarn/i.test(s)
  );
  assert.ok(unreadable, "Tagged documents must give the warning when profile.json cannot be read or is malformed");
  assert.match(paragraph, /\btags could not be read\b/i, "the warning must say the tags could not be read");

  const absent = sentences.find(
    (s) => /\b(absent|missing|does not exist|no (profile\.json|file))\b/i.test(s) && /\b(no warning|not warn)/i.test(s)
  );
  assert.ok(absent, "Tagged documents must give no warning when profile.json is absent");
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] current-state.md defines an instruction file in one line", () => {
  const lines = section(CURRENT_STATE, "## Terms").map(plain);
  assert.ok(
    lines.includes("- Instruction file: a CLAUDE.md, CLAUDE.local.md, AGENTS.md, rules, agent, or skill file."),
    "the instruction file definition line is missing"
  );
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] SKILL.md Constraints: the citation write exception leaves out instruction files, code, and tests", () => {
  const hits = section(SKILL, "## Constraints")
    .map(plain)
    .filter((l) => l.includes("finished task plan move"));
  assert.strictEqual(hits.length, 1, "one named write exception line for the plan move");
  assert.match(hits[0], /citation[^,]* in documents other than instruction files, code, and tests, with their history rows/);
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] current-state.md Citations: /do removes or re-points citations in other documents itself", () => {
  expectIn(
    "current-state.md Citations",
    section(CURRENT_STATE, "## Citations"),
    "/do removes or re-points citations in other documents itself"
  );
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] SKILL.md Decompose plans the citation steps for a removed, merged, renamed, or moved item", () => {
  // The general part of Decompose only: it ends at the first subsection.
  const lines = section(SKILL, "## Decompose", /^##/);
  const rule = lines.find(
    (l) => /\bremov/i.test(l) && /\bmerg/i.test(l) && /\brenam/i.test(l) && /\bmov/i.test(l) && /\bcit/i.test(l)
  );
  assert.ok(rule, "general Decompose states no rule for a change that removes, merges, renames, or moves something cited");
  const text = plain(rule);
  assert.match(text, /\bdeveloper(?!-)[^.;]*instruction files?[^.;]*\bcode\b/, "developer takes instruction files and code");
  assert.match(text, /\bdeveloper-tester\b[^.;]*\btests?\b/, "developer-tester takes the tests");
  assert.ok(rule.includes("](references/current-state.md#citations)"), "the rule links to current-state.md#citations");
});

test("[Copy of a tagged document | spec-current-state | FR-416 | KL-47] tagged text going to the history file warns before it may be written", () => {
  const lines = section(CURRENT_STATE, "## Earlier versions");
  expectIn(
    "current-state.md Earlier versions",
    lines,
    "Tagged text at other paths. The same warning also comes before /do has text of a tagged document written or moved to a path without the same tag:"
  );
  expectIn(
    "current-state.md Earlier versions",
    lines,
    "- The history file, which receives removed text: before the first merge, edit, or dispatch that may write it."
  );
});

test("[Copy of a tagged document | spec-current-state | FR-416 | KL-47] a tagged finished plan warns before the move to done/", () => {
  expectIn(
    "current-state.md Earlier versions",
    section(CURRENT_STATE, "## Earlier versions"),
    "- A finished task plan's new path in docs/task-plans/done/: before the mv."
  );
});

test("[Copy of a tagged document | spec-current-state | FR-416] a recorded run-file path counts only directly in .agent/review/ with a before- name", () => {
  expectIn(
    "current-state.md Earlier versions",
    section(CURRENT_STATE, "## Earlier versions"),
    "- A recorded run-file path counts only when the file is directly in <root>/.agent/review/ and its name starts with before-."
  );
});

test("[Copy when the tags cannot be read | spec-current-state | FR-416 | KL-47] a failed classify() command is treated as untagged", () => {
  expectIn(
    "current-state.md Earlier versions",
    section(CURRENT_STATE, "## Earlier versions"),
    "A classify() command that exits non-zero, or prints anything but student-record, PHI, none, or untagged, is treated as untagged."
  );
});
