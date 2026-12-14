// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Contract tests for the /do skill's wiring of the advisory document-budget check into the Planning Document Review
// Gate (task plan docs/task-plans/task-plan-do-chain-cost-fixes-20261213.md, Steps 15 and 22). The tests read
// skills/do/references/review-protocol.md and assert that its Planning Document Review Gate section states the
// contract. They run no command and read no script.
//
// Sources: specs/spec-document-budget-check.md (Requirements: Document-budget check runs inside the planning gate and
// never blocks; The token budget routes a document to a split before review; The hook form follows measurement and
// promotion; A missing or malformed configuration blocks nothing) and the requirements FR-321, FR-322, FR-060,
// FR-055, NFR-029, NFR-043, NFR-044 in docs/requirements/FR-NFR-assist-plugin.md.
//
// Traceability format: [AC-N | spec file Requirement | FR/NFR ids]. The spec carries no SPEC-NNN id, so it is cited
// by file name. AC-N is the position of the Scenario inside its Requirement in the spec. A case with no Scenario of
// its own carries the Requirement name in place of an AC number.
//
// Run: node --test tests/skills/contracts-do-document-budget.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const REVIEW_PROTOCOL = path.join(PLUGIN, "skills", "do", "references", "review-protocol.md");

const SPEC = "spec-document-budget-check.md";
const R_RUNS = SPEC + " Requirement: Document-budget check runs inside the planning gate and never blocks";
const R_SPLIT = SPEC + " Requirement: The token budget routes a document to a split before review";
const R_CONFIG = SPEC + " Requirement: A missing or malformed configuration blocks nothing";
const R_HOOK = SPEC + " Requirement: The hook form follows measurement and promotion";

const GATE_HEADING = "### Planning Document Review Gate";
const CHECK_LABEL = "**Document-budget check (advisory).**";

function readProtocol() {
  return fs.readFileSync(REVIEW_PROTOCOL, "utf8");
}

// The text from the Planning Document Review Gate heading to the next heading of the same or a higher level.
function gateSection() {
  const text = readProtocol();
  const start = text.indexOf(GATE_HEADING);
  assert.ok(start !== -1, "review-protocol.md has the heading '" + GATE_HEADING + "'");
  const rest = text.slice(start + GATE_HEADING.length);
  const next = rest.search(/\n#{1,3} /);
  return next === -1 ? rest : rest.slice(0, next);
}

// The lines of the document-budget paragraph: from its label to the end of the gate section.
function checkLines() {
  const section = gateSection();
  const at = section.indexOf(CHECK_LABEL);
  assert.ok(at !== -1, "the gate section holds the paragraph label " + CHECK_LABEL);
  return section.slice(at).split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
}

function lineHolding(lines, fragment) {
  const hit = lines.find((l) => l.indexOf(fragment) !== -1);
  assert.ok(hit, "a line holds: " + fragment);
  return hit;
}

test("the Planning Document Review Gate section holds the advisory document-budget check [AC-1 | " + R_RUNS + " | FR-321, FR-060]", () => {
  const section = gateSection();
  assert.ok(section.indexOf(CHECK_LABEL) !== -1);
  assert.ok(section.indexOf("Triggered by:") !== -1, "the check sits inside the gate, not in a separate section");
});

test("the gate runs the check on each spec, design reference, and task plan before it dispatches reviewers [AC-1 | " + R_RUNS + " | FR-321, FR-060]", () => {
  const line = lineHolding(checkLines(), "The gate runs the document-budget check on each spec, design reference, and task plan");
  assert.ok(line.indexOf("before it dispatches reviewers") !== -1, line);
});

test("the command names the script and the three document kinds [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const line = lineHolding(checkLines(), "Command:");
  assert.ok(line.indexOf("scripts/check-document-budget.js") !== -1, line);
  assert.ok(line.indexOf("--kind <spec|design|task-plan>") !== -1, line);
  assert.ok(line.indexOf("${CLAUDE_PLUGIN_ROOT}") !== -1, "the script path resolves from the plugin root: " + line);
});

test("the kind is chosen by path, and other paths are not checked [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const lines = checkLines();
  const kind = lineHolding(lines, "Kind by path:");
  assert.ok(kind.indexOf("`specs/design-*.md` is `design`") !== -1, kind);
  assert.ok(kind.indexOf("other `specs/spec-*.md` is `spec`") !== -1, kind);
  assert.ok(kind.indexOf("`docs/task-plans/task-plan-*.md` is `task-plan`") !== -1, kind);
  const other = lineHolding(lines, "A requirements document or any other path has no budget kind and is not checked.");
  assert.ok(other.length > 0);
});

test("the budgets are read from the plugin root, never the repository root [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const line = lineHolding(checkLines(), "rules/document-budgets.json");
  assert.ok(line.indexOf("plugin root") !== -1, line);
  assert.ok(line.indexOf("never from the repository root") !== -1, line);
});

test("the check is advisory: it never blocks the gate, clears the gate, changes a step Status, or changes the two-approval rule [AC-1 | " + R_RUNS + " | FR-321, FR-055, NFR-044]", () => {
  const lines = checkLines();
  const line = lineHolding(lines, "The check is advisory:");
  assert.ok(
    line.indexOf("it never blocks the gate, clears the gate, changes a step Status, or changes the two-approval rule") !== -1,
    line
  );
  assert.ok(line.indexOf("it is reported") !== -1, "an advisory result is reported: " + line);
});

test("only a token flag routes the document to a split before review [AC-1 | " + R_SPLIT + " | FR-321]", () => {
  const line = lineHolding(checkLines(), "A token flag");
  assert.ok(line.indexOf("characters divided by 4") !== -1, "the token figure is stated as an estimate: " + line);
  assert.ok(line.indexOf("estimate") !== -1, line);
  assert.ok(line.indexOf("route the document to a split before review") !== -1, line);
});

test("a line flag and a per-line character flag are reported only and trigger no split [AC-2 | " + R_SPLIT + " | FR-321]", () => {
  const line = lineHolding(checkLines(), "A line flag and a per-line character flag");
  assert.ok(line.indexOf("reported only") !== -1, line);
  assert.ok(line.indexOf("trigger no split") !== -1, line);
});

test("no flag other than the token flag mentions a split, so the split route is stated once [AC-2 | " + R_SPLIT + " | FR-321]", () => {
  const lines = checkLines();
  const splitLines = lines.filter((l) => /\bsplit\b/.test(l));
  // One line routes the token flag to a split; one line says the line and per-line flags trigger none.
  assert.strictEqual(splitLines.length, 2, splitLines.join(" || "));
});

test("a config-unreadable note blocks nothing and the gate proceeds [AC-1 | " + R_CONFIG + " | FR-321, NFR-029]", () => {
  const line = lineHolding(checkLines(), "`config-unreadable`");
  assert.ok(line.indexOf("blocks nothing") !== -1, line);
  assert.ok(line.indexOf("the gate proceeds") !== -1, line);
});

test("exit 2 is an operational error reported without blocking [AC-1 | " + R_CONFIG + " | FR-321, NFR-035]", () => {
  const line = lineHolding(checkLines(), "Exit 2");
  assert.ok(line.indexOf("operational error") !== -1, line);
  assert.ok(line.indexOf("without blocking") !== -1, line);
});

test("no PreToolUse hook form of the check exists yet, and FR-322 and NFR-043 gate a later one [AC-1 | " + R_HOOK + " | FR-322, NFR-029, NFR-043]", () => {
  const line = lineHolding(checkLines(), "No PreToolUse hook form of this check exists");
  assert.ok(line.indexOf("FR-322") !== -1, line);
  assert.ok(line.indexOf("NFR-043") !== -1, line);
  assert.ok(line.indexOf("NFR-029") !== -1, line);
  assert.ok(line.indexOf("measured cost") !== -1, line);
  assert.ok(line.indexOf("scripts/promote-rule.js") !== -1, line);
});

test("the review protocol carries the document-budget paragraph once, not in another gate [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const text = readProtocol();
  const count = text.split(CHECK_LABEL).length - 1;
  assert.strictEqual(count, 1);
});

test("no hook registration names the document-budget check, so no hook form ships this release [AC-1 | " + R_HOOK + " | FR-322, NFR-043]", () => {
  const hooksJson = fs.readFileSync(path.join(PLUGIN, "hooks", "hooks.json"), "utf8");
  assert.ok(hooksJson.indexOf("document-budget") === -1, "hooks.json does not register the check");
  const hooksDir = path.join(PLUGIN, "hooks");
  const offenders = [];
  (function scan(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) scan(p);
      else if (e.isFile() && /\.(js|json|md)$/.test(e.name) && fs.readFileSync(p, "utf8").indexOf("document-budget") !== -1) offenders.push(p);
    });
  })(hooksDir);
  assert.deepStrictEqual(offenders, []);
});
