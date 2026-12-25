// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the catalog-read command that `/do` runs at the checklist precheck, task plan
// docs/task-plans/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b row 9 (release 1.18.2).
//
// Sources: specs/spec-reviewer-machinery.md, Change Log 2026-12-23 (policy readiness): ADDED Requirement 38 (the catalog is absent,
// malformed, or over the size cap exactly when the command prints `[]`; a non-zero exit, empty output, or output that is not a JSON
// array of identifier strings is a failed read; the identifier pattern) and its "Traceability added" row (the command prints `[]` for
// a missing file and for empty, malformed, and over-cap text; a unit case runs the command with a severity.js path that does not
// exist and checks the non-zero exit and empty output). The command text is the fenced block of
// plugins/assist-plugin/skills/do/references/dispatch.md ("Reading the reports"); the identifier pattern is the text of
// plugins/assist-plugin/skills/do/references/review-protocol.md, "Prechecks". Public interface used:
// plugins/assist-plugin/hooks/lib/severity.js exports MAX_CATALOG_CHARS (the documented size cap, 65,536). The implementation body
// is never read. The specs carry no SPEC-NNN id, so each is cited by file name.
//
// Traceability format: [Scenario or row | spec file section | FR ids].
//
// Run: node --test tests/hooks/catalog-read-command.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const RULES = path.join(PLUGIN, "rules");
const SEVERITY_JS = path.join(PLUGIN, "hooks", "lib", "severity.js");
const severity = require(SEVERITY_JS);

const TRACE = "spec-reviewer-machinery.md Change Log 2026-12-23 (policy readiness) Requirement 38";
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-read-"));

after(() => {
  fs.rmSync(TMP, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// The command text, taken from dispatch.md
// ---------------------------------------------------------------------------

const DISPATCH = fs.readFileSync(path.join(PLUGIN, "skills", "do", "references", "dispatch.md"), "utf8").split("\n");

function catalogReadScript() {
  const intro = DISPATCH.findIndex((l) => l.indexOf("reads the severity catalog's rule ids with this command") !== -1);
  assert.ok(intro >= 0, "dispatch.md has no line that introduces the catalog-read command");
  const fenceOpen = DISPATCH.findIndex((l, i) => i > intro && /^```/.test(l));
  assert.ok(fenceOpen > intro && fenceOpen - intro < 4, "the command's fenced block follows its introduction");
  const command = DISPATCH[fenceOpen + 1];
  const m = /^node -e '([^']*)' (.*)$/.exec(command);
  assert.ok(m, "the command is one node -e call with a single-quoted script: " + command);
  assert.strictEqual(m[2], '"${CLAUDE_PLUGIN_ROOT}/hooks/lib/severity.js" "${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml"', "the two path arguments, each double-quoted");
  return m[1];
}

const SCRIPT = catalogReadScript();

function runCommand(severityPath, catalogPath) {
  const res = childProcess.spawnSync(process.execPath, ["-e", SCRIPT, severityPath, catalogPath], { encoding: "utf8", timeout: 30000 });
  assert.strictEqual(res.error, undefined, "spawn error: " + (res.error && res.error.message));
  return res;
}

function writeTemp(name, text) {
  const file = path.join(TMP, name);
  fs.writeFileSync(file, text);
  return file;
}

const ENTRIES = "DD-01:\n  severity: MEDIUM\n  basis: CWE-400\nAS-01:\n  severity: HIGH\n  basis: CWE-284\n";

// A valid catalog of exactly `total` characters: comment lines pad it, so only the length differs from a good file.
function catalogOfLength(total) {
  let text = ENTRIES;
  let rem = total - text.length;
  assert.ok(rem >= 2, "target length is below the entries");
  let head = "";
  while (rem > 0) {
    const n = rem > 200 ? 100 : rem;
    head += "#" + "x".repeat(n - 2) + "\n";
    rem -= n;
  }
  text = head + text;
  assert.strictEqual(text.length, total);
  return text;
}

// ---------------------------------------------------------------------------
// The command prints [] exactly when the catalog is absent, malformed, or over the size cap
// ---------------------------------------------------------------------------

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] the documented size cap is 65,536 characters", () => {
  assert.strictEqual(severity.MAX_CATALOG_CHARS, 65536);
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-306] control: the shipped catalog prints a non-empty JSON array of rule identifiers", () => {
  const res = runCommand(SEVERITY_JS, path.join(RULES, "severity-catalog.yaml"));
  assert.strictEqual(res.status, 0, res.stderr);
  const ids = JSON.parse(res.stdout);
  assert.ok(Array.isArray(ids) && ids.length > 0, res.stdout);
  ids.forEach((id) => assert.strictEqual(typeof id, "string"));
  assert.ok(ids.indexOf("DD-01") !== -1 && ids.indexOf("CR-09") !== -1, "the shipped catalog names DD-01 and CR-09");
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] a valid catalog file prints its identifiers", () => {
  const res = runCommand(SEVERITY_JS, writeTemp("valid.yaml", "# synthetic\n" + ENTRIES));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(JSON.parse(res.stdout), ["DD-01", "AS-01"]);
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] a missing catalog file prints [] and exits 0", () => {
  const res = runCommand(SEVERITY_JS, path.join(TMP, "does-not-exist.yaml"));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "[]");
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] an empty catalog file prints []", () => {
  const res = runCommand(SEVERITY_JS, writeTemp("empty.yaml", ""));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "[]");
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] a malformed catalog prints []: one bad line discards the whole file", () => {
  const cases = {
    "a stray line": "# c\n" + ENTRIES + "this line fits no shape\n",
    "a duplicate identifier": "# c\n" + ENTRIES + "DD-01:\n  severity: LOW\n  basis: CWE-400\n",
    "an unknown severity": "# c\n" + ENTRIES + "DD-02:\n  severity: SEVERE\n  basis: CWE-20\n",
    "a missing basis": "# c\n" + ENTRIES + "DD-02:\n  severity: LOW\n",
    "a tab": "# c\n" + ENTRIES + "DD-02:\n\tseverity: LOW\n  basis: CWE-20\n",
  };
  Object.keys(cases).forEach((why) => {
    const res = runCommand(SEVERITY_JS, writeTemp("malformed.yaml", cases[why]));
    assert.strictEqual(res.status, 0, why + ": " + res.stderr);
    assert.strictEqual(res.stdout, "[]", why);
  });
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] an over-cap catalog (65,537 characters of otherwise valid text) prints []", () => {
  const text = catalogOfLength(severity.MAX_CATALOG_CHARS + 1);
  assert.ok(severity.parseCatalog(catalogOfLength(1000)), "control: the padded form is valid below the cap");
  const res = runCommand(SEVERITY_JS, writeTemp("over-cap.yaml", text));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "[]");
});

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] boundary: a valid catalog of exactly 65,536 characters is not over the cap and prints its identifiers", () => {
  const res = runCommand(SEVERITY_JS, writeTemp("at-cap.yaml", catalogOfLength(severity.MAX_CATALOG_CHARS)));
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(JSON.parse(res.stdout), ["DD-01", "AS-01"]);
});

// ---------------------------------------------------------------------------
// A failed read: a non-zero exit and empty output, which /do reads as a failed read (row A's outcome)
// ---------------------------------------------------------------------------

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] with a severity.js path that does not exist the command exits non-zero with empty output", () => {
  const res = runCommand(path.join(TMP, "no-such-severity.js"), path.join(RULES, "severity-catalog.yaml"));
  assert.notStrictEqual(res.status, 0, "exit status " + res.status);
  assert.strictEqual(res.stdout, "", "empty stdout");
});

// ---------------------------------------------------------------------------
// The identifier pattern of review-protocol.md, "Prechecks", against the release test's item rows
// ---------------------------------------------------------------------------

const CHECKLISTS = [
  "reviewer-checklists.md",
  "code-review-checklist.md",
  "document-checklist-requirements.md",
  "document-checklist-spec.md",
  "document-checklist-task-plan.md",
  "document-checklist-signals.md",
];

// The release test, tests/hooks/severity-catalog-checklists.test.js, takes an item from this row pattern.
const RELEASE_ROW = /^\|\s*([A-Z]{2,4}-\d{2})\s*\|/;

function protocolPattern() {
  const text = fs.readFileSync(path.join(PLUGIN, "skills", "do", "references", "review-protocol.md"), "utf8");
  const line = text.split("\n").find((l) => l.indexOf("**Prechecks (FR-370, FR-371).**") === 0);
  assert.ok(line, "review-protocol.md has no Prechecks paragraph");
  const m = /matches with `([^`]+)`/.exec(line);
  assert.ok(m, "the Prechecks paragraph states the identifier pattern after 'matches with'");
  return m[1];
}

function idsBy(re, text) {
  const ids = [];
  text.split("\n").forEach((line) => {
    const m = re.exec(line);
    if (m) ids.push(m[1]);
  });
  return ids;
}

test("[Traceability row | " + TRACE + " | FR-371 | FR-370] the identifier pattern stated in Prechecks is the release-test row pattern", () => {
  assert.strictEqual(protocolPattern(), RELEASE_ROW.source);
});

CHECKLISTS.forEach((file) => {
  test("[Traceability row | " + TRACE + " | FR-371 | FR-370] the Prechecks identifier pattern matches the same identifiers as the release test over " + file, () => {
    const text = fs.readFileSync(path.join(RULES, file), "utf8");
    const fromProtocol = idsBy(new RegExp(protocolPattern()), text);
    const fromRelease = idsBy(RELEASE_ROW, text);
    assert.ok(fromRelease.length > 0, file + " holds no item row");
    assert.deepStrictEqual(fromProtocol, fromRelease);
  });
});
