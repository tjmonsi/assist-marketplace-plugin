// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the records the promotion gate treats as unreadable (plugins/assist-plugin/scripts/promote-rule.js),
// task plan docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6, testing gate pass 2. The security gate added
// behaviors that the approved scenarios imply: a record that is not a regular file, a symlink, too many records, or too many
// bytes is unreadable.
//
// Sources: specs/spec-hooks-code-scan.md (Change Log 2026-12-23 (approval records), MODIFIED Requirement: Promotion gate,
// Scenarios Unreadable approval record and Decisions path that cannot be listed), docs/requirements/FR-NFR-harness-governance.md
// (FR-237, NFR-028), docs/requirements/FR-NFR-assist-plugin.md (NFR-047). The spec carries no SPEC-NNN id, so it is cited by
// file name.
//
// Traceability format: [Scenario | spec section | FR/NFR ids]. "Extends" names the approved scenario the case belongs to.
//
// Contract used: readDecisionTexts(root) (export) throws when a matching record or the decisions path is unreadable; the CLI
// `node scripts/promote-rule.js <rule-id> --root DIR` then exits 2 and writes no .agent/governance/rule-modes.json. The limits
// are 10000 matching files (MAX_DECISION_FILES) and 16 MiB of record text in total (MAX_DECISION_TOTAL_BYTES). A root that
// would otherwise promote (a valid DECISIONS.md approval and a complete baseline) shows that the case, not another check,
// stops the script.
//
// Every root is a temp directory under os.tmpdir() cleaned up after the run. Cases that need a symlink or a FIFO skip when the
// platform or file system refuses to create one.
//
// Run: node --test tests/scripts/promote-rule-unreadable-records.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const SCRIPT = path.join(fx.PLUGIN, "scripts", "promote-rule.js");
const promote = require(SCRIPT);
const GATE = "spec-hooks-code-scan.md Change Log 2026-12-23, MODIFIED Requirement: Promotion gate";
const RULE = "sql-from-input";
const DAY = 24 * 60 * 60 * 1000;
const POLICY_PATH = "plugins/assist-plugin/rules/severity-policy.md";
const MIB = 1024 * 1024;

after(() => {
  fx.cleanup();
});

const VERSION = (/^\*\*Policy version:\*\*\s*(\S+)/m.exec(fs.readFileSync(path.join(fx.PLUGIN, "rules", "severity-policy.md"), "utf8")) || [])[1];

function approvalText() {
  return "## 2026-12-23: Severity policy approved\n\nPolicy version: " + VERSION + "\nPolicy: " + POLICY_PATH + "\nApproved by: user\n";
}

function writeFile(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

// A root that would promote: a DECISIONS.md approval of the current version and a complete baseline at 100%.
function readyRoot() {
  const root = fx.tempRoot("promote-unread-");
  writeFile(root, "DECISIONS.md", "# Decisions\n\n" + approvalText());
  const rows = [];
  for (let i = 0; i < 20; i += 1) {
    rows.push(
      JSON.stringify({
        id: "f-" + i,
        rule_id: RULE,
        severity: "HIGH",
        confidence: "High",
        file: "src/db.js",
        line: i + 1,
        timestamp: new Date(Date.now() - (30 - (29 * i) / 19) * DAY).toISOString(),
        review_id: "rev-" + i,
        label: true,
      })
    );
  }
  writeFile(root, ".agent/governance/review-findings.jsonl", rows.join("\n") + "\n");
  return root;
}

function run(root) {
  const result = childProcess.spawnSync(process.execPath, [SCRIPT, RULE, "--root", root], {
    cwd: fx.tempDir("promote-unread-cwd-"),
    env: fx.cleanEnv(),
    encoding: "utf8",
    timeout: 120000,
  });
  assert.strictEqual(result.error, undefined, "spawn error: " + (result.error && result.error.message));
  result.out = (result.stdout || "") + (result.stderr || "");
  return result;
}

function storeExists(root) {
  return fs.existsSync(path.join(root, ".agent", "governance", "rule-modes.json"));
}

function assertUnreadable(root) {
  assert.throws(() => promote.readDecisionTexts(root), "readDecisionTexts must throw");
  const res = run(root);
  assert.strictEqual(res.status, 2, "exit 2 (cannot run); output: " + res.out);
  assert.strictEqual(storeExists(root), false, "no rule-modes.json is written");
}

// Returns true when a symlink could be made; false (case skips) when the platform refuses.
function trySymlink(target, link) {
  try {
    fs.symlinkSync(target, link);
    return true;
  } catch (e) {
    return false;
  }
}

function tryFifo(file) {
  if (process.platform === "win32") return false;
  const r = childProcess.spawnSync("mkfifo", [file]);
  return !r.error && r.status === 0;
}

test("[Extends: Unreadable approval record | " + GATE + " | FR-237 | NFR-028] a symlinked record entry that points at a regular file holding a valid approval is unreadable: throws, exit 2, no store", (t) => {
  const root = readyRoot();
  const real = writeFile(root, "elsewhere/approval.txt", approvalText());
  fs.mkdirSync(path.join(root, "decisions"));
  if (!trySymlink(real, path.join(root, "decisions", "20261223-09-severity-policy-approved.md"))) return t.skip("symlinks unavailable");
  assertUnreadable(root);
});

test("[Extends: Decisions path that cannot be listed | " + GATE + " | FR-237 | NFR-028] a decisions folder that is a symlink to a real folder is unreadable: throws, exit 2, no store", (t) => {
  const root = readyRoot();
  writeFile(root, "elsewhere/decisions/20261223-09-severity-policy-approved.md", approvalText());
  if (!trySymlink(path.join(root, "elsewhere", "decisions"), path.join(root, "decisions"))) return t.skip("symlinks unavailable");
  assertUnreadable(root);
});

test("[Extends: Unreadable approval record | " + GATE + " | FR-237 | NFR-028] a FIFO named like a record is unreadable and does not hang: throws, exit 2, no store", (t) => {
  if (process.platform === "win32") return t.skip("no FIFO on win32");
  const root = readyRoot();
  fs.mkdirSync(path.join(root, "decisions"));
  if (!tryFifo(path.join(root, "decisions", "20261223-09-severity-policy-approved.md"))) return t.skip("mkfifo unavailable");
  const res = run(root); // spawnSync timeout of 120 s fails the case on a hang
  assert.strictEqual(res.status, 2, "exit 2 (cannot run); output: " + res.out);
  assert.strictEqual(storeExists(root), false);
  assert.throws(() => promote.readDecisionTexts(root));
});

test("[Extends: Unreadable approval record | " + GATE + " | FR-237 | NFR-028] more than 10000 matching files is unreadable: throws, exit 2, no store", () => {
  const root = readyRoot();
  const dir = path.join(root, "decisions");
  fs.mkdirSync(dir);
  for (let i = 0; i < 10001; i += 1) fs.writeFileSync(path.join(dir, "20261223-01-n" + i + ".md"), "x\n");
  assertUnreadable(root);
});

test("[Extends: Unreadable approval record (boundary) | " + GATE + " | FR-237] exactly 10000 small matching files stay readable: no throw, exit 0 with the DECISIONS.md approval", () => {
  const root = readyRoot();
  const dir = path.join(root, "decisions");
  fs.mkdirSync(dir);
  for (let i = 0; i < 10000; i += 1) fs.writeFileSync(path.join(dir, "20261223-01-n" + i + ".md"), "x\n");
  assert.doesNotThrow(() => promote.readDecisionTexts(root));
  const res = run(root);
  assert.strictEqual(res.status, 0, res.out);
});

test("[Extends: Unreadable approval record | " + GATE + " | FR-237 | NFR-028] two records of about 9 MiB each pass 16 MiB in total: throws, exit 2, no store", () => {
  const root = readyRoot();
  const dir = path.join(root, "decisions");
  fs.mkdirSync(dir);
  const big = Buffer.alloc(9 * MIB, 97);
  fs.writeFileSync(path.join(dir, "20261223-01-big-a.md"), big);
  fs.writeFileSync(path.join(dir, "20261223-02-big-b.md"), big);
  assertUnreadable(root);
});

test("[Extends: Unreadable approval record (boundary) | " + GATE + " | FR-237] one record of about 9 MiB alone stays under the total and is not stopped by the total limit", () => {
  const root = readyRoot();
  const dir = path.join(root, "decisions");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "20261223-01-big-a.md"), Buffer.alloc(9 * MIB, 97));
  assert.doesNotThrow(() => promote.readDecisionTexts(root));
  assert.strictEqual(run(root).status, 0);
});
