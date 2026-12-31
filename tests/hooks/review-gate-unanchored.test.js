// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the planning-gate unanchored-approval rule and the loopGuard "did not run" result
// (plugins/assist-plugin/hooks/lib/review-gate.js).
//
// Sources: specs/spec-orchestration-review-gates.md (Change Log 2026-12-31: Requirement 39, Requirement 42),
// specs/spec-reviewer-machinery.md (Change Log 2026-12-31), FR-390, FR-394, and the public interface:
//   countApprovals(rounds, currentRevision, {requireUnanchored: true}): ends only on two consecutive approvals of the
//     current revision where at least one of the two carries unanchored: true
//   loopGuard(rounds, config): ran: false for non-array or empty input and after a caught error
// The library body is never read.
//
// Traceability format: [AC-N | spec-orchestration-review-gates Req R | FR-nnn]. AC-N is the Scenario position.
//
// Run: node --test tests/hooks/review-gate-unanchored.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const gate = require(path.join(REPO, "plugins", "assist-plugin", "hooks", "lib", "review-gate.js"));

function tag(ac, req, fr) {
  return "[AC-" + ac + " | spec-orchestration-review-gates Req " + req + " | " + fr + "]";
}

const REQUIRE = Object.freeze({ requireUnanchored: true });

function approved(revision, extra) {
  return Object.assign({ verdict: "approved", revision: revision, findings: [], statuses: [] }, extra || {});
}
function unanchored(revision) {
  return approved(revision, { unanchored: true });
}
function returned(revision, extra) {
  return Object.assign({ verdict: "returned", revision: revision, findings: [], statuses: [] }, extra || {});
}
function ended(rounds, revision) {
  return gate.countApprovals(rounds, revision || "A", REQUIRE).ended;
}

// ---------------------------------------------------------------------------
// Requirement 39: one of the two approvals is unanchored
// ---------------------------------------------------------------------------

test(tag(2, 39, "FR-390") + " two anchored approvals of one revision do not end the gate", () => {
  assert.strictEqual(ended([approved("A"), approved("A")]), false);
});

test(tag(1, 39, "FR-390") + " an unanchored approval in either or both of the last two positions ends the gate", () => {
  [
    [approved("A"), unanchored("A")],
    [unanchored("A"), approved("A")],
    [unanchored("A"), unanchored("A")],
  ].forEach((rounds, i) => {
    const res = gate.countApprovals(rounds, "A", REQUIRE);
    assert.strictEqual(res.ended, true, "case " + i);
    assert.strictEqual(res.unanchored, true, "case " + i);
    assert.strictEqual(res.required, 2, "case " + i);
  });
});

test(tag(1, 39, "FR-390") + " a clean first-pass approval followed by the confirming review ends the gate; either one alone does not", () => {
  assert.strictEqual(ended([approved("A")]), false);
  assert.strictEqual(ended([unanchored("A")]), false);
  assert.strictEqual(ended([approved("A"), unanchored("A")]), true);
});

test(tag(2, 39, "FR-390") + " an unanchored approval older than the last two anchored ones: at least one of the two must be unanchored", () => {
  assert.strictEqual(ended([unanchored("A"), returned("A"), approved("A"), approved("A")]), false);
});

test(tag(2, 39, "FR-390") + " an unanchored approval of an older revision does not count", () => {
  assert.strictEqual(ended([unanchored("A"), approved("B")], "B"), false);
  assert.strictEqual(ended([unanchored("A"), approved("B"), approved("B")], "B"), false);
  assert.strictEqual(ended([unanchored("A"), unanchored("A")], "B"), false);
});

test(tag(2, 39, "FR-390") + " a returned pass between two approvals breaks the pair, unanchored or not", () => {
  assert.strictEqual(ended([unanchored("A"), returned("A"), approved("A")]), false);
  assert.strictEqual(ended([approved("A"), returned("A", { unanchored: true })]), false);
});

test(tag(4, 39, "FR-390") + " a confirming review recorded as approved and settled counts as the unanchored approval", () => {
  const settled = approved("A", { settled: true, unanchored: true });
  assert.strictEqual(ended([approved("A"), settled]), true);
});

test(tag(2, 39, "FR-390") + " only the boolean true marks a round unanchored", () => {
  [false, "true", 1, {}, null, undefined, ""].forEach((value) => {
    const rounds = [approved("A"), approved("A", { unanchored: value })];
    assert.strictEqual(ended(rounds), false, "unanchored " + JSON.stringify(value));
  });
});

test(tag(2, 39, "FR-390") + " empty and wrong-type rounds with the option do not throw and keep the gate open", () => {
  [[], undefined, null, 0, "x", {}, [null], [undefined, 5]].forEach((rounds) => {
    let res;
    assert.doesNotThrow(() => {
      res = gate.countApprovals(rounds, "A", REQUIRE);
    }, JSON.stringify(rounds));
    assert.strictEqual(res.ended, false, JSON.stringify(rounds));
  });
});

test(tag(2, 39, "FR-390") + " a missing current revision keeps the gate open with the option", () => {
  [undefined, null, "", 7].forEach((revision) => {
    const res = gate.countApprovals([unanchored("A"), unanchored("A")], revision, REQUIRE);
    assert.strictEqual(res.ended, false, "revision " + JSON.stringify(revision));
  });
});

test(tag(5, 39, "FR-390") + " without the option a code gate passes on two anchored approvals, with the prior result shape and values", () => {
  const rounds = [approved("A"), approved("A")];
  const prior = { count: 2, required: 2, ended: true, stale: 0 };
  [undefined, null, {}, { requireUnanchored: false }, { requireUnanchored: "true" }, { requireUnanchored: 1 }].forEach((options) => {
    const res = gate.countApprovals(rounds, "A", options);
    assert.deepStrictEqual(Object.assign({}, res), prior, "options " + JSON.stringify(options));
  });
  assert.deepStrictEqual(Object.assign({}, gate.countApprovals(rounds, "A")), prior);
});

test(tag(5, 39, "FR-390") + " without the option a stale revision is counted as before and no unanchored field appears", () => {
  const res = gate.countApprovals([unanchored("A"), unanchored("B")], "B");
  assert.deepStrictEqual(Object.assign({}, res), { count: 1, required: 2, ended: false, stale: 1 });
});

test(tag(1, 39, "FR-390") + " the call does not change frozen rounds or options", () => {
  const rounds = Object.freeze([Object.freeze(approved("A")), Object.freeze(unanchored("A"))]);
  assert.strictEqual(gate.countApprovals(rounds, "A", REQUIRE).ended, true);
});

// ---------------------------------------------------------------------------
// Requirement 42: loopGuard says when it did not run
// ---------------------------------------------------------------------------

function assertDidNotRun(rounds, label) {
  let res;
  assert.doesNotThrow(() => {
    res = gate.loopGuard(rounds);
  }, label);
  assert.strictEqual(res.ran, false, label);
}

test(tag(2, 42, "FR-394") + " non-array input gives ran: false", () => {
  [undefined, null, 0, 7, "", "rounds", true, {}, { length: 2 }].forEach((bad) => {
    assertDidNotRun(bad, "input " + JSON.stringify(bad));
  });
});

test(tag(2, 42, "FR-394") + " an empty round list gives ran: false", () => {
  assertDidNotRun([], "empty list");
});

test(tag(2, 42, "FR-394") + " an error caught during the evaluation gives ran: false and no throw", () => {
  const hostile = new Proxy([{}], {
    get() {
      throw new Error("unreadable round");
    },
  });
  assertDidNotRun(hostile, "throwing rounds");
});

test(tag(1, 42, "FR-394") + " a completed evaluation has no ran field, with or without a signal", () => {
  const quiet = [returned("A")];
  const design = [
    returned("A", { findings: [{ id: "F-1", status: "fix-induced" }] }),
    returned("A", { findings: [{ id: "F-2", status: "fix-induced" }] }),
  ];
  const open = { statuses: [{ id: "F-4", status: "open" }] };
  const stop = [returned("A", { findings: [{ id: "F-4", status: "new" }] }), returned("A", open), returned("A", open)];
  [quiet, design, stop].forEach((rounds, i) => {
    assert.strictEqual("ran" in gate.loopGuard(rounds), false, "case " + i);
  });
  assert.strictEqual(gate.loopGuard(design).designPass, true);
  assert.strictEqual(gate.loopGuard(stop).earlyStop, true);
});
