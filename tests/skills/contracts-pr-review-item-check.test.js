// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box contract tests for the item check of an inline-comment post (lane-reviewers, FR-373), Code Review Gate fix pass 1,
// finding TI-F8: the sentence of plugins/assist-plugin/skills/do/references/pr-review-flow.md ("Review set and inline comments
// (P14)") that says each inline comment posts as its own Bash command, behind the set check and the item check of its comment
// file, and the item-check command itself run under bash.
//
// Sources: plugins/assist-plugin/skills/do/references/pr-review-flow.md line 413 (the sentence and the command
// `printf '%s  %s\n' '<hash-k>' '<root>/.agent/pr-review/pr-<N>-comment-<k>.json' | sha256sum -c --strict -`) and line 405 (either
// mismatch prints FAILED or exits non-zero, and nothing posts), the shape of tests/skills/contracts-pr-review-set-check.test.js.
// The documents are read as data. The command is extracted from the document, the placeholders are replaced with a real hash and a
// real file, and it runs under bash with no network.
//
// Traceability format: [TI-F8 | pr-review-flow.md:413 | FR-373 | decision 20261223-04].
//
// Run: node --test tests/skills/contracts-pr-review-item-check.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const FLOW = fs.readFileSync(path.join(REPO, "plugins", "assist-plugin", "skills", "do", "references", "pr-review-flow.md"), "utf8");

const scratch = [];
after(() => {
  while (scratch.length > 0) fs.rmSync(scratch.pop(), { recursive: true, force: true });
});

function tag(what) {
  return "[TI-F8 | pr-review-flow.md:413 | FR-373 | decision 20261223-04] " + what;
}

function has(text, needle, message) {
  assert.ok(text.indexOf(needle) !== -1, (message || "missing text") + ": " + needle);
}

const ITEM_CHECK = "printf '%s  %s\\n' '<hash-k>' '<root>/.agent/pr-review/pr-<N>-comment-<k>.json' | sha256sum -c --strict -";

test(tag("the sentence says each inline comment posts as its own Bash command, in <k> order, behind the set check and the item check of its comment file"), () => {
  has(FLOW, "Each inline comment then posts as its own Bash command, in `<k>` order, behind the set check and the item check of its comment file `" + ITEM_CHECK + "`.");
});

test(tag("the set-check paragraph names the item check as sha256sum -c --strict - on the item's own kept hash, and a mismatch posts nothing"), () => {
  has(FLOW, "the item check (`sha256sum -c --strict -` on the item's own kept hash)");
  has(FLOW, "Either mismatch prints `FAILED` or exits non-zero, and nothing posts.");
});

test(tag("the three post forms of the sentence each take the comment file through --input"), () => {
  const inputs = FLOW.split("\n").filter((l) => l.indexOf("Each inline comment then posts as its own Bash command") !== -1);
  assert.strictEqual(inputs.length, 1);
  assert.strictEqual((inputs[0].match(/--input '<root>\/\.agent\/pr-review\/pr-<N>-comment-<k>\.json'/g) || []).length, 3, "gh, Bitbucket Cloud, and Data Center forms");
});

test(tag("no value from the draft appears in a command string"), () => {
  has(FLOW, "No value from the draft appears in a command string: the body and every comment reach the CLI from a file");
});

// ---------------------------------------------------------------------------
// The item check, run under bash
// ---------------------------------------------------------------------------

function haveSha256sum() {
  const res = childProcess.spawnSync("bash", ["-c", "command -v sha256sum"], { encoding: "utf8" });
  return res.status === 0;
}

const SKIP = haveSha256sum() ? false : "sha256sum or bash is not available";

// The command as the document writes it, with the placeholders replaced.
function itemCheckFor(hash, file) {
  const m = /item check of its comment file `(printf [^`]+)`/.exec(FLOW);
  assert.ok(m, "the document holds no item check command");
  return m[1].replace("<hash-k>", hash).replace("<root>/.agent/pr-review/pr-<N>-comment-<k>.json", file);
}

function runCheck(hash, file) {
  return childProcess.spawnSync("bash", ["-c", itemCheckFor(hash, file)], { encoding: "utf8" });
}

function sha(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function commentFile(content) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "item-check-")));
  scratch.push(dir);
  const file = path.join(dir, "pr-7-comment-1.json");
  fs.writeFileSync(file, content);
  return file;
}

const BODY = JSON.stringify({ body: "Rename this variable", path: "src/a.js", line: 3 }) + "\n";

test(tag("the item check exits 0 for the right hash"), { skip: SKIP }, () => {
  const file = commentFile(BODY);
  const res = runCheck(sha(Buffer.from(BODY)), file);
  assert.strictEqual(res.status, 0, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test(tag("the item check exits non-zero after a one-byte change to the file"), { skip: SKIP }, () => {
  const file = commentFile(BODY);
  const hash = sha(Buffer.from(BODY));
  fs.writeFileSync(file, BODY.replace("Rename", "Remame"));
  const res = runCheck(hash, file);
  assert.notStrictEqual(res.status, 0, "a changed file passed the item check: " + res.stdout);
});

test(tag("the item check exits non-zero after one appended byte"), { skip: SKIP }, () => {
  const file = commentFile(BODY);
  const hash = sha(Buffer.from(BODY));
  fs.appendFileSync(file, " ");
  assert.notStrictEqual(runCheck(hash, file).status, 0);
});

test(tag("the item check exits non-zero for the hash of another comment file"), { skip: SKIP }, () => {
  const file = commentFile(BODY);
  assert.notStrictEqual(runCheck(sha(Buffer.from("another comment")), file).status, 0);
});

test(tag("the item check exits non-zero for a missing file"), { skip: SKIP }, () => {
  const file = commentFile(BODY);
  const hash = sha(Buffer.from(BODY));
  fs.rmSync(file);
  assert.notStrictEqual(runCheck(hash, file).status, 0);
});

["", "abc", "g".repeat(64), "A".repeat(64)].forEach((bad) => {
  test(tag("the item check exits non-zero for the malformed kept hash '" + bad.slice(0, 8) + "' (" + bad.length + " characters)"), { skip: SKIP }, () => {
    const file = commentFile(BODY);
    assert.notStrictEqual(runCheck(bad, file).status, 0);
  });
});

test(tag("the item check never passes the hash of a different file just because the name matches: the name is part of the check line"), { skip: SKIP }, () => {
  const a = commentFile(BODY);
  const b = commentFile(BODY + " ");
  assert.strictEqual(runCheck(sha(Buffer.from(BODY)), a).status, 0);
  assert.notStrictEqual(runCheck(sha(Buffer.from(BODY)), b).status, 0);
});
