// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for plugins/assist-plugin/scripts/migrate-decisions.js, the index-and-extract generator
// of the per-decision DECISIONS.md layout (task plan docs/task-plans/task-plan-do-chain-cost-fixes-20261213.md,
// Steps 16, 18, and 25).
//
// Sources: specs/spec-decisions-layout.md (Requirements: The legacy log is frozen and byte-identical; The index lists
// every decision file and is regenerated; The migration is generated from the frozen log and run by the orchestrator
// or the user; the Decision-id format), specs/design-decisions-layout.md (entry split, id and slug derivation,
// per-decision file format, index generation, idempotence), the requirements FR-327, FR-328, NFR-047, and the
// documented command line of the script:
//   migrate-decisions.js plan    --root DIR [--source FILE]   print the mapping table; write nothing
//   migrate-decisions.js extract --root DIR [--source FILE]   write per-decision files and the index
//   migrate-decisions.js index   --root DIR                   regenerate decisions/index.md only
//   migrate-decisions.js verify-frozen --root DIR <git-ref>   exit 0 when DECISIONS.md equals <git-ref>
// Exit codes: 0 ok, 1 verify-frozen found a difference, 2 usage or operational error. The script's logic is never
// read; it runs as a child process.
//
// Fixtures: every log, every decisions/ directory, and the one throwaway git repository are built inside a temporary
// directory by this test process. The repository's own DECISIONS.md and decisions/ are never touched. The extract
// tests name the log with --source and give the temporary directory as --root. The legacy heading form of a dated
// entry is `## YYYY-MM-DD: <heading>`, the form of the repository's frozen log.
//
// Traceability format: [AC-N | spec file Requirement | FR/NFR ids]. The spec carries no SPEC-NNN id, so it is cited
// by file name. AC-N is the position of the Scenario inside its Requirement in the spec. A case with no Scenario of
// its own carries the Requirement name in place of an AC number.
//
// Run: node --test tests/scripts/migrate-decisions.test.js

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
const SCRIPT = path.join(PLUGIN, "scripts", "migrate-decisions.js");

const SPEC = "spec-decisions-layout.md";
const R_FROZEN = SPEC + " Requirement: The legacy log is frozen and byte-identical";
const R_INDEX = SPEC + " Requirement: The index lists every decision file and is regenerated";
const R_MIGRATE = SPEC + " Requirement: The migration is generated from the frozen log and run by the orchestrator or the user";
const ID_FORMAT = SPEC + " Decision-id format";

const GIT_ENV = (function () {
  const env = Object.assign({}, process.env);
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  delete env.GIT_INDEX_FILE;
  return Object.assign(env, {
    GIT_CONFIG_GLOBAL: os.devNull,
    GIT_CONFIG_SYSTEM: os.devNull,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CEILING_DIRECTORIES: os.tmpdir(),
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  });
})();

const GIT_PROBE = childProcess.spawnSync("git", ["--version"], { encoding: "utf8", env: GIT_ENV });
const GIT_SKIP = GIT_PROBE.status === 0 ? false : "git is not on PATH, so verify-frozen cannot run";

const tmpDirs = [];
function makeTmp(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix || "migdec-")));
  tmpDirs.push(dir);
  return dir;
}
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

function migrate(args, cwd) {
  const r = childProcess.spawnSync(process.execPath, [SCRIPT].concat(args), {
    encoding: "utf8",
    cwd: cwd || os.tmpdir(),
    env: GIT_ENV,
    timeout: 30000,
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

function git(args, cwd) {
  const r = childProcess.spawnSync("git", ["-c", "commit.gpgsign=false"].concat(args), {
    encoding: "utf8",
    cwd: cwd,
    env: GIT_ENV,
  });
  assert.strictEqual(r.status, 0, "git " + args.join(" ") + " failed: " + r.stderr);
  return r.stdout.trim();
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

// A frozen log with a title, a preamble, and three dated entries. The first two share a date. Two blank lines follow
// the second entry. The third heading carries punctuation.
const MAIN_LOG = [
  "# Decisions",
  "",
  "Preamble text that belongs to no entry.",
  "",
  "## 2026-12-13: Task-planner Edit tool",
  "Decision: grant the Edit tool to task-planner.",
  "Reason: hunks stay small.",
  "",
  "## 2026-12-13: Prose hooks skip docs/tts",
  "Decision: skip the prose hooks under docs/tts.",
  "",
  "",
  "## 2026-12-14: Third entry, with punctuation!",
  "- bullet one",
  "- bullet two",
  "",
].join("\n");

const MAIN_IDS = [
  "20261213-01-task-planner-edit-tool",
  "20261213-02-prose-hooks-skip-docs-tts",
  "20261214-01-third-entry-with-punctuation",
];

const HEADING = /^## (\d{4})-(\d{2})-(\d{2}): (.+?)\s*$/;

// The test's own reading of a fixture: for each dated heading, its 1-based start line, the line of its last non-blank
// line, the line before the next heading, and its text from the heading to its last non-blank line.
function expectedEntries(logText) {
  const lines = logText.split("\n");
  const starts = [];
  lines.forEach((l, i) => {
    if (HEADING.test(l)) starts.push(i + 1);
  });
  return starts.map((start, n) => {
    const nextStart = n + 1 < starts.length ? starts[n + 1] : lines.length + 1;
    let lastNonBlank = start;
    for (let ln = start; ln < nextStart; ln += 1) {
      if (lines[ln - 1].trim() !== "") lastNonBlank = ln;
    }
    const m = HEADING.exec(lines[start - 1]);
    return {
      start: start,
      lastNonBlank: lastNonBlank,
      beforeNext: nextStart - 1,
      heading: m[4],
      date: m[1] + m[2] + m[3],
      text: lines.slice(start - 1, lastNonBlank).join("\n"),
    };
  });
}

// A root directory that holds the log as legacy-log.md (named by --source) and nothing else.
function makeRoot(logText) {
  const root = makeTmp();
  const source = path.join(root, "legacy-log.md");
  fs.writeFileSync(source, logText);
  return { root: root, source: source, decisions: path.join(root, "decisions") };
}

function extract(fx) {
  return migrate(["extract", "--root", fx.root, "--source", fx.source]);
}

function decisionFiles(fx) {
  return fs
    .readdirSync(fx.decisions)
    .filter((n) => n !== "index.md")
    .sort();
}

function indexRows(fx) {
  return fs
    .readFileSync(path.join(fx.decisions, "index.md"), "utf8")
    .split("\n")
    .filter((l) => l.trim().charAt(0) === "|" && /\d{8}-\d{2}-/.test(l));
}

function sourceRange(content) {
  const m = /^Source: DECISIONS\.md:(\d+)-(\d+)[ \t]*$/m.exec(content);
  return m ? { a: Number(m[1]), b: Number(m[2]), raw: m[0] } : null;
}

// ---------------------------------------------------------------------------------------------------------------
// N entries become N files with the YYYYMMDD-NN-slug id
// ---------------------------------------------------------------------------------------------------------------

test("N dated entries become N per-decision files named by the YYYYMMDD-NN-slug id [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  const res = extract(fx);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(decisionFiles(fx), MAIN_IDS.map((id) => id + ".md"));
});

test("the id numbers entries of one date from 01 and restarts at 01 on a new date [AC-1 | " + ID_FORMAT + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const names = decisionFiles(fx);
  assert.ok(names.indexOf("20261213-01-task-planner-edit-tool.md") !== -1);
  assert.ok(names.indexOf("20261213-02-prose-hooks-skip-docs-tts.md") !== -1);
  assert.ok(names.indexOf("20261214-01-third-entry-with-punctuation.md") !== -1);
});

test("a one-entry log yields one file [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  // Boundary: N = 1.
  const fx = makeRoot("# Decisions\n\n## 2026-01-02: Only entry\nBody.\n");
  assert.strictEqual(extract(fx).status, 0);
  assert.deepStrictEqual(decisionFiles(fx), ["20260102-01-only-entry.md"]);
  assert.strictEqual(indexRows(fx).length, 1);
});

test("twelve entries on one date take two-digit sequence numbers 01 to 12 [AC-1 | " + ID_FORMAT + " | FR-327]", () => {
  // Boundary: NN crosses 09 to 10 and stays two digits.
  const parts = ["# Decisions", ""];
  const expected = [];
  for (let n = 1; n <= 12; n += 1) {
    parts.push("## 2026-03-04: Entry " + n, "Body " + n + ".", "");
    expected.push("20260304-" + (n < 10 ? "0" : "") + n + "-entry-" + n + ".md");
  }
  const fx = makeRoot(parts.join("\n"));
  assert.strictEqual(extract(fx).status, 0);
  assert.deepStrictEqual(decisionFiles(fx), expected.slice().sort());
  assert.strictEqual(indexRows(fx).length, 12);
});

test("the title and preamble before the first dated heading do not become an entry [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  assert.strictEqual(decisionFiles(fx).length, 3);
  decisionFiles(fx).forEach((name) => {
    assert.ok(fs.readFileSync(path.join(fx.decisions, name), "utf8").indexOf("Preamble text that belongs to no entry.") === -1, name);
  });
});

test("a long heading yields a lowercase kebab-case slug with no doubled or edge hyphens [AC-1 | " + ID_FORMAT + " | FR-327]", () => {
  const longHeading = "Adopt a very long and winding decision heading " + "with many words ".repeat(12) + "ending here";
  const fx = makeRoot("## 2026-05-06: " + longHeading + "\nBody.\n");
  assert.strictEqual(extract(fx).status, 0);
  const names = decisionFiles(fx);
  assert.strictEqual(names.length, 1);
  assert.ok(/^20260506-01-[a-z0-9]+(-[a-z0-9]+)*\.md$/.test(names[0]), names[0]);
  assert.ok(names[0].indexOf("20260506-01-adopt-a-very-long") === 0, names[0]);
  assert.ok(names[0].length <= 255, "file name fits a file system limit");
});

test("a heading with shell and path metacharacters yields a safe file name inside decisions/ [AC-1 | " + ID_FORMAT + " | FR-327]", () => {
  // Security-adjacent: path traversal and shell metacharacters in a heading must not reach the file name.
  const fx = makeRoot("## 2026-07-08: ../../escape; rm -rf $(x) `y` | z\nBody.\n");
  const res = extract(fx);
  assert.strictEqual(res.status, 0, res.stderr);
  const names = decisionFiles(fx);
  assert.strictEqual(names.length, 1);
  assert.ok(/^20260708-01-[a-z0-9-]+\.md$/.test(names[0]), names[0]);
  assert.ok(!fs.existsSync(path.join(fx.root, "..", "escape")));
  assert.deepStrictEqual(fs.readdirSync(fx.root).sort(), ["decisions", "legacy-log.md"]);
});

// ---------------------------------------------------------------------------------------------------------------
// Preserved text and Source header
// ---------------------------------------------------------------------------------------------------------------

test("each file preserves the entry text verbatim [AC-3 | " + R_MIGRATE + " | FR-327, NFR-047]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const entries = expectedEntries(MAIN_LOG);
  assert.strictEqual(entries.length, 3);
  entries.forEach((entry, i) => {
    const content = fs.readFileSync(path.join(fx.decisions, MAIN_IDS[i] + ".md"), "utf8");
    assert.ok(content.indexOf(entry.text) !== -1, MAIN_IDS[i] + " holds the entry text:\n" + entry.text + "\n--- got ---\n" + content);
  });
});

test("each file starts with a heading line and carries a Source: DECISIONS.md:A-B header for its line range [AC-3 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  expectedEntries(MAIN_LOG).forEach((entry, i) => {
    const content = fs.readFileSync(path.join(fx.decisions, MAIN_IDS[i] + ".md"), "utf8");
    assert.ok(/^# \S/.test(content), "first line is a level-1 heading: " + content.split("\n")[0]);
    assert.ok(content.split("\n")[0].indexOf(entry.heading) !== -1, "the heading line names the decision");
    const range = sourceRange(content);
    assert.ok(range, "Source header present in " + MAIN_IDS[i]);
    assert.strictEqual(range.a, entry.start, "range starts at the entry heading line");
    assert.ok(range.b >= entry.lastNonBlank && range.b <= entry.beforeNext, "range ends within " + entry.lastNonBlank + ".." + entry.beforeNext + ", got " + range.b);
  });
});

test("the Source header precedes the preserved entry text [AC-3 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const entry = expectedEntries(MAIN_LOG)[0];
  const content = fs.readFileSync(path.join(fx.decisions, MAIN_IDS[0] + ".md"), "utf8");
  assert.ok(content.indexOf("Source: DECISIONS.md:") < content.indexOf(entry.text));
});

test("the entry that sits at lines 5 to 7 of the log reads Source: DECISIONS.md:5-7 [AC-3 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const content = fs.readFileSync(path.join(fx.decisions, MAIN_IDS[0] + ".md"), "utf8");
  // Lines 5 to 7 of MAIN_LOG hold the first entry; line 8 is blank. The range names the cited lines.
  assert.ok(/^Source: DECISIONS\.md:5-[78][ \t]*$/m.test(content), content);
});

test("extract never writes the source log [AC-2 | " + R_FROZEN + " | FR-327, NFR-047]", () => {
  const fx = makeRoot(MAIN_LOG);
  const before = sha256(fx.source);
  assert.strictEqual(extract(fx).status, 0);
  assert.strictEqual(sha256(fx.source), before);
  assert.strictEqual(extract(fx).status, 0);
  assert.strictEqual(sha256(fx.source), before);
  assert.strictEqual(fs.readFileSync(fx.source, "utf8"), MAIN_LOG);
});

// ---------------------------------------------------------------------------------------------------------------
// Index
// ---------------------------------------------------------------------------------------------------------------

test("the index lists one row per decision, in id order, with its heading and source range [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const rows = indexRows(fx);
  assert.strictEqual(rows.length, 3);
  const entries = expectedEntries(MAIN_LOG);
  rows.forEach((row, i) => {
    assert.ok(row.indexOf(MAIN_IDS[i]) !== -1, "row " + i + " holds id " + MAIN_IDS[i] + ": " + row);
    assert.ok(row.indexOf(entries[i].heading) !== -1, "row " + i + " holds the heading: " + row);
    const content = fs.readFileSync(path.join(fx.decisions, MAIN_IDS[i] + ".md"), "utf8");
    const range = sourceRange(content);
    assert.ok(row.indexOf(range.a + "-" + range.b) !== -1, "row " + i + " holds the source range " + range.a + "-" + range.b + ": " + row);
  });
});

test("the index is sorted by id ascending even when the log is not in date order [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const log = ["## 2026-02-02: Later entry", "Body.", "", "## 2026-01-01: Earlier entry", "Body.", ""].join("\n");
  const fx = makeRoot(log);
  assert.strictEqual(extract(fx).status, 0);
  const rows = indexRows(fx);
  assert.strictEqual(rows.length, 2);
  assert.ok(rows[0].indexOf("20260101-01-earlier-entry") !== -1, rows[0]);
  assert.ok(rows[1].indexOf("20260202-01-later-entry") !== -1, rows[1]);
});

test("the index subcommand regenerates the same index from the decision files [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const indexPath = path.join(fx.decisions, "index.md");
  const original = fs.readFileSync(indexPath, "utf8");
  fs.rmSync(indexPath);
  const res = migrate(["index", "--root", fx.root]);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(fs.readFileSync(indexPath, "utf8"), original);
});

test("a new decision file added by hand appears in the regenerated index, N+1 rows [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  fs.writeFileSync(
    path.join(fx.decisions, "20270101-01-new-decision.md"),
    "# New decision\n\nSource: decisions/20270101-01-new-decision.md (new)\n\nText of the new decision.\n"
  );
  const res = migrate(["index", "--root", fx.root]);
  assert.strictEqual(res.status, 0, res.stderr);
  const rows = indexRows(fx);
  assert.strictEqual(rows.length, 4);
  assert.ok(rows[3].indexOf("20270101-01-new-decision") !== -1, rows[3]);
  assert.ok(rows[3].indexOf("New decision") !== -1, rows[3]);
});

test("the index subcommand writes only decisions/index.md and leaves decision files byte-identical [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const before = decisionFiles(fx).map((n) => sha256(path.join(fx.decisions, n)));
  assert.strictEqual(migrate(["index", "--root", fx.root]).status, 0);
  const after2 = decisionFiles(fx).map((n) => sha256(path.join(fx.decisions, n)));
  assert.deepStrictEqual(after2, before);
});

// ---------------------------------------------------------------------------------------------------------------
// Idempotence, write-once, index overwrite
// ---------------------------------------------------------------------------------------------------------------

test("a second extract writes the same ids and the same index [AC-1 | " + R_MIGRATE + " | FR-327, NFR-047]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const namesA = decisionFiles(fx);
  const hashesA = namesA.map((n) => sha256(path.join(fx.decisions, n)));
  const indexA = fs.readFileSync(path.join(fx.decisions, "index.md"), "utf8");
  const res = extract(fx);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(decisionFiles(fx), namesA);
  assert.deepStrictEqual(namesA.map((n) => sha256(path.join(fx.decisions, n))), hashesA);
  assert.strictEqual(fs.readFileSync(path.join(fx.decisions, "index.md"), "utf8"), indexA);
});

test("an existing per-decision file is write-once: a re-run leaves it in place [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const victim = path.join(fx.decisions, MAIN_IDS[1] + ".md");
  const edited = fs.readFileSync(victim, "utf8") + "\nLater hand edit that a re-run must not overwrite.\n";
  fs.writeFileSync(victim, edited);
  const other = path.join(fx.decisions, MAIN_IDS[0] + ".md");
  const otherHash = sha256(other);
  const res = extract(fx);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(fs.readFileSync(victim, "utf8"), edited, "the edited file keeps its edit");
  assert.strictEqual(sha256(other), otherHash);
});

test("a re-run overwrites a damaged index with the regenerated one [AC-1 | " + R_INDEX + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  assert.strictEqual(extract(fx).status, 0);
  const indexPath = path.join(fx.decisions, "index.md");
  const original = fs.readFileSync(indexPath, "utf8");
  fs.writeFileSync(indexPath, "junk that is not an index\n");
  assert.strictEqual(extract(fx).status, 0);
  assert.strictEqual(fs.readFileSync(indexPath, "utf8"), original);
});

// ---------------------------------------------------------------------------------------------------------------
// plan
// ---------------------------------------------------------------------------------------------------------------

test("plan prints the mapping of entries to ids and writes nothing [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  const fx = makeRoot(MAIN_LOG);
  const res = migrate(["plan", "--root", fx.root, "--source", fx.source]);
  assert.strictEqual(res.status, 0, res.stderr);
  MAIN_IDS.forEach((id) => {
    assert.ok(res.stdout.indexOf(id) !== -1, "plan output names " + id + ":\n" + res.stdout);
  });
  assert.strictEqual(fs.existsSync(fx.decisions), false, "plan creates no decisions/ directory");
  assert.deepStrictEqual(fs.readdirSync(fx.root), ["legacy-log.md"]);
});

// ---------------------------------------------------------------------------------------------------------------
// Refusals: symlinked or non-directory decisions/, missing --root, usage errors
// ---------------------------------------------------------------------------------------------------------------

function trySymlink(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath, "dir");
    return true;
  } catch (e) {
    return false;
  }
}

test("extract refuses a symlinked decisions/ directory and writes nothing [AC-1 | " + R_MIGRATE + " | FR-327, FR-328]", (t) => {
  const fx = makeRoot(MAIN_LOG);
  const elsewhere = makeTmp("migdec-elsewhere-");
  if (!trySymlink(elsewhere, fx.decisions)) return t.skip("symlinks are not available on this system");
  const res = extract(fx);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.deepStrictEqual(fs.readdirSync(elsewhere), [], "nothing written through the link");
  assert.ok(fs.lstatSync(fx.decisions).isSymbolicLink(), "the link is left as it was");
});

test("index refuses a symlinked decisions/ directory and writes nothing [AC-1 | " + R_INDEX + " | FR-327, FR-328]", (t) => {
  const fx = makeRoot(MAIN_LOG);
  const elsewhere = makeTmp("migdec-elsewhere-");
  fs.writeFileSync(path.join(elsewhere, "20260101-01-planted.md"), "# Planted\n\nSource: decisions/20260101-01-planted.md (new)\n");
  if (!trySymlink(elsewhere, fx.decisions)) return t.skip("symlinks are not available on this system");
  const res = migrate(["index", "--root", fx.root]);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.deepStrictEqual(fs.readdirSync(elsewhere), ["20260101-01-planted.md"], "no index written through the link");
});

test("extract refuses a decisions path that is a regular file and leaves it unchanged [AC-1 | " + R_MIGRATE + " | FR-327, FR-328]", () => {
  const fx = makeRoot(MAIN_LOG);
  fs.writeFileSync(fx.decisions, "not a directory\n");
  const res = extract(fx);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.strictEqual(fs.readFileSync(fx.decisions, "utf8"), "not a directory\n");
});

test("index refuses a decisions path that is a regular file [AC-1 | " + R_INDEX + " | FR-327, FR-328]", () => {
  const fx = makeRoot(MAIN_LOG);
  fs.writeFileSync(fx.decisions, "not a directory\n");
  const res = migrate(["index", "--root", fx.root]);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.strictEqual(fs.readFileSync(fx.decisions, "utf8"), "not a directory\n");
});

[
  ["extract with a source and no root", ["extract", "--source", "legacy-log.md"]],
  ["extract with no arguments", ["extract"]],
  ["plan with no root", ["plan"]],
  ["index with no root", ["index"]],
  ["verify-frozen with a ref and no root", ["verify-frozen", "HEAD"]],
].forEach((c) => {
  test("--root is required: " + c[0] + " exits 2 and writes nothing [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
    const cwd = makeTmp("migdec-cwd-");
    fs.writeFileSync(path.join(cwd, "legacy-log.md"), MAIN_LOG);
    const res = migrate(c[1], cwd);
    assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
    assert.strictEqual(fs.existsSync(path.join(cwd, "decisions")), false, "no decisions/ in the working directory");
    assert.deepStrictEqual(fs.readdirSync(cwd), ["legacy-log.md"]);
  });
});

test("--root without a value exits 2 [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
  assert.strictEqual(migrate(["extract", "--root"]).status, 2);
});

[
  ["no command", []],
  ["an unknown command", ["destroy", "--root", os.tmpdir()]],
  ["an unknown flag", ["plan", "--root", os.tmpdir(), "--frobnicate"]],
].forEach((c) => {
  test("a usage error exits 2: " + c[0] + " [AC-1 | " + R_MIGRATE + " | FR-327]", () => {
    assert.strictEqual(migrate(c[1]).status, 2);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// verify-frozen against a throwaway git repository
// ---------------------------------------------------------------------------------------------------------------

// A temporary git repository whose DECISIONS.md holds the main fixture, committed once.
function makeFrozenRepo() {
  const root = makeTmp("migdec-repo-");
  git(["init", "-q"], root);
  fs.writeFileSync(path.join(root, "DECISIONS.md"), MAIN_LOG);
  git(["add", "DECISIONS.md"], root);
  git(["commit", "-q", "-m", "freeze"], root);
  return { root: root, freeze: git(["rev-parse", "HEAD"], root), file: path.join(root, "DECISIONS.md") };
}

test("verify-frozen exits 0 when DECISIONS.md matches the ref [AC-2 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const repo = makeFrozenRepo();
  const res = migrate(["verify-frozen", "--root", repo.root, repo.freeze]);
  assert.strictEqual(res.status, 0, "stdout: " + res.stdout + " stderr: " + res.stderr);
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root, "HEAD"]).status, 0);
});

test("verify-frozen exits 1 when a line is appended after the freeze [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const repo = makeFrozenRepo();
  fs.appendFileSync(repo.file, "\n## 2026-12-15: Appended after the freeze\nBreach.\n");
  const res = migrate(["verify-frozen", "--root", repo.root, repo.freeze]);
  assert.strictEqual(res.status, 1, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test("verify-frozen exits 1 for a one-character change [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  // Boundary: the smallest difference.
  const repo = makeFrozenRepo();
  fs.writeFileSync(repo.file, MAIN_LOG.replace("bullet one", "bullet One"));
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root, repo.freeze]).status, 1);
});

test("verify-frozen exits 1 against the freeze commit after a later commit changes the file, and 0 against the new HEAD [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const repo = makeFrozenRepo();
  fs.appendFileSync(repo.file, "\nPost-freeze line.\n");
  git(["commit", "-q", "-am", "post-freeze change"], repo.root);
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root, repo.freeze]).status, 1);
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root, "HEAD"]).status, 0);
});

test("verify-frozen exits 0 after the default-source extract runs in the repository [AC-2 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  // Scenario: Frozen log unchanged after migration. Without --source the log is <root>/DECISIONS.md.
  const repo = makeFrozenRepo();
  const planned = migrate(["plan", "--root", repo.root]);
  assert.strictEqual(planned.status, 0, planned.stderr);
  MAIN_IDS.forEach((id) => assert.ok(planned.stdout.indexOf(id) !== -1, "plan reads <root>/DECISIONS.md and names " + id));
  const res = migrate(["extract", "--root", repo.root]);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(
    fs.readdirSync(path.join(repo.root, "decisions")).sort(),
    MAIN_IDS.map((id) => id + ".md").concat(["index.md"]).sort()
  );
  assert.strictEqual(fs.readFileSync(repo.file, "utf8"), MAIN_LOG);
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root, repo.freeze]).status, 0);
});

test("verify-frozen exits 2 for a ref that does not exist [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const repo = makeFrozenRepo();
  const res = migrate(["verify-frozen", "--root", repo.root, "no-such-ref-0123456789"]);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test("verify-frozen exits 2 when --root is not a git repository [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const root = makeTmp("migdec-nogit-");
  fs.writeFileSync(path.join(root, "DECISIONS.md"), MAIN_LOG);
  const res = migrate(["verify-frozen", "--root", root, "HEAD"]);
  assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
});

test("verify-frozen exits 2 when the git ref is missing [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
  const repo = makeFrozenRepo();
  assert.strictEqual(migrate(["verify-frozen", "--root", repo.root]).status, 2);
});

[
  ["a ref that starts with a hyphen", "--output=pwned.txt"],
  ["a ref with a shell metacharacter", "HEAD; touch pwned.txt"],
  ["a ref with a command substitution", "$(touch pwned.txt)"],
].forEach((c) => {
  test("verify-frozen exits 2 for " + c[0] + " and runs no injected command [AC-3 | " + R_FROZEN + " | FR-327, NFR-047]", { skip: GIT_SKIP }, () => {
    // Security-adjacent: a ref is data, never a git option or a shell fragment.
    const repo = makeFrozenRepo();
    const res = migrate(["verify-frozen", "--root", repo.root, c[1]]);
    assert.strictEqual(res.status, 2, "stdout: " + res.stdout + " stderr: " + res.stderr);
    assert.strictEqual(fs.existsSync(path.join(repo.root, "pwned.txt")), false);
    assert.strictEqual(fs.existsSync(path.join(os.tmpdir(), "pwned.txt")), false);
  });
});
