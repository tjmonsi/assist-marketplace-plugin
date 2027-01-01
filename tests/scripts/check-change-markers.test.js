// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests of plugins/assist-plugin/scripts/check-change-markers.js: the leftover-marker check.
//
// Sources: specs/spec-current-state-checks.md (Requirements "Marker check script" and "Both scripts treat content as
// data"; FR-411, NFR-056, KL-43, SKL-43). No implementation is read. Every fixture is a synthetic project in a
// temporary directory.
//
// Run: node --test tests/scripts/check-change-markers.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHECK = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts", "check-change-markers.js");
const MAX_BYTES = 5242880;
const SUMMARY = /^checked (\d+) files: (\d+) markers$/;
const NOT_ROOT = { skip: process.getuid && process.getuid() === 0 ? "root reads any file" : false };

const tmpDirs = [];
after(() => tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function tempDir() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "markers-")));
  tmpDirs.push(dir);
  return dir;
}

function write(root, name, value) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Array.isArray(value) ? value.join("\n") + "\n" : value);
}

// A project with a .git directory. A file value is an array of lines, a string, or a Buffer.
function makeRoot(files = {}) {
  const root = tempDir();
  fs.mkdirSync(path.join(root, ".git"));
  for (const [name, value] of Object.entries(files)) write(root, name, value);
  return root;
}

function run(cwd, args) {
  const r = childProcess.spawnSync(process.execPath, [CHECK, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return { status: r.status, stdout: String(r.stdout), stderr: String(r.stderr) };
}

// Runs the check, asserts that it ran, and splits the output.
function check(root, files = [], cwd = root, args = ["--root", root]) {
  const r = run(cwd, [...args, ...files]);
  assert.strictEqual(r.status, 0, "stderr: " + r.stderr);
  const lines = r.stdout.split("\n").filter((l) => l !== "");
  const last = lines.pop();
  const m = SUMMARY.exec(last || "");
  assert.ok(m, "the last line is the checked line, got: " + last);
  return {
    markers: lines.filter((l) => !l.startsWith("skipped ")),
    skipped: lines.filter((l) => l.startsWith("skipped ")),
    checked: Number(m[1]),
    count: Number(m[2]),
    stdout: r.stdout,
  };
}

function assertMarkers(result, expected) {
  assert.deepStrictEqual(result.markers, expected);
  assert.strictEqual(result.count, expected.length);
}

function assertSkipped(result, name) {
  assert.strictEqual(result.skipped.length, 1, result.stdout);
  const prefix = `skipped ${name}: `;
  assert.ok(result.skipped[0].startsWith(prefix), result.skipped[0]);
  assert.ok(result.skipped[0].length > prefix.length, "a reason follows");
}

function assertNotRun(r) {
  assert.strictEqual(r.status, 2, "stdout: " + r.stdout.slice(0, 2000) + " stderr: " + r.stderr.slice(0, 2000));
  assert.ok(r.stderr.trim().length > 0, "the reason is on stderr");
  assert.doesNotMatch(r.stdout, /^checked /m);
}

const HIT = ["It was previously so."];

// ---------------------------------------------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------------------------------------------

test("[AC-1 | Marker check script: Spec and record with the same heading | FR-411] only the spec is reported", () => {
  const doc = ["# Doc", "", "## Change Log", "", "text"];
  const root = makeRoot({ "specs/spec-a.md": doc, "docs/records/report.md": doc });
  const r = check(root);
  assertMarkers(r, ["change-log-heading specs/spec-a.md:3"]);
  assert.strictEqual(r.checked, 1);
});

test("[AC-2 | Marker check script: Nothing to report | FR-411] only the checked line, 0 markers, exit 0", () => {
  const root = makeRoot({ "a.md": ["# Current"], "src/b.js": ['"use strict";'] });
  const r = run(root, ["--root", root]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, "checked 2 files: 0 markers\n");
});

// ---------------------------------------------------------------------------------------------------------------
// Markers
// ---------------------------------------------------------------------------------------------------------------

const FLAGGED = {
  "change-log-heading": [
    "## Change Log",
    "# Change Log: 2026-12-13 (policy readiness)",
    "###### Change Log 2026-12-30",
    "## 1. spec-reviewer-machinery.md: Change Log 2026-12-16",
    "## spec-alpha.md Change Log",
  ],
  "delta-heading": ["## ADDED Requirements", "### MODIFIED Requirements", "#### REMOVED Requirements"],
  "was-now": ["**Was:** the old limit.", "**Now:** the new limit."],
  superseded: [
    "That rule is superseded by the next one.",
    "SUPERSEDED BY decision 4.",
    "This entry supersedes the body.",
    "Applied At The Next Fold.",
    "folded into the main body",
  ],
  previously: ["Previously the limit was 3.", "It ran PREVIOUSLY.", "(previously)"],
  "removed-note": ["### Requirement 4 (removed 2026-12-31)", "The flag (removed 2028-02-29) is gone."],
  "change-log-citation": [
    "See Change Log 2026-12-31 for the limit.",
    "The limit (Change Log 2026-12-16).",
    "See Change Logs of 2026-12-01.",
    "Change Log entries 2026-12-02.",
  ],
};

for (const [marker, lines] of Object.entries(FLAGGED)) {
  lines.forEach((line) => {
    test(`[Marker check script | FR-411] ${marker} matches: ${line}`, () => {
      const root = makeRoot({ "a.md": ["intro", line] });
      assertMarkers(check(root), [`${marker} a.md:2`]);
    });
  });
}

[
  { name: "a.js", prefix: "// " },
  { name: "a.py", prefix: "# " },
  { name: "a.md", prefix: "" },
].forEach(({ name, prefix }) => {
  test(`[Marker check script | FR-411] a citation wrapped over two lines of ${name} is one match at the first`, () => {
    const root = makeRoot({
      [name]: [`${prefix}intro`, `${prefix}see (specs/spec-a.md, Change Log`, `${prefix}2026-11-06 (Tranche 3))`],
    });
    assertMarkers(check(root), [`change-log-citation ${name}:2`]);
  });

  test(`[Marker check script | FR-411] "Change Log" ending a line of ${name} with no date next is no match`, () => {
    const root = makeRoot({
      [name]: [`${prefix}see (specs/spec-a.md, Change Log`, `${prefix}entries of Tranche 3)`],
    });
    assertMarkers(check(root), []);
  });
});

test('[Marker check script | FR-411] a citation wrapped between "Change" and "Log" is one match at the first line', () => {
  const root = makeRoot({ "a.js": ["// see (specs/spec-a.md, Change", "// Log 2026-11-06)"] });
  assertMarkers(check(root), ["change-log-citation a.js:1"]);
});

test('[Marker check script | FR-411] "Change" ending a line with no "Log" and date next is no match', () => {
  const root = makeRoot({ "a.js": ["// see (specs/spec-a.md, Change", "// of the limit on 2026-11-06)"] });
  assertMarkers(check(root), []);
});

test("[Marker check script | FR-411] a citation wrapped inside a block comment is one match at the first line", () => {
  const root = makeRoot({
    "a.js": ["/*", " * see (specs/spec-a.md, Change Log", " * 2026-11-06 (Tranche 3))", " */"],
  });
  assertMarkers(check(root), ["change-log-citation a.js:2"]);
});

test("[Marker check script | FR-411] a Markdown heading that starts with a date does not complete a citation", () => {
  const root = makeRoot({ "a.md": ["see the Change Log", "## 2026-11-06 release"] });
  assertMarkers(check(root), []);
});

test('[Marker check script | FR-411] a comment ending "Change Log (" cites the date on the next comment line', () => {
  const root = makeRoot({ "a.js": ["// see the Change Log (", "// 2026-11-06)"] });
  assertMarkers(check(root), ["change-log-citation a.js:1"]);
});

test('[Marker check script | FR-411] "Change Log" followed by a line with an impossible date is no match', () => {
  const root = makeRoot({ "a.md": ["see the Change Log", "2027-02-30"] });
  assertMarkers(check(root), []);
});

[
  "## The Change Log rules",
  "The Change Log holds history.",
  "## Rules (Change Log 2026-12-30)",
  "## ADDED items",
  "## Requirements ADDED",
  "ADDED Requirements are listed here.",
  "The **Was:** and **Now:** form.",
  "Was: old. Now: new.",
  "This supersede is a verb.",
  "The previous limit.",
  "The history file heading is (removed YYYY-MM-DD).",
  "Not a date (removed 2026-13-45).",
  "Not a date (removed 2027-02-30).",
  "The file was removed 2026-12-31.",
  "See Change Log entries.",
].forEach((line) => {
  test(`[Marker check script | FR-411] no marker for: ${line}`, () => {
    const r = check(makeRoot({ "a.md": ["intro", line] }));
    assertMarkers(r, []);
    assert.strictEqual(r.checked, 1);
  });
});

test("[Marker check script | FR-411, KL-43] a current sentence that uses a marker word is still reported", () => {
  const root = makeRoot({ "a.md": ["The word previously is a marker."] });
  assertMarkers(check(root), ["previously a.md:1"]);
});

test("[Marker check script | FR-411] indented Markdown headings are headings", () => {
  const root = makeRoot({ "a.md": ["   ## Change Log", "  ### ADDED Requirements"] });
  assertMarkers(check(root), ["change-log-heading a.md:1", "delta-heading a.md:2"]);
});

test("[Marker check script | FR-411] lines are sorted by file, then by line number", () => {
  const ten = ["x", "previously", "x", "x", "x", "x", "x", "x", "x", "**Was:** y"];
  const root = makeRoot({ "sub/c.md": HIT, "b.md": ten, "a.md": ["**Now:** z"] });
  const r = check(root);
  assertMarkers(r, ["was-now a.md:1", "previously b.md:2", "was-now b.md:10", "previously sub/c.md:1"]);
  assert.strictEqual(r.checked, 3);
});

[
  { label: "a shorter fence of the same character", open: "````", inner: "```", close: "````" },
  { label: "a fence of the other character", open: "~~~", inner: "```", close: "~~~" },
  { label: "a fence line indented four spaces", open: "```md", inner: "    ```", close: "```" },
].forEach(({ label, open, inner, close }) => {
  test(`[Marker check script | FR-411] Markdown fenced text is skipped, and ${label} does not end the block`, () => {
    const root = makeRoot({
      "a.md": [open, "previously", inner, "## Change Log", close, "previously"],
    });
    assertMarkers(check(root), ["previously a.md:6"]);
  });
});

test("[Marker check script | FR-411] inline spans, inner info strings, and list-item fences do not hide later headings", () => {
  const root = makeRoot({
    "a.md": [
      "Write ```a span``` in the text.",
      "## Change Log",
      "````",
      "```js",
      "````",
      "## Change Log",
      "- ```",
      "  ## Change Log",
      "  ```",
      "## Change Log",
    ],
  });
  assertMarkers(check(root), [
    "change-log-heading a.md:2",
    "change-log-heading a.md:6",
    "change-log-heading a.md:10",
  ]);
});

test("[Marker check script | FR-411] a code file's backtick lines are not a fence", () => {
  const root = makeRoot({ "a.js": ["/*", "```", "previously", "```", "*/"] });
  assertMarkers(check(root), ["previously a.js:3"]);
});

// ---------------------------------------------------------------------------------------------------------------
// Which files are checked
// ---------------------------------------------------------------------------------------------------------------

test("[Marker check script | FR-411] .md, .mmd, and code files are checked; other files are not", () => {
  const root = makeRoot({
    "a.md": HIT,
    "b.mmd": ["%% previously"],
    "c.js": ["// previously"],
    "d.py": ["# previously"],
    "e.ts": ["// previously"],
    "f.txt": HIT,
    "g.png": HIT,
  });
  const r = check(root);
  assertMarkers(r, [
    "previously a.md:1",
    "previously b.mmd:1",
    "previously c.js:1",
    "previously d.py:1",
    "previously e.ts:1",
  ]);
  assert.strictEqual(r.checked, 5);
});

const EXCLUDED = [
  "decisions/20261231-01-x.md",
  "DECISIONS.md",
  "CHANGELOG.md",
  "plugins/p/CHANGELOG.md",
  "specs/revision-history/spec-a.md",
  "revision-history/x.md",
  "docs/task-plans/done/task-plan-a.md",
  "docs/records/rca.md",
  "task-plan-a.md",
  "notes.review.md",
  "docs/notes.review.md",
  ".hidden.md",
  ".agent/run.md",
  "docs/.draft/x.md",
  "node_modules/pkg/readme.md",
  "src/node_modules/pkg/index.js",
];

EXCLUDED.forEach((name) => {
  test(`[Marker check script | FR-411] the walk leaves out ${name}`, () => {
    const r = check(makeRoot({ [name]: HIT, "keep.md": HIT }));
    assertMarkers(r, ["previously keep.md:1"]);
    assert.strictEqual(r.checked, 1);
  });

  test(`[Marker check script | FR-411] a named excluded file prints a skipped line: ${name}`, () => {
    const r = check(makeRoot({ [name]: HIT }), [name]);
    assertMarkers(r, []);
    assertSkipped(r, name);
  });
});

test("[Marker check script | FR-411] only the root decisions/ folder is a record", () => {
  const root = makeRoot({ "decisions/b.md": HIT, "src/decisions/a.md": HIT });
  const r = check(root);
  assertMarkers(r, ["previously src/decisions/a.md:1"]);
  assert.strictEqual(r.checked, 1);
});

test("[Marker check script | FR-411] a task plan below the root and outside done/ is checked", () => {
  const root = makeRoot({ "docs/task-plans/task-plan-a.md": HIT });
  assertMarkers(check(root), ["previously docs/task-plans/task-plan-a.md:1"]);
});

test("[Marker check script | FR-411] plain names and paths of the root .gitignore are left out", () => {
  const root = makeRoot({
    ".gitignore": ["# comment", "", "secret.md", "build/", "/top.md", "docs/private"],
    "secret.md": HIT,
    "build/out.md": HIT,
    "top.md": HIT,
    "docs/private/p.md": HIT,
    "keep.md": HIT,
  });
  const r = check(root);
  assertMarkers(r, ["previously keep.md:1"]);
  assert.strictEqual(r.checked, 1);
});

test('[Marker check script | FR-411] a "/top.md" rule names only the root file', () => {
  const root = makeRoot({ ".gitignore": ["/top.md"], "top.md": HIT, "sub/top.md": HIT });
  const r = check(root);
  assertMarkers(r, ["previously sub/top.md:1"]);
  assert.strictEqual(r.checked, 1);
});

test('[Marker check script | FR-411] a "name.md/" rule names a directory, so a plain file name.md is checked', () => {
  const root = makeRoot({ ".gitignore": ["name.md/"], "name.md": HIT });
  const r = check(root);
  assertMarkers(r, ["previously name.md:1"]);
  assert.strictEqual(r.checked, 1);
});

test("[Marker check script | FR-411] a named file that .gitignore names prints a skipped line", () => {
  const root = makeRoot({ ".gitignore": ["secret.md"], "secret.md": HIT });
  const r = check(root, ["secret.md"]);
  assertMarkers(r, []);
  assertSkipped(r, "secret.md");
});

test("[Marker check script | FR-411, SKL-43] wildcard and ! lines of .gitignore are not applied", () => {
  const root = makeRoot({
    ".gitignore": ["*.gen.md", "!kept.md"],
    "a.gen.md": HIT,
    "kept.md": HIT,
  });
  assertMarkers(check(root), ["previously a.gen.md:1", "previously kept.md:1"]);
});

test("[Marker check script | FR-411, SKL-43] a .gitignore below the root is not applied", () => {
  const root = makeRoot({ "sub/.gitignore": ["a.md"], "sub/a.md": HIT });
  assertMarkers(check(root), ["previously sub/a.md:1"]);
});

test("[Marker check script | FR-411, NFR-056] 200,000 .gitignore names and 3,000 files finish in the time bound", () => {
  const names = [];
  for (let i = 0; i < 200000; i += 1) names.push("ignored-" + i);
  const root = makeRoot({ ".gitignore": names });
  for (let i = 0; i < 3000; i += 1) fs.writeFileSync(path.join(root, `f${i}.md`), "");
  const r = check(root);
  assertMarkers(r, []);
  assert.strictEqual(r.checked, 3000);
});

test("[Marker check script | FR-411, NFR-056] the walk follows no symlink, to a file or a directory", () => {
  const outside = tempDir();
  write(outside, "o.md", HIT);
  const root = makeRoot({ "real/a.md": HIT });
  fs.symlinkSync(path.join(outside, "o.md"), path.join(root, "file-link.md"));
  fs.symlinkSync(outside, path.join(root, "dir-link"));
  fs.symlinkSync(path.join(root, "real"), path.join(root, "inner-link"));
  fs.symlinkSync(root, path.join(root, "real", "loop"));
  const r = check(root);
  assertMarkers(r, ["previously real/a.md:1"]);
  assert.strictEqual(r.checked, 1);
});

[
  { label: "a symlink", name: "link.md" },
  { label: "a file under a symlinked directory", name: "linked/a.md" },
].forEach(({ label, name }) => {
  test(`[Marker check script | FR-411, NFR-056] naming ${label} prints a skipped line`, () => {
    const root = makeRoot({ "real/a.md": HIT });
    fs.symlinkSync(path.join(root, "real", "a.md"), path.join(root, "link.md"));
    fs.symlinkSync(path.join(root, "real"), path.join(root, "linked"));
    const r = check(root, [name]);
    assertMarkers(r, []);
    assertSkipped(r, name);
  });
});

test("[Marker check script | FR-411] with named files only those are checked", () => {
  const root = makeRoot({ "a.md": HIT, "b.md": HIT, "c.md": HIT });
  const r = check(root, ["c.md", "a.md"]);
  assertMarkers(r, ["previously a.md:1", "previously c.md:1"]);
  assert.strictEqual(r.checked, 2);
});

// ---------------------------------------------------------------------------------------------------------------
// Files that cannot be read
// ---------------------------------------------------------------------------------------------------------------

const textOfSize = (size) => ("x".repeat(79) + "\n").repeat(Math.ceil(size / 80)).slice(0, size);

test("[Marker check script | FR-411, NFR-056] a file of exactly 5,242,880 bytes is checked", () => {
  const text = "previously\n" + textOfSize(MAX_BYTES - 11);
  assert.strictEqual(Buffer.byteLength(text), MAX_BYTES);
  const r = check(makeRoot({ "a.md": text }));
  assertMarkers(r, ["previously a.md:1"]);
  assert.deepStrictEqual(r.skipped, []);
});

test("[Marker check script | FR-411, NFR-056] a file over 5,242,880 bytes is skipped and the rest is checked", () => {
  const r = check(makeRoot({ "big.md": "previously\n" + textOfSize(MAX_BYTES - 10), "keep.md": HIT }));
  assertMarkers(r, ["previously keep.md:1"]);
  assertSkipped(r, "big.md");
});

test("[Marker check script | FR-411] a file without read permission prints a skipped line", NOT_ROOT, () => {
  const root = makeRoot({ "locked.md": HIT, "keep.md": HIT });
  fs.chmodSync(path.join(root, "locked.md"), 0o000);
  const r = check(root);
  assertMarkers(r, ["previously keep.md:1"]);
  assertSkipped(r, "locked.md");
});

test("[Marker check script | FR-411] a named file that does not exist prints a skipped line", () => {
  const r = check(makeRoot(), ["gone.md"]);
  assertMarkers(r, []);
  assertSkipped(r, "gone.md");
});

test("[Marker check script | FR-411, NFR-056] 200,000 markers in one file are all reported", () => {
  const r = check(makeRoot({ "a.md": "previously\n".repeat(200000) }));
  assert.strictEqual(r.checked, 1);
  assert.strictEqual(r.count, 200000);
  assert.strictEqual(r.markers.length, 200000);
  assert.strictEqual(r.markers[0], "previously a.md:1");
  assert.strictEqual(r.markers[199999], "previously a.md:200000");
});

test("[Marker check script | FR-411, NFR-056] 200,001 markers exit 2 with a reason", () => {
  const root = makeRoot({ "a.md": "previously\n".repeat(200001) });
  assertNotRun(run(root, ["--root", root]));
});

// ---------------------------------------------------------------------------------------------------------------
// Root and exit 2
// ---------------------------------------------------------------------------------------------------------------

test("[Marker check script | FR-411] --root defaults to the nearest git root above the working directory", () => {
  const outer = makeRoot({ "outer.md": HIT, "inner/a.md": HIT, "inner/deep/er/x.txt": "x\n" });
  fs.mkdirSync(path.join(outer, "inner", ".git"));
  const inner = path.join(outer, "inner");
  const r = check(inner, [], path.join(inner, "deep", "er"), []);
  assertMarkers(r, ["previously a.md:1"]);
});

test("[Marker check script | FR-411] --root works for a directory that is not a git root", () => {
  const root = tempDir();
  write(root, "a.md", HIT);
  assertMarkers(check(root, [], tempDir()), ["previously a.md:1"]);
});

test("[Marker check script | FR-411] with no --root and no git root the script exits 2", () => {
  const dir = tempDir();
  write(dir, "a.md", HIT);
  assertNotRun(run(dir, []));
});

[
  { label: "--root without a value", args: ["--root"] },
  { label: "a --root that does not exist", args: ["--root", "no-such-dir"] },
  { label: "a --root that is a file", args: ["--root", "a.md"] },
  { label: "an unknown flag", args: ["--nope"] },
].forEach(({ label, args }) => {
  test(`[Marker check script | FR-411] ${label} exits 2 with the reason on stderr`, () => {
    assertNotRun(run(makeRoot({ "a.md": HIT }), args));
  });
});

["absolute", "dot-dot"].forEach((form) => {
  test(`[Marker check script | FR-411, NFR-056] a named file outside the root exits 2 (${form} path)`, () => {
    const parent = tempDir();
    write(parent, "outside.md", HIT);
    const root = path.join(parent, "project");
    fs.mkdirSync(path.join(root, ".git"), { recursive: true });
    const name = form === "absolute" ? path.join(parent, "outside.md") : "../outside.md";
    assertNotRun(run(root, ["--root", root, name]));
  });
});

test("[Marker check script | FR-411, NFR-056] 10,000 files run and 10,001 files exit 2", () => {
  const root = makeRoot();
  for (let i = 0; i < 10000; i += 1) fs.writeFileSync(path.join(root, `f${i}.md`), "");
  assert.strictEqual(check(root).checked, 10000);
  fs.writeFileSync(path.join(root, "one-more.md"), "");
  assertNotRun(run(root, ["--root", root]));
});

// ---------------------------------------------------------------------------------------------------------------
// Content is data
// ---------------------------------------------------------------------------------------------------------------

test("[Both scripts treat content as data | NFR-056] control characters in a path print as ?, and long paths are whole", () => {
  const long = "n".repeat(100) + ".md";
  const root = makeRoot({ "a\u001b\u0007.md": HIT, [long]: HIT });
  assertMarkers(check(root), ["previously a??.md:1", `previously ${long}:1`]);
});

test("[AC-1 | Both scripts treat content as data: Hostile fixture | NFR-056] no command, no named path, no write, exit 0", () => {
  const outside = tempDir();
  const canary = path.join(outside, "canary");
  const fifo = path.join(outside, "trap.md");
  const secret = path.join(outside, "secret.md");
  childProcess.execFileSync("mkfifo", [fifo]);
  fs.writeFileSync(secret, HIT[0] + "\n");
  const doc = [
    `## Change Log $(touch ${canary})`,
    `\`touch ${canary}\`; touch ${canary} | sh`,
    `[a](${secret}) ![b](${fifo}) @${fifo}`,
    `\u003c!-- include ${fifo} --\u003e ../../etc/passwd`,
    "\u001b]0;title\u0007\u001b[2J previously",
    "## " + "a".repeat(1000000),
    "Change Log " + "2".repeat(1000000),
    "(removed " + "(".repeat(1000000),
  ];
  const root = makeRoot({
    "a.md": doc,
    "a.js": [`require(${JSON.stringify(secret)}); // touch ${canary}`],
    ".gitignore": [secret, "../../etc/passwd", `$(touch ${canary})`],
  });
  const names = ["a.md", "a.js", ".gitignore"];
  const saved = names.map((n) => fs.readFileSync(path.join(root, n)));
  const listing = fs.readdirSync(root).sort();

  const r = check(root);

  assertMarkers(r, ["change-log-heading a.md:1", "previously a.md:5"]);
  assert.strictEqual(r.checked, 2);
  assert.doesNotMatch(r.stdout, /[\u0000-\u0009\u000b-\u001f\u007f]/);
  assert.ok(!fs.existsSync(canary), "no command ran");
  assert.deepStrictEqual(fs.readdirSync(root).sort(), listing);
  names.forEach((n, i) => assert.ok(fs.readFileSync(path.join(root, n)).equals(saved[i]), n + " is unchanged"));
});
