// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Static check of the Node floor: hooks must load and run on Node 6 (NFR-017; specs/spec-hooks-platform.md,
// Requirement: Entry file and Node version gate). No file under plugins/assist-plugin/hooks/ may use a form that
// Node 6 does not have: a "node:" module specifier, Object.hasOwn, padStart, or padEnd. No file is exempt.
// It reads each hook file as text and runs none of it. It is a text match, so a form in a comment or a string counts.
//
// Run: node --test tests/hooks/node-floor.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const HOOKS = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "hooks");
const TAG = "[spec-hooks-platform, Entry file and Node version gate | NFR-017 | FR-087 | BR-007]";

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((all, entry) => {
    const full = path.join(dir, entry.name);
    return all.concat(entry.isDirectory() ? filesUnder(full) : [full]);
  }, []);
}

// "relative/path:line" for every line of every hook file that matches.
function hits(pattern) {
  const found = [];
  filesUnder(HOOKS).forEach((file) => {
    fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (pattern.test(line)) found.push(path.relative(HOOKS, file).split(path.sep).join("/") + ":" + (i + 1));
    });
  });
  return found.sort();
}

test(TAG + " the scan reads the hook entry files and modules", () => {
  const names = filesUnder(HOOKS).map((f) => path.relative(HOOKS, f).split(path.sep).join("/"));
  assert.ok(names.includes("lib/launch.js"), names.join(", "));
  assert.ok(names.some((name) => name.startsWith("impl/")), names.join(", "));
});

[
  ["a \"node:\" module specifier in require()", /require\(\s*["'`]node:/],
  ["Object.hasOwn()", /Object\.hasOwn\(/],
  ["String padStart()", /\.padStart\(/],
  ["String padEnd()", /\.padEnd\(/],
].forEach(([label, pattern]) => {
  test(TAG + " no hook file uses " + label, () => {
    assert.deepStrictEqual(hits(pattern), []);
  });
});
