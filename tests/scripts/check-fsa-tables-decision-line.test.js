// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the decision-record advice line of plugins/assist-plugin/scripts/check-fsa-tables.js, task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6 (release 1.18.1). These cases run against the real
// markdown tables of the plugin and force each drift through a code-side override appended to a scratch copy, so they stand
// beside tests/scripts/check-fsa-tables.test.js, which builds its own markdown fixtures.
//
// Sources: specs/spec-hooks-fsa-table-check.md (Change Log 2026-12-23 (approval records), MODIFIED Requirement: Protected path
// drift check, Scenarios Extra protected file and New protected file in the markdown; Traceability added), docs/requirements/
// FR-NFR-harness-governance.md (NFR-036, D-2), docs/requirements/FR-NFR-assist-plugin.md (FR-128, NFR-047). The spec carries no
// SPEC-NNN id, so it is cited by file name.
//
// Traceability format: [Scenario | spec section | FR/NFR ids].
//
// Contract used: `node scripts/check-fsa-tables.js --check` exits 0 while the code and the markdown agree and exits 1 on drift.
// For a code-only protected file, and for any TASK_PLAN_GLOB drift, it prints the decision-record line indented by 6 spaces
// after that comparison's problems; a markdown-only value prints none. The line adds no problem to the difference count and
// the script reads neither decisions/ nor DECISIONS.md.
//
// The script resolves its plugin root from __dirname, so each case runs a scratch copy of plugins/assist-plugin. The test
// appends code to the copy's hooks/lib/fsa-paths.js and never touches the real tree.
//
// Run: node --test tests/scripts/check-fsa-tables-decision-line.test.js

"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const PATHS_FILE = "hooks/lib/fsa-paths.js";

const SPEC = "spec-hooks-fsa-table-check.md Change Log 2026-12-23, MODIFIED Requirement: Protected path drift check";
const DECISION =
  "this write guard change needs a user decision recorded in a decisions/ file or a DECISIONS.md entry before lib/fsa-paths.js follows the markdown";
const OLD_DECISION = "recorded in DECISIONS.md before lib/fsa-paths.js";

let scratchRoot;
let copy;
let pristinePaths;

before(() => {
  pristinePaths = fs.readFileSync(path.join(PLUGIN, PATHS_FILE), "utf8");
  scratchRoot = fs.mkdtempSync(path.join(os.tmpdir(), "fsa-decision-line-"));
  copy = path.join(scratchRoot, "assist-plugin");
  fs.cpSync(PLUGIN, copy, {
    recursive: true,
    filter: (src) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(src),
  });
});

after(() => {
  if (scratchRoot) fs.rmSync(scratchRoot, { recursive: true, force: true });
});

// Appends code to the copied fsa-paths.js; `body` runs with `base` bound to the pristine exports and returns the overrides.
function override(body) {
  fs.writeFileSync(
    path.join(copy, PATHS_FILE),
    pristinePaths + "\n;(function () {\n  var base = module.exports;\n  var over = (function () {\n" + body + "\n  })();\n  module.exports = Object.assign({}, base, over);\n})();\n"
  );
}

function run() {
  const r = childProcess.spawnSync(process.execPath, [path.join(copy, "scripts", "check-fsa-tables.js"), "--check"], {
    cwd: scratchRoot,
    encoding: "utf8",
    timeout: 60000,
  });
  assert.strictEqual(r.error, undefined, "spawn failed: " + (r.error && r.error.message));
  return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "" };
}

function decisionLines(stdout) {
  return stdout.split("\n").filter((l) => l === "      " + DECISION);
}

test("[baseline | " + SPEC + " | FR-128 | NFR-021] with no override the real tables are in sync: exit 0 and no decision-record line", () => {
  override("return {};");
  const r = run();
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.strictEqual(decisionLines(r.stdout).length, 0, r.stdout);
});

test("[Scenario: Extra protected file | " + SPEC + " | FR-128 | NFR-036] a code-only protected file prints the decision-record line naming decisions/ and DECISIONS.md, exit 1", () => {
  override("return { PROTECTED_FILES: base.PROTECTED_FILES.concat(['ROADMAP.md']) };");
  const r = run();
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.ok(r.stdout.indexOf("PROTECTED_FILES: ROADMAP.md is in lib/fsa-paths.js only") !== -1, r.stdout);
  assert.strictEqual(decisionLines(r.stdout).length, 1, "the line prints once, indented 6 spaces\n" + r.stdout);
  assert.ok(r.stdout.indexOf(OLD_DECISION) === -1, "the old DECISIONS.md-only advice is gone\n" + r.stdout);
});

test("[Scenario: Extra protected file (count) | " + SPEC + " | FR-128] the decision-record line adds no problem to the difference count", () => {
  override("return { PROTECTED_FILES: base.PROTECTED_FILES.concat(['ROADMAP.md']) };");
  const r = run();
  const last = r.stdout.split("\n").filter((l) => l.trim() !== "").pop();
  assert.match(last, /^1 difference\(s\) between lib and the markdown\./);
});

test("[Scenario: Task-plan glob drift | " + SPEC + " | FR-127 | NFR-036] a drifted TASK_PLAN_GLOB prints the decision-record line", () => {
  override("return { TASK_PLAN_GLOB: 'plan-*.md' };");
  const r = run();
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.ok(decisionLines(r.stdout).length >= 1, "the decision-record line prints for a glob drift\n" + r.stdout);
  assert.ok(r.stdout.indexOf(OLD_DECISION) === -1, r.stdout);
});

test("[Scenario: New protected file in the markdown | " + SPEC + " | FR-128 | NFR-036] a markdown-only value exits 1 and prints no decision-record line", () => {
  // The code drops a file the markdown lists, so the file is "in the markdown only".
  override("return { PROTECTED_FILES: base.PROTECTED_FILES.filter(function (f) { return f !== 'DECISIONS.md'; }) };");
  const r = run();
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.ok(r.stdout.indexOf("PROTECTED_FILES: DECISIONS.md is in the markdown only") !== -1, r.stdout);
  assert.strictEqual(decisionLines(r.stdout).length, 0, "no decision-record line\n" + r.stdout);
  assert.ok(r.stdout.indexOf("decisions/ file or a DECISIONS.md entry") === -1, r.stdout);
});

test("[Scenario: script reads neither source | " + SPEC + " | NFR-047] a project DECISIONS.md or decisions/ folder beside the copy changes nothing", () => {
  override("return { PROTECTED_FILES: base.PROTECTED_FILES.concat(['ROADMAP.md']) };");
  const before = run();
  fs.writeFileSync(path.join(scratchRoot, "DECISIONS.md"), "# Decisions\n\n## 2026-12-23: Approve ROADMAP.md as protected\n");
  fs.mkdirSync(path.join(scratchRoot, "decisions"), { recursive: true });
  fs.writeFileSync(path.join(scratchRoot, "decisions", "20261223-01-roadmap-protected.md"), "# Approve ROADMAP.md as protected\n");
  const after = run();
  assert.strictEqual(after.status, before.status);
  assert.strictEqual(after.stdout, before.stdout);
});
