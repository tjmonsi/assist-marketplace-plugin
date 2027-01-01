// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the symlink refusal of plugins/assist-plugin/scripts/sync-writing-standard.js, code review
// finding C-1 of the scoped-review plan (docs/task-plans/done/task-plan-scoped-review-20261215-2256.md).
//
// Sources: decisions/20261217-01-scoped-review-synced-reviewer-rules-and-one-anchor-rule.md, the repository CLAUDE.md
// ("exits 1 while any ... block differs"), and the public interface:
//   node sync-writing-standard.js --check   exit 1 when it refuses to use a path
//   node sync-writing-standard.js           the write run; it must refuse a symlinked source or target and write nothing
// The script derives the plugin root from its own location, so each case runs a copy of the script inside a temporary copy of
// the plugin tree, as tests/scripts/sync-writing-standard-blocks.test.js does. A test never changes a real plugin file.
//
// Traceability format: [decision-20261217-01 | scoped-review | sync-writing-standard symlink refusal].
//
// Run: node --test tests/scripts/sync-writing-standard-symlink.test.js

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
  return "[decision-20261217-01 | scoped-review | sync-writing-standard symlink refusal] " + what;
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sync-writing-standard-symlink-"));
after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

let copies = 0;

function copyTree() {
  copies += 1;
  const base = path.join(TMP, "copy-" + copies);
  const root = path.join(base, "plugins", "assist-plugin");
  fs.mkdirSync(path.join(root, "scripts"), { recursive: true });
  ["rules", "agents", "skills"].forEach((d) => fs.cpSync(path.join(PLUGIN, d), path.join(root, d), { recursive: true }));
  fs.copyFileSync(REAL_SCRIPT, path.join(root, "scripts", "sync-writing-standard.js"));
  fs.mkdirSync(path.join(base, "outside"), { recursive: true });
  return { root: root, outside: path.join(base, "outside") };
}

function run(root, args) {
  return cp.spawnSync(process.execPath, [path.join(root, "scripts", "sync-writing-standard.js")].concat(args), { cwd: root, encoding: "utf8" });
}

// Move the file at rel to a path outside the tree and leave a symlink in its place. Returns the real path.
function symlinkOut(env, rel) {
  const link = path.join(env.root, rel);
  const real = path.join(env.outside, rel.replace(/[\\/]/g, "_"));
  fs.copyFileSync(link, real);
  fs.rmSync(link);
  fs.symlinkSync(real, link);
  assert.ok(fs.lstatSync(link).isSymbolicLink(), rel + " is a symlink");
  return real;
}

function insertAfterHeading(file, heading, line) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const at = lines.findIndex((l) => l.trim() === heading);
  assert.ok(at !== -1, file + " has no heading " + heading);
  lines.splice(at + 1, 0, line);
  fs.writeFileSync(file, lines.join("\n"));
}

// ---------------------------------------------------------------------------
// A symlinked source rule file
// ---------------------------------------------------------------------------

test(tag("--check exits 1 when a source rule file is a symlink"), () => {
  const env = copyTree();
  symlinkOut(env, "rules/reviewer-finding-format.md");
  const res = run(env.root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("the write run exits 1 when a source rule file is a symlink, and writes no target"), () => {
  const env = copyTree();
  symlinkOut(env, "rules/reviewer-finding-format.md");
  // Drift a target so a write would have work to do if the source were accepted.
  const target = path.join(env.root, "agents", "qa.md");
  insertAfterHeading(target, "## Finding Format", "A drifted sentence that the source does not hold.");
  const before = fs.readFileSync(target, "utf8");
  const res = run(env.root, []);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.strictEqual(fs.readFileSync(target, "utf8"), before, "the target was not written");
});

// ---------------------------------------------------------------------------
// A symlinked target file
// ---------------------------------------------------------------------------

test(tag("--check exits 1 when a target file is a symlink"), () => {
  const env = copyTree();
  symlinkOut(env, "agents/qa.md");
  const res = run(env.root, ["--check"]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("the write run exits 1 when a target file is a symlink, and the file behind the link is unchanged"), () => {
  const env = copyTree();
  const real = symlinkOut(env, "agents/qa.md");
  // Drift the content behind the link so a write would change it if the script followed the link.
  insertAfterHeading(real, "## Finding Format", "A drifted sentence that the source does not hold.");
  const before = fs.readFileSync(real, "utf8");
  const res = run(env.root, []);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.strictEqual(fs.readFileSync(real, "utf8"), before, "the file behind the symlink was not written");
  assert.ok(fs.lstatSync(path.join(env.root, "agents", "qa.md")).isSymbolicLink(), "the symlink was not replaced by a file");
});
