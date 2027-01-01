// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Search fallback: fixed-text search, exclusions, short and escaped Known limitations rows, the Root notes
// condition, the doubled terms file of a search outside a step, and one pointer at each /do search.
//
// Sources: specs/spec-orchestration-review-gates.md Requirement 46 (FR-398) and Step 15 of
// docs/task-plans/done/task-plan-editor-search-and-spec-check-20261231-1800.md. The text under test is
// skills/do/references/search-fallback.md and the /do files that point to it. Commands are read from the document
// and run on synthetic projects. AC-N is the position of the scenario under Requirement 46.
//
// Run: node --test tests/skills/search-fallback.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SKILL = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "skills", "do");
const DOC = path.join(SKILL, "references", "search-fallback.md");

function tag(scenario) {
  return "[" + scenario + " | spec-orchestration-review-gates Requirement 46 | FR-398]";
}

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fallback-text-")));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function doc() {
  return fs.readFileSync(DOC, "utf8").replace(/\r\n/g, "\n");
}

function fences(text) {
  const out = [];
  const re = /^[ \t]*```[a-z]*[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
  let m;
  while ((m = re.exec(text))) out.push(m[1].trim());
  return out;
}

function spans(text) {
  const out = [];
  const re = /(``?)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;
  let m;
  while ((m = re.exec(text))) out.push(m[2].trim());
  return out;
}

// Cells of the table row whose first cell starts with `name`.
function cells(name) {
  const line = doc()
    .split("\n")
    .find((l) => l.startsWith("|") && l.split(/(?<!\\)\|/)[1].trim().startsWith(name));
  assert.ok(line, "table row: " + name);
  return line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
}

function command(name, start) {
  const all = spans(cells(name).slice(1).join(" ")).map((s) => s.replace(/\\\|/g, "|"));
  const found = all.find((s) => s.startsWith(start));
  assert.ok(found, "row " + name + " holds a command that starts with " + start + ": " + JSON.stringify(all));
  return found;
}

// The Quoting rule: single quotes, each ' written as '\''.
function esc(value) {
  return value.replace(/'/g, "'\\''");
}

function fill(cmd, values) {
  return Object.keys(values).reduce((out, key) => out.split("<" + key + ">").join(esc(String(values[key]))), cmd);
}

function bash(cmd) {
  const r = childProcess.spawnSync("bash", ["-c", cmd], { cwd: tmp, encoding: "utf8", timeout: 30000 });
  assert.strictEqual(r.error, undefined);
  return { status: r.status, err: String(r.stderr), out: String(r.stdout), lines: String(r.stdout).split("\n").filter(Boolean) };
}

// Runs only the table's programs, with no shell operator outside quotes and no writing or executing find flag.
function sh(cmd) {
  assert.match(cmd, /^(command (grep|find)|test) /, "only the table's programs run: " + cmd);
  const bare = cmd.replace(/'[^']*'/g, "Q").replace(/\\'/g, "Q");
  assert.ok(!/[;&<>`]|\$\(|\|/.test(bare), "no shell operator outside quotes: " + cmd);
  assert.ok(!/-delete\b|-fprint|-ok\b|-exec/.test(cmd), "no writing or executing find flag: " + cmd);
  return bash(cmd);
}

let n = 0;
function project(files) {
  n += 1;
  const root = path.join(tmp, "p" + n);
  fs.mkdirSync(root, { recursive: true });
  Object.keys(files).forEach((rel) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, files[rel]);
  });
  return root;
}

function writeTerms(file, lines) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.map((l) => l + "\n").join(""));
  return file;
}

function scratchTerms(...lines) {
  n += 1;
  return writeTerms(path.join(tmp, "scratch" + n, "terms-4.lst"), lines);
}

function classSearchCommand(root, termsFile, operands, stepId) {
  const cmd = command("Class search", "command grep");
  const tail = "-- '<operand>' '<operand>'";
  assert.ok(cmd.includes(tail), "operand form: " + cmd);
  const filled = cmd.replace(tail, () => "-- " + operands.map((o) => "'" + esc(o) + "'").join(" "));
  return fill(filled, { "terms file": termsFile, "step-id": stepId || "4", root });
}

function relative(root, lines) {
  return lines.map((l) => path.relative(root, l)).sort();
}

// ---------------------------------------------------------------------------
// Fixed text
// ---------------------------------------------------------------------------

test(tag("AC-11 Hostile search term") + " the class search takes regular expression characters in a term as fixed text", () => {
  const root = project({ "literal.md": "a.c [x] ^y$ z*\n", "regexOnly.md": "abc\nx\ny\nzzz\n" });
  const r = sh(classSearchCommand(root, scratchTerms("a.c", "[x]", "^y$", "z*"), [root]));
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(
    r.lines.slice().sort(),
    ["a.c", "[x]", "^y$", "z*"].map((t) => path.join(root, "literal.md") + ":1:" + t).sort()
  );
});

function doubledTerms(plain, doubled) {
  const cmd = fences(doc()).find((b) => b.startsWith("rm -f -- '<crlf terms file>'"));
  assert.ok(cmd, "rule 4 command that makes the doubled terms file");
  const shape = /^rm -f -- '<crlf terms file>' && awk '([^']*)' '<terms file>' > '<crlf terms file>'$/.exec(cmd);
  assert.ok(shape, "command form: " + cmd);
  assert.ok(!/system|getline|[<>|]/.test(shape[1]), "awk runs no program and writes no file: " + shape[1]);
  const r = bash(fill(cmd, { "crlf terms file": doubled, "terms file": plain }));
  assert.strictEqual(r.status, 0, r.err);
  return doubled;
}

test(tag("AC-16 Whole-line feature match in a CRLF file") + " outside a step the doubled terms-run-crlf.lst matches the whole term as fixed text", () => {
  assert.ok(doc().includes("terms-run.lst"), "the plain file outside a step");
  assert.ok(doc().includes("terms-run-crlf.lst"), "the doubled file outside a step");
  const root = project({
    "decisions/a.md": "Feature: a.b\r\n",
    "decisions/b.md": "Feature: axb\n",
    "decisions/c.md": "Feature: a.b-ui\n",
    "decisions/d.md": "Feature: a.b\n",
  });
  const scratch = path.join(root, "scratch");
  const plain = writeTerms(path.join(scratch, "terms-run.lst"), ["Feature: a.b"]);
  const doubled = doubledTerms(plain, path.join(scratch, "terms-run-crlf.lst"));
  const r = sh(fill(command("Records of a feature", "command grep -rl"), { "crlf terms file": doubled, root }));
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(relative(root, r.lines), ["decisions/a.md", "decisions/d.md"]);
});

// ---------------------------------------------------------------------------
// Exclusions
// ---------------------------------------------------------------------------

[
  ["a step", "4", "terms-4.lst"],
  ["a search outside a step", "run", "terms-run.lst"],
].forEach(([label, stepId, name]) => {
  test(tag("AC-17 Terms file inside a searched folder") + " the class search does not name " + name + " for " + label, () => {
    const root = project({ ".agent/review/findings-4-code.md": "CWE-79\n" });
    const file = writeTerms(path.join(root, ".agent/review", name), ["CWE-79"]);
    const operand = [path.join(root, ".agent/review")];
    const r = sh(classSearchCommand(root, file, operand, stepId));
    assert.strictEqual(r.status, 0, r.err);
    assert.deepStrictEqual(r.lines, [path.join(root, ".agent/review/findings-4-code.md") + ":1:CWE-79"]);
  });
});

test(tag("AC-1 Match two folders below a recursive entry") + " the class search leaves out the .git folder", () => {
  const root = project({ "src/a.js": "CWE-79\n", "src/.git/b": "CWE-79\n" });
  const r = sh(classSearchCommand(root, scratchTerms("CWE-79"), [root]));
  assert.deepStrictEqual(r.lines, [path.join(root, "src/a.js") + ":1:CWE-79"]);
});

function globCommand() {
  const found = fences(doc()).find((b) => b.startsWith("command find '<fixed prefix>'"));
  assert.ok(found, "rule 7 glob command");
  return found;
}

// The Writes entry `**/*.js`: each `**/` of the glob becomes `*`.
function listJs(root, cmd) {
  return sh(fill(cmd, { "fixed prefix": root, root, glob: "**/*.js".split("**/").join("*") }));
}

const TOOL_TREE = { "src/a.js": "t1\n", ".agent/b.js": "t1\n", "node_modules/c/d.js": "t1\n" };

test(tag("AC-18 Glob listing skips tool folders") + " the class search over the listed files names only src/a.js", () => {
  const root = project(TOOL_TREE);
  const listed = listJs(root, globCommand());
  assert.strictEqual(listed.status, 0, listed.err);
  const r = sh(classSearchCommand(root, scratchTerms("t1"), listed.lines));
  assert.deepStrictEqual(r.lines, [path.join(root, "src/a.js") + ":1:t1"]);
});

[
  [".agent", [".agent/b.js", "src/a.js"]],
  ["node_modules", ["node_modules/c/d.js", "src/a.js"]],
].forEach(([folder, expected]) => {
  test(tag("AC-18 Glob listing skips tool folders") + " without the " + folder + " pair, as when a Writes entry names it, only that folder comes back", () => {
    const root = project(TOOL_TREE);
    const pair = " -not -path '<root>/" + folder + "/*' -not -path '<root>/*/" + folder + "/*'";
    const cmd = globCommand();
    assert.ok(cmd.includes(pair), "the " + folder + " pair: " + cmd);
    assert.deepStrictEqual(relative(root, listJs(root, cmd.replace(pair, "")).lines), expected);
  });
});

// ---------------------------------------------------------------------------
// Known limitations rows: short rows and escaped bars
// ---------------------------------------------------------------------------

// Runs the document's fixed awk program and returns [lineNumber, cell, ...] for each printed row.
function limitationRows(content) {
  const program = fences(doc()).find((b) => /^awk\s/.test(b) && /Anchor/.test(b));
  assert.ok(program, "the fixed awk program");
  const shape = /^awk '([^']*)' '<file>'$/.exec(program);
  assert.ok(shape, "command form: " + program);
  assert.ok(!/system\s*\(|getline|print[^\n]*>\s*"/.test(shape[1]), "awk runs no program and writes no file");
  const root = project({ "spec.md": content });
  const r = bash(fill(program, { file: path.join(root, "spec.md") }));
  assert.strictEqual(r.status, 0, r.err);
  assert.ok(!/SECRET/.test(r.out), "limitation and reason text stay unprinted: " + r.out);
  return r.lines.map((l) => {
    const m = /^(\d+):\s*(.*)$/.exec(l);
    assert.ok(m, "line number first: " + l);
    return [Number(m[1])].concat(m[2].split("|").map((c) => c.trim()));
  });
}

const HEAD = ["| ID | Class | Anchor | Known limitation | Why accepted |", "|---|---|---|---|---|"];

[
  ["LF", "\n"],
  ["CRLF", "\r\n"],
].forEach(([label, eol]) => {
  test(tag("AC-10 Session without the search tools") + " a " + label + " row with no Anchor cell prints ? for it, and a full row prints its anchor", () => {
    const rows = limitationRows(HEAD.concat("| KL-1 | cls-one | a/b.js | SECRETL | SECRETW |", "| KL-2 | cls-two |", "").join(eol));
    assert.deepStrictEqual(rows, [
      [3, "KL-1", "cls-one", "a/b.js"],
      [4, "KL-2", "cls-two", "?"],
    ]);
  });
});

test(tag("AC-10 Session without the search tools") + " a short row in a table without an Anchor column gets no third cell", () => {
  const rows = limitationRows(["| ID | Class | Known limitation |", "|---|---|---|", "| KL-3 | cls |", ""].join("\n"));
  assert.deepStrictEqual(rows, [[3, "KL-3", "cls"]]);
});

test(tag("AC-19 Escaped bar in a known limitations cell") + " a\\|b prints as a?b and does not shift the Anchor cell", () => {
  const rows = limitationRows(HEAD.concat("| KL-1 | a\\|b | x.js | SECRET\\|L | SECRETW |", "").join("\n"));
  assert.deepStrictEqual(rows, [[3, "KL-1", "a?b", "x.js"]]);
});

// ---------------------------------------------------------------------------
// Root notes
// ---------------------------------------------------------------------------

test(tag("AC-10 Session without the search tools") + " the Root notes row counts only after test -f and reads an absent file as 0", () => {
  const row = cells("Root notes");
  assert.match(row[1], /only when `test -f '<file>'` exits 0/i);
  assert.ok(row[1].indexOf("test -f") < row[1].indexOf("command grep"), "the condition comes first: " + row[1]);
  assert.strictEqual(row[2], "A count; an absent file counts as 0");

  const root = project({ "CLAUDE.md": "# Notes\r\n## Other\r\n", "AGENTS.md": "## Other\n" });
  const exists = (name) => sh(fill(command("Root notes", "test -f"), { file: path.join(root, name) })).status;
  const count = (name) =>
    sh(fill(command("Root notes", "command grep"), { "title pattern": "^# Notes[[:space:]]*$", file: path.join(root, name) })).lines;
  assert.strictEqual(exists("gone.md"), 1);
  assert.strictEqual(exists("CLAUDE.md"), 0);
  assert.deepStrictEqual(count("CLAUDE.md"), ["1"]);
  assert.deepStrictEqual(count("AGENTS.md"), ["0"]);
});

// ---------------------------------------------------------------------------
// One pointer at each search
// ---------------------------------------------------------------------------

// Each entry: the table row the pointer names, and the wording of the search it belongs to.
const SEARCHES = {
  "SKILL.md": [
    ["Document discovery", /\*\*Search\*\* for documents with Glob/],
    ["Plugin and agent discovery", /scan installed plugins/],
    ["Steering files of the change check", /list the existing files with the Glob tool/],
    ["Known limitations rows at DocSignOff", /content-mode Grep/],
  ],
  "references/decision-records.md": [
    ["Decision layout and next number", /Check with Glob/],
    ["Decision layout and next number", /Find it with Glob on/],
    ["Records of a feature", /Grep the legacy log for the line `Feature:/],
    ["Root notes", /run a Grep with output mode `count`/],
  ],
  "references/dispatch.md": [
    ["Folder expansion for the revision digest", /expanded to its files with the Glob tool/],
    ["Findings and diff files before removal", /lists the files with Glob/],
  ],
  "references/fix-phase-rules.md": [["Class search (FR-379)", /uses the Grep tool only/]],
  "references/pr-review-flow.md": [["Checklist identifiers", /identifier lookup/]],
  "references/review-protocol.md": [
    ["Acceptance-criterion references", /found by line number with Grep/],
    ["Checklist identifiers", /runs the Grep tool in content mode/],
  ],
  "references/routing-with-discovery.md": [["Plugin and agent discovery", /Discovery happens once per `\/do` invocation/]],
};

// The text between headings, with `#` lines inside code fences read as text.
function sections(text) {
  const out = [""];
  let inFence = false;
  text.split(/\r?\n/).forEach((line) => {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^#{1,6}\s/.test(line)) out.push("");
    out[out.length - 1] += line + "\n";
  });
  return out;
}

Object.keys(SEARCHES).forEach((rel) => {
  const sites = SEARCHES[rel];
  const link = rel === "SKILL.md" ? "references/search-fallback.md" : "search-fallback.md";
  const pointer = (row) => 'the "' + row + '" row of [search-fallback.md](' + link + ")";

  test(tag("AC-20 Regression tests") + " " + rel + " holds one pointer for each of its " + sites.length + " searches", () => {
    const text = fs.readFileSync(path.join(SKILL, rel), "utf8");
    assert.strictEqual(text.split("](" + link).length - 1, sites.length, rel + " pointer count");
    sites.forEach(([row, search]) => {
      const here = sections(text).filter((s) => search.test(s));
      assert.strictEqual(here.length, 1, rel + ": one section holds the search " + search);
      const expected = sites.filter(([r, s]) => r === row && s.test(here[0])).length;
      assert.strictEqual(here[0].split(pointer(row)).length - 1, expected, rel + ": pointer to the " + row + " row beside " + search);
    });
  });
});
