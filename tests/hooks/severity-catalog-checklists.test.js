// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box release-check test: every item identifier of every shipped checklist has an entry in the severity catalog
// (lane-reviewers, FR-371), Code Review Gate fix pass 1, finding TI-F3. tests/hooks/severity-catalog.test.js checks the 23 items of
// rules/reviewer-checklists.md only; this file reads all six shipped checklist tables.
//
// Sources: specs/spec-reviewer-machinery.md Requirement 36 (lines 966-991: each CR- item, each document-checklist item, and each
// content-signal item SHALL have an entry in rules/severity-catalog.yaml before a review uses it) and Scenario "Shipped checklists
// all mapped [FR-371]" (lines 987-991: GIVEN a shipped checklist with one identifier absent from the catalog, WHEN the release-check
// test runs, THEN the test SHALL fail and name the identifier); the public interface of plugins/assist-plugin/hooks/lib/severity.js
// documented in tests/hooks/severity-catalog.test.js (parseCatalog(text), catalogEntry(catalog, ruleId)). The checklist files are
// read as data: an item is a table row whose first cell is an identifier such as `CR-01`.
//
// Traceability format: [TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371 | FR-306].
//
// Run: node --test tests/hooks/severity-catalog-checklists.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const severity = require(path.join(PLUGIN, "hooks", "lib", "severity.js"));

const CHECKLISTS = [
  "reviewer-checklists.md",
  "code-review-checklist.md",
  "document-checklist-requirements.md",
  "document-checklist-spec.md",
  "document-checklist-task-plan.md",
  "document-checklist-signals.md",
];

const ROW = /^\|\s*([A-Z]{2,4}-\d{2})\s*\|/;

function itemIds(text) {
  const ids = [];
  text.split("\n").forEach((line) => {
    const m = ROW.exec(line);
    if (m) ids.push(m[1]);
  });
  return ids;
}

// The identifiers of `ids` that the parsed catalog does not map.
function missingFrom(parsed, ids) {
  return ids.filter((id) => !severity.catalogEntry(parsed, id));
}

const CATALOG_TEXT = fs.readFileSync(path.join(PLUGIN, "rules", "severity-catalog.yaml"), "utf8");
const CATALOG = severity.parseCatalog(CATALOG_TEXT);

test("[TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371] the shipped catalog parses", () => {
  assert.ok(CATALOG, "rules/severity-catalog.yaml does not follow its own strict format");
});

CHECKLISTS.forEach((file) => {
  test("[TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371] " + file + " holds at least one item, and every item has a catalog entry with a valid severity and a basis", () => {
    const ids = itemIds(fs.readFileSync(path.join(PLUGIN, "rules", file), "utf8"));
    assert.ok(ids.length > 0, file + " holds no item row");
    assert.strictEqual(new Set(ids).size, ids.length, file + " repeats an item identifier");
    const missing = missingFrom(CATALOG, ids);
    assert.deepStrictEqual(missing, [], file + ": no catalog entry for " + missing.join(", "));
    ids.forEach((id) => {
      const entry = severity.catalogEntry(CATALOG, id);
      assert.ok(["LOW", "MEDIUM", "HIGH", "CRITICAL"].indexOf(entry.severity) !== -1, id + " severity " + entry.severity);
      assert.ok(typeof entry.basis === "string" && entry.basis.length > 0, id + " basis");
    });
  });
});

test("[TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371] no identifier is shared by two checklists", () => {
  const seen = {};
  const dup = [];
  CHECKLISTS.forEach((file) => {
    itemIds(fs.readFileSync(path.join(PLUGIN, "rules", file), "utf8")).forEach((id) => {
      if (seen[id] && seen[id] !== file) dup.push(id + " in " + seen[id] + " and " + file);
      seen[id] = file;
    });
  });
  assert.deepStrictEqual(dup, []);
});

// The scenario itself: a checklist identifier absent from the catalog makes the check fail and name the identifier.
test("[TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371] control: a catalog that lacks one checklist identifier is reported by name", () => {
  const ids = itemIds(fs.readFileSync(path.join(PLUGIN, "rules", "code-review-checklist.md"), "utf8"));
  const dropped = ids[ids.length - 1];
  // Remove the entry block of the dropped id: the line `<id>:` and its indented lines.
  const out = [];
  let skipping = false;
  CATALOG_TEXT.split("\n").forEach((line) => {
    if (line === dropped + ":") {
      skipping = true;
      return;
    }
    if (skipping && /^\s+\S/.test(line)) return;
    skipping = false;
    out.push(line);
  });
  const reduced = severity.parseCatalog(out.join("\n"));
  assert.ok(reduced, "the reduced catalog must still parse");
  assert.deepStrictEqual(missingFrom(reduced, ids), [dropped]);
});

test("[TI-F3 | spec-reviewer-machinery.md:987-991 | FR-371] control: an identifier of no checklist is reported when it is checked against the catalog", () => {
  assert.deepStrictEqual(missingFrom(CATALOG, ["ZZ-99"]), ["ZZ-99"]);
});
