// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Runs the fallback commands that skills/do/references/search-fallback.md states, on a synthetic project, with
// `command grep` and `command find`.
//
// Sources: specs/spec-orchestration-review-gates.md Requirement 46 (rules 1 to 7, the table, and its scenarios);
// FR-398, FR-379; developer notes (a) and (b) of Steps 3 and 4 of the 1.20.1 task plan.
// Each command is read from the document: table rows by row name, the others from its fenced blocks. Before a
// command runs, a guard refuses any program or operator the document does not use for it.
//
// Run: node --test tests/skills/search-fallback-commands.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DOC = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "skills", "do", "references", "search-fallback.md");

function tag(scenario) {
  return "[" + scenario + " | spec-orchestration-review-gates Requirement 46 | FR-398]";
}

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fallback-")));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function doc() {
  return fs.readFileSync(DOC, "utf8");
}

// Contents of the fenced blocks, which may be indented inside a list item.
function fences(text) {
  const out = [];
  const re = /^[ \t]*```[a-z]*[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
  let m;
  while ((m = re.exec(text))) out.push(m[1].trim());
  return out;
}

// Code spans of a text, single or double backticks.
function spans(text) {
  const out = [];
  const re = /(``?)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;
  let m;
  while ((m = re.exec(text))) out.push(m[2].trim());
  return out;
}

function row(name) {
  const line = doc()
    .split(/\r?\n/)
    .find((l) => l.startsWith("|") && l.split(/(?<!\\)\|/)[1].trim().startsWith(name));
  assert.ok(line, "table row: " + name);
  return spans(line.split(/(?<!\\)\|/).slice(2).join("|")).map((s) => s.replace(/\\\|/g, "|"));
}

function command(name, start) {
  const found = row(name).find((s) => s.startsWith(start));
  assert.ok(found, "row " + name + " holds a command that starts with " + start + ": " + JSON.stringify(row(name)));
  return found;
}

// The Quoting rule: single quotes, each ' written as '\''.
function esc(value) {
  return value.replace(/'/g, "'\\''");
}

function fill(cmd, values) {
  let out = cmd;
  Object.keys(values).forEach((key) => {
    out = out.split("<" + key + ">").join(esc(String(values[key])));
  });
  return out;
}

function bash(cmd) {
  const r = childProcess.spawnSync("bash", ["-c", cmd], { cwd: tmp, encoding: "utf8", timeout: 30000 });
  assert.strictEqual(r.error, undefined);
  return { status: r.status, out: String(r.stdout), err: String(r.stderr), lines: String(r.stdout).split("\n").filter(Boolean) };
}

function sh(cmd) {
  assert.match(cmd, /^(command (grep|find)|test|awk) /, "only the table's programs run: " + cmd);
  const bare = cmd.replace(/'[^']*'/g, "Q").replace(/\\'/g, "Q");
  assert.ok(!/[;&<>`]|\$\(|\|/.test(bare), "no shell operator outside quotes: " + cmd);
  assert.ok(!/-delete\b|-fprint|-ok\b|-execdir|-exec(?! ls -td )/.test(cmd), "no writing or executing find flag: " + cmd);
  assert.ok(!(cmd.startsWith("awk") && /system\s*\(|getline|print[^\n]*>\s*"/.test(cmd)), "awk runs no program: " + cmd);
  return bash(cmd);
}

let n = 0;
function project(files, name) {
  n += 1;
  const root = path.join(tmp, name || "p" + n);
  fs.mkdirSync(root, { recursive: true });
  Object.keys(files).forEach((rel) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, files[rel]);
  });
  return root;
}

function terms(...lines) {
  n += 1;
  const file = path.join(tmp, "terms-" + n + ".lst");
  fs.writeFileSync(file, lines.join("\n") + "\n");
  return file;
}

// The doubled terms file of rule 4, made with the document's own command. Its shape is checked before it runs:
// remove the target, then one awk program from the plain file into the target.
function crlfTerms(...lines) {
  const cmd = fences(doc()).find((b) => b.startsWith("rm -f -- '<crlf terms file>'"));
  assert.ok(cmd, "rule 4 command that makes the doubled terms file");
  const shape = /^rm -f -- '<crlf terms file>' && awk '([^']*)' '<terms file>' > '<crlf terms file>'$/.exec(cmd);
  assert.ok(shape, "command form: " + cmd);
  assert.ok(!/system|getline|[<>|]/.test(shape[1]), "awk runs no program and writes no file: " + shape[1]);
  const plain = terms(...lines);
  const doubled = plain.replace(/\.lst$/, "-crlf.lst");
  const r = bash(fill(cmd, { "crlf terms file": doubled, "terms file": plain }));
  assert.strictEqual(r.status, 0, r.err);
  assert.strictEqual(fs.readFileSync(doubled, "utf8"), lines.map((l) => l + "\n" + l + "\r\n").join(""));
  return doubled;
}

function noCr(lines) {
  return lines.map((l) => l.replace(/\r$/, ""));
}

function classSearch(root, termsFile, operands, extraFlags) {
  const cmd = command("Class search", "command grep");
  const tail = "-- '<operand>' '<operand>'";
  assert.ok(cmd.includes(tail), "operand form: " + cmd);
  let filled = cmd.replace(tail, () => "-- " + operands.map((o) => "'" + esc(o) + "'").join(" "));
  if (extraFlags) filled = filled.replace("command grep ", "command grep " + extraFlags + " ");
  return sh(fill(filled, { "terms file": termsFile, root }));
}

function globCommand() {
  const found = fences(doc()).find((b) => b.startsWith("command find '<fixed prefix>'"));
  assert.ok(found, "rule 7 glob command");
  return found;
}

test(tag("AC-1 Match two folders below a recursive entry") + " the class search names a deep file with its line and term", () => {
  const root = project({ "hooks/lib/deep/a.js": "one\nCWE-79 here\n", "hooks/b.js": "nothing\n" });
  const r = classSearch(root, terms("CWE-79"), [path.join(root, "hooks")]);
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(r.lines, [path.join(root, "hooks/lib/deep/a.js") + ":2:CWE-79"]);
});

test(tag("AC-3 Glob with two recursive parts") + " the glob command finds a match with and without a folder at each recursive part, and the drop rule covers the extra path", () => {
  const root = project({
    "src/lib/x/a.js": "t\n",
    "src/x/lib/b.js": "t\n",
    "src/mylib/c.js": "t\n",
    "src/.git/lib/d.js": "t\n",
  });
  const glob = "src/**/lib/**/*.js".split("**/").join("*");
  const r = sh(fill(globCommand(), { "fixed prefix": path.join(root, "src"), root, glob }));
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(
    r.lines.slice().sort(),
    ["src/lib/x/a.js", "src/mylib/c.js", "src/x/lib/b.js"].map((f) => path.join(root, f))
  );
  // src/mylib/c.js does not match the Writes glob; the document's rule removes it after the command.
  assert.match(doc(), /`\/do` drops a printed path that the Writes glob does not match/);
});

test(tag("AC-4 Project entry, task plan note b") + " the glob command leaves out .agent and node_modules at the root and below it", () => {
  const root = project({
    "src/a.js": "t\n",
    ".agent/b.js": "t\n",
    "src/.agent/c.js": "t\n",
    "node_modules/d.js": "t\n",
    "src/node_modules/e.js": "t\n",
  });
  const r = sh(fill(globCommand(), { "fixed prefix": root, root, glob: "*.js" }));
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(r.lines, [path.join(root, "src/a.js")]);
});

test(tag("AC-4 Project entry") + " the added exclude flags leave .agent and node_modules out", () => {
  const root = project({ "src/a.js": "t1\n", ".agent/review/b.md": "t1\n", "node_modules/c/d.js": "t1\n" });
  const file = terms("t1");
  const r = classSearch(root, file, [root], "--exclude-dir=.agent --exclude-dir=node_modules");
  assert.deepStrictEqual(r.lines, [path.join(root, "src/a.js") + ":1:t1"]);
  const all = classSearch(root, file, [root], "--exclude-dir=node_modules");
  assert.ok(all.out.includes(".agent/review/b.md"), all.out);
});

test(tag("AC-5 Entry that exists as written") + " a path with glob characters is read as written", () => {
  const root = project({ "app/[id]/page.js": "t3\n" });
  const r = classSearch(root, terms("t3"), [path.join(root, "app/[id]/page.js")]);
  assert.deepStrictEqual(r.lines, [path.join(root, "app/[id]/page.js") + ":1:t3"]);
});

test(tag("AC-11 Hostile search term") + " a hostile term is matched as fixed text and runs nothing", () => {
  const hostile = "'; touch PWNED; $(touch PWNED2)";
  const root = project({ "a.md": "x " + hostile + " y\n" });
  const r = classSearch(root, terms(hostile), [root]);
  assert.strictEqual(r.status, 0, r.err);
  assert.strictEqual(r.lines.length, 1, r.out);
  assert.ok(!fs.existsSync(path.join(tmp, "PWNED")) && !fs.existsSync(path.join(tmp, "PWNED2")));
});

test(tag("AC-13 Git-ignored path") + " the listing before removal names a findings file under an ignored folder", () => {
  const root = project({
    ".gitignore": ".agent/\n",
    ".git/HEAD": "ref: refs/heads/main\n",
    ".agent/review/findings-4-code.md": "f\n",
    ".agent/review/diff-4-code.diff": "d\n",
    ".agent/review/findings-5-code.md": "other\n",
  });
  const r = sh(fill(command("Findings and diff files", "command find"), { root, "step-id": "4" }));
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(r.lines.map((l) => path.basename(l)).sort(), ["diff-4-code.diff", "findings-4-code.md"]);
});

test(tag("AC-14 Root path with a quote") + " a project folder with a quote and a space is read", () => {
  const root = project({ "a.md": "t2\n" }, "it's here");
  const r = classSearch(root, terms("t2"), [root]);
  assert.strictEqual(r.status, 0, r.err);
  assert.deepStrictEqual(r.lines, [path.join(root, "a.md") + ":1:t2"]);
});

test(tag("AC-15 Search error is not no match") + " the class search exits 1 for no match and 2 or above for a missing operand", () => {
  const root = project({ "a.md": "nothing\n" });
  assert.strictEqual(classSearch(root, terms("absent"), [root]).status, 1);
  assert.ok(classSearch(root, terms("absent"), [path.join(root, "gone")]).status >= 2);
});

function listCommand() {
  const cmd = command("Records of a feature", "command grep -rl");
  assert.match(cmd, /^command grep -[a-zA-Z]*x/, cmd);
  return cmd;
}

function legacyCommand() {
  const cmd = command("Records of a feature", "command grep -no");
  assert.match(cmd, /^command grep -[a-zA-Z]*x/, cmd);
  return cmd;
}

[
  ["LF", "\n"],
  ["CRLF", "\r\n"],
].forEach(([label, eol]) => {
  test(tag("AC-7 Legacy log with entries of two features, task plan note b") + " both Feature searches take whole " + label + " lines, so a longer slug is not a match", () => {
    const text = (...lines) => lines.join(eol) + eol;
    const root = project({
      "decisions/a.md": text("# A", "", "Feature: pay", "Class: KL-1", "Reason: secret text"),
      "decisions/b.md": text("# B", "", "Feature: payments"),
      "DECISIONS.md": text("## 2026-01-01: One", "Feature: payments"),
    });
    const values = { "crlf terms file": crlfTerms("Feature: pay"), root };
    const list = sh(fill(listCommand(), values));
    assert.deepStrictEqual(list.lines, [path.join(root, "decisions/a.md")]);
    const fields = sh(fill(command("Records of a feature", "command grep -nE"), { file: list.lines[0], root }));
    assert.deepStrictEqual(noCr(fields.lines), ["3:Feature: pay", "4:Class: KL-1"]);
    assert.strictEqual(sh(fill(legacyCommand(), values)).status, 1);
  });

  test(tag("AC-7 Legacy log with entries of two features") + " only the matched entry's heading and field lines of a " + label + " log are printed", () => {
    const root = project({
      "DECISIONS.md": [
        "## 2026-01-01: Mine",
        "Feature: pay",
        "Class: KL-1",
        "Reason: mine secret",
        "## 2026-01-02: Theirs",
        "Feature: ship",
        "Class: KL-2",
        "Reason: theirs secret",
        "",
      ].join(eol),
    });
    const values = { root, "crlf terms file": crlfTerms("Feature: pay") };
    const matched = sh(fill(legacyCommand(), values));
    assert.deepStrictEqual(noCr(matched.lines), ["2:Feature: pay"]);
    const heads = sh(fill(command("Records of a feature", "command grep -noE"), values));
    assert.deepStrictEqual(heads.lines.map((l) => Number(l.split(":")[0])), [1, 5]);
    const awk = command("Records of a feature", "awk ");
    const first = sh(fill(awk, { root, A: 1, B: 4 }));
    assert.deepStrictEqual(noCr(first.lines), ["## 2026-01-01: Mine", "Feature: pay", "Class: KL-1"]);
    const last = sh(fill(awk.replace("NR<=<B> && ", ""), { root, A: 5 }));
    assert.deepStrictEqual(noCr(last.lines), ["## 2026-01-02: Theirs", "Feature: ship", "Class: KL-2"]);
  });
});

test(tag("AC-9 Newest documents across folders") + " one command orders the requirements of both folders newest first", () => {
  const files = {};
  const older = [];
  const newer = [];
  for (let i = 10; i < 25; i++) {
    older.push("docs/requirements/FR-NFR-o" + i + ".md");
    newer.push("BRD-n" + i + ".md");
  }
  older.concat(newer).forEach((f) => (files[f] = "x\n"));
  const root = project(files);
  older.concat(newer).forEach((rel, i) => {
    const t = new Date(Date.UTC(2026, 0, 1, 0, i));
    fs.utimesSync(path.join(root, rel), t, t);
  });
  const r = sh(fill(command("Document discovery", "command find '<root>/docs/requirements'"), { root }));
  assert.strictEqual(r.status, 0, r.err);
  const expected = newer.slice().reverse().concat(older.slice().reverse().slice(0, 5));
  assert.deepStrictEqual(r.lines.slice(0, 20), expected.map((f) => path.join(root, f)));
});

test(tag("AC-10 Session without the search tools") + " the decision, checklist, spec-reference, steering, spec-discovery, digest, and root-note rows run", () => {
  const root = project({
    "decisions/index.md": "i\n",
    "decisions/20260101-01-a.md": "a\n",
    "check.md": "| ID | Text |\n| SEC-01 | hidden text |\n",
    "specs/spec-a.md": "### Scenario: One\nbody\n**Requirement refs:** FR-001\n",
    "pkg/specs/spec-b.md": "b\n",
    ".claude/settings.json": "{}\n",
    "folder/.git/HEAD": "h\n",
    "folder/x/y.txt": "y\n",
    "CLAUDE.md": "# Notes  \n## Other\n",
  });
  assert.strictEqual(sh(fill(command("Decision layout", "test -f"), { root })).status, 0);
  const next = sh(fill(command("Decision layout", "command find"), { root, YYYYMMDD: "20260101" }));
  assert.deepStrictEqual(next.lines, [path.join(root, "decisions/20260101-01-a.md")]);
  const ids = sh(fill(command("Checklist identifiers", "command grep"), { checklist: path.join(root, "check.md") }));
  assert.match(ids.out, /SEC-01/);
  assert.ok(!ids.out.includes("hidden"), ids.out);
  const refs = sh(fill(command("Acceptance-criterion references", "command grep"), { spec: path.join(root, "specs/spec-a.md") }));
  assert.deepStrictEqual(refs.lines.map((l) => l.split(":")[0]), ["1", "3"]);
  const steer = sh(fill(command("Steering files", "command find"), { root }));
  assert.deepStrictEqual(steer.lines, [path.join(root, ".claude/settings.json")]);
  const specs = sh(fill(command("Document discovery", "command find '<root>' -mindepth"), { root }));
  assert.deepStrictEqual(specs.lines.sort(), [path.join(root, "pkg/specs/spec-b.md"), path.join(root, "specs/spec-a.md")]);
  const digest = sh(fill(command("Folder expansion", "command find"), { folder: path.join(root, "folder") }));
  assert.deepStrictEqual(digest.lines, [path.join(root, "folder/x/y.txt")]);
  const count = sh(
    fill(command("Root notes", "command grep"), { "title pattern": "^# Notes[[:space:]]*$", file: path.join(root, "CLAUDE.md") })
  );
  assert.deepStrictEqual(count.lines, ["1"]);
});

test(tag("AC-10 Session without the search tools") + " the plugin and agent discovery row lists skill and agent files", () => {
  const plugins = project({ "p/skills/s/SKILL.md": "s\n", "p/agents/a.md": "a\n", "p/readme.md": "r\n" });
  const base = command("Plugin and agent discovery", "command find");
  [
    [command("Plugin and agent discovery", "-path '*/skills/"), "p/skills/s/SKILL.md"],
    [command("Plugin and agent discovery", "-path '*/agents/"), "p/agents/a.md"],
  ].forEach(([filter, expected]) => {
    const r = sh(fill(base + " " + filter, { "plugins folder": plugins }));
    assert.deepStrictEqual(r.lines, [path.join(plugins, expected)]);
  });
});

test(tag("AC-10 Session without the search tools") + " the known-limitations awk program prints ids, classes, and anchors, never the limitation or reason text", () => {
  const program = fences(doc()).find((b) => /^awk\s/.test(b) && /Anchor/.test(b));
  assert.ok(program, "search-fallback.md states the fixed awk program");
  const root = project({
    "spec.md": [
      "| ID | Class | Anchor | Known limitation | Why accepted |",
      "|---|---|---|---|---|",
      "| KL-1 | cls-one | a/b.js | SECRETLIMIT | SECRETWHY |",
      "",
      "| ID | Class | Known limitation |",
      "|---|---|---|",
      "| KL-2 | cls-two | SECRETTHIRD |",
      "",
    ].join("\n"),
  });
  const file = path.join(root, "spec.md");
  const r = sh(program.replace(/'<[^<>']+>'/g, () => "'" + file + "'"));
  assert.strictEqual(r.status, 0, r.err);
  ["KL-1", "cls-one", "a/b.js", "KL-2", "cls-two"].forEach((token) => assert.ok(r.out.includes(token), token + ": " + r.out));
  assert.ok(!/SECRET/.test(r.out), r.out);
});
