// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for plugins/assist-plugin/scripts/render-requirements.js.
//
// Sources: specs/spec-requirements-consistency-check.md (Requirement: The renderer generates the JSON projection from
// the Markdown), docs/requirements/FR-NFR-harness-governance.md FR-382, and the schema of
// skills/gather-requirements/references/json-output-format.md. The command line (a requirements folder holding the
// documents of one project slug, output requirements-<slug>.json beside them) follows task plan
// docs/task-plans/done/task-plan-review-gate-consistency-20261230-0626.md, Step 2. The scripts run as child processes.
//
// Traceability format: [AC-N | spec Requirement | FR ids]. The spec carries no SPEC-NNN id.
//
// Run: node --test tests/scripts/render-requirements.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const SCRIPTS = path.join(REPO, "plugins", "assist-plugin", "scripts");
const RENDER = path.join(SCRIPTS, "render-requirements.js");
const CHECK = path.join(SCRIPTS, "check-requirements-consistency.js");
const R = "spec-requirements-consistency-check.md Requirement: The renderer generates the JSON projection";

const tmpDirs = [];
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

const STATEMENT = "The demo service SHALL accept a valid order.";

function frDoc(statement) {
  return [
    "## Demo: Functional and Non-Functional Requirements",
    "",
    "**Version:** 1.0",
    "**Date:** 2026-12-30",
    "**Status:** DRAFT",
    "",
    "### 2. Functional requirements",
    "",
    "| ID | Requirement | Traces to | Priority | Acceptance criteria |",
    "|----|-------------|-----------|----------|---------------------|",
    "| FR-001 | " + statement + " | UR-001 | Must | 2.1 |",
    "",
    "#### 2.1 FR-001: Accept an order",
    "",
    "**Statement:** " + statement,
    "**Traces to:** UR-001",
    "**Priority:** Must",
    "",
    "##### Scenario: Valid order",
    "",
    "- **GIVEN** an order",
    "- **WHEN** it arrives",
    "- **THEN** the demo service SHALL accept it",
    "",
    "##### Scenario: Empty order",
    "",
    "- **GIVEN** an empty order",
    "- **WHEN** it arrives",
    "- **THEN** the demo service SHALL reject it",
    "",
  ].join("\n");
}

const URD = [
  "## Demo: User Requirements Document",
  "",
  "**Version:** 1.0",
  "**Date:** 2026-12-30",
  "**Status:** DRAFT",
  "",
  "### 3. User requirements",
  "",
  "| ID | Requirement | Stakeholder | Traces to | Priority |",
  "|----|-------------|-------------|-----------|----------|",
  "| UR-001 | The buyer shall be able to place an order. | Buyer | BR-001 | Must |",
  "",
].join("\n");

const BRD = [
  "## Demo: Business Requirements Document",
  "",
  "**Version:** 1.0",
  "**Date:** 2026-12-30",
  "**Status:** DRAFT",
  "",
  "### 3. Business requirements",
  "",
  "| ID | Requirement | Priority | Success criteria |",
  "|----|-------------|----------|-----------------|",
  "| BR-001 | To sell goods, the business must take orders. | Must | Orders arrive |",
  "",
].join("\n");

function makeSet() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "render-")));
  tmpDirs.push(dir);
  const set = { dir: dir, fr: path.join(dir, "FR-NFR-demo.md"), json: path.join(dir, "requirements-demo.json") };
  fs.writeFileSync(set.fr, frDoc(STATEMENT));
  fs.writeFileSync(path.join(dir, "URD-demo.md"), URD);
  fs.writeFileSync(path.join(dir, "BRD-demo.md"), BRD);
  return set;
}

function run(script, arg) {
  return childProcess.spawnSync(process.execPath, [script, arg], { cwd: os.tmpdir(), encoding: "utf8", timeout: 30000 });
}

function render(set) {
  const r = run(RENDER, set.dir);
  assert.strictEqual(r.status, 0, "render failed: " + r.stderr);
  return JSON.parse(fs.readFileSync(set.json, "utf8"));
}

function markdownBytes(set) {
  return ["FR-NFR-demo.md", "URD-demo.md", "BRD-demo.md"].map((f) => fs.readFileSync(path.join(set.dir, f), "base64"));
}

function byId(doc, id) {
  const e = doc.requirements.find((r) => r.id === id);
  assert.ok(e, "no entry " + id);
  return e;
}

const noPermSkip = process.platform === "win32" || (process.getuid && process.getuid() === 0) ? "file modes are not enforced" : false;

test("[AC-1 Render | " + R + " | FR-382] the JSON reflects the Markdown in the json-output-format shape", () => {
  const set = makeSet();
  const doc = render(set);
  assert.deepStrictEqual(doc.requirements.map((r) => r.id).sort(), ["BR-001", "FR-001", "UR-001"]);
  const fr = byId(doc, "FR-001");
  assert.strictEqual(fr.type, "functional");
  assert.strictEqual(fr.text, STATEMENT);
  assert.strictEqual(fr.priority, "must");
  assert.deepStrictEqual(fr.traces_to, ["UR-001"]);
  assert.deepStrictEqual(fr.scenarios.map((s) => s.name), ["Valid order", "Empty order"]);
  assert.strictEqual(byId(doc, "UR-001").type, "user");
  assert.strictEqual(byId(doc, "BR-001").type, "business");
});

test("[AC-1 Render | " + R + " | FR-382] a changed Markdown is reflected and the Markdown stays byte-identical", () => {
  const set = makeSet();
  render(set);
  const changed = "The demo service SHALL accept a signed order.";
  fs.writeFileSync(set.fr, frDoc(changed));
  const before = markdownBytes(set);
  assert.strictEqual(byId(render(set), "FR-001").text, changed);
  assert.deepStrictEqual(markdownBytes(set), before);
});

test("[AC-1 Render, only the JSON is written | " + R + " | FR-382] no temporary or extra file remains", () => {
  const set = makeSet();
  const before = fs.readdirSync(set.dir).sort();
  render(set);
  assert.deepStrictEqual(fs.readdirSync(set.dir).sort(), before.concat(["requirements-demo.json"]).sort());
});

test("[AC-1 Render, deterministic | " + R + " | FR-382] two renders give identical bytes", () => {
  const set = makeSet();
  render(set);
  const first = fs.readFileSync(set.json, "utf8");
  render(set);
  assert.strictEqual(fs.readFileSync(set.json, "utf8"), first);
});

test("[Loss check script | spec-current-state-checks.md | FR-408] a three-backtick line does not end a four-backtick fence", () => {
  const set = makeSet();
  const row = (id, text) => [
    "| ID | Requirement | Traces to | Priority | Acceptance criteria |",
    "|----|-------------|-----------|----------|---------------------|",
    "| " + id + " | " + text + " | UR-001 | Must | 2.1 |",
    "",
  ];
  fs.writeFileSync(
    set.fr,
    [
      "## Demo: Functional and Non-Functional Requirements",
      "",
      "### 2. Functional requirements",
      "",
      "````",
      "```",
      ...row("FR-001", STATEMENT),
      "#### FR-001: inside",
      "```",
      "````",
      "",
      ...row("FR-002", STATEMENT),
      "#### FR-002: outside",
      "",
      "**Statement:** " + STATEMENT,
      "**Traces to:** UR-001",
      "**Priority:** Must",
      "",
    ].join("\n")
  );
  assert.deepStrictEqual(render(set).requirements.map((r) => r.id).sort(), ["BR-001", "FR-002", "UR-001"]);
});

test("[AC-2 Unreadable source | " + R + " | FR-382] a missing source folder is an operational error and writes nothing", () => {
  const set = makeSet();
  const missing = path.join(set.dir, "no-such-folder");
  const r = run(RENDER, missing);
  assert.notStrictEqual(r.status, 0);
  assert.notStrictEqual(r.status, null);
  assert.ok(!fs.existsSync(missing));
  assert.ok(!fs.existsSync(set.json));
});

test("[AC-2 Unreadable source | " + R + " | FR-382] an unreadable Markdown file leaves the old JSON untouched and no partial file", { skip: noPermSkip }, () => {
  const set = makeSet();
  render(set);
  const old = fs.readFileSync(set.json, "utf8");
  const files = fs.readdirSync(set.dir).sort();
  fs.chmodSync(set.fr, 0o000);
  try {
    const r = run(RENDER, set.dir);
    assert.notStrictEqual(r.status, 0);
    assert.ok(String(r.stderr + r.stdout).trim() !== "", "the error is reported");
    assert.strictEqual(fs.readFileSync(set.json, "utf8"), old);
    assert.deepStrictEqual(fs.readdirSync(set.dir).sort(), files);
  } finally {
    fs.chmodSync(set.fr, 0o600);
  }
});

test("[AC-3 Render then check agree | " + R + " | FR-382 FR-375] the check prints no line on a fresh render, including one that replaces a stale JSON", () => {
  const set = makeSet();
  fs.writeFileSync(set.json, JSON.stringify({ requirements: [{ id: "FR-001", text: "Stale." }] }));
  render(set);
  const r = run(CHECK, set.dir);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout.trim(), "");
});
