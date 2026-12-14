// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for plugins/assist-plugin/scripts/check-document-budget.js, the advisory
// document-budget check the Planning Document Review Gate runs on each chain document (task plan
// docs/task-plans/task-plan-do-chain-cost-fixes-20261213.md, Steps 13, 14, and 22).
//
// Sources: specs/spec-document-budget-check.md (Requirements: Document-budget check runs inside the planning gate
// and never blocks; The token budget routes a document to a split before review; Token count by the
// characters-over-four estimate; Budget values are a tunable starting proposal; A missing or malformed
// configuration blocks nothing), specs/design-document-budget-check.md (Inputs and outputs, the token, line, and
// per-line character algorithms, flag assembly, configuration read), and the documented command line of the script:
//   node scripts/check-document-budget.js --kind spec|design|task-plan [--config FILE] FILE
// Exit codes: 0 the check ran (flags and a config-unreadable note included), 2 usage or operational error. The check
// never exits 1. The script's logic is never read; it runs as a child process and the tests assert on its JSON
// stdout and exit code.
//
// Output contract used (design "Inputs and outputs"): a flag is an object with a `kind` of `line`, `token`, or
// `per-line-char`, a measured value, the budget, and for `per-line-char` the 1-based line number; `splitRequired` is a
// boolean set by the token flag alone; the token figure carries `estimate: true`; an unreadable configuration yields a
// `config-unreadable` note and no flags. The tests locate these by walking the parsed JSON, so they do not depend on
// the nesting of the output or on the names of the measured-value and budget fields.
//
// Traceability format: [AC-N | spec file Requirement | FR/NFR ids]. The spec carries no SPEC-NNN id, so it is cited
// by file name. AC-N is the position of the Scenario inside its Requirement in the spec. A case with no Scenario of
// its own carries the Requirement name in place of an AC number.
//
// Run: node --test tests/scripts/check-document-budget.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const SCRIPT = path.join(PLUGIN, "scripts", "check-document-budget.js");
const DEFAULT_CONFIG = path.join(PLUGIN, "rules", "document-budgets.json");

const SPEC = "spec-document-budget-check.md";
const R_RUNS = SPEC + " Requirement: Document-budget check runs inside the planning gate and never blocks";
const R_SPLIT = SPEC + " Requirement: The token budget routes a document to a split before review";
const R_TOKEN = SPEC + " Requirement: Token count by the characters-over-four estimate";
const R_VALUES = SPEC + " Requirement: Budget values are a tunable starting proposal";
const R_CONFIG = SPEC + " Requirement: A missing or malformed configuration blocks nothing";

const BIG = 1000000;
const FLAG_KINDS = ["line", "token", "per-line-char"];

const tmpDirs = [];
function makeTmp(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

const WORK = makeTmp("docbudget-work-");
let fileCounter = 0;

function writeTmp(content, ext) {
  fileCounter += 1;
  const p = path.join(WORK, "f" + fileCounter + (ext || ".md"));
  fs.writeFileSync(p, content);
  return p;
}

// One budget triple applied to every kind, so a test can pick any --kind.
function configFor(lineBudget, tokenBudget, perLineCharBudget) {
  const budget = { lineBudget: lineBudget, tokenBudget: tokenBudget, perLineCharBudget: perLineCharBudget };
  return {
    documents: {
      spec: Object.assign({}, budget),
      design: Object.assign({}, budget),
      "task-plan": Object.assign({}, budget),
    },
  };
}

function writeConfig(cfg) {
  return writeTmp(typeof cfg === "string" ? cfg : JSON.stringify(cfg), ".json");
}

function runScript(scriptPath, args, cwd) {
  const r = childProcess.spawnSync(process.execPath, [scriptPath].concat(args), {
    encoding: "utf8",
    cwd: cwd || WORK,
    timeout: 20000,
  });
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch (e) {
    json = null;
  }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json: json };
}

function run(args, cwd) {
  return runScript(SCRIPT, args, cwd);
}

// Writes the document and a config for the given budgets, runs the check, and asserts the advisory exit 0.
function check(docText, budgets, kind) {
  const doc = writeTmp(docText);
  const cfg = writeConfig(configFor(budgets[0], budgets[1], budgets[2]));
  const res = run(["--kind", kind || "spec", "--config", cfg, doc]);
  assert.strictEqual(res.status, 0, "advisory check exits 0; stderr: " + res.stderr);
  assert.notStrictEqual(res.json, null, "stdout is JSON; got: " + res.stdout);
  return res;
}

function walk(node, visit) {
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, visit));
  } else if (node && typeof node === "object") {
    visit(node);
    Object.keys(node).forEach((k) => walk(node[k], visit));
  }
}

function flagsOf(json, kind) {
  const found = [];
  walk(json, (o) => {
    if (FLAG_KINDS.indexOf(o.kind) !== -1 && (kind === undefined || o.kind === kind)) found.push(o);
  });
  return found;
}

function valuesOfKey(json, key) {
  const found = [];
  walk(json, (o) => {
    if (Object.prototype.hasOwnProperty.call(o, key)) found.push(o[key]);
  });
  return found;
}

function holdsNumber(flag, n) {
  return Object.keys(flag).some((k) => flag[k] === n);
}

function repeatLines(count, width) {
  const line = "x".repeat(width);
  const lines = [];
  for (let i = 0; i < count; i += 1) lines.push(line);
  return lines.join("\n") + "\n";
}

function tableRow(totalChars) {
  return "| " + "c".repeat(totalChars - 4) + " |";
}

// ---------------------------------------------------------------------------------------------------------------
// Within every budget
// ---------------------------------------------------------------------------------------------------------------

test("within every budget: no flag, splitRequired false, exit 0 [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const res = check(repeatLines(5, 20), [10, 1000, 100]);
  assert.deepStrictEqual(flagsOf(res.json), []);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
  assert.ok(res.stdout.indexOf("config-unreadable") === -1);
});

test("within every budget under the shipped default config, run from an unrelated directory [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const doc = writeTmp("# Title\n\nOne short sentence.\n");
  const res = run(["--kind", "spec", doc], makeTmp("docbudget-cwd-"));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.notStrictEqual(res.json, null);
  assert.deepStrictEqual(flagsOf(res.json), []);
  assert.ok(res.stdout.indexOf("config-unreadable") === -1, "default config resolves from the plugin root");
});

test("empty document is within every budget [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const res = check("", [10, 1000, 100]);
  assert.deepStrictEqual(flagsOf(res.json), []);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
});

test("the check never modifies the document it measures [AC-1 | " + R_RUNS + " | FR-321]", () => {
  const body = repeatLines(30, 500);
  const doc = writeTmp(body);
  const cfg = writeConfig(configFor(5, 10, 50));
  const res = run(["--kind", "spec", "--config", cfg, doc]);
  assert.strictEqual(res.status, 0);
  assert.strictEqual(fs.readFileSync(doc, "utf8"), body);
});

// ---------------------------------------------------------------------------------------------------------------
// Line budget
// ---------------------------------------------------------------------------------------------------------------

test("over the line budget only: one line flag, no split, exit 0 [AC-2 | " + R_RUNS + " | FR-321]", () => {
  const res = check(repeatLines(12, 10), [10, BIG, BIG]);
  const flags = flagsOf(res.json);
  assert.strictEqual(flags.length, 1);
  assert.strictEqual(flags[0].kind, "line");
  assert.ok(holdsNumber(flags[0], 12), "flag reports the line count 12: " + JSON.stringify(flags[0]));
  assert.ok(holdsNumber(flags[0], 10), "flag reports the budget 10: " + JSON.stringify(flags[0]));
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
});

test("line count at the budget raises no flag, with or without a final newline [AC-2 | " + R_RUNS + " | FR-321]", () => {
  // Boundary: exactly at the budget. A trailing newline does not add a line.
  assert.deepStrictEqual(flagsOf(check(repeatLines(10, 10), [10, BIG, BIG]).json), []);
  const noFinalNewline = repeatLines(10, 10).replace(/\n$/, "");
  assert.deepStrictEqual(flagsOf(check(noFinalNewline, [10, BIG, BIG]).json), []);
});

test("line count one over the budget raises the line flag [AC-2 | " + R_RUNS + " | FR-321]", () => {
  const res = check(repeatLines(11, 10), [10, BIG, BIG]);
  assert.deepStrictEqual(flagsOf(res.json).map((f) => f.kind), ["line"]);
});

test("a line flag alone never sets splitRequired [AC-2 | " + R_SPLIT + " | FR-321]", () => {
  // Scenario: Line over budget but token within budget -> review without a split.
  const res = check(repeatLines(200, 10), [10, BIG, BIG]);
  assert.strictEqual(flagsOf(res.json, "token").length, 0);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
});

// ---------------------------------------------------------------------------------------------------------------
// Per-line character budget
// ---------------------------------------------------------------------------------------------------------------

test("a prose line over the per-line character budget is flagged with its 1-based line number [AC-3 | " + R_RUNS + " | FR-321, NFR-045]", () => {
  const lines = ["short one", "short two", "y".repeat(450), "short four", "short five"];
  const res = check(lines.join("\n") + "\n", [BIG, BIG, 400]);
  const flags = flagsOf(res.json);
  assert.strictEqual(flags.length, 1);
  assert.strictEqual(flags[0].kind, "per-line-char");
  assert.ok(holdsNumber(flags[0], 3), "flag names line 3: " + JSON.stringify(flags[0]));
  assert.ok(holdsNumber(flags[0], 450), "flag reports 450 characters: " + JSON.stringify(flags[0]));
  assert.ok(holdsNumber(flags[0], 400), "flag reports the 400 budget: " + JSON.stringify(flags[0]));
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
});

test("per-line boundary: 400 characters passes, 401 is flagged [AC-3 | " + R_VALUES + " | FR-321, NFR-045]", () => {
  assert.deepStrictEqual(flagsOf(check("a".repeat(400) + "\n", [BIG, BIG, 400]).json), []);
  const over = flagsOf(check("a".repeat(401) + "\n", [BIG, BIG, 400]).json);
  assert.deepStrictEqual(over.map((f) => f.kind), ["per-line-char"]);
  assert.ok(holdsNumber(over[0], 1));
});

test("every over-long prose line is flagged with its own line number [AC-3 | " + R_RUNS + " | FR-321, NFR-045]", () => {
  const lines = ["ok", "z".repeat(410), "ok", "z".repeat(420), "ok", "z".repeat(430)];
  const flags = flagsOf(check(lines.join("\n") + "\n", [BIG, BIG, 400]).json, "per-line-char");
  assert.strictEqual(flags.length, 3);
  [2, 4, 6].forEach((n) => {
    assert.ok(flags.some((f) => holdsNumber(f, n)), "a flag names line " + n);
  });
});

test("a 520-character table row is not flagged [AC-2 | " + R_VALUES + " | FR-321, NFR-045]", () => {
  const row = tableRow(520);
  assert.strictEqual(row.length, 520);
  const doc = ["| A | B |", "|---|---|", row, "after the table"].join("\n") + "\n";
  const res = check(doc, [BIG, BIG, 400]);
  assert.deepStrictEqual(flagsOf(res.json), []);
});

test("an indented table row over the budget is not flagged [AC-2 | " + R_VALUES + " | FR-321, NFR-045]", () => {
  const doc = "   " + tableRow(520) + "\n";
  assert.deepStrictEqual(flagsOf(check(doc, [BIG, BIG, 400]).json), []);
});

test("a table row does not hide a long prose line next to it [AC-2 | " + R_VALUES + " | FR-321, NFR-045]", () => {
  const doc = [tableRow(520), "p".repeat(450)].join("\n") + "\n";
  const flags = flagsOf(check(doc, [BIG, BIG, 400]).json);
  assert.deepStrictEqual(flags.map((f) => f.kind), ["per-line-char"]);
  assert.ok(holdsNumber(flags[0], 2), "only the prose line 2 is named");
});

test("a long line that starts with a pipe but holds no second pipe is prose and is flagged [AC-2 | " + R_VALUES + " | FR-321, NFR-045]", () => {
  // Boundary of the table-row definition: first non-space character is | and at least one more | follows.
  const doc = "|" + "w".repeat(450) + "\n";
  assert.deepStrictEqual(flagsOf(check(doc, [BIG, BIG, 400]).json).map((f) => f.kind), ["per-line-char"]);
});

test("a long line inside a fenced code block is flagged like any other non-table line [AC-3 | " + R_RUNS + " | FR-321]", () => {
  const doc = ["```", "d".repeat(450), "```"].join("\n") + "\n";
  const flags = flagsOf(check(doc, [BIG, BIG, 400]).json);
  assert.deepStrictEqual(flags.map((f) => f.kind), ["per-line-char"]);
  assert.ok(holdsNumber(flags[0], 2));
});

test("per-line characters count code points, so a surrogate-pair character counts once [AC-3 | " + R_RUNS + " | FR-321]", () => {
  // Boundary with a multi-unit character: 400 emoji are 400 characters (800 UTF-16 units).
  const emoji400 = "\u{1F600}".repeat(400);
  assert.deepStrictEqual(flagsOf(check(emoji400 + "\n", [BIG, BIG, 400]).json), []);
  const emoji401 = "\u{1F600}".repeat(401);
  assert.deepStrictEqual(flagsOf(check(emoji401 + "\n", [BIG, BIG, 400]).json).map((f) => f.kind), ["per-line-char"]);
});

// ---------------------------------------------------------------------------------------------------------------
// Token budget, the split decision, and the estimate
// ---------------------------------------------------------------------------------------------------------------

test("a 32,000-character document at an 8,000-token budget sits at the budget and raises no token flag [AC-1 | " + R_TOKEN + " | FR-321, NFR-045]", () => {
  const doc = repeatLines(400, 79); // 400 lines x (79 + newline) = 32,000 characters
  assert.strictEqual(doc.length, 32000);
  const res = check(doc, [BIG, 8000, BIG]);
  assert.strictEqual(flagsOf(res.json, "token").length, 0);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
  assert.ok(valuesOfKey(res.json, "estimate").every((v) => v === true), "any estimate label is true");
});

test("one character past 32,000 raises the token flag and splitRequired [AC-1 | " + R_SPLIT + " | FR-321]", () => {
  const doc = repeatLines(400, 79) + "y"; // 32,001 characters, ceil(32001 / 4) = 8,001
  const res = check(doc, [BIG, 8000, BIG]);
  const flags = flagsOf(res.json, "token");
  assert.strictEqual(flags.length, 1);
  assert.ok(holdsNumber(flags[0], 8001), "estimate 8001: " + JSON.stringify(flags[0]));
  assert.ok(holdsNumber(flags[0], 8000), "budget 8000: " + JSON.stringify(flags[0]));
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [true]);
});

test("token estimate is characters divided by four and is labeled an estimate [AC-1 | " + R_TOKEN + " | FR-321]", () => {
  const doc = repeatLines(500, 79); // 40,000 characters -> 10,000 tokens against an 8,000 budget
  assert.strictEqual(doc.length, 40000);
  const res = check(doc, [BIG, 8000, BIG]);
  const flags = flagsOf(res.json, "token");
  assert.strictEqual(flags.length, 1);
  assert.ok(holdsNumber(flags[0], 10000), "estimate 10000: " + JSON.stringify(flags[0]));
  const labels = valuesOfKey(res.json, "estimate");
  assert.ok(labels.length > 0 && labels.every((v) => v === true), "estimate:true present, never false: " + JSON.stringify(labels));
});

test("token boundary: 4 x budget characters passes, one more character is flagged [AC-1 | " + R_TOKEN + " | FR-321]", () => {
  const atBudget = "a".repeat(399) + "\n"; // 400 characters, budget 100 tokens
  assert.deepStrictEqual(flagsOf(check(atBudget, [BIG, 100, BIG]).json, "token"), []);
  const over = "a".repeat(400) + "\n"; // 401 characters
  const res = check(over, [BIG, 100, BIG]);
  assert.strictEqual(flagsOf(res.json, "token").length, 1);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [true]);
});

test("token estimate counts characters, so a surrogate-pair character counts once [AC-1 | " + R_TOKEN + " | FR-321]", () => {
  // 399 emoji plus a newline are 400 characters (800 UTF-16 units): 100 tokens, at a 100-token budget.
  const doc = "\u{1F600}".repeat(399) + "\n";
  assert.deepStrictEqual(flagsOf(check(doc, [BIG, 100, BIG]).json, "token"), []);
});

test("only the token flag sets splitRequired when all three budgets are exceeded [AC-1 | " + R_SPLIT + " | FR-321]", () => {
  const doc = repeatLines(20, 500);
  const res = check(doc, [5, 100, 100]);
  const kinds = flagsOf(res.json).map((f) => f.kind).sort();
  assert.ok(kinds.indexOf("line") !== -1 && kinds.indexOf("token") !== -1 && kinds.indexOf("per-line-char") !== -1, "kinds: " + kinds);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [true]);
  assert.strictEqual(res.status, 0, "even with every flag the check does not fail");
});

test("line and per-line flags without a token flag leave splitRequired false [AC-2 | " + R_SPLIT + " | FR-321]", () => {
  const res = check(repeatLines(20, 500), [5, BIG, 100]);
  assert.ok(flagsOf(res.json, "line").length === 1);
  assert.ok(flagsOf(res.json, "per-line-char").length === 20);
  assert.strictEqual(flagsOf(res.json, "token").length, 0);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [false]);
});

// ---------------------------------------------------------------------------------------------------------------
// Configuration: tunable budgets, default location, unreadable
// ---------------------------------------------------------------------------------------------------------------

test("a lower token budget in the config changes the verdict on the same document [AC-1 | " + R_VALUES + " | FR-321]", () => {
  const doc = writeTmp(repeatLines(40, 79)); // 3,200 characters, 800 tokens
  const loose = writeConfig(configFor(BIG, 1000, BIG));
  const tight = writeConfig(configFor(BIG, 500, BIG));
  const a = run(["--kind", "spec", "--config", loose, doc]);
  const b = run(["--kind", "spec", "--config", tight, doc]);
  assert.strictEqual(a.status, 0);
  assert.strictEqual(b.status, 0);
  assert.strictEqual(flagsOf(a.json, "token").length, 0);
  assert.strictEqual(flagsOf(b.json, "token").length, 1);
});

test("the budgets of the requested document kind apply [AC-1 | " + R_VALUES + " | FR-321]", () => {
  const cfg = writeConfig({
    documents: {
      spec: { lineBudget: BIG, tokenBudget: 100, perLineCharBudget: BIG },
      design: { lineBudget: BIG, tokenBudget: 100000, perLineCharBudget: BIG },
      "task-plan": { lineBudget: BIG, tokenBudget: 100000, perLineCharBudget: BIG },
    },
  });
  const doc = writeTmp(repeatLines(40, 79));
  assert.strictEqual(flagsOf(run(["--kind", "spec", "--config", cfg, doc]).json, "token").length, 1);
  assert.strictEqual(flagsOf(run(["--kind", "design", "--config", cfg, doc]).json, "token").length, 0);
  assert.strictEqual(flagsOf(run(["--kind", "task-plan", "--config", cfg, doc]).json, "token").length, 0);
});

test("shipped default config holds integer budgets for spec, design, and task-plan [AC-1 | " + R_VALUES + " | FR-321]", () => {
  const cfg = JSON.parse(fs.readFileSync(DEFAULT_CONFIG, "utf8"));
  ["spec", "design", "task-plan"].forEach((kind) => {
    ["lineBudget", "tokenBudget", "perLineCharBudget"].forEach((field) => {
      const v = cfg.documents[kind][field];
      assert.ok(Number.isInteger(v) && v > 0, kind + "." + field + " is a positive integer, got " + v);
    });
  });
});

// A copy of the script in a temporary plugin tree shows which config the default resolves to: the check reads
// rules/document-budgets.json under the plugin root it sits in, never the working directory.
function makePluginCopy() {
  const root = makeTmp("docbudget-plugin-");
  fs.mkdirSync(path.join(root, "scripts"));
  fs.mkdirSync(path.join(root, "rules"));
  const copy = path.join(root, "scripts", "check-document-budget.js");
  fs.copyFileSync(SCRIPT, copy);
  return { root: root, script: copy, rules: path.join(root, "rules", "document-budgets.json") };
}

test("default config is read from the plugin root, not the working directory [AC-1 | " + R_VALUES + " | FR-321]", () => {
  const plugin = makePluginCopy();
  fs.writeFileSync(plugin.rules, JSON.stringify(configFor(BIG, 10, BIG)));
  const cwd = makeTmp("docbudget-decoy-cwd-");
  fs.mkdirSync(path.join(cwd, "rules"));
  fs.writeFileSync(path.join(cwd, "rules", "document-budgets.json"), JSON.stringify(configFor(BIG, BIG, BIG)));
  const doc = writeTmp(repeatLines(10, 79));
  const res = runScript(plugin.script, ["--kind", "spec", doc], cwd);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(flagsOf(res.json, "token").length, 1, "the plugin-root budget of 10 tokens applied");
});

test("a missing default config yields a config-unreadable note, no flags, and exit 0 [AC-1 | " + R_CONFIG + " | FR-321, NFR-029]", () => {
  const plugin = makePluginCopy(); // rules/document-budgets.json is not created
  const doc = writeTmp(repeatLines(500, 500));
  const res = runScript(plugin.script, ["--kind", "spec", doc]);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.ok((res.stdout + res.stderr).indexOf("config-unreadable") !== -1, "note present: " + res.stdout);
  assert.notStrictEqual(res.json, null);
  assert.deepStrictEqual(flagsOf(res.json), []);
});

[
  ["invalid JSON", "{ not json"],
  ["an empty file", ""],
  ["a JSON array instead of an object", "[]"],
  ["no documents key", JSON.stringify({ spec: { lineBudget: 1, tokenBudget: 1, perLineCharBudget: 1 } })],
  ["no entry for the requested kind", JSON.stringify({ documents: { design: { lineBudget: 1, tokenBudget: 1, perLineCharBudget: 1 } } })],
  ["a missing budget field", JSON.stringify({ documents: { spec: { lineBudget: 1, tokenBudget: 1 } } })],
  ["a non-integer budget field", JSON.stringify({ documents: { spec: { lineBudget: 1, tokenBudget: "100", perLineCharBudget: 1 } } })],
].forEach((c) => {
  test("malformed config (" + c[0] + ") yields config-unreadable, no flags, exit 0 [AC-1 | " + R_CONFIG + " | FR-321, NFR-029]", () => {
    const cfg = writeConfig(c[1]);
    const doc = writeTmp(repeatLines(50, 500));
    const res = run(["--kind", "spec", "--config", cfg, doc]);
    assert.strictEqual(res.status, 0, res.stderr);
    assert.ok((res.stdout + res.stderr).indexOf("config-unreadable") !== -1, "note present: " + res.stdout);
    assert.notStrictEqual(res.json, null);
    assert.deepStrictEqual(flagsOf(res.json), []);
  });
});

test("an explicit --config path that does not exist yields config-unreadable and exit 0 [AC-1 | " + R_CONFIG + " | FR-321, NFR-029]", () => {
  const doc = writeTmp("text\n");
  const res = run(["--kind", "spec", "--config", path.join(WORK, "no-such-config.json"), doc]);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.ok((res.stdout + res.stderr).indexOf("config-unreadable") !== -1);
  assert.deepStrictEqual(flagsOf(res.json), []);
});

// ---------------------------------------------------------------------------------------------------------------
// Usage and operational errors: exit 2, never 1
// ---------------------------------------------------------------------------------------------------------------

[
  ["an unknown kind", ["--kind", "requirements"]],
  ["an empty kind", ["--kind", ""]],
  ["a kind with different casing", ["--kind", "SPEC"]],
  ["an injection-shaped kind", ["--kind", "spec; echo pwned"]],
].forEach((c) => {
  test("--kind rejects " + c[0] + " with exit 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
    const doc = writeTmp("text\n");
    const cfg = writeConfig(configFor(10, 10, 10));
    const res = run(c[1].concat(["--config", cfg, doc]));
    assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
  });
});

test("a missing --kind exits 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
  const doc = writeTmp("text\n");
  const res = run([doc]);
  assert.strictEqual(res.status, 2);
});

test("--kind without a value exits 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
  const res = run(["--kind"]);
  assert.strictEqual(res.status, 2);
});

test("a missing document file exits 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
  const cfg = writeConfig(configFor(10, 10, 10));
  const res = run(["--kind", "spec", "--config", cfg, path.join(WORK, "no-such-document.md")]);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test("no document argument exits 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
  const res = run(["--kind", "spec"]);
  assert.strictEqual(res.status, 2);
});

test("a directory in place of the document exits 2 [AC-1 | " + R_CONFIG + " | NFR-035]", () => {
  const cfg = writeConfig(configFor(10, 10, 10));
  const res = run(["--kind", "spec", "--config", cfg, WORK]);
  assert.strictEqual(res.status, 2);
});

test("the check never exits 1, even for a document over every budget [AC-1 | " + R_RUNS + " | FR-321, NFR-035]", () => {
  const doc = writeTmp(repeatLines(100, 900));
  const cfg = writeConfig(configFor(1, 1, 1));
  const res = run(["--kind", "task-plan", "--config", cfg, doc]);
  assert.strictEqual(res.status, 0);
  assert.deepStrictEqual(valuesOfKey(res.json, "splitRequired"), [true]);
});
