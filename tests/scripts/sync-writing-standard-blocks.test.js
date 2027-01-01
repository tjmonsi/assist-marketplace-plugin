// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the synced-block check of plugins/assist-plugin/scripts/sync-writing-standard.js, task plan
// docs/task-plans/done/task-plan-scoped-review-20261215-2256.md, Step 10.
//
// Sources: decisions/20261217-01-scoped-review-synced-reviewer-rules-and-one-anchor-rule.md ("scripts/sync-writing-standard.js
// is extended from one synced block to a table of blocks, so its --check keeps the copies in agents/reviewer.md,
// agents/code-reviewer.md, and agents/qa.md identical; the spec templates' Known limitations guidance is synced the same way"),
// the repository CLAUDE.md ("Run node plugins/assist-plugin/scripts/sync-writing-standard.js --check ... exits 1 while any
// ... block differs; drop --check to fix them"), and the public interface:
//   node sync-writing-standard.js --check   exit 0 when every synced block of every target equals its source; exit 1 when a block
//                                           differs or a listed target lacks the heading; exit 2 on an operational error
//   node sync-writing-standard.js           rewrites each differing block from its source
// The script derives the plugin root from its own location, so every negative case runs a copy of the script inside a temporary
// copy of the plugin tree. A test never changes a real plugin file.
//
// Traceability format: [decision-20261217-01 | scoped-review | sync-writing-standard --check].
//
// Run: node --test tests/scripts/sync-writing-standard-blocks.test.js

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

function tag(what) {
  return "[decision-20261217-01 | scoped-review | sync-writing-standard --check] " + what;
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sync-writing-standard-test-"));
after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

let copies = 0;

// A private copy of the parts of the plugin the script reads: rules, agents, skills, and the script itself.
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

// Insert one line right after the first line equal to the heading.
function insertAfterHeading(root, rel, heading, line) {
  const lines = readIn(root, rel).split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, rel + " has no heading " + heading);
  lines.splice(at + 1, 0, line);
  writeIn(root, rel, lines.join("\n"));
}

// Rename the first line equal to the heading, so the target no longer holds it.
function renameHeading(root, rel, heading, renamed) {
  const lines = readIn(root, rel).split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, rel + " has no heading " + heading);
  lines[at] = renamed;
  writeIn(root, rel, lines.join("\n"));
}

// ---------------------------------------------------------------------------
// The current tree
// ---------------------------------------------------------------------------

test(tag("--check exits 0 on the current tree"), () => {
  const res = cp.spawnSync(process.execPath, [REAL_SCRIPT, "--check"], { cwd: REPO, encoding: "utf8" });
  assert.strictEqual(res.status, 0, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 0 on an untouched copy of the tree, so the copy is a fair base for the negative cases"), () => {
  const root = copyTree();
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 0, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("the canonical rule files of the synced blocks exist under rules/"), () => {
  ["reviewer-finding-format.md", "feature-scoped-review.md", "known-limitations-section.md", "known-limitations-requirements.md", "writing-standard-compact.md"].forEach((f) => {
    assert.ok(fs.existsSync(path.join(PLUGIN, "rules", f)), "rules/" + f);
  });
});

test(tag("each reviewer agent holds the Finding Format and Feature-scoped review blocks of its source, line for line"), () => {
  const norm = (t) => t.replace(/\r/g, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.length > 0);
  const sources = {
    "## Finding Format": norm(fs.readFileSync(path.join(PLUGIN, "rules", "reviewer-finding-format.md"), "utf8")),
    "### Feature-scoped review": norm(fs.readFileSync(path.join(PLUGIN, "rules", "feature-scoped-review.md"), "utf8")),
  };
  ["reviewer", "code-reviewer", "qa"].forEach((agent) => {
    const text = fs.readFileSync(path.join(PLUGIN, "agents", agent + ".md"), "utf8");
    Object.keys(sources).forEach((heading) => {
      const lines = text.replace(/\r/g, "").split("\n");
      const at = lines.findIndex((l) => l.trim() === heading);
      assert.ok(at !== -1, agent + " has no " + heading);
      // The block is the heading's body up to the next heading; the source lines appear in it in order.
      let end = lines.length;
      const level = /^#+/.exec(heading)[0].length;
      for (let i = at + 1; i < lines.length; i += 1) {
        const m = /^(#+)\s/.exec(lines[i]);
        if (m && m[1].length <= level) {
          end = i;
          break;
        }
      }
      const body = lines.slice(at + 1, end).map((l) => l.trimEnd()).filter((l) => l.length > 0);
      assert.deepStrictEqual(body, sources[heading], agent + " " + heading + " differs from its source");
    });
  });
});

// ---------------------------------------------------------------------------
// A synced block differs from its source: --check exits 1
// ---------------------------------------------------------------------------

test(tag("--check exits 1 when the Finding Format block of agents/code-reviewer.md differs from its source"), () => {
  const root = copyTree();
  const before = readIn(root, "agents/code-reviewer.md");
  insertAfterHeading(root, "agents/code-reviewer.md", "## Finding Format", "A drifted sentence that the source does not hold.");
  assert.notStrictEqual(readIn(root, "agents/code-reviewer.md"), before, "the mutation took effect");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when the Feature-scoped review block of agents/qa.md differs from its source"), () => {
  const root = copyTree();
  insertAfterHeading(root, "agents/qa.md", "### Feature-scoped review", "A drifted sentence that the source does not hold.");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when the Feature-scoped review block of agents/reviewer.md differs from its source"), () => {
  const root = copyTree();
  insertAfterHeading(root, "agents/reviewer.md", "### Feature-scoped review", "A drifted sentence that the source does not hold.");
  assert.strictEqual(run(root, ["--check"]).status, 1);
});

test(tag("--check exits 1 when a source rule file changes and the targets still hold the old text"), () => {
  const root = copyTree();
  const rel = "rules/reviewer-finding-format.md";
  writeIn(root, rel, readIn(root, rel) + "\nA new sentence in the source that no target holds yet.\n");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when the Known limitations block of a spec template differs from its source"), () => {
  const root = copyTree();
  const rel = "skills/spec-from-requirements/references/templates/general.md";
  insertAfterHeading(root, rel, "## Known limitations", "A drifted sentence that the source does not hold.");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when the Known limitations block of the requirements template differs from its source"), () => {
  const root = copyTree();
  const rel = "skills/gather-requirements/references/fr-nfr-template.md";
  insertAfterHeading(root, rel, "#### Known limitations", "A drifted sentence that the source does not hold.");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

// ---------------------------------------------------------------------------
// A listed target lacks the heading: --check exits 1
// ---------------------------------------------------------------------------

test(tag("--check exits 1 when a listed reviewer agent lacks the Feature-scoped review heading"), () => {
  const root = copyTree();
  renameHeading(root, "agents/qa.md", "### Feature-scoped review", "### Feature scoped review");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when a listed reviewer agent lacks the Finding Format heading"), () => {
  const root = copyTree();
  renameHeading(root, "agents/code-reviewer.md", "## Finding Format", "## Finding Formats");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when a listed spec template lacks the Known limitations heading"), () => {
  const root = copyTree();
  renameHeading(root, "skills/spec-from-requirements/references/templates/ui-ux-design.md", "## Known limitations", "## Known limits");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("--check exits 1 when the requirements template lacks the Known limitations heading"), () => {
  const root = copyTree();
  renameHeading(root, "skills/gather-requirements/references/fr-nfr-template.md", "#### Known limitations", "#### Known limits");
  const res = run(root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

// ---------------------------------------------------------------------------
// Fix mode: dropping --check rewrites each differing block from its source
// ---------------------------------------------------------------------------

test(tag("without --check the script restores a drifted block, and --check then exits 0"), () => {
  const root = copyTree();
  const rel = "agents/code-reviewer.md";
  const original = readIn(root, rel);
  insertAfterHeading(root, rel, "## Finding Format", "A drifted sentence that the source does not hold.");
  assert.strictEqual(run(root, ["--check"]).status, 1);
  const fix = run(root, []);
  assert.strictEqual(fix.status, 0, "stdout: " + fix.stdout + " stderr: " + fix.stderr);
  assert.strictEqual(readIn(root, rel), original, "the block is back to the source text");
  assert.strictEqual(run(root, ["--check"]).status, 0);
});

test(tag("without --check the script leaves a target that lacks the heading alone, and --check still exits 1"), () => {
  const root = copyTree();
  renameHeading(root, "agents/qa.md", "### Feature-scoped review", "### Feature scoped review");
  const renamed = readIn(root, "agents/qa.md");
  run(root, []);
  assert.strictEqual(readIn(root, "agents/qa.md"), renamed, "no block is invented in a target that lacks the heading");
  assert.strictEqual(run(root, ["--check"]).status, 1);
});

test(tag("running --check changes no file of the copy"), () => {
  const root = copyTree();
  insertAfterHeading(root, "agents/reviewer.md", "## Finding Format", "A drifted sentence that the source does not hold.");
  const before = readIn(root, "agents/reviewer.md");
  run(root, ["--check"]);
  assert.strictEqual(readIn(root, "agents/reviewer.md"), before);
});
