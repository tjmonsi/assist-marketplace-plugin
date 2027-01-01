// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests of check-merge-loss.js and check-change-markers.js: exit 2 prints nothing on stdout, and a closing
// fence may be indented up to 3 columns deeper than the opening fence.
//
// Source: specs/spec-current-state-checks.md (Requirements "Loss check script" and "Marker check script"; FR-408,
// FR-411, NFR-056). No implementation is read. Every fixture is synthetic.
//
// Run: node --test tests/scripts/check-scripts-round2.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SCRIPTS = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts");
const LOSS = path.join(SCRIPTS, "check-merge-loss.js");
const MARKERS = path.join(SCRIPTS, "check-change-markers.js");
const BASIC = ["--before", "before.md", "--after", "after.md"];

const tmpDirs = [];
after(() => tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

// A directory with a .git folder. A file value is an array of lines or a string.
function makeRoot(files) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "round2-")));
  tmpDirs.push(root);
  fs.mkdirSync(path.join(root, ".git"));
  for (const [name, value] of Object.entries(files)) {
    fs.writeFileSync(path.join(root, name), Array.isArray(value) ? value.join("\n") + "\n" : value);
  }
  return root;
}

function run(script, cwd, args) {
  const r = childProcess.spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return { status: r.status, stdout: String(r.stdout), stderr: String(r.stderr) };
}

function assertSilentExit2(r) {
  assert.strictEqual(r.status, 2, "stderr: " + r.stderr.slice(0, 2000));
  assert.ok(r.stderr.trim().length > 0, "the reason is on stderr");
  assert.strictEqual(r.stdout.slice(0, 2000), "", "exit 2 prints nothing on stdout");
}

[
  { label: "no arguments", args: [] },
  { label: "an unknown flag", args: [...BASIC, "--nope"] },
  { label: "a missing --after file", args: ["--before", "before.md", "--after", "gone.md"] },
  { label: "a missing --history file", args: [...BASIC, "--history", "gone.md"] },
].forEach(({ label, args }) => {
  test(`[Loss check script | FR-408, NFR-056] ${label}: exit 2 with an empty stdout`, () => {
    assertSilentExit2(run(LOSS, makeRoot({ "before.md": ["a"], "after.md": ["a"] }), args));
  });
});

test("[Loss check script | FR-408, NFR-056] over the identifier cap: exit 2 with an empty stdout", () => {
  const before = Array(300).fill("**Requirement refs:** FR-1000 to FR-1999");
  assertSilentExit2(run(LOSS, makeRoot({ "before.md": before, "after.md": ["empty"] }), BASIC));
});

[
  { label: "an unknown flag", args: ["--nope"] },
  { label: "a --root that does not exist", args: ["--root", "no-such-dir"] },
  { label: "a named file outside the root after one inside", args: ["--root", ".", "a.md", "../outside.md"] },
].forEach(({ label, args }) => {
  test(`[Marker check script | FR-411, NFR-056] ${label}: exit 2 with an empty stdout`, () => {
    assertSilentExit2(run(MARKERS, makeRoot({ "a.md": ["It was previously so."] }), args));
  });
});

test("[Marker check script | FR-411, NFR-056] over the marker cap: exit 2 with an empty stdout", () => {
  const root = makeRoot({ "a.md": "previously\n".repeat(200001) });
  assertSilentExit2(run(MARKERS, root, ["--root", root]));
});

// The closing fence sits exactly 3 columns deeper than the opening fence.
[
  { label: "an opening fence at column 0", open: "```", close: "   ```" },
  { label: "an opening fence at column 2", open: "  ```", close: "     ```" },
].forEach(({ label, open, close }) => {
  test(`[Loss check script | FR-408] a closing fence 3 columns deeper than ${label} ends the block`, () => {
    const before = [open, "### Requirement: Inside", close, "### Requirement: Outside"];
    const r = run(LOSS, makeRoot({ "before.md": before, "after.md": ["empty"] }), BASIC);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(
      r.stdout,
      "missing requirement before.md:4 Outside\nchecked 1 identifiers: 1 missing, 0 to-history, 0 title-differs\n"
    );
  });

  test(`[Marker check script | FR-411] a closing fence 3 columns deeper than ${label} ends the block`, () => {
    const root = makeRoot({ "a.md": [open, "previously", close, "previously"] });
    const r = run(MARKERS, root, ["--root", root]);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(r.stdout, "previously a.md:4\nchecked 1 files: 1 markers\n");
  });
});
