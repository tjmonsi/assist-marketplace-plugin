// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the matching behaviour of
// plugins/assist-plugin/scripts/check-requirements-consistency.js.
//
// Sources: specs/spec-requirements-consistency-check.md (FR-375, FR-376, NFR-053, NFR-054) and the script's header
// comment (output line form "<ID or -> <check> <file>:<line> [short token]"). The spec states no rule for case in
// term matching, repeated terms, the "Revision history" heading, the id-duplicate-in-json check, the 60-character
// cut, or a time bound; those expectations come from the task request. The script runs as a child process; its logic
// is never read.
//
// Traceability format: [AC-N | spec Requirement | FR/NFR ids]. AC-N is the position of the Scenario in its Requirement.
//
// Run: node --test tests/scripts/check-requirements-consistency-matching.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SCRIPTS = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts");
const CHECK = path.join(SCRIPTS, "check-requirements-consistency.js");
const RENDER = path.join(SCRIPTS, "render-requirements.js");

const COMPARES = "spec-requirements-consistency-check.md Requirement: compares a requirements set per ID";
const OUTPUT = "spec-requirements-consistency-check.md Requirement: one line per mismatch, exit 0 or 2, own configuration";
const HOSTILE = "spec-requirements-consistency-check.md Requirement: hostile data";

const LIMIT_MS = 15000;

const tmpDirs = [];
function makeTmp() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "reqmatch-")));
  tmpDirs.push(dir);
  return dir;
}
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

// A requirements document whose IDs are <start>, <start+1>, <start+2>, tracing to `ur`.
function frDoc(start, ur) {
  const ids = [0, 1, 2].map((k) => "FR-" + String(start + k).padStart(3, "0"));
  const text = (i) => "The demo service SHALL do step " + (i + 1) + ".";
  const header = [
    "## Demo: Functional and Non-Functional Requirements",
    "",
    "**Version:** 1.0",
    "**Date:** 2026-12-30",
    "**Author:** [Author]",
    "**Status:** DRAFT",
    "",
    "### 2. Functional requirements",
    "",
    "| ID | Requirement | Traces to | Priority | Status | Acceptance criteria |",
    "|----|-------------|-----------|----------|--------|---------------------|",
  ];
  const rows = ids.map((id, i) => "| " + id + " | " + text(i) + " | " + ur + " | Must | Decided | 2." + (i + 1) + " |");
  const sections = ids.map((id, i) => [
    "#### 2." + (i + 1) + " " + id + ": Title " + (i + 1),
    "",
    "**Statement:** " + text(i),
    "**Traces to:** " + ur,
    "**Priority:** Must",
    "",
    "##### Scenario: Case " + (i + 1),
    "",
    "- **GIVEN** an order",
    "- **WHEN** it arrives",
    "- **THEN** the demo service SHALL answer",
    "",
  ].join("\n"));
  return header.concat(rows, [""], sections).join("\n") + "\n";
}

function urd(ur, br) {
  return [
    "## Demo: User Requirements Document",
    "",
    "**Version:** 1.0",
    "**Date:** 2026-12-30",
    "**Status:** DRAFT",
    "",
    "### 3. User requirements",
    "",
    "| ID | Requirement | Stakeholder | Traces to | Priority |",
    "|----|-------------|-------------|-----------|----------|",
    "| " + ur + " | The buyer shall be able to place an order. | Buyer | " + br + " | Must |",
    "",
  ].join("\n");
}

function brd(br) {
  return [
    "## Demo: Business Requirements Document",
    "",
    "**Version:** 1.0",
    "**Date:** 2026-12-30",
    "**Status:** DRAFT",
    "",
    "### 3. Business requirements",
    "",
    "| ID | Requirement | Priority | Success criteria |",
    "|----|-------------|----------|-----------------|",
    "| " + br + " | To sell goods, the business must take orders. | Must | Orders arrive |",
    "",
  ].join("\n");
}

// extra: text appended to the FR document.
function makeSet(extra) {
  const root = makeTmp();
  const dir = path.join(root, "requirements");
  fs.mkdirSync(dir);
  const set = {
    root: root,
    dir: dir,
    fr: path.join(dir, "FR-NFR-demo.md"),
    json: path.join(dir, "requirements-demo.json"),
  };
  fs.writeFileSync(set.fr, frDoc(1, "UR-001") + (extra || ""));
  fs.writeFileSync(path.join(dir, "URD-demo.md"), urd("UR-001", "BR-001"));
  fs.writeFileSync(path.join(dir, "BRD-demo.md"), brd("BR-001"));
  return set;
}

function run(script, args, timeout) {
  const env = Object.assign({}, process.env);
  delete env.CLAUDE_PLUGIN_ROOT;
  const r = childProcess.spawnSync(process.execPath, [script].concat(args), {
    cwd: os.tmpdir(),
    env: env,
    encoding: "utf8",
    timeout: timeout || 30000,
    killSignal: "SIGKILL",
    maxBuffer: 256 * 1024 * 1024,
  });
  return {
    status: r.status,
    error: r.error,
    stdout: String(r.stdout),
    stderr: String(r.stderr),
    lines: String(r.stdout).split(/\r?\n/).filter((l) => l.trim() !== ""),
  };
}

function assertRan(r) {
  assert.strictEqual(r.error, undefined, "did not finish: " + (r.error && r.error.code));
  assert.strictEqual(r.status, 0, "exit 0 expected; stderr: " + r.stderr.slice(0, 2000));
}

// "<ID or -> <check> <file>:<line> [short token]". Square brackets around the token are removed when present.
function parse(line) {
  const m = /^(\S+) (\S+) (.+?\.(?:md|json)):(\d+)(?: (.*))?$/.exec(line);
  assert.ok(m, "not a mismatch line: " + line.slice(0, 300));
  return {
    text: line,
    id: m[1],
    check: m[2],
    file: path.basename(m[3]),
    line: Number(m[4]),
    token: (m[5] || "").trim().replace(/^\[|\]$/g, ""),
  };
}

// 1-based numbers of the lines of `file` that equal `text`.
function lineNumbers(file, text) {
  const out = [];
  fs.readFileSync(file, "utf8").split("\n").forEach((l, i) => {
    if (l === text) out.push(i + 1);
  });
  return out;
}

function checkWithTerms(set, terms, timeout) {
  const list = path.join(set.root, "retired.txt");
  fs.writeFileSync(list, terms.join("\n") + "\n");
  const r = run(CHECK, [set.dir, "--retired-terms", list], timeout);
  assertRan(r);
  return r;
}

// Lower-cased tokens of the lines that cite line n of the FR document, in output order.
function termsAt(r, n) {
  const at = r.lines.map(parse).filter((l) => l.file === "FR-NFR-demo.md" && l.line === n);
  at.forEach((l) => assert.match(l.check, /retired/, l.text));
  return at.map((l) => l.token.toLowerCase());
}

// ---------------------------------------------------------------------------
// Retired terms
// ---------------------------------------------------------------------------

const OVERLAP = ["company-file", "legacy-company-file", "aab", "Old-Name"];

// Boundary: a term inside another term, a match that starts inside a partial match, and another case.
test("[AC-6 Retired term present | " + COMPARES + " | FR-375] overlapping terms give one line each, in list order, per cited line", () => {
  const text = "legacy-company-file aaab OLD-name";
  const set = makeSet("\n### Notes\n\n" + text + "\n\n" + text + "\n");
  const numbers = lineNumbers(set.fr, text);
  assert.strictEqual(numbers.length, 2);
  const r = checkWithTerms(set, OVERLAP);
  const expected = OVERLAP.map((t) => t.toLowerCase());
  numbers.forEach((n) => assert.deepStrictEqual(termsAt(r, n), expected, "line " + n + " in:\n" + r.stdout));
});

test("[AC-6 Retired term present | " + COMPARES + " | FR-375] terms that share suffixes and prefixes are reported exactly per line", () => {
  const set = makeSet("\n### Notes\n\nabcd\n\nabcx\n\nmixed-TERM\n");
  const r = checkWithTerms(set, ["abcd", "cd", "bc", "bcx", "MiXed-Term"]);
  [
    ["abcd", ["abcd", "cd", "bc"]],
    ["abcx", ["bc", "bcx"]],
    ["mixed-TERM", ["mixed-term"]],
  ].forEach(([text, expected]) => {
    const n = lineNumbers(set.fr, text)[0];
    assert.deepStrictEqual(termsAt(r, n), expected, text + " in:\n" + r.stdout);
  });
});

test("[AC-6 Retired term present | " + COMPARES + " | FR-375] a term under Revision history is not reported, and under a later heading it is", () => {
  const history = "history: legacy-company-file";
  const later = "later: legacy-company-file";
  const set = makeSet("\n### Revision history\n\n" + history + "\n\n### Later notes\n\n" + later + "\n");
  const r = checkWithTerms(set, ["legacy-company-file"]);
  assert.deepStrictEqual(termsAt(r, lineNumbers(set.fr, history)[0]), [], r.stdout);
  assert.deepStrictEqual(termsAt(r, lineNumbers(set.fr, later)[0]), ["legacy-company-file"], r.stdout);
});

// ---------------------------------------------------------------------------
// Line numbers in the JSON projection
// ---------------------------------------------------------------------------

function rendered(set) {
  const r = run(RENDER, [set.dir]);
  assert.strictEqual(r.status, 0, "render failed: " + r.stderr);
  assert.ok(fs.existsSync(set.json), "the renderer wrote " + set.json);
  return set;
}

function addToJson(set, ids) {
  const doc = JSON.parse(fs.readFileSync(set.json, "utf8"));
  const first = doc.requirements.find((e) => e.id === "FR-001");
  assert.ok(first, "no JSON entry FR-001");
  ids.forEach((id) => doc.requirements.push(Object.assign({}, first, { id: id })));
  fs.writeFileSync(set.json, JSON.stringify(doc, null, 2) + "\n");
  return fs.readFileSync(set.json, "utf8").split("\n");
}

test("[AC-3 Mismatched ID sets | " + COMPARES + " | FR-375 FR-376] each unknown JSON ID is cited at the line that holds its id", () => {
  const set = rendered(makeSet());
  const json = addToJson(set, ["FR-077", "FR-088"]);
  const r = run(CHECK, [set.dir]);
  assertRan(r);
  ["FR-077", "FR-088"].forEach((id) => {
    const cited = r.lines.map(parse).filter((l) => l.id === id && l.file === "requirements-demo.json");
    assert.ok(cited.length > 0, "no line cites the JSON for " + id + " in:\n" + r.stdout);
    cited.forEach((l) => assert.ok(json[l.line - 1].includes("\"id\": \"" + id + "\""), l.text + " -> " + json[l.line - 1]));
  });
});

test("[AC-3 Mismatched ID sets, invalid: repeated JSON id | " + COMPARES + " | FR-375] one id-duplicate-in-json line cites the first occurrence", () => {
  const set = rendered(makeSet());
  const json = addToJson(set, ["FR-001"]);
  const first = json.findIndex((l) => l.includes("\"id\": \"FR-001\"")) + 1;
  const r = run(CHECK, [set.dir]);
  assertRan(r);
  const lines = r.lines.map(parse).filter((l) => l.check === "id-duplicate-in-json");
  assert.strictEqual(lines.length, 1, r.stdout);
  assert.strictEqual(lines[0].id, "FR-001", lines[0].text);
  assert.strictEqual(lines[0].line, first, lines[0].text);
});

// ---------------------------------------------------------------------------
// Two project slugs in one folder
// ---------------------------------------------------------------------------

test("[AC-1 Mirrored documents | " + COMPARES + " | FR-375] two agreeing sets print no line, for the folder and for each FR-NFR file", () => {
  const set = makeSet();
  const other = path.join(set.dir, "FR-NFR-other.md");
  fs.writeFileSync(other, frDoc(101, "UR-101"));
  fs.writeFileSync(path.join(set.dir, "URD-other.md"), urd("UR-101", "BR-101"));
  fs.writeFileSync(path.join(set.dir, "BRD-other.md"), brd("BR-101"));
  // A folder that holds two projects needs one render per slug.
  ["demo", "other"].forEach((slug) => {
    const r = run(RENDER, [set.dir, "--slug", slug]);
    assert.strictEqual(r.status, 0, "render of " + slug + " failed: " + r.stderr);
    assert.ok(fs.existsSync(path.join(set.dir, "requirements-" + slug + ".json")), "the renderer wrote " + slug);
  });
  [set.dir, set.fr, other].forEach((arg) => {
    const r = run(CHECK, [arg]);
    assertRan(r);
    assert.deepStrictEqual(r.lines, [], arg);
  });
});

// ---------------------------------------------------------------------------
// Speed and bounded output
// ---------------------------------------------------------------------------

// Each term is a prefix of the next, so every term matches at almost every position of the line.
test("[AC-6 Retired term present, boundary: 1,000 nested terms against a line of 1,000,000 characters | " + HOSTILE + " | NFR-053 NFR-054] finishes and reports the distinct tokens", () => {
  const line = "a".repeat(1000000);
  const set = makeSet("\n### Notes\n\n" + line + "\n");
  const terms = Array.from({ length: 1000 }, (unused, k) => "a".repeat(k + 1));
  const r = checkWithTerms(set, terms, LIMIT_MS);
  const got = new Set(termsAt(r, lineNumbers(set.fr, line)[0]));
  const expected = terms.slice(0, 60);
  assert.deepStrictEqual(Array.from(got).sort((a, b) => a.length - b.length).map((t) => t.length), expected.map((t) => t.length));
  expected.forEach((t) => assert.ok(got.has(t), "token of length " + t.length + " is missing"));
});

// Every line below the heading cites a different undefined ID, so each one is a mismatch under the long ID.
test("[AC-5 Unresolved cross-reference, boundary: a requirement id of 1,000,000 digits above 20,000 mismatching lines | " + OUTPUT + " | FR-376 NFR-053 NFR-054] finishes with short lines", () => {
  const cited = Array.from({ length: 20000 }, (unused, k) => "FR-" + (500000 + k));
  const heading = "#### 2.9 FR-" + "7".repeat(1000000) + ": Long";
  const set = makeSet("\n" + heading + "\n\n" + cited.map((c) => "see " + c).join("\n") + "\n");
  const r = run(CHECK, [set.dir], LIMIT_MS);
  assertRan(r);
  const named = new Set();
  r.lines.forEach((l) => (l.match(/\bFR-5\d{5}\b/g) || []).forEach((id) => named.add(id)));
  const missing = cited.filter((c) => !named.has(c));
  assert.strictEqual(missing.length, 0, missing.length + " cited IDs not named, first: " + missing.slice(0, 5).join(", "));
  const longest = r.lines.reduce((max, l) => Math.max(max, l.length), 0);
  assert.ok(longest < 400, "longest output line: " + longest);
  assert.ok(!r.lines.some((l) => /7{61}/.test(l)), "a printed id is longer than 60 characters");
});
