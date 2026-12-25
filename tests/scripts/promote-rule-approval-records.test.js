// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the approval-record readers of the promotion gate
// (plugins/assist-plugin/scripts/promote-rule.js), task plan docs/task-plans/task-plan-approval-records-20261223-095410.md,
// Step 6 (release 1.18.1). This file stands in for the promote-rule.test.js cases that the traceability row of
// specs/spec-hooks-code-scan.md names, until the spec fold. Updated by task plan
// docs/task-plans/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b row 12 (release 1.18.2): the judge() and promotion
// cases for a record with and without the `Policy sha256:` and `Catalog sha256:` lines.
//
// Sources: specs/spec-hooks-code-scan.md (Change Log 2026-12-23 (approval records), MODIFIED Requirement: Promotion gate, all
// twelve new Scenarios), specs/spec-decisions-layout.md (Change Log 2026-12-23: Requirement: A severity-policy approval is a
// decision record; Requirement: Readers of decision records read both layouts; Change Log 2026-12-23 (policy readiness): the
// Scenarios Record with the lines promotes as before and Old record without the lines still promotes), docs/requirements/
// FR-NFR-harness-governance.md (FR-237, FR-238), docs/requirements/FR-NFR-assist-plugin.md (NFR-047, FR-327). The specs carry no
// SPEC-NNN id, so each is cited by file name.
//
// Traceability format: [Scenario | spec file Requirement | FR/NFR ids].
//
// Contract used (documented behavior; the script body is never read):
//   node scripts/promote-rule.js <rule-id> [--root DIR]; exit 0 promoted, 1 refused (reason printed), 2 cannot run. A refusal
//   and a cannot-run write nothing. The sources of an approval are the frozen DECISIONS.md and each file directly in decisions/
//   whose name matches YYYYMMDD-NN-slug.md (index.md and a misnamed file are not read). Each text is parsed on its own.
//   Exports: judge(ruleId, inputs) with inputs.decisionsText a string or an array of strings, readDecisionTexts(root), and
//   latestApproval(texts, version): the latest approval entry that names the policy file at version, or null; the latest date
//   wins, then the later text, then the later position (the header comment of the function).
//   The return shapes of judge and latestApproval are not documented, so the unit cases look at the serialized result.
//
// Every project root is a temp directory with fixture files only. The policy version comes from the "Policy version" line of
// rules/severity-policy.md.
//
// Run: node --test tests/scripts/promote-rule-approval-records.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const SCRIPT = path.join(fx.PLUGIN, "scripts", "promote-rule.js");
const promote = require(SCRIPT);
const SPEC = "spec-hooks-code-scan.md";
const GATE = SPEC + " MODIFIED Requirement: Promotion gate";
const LAYOUT = "spec-decisions-layout.md";
const READINESS = LAYOUT + " Change Log 2026-12-23 (policy readiness)";
const RULE = "sql-from-input";
const DAY = 24 * 60 * 60 * 1000;
const POLICY_PATH = "plugins/assist-plugin/rules/severity-policy.md";

after(() => {
  fx.cleanup();
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const POLICY_TEXT = fs.readFileSync(path.join(fx.PLUGIN, "rules", "severity-policy.md"), "utf8");
const VERSION = (/^\*\*Policy version:\*\*\s*(\S+)/m.exec(POLICY_TEXT) || [])[1];
const STALE = "draft-1";

test("the policy file names a version that differs from the stale version used below", () => {
  assert.ok(VERSION, "rules/severity-policy.md has no Policy version line");
  assert.notStrictEqual(VERSION, STALE);
});

function writeFile(root, relative, text) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

// The DECISIONS.md form of an approval entry.
function legacyApproval(date, version) {
  return "## " + date + ": Severity policy approved\n\nThe user approves " + POLICY_PATH + " at policy version " + version + ".\n";
}

// The decisions/ record form of the spec: heading, version line, policy path, Approved by line.
function record(date, version) {
  return "## " + date + ": Severity policy approved\n\nPolicy version: " + version + "\nPolicy: " + POLICY_PATH + "\nApproved by: user\n";
}

// The record form with the two hash lines after the version line, in the order policy then catalog (spec-decisions-layout.md,
// Change Log 2026-12-23 (policy readiness)); each hash is 64 lowercase hexadecimal characters.
function hashed(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function recordWithHashes(date, version) {
  return (
    "## " + date + ": Severity policy approved\n\nPolicy version: " + version + "\nPolicy sha256: " + hashed("policy bytes") + "\nCatalog sha256: " + hashed("catalog bytes") +
    "\nPolicy: " + POLICY_PATH + "\nApproved by: user\n"
  );
}

// The DECISIONS.md entry that carries the same lines under the same rule.
function legacyApprovalWithHashes(date, version) {
  return (
    "## " + date + ": Severity policy approved\n\nPolicy: " + POLICY_PATH + "\nPolicy version: " + version + "\nPolicy sha256: " + hashed("policy bytes") +
    "\nCatalog sha256: " + hashed("catalog bytes") + "\nApproved by: user\n"
  );
}

function decisionsMd() {
  return "# Decisions\n\n" + Array.prototype.slice.call(arguments).join("\n");
}

function isoDaysAgo(days) {
  return new Date(Date.now() - days * DAY).toISOString();
}

// A complete baseline at 100% precision: 20 true-labelled findings over 20 reviews across 30 days.
function baselineRecords() {
  const out = [];
  for (let i = 0; i < 20; i += 1) {
    out.push({
      id: "f-" + i,
      rule_id: RULE,
      severity: "HIGH",
      confidence: "High",
      file: "src/db.js",
      line: i + 1,
      timestamp: isoDaysAgo(30 - (29 * i) / 19),
      review_id: "rev-" + i,
      label: true,
    });
  }
  return out;
}

// A root with a complete baseline and no approval source; the cases add DECISIONS.md and decisions/ files.
function baseRoot() {
  const root = fx.tempRoot("promote-ar-");
  writeFile(root, ".agent/governance/review-findings.jsonl", baselineRecords().map((r) => JSON.stringify(r)).join("\n") + "\n");
  return root;
}

function storePath(root) {
  return path.join(root, ".agent", "governance", "rule-modes.json");
}

function storeText(root) {
  return fs.existsSync(storePath(root)) ? fs.readFileSync(storePath(root), "utf8") : null;
}

function run(root) {
  const result = childProcess.spawnSync(process.execPath, [SCRIPT, RULE, "--root", root], {
    cwd: fx.tempDir("promote-ar-cwd-"),
    env: fx.cleanEnv(),
    encoding: "utf8",
    timeout: 60000,
  });
  assert.strictEqual(result.error, undefined, "spawn error: " + (result.error && result.error.message));
  result.out = (result.stdout || "") + (result.stderr || "");
  return result;
}

function assertPromoted(res, root) {
  assert.strictEqual(res.status, 0, "exit 0 (blocking); output: " + res.out);
  assert.strictEqual(JSON.parse(storeText(root))[RULE], "blocking");
}

function assertMissingPolicy(res, root) {
  assert.strictEqual(res.status, 1, "exit 1 (refused); output: " + res.out);
  assert.ok(/missing-policy/.test(res.out), "the refusal names missing-policy; output: " + res.out);
  assert.strictEqual(storeText(root), null, "a refusal writes no store");
}

function assertNamesBothPlaces(res) {
  assert.ok(/decisions\//.test(res.out), "the refusal names decisions/; output: " + res.out);
  assert.ok(/DECISIONS\.md/.test(res.out), "the refusal names DECISIONS.md; output: " + res.out);
}

function assertCannotRun(res, root) {
  assert.strictEqual(res.status, 2, "exit 2 (cannot run); output: " + res.out);
  assert.strictEqual(storeText(root), null, "cannot-run leaves the store unchanged (absent)");
}

function sha(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

const canChmod = process.platform !== "win32" && !(typeof process.getuid === "function" && process.getuid() === 0);

// ---------------------------------------------------------------------------
// Scenarios of the MODIFIED Requirement: Promotion gate
// ---------------------------------------------------------------------------

test("[Scenario: Policy approved | " + GATE + " | FR-237 | NFR-047] a DECISIONS.md approval of the current version promotes the rule, exit 0", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  assertPromoted(run(root), root);
});

test("[Scenario: Policy approved in a decisions file | " + GATE + " | FR-237 | FR-327] DECISIONS.md approves only an older version and a decisions/ record approves the current one: exit 0", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-10-31", STALE)));
  writeFile(root, "decisions/20261223-09-severity-policy-approved.md", record("2026-12-23", VERSION));
  assertPromoted(run(root), root);
});

test("[Scenario: New approval written as a decision file | " + LAYOUT + " Requirement: A severity-policy approval is a decision record | FR-237 | FR-327] a record in the exact documented form (name, heading, version line, policy path, Approved by) promotes", () => {
  const root = baseRoot();
  const text = record("2026-12-23", VERSION);
  assert.ok(/^## 2026-12-23: Severity policy approved$/m.test(text));
  assert.ok(text.indexOf("Policy version: " + VERSION) !== -1 && text.indexOf("Approved by: user") !== -1);
  writeFile(root, "decisions/20261223-03-severity-policy-approved.md", text);
  assertPromoted(run(root), root);
});

test("[Scenario: Decisions folder without DECISIONS.md | " + GATE + " | FR-237] a decisions/ record and no DECISIONS.md: decisions/ is read alone, exit 0", () => {
  const root = baseRoot();
  writeFile(root, "decisions/20261223-09-severity-policy-approved.md", record("2026-12-23", VERSION));
  assert.ok(!fs.existsSync(path.join(root, "DECISIONS.md")));
  assertPromoted(run(root), root);
});

test("[Scenario: No decisions folder | " + GATE + " | FR-237] DECISIONS.md alone approves: exit 0", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-11-02", VERSION)));
  assert.ok(!fs.existsSync(path.join(root, "decisions")));
  assertPromoted(run(root), root);
});

test("[Scenario: Legacy project appends the approval | " + LAYOUT + " | FR-237 | NFR-047] no decisions/ folder and no index.md, a DECISIONS.md entry with the heading and body lines is read: exit 0", () => {
  const root = baseRoot();
  const entry = "## 2026-12-23: Severity policy approved\n\nPolicy: " + POLICY_PATH + "\nPolicy version: " + VERSION + "\nApproved by: user\n";
  writeFile(root, "DECISIONS.md", decisionsMd(entry));
  assert.ok(!fs.existsSync(path.join(root, "decisions", "index.md")));
  assertPromoted(run(root), root);
});

test("[Scenario: Unreadable approval record | " + GATE + " | FR-237 | NFR-028] an entry named like a record that is a directory cannot be read: exit 2, no store", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  fs.mkdirSync(path.join(root, "decisions", "20261223-09-severity-policy-approved.md"), { recursive: true });
  assertCannotRun(run(root), root);
});

test("[Scenario: Unreadable approval record (chmod 000) | " + GATE + " | FR-237] a record file with no read permission: exit 2, no store", { skip: !canChmod && "chmod cases skip as root and on win32" }, () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  const file = writeFile(root, "decisions/20261223-09-severity-policy-approved.md", record("2026-12-23", VERSION));
  fs.chmodSync(file, 0);
  try {
    assertCannotRun(run(root), root);
  } finally {
    fs.chmodSync(file, 0o644);
  }
});

test("[Scenario: Decisions path that cannot be listed | " + GATE + " | FR-237] decisions is a regular file: exit 2, no store", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  writeFile(root, "decisions", "not a directory\n");
  assertCannotRun(run(root), root);
});

test("[Scenario: Decisions path that cannot be listed (chmod 000) | " + GATE + " | FR-237] a decisions directory with no permission: exit 2, no store", { skip: !canChmod && "chmod cases skip as root and on win32" }, () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  const dir = path.join(root, "decisions");
  fs.mkdirSync(dir);
  fs.chmodSync(dir, 0);
  try {
    assertCannotRun(run(root), root);
  } finally {
    fs.chmodSync(dir, 0o755);
  }
});

test("[Scenario: Approval body ends at its own file | " + GATE + " | FR-237] an older approval, then a later note file that names the policy and the current version but holds no heading: refused missing-policy", () => {
  const root = baseRoot();
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", record("2026-12-23", STALE));
  writeFile(root, "decisions/20261223-02-policy-note.md", "A note.\nIt names severity-policy.md and " + VERSION + " in plain text.\n");
  assertMissingPolicy(run(root), root);
});

test("[Scenario: Misnamed decisions file | " + GATE + " | FR-237 | FR-327] the only approval sits in decisions/severity-policy-approved.md: ignored, refused missing-policy naming both places", () => {
  const root = baseRoot();
  writeFile(root, "decisions/severity-policy-approved.md", record("2026-12-23", VERSION));
  const res = run(root);
  assertMissingPolicy(res, root);
  assertNamesBothPlaces(res);
  assert.ok(/decisions\/[^\n]*record|record[^\n]*decisions\//i.test(res.out), "the refusal points to a decisions/ record; output: " + res.out);
});

test("[Scenario: Misnamed decisions file (index.md) | " + LAYOUT + " Requirement: Readers of decision records read both layouts | FR-237] an approval heading in decisions/index.md is never read: refused missing-policy", () => {
  const root = baseRoot();
  writeFile(root, "decisions/index.md", "# Index\n\n" + record("2026-12-23", VERSION));
  assertMissingPolicy(run(root), root);
});

test("[Scenario: Approval for an older version only | " + GATE + " | FR-237] every approval in decisions/ and DECISIONS.md names an older version: refused, the message names both places and a decisions/ record", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-10-31", STALE)));
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", record("2026-12-23", STALE));
  const res = run(root);
  assertMissingPolicy(res, root);
  assertNamesBothPlaces(res);
  assert.ok(/decisions\/[^\n]*record|record[^\n]*decisions\//i.test(res.out), "the refusal points to a decisions/ record; output: " + res.out);
});

test("[Scenario: Migrated duplicate | " + GATE + " | FR-237 | NFR-047] the same approval in DECISIONS.md and in decisions/ gives the outcome of one approval: exit 0", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-12-23", VERSION)));
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", legacyApproval("2026-12-23", VERSION));
  assertPromoted(run(root), root);
});

test("[Scenario: Migrated duplicate (older version) | " + LAYOUT + " | FR-237] a duplicate of an older-version approval still refuses, like the single entry", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-10-31", STALE)));
  writeFile(root, "decisions/20261031-01-severity-policy-approved.md", legacyApproval("2026-10-31", STALE));
  assertMissingPolicy(run(root), root);
});

test("[Scenario: Heading inside a fenced block | " + GATE + " | FR-237] the only approval heading sits inside a fenced block of a decisions/ file: refused missing-policy", () => {
  const root = baseRoot();
  const fenced = "Example of the form:\n\n```\n" + legacyApproval("2026-12-23", VERSION) + "```\n";
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", fenced);
  assertMissingPolicy(run(root), root);
});

test("[Scenario: Heading inside a fenced block (fence state resets per text) | " + GATE + " | FR-237] DECISIONS.md ends inside an open fence and a later decisions/ file holds only a fenced heading: refused", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd("An unterminated example:\n\n```\n## 2026-10-31: not an approval\n"));
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", "```\n" + legacyApproval("2026-12-23", VERSION) + "```\n");
  assertMissingPolicy(run(root), root);
});

test("[Scenario: Policy missing | " + GATE + " | FR-237] neither decisions/ nor DECISIONS.md exists: refused missing-policy, the message names both places", () => {
  const root = baseRoot();
  const res = run(root);
  assertMissingPolicy(res, root);
  assertNamesBothPlaces(res);
});

test("[Scenario: older approvals in one source and the current approval in the other | " + GATE + " | FR-237] older approvals in DECISIONS.md beside the current-version approval in decisions/ promote, beside an unrelated decisions/ file", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-10-31", STALE), legacyApproval("2026-11-25", STALE)));
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", record("2026-12-23", VERSION));
  writeFile(root, "decisions/20261223-02-unrelated.md", "## 2026-12-23: Something else\n\nNo policy here.\n");
  assertPromoted(run(root), root);
});

// ---------------------------------------------------------------------------
// latestApproval: the tie-break order (date, then later text, then later position)
// ---------------------------------------------------------------------------

// An approval entry that names the policy file and the version, with a marker word in its body to tell entries apart.
function marked(date, version, marker) {
  return "## " + date + ": Severity policy approved\n\n" + marker + " names " + POLICY_PATH + " at " + version + ".\n";
}

function describe(result) {
  return "returned: " + JSON.stringify(result);
}

test("[Scenario: latest approval, equal dates across texts | " + GATE + " | FR-237] two texts hold approvals of the same date: the later text wins", () => {
  const first = decisionsMd(marked("2026-12-23", VERSION, "MARK-FIRST-TEXT"));
  const second = marked("2026-12-23", VERSION, "MARK-SECOND-TEXT");
  const out = JSON.stringify(promote.latestApproval([first, second], VERSION));
  assert.ok(out.indexOf("MARK-SECOND-TEXT") !== -1 && out.indexOf("MARK-FIRST-TEXT") === -1, "the later text wins; " + describe(promote.latestApproval([first, second], VERSION)));
});

test("[Scenario: latest approval, equal dates in one text | " + GATE + " | FR-237] one text holds two approvals of the same date: the later position wins", () => {
  const text = decisionsMd(marked("2026-12-23", VERSION, "MARK-EARLY"), marked("2026-12-23", VERSION, "MARK-LATE"));
  const out = JSON.stringify(promote.latestApproval(text, VERSION));
  assert.ok(out.indexOf("MARK-LATE") !== -1 && out.indexOf("MARK-EARLY") === -1, "the later position wins; " + describe(promote.latestApproval(text, VERSION)));
});

test("[Scenario: latest approval, a later date beats a later text | " + GATE + " | FR-237] the later date wins over the later text", () => {
  const first = decisionsMd(marked("2026-12-23", VERSION, "MARK-NEWER-DATE"));
  const second = marked("2026-11-01", VERSION, "MARK-OLDER-DATE");
  const out = JSON.stringify(promote.latestApproval([first, second], VERSION));
  assert.ok(out.indexOf("MARK-NEWER-DATE") !== -1 && out.indexOf("MARK-OLDER-DATE") === -1, "the later date wins; " + describe(promote.latestApproval([first, second], VERSION)));
});

test("[Scenario: latest approval, none names the version | " + GATE + " | FR-237] a list whose approvals name only an older version gives null", () => {
  assert.strictEqual(promote.latestApproval([decisionsMd(marked("2026-12-23", STALE, "MARK-OLD"))], VERSION), null);
});

// ---------------------------------------------------------------------------
// Frozen DECISIONS.md (NFR-047) and the kept refusal order
// ---------------------------------------------------------------------------

test("[Scenario: Frozen log unchanged by the readers | " + LAYOUT + " | NFR-047] DECISIONS.md is byte for byte the same after a promotion, a refusal, and a cannot-run", () => {
  const root = baseRoot();
  const file = writeFile(root, "DECISIONS.md", decisionsMd(legacyApproval("2026-10-31", STALE)));
  const before = sha(file);
  assertMissingPolicy(run(root), root); // refusal
  writeFile(root, "decisions/20261223-01-severity-policy-approved.md", record("2026-12-23", VERSION));
  assertPromoted(run(root), root); // promotion
  fs.rmSync(path.join(root, "decisions"), { recursive: true, force: true });
  writeFile(root, "decisions", "a file\n");
  fs.rmSync(storePath(root), { force: true });
  assert.strictEqual(run(root).status, 2); // cannot run
  assert.strictEqual(sha(file), before, "DECISIONS.md changed");
});

test("[Scenario: kept order, policy check first | " + GATE + " | FR-237 | FR-238] with no approval and no baseline the refusal names missing-policy, not the baseline", () => {
  const root = fx.tempRoot("promote-ar-nobase-");
  const res = run(root);
  assert.strictEqual(res.status, 1, res.out);
  assert.ok(/missing-policy/.test(res.out), res.out);
});

// ---------------------------------------------------------------------------
// judge() with one text and with a list, and the reader export
// ---------------------------------------------------------------------------

function judgeWith(decisionsText) {
  return promote.judge(RULE, {
    policyText: POLICY_TEXT,
    decisionsText: decisionsText,
    findings: baselineRecords(),
    nowMs: Date.now(),
  });
}

test("[Scenario: judge() single text and list | " + GATE + " | FR-237] a single approving text and a one-item list give the same result", () => {
  const text = decisionsMd(legacyApproval("2026-12-23", VERSION));
  const single = JSON.stringify(judgeWith(text));
  const list = JSON.stringify(judgeWith([text]));
  assert.strictEqual(single, list);
  assert.ok(single.indexOf("missing-policy") === -1, "an approving text is not refused for the policy: " + single);
});

test("[Scenario: judge() single text and list | " + GATE + " | FR-237] a single text that approves only an older version is refused missing-policy, as is the same text in a list", () => {
  const text = decisionsMd(legacyApproval("2026-10-31", STALE));
  assert.ok(JSON.stringify(judgeWith(text)).indexOf("missing-policy") !== -1);
  assert.ok(JSON.stringify(judgeWith([text])).indexOf("missing-policy") !== -1);
});

test("[Scenario: judge() single text and list | " + GATE + " | FR-237] a list whose second text approves the current version is not refused for the policy", () => {
  const out = JSON.stringify(judgeWith([decisionsMd(legacyApproval("2026-10-31", STALE)), record("2026-12-23", VERSION)]));
  assert.ok(out.indexOf("missing-policy") === -1, out);
});

test("[Scenario: judge() each text parsed on its own | " + GATE + " | FR-237] a heading in one text and the current version in another text are not joined", () => {
  const headingOnly = "## 2026-12-23: Severity policy approved\n\nThe user approves.\n";
  const versionOnly = "Notes: " + POLICY_PATH + " " + VERSION + "\n";
  assert.ok(JSON.stringify(judgeWith([headingOnly, versionOnly])).indexOf("missing-policy") !== -1);
});

test("[Scenario: judge() empty list | " + GATE + " | FR-237] an empty list and an empty string are refused missing-policy", () => {
  assert.ok(JSON.stringify(judgeWith([])).indexOf("missing-policy") !== -1);
  assert.ok(JSON.stringify(judgeWith("")).indexOf("missing-policy") !== -1);
});

test("[Scenario: reader export | " + GATE + " | FR-237] promote-rule.js exports readDecisionTexts and judge as functions", () => {
  assert.strictEqual(typeof promote.readDecisionTexts, "function");
  assert.strictEqual(typeof promote.judge, "function");
});

// ---------------------------------------------------------------------------
// The optional Policy sha256 and Catalog sha256 lines (policy readiness, release 1.18.2)
// ---------------------------------------------------------------------------

test("[Scenario: Record with the lines promotes as before | " + READINESS + " | FR-237 | FR-327] judge(): a record with both hash lines passes the policy check", () => {
  const text = recordWithHashes("2026-12-23", VERSION);
  assert.ok(/^Policy sha256: [0-9a-f]{64}$/m.test(text) && /^Catalog sha256: [0-9a-f]{64}$/m.test(text), "the fixture holds both lines");
  const out = JSON.stringify(judgeWith(text));
  assert.ok(out.indexOf("missing-policy") === -1, "a record with the lines is not refused for the policy: " + out);
});

test("[Scenario: Old record without the lines still promotes | " + READINESS + " | FR-237 | FR-327] judge(): a record with neither hash line passes the policy check", () => {
  const text = record("2026-12-23", VERSION);
  assert.ok(text.indexOf("sha256") === -1, "the fixture holds neither line");
  const out = JSON.stringify(judgeWith(text));
  assert.ok(out.indexOf("missing-policy") === -1, "a record without the lines is not refused for the policy: " + out);
});

test("[Scenario: Record with the lines promotes as before | " + READINESS + " | FR-237 | FR-327] judge(): the record with the lines and the record without them give the same result", () => {
  assert.strictEqual(JSON.stringify(judgeWith(recordWithHashes("2026-12-23", VERSION))), JSON.stringify(judgeWith(record("2026-12-23", VERSION))));
});

test("[Scenario: Record with the lines promotes as before | " + READINESS + " | FR-237 | FR-327] judge(): a record with the lines that names an older version is still refused missing-policy", () => {
  const out = JSON.stringify(judgeWith(recordWithHashes("2026-12-23", STALE)));
  assert.ok(out.indexOf("missing-policy") !== -1, out);
});

test("[Scenario: Record with the lines promotes as before | " + READINESS + " | FR-237 | FR-327] a decisions/ record with both hash lines promotes the rule, exit 0", () => {
  const root = baseRoot();
  writeFile(root, "decisions/20261223-04-severity-policy-approved.md", recordWithHashes("2026-12-23", VERSION));
  assertPromoted(run(root), root);
});

test("[Scenario: Old record without the lines still promotes | " + READINESS + " | FR-237 | FR-327] a decisions/ record with no hash line promotes the rule, exit 0", () => {
  const root = baseRoot();
  writeFile(root, "decisions/20261223-04-severity-policy-approved.md", record("2026-12-23", VERSION));
  assertPromoted(run(root), root);
});

test("[Scenario: Legacy project appends the approval | " + READINESS + " | FR-237 | NFR-047] a DECISIONS.md entry with both hash lines promotes the rule, exit 0", () => {
  const root = baseRoot();
  writeFile(root, "DECISIONS.md", decisionsMd(legacyApprovalWithHashes("2026-12-23", VERSION)));
  assert.ok(!fs.existsSync(path.join(root, "decisions")));
  assertPromoted(run(root), root);
});
