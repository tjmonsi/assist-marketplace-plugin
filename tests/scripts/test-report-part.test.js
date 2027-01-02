// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the `part` mode of plugins/assist-plugin/scripts/test-report.js and for the `ids=`
// field of `run-context.js pull` (task plan run-context-20270101-190627, Step 7a). Written from the specs only.
//
// Sources: specs/spec-test-report.md (Commands, Status lines and exit codes, Requirements 11, 12, and 17, Error
// handling) and specs/spec-run-context.md (Status lines and exit codes, Requirements 2, 7, and 8). The specs have no
// SPEC-NNN id, so they are cited by file name.
// Traceability format: [AC-N | spec file R<requirement> | FR ids]. AC-N is the position of the Scenario in that
// requirement. A test with no AC tag checks a SHALL sentence, a rule, or a table.
//
// Contract used:
//   node test-report.js part --root <root> --run <run> --report <step-id>-<n>.md --recipient <r> --input input.json
//   first stdout line: test-report-part/1 status=<ok|refused|bad-report>; exits 0, 2, 6; the part follows.
//
// Fixtures: temporary project roots outside the repository and hand-built saved reports in the form of Requirement 10.
// All data is synthetic.
//
// Run: node --test tests/scripts/test-report-part.test.js

"use strict";

const { describe, test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const SCRIPT = path.join(fx.PLUGIN, "scripts", "test-report.js");
const CONTEXT_SCRIPT = path.join(fx.PLUGIN, "scripts", "run-context.js");

const WIN = process.platform === "win32";
const NOT_ROOT_USER = typeof process.getuid === "function" && process.getuid() !== 0;
const NO_LINKS = WIN ? "symlinks need extra rights on Windows" : false;
const RUN = "plan-part";
const REPORT = "2-1.md";
const CAP = 20000;

after(() => {
  fx.cleanup();
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function runDir(root) {
  return path.join(root, ".agent", "context", RUN);
}

function makeProject(root) {
  fs.mkdirSync(path.join(root, ".agent", "main-plan"), { recursive: true });
  fs.writeFileSync(path.join(root, ".agent", "main-plan", RUN + ".md"), "# plan\n");
  fs.mkdirSync(runDir(root), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(runDir(root), ".gitignore"), "*\n");
  return root;
}

// failures: {name, at, message}. A message keeps its own line breaks; later lines are indented by four spaces.
function savedReport(failures, o) {
  const f = Object.assign({ status: "exited", exit: 1, coverage: "none", saved: "yes", reason: "none" }, o || {});
  const lines = [
    "test-report/1 status=" + f.status + " exit=" + f.exit + " coverage=" + f.coverage + " parser=none saved=" +
      f.saved + " reason=" + f.reason,
    "Command: npm-test",
    "Log: .agent/context/" + RUN + "/2-1.log",
  ];
  if (failures.length > 0) {
    lines.push("Runner: jest");
    lines.push("Counts: total=" + failures.length + " passed=0 failed=" + failures.length + " skipped=0");
  } else {
    lines.push("Counts: not available");
  }
  failures.forEach((x, i) => {
    lines.push("Failure " + (i + 1) + ": " + x.name);
    lines.push("At: " + x.at);
    lines.push("Message: " + x.message.split("\n").join("\n    "));
  });
  return lines.join("\n") + "\n";
}

// A project that holds one saved report and one input file; null leaves that file out.
function setup(report, input, root) {
  const dir = makeProject(root || fx.tempRoot("part-"));
  if (report !== null) fs.writeFileSync(path.join(runDir(dir), REPORT), report);
  const text = typeof input === "string" ? input : JSON.stringify(input === undefined ? [] : input);
  if (input !== null) fs.writeFileSync(path.join(runDir(dir), "input.json"), text);
  return dir;
}

function partArgs(root, o) {
  const a = Object.assign({ root: root, run: RUN, report: REPORT, recipient: "other", input: "input.json" }, o || {});
  return [
    "part",
    "--root", a.root,
    "--run", a.run,
    "--report", a.report,
    "--recipient", a.recipient,
    "--input", a.input,
  ];
}

function run(root, argv) {
  const res = childProcess.spawnSync(process.execPath, [SCRIPT].concat(argv), {
    cwd: root,
    env: fx.cleanEnv(),
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const out = res.stdout || "";
  const cut = out.indexOf("\n");
  const first = cut === -1 ? out : out.slice(0, cut);
  const text = cut === -1 ? "" : out.slice(cut + 1).replace(/\n$/, "");
  return { code: res.status, stdout: out, stderr: res.stderr || "", first: first, text: text, lines: text.split("\n") };
}

function part(root, o) {
  return run(root, partArgs(root, o));
}

function okPart(root, o) {
  const r = part(root, o);
  assert.strictEqual(r.first, "test-report-part/1 status=ok", r.stdout.slice(0, 600) + r.stderr);
  assert.strictEqual(r.code, 0);
  return r;
}

function assertFailed(r, status, code) {
  assert.strictEqual(r.first, "test-report-part/1 status=" + status, r.stdout.slice(0, 600) + r.stderr);
  assert.strictEqual(r.code, code);
  assert.strictEqual(r.text, "", "no part follows");
}

function parseFailures(r) {
  const list = [];
  r.lines.forEach((line) => {
    let m = /^Failure (\d+): (.*)$/.exec(line);
    if (m) {
      list.push({ n: Number(m[1]), name: m[2], at: null, message: null });
      return;
    }
    const cur = list[list.length - 1];
    if (!cur) return;
    if ((m = /^At: (.*)$/.exec(line))) cur.at = m[1];
    else if ((m = /^Message: (.*)$/.exec(line))) cur.message = m[1];
    else if (line.startsWith("    ") && cur.message !== null) cur.message += "\n" + line.slice(4);
  });
  return list;
}

const numbers = (list) => list.map((f) => f.n);
const withMessage = (list) => list.filter((f) => f.message !== null);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const lastLine = (r) => r.lines[r.lines.length - 1];
const pasted = (report) => report.replace(/</g, "&lt;").replace(/\n$/, "");

// A message of exactly `length` characters that starts with its own marker.
function filler(tag, length) {
  const head = "msg-" + tag + "-";
  return head + "x".repeat(length - head.length);
}

// A failure whose `Failure` and `At:` lines take exactly 80 characters, line breaks included.
function sized(n, at) {
  const base = "Failure " + n + ": \nAt: " + at + "\n";
  return { name: "n".repeat(80 - base.length), at: at, message: filler(n, 2000) };
}

function snapshot(dir) {
  const found = {};
  (function walk(current) {
    fs.readdirSync(current).forEach((name) => {
      const full = path.join(current, name);
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) found[full] = "link:" + fs.readlinkSync(full);
      else if (stat.isDirectory()) {
        found[full] = "dir";
        walk(full);
      } else found[full] = stat.mtimeMs + ":" + fs.readFileSync(full, "utf8");
    });
  })(dir);
  return found;
}

const TWO = [
  { name: "first-case", at: "src/a.test.js:4", message: "expected <div> to exist\nsecond <line>" },
  { name: "second-case", at: "src/b.test.js:9", message: "boom-second" },
];

// ---------------------------------------------------------------------------
// Requirement 17: the part of a saved report
// ---------------------------------------------------------------------------

describe("Requirement 17: the part for one receiver", () => {
  test("[AC-1 | spec-test-report R17 | FR-426] a fix step gets Exit: 1 and the first failure only, with < written &lt;", () => {
    const root = setup(savedReport(TWO), ["src/a.test.js"]);
    const before = snapshot(root);
    const r = okPart(root);
    assert.strictEqual(r.lines[0], "Exit: 1");
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), [1]);
    assert.strictEqual(list[0].name, "first-case");
    assert.strictEqual(list[0].at, "src/a.test.js:4");
    assert.strictEqual(list[0].message, "expected &lt;div> to exist\nsecond &lt;line>");
    assert.ok(r.text.indexOf("<") === -1, r.text);
    assert.ok(r.text.indexOf("second-case") === -1 && r.text.indexOf("boom-second") === -1, r.text);
    assert.ok(!r.lines.some((l) => l.startsWith("Counts:")), "a matched part has no Counts line");
    assert.deepStrictEqual(snapshot(root), before, "the part mode writes and removes nothing");
  });

  test("[spec-test-report R17 | FR-426] a matched failure keeps its number from the saved report", () => {
    const r = okPart(setup(savedReport(TWO), ["src/b.test.js"]));
    assert.deepStrictEqual(numbers(parseFailures(r)), [2]);
  });

  test("[AC-2 | spec-test-report R17 | FR-426] a killed run starts with Exit: 143 (no-exit, signal)", () => {
    const report = savedReport([TWO[0]], { status: "no-exit", exit: 143, reason: "signal" });
    const r = okPart(setup(report, ["src/a.test.js"]));
    assert.strictEqual(r.lines[0], "Exit: 143 (no-exit, signal)");
    assert.deepStrictEqual(parseFailures(r).map((f) => f.name), ["first-case"]);
  });

  test("[AC-3 | spec-test-report R17 | FR-426] a run that did not start gives developer-tester one line", () => {
    const report = savedReport([], { status: "not-started", exit: 127, reason: "start-error" });
    const r = okPart(setup(report, []), { recipient: "developer-tester" });
    assert.strictEqual(r.text, "Exit: 127 (not-started, start-error)");
  });

  test("[spec-test-report R17 | FR-426] a status that is not exited with reason none leaves the reason out", () => {
    const report = savedReport([], { status: "no-exit", exit: 137, reason: "none" });
    const r = okPart(setup(report, []), { recipient: "developer-tester" });
    assert.strictEqual(r.text, "Exit: 137 (no-exit)");
  });

  test("[AC-5 | spec-test-report R17 | FR-428] --report ../other-run/2-1.md is refused and no report is read", () => {
    const root = setup(savedReport(TWO), []);
    const other = path.join(root, ".agent", "context", "other-run");
    fs.mkdirSync(other);
    fs.writeFileSync(path.join(other, REPORT), savedReport([{ name: "foreign", at: "a.js:1", message: "m" }]));
    const r = part(root, { report: "../other-run/2-1.md" });
    assertFailed(r, "refused", 2);
    assert.ok(r.stdout.indexOf("foreign") === -1);
  });

  test("[AC-6 | spec-test-report R17 | FR-426] a missing report is bad-report with exit 6", () => {
    assertFailed(part(setup(null, [])), "bad-report", 6);
  });

  test("[spec-test-report R17 | FR-426] the whole report is the saved text with each < written &lt;", () => {
    const report = savedReport(TWO);
    const r = okPart(setup(report, []));
    assert.strictEqual(r.text, pasted(report));
  });

  test("[spec-test-report R17 | FR-426] a report named for a lettered step with a two-digit number is read", () => {
    const root = setup(null, []);
    fs.writeFileSync(path.join(runDir(root), "7a-12.md"), savedReport(TWO));
    okPart(root, { report: "7a-12.md" });
  });

  test("[spec-test-report R17 | FR-426] a report the script itself saved is accepted", { skip: WIN }, () => {
    const root = makeProject(fx.tempRoot("part-real-"));
    const bin = fx.tempDir("part-bin-");
    const output =
      "FAIL tests/a.test.js\n  \u25cf a \u203a real\n\n    boom-real\n\n      at x (tests/a.test.js:3:1)\n\n" +
      "Test Suites: 1 failed, 1 total\nTests:       1 failed, 1 total\n";
    fs.writeFileSync(
      path.join(bin, "npm"),
      "#!" + process.execPath + "\nrequire(\"fs\").writeSync(1, " + JSON.stringify(output) + ");\nprocess.exitCode = 1;\n"
    );
    fs.chmodSync(path.join(bin, "npm"), 0o755);
    const made = childProcess.spawnSync(
      process.execPath,
      [SCRIPT, "--root", root, "--run", RUN, "--step", "2", "--", "npm", "test"],
      { cwd: root, env: fx.cleanEnv({ PATH: bin + path.delimiter + process.env.PATH }), encoding: "utf8", timeout: 60000 }
    );
    assert.strictEqual(made.status, 1, made.stdout + made.stderr);
    fs.writeFileSync(path.join(runDir(root), "input.json"), JSON.stringify(["tests/a.test.js"]));
    const r = okPart(root);
    assert.strictEqual(r.lines[0], "Exit: 1");
    assert.strictEqual(parseFailures(r).length, 1, r.text);
    assert.ok(parseFailures(r)[0].message.indexOf("boom-real") !== -1, r.text);
  });
});

// ---------------------------------------------------------------------------
// Requirement 12: which failures a receiver gets
// ---------------------------------------------------------------------------

describe("Requirement 12: matching a failure to the receiver's files", () => {
  // Matches none of the entries below.
  const OTHER = { name: "other-case", at: "lib/zzz.test.js:1", message: "unrelated" };

  // [title, failure under test, input entries]
  const MATCHES = [
    ["At: equals an entry", { at: "src/a.js:3", message: "m" }, ["src/a.js"]],
    ["a glob entry", { at: "src/deep/x.test.js:3", message: "m" }, ["src/**/*.test.js"]],
    ["At: has a shorter base than an entry", { at: "calc_test.go:7", message: "m" }, ["pkg/calc_test.go"]],
    ["At: with an unknown line", { at: "src/a.js:unknown", message: "m" }, ["src/a.js"]],
    ["a message names the file", { at: "tests/t.test.js:1", message: "thrown by src/a.js" }, ["src/a.js"]],
    ["a message path with a trailing period", { at: "tests/t.test.js:1", message: "see src/a.js." }, ["src/a.js"]],
    ["a message path with a trailing comma", { at: "tests/t.test.js:1", message: "src/a.js, then" }, ["src/a.js"]],
    ["a message path with a trailing semicolon", { at: "tests/t.test.js:1", message: "src/a.js; then" }, ["src/a.js"]],
    ["a message path in parentheses with a line", { at: "tests/t.test.js:1", message: "at f (src/a.js:9:2)" }, ["src/a.js"]],
    ["a quoted message path", { at: "tests/t.test.js:1", message: "cannot load 'src/a.js'" }, ["src/a.js"]],
    ["a backticked message path", { at: "tests/t.test.js:1", message: "in `src/a.js`" }, ["src/a.js"]],
    ["a message path in angle brackets", { at: "tests/t.test.js:1", message: "in <src/a.js>" }, ["src/a.js"]],
    ["an absolute message path with trailing segments", { at: "tests/t.test.js:1", message: "/w/repo/src/a.js" }, ["src/a.js"]],
    ["a message path in square brackets", { at: "tests/t.test.js:1", message: 'files ["src/a.js"]' }, ["src/a.js"]],
    ["a message path in brackets alone", { at: "tests/t.test.js:1", message: "in [src/a.js]" }, ["src/a.js"]],
    ["a message path in braces", { at: "tests/t.test.js:1", message: "in {src/a.js}" }, ["src/a.js"]],
    ["a double-quoted message path", { at: "tests/t.test.js:1", message: 'load "src/a.js" failed' }, ["src/a.js"]],
    ["an entry with a leading ./", { at: "tests/t.test.js:1", message: "thrown by src/a.js" }, ["./src/a.js"]],
    ["a Windows message path", { at: "tests/t.test.js:1", message: "at C:\\repo\\src\\a.js:9" }, ["src/a.js"]],
    ["[ ] in an entry is literal, with a shorter At: base", { at: "app/[id]/page.test.ts:3", message: "m" }, ["web/app/[id]/page.test.ts"]],
    ["{ } in an entry is literal, with a shorter At: base", { at: "app/{id}/page.test.ts:3", message: "m" }, ["web/app/{id}/page.test.ts"]],
    ["? in an entry is literal, with a shorter At: base", { at: "app/a?/page.test.ts:3", message: "m" }, ["web/app/a?/page.test.ts"]],
    ["a directory entry", { at: "src/auth/deep/login.js:3", message: "m" }, ["src/auth"]],
    ["a directory entry with a trailing slash", { at: "src/auth/deep/login.js:3", message: "m" }, ["src/auth/"]],
    ["a message path under a directory entry", { at: "tests/t.test.js:1", message: "/w/repo/src/auth/login.js" }, ["src/auth/"]],
    ["a pattern that ends in a slash", { at: "src/auth/deep/login.js:3", message: "m" }, ["src/au*/"]],
    ["a directory beside a file entry", { at: "src/auth/login.js:3", message: "m" }, ["src/auth/", "src/types/auth.ts"]],
  ];

  MATCHES.forEach((row) => {
    test("[spec-test-report R12 | FR-426] matched: " + row[0], () => {
      const target = Object.assign({ name: "target" }, row[1]);
      const r = okPart(setup(savedReport([OTHER, target]), row[2]));
      assert.deepStrictEqual(numbers(parseFailures(r)), [2], r.text);
      assert.strictEqual(r.lines[0], "Exit: 1");
    });
  });

  test("[spec-test-report R12 | FR-426] a directory entry with a trailing slash does not match its bare word", () => {
    const report = savedReport([OTHER, { name: "target", at: "tests/t.test.js:1", message: "server responded 500" }]);
    const r = okPart(setup(report, ["server/"]));
    assert.strictEqual(r.text, pasted(report));
  });

  test("[spec-test-report R12 | FR-426] a file under a slash entry matches while the bare word does not", () => {
    const report = savedReport([
      { name: "word", at: "tests/t.test.js:1", message: "server responded 500" },
      { name: "target", at: "server/routes/a.js:3", message: "m" },
    ]);
    const r = okPart(setup(report, ["server/"]));
    assert.deepStrictEqual(numbers(parseFailures(r)), [2], r.text);
  });

  // No failure matches, so the receiver gets the whole report.
  const MISSES = [
    ["a file name that only ends with the entry's text", { at: "src/data.js:1", message: "see src/data.js" }, ["a.js"]],
    ["a shorter At: base against a wildcard entry", { at: "calc_test.go:7", message: "m" }, ["pkg/*/calc_test.go"]],
    ["a directory whose name only starts like the entry", { at: "src/authz/a.js:1", message: "m" }, ["src/auth"]],
    ["another directory", { at: "lib/a.js:1", message: "m" }, ["src/a.js"]],
    ["no files at all", { at: "src/a.js:1", message: "m" }, []],
  ];

  MISSES.forEach((row) => {
    test("[spec-test-report R12 | FR-426] not matched, whole report: " + row[0], () => {
      const report = savedReport([OTHER, Object.assign({ name: "target" }, row[1])]);
      const r = okPart(setup(report, row[2]));
      assert.strictEqual(r.text, pasted(report));
    });
  });

  test("[AC-3 | spec-test-report R12 | FR-426] a fix step that owns no failing file gets the whole report", () => {
    const report = savedReport([{ name: "only", at: "tests/a.test.js:2", message: "plain text" }]);
    const r = okPart(setup(report, ["src/a.js"]));
    assert.strictEqual(r.text, pasted(report));
  });

  test("[spec-test-report R12 | FR-426] any At: unknown gives the whole report although another failure matches", () => {
    const report = savedReport([TWO[0], { name: "lost", at: "unknown", message: "m" }]);
    const r = okPart(setup(report, ["src/a.test.js"]));
    assert.strictEqual(r.text, pasted(report));
  });
});

describe("Requirement 12: the 200,000 glob comparison limit", () => {
  // Failure 1 matches a file entry, which costs no comparison. Each of the `others` At: files and the one message word
  // "m" is one path segment, so each is compared once with each of the `globs` patterns, none of which matches.
  function limited(globs, others) {
    const failures = [{ name: "own", at: "src/own.js:1", message: "m" }].concat(
      range(1, others).map((n) => ({ name: "n", at: "f" + n + ".js:1", message: "m" }))
    );
    const report = savedReport(failures);
    assert.ok(report.length < CAP, "the whole report fits: " + report.length);
    const entries = ["src/own.js"].concat(range(1, globs).map((i) => "z" + i + "/*"));
    return { report: report, r: okPart(setup(report, entries)) };
  }

  test("[spec-test-report R12 | FR-426] exactly 200,000 comparisons still give the matched part", () => {
    assert.strictEqual(1000 * (199 + 1), 200000);
    const { r } = limited(1000, 199);
    assert.deepStrictEqual(numbers(parseFailures(r)), [1]);
  });

  test("[spec-test-report R12 | FR-426] 200,001 comparisons give the whole report", () => {
    assert.strictEqual(489 * (408 + 1), 200001);
    const { report, r } = limited(489, 408);
    assert.strictEqual(r.text, pasted(report));
  });
});

describe("Requirement 12: the developer-tester part", () => {
  const tester = (report, input, root) => okPart(setup(report, input, root), { recipient: "developer-tester" });

  test("[AC-1 | spec-test-report R12 | FR-426] both names, the test path with its line, no message, and no other path", () => {
    const report = savedReport([
      { name: "adds", at: "tests/a.test.js:5", message: "secret-detail-one src/hidden.js" },
      { name: "subtracts", at: "src/lib.rs:3", message: "secret-detail-two" },
    ]);
    const r = tester(report, []);
    assert.strictEqual(r.lines[0], "Exit: 1");
    const list = parseFailures(r);
    assert.deepStrictEqual(list.map((f) => f.name), ["adds", "subtracts"]);
    assert.strictEqual(list[0].at, "tests/a.test.js:5");
    assert.ok(/^unknown\b/.test(list[1].at), "At: " + list[1].at);
    ["Message:", "secret-detail", "src/", "lib.rs", "hidden", "Log:", "Command:"].forEach((needle) => {
      assert.ok(r.text.indexOf(needle) === -1, needle + " in\n" + r.text);
    });
  });

  test("[AC-2 | spec-test-report R12 | FR-426] paths in test names read unknown in a project under a folder named tests", () => {
    const root = path.join(fx.tempRoot("part-"), "tests", "app");
    fs.mkdirSync(root, { recursive: true });
    const report = savedReport(
      ["src/lib.rs - add (line 5)", "parses ('src/pay.js')", "reads " + root + "/src/pay.js"].map((name) => ({
        name: name,
        at: "unknown",
        message: "m",
      }))
    );
    const r = tester(report, [], root);
    assert.deepStrictEqual(parseFailures(r).map((f) => f.name), [
      "unknown - add (line 5)",
      "parses unknown",
      "reads unknown",
    ]);
    assert.ok(r.text.indexOf("src/lib.rs") === -1 && r.text.indexOf("src/pay.js") === -1, r.text);
  });

  [
    ["a word is split at colons", "load src/x.js:12 fails", "load unknown:12 fails"],
    ["a test path is replaced too", "tests/a.test.js passes", "unknown passes"],
    ["a dot before a digit stays", "supports v1.2 of 3.5", "supports v1.2 of 3.5"],
    ["a subtest name with slashes stays", "TestAdd/negative_case", "TestAdd/negative_case"],
    ["< in a name is written &lt;", "renders <b> tag", "renders &lt;b> tag"],
  ].forEach((row) => {
    test("[spec-test-report R12 | FR-426] tester name: " + row[0], () => {
      const r = tester(savedReport([{ name: row[1], at: "unknown", message: "m" }]), []);
      assert.strictEqual(parseFailures(r)[0].name, row[2], r.text);
    });
  });

  ["tests/a.py", "src/__tests__/a.js", "src/login.spec.ts", "pkg/login_test.go"].forEach((file) => {
    test("[spec-test-report R12 | FR-426] tester keeps the At: of the test path " + file, () => {
      const r = tester(savedReport([{ name: "n", at: file + ":8", message: "m" }]), []);
      assert.strictEqual(parseFailures(r)[0].at, file + ":8", r.text);
    });
  });

  test("[spec-test-report R12 | FR-426] the input entries do not widen what developer-tester gets", () => {
    const report = savedReport([{ name: "n", at: "src/own.js:8", message: "detail-own" }]);
    const r = tester(report, ["src/own.js"]);
    assert.ok(/^unknown\b/.test(parseFailures(r)[0].at), r.text);
    assert.ok(r.text.indexOf("detail-own") === -1 && r.text.indexOf("src/own.js") === -1, r.text);
  });
});

// ---------------------------------------------------------------------------
// Requirement 12: the 20,000-character cap
// ---------------------------------------------------------------------------

describe("Requirement 12: the cap and its order", () => {
  test("[AC-4 | spec-test-report R12 | FR-426] 100 unmatched failures: exit, counts, all names, 5 messages, messages=95", () => {
    const failures = range(1, 100).map((n) => sized(n, "tests/x" + n + ".test.js:1"));
    const report = savedReport(failures);
    const root = setup(report, ["src/a.js"]);
    const r = okPart(root);
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.strictEqual(r.lines[0], "Exit: 1");
    assert.ok(r.lines.indexOf("Counts: total=100 passed=0 failed=100 skipped=0") !== -1);
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), range(1, 100));
    assert.ok(list.every((f) => f.at === "tests/x" + f.n + ".test.js:1"));
    assert.deepStrictEqual(numbers(withMessage(list)), range(1, 5));
    withMessage(list).forEach((f) => assert.strictEqual(f.message, filler(f.n, 2000), "a message is whole"));
    assert.strictEqual(lastLine(r), "Left out: messages=95 failures=0");
    assert.strictEqual(fs.readFileSync(path.join(runDir(root), REPORT), "utf8"), report, "the saved report is unchanged");
  });

  test("[AC-5 | spec-test-report R12 | FR-426] 40 matched failures stand first and get the first 7 messages, messages=53", () => {
    const failures = range(1, 60).map((n) =>
      sized(n, n === 1 ? "unknown" : n > 20 ? "src/own.js:" + n : "src/far.js:" + n)
    );
    const r = okPart(setup(savedReport(failures), ["src/own.js"]));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), range(21, 60).concat(range(1, 20)));
    assert.ok(list.every((f) => f.at !== null));
    assert.deepStrictEqual(numbers(withMessage(list)), range(21, 27));
    assert.strictEqual(lastLine(r), "Left out: messages=53 failures=0");
  });

  test("[spec-test-report R12 | FR-426] a matched part over the cap has no Counts: line and counts only its own failures", () => {
    const failures = range(1, 40).map((n) => sized(n, (n <= 30 ? "src/own.js:" : "src/far.js:") + n));
    const r = okPart(setup(savedReport(failures), ["src/own.js"]));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.strictEqual(r.lines[0], "Exit: 1");
    assert.ok(!r.lines.some((l) => l.startsWith("Counts:")), r.lines[1]);
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), range(1, 30));
    assert.strictEqual(lastLine(r), "Left out: messages=" + (30 - withMessage(list).length) + " failures=0");
    assert.ok(withMessage(list).length >= 8, "messages fill the room: " + withMessage(list).length);
  });

  test("[spec-test-report R12 | FR-426] a short message after the first one that does not fit is left out too", () => {
    const failures = range(1, 12).map((n) => ({
      name: "case-" + n,
      at: "src/own.js:" + n,
      message: n === 12 ? "tiny-tail" : filler(n, 2000),
    }));
    const r = okPart(setup(savedReport(failures), ["src/own.js"]));
    const list = parseFailures(r);
    const kept = withMessage(list).length;
    assert.ok(kept < 11, "kept " + kept);
    assert.deepStrictEqual(numbers(withMessage(list)), range(1, kept));
    assert.ok(r.text.indexOf("tiny-tail") === -1);
    assert.strictEqual(lastLine(r), "Left out: messages=" + (12 - kept) + " failures=0");
  });

  test("[spec-test-report R12 | FR-426] matched messages come before the messages of other failures", () => {
    // Failure 1 is unknown, so the part is the whole report; 2 to 11 are unmatched and long, 12 to 14 matched and short.
    const failures = range(1, 14).map((n) => ({
      name: "case-" + n,
      at: n === 1 ? "unknown" : n >= 12 ? "src/own.js:" + n : "src/far.js:" + n,
      message: n >= 12 ? "short-" + n : filler(n, 2000),
    }));
    const r = okPart(setup(savedReport(failures), ["src/own.js"]));
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), [12, 13, 14].concat(range(1, 11)));
    assert.deepStrictEqual(list.slice(0, 3).map((f) => f.message), ["short-12", "short-13", "short-14"]);
    assert.ok(/^Left out: messages=\d+ failures=0$/.test(lastLine(r)), lastLine(r));
  });

  test("[spec-test-report R12 | FR-426] names alone over the cap: failures are dropped, counted, and every message is left out", () => {
    const failures = range(1, 300).map((n) => ({
      name: "case-" + n + "-" + "n".repeat(150),
      at: "tests/t.test.js:" + n,
      message: "msg-of-" + n,
    }));
    const r = okPart(setup(savedReport(failures), []));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.strictEqual(r.lines[0], "Exit: 1");
    assert.ok(r.lines.indexOf("Counts: total=300 passed=0 failed=300 skipped=0") !== -1);
    const list = parseFailures(r);
    assert.deepStrictEqual(numbers(list), range(1, list.length), "failure order, no gap");
    assert.ok(list.every((f) => f.at === "tests/t.test.js:" + f.n), "a name stays with its At: line");
    assert.strictEqual(withMessage(list).length, 0);
    assert.strictEqual(lastLine(r), "Left out: messages=300 failures=" + (300 - list.length));
    assert.ok(r.text.length > CAP - 250, "the room is used: " + r.text.length);
  });

  test("[spec-test-report R12 | FR-426] the developer-tester part over the cap ends Left out: failures=<count>", () => {
    const failures = range(1, 300).map((n) => ({
      name: "case " + n + " " + "n".repeat(150),
      at: "tests/t.test.js:" + n,
      message: "detail-" + n,
    }));
    const r = okPart(setup(savedReport(failures), []), { recipient: "developer-tester" });
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.strictEqual(r.lines[0], "Exit: 1");
    const list = parseFailures(r);
    assert.strictEqual(lastLine(r), "Left out: failures=" + (300 - list.length));
    assert.ok(list.length > 0 && list.length < 300);
    assert.ok(r.text.indexOf("detail-") === -1 && r.text.indexOf("Message:") === -1);
  });

  // A whole report of exactly `length` characters, the final line break not counted.
  function reportOfLength(length) {
    const build = (last) =>
      savedReport(
        range(1, 10).map((n) => ({
          name: "case-" + n,
          at: "tests/t.test.js:" + n,
          message: filler(n, n === 10 ? last : 2000),
        }))
      );
    const report = build(100 + length - (build(100).length - 1));
    assert.strictEqual(report.length - 1, length);
    return report;
  }

  // The pasted text ends with a line break that counts toward the cap.
  test("[spec-test-report R12 | FR-426] boundary: 19,999 characters and the final line break are pasted whole", () => {
    const report = reportOfLength(CAP - 1);
    const r = okPart(setup(report, []));
    assert.strictEqual(r.text, pasted(report));
  });

  test("[spec-test-report R12 | FR-426] boundary: 20,000 characters and the final line break, 20,001 in all, are cut", () => {
    const r = okPart(setup(reportOfLength(CAP), []));
    assert.ok(r.text.length + 1 <= CAP, "length " + r.text.length);
    assert.ok(/^Left out: messages=\d+ failures=0$/.test(lastLine(r)), lastLine(r));
  });

  test("[spec-test-report R12 | FR-426] the Left out: line counts toward the cap", () => {
    // Exit:, Counts:, ten names of 80 characters, and ten messages take 19,990 characters: under the cap without the
    // last line, over it with that line. A message line takes its length plus 10.
    const head = "Exit: 1\nCounts: total=10 passed=0 failed=10 skipped=0\n".length;
    const last = 19990 - head - 10 * 80 - 9 * 2010 - 10;
    const failures = range(1, 10).map((n) =>
      Object.assign(sized(n, "tests/x.test.js:1"), { message: filler(n, n === 10 ? last : 2000) })
    );
    const r = okPart(setup(savedReport(failures), []));
    assert.ok(r.text.length + 1 <= CAP, "length " + r.text.length);
    assert.deepStrictEqual(numbers(withMessage(parseFailures(r))), range(1, 9));
    assert.strictEqual(lastLine(r), "Left out: messages=1 failures=0");
  });

  test("[spec-test-report R12 | FR-426] boundary: 20,001 characters and the final line break are cut", () => {
    const r = okPart(setup(reportOfLength(CAP + 1), []));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.strictEqual(r.lines[0], "Exit: 1");
    assert.ok(/^Left out: messages=\d+ failures=0$/.test(lastLine(r)), lastLine(r));
  });

  test("[spec-test-report R12 | FR-426] the cap counts each < as the four characters of &lt;", () => {
    const failures = range(1, 5).map((n) => ({ name: "c" + n, at: "t.js:" + n, message: "<".repeat(1200) }));
    const report = savedReport(failures);
    assert.ok(report.length < CAP);
    const r = okPart(setup(report, []));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.ok(r.text.indexOf("<") === -1);
    assert.ok(/^Left out: messages=[1-5] failures=0$/.test(lastLine(r)), lastLine(r));
  });

  test("[spec-test-report R12 | FR-426] the cap counts UTF-16 code units", () => {
    const failures = range(1, 12).map((n) => ({ name: "c" + n, at: "t.js:" + n, message: "\u{1F600}".repeat(900) }));
    const r = okPart(setup(savedReport(failures), []));
    assert.ok(r.text.length <= CAP, "length " + r.text.length);
    assert.ok(/^Left out: messages=[1-9]\d* failures=0$/.test(lastLine(r)), lastLine(r));
  });
});

describe("Requirement 12: values and runners in a part over the cap", () => {
  const long = (n) => ({ name: "c" + n, at: "t.js:" + n, message: filler(n, 2000) });

  test("[spec-test-report R17 | FR-426] a cut whole report keeps the Counts: line of every runner", () => {
    const second =
      "Runner: pytest\nCounts: total=3 passed=2 failed=1 skipped=0\nFailure 13: late\nAt: t.py:1\nMessage: m\n";
    const r = okPart(setup(savedReport(range(1, 12).map(long)) + second, []));
    assert.ok(r.text.length + 1 <= CAP, "length " + r.text.length);
    assert.deepStrictEqual(r.lines.filter((l) => l.startsWith("Counts:")), [
      "Counts: total=12 passed=0 failed=12 skipped=0",
      "Counts: total=3 passed=2 failed=1 skipped=0",
    ]);
  });

  test("[AC-7 | spec-test-report R12 | FR-426] a 30,000-character name is cut at 300 and the next name stays whole", () => {
    const name = range(1, 30000).map((i) => String(i % 10)).join("");
    const failures = [
      { name: name, at: "t.js:1", message: "m" },
      { name: "short-name", at: "t.js:2", message: "m" },
    ];
    const list = parseFailures(okPart(setup(savedReport(failures), [])));
    assert.deepStrictEqual(list.map((f) => f.name), [name.slice(0, 300) + "[cut]", "short-name"]);
  });

  test("[spec-test-report R12 | FR-426] a name of 300 stays whole; a name of 301 and a long At: are cut at 300", () => {
    const at = "tests/" + "d".repeat(400) + ".test.js:1";
    const failures = [
      { name: "a".repeat(300), at: at, message: "m" },
      { name: "b".repeat(301), at: "t.js:2", message: "m" },
    ].concat(range(3, 14).map(long));
    const list = parseFailures(okPart(setup(savedReport(failures), [])));
    assert.strictEqual(list[0].name, "a".repeat(300));
    assert.strictEqual(list[0].at, at.slice(0, 300) + "[cut]");
    assert.strictEqual(list[1].name, "b".repeat(300) + "[cut]");
  });

  test("[spec-test-report R12 | FR-426] a report under the cap keeps a long name whole", () => {
    const name = "a".repeat(5000);
    const r = okPart(setup(savedReport([{ name: name, at: "t.js:1", message: "m" }]), []));
    assert.strictEqual(parseFailures(r)[0].name, name);
  });

  test("[spec-test-report R12 | FR-426] developer-tester: paths in a name are replaced before the cut", () => {
    // Cut first, the name would end in "src/pay", which has no dot and would pass the replacement.
    const failures = [
      { name: "x".repeat(292) + " src/pay.js end", at: "t.js:1", message: "m" },
    ].concat(range(2, 80).map((n) => ({ name: "y".repeat(300), at: "t.js:" + n, message: "m" })));
    const r = okPart(setup(savedReport(failures), []), { recipient: "developer-tester" });
    assert.ok(/^Left out: failures=\d+$/.test(lastLine(r)), "the part is over the cap: " + lastLine(r));
    assert.strictEqual(parseFailures(r)[0].name, "x".repeat(292) + " unknown[cut]");
    assert.ok(r.text.indexOf("src/") === -1, r.text.slice(0, 600));
  });
});

// ---------------------------------------------------------------------------
// Requirement 17: refusals, bad reports, and the input file
// ---------------------------------------------------------------------------

describe("Requirement 17: refused calls", () => {
  const refused = (title, make) => {
    test("[spec-test-report R17 | FR-428] refused with exit 2: " + title, () => {
      const root = setup(savedReport(TWO), []);
      const argv = make(root);
      const before = snapshot(root);
      const r = run(root, argv);
      assertFailed(r, "refused", 2);
      assert.ok(r.stdout.indexOf("first-case") === -1);
      assert.deepStrictEqual(snapshot(root), before);
    });
  };

  ["fresh-reviewer", "reviewer", "qa", "Other", "", "other;developer-tester"].forEach((recipient) => {
    refused("the recipient " + JSON.stringify(recipient), (root) => partArgs(root, { recipient: recipient }));
  });

  [
    "2-1.log",
    "2.md",
    "2-x.md",
    "-1.md",
    ".2-1.md",
    "a..b-1.md",
    "sub/2-1.md",
    "./2-1.md",
    "2 -1.md",
    "2-1.md.bak",
    "",
  ].forEach((name) => {
    refused("the report name " + JSON.stringify(name), (root) => partArgs(root, { report: name }));
  });

  refused("an absolute report path", (root) => partArgs(root, { report: path.join(runDir(root), REPORT) }));

  ["./input.json", "../input.json", "other.json", ""].forEach((value) => {
    refused("the input value " + JSON.stringify(value), (root) => partArgs(root, { input: value }));
  });

  refused("an absolute input path", (root) => partArgs(root, { input: path.join(runDir(root), "input.json") }));
  refused("a relative root", (root) => partArgs(root, { root: "." }));
  refused("a run name with a path", (root) => partArgs(root, { run: "../main-plan" }));
  refused("a run with no plan file", (root) => partArgs(root, { run: "no-such-run" }));
  refused("no --input", (root) => partArgs(root).slice(0, -2));
  refused("no --recipient", (root) => {
    const a = partArgs(root);
    a.splice(a.indexOf("--recipient"), 2);
    return a;
  });
  refused("options out of order", (root) => [
    "part", "--run", RUN, "--root", root, "--report", REPORT, "--recipient", "other", "--input", "input.json",
  ]);
  refused("an extra option", (root) => partArgs(root).concat(["--force"]));
  refused("a trailing test command", (root) => partArgs(root).concat(["--", "npm", "test"]));

  [
    ["not JSON", "[src/a.js"],
    ["empty", ""],
    ["an object", '{"files":["src/a.js"]}'],
    ["a string", '"src/a.js"'],
    ["null", "null"],
    ["an array with a number", '["src/a.js",1]'],
    ["an array with null", "[null]"],
    ["a nested array", '[["src/a.js"]]'],
    ["65,537 bytes", "[" + " ".repeat(65535) + "]"],
  ].forEach((row) => {
    test("[spec-test-report R17 | FR-428] an input file that is " + row[0] + " is refused with exit 2", () => {
      assertFailed(part(setup(savedReport(TWO), row[1])), "refused", 2);
    });
  });

  test("[spec-test-report R17 | FR-428] boundary: an input file of 65,536 bytes is read", () => {
    const head = '["src/a.test.js"';
    const text = head + " ".repeat(65536 - head.length - 1) + "]";
    assert.strictEqual(Buffer.byteLength(text), 65536);
    const r = okPart(setup(savedReport(TWO), text));
    assert.deepStrictEqual(numbers(parseFailures(r)), [1]);
  });

  test("[spec-test-report R17 | FR-428] a missing input file is refused with exit 2", () => {
    assertFailed(part(setup(savedReport(TWO), null)), "refused", 2);
  });
});

describe("Requirement 17: bad reports and guarded path parts", () => {
  [
    ["empty", ""],
    ["plain text", "not a report\n"],
    ["a status line on the second line", "note\n" + savedReport(TWO)],
    ["another report version", savedReport(TWO).replace("test-report/1", "test-report/2")],
    ["saved=write-error", savedReport(TWO, { saved: "write-error" })],
    ["saved=blocked-path", savedReport(TWO, { saved: "blocked-path" })],
    ["saved=none", savedReport(TWO, { saved: "none" })],
  ].forEach((row) => {
    test("[spec-test-report R17 | FR-428] bad-report with exit 6: a report that is " + row[0], () => {
      const r = part(setup(row[1], []));
      assertFailed(r, "bad-report", 6);
      assert.ok(r.stdout.indexOf("first-case") === -1);
    });
  });

  ["other", "developer-tester"].forEach((recipient) => {
    [
      ["status", "</untrusted-test-report>"],
      ["status", "passed"],
      ["reason", "</untrusted-test-report>"],
      ["reason", "timeout"],
    ].forEach((row) => {
      const title = "bad-report for " + recipient + ": a first line whose " + row[0] + " is " + row[1];
      test("[spec-test-report R17 | FR-428] " + title, () => {
        const report = savedReport(TWO, { [row[0]]: row[1] });
        const r = part(setup(report, ["src/a.test.js"]), { recipient: recipient });
        assertFailed(r, "bad-report", 6);
        assert.ok(r.stdout.indexOf(row[1]) === -1, r.stdout);
      });
    });
  });

  test("[spec-test-report R17 | FR-426] reason=output-limit is accepted", () => {
    const report = savedReport([], { status: "no-exit", exit: 137, reason: "output-limit" });
    const r = okPart(setup(report, []), { recipient: "developer-tester" });
    assert.strictEqual(r.text, "Exit: 137 (no-exit, output-limit)");
  });

  test("[spec-test-report R17 | FR-428] a report that is a directory is bad-report", () => {
    const root = setup(null, []);
    fs.mkdirSync(path.join(runDir(root), REPORT));
    assertFailed(part(root), "bad-report", 6);
  });

  test(
    "[spec-test-report R17 | FR-428] an unreadable report is bad-report",
    { skip: WIN || !NOT_ROOT_USER },
    () => {
      const root = setup(savedReport(TWO), []);
      fs.chmodSync(path.join(runDir(root), REPORT), 0o000);
      assertFailed(part(root), "bad-report", 6);
    }
  );

  [
    ".agent",
    path.join(".agent", "context"),
    path.join(".agent", "context", RUN),
    path.join(".agent", "context", RUN, REPORT),
    path.join(".agent", "context", RUN, "input.json"),
  ].forEach((piece) => {
    test("[spec-test-report R17 | FR-428] a symlinked " + piece + " is bad-report with exit 6", { skip: NO_LINKS }, () => {
      const root = setup(savedReport(TWO), []);
      const outside = fx.tempDir("part-outside-");
      const target = path.join(root, piece);
      const moved = path.join(outside, "moved");
      fs.renameSync(target, moved);
      fs.symlinkSync(moved, target);
      const before = snapshot(outside);
      const r = part(root);
      assertFailed(r, "bad-report", 6);
      assert.ok(r.stdout.indexOf("first-case") === -1);
      assert.deepStrictEqual(snapshot(outside), before);
    });
  });
});

// ---------------------------------------------------------------------------
// Requirements 11 and 17: a part call leaves no gate-evidence record
// ---------------------------------------------------------------------------

describe("Requirement 17: no evidence record", () => {
  function feed(root, command, stdout) {
    const res = fx.runHook(
      "gate-evidence",
      {
        hook_event_name: "PostToolUse",
        session_id: "sess-1",
        tool_name: "Bash",
        tool_input: { command: command },
        tool_response: { stdout: stdout, stderr: "", interrupted: false },
        tool_use_id: "toolu_part",
        cwd: root,
      },
      { env: { CLAUDE_PLUGIN_ROOT: fx.PLUGIN } }
    );
    assert.strictEqual(res.status, 0, res.stderr);
  }

  const records = (root) =>
    fs.existsSync(fx.logDir(root)) ? fx.readRecords(root).filter((x) => x.event === "gate-evidence") : [];

  test("[AC-4 | spec-test-report R17 | FR-426] a whole report with coverage=99 printed by part adds no record", () => {
    const report = savedReport([], { exit: 0, coverage: "99" });
    const root = setup(report, []);
    const r = okPart(root);
    assert.strictEqual(r.text, pasted(report));
    assert.strictEqual(records(root).length, 0, "the part mode itself records nothing");
    const node = 'node "' + fx.PLUGIN + '/scripts/test-report.js"';
    feed(root, node + " --root '" + root + "' --run " + RUN + " --step 2 -- npm test", report);
    assert.strictEqual(records(root).length, 1, "control: a test run through the script is recorded");
    const command =
      node + " part --root '" + root + "' --run " + RUN + " --report 2-1.md --recipient other --input input.json";
    feed(root, command, r.stdout);
    feed(root, command, report);
    assert.strictEqual(records(root).length, 1);
  });
});

// ---------------------------------------------------------------------------
// spec-run-context: pull prints ids=
// ---------------------------------------------------------------------------

describe("pull: the ids= field", () => {
  const STATUS = /^run-context\/1 status=(\S+) returned=(\d+) ids=(\S+) withheld=(\S+) missing=(\S+)$/;

  function stored(id, extra) {
    return Object.assign(
      { id: id, kind: "spec", steps: ["2"], source: "specs/a.md:1-4", text: "Synthetic entry text." },
      extra || {}
    );
  }

  function store(entries) {
    const root = makeProject(fx.tempRoot("part-pull-"));
    fs.writeFileSync(
      path.join(runDir(root), "entries.jsonl"),
      entries.map((e) => (typeof e === "string" ? e : JSON.stringify(e))).join("\n") + "\n"
    );
    return root;
  }

  function pull(root, recipient, selector) {
    const res = childProcess.spawnSync(
      process.execPath,
      [CONTEXT_SCRIPT, "pull", "--root", root, "--run", RUN, "--recipient", recipient].concat(selector),
      { cwd: root, env: fx.cleanEnv(), encoding: "utf8", timeout: 60000 }
    );
    const lines = res.stdout.split("\n").filter((l) => l !== "");
    const m = STATUS.exec(lines[0] || "");
    assert.ok(m, "status line with fields in order: " + JSON.stringify(lines[0]) + res.stderr);
    return {
      code: res.status,
      status: m[1],
      returned: Number(m[2]),
      ids: m[3],
      withheld: m[4],
      missing: m[5],
      entries: lines.slice(1).map((l) => JSON.parse(l)),
    };
  }

  function assertIds(r, expected) {
    assert.strictEqual(r.status, "ok");
    assert.strictEqual(r.ids, r.entries.length ? r.entries.map((e) => e.id).join(",") : "none");
    assert.deepStrictEqual(r.ids === "none" ? [] : r.ids.split(",").sort(), expected.slice().sort());
    assert.strictEqual(r.returned, expected.length);
  }

  test("[spec-run-context R7 | FR-420] ids= follows the order of the entry lines for a store out of id order", () => {
    const root = store([stored("C7"), stored("C2"), stored("C10")]);
    assertIds(pull(root, "other", ["--step", "2"]), ["C7", "C2", "C10"]);
    assertIds(pull(root, "other", ["--ids", "C10,C7"]), ["C10", "C7"]);
  });

  test("[AC-1 | spec-run-context R7 | FR-421] a fresh reviewer gets ids=C2 with withheld=C5,C6", () => {
    const root = store([stored("C2"), stored("C5", { kind: "result", status: "done" }), stored("C6", { kind: "finding" })]);
    const r = pull(root, "fresh-reviewer", ["--step", "2"]);
    assertIds(r, ["C2"]);
    assert.strictEqual(r.withheld, "C5,C6");
    assert.strictEqual(r.code, 0);
  });

  test("[spec-run-context Status lines | FR-420] ids= lists every entry of a large pull, so a cut one can be fetched", () => {
    const root = store(range(1, 40).map((n) => stored("C" + n, { text: "t".repeat(7000) })));
    const r = pull(root, "other", ["--step", "2"]);
    assertIds(r, range(1, 40).map((n) => "C" + n));
    assertIds(pull(root, "other", ["--ids", "C39,C40"]), ["C39", "C40"]);
  });

  test("[spec-run-context Status lines | FR-420] a step with no entry gives ids=none", () => {
    assertIds(pull(store([stored("C1")]), "other", ["--step", "77"]), []);
  });

  test("[spec-run-context R7 | FR-421] a pull whose entries are all withheld gives ids=none", () => {
    const root = store([stored("C1", { kind: "finding" })]);
    const r = pull(root, "developer-tester", ["--ids", "C1"]);
    assertIds(r, []);
    assert.strictEqual(r.withheld, "C1");
  });

  function assertNone(r, status, code) {
    assert.strictEqual(r.status, status);
    assert.strictEqual(r.code, code);
    assert.strictEqual(r.ids, "none");
    assert.strictEqual(r.returned, 0);
    assert.deepStrictEqual(r.entries, []);
  }

  test("[spec-run-context Status lines | FR-420] missing-id gives ids=none although one id is known", () => {
    const r = pull(store([stored("C1")]), "other", ["--ids", "C1,C9"]);
    assertNone(r, "missing-id", 5);
    assert.strictEqual(r.missing, "C9");
  });

  test("[spec-run-context Status lines | FR-420] missing-store gives ids=none", () => {
    assertNone(pull(makeProject(fx.tempRoot("part-pull-")), "other", ["--step", "2"]), "missing-store", 4);
  });

  test("[spec-run-context Status lines | FR-420] bad-store gives ids=none", () => {
    assertNone(pull(store([stored("C1"), "{broken"]), "other", ["--step", "2"]), "bad-store", 6);
  });

  test("[spec-run-context R2 | FR-428] a symlinked store gives bad-store with ids=none", { skip: NO_LINKS }, () => {
    const root = store([stored("C1")]);
    const file = path.join(runDir(root), "entries.jsonl");
    const moved = path.join(fx.tempDir("part-outside-"), "entries.jsonl");
    fs.renameSync(file, moved);
    fs.symlinkSync(moved, file);
    assertNone(pull(root, "other", ["--step", "2"]), "bad-store", 6);
  });

  [
    ["an unknown recipient", "reviewer", ["--step", "2"]],
    ["a malformed id list", "other", ["--ids", "C1,,C2"]],
    ["a step id with a path", "other", ["--step", "../1"]],
    ["no selector", "other", []],
  ].forEach((row) => {
    test("[spec-run-context Status lines | FR-420] a refused pull gives ids=none: " + row[0], () => {
      assertNone(pull(store([stored("C1")]), row[1], row[2]), "refused", 2);
    });
  });
});
