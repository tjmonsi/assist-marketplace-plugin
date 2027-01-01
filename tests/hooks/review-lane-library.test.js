// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the lane-reviewers changes to the reviewer libraries
// (plugins/assist-plugin/hooks/lib/review-report.js and review-gate.js), task plan
// docs/task-plans/done/task-plan-lane-reviewers-20261222-045239.md, Step 15.
//
// Sources: specs/spec-reviewer-machinery.md (finding-id prefixes RV-F, CR-F, DD-F, TI-F, AS-F, DR-F; the merged status rule;
// the round cap), the documented public interface of the two libraries:
//   mergeStatuses(statusLists, merged) -> [{id, status, new_evidence?}]   one entry per merged id that has a status
//   mergeFindings(reports, pairs)      -> the merged finding set; pairs is a list of [idA, idB] (a finding id or an alias)
//   resolveStatusAliases(statuses, merged) -> status entries with an alias id mapped to the merged id (the alias kept in `alias`)
//   validateReport(report, context)    -> [{code, ref}], with context.prRun and context.lanePrefix
//   dispatchLimit(running, ready, cap) -> {start, hold, record, error?}   cap is a whole number from 1 to 5; default 3
//   loopGuard(rounds, config)          -> {designPass, earlyStop, ...}    a last round marked after_cap turns both off
// The library bodies are never read.
//
// Testing Gate fix pass 1 (findings F-2, F-3, F-5): resolveStatusAliases and the pairs argument of mergeFindings now have
// tests, and a vacuous assertion is gone. Fix pass 2 (F-6): the alias-to-mergeStatuses test is decided by the alias entry.
// The review hash tests are in tests/hooks/confirmation-review-hash.test.js.
//
// Traceability format: [AC-N | spec-reviewer-machinery | FR-nnn]. AC-N is the position of the Scenario inside its Requirement.
//
// Run: node --test tests/hooks/review-lane-library.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const LIB = path.join(REPO, "plugins", "assist-plugin", "hooks", "lib");
const report = require(path.join(LIB, "review-report.js"));
const gate = require(path.join(LIB, "review-gate.js"));

const SPEC = "spec-reviewer-machinery";
function tag(ac, fr) {
  return "[AC-" + ac + " | " + SPEC + " | " + fr + "]";
}

function list(result) {
  return Array.isArray(result) ? result : (result && result.findings) || [];
}

// ---------------------------------------------------------------------------
// mergeStatuses
// ---------------------------------------------------------------------------

const MERGED = [{ id: "RV-F1" }, { id: "DD-F2" }];

test(tag(1, "FR-357") + " mergeStatuses is exported", () => {
  assert.strictEqual(typeof report.mergeStatuses, "function");
});

test(tag(1, "FR-357") + " one reviewer reports open and another fixed: the merged status is open", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "fixed" }], [{ id: "RV-F1", status: "open" }]], MERGED);
  const one = out.filter((e) => e.id === "RV-F1");
  assert.strictEqual(one.length, 1);
  assert.strictEqual(one[0].status, "open");
});

test(tag(2, "FR-357") + " every reporting reviewer reports fixed: the merged status is fixed", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "fixed" }], [{ id: "RV-F1", status: "fixed" }]], MERGED);
  assert.strictEqual(out.find((e) => e.id === "RV-F1").status, "fixed");
});

test(tag(3, "FR-357") + " every reporting reviewer withdraws: the merged status is withdrawn", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "withdrawn" }], [{ id: "RV-F1", status: "withdrawn" }]], MERGED);
  assert.strictEqual(out.find((e) => e.id === "RV-F1").status, "withdrawn");
});

test(tag(4, "FR-357") + " a mix of fixed and withdrawn closes nothing: the merged status reads open", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "fixed" }], [{ id: "RV-F1", status: "withdrawn" }]], MERGED);
  assert.strictEqual(out.find((e) => e.id === "RV-F1").status, "open");
});

test(tag(5, "FR-357") + " new_evidence is kept on an open result when any open entry carries it", () => {
  const out = report.mergeStatuses(
    [[{ id: "RV-F1", status: "open" }], [{ id: "RV-F1", status: "open", new_evidence: true }]],
    MERGED
  );
  const e = out.find((x) => x.id === "RV-F1");
  assert.strictEqual(e.status, "open");
  assert.strictEqual(e.new_evidence, true);
});

test(tag(6, "FR-357") + " an open result with no new_evidence on any entry carries none", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "open" }], [{ id: "RV-F1", status: "open" }]], MERGED);
  assert.notStrictEqual(out.find((e) => e.id === "RV-F1").new_evidence, true);
});

test(tag(7, "FR-357") + " one entry per merged id that has a status, in the order of the merged set, and an unknown id is left out", () => {
  const out = report.mergeStatuses(
    [[{ id: "DD-F2", status: "fixed" }, { id: "RV-F1", status: "fixed" }, { id: "ZZ-F9", status: "open" }]],
    MERGED
  );
  assert.deepStrictEqual(out.map((e) => e.id), ["RV-F1", "DD-F2"]);
});

test(tag(8, "FR-357") + " a merged id with no status from any reviewer has no entry", () => {
  const out = report.mergeStatuses([[{ id: "RV-F1", status: "fixed" }]], MERGED);
  assert.deepStrictEqual(out.map((e) => e.id), ["RV-F1"]);
});

test(tag(9, "FR-357") + " a prior finding every reviewer fixed keeps its fixed status", () => {
  const out = report.mergeStatuses([[{ id: "DD-F2", status: "fixed" }], [{ id: "DD-F2", status: "fixed" }], [{ id: "DD-F2", status: "fixed" }]], MERGED);
  assert.strictEqual(out.find((e) => e.id === "DD-F2").status, "fixed");
});

test(tag(10, "FR-357") + " mergeStatuses does not change its inputs", () => {
  const lists = [[{ id: "RV-F1", status: "fixed" }], [{ id: "RV-F1", status: "open", new_evidence: true }]];
  const before = JSON.stringify(lists) + JSON.stringify(MERGED);
  report.mergeStatuses(lists, MERGED);
  assert.strictEqual(JSON.stringify(lists) + JSON.stringify(MERGED), before);
});

test(tag(11, "FR-357") + " empty or non-list input returns an empty list and never throws", () => {
  assert.deepStrictEqual(report.mergeStatuses([], MERGED), []);
  assert.doesNotThrow(() => report.mergeStatuses(null, null));
  assert.doesNotThrow(() => report.mergeStatuses("x", 5));
});

// ---------------------------------------------------------------------------
// resolveStatusAliases [F-2 | spec-reviewer-machinery.md:1199-1202]
// ---------------------------------------------------------------------------

// Merged set as the orchestrator holds it after the duplicate merge of spec lines 1185-1189: CR-F1 keeps DD-F1 as an alias.
const ALIASED = [{ id: "CR-F1", aliases: ["DD-F1"], reviewers: ["code-reviewer", "review-defect-depth"] }, { id: "TI-F1", reviewers: ["review-test-integrity"] }];

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] resolveStatusAliases is exported", () => {
  assert.strictEqual(typeof report.resolveStatusAliases, "function");
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] a status under a reviewer's own alias id (DD-F1) gets the merged id CR-F1 and keeps the alias in `alias`", () => {
  const out = report.resolveStatusAliases([{ id: "DD-F1", status: "open", reason: "still present" }], ALIASED);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].id, "CR-F1");
  assert.strictEqual(out[0].alias, "DD-F1");
  assert.strictEqual(out[0].status, "open");
  assert.strictEqual(out[0].reason, "still present");
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] a status that already names the merged id stays as it is", () => {
  const entry = { id: "CR-F1", status: "fixed" };
  const out = report.resolveStatusAliases([entry], ALIASED);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].id, "CR-F1");
  assert.strictEqual(out[0].status, "fixed");
  assert.ok(out[0].alias === undefined || out[0].alias === "CR-F1", "no foreign alias is invented");
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] a status that names no merged finding stays as it is", () => {
  const out = report.resolveStatusAliases([{ id: "ZZ-F9", status: "open" }], ALIASED);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].id, "ZZ-F9");
  assert.strictEqual(out[0].status, "open");
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] a mixed list is mapped entry by entry and keeps its order", () => {
  const out = report.resolveStatusAliases(
    [{ id: "TI-F1", status: "fixed" }, { id: "DD-F1", status: "open" }, { id: "ZZ-F9", status: "withdrawn" }, { id: "CR-F1", status: "open" }],
    ALIASED
  );
  assert.deepStrictEqual(out.map((e) => e.id), ["TI-F1", "CR-F1", "ZZ-F9", "CR-F1"]);
  assert.deepStrictEqual(out.map((e) => e.status), ["fixed", "open", "withdrawn", "open"]);
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] resolveStatusAliases does not change its inputs", () => {
  const statuses = [{ id: "DD-F1", status: "open" }, { id: "TI-F1", status: "fixed" }];
  const before = JSON.stringify(statuses) + JSON.stringify(ALIASED);
  report.resolveStatusAliases(statuses, ALIASED);
  assert.strictEqual(JSON.stringify(statuses) + JSON.stringify(ALIASED), before);
});

test("[F-6 | " + SPEC + ".md:1199-1202 | FR-357] a status given only under the alias DD-F1 reaches mergeStatuses as CR-F1: the alias entry alone decides fixed", () => {
  // The other reviewer has no CR-F1 entry, so without the alias mapping the merged set would have no status for CR-F1.
  const resolved = report.resolveStatusAliases([{ id: "DD-F1", status: "fixed" }], ALIASED);
  const out = report.mergeStatuses([resolved], ALIASED);
  const entry = out.find((e) => e.id === "CR-F1");
  assert.ok(entry, "no merged status for CR-F1: " + JSON.stringify(out));
  assert.strictEqual(entry.status, "fixed");
  // Control: the unresolved alias entry names no merged id, so it yields no status for CR-F1.
  const unresolved = report.mergeStatuses([[{ id: "DD-F1", status: "fixed" }]], ALIASED);
  assert.strictEqual(unresolved.find((e) => e.id === "CR-F1"), undefined, "the unresolved alias must not reach CR-F1");
});

test("[F-6 | " + SPEC + ".md:1199-1202 | FR-357] CR-F1 open from one reviewer and the alias DD-F1 fixed from the other: the merged status is open", () => {
  const resolved = report.resolveStatusAliases([{ id: "DD-F1", status: "fixed" }], ALIASED);
  const out = report.mergeStatuses([[{ id: "CR-F1", status: "open" }], resolved], ALIASED);
  assert.strictEqual(out.find((e) => e.id === "CR-F1").status, "open");
  // The same two entries with both fixed give fixed, so the alias entry is counted (spec scenario "One reviewer fixed, the other open").
  const bothFixed = report.mergeStatuses([[{ id: "CR-F1", status: "fixed" }], resolved], ALIASED);
  assert.strictEqual(bothFixed.find((e) => e.id === "CR-F1").status, "fixed");
});

test("[F-2 | " + SPEC + ".md:1199-1202 | FR-357] empty or non-list input never throws", () => {
  assert.doesNotThrow(() => report.resolveStatusAliases([], ALIASED));
  assert.doesNotThrow(() => report.resolveStatusAliases(null, null));
  assert.doesNotThrow(() => report.resolveStatusAliases("x", 5));
  assert.deepStrictEqual(report.resolveStatusAliases([], ALIASED), []);
});

// ---------------------------------------------------------------------------
// mergeFindings: idempotence
// ---------------------------------------------------------------------------

function f(id, over) {
  return Object.assign({ id: id, item: "DD-01", rule_id: "DD-01", file: "src/parse.js", line: 12, severity: "HIGH", confidence: "High" }, over || {});
}

test(tag(1, "FR-294") + " merging an already merged set again changes nothing and keeps the reviewers list", () => {
  const once = list(report.mergeFindings([
    { reviewer: "review-defect-depth", findings: [f("DD-F1", { severity: "MEDIUM" })] },
    { reviewer: "review-test-integrity", findings: [f("TI-F1")] },
  ]));
  assert.strictEqual(once.length, 1);
  const twice = list(report.mergeFindings([{ reviewer: "orchestrator", findings: once }]));
  assert.strictEqual(twice.length, once.length);
  assert.strictEqual(twice[0].id, once[0].id);
  assert.strictEqual(twice[0].severity, once[0].severity);
  assert.deepStrictEqual(twice[0].reviewers, once[0].reviewers);
  assert.deepStrictEqual(twice[0].aliases, once[0].aliases);
});

test(tag(2, "FR-294") + " two findings at different lines stay separate after a second merge", () => {
  const once = list(report.mergeFindings([
    { reviewer: "reviewer", findings: [f("RV-F1", { line: 3 }), f("RV-F2", { line: 40 })] },
  ]));
  const twice = list(report.mergeFindings([{ reviewer: "orchestrator", findings: once }]));
  assert.strictEqual(once.length, 2);
  assert.strictEqual(twice.length, 2);
});

// ---------------------------------------------------------------------------
// mergeFindings: the pairs argument [F-3 | spec-reviewer-machinery.md:1186-1189]
// ---------------------------------------------------------------------------

// Spec scenario "Duplicate finding across reviewers": CR-F1 (rule CR-01) at src/parse.js:12 and DD-F1 (rule DD-01) at
// src/parse.js:11-13, which the orchestrator judges the same defect. The rules differ, so only a pair joins them.
function dupReports() {
  return [
    { reviewer: "code-reviewer", findings: [f("CR-F1", { item: "CR-01", rule_id: "CR-01", line: 12, severity: "MEDIUM" })] },
    { reviewer: "review-defect-depth", findings: [f("DD-F1", { item: "DD-01", rule_id: "DD-01", line: 11, end_line: 13, severity: "HIGH" })] },
  ];
}

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] without pairs, two findings of different rules at nearby lines stay two findings", () => {
  assert.strictEqual(list(report.mergeFindings(dupReports())).length, 2);
  assert.strictEqual(list(report.mergeFindings(dupReports(), [])).length, 2);
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] a pair joins the two findings into one that keeps both rules, both reviewers, an alias, and the higher severity", () => {
  const merged = list(report.mergeFindings(dupReports(), [["CR-F1", "DD-F1"]]));
  assert.strictEqual(merged.length, 1);
  const m = merged[0];
  assert.strictEqual(m.id, "CR-F1", "the code-reviewer part wins the same-round tie");
  assert.ok(Array.isArray(m.aliases) && m.aliases.indexOf("DD-F1") !== -1, "DD-F1 stays as an alias: " + JSON.stringify(m.aliases));
  assert.ok(Array.isArray(m.rules) && m.rules.indexOf("CR-01") !== -1 && m.rules.indexOf("DD-01") !== -1, "both rules kept: " + JSON.stringify(m.rules));
  assert.ok(Array.isArray(m.reviewers) && m.reviewers.indexOf("code-reviewer") !== -1 && m.reviewers.indexOf("review-defect-depth") !== -1, "both reviewers kept");
  assert.strictEqual(m.severity, "HIGH");
  assert.strictEqual(m.line, 11);
  assert.strictEqual(m.end_line, 13);
  assert.strictEqual(m.merged_count, 2);
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] the order inside a pair does not matter", () => {
  const forward = list(report.mergeFindings(dupReports(), [["CR-F1", "DD-F1"]]));
  const reverse = list(report.mergeFindings(dupReports(), [["DD-F1", "CR-F1"]]));
  assert.strictEqual(reverse.length, 1);
  assert.strictEqual(reverse[0].id, forward[0].id);
  assert.deepStrictEqual(reverse[0].rules.slice().sort(), forward[0].rules.slice().sort());
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] a pair that names an unknown id changes nothing", () => {
  assert.strictEqual(list(report.mergeFindings(dupReports(), [["CR-F1", "ZZ-F9"]])).length, 2);
  assert.strictEqual(list(report.mergeFindings(dupReports(), [["ZZ-F8", "ZZ-F9"]])).length, 2);
  const ids = list(report.mergeFindings(dupReports(), [["CR-F1", "ZZ-F9"]])).map((x) => x.id).sort();
  assert.deepStrictEqual(ids, ["CR-F1", "DD-F1"]);
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] a pairs argument that is not a list is ignored and never throws", () => {
  ["x", 5, {}, null].forEach((p) => {
    let out;
    assert.doesNotThrow(() => {
      out = list(report.mergeFindings(dupReports(), p));
    }, "pairs " + JSON.stringify(p));
    assert.strictEqual(out.length, 2, "pairs " + JSON.stringify(p));
  });
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] mergeFindings with pairs does not change its inputs", () => {
  const reports = dupReports();
  const pairs = [["CR-F1", "DD-F1"]];
  const before = JSON.stringify(reports) + JSON.stringify(pairs);
  report.mergeFindings(reports, pairs);
  assert.strictEqual(JSON.stringify(reports) + JSON.stringify(pairs), before);
});

test("[F-3 | " + SPEC + ".md:1185-1189 | FR-357] a merge with a pair is stable: merging the merged set again changes nothing", () => {
  const once = list(report.mergeFindings(dupReports(), [["CR-F1", "DD-F1"]]));
  const twice = list(report.mergeFindings([{ reviewer: "orchestrator", findings: once }]));
  assert.strictEqual(twice.length, 1);
  assert.strictEqual(twice[0].id, once[0].id);
  assert.deepStrictEqual(twice[0].aliases, once[0].aliases);
});

// ---------------------------------------------------------------------------
// validateReport with context.prRun
// ---------------------------------------------------------------------------

const ITEMS = ["DD-01", "DD-02"];
function laneReport(over) {
  return Object.assign({
    items: ITEMS.map((id) => ({ id: id, status: "evaluated", reason: "" })),
    findings: [],
    statuses: [],
    revision: "9f2c1ab04d7e",
    verdict: "approved",
    examined: ["src/a.js"],
    skipped: [],
    withheld: 1,
  }, over || {});
}
function laneCtx(over) {
  return Object.assign({ applicableItems: ITEMS.slice(), priorFindings: [], namedPaths: ["src/a.js"], root: "/work/project", catalogRuleIds: [], lanePrefix: "DD-", prRun: true }, over || {});
}
function codes(errors) {
  return errors.map((e) => e.code);
}

test(tag(1, "FR-372") + " a PR-run lane report with withheld 1 and no gate passes", () => {
  assert.deepStrictEqual(report.validateReport(laneReport(), laneCtx()), []);
});

test(tag(2, "FR-372") + " prRun skips the class and anchor checks for a finding that carries neither", () => {
  const bare = f("DD-F1");
  const errors = report.validateReport(laneReport({ verdict: "returned", findings: [bare] }), laneCtx());
  assert.ok(codes(errors).indexOf(report.ERRORS.classInvalid) === -1, JSON.stringify(errors));
  assert.ok(codes(errors).indexOf(report.ERRORS.anchorMissing) === -1, JSON.stringify(errors));
});

test(tag(3, "FR-372") + " without prRun the same finding is rejected for its class and anchor", () => {
  const bare = f("DD-F1");
  const errors = report.validateReport(laneReport({ verdict: "returned", findings: [bare] }), laneCtx({ prRun: false }));
  assert.ok(codes(errors).indexOf(report.ERRORS.classInvalid) !== -1, JSON.stringify(errors));
  assert.ok(codes(errors).indexOf(report.ERRORS.anchorMissing) !== -1, JSON.stringify(errors));
});

test(tag(4, "FR-372") + " prRun keeps item accounting: an unaccounted applicable item is an error", () => {
  const errors = report.validateReport(laneReport({ items: [{ id: "DD-01", status: "evaluated", reason: "" }] }), laneCtx());
  assert.ok(codes(errors).indexOf(report.ERRORS.itemMissing) !== -1, JSON.stringify(errors));
});

test(tag(5, "FR-351") + " prRun keeps the lane prefix check: a new finding with another lane's rule id is an error", () => {
  const other = f("DD-F1", { item: "TI-01", rule_id: "TI-01" });
  const errors = report.validateReport(laneReport({ verdict: "returned", findings: [other] }), laneCtx({ applicableItems: ["DD-01", "DD-02", "TI-01"], items: undefined }));
  assert.ok(codes(errors).indexOf(report.ERRORS.findingRuleOtherLane) !== -1, JSON.stringify(errors));
});

test(tag(6, "FR-351") + " a prior finding that carries another lane's rule id is exempt from the lane prefix check", () => {
  const rep = laneReport({
    verdict: "returned",
    items: [{ id: "DD-01", status: "evaluated", reason: "" }, { id: "DD-02", status: "evaluated", reason: "" }],
    statuses: [{ id: "RV-F1", status: "open", reason: "still present" }],
  });
  const errors = report.validateReport(rep, laneCtx({ priorFindings: ["RV-F1"], priorRuleIds: { "RV-F1": "TI-01" } }));
  assert.ok(codes(errors).indexOf(report.ERRORS.findingRuleOtherLane) === -1, JSON.stringify(errors));
});

test(tag(7, "FR-351") + " an absent lanePrefix skips the lane prefix check", () => {
  const other = f("DD-F1", { item: "TI-01", rule_id: "TI-01" });
  const ctx = laneCtx({ applicableItems: ["DD-01", "DD-02", "TI-01"] });
  delete ctx.lanePrefix;
  const rep = laneReport({ items: ["DD-01", "DD-02", "TI-01"].map((id) => ({ id: id, status: "evaluated", reason: "" })), verdict: "returned", findings: [other] });
  const errors = report.validateReport(rep, ctx);
  assert.ok(codes(errors).indexOf(report.ERRORS.findingRuleOtherLane) === -1, JSON.stringify(errors));
});

test(tag(8, "FR-372") + " validateReport never throws on a malformed report under prRun", () => {
  assert.doesNotThrow(() => report.validateReport(null, laneCtx()));
  assert.doesNotThrow(() => report.validateReport("text", laneCtx()));
});

// ---------------------------------------------------------------------------
// dispatchLimit caps
// ---------------------------------------------------------------------------

test(tag(1, "FR-356") + " cap 4 at the Code Review gate starts four of six and holds two", () => {
  assert.deepStrictEqual(gate.dispatchLimit(0, 6, 4), { start: 4, hold: 2, record: 4 });
});

test(tag(2, "FR-356") + " cap 5 in a PR review run starts five of six and holds one", () => {
  assert.deepStrictEqual(gate.dispatchLimit(0, 6, 5), { start: 5, hold: 1, record: 5 });
});

test(tag(3, "FR-356") + " no cap keeps the default of three", () => {
  assert.deepStrictEqual(gate.dispatchLimit(0, 6), { start: 3, hold: 3, record: 3 });
  assert.deepStrictEqual(gate.dispatchLimit(0, 6, undefined), { start: 3, hold: 3, record: 3 });
  assert.deepStrictEqual(gate.dispatchLimit(0, 6, null), { start: 3, hold: 3, record: 3 });
});

test(tag(4, "FR-356") + " running dispatches count against the cap", () => {
  assert.strictEqual(gate.dispatchLimit(3, 2, 4).start, 1);
  assert.strictEqual(gate.dispatchLimit(4, 2, 4).start, 0);
  assert.strictEqual(gate.dispatchLimit(5, 1, 5).start, 0);
});

test(tag(5, "FR-356") + " a cap outside 1 to 5 or not a whole number starts nothing, counts nothing, and reports an error", () => {
  [0, 6, 10, -1, 2.5, "4", NaN].forEach((cap) => {
    const r = gate.dispatchLimit(0, 4, cap);
    assert.strictEqual(r.start, 0, "cap " + String(cap));
    assert.strictEqual(r.record, 0, "cap " + String(cap));
    assert.strictEqual(r.hold, 4, "cap " + String(cap));
    assert.ok(typeof r.error === "string" && r.error.length > 0, "cap " + String(cap));
  });
});

test(tag(6, "FR-356") + " the smallest and largest valid caps work", () => {
  assert.strictEqual(gate.dispatchLimit(0, 3, 1).start, 1);
  assert.strictEqual(gate.dispatchLimit(0, 9, 5).start, 5);
});

test(tag(7, "FR-356") + " a bad running or ready count is treated as the safe value", () => {
  assert.strictEqual(gate.dispatchLimit(-1, 3, 4).start, 0);
  assert.strictEqual(gate.dispatchLimit(1.5, 3, 4).start, 0);
  assert.strictEqual(gate.dispatchLimit(0, -2, 4).start, 0);
});

// ---------------------------------------------------------------------------
// loopGuard: no early stop after the cap
// ---------------------------------------------------------------------------

function round(n, over) {
  return Object.assign({ round: n, revision: "r" + n, verdict: "returned", withheld: 0, findings: [], statuses: [] }, over || {});
}

function openRounds(lastOver) {
  return [
    round(1, { findings: [{ id: "RV-F1", status: "new" }] }),
    round(2, { statuses: [{ id: "RV-F1", status: "open" }] }),
    round(3, Object.assign({ statuses: [{ id: "RV-F1", status: "open" }] }, lastOver || {})),
  ];
}

test(tag(1, "FR-301") + " a finding open with no new evidence in the last two rounds stops the loop early (control)", () => {
  assert.strictEqual(gate.loopGuard(openRounds(), {}).earlyStop, true);
});

test(tag(2, "FR-359") + " a last round marked after_cap turns off the early stop and the design pass", () => {
  const r = gate.loopGuard(openRounds({ after_cap: true }), {});
  assert.strictEqual(r.earlyStop, false);
  assert.strictEqual(r.designPass, false);
});

test(tag(3, "FR-359") + " the open finding is still listed after the cap", () => {
  const r = gate.loopGuard(openRounds({ after_cap: true }), {});
  assert.ok(Array.isArray(r.openFindings) && r.openFindings.indexOf("RV-F1") !== -1, JSON.stringify(r));
});

test(tag(4, "FR-359") + " a mark on an earlier round only does not turn the early stop off", () => {
  const rounds = openRounds();
  rounds[0] = round(1, { findings: [{ id: "RV-F1", status: "new" }], after_cap: true });
  assert.strictEqual(gate.loopGuard(rounds, {}).earlyStop, true);
});
