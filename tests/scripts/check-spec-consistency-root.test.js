// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests: the spec consistency check reads the checked project's requirements sets.
//
// Sources: specs/spec-spec-consistency-check.md (Requirement: The spec check reads the checked project's requirements
// sets; usage line and rules 1 to 5; the status comparison of the marker-gated checks; Unreadable input; Id ranges
// over the limit; Requirement: The spec check ships with tests); FR-396, FR-397, NFR-053; the script's header comment
// (output line forms); step 14 of docs/task-plans/done/task-plan-editor-search-and-spec-check-20261231-1800.md (the form
// of a printed set name); the declarations of expandIds(text, limit) and parseDocument(text, historyFile) in
// scripts/lib/requirements-markdown.js; the marker forms in scripts/spec-consistency.config.json; the marker bounds
// (limit value of 100 characters, enumeration of 500 distinct members, malformed-marker). The projection of a
// requirements item with several bold fields of one name is read through scripts/render-requirements.js
// (specs/spec-requirements-consistency-check.md, FR-382).
// The script runs as a child process from a copy of the plugin placed in a temp tree. That tree holds its own
// docs/requirements/ beside the plugin, so a script that still reads the sets beside the plugin is caught.
// Every project is synthetic.
//
// Run: node --test tests/scripts/check-spec-consistency-root.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const REQ = "spec-spec-consistency-check, reads the checked project's requirements sets";

const MIB = 1024 * 1024;
const FILE_CAP = 5 * MIB;
const TOTAL_CAP = 20 * MIB;

function tag(ac) {
  return "[AC-" + ac + " | " + REQ + " | FR-396]";
}

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "specroot-")));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function write(dir, rel, text) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function md(...ids) {
  return ids.map((id) => "#### 2.1 " + id + ": Title\n\n**Statement:** The service SHALL answer.\n").join("\n");
}

function json(...ids) {
  return JSON.stringify({ requirements: ids.map((id) => ({ id, status: "Decided" })), open_questions: [] });
}

function statuses(map) {
  return JSON.stringify({
    requirements: Object.keys(map).map((id) => ({ id, status: map[id] })),
    open_questions: [],
  });
}

// A Markdown set file of exactly `bytes` bytes that defines `id`.
function mdOfSize(id, bytes) {
  const head = md(id) + "\n";
  const line = "x".repeat(79) + "\n";
  return head + line.repeat(Math.ceil((bytes - head.length) / 80)).slice(0, bytes - head.length);
}

// `count` Markdown sets s00.. under docs/requirements/; set k defines FR-(k+1).
function manySets(count) {
  const files = {};
  for (let k = 0; k < count; k += 1) {
    const num = String(k).padStart(2, "0");
    files["docs/requirements/FR-NFR-s" + num + ".md"] = md("FR-" + String(k + 1).padStart(3, "0"));
  }
  return files;
}

const INSTALL = path.join(tmp, "install");
const CHECK = path.join(INSTALL, "plugins", "assist-plugin", "scripts", "check-spec-consistency.js");
fs.cpSync(PLUGIN, path.join(INSTALL, "plugins", "assist-plugin"), { recursive: true });
write(INSTALL, "docs/requirements/requirements-harness-governance.json", json("FR-901"));
write(INSTALL, "docs/requirements/requirements-assist-plugin.json", json("FR-902"));

let n = 0;
// files: {relative path: text}. git: "dir" (default), "file", or "none".
function project(files, git) {
  n += 1;
  const root = path.join(tmp, "p" + n);
  fs.mkdirSync(root);
  if (git === "file") write(root, ".git", "gitdir: ../elsewhere\n");
  else if (git !== "none") fs.mkdirSync(path.join(root, ".git"));
  Object.keys(files || {}).forEach((rel) => write(root, rel, files[rel]));
  return root;
}

function spec(root, ...ids) {
  return write(root, "specs/spec-a.md", "# Spec\n\n" + ids.map((id) => "Cites " + id + ".").join("\n") + "\n");
}

function run(args, cwd, timeout) {
  const env = Object.assign({}, process.env);
  delete env.CLAUDE_PLUGIN_ROOT;
  delete env.CLAUDE_PROJECT_DIR;
  const r = childProcess.spawnSync(process.execPath, [CHECK].concat(args), {
    cwd: cwd || tmp,
    env,
    encoding: "utf8",
    timeout: timeout || 120000,
  });
  const lines = String(r.stdout).split(/\r?\n/).filter((l) => l.trim() !== "");
  return { status: r.status, stdout: String(r.stdout), stderr: String(r.stderr), lines, error: r.error };
}

function unknown(r) {
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.lines
    .filter((l) => !/^skipped/.test(l) && /unknown-id/.test(l))
    .map((l) => /\b(?:BR|UR|FR|NFR)-\d+\b/.exec(l)[0])
    .sort();
}

function skippedSets(r) {
  return r.lines.filter((l) => l.startsWith("skipped set "));
}

function notRun(r) {
  assert.strictEqual(r.status, 2, r.stdout + r.stderr);
  assert.ok(!/unknown-id/.test(r.stdout), r.stdout);
  assert.notStrictEqual((r.stdout + r.stderr).trim(), "", "a report that the check is not run");
}

test(tag(1) + " an installed plugin checks another project's set, not its own", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = spec(root, "FR-001", "FR-002", "FR-901");
  assert.deepStrictEqual(unknown(run([file])), ["FR-002", "FR-901"]);
});

test(tag(2) + " a submodule spec with the outer root passed resolves the outer ids, in either argument order", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  write(root, "sub/.git", "gitdir: ../.git/modules/sub\n");
  const file = write(root, "sub/specs/spec-a.md", "Cites FR-001.\n");
  assert.deepStrictEqual(unknown(run(["--root", root, file])), []);
  assert.deepStrictEqual(unknown(run([file, "--root", root])), []);
});

test(tag(3) + " a submodule spec with no root passed stops at the submodule's git root and is not run", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  write(root, "sub/.git", "gitdir: ../.git/modules/sub\n");
  const file = write(root, "sub/specs/spec-a.md", "Cites FR-001.\n");
  notRun(run([file]));
});

test(tag(4) + " a root-level JSON wins over Markdown of the same set in docs/requirements", () => {
  const root = project({
    "requirements-shop.json": json("FR-001"),
    "docs/requirements/FR-NFR-shop.md": md("FR-002"),
  });
  assert.deepStrictEqual(unknown(run([spec(root, "FR-001", "FR-002")])), ["FR-002"]);
});

test(tag(5) + " with one file name in both places the docs/requirements file is used", () => {
  const root = project({
    "FR-NFR-shop.md": md("FR-001"),
    "docs/requirements/FR-NFR-shop.md": md("FR-002"),
  });
  assert.deepStrictEqual(unknown(run([spec(root, "FR-001", "FR-002")])), ["FR-001"]);
});

test(tag(6) + " Markdown files of one set in two places combine", () => {
  const root = project({
    "BRD-shop.md": md("BR-001"),
    "docs/requirements/FR-NFR-shop.md": md("FR-001"),
  });
  assert.deepStrictEqual(unknown(run([spec(root, "BR-001", "FR-001")])), []);
});

["{\"flask\": \"3.0\"}", "{\"requirements\": []}", "{\"requirements\": [{\"id\": 7}]}", "[1]"].forEach((text) => {
  test(tag(7) + " a JSON file without the projection's shape hides nothing: " + text, () => {
    const root = project({ "requirements-shop.json": text, "FR-NFR-shop.md": md("FR-001") });
    assert.deepStrictEqual(unknown(run([spec(root, "FR-001")])), []);
  });
});

test("[Precedence steps 1 and 2 | " + REQ + " | FR-396] a shapeless JSON in docs/requirements does not hide the root JSON of the same name", () => {
  const root = project({
    "docs/requirements/requirements-shop.json": "{\"flask\": \"3.0\"}",
    "requirements-shop.json": json("FR-001"),
    "docs/requirements/FR-NFR-shop.md": md("FR-002"),
  });
  assert.deepStrictEqual(unknown(run([spec(root, "FR-001", "FR-002")])), ["FR-002"]);
});

test("[Precedence step 4 | " + REQ + " | FR-396 NFR-053] a broken JSON file skips its whole set, and its Markdown is not read in its place", () => {
  const root = project({
    "requirements-shop.json": "{not json",
    "docs/requirements/FR-NFR-shop.md": md("FR-001"),
    "docs/requirements/FR-NFR-cart.md": md("FR-002"),
  });
  const r = run([spec(root, "FR-001", "FR-002")]);
  assert.deepStrictEqual(unknown(r), []);
  assert.deepStrictEqual(skippedSets(r), ["skipped set shop unparseable uncertain=FR-001"]);
});

test("[Precedence steps 2 and 4 | " + REQ + " | FR-396] a broken JSON in docs/requirements wins over a good root JSON of the same name", () => {
  const root = project({
    "docs/requirements/requirements-shop.json": "{not json",
    "requirements-shop.json": json("FR-001"),
    "FR-NFR-cart.md": md("FR-002"),
  });
  const r = run([spec(root, "FR-001", "FR-002")]);
  assert.deepStrictEqual(unknown(r), []);
  assert.deepStrictEqual(skippedSets(r), ["skipped set shop unparseable uncertain=FR-001"]);
});

test(tag(8) + " 65 matching files are not run although JSON would leave fewer to read, and 64 run", () => {
  const files = {};
  for (let k = 0; k < 32; k += 1) {
    files["docs/requirements/FR-NFR-s" + k + ".md"] = md("FR-001");
    files["docs/requirements/requirements-s" + k + ".json"] = json("FR-001");
  }
  const root = project(files);
  const file = spec(root, "FR-001");
  assert.deepStrictEqual(unknown(run([file])), [], "64 files run");
  write(root, "FR-NFR-shop.md", md("FR-001"));
  notRun(run([file]));
});

test(tag(8) + " two files of one name count twice toward the 64-file cap", () => {
  const files = {};
  for (let k = 0; k < 32; k += 1) {
    files["docs/requirements/FR-NFR-s" + k + ".md"] = md("FR-001");
    files["FR-NFR-s" + k + ".md"] = md("FR-001");
  }
  const root = project(files);
  const file = spec(root, "FR-001");
  assert.deepStrictEqual(unknown(run([file])), [], "64 files run");
  write(root, "FR-NFR-shop.md", md("FR-001"));
  notRun(run([file]));
});

[
  ["a shapeless JSON file", "requirements-extra.json", "{\"flask\": \"3.0\"}"],
  ["a file over the per-file cap", "FR-NFR-extra.md", "x".repeat(FILE_CAP + 1)],
].forEach(([label, name, text]) => {
  test(tag(8) + " the 65th matching file counts when it is " + label, () => {
    const root = project(manySets(64));
    write(root, name, text);
    notRun(run([spec(root, "FR-001")]));
  });
});

test(tag(9) + " five set files of 4.5 MiB are over the 20 MiB total and are not run", () => {
  const files = {};
  for (let k = 0; k < 5; k += 1) files["docs/requirements/FR-NFR-s" + k + ".md"] = mdOfSize("FR-001", 4.5 * MIB);
  const root = project(files);
  notRun(run([spec(root, "FR-001")]));
});

test(tag(10) + " 64 files of exactly 20 MiB in total run, and one more byte is not run", () => {
  const each = TOTAL_CAP / 64;
  const files = {};
  for (let k = 0; k < 64; k += 1) {
    files["docs/requirements/FR-NFR-s" + k + ".md"] = mdOfSize("FR-" + String(k + 1).padStart(3, "0"), each);
  }
  const root = project(files);
  const total = Object.keys(files).reduce((sum, rel) => sum + fs.statSync(path.join(root, rel)).size, 0);
  assert.strictEqual(total, 20971520);
  const file = spec(root, "FR-001");
  assert.deepStrictEqual(unknown(run([file])), []);
  fs.appendFileSync(path.join(root, "docs/requirements/FR-NFR-s0.md"), "x");
  notRun(run([file]));
});

test(tag(11) + " a 21 MiB file is skipped for size and adds nothing to the total", () => {
  const root = project({
    "docs/requirements/FR-NFR-big.md": mdOfSize("FR-700", 21 * MIB),
    "docs/requirements/FR-NFR-shop.md": md("FR-001"),
  });
  const r = run([spec(root, "FR-001")]);
  assert.deepStrictEqual(unknown(r), []);
  assert.deepStrictEqual(skippedSets(r), ["skipped set big oversized"]);
});

test(tag(12) + " a JSON file over 5 MiB skips its whole set and leaves the absent id uncertain", () => {
  const root = project({
    "requirements-shop.json": "{\"requirements\":[{\"id\":\"FR-001\"}],\"pad\":\"" + "x".repeat(FILE_CAP) + "\"}",
    "FR-NFR-shop.md": md("FR-001"),
    "FR-NFR-other.md": md("FR-002"),
  });
  const r = run([spec(root, "FR-001")]);
  assert.deepStrictEqual(unknown(r), []);
  assert.deepStrictEqual(skippedSets(r), ["skipped set shop oversized uncertain=FR-001"]);
});

test(tag(13) + " a project with no candidate file is not run and shows nothing from the plugin's own sets", () => {
  const root = project({
    "docs/requirements/notes.md": md("FR-001"),
    "docs/requirements/fr-nfr-shop.md": md("FR-001"),
    "docs/requirements/old/FR-NFR-shop.md": md("FR-001"),
    "sub/FR-NFR-shop.md": md("FR-001"),
  });
  notRun(run([spec(root, "FR-901")]));
});

test(tag(14) + " a document with no .git above it and no --root is not run", () => {
  for (let d = tmp; d !== path.dirname(d); d = path.dirname(d)) {
    assert.ok(!fs.existsSync(path.join(d, ".git")), "precondition: no .git above the temp tree");
  }
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") }, "none");
  const file = spec(root, "FR-001");
  notRun(run([file]));
  assert.deepStrictEqual(unknown(run(["--root", root, file])), []);
});

test(tag(14) + " a --root that does not exist, or is a file, is not run and does not fall back to the git root", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = spec(root, "FR-001");
  assert.deepStrictEqual(unknown(run(["--root", root, file])), []);
  notRun(run(["--root", path.join(root, "nope"), file]));
  notRun(run(["--root", file, file]));
});

test("[Usage rule 1 | " + REQ + " | FR-396] a relative --root resolves against the working directory", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = spec(root, "FR-001", "FR-002");
  assert.deepStrictEqual(unknown(run(["--root", path.basename(root), file], tmp)), ["FR-002"]);
});

test("[Usage line | " + REQ + " | FR-396 NFR-053] a second document or root, a missing, empty, or dashed value, and another flag are usage errors", () => {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = spec(root, "FR-001");
  assert.deepStrictEqual(unknown(run(["--root", root, file])), [], "the valid form runs");
  [
    [],
    ["--root", root, file, file],
    ["--root", root, "--root", root, file],
    [file, "--root"],
    ["--root", "", file],
    ["--root", "-x", file],
    ["--root", root, "--fix", file],
    ["--root", root],
  ].forEach((args) => {
    const r = run(args);
    notRun(r);
    assert.match(r.stdout + r.stderr, /usage/i, JSON.stringify(args));
  });
});

test("[Requirement text: every set | " + REQ + " | FR-396] the valid ids are the union of every set found, and a set with no id is skipped and leaves an absent id uncertain", () => {
  const root = project({
    "FR-NFR-shop.md": md("FR-001"),
    "docs/requirements/requirements-cart.json": json("FR-002"),
  });
  const file = spec(root, "FR-001", "FR-002", "FR-003");
  assert.deepStrictEqual(unknown(run([file])), ["FR-003"]);
  write(root, "URD-emptyset.md", "No identifiers here.\n");
  const r = run([file]);
  assert.deepStrictEqual(unknown(r), []);
  assert.match(r.stdout, /emptyset/);
  assert.match(r.stdout, /uncertain/i);
});

// ---------------------------------------------------------------------------
// A set name is hostile data: what the skip line prints of it
// ---------------------------------------------------------------------------

[
  ["shell characters and spaces", "bad name;$(x)", "bad?name???x?"],
  ["a character outside ASCII", "caf\u00e9", "caf?"],
  ["the allowed punctuation", "a_b.c-9", "a_b.c-9"],
  ["a line break", "a\nFR-555", "a?FR-555"],
  ["exactly 60 characters", "n".repeat(60), "n".repeat(60)],
  ["70 characters", "n".repeat(70), "n".repeat(60)],
].forEach(([label, name, printed]) => {
  const skip = label === "a line break" && process.platform === "win32";
  test("[Printed set name, plan step 14 | " + REQ + " | FR-396 NFR-053] a set name with " + label + " prints sanitized", { skip }, () => {
    const root = project({ "FR-NFR-good.md": md("FR-001") });
    write(root, "requirements-" + name + ".json", "{not json");
    const r = run([spec(root, "FR-001", "FR-999")]);
    assert.deepStrictEqual(unknown(r), []);
    assert.deepStrictEqual(skippedSets(r), ["skipped set " + printed + " unparseable uncertain=FR-999"]);
  });
});

// ---------------------------------------------------------------------------
// Sets disagree on a status: first word, compared without case
// ---------------------------------------------------------------------------

const STATUS = "[AC-2 | spec-spec-consistency-check, marker-gated checks | FR-396]";

function statusRun(first, second, line) {
  const root = project({ "requirements-a.json": statuses(first), "requirements-b.json": statuses(second) });
  const r = run([write(root, "specs/spec-a.md", line + "\n")]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return {
    mismatches: r.lines.filter((l) => !/^skipped/.test(l)),
    conflicts: r.lines.filter((l) => l.includes("conflicting-status")),
  };
}

test(STATUS + " statuses with the same first word in another case or with another tail do not disagree", () => {
  const agree = statusRun({ "FR-001": "Decided (2026-12-30)" }, { "FR-001": "decided by the user" }, "FR-001 [Decided]");
  assert.deepStrictEqual(agree, { mismatches: [], conflicts: [] });
  const open = statusRun({ "FR-002": "Open (question)" }, { "FR-002": "OPEN" }, "FR-002 [Decided]");
  assert.deepStrictEqual(open.conflicts, []);
  assert.strictEqual(open.mismatches.length, 1, open.mismatches.join("\n"));
  assert.ok(open.mismatches[0].includes("FR-002"), open.mismatches[0]);
});

test(STATUS + " one skip line lists each marked id the sets disagree on, and no unmarked one", () => {
  const first = { "FR-001": "Decided", "FR-002": "Decided", "FR-003": "Decided" };
  const second = { "FR-001": "Open", "FR-002": "Proposed", "FR-003": "Open" };
  const r = statusRun(first, second, "FR-001 FR-002 [Decided]\nFR-003 is cited here.");
  assert.deepStrictEqual(r.mismatches, []);
  assert.deepStrictEqual(r.conflicts, ["skipped check status-mark conflicting-status ids=FR-001,FR-002"]);
});

// ---------------------------------------------------------------------------
// Unreadable input, and id ranges over the limit
// ---------------------------------------------------------------------------

test(
  "[AC-3 | spec-spec-consistency-check, output and exit codes | FR-396 NFR-053] a document without read permission exits 2 and writes no file",
  { skip: process.platform === "win32" || (process.getuid && process.getuid() === 0) },
  () => {
    const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
    const file = spec(root, "FR-001");
    const listing = () => fs.readdirSync(root, { recursive: true }).sort();
    const before = listing();
    fs.chmodSync(file, 0o000);
    try {
      notRun(run([file]));
    } finally {
      fs.chmodSync(file, 0o600);
    }
    assert.deepStrictEqual(listing(), before);
  }
);

const RANGES = "[AC-1 | spec-spec-consistency-check, hostile data | NFR-053 FR-396]";
const MANY_RANGES = "FR-001 to FR-900, ".repeat(2000);
const PARSER = path.join(PLUGIN, "scripts", "lib", "requirements-markdown.js");

test(RANGES + " the parser returns at most 10,000 ids for ranges that would expand past it", () => {
  const { expandIds } = require(PARSER);
  const ids = expandIds(MANY_RANGES);
  assert.ok(ids.length > 900 && ids.length <= 10000, String(ids.length));
});

test(RANGES + " a Markdown set whose status line cites those ranges runs, with no unknown-id line", () => {
  const root = project({
    "FR-NFR-shop.md": "# Shop\n\n**Status:** Draft: " + MANY_RANGES + "\n\n" + md("FR-001"),
  });
  assert.deepStrictEqual(unknown(run([spec(root, "FR-001")])), []);
});

// Every distinct requirement id held in any string, array, Set, Map, or object key of a parsed value.
// A string with other text in it (the raw status line) is not an id and is not counted.
function idsIn(value, found) {
  if (typeof value === "string") {
    if (/^(?:BR|UR|FR|NFR)-\d+$/.test(value)) found.add(value);
  } else if (value instanceof Set || Array.isArray(value)) {
    value.forEach((v) => idsIn(v, found));
  } else if (value instanceof Map) {
    value.forEach((v, k) => {
      idsIn(k, found);
      idsIn(v, found);
    });
  } else if (value && typeof value === "object") {
    Object.keys(value).forEach((k) => {
      idsIn(k, found);
      idsIn(value[k], found);
    });
  }
  return found;
}

// `count` clauses; clause k is a range of exactly 1,000 ids starting at (k+1)*1000.
function draftClauses(count) {
  const clauses = [];
  for (let k = 0; k < count; k += 1) {
    clauses.push("FR-" + (k + 1) * 1000 + " to FR-" + ((k + 1) * 1000 + 999) + " are Draft until sign-off.");
  }
  return clauses.join(" ");
}

[11, 15, 40].forEach((count) => {
  test(RANGES + " a status line of " + count + " Draft clauses of 1,000 ids each yields at most 10,000 ids", () => {
    const { expandIds, parseDocument } = require(PARSER);
    assert.strictEqual(expandIds("FR-1000 to FR-1999").length, 1000, "precondition: one range expands in full");
    const text = "# Shop\n\n**Status:** Approved. " + draftClauses(count) + "\n\n" + md("FR-001");
    const found = idsIn(parseDocument(text).header, new Set());
    assert.ok(found.size >= 1000, "the Draft clauses are read: " + found.size);
    assert.ok(found.size <= 10000, "ids for the status line: " + found.size);
  });
});

// ---------------------------------------------------------------------------
// Several bold fields of one name in a requirements item
// ---------------------------------------------------------------------------

const RENDER = path.join(PLUGIN, "scripts", "render-requirements.js");

test("[AC-1 | spec-requirements-consistency-check, renderer | FR-382] qualified Statement fields join into one text and a qualified Priority field is read", () => {
  const dir = path.join(tmp, "render-qualified");
  write(dir, "FR-NFR-demo.md", [
    "## Demo: Functional and Non-Functional Requirements",
    "",
    "**Version:** 1.0",
    "**Date:** 2026-12-30",
    "**Status:** DRAFT",
    "",
    "### 2. Functional requirements",
    "",
    "#### 2.1 FR-001: Qualified fields",
    "",
    "**Statement (a):** one",
    "**Statement (b, c):** two",
    "**Priority (x):** Should",
    "",
  ].join("\n"));
  const r = childProcess.spawnSync(process.execPath, [RENDER, dir], { cwd: tmp, encoding: "utf8", timeout: SHORT });
  assert.strictEqual(r.status, 0, String(r.stdout) + String(r.stderr));
  const doc = JSON.parse(fs.readFileSync(path.join(dir, "requirements-demo.json"), "utf8"));
  const item = doc.requirements.find((e) => e.id === "FR-001");
  assert.ok(item, "no entry FR-001");
  assert.strictEqual(item.text, "one two");
  assert.strictEqual(item.priority, "should");
});

// ---------------------------------------------------------------------------
// Very long lines and very long numbers finish under a short timeout
// ---------------------------------------------------------------------------

const SHORT = 15000;
const RUN = 1000000; // about 1 MB, within the 5 MiB per-file cap

function finishes(root, specText) {
  const file = write(root, "specs/spec-a.md", specText || "Cites FR-001.\n");
  const r = run([file], tmp, SHORT);
  assert.strictEqual(r.error, undefined, "did not finish within " + SHORT + " ms: " + String(r.error));
  assert.deepStrictEqual(unknown(r), []);
}

const DASHES = "-".repeat(RUN) + "x";
const SPACES = " ".repeat(RUN);

[
  ["a bare dash run ending in x", DASHES],
  ["a dash run ending in x that starts with a pipe", "|" + DASHES],
  ["a dash run ending in x that starts and ends with a pipe", "|" + DASHES + "|"],
].forEach(([label, line]) => {
  test(RANGES + " a Markdown set with a table row followed by " + label + " finishes", () => {
    const table = "| ID | Statement |\n" + line + "\n";
    finishes(project({ "FR-NFR-shop.md": md("FR-001") + "\n" + table }));
  });
});

// A space run that a match ends right after succeeds at once. A carriage return inside the line, or text after
// the space run that follows a title, makes a backtracking pattern retry from every space before it gives up.
[
  ["a heading", "## " + SPACES + "x"],
  ["a requirement heading", "#### 2.2 FR-002:" + SPACES + "x"],
  ["a Scenario heading", "#### Scenario:" + SPACES + "x"],
  ["a Scenario: line", "Scenario:" + SPACES + "x"],
  ["a heading with a carriage return after the text", "## " + SPACES + "x\ry"],
  ["a Scenario heading with a carriage return after the text", "#### Scenario:" + SPACES + "x\ry"],
  ["a titled Scenario heading", "#### Scenario: a" + SPACES + "x"],
  ["a field line with a carriage return after the text", "**Priority:**" + SPACES + "x\ry"],
  ["a scenario clause with a carriage return after the text", "#### Scenario: a\n\n- **GIVEN**" + SPACES + "x\ry"],
].forEach(([label, line]) => {
  test(RANGES + " a Markdown set with " + label + " holding a very long space run finishes", () => {
    finishes(project({ "FR-NFR-shop.md": md("FR-001") + "\n" + line + "\n" }));
  });

  test(RANGES + " a checked document with " + label + " holding a very long space run finishes", () => {
    finishes(project({ "FR-NFR-shop.md": md("FR-001", "FR-002") }), "Cites FR-001.\n\n" + line + "\n");
  });
});

// Names and values have a fixed width, so no value is part of another. The line holds every declared value but
// the last one, whose single mismatch line shows that the markers on the long line were checked.
test(RANGES + " a checked document with 5,000 declared limit markers on one line of about 1 MB finishes", () => {
  const COUNT = 5000;
  const declarations = [];
  const uses = [];
  const values = [];
  for (let k = 0; k < COUNT; k += 1) {
    const num = String(k).padStart(5, "0");
    declarations.push("<!-- spec-check:limit n" + num + " = v" + num + " -->");
    uses.push("<!-- spec-check:uses-limit n" + num + " -->");
    values.push("v" + num);
  }
  declarations.push("<!-- spec-check:limit absent = z99999 -->");
  uses.push("<!-- spec-check:uses-limit absent -->");
  const text = values.join(" ") + " " + uses.join("");
  const useLine = text + " " + "w".repeat(Math.max(0, RUN - text.length - 1));
  const lines = ["Cites FR-001.", ""].concat(declarations, ["", useLine]);

  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = write(root, "specs/spec-a.md", lines.join("\n") + "\n");
  assert.ok(fs.statSync(file).size < FILE_CAP, "precondition: the document is within the per-file cap");
  const r = run([file], tmp, SHORT);
  assert.strictEqual(r.error, undefined, "did not finish within " + SHORT + " ms: " + String(r.error));
  assert.deepStrictEqual(unknown(r), []);
  const mismatches = r.lines.filter((l) => !/^skipped/.test(l));
  assert.strictEqual(mismatches.length, 1, mismatches.length + " lines: " + mismatches.slice(0, 5).join("\n"));
  assert.ok(mismatches[0].includes("spec-a.md:" + lines.length), mismatches[0].slice(0, 300));
});

const ZEROS = "0".repeat(100000);
const ZERO_RANGE = "FR-" + ZEROS + "1 to FR-" + ZEROS + "900";

test(RANGES + " the parser finishes a range whose numbers have 100,000 leading zeros", () => {
  // The range is built in the child: a command-line argument cannot hold it on every system.
  const code = "const z = '0'.repeat(100000);" +
    "require(process.argv[1]).expandIds('FR-' + z + '1 to FR-' + z + '900');";
  const r = childProcess.spawnSync(process.execPath, ["-e", code, PARSER], { encoding: "utf8", timeout: SHORT });
  assert.strictEqual(r.error, undefined, "did not finish within " + SHORT + " ms: " + String(r.error));
  assert.strictEqual(r.status, 0, String(r.stderr).slice(0, 2000));
});

test(RANGES + " a Markdown set whose status line has that range finishes", () => {
  finishes(project({ "FR-NFR-shop.md": "# Shop\n\n**Status:** Draft: " + ZERO_RANGE + "\n\n" + md("FR-001") }));
});

// ---------------------------------------------------------------------------
// Marker bounds: a limit value of 100 characters, an enumeration of 500 distinct members
// ---------------------------------------------------------------------------

const LIMIT_TAG = "[AC-4 | spec-spec-consistency-check, marker-gated checks | FR-396 NFR-053]";
const ENUM_TAG = "[AC-5 | spec-spec-consistency-check, marker-gated checks | FR-396 NFR-053]";

// Runs a checked document under the short timeout. at(n) gives the mismatch lines that cite line n.
function markerRun(lines) {
  const root = project({ "docs/requirements/FR-NFR-shop.md": md("FR-001") });
  const file = write(root, "specs/spec-a.md", lines.join("\n") + "\n");
  assert.ok(fs.statSync(file).size < FILE_CAP, "precondition: the document is within the per-file cap");
  const r = run([file], tmp, SHORT);
  assert.strictEqual(r.error, undefined, "did not finish within " + SHORT + " ms: " + String(r.error));
  assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(0, 2000));
  const mismatches = r.lines.filter((l) => !/^skipped/.test(l));
  return {
    all: r.lines,
    mismatches,
    shown: mismatches.length + " lines: " + mismatches.slice(0, 5).join("\n").slice(0, 1000),
    at: (num) => mismatches.filter((l) => new RegExp("spec-a\\.md:" + num + "(?!\\d)").test(l)),
  };
}

// The second declaration ("other") is valid, so the check runs even when the bounded one is rejected.
function limitDoc(value, stated) {
  return [
    "Cites FR-001.",
    "",
    "<!-- spec-check:limit other = 7 -->",
    "<!-- spec-check:limit cap = " + value + " -->",
    "The cap is " + stated + " here. <!-- spec-check:uses-limit cap -->",
  ];
}

test(LIMIT_TAG + " boundary: a limit value of 100 characters is accepted and compared", () => {
  const value = "v" + "7".repeat(99);
  const same = markerRun(limitDoc(value, value));
  assert.deepStrictEqual(same.mismatches, [], same.shown);
  const off = markerRun(limitDoc(value, "v" + "7".repeat(98) + "8"));
  assert.strictEqual(off.mismatches.length, 1, off.shown);
  assert.strictEqual(off.at(5).length, 1, off.shown);
  assert.match(off.mismatches[0], /numeric-limit/);
  assert.doesNotMatch(off.mismatches[0], /malformed-marker/);
});

test(LIMIT_TAG + " boundary: a limit value of 101 characters is a malformed marker and its use is undeclared", () => {
  const value = "v" + "7".repeat(100);
  const r = markerRun(limitDoc(value, value));
  assert.strictEqual(r.mismatches.length, 2, r.shown);
  assert.strictEqual(r.at(4).length, 1, r.shown);
  assert.match(r.at(4)[0], /malformed-marker/);
  assert.strictEqual(r.at(5).length, 1, r.shown);
  assert.match(r.at(5)[0], /numeric-limit/);
});

// With no valid declaration of the kind, the check is skipped and the use marker gets no line.
test(LIMIT_TAG + " a sole limit declaration of 101 characters: one malformed-marker line, the check skipped as no-marker", () => {
  const value = "v" + "7".repeat(100);
  const r = markerRun([
    "Cites FR-001.",
    "",
    "<!-- spec-check:limit cap = " + value + " -->",
    "The cap is " + value + " here. <!-- spec-check:uses-limit cap -->",
  ]);
  assert.strictEqual(r.mismatches.length, 1, r.shown);
  assert.strictEqual(r.at(3).length, 1, r.shown);
  assert.match(r.mismatches[0], /malformed-marker/);
  assert.ok(r.all.includes("skipped check numeric-limit no-marker"), r.all.join("\n"));
});

// The value must stand as a whole number in the line: a longer number that holds its digits does not match.
["110", "1.10", "10.5", "10,000"].forEach((stated) => {
  test(LIMIT_TAG + " a limit of 10 does not match " + stated + " on the use line", () => {
    const r = markerRun(limitDoc("10", stated));
    assert.strictEqual(r.mismatches.length, 1, stated + ": " + r.shown);
    assert.strictEqual(r.at(5).length, 1, r.shown);
    assert.match(r.mismatches[0], /numeric-limit/);
  });
});

test(LIMIT_TAG + " a limit of 10 matches (10) on the use line", () => {
  const r = markerRun(limitDoc("10", "(10)"));
  assert.deepStrictEqual(r.mismatches, [], r.shown);
});

test(LIMIT_TAG + " two limits whose values share a prefix, used on one line, are each compared with their own value", () => {
  const doc = (stated, names) => [
    "Cites FR-001.",
    "",
    "<!-- spec-check:limit a = 5 -->",
    "<!-- spec-check:limit b = 5 MiB -->",
    "The cap is " + stated + ". " + names.map((name) => "<!-- spec-check:uses-limit " + name + " -->").join(" "),
  ];
  const same = markerRun(doc("5 MiB", ["a", "b"]));
  assert.deepStrictEqual(same.mismatches, [], same.shown);
  const off = markerRun(doc("5 GB", ["a", "b"]));
  assert.strictEqual(off.mismatches.length, 1, off.shown);
  assert.strictEqual(off.at(5).length, 1, off.shown);
  assert.match(off.mismatches[0], /numeric-limit/);
  // The one line belongs to b: a alone matches the same text, and b alone does not.
  const onlyA = markerRun(doc("5 GB", ["a"]));
  assert.deepStrictEqual(onlyA.mismatches, [], onlyA.shown);
  const onlyB = markerRun(doc("5 GB", ["b"]));
  assert.strictEqual(onlyB.mismatches.length, 1, onlyB.shown);
});

function members(count) {
  return Array.from({ length: count }, (unused, k) => "m" + String(k).padStart(3, "0"));
}

function enumDoc(declared, listed) {
  return [
    "Cites FR-001.",
    "",
    "<!-- spec-check:enum other = a -->",
    "<!-- spec-check:enum big = " + declared.join(", ") + " -->",
    listed.map((m) => "`" + m + "`").join(", ") + " <!-- spec-check:uses-enum big -->",
  ];
}

test(ENUM_TAG + " boundary: an enumeration of 500 distinct members is accepted and compared", () => {
  const all = members(500);
  const same = markerRun(enumDoc(all, all));
  assert.deepStrictEqual(same.mismatches, [], same.shown);
  const off = markerRun(enumDoc(all, all.slice(0, 499)));
  assert.strictEqual(off.mismatches.length, 1, off.shown);
  assert.strictEqual(off.at(5).length, 1, off.shown);
  assert.match(off.mismatches[0], /enumeration/);
  assert.doesNotMatch(off.mismatches[0], /malformed-marker/);
});

test(ENUM_TAG + " boundary: an enumeration of 501 distinct members is a malformed marker and its use is undeclared", () => {
  const all = members(501);
  const r = markerRun(enumDoc(all, all));
  assert.strictEqual(r.mismatches.length, 2, r.shown);
  assert.strictEqual(r.at(4).length, 1, r.shown);
  assert.match(r.at(4)[0], /malformed-marker/);
  assert.strictEqual(r.at(5).length, 1, r.shown);
  assert.match(r.at(5)[0], /enumeration/);
});

test(ENUM_TAG + " a sole enumeration declaration of 501 members: one malformed-marker line, the check skipped as no-marker", () => {
  const all = members(501);
  const r = markerRun([
    "Cites FR-001.",
    "",
    "<!-- spec-check:enum big = " + all.join(", ") + " -->",
    all.map((m) => "`" + m + "`").join(", ") + " <!-- spec-check:uses-enum big -->",
  ]);
  assert.strictEqual(r.mismatches.length, 1, r.shown);
  assert.strictEqual(r.at(3).length, 1, r.shown);
  assert.match(r.mismatches[0], /malformed-marker/);
  assert.ok(r.all.includes("skipped check enumeration no-marker"), r.all.join("\n"));
});

test(ENUM_TAG + " a second declaration of the same size with one other member is one mismatch", () => {
  const r = markerRun([
    "Cites FR-001.",
    "",
    "<!-- spec-check:enum v = a, b, c -->",
    "<!-- spec-check:enum v = a, b, d -->",
  ]);
  assert.strictEqual(r.mismatches.length, 1, r.shown);
  assert.strictEqual(r.at(4).length, 1, r.shown);
  assert.match(r.mismatches[0], /enumeration/);
});

// ---------------------------------------------------------------------------
// Inputs of about 1 to 4 MB on which quadratic work does not finish under the short timeout
// ---------------------------------------------------------------------------

// A bold field opening followed by many "):**" closers: a pattern that retries the rest of the line from every
// closer is quadratic, and the carriage return before the last character makes each retry fail at the end.
const CLOSERS = "**A (" + "):**a".repeat(600000) + "\rb";

test(RANGES + " a Markdown set with a line of 600,000 repeated field closers finishes", () => {
  finishes(project({ "FR-NFR-shop.md": md("FR-001") + "\n" + CLOSERS + "\n" }));
});

test(RANGES + " a checked document with a line of 600,000 repeated field closers finishes", () => {
  finishes(project({ "FR-NFR-shop.md": md("FR-001") }), "Cites FR-001.\n\n" + CLOSERS + "\n");
});

// Work per line that reads the current heading costs 200,000 lines times 1.5 MB.
const LONG_HEADING = "## " + "ab ".repeat(500000);

test(RANGES + " a Markdown set with a 1.5 MB section heading above 200,000 short lines finishes", () => {
  const below = "x\n- a\nFR-001\n**Status:** Draft\n**A:** b\n".repeat(40000);
  finishes(project({ "FR-NFR-shop.md": md("FR-001") + "\n" + LONG_HEADING + "\n\n" + below }));
});

test(RANGES + " a checked document with a 1.5 MB section heading above 200,000 short lines finishes", () => {
  const below = "x\n- a\nFR-001\nFR-001 [Decided]\n**A:** b\n".repeat(40000);
  finishes(project({ "requirements-shop.json": json("FR-001") }), LONG_HEADING + "\n\n" + below);
});

// Work per row that reads the whole header costs 50,000 rows times 250,000 columns. The second column is
// Requirement, so the rows reach the column lookup.
const WIDE_HEADER = "| ID | Requirement |" + " c |".repeat(250000) + " Status |\n|---|---|\n";

test(RANGES + " a Markdown set with a table of 250,000 header columns and 50,000 requirement rows finishes", () => {
  const rows = Array.from({ length: 50000 }, (unused, k) => "| FR-" + (10000 + k) + " | x | Draft |").join("\n");
  finishes(project({ "FR-NFR-shop.md": md("FR-001") + "\n" + WIDE_HEADER + rows + "\n" }));
});

test(RANGES + " a checked document with a table of 250,000 header columns and 50,000 requirement rows finishes", () => {
  const rows = "| FR-001 | x | Draft |\n".repeat(50000);
  finishes(project({ "requirements-shop.json": json("FR-001") }), WIDE_HEADER + rows);
});

// Each enumeration document ends with one recurrence that lacks a member. Its single mismatch line shows that the
// markers before it were read and that the run reached the end.
function onlyLastLine(lines) {
  const r = markerRun(lines);
  assert.strictEqual(r.mismatches.length, 1, r.shown);
  assert.strictEqual(r.at(lines.length).length, 1, r.shown);
}

const SHORT_USE = "`a` `b` <!-- spec-check:uses-enum ";

test(ENUM_TAG + " one enumeration declared 40,000 times and used 40,000 times finishes", () => {
  const lines = ["Cites FR-001.", ""]
    .concat(Array(40000).fill("<!-- spec-check:enum v = a, b -->"))
    .concat(Array(40000).fill(SHORT_USE + "v -->"))
    .concat(["`a` <!-- spec-check:uses-enum v -->"]);
  onlyLastLine(lines);
});

test(ENUM_TAG + " 50,000 distinct enumerations, each declared once and used once, finish", () => {
  const names = Array.from({ length: 50000 }, (unused, k) => "n" + String(k).padStart(5, "0"));
  const lines = ["Cites FR-001.", ""]
    .concat(names.map((name) => "<!-- spec-check:enum " + name + " = a, b -->"))
    .concat(names.map((name) => SHORT_USE + name + " -->"))
    .concat(["`a` <!-- spec-check:uses-enum n00000 -->"]);
  onlyLastLine(lines);
});

// Reading the line's code spans again for each marker on it costs 20,000 markers times 40,000 spans. The names
// are distinct, so no marker is dropped as a repeat of another.
test(ENUM_TAG + " 20,000 use markers of distinct names on one line of 40,000 code spans finish", () => {
  const names = Array.from({ length: 20000 }, (unused, k) => "n" + String(k).padStart(5, "0"));
  const spans = "`a` `b` ".repeat(20000);
  const lines = ["Cites FR-001.", ""]
    .concat(names.map((name) => "<!-- spec-check:enum " + name + " = a, b -->"))
    .concat([
      "<!-- spec-check:enum w = a, b, c -->",
      spans + names.map((name) => "<!-- spec-check:uses-enum " + name + " -->").join(""),
      "`a` `b` <!-- spec-check:uses-enum w -->",
    ]);
  onlyLastLine(lines);
});
