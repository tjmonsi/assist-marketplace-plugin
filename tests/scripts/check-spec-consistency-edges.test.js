// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Edge cases of plugins/assist-plugin/scripts/check-spec-consistency.js: the size cap at and just over the limit,
// input that is not text, and the no-requirements-json skip line.
//
// Sources: specs/spec-spec-consistency-check.md (FR-396, NFR-053), the config data file, and the script's header
// (usage, output form, exit codes). The logic is not read. Each case builds a synthetic project whose sets the
// script finds under the project root.
//
// Run: node --test tests/scripts/check-spec-consistency-edges.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const CHECK = path.join(PLUGIN, "scripts", "check-spec-consistency.js");
const CONFIG = JSON.parse(fs.readFileSync(path.join(PLUGIN, "scripts", "spec-consistency.config.json"), "utf8"));

const tmpDirs = [];
after(() => tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function makeTree(fileName, content) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "specedge-")));
  tmpDirs.push(root);
  fs.mkdirSync(path.join(root, ".git"));
  const reqDir = path.join(root, "docs", "requirements");
  fs.mkdirSync(reqDir, { recursive: true });
  fs.writeFileSync(path.join(reqDir, fileName), content);
  return { root };
}

const DEMO = JSON.stringify({ requirements: [{ id: "FR-001", status: "Decided" }], open_questions: [] });
const DEMO_FILE = "requirements-demo.json";

function runOn(tree, content) {
  const file = path.join(tree.root, "doc.md");
  fs.writeFileSync(file, content);
  const r = childProcess.spawnSync(process.execPath, [CHECK, "--root", tree.root, file], {
    cwd: tree.root,
    encoding: "utf8",
    timeout: 30000,
  });
  return { status: r.status, stdout: String(r.stdout), stderr: String(r.stderr) };
}

// A text document of exactly `size` bytes.
function textOfSize(size) {
  return ("x".repeat(79) + "\n").repeat(Math.ceil(size / 80)).slice(0, size);
}

test("[spec-spec-consistency-check | FR-396, NFR-053 | TI-02] a document of exactly maxBytes is read and exits 0", () => {
  assert.strictEqual(CONFIG.maxBytes, 5242880);
  const content = textOfSize(5242880);
  assert.strictEqual(Buffer.byteLength(content), 5242880);
  const r = runOn(makeTree(DEMO_FILE, DEMO), content);
  assert.strictEqual(r.status, 0, r.stderr);
});

test("[spec-spec-consistency-check | FR-396, NFR-053 | TI-02] a document one byte over maxBytes exits 2", () => {
  const content = textOfSize(5242881);
  assert.strictEqual(Buffer.byteLength(content), 5242881);
  const r = runOn(makeTree(DEMO_FILE, DEMO), content);
  assert.strictEqual(r.status, 2, r.stdout + r.stderr);
});

test("[spec-spec-consistency-check | FR-396, NFR-053 | TI-05] a document that is not UTF-8 text, or holds NUL, exits 2", () => {
  const tree = makeTree(DEMO_FILE, DEMO);
  assert.strictEqual(runOn(tree, "Cites FR-001.\n").status, 0, "the text form runs");
  [
    Buffer.from([0x46, 0x52, 0xff, 0xfe, 0xc3, 0x28, 0x0a]),
    Buffer.from("Cites FR-001.\u0000\n", "utf8"),
  ].forEach((content) => {
    const r = runOn(tree, content);
    assert.strictEqual(r.status, 2, content.toString("hex") + ": " + r.stdout + r.stderr);
  });
});

test("[spec-spec-consistency-check | FR-396, KL-23 | TI-05] with only a Markdown set, the JSON-backed checks are skipped as no-requirements-json", () => {
  const tree = makeTree("FR-NFR-md.md", "#### 2.1 FR-050: Title\n\n**Statement:** The service SHALL answer.\n");
  const r = runOn(tree, "FR-050 [Decided]\n<!-- spec-check:open-question OQ-1 -->\n");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^skipped check status-mark no-requirements-json$/m);
  assert.match(r.stdout, /^skipped check closed-question no-requirements-json$/m);
});
