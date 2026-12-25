// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the severity functions under no catalog, task plan
// docs/task-plans/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b row 10 (release 1.18.2).
//
// Sources: specs/spec-reviewer-machinery.md, Change Log 2026-12-23 (policy readiness): MODIFIED Requirement 18 and its
// "Traceability added" row (catalogEntry(null, id) returns null for every identifier of every shipped checklist;
// resolveSeverity(finding, null) keeps the reviewer's severity with source `no-catalog` and `unmapped` false). Public interface of
// plugins/assist-plugin/hooks/lib/severity.js as documented in tests/hooks/severity-catalog.test.js: catalogEntry(catalog, ruleId)
// returns the entry or null; resolveSeverity(finding, catalog) returns {rule_id, source, severity, reviewer_severity, differs,
// unmapped, ...}. The implementation body is never read. The checklist files are read as data. The spec carries no SPEC-NNN id, so
// it is cited by file name.
//
// Traceability format: [Scenario or row | spec file section | FR ids].
//
// Run: node --test tests/hooks/severity-no-catalog.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const severity = require(path.join(PLUGIN, "hooks", "lib", "severity.js"));

const TRACE = "spec-reviewer-machinery.md Change Log 2026-12-23 (policy readiness) MODIFIED Requirement 18";

const CHECKLISTS = [
  "reviewer-checklists.md",
  "code-review-checklist.md",
  "document-checklist-requirements.md",
  "document-checklist-spec.md",
  "document-checklist-task-plan.md",
  "document-checklist-signals.md",
];

const ROW = /^\|\s*([A-Z]{2,4}-\d{2})\s*\|/;

function itemIds(file) {
  const ids = [];
  fs.readFileSync(path.join(PLUGIN, "rules", file), "utf8").split("\n").forEach((line) => {
    const m = ROW.exec(line);
    if (m) ids.push(m[1]);
  });
  return ids;
}

function finding(over) {
  return Object.assign({ id: "F-1", rule_id: "DD-01", severity: "HIGH", confidence: "High", file: "src/parse.js", line: 12 }, over || {});
}

CHECKLISTS.forEach((file) => {
  const ids = itemIds(file);

  test("[Traceability row | " + TRACE + " | FR-306 | FR-307 | FR-371] " + file + ": catalogEntry(null, id) returns null for every item identifier", () => {
    assert.ok(ids.length > 0, file + " holds no item row");
    ids.forEach((id) => {
      assert.strictEqual(severity.catalogEntry(null, id), null, id);
    });
  });

  test("[Traceability row | " + TRACE + " | FR-306 | FR-307 | FR-371] " + file + ": resolveSeverity(finding, null) keeps the reviewer's severity, reads source no-catalog, and is never unmapped, for every item identifier", () => {
    ["CRITICAL", "HIGH", "MEDIUM", "LOW"].forEach((sev) => {
      ids.forEach((id) => {
        const r = severity.resolveSeverity(finding({ rule_id: id, severity: sev }), null);
        assert.strictEqual(r.severity, sev, id + " at " + sev);
        assert.strictEqual(r.source, "no-catalog", id);
        assert.strictEqual(r.unmapped, false, id);
      });
    });
  });
});

test("[Traceability row | " + TRACE + " | FR-307] a finding outside any checklist (no rule id, no CWE id) keeps the reviewer's severity under no catalog and is not unmapped", () => {
  const f = finding({ severity: "HIGH", confidence: "High" });
  delete f.rule_id;
  const r = severity.resolveSeverity(f, null);
  assert.strictEqual(r.severity, "HIGH");
  assert.strictEqual(r.source, "no-catalog");
  assert.strictEqual(r.unmapped, false);
});

test("[Traceability row | " + TRACE + " | FR-307] a finding with a rule id of no checklist keeps the reviewer's severity under no catalog and is not unmapped", () => {
  const r = severity.resolveSeverity(finding({ rule_id: "zz-unknown-class", severity: "MEDIUM" }), null);
  assert.strictEqual(r.severity, "MEDIUM");
  assert.strictEqual(r.source, "no-catalog");
  assert.strictEqual(r.unmapped, false);
});
