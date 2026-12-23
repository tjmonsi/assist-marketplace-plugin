// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the checklist groups of the feedback loop (lane-reviewers, FR-371 and FR-310), Code Review Gate fix pass 1,
// finding TI-F4: precisionByLane counts CR- items and document-checklist items under `groups` while `lanes` stays the three lanes,
// and scripts/reviewer-precision-report.js lists a CR- item.
//
// Sources: specs/spec-reviewer-machinery.md Requirement 36 (line 968: the feedback loop of FR-310 to FR-315 SHALL apply to the CR-
// items, the items of a per-type document checklist, and the content-signal items as it applies to the lane register), the header
// of plugins/assist-plugin/hooks/lib/review-labels.js (the `lanes` list of precisionByLane stays the three lanes, and the groups are
// reported in `groups`; groups "code-review" and "document"), tests/hooks/review-labels.test.js (the documented shape of an item:
// id, lane, trueCount, falseCount, deferred, unlabeled, labeled, precision), and the documented command line of
// plugins/assist-plugin/scripts/reviewer-precision-report.js (--root DIR; exit 0 prints a report; no finding text or file path).
// The shape of a group entry is read the way a lane entry is: a `lane` (or `group`) name and the same counts. No body is read.
//
// Traceability format: [TI-F4 | spec-reviewer-machinery.md:968 | FR-371 | FR-310].
//
// Run: node --test tests/hooks/review-labels-groups.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const labels = require(path.join(PLUGIN, "hooks", "lib", "review-labels.js"));
const SCRIPT = path.join(PLUGIN, "scripts", "reviewer-precision-report.js");

const REGISTER = ["DD-01", "DD-02", "TI-01", "AS-01", "CR-01", "CR-02", "DRQ-01", "DSP-01", "SGM-01"];

const scratch = [];
after(() => {
  while (scratch.length > 0) fs.rmSync(scratch.pop(), { recursive: true, force: true });
});

let counter = 0;
function rec(ruleId, over) {
  counter += 1;
  return Object.assign(
    {
      id: "f-" + counter,
      rule_id: ruleId,
      severity: "HIGH",
      confidence: "High",
      file: "src/secret-name-" + counter + ".js",
      line: 3,
      timestamp: "2026-12-23T09:30:00.000Z",
      review_id: "rev-1",
      source: "reviewer",
      writer: "orchestrator",
    },
    over || {}
  );
}

const USER = { labelled_by: "user", labelled_at: "2026-12-23T10:00:00Z" };

function many(ruleId, n, over) {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(rec(ruleId, over));
  return out;
}

// rows: [rule, trueN, falseN, deferredN, unlabeledN]
function store(rows) {
  let all = [];
  rows.forEach((r) => {
    all = all.concat(
      many(r[0], r[1], Object.assign({ label: true }, USER)),
      many(r[0], r[2], Object.assign({ label: false }, USER)),
      many(r[0], r[3], Object.assign({ label: "deferred" }, USER)),
      many(r[0], r[4])
    );
  });
  return all;
}

function itemOf(report, id) {
  const it = report.items.find((i) => i.id === id);
  assert.ok(it, "no item " + id + " in the report");
  return it;
}

function groupOf(report, name) {
  assert.ok(Array.isArray(report.groups), "the report has no groups list: " + JSON.stringify(Object.keys(report)));
  const g = report.groups.find((x) => x.lane === name || x.group === name);
  assert.ok(g, "no group " + name + " in the report: " + JSON.stringify(report.groups));
  return g;
}

function close(actual, expected, label) {
  assert.strictEqual(typeof actual, "number", label + " precision is a number, got " + JSON.stringify(actual));
  assert.ok(Math.abs(actual - expected) < 1e-9, label + " expected " + expected + ", got " + actual);
}

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] the groups are named code-review and document", () => {
  assert.deepStrictEqual(labels.GROUPS.slice().sort(), ["code-review", "document"]);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-310] a CR- item reports its own counts and precision", () => {
  const report = labels.precisionByLane(store([["CR-01", 3, 1, 2, 4]]), REGISTER);
  const cr = itemOf(report, "CR-01");
  assert.strictEqual(cr.trueCount, 3);
  assert.strictEqual(cr.falseCount, 1);
  assert.strictEqual(cr.deferred, 2);
  assert.strictEqual(cr.unlabeled, 4);
  close(cr.precision, 0.75, "CR-01");
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] the CR- records count under the code-review group and the lanes list stays the three lanes", () => {
  const report = labels.precisionByLane(store([["CR-01", 3, 1, 0, 0], ["CR-02", 1, 1, 0, 2]]), REGISTER);
  assert.strictEqual(report.lanes.length, 3);
  assert.deepStrictEqual(report.lanes.map((l) => l.lane).sort(), ["architecture-safety", "defect-depth", "test-integrity"]);
  const g = groupOf(report, "code-review");
  assert.strictEqual(g.trueCount, 4);
  assert.strictEqual(g.falseCount, 2);
  assert.strictEqual(g.unlabeled, 2);
  close(g.precision, 4 / 6, "code-review group");
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] a DRQ- record counts under the document group, beside a DSP- and an SGM- record", () => {
  const report = labels.precisionByLane(store([["DRQ-01", 2, 0, 0, 0], ["DSP-01", 1, 1, 0, 0], ["SGM-01", 0, 1, 0, 0]]), REGISTER);
  const g = groupOf(report, "document");
  assert.strictEqual(g.trueCount, 3);
  assert.strictEqual(g.falseCount, 2);
  close(g.precision, 0.6, "document group");
  assert.strictEqual(groupOf(report, "code-review").trueCount, 0);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] a CR- or DRQ- record adds nothing to the three lanes", () => {
  const report = labels.precisionByLane(store([["CR-01", 5, 0, 0, 0], ["DRQ-01", 5, 0, 0, 0], ["DD-01", 1, 0, 0, 0]]), REGISTER);
  const total = report.lanes.reduce((n, l) => n + l.trueCount, 0);
  assert.strictEqual(total, 1, "only the DD- record counts in a lane: " + JSON.stringify(report.lanes));
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] a DD- record adds nothing to a group", () => {
  const report = labels.precisionByLane(store([["DD-01", 5, 0, 0, 0]]), REGISTER);
  assert.strictEqual(groupOf(report, "code-review").trueCount, 0);
  assert.strictEqual(groupOf(report, "document").trueCount, 0);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-310] a group with no labeled finding reads precision not available, never 0", () => {
  const report = labels.precisionByLane(store([["CR-01", 0, 0, 0, 3]]), REGISTER);
  const g = groupOf(report, "code-review");
  assert.strictEqual(g.precision, labels.NOT_AVAILABLE);
  assert.notStrictEqual(g.precision, 0);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-310] an empty store lists both groups with zero counts", () => {
  const report = labels.precisionByLane([], REGISTER);
  ["code-review", "document"].forEach((name) => {
    const g = groupOf(report, name);
    assert.strictEqual(g.trueCount + g.falseCount + g.deferred + g.unlabeled, 0, name);
  });
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | NFR-034 | SC-028] a CR- label written by an agent does not count", () => {
  const report = labels.precisionByLane(many("CR-01", 4, { label: true, labelled_by: "agent" }), REGISTER);
  assert.strictEqual(groupOf(report, "code-review").trueCount, 0);
});

// ---------------------------------------------------------------------------
// The user-run report lists a CR- item
// ---------------------------------------------------------------------------

function makeRoot(records) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "rev-precision-groups-")));
  scratch.push(root);
  fs.mkdirSync(path.join(root, ".git"));
  const file = path.join(root, ".agent", "governance", "review-findings.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
  return root;
}

function runScript(root) {
  const res = childProcess.spawnSync(process.execPath, [SCRIPT, "--root", root], { cwd: os.tmpdir(), encoding: "utf8", timeout: 60000 });
  assert.strictEqual(res.error, undefined, "spawn error");
  res.out = (res.stdout || "") + (res.stderr || "");
  return res;
}

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371 | FR-310] the report lists a CR- item that has labeled findings, and exits 0", () => {
  const root = makeRoot(store([["CR-01", 3, 1, 0, 0], ["DD-01", 2, 0, 0, 0]]));
  const res = runScript(root);
  assert.strictEqual(res.status, 0, res.out);
  const line = res.out.split("\n").find((l) => l.indexOf("CR-01") !== -1);
  assert.ok(line, "the report names no CR-01 item: " + res.out);
  assert.ok(/\b3\b/.test(line) && /\b1\b/.test(line), "the CR-01 line holds its counts 3 and 1: " + line);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] the report lists a CR- item that has no finding, so the checklist joins the loop before its first finding", () => {
  const root = makeRoot(store([["DD-01", 1, 0, 0, 0]]));
  const res = runScript(root);
  assert.strictEqual(res.status, 0, res.out);
  assert.ok(res.out.indexOf("CR-01") !== -1, "no CR-01 in the report: " + res.out);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | FR-371] the report names a document-checklist item", () => {
  const res = runScript(makeRoot(store([["DRQ-01", 1, 1, 0, 0]])));
  assert.strictEqual(res.status, 0, res.out);
  assert.ok(res.out.indexOf("DRQ-01") !== -1, res.out);
});

test("[TI-F4 | spec-reviewer-machinery.md:968 | NFR-034] the report holds no file path or finding text of a CR- record", () => {
  const res = runScript(makeRoot(store([["CR-01", 2, 1, 0, 1]])));
  assert.strictEqual(res.status, 0, res.out);
  assert.strictEqual(res.out.indexOf("secret-name-"), -1, res.out);
  assert.strictEqual(res.out.indexOf("src/"), -1, res.out);
});
