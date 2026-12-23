// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the undecided-profile report of the health check
// (plugins/assist-plugin/hooks/impl/health-check.js, governanceReport), task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6 (release 1.18.1).
//
// Sources: specs/spec-hooks-health-check.md (Change Log 2026-12-23 (approval records), MODIFIED Requirement: Governance profile
// report, its nine Scenarios), specs/spec-hooks-compliance.md (Change Log 2026-12-23, MODIFIED Requirement: Profile
// disablement is logged and recorded), specs/spec-decisions-layout.md (Requirement: Readers of decision records read both
// layouts, Scenarios Decision recorded in a decisions file and Frozen log unchanged by the readers),
// docs/requirements/FR-NFR-harness-governance.md (FR-244, NFR-036), docs/requirements/FR-NFR-assist-plugin.md (NFR-047,
// FR-327). The specs carry no SPEC-NNN id, so each is cited by file name.
//
// Traceability format: [Scenario | spec file Requirement | FR/NFR ids].
//
// Contract used: governanceReport({root, readFile, readDir}) returns the report lines (an array of strings). readFile(file)
// returns text or throws; readDir(dir) returns names or throws; both default to the file system. The committed
// <root>/.claude/settings.json turns a profile off through the env flag ASSIST_PLUGIN_COMPLIANCE_OPT_OUT (a comma-separated
// list of soc2, hipaa, ferpa). A profile is "listed" when a line names it and says it has no decision record. A decision
// record is a heading line (# to ######) of DECISIONS.md or of a file directly in decisions/ named YYYYMMDD-NN-slug.md that
// names the profile and says opt-out, disable, or off.
//
// Every root is a temp directory with fixture files only.
//
// Run: node --test tests/hooks/health-check-approval-records.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const PLUGIN = fx.PLUGIN;
const health = require(path.join(PLUGIN, "hooks", "impl", "health-check.js"));
const dataClass = require(path.join(PLUGIN, "hooks", "lib", "data-class.js"));
const FLAG = dataClass.FLAG_NAME;

const SPEC = "spec-hooks-health-check.md";
const REQ = SPEC + " MODIFIED Requirement: Governance profile report";

after(() => {
  fx.cleanup();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function writeFile(root, relative, text) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof text === "string" ? text : JSON.stringify(text));
  return file;
}

// A root whose committed settings turn off the named profiles (a comma-separated string).
function makeRoot(off) {
  const root = fx.tempRoot("health-ar-");
  const env = {};
  env[FLAG] = off;
  writeFile(root, ".claude/settings.json", { env: env });
  return root;
}

function report(root, options) {
  const lines = health.governanceReport(Object.assign({ root: root }, options || {}));
  assert.ok(Array.isArray(lines), "governanceReport returns an array of lines");
  assert.ok(lines.length > 0, "the report completes with lines");
  return lines;
}

function listed(lines, label) {
  return lines.some((l) => new RegExp(label, "i").test(l) && /no decision record/i.test(l));
}

function listedLines(lines, label) {
  return lines.filter((l) => new RegExp(label, "i").test(l) && /no decision record/i.test(l));
}

function sha(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

const HIPAA_FILE = "decisions/20261223-10-hipaa-profile-opt-out.md";

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

test("[Scenario: No decision entry | " + REQ + " | FR-244 | NFR-036] HIPAA off and neither source holds a heading: listed, and the finding names a decisions/ record", () => {
  const root = makeRoot("hipaa");
  const lines = report(root);
  assert.ok(listed(lines, "hipaa"), lines.join("\n"));
  const finding = listedLines(lines, "hipaa").join("\n");
  assert.ok(/decisions\//.test(finding), "the finding names a decisions/ record: " + finding);
  assert.ok(!/add (a|an) `?DECISIONS\.md/i.test(finding), "the finding no longer tells the user to add a DECISIONS.md entry: " + finding);
});

test("[Scenario: No decision entry (both sources present, no heading) | " + REQ + " | FR-244] DECISIONS.md and a decisions/ file with unrelated headings do not count", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "DECISIONS.md", "# Decisions\n\n## 2026-10-30: Something else\n\nBody.\n");
  writeFile(root, "decisions/20261223-01-other.md", "# Choose a database\n\nBody mentions HIPAA opt-out only in the body.\n");
  assert.ok(listed(report(root), "hipaa"));
});

test("[Scenario: Decision recorded in a decisions file | " + REQ + " | FR-244 | FR-327] decisions/20261223-10-hipaa-profile-opt-out.md headed '# HIPAA profile opt-out': not listed", () => {
  const root = makeRoot("hipaa");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n\nThe project holds no PHI.\n");
  writeFile(root, "DECISIONS.md", "# Decisions\n");
  assert.ok(!listed(report(root), "hipaa"));
});

test("[Scenario: Decision recorded in DECISIONS.md | " + REQ + " | FR-244] FERPA off, no decisions/ folder, DECISIONS.md heading names FERPA and says off: not listed", () => {
  const root = makeRoot("ferpa");
  writeFile(root, "DECISIONS.md", "# Decisions\n\n## 2026-11-06: FERPA profile off\n\nBody.\n");
  assert.ok(!fs.existsSync(path.join(root, "decisions")));
  assert.ok(!listed(report(root), "ferpa"));
});

test("[Scenario: Opt-out in a misnamed decisions file | " + REQ + " | FR-244 | FR-327] the only heading is in decisions/hipaa-opt-out.md: ignored, HIPAA listed", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "decisions/hipaa-opt-out.md", "# HIPAA profile opt-out\n\nBody.\n");
  assert.ok(listed(report(root), "hipaa"));
});

test("[Scenario: Opt-out in a misnamed decisions file (index.md) | " + REQ + " | FR-244] a heading in decisions/index.md is never read: HIPAA listed", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "decisions/index.md", "# Decision index\n\n## HIPAA profile opt-out\n");
  assert.ok(listed(report(root), "hipaa"));
});

test("[Scenario: Ignored personal flag names a decisions record | " + REQ + " | FR-244 | FR-243] settings.local.json turns HIPAA off, the committed settings do not: the finding says ignored and names a decisions/ record", () => {
  const root = fx.tempRoot("health-ar-local-");
  const env = {};
  env[FLAG] = "hipaa";
  writeFile(root, ".claude/settings.local.json", { env: env });
  writeFile(root, ".claude/settings.json", { env: {} });
  const lines = report(root);
  const finding = lines.filter((l) => /settings\.local\.json/.test(l) && /ignored/i.test(l));
  assert.ok(finding.length > 0, "a finding names the ignored local flag:\n" + lines.join("\n"));
  assert.ok(finding.some((l) => /decisions\//.test(l)), "the finding names a decisions/ record: " + finding.join(" | "));
});

test("[Scenario: Decisions folder without DECISIONS.md | " + REQ + " | FR-244] decisions/ alone holds the heading and DECISIONS.md is absent: not listed", () => {
  const root = makeRoot("hipaa");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n");
  assert.ok(!fs.existsSync(path.join(root, "DECISIONS.md")));
  assert.ok(!listed(report(root), "hipaa"));
});

test("[Scenario: Unreadable decision file records no disablement | " + REQ + " | FR-244 | NFR-028] readFile throws for the one file that holds the heading: HIPAA listed, report completes", () => {
  const root = makeRoot("hipaa");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n");
  const readFile = (file) => {
    if (/20261223-10-hipaa-profile-opt-out\.md$/.test(file)) throw new Error("EACCES: stubbed unreadable");
    return fs.readFileSync(file, "utf8");
  };
  const lines = report(root, { readFile: readFile });
  assert.ok(listed(lines, "hipaa"), lines.join("\n"));
});

test("[Scenario: Unreadable decision file does not hide another readable record | " + REQ + " | FR-244] one unreadable file and one readable record for FERPA: FERPA not listed", () => {
  const root = makeRoot("hipaa,ferpa");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n");
  writeFile(root, "decisions/20261223-11-ferpa-profile-off.md", "# FERPA profile off\n");
  const readFile = (file) => {
    if (/hipaa-profile-opt-out\.md$/.test(file)) throw new Error("EACCES: stubbed unreadable");
    return fs.readFileSync(file, "utf8");
  };
  const lines = report(root, { readFile: readFile });
  assert.ok(listed(lines, "hipaa"), lines.join("\n"));
  assert.ok(!listed(lines, "ferpa"), lines.join("\n"));
});

test("[Scenario: Unreadable decisions folder records no disablement | " + REQ + " | FR-244 | NFR-028] readDir throws for decisions/ and DECISIONS.md holds no heading: HIPAA listed, report completes", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "DECISIONS.md", "# Decisions\n\n## 2026-10-30: Something else\n");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n");
  const readDir = (dir) => {
    if (/decisions$/.test(dir)) throw new Error("EACCES: stubbed unlistable");
    return fs.readdirSync(dir);
  };
  const lines = report(root, { readDir: readDir });
  assert.ok(listed(lines, "hipaa"), lines.join("\n"));
});

test("[Scenario: Unreadable decisions folder, DECISIONS.md still read | " + REQ + " | FR-244] readDir throws but DECISIONS.md holds the heading: not listed", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "DECISIONS.md", "# Decisions\n\n## 2026-11-06: HIPAA profile opt-out\n");
  const readDir = () => {
    throw new Error("EACCES: stubbed unlistable");
  };
  assert.ok(!listed(report(root, { readDir: readDir }), "hipaa"));
});

test("[Scenario: both readers fail | " + REQ + " | FR-244 | NFR-028] readFile and readDir both throw: the report still returns lines and lists the profile", () => {
  const root = makeRoot("hipaa");
  const boom = () => {
    throw new Error("EIO: stubbed");
  };
  const lines = report(root, { readFile: boom, readDir: boom });
  assert.ok(listed(lines, "hipaa"), lines.join("\n"));
});

test("[Scenario: kept (Malformed profile.json, Ignored personal flag) | " + REQ + " | FR-244 | FR-243] the report still emits both lines beside the new reader", () => {
  const root = fx.tempRoot("health-ar-smoke-");
  const env = {};
  env[FLAG] = "ferpa";
  writeFile(root, ".agent/governance/profile.json", "{ not json");
  writeFile(root, ".claude/settings.local.json", { env: env });
  writeFile(root, ".claude/settings.json", { env: {} });
  const lines = report(root);
  assert.ok(lines.some((l) => /profile\.json/.test(l) && /malformed/i.test(l)), "a line says profile.json is malformed:\n" + lines.join("\n"));
  assert.ok(lines.some((l) => /settings\.local\.json/.test(l) && /ignored/i.test(l)), "a line names the ignored local flag:\n" + lines.join("\n"));
});

test("[Scenario: Frozen log unchanged by the readers | spec-decisions-layout.md Requirement: Readers of decision records read both layouts | NFR-047] DECISIONS.md is byte for byte the same after the report", () => {
  const root = makeRoot("hipaa,ferpa");
  const file = writeFile(root, "DECISIONS.md", "# Decisions\n\n## 2026-11-06: FERPA profile off\n");
  writeFile(root, HIPAA_FILE, "# HIPAA profile opt-out\n");
  const before = sha(file);
  report(root);
  assert.strictEqual(sha(file), before);
});

test("[Scenario: the check writes no record | " + REQ + " | FR-244 | NFR-047] the report adds no file under decisions/ and none beside DECISIONS.md", () => {
  const root = makeRoot("hipaa");
  writeFile(root, "decisions/20261223-01-other.md", "# Other\n");
  const before = fs.readdirSync(path.join(root, "decisions")).sort();
  report(root);
  assert.deepStrictEqual(fs.readdirSync(path.join(root, "decisions")).sort(), before);
  assert.ok(!fs.existsSync(path.join(root, "DECISIONS.md")), "the report created DECISIONS.md");
});
