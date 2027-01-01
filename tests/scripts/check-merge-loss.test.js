// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests of plugins/assist-plugin/scripts/check-merge-loss.js: the lost-content check of a merge.
//
// Sources: specs/spec-current-state-checks.md (Requirements "Loss check script" and "Both scripts treat content as
// data"; FR-408, NFR-055, NFR-056, KL-44) and specs/spec-current-state.md (Requirements "Name items by stable
// identifiers" and "Merge a Change Log by one set of rules"). No implementation is read. Every fixture is synthetic.
//
// Run: node --test tests/scripts/check-merge-loss.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHECK = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts", "check-merge-loss.js");
const MAX_BYTES = 5242880;
const SUMMARY = /^checked (\d+) identifiers: (\d+) missing, (\d+) to-history, (\d+) title-differs$/;

const tmpDirs = [];
after(() => tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function tempDir() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "mergeloss-")));
  tmpDirs.push(dir);
  return dir;
}

// A file value is an array of lines, a string, or a Buffer.
function makeDir(files) {
  const dir = tempDir();
  for (const [name, value] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Array.isArray(value) ? value.join("\n") + "\n" : value);
  }
  return dir;
}

function run(dir, args) {
  const r = childProcess.spawnSync(process.execPath, [CHECK, ...args], {
    cwd: dir,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return { status: r.status, stdout: String(r.stdout), stderr: String(r.stderr) };
}

const BASIC = ["--before", "before.md", "--after", "after.md"];
const WITH_HISTORY = [...BASIC, "--history", "history.md"];

// Runs the check, asserts that it ran, and splits the output into finding lines and the summary numbers.
function check(dir, args = BASIC) {
  const r = run(dir, args);
  assert.strictEqual(r.status, 0, "stderr: " + r.stderr);
  const lines = r.stdout.split("\n").filter((l) => l !== "");
  const last = lines.pop();
  const m = SUMMARY.exec(last || "");
  assert.ok(m, "the last line is the checked line, got: " + last);
  const [checked, missing, toHistory, titleDiffers] = m.slice(1).map(Number);
  return { findings: lines, checked, counts: { missing, toHistory, titleDiffers }, stdout: r.stdout };
}

// 1-based number of the first line that equals `text`.
function lineOf(lines, text) {
  const i = lines.indexOf(text);
  if (i < 0) throw new Error("fixture has no line: " + text);
  return i + 1;
}

function assertFindings(result, expected) {
  assert.deepStrictEqual([...result.findings].sort(), [...expected].sort());
  const count = (prefix) => expected.filter((l) => l.startsWith(prefix + " ")).length;
  assert.deepStrictEqual(result.counts, {
    missing: count("missing"),
    toHistory: count("to-history"),
    titleDiffers: count("title-differs"),
  });
}

function assertNotRun(r) {
  assert.strictEqual(r.status, 2, "stdout: " + r.stdout.slice(0, 2000) + " stderr: " + r.stderr.slice(0, 2000));
  assert.ok(r.stderr.trim().length > 0, "the reason is on stderr");
  assert.doesNotMatch(r.stdout, /^checked /m);
}

// One identifier of each kind: requirement, two scenarios, ref, limitation, rule.
const FULL = [
  "# spec-alpha",
  "",
  "## Behavior",
  "",
  "### Requirement: Keep the total",
  "",
  "**Requirement refs:** FR-901",
  "",
  "#### Scenario: Total kept",
  "",
  "- **GIVEN** a total",
  "",
  "#### Scenario: Total dropped",
  "",
  "- **GIVEN** no total",
  "",
  "## Business rules",
  "",
  "| ID | Rule |",
  "|---|---|",
  "| RULE-001 | A total is positive |",
  "",
  "## Known limitations",
  "",
  "| ID | Class | Anchor | Known limitation | Why accepted |",
  "|---|---|---|---|---|",
  "| KL-91 | demo | src | Totals are rounded | advisory |",
];

const without = (lines, ...drop) => lines.filter((l) => !drop.includes(l));

// ---------------------------------------------------------------------------------------------------------------
// Gathering and output lines
// ---------------------------------------------------------------------------------------------------------------

test("[Loss check script | FR-408] an unchanged document prints only the checked line, with six identifiers", () => {
  const r = check(makeDir({ "before.md": FULL, "after.md": FULL }));
  assert.strictEqual(r.stdout, "checked 6 identifiers: 0 missing, 0 to-history, 0 title-differs\n");
});

test("[AC-1 | Loss check script: Scenario left out | FR-408, NFR-055] a lost scenario gives one missing line, exit 0", () => {
  const dir = makeDir({
    "before.md": FULL,
    "after.md": without(FULL, "#### Scenario: Total dropped"),
    "history.md": ["# history"],
  });
  assertFindings(check(dir, WITH_HISTORY), [
    `missing scenario before.md:${lineOf(FULL, "#### Scenario: Total dropped")} Keep the total :: Total dropped`,
  ]);
});

test("[Loss check script | FR-408] a lost requirement is named by its heading title, with the earlier version's line", () => {
  const before = ["### Requirement: Alpha", "", "text", "", "### Requirement: Beta"];
  const r = check(makeDir({ "before.md": before, "after.md": ["### Requirement: Alpha"] }));
  assertFindings(r, ["missing requirement before.md:5 Beta"]);
  assert.strictEqual(r.checked, 2);
});

test("[Loss check script | FR-408] a lost Known limitations row, rule row, and ref each give a line of their kind", () => {
  const after = without(
    FULL,
    "**Requirement refs:** FR-901",
    "| RULE-001 | A total is positive |",
    "| KL-91 | demo | src | Totals are rounded | advisory |"
  );
  assertFindings(check(makeDir({ "before.md": FULL, "after.md": after })), [
    `missing ref before.md:${lineOf(FULL, "**Requirement refs:** FR-901")} FR-901`,
    `missing rule before.md:${lineOf(FULL, "| RULE-001 | A total is positive |")} RULE-001`,
    `missing limitation before.md:${lineOf(FULL, "| KL-91 | demo | src | Totals are rounded | advisory |")} KL-91`,
  ]);
});

test("[Loss check script | FR-408] the Requirement refs row of the Metadata table is gathered", () => {
  const before = ["| Field | Value |", "|---|---|", "| **Requirement refs** | FR-901, NFR-902 |"];
  const dir = makeDir({ "before.md": before, "after.md": ["| **Requirement refs** | FR-901 |"] });
  assertFindings(check(dir), ["missing ref before.md:3 NFR-902"]);
});

test("[Loss check script | FR-408] a requirements document names a requirement by its FR id", () => {
  const before = ["#### 2.1 FR-050: Answer", "", "text", "", "#### 2.2 FR-051: Refuse"];
  const dir = makeDir({ "before.md": before, "after.md": ["#### 2.1 FR-050: Answer"] });
  assertFindings(check(dir), ["missing requirement before.md:5 FR-051"]);
});

test("[Loss check script | FR-408, NFR-055] a summary row and a heading of one id in one block need one occurrence", () => {
  const before = [
    "| ID | Requirement |",
    "|---|---|",
    "| FR-001 | Answer |",
    "",
    "#### 2.1 FR-001: Answer",
  ];
  const dir = makeDir({ "before.md": before, "after.md": ["#### 2.1 FR-001: Answer"] });
  assertFindings(check(dir), []);
});

const LOGGED = [
  "## Behavior",
  "",
  "### Requirement: Alpha",
  "",
  "## Change Log: 2026-12-13",
  "",
  "### ADDED Requirements",
  "",
  "#### Requirement: Gamma",
  "",
  "##### Scenario: Gamma runs",
  "",
  "#### Known limitations",
  "",
  "| ID | Known limitation |",
  "|---|---|",
  "| SKL-92 | demo |",
  "",
  "## Change Log: 2026-12-30",
  "",
  "### ADDED Requirements",
  "",
  "#### Requirement: Delta",
];

test("[Loss check script | FR-408, NFR-055] identifiers are gathered from every Change Log entry, not only the body", () => {
  const dir = makeDir({ "before.md": LOGGED, "after.md": ["### Requirement: Alpha"] });
  assertFindings(check(dir), [
    `missing requirement before.md:${lineOf(LOGGED, "#### Requirement: Gamma")} Gamma`,
    `missing scenario before.md:${lineOf(LOGGED, "##### Scenario: Gamma runs")} Gamma :: Gamma runs`,
    `missing limitation before.md:${lineOf(LOGGED, "| SKL-92 | demo |")} SKL-92`,
    `missing requirement before.md:${lineOf(LOGGED, "#### Requirement: Delta")} Delta`,
  ]);
});

test("[Name items by stable identifiers | FR-403] a trailing status label and tag are not part of a name", () => {
  const before = [
    "### Requirement: Alpha (Built 1.11.1) [FR-359]",
    "#### Scenario: Runs (PLANNED (1.12.0))",
    "### Requirement: Beta (PLANNED (1.12.0))",
  ];
  const after = ["### Requirement: Alpha", "#### Scenario: Runs", "### Requirement: Beta"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": after })), []);
});

test("[Name items by stable identifiers | FR-403, FR-408] a label or tag after a row id is not part of the id", () => {
  const before = [
    "## Known limitations",
    "",
    "| ID | Known limitation |",
    "|---|---|",
    "| KL-9 (Built 1.2.0) | demo |",
    "",
    "## Business rules",
    "",
    "| ID | Rule |",
    "|---|---|",
    "| RULE-1 [FR-359] | demo |",
  ];
  assertFindings(check(makeDir({ "before.md": before, "after.md": "" })), [
    "missing limitation before.md:5 KL-9",
    "missing rule before.md:11 RULE-1",
  ]);
});

test("[Loss check script | FR-408] a singular Requirement ref field is read, with KL and UC ids", () => {
  const before = ["**Requirement ref:** FR-901, KL-43, UC-006"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": ["empty"] })), [
    "missing ref before.md:1 FR-901",
    "missing ref before.md:1 KL-43",
    "missing ref before.md:1 UC-006",
  ]);
});

test("[Name items by stable identifiers | FR-403, FR-408] an indented heading with an unrecognised number is named whole", () => {
  const before = ["   ### Requirement 4A - Limits", "#### Scenario: Bound reached"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": ["empty"] })), [
    "missing requirement before.md:1 Requirement 4A - Limits",
    "missing scenario before.md:2 Requirement 4A - Limits :: Bound reached",
  ]);
});

test("[Name items by stable identifiers | FR-403] only a status label is cut from a trailing parenthesis", () => {
  const before = ["### Requirement: Open (draft PR)", "### Requirement: Two (PLANNED, 1.12.0)"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": ["empty"] })), [
    "missing requirement before.md:1 Open (draft PR)",
    "missing requirement before.md:2 Two",
  ]);
});

test("[Loss check script | FR-408] rows of an FR: scenario table are scenarios", () => {
  const before = [
    "| FR: scenario | Test |",
    "|---|---|",
    "| FR-399: stale | a.test.js |",
    "| FR-401, FR-403: removal | b.test.js |",
  ];
  assertFindings(check(makeDir({ "before.md": before, "after.md": ["empty"] })), [
    "missing scenario before.md:3 FR-399 :: stale",
    "missing scenario before.md:4 FR-401, FR-403 :: removal",
  ]);
});

test("[Name items by stable identifiers | FR-403, FR-408] dotted section numbers and labels around an id are cut", () => {
  const before = [
    "#### 2.1. FR-051: t",
    "#### FR-052 (PLANNED): u",
    "### Requirement 3 (amended): v",
    "## Known limitations",
    "| ID | Known limitation |",
    "|---|---|",
    "| KL-9 (amended 2026) | demo |",
    "## Business rules",
    "| ID | Rule |",
    "|---|---|",
    "| RULE-2 (new) | demo |",
  ];
  assertFindings(check(makeDir({ "before.md": before, "after.md": "" })), [
    "missing requirement before.md:1 FR-051",
    "missing requirement before.md:2 FR-052",
    "missing requirement before.md:3 Requirement 3",
    "missing limitation before.md:7 KL-9",
    "missing rule before.md:11 RULE-2",
  ]);
});

const LINKED = ["### Requirement: [[a](b)](c)", "#### Scenario: s"];

test("[Loss check script | FR-408] a title of nested link syntax matches itself", () => {
  assertFindings(check(makeDir({ "before.md": LINKED, "after.md": LINKED })), []);
});

test("[Loss check script | FR-408] a history heading that copies a raw link title gives to-history", () => {
  const dir = makeDir({
    "before.md": LINKED,
    "after.md": "",
    "history.md": ["## Removed text", "", "### [[a](b)](c) (removed 2026-12-31)"],
  });
  const r = check(dir, WITH_HISTORY);
  assert.deepStrictEqual(r.counts, { missing: 0, toHistory: 2, titleDiffers: 0 });
  const lines = [...r.findings].sort();
  assert.strictEqual(lines.length, 2, r.stdout);
  assert.match(lines[0], /^to-history requirement before\.md:1 /);
  assert.match(lines[1], /^to-history scenario before\.md:2 .+ :: s$/);
});

test("[Loss check script | FR-408] a scenario with no requirement heading is still gathered", () => {
  const before = ["| ID | Requirement |", "|---|---|", "| FR-001 | text |", "", "#### Scenario: lone"];
  const r = check(makeDir({ "before.md": before, "after.md": "" }));
  // Whether the FR-001 row is an item of its own is not stated, so only the scenario line is asserted.
  assert.ok(r.findings.includes("missing scenario before.md:5 lone"), r.stdout);
});

// ---------------------------------------------------------------------------------------------------------------
// Same names, lettered numbers, occurrences, title differences
// ---------------------------------------------------------------------------------------------------------------

test("[AC-2 | Loss check script: Same scenario name under two requirements | FR-408] the other one is missing", () => {
  const before = [
    "### Requirement: Alpha",
    "#### Scenario: Bound reached",
    "### Requirement: Beta",
    "#### Scenario: Bound reached",
  ];
  const after = ["### Requirement: Alpha", "#### Scenario: Bound reached", "### Requirement: Beta"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": after })), [
    "missing scenario before.md:4 Beta :: Bound reached",
  ]);
});

test("[AC-2 | Loss check script: Same scenario name under two requirements | FR-408] dropping the first reports it", () => {
  const before = [
    "### Requirement: Alpha",
    "#### Scenario: Bound reached",
    "### Requirement: Beta",
    "#### Scenario: Bound reached",
  ];
  const after = ["### Requirement: Alpha", "### Requirement: Beta", "#### Scenario: Bound reached"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": after })), [
    "missing scenario before.md:2 Alpha :: Bound reached",
  ]);
});

test("[AC-3 | Loss check script: Lettered requirement number | FR-408, FR-403] Requirement 1a is not Requirement 1", () => {
  const before = ["### Requirement 1: Read", "", "### Requirement 1a: Read again"];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement 1: Read"], "history.md": ["# history"] });
  const r = check(dir, WITH_HISTORY);
  assertFindings(r, ["missing requirement before.md:3 Requirement 1a"]);
  assert.strictEqual(r.checked, 2);
});

test("[Loss check script | FR-408] keeping only Requirement 1a reports Requirement 1", () => {
  const before = ["### Requirement 1: Read", "### Requirement 1a: Read again"];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement 1a: Read again"] });
  assertFindings(check(dir), ["missing requirement before.md:1 Requirement 1"]);
});

test("[Name items by stable identifiers | FR-403] a scenario of a numbered requirement is named by the number", () => {
  const before = ["### Requirement 4: Limits", "#### Scenario: Bound reached"];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement 4: Limits"] });
  assertFindings(check(dir), ["missing scenario before.md:2 Requirement 4 :: Bound reached"]);
});

test("[Loss check script | FR-408, NFR-055] one occurrence in the body and one in an entry needs only one", () => {
  const before = [
    "### Requirement: Alpha",
    "#### Scenario: Runs",
    "## Change Log: 2026-12-13",
    "### MODIFIED Requirements",
    "#### Requirement: Alpha",
    "##### Scenario: Runs",
  ];
  const after = ["### Requirement: Alpha", "#### Scenario: Runs"];
  assertFindings(check(makeDir({ "before.md": before, "after.md": after })), []);
});

test("[Loss check script | FR-408] a block with two occurrences needs two in the merged version", () => {
  const before = ["### Requirement: Alpha", "#### Scenario: Twice", "#### Scenario: Twice"];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement: Alpha", "#### Scenario: Twice"] });
  const r = check(dir);
  assert.strictEqual(r.findings.length, 1, r.stdout);
  assert.match(r.findings[0], /^missing scenario before\.md:[23] Alpha :: Twice$/);
  assert.strictEqual(r.counts.missing, 1);
});

test("[Loss check script | FR-408] one number with two titles gives one title-differs line", () => {
  const before = [
    "### Requirement 2: Old title",
    "## Change Log: 2026-12-13",
    "### ADDED Requirements",
    "#### Requirement 2: Another title",
  ];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement 2: Old title"] });
  const r = check(dir);
  assert.strictEqual(r.findings.length, 1, r.stdout);
  assert.match(r.findings[0], /^title-differs requirement before\.md:[14] Requirement 2$/);
  assert.deepStrictEqual(r.counts, { missing: 0, toHistory: 0, titleDiffers: 1 });
});

test("[Loss check script | FR-408] titles that differ only by a status label do not differ", () => {
  const before = [
    "### Requirement 2: Same title",
    "## Change Log: 2026-12-13",
    "### MODIFIED Requirements",
    "#### Requirement 2: Same title (PLANNED (1.12.0))",
  ];
  const dir = makeDir({ "before.md": before, "after.md": ["### Requirement 2: Same title"] });
  assertFindings(check(dir), []);
});

// ---------------------------------------------------------------------------------------------------------------
// Id ranges
// ---------------------------------------------------------------------------------------------------------------

const refs = (text) => ["**Requirement refs:** " + text];

test("[Loss check script | FR-408] a range in the earlier version is expanded, and a lost id inside it is reported", () => {
  const dir = makeDir({ "before.md": refs("FR-399 to FR-402"), "after.md": refs("FR-399, FR-400, FR-402") });
  const r = check(dir);
  assertFindings(r, ["missing ref before.md:1 FR-401"]);
  assert.strictEqual(r.checked, 4);
});

test("[Loss check script | FR-408] a range in the merged version covers the ids listed before", () => {
  const dir = makeDir({ "before.md": refs("FR-399, FR-400, FR-401"), "after.md": refs("FR-399 to FR-401") });
  assertFindings(check(dir), []);
});

test("[Loss check script | FR-408] a range of exactly 1,000 ids is expanded whole", () => {
  const dir = makeDir({ "before.md": refs("FR-1001 to FR-2000"), "after.md": refs("FR-1001, FR-2000") });
  const r = check(dir);
  assert.strictEqual(r.checked, 1000);
  assert.strictEqual(r.counts.missing, 998);
});

test("[Loss check script | FR-408, NFR-056] a range of more than 1,000 ids keeps only its two ends", () => {
  const dir = makeDir({ "before.md": refs("FR-1001 to FR-2001"), "after.md": refs("FR-1001") });
  const r = check(dir);
  assertFindings(r, ["missing ref before.md:1 FR-2001"]);
  assert.strictEqual(r.checked, 2);
});

test("[Loss check script | FR-408, NFR-056] at most 10,000 ids are read from one field", () => {
  const ranges = [];
  for (let i = 1; i <= 11; i += 1) ranges.push(`FR-${i * 1000 + 1} to FR-${(i + 1) * 1000}`);
  const r = check(makeDir({ "before.md": refs(ranges.join(", ")), "after.md": ["empty"] }));
  assert.strictEqual(r.checked, 10000);
  assert.strictEqual(r.counts.missing, 10000);
});

// ---------------------------------------------------------------------------------------------------------------
// Fenced blocks
// ---------------------------------------------------------------------------------------------------------------

[
  { label: "a shorter fence of the same character", open: "````md", inner: "```", close: "````" },
  { label: "a fence of the other character", open: "~~~", inner: "```", close: "~~~" },
  { label: "a backtick block holding tildes", open: "```", inner: "~~~", close: "```" },
].forEach(({ label, open, inner, close }) => {
  test(`[Loss check script | FR-408] fenced text is skipped, and ${label} does not end the block`, () => {
    const before = [
      "### Requirement: Real",
      open,
      "#### Scenario: Fenced one",
      inner,
      "#### Scenario: Fenced two",
      close,
      "#### Scenario: Visible",
    ];
    const r = check(makeDir({ "before.md": before, "after.md": ["### Requirement: Real"] }));
    assertFindings(r, ["missing scenario before.md:7 Real :: Visible"]);
    assert.strictEqual(r.checked, 2);
  });
});

test("[Loss check script | FR-408] a longer fence of the same character ends the block", () => {
  const before = ["```", "text", "````", "### Requirement: After the block"];
  const dir = makeDir({ "before.md": before, "after.md": ["empty"] });
  assertFindings(check(dir), ["missing requirement before.md:4 After the block"]);
});

test("[Loss check script | FR-408] a fence line with an info string does not end a three-backtick block", () => {
  const before = ["### Requirement: Real", "```", "```js", "```", "#### Scenario: Lost"];
  const r = check(makeDir({ "before.md": before, "after.md": ["### Requirement: Real"] }));
  assertFindings(r, ["missing scenario before.md:5 Real :: Lost"]);
});

test("[Loss check script | FR-408] a fence line indented four spaces does not end the block", () => {
  const before = ["```md", "    ```", "### Requirement: Inside", "```", "### Requirement: Outside"];
  const r = check(makeDir({ "before.md": before, "after.md": "" }));
  assertFindings(r, ["missing requirement before.md:5 Outside"]);
  assert.strictEqual(r.checked, 1);
});

test("[Loss check script | FR-408] an item that the merged version holds only inside a fence is missing", () => {
  const dir = makeDir({
    "before.md": ["### Requirement: Alpha"],
    "after.md": ["```", "### Requirement: Alpha", "```"],
  });
  assertFindings(check(dir), ["missing requirement before.md:1 Alpha"]);
});

test("[Loss check script | FR-408] a line that starts with an inline span does not open a block", () => {
  const before = ["```a span``` starts this line.", "### Requirement: Gone"];
  const dir = makeDir({ "before.md": before, "after.md": ["empty"] });
  assertFindings(check(dir), ["missing requirement before.md:2 Gone"]);
});

test("[Loss check script | FR-408] inline spans, inner info strings, and list-item fences do not hide later headings", () => {
  const before = [
    "Write ```a span``` in the text.",
    "### Requirement: After the span",
    "````",
    "```js",
    "````",
    "### Requirement: After the block",
    "- ```",
    "  ### Requirement: In the list fence",
    "  ```",
    "### Requirement: After the list",
  ];
  const r = check(makeDir({ "before.md": before, "after.md": ["empty"] }));
  assertFindings(r, [
    "missing requirement before.md:2 After the span",
    "missing requirement before.md:6 After the block",
    "missing requirement before.md:10 After the list",
  ]);
  assert.strictEqual(r.checked, 3);
});

// ---------------------------------------------------------------------------------------------------------------
// Design reference
// ---------------------------------------------------------------------------------------------------------------

const DESIGN = [
  "# Design reference",
  "",
  "## 1. spec-alpha.md: Change Log 2026-12-16",
  "",
  "### ADDED Requirements",
  "",
  "#### Requirement 7: From the design",
  "",
  "## 2. spec-beta.md: Change Log 2026-12-16",
  "",
  "### ADDED Requirements",
  "",
  "#### Requirement 8: Of another spec",
];

test("[Loss check script | FR-408, NFR-055] --before-design adds only the sections that name the --spec file", () => {
  const dir = makeDir({ "before.md": ["# spec-alpha"], "design.md": DESIGN, "after.md": ["# spec-alpha"] });
  const r = check(dir, [...BASIC, "--before-design", "design.md", "--spec", "spec-alpha.md"]);
  assertFindings(r, ["missing requirement design.md:7 Requirement 7"]);
  assert.strictEqual(r.checked, 1);
});

test("[Loss check script | FR-408] a section naming old-spec-alpha.md is not a section of spec-alpha.md", () => {
  const design = [
    "## 1. spec-alpha.md: Change Log 2026-12-16",
    "#### Requirement: Own",
    "## 2. old-spec-alpha.md: Change Log 2026-12-16",
    "#### Requirement: Of the old file",
  ];
  const dir = makeDir({ "before.md": ["a"], "design.md": design, "after.md": ["a"] });
  const r = check(dir, [...BASIC, "--before-design", "design.md", "--spec", "spec-alpha.md"]);
  assertFindings(r, ["missing requirement design.md:2 Own"]);
  assert.strictEqual(r.checked, 1);
});

test("[Loss check script | FR-408] --before-design without --spec is a bad argument, exit 2", () => {
  const dir = makeDir({ "before.md": ["a"], "design.md": DESIGN, "after.md": ["a"] });
  assertNotRun(run(dir, [...BASIC, "--before-design", "design.md"]));
});

["/", "spec-z.md"].forEach((spec) => {
  test(`[Loss check script | FR-408] --spec ${spec} that no design section names exits 2`, () => {
    const design = ["## spec-a.md: Change Log 2026-12-16", "#### Requirement: Alpha"];
    const dir = makeDir({ "before.md": ["a"], "design.md": design, "after.md": ["a"] });
    assertNotRun(run(dir, [...BASIC, "--before-design", "design.md", "--spec", spec]));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// History file
// ---------------------------------------------------------------------------------------------------------------

const history = (...headings) => [
  "# History",
  "",
  "## Removed text",
  "",
  ...headings.flatMap((h) => [h, "", "```", "old text", "```", ""]),
];

test("[Loss check script | FR-408] an absent item named under Removed text is to-history, not missing", () => {
  const dir = makeDir({
    "before.md": FULL,
    "after.md": without(FULL, "#### Scenario: Total dropped", "| RULE-001 | A total is positive |"),
    "history.md": history(
      "### Keep the total :: Total dropped (removed 2026-12-31)",
      "### RULE-001 (removed 2026-12-31)"
    ),
  });
  assertFindings(check(dir, WITH_HISTORY), [
    `to-history scenario before.md:${lineOf(FULL, "#### Scenario: Total dropped")} Keep the total :: Total dropped`,
    `to-history rule before.md:${lineOf(FULL, "| RULE-001 | A total is positive |")} RULE-001`,
  ]);
});

test("[Loss check script | FR-408] a scenario of a removed requirement is to-history with its requirement", () => {
  const before = ["### Requirement 4: Limits", "#### Scenario: Bound reached"];
  const dir = makeDir({
    "before.md": before,
    "after.md": ["empty"],
    "history.md": history("### Requirement 4 (removed 2026-12-31)"),
  });
  assertFindings(check(dir, WITH_HISTORY), [
    "to-history requirement before.md:1 Requirement 4",
    "to-history scenario before.md:2 Requirement 4 :: Bound reached",
  ]);
});

test("[Loss check script | FR-408] a removed heading for Requirement 1 does not cover Requirement 1a", () => {
  const before = ["### Requirement 1: Read", "### Requirement 1a: Read again"];
  const dir = makeDir({
    "before.md": before,
    "after.md": ["empty"],
    "history.md": history("### Requirement 1 (removed 2026-12-31)"),
  });
  assertFindings(check(dir, WITH_HISTORY), [
    "to-history requirement before.md:1 Requirement 1",
    "missing requirement before.md:2 Requirement 1a",
  ]);
});

[
  { label: "no date", lines: ["## Removed text", "", "### Alpha (removed)"] },
  { label: "another section", lines: ["## Notes", "", "### Alpha (removed 2026-12-31)"] },
  {
    label: "a later section after Removed text",
    lines: ["## Removed text", "", "## Notes", "", "### Alpha (removed 2026-12-31)"],
  },
  { label: "a fenced block", lines: ["## Removed text", "", "````", "### Alpha (removed 2026-12-31)", "````"] },
].forEach(({ label, lines }) => {
  test(`[Loss check script | FR-408] a history heading with ${label} leaves the item missing`, () => {
    const dir = makeDir({ "before.md": ["### Requirement: Alpha"], "after.md": ["empty"], "history.md": lines });
    assertFindings(check(dir, WITH_HISTORY), ["missing requirement before.md:1 Alpha"]);
  });
});

test("[Loss check script | FR-408] an item the merged version keeps gives no line though the history names it", () => {
  const dir = makeDir({
    "before.md": ["### Requirement: Alpha"],
    "after.md": ["### Requirement: Alpha"],
    "history.md": history("### Alpha (removed 2026-12-31)"),
  });
  assertFindings(check(dir, WITH_HISTORY), []);
});

// ---------------------------------------------------------------------------------------------------------------
// Exit 2: the check did not run
// ---------------------------------------------------------------------------------------------------------------

test("[AC-4 | Loss check script: Unreadable input | FR-408] a --before path that does not exist exits 2", () => {
  assertNotRun(run(makeDir({ "after.md": ["a"] }), BASIC));
});

[
  { label: "no arguments", args: [] },
  { label: "no --after", args: ["--before", "before.md"] },
  { label: "no --before", args: ["--after", "after.md"] },
  { label: "--before without a value", args: ["--after", "after.md", "--before"] },
  { label: "an unknown flag", args: [...BASIC, "--nope"] },
  { label: "a missing --after file", args: ["--before", "before.md", "--after", "gone.md"] },
  { label: "a missing --history file", args: [...BASIC, "--history", "gone.md"] },
  { label: "a missing --before-design file", args: [...BASIC, "--before-design", "gone.md", "--spec", "spec-a.md"] },
  { label: "a directory as --before", args: ["--before", ".", "--after", "after.md"] },
  { label: "a directory as --after", args: ["--before", "before.md", "--after", "."] },
].forEach(({ label, args }) => {
  test(`[Loss check script | FR-408, NFR-056] ${label} exits 2 with the reason on stderr`, () => {
    assertNotRun(run(makeDir({ "before.md": ["a"], "after.md": ["a"] }), args));
  });
});

test("[Loss check script | FR-408, NFR-056] a FIFO is not a regular file: exit 2 without blocking", () => {
  const dir = makeDir({ "after.md": ["a"] });
  childProcess.execFileSync("mkfifo", [path.join(dir, "before.md")]);
  assertNotRun(run(dir, BASIC));
});

test(
  "[Loss check script | FR-408] a file without read permission exits 2",
  { skip: process.getuid && process.getuid() === 0 ? "root reads any file" : false },
  () => {
    const dir = makeDir({ "before.md": ["a"], "after.md": ["a"] });
    fs.chmodSync(path.join(dir, "before.md"), 0o000);
    assertNotRun(run(dir, BASIC));
  }
);

const textOfSize = (size) => ("x".repeat(79) + "\n").repeat(Math.ceil(size / 80)).slice(0, size);

test("[Loss check script | FR-408, NFR-056] files of exactly 5,242,880 bytes are read", () => {
  const dir = makeDir({ "before.md": textOfSize(MAX_BYTES), "after.md": textOfSize(MAX_BYTES) });
  assertFindings(check(dir), []);
});

["before.md", "after.md"].forEach((big) => {
  test(`[Loss check script | FR-408, NFR-056] ${big} one byte over 5,242,880 exits 2`, () => {
    const files = { "before.md": "a\n", "after.md": "a\n" };
    files[big] = textOfSize(MAX_BYTES + 1);
    assertNotRun(run(makeDir(files), BASIC));
  });
});

test("[Loss check script | FR-408, NFR-056] 300 fields of 1,000 ids each exit 2", () => {
  const before = Array(300).fill("**Requirement refs:** FR-1000 to FR-1999");
  assertNotRun(run(makeDir({ "before.md": before, "after.md": ["empty"] }), BASIC));
});

test("[Loss check script | FR-408, NFR-056] a 1,000,000-character name with 1,000 scenarios exits 2", () => {
  const before = ["### Requirement: " + "R".repeat(1000000)];
  for (let i = 0; i < 1000; i += 1) before.push("#### Scenario: s" + i);
  assertNotRun(run(makeDir({ "before.md": before, "after.md": ["empty"] }), BASIC));
});

// One requirement and `total - 1` scenarios, so the run holds `total` identifiers, each once.
function manyIdentifiers(total) {
  const before = ["### Requirement: R"];
  for (let i = 1; i < total; i += 1) before.push("#### Scenario: s" + i);
  return makeDir({ "before.md": before, "after.md": "" });
}

test("[Loss check script | FR-408, NFR-056] a run of exactly 200,000 identifiers runs", () => {
  const r = check(manyIdentifiers(200000));
  assert.strictEqual(r.checked, 200000);
  assert.strictEqual(r.counts.missing, 200000);
});

test("[Loss check script | FR-408, NFR-056] a run of 200,001 identifiers exits 2", () => {
  assertNotRun(run(manyIdentifiers(200001), BASIC));
});

// Identifier characters: a scenario counts as its requirement name plus its own name, with no separator. A
// requirement of 19,000, 999 scenarios of 6 characters (19,006 each), and a second requirement that pads the sum
// to `total`.
function identifierCharacters(total) {
  const name = "R".repeat(19000);
  const before = ["### Requirement: " + name];
  for (let i = 0; i < 999; i += 1) before.push("#### Scenario: s" + String(i).padStart(5, "0"));
  const used = 19000 + 999 * (19000 + 6);
  before.push("### Requirement: " + "P".repeat(total - used));
  return makeDir({ "before.md": before, "after.md": "" });
}

test("[Loss check script | FR-408, NFR-056] a run of exactly 20,000,000 identifier characters runs", () => {
  const r = check(identifierCharacters(20000000));
  assert.strictEqual(r.checked, 1001);
  assert.strictEqual(r.counts.missing, 1001);
});

test("[Loss check script | FR-408, NFR-056] a run of 20,000,001 identifier characters exits 2", () => {
  assertNotRun(run(identifierCharacters(20000001), BASIC));
});

// ---------------------------------------------------------------------------------------------------------------
// Content is data
// ---------------------------------------------------------------------------------------------------------------

test("[Both scripts treat content as data | NFR-056] printed identifier parts are cut to 60 characters, paths are whole", () => {
  const req = "R".repeat(100);
  const scen = "S".repeat(100);
  const name = "earlier-" + "p".repeat(100) + ".md";
  const dir = makeDir({ [name]: ["### Requirement: " + req, "#### Scenario: " + scen], "after.md": ["empty"] });
  assertFindings(check(dir, ["--before", name, "--after", "after.md"]), [
    `missing requirement ${name}:1 ${"R".repeat(60)}`,
    `missing scenario ${name}:2 ${"R".repeat(60)} :: ${"S".repeat(60)}`,
  ]);
});

test("[Both scripts treat content as data | NFR-056] matching uses the uncut text", () => {
  const head = "S".repeat(60);
  const before = ["### Requirement: Alpha", `#### Scenario: ${head} one`, `#### Scenario: ${head} two`];
  const after = ["### Requirement: Alpha", `#### Scenario: ${head} one`];
  assertFindings(check(makeDir({ "before.md": before, "after.md": after })), [
    `missing scenario before.md:3 Alpha :: ${head}`,
  ]);
});

test("[Both scripts treat content as data | NFR-056] control characters in a path or identifier print as ?", () => {
  const name = "earlier\u001b.md";
  const dir = makeDir({ [name]: ["### Requirement: A\u001b[31mB\u0007C"], "after.md": ["empty"] });
  assertFindings(check(dir, ["--before", name, "--after", "after.md"]), [
    "missing requirement earlier?.md:1 A?[31mB?C",
  ]);
});

test("[Both scripts treat content as data | NFR-056] names that are object keys or regex syntax are plain text", () => {
  const names = ["__proto__", "constructor", "toString", "(a+)+$", ".*"];
  const before = names.map((n) => "### Requirement: " + n);
  const dir = makeDir({ "before.md": before, "after.md": ["empty"] });
  assertFindings(
    check(dir),
    names.map((n, i) => `missing requirement before.md:${i + 1} ${n}`)
  );
});

function snapshot(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .map((e) => {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) return [e.name, snapshot(full)];
      return [e.name, e.isFile() ? fs.readFileSync(full).toString("base64") : "special"];
    })
    .sort((a, b) => a[0].localeCompare(b[0]));
}

test("[AC-1 | Both scripts treat content as data: Hostile fixture | NFR-056] no command, no named path, no write, exit 0", () => {
  const dir = tempDir();
  const canary = path.join(dir, "canary");
  // Opening the FIFO would block until the timeout, so a finished run shows that no named path was opened.
  const fifo = path.join(dir, "trap.md");
  childProcess.execFileSync("mkfifo", [fifo]);
  const before = [
    `### Requirement: $(touch ${canary})`,
    `#### Scenario: \`touch ${canary}\`; touch ${canary} | sh`,
    "### Requirement: ../../etc/passwd",
    `### Requirement: [link](${fifo})`,
    `**Requirement refs:** FR-901, ${fifo}, ../../etc/passwd`,
    `| KL-91 | $(touch ${canary}) | ${fifo} | \u001b]0;title\u0007 | ; rm -rf . |`,
    `| RULE-001 | ${fifo} |`,
    "### Requirement: " + "a".repeat(1000000),
    "| " + "|".repeat(1000000),
    "**Requirement refs:** " + "FR-".repeat(333333),
  ];
  fs.writeFileSync(path.join(dir, "before.md"), before.join("\n") + "\n");
  fs.writeFileSync(path.join(dir, "after.md"), `see ${fifo}\n@${fifo}\n`);
  fs.writeFileSync(path.join(dir, "history.md"), `## Removed text\n\n### ${fifo} (removed 2026-12-31)\n`);
  const saved = snapshot(dir);

  const r = check(dir, WITH_HISTORY);

  assert.ok(r.counts.missing > 0);
  assert.doesNotMatch(r.stdout, /[\u0000-\u0009\u000b-\u001f\u007f]/);
  assert.ok(!fs.existsSync(canary), "no command ran");
  assert.deepStrictEqual(snapshot(dir), saved);
});

test("[Both scripts treat content as data | NFR-056] a run writes no file", () => {
  const dir = makeDir({ "before.md": FULL, "after.md": ["empty"], "history.md": ["# history"] });
  const saved = snapshot(dir);
  check(dir, WITH_HISTORY);
  assert.deepStrictEqual(snapshot(dir), saved);
});
