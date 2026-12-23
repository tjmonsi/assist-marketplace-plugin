// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the decision records the undecided-profile report treats as unreadable
// (plugins/assist-plugin/hooks/impl/health-check.js, governanceReport), task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6, testing gate pass 2.
//
// Sources: specs/spec-hooks-health-check.md (Change Log 2026-12-23 (approval records), MODIFIED Requirement: Governance profile
// report, Scenarios Unreadable decision file records no disablement and Unreadable decisions folder records no disablement),
// docs/requirements/FR-NFR-harness-governance.md (FR-244, NFR-028), docs/requirements/FR-NFR-assist-plugin.md (NFR-047). The
// spec carries no SPEC-NNN id, so it is cited by file name.
//
// Traceability format: [Scenario | spec section | FR/NFR ids]. "Extends" names the approved scenario the case belongs to.
//
// Contract used: governanceReport({root}) with no stubs reads the real file system and returns the report lines. The committed
// <root>/.claude/settings.json turns a profile off through the env flag ASSIST_PLUGIN_COMPLIANCE_OPT_OUT. A record that is a
// symlink, a FIFO, over 1 MiB, or reached through a symlinked decisions folder records no disablement, so the profile is
// listed as having no decision record, and the report still returns. Each case runs the report in a child process with a
// timeout, so a hang on a FIFO fails the test.
//
// Every root is a temp directory under os.tmpdir() cleaned up after the run. Cases that need a symlink or a FIFO skip when the
// platform or file system refuses to create one.
//
// Run: node --test tests/hooks/health-check-unreadable-records.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const HEALTH = path.join(fx.PLUGIN, "hooks", "impl", "health-check.js");
const FLAG = require(path.join(fx.PLUGIN, "hooks", "lib", "data-class.js")).FLAG_NAME;
const REQ = "spec-hooks-health-check.md Change Log 2026-12-23, MODIFIED Requirement: Governance profile report";
const HEADING = "# HIPAA profile opt-out\n";
const RECORD = "decisions/20261223-10-hipaa-profile-opt-out.md";
const MIB = 1024 * 1024;

after(() => {
  fx.cleanup();
});

function writeFile(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

function makeRoot() {
  const root = fx.tempRoot("health-unread-");
  const env = {};
  env[FLAG] = "hipaa";
  writeFile(root, ".claude/settings.json", JSON.stringify({ env: env }));
  return root;
}

// Runs governanceReport({root}) with no stubs in a child process; returns the lines.
function report(root) {
  const r = childProcess.spawnSync(
    process.execPath,
    ["-e", "process.stdout.write(JSON.stringify(require(process.argv[1]).governanceReport({ root: process.argv[2] })))", HEALTH, root],
    { cwd: fx.tempDir("health-unread-cwd-"), env: fx.cleanEnv(), encoding: "utf8", timeout: 30000 }
  );
  assert.strictEqual(r.error, undefined, "the report did not finish in time or failed to start: " + (r.error && r.error.message));
  assert.strictEqual(r.status, 0, "the report process failed\n" + r.stderr);
  const lines = JSON.parse(r.stdout);
  assert.ok(Array.isArray(lines) && lines.length > 0, "the report returns lines");
  return lines;
}

function listed(lines) {
  return lines.some((l) => /hipaa/i.test(l) && /no decision record/i.test(l));
}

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

test("[control | " + REQ + " | FR-244] a regular record with the heading clears the profile, so the cases below test the guard and not the fixture", () => {
  const root = makeRoot();
  writeFile(root, RECORD, HEADING);
  assert.ok(!listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] a symlinked record that points at a regular file with the heading clears nothing: HIPAA still listed", (t) => {
  const root = makeRoot();
  const real = writeFile(root, "elsewhere/opt-out.md", HEADING);
  fs.mkdirSync(path.join(root, "decisions"));
  if (!trySymlink(real, path.join(root, RECORD))) return t.skip("symlinks unavailable");
  assert.ok(listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] a FIFO named like a record returns a report without hanging, and HIPAA is listed", (t) => {
  if (process.platform === "win32") return t.skip("no FIFO on win32");
  const root = makeRoot();
  fs.mkdirSync(path.join(root, "decisions"));
  if (!tryFifo(path.join(root, RECORD))) return t.skip("mkfifo unavailable");
  assert.ok(listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] a FIFO at DECISIONS.md returns a report without hanging, and HIPAA is listed", (t) => {
  if (process.platform === "win32") return t.skip("no FIFO on win32");
  const root = makeRoot();
  if (!tryFifo(path.join(root, "DECISIONS.md"))) return t.skip("mkfifo unavailable");
  assert.ok(listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] a FIFO at DECISIONS.md does not hide a readable decisions/ record: HIPAA not listed", (t) => {
  if (process.platform === "win32") return t.skip("no FIFO on win32");
  const root = makeRoot();
  writeFile(root, RECORD, HEADING);
  if (!tryFifo(path.join(root, "DECISIONS.md"))) return t.skip("mkfifo unavailable");
  assert.ok(!listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] a record file over 1 MiB clears nothing even with the heading on its first line", () => {
  const root = makeRoot();
  writeFile(root, RECORD, HEADING + "x".repeat(MIB + 1));
  assert.ok(fs.statSync(path.join(root, RECORD)).size > MIB);
  assert.ok(listed(report(root)));
});

test("[Extends: Unreadable decision file records no disablement (boundary) | " + REQ + " | FR-244] a record file under 1 MiB with the heading still clears the profile", () => {
  const root = makeRoot();
  writeFile(root, RECORD, HEADING + "x".repeat(MIB / 2));
  assert.ok(!listed(report(root)));
});

test("[Extends: Unreadable decisions folder records no disablement | " + REQ + " | FR-244 | NFR-028] a symlinked decisions folder clears nothing: HIPAA still listed", (t) => {
  const root = makeRoot();
  writeFile(root, "elsewhere/decisions/20261223-10-hipaa-profile-opt-out.md", HEADING);
  if (!trySymlink(path.join(root, "elsewhere", "decisions"), path.join(root, "decisions"))) return t.skip("symlinks unavailable");
  assert.ok(listed(report(root)));
});
