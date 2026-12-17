// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the scoped-review additions to the gate counting library
// (plugins/assist-plugin/hooks/lib/review-gate.js), task plan docs/task-plans/task-plan-scoped-review-20261215-2256.md, Step 10.
// They sit beside tests/hooks/review-gate.test.js, whose tests stay as they are.
//
// Sources: specs/design-scoped-review.md section 1 (the 2026-12-16 Change Log delta of spec-reviewer-machinery.md: Requirement
// 27, the withheld count in the round row; MODIFIED Requirement 12, the design-pass streak restart; Requirement 32, record each
// design pass) and section 2 (spec-orchestration-review-gates.md: the settled verdict), the design choice of the task plan
// (the round row holds one withheld number, the sum of the lane counts, which /do computes), docs/requirements/FR-NFR-harness-governance.md
// (FR-300, FR-334, FR-349), and the public interface:
//   roundHistory(rounds)                    -> one row per round {round, new, fixed, open, withdrawn, fixInduced, noStatusData,
//                                              withheld}; withheld is copied from the round's own withheld number
//   loopGuard(rounds, config)               -> {designPass, earlyStop, fixInducedRun, ...}; a round marked kind "design-pass"
//                                              ends the run of fix-induced passes and counts in no run
//   countApprovals(rounds, currentRevision) -> {count, required, ended, stale}; a round with verdict approved and settled true
//                                              counts like any approved round
//   Round {round, revision, verdict, settled?, kind?, withheld, findings: [{id, status}], statuses: [{id, status, new_evidence?}]}
// The spec carries no SPEC-NNN id, so it is cited by file name. The library body is never read.
//
// Traceability format: [AC-N | spec-reviewer-machinery | FR-nnn]. AC-N is the position of the Scenario inside its Requirement.
//
// Run: node --test tests/hooks/review-gate-scoped.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const gate = require(path.join(REPO, "plugins", "assist-plugin", "hooks", "lib", "review-gate.js"));

const SPEC = "spec-reviewer-machinery";
function tag(ac, fr) {
  return "[AC-" + ac + " | " + SPEC + " | " + fr + "]";
}

function deepFreeze(value) {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.keys(value).forEach((k) => deepFreeze(value[k]));
  }
  return value;
}

function nw(id) {
  return { id: id, status: "new" };
}
function fi(id) {
  return { id: id, status: "fix-induced" };
}
function st(id, status) {
  return { id: id, status: status };
}
function round(findings, statuses, over) {
  return Object.assign({ verdict: "returned", revision: "A", withheld: 0, findings: findings || [], statuses: statuses || [] }, over || {});
}
// A round that returns one fix-induced finding.
function fiRound(id) {
  return round([fi(id)]);
}
// The round of a design pass, as /do marks it in the rounds it passes to loopGuard.
function designRound(over) {
  return round([], [], Object.assign({ kind: "design-pass" }, over || {}));
}
function approved(revision, over) {
  return Object.assign({ verdict: "approved", revision: revision, withheld: 0, findings: [], statuses: [] }, over || {});
}
function settled(revision) {
  return approved(revision, { settled: true });
}

// ---------------------------------------------------------------------------
// Requirement 27: the withheld count in the round row (FR-334)
// ---------------------------------------------------------------------------

test(tag(4, "FR-334") + " a round whose report states a withheld count of 2 gives a row that holds 2", () => {
  const rows = gate.roundHistory([round([nw("F-1")], [], { withheld: 2 })]);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].withheld, 2);
});

test(tag(4, "FR-334") + " a round with withheld 3 gives a row with 3: roundHistory copies the number and sums nothing", () => {
  // Design choice of the plan: /do adds the lane counts (TI 1 + AS 2) and passes one number, 3.
  const rows = gate.roundHistory([round([nw("F-1")], [], { withheld: 3 })]);
  assert.strictEqual(rows[0].withheld, 3);
});

test(tag(2, "FR-334") + " a round that withheld nothing gives a row that holds 0", () => {
  const rows = gate.roundHistory([round([nw("F-1")], [], { withheld: 0 })]);
  assert.strictEqual(rows[0].withheld, 0);
});

test(tag(4, "FR-334") + " each round row holds its own withheld number, in round order", () => {
  const rows = gate.roundHistory([
    round([nw("F-1"), nw("F-2")], [], { withheld: 2 }),
    round([nw("F-3")], [st("F-1", "fixed"), st("F-2", "open")], { withheld: 0 }),
    round([], [st("F-2", "fixed"), st("F-3", "fixed")], { withheld: 5 }),
  ]);
  assert.deepStrictEqual(rows.map((r) => r.withheld), [2, 0, 5]);
});

test(tag(4, "FR-334") + " the withheld number does not change the other counts of the row", () => {
  const rows = gate.roundHistory([round([nw("F-1")]), round([fi("F-2"), nw("F-3")], [st("F-1", "fixed")], { withheld: 7 })]);
  assert.strictEqual(rows[1].new, 2);
  assert.strictEqual(rows[1].fixInduced, 1);
  assert.strictEqual(rows[1].fixed, 1);
  assert.strictEqual(rows[1].open, 0);
  assert.strictEqual(rows[1].withdrawn, 0);
  assert.strictEqual(rows[1].noStatusData, false);
});

test(tag(4, "FR-334") + " a first round with withheld findings and no statuses still reads no status data, with its withheld number", () => {
  const rows = gate.roundHistory([round([nw("F-1")], [], { withheld: 4 })]);
  assert.strictEqual(rows[0].noStatusData, true);
  assert.strictEqual(rows[0].fixed, null);
  assert.strictEqual(rows[0].withheld, 4);
});

test(tag(4, "FR-334") + " roundHistory with a withheld number does not change a frozen input and does not throw", () => {
  const rounds = deepFreeze([round([nw("F-1")], [], { withheld: 2 }), round([], [st("F-1", "fixed")], { withheld: 1 })]);
  assert.doesNotThrow(() => gate.roundHistory(rounds));
});

// ---------------------------------------------------------------------------
// MODIFIED Requirement 12: the design-pass streak restarts (FR-300)
// ---------------------------------------------------------------------------

test(tag(1, "FR-300") + " two fix-induced passes, no design pass yet: the default of two signals a design pass", () => {
  const res = gate.loopGuard([round([nw("F-1")]), fiRound("F-2"), fiRound("F-3")]);
  assert.strictEqual(res.designPass, true);
  assert.strictEqual(res.fixInducedRun, 2);
});

test(tag(2, "FR-300") + " one fix-induced pass: no design pass, the normal fix pass runs", () => {
  const res = gate.loopGuard([round([nw("F-1")]), fiRound("F-2")]);
  assert.strictEqual(res.designPass, false);
  assert.strictEqual(res.fixInducedRun, 1);
});

test(tag(3, "FR-300") + " a configured count of 3 with fix-induced findings at pass 2 and pass 3 only: no design pass", () => {
  const rounds = [round([nw("F-1")]), fiRound("F-2"), fiRound("F-3")];
  const res = gate.loopGuard(rounds, { fixInducedCount: 3 });
  assert.strictEqual(res.designPass, false);
  assert.strictEqual(res.fixInducedRun, 2);
  assert.strictEqual(gate.loopGuard(rounds.concat([fiRound("F-4")]), { fixInducedCount: 3 }).designPass, true);
});

test(tag(4, "FR-300") + " a design pass, then one fix-induced re-review: the run is 1 and no second design pass is signalled", () => {
  const rounds = [round([nw("F-1")]), fiRound("F-2"), fiRound("F-3"), designRound(), fiRound("F-4")];
  const res = gate.loopGuard(rounds);
  assert.strictEqual(res.designPass, false);
  assert.strictEqual(res.fixInducedRun, 1);
});

test(tag(5, "FR-300") + " a design pass, then two consecutive fix-induced re-reviews: a second design pass is signalled with a run of 2", () => {
  const rounds = [round([nw("F-1")]), fiRound("F-2"), fiRound("F-3"), designRound(), fiRound("F-4"), fiRound("F-5")];
  const res = gate.loopGuard(rounds);
  assert.strictEqual(res.designPass, true);
  assert.strictEqual(res.fixInducedRun, 2);
});

test(tag(4, "FR-300") + " the design-pass round counts in no run, even when it carries a fix-induced finding", () => {
  // Boundary: the pass over the whole artifact may itself return a finding that reads fix-induced.
  const designWithFinding = designRound({ findings: [fi("F-9")] });
  const rounds = [fiRound("F-1"), fiRound("F-2"), designWithFinding, fiRound("F-3")];
  const res = gate.loopGuard(rounds);
  assert.strictEqual(res.fixInducedRun, 1);
  assert.strictEqual(res.designPass, false);
});

test(tag(4, "FR-300") + " a design pass as the last round leaves a run of 0 and signals no design pass", () => {
  const res = gate.loopGuard([fiRound("F-1"), fiRound("F-2"), designRound()]);
  assert.strictEqual(res.fixInducedRun, 0);
  assert.strictEqual(res.designPass, false);
});

test(tag(3, "FR-300") + " the restart follows the configured count: after a design pass a count of 3 needs three fix-induced passes", () => {
  const head = [fiRound("F-1"), fiRound("F-2"), fiRound("F-3"), designRound()];
  const two = head.concat([fiRound("F-4"), fiRound("F-5")]);
  const three = two.concat([fiRound("F-6")]);
  assert.strictEqual(gate.loopGuard(two, { fixInducedCount: 3 }).designPass, false);
  assert.strictEqual(gate.loopGuard(two, { fixInducedCount: 3 }).fixInducedRun, 2);
  assert.strictEqual(gate.loopGuard(three, { fixInducedCount: 3 }).designPass, true);
});

test(tag(4, "FR-300") + " a pass with no fix-induced finding after a design pass leaves the run at 0", () => {
  const res = gate.loopGuard([fiRound("F-1"), fiRound("F-2"), designRound(), round([nw("F-3")])]);
  assert.strictEqual(res.fixInducedRun, 0);
  assert.strictEqual(res.designPass, false);
});

test(tag(5, "FR-300") + " two design passes in one gate each end the run before them", () => {
  const rounds = [fiRound("F-1"), fiRound("F-2"), designRound(), fiRound("F-3"), fiRound("F-4"), designRound(), fiRound("F-5")];
  const res = gate.loopGuard(rounds);
  assert.strictEqual(res.fixInducedRun, 1);
  assert.strictEqual(res.designPass, false);
});

test(tag(4, "FR-300") + " a kind other than design-pass does not end the run", () => {
  const rounds = [fiRound("F-1"), round([fi("F-2")], [], { kind: "review" })];
  const res = gate.loopGuard(rounds);
  assert.strictEqual(res.fixInducedRun, 2);
  assert.strictEqual(res.designPass, true);
});

test(tag(4, "FR-300") + " the design-pass mark does not set an early stop and does not change the thresholds", () => {
  const res = gate.loopGuard([fiRound("F-1"), designRound()]);
  assert.strictEqual(res.earlyStop, false);
  assert.strictEqual(res.thresholds.fixInducedCount, 2);
  assert.strictEqual(res.thresholds.openCount, 2);
});

test(tag(4, "FR-300") + " loopGuard with a design-pass round does not change a frozen input and does not throw", () => {
  const rounds = deepFreeze([fiRound("F-1"), fiRound("F-2"), designRound(), fiRound("F-3")]);
  assert.doesNotThrow(() => gate.loopGuard(rounds));
});

test(tag(4, "FR-300") + " a design-pass round does not change the row counts of roundHistory", () => {
  const rows = gate.roundHistory([fiRound("F-1"), designRound({ withheld: 1 })]);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[1].withheld, 1);
});

// ---------------------------------------------------------------------------
// The settled verdict (spec-orchestration-review-gates.md, 2026-12-16): countApprovals counts it
// ---------------------------------------------------------------------------

test(tag(1, "FR-297") + " a settled approved round and a later approved round on the same current revision end the gate", () => {
  const res = gate.countApprovals([settled("A"), approved("A")], "A");
  assert.strictEqual(res.ended, true);
  assert.strictEqual(res.count, 2);
  assert.strictEqual(res.stale, 0);
});

test(tag(1, "FR-297") + " a settled approved round counts as one approval on its own", () => {
  const res = gate.countApprovals([settled("A")], "A");
  assert.strictEqual(res.count, 1);
  assert.strictEqual(res.ended, false);
});

test(tag(2, "FR-297") + " a settled approved round that names another revision is stale and does not count", () => {
  const res = gate.countApprovals([settled("A")], "B");
  assert.strictEqual(res.count, 0);
  assert.strictEqual(res.stale, 1);
  assert.strictEqual(res.ended, false);
});

test(tag(2, "FR-297") + " a returned round marked settled is no approval", () => {
  // Type-adjacent: only a verdict of approved counts, whatever else the round carries.
  const res = gate.countApprovals([round([], [], { settled: true }), approved("A")], "A");
  assert.strictEqual(res.count, 1);
  assert.strictEqual(res.ended, false);
});

test(tag(2, "FR-297") + " a returned round between a settled approval and another approval breaks the run", () => {
  const res = gate.countApprovals([settled("A"), round([nw("F-1")]), approved("A")], "A");
  assert.strictEqual(res.count, 1);
  assert.strictEqual(res.ended, false);
});

test(tag(1, "FR-297") + " a settled round with a withheld number and findings still counts as one approval", () => {
  const res = gate.countApprovals([approved("A", { settled: true, withheld: 3, findings: [nw("F-1")] }), approved("A")], "A");
  assert.strictEqual(res.ended, true);
});

test(tag(1, "FR-297") + " countApprovals with a settled round does not change a frozen input", () => {
  const rounds = deepFreeze([settled("A"), approved("A")]);
  assert.doesNotThrow(() => gate.countApprovals(rounds, "A"));
});
