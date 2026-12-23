// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for three behaviors of the lane-reviewers merge and loop libraries, Code Review Gate fix pass 1:
//   TI-F5: a merged finding keeps the id of its part from the earliest round (mergeFindings, finding.round).
//   TI-F6: the design pass of loopGuard is signalled by fix-induced findings in the last two rounds, and an after_cap mark on
//          the last round turns it off (replaces the check in tests/hooks/review-lane-library.test.js that could not fail).
//   CR-F9: a finding with no rule id from reviewer X passes through with the reviewers list [X].
// Fix pass 2: TI-F9, a pass-through finding keeps its existing reviewers list when the merged set is merged again.
//
// Sources: specs/spec-reviewer-machinery.md Requirement 31 (lines 1176-1195: the earliest round wins the id, on a tie the reviewer
// order `reviewer`, `code-reviewer`, `review-defect-depth`, `review-test-integrity`, `review-architecture-safety`,
// `document-reviewer`; Scenario "Finding from an earlier round keeps its id [FR-294]": DD-F2 from round 1 and RV-F4 from round 2
// merge to id DD-F2 with alias RV-F4), Requirement 12 (lines 331-345: two consecutive re-reviews that each return a fix-induced
// finding signal a design pass), specs/design-lane-reviewers.md line 65 (a merged finding's reviewer list names the reviewers that
// raised it), and the documented interface in the header of plugins/assist-plugin/hooks/lib/review-report.js
// (mergeFindings(reports, pairs); report {reviewer, findings}; `round` is the pass number /do sets on every finding it builds; a
// pair is [idA, idB]) and tests/hooks/review-gate-scoped.test.js (loopGuard(rounds, config) -> {designPass, earlyStop, ...}; a
// round {verdict, revision, withheld, findings, statuses, after_cap?}). The function bodies are never read.
//
// Traceability format: [TI-Fn | spec line | FR-nnn].
//
// Run: node --test tests/hooks/review-lane-merge-rounds.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const LIB = path.join(REPO, "plugins", "assist-plugin", "hooks", "lib");
const report = require(path.join(LIB, "review-report.js"));
const gate = require(path.join(LIB, "review-gate.js"));

function list(result) {
  return Array.isArray(result) ? result : (result && result.findings) || [];
}

function f(id, over) {
  return Object.assign({ id: id, item: "DD-01", rule_id: "DD-01", file: "src/parse.js", line: 12, severity: "HIGH", confidence: "High" }, over || {});
}

// ---------------------------------------------------------------------------
// TI-F5: the earliest round keeps its id
// ---------------------------------------------------------------------------

test("[TI-F5 | spec-reviewer-machinery.md:1191-1195 | FR-294] DD-F2 from round 1 and RV-F4 from round 2, joined by a pair, merge to id DD-F2 with the alias RV-F4", () => {
  const merged = list(
    report.mergeFindings(
      [
        { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 1 })] },
        { reviewer: "reviewer", findings: [f("RV-F4", { round: 2, item: "RV-01", rule_id: "RV-01" })] },
      ],
      [["DD-F2", "RV-F4"]]
    )
  );
  assert.strictEqual(merged.length, 1, JSON.stringify(merged));
  assert.strictEqual(merged[0].id, "DD-F2");
  assert.ok(Array.isArray(merged[0].aliases) && merged[0].aliases.indexOf("RV-F4") !== -1, "RV-F4 is an alias: " + JSON.stringify(merged[0].aliases));
  assert.ok(merged[0].reviewers.indexOf("reviewer") !== -1 && merged[0].reviewers.indexOf("review-defect-depth") !== -1, JSON.stringify(merged[0].reviewers));
});

test("[TI-F5 | spec-reviewer-machinery.md:1191-1195 | FR-294] the earliest round wins whichever report comes first in the list", () => {
  const merged = list(
    report.mergeFindings(
      [
        { reviewer: "reviewer", findings: [f("RV-F4", { round: 2, item: "RV-01", rule_id: "RV-01" })] },
        { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 1 })] },
      ],
      [["RV-F4", "DD-F2"]]
    )
  );
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].id, "DD-F2");
});

test("[TI-F5 | spec-reviewer-machinery.md:1191-1195 | FR-294] the reviewer order does not beat the round: the reviewer that comes first in the order loses to an earlier round", () => {
  // `reviewer` comes before `review-defect-depth` in the tie order, so a tie would give RV-F4; the earlier round gives DD-F2.
  const earlier = list(
    report.mergeFindings(
      [
        { reviewer: "reviewer", findings: [f("RV-F4", { round: 2, item: "RV-01", rule_id: "RV-01" })] },
        { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 1 })] },
      ],
      [["RV-F4", "DD-F2"]]
    )
  );
  const tie = list(
    report.mergeFindings(
      [
        { reviewer: "reviewer", findings: [f("RV-F4", { round: 2, item: "RV-01", rule_id: "RV-01" })] },
        { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 2 })] },
      ],
      [["RV-F4", "DD-F2"]]
    )
  );
  assert.strictEqual(earlier[0].id, "DD-F2");
  assert.strictEqual(tie[0].id, "RV-F4", "on a same-round tie the reviewer order decides");
});

test("[TI-F5 | spec-reviewer-machinery.md:1191-1195 | FR-294] a finding from round 1 of the same reviewer family wins over a later alias in the other direction", () => {
  const merged = list(
    report.mergeFindings(
      [
        { reviewer: "reviewer", findings: [f("RV-F4", { round: 1, item: "RV-01", rule_id: "RV-01" })] },
        { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 3 })] },
      ],
      [["RV-F4", "DD-F2"]]
    )
  );
  assert.strictEqual(merged[0].id, "RV-F4");
  assert.ok(merged[0].aliases.indexOf("DD-F2") !== -1);
});

test("[TI-F5 | spec-reviewer-machinery.md:1191-1195 | FR-294] the merge does not change its inputs", () => {
  const reports = [
    { reviewer: "review-defect-depth", findings: [f("DD-F2", { round: 1 })] },
    { reviewer: "reviewer", findings: [f("RV-F4", { round: 2, item: "RV-01", rule_id: "RV-01" })] },
  ];
  const pairs = [["DD-F2", "RV-F4"]];
  const before = JSON.stringify(reports) + JSON.stringify(pairs);
  report.mergeFindings(reports, pairs);
  assert.strictEqual(JSON.stringify(reports) + JSON.stringify(pairs), before);
});

// ---------------------------------------------------------------------------
// TI-F6: the design pass and the after_cap mark
// ---------------------------------------------------------------------------

function fi(id) {
  return { id: id, status: "fix-induced" };
}

function round(findings, statuses, over) {
  return Object.assign({ verdict: "returned", revision: "A", withheld: 0, findings: findings || [], statuses: statuses || [] }, over || {});
}

function fixInducedRounds(lastOver) {
  return [round([{ id: "F-1", status: "new" }]), round([fi("F-2")]), round([fi("F-3")], [], lastOver)];
}

test("[TI-F6 | spec-reviewer-machinery.md:331-345 | FR-300] control: fix-induced findings in the last two rounds signal a design pass when no round is marked after_cap", () => {
  assert.strictEqual(gate.loopGuard(fixInducedRounds()).designPass, true);
});

test("[TI-F6 | spec-reviewer-machinery.md:331-345 | FR-359] the same rounds with after_cap on the last round signal no design pass", () => {
  const res = gate.loopGuard(fixInducedRounds({ after_cap: true }), {});
  assert.strictEqual(res.designPass, false);
});

test("[TI-F6 | spec-reviewer-machinery.md:331-345 | FR-359] after_cap on an earlier round only leaves the design pass on", () => {
  const rounds = fixInducedRounds();
  rounds[1] = round([fi("F-2")], [], { after_cap: true });
  assert.strictEqual(gate.loopGuard(rounds, {}).designPass, true);
});

// ---------------------------------------------------------------------------
// CR-F9: a finding with no rule id passes through with its reviewer
// ---------------------------------------------------------------------------

function ruleless(id, over) {
  return Object.assign({ id: id, file: "src/util.js", line: 40, severity: "MEDIUM", confidence: "High", round: 1 }, over || {});
}

test("[CR-F9 | design-lane-reviewers.md:65 | FR-357] a finding with no rule id from one reviewer passes through the merge with the reviewers list of that reviewer", () => {
  const merged = list(report.mergeFindings([{ reviewer: "reviewer", findings: [ruleless("RV-F9")] }]));
  assert.strictEqual(merged.length, 1, JSON.stringify(merged));
  assert.strictEqual(merged[0].id, "RV-F9");
  assert.deepStrictEqual(merged[0].reviewers, ["reviewer"]);
});

test("[CR-F9 | design-lane-reviewers.md:65 | FR-357] findings with no rule id from two reviewers stay two findings, each with its own reviewer", () => {
  const merged = list(
    report.mergeFindings([
      { reviewer: "reviewer", findings: [ruleless("RV-F9")] },
      { reviewer: "review-test-integrity", findings: [ruleless("TI-F9", { file: "src/other.js", line: 7 })] },
    ])
  );
  assert.strictEqual(merged.length, 2, JSON.stringify(merged));
  const byId = {};
  merged.forEach((m) => {
    byId[m.id] = m;
  });
  assert.deepStrictEqual(byId["RV-F9"].reviewers, ["reviewer"]);
  assert.deepStrictEqual(byId["TI-F9"].reviewers, ["review-test-integrity"]);
});

test("[CR-F9 | design-lane-reviewers.md:65 | FR-357] a finding with no rule id leaves the finding with a rule id from the same reviewer alone", () => {
  const merged = list(report.mergeFindings([{ reviewer: "review-defect-depth", findings: [f("DD-F1", { line: 3 }), ruleless("DD-F2")] }]));
  assert.strictEqual(merged.length, 2, JSON.stringify(merged));
  merged.forEach((m) => assert.deepStrictEqual(m.reviewers, ["review-defect-depth"], m.id));
});

// ---------------------------------------------------------------------------
// TI-F9: a pass-through finding keeps its existing reviewers list on a second merge
// ---------------------------------------------------------------------------

test("[TI-F9 | design-lane-reviewers.md:65 | FR-357] a rule-less finding merged once and merged again under the orchestrator keeps the reviewers list [reviewer] both times", () => {
  const once = list(report.mergeFindings([{ reviewer: "reviewer", findings: [ruleless("RV-F9")] }]));
  assert.strictEqual(once.length, 1, JSON.stringify(once));
  assert.deepStrictEqual(once[0].reviewers, ["reviewer"]);
  const twice = list(report.mergeFindings([{ reviewer: "orchestrator", findings: once }]));
  assert.strictEqual(twice.length, 1, JSON.stringify(twice));
  assert.strictEqual(twice[0].id, "RV-F9");
  assert.deepStrictEqual(twice[0].reviewers, ["reviewer"], "the orchestrator is not added as a reviewer: " + JSON.stringify(twice[0].reviewers));
});

test("[TI-F9 | design-lane-reviewers.md:65 | FR-357] the ruleless helper honours its override: a changed file and line reach the merged finding", () => {
  const merged = list(report.mergeFindings([{ reviewer: "reviewer", findings: [ruleless("RV-F8", { file: "src/other.js", line: 7 })] }]));
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].file, "src/other.js");
  assert.strictEqual(merged[0].line, 7);
});
