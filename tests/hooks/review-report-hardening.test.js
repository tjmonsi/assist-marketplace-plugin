// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the hardening checks of validateReport and normalizeAnchor in
// plugins/assist-plugin/hooks/lib/review-report.js, code review finding C-1 of the scoped-review plan
// (docs/task-plans/done/task-plan-scoped-review-20261215-2256.md).
//
// Sources: plugins/assist-plugin/skills/do/references/review-protocol.md ("Name the class and the anchor" bullet and "Reject an
// incomplete report" bullet), specs/spec-reviewer-machinery.md (Requirements 27, 29, and 30), and dispatch.md (the gate name
// token passed as context.gate), and the public interface:
//   validateReport(report, context) -> [{code, ref}]   an empty list means the report is complete; never throws
//   normalizeAnchor(anchor, root)   -> the anchor in its one form, or "" when the path is not in the defined form
//   context.gate is one of Pre-Test, Security, OWASP for LLM, Testing, Code Review, Planning Document Review; absent means no
//   gate check; present and not one of the six is gate-invalid.
// The docs do not state the ref of these four codes, and the existing suite shows a hostile finding id is never echoed, so a ref
// is checked only for not echoing the offending text. The code is asserted exactly.
//
// Traceability format: [AC-N | spec-reviewer-machinery | FR-nnn], as in tests/hooks/review-report.test.js.
//
// Run: node --test tests/hooks/review-report-hardening.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const review = require(path.join(REPO, "plugins", "assist-plugin", "hooks", "lib", "review-report.js"));

const SPEC = "spec-reviewer-machinery";
function tag(ac, fr) {
  return "[AC-" + ac + " | " + SPEC + " | " + fr + "]";
}

const APPLICABLE = ["DD-01", "DD-02", "DD-03", "DD-04", "DD-05"];
const PATHS = ["src/a.js", "src/b.js", "src/c.js"];
const REV = "9f2c1ab04d7e";
const ROOT = "/work/project";

function accounted(ids) {
  return ids.map((id) => ({ id: id, status: "evaluated", reason: "" }));
}

function ctx(over) {
  return Object.assign({ applicableItems: APPLICABLE.slice(), priorFindings: [], namedPaths: PATHS.slice(), root: ROOT, catalogRuleIds: [] }, over || {});
}

function rep(over) {
  return Object.assign({ items: accounted(APPLICABLE), findings: [], statuses: [], revision: REV, verdict: "approved", examined: PATHS.slice(), skipped: [], withheld: 0 }, over || {});
}

function finding(over) {
  return Object.assign({ id: "F-1", item: "DD-01", rule_id: "DD-01", file: "src/parse.js", line: 12, severity: "HIGH", confidence: "High", routing: "block-merge", class: "DD-01", anchor: "src/parse.js" }, over || {});
}

function withFinding(over) {
  return rep({ verdict: "returned", findings: [finding(over)] });
}

function codes(errors) {
  return errors.map((e) => e.code);
}

function describe(errors) {
  return JSON.stringify(errors);
}

// ---------------------------------------------------------------------------
// finding-id-invalid
// ---------------------------------------------------------------------------

test(tag(1, "FR-346") + " the baseline report with one complete finding has no protocol error", () => {
  assert.deepStrictEqual(review.validateReport(withFinding(), ctx()), []);
});

test(tag(2, "FR-346") + " a finding id that breaks the id form returns finding-id-invalid", () => {
  // Invalid: an id with a space, and an id with markup characters.
  ["F 1", "<x>"].forEach((bad) => {
    const errors = review.validateReport(withFinding({ id: bad }), ctx());
    assert.ok(codes(errors).includes("finding-id-invalid"), "id " + JSON.stringify(bad) + ": " + describe(errors));
    errors.filter((e) => e.code === "finding-id-invalid").forEach((e) => {
      assert.ok(e.ref === undefined || String(e.ref).indexOf(bad) === -1, "the bad id is not echoed: " + describe(errors));
    });
  });
});

test(tag(2, "FR-346") + " a valid finding id returns no finding-id-invalid", () => {
  const errors = review.validateReport(withFinding({ id: "F-12" }), ctx());
  assert.ok(!codes(errors).includes("finding-id-invalid"), describe(errors));
});

// ---------------------------------------------------------------------------
// instance-invalid
// ---------------------------------------------------------------------------

test(tag(3, "FR-347") + " each malformed instance returns instance-invalid", () => {
  // Invalid: no line, reversed range, parent segment, project root only.
  ["src/a.js", "src/a.js:9-3", "../a.js:1", ".:1"].forEach((bad) => {
    const errors = review.validateReport(withFinding({ instances: [bad] }), ctx());
    assert.ok(codes(errors).includes("instance-invalid"), "instance " + JSON.stringify(bad) + ": " + describe(errors));
  });
});

test(tag(3, "FR-347") + " a valid relative instance, a valid range, and a valid absolute instance under the project root pass", () => {
  ["src/a.js:5", "src/a.js:3-9", ROOT + "/src/a.js:5"].forEach((good) => {
    const errors = review.validateReport(withFinding({ instances: [good] }), ctx());
    assert.ok(!codes(errors).includes("instance-invalid"), "instance " + JSON.stringify(good) + ": " + describe(errors));
  });
});

// ---------------------------------------------------------------------------
// withheld-at-security-gate
// ---------------------------------------------------------------------------

test(tag(4, "FR-334") + " withheld 1 at the Security gate returns withheld-at-security-gate", () => {
  const errors = review.validateReport(rep({ withheld: 1 }), ctx({ gate: "Security" }));
  assert.ok(codes(errors).includes("withheld-at-security-gate"), describe(errors));
});

test(tag(4, "FR-334") + " withheld 1 at the OWASP for LLM gate returns withheld-at-security-gate", () => {
  const errors = review.validateReport(rep({ withheld: 1 }), ctx({ gate: "OWASP for LLM" }));
  assert.ok(codes(errors).includes("withheld-at-security-gate"), describe(errors));
});

test(tag(4, "FR-334") + " withheld 1 at the Code Review gate returns no withheld-at-security-gate", () => {
  const errors = review.validateReport(rep({ withheld: 1 }), ctx({ gate: "Code Review" }));
  assert.ok(!codes(errors).includes("withheld-at-security-gate"), describe(errors));
});

test(tag(4, "FR-334") + " withheld 0 at the Security gate returns no withheld-at-security-gate", () => {
  // Boundary: zero is the only count allowed there.
  const errors = review.validateReport(rep({ withheld: 0 }), ctx({ gate: "Security" }));
  assert.ok(!codes(errors).includes("withheld-at-security-gate"), describe(errors));
});

// ---------------------------------------------------------------------------
// gate-invalid
// ---------------------------------------------------------------------------

test(tag(5, "FR-334") + " a gate of Security Gate or the empty string returns gate-invalid", () => {
  // Invalid: the prose name instead of the round-row token, and an empty string.
  ["Security Gate", ""].forEach((bad) => {
    const errors = review.validateReport(rep(), ctx({ gate: bad }));
    assert.ok(codes(errors).includes("gate-invalid"), "gate " + JSON.stringify(bad) + ": " + describe(errors));
  });
});

test(tag(5, "FR-334") + " no gate returns no gate-invalid", () => {
  const errors = review.validateReport(rep(), ctx());
  assert.ok(!codes(errors).includes("gate-invalid"), describe(errors));
});

test(tag(5, "FR-334") + " each of the six round-row gate names returns no gate-invalid", () => {
  ["Pre-Test", "Security", "OWASP for LLM", "Testing", "Code Review", "Planning Document Review"].forEach((g) => {
    const errors = review.validateReport(rep(), ctx({ gate: g }));
    assert.ok(!codes(errors).includes("gate-invalid"), "gate " + g + ": " + describe(errors));
  });
});

// ---------------------------------------------------------------------------
// normalizeAnchor: the project root maps to "."
// ---------------------------------------------------------------------------

test(tag(6, "FR-346") + " normalizeAnchor maps '.', './', the absolute root, and the root with a trailing slash to '.'", () => {
  [".", "./", ROOT, ROOT + "/"].forEach((a) => {
    assert.strictEqual(review.normalizeAnchor(a, ROOT), ".", "anchor " + JSON.stringify(a));
  });
});

test(tag(6, "FR-346") + " normalizeAnchor maps the absolute root to '.' when the root itself has a trailing slash", () => {
  assert.strictEqual(review.normalizeAnchor(ROOT, ROOT + "/"), ".");
});
