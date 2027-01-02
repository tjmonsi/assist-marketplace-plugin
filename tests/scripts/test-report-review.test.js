// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box review cases for the report script plugins/assist-plugin/scripts/test-report.js, beside
// test-report.test.js. Written from specs/spec-test-report.md (Requirements 9 and 10) only; the spec has no
// SPEC-NNN id, so it is cited by file name. All secrets are synthetic and built at run time.
//
// Two rules the cases below check are not yet in that spec: a line that holds an escape sequence or control
// byte and holds a secret (also one visible only once the sequence or byte is removed) is masked as a whole
// line, and a Jest project name may be up to five words.
//
// Run: node --test tests/scripts/test-report-review.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const SCRIPT = path.join(fx.PLUGIN, "scripts", "test-report.js");
const WIN = process.platform === "win32";
const RUN = "task-plan-demo-20270101-000000";
const STEP = "4";
const STATUS_RE = /^test-report\/1 status=(\S+) exit=(\d+) coverage=(\S+) parser=(\S+) saved=(\S+) reason=(\S+)$/;

const AWS_KEY = ["AK", "IA", "IOSFODNN7", "EXAMPLE"].join("");
const GH_TOKEN = ["gh", "p_"].join("") + "a1B2c3D4e".repeat(4);
const SLACK_TOKEN = ["xo", "xb-"].join("") + "739182640517-628405193746-" + "AbCdEfGhIjKlMnOpQrStUvWx";
const SK_ANT_KEY = ["sk", "-ant-"].join("") + "api03-" + "Q7rT2yU9iO4pA1sD8fG3hJ6kL5zX0cVbN7mW2eR";
const PASSWORD_VALUE = "Zq9x".repeat(6);
const PASSWORD_HEAD = "Kd83hfQmLs01";
const PASSWORD_TAIL = "Zp47wXt92nbV";
const MORE_KEY_CHARS = "Mn45Pq67Rs89Tu01";
const KEY_HEADER = ["-----BEGIN", "RSA", "PRIVATE", "KEY-----"].join(" ");
const KEY_FOOTER = KEY_HEADER.replace("BEGIN", "END");
const KEY_BODY = ["MIIEfakeBodyLineOne", "QWERTYfakeBodyLineTwo"].map((s) => s + "x".repeat(20));

after(() => {
  fx.cleanup();
});

const T = (name, fn) => test(name, { skip: WIN ? "the fake runners need a shebang" : false }, fn);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

// The fake `npm`: prints spec.stdout, or floods spec.floodLine until about spec.floodMiB is written.
const SHIM = [
  "#!" + process.execPath,
  '"use strict";',
  'const fs = require("fs");',
  'const spec = JSON.parse(fs.readFileSync(process.env.FAKE_SPEC, "utf8"));',
  'const out = Buffer.from(spec.stdout || "");',
  "let done = 0;",
  "while (done < out.length) {",
  '  try { done += fs.writeSync(1, out, done); } catch (e) { if (e.code !== "EAGAIN") break; }',
  "}",
  "if (spec.floodMiB) {",
  "  const chunk = Buffer.from(spec.floodLine.repeat(8192));",
  "  let left = spec.floodMiB * 1024 * 1024;",
  "  flood: while (left > 0) {",
  "    let off = 0;",
  "    while (off < chunk.length) {",
  '      try { off += fs.writeSync(1, chunk, off); } catch (e) { if (e.code !== "EAGAIN") break flood; }',
  "    }",
  "    left -= chunk.length;",
  "  }",
  "}",
  "process.exitCode = spec.exit || 0;",
  "",
].join("\n");

function project(files) {
  const root = fx.tempRoot("test-report-review-");
  fs.mkdirSync(path.join(root, ".agent", "main-plan"), { recursive: true });
  fs.writeFileSync(path.join(root, ".agent", "main-plan", RUN + ".md"), "# plan\n");
  (files || []).forEach((f) => {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), "fixture\n");
  });
  const bin = fx.tempDir("test-report-review-bin-");
  fs.writeFileSync(path.join(bin, "npm"), SHIM);
  fs.chmodSync(path.join(bin, "npm"), 0o755);
  return { root: root, bin: bin, specFile: path.join(bin, "spec.json") };
}

function run(p, spec, timeout) {
  fs.writeFileSync(p.specFile, JSON.stringify(spec));
  const res = childProcess.spawnSync(
    process.execPath,
    [SCRIPT, "--root", p.root, "--run", RUN, "--step", STEP, "--", "npm", "test"],
    {
      cwd: p.root,
      env: fx.cleanEnv({ PATH: p.bin + path.delimiter + process.env.PATH, FAKE_SPEC: p.specFile }),
      encoding: "utf8",
      timeout: timeout || 60000,
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  const first = (res.stdout || "").split("\n")[0];
  const m = STATUS_RE.exec(first);
  assert.ok(m, "the first line is the status line; got " + JSON.stringify(first) + " stderr: " + res.stderr);
  return {
    p: p,
    code: res.status,
    out: res.stdout,
    lines: res.stdout.split("\n"),
    fields: { status: m[1], exit: Number(m[2]), saved: m[5], reason: m[6] },
  };
}

// A failing `npm test` over one output; <ROOT> in the output is the project root.
function failingRun(files, output, timeout) {
  const p = project(files);
  return run(p, { stdout: output.split("<ROOT>").join(p.root), exit: 1 }, timeout);
}

// A real `node --test` run of one file in a fresh project; returns the project and the runner's output.
function realNodeRun(file, source, reporter, extraEnv) {
  const p = project([]);
  fs.mkdirSync(path.dirname(path.join(p.root, file)), { recursive: true });
  fs.writeFileSync(path.join(p.root, file), source);
  const env = fx.cleanEnv({});
  delete env.NODE_TEST_CONTEXT;
  delete env.FORCE_COLOR;
  Object.assign(env, extraEnv || {});
  const res = childProcess.spawnSync(process.execPath, ["--test", "--test-reporter=" + reporter, file], {
    cwd: p.root,
    env: env,
    encoding: "utf8",
    timeout: 60000,
  });
  assert.strictEqual(res.status, 1, res.stdout + res.stderr);
  return { p: p, stdout: res.stdout };
}

function runFile(p, name) {
  return path.join(p.root, ".agent", "context", RUN, name);
}

function tailOf(file, bytes) {
  const size = fs.statSync(file).size;
  assert.ok(size > 1024 * 1024, "log size " + size);
  const tail = Buffer.alloc(bytes);
  const fd = fs.openSync(file, "r");
  try {
    fs.readSync(fd, tail, 0, tail.length, size - tail.length);
  } finally {
    fs.closeSync(fd);
  }
  return tail.toString("utf8");
}

function failures(out) {
  const list = [];
  out.split("\n").forEach((line) => {
    let m = /^Failure (\d+): (.*)$/.exec(line);
    if (m) {
      list.push({ name: m[2], at: null, message: "" });
      return;
    }
    const cur = list[list.length - 1];
    if (!cur) return;
    if ((m = /^At: (.*)$/.exec(line))) cur.at = m[1];
    else if ((m = /^Message: (.*)$/.exec(line))) cur.message = m[1];
    else if (line.startsWith("    ")) cur.message += "\n" + line.slice(4);
  });
  return list;
}

function one(r) {
  const list = failures(r.out);
  assert.strictEqual(list.length, 1, r.out);
  return list[0];
}

function jestFailure(suite, title, line, message, header) {
  return [
    "FAIL " + (header || suite),
    "  \u25cf " + title,
    "",
    "    " + message,
    "",
    "      at Object.<anonymous> (" + suite + ":" + line + ":17)",
    "",
  ].join("\n");
}

function jestSummary(tests) {
  return "Test Suites: 1 failed, 1 total\nTests:       " + tests + "\nSnapshots:   0 total\n";
}

function jestLoadFailure(header) {
  return "FAIL " + header + "\n  \u25cf Test suite failed to run\n\n    SyntaxError: boom-load\n\n" +
    "Test Suites: 1 failed, 1 total\nTests:       0 total\n";
}

// ---------------------------------------------------------------------------
// Requirement 10: each failure keeps its own message
// ---------------------------------------------------------------------------

T("[Req 10, no failure left out | spec-test-report | FR-425] two go packages with one test name: neither message holds the other's text", () => {
  const pkg = (dir, file, line, message) =>
    "=== RUN   TestAdd\n    " + file + ":" + line + ": " + message + "\n--- FAIL: TestAdd (0.00s)\nFAIL\n" +
    "FAIL\texample.com/demo/" + dir + "\t0.01s\n";
  const r = failingRun(
    ["a/a_test.go", "b/b_test.go"],
    pkg("a", "a_test.go", 12, "boom-pkg-a") + pkg("b", "b_test.go", 20, "boom-pkg-b") + "FAIL\n"
  );
  const list = failures(r.out);
  assert.strictEqual(list.length, 2, r.out);
  const a = list.filter((f) => f.message.indexOf("boom-pkg-a") !== -1);
  const b = list.filter((f) => f.message.indexOf("boom-pkg-b") !== -1);
  assert.strictEqual(a.length, 1, r.out);
  assert.strictEqual(b.length, 1, r.out);
  assert.ok(a[0].message.indexOf("boom-pkg-b") === -1, r.out);
  assert.ok(b[0].message.indexOf("boom-pkg-a") === -1, r.out);
});

// ---------------------------------------------------------------------------
// Requirement 9: escape removal never lets a secret past the mask
// ---------------------------------------------------------------------------

// The secret sits in a failure message, so it reaches the log, the saved report, and the printed report.
function assertMasked(message, needles) {
  const r = failingRun(["tests/a.test.js"], jestFailure("tests/a.test.js", "a \u203a secret", 3, message) + jestSummary("1 failed, 1 total"));
  const texts = {
    printed: r.out,
    log: fs.readFileSync(runFile(r.p, "4-1.log"), "utf8"),
    saved: fs.readFileSync(runFile(r.p, "4-1.md"), "utf8"),
  };
  Object.keys(texts).forEach((name) => {
    needles.concat(["\u001b", "\u009b"]).forEach((needle) => {
      assert.ok(texts[name].indexOf(needle) === -1, name + " holds " + JSON.stringify(needle) + "\n" + texts[name]);
    });
    assert.ok(texts[name].indexOf("[masked:") !== -1, name + " has no mask marker\n" + texts[name]);
  });
}

[
  ["directly after ESC", "\u001b"],
  ["after a word character and a color code", "x\u001b[31m"],
  ["after U+009B", "\u009b"],
].forEach((row) => {
  [
    ["AWS key", AWS_KEY],
    ["GitHub token", GH_TOKEN],
  ].forEach((secret) => {
    T("[Req 9, Scenario Colored output | spec-test-report | FR-423 NFR-057] injection: " + secret[0] + " " + row[0] + " is masked", () => {
      // The tail needle catches a key whose first character was eaten as the end of an escape sequence.
      assertMasked("got " + row[1] + secret[1], [secret[1].slice(1)]);
    });
  });
});

[
  ["a bare ESC", "\u001b"],
  ["ESC [", "\u001b["],
  ["U+009B and a space", "\u009b "],
].forEach((row) => {
  T("[Req 9, control sequences | spec-test-report | FR-423 NFR-057] injection: a private-key header directly after " + row[0] + " still masks the key body", () => {
    const message = ["key: " + row[1] + KEY_HEADER].concat(KEY_BODY, [KEY_FOOTER]).join("\n    ");
    assertMasked(message, KEY_BODY);
  });

  T("[Req 9, control sequences | spec-test-report | FR-423 NFR-057] injection: password = \"...\" directly after " + row[0] + " is masked", () => {
    assertMasked("cfg " + row[1] + 'password = "' + PASSWORD_VALUE + '"', [PASSWORD_VALUE]);
  });
});

// Every 8-character run of a secret, so no part of it, its later half included, may survive.
function pieces(secret) {
  const list = [];
  for (let i = 0; i + 8 <= secret.length; i += 1) list.push(secret.slice(i, i + 8));
  return list;
}

// The words around the secret sit on its line, so they are gone only when the whole line is masked.
function assertLineMasked(message, secrets) {
  const needles = secrets.reduce((all, s) => all.concat(pieces(s)), ["zzbefore", "zzafter"]);
  assertMasked("zzbefore " + message + " zzafter", needles);
}

const split = (secret, at, sequence) => secret.slice(0, at) + sequence + secret.slice(at);

[
  ["boundary: an AWS key with a bare ESC after four characters", split(AWS_KEY, 4, "\u001b"), [AWS_KEY]],
  ["boundary: an AWS key with ESC [ after four characters", split(AWS_KEY, 4, "\u001b["), [AWS_KEY]],
  ["boundary: an AWS key split inside its prefix by an unfinished color code", split(AWS_KEY, 2, "\u001b[31"), [AWS_KEY]],
  ["injection: an AWS key with a NUL inside", split(AWS_KEY, 10, "\u0000"), [AWS_KEY]],
  [
    "boundary: a full GitHub token, ESC[7m, and more key characters",
    GH_TOKEN + "\u001b[7m" + MORE_KEY_CHARS,
    [GH_TOKEN, MORE_KEY_CHARS],
  ],
  ["injection: a split Slack token followed by `: text`", split(SLACK_TOKEN, 20, "\u001b[31m") + ": text", [SLACK_TOKEN]],
  ["injection: a split Slack token followed by `\": 1`", '"' + split(SLACK_TOKEN, 20, "\u001b[31m") + '": 1', [SLACK_TOKEN]],
  ["injection: a split sk-ant- key followed by `: text`", split(SK_ANT_KEY, 20, "\u001b[31m") + ": text", [SK_ANT_KEY]],
  ["injection: a split sk-ant- key followed by `\": 1`", '"' + split(SK_ANT_KEY, 20, "\u001b[31m") + '": 1', [SK_ANT_KEY]],
  [
    "injection: a quoted password with a color code and then `/`",
    'password = "' + PASSWORD_HEAD + "\u001b[31m/" + PASSWORD_TAIL + '"',
    [PASSWORD_HEAD, PASSWORD_TAIL],
  ],
  [
    "injection: two secrets, one after a color code and one holding a BEL",
    "x\u001b[31m" + AWS_KEY + ' password = "' + PASSWORD_HEAD + "\u0007" + PASSWORD_TAIL + '"',
    [AWS_KEY, PASSWORD_HEAD, PASSWORD_TAIL],
  ],
  [
    "injection: a GitHub token and an AWS key between NUL bytes",
    GH_TOKEN + "\u0000 some text \u0000" + AWS_KEY,
    [GH_TOKEN, AWS_KEY],
  ],
  ["injection: x, U+009B 31m, and an AWS key", "x\u009b31m" + AWS_KEY, [AWS_KEY]],
].forEach((row) => {
  T("[Req 9, whole-line mask | spec-test-report | FR-423 NFR-057] " + row[0] + " is masked as a whole line", () => {
    assertLineMasked(row[1], row[2]);
  });
});

const color = (line) => "\u001b[31m" + line + "\u001b[0m";

[
  ["a colored header and footer", color(KEY_FOOTER)],
  // If the bare ESC takes the footer's first dash with it, the block never ends and the next line is lost.
  ["a colored header and a footer directly after a bare ESC", "\u001b" + KEY_FOOTER],
].forEach((row) => {
  T("[Req 9, control sequences | spec-test-report | FR-423 NFR-057] boundary: a key block with " + row[0] + " is masked and the plain line after it survives", () => {
    const message = [color(KEY_HEADER)].concat(KEY_BODY, [row[1], "plain-line-after-key"]).join("\n    ");
    const r = failingRun(
      ["tests/a.test.js"],
      jestFailure("tests/a.test.js", "a \u203a block", 3, message) + jestSummary("1 failed, 1 total")
    );
    const log = fs.readFileSync(runFile(r.p, "4-1.log"), "utf8");
    const saved = fs.readFileSync(runFile(r.p, "4-1.md"), "utf8");
    KEY_BODY.forEach((body) => {
      [r.out, log, saved].forEach((text) => assert.ok(text.indexOf(body) === -1, text));
    });
    assert.ok(log.indexOf("[masked:") !== -1, log);
    assert.ok(log.indexOf("plain-line-after-key") !== -1, log);
  });
});

// ---------------------------------------------------------------------------
// Requirement 9: the output limit
// ---------------------------------------------------------------------------

T("[Req 9, output limit | spec-test-report | FR-424] boundary: the saved log of an over-limit run ends standard output on a complete line", () => {
  // 99 bytes does not divide 256 MiB, so a cut at the byte limit would fall inside a line.
  const line = "row " + "ab ".repeat(31) + "z\n";
  assert.notStrictEqual((256 * 1024 * 1024) % line.length, 0);
  const p = project([]);
  const r = run(p, { floodMiB: 258, floodLine: line }, 240000);
  assert.strictEqual(r.fields.status, "no-exit", r.out.slice(0, 500));
  assert.strictEqual(r.fields.reason, "output-limit");
  assert.strictEqual(r.fields.saved, "yes", r.out);
  const lines = tailOf(runFile(p, "4-1.log"), 1000).replace(/\n+$/, "").split("\n");
  assert.strictEqual(lines[lines.length - 1], line.slice(0, -1));
});

T("[Req 9, output limit | spec-test-report | FR-424] boundary: an over-limit run with spaces and no line break ends standard output on a whole word", () => {
  const word = "alpha-bravo ";
  assert.notStrictEqual((256 * 1024 * 1024) % word.length, 0);
  const p = project([]);
  const r = run(p, { floodMiB: 258, floodLine: word }, 240000);
  assert.strictEqual(r.fields.status, "no-exit", r.out.slice(0, 500));
  assert.strictEqual(r.fields.reason, "output-limit");
  assert.strictEqual(r.fields.saved, "yes", r.out);
  const tail = tailOf(runFile(p, "4-1.log"), 1000).replace(/\s+$/, "");
  assert.ok(tail.endsWith(" alpha-bravo"), JSON.stringify(tail.slice(-40)));
});

// ---------------------------------------------------------------------------
// Requirement 10: runner output shapes
// ---------------------------------------------------------------------------

T("[Req 10, Scenario Jest failures | spec-test-report | FR-425] the `Summary of all failing tests` repeat is listed once", () => {
  const block = jestFailure("tests/a.test.js", "a \u203a once", 6, "boom-once");
  const r = failingRun(
    ["tests/a.test.js"],
    block + "Summary of all failing tests\n" + block + "\n" + jestSummary("1 failed, 1 total")
  );
  const f = one(r);
  assert.strictEqual(f.at, "tests/a.test.js:6", r.out);
  assert.ok(f.message.indexOf("boom-once") !== -1, r.out);
});

const PYTEST_ERRORS = "==================================== ERRORS ====================================\n";
const PYTEST_INFO = "=========================== short test summary info ============================\n";

T("[Req 10, load failure | spec-test-report | FR-425] a pytest collection ERROR header and summary give one failure", () => {
  const r = failingRun(
    ["tests/test_bad.py"],
    PYTEST_ERRORS +
      "_____________________ ERROR collecting tests/test_bad.py ______________________\n" +
      "ImportError while importing test module '<ROOT>/tests/test_bad.py'.\n" +
      "Traceback:\ntests/test_bad.py:1: in <module>\n    import nothing\n" +
      "E   ModuleNotFoundError: No module named 'nothing'\n" +
      PYTEST_INFO +
      "ERROR tests/test_bad.py\n" +
      "!!!!!!!!!!!!!!!!!!!! Interrupted: 1 error during collection !!!!!!!!!!!!!!!!!!!!\n" +
      "=============================== 1 error in 0.10s ===============================\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("tests/test_bad.py") !== -1, r.out);
  assert.strictEqual(f.at, "tests/test_bad.py:1", r.out);
  assert.ok(f.message.indexOf("ModuleNotFoundError") !== -1, r.out);
  assert.ok(r.lines.indexOf("Counts: total=1 passed=0 failed=1 skipped=0") !== -1, r.out);
});

T("[Req 10, pytest errors count as failed | spec-test-report | FR-425] a pytest setup error is one failure with name, line, and message", () => {
  const r = failingRun(
    ["tests/test_db.py"],
    PYTEST_ERRORS +
      "_______________________ ERROR at setup of test_db _______________________\n\n" +
      "    @pytest.fixture\n    def db():\n>       raise RuntimeError(\"boom-setup\")\n" +
      "E       RuntimeError: boom-setup\n\ntests/test_db.py:4: RuntimeError\n" +
      PYTEST_INFO +
      "ERROR tests/test_db.py::test_db - RuntimeError: boom-setup\n" +
      "=============================== 1 error in 0.05s ===============================\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("test_db") !== -1, r.out);
  assert.strictEqual(f.at, "tests/test_db.py:4", r.out);
  assert.ok(f.message.indexOf("boom-setup") !== -1, r.out);
});

T("[Req 10, no failure left out | spec-test-report | FR-425] a pytest FAILED entry and an ERROR folder entry are both listed", () => {
  const r = failingRun(
    ["tests/test_a.py", "tests/pkg/__init__.py"],
    PYTEST_INFO +
      "FAILED tests/test_a.py::test_one - assert False\n" +
      "ERROR tests/pkg - ImportError: boom-folder\n" +
      "========================= 1 failed, 1 error in 0.10s ==========================\n"
  );
  const list = failures(r.out);
  assert.strictEqual(list.length, 2, r.out);
  assert.ok(list.some((f) => f.name.indexOf("test_one") !== -1), r.out);
  assert.ok(list.some((f) => f.name.indexOf("tests/pkg") !== -1), r.out);
  assert.ok(r.lines.indexOf("Counts: total=2 passed=0 failed=2 skipped=0") !== -1, r.out);
});

T("[Req 10, paths | spec-test-report | FR-425] boundary: a pytest section with a `_ _ _` separator stays one failure with its own-file line and message", () => {
  const r = failingRun(
    ["tests/test_sep.py", "src/helper.py"],
    "=================================== FAILURES ===================================\n" +
      "___________________________________ test_sep ___________________________________\n\n" +
      "    def test_sep():\n>       helper()\n\ntests/test_sep.py:3: \n" +
      "_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _\n\n" +
      "    def helper():\n>       assert False, \"boom-sep\"\nE       AssertionError: boom-sep\n\n" +
      "src/helper.py:2: AssertionError\n" +
      PYTEST_INFO +
      "FAILED tests/test_sep.py::test_sep - AssertionError: boom-sep\n" +
      "============================== 1 failed in 0.03s ===============================\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("test_sep") !== -1, r.out);
  assert.strictEqual(f.at, "tests/test_sep.py:3", r.out);
  assert.ok(f.message.indexOf("boom-sep") !== -1, r.out);
});

T("[Req 10, messages | spec-test-report | FR-425] boundary: the message holds an E line that only the text below a pytest `_ _ _` separator gives", () => {
  const r = failingRun(
    ["tests/test_sep.py", "src/helper.py"],
    "=================================== FAILURES ===================================\n" +
      "___________________________________ test_sep ___________________________________\n\n" +
      "    def test_sep():\n>       helper()\n\ntests/test_sep.py:3: \n" +
      "_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _\n\n" +
      "    def helper():\n>       check()\nE       AssertionError: boom-sep below-only-word\n\n" +
      "src/helper.py:2: AssertionError\n" +
      PYTEST_INFO +
      "FAILED tests/test_sep.py::test_sep - AssertionError: boom-sep\n" +
      "============================== 1 failed in 0.03s ===============================\n"
  );
  assert.ok(one(r).message.indexOf("below-only-word") !== -1, r.out);
});

T("[Req 10, go test without -v | spec-test-report | FR-425] output that follows the result line belongs to that failure", () => {
  const r = failingRun(
    ["add_test.go"],
    "--- FAIL: TestAdd (0.00s)\n    add_test.go:12: boom-after\nFAIL\nFAIL\texample.com/demo\t0.01s\nFAIL\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("TestAdd") !== -1, r.out);
  assert.strictEqual(f.at, "add_test.go:12", r.out);
  assert.ok(f.message.indexOf("boom-after") !== -1, r.out);
});

T("[Req 10, messages | spec-test-report | FR-425] a go parallel test under -v has no `=== PAUSE` in its message", () => {
  const r = failingRun(
    ["a_test.go"],
    "=== RUN   TestA\n=== PAUSE TestA\n=== RUN   TestB\n=== PAUSE TestB\n=== CONT  TestA\n" +
      "    a_test.go:8: boom-parallel\n=== CONT  TestB\n--- FAIL: TestA (0.00s)\n--- PASS: TestB (0.00s)\n" +
      "FAIL\nFAIL\texample.com/demo\t0.01s\nFAIL\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("TestA") !== -1, r.out);
  assert.ok(f.message.indexOf("boom-parallel") !== -1, r.out);
  assert.ok(f.message.indexOf("=== PAUSE") === -1, r.out);
});

T("[Req 10, load failure | spec-test-report | FR-425] a go build failure is listed with file, line, and error", () => {
  const r = failingRun(
    ["add_test.go"],
    "# example.com/demo [example.com/demo.test]\n./add_test.go:5:2: undefined: Nope\n" +
      "FAIL\texample.com/demo [build failed]\nFAIL\n"
  );
  const f = one(r);
  assert.strictEqual(f.at, "add_test.go:5", r.out);
  assert.ok(f.message.indexOf("undefined: Nope") !== -1, r.out);
});

T("[Req 10, no failure left out | spec-test-report | FR-425] Vitest headers that share one error are each listed with it", () => {
  const r = failingRun(
    ["tests/a.test.ts"],
    " FAIL  tests/a.test.ts > first-shared\n FAIL  tests/a.test.ts > second-shared\n" +
      "AssertionError: boom-shared\n \u276f tests/a.test.ts:6:19\n\n" +
      " Test Files  1 failed (1)\n      Tests  2 failed (2)\n"
  );
  const list = failures(r.out);
  assert.strictEqual(list.length, 2, r.out);
  ["first-shared", "second-shared"].forEach((name) => {
    const f = list.find((x) => x.name.indexOf(name) !== -1);
    assert.ok(f, name + "\n" + r.out);
    assert.strictEqual(f.at, "tests/a.test.ts:6", r.out);
    assert.ok(f.message.indexOf("boom-shared") !== -1, r.out);
  });
});

T("[Req 10, paths | spec-test-report | FR-425] a Jest project name before the path with a project-relative stack: At: names the real file", () => {
  const r = failingRun(
    ["packages/web/tests/a.test.js"],
    jestFailure("tests/a.test.js", "a \u203a project", 6, "boom-project", "web packages/web/tests/a.test.js") +
      jestSummary("1 failed, 1 total")
  );
  const f = one(r);
  assert.strictEqual(f.at, "packages/web/tests/a.test.js:6", r.out);
  assert.ok(f.message.indexOf("boom-project") !== -1, r.out);
});

T("[Req 10, load failure | spec-test-report | FR-425] a Jest project name before a file that fails to load: At: names the real file", () => {
  const r = failingRun(["packages/web/tests/broken.test.js"], jestLoadFailure("web packages/web/tests/broken.test.js"));
  const f = one(r);
  assert.ok(/^packages\/web\/tests\/broken\.test\.js(:(\d+|unknown))?$/.test(f.at), "At: " + f.at + "\n" + r.out);
  assert.strictEqual(f.name, "packages/web/tests/broken.test.js", r.out);
});

T("[Req 10, paths | spec-test-report | FR-425] boundary: a Jest project name of five words resolves to the file", () => {
  const r = failingRun(
    ["packages/web/tests/broken.test.js"],
    jestLoadFailure("one two three four five packages/web/tests/broken.test.js")
  );
  const f = one(r);
  assert.strictEqual(f.name, "packages/web/tests/broken.test.js", r.out);
  assert.ok(/^packages\/web\/tests\/broken\.test\.js(:(\d+|unknown))?$/.test(f.at), "At: " + f.at + "\n" + r.out);
});

T("[Req 10, paths | spec-test-report | FR-425] invalid: a Jest project name of six words does not resolve to the file", () => {
  const r = failingRun(
    ["packages/web/tests/broken.test.js"],
    jestLoadFailure("one two three four five six packages/web/tests/broken.test.js")
  );
  const f = one(r);
  assert.notStrictEqual(f.name, "packages/web/tests/broken.test.js", r.out);
  assert.ok(!/^packages\/web\/tests\/broken\.test\.js/.test(String(f.at)), "At: " + f.at + "\n" + r.out);
});

const projectFailure = (header) =>
  jestFailure("packages/web/tests/a.test.js", "a \u203a words", 6, "boom-words", header) +
  jestSummary("1 failed, 1 total");

T("[Req 10, paths | spec-test-report | FR-425] boundary: a five-word project name with a stack that names the file gives At: with its line", () => {
  const r = failingRun(
    ["packages/web/tests/a.test.js"],
    projectFailure("one two three four five packages/web/tests/a.test.js")
  );
  assert.strictEqual(one(r).at, "packages/web/tests/a.test.js:6", r.out);
});

T("[Req 10, paths | spec-test-report | FR-425] invalid: a six-word project name with a stack that names the file gives At: without a line", () => {
  const r = failingRun(
    ["packages/web/tests/a.test.js"],
    projectFailure("one two three four five six packages/web/tests/a.test.js")
  );
  const f = one(r);
  assert.ok(!/:\d+$/.test(String(f.at)), "At: " + f.at + "\n" + r.out);
});

T("[Req 10, load failure | spec-test-report | FR-425] a Jest FAIL header with a duration names a file that fails to load", () => {
  const r = failingRun(["tests/a.test.js"], jestLoadFailure("tests/a.test.js (5.2 s)"));
  const f = one(r);
  assert.strictEqual(f.name, "tests/a.test.js", r.out);
  assert.ok(/^tests\/a\.test\.js(:(\d+|unknown))?$/.test(f.at), "At: " + f.at + "\n" + r.out);
});

["(52 MB heap size)", "(5.2 s, 52 MB heap size)"].forEach((suffix) => {
  T("[Req 10, load failure | spec-test-report | FR-425] boundary: a Jest suite line ending " + suffix + " names the file", () => {
    const r = failingRun(["tests/a.test.js"], jestLoadFailure("tests/a.test.js " + suffix));
    const f = one(r);
    assert.strictEqual(f.name, "tests/a.test.js", r.out);
    assert.ok(/^tests\/a\.test\.js(:(\d+|unknown))?$/.test(f.at), "At: " + f.at + "\n" + r.out);
  });
});

T("[Req 10, load failure | spec-test-report | FR-425] boundary: two spaces after a Jest project name still name the file", () => {
  const r = failingRun(["packages/web/tests/broken.test.js"], jestLoadFailure("web  packages/web/tests/broken.test.js"));
  const f = one(r);
  assert.strictEqual(f.name, "packages/web/tests/broken.test.js", r.out);
  assert.ok(/^packages\/web\/tests\/broken\.test\.js(:(\d+|unknown))?$/.test(f.at), "At: " + f.at + "\n" + r.out);
});

// A load-failure block; `stack` is the path:line the block names, if it names one.
const loadBlock = (header, stack) =>
  "FAIL " + header + "\n  \u25cf Test suite failed to run\n\n    SyntaxError: boom-load\n\n" +
  (stack ? "      at Object.<anonymous> (" + stack + ":17)\n\n" : "");

T("[Req 10, paths | spec-test-report | FR-425] boundary: two spaces after a project name name a file that is not on disk", () => {
  // The second file does not exist, so no disk check can recover its path from the header.
  const r = failingRun(
    ["packages/web/tests/a.test.js"],
    loadBlock("web  packages/web/tests/a.test.js", "packages/web/tests/a.test.js:3") +
      loadBlock("web  packages/web/tests/gone.test.js") +
      "Test Suites: 2 failed, 2 total\nTests:       0 total\n"
  );
  assert.deepStrictEqual(
    failures(r.out).map((f) => f.name),
    ["packages/web/tests/a.test.js", "packages/web/tests/gone.test.js"],
    r.out
  );
});

T("[Req 10, paths | spec-test-report | FR-425] a Jest project name learned from one suite applies to a suite whose file is not on disk", () => {
  // The name is learned from the first suite's path:line; the second suite has no stack.
  const r = failingRun(
    ["packages/web/tests/a.test.js"],
    loadBlock("web packages/web/tests/a.test.js", "packages/web/tests/a.test.js:3") +
      loadBlock("web packages/web/tests/gone.test.js") +
      "Test Suites: 2 failed, 2 total\nTests:       0 total\n"
  );
  assert.deepStrictEqual(
    failures(r.out).map((f) => f.name),
    ["packages/web/tests/a.test.js", "packages/web/tests/gone.test.js"],
    r.out
  );
});

T("[Req 10, paths | spec-test-report | FR-425] a Jest FAIL header with a duration keeps At: on the real file", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    jestFailure("tests/a.test.js", "a \u203a slow", 6, "boom-slow", "tests/a.test.js (5.2 s)") +
      jestSummary("1 failed, 1 total")
  );
  assert.strictEqual(one(r).at, "tests/a.test.js:6", r.out);
});

T("[Req 10, runner recognition | spec-test-report | FR-425] invalid candidate: a pytest captured log line starting ERROR is not a failure", () => {
  const r = failingRun(
    ["tests/test_net.py"],
    "=================================== FAILURES ===================================\n" +
      "__________________________________ test_conn ___________________________________\n\n" +
      "    def test_conn():\n>       assert False\nE       assert False\n\ntests/test_net.py:5: AssertionError\n" +
      "------------------------------ Captured log call -------------------------------\n" +
      "ERROR connect to ::1 failed\n" +
      PYTEST_INFO +
      "FAILED tests/test_net.py::test_conn - assert False\n" +
      "============================== 1 failed in 0.03s ===============================\n"
  );
  assert.ok(one(r).name.indexOf("test_conn") !== -1, r.out);
});

T("[Req 10, runner recognition | spec-test-report | FR-425] go Example output with a line `ok` keeps the whole message", () => {
  const r = failingRun(
    ["ex_test.go"],
    "--- FAIL: ExampleHello (0.00s)\ngot:\nhello\nok\nafter-ok-marker\nwant:\nboom-want\n" +
      "FAIL\nFAIL\texample.com/demo\t0.01s\nFAIL\n"
  );
  const f = one(r);
  assert.ok(f.name.indexOf("ExampleHello") !== -1, r.out);
  const lines = f.message.split("\n").map((l) => l.trim());
  ["ok", "after-ok-marker", "boom-want"].forEach((part) => assert.ok(lines.indexOf(part) !== -1, part + "\n" + r.out));
});

const HASH_TEST = 'const { test } = require("node:test");\ntest("handles # in urls", () => { throw new Error("boom-hash"); });\n';

["spec", "tap"].forEach((reporter) => {
  T("[Req 10, real output | spec-test-report | FR-425] a node " + reporter + "-reporter test named `handles # in urls` keeps its name", () => {
    const real = realNodeRun("tests/hash.test.js", HASH_TEST, reporter);
    const r = run(real.p, { stdout: real.stdout, exit: 1 });
    assert.strictEqual(one(r).name.trim(), "handles # in urls", r.out);
  });

  T("[Req 10, real output | spec-test-report | FR-425] a node " + reporter + "-reporter failing subtest does not list its parent as a second failure", () => {
    const real = realNodeRun(
      "tests/sub.test.js",
      'const { test } = require("node:test");\n' +
        'test("parent-suite", async (t) => { await t.test("child-case", () => { throw new Error("boom-child"); }); });\n',
      reporter
    );
    const r = run(real.p, { stdout: real.stdout, exit: 1 });
    const f = one(r);
    assert.ok(f.name.indexOf("child-case") !== -1, r.out);
    assert.ok(f.message.indexOf("boom-child") !== -1, r.out);
  });

  T("[Req 10, real output | spec-test-report | FR-425] invalid candidate: a node " + reporter + "-reporter failing todo is not listed", () => {
    const real = realNodeRun(
      "tests/todo.test.js",
      'const { test } = require("node:test");\n' +
        'test("real-failure", () => { throw new Error("boom-real"); });\n' +
        'test("pending-item", { todo: true }, () => { throw new Error("boom-todo"); });\n',
      reporter
    );
    const r = run(real.p, { stdout: real.stdout, exit: 1 });
    assert.ok(one(r).name.indexOf("real-failure") !== -1, r.out);
  });
});

// Exactly the expected tests are listed, each with its name and, where the runner prints it, its own line.
// Each test body sits on its test() line, so the thrown location and the declared one are the same.
function assertRealFailures(real, file, expected) {
  const r = run(real.p, { stdout: real.stdout, exit: 1 });
  const list = failures(r.out);
  const context = r.out + "\n--- runner output ---\n" + real.stdout;
  assert.strictEqual(list.length, expected.length, context);
  expected.forEach((e) => {
    const f = list.find((x) => x.name.indexOf(e.name) !== -1);
    assert.ok(f, e.name + " is not listed\n" + context);
    assert.ok(f.name.indexOf("unknown") === -1, context);
    if (real.stdout.indexOf(file + ":" + e.line + ":") !== -1) {
      assert.strictEqual(f.at, file + ":" + e.line, context);
    } else if (real.stdout.indexOf(file) !== -1) {
      assert.ok(String(f.at).startsWith(file), "At: " + f.at + "\n" + context);
    }
  });
}

["spec", "tap"].forEach((reporter) => {
  T("[Req 10, real output | spec-test-report | FR-425] a node " + reporter + "-reporter failing test inside a describe is listed alone, with name and place", () => {
    const file = "tests/group.test.js";
    const real = realNodeRun(
      file,
      'const { describe, test } = require("node:test");\n' +
        'describe("outer-group", () => {\n' +
        '  test("grouped-case", () => { throw new Error("boom-grouped"); });\n' +
        "});\n",
      reporter
    );
    assertRealFailures(real, file, [{ name: "grouped-case", line: 3 }]);
  });

  const count = reporter === "spec" ? 3 : 1;
  T("[Req 10, real output | spec-test-report | FR-425] boundary: node " + reporter + "-reporter failing parents with failing children beside passing describes list only the children", () => {
    const file = "tests/mixed.test.js";
    let source = 'const { describe, test } = require("node:test");\n';
    const expected = [];
    for (let i = 1; i <= count; i += 1) {
      source += 'test("parent-' + i + '", async (t) => { await t.test("child-' + i + '", () => { throw new Error("boom-child"); }); });\n';
      source += 'describe("passing-group-' + i + '", () => { test("fine-' + i + '", () => {}); });\n';
      expected.push({ name: "child-" + i, line: 2 * i });
    }
    assertRealFailures(realNodeRun(file, source, reporter), file, expected);
  });

  T("[Req 10, real output | spec-test-report | FR-425] a node " + reporter + "-reporter timed-out test is listed alone, with name and place", () => {
    const file = "tests/time.test.js";
    const real = realNodeRun(
      file,
      'const { test } = require("node:test");\n' +
        'test("slow-case", { timeout: 50 }, () => new Promise((done) => setTimeout(done, 500)));\n',
      reporter
    );
    assertRealFailures(real, file, [{ name: "slow-case", line: 2 }]);
  });
});

// A colored spec-reporter run: one plain failure, one whose title holds a secret, and `extra` if given.
[
  ["no other failure", "", null],
  ["a timed-out test", 'test("slow-case", { timeout: 50 }, () => new Promise((done) => setTimeout(done, 500)));\n', "slow-case"],
  ["a suite failure", 'describe("broken-suite", () => { throw new Error("boom-suite"); });\n', "broken-suite"],
].forEach((row) => {
  T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] injection: node colored title holding a secret stays listed with " + row[0], () => {
    const real = realNodeRun(
      "tests/secret.test.js",
      'const { describe, test } = require("node:test");\n' +
        'test("plain-case", () => { throw new Error("boom-plain"); });\n' +
        'test("uses ' + AWS_KEY + '", () => { throw new Error("boom-masked"); });\n' +
        row[1],
      "spec",
      { FORCE_COLOR: "1" }
    );
    assert.ok(real.stdout.indexOf("\u001b[") !== -1 && real.stdout.indexOf(AWS_KEY) !== -1, real.stdout);
    const r = run(real.p, { stdout: real.stdout, exit: 1 });
    const list = failures(r.out);
    assert.ok(r.out.indexOf(AWS_KEY) === -1, r.out);
    const counts = /^Counts: .*\bfailed=(\d+)\b/m.exec(r.out);
    assert.ok(counts && Number(counts[1]) >= 2, r.out);
    assert.ok(list.length >= Number(counts[1]), r.out);
    if (!row[2]) assert.strictEqual(list.length, Number(counts[1]), r.out);
    assert.ok(list.some((f) => f.name.indexOf("plain-case") !== -1), r.out);
    if (row[2]) assert.ok(list.some((f) => f.name.indexOf(row[2]) !== -1), r.out);
    // The masked failure is an entry of its own: neither the plain one nor the extra one stands in for it.
    const others = list.filter((f) => f.name.indexOf("plain-case") === -1 && (!row[2] || f.name.indexOf(row[2]) === -1));
    assert.ok(others.length >= 1, r.out);
  });
});

T("[Req 10, real output | spec-test-report | FR-425] injection: a node tap-reporter test whose name holds a backslash keeps it", () => {
  const real = realNodeRun(
    "tests/slash.test.js",
    'const { test } = require("node:test");\ntest("matches a\\\\d in text", () => { throw new Error("boom-slash"); });\n',
    "tap"
  );
  const r = run(real.p, { stdout: real.stdout, exit: 1 });
  assert.strictEqual(one(r).name.trim(), "matches a\\d in text", r.out);
});

T("[Req 10, no failure left out | spec-test-report | FR-425] a TAP failing block that is not closed does not hide the next failing result", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    "TAP version 13\nnot ok 1 - first-open\n  ---\n  duration_ms: 1\n  error: 'boom-one'\n" +
      "not ok 2 - second-after\n  ---\n  error: 'boom-two'\n  ...\n1..2\n# tests 2\n# pass 0\n# fail 2\n# skipped 0\n"
  );
  const list = failures(r.out);
  assert.strictEqual(list.length, 2, r.out);
  ["first-open", "second-after"].forEach((name) => {
    assert.ok(list.some((f) => f.name.indexOf(name) !== -1), name + "\n" + r.out);
  });
});

T("[Req 10, no failure left out | spec-test-report | FR-425] boundary: two unclosed TAP failures with no `...` anywhere are both listed", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    "TAP version 13\nnot ok 1 - open-first\n  ---\n  error: 'boom-one'\n" +
      "not ok 2 - open-second\n  ---\n  error: 'boom-two'\n1..2\n# tests 2\n# pass 0\n# fail 2\n# skipped 0\n"
  );
  const list = failures(r.out);
  assert.strictEqual(list.length, 2, r.out);
  ["open-first", "open-second"].forEach((name) => {
    assert.ok(list.some((f) => f.name.indexOf(name) !== -1), name + "\n" + r.out);
  });
});

T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] a node TAP error with a key header and no footer still lists the failure", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    "TAP version 13\nnot ok 1 - key-case\n  ---\n  duration_ms: 1\n  location: '<ROOT>/tests/a.test.js:4:1'\n" +
      "  failureType: 'testCodeFailure'\n  error: |-\n    " + [KEY_HEADER].concat(KEY_BODY).join("\n    ") +
      "\n  code: 'ERR_ASSERTION'\n  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n"
  );
  assert.ok(one(r).name.indexOf("key-case") !== -1, r.out);
  KEY_BODY.forEach((body) => assert.ok(r.out.indexOf(body) === -1, r.out));
});

// ---------------------------------------------------------------------------
// Requirement 10: a masked colored line never drops a failure
// ---------------------------------------------------------------------------

const red = (text) => "\u001b[31m" + text + "\u001b[0m";

function assertBothListed(r) {
  assert.strictEqual(failures(r.out).length, 2, r.out);
  assert.ok(r.out.indexOf(AWS_KEY) === -1, r.out);
}

[
  ["title", true, false],
  ["summary line", false, true],
  ["title and summary line", true, true],
].forEach((row) => {
  T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] injection: a colored pytest " + row[0] + " that holds a secret keeps both failures listed", () => {
    const title = "______ test_b[" + AWS_KEY + "] ______";
    const entry = "FAILED tests/test_a.py::test_b[" + AWS_KEY + "] - assert False";
    const body = "\n\n>       assert False\nE       assert False\n\n";
    const r = failingRun(
      ["tests/test_a.py"],
      "=================================== FAILURES ===================================\n" +
        "______ test_a ______" + body + "tests/test_a.py:2: AssertionError\n" +
        (row[1] ? red(title) : title) + body + "tests/test_a.py:6: AssertionError\n" +
        PYTEST_INFO +
        "FAILED tests/test_a.py::test_a - assert False\n" +
        (row[2] ? red(entry) : entry) + "\n" +
        "============================== 2 failed in 0.03s ===============================\n"
    );
    assertBothListed(r);
  });
});

T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] injection: a colored Jest title that holds a secret keeps both failures listed", () => {
  const block = (title, line) =>
    title + "\n\n    boom-" + line + "\n\n      at Object.<anonymous> (tests/a.test.js:" + line + ":17)\n\n";
  const r = failingRun(
    ["tests/a.test.js"],
    "FAIL tests/a.test.js\n" + block("  \u25cf a \u203a plain", 3) + block(red("  \u25cf a \u203a uses " + AWS_KEY), 8) +
      jestSummary("2 failed, 2 total")
  );
  assertBothListed(r);
});

T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] injection: a Jest load failure and a masked failing title in one run are both listed", () => {
  const r = failingRun(
    ["tests/broken.test.js", "tests/a.test.js"],
    loadBlock("tests/broken.test.js") +
      "FAIL tests/a.test.js\n" + red("  \u25cf a \u203a uses " + AWS_KEY) + "\n\n    boom-masked\n\n" +
      "      at Object.<anonymous> (tests/a.test.js:8:17)\n\n" +
      "Test Suites: 2 failed, 2 total\nTests:       1 failed, 1 total\n"
  );
  assertBothListed(r);
  const list = failures(r.out);
  assert.strictEqual(list.filter((f) => f.name === "tests/broken.test.js").length, 1, r.out);
});

T("[Req 10, no failure left out | spec-test-report | FR-425 NFR-057] injection: a colored Vitest title that holds a secret keeps both failures listed", () => {
  const block = (header, line) => header + "\nAssertionError: boom-" + line + "\n \u276f tests/a.test.ts:" + line + ":19\n\n";
  const r = failingRun(
    ["tests/a.test.ts"],
    block(" FAIL  tests/a.test.ts > plain", 3) + block(red(" FAIL  tests/a.test.ts > uses " + AWS_KEY), 8) +
      " Test Files  1 failed (1)\n      Tests  2 failed (2)\n"
  );
  assertBothListed(r);
});

T("[Req 10, paths | spec-test-report | FR-425 NFR-057] injection: a masked Jest suite line does not give its failure the previous file", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    jestFailure("tests/a.test.js", "a \u203a first", 6, "boom-first") +
      red("FAIL tests/" + AWS_KEY + ".test.js") + "\n  \u25cf b \u203a second\n\n    boom-second\n\n" +
      "Test Suites: 2 failed, 2 total\nTests:       2 failed, 2 total\n"
  );
  assertBothListed(r);
  const second = failures(r.out).find((f) => f.message.indexOf("boom-second") !== -1);
  assert.ok(second, r.out);
  assert.ok(!String(second.at).startsWith("tests/a.test.js"), "At: " + second.at + "\n" + r.out);
});

// ---------------------------------------------------------------------------
// Requirement 10: a failed count with no name to parse
// ---------------------------------------------------------------------------

[
  [1000, false],
  [1001, true],
].forEach((row) => {
  T("[Req 10, no failure left out | spec-test-report | FR-425] boundary: " + row[0] + " failures with no parsable name give 1000 unknown entries", () => {
    const r = failingRun([], jestSummary(row[0] + " failed, " + row[0] + " total"));
    const list = failures(r.out);
    assert.strictEqual(list.length, 1000, r.out.slice(0, 500));
    assert.ok(list.every((f) => f.name.indexOf("unknown") !== -1), r.out.slice(0, 500));
    assert.strictEqual(r.out.indexOf("more are not listed") !== -1, row[1], r.out.slice(-500));
  });
});

// ---------------------------------------------------------------------------
// Requirement 10: hostile input finishes quickly
// ---------------------------------------------------------------------------

const HOSTILE_BYTES = 3 * 1000 * 1000;

// 60,000 TAP failures, each with a diagnostic opener at an indentation no other one has, and no closer.
function tapIndentations() {
  const parts = ["TAP version 13\n"];
  const count = 60000;
  for (let i = 0; i < count; i += 1) {
    const mix = i.toString(2).padStart(16, "0").replace(/0/g, " ").replace(/1/g, "\t");
    parts.push("not ok " + (i + 1) + " - x\n  " + mix + "---\n");
  }
  parts.push("1.." + count + "\n# tests " + count + "\n# pass 0\n# fail " + count + "\n# skipped 0\n");
  return parts.join("");
}

// The shortest summary header, one line after each.
function pytestHeaders() {
  const unit = "= short test summary info =\nx\n";
  return unit.repeat(Math.ceil(HOSTILE_BYTES / unit.length)) +
    "FAILED tests/test_a.py::test_one - assert False\n" +
    "============================== 1 failed in 0.03s ===============================\n";
}

// 30,000 sections and 30,000 summary entries that share one test name and match no file of each other.
function pytestCrossMatch() {
  const count = 30000;
  const sections = ["=================================== FAILURES ===================================\n"];
  const entries = [PYTEST_INFO];
  for (let i = 0; i < count; i += 1) {
    sections.push("_ t _\nb/" + i + "/test_x.py:1: AssertionError\n");
    entries.push("FAILED a/" + i + "/test_x.py::t\n");
  }
  return sections.join("") + entries.join("") +
    "============================== " + count + " failed in 1.00s ===============================\n";
}

// 30,000 Jest suites with one failure each, every header with its own multi-word project prefix.
function jestManyPrefixes() {
  const count = 30000;
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const file = "tests/s" + i + ".test.js";
    parts.push(jestFailure(file, "a \u203a t", 3, "boom", "proj web " + i + " pkg/" + file));
  }
  parts.push("Test Suites: " + count + " failed, " + count + " total\nTests:       " + count + " failed, " + count + " total\n");
  return parts.join("");
}

// 30,000 Vitest headers over one error body, each naming its own file whose path holds a space.
function vitestSharedBody() {
  const count = 30000;
  const parts = [];
  for (let i = 0; i < count; i += 1) parts.push(" FAIL  tests/dir " + i + "/a.test.ts > t\n");
  parts.push("AssertionError: boom-shared\n" + " \u276f src/other.ts:1:1\n".repeat(50) + "\n");
  parts.push(" Test Files  " + count + " failed (" + count + ")\n      Tests  " + count + " failed (" + count + ")\n");
  return parts.join("");
}

[
  [
    "a line repeating ` panicked at `",
    "running 1 test\ntest slow ... FAILED\n\nfailures:\n\n---- slow stdout ----\nthread 'slow'" +
      " panicked at ".repeat(40000) +
      "\n\nfailures:\n    slow\n\ntest result: FAILED. 0 passed; 1 failed; 0 ignored; 0 measured; 0 filtered out\n",
  ],
  ["a line of many U+009D", "\u009d".repeat(200000) + "\n" + jestSummary("1 failed, 1 total")],
  ["many TAP diagnostic indentations", tapIndentations()],
  ["many pytest summary headers", pytestHeaders()],
  ["many pytest FAILED entries and same-named sections", pytestCrossMatch()],
  ["30,000 Jest failures under distinct multi-word prefixes", jestManyPrefixes()],
  ["30,000 Vitest headers over one error body with spaced file paths", vitestSharedBody()],
].forEach((row) => {
  T("[Req 10, boundary long line | spec-test-report | FR-425] " + row[0] + " finishes within 10 s", () => {
    const p = project([]);
    const started = Date.now();
    const r = run(p, { stdout: row[1], exit: 1 }, 30000);
    const elapsed = Date.now() - started;
    assert.strictEqual(r.fields.status, "exited", r.out.slice(0, 500));
    assert.ok(elapsed < 10000, "took " + elapsed + " ms");
  });
});
