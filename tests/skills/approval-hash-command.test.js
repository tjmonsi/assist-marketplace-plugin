// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the approval-hash command that `/do` runs before and after a severity-policy approval question,
// task plan docs/task-plans/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b row 11 (release 1.18.2).
//
// Sources: specs/spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness): MODIFIED Requirement: A severity-policy
// approval is a decision record (the command reads the policy and the catalog once each and prints three lines: the SHA-256 of the
// policy bytes, the SHA-256 of the catalog bytes, both lowercase hexadecimal, and the `Policy version` value parsed from the same
// policy bytes; it exits non-zero when either read fails or the version pattern does not match) and its "Traceability added" row
// (a unit test runs the command text from decision-records.md on fixture files and checks its three output lines against Node's
// `crypto` hashes and the version line, and a non-zero exit for a missing file and for a policy with no version line). The command
// text is the fenced block of plugins/assist-plugin/skills/do/references/decision-records.md, "Severity-policy approval records".
// The spec carries no SPEC-NNN id, so it is cited by file name. The implementation body of no script is read.
//
// Traceability format: [Scenario or row | spec file section | FR/NFR ids].
//
// Run: node --test tests/skills/approval-hash-command.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const RECORDS = path.join(PLUGIN, "skills", "do", "references", "decision-records.md");

const TRACE = "spec-decisions-layout.md Change Log 2026-12-23 (policy readiness) MODIFIED Requirement: A severity-policy approval is a decision record";
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "approval-hash-"));

after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// The command text, taken from decision-records.md
// ---------------------------------------------------------------------------

function commandLine() {
  const all = fs.readFileSync(RECORDS, "utf8").split("\n");
  const start = all.findIndex((l) => l.trim() === "## Severity-policy approval records");
  assert.ok(start >= 0, "decision-records.md has no Severity-policy approval records section");
  const intro = all.findIndex((l, i) => i > start && l.indexOf("The approval-hash command is one `node -e` command") === 0);
  assert.ok(intro > start, "the section states the approval-hash command");
  const open = all.findIndex((l, i) => i > intro && /^```/.test(l));
  assert.ok(open > intro && open - intro < 4, "the command's fenced block follows its introduction");
  return all[open + 1];
}

const COMMAND = commandLine();
const PARTS = /^node -e '([^']*)' (.*)$/.exec(COMMAND);

test("[Traceability row | " + TRACE + " | FR-237 | FR-327] the command is one node -e call with a single-quoted script and two double-quoted CLAUDE_PLUGIN_ROOT paths, policy then catalog", () => {
  assert.ok(PARTS, "node -e '<script>' <paths>: " + COMMAND);
  assert.strictEqual(PARTS[2], '"${CLAUDE_PLUGIN_ROOT}/rules/severity-policy.md" "${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"');
  assert.ok(!/sha256sum|Get-FileHash/.test(COMMAND), "no sha256sum and no Get-FileHash");
});

function run(policyPath, catalogPath) {
  const res = childProcess.spawnSync(process.execPath, ["-e", PARTS[1], policyPath, catalogPath], { encoding: "utf8", timeout: 30000 });
  assert.strictEqual(res.error, undefined, "spawn error: " + (res.error && res.error.message));
  return res;
}

function sha(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function fixture(name, bytes) {
  const file = path.join(TMP, name);
  fs.writeFileSync(file, bytes);
  return file;
}

const POLICY_BYTES = Buffer.from("# Severity Policy\n\n**Status:** Fixture.\n\n**Policy version:** draft-7\n\nBody text with a café.\n", "utf8");
const CATALOG_BYTES = Buffer.concat([Buffer.from("# catalog\nDD-01:\n  severity: MEDIUM\n  basis: CWE-400\n", "utf8"), Buffer.from([0xff, 0xfe, 0x00, 0x80])]);

// ---------------------------------------------------------------------------
// Output: three lines
// ---------------------------------------------------------------------------

test("[Scenario: Hashes shown and written | " + TRACE + " | FR-237 | FR-327] on fixture files the command exits 0 and prints the SHA-256 of the policy bytes, the SHA-256 of the catalog bytes, and the version", () => {
  const res = run(fixture("policy.md", POLICY_BYTES), fixture("catalog.yaml", CATALOG_BYTES));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, sha(POLICY_BYTES) + "\n" + sha(CATALOG_BYTES) + "\n" + "draft-7" + "\n");
});

test("[Scenario: Hashes shown and written | " + TRACE + " | FR-237 | FR-327] the output is exactly three lines: two of 64 lowercase hexadecimal characters, then one version token", () => {
  const res = run(fixture("policy.md", POLICY_BYTES), fixture("catalog.yaml", CATALOG_BYTES));
  const lines = res.stdout.replace(/\n$/, "").split("\n");
  assert.strictEqual(lines.length, 3, res.stdout);
  assert.ok(/^[0-9a-f]{64}$/.test(lines[0]) && /^[0-9a-f]{64}$/.test(lines[1]), res.stdout);
  assert.ok(/^\S+$/.test(lines[2]), res.stdout);
});

test("[Scenario: Hashes shown and written | " + TRACE + " | FR-237 | FR-327] a change to one catalog byte changes line 2 only, and a change to the policy body changes line 1 only", () => {
  const base = run(fixture("p1.md", POLICY_BYTES), fixture("c1.yaml", CATALOG_BYTES)).stdout.split("\n");
  const catalog2 = Buffer.concat([CATALOG_BYTES, Buffer.from("\n")]);
  const afterCatalog = run(fixture("p1.md", POLICY_BYTES), fixture("c2.yaml", catalog2)).stdout.split("\n");
  assert.strictEqual(afterCatalog[0], base[0]);
  assert.notStrictEqual(afterCatalog[1], base[1]);
  assert.strictEqual(afterCatalog[2], base[2]);
  const policy2 = Buffer.concat([POLICY_BYTES, Buffer.from("more body\n")]);
  const afterPolicy = run(fixture("p2.md", policy2), fixture("c1.yaml", CATALOG_BYTES)).stdout.split("\n");
  assert.notStrictEqual(afterPolicy[0], base[0]);
  assert.strictEqual(afterPolicy[1], base[1]);
  assert.strictEqual(afterPolicy[2], base[2]);
});

test("[Scenario: Hashes shown and written | " + TRACE + " | FR-237 | FR-327] the version comes from the policy bytes: a different version line gives a different third line", () => {
  const policy = Buffer.from("**Policy version:** draft-12\n", "utf8");
  const res = run(fixture("p-v12.md", policy), fixture("c1.yaml", CATALOG_BYTES));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout.split("\n")[2], "draft-12");
});

test("[Scenario: Hashes shown and written | " + TRACE + " | FR-237 | FR-327] against the shipped files the command prints their hashes and the Policy version line", () => {
  const policyFile = path.join(PLUGIN, "rules", "severity-policy.md");
  const catalogFile = path.join(PLUGIN, "rules", "severity-catalog.yaml");
  const res = run(policyFile, catalogFile);
  assert.strictEqual(res.status, 0, res.stderr);
  const version = /^\*\*Policy version:\*\*[ \t]*(\S+)[ \t]*$/m.exec(fs.readFileSync(policyFile, "utf8"));
  assert.ok(version, "the shipped policy has a Policy version line");
  assert.strictEqual(res.stdout, sha(fs.readFileSync(policyFile)) + "\n" + sha(fs.readFileSync(catalogFile)) + "\n" + version[1] + "\n");
});

// ---------------------------------------------------------------------------
// Failure: non-zero exit, so /do asks no approval question (first run) or writes nothing (second run)
// ---------------------------------------------------------------------------

test("[Scenario: Hash command fails before the question | " + TRACE + " | FR-237 | FR-327] a missing policy file exits non-zero", () => {
  const res = run(path.join(TMP, "no-policy.md"), fixture("c1.yaml", CATALOG_BYTES));
  assert.notStrictEqual(res.status, 0, res.stdout);
});

test("[Scenario: Hash command fails before the question | " + TRACE + " | FR-237 | FR-327] a missing catalog file exits non-zero", () => {
  const res = run(fixture("p1.md", POLICY_BYTES), path.join(TMP, "no-catalog.yaml"));
  assert.notStrictEqual(res.status, 0, res.stdout);
});

test("[Scenario: Hash command fails before the question | " + TRACE + " | FR-237 | FR-327] a policy with no Policy version line exits non-zero", () => {
  const cases = {
    "no version line": "# Severity Policy\n\nNo version here.\n",
    "an empty policy": "",
    "a version line in prose, not at the line start": "See the **Policy version:** draft-5 line.\n",
    "a version line with no value": "**Policy version:**\n",
  };
  Object.keys(cases).forEach((why) => {
    const res = run(fixture("p-bad.md", Buffer.from(cases[why], "utf8")), fixture("c1.yaml", CATALOG_BYTES));
    assert.notStrictEqual(res.status, 0, why + ": " + res.stdout);
  });
});

test("[Scenario: Hash command fails at the recheck | " + TRACE + " | FR-237 | FR-327] a failed run prints no three-line success output on stdout", () => {
  const res = run(fixture("p-bad2.md", Buffer.from("no version\n", "utf8")), fixture("c1.yaml", CATALOG_BYTES));
  assert.notStrictEqual(res.status, 0);
  assert.ok(res.stdout.split("\n").filter((l) => l.length > 0).length < 3, "stdout of a failed run: " + JSON.stringify(res.stdout));
});
