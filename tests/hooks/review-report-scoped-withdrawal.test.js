// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the re-review status checks of validateReport (plugins/assist-plugin/hooks/lib/review-report.js):
// the security withdrawal rule and the out-of-scope status-entry fields. Task plan
// docs/task-plans/task-plan-scoped-review-20261215-2256.md, Step 15 (2026-12-17 delta).
//
// Sources: specs/design-scoped-review.md section 1, MODIFIED Requirement 7 of spec-reviewer-machinery.md (Change Log 2026-12-16,
// amended 2026-12-17) with its Scenarios F-5 to F-12 ("Report check rejects a security withdrawal" and the scenarios after it),
// Requirement 28 (the five out-of-scope fields), Requirement 29 (the CWE class form), the traceability rows FR-330, FR-335, and
// FR-336; docs/requirements/FR-NFR-harness-governance.md (FR-330, FR-335, FR-336). The spec carries no SPEC-NNN id, so it is
// cited by file name. The library body is never read.
//
// Public interface used:
//   validateReport(report, context) -> [{code, ref}]; context adds priorClasses {findingId: class} and
//   priorRuleIds {findingId: ruleId}; a value that is not a map reads as empty; never throws; an error holds only {code, ref}.
//
// Traceability format: [<scenario finding id> | spec-reviewer-machinery | FR-nnn]. The finding id (F-5 to F-12) is the fixture
// that the Scenario names.
//
// Run: node --test tests/hooks/review-report-scoped-withdrawal.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const review = require(path.join(REPO, "plugins", "assist-plugin", "hooks", "lib", "review-report.js"));
const E = review.ERRORS;

const SPEC = "spec-reviewer-machinery";
function tag(scenario, fr) {
  return "[" + scenario + " | " + SPEC + " | " + fr + "]";
}

const WITHDRAWN_CODE = "security-withdrawn-outside-scope";
const MISSING_CODE = "out-of-scope-field-missing";
const APPLICABLE = ["DD-01", "DD-02", "DD-03", "DD-04", "DD-05"];
const PATHS = ["src/a.js", "src/b.js", "src/c.js"];
const REV = "9f2c1ab04d7e";

function accounted(ids) {
  return ids.map((id) => ({ id: id, status: "evaluated", reason: "" }));
}

// A re-review whose prior findings are the given ids; the report lists no new finding.
function ctx(priorIds, over) {
  return Object.assign({ applicableItems: APPLICABLE.slice(), priorFindings: priorIds.slice(), namedPaths: PATHS.slice(), root: "/work/project", catalogRuleIds: ["DD-01"] }, over || {});
}

function report(statuses) {
  return { items: accounted(APPLICABLE), findings: [], statuses: statuses, revision: REV, verdict: "returned", examined: PATHS.slice(), skipped: [], withheld: 0 };
}

function withdrawn(id, reason) {
  return { id: id, status: "withdrawn", reason: reason };
}

// A status entry that keeps a prior security finding open as outside feature scope, with every field of Requirement 28.
function openOutside(id, over) {
  return Object.assign({
    id: id,
    status: "open",
    reason: "still open, judged outside feature scope",
    scope: "outside",
    severity: "HIGH",
    "severity-reason": "the route reaches a shell with no filter",
    "why-security": "a crafted header bypasses the guard",
    pros: "closes the route",
    cons: "touches a shared helper",
    "fix-cost": "one hour",
    likelihood: "rare",
  }, over || {});
}

function has(errors, code, ref) {
  return errors.some((e) => e.code === code && (ref === undefined || e.ref === ref));
}

function describe(errors) {
  return JSON.stringify(errors);
}

function run(statuses, priorIds, contextOver) {
  return review.validateReport(report(statuses), ctx(priorIds, contextOver));
}

// ---------------------------------------------------------------------------
// The error code
// ---------------------------------------------------------------------------

test(tag("F-5", "FR-330") + " the error code for a security withdrawal is exported under the fixed name", () => {
  assert.ok(Object.keys(E).some((k) => E[k] === WITHDRAWN_CODE), "ERRORS holds " + WITHDRAWN_CODE + ": " + JSON.stringify(E));
});

// ---------------------------------------------------------------------------
// Scenario "Report check rejects a security withdrawal" (F-5)
// ---------------------------------------------------------------------------

test(tag("F-5", "FR-330") + " a CWE-79 prior finding withdrawn as outside feature scope at the Pre-Test gate returns the error with ref F-5", () => {
  const errors = run([withdrawn("F-5", "outside feature scope")], ["F-5"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
});

test(tag("F-5", "FR-330") + " the same withdrawal with the reason in capitals and padded with white space is still rejected (trimmed, case-blind)", () => {
  // Boundary: the reason is compared trimmed and without regard to case.
  ["  OUTSIDE FEATURE SCOPE  ", "Outside Feature Scope", "\toutside feature scope\n"].forEach((reason) => {
    const errors = run([withdrawn("F-5", reason)], ["F-5"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79" } });
    assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), JSON.stringify(reason) + ": " + describe(errors));
  });
});

test(tag("F-5", "FR-330") + " a reason that begins with the words outside feature scope and adds more words is rejected", () => {
  const errors = run([withdrawn("F-5", "outside feature scope, the sink is in the vendor tree")], ["F-5"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
});

test(tag("F-5", "FR-330") + " with no gate in the context only the class test applies: a CWE class is rejected", () => {
  const errors = run([withdrawn("F-5", "outside feature scope")], ["F-5"], { priorClasses: { "F-5": "CWE-79" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
});

test(tag("F-5", "FR-330") + " with no gate and no class for the finding the withdrawal draws no such error", () => {
  const errors = run([withdrawn("F-5", "outside feature scope")], ["F-5"], {});
  assert.ok(!has(errors, WITHDRAWN_CODE), describe(errors));
});

test(tag("F-5", "FR-330") + " the error holds only code and ref, never the reason text", () => {
  const errors = run([withdrawn("F-5", "outside feature scope SECRET-REASON-789")], ["F-5"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
  errors.forEach((e) => assert.deepStrictEqual(Object.keys(e).sort(), ["code", "ref"]));
  assert.ok(describe(errors).indexOf("SECRET-REASON") === -1, describe(errors));
});

test(tag("F-5", "FR-330") + " only the withdrawn prior finding is named: a second prior finding with a clean status draws no error", () => {
  const errors = run([withdrawn("F-5", "outside feature scope"), { id: "F-6", status: "fixed", reason: "bound added" }], ["F-5", "F-6"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79", "F-6": "CWE-79" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
  assert.ok(!has(errors, WITHDRAWN_CODE, "F-6"), describe(errors));
});

test(tag("F-5", "FR-330") + " two security withdrawals at once each get their own error", () => {
  const errors = run([withdrawn("F-5", "outside feature scope"), withdrawn("F-6", "outside feature scope")], ["F-5", "F-6"], { gate: "Security" });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
  assert.ok(has(errors, WITHDRAWN_CODE, "F-6"), describe(errors));
});

// ---------------------------------------------------------------------------
// Scenario "Report check rejects a withdrawal at a security gate with a non-CWE class" (F-6)
// ---------------------------------------------------------------------------

test(tag("F-6", "FR-330") + " a checklist-class prior finding withdrawn as outside feature scope at the OWASP for LLM gate returns the error with ref F-6", () => {
  const errors = run([withdrawn("F-6", "outside feature scope")], ["F-6"], { gate: "OWASP for LLM", priorClasses: { "F-6": "LLM01" } });
  assert.ok(has(errors, WITHDRAWN_CODE, "F-6"), describe(errors));
});

test(tag("F-6", "FR-330") + " at the Security gate every prior finding counts as security, whatever its class or lack of one", () => {
  [{ "F-6": "free-label-class" }, { "F-6": "DD-03" }, {}].forEach((classes) => {
    const errors = run([withdrawn("F-6", "outside feature scope")], ["F-6"], { gate: "Security", priorClasses: classes });
    assert.ok(has(errors, WITHDRAWN_CODE, "F-6"), JSON.stringify(classes) + ": " + describe(errors));
  });
});

// ---------------------------------------------------------------------------
// Scenario "Report check accepts a non-security withdrawal at a non-security gate" (F-7)
// ---------------------------------------------------------------------------

test(tag("F-7", "FR-330") + " a free-label prior finding withdrawn as outside feature scope at the Code Review gate draws no such error", () => {
  const errors = run([withdrawn("F-7", "outside feature scope")], ["F-7"], { gate: "Code Review", priorClasses: { "F-7": "naming-style" } });
  assert.ok(!has(errors, WITHDRAWN_CODE), describe(errors));
});

test(tag("F-7", "FR-330") + " a non-security withdrawal draws no such error at the other non-security gates either", () => {
  ["Pre-Test", "Testing", "Planning Document Review"].forEach((gate) => {
    const errors = run([withdrawn("F-7", "outside feature scope")], ["F-7"], { gate: gate, priorClasses: { "F-7": "naming-style" } });
    assert.ok(!has(errors, WITHDRAWN_CODE), gate + ": " + describe(errors));
  });
});

// ---------------------------------------------------------------------------
// Scenario "Known-limitation withdrawal at a security gate" (F-9) and the other withdrawal reasons
// ---------------------------------------------------------------------------

test(tag("F-9", "FR-330") + " a known limitation R withdrawal at the Security gate draws no such error", () => {
  const errors = run([withdrawn("F-9", "known limitation R")], ["F-9"], { gate: "Security", priorClasses: { "F-9": "CWE-79" } });
  assert.ok(!has(errors, WITHDRAWN_CODE), describe(errors));
});

test(tag("F-9", "FR-330") + " the reasons proposed new request and instances remain outside the Writes draw no such error for a security finding", () => {
  ["proposed new request", "instances remain outside the Writes"].forEach((reason) => {
    const errors = run([withdrawn("F-9", reason)], ["F-9"], { gate: "Security", priorClasses: { "F-9": "CWE-79" } });
    assert.ok(!has(errors, WITHDRAWN_CODE), reason + ": " + describe(errors));
  });
});

test(tag("F-9", "FR-330") + " a reason that only contains the words outside feature scope later in the text is no such withdrawal", () => {
  // The check matches a reason that begins with the words; "known limitation R, not outside feature scope" does not begin with them.
  const errors = run([withdrawn("F-9", "known limitation R, not outside feature scope")], ["F-9"], { gate: "Security", priorClasses: { "F-9": "CWE-79" } });
  assert.ok(!has(errors, WITHDRAWN_CODE), describe(errors));
});

// ---------------------------------------------------------------------------
// priorClasses and priorRuleIds that are absent or not a map read as empty
// ---------------------------------------------------------------------------

test(tag("F-5", "FR-330") + " a priorClasses that is absent or not a map reads as empty and never throws", () => {
  [undefined, null, "CWE-79", 79, true, ["CWE-79"]].forEach((bad) => {
    const c = ctx(["F-5"], { gate: "Pre-Test" });
    if (bad === undefined) delete c.priorClasses;
    else c.priorClasses = bad;
    let errors;
    assert.doesNotThrow(() => {
      errors = review.validateReport(report([withdrawn("F-5", "outside feature scope")]), c);
    }, "priorClasses " + JSON.stringify(bad));
    assert.ok(!has(errors, WITHDRAWN_CODE), "priorClasses " + JSON.stringify(bad) + ": " + describe(errors));
  });
});

test(tag("F-5", "FR-330") + " a priorClasses that is not a map leaves the gate test in force at a security gate", () => {
  const c = ctx(["F-5"], { gate: "Security", priorClasses: "CWE-79" });
  const errors = review.validateReport(report([withdrawn("F-5", "outside feature scope")]), c);
  assert.ok(has(errors, WITHDRAWN_CODE, "F-5"), describe(errors));
});

test(tag("F-12", "FR-336") + " a priorRuleIds that is absent or not a map reads as empty: no rule identifier, so the severity-reason is required", () => {
  [undefined, null, "DD-01", 5, ["DD-01"]].forEach((bad) => {
    const c = ctx(["F-12"], { gate: "Security", priorClasses: { "F-12": "DD-01" } });
    if (bad === undefined) delete c.priorRuleIds;
    else c.priorRuleIds = bad;
    const entry = openOutside("F-12");
    delete entry["severity-reason"];
    let errors;
    assert.doesNotThrow(() => {
      errors = review.validateReport(report([entry]), c);
    }, "priorRuleIds " + JSON.stringify(bad));
    assert.ok(has(errors, MISSING_CODE, "F-12"), "priorRuleIds " + JSON.stringify(bad) + ": " + describe(errors));
  });
});

// ---------------------------------------------------------------------------
// Scenario "Open security finding without its fields" (F-10)
// ---------------------------------------------------------------------------

test(tag("F-10", "FR-335") + " an open status entry with scope outside and no likelihood returns out-of-scope-field-missing with ref F-10", () => {
  const entry = openOutside("F-10");
  delete entry.likelihood;
  const errors = run([entry], ["F-10"], { gate: "Security", priorClasses: { "F-10": "CWE-79" }, priorRuleIds: { "F-10": "DD-01" } });
  assert.ok(has(errors, MISSING_CODE, "F-10"), describe(errors));
});

test(tag("F-10", "FR-335") + " each one of the five fields missing from the status entry is returned on its own", () => {
  ["why-security", "pros", "cons", "fix-cost", "likelihood"].forEach((field) => {
    const entry = openOutside("F-10");
    delete entry[field];
    const errors = run([entry], ["F-10"], { gate: "Security", priorClasses: { "F-10": "CWE-79" }, priorRuleIds: { "F-10": "DD-01" } });
    assert.ok(has(errors, MISSING_CODE, "F-10"), "without " + field + ": " + describe(errors));
  });
});

test(tag("F-10", "FR-335") + " the missing-field error holds code and ref only, never the field text", () => {
  const entry = openOutside("F-10", { pros: "SECRET-PROSE-123", "why-security": "SECRET-PROSE-456" });
  delete entry.likelihood;
  const errors = run([entry], ["F-10"], { gate: "Security", priorRuleIds: { "F-10": "DD-01" } });
  assert.ok(has(errors, MISSING_CODE, "F-10"), describe(errors));
  errors.forEach((e) => assert.deepStrictEqual(Object.keys(e).sort(), ["code", "ref"]));
  assert.ok(describe(errors).indexOf("SECRET-PROSE") === -1, describe(errors));
});

test(tag("F-10", "FR-335") + " a complete open status entry with scope outside, a catalog rule id, and every field draws neither error", () => {
  const entry = openOutside("F-10");
  delete entry["severity-reason"];
  const errors = run([entry], ["F-10"], { gate: "Security", priorClasses: { "F-10": "CWE-79" }, priorRuleIds: { "F-10": "DD-01" } });
  assert.ok(!has(errors, MISSING_CODE), describe(errors));
  assert.ok(!has(errors, WITHDRAWN_CODE), describe(errors));
});

test(tag("F-10", "FR-335") + " an open status entry with no scope outside needs none of the five fields", () => {
  const errors = run([{ id: "F-10", status: "open", reason: "still unbounded" }], ["F-10"], { gate: "Code Review" });
  assert.ok(!has(errors, MISSING_CODE), describe(errors));
});

// ---------------------------------------------------------------------------
// Scenario "Open security finding without its severity" (F-11)
// ---------------------------------------------------------------------------

test(tag("F-11", "FR-336") + " an open status entry with scope outside, the five fields, and no severity returns out-of-scope-field-missing with ref F-11", () => {
  const entry = openOutside("F-11");
  delete entry.severity;
  const errors = run([entry], ["F-11"], { gate: "Security", priorClasses: { "F-11": "CWE-79" }, priorRuleIds: { "F-11": "DD-01" } });
  assert.ok(has(errors, MISSING_CODE, "F-11"), describe(errors));
});

// ---------------------------------------------------------------------------
// Scenario "Open security finding without its severity reason" (F-12)
// ---------------------------------------------------------------------------

test(tag("F-12", "FR-336") + " no severity-reason and a priorRuleIds rule id that catalogRuleIds does not list returns out-of-scope-field-missing with ref F-12", () => {
  const entry = openOutside("F-12");
  delete entry["severity-reason"];
  const errors = run([entry], ["F-12"], { gate: "Security", priorClasses: { "F-12": "CWE-79" }, priorRuleIds: { "F-12": "DD-99" }, catalogRuleIds: ["DD-01"] });
  assert.ok(has(errors, MISSING_CODE, "F-12"), describe(errors));
});

test(tag("F-12", "FR-336") + " no severity-reason and no priorRuleIds entry for the finding returns the error as well", () => {
  const entry = openOutside("F-12");
  delete entry["severity-reason"];
  const errors = run([entry], ["F-12"], { gate: "Security", priorClasses: { "F-12": "CWE-79" }, priorRuleIds: {}, catalogRuleIds: ["DD-01"] });
  assert.ok(has(errors, MISSING_CODE, "F-12"), describe(errors));
});

test(tag("F-12", "FR-336") + " no severity-reason is accepted when the rule id of priorRuleIds is in catalogRuleIds", () => {
  const entry = openOutside("F-12");
  delete entry["severity-reason"];
  const errors = run([entry], ["F-12"], { gate: "Security", priorClasses: { "F-12": "CWE-79" }, priorRuleIds: { "F-12": "DD-01" }, catalogRuleIds: ["DD-01", "DD-02"] });
  assert.ok(!has(errors, MISSING_CODE), describe(errors));
});

test(tag("F-12", "FR-336") + " a severity-reason is accepted whatever the rule id, listed or not", () => {
  const errors = run([openOutside("F-12")], ["F-12"], { gate: "Security", priorClasses: { "F-12": "CWE-79" }, priorRuleIds: { "F-12": "DD-99" }, catalogRuleIds: ["DD-01"] });
  assert.ok(!has(errors, MISSING_CODE), describe(errors));
});

// ---------------------------------------------------------------------------
// Robustness
// ---------------------------------------------------------------------------

test(tag("F-5", "FR-330") + " validateReport does not change a frozen report or context that carries priorClasses and priorRuleIds", () => {
  function deepFreeze(value) {
    if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach((k) => deepFreeze(value[k]));
    }
    return value;
  }
  const r = deepFreeze(report([withdrawn("F-5", "outside feature scope")]));
  const c = deepFreeze(ctx(["F-5"], { gate: "Pre-Test", priorClasses: { "F-5": "CWE-79" }, priorRuleIds: { "F-5": "DD-01" } }));
  assert.doesNotThrow(() => review.validateReport(r, c));
});
