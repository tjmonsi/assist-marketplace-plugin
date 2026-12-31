// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box timing tests for plugins/assist-plugin/scripts/check-requirements-consistency.js.
//
// Source: specs/spec-requirements-consistency-check.md (FR-375, FR-376, NFR-053). The spec states no time bound; the
// 15 s limit per run and the input sizes (about 1 to 4 MB per file) come from the task request. Each input is shaped so
// that an implementation that rescans earlier items or lines for every new one does not finish in time. The script
// runs as a child process; its logic is never read. The spec says nothing about duplicate IDs, so the duplicate cases
// assert only the exit code and the JSON drift lines.
//
// Traceability format: [AC-N | spec Requirement | FR/NFR ids]. AC-N is the position of the Scenario in its Requirement.
//
// Run: node --test tests/scripts/check-requirements-consistency-speed.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHECK = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts", "check-requirements-consistency.js");
const COMPARES = "spec-requirements-consistency-check.md Requirement: compares a requirements set per ID";
const LIMIT_MS = 15000;
const CITATION = /[^\s:()]+\.(?:md|json):\d+/;

const tmpDirs = [];
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

const HEADER = [
  "## Demo: Functional and Non-Functional Requirements",
  "",
  "**Version:** 1.0",
  "**Date:** 2026-12-30",
  "**Status:** DRAFT",
  "",
  "### 2. Functional requirements",
  "",
  "| ID | Requirement | Traces to | Priority | Status | Acceptance criteria |",
  "|----|-------------|-----------|----------|--------|---------------------|",
].join("\n");

const URD = [
  "## Demo: User Requirements Document",
  "",
  "### 3. User requirements",
  "",
  "| ID | Requirement | Stakeholder | Traces to | Priority |",
  "|----|-------------|-------------|-----------|----------|",
  "| UR-001 | The buyer shall be able to place an order. | Buyer | BR-001 | Must |",
  "",
].join("\n");

const BRD = [
  "## Demo: Business Requirements Document",
  "",
  "### 3. Business requirements",
  "",
  "| ID | Requirement | Priority | Success criteria |",
  "|----|-------------|----------|-----------------|",
  "| BR-001 | To sell goods, the business must take orders. | Must | Orders arrive |",
  "",
].join("\n");

const id = (i) => "FR-" + (100000 + i);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const row = (reqId, text) => "| " + reqId + " | " + (text || "The demo service SHALL act.") + " | UR-001 | Must | Decided | 2.1 |";
const doc = (rows) => HEADER + "\n" + rows.join("\n") + "\n";

// jsonIds undefined: no JSON projection. Every JSON entry drifts from the Markdown statement.
function makeSet(markdown, jsonIds) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "reqspeed-")));
  tmpDirs.push(root);
  const dir = path.join(root, "requirements");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "FR-NFR-demo.md"), markdown);
  fs.writeFileSync(path.join(dir, "URD-demo.md"), URD);
  fs.writeFileSync(path.join(dir, "BRD-demo.md"), BRD);
  if (jsonIds) {
    const requirements = jsonIds.map((i) => ({ id: i, text: "Drifted." }));
    fs.writeFileSync(path.join(dir, "requirements-demo.json"), JSON.stringify({ requirements: requirements }));
  }
  return { root: root, dir: dir };
}

// Runs the check under the time limit and returns its non-empty output lines.
function runInTime(args) {
  const r = childProcess.spawnSync(process.execPath, [CHECK].concat(args), {
    cwd: os.tmpdir(),
    encoding: "utf8",
    timeout: LIMIT_MS,
    killSignal: "SIGKILL",
    maxBuffer: 256 * 1024 * 1024,
  });
  assert.strictEqual(r.error, undefined, "did not finish within " + LIMIT_MS + " ms: " + (r.error && r.error.code));
  assert.strictEqual(r.status, 0, "exit 0 expected; signal " + r.signal + "; stderr: " + String(r.stderr).slice(0, 2000));
  return r.stdout.split("\n").filter((l) => l !== "");
}

// Every expected token must occur in at least one line that carries a file:line citation.
function assertNamed(lines, expected, pattern) {
  const seen = new Set();
  lines.forEach((l) => {
    if (CITATION.test(l)) (l.match(pattern) || []).forEach((t) => seen.add(t));
  });
  const missing = expected.filter((t) => !seen.has(t));
  assert.strictEqual(missing.length, 0, missing.length + " expected tokens not named, first: " + missing.slice(0, 5).join(", "));
}

const FR = /\bFR-\d{6}\b/g;

test("[AC-2 Drifted row, boundary: 40,000 drifted IDs, JSON in reverse order | " + COMPARES + " | FR-375] each ID is named in time", () => {
  const ids = range(40000).map(id);
  const set = makeSet(doc(ids.map((i) => row(i))), ids.slice().reverse());
  assertNamed(runInTime([set.dir]), ids, FR);
});

test("[AC-3 Mismatched ID sets, boundary: 40,000 Markdown IDs and 40,000 other JSON IDs | " + COMPARES + " | FR-375] both sides are named in time", () => {
  const inMarkdown = range(40000).map(id);
  const inJson = range(40000).map((i) => id(i + 500000));
  const set = makeSet(doc(inMarkdown.map((i) => row(i))), inJson);
  assertNamed(runInTime([set.dir]), inMarkdown.concat(inJson), FR);
});

test("[AC-2 Drifted row, invalid: 20,000 IDs each defined twice on both sides | " + COMPARES + " | FR-375] each ID is named in time", () => {
  const ids = range(20000).map(id);
  const twice = ids.concat(ids);
  const set = makeSet(doc(twice.map((i) => row(i))), twice);
  assertNamed(runInTime([set.dir]), ids, FR);
});

test("[AC-2 Drifted row, invalid: one ID repeated 40,000 times on both sides | " + COMPARES + " | FR-375] the ID is named in time", () => {
  const same = range(40000).map(() => id(0));
  const set = makeSet(doc(same.map((i) => row(i))), same);
  assertNamed(runInTime([set.dir]), [id(0)], FR);
});

test("[AC-5 Unresolved cross-reference, boundary: 40,000 distinct undefined citations | " + COMPARES + " | FR-375] each is named in time", () => {
  const cited = range(40000).map((i) => id(i + 500000));
  const set = makeSet(doc(cited.map((c, i) => row(id(i), "The demo service SHALL follow " + c + "."))));
  assertNamed(runInTime([set.dir]), cited, FR);
});

test("[AC-4 Revision count mismatch, boundary: one revision row listing 40,000 IDs | " + COMPARES + " | FR-375] the revision file is cited in time", () => {
  const ids = range(40000).map(id);
  const set = makeSet(doc(ids.map((i) => row(i))));
  const history = path.join(set.dir, "revision-history");
  fs.mkdirSync(history);
  fs.writeFileSync(
    path.join(history, "FR-NFR-demo.md"),
    "| Version | Date | Author | Changes |\n|---------|------|--------|---------|\n| 1.0 | 2026-12-30 | [Author] | 40001 FRs added: " + ids.join(", ") + " |\n"
  );
  const lines = runInTime([set.dir]);
  assert.ok(lines.some((l) => /revision-history[\\/]FR-NFR-demo\.md:\d+/.test(l)), "no line cites the revision row");
});

[
  { name: "a plain section heading", prefix: "#### " },
  { name: "a requirement section heading", prefix: "#### 2.1 " + id(0) + ": " },
].forEach((c) => {
  test("[AC-5 Unresolved cross-reference, boundary: " + c.name + " of 1 MB above 200,000 short lines | " + COMPARES + " | FR-375] the citations are reported in time", () => {
    const body = range(200000).map((i) => (i % 100 === 0 ? "see FR-999999" : "x"));
    const markdown = doc([row(id(0))]) + "\n" + c.prefix + "a ".repeat(500000) + "\n\n" + body.join("\n") + "\n";
    const set = makeSet(markdown);
    assertNamed(runInTime([set.dir]), ["FR-999999"], FR);
  });
});

test("[AC-6 Retired term present, boundary: 100,000 terms against 20,000 rows | " + COMPARES + " | FR-375] each used term is named in time", () => {
  // Fixed-width terms: no term is a substring of another.
  const term = (i) => "zz-retired-" + (100000 + i) + "-end";
  const used = range(200).map((i) => term(i * 500));
  const rows = range(20000).map((i) => row(id(i), i % 100 === 0 ? "The demo service SHALL drop " + used[i / 100] + " now." : undefined));
  const set = makeSet(doc(rows));
  const list = path.join(set.root, "retired.txt");
  fs.writeFileSync(list, range(100000).map(term).join("\n") + "\n");
  assertNamed(runInTime([set.dir, "--retired-terms", list]), used, /zz-retired-\d{6}-end/g);
});
