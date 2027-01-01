// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box id-set tests for the five FR-371 checklist files, task plan
// docs/task-plans/done/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b (code review finding CR-F10, release 1.18.2).
// The checklist rewordings keep every item identifier, so the identifier list of each file stays exactly as listed here.
// Release 1.19.0 adds DRQ-09 and DRQ-10 to the requirements checklist (decisions/20261230-07).
//
// Sources: decisions/20261223-19-policy-readiness-checklist-rewordings-and-status-lines.md (every id is kept), docs/requirements/
// FR-NFR-harness-governance.md (FR-371), and the identifier pattern of plugins/assist-plugin/skills/do/references/review-protocol.md,
// Prechecks. The checklist files are read as data.
//
// Traceability format: [decisions/20261223-19 | FR-371].
//
// Run: node --test tests/docs/checklist-id-sets.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const RULES = path.join(REPO, "plugins", "assist-plugin", "rules");

// The precheck pattern.
const ROW = /^\|\s*([A-Z]{2,4}-\d{2})\s*\|/;

function range(prefix, from, to) {
  const out = [];
  for (let i = from; i <= to; i += 1) out.push(prefix + "-" + String(i).padStart(2, "0"));
  return out;
}

const EXPECTED = [
  ["code-review-checklist.md", range("CR", 1, 9)],
  ["document-checklist-requirements.md", range("DRQ", 1, 10)],
  ["document-checklist-spec.md", range("DSP", 1, 8)],
  ["document-checklist-task-plan.md", range("DTP", 1, 8)],
  ["document-checklist-signals.md", [].concat(range("SGM", 1, 4), range("SGS", 1, 5), range("SGN", 1, 4), range("SGC", 1, 4), range("SGP", 1, 4))],
];

EXPECTED.forEach((e) => {
  test("[decisions/20261223-19 | FR-371] " + e[0] + " holds exactly the item identifiers " + e[1][0] + " to " + e[1][e[1].length - 1] + ", in file order", () => {
    const ids = [];
    fs.readFileSync(path.join(RULES, e[0]), "utf8").split("\n").forEach((line) => {
      const m = ROW.exec(line);
      if (m) ids.push(m[1]);
    });
    assert.deepStrictEqual(ids, e[1]);
  });
});
