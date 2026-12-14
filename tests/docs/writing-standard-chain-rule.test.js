// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Contract tests for where the one-item-per-line rule for chain documents lives (task plan
// docs/task-plans/task-plan-do-chain-cost-fixes-20261213.md, Steps 8 and 25).
//
// Sources: NFR-045 (new and touched text of a chain document is one sentence or one table row per line; untouched
// text is exempt) and NFR-046 (the rule is not added to rules/writing-standard-compact.md, the block injected at
// session and subagent start) in docs/requirements/FR-NFR-assist-plugin.md, and the C.15 note that the rule has no
// hook detector (the writer and the reviewer check it). The tests read three files as text:
//   - plugins/assist-plugin/rules/writing-standard.md carries the rule (the source of truth);
//   - plugins/assist-plugin/rules/writing-standard-compact.md does not carry it (NFR-046);
//   - plugins/assist-plugin/hooks/lib/prose-rules.js, the prose-gate catalog, does not add it as a tell (NFR-046).
//
// Traceability format: [NFR-NNN | requirement title]. These are document-contract tests, so no spec Scenario index
// applies and no SPEC-NNN id is cited.
//
// Run: node --test tests/docs/writing-standard-chain-rule.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const STANDARD = path.join(PLUGIN, "rules", "writing-standard.md");
const COMPACT = path.join(PLUGIN, "rules", "writing-standard-compact.md");
const PROSE_RULES = path.join(PLUGIN, "hooks", "lib", "prose-rules.js");

const RULE_HEADING = "### One item per line in chain documents";

// Phrases that identify the rule. Any of them in the compact file or the prose-gate catalog is a carried copy.
const RULE_MARKERS = [
  /one item per line/i,
  /one sentence or one table row per line/i,
  /chain document/i,
  /one-item-per-line/i,
  /\bNFR-045\b/,
];

function read(file) {
  return fs.readFileSync(file, "utf8");
}

// The rule section: from its heading to the next heading of the same or a higher level.
function ruleSection() {
  const text = read(STANDARD);
  const start = text.indexOf(RULE_HEADING);
  assert.ok(start !== -1, "writing-standard.md has the heading '" + RULE_HEADING + "'");
  const rest = text.slice(start + RULE_HEADING.length);
  const next = rest.search(/\n#{1,3} /);
  return next === -1 ? rest : rest.slice(0, next);
}

test("writing-standard.md carries the one-item-per-line chain-document rule under its own heading [NFR-045 | One item per line]", () => {
  const text = read(STANDARD);
  const count = text.split(RULE_HEADING).length - 1;
  assert.strictEqual(count, 1, "the heading appears exactly once");
});

test("the rule names the chain documents it covers [NFR-045 | One item per line]", () => {
  const section = ruleSection();
  ["requirements document", "a spec", "a design reference", "a task plan"].forEach((doc) => {
    assert.ok(section.indexOf(doc) !== -1, "the rule names " + doc);
  });
});

test("the rule requires one sentence or one table row per line for new and touched text [NFR-045 | One item per line]", () => {
  const section = ruleSection();
  assert.ok(section.indexOf("New and touched text of a chain document") !== -1);
  assert.ok(section.indexOf("is one sentence or one table row per line") !== -1);
});

test("the rule exempts untouched text and does not require rewriting an existing document [NFR-045 | One item per line]", () => {
  const section = ruleSection();
  assert.ok(section.indexOf("a multi-sentence line the change does not touch is exempt") !== -1);
  assert.ok(section.indexOf("an existing document is not rewritten to meet it") !== -1);
});

test("the rule states it lives in writing-standard.md only and that no hook detects it [NFR-045, NFR-046 | One item per line]", () => {
  const section = ruleSection();
  assert.ok(section.indexOf("It lives in this file only") !== -1);
  assert.ok(section.indexOf("`rules/writing-standard-compact.md`") !== -1, "names the compact file as not carrying it");
  assert.ok(section.indexOf("`hooks/lib/prose-rules.js`") !== -1, "names the prose-gate catalog as not carrying it");
  assert.ok(section.indexOf("no hook detects it") !== -1);
  assert.ok(section.indexOf("the writer and the reviewer check it") !== -1);
});

test("the rule section is itself one sentence per line [NFR-045 | One item per line]", () => {
  // The rule's own text follows the rule it states. A sentence ends in a period, question mark, or exclamation mark
  // followed by a space and a capital letter; a code span or abbreviation inside a line is not a sentence boundary.
  const lines = ruleSection().split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  assert.ok(lines.length >= 4, "the section holds the rule lines");
  lines.forEach((l) => {
    const stripped = l.replace(/`[^`]*`/g, "");
    assert.ok(!/[.?!] [A-Z]/.test(stripped), "one sentence on the line: " + l);
  });
});

test("writing-standard-compact.md does not carry the rule [NFR-046 | Compact block excludes the rule]", () => {
  const text = read(COMPACT);
  RULE_MARKERS.forEach((re) => {
    assert.ok(!re.test(text), "the compact file holds no match for " + re);
  });
  assert.ok(text.indexOf(RULE_HEADING) === -1);
});

test("writing-standard-compact.md is non-empty and still a standard block, so the absence check is meaningful [NFR-046 | Compact block excludes the rule]", () => {
  const text = read(COMPACT);
  assert.ok(text.trim().length > 0);
  assert.ok(/em dash/i.test(text) || /answer first/i.test(text) || /put the answer/i.test(text), "the compact file still holds writing rules");
});

test("prose-rules.js does not add the rule as a prose-gate tell [NFR-046 | Rule not added to the prose hooks]", () => {
  const text = read(PROSE_RULES);
  RULE_MARKERS.forEach((re) => {
    assert.ok(!re.test(text), "the prose-rules catalog holds no match for " + re);
  });
  assert.ok(!/per[- ]line/i.test(text), "no per-line rule in the catalog");
  assert.ok(!/one sentence/i.test(text), "no one-sentence rule in the catalog");
});

test("the prose-rules catalog loads and exports a catalog, so the absence check reads a live module [NFR-046 | Rule not added to the prose hooks]", () => {
  const mod = require(PROSE_RULES);
  assert.ok(mod && typeof mod === "object", "prose-rules.js exports an object");
  assert.ok(Object.keys(mod).length > 0, "the export is not empty");
});
