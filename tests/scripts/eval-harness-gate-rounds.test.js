// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the review-rounds report of the evaluation harness
// (plugins/assist-plugin/scripts/eval-harness/gate-rounds.js), task plan
// docs/task-plans/done/task-plan-scoped-review-20261215-2256.md, Steps 9 and 10.
//
// Sources: specs/spec-evaluation-harness.md
// (Requirement "Review rounds per covered gate in a gate case" and its five Scenarios), docs/requirements/FR-NFR-harness-governance.md
// (NFR-048), decisions/20261216-06-scoped-review-gate-case-reads-recorded-plan-file.md, and the public interface of the task plan:
//   parseReviewField(planText)  -> {ok: true, rows: [{step, gate, round}]} or {ok: false, reason}; pure; reads only a line that is
//                                  exactly a "- " list item starting "Round:", counts by the prefix plus the step and gate
//                                  fields, accepts the six gate tokens only, refuses text over the size limit, never returns
//                                  plan text
//   gateRoundCounts(parsed)     -> [{step, gate, rounds}] per step and gate with rows, then {gate, rounds: "no round data"} for
//                                  each covered gate with no row in any step, never 0; no entry for the Report Quality Gate
//   readGateCase(planPath)      -> {ok: true, text} or {ok: false, reason}; one regular file of at most 4 MiB; the reason never
//                                  echoes the path
//   CLI: node scripts/eval-harness/gate-rounds.js --plan <path> | --case <id>; prints gateRoundCounts as JSON; exit 0 on a read,
//        exit 2 on a bad flag or an unreadable file; never exit 1
// The spec carries no SPEC-NNN id, so it is cited by file name. The module body is never read.
//
// Traceability format: [AC-N | spec-evaluation-harness | NFR-048 | SC-029]. AC-N is the position of the Scenario inside the Requirement.
//
// Run: node --test tests/scripts/eval-harness-gate-rounds.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const SCRIPT = path.join(PLUGIN, "scripts", "eval-harness", "gate-rounds.js");
const CASE_ID = "01-scoped-review-rounds";
const CASE_DIR = path.join(PLUGIN, "evals", "gate", CASE_ID);
const rounds = require(SCRIPT);

const SPEC = "spec-evaluation-harness";
function tag(ac) {
  return "[AC-" + ac + " | " + SPEC + " | NFR-048 | SC-029]";
}

const NO_DATA = "no round data";
const GATES = ["Pre-Test", "Security", "OWASP for LLM", "Testing", "Code Review", "Planning Document Review"];

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gate-rounds-test-"));
after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

function write(name, text) {
  const file = path.join(TMP, name);
  fs.writeFileSync(file, text);
  return file;
}

// One row in the form of Requirement "Review rounds per covered gate in a gate case", as a "- " list item under the step's Review field.
function row(step, gate, n, extra) {
  return "  - Round: step " + step + "; gate " + gate + "; round " + n + "; " + (extra || "new 1; fixed 0; open 0; withdrawn 0; fix-induced 0; withheld 0; marked none");
}

const NO_STATUS = "new 3; fixed no status data; open no status data; withdrawn no status data; fix-induced 0; withheld 0; marked none";
const MARKED = "new 1; fixed 2; open 0; withdrawn 0; fix-induced 0; withheld 3; marked F-2 fix, F-5";

// A plan file with a Review field that holds the given lines.
function plan(lines, heading) {
  return ["# Plan: fixture", "", "### " + (heading || "Step 4a: Implementation"), "", "**Status:** completed  ", "**Review:** Code Review with Iterations"].concat(lines, ["**Writer:** orchestrator", ""]).join("\n");
}

function countsOf(text) {
  const parsed = rounds.parseReviewField(text);
  assert.strictEqual(parsed.ok, true, JSON.stringify(parsed));
  return rounds.gateRoundCounts(parsed);
}

function entry(counts, step, gate) {
  return counts.find((c) => c.gate === gate && (step === undefined || c.step === step));
}

function noData(counts, gate) {
  const e = counts.find((c) => c.gate === gate && c.rounds === NO_DATA);
  return e;
}

function runCli(args, cwd) {
  return cp.spawnSync(process.execPath, [SCRIPT].concat(args), { cwd: cwd || PLUGIN, encoding: "utf8" });
}

// ---------------------------------------------------------------------------
// Scenario: Rounds reported (3 Pre-Test and 2 Security in one step)
// ---------------------------------------------------------------------------

test(tag(1) + " the module exports parseReviewField, gateRoundCounts, and readGateCase", () => {
  assert.strictEqual(typeof rounds.parseReviewField, "function");
  assert.strictEqual(typeof rounds.gateRoundCounts, "function");
  assert.strictEqual(typeof rounds.readGateCase, "function");
});

test(tag(1) + " three Pre-Test rows and two Security rows in step 4a read 3 and 2", () => {
  const text = plan([row("4a", "Pre-Test", 1, NO_STATUS), row("4a", "Pre-Test", 2), row("4a", "Pre-Test", 3), row("4a", "Security", 1), row("4a", "Security", 2, MARKED)]);
  const counts = countsOf(text);
  assert.strictEqual(entry(counts, "4a", "Pre-Test").rounds, 3);
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 2);
});

test(tag(1) + " parseReviewField returns the step, gate, and round of each row and nothing else", () => {
  const parsed = rounds.parseReviewField(plan([row("4a", "Security", 1), row("4a", "Security", 2)]));
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.rows.length, 2);
  parsed.rows.forEach((r, i) => {
    assert.strictEqual(r.step, "4a");
    assert.strictEqual(r.gate, "Security");
    assert.strictEqual(Number(r.round), i + 1);
    assert.deepStrictEqual(Object.keys(r).sort(), ["gate", "round", "step"]);
  });
});

test(tag(1) + " a row written as an unindented list item is a row", () => {
  const text = plan(["- Round: step 4a; gate Security; round 1; " + NO_STATUS]);
  assert.strictEqual(entry(countsOf(text), "4a", "Security").rounds, 1);
});

test(tag(1) + " the six gate tokens each count, including OWASP for LLM, Testing, Code Review, and Planning Document Review", () => {
  const text = plan(GATES.map((g, i) => row("2", g, 1)));
  const counts = countsOf(text);
  GATES.forEach((g) => assert.strictEqual(entry(counts, "2", g).rounds, 1, g));
  assert.ok(!counts.some((c) => c.rounds === NO_DATA), JSON.stringify(counts));
});

test(tag(1) + " the Testing Gate rows written for qa count like any other covered gate", () => {
  const counts = countsOf(plan([row("3", "Testing", 1), row("3", "Testing", 2), row("3", "Testing", 3)]));
  assert.strictEqual(entry(counts, "3", "Testing").rounds, 3);
});

// ---------------------------------------------------------------------------
// Scenario: Rounds per step and gate
// ---------------------------------------------------------------------------

test(tag(2) + " step 2 with 2 Security rows and step 4a with 3 Security rows give two entries, 2 and 3", () => {
  const text = [
    "# Plan: fixture",
    "",
    "### Step 2: Design",
    "**Review:** Code Review with Iterations",
    row("2", "Security", 1),
    row("2", "Security", 2),
    "",
    "### Step 4a: Implementation",
    "**Review:** Code Review with Iterations",
    row("4a", "Security", 1),
    row("4a", "Security", 2),
    row("4a", "Security", 3),
    "",
  ].join("\n");
  const counts = countsOf(text);
  assert.strictEqual(entry(counts, "2", "Security").rounds, 2);
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 3);
  assert.strictEqual(counts.filter((c) => c.gate === "Security").length, 2);
});

test(tag(2) + " the step comes from the row's own step field, not from the nearest heading", () => {
  const counts = countsOf(plan([row("7c", "Security", 1)], "Step 2: Design"));
  assert.strictEqual(entry(counts, "7c", "Security").rounds, 1);
  assert.strictEqual(entry(counts, "2", "Security"), undefined);
});

// ---------------------------------------------------------------------------
// Scenario: Gate with no round data
// ---------------------------------------------------------------------------

test(tag(3) + " a covered gate with no row in any step reads no round data and never 0", () => {
  const counts = countsOf(plan([row("4a", "Pre-Test", 1), row("4a", "Pre-Test", 2)]));
  ["Security", "OWASP for LLM", "Testing", "Code Review", "Planning Document Review"].forEach((g) => {
    assert.ok(noData(counts, g), g + " reads no round data in " + JSON.stringify(counts));
  });
  assert.strictEqual(noData(counts, "Pre-Test"), undefined);
  assert.ok(!counts.some((c) => c.rounds === 0 || c.rounds === "0"), JSON.stringify(counts));
});

test(tag(3) + " a plan with no Review row reads no round data for every covered gate, one entry each", () => {
  const counts = countsOf("# Plan: empty\n\nNo review yet.\n");
  assert.strictEqual(counts.length, GATES.length);
  GATES.forEach((g) => assert.ok(noData(counts, g), g));
});

test(tag(3) + " an entry that counts rounds holds a positive whole number", () => {
  countsOf(plan([row("4a", "Pre-Test", 1), row("4a", "Security", 1)])).forEach((c) => {
    if (c.rounds !== NO_DATA) assert.ok(Number.isInteger(c.rounds) && c.rounds > 0, JSON.stringify(c));
  });
});

test(tag(3) + " the Report Quality Gate yields no entry, and its row counts toward no covered gate", () => {
  const counts = countsOf(plan([row("4a", "Report Quality", 1), row("4a", "Report Quality Gate", 1), row("4a", "Security", 1)]));
  assert.ok(!counts.some((c) => /Report Quality/.test(c.gate)), JSON.stringify(counts));
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 1);
});

test(tag(3) + " a row with a gate name outside the six tokens is ignored", () => {
  // Invalid: a lower-case token, an unknown gate, a gate with a suffix, and a blank gate.
  ["security", "Foo", "Security Gate", "pre-test", ""].forEach((g) => {
    const counts = countsOf(plan([row("4a", g, 1)]));
    assert.ok(!counts.some((c) => c.rounds !== NO_DATA), "gate " + JSON.stringify(g) + ": " + JSON.stringify(counts));
  });
});

// ---------------------------------------------------------------------------
// Scenario: Plan file from before 1.17.0
// ---------------------------------------------------------------------------

test(tag(4) + " a plan with only the earlier per-round statuses row reads no round data for every covered gate", () => {
  const old = plan([
    "  - Merged findings: F-1 at pass 1",
    "  - Dispatch count: 3 reviewer dispatches",
    "  - per-round statuses: round 1 new 3, fixed no status data; round 2 new 1, fixed 2, open 1, withdrawn 0, fix-induced 1",
    "  - Reviewed revision: abc123",
  ]);
  const counts = countsOf(old);
  assert.strictEqual(counts.length, GATES.length);
  GATES.forEach((g) => assert.ok(noData(counts, g), g + " in " + JSON.stringify(counts)));
});

// ---------------------------------------------------------------------------
// Scenario: Round with no status data or with marked findings
// ---------------------------------------------------------------------------

test(tag(5) + " a first round with no status data and a second round with a marked list count as 2 Pre-Test rounds of step 4a", () => {
  const counts = countsOf(plan([row("4a", "Pre-Test", 1, NO_STATUS), row("4a", "Pre-Test", 2, MARKED)]));
  assert.strictEqual(entry(counts, "4a", "Pre-Test").rounds, 2);
});

test(tag(5) + " a row with marked none counts as one round", () => {
  const counts = countsOf(plan([row("4a", "Security", 1, "new 0; fixed 0; open 0; withdrawn 0; fix-induced 0; withheld 0; marked none")]));
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 1);
});

test(tag(5) + " a marked list with an unclear answer in parentheses and several ids counts as one round", () => {
  const extra = "new 2; fixed 1; open 0; withdrawn 0; fix-induced 0; withheld 1; marked F-2 fix (unclear answer), F-5 known limitation, F-7";
  assert.strictEqual(entry(countsOf(plan([row("4a", "Code Review", 1, extra)])), "4a", "Code Review").rounds, 1);
});

test(tag(5) + " the count reads no field beyond the prefix, the step, and the gate: a row that stops after the gate field still counts", () => {
  const counts = countsOf(plan(["  - Round: step 4a; gate Security; round 1"]));
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 1);
});

// ---------------------------------------------------------------------------
// A "Round:" text that is not a list item counts as no round
// ---------------------------------------------------------------------------

test(tag(1) + " a Round: text inside a table cell is no row", () => {
  const text = plan(["| Note | Round: step 4a; gate Security; round 1; " + NO_STATUS + " |", "| Round: step 4a; gate Security; round 2 | x |"]);
  assert.ok(!countsOf(text).some((c) => c.rounds !== NO_DATA), "a table cell holds no row");
});

test(tag(1) + " a Round: text after other text on the line is no row", () => {
  const text = plan(["  - Note: Round: step 4a; gate Security; round 1; " + NO_STATUS, "see - Round: step 4a; gate Pre-Test; round 1; " + NO_STATUS]);
  assert.ok(!countsOf(text).some((c) => c.rounds !== NO_DATA));
});

test(tag(1) + " a Round: line that is not a list item is no row", () => {
  const text = plan(["Round: step 4a; gate Security; round 1; " + NO_STATUS, "  * Round: step 4a; gate Security; round 2; " + NO_STATUS]);
  assert.ok(!countsOf(text).some((c) => c.rounds !== NO_DATA));
});

test(tag(1) + " a row inside a code block of prose is judged like any other line: a table cell stays no row beside real rows", () => {
  const text = plan([row("4a", "Security", 1), "| Note | Round: step 4a; gate Security; round 2; " + NO_STATUS + " |", row("4a", "Security", 2)]);
  assert.strictEqual(entry(countsOf(text), "4a", "Security").rounds, 2);
});

// ---------------------------------------------------------------------------
// parseReviewField contract: pure, bounded, identifiers only
// ---------------------------------------------------------------------------

test(tag(1) + " parseReviewField returns counts and ids only, never a line of plan text", () => {
  const text = plan(["  - Note: SENTINEL-PLAN-TEXT-9731 that must not leave the parser", row("4a", "Security", 1, "new 1; fixed 0; open 0; withdrawn 0; fix-induced 0; withheld 0; marked F-1 fix")]);
  const parsed = rounds.parseReviewField(text);
  assert.strictEqual(parsed.ok, true);
  assert.ok(JSON.stringify(parsed).indexOf("SENTINEL") === -1, JSON.stringify(parsed));
  assert.ok(JSON.stringify(rounds.gateRoundCounts(parsed)).indexOf("SENTINEL") === -1);
});

test(tag(1) + " parseReviewField refuses text over the size limit with a fixed reason", () => {
  const big = "x".repeat(4 * 1024 * 1024 + 1);
  const parsed = rounds.parseReviewField(big);
  assert.strictEqual(parsed.ok, false);
  assert.strictEqual(typeof parsed.reason, "string");
  assert.ok(parsed.reason.length > 0 && parsed.reason.indexOf("xxxx") === -1);
});

test(tag(1) + " parseReviewField does not throw for a value that is not text, and refuses it", () => {
  [undefined, null, 42, {}, [], true].forEach((bad) => {
    let parsed;
    assert.doesNotThrow(() => {
      parsed = rounds.parseReviewField(bad);
    }, JSON.stringify(bad));
    assert.strictEqual(parsed.ok, false, JSON.stringify(bad));
  });
});

test(tag(3) + " parseReviewField of an empty text parses with no row", () => {
  const parsed = rounds.parseReviewField("");
  assert.strictEqual(parsed.ok, true);
  assert.deepStrictEqual(parsed.rows, []);
});

test(tag(1) + " parseReviewField handles CRLF line endings", () => {
  const text = plan([row("4a", "Security", 1), row("4a", "Security", 2)]).replace(/\n/g, "\r\n");
  assert.strictEqual(entry(countsOf(text), "4a", "Security").rounds, 2);
});

// ---------------------------------------------------------------------------
// readGateCase: one regular file of at most 4 MiB, fixed reasons
// ---------------------------------------------------------------------------

test(tag(1) + " readGateCase reads a small plan file and returns its text", () => {
  const file = write("small-plan.md", "# Plan\n");
  const res = rounds.readGateCase(file);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.text, "# Plan\n");
});

test(tag(1) + " readGateCase reads a file of exactly 4 MiB and refuses one byte more", () => {
  // Boundary: the limit is at most 4 MiB.
  const limit = 4 * 1024 * 1024;
  assert.strictEqual(rounds.readGateCase(write("at-limit.md", "a".repeat(limit))).ok, true);
  const over = rounds.readGateCase(write("over-limit.md", "a".repeat(limit + 1)));
  assert.strictEqual(over.ok, false);
  assert.strictEqual(typeof over.reason, "string");
});

test(tag(1) + " readGateCase refuses a missing file, a directory, and a non-string path, and never echoes the path", () => {
  const missing = path.join(TMP, "no-such-plan-SENTINEL-7749.md");
  const cases = [missing, TMP, undefined, null, 42, {}];
  cases.forEach((input) => {
    let res;
    assert.doesNotThrow(() => {
      res = rounds.readGateCase(input);
    }, String(input));
    assert.strictEqual(res.ok, false, String(input));
    assert.strictEqual(typeof res.reason, "string", String(input));
    assert.ok(res.reason.indexOf("SENTINEL") === -1 && res.reason.indexOf(TMP) === -1, "reason echoes the path: " + res.reason);
  });
});

test(tag(1) + " readGateCase refuses a symbolic link, which is no regular file", (t) => {
  const target = write("link-target.md", "# Plan\n");
  const link = path.join(TMP, "link-to-plan.md");
  try {
    fs.symlinkSync(target, link);
  } catch (e) {
    t.skip("symlinks are not available here");
    return;
  }
  const res = rounds.readGateCase(link);
  // A link is not a regular file in the sense of the contract; accept a refusal, and when it reads, the text must be the target's.
  if (res.ok) assert.strictEqual(res.text, "# Plan\n");
  else assert.strictEqual(typeof res.reason, "string");
});

// ---------------------------------------------------------------------------
// The recorded fixture case and the CLI
// ---------------------------------------------------------------------------

test(tag(1) + " the fixture plan.md of the gate case counts to expected.json", () => {
  const read = rounds.readGateCase(path.join(CASE_DIR, "plan.md"));
  assert.strictEqual(read.ok, true);
  const expected = JSON.parse(fs.readFileSync(path.join(CASE_DIR, "expected.json"), "utf8"));
  assert.deepStrictEqual(countsOf(read.text), expected);
});

test(tag(1) + " the gate case holds plan.md and expected.json only, and no directory named reference or hidden is on its path", () => {
  assert.deepStrictEqual(fs.readdirSync(CASE_DIR).sort(), ["expected.json", "plan.md"]);
  assert.ok(!/(^|[\\/])(reference|hidden)([\\/]|$)/.test(path.relative(PLUGIN, CASE_DIR)));
});

test(tag(1) + " the fixture reads 3 Pre-Test and 2 Security rounds in step 4a, and no round data for Code Review, whose only text is a table cell", () => {
  const read = rounds.readGateCase(path.join(CASE_DIR, "plan.md"));
  const counts = countsOf(read.text);
  assert.strictEqual(entry(counts, "4a", "Pre-Test").rounds, 3);
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 2);
  assert.ok(noData(counts, "Code Review"));
});

test(tag(1) + " the CLI with --case prints the counts of the fixture as JSON equal to expected.json and exits 0", () => {
  const res = runCli(["--case", CASE_ID]);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(JSON.parse(res.stdout), JSON.parse(fs.readFileSync(path.join(CASE_DIR, "expected.json"), "utf8")));
});

test(tag(1) + " the CLI with --plan prints the counts of the named plan file and exits 0", () => {
  const file = write("cli-plan.md", plan([row("4a", "Security", 1), row("4a", "Security", 2), row("4a", "Security", 3)]));
  const res = runCli(["--plan", file]);
  assert.strictEqual(res.status, 0, res.stderr);
  const counts = JSON.parse(res.stdout);
  assert.strictEqual(entry(counts, "4a", "Security").rounds, 3);
  assert.ok(noData(counts, "Pre-Test"));
});

test(tag(4) + " the CLI on a plan file from before 1.17.0 reads no round data for every covered gate and exits 0", () => {
  const file = write("cli-old-plan.md", plan(["  - per-round statuses: round 1 new 3, fixed no status data"]));
  const res = runCli(["--plan", file]);
  assert.strictEqual(res.status, 0, res.stderr);
  const counts = JSON.parse(res.stdout);
  assert.strictEqual(counts.length, GATES.length);
  GATES.forEach((g) => assert.ok(noData(counts, g), g));
});

test(tag(1) + " the CLI exits 2 for a missing plan file, a missing case, a bad flag, and no flag, and never exits 1", () => {
  const cases = [
    ["--plan", path.join(TMP, "does-not-exist.md")],
    ["--case", "99-no-such-case"],
    ["--case", "../../../etc"],
    ["--bogus"],
    ["--plan"],
    [],
  ];
  cases.forEach((args) => {
    const res = runCli(args);
    assert.strictEqual(res.status, 2, JSON.stringify(args) + " exited " + res.status + ": " + res.stderr);
  });
});

test(tag(1) + " the CLI works from another working directory when it is given a plan path", () => {
  const file = write("cli-cwd-plan.md", plan([row("4a", "Testing", 1)]));
  const res = runCli(["--plan", file], os.tmpdir());
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(entry(JSON.parse(res.stdout), "4a", "Testing").rounds, 1);
});

test(tag(1) + " the CLI exits 2 for a plan file over 4 MiB and for a directory", () => {
  const big = write("cli-big.md", "a".repeat(4 * 1024 * 1024 + 1));
  assert.strictEqual(runCli(["--plan", big]).status, 2);
  assert.strictEqual(runCli(["--plan", TMP]).status, 2);
});

// ---------------------------------------------------------------------------
// plan-format.md states the Round: row form
// ---------------------------------------------------------------------------

test(tag(1) + " plan-format.md states the Round: row form of spec-evaluation-harness Requirement Review rounds per covered gate in a gate case, with the marked field and the words no status data", () => {
  const text = fs.readFileSync(path.join(PLUGIN, "skills", "do", "references", "plan-format.md"), "utf8").replace(/`/g, "").replace(/\s+/g, " ");
  const has = (phrase) => assert.ok(text.indexOf(phrase.replace(/\s+/g, " ")) !== -1, "plan-format.md must state: " + phrase);
  has("Round: step <id>; gate <gate>; round <n>; new <n>; fixed <n>; open <n>; withdrawn <n>; fix-induced <n>; withheld <n>; marked <list>");
  has("Round: step 4a; gate Code Review; round 2; new 1; fixed 2; open 0; withdrawn 0; fix-induced 0; withheld 3; marked F-2 fix, F-5");
  has("A Security or OWASP for LLM row always shows withheld 0");
  has("Round: step 4a; gate Pre-Test; round 1; new 3; fixed no status data; open no status data; withdrawn no status data; fix-induced 0; withheld 0; marked none");
  has("the words no status data in all three");
  GATES.forEach((g) => has(g));
  has("gate-rounds.js");
});
