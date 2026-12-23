// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the synced blocks of the four lane-reviewers agents (agents/review-defect-depth.md,
// agents/review-test-integrity.md, agents/review-architecture-safety.md, agents/document-reviewer.md), Code Review Gate fix
// pass 1, finding TI-F2. tests/scripts/sync-writing-standard-blocks.test.js covers reviewer, code-reviewer, and qa; this file
// covers the four added targets.
//
// Sources: specs/spec-reviewer-machinery.md, Requirement 33, Scenario "Synced blocks in a lane agent [FR-351]" (lines 850-854:
// GIVEN agents/review-test-integrity.md whose `### Feature-scoped review` block differs from rules/feature-scoped-review.md,
// WHEN sync-writing-standard.js --check runs, THEN it SHALL exit 1 and name the file), the repository CLAUDE.md (--check exits 1
// while a synced block differs or a listed target lacks the heading), and the public interface of the script as documented in
// tests/scripts/sync-writing-standard-blocks.test.js. Every negative case runs a copy of the script inside a temporary copy of
// the plugin tree; no real plugin file changes.
//
// Traceability format: [TI-F2 | spec-reviewer-machinery.md:850-854 | FR-351].
//
// Run: node --test tests/scripts/sync-writing-standard-lane-agents.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const REAL_SCRIPT = path.join(PLUGIN, "scripts", "sync-writing-standard.js");
const LANE_AGENTS = ["review-defect-depth", "review-test-integrity", "review-architecture-safety", "document-reviewer"];
const FEATURE = "### Feature-scoped review";
const FORMAT = "## Finding Format";

function tag(what) {
  return "[TI-F2 | spec-reviewer-machinery.md:850-854 | FR-351] " + what;
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sync-lane-agents-test-"));
after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

let copies = 0;

function copyTree() {
  copies += 1;
  const root = path.join(TMP, "copy-" + copies, "plugins", "assist-plugin");
  fs.mkdirSync(path.join(root, "scripts"), { recursive: true });
  ["rules", "agents", "skills"].forEach((d) => fs.cpSync(path.join(PLUGIN, d), path.join(root, d), { recursive: true }));
  fs.copyFileSync(REAL_SCRIPT, path.join(root, "scripts", "sync-writing-standard.js"));
  return root;
}

function run(root, args) {
  return cp.spawnSync(process.execPath, [path.join(root, "scripts", "sync-writing-standard.js")].concat(args), { cwd: root, encoding: "utf8" });
}

function readIn(root, rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function writeIn(root, rel, text) {
  fs.writeFileSync(path.join(root, rel), text);
}

function insertAfterHeading(root, rel, heading, line) {
  const lines = readIn(root, rel).split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, rel + " has no heading " + heading);
  lines.splice(at + 1, 0, line);
  writeIn(root, rel, lines.join("\n"));
}

function renameHeading(root, rel, heading, renamed) {
  const lines = readIn(root, rel).split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, rel + " has no heading " + heading);
  lines[at] = renamed;
  writeIn(root, rel, lines.join("\n"));
}

function norm(text) {
  return text.replace(/\r/g, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.length > 0);
}

// The body of a heading up to the next heading of the same or a higher level, blank lines dropped.
function blockOf(text, heading) {
  const lines = text.replace(/\r/g, "").split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, "no " + heading);
  const level = /^#+/.exec(heading)[0].length;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i += 1) {
    const m = /^(#+)\s/.exec(lines[i]);
    if (m && m[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(at + 1, end).map((l) => l.trimEnd()).filter((l) => l.length > 0);
}

// ---------------------------------------------------------------------------
// The shipped agents hold the blocks of their sources, line for line
// ---------------------------------------------------------------------------

LANE_AGENTS.forEach((agent) => {
  test(tag(agent + " holds the Finding Format and Feature-scoped review blocks of its sources, line for line"), () => {
    const text = fs.readFileSync(path.join(PLUGIN, "agents", agent + ".md"), "utf8");
    assert.deepStrictEqual(blockOf(text, FORMAT), norm(fs.readFileSync(path.join(PLUGIN, "rules", "reviewer-finding-format.md"), "utf8")), agent + " " + FORMAT + " differs from its source");
    assert.deepStrictEqual(blockOf(text, FEATURE), norm(fs.readFileSync(path.join(PLUGIN, "rules", "feature-scoped-review.md"), "utf8")), agent + " " + FEATURE + " differs from its source");
  });
});

test(tag("--check exits 0 on an untouched copy of the tree, a fair base for the negative cases"), () => {
  const res = run(copyTree(), ["--check"]);
  assert.strictEqual(res.status, 0, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

// ---------------------------------------------------------------------------
// A drifted block in a lane agent: exit 1 and the file is named
// ---------------------------------------------------------------------------

test(tag("the scenario: a drifted Feature-scoped review block in review-test-integrity.md exits 1 and names the file"), () => {
  const root = copyTree();
  const rel = "agents/review-test-integrity.md";
  const before = readIn(root, rel);
  insertAfterHeading(root, rel, FEATURE, "A drifted sentence that the source does not hold.");
  assert.notStrictEqual(readIn(root, rel), before, "the mutation took effect");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.ok((res.stdout + res.stderr).indexOf("review-test-integrity.md") !== -1, "the output does not name the file: " + res.stdout + res.stderr);
});

LANE_AGENTS.forEach((agent) => {
  [FORMAT, FEATURE].forEach((heading) => {
    test(tag("a drifted " + heading + " block in " + agent + ".md exits 1 and names the file"), () => {
      const root = copyTree();
      insertAfterHeading(root, "agents/" + agent + ".md", heading, "A drifted sentence that the source does not hold.");
      const res = run(root, ["--check"]);
      assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
      assert.ok((res.stdout + res.stderr).indexOf(agent + ".md") !== -1, "the output does not name " + agent + ".md: " + res.stdout + res.stderr);
    });
  });

  test(tag(agent + ".md without the Feature-scoped review heading exits 1 and names the file"), () => {
    const root = copyTree();
    renameHeading(root, "agents/" + agent + ".md", FEATURE, "### Feature scoped review");
    const res = run(root, ["--check"]);
    assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
    assert.ok((res.stdout + res.stderr).indexOf(agent + ".md") !== -1, "the output does not name " + agent + ".md: " + res.stdout + res.stderr);
  });
});

test(tag("a drifted lane agent does not name an untouched lane agent"), () => {
  const root = copyTree();
  insertAfterHeading(root, "agents/review-test-integrity.md", FEATURE, "A drifted sentence that the source does not hold.");
  const out = run(root, ["--check"]);
  const text = out.stdout + out.stderr;
  assert.strictEqual(text.indexOf("review-defect-depth.md"), -1, text);
  assert.strictEqual(text.indexOf("document-reviewer.md"), -1, text);
});

// ---------------------------------------------------------------------------
// Fix mode restores a lane agent
// ---------------------------------------------------------------------------

test(tag("without --check the script restores a drifted block of review-test-integrity.md, and --check then exits 0"), () => {
  const root = copyTree();
  const rel = "agents/review-test-integrity.md";
  const original = readIn(root, rel);
  insertAfterHeading(root, rel, FEATURE, "A drifted sentence that the source does not hold.");
  assert.strictEqual(run(root, ["--check"]).status, 1);
  const fix = run(root, []);
  assert.strictEqual(fix.status, 0, "stdout: " + fix.stdout + " stderr: " + fix.stderr);
  assert.strictEqual(readIn(root, rel), original, "the block is back to the source text");
  assert.strictEqual(run(root, ["--check"]).status, 0);
});
