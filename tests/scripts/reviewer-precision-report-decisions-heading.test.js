// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box test for the checklist-change report heading of plugins/assist-plugin/scripts/reviewer-precision-report.js, task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6 (release 1.18.1).
//
// Sources: specs/spec-reviewer-machinery.md (Change Log 2026-12-23 (approval records), Files that change with this entry:
// reviewer-precision-report.js:187, "Report run: the heading line names a `decisions/` file and no `DECISIONS.md` entry";
// MODIFIED Requirement 24), docs/requirements/FR-NFR-harness-governance.md (FR-315, NFR-036), docs/requirements/
// FR-NFR-assist-plugin.md (NFR-047). The spec carries no SPEC-NNN id, so it is cited by file name.
//
// Traceability format: [AC-N | spec-reviewer-machinery | FR-nnn]. AC-N is the Scenario position of Requirement 24 (Approved
// edit is AC-1, Edit without approval is AC-2); the report heading serves both.
//
// Contract used: node scripts/reviewer-precision-report.js [--root DIR] prints a read-only report; exit 0. The checklist-change
// part of the report has a heading line that says where the user's approval is recorded. It names a decision record in a
// `decisions/` file and no longer a `DECISIONS.md` entry. The report prints no store line or finding text.
//
// Every project root is a temp directory with synthetic fixture files only.
//
// Run: node --test tests/scripts/reviewer-precision-report-decisions-heading.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const SCRIPT = path.join(REPO, "plugins", "assist-plugin", "scripts", "reviewer-precision-report.js");

const SPEC = "spec-reviewer-machinery";
const scratch = [];

after(() => {
  while (scratch.length > 0) fs.rmSync(scratch.pop(), { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  scratch.push(dir);
  return dir;
}

// 3 findings labeled true and 7 labeled false for TI-03: precision 0.3 over 10 labeled, a retirement candidate by default.
function retirementRoot() {
  const root = tempDir("rev-heading-");
  fs.mkdirSync(path.join(root, ".git"));
  const file = path.join(root, ".agent", "governance", "review-findings.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const rows = [];
  for (let i = 0; i < 10; i += 1) {
    rows.push(
      JSON.stringify({
        id: "f-" + i,
        rule_id: "TI-03",
        severity: "HIGH",
        confidence: "High",
        file: "src/file" + i + ".js",
        line: 3,
        timestamp: "2026-11-25T09:30:00.000Z",
        review_id: "rev-1",
        source: "reviewer",
        writer: "orchestrator",
        label: i < 3,
        labelled_by: "user",
        labelled_at: "2026-11-25T10:00:00Z",
      })
    );
  }
  fs.writeFileSync(file, rows.join("\n") + "\n");
  return root;
}

function report() {
  const result = childProcess.spawnSync(process.execPath, [SCRIPT, "--root", retirementRoot()], {
    cwd: tempDir("rev-heading-cwd-"),
    encoding: "utf8",
    timeout: 60000,
  });
  assert.strictEqual(result.error, undefined, "spawn error: " + (result.error && result.error.message));
  assert.strictEqual(result.status, 0, (result.stdout || "") + (result.stderr || ""));
  return (result.stdout || "") + (result.stderr || "");
}

test("[AC-2 | " + SPEC + " | FR-315 | NFR-036] the checklist-change report heading names a decisions/ file", () => {
  const out = report();
  const heading = out.split("\n").filter((l) => /checklist.change/i.test(l) && /decision/i.test(l));
  assert.ok(heading.length > 0, "no checklist-change line names a decision record; output: " + out);
  assert.ok(heading.some((l) => /decisions\//.test(l)), "the heading names a decisions/ file: " + heading.join(" | "));
});

test("[AC-2 | " + SPEC + " | FR-315 | NFR-036 | NFR-047] no line of the checklist-change report sends the user to a DECISIONS.md entry", () => {
  const out = report();
  const lines = out.split("\n").filter((l) => /DECISIONS\.md/.test(l));
  assert.deepStrictEqual(lines, [], "no report line names DECISIONS.md: " + lines.join(" | "));
});
