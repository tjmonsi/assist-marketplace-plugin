// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the report script plugins/assist-plugin/scripts/test-report.js
// (task plan run-context-20270101-190627, Step 1). Written from the specs only.
//
// Sources: specs/spec-test-report.md (Commands, Status lines and exit codes, Requirements 9 and 10, Error handling),
// specs/spec-run-context.md (Requirements 1 to 3), and docs/requirements/FR-NFR-run-context.md (FR-423 to FR-425
// scenarios). The specs have no SPEC-NNN id, so they are cited by file name.
// Traceability format: [Req N, scenario or rule | spec file | FR/NFR ids].
//
// Contract used:
//   node <plugin>/scripts/test-report.js --root <root> --run <run> --step <step-id> -- <test command>
//   first stdout line: test-report/1 status= exit= coverage= parser= saved= reason=
//
// Fixtures: a temporary project root with a plan file, and fake `npm`, `make`, and `npx` executables on PATH that print
// synthetic runner output. Runner recognition is by output, so every parser fixture runs through `npm test`.
// The real-output cases capture `node --test` first and feed that text through the fake `npm`.
// Fake secrets are built at run time.
//
// Run: node --test tests/scripts/test-report.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const SCRIPT = path.join(fx.PLUGIN, "scripts", "test-report.js");
const GATE_LIB = path.join(fx.PLUGIN, "hooks", "lib", "gate-evidence.js");

const WIN = process.platform === "win32";
const NOT_ROOT_USER = typeof process.getuid === "function" && process.getuid() !== 0;
const RUN = "task-plan-demo-20270101-000000";
const STEP = "4";
const STATUS_RE = /^test-report\/1 status=(\S+) exit=(\d+) coverage=(\S+) parser=(\S+) saved=(\S+) reason=(\S+)$/;

// Fake secrets, assembled at run time so no scanner sees one in this file.
const AWS_KEY = ["AK", "IA", "IOSFODNN7", "EXAMPLE"].join("");
const GH_TOKEN = ["gh", "p_"].join("") + "a1B2c3D4e".repeat(4);
const PASSWORD_VALUE = "Zq9x".repeat(6);
const KEY_HEADER = ["-----BEGIN", "RSA", "PRIVATE", "KEY-----"].join(" ");
const KEY_BODY = ["MIIEfakeBodyLineOne", "QWERTYfakeBodyLineTwo"].map((s) => s + "x".repeat(20));

after(() => {
  fx.cleanup();
});

const T = (name, fn) => test(name, { skip: WIN ? "the fake runners need a shebang" : false }, fn);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

// The fake runner: reads the JSON spec named by FAKE_SPEC and behaves as it says.
const SHIM = [
  "#!" + process.execPath,
  '"use strict";',
  'const fs = require("fs");',
  'const spec = JSON.parse(fs.readFileSync(process.env.FAKE_SPEC, "utf8"));',
  'if (spec.marker) fs.appendFileSync(spec.marker, "ran\\n");',
  'if (spec.swap) { fs.rmSync(spec.swap.from, { recursive: true, force: true }); fs.symlinkSync(spec.swap.to, spec.swap.from); }',
  'let out = spec.stdout || "";',
  'if (spec.echoEnv) out += spec.echoEnv + "=" + (process.env[spec.echoEnv] || "") + "\\n";',
  'if (spec.echoCwd) out += "CWD=" + process.cwd() + "\\n";',
  'if (spec.echoStdin) { let n = -1; try { n = fs.readFileSync(0).length; } catch (e) { n = 0; } out += "STDIN=" + n + "\\n"; }',
  "fs.writeSync(1, out);",
  'fs.writeSync(2, spec.stderr || "");',
  "if (spec.floodMiB) {",
  '  const chunk = Buffer.from(("y".repeat(127) + "\\n").repeat(8192));',
  "  flood: for (let i = 0; i < spec.floodMiB; i += 1) {",
  "    let off = 0;",
  "    while (off < chunk.length) {",
  '      try { off += fs.writeSync(1, chunk, off); } catch (e) { if (e.code !== "EAGAIN") break flood; }',
  "    }",
  "  }",
  "}",
  'if (spec.signal) { process.kill(process.pid, spec.signal); setTimeout(() => {}, 10000); }',
  "else process.exitCode = spec.exit || 0;",
  "",
].join("\n");

function project(spec, options) {
  const o = options || {};
  const root = fx.tempRoot("test-report-");
  const run = o.run || RUN;
  if (o.plan !== false) {
    fs.mkdirSync(path.join(root, ".agent", "main-plan"), { recursive: true });
    fs.writeFileSync(path.join(root, ".agent", "main-plan", run + ".md"), "# plan\n");
  }
  const bin = fx.tempDir("test-report-bin-");
  ["npm", "make", "npx"].forEach((name) => {
    fs.writeFileSync(path.join(bin, name), SHIM);
    fs.chmodSync(path.join(bin, name), 0o755);
  });
  const marker = path.join(bin, "ran.marker");
  const specFile = path.join(bin, "spec.json");
  const p = { root: root, run: run, bin: bin, marker: marker, specFile: specFile };
  setSpec(p, spec || {});
  return p;
}

function setSpec(p, spec) {
  fs.writeFileSync(p.specFile, JSON.stringify(Object.assign({ marker: p.marker }, spec)));
}

function envFor(p, extra) {
  return fx.cleanEnv(Object.assign({ PATH: p.bin + path.delimiter + process.env.PATH, FAKE_SPEC: p.specFile }, extra || {}));
}

function parse(res) {
  const line = (res.stdout || "").split("\n")[0];
  const m = STATUS_RE.exec(line);
  assert.ok(m, "the first line is the status line; got " + JSON.stringify(line) + " stderr: " + res.stderr);
  return { status: m[1], exit: Number(m[2]), coverage: m[3], parser: m[4], saved: m[5], reason: m[6] };
}

function raw(p, argv, options) {
  const o = options || {};
  return childProcess.spawnSync(process.execPath, [SCRIPT].concat(argv), {
    cwd: o.cwd || p.root,
    env: o.env || envFor(p),
    input: o.input,
    encoding: "utf8",
    timeout: o.timeout || 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

function argvFor(p, words, o) {
  const opts = o || {};
  // An empty string is a value under test, so only an absent option takes the default.
  const pick = (value, fallback) => (value === undefined ? fallback : value);
  return [
    "--root",
    pick(opts.root, p.root),
    "--run",
    pick(opts.run, p.run),
    "--step",
    pick(opts.step, STEP),
    "--",
  ].concat(words);
}

function report(p, words, options) {
  const res = raw(p, argvFor(p, words || ["npm", "test"], options), options);
  const fields = parse(res);
  return { code: res.status, out: res.stdout, fields: fields, lines: res.stdout.split("\n") };
}

// Runs `npm test` over one synthetic output.
function reportOf(spec, options) {
  const p = project(spec, options);
  return Object.assign(report(p), { p: p });
}

function runDir(p) {
  return path.join(p.root, ".agent", "context", p.run);
}

function read(p, name) {
  return fs.readFileSync(path.join(runDir(p), name), "utf8");
}

function listRun(p) {
  return fs.existsSync(runDir(p)) ? fs.readdirSync(runDir(p)).sort() : [];
}

function snapshot(dir) {
  const out = {};
  (function walk(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const full = path.join(d, e.name);
      if (e.isDirectory()) {
        out[full] = "dir";
        walk(full);
      } else {
        out[full] = e.isSymbolicLink() ? "link" : fs.readFileSync(full, "utf8");
      }
    });
  })(dir);
  return out;
}

function ran(p) {
  return fs.existsSync(p.marker);
}

function counts(out) {
  const line = out.split("\n").find((l) => l.startsWith("Counts: "));
  assert.ok(line, "a Counts: line in\n" + out);
  return line;
}

// The failure blocks of a report: {name, at, message}.
function failures(out) {
  const list = [];
  out.split("\n").forEach((line) => {
    let m = /^Failure (\d+): (.*)$/.exec(line);
    if (m) {
      list.push({ n: Number(m[1]), name: m[2], at: null, message: "" });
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

// Each expected failure {name, at?, message?} matches its own listed failure, and no other failure is listed.
function expectFailures(r, expected) {
  const list = failures(r.out);
  assert.strictEqual(list.length, expected.length, r.out);
  const used = new Set();
  expected.forEach((e) => {
    const i = list.findIndex(
      (f, n) =>
        !used.has(n) &&
        f.name.indexOf(e.name) !== -1 &&
        (!e.at || e.at.test(f.at)) &&
        (!e.message || f.message.indexOf(e.message) !== -1)
    );
    assert.ok(i !== -1, "no failure matches " + e.name + " " + e.at + " " + e.message + "\n" + r.out);
    used.add(i);
  });
}

// Runs `npm test` with exit 1 over one output, with the named files present; <ROOT> in the output is the project root.
function failingRun(files, output) {
  const p = project({});
  files.forEach((f) => {
    fs.mkdirSync(path.dirname(path.join(p.root, f)), { recursive: true });
    fs.writeFileSync(path.join(p.root, f), "fixture\n");
  });
  setSpec(p, { stdout: output.split("<ROOT>").join(p.root), exit: 1 });
  return Object.assign(report(p), { p: p });
}

function assertRefused(r, code, reasons) {
  assert.strictEqual(r.fields.status, "refused", r.out);
  assert.strictEqual(r.code, code, r.out);
  assert.strictEqual(r.fields.exit, code);
  assert.strictEqual(r.fields.saved, "none");
  assert.ok(reasons.indexOf(r.fields.reason) !== -1, "reason " + r.fields.reason + " not in " + reasons.join(","));
}

// ---------------------------------------------------------------------------
// Synthetic runner output
// ---------------------------------------------------------------------------

function jestFailure(suite, title, line, message) {
  return [
    "FAIL " + suite,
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

const JEST_TWO =
  jestFailure("tests/sum.test.js", "sum \u203a adds numbers", 6, "boom-alpha: expected 3 to be 4") +
  jestFailure("tests/sum.test.js", "sum \u203a subtracts numbers", 12, "boom-beta: expected 1 to be 2") +
  jestSummary("2 failed, 38 passed, 40 total");

// ---------------------------------------------------------------------------
// Requirement 9: run a command through the script
// ---------------------------------------------------------------------------

T("[Req 9, Scenario Failing run | spec-test-report | FR-423 FR-424] the full log is saved, only the report is printed, and the exit is 1", () => {
  const p = project({ stdout: "NOISE-OUT-1\n", stderr: "NOISE-ERR-2\n", exit: 1 });
  const r = report(p);
  assert.strictEqual(r.code, 1);
  assert.deepStrictEqual(
    [r.fields.status, r.fields.exit, r.fields.saved, r.fields.reason],
    ["exited", 1, "yes", "none"]
  );
  assert.ok(r.out.indexOf("NOISE-OUT-1") === -1 && r.out.indexOf("NOISE-ERR-2") === -1, "the raw output is not printed");
  const log = read(p, "4-1.log");
  assert.ok(log.indexOf("NOISE-OUT-1") !== -1 && log.indexOf("NOISE-ERR-2") !== -1, log);
  assert.ok(log.indexOf("NOISE-OUT-1") < log.indexOf("NOISE-ERR-2"), "standard output, then standard error");
  assert.strictEqual(read(p, "4-1.md").trimEnd(), r.out.trimEnd(), "the saved report is the printed report");
});

[0, 2, 3, 127, 255].forEach((code) => {
  T("[Req 9, boundary exit status | spec-test-report | FR-424] a command that exits " + code + " ends exited with that status", () => {
    const r = reportOf({ exit: code });
    assert.strictEqual(r.fields.status, "exited");
    assert.strictEqual(r.code, code);
    assert.strictEqual(r.fields.exit, code);
  });
});

[
  ["a command off the allowlist", ["echo", "hello"]],
  ["a script off the allowlist", ["npm", "run", "deploy"]],
  ["a pipe word", ["npm", "test", "|", "tee", "x"]],
  ["a substitution word", ["npm", "test", "$(id)"]],
  ["a backtick word", ["npm", "test", "`id`"]],
  ["a chain word", ["npm", "test", "&&", "id"]],
  ["a redirection word", ["npm", "test", ">", "x"]],
  ["an empty word", ["npm", "test", ""]],
  ["a word with white space", ["npm", "run test"]],
  ["a word with a line break", ["npm", "test\nid"]],
  ["only an assignment", ["FOO=bar"]],
].forEach((row) => {
  T("[Req 9, Scenario Refused command | spec-test-report | FR-423] " + row[0] + " runs nothing and ends not-allowed with exit 2", () => {
    const p = project({});
    const r = report(p, row[1]);
    assertRefused(r, 2, ["not-allowed"]);
    assert.strictEqual(ran(p), false, "nothing ran");
    assert.deepStrictEqual(listRun(p).filter((n) => /\.(log|md)$/.test(n)), []);
  });
});

["jest", "vitest"].forEach((runner) => {
  T("[Req 9, npx --no | spec-test-report | FR-423] `npx --no " + runner + "` is run", () => {
    const p = project({});
    const r = report(p, ["npx", "--no", runner]);
    assert.strictEqual(r.fields.status, "exited", r.out);
    assert.strictEqual(ran(p), true);
  });
});

T("[Req 9, assignments | spec-test-report | FR-423] a leading NAME=value word becomes an environment value of the command", () => {
  const p = project({ echoEnv: "DEMO_FLAG" });
  const r = report(p, ["DEMO_FLAG=on-42", "npm", "test"]);
  assert.strictEqual(r.fields.status, "exited", r.out);
  assert.ok(read(p, "4-1.log").indexOf("DEMO_FLAG=on-42") !== -1);
});

T("[Req 9, caller directory and closed input | spec-test-report | FR-423] the command runs in the caller's directory with standard input closed", () => {
  const p = project({ echoCwd: true, echoStdin: true });
  const sub = path.join(p.root, "pkg");
  fs.mkdirSync(sub);
  const r = report(p, ["npm", "test"], { cwd: sub, input: "caller input that must not arrive" });
  assert.strictEqual(r.fields.status, "exited", r.out);
  const log = read(p, "4-1.log");
  assert.ok(log.indexOf("CWD=" + sub) !== -1, log);
  assert.ok(log.indexOf("STDIN=0") !== -1, log);
});

T("[Req 9, Scenario Ended by a signal | spec-test-report | FR-424] a command that SIGTERM ends gives no-exit, exit 143, reason signal", () => {
  const r = reportOf({ stdout: "partial\n", signal: "SIGTERM" });
  assert.strictEqual(r.fields.status, "no-exit", r.out);
  assert.strictEqual(r.fields.reason, "signal");
  assert.strictEqual(r.code, 143);
  assert.strictEqual(r.fields.exit, 143);
});

T("[Req 9, output limit | spec-test-report | FR-424] output over 256 MiB gives no-exit, reason output-limit, exit 137", () => {
  const p = project({ floodMiB: 258 });
  const r = report(p, ["npm", "test"], { timeout: 240000 });
  assert.strictEqual(r.fields.status, "no-exit", r.out.slice(0, 500));
  assert.strictEqual(r.fields.reason, "output-limit");
  assert.strictEqual(r.code, 137);
  assert.strictEqual(r.fields.exit, 137);
});

T("[Status lines, not-started | spec-test-report | FR-424] a command that cannot start gives not-started, exit 127, reason start-error", () => {
  const p = project({});
  const empty = fx.tempDir("test-report-empty-");
  const r = report(p, ["npm", "test"], { env: fx.cleanEnv({ PATH: empty, FAKE_SPEC: p.specFile }) });
  assert.strictEqual(r.fields.status, "not-started", r.out);
  assert.strictEqual(r.fields.reason, "start-error");
  assert.strictEqual(r.code, 127);
  assert.strictEqual(r.fields.exit, 127);
});

T("[Req 9, numbering | spec-test-report | FR-423] <n> counts from 1 and takes the lowest number with no log and no report", () => {
  const p = project({});
  report(p);
  report(p);
  assert.deepStrictEqual(listRun(p), [".gitignore", "4-1.log", "4-1.md", "4-2.log", "4-2.md"]);
  fs.rmSync(path.join(runDir(p), "4-1.log"));
  fs.rmSync(path.join(runDir(p), "4-1.md"));
  fs.writeFileSync(path.join(runDir(p), "4-3.md"), "kept-report\n");
  fs.writeFileSync(path.join(runDir(p), "4-4.log"), "kept-log\n");
  const first = report(p);
  assert.ok(first.out.indexOf("4-1.log") !== -1, first.out);
  const next = report(p);
  assert.ok(next.out.indexOf("4-5.log") !== -1, "3 and 4 are taken: " + next.out);
  assert.strictEqual(read(p, "4-3.md"), "kept-report\n");
  assert.strictEqual(read(p, "4-4.log"), "kept-log\n");
  assert.deepStrictEqual(
    listRun(p),
    [".gitignore", "4-1.log", "4-1.md", "4-2.log", "4-2.md", "4-3.md", "4-4.log", "4-5.log", "4-5.md"],
    "a taken number leaves no new log or report behind"
  );
});

T("[Req 9, parallel runs | spec-test-report | FR-423] parallel runs never share a log or report", async () => {
  const p = project({});
  const outs = await Promise.all(
    [1, 2, 3, 4, 5].map(
      () =>
        new Promise((resolve) => {
          childProcess.execFile(
            process.execPath,
            [SCRIPT].concat(argvFor(p, ["npm", "test"])),
            { cwd: p.root, env: envFor(p), encoding: "utf8", timeout: 60000 },
            (err, stdout) => resolve(stdout)
          );
        })
    )
  );
  const logs = outs.map((o) => (/^Log: (.*)$/m.exec(o) || [])[1]);
  assert.ok(logs.every(Boolean), outs.join("\n---\n"));
  assert.strictEqual(new Set(logs).size, 5, logs.join(","));
});

test(
  "[Req 9, unsaved files | spec-test-report | FR-424] an unwritable run folder still prints the report, keeps the command's status, and says write-error",
  {
    skip: WIN
      ? "the fake runners need a shebang"
      : !NOT_ROOT_USER && "folder permissions do not stop the root user from writing",
  },
  () => {
    const p = project({ exit: 1 });
    fs.mkdirSync(runDir(p), { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(runDir(p), ".gitignore"), "*\n");
    fs.chmodSync(runDir(p), 0o500);
    try {
      const r = report(p);
      assert.strictEqual(r.code, 1);
      assert.strictEqual(r.fields.status, "exited");
      assert.strictEqual(r.fields.saved, "write-error");
      assert.ok(r.lines.indexOf("Log: none") !== -1, r.out);
    } finally {
      fs.chmodSync(runDir(p), 0o700);
    }
  }
);

// ---------------------------------------------------------------------------
// Commands form and Requirement 1: validate the run
// ---------------------------------------------------------------------------

[
  ["no arguments", () => []],
  ["options out of order", (p) => ["--run", p.run, "--root", p.root, "--step", STEP, "--", "npm", "test"]],
  ["--step before --run", (p) => ["--root", p.root, "--step", STEP, "--run", p.run, "--", "npm", "test"]],
  ["no --step", (p) => ["--root", p.root, "--run", p.run, "--", "npm", "test"]],
  ["no -- separator", (p) => ["--root", p.root, "--run", p.run, "--step", STEP, "npm", "test"]],
  // An empty command may be judged as arguments or as the allowlist; the spec does not say.
  ["no command", (p) => ["--root", p.root, "--run", p.run, "--step", STEP, "--"], ["bad-arguments", "not-allowed"]],
  ["an extra option", (p) => ["--root", p.root, "--run", p.run, "--step", STEP, "--out", "x", "--", "npm", "test"]],
  ["the --root=value form", (p) => ["--root=" + p.root, "--run", p.run, "--step", STEP, "--", "npm", "test"]],
].forEach((row) => {
  T("[Commands, invalid form | spec-test-report | FR-423] refused with exit 2: " + row[0], () => {
    const p = project({});
    const res = raw(p, row[1](p));
    const r = { code: res.status, out: res.stdout, fields: parse(res) };
    assertRefused(r, 2, row[2] || ["bad-arguments"]);
    assert.strictEqual(ran(p), false);
  });
});

[
  ["Scenario Bad run name", { run: "../main-plan" }],
  ["a run with a slash", { run: "a/b" }],
  ["a run with ..", { run: "a..b" }],
  ["a run with a leading dot", { run: ".hidden" }],
  ["a run of one space", { run: " " }],
  ["an empty run", { run: "" }],
  ["a run with a non-ASCII letter", { run: "r\u00fcn" }],
  ["a run of 129 characters", { run: "r".repeat(129) }],
  ["a step with a slash", { step: "../1" }],
  ["a step with a leading dot", { step: ".1" }],
  ["an empty step", { step: "" }],
  ["a step with a shell character", { step: "1;id" }],
  ["a step of 129 characters", { step: "s".repeat(129) }],
].forEach((row) => {
  T("[Req 1, invalid name | spec-run-context | FR-428] refused with exit 2 and every file unchanged: " + row[0], () => {
    const p = project({});
    const before = snapshot(p.root);
    const r = report(p, ["npm", "test"], row[1]);
    assertRefused(r, 2, ["bad-name"]);
    assert.strictEqual(ran(p), false);
    assert.deepStrictEqual(snapshot(p.root), before);
  });
});

T("[Req 1, boundary | spec-run-context | FR-428] a run and a step id of 128 characters are accepted", () => {
  const p = project({}, { run: "r".repeat(128) });
  const r = report(p, ["npm", "test"], { step: "s".repeat(128) });
  assert.strictEqual(r.fields.status, "exited", r.out);
});

T("[Req 1, relative root | spec-run-context | FR-428] a --root that is not absolute is refused", () => {
  const p = project({});
  const r = report(p, ["npm", "test"], { root: "." });
  assertRefused(r, 2, ["bad-arguments"]);
  assert.strictEqual(ran(p), false);
});

T("[Req 1, no plan | spec-run-context | FR-428] a run with no plan file is refused with no-plan and writes nothing", () => {
  const p = project({}, { plan: false });
  const before = snapshot(p.root);
  const r = report(p);
  assertRefused(r, 2, ["no-plan"]);
  assert.strictEqual(ran(p), false);
  assert.deepStrictEqual(snapshot(p.root), before);
});

T("[Req 1, plan is a symlink | spec-run-context | FR-428] a plan file that is a symlink is refused", () => {
  const p = project({});
  const plan = path.join(p.root, ".agent", "main-plan", p.run + ".md");
  const target = path.join(p.root, "elsewhere.md");
  fs.renameSync(plan, target);
  fs.symlinkSync(target, plan);
  const r = report(p);
  assert.strictEqual(r.fields.status, "refused", r.out);
  assert.strictEqual(ran(p), false);
});

// ---------------------------------------------------------------------------
// Requirement 2: symlink guard and private files
// ---------------------------------------------------------------------------

[
  ["<root>/.agent", (p) => path.join(p.root, ".agent")],
  ["<root>/.agent/context", (p) => path.join(p.root, ".agent", "context")],
  ["Scenario Symlinked run folder", (p) => runDir(p)],
].forEach((row) => {
  T("[Req 2 | spec-run-context | FR-428] a symlinked part gives refused blocked-path exit 3, runs nothing, writes nothing: " + row[0], () => {
    const p = project({});
    const part = row[1](p);
    const outside = fx.tempDir("test-report-outside-");
    const moved = path.join(outside, "moved");
    if (fs.existsSync(part)) fs.renameSync(part, moved);
    else fs.mkdirSync(moved);
    fs.mkdirSync(path.dirname(part), { recursive: true });
    fs.symlinkSync(moved, part);
    const before = snapshot(outside);
    const r = report(p);
    assertRefused(r, 3, ["blocked-path"]);
    assert.strictEqual(ran(p), false);
    assert.deepStrictEqual(snapshot(outside), before);
  });
});

T("[Preconditions, guard again after the run | spec-test-report | FR-428] a run folder swapped for a symlink during the run gives saved=blocked-path and no write through it", () => {
  const p = project({});
  const outside = fx.tempDir("test-report-outside-");
  fs.mkdirSync(runDir(p), { recursive: true });
  setSpec(p, { swap: { from: runDir(p), to: outside }, exit: 1 });
  const r = report(p);
  assert.strictEqual(ran(p), true);
  assert.strictEqual(r.fields.saved, "blocked-path", r.out);
  assert.strictEqual(r.code, 1);
  assert.ok(r.lines.indexOf("Log: none") !== -1, r.out);
  assert.deepStrictEqual(fs.readdirSync(outside), []);
});

T("[Req 2, private files | spec-run-context | FR-428] folders have mode 0700, files 0600, and the ignore file holds *", () => {
  const p = project({});
  report(p);
  const mode = (f) => fs.statSync(f).mode & 0o777;
  assert.strictEqual(mode(runDir(p)), 0o700);
  assert.strictEqual(mode(path.join(p.root, ".agent", "context")), 0o700);
  ["4-1.log", "4-1.md", ".gitignore"].forEach((name) => {
    assert.strictEqual(mode(path.join(runDir(p), name)), 0o600, name);
  });
  assert.strictEqual(read(p, ".gitignore").trim(), "*");
});

T("[Req 9, worktree | FR-NFR-run-context | FR-423] a --root that differs from the working directory gets the report and log", () => {
  const p = project({
    stderr: jestFailure("tests/a.test.js", "a \u203a fails", 9, "no") + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  const tree = fx.tempRoot("test-report-tree-");
  fs.mkdirSync(path.join(tree, ".git"), { recursive: true });
  fs.mkdirSync(path.join(tree, "tests"), { recursive: true });
  fs.writeFileSync(path.join(tree, "tests", "a.test.js"), "// fixture\n");
  const r = report(p, ["npm", "test"], { cwd: tree });
  assert.strictEqual(r.fields.saved, "yes", r.out);
  assert.ok(r.lines.indexOf("Log: .agent/context/" + RUN + "/4-1.log") !== -1, r.out);
  assert.deepStrictEqual(listRun(p), [".gitignore", "4-1.log", "4-1.md"]);
  assert.strictEqual(fs.existsSync(path.join(tree, ".agent", "context")), false, "nothing under the working directory");
  assert.strictEqual(failures(r.out)[0].at, "tests/a.test.js:9", r.out);
});

// ---------------------------------------------------------------------------
// Requirement 10: the report
// ---------------------------------------------------------------------------

T("[Req 10, Scenario Jest failures | spec-test-report | FR-425] exit 1, counts, log path, and 2 failures with name, file, line, and message", () => {
  const r = reportOf({ stderr: JEST_TWO, exit: 1 });
  const id = require(GATE_LIB).classify("npm test").id;
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.lines[1], "Command: " + id);
  assert.strictEqual(r.lines[2], "Log: .agent/context/" + RUN + "/4-1.log");
  assert.strictEqual(r.lines[3], "Runner: jest");
  assert.strictEqual(r.lines[4], "Counts: total=40 passed=38 failed=2 skipped=0");
  const f = failures(r.out);
  assert.strictEqual(f.length, 2, r.out);
  assert.deepStrictEqual(f.map((x) => x.n), [1, 2]);
  assert.ok(f[0].name.indexOf("adds numbers") !== -1 && f[1].name.indexOf("subtracts numbers") !== -1, r.out);
  assert.deepStrictEqual(f.map((x) => x.at), ["tests/sum.test.js:6", "tests/sum.test.js:12"]);
  assert.ok(f[0].message.indexOf("boom-alpha") !== -1 && f[1].message.indexOf("boom-beta") !== -1, r.out);
});

[
  ["Jest with only passed", "Test Suites: 1 passed, 1 total\nTests:       40 passed, 40 total\n"],
  ["pytest quiet", "40 passed in 1.20s\n"],
  ["pytest quiet with warnings", "40 passed, 2 warnings in 1.20s\n"],
  ["pytest with = signs", "============ 40 passed in 1.20s ============\n"],
  ["pytest with deselected", "40 passed, 5 deselected in 1.20s\n"],
].forEach((row) => {
  T("[Req 10, Scenario Categories left out | spec-test-report | FR-425] a left-out category reads 0: " + row[0], () => {
    const r = reportOf({ stdout: row[1] });
    assert.strictEqual(counts(r.out), "Counts: total=40 passed=40 failed=0 skipped=0");
  });
});

[
  [
    "node test, TAP lines",
    "# tests 5\n# suites 0\n# pass 3\n# fail 1\n# cancelled 0\n# skipped 1\n# todo 0\n",
    "Counts: total=5 passed=3 failed=1 skipped=1",
  ],
  [
    "node test, spec reporter lines",
    "\u2139 tests 5\n\u2139 suites 0\n\u2139 pass 3\n\u2139 fail 1\n\u2139 cancelled 0\n\u2139 skipped 1\n",
    "Counts: total=5 passed=3 failed=1 skipped=1",
  ],
  [
    "Jest with a skipped test",
    "Test Suites: 1 passed, 1 total\nTests:       1 skipped, 39 passed, 40 total\n",
    "Counts: total=40 passed=39 failed=0 skipped=1",
  ],
  [
    "Vitest",
    " Test Files  1 failed | 1 passed (2)\n      Tests  1 failed | 8 passed | 1 skipped (10)\n",
    "Counts: total=10 passed=8 failed=1 skipped=1",
  ],
  [
    "pytest errors count as failed",
    "==== 1 failed, 2 passed, 1 skipped, 1 error in 0.50s ====\n",
    "Counts: total=5 passed=2 failed=2 skipped=1",
  ],
  [
    "go test -v",
    "=== RUN   TestA\n--- PASS: TestA (0.00s)\n=== RUN   TestB\n--- FAIL: TestB (0.00s)\n=== RUN   TestC\n--- SKIP: TestC (0.00s)\nFAIL\nFAIL\texample.com/demo\t0.01s\n",
    "Counts: total=3 passed=1 failed=1 skipped=1",
  ],
  [
    "cargo test, filtered out is not added",
    "running 3 tests\ntest result: FAILED. 2 passed; 1 failed; 0 ignored; 0 measured; 7 filtered out; finished in 0.00s\n",
    "Counts: total=3 passed=2 failed=1 skipped=0",
  ],
  [
    "repeated Jest summaries are summed",
    "Test Suites: 1 passed, 1 total\nTests:       3 passed, 3 total\nTest Suites: 1 failed, 1 total\nTests:       1 failed, 4 passed, 5 total\n",
    "Counts: total=8 passed=7 failed=1 skipped=0",
  ],
  [
    "repeated cargo summaries are summed",
    "test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out\ntest result: ok. 3 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out\n",
    "Counts: total=5 passed=5 failed=0 skipped=0",
  ],
].forEach((row) => {
  T("[Req 10, runner counts | spec-test-report | FR-425] " + row[0], () => {
    const r = reportOf({ stdout: row[1] });
    assert.strictEqual(counts(r.out), row[2], r.out);
    assert.strictEqual(r.lines.filter((l) => l.startsWith("Runner: ")).length, 1, "one Runner line per runner\n" + r.out);
  });
});

T("[Req 10, cargo ignored | spec-test-report | FR-425] ignored tests are part of total", () => {
  const r = reportOf({ stdout: "test result: ok. 2 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out\n" });
  assert.ok(/^Counts: total=3 passed=2 failed=0 /.test(counts(r.out)), r.out);
});

T("[Req 10, go test without -v | spec-test-report | FR-425] total, passed, and skipped read unknown", () => {
  const r = reportOf({ stdout: "ok  \texample.com/demo\t0.01s\n" });
  const line = counts(r.out);
  ["total=unknown", "passed=unknown", "skipped=unknown"].forEach((part) => assert.ok(line.indexOf(part) !== -1, line));
});

T("[Req 10, two runners | spec-test-report | FR-425] output of two runners gets one Runner block each", () => {
  const r = reportOf({
    stdout: "Test Suites: 1 passed, 1 total\nTests:       3 passed, 3 total\n40 passed in 1.20s\n",
  });
  assert.strictEqual(r.lines.filter((l) => l.startsWith("Runner: ")).length, 2, r.out);
  assert.strictEqual(r.lines.filter((l) => l.startsWith("Counts: ")).length, 2, r.out);
});

T("[Req 10, counts before masking | spec-test-report | FR-425 NFR-057] a key header with no footer before the summary does not hide the counts", () => {
  const r = reportOf({
    stdout: KEY_HEADER + "\n" + KEY_BODY.join("\n") + "\n" + jestSummary("1 failed, 39 passed, 40 total"),
    exit: 1,
  });
  assert.strictEqual(counts(r.out), "Counts: total=40 passed=39 failed=1 skipped=0", r.out);
  assertAbsent(r, KEY_BODY);
});

T("[Req 10, long digit run | spec-test-report | FR-425] a very long number on a Jest Tests: line finishes quickly", () => {
  const p = project({ stdout: "Test Suites: 1 passed, 1 total\nTests:       " + "1".repeat(200000) + "\n" });
  const started = Date.now();
  const r = report(p, ["npm", "test"], { timeout: 30000 });
  const elapsed = Date.now() - started;
  assert.strictEqual(r.fields.status, "exited");
  assert.ok(elapsed < 10000, "took " + elapsed + " ms");
});

T("[Req 10, Scenario Unrecognized runner | spec-test-report | FR-425] make test shows the exit, coverage=83, the log path, and Counts: not available", () => {
  const p = project({ stdout: "Name   Stmts   Miss  Cover\nTOTAL    120     20    83%\n" });
  const r = report(p, ["make", "test"]);
  assert.strictEqual(r.fields.status, "exited", r.out);
  assert.strictEqual(r.fields.exit, 0);
  assert.strictEqual(r.fields.coverage, "83");
  assert.ok(r.lines.indexOf("Log: .agent/context/" + RUN + "/4-1.log") !== -1, r.out);
  assert.ok(r.lines.indexOf("Counts: not available") !== -1, r.out);
  assert.ok(!r.lines.some((l) => l.startsWith("Runner: ")), r.out);
});

T("[Req 10, coverage | spec-test-report | FR-425] coverage is read from the raw output: a color code at the start of the Lines line gives none", () => {
  const text = "\u001b[32mLines        : 82% ( 33/40 )\u001b[0m\n";
  const r = reportOf({ stdout: text });
  assert.strictEqual(r.fields.coverage, "none", r.out);
});

T("[Req 10, coverage control | spec-test-report | FR-425] the same Lines line without color codes gives 82", () => {
  const r = reportOf({ stdout: "Lines        : 82% ( 33/40 )\n" });
  assert.strictEqual(r.fields.coverage, "82", r.out);
});

T("[Req 10, packages | FR-NFR-run-context | FR-424] go test -cover with 90% and 60% gives 60", () => {
  const r = reportOf({
    stdout:
      "ok  \texample.com/demo/a\t0.01s\tcoverage: 90.0% of statements\n" +
      "ok  \texample.com/demo/b\t0.01s\tcoverage: 60.0% of statements\n",
  });
  assert.strictEqual(Number(r.fields.coverage), 60, r.out);
});

T("[Req 10, exit without failures | FR-NFR-run-context | FR-425] a missed coverage threshold shows the exit, 0 failures, the log path, and the figure", () => {
  const r = reportOf({
    stdout:
      "Lines        : 60% ( 6/10 )\n" +
      'Jest: "global" coverage threshold for lines (80%) not met: 60%\n' +
      "Test Suites: 1 passed, 1 total\nTests:       5 passed, 5 total\n",
    exit: 1,
  });
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.fields.exit, 1);
  assert.strictEqual(r.fields.coverage, "60", r.out);
  assert.strictEqual(counts(r.out), "Counts: total=5 passed=5 failed=0 skipped=0");
  assert.strictEqual(failures(r.out).length, 0, r.out);
  assert.ok(r.lines.indexOf("Log: .agent/context/" + RUN + "/4-1.log") !== -1, r.out);
});

T("[Req 10, no line | FR-NFR-run-context | FR-425] a failing test whose output gives no line reads unknown", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    "FAIL tests/a.test.js\n  \u25cf a \u203a no-line\n\n    boom-noline\n\n" + jestSummary("1 failed, 1 total")
  );
  expectFailures(r, [{ name: "no-line", at: /(^|:)unknown$/, message: "boom-noline" }]);
});

T("[Req 10, no coverage | spec-test-report | FR-425] output with no figure gives coverage=none", () => {
  const r = reportOf({ stdout: "all good\n" });
  assert.strictEqual(r.fields.coverage, "none");
});

T("[Req 10, Scenario Message that imitates a report line | spec-test-report | FR-425] the second message line is indented", () => {
  const r = reportOf({
    stderr:
      jestFailure("tests/pay.test.js", "pay \u203a charges", 3, "first line\n    Failure 3: src/pay.js") +
      jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  assert.ok(!r.lines.some((l) => l.startsWith("Failure 3:")), r.out);
  assert.ok(r.lines.some((l) => /^ {4,}Failure 3: src\/pay\.js/.test(l)), r.out);
});

T("[Req 10, boundary message length | spec-test-report | FR-425] a message over 2,000 characters is cut with [cut]", () => {
  const r = reportOf({
    stderr: jestFailure("tests/a.test.js", "a \u203a long", 3, "q".repeat(5000)) + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  assert.ok(r.out.indexOf("[cut]") !== -1, r.out.slice(0, 500));
  const longest = (r.out.match(/q+/g) || []).reduce((max, s) => Math.max(max, s.length), 0);
  assert.ok(longest >= 1500 && longest <= 2000, "longest run " + longest);
});

[
  [2000, "q".repeat(2000)],
  [2001, "q".repeat(2000) + "[cut]"],
].forEach((row) => {
  T("[Req 10, boundary message length | spec-test-report | FR-425] a message of exactly " + row[0] + " characters", () => {
    const r = reportOf({
      stderr:
        "FAIL tests/a.test.js\n  \u25cf a \u203a edge\n\n    " + "q".repeat(row[0]) + "\n\n" +
        jestSummary("1 failed, 1 total"),
      exit: 1,
    });
    const f = failures(r.out);
    assert.strictEqual(f.length, 1, r.out);
    assert.strictEqual(f[0].message.trimEnd(), row[1]);
  });
});

T("[Req 10, no failure left out | spec-test-report | FR-425] 60 failing tests give 60 failures and no [cut]", () => {
  let text = "";
  for (let i = 1; i <= 60; i += 1) text += jestFailure("tests/m.test.js", "m \u203a case " + i + " end", i, "bad " + i);
  const r = reportOf({ stderr: text + jestSummary("60 failed, 60 total"), exit: 1 });
  const f = failures(r.out);
  assert.strictEqual(f.length, 60);
  assert.ok(f[59].name.indexOf("case 60 end") !== -1, f[59].name);
  assert.ok(r.out.indexOf("[cut]") === -1);
});

T("[Req 10, load failure | spec-test-report | FR-425] a test file that fails to load is a failure under its path", () => {
  const r = reportOf({
    stderr:
      "FAIL tests/broken.test.js\n  \u25cf Test suite failed to run\n\n    SyntaxError: Unexpected token\n\n" +
      "Test Suites: 1 failed, 1 total\nTests:       0 total\n",
    exit: 1,
  });
  const f = failures(r.out);
  assert.strictEqual(f.length, 1, r.out);
  assert.ok(f[0].name.indexOf("tests/broken.test.js") !== -1, r.out);
});

T("[Req 10, paths | spec-test-report | FR-425] an absolute path under the tree root is written relative to it, from a subfolder too", () => {
  const p = project({});
  const sub = path.join(p.root, "packages", "web");
  fs.mkdirSync(path.join(sub, "tests"), { recursive: true });
  const abs = path.join(sub, "tests", "a.test.js");
  fs.writeFileSync(abs, "// fixture\n");
  setSpec(p, { stderr: jestFailure(abs, "a \u203a fails", 9, "no") + jestSummary("1 failed, 1 total"), exit: 1 });
  const r = report(p, ["npm", "test"], { cwd: sub });
  assert.strictEqual(failures(r.out)[0].at, "packages/web/tests/a.test.js:9", r.out);
});

T("[Req 10, relative path | spec-test-report | FR-425] a relative path is resolved against the working directory", () => {
  const p = project({
    stderr: jestFailure("tests/a.test.js", "a \u203a fails", 9, "no") + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  const sub = path.join(p.root, "pkg");
  fs.mkdirSync(path.join(sub, "tests"), { recursive: true });
  fs.writeFileSync(path.join(sub, "tests", "a.test.js"), "// fixture\n");
  const r = report(p, ["npm", "test"], { cwd: sub });
  assert.strictEqual(failures(r.out)[0].at, "pkg/tests/a.test.js:9", r.out);
});

T("[Req 10, outside the tree root | spec-test-report | FR-425] a file outside the tree root reads unknown", () => {
  const r = reportOf({
    stderr: jestFailure("/elsewhere/zz/out.test.js", "a \u203a fails", 9, "no") + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  const at = failures(r.out)[0].at;
  assert.ok(/^unknown\b/.test(at), at);
});

[
  [
    "node test",
    "TAP version 13\nnot ok 1 - adds-case\n  ---\n  duration_ms: 1\n  location: '<ROOT>/tests/a.test.js:4:1'\n" +
      "  failureType: 'testCodeFailure'\n  error: 'boom-node'\n  code: 'ERR_ASSERTION'\n  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n",
    "adds-case",
    /^tests\/a\.test\.js:4$/,
    "boom-node",
  ],
  [
    "Vitest",
    " FAIL  tests/a.test.ts > adds-case\nAssertionError: boom-vitest\n \u276f tests/a.test.ts:6:19\n\n" +
      " Test Files  1 failed (1)\n      Tests  1 failed (1)\n",
    "adds-case",
    /^tests\/a\.test\.ts:6$/,
    "boom-vitest",
  ],
  [
    "pytest",
    "=================================== FAILURES ===================================\n" +
      "__________________________________ test_add ___________________________________\n\n" +
      "    def test_add():\n>       assert 3 == 4\nE       assert 3 == 4\n\ntests/test_add.py:5: AssertionError\n" +
      "=========================== short test summary info ============================\n" +
      "FAILED tests/test_add.py::test_add - assert 3 == 4\n" +
      "============================== 1 failed in 0.03s ===============================\n",
    "test_add",
    /^tests\/test_add\.py:5$/,
    "assert 3 == 4",
  ],
  [
    "go test",
    "=== RUN   TestAdd\n    add_test.go:12: boom-go\n--- FAIL: TestAdd (0.00s)\nFAIL\nFAIL\texample.com/demo\t0.01s\n",
    "TestAdd",
    /^add_test\.go:12$/,
    "boom-go",
  ],
  [
    "cargo test",
    "running 1 test\ntest adds_case ... FAILED\n\nfailures:\n\n---- adds_case stdout ----\n" +
      "thread 'adds_case' panicked at tests/add.rs:10:9:\nboom-cargo\n\nfailures:\n    adds_case\n\n" +
      "test result: FAILED. 0 passed; 1 failed; 0 ignored; 0 measured; 0 filtered out\n",
    "adds_case",
    /^tests\/add\.rs:10$/,
    "boom-cargo",
  ],
].forEach((row) => {
  T("[Req 10, failure per runner | spec-test-report | FR-425] name, At, and message: " + row[0], () => {
    const p = project({});
    fs.mkdirSync(path.join(p.root, "tests"));
    ["tests/a.test.js", "tests/a.test.ts", "tests/test_add.py", "add_test.go", "tests/add.rs"].forEach((f) => {
      fs.writeFileSync(path.join(p.root, f), "fixture\n");
    });
    setSpec(p, { stdout: row[1].split("<ROOT>").join(p.root), exit: 1 });
    const r = report(p);
    const f = failures(r.out);
    assert.strictEqual(f.length, 1, r.out);
    assert.ok(f[0].name.indexOf(row[2]) !== -1, r.out);
    assert.ok(row[3].test(f[0].at), "At: " + f[0].at + "\n" + r.out);
    assert.ok(f[0].message.indexOf(row[4]) !== -1, r.out);
  });
});

// ---------------------------------------------------------------------------
// Requirement 10: real node --test output
// ---------------------------------------------------------------------------

// Runs the real test runner over one file in the project and returns its standard output.
function nodeTestOutput(p, file, source, reporter) {
  fs.mkdirSync(path.dirname(path.join(p.root, file)), { recursive: true });
  fs.writeFileSync(path.join(p.root, file), source);
  const env = fx.cleanEnv({});
  delete env.NODE_TEST_CONTEXT; // set by the outer runner; it changes what a child runner prints
  delete env.FORCE_COLOR;
  const res = childProcess.spawnSync(process.execPath, ["--test", "--test-reporter=" + reporter, file], {
    cwd: p.root,
    env: env,
    encoding: "utf8",
    timeout: 60000,
  });
  assert.strictEqual(res.status, 1, res.stdout + res.stderr);
  return res.stdout;
}

const SMALL_FAILING = [
  'const { test } = require("node:test");',
  'const assert = require("node:assert");',
  'test("passes-case", () => {});',
  'test("fails-case", () => { assert.strictEqual(1, 2, "boom-real"); });',
  "",
].join("\n");

["tap", "spec"].forEach((reporter) => {
  T("[Req 10, real output | spec-test-report | FR-425] a node --test run with the " + reporter + " reporter", () => {
    const p = project({});
    setSpec(p, { stdout: nodeTestOutput(p, "tests/small.test.js", SMALL_FAILING, reporter), exit: 1 });
    const r = report(p);
    assert.strictEqual(counts(r.out), "Counts: total=2 passed=1 failed=1 skipped=0", r.out);
    expectFailures(r, [{ name: "fails-case", at: /^tests\/small\.test\.js:4$/, message: "boom-real" }]);
  });
});

T("[Req 10, load failure, real output | spec-test-report | FR-425] a node load failure has a relative name and At:", () => {
  const p = project({});
  setSpec(p, { stdout: nodeTestOutput(p, "tests/broken.test.js", "const x = ;\n", "tap"), exit: 1 });
  const r = report(p);
  expectFailures(r, [{ name: "tests/broken.test.js", at: /^tests\/broken\.test\.js(:(\d+|unknown))?$/ }]);
  assert.ok(failures(r.out)[0].name.indexOf(p.root) === -1, r.out);
});

// ---------------------------------------------------------------------------
// Requirement 10: every failing test stays listed with its own message and location
// ---------------------------------------------------------------------------

const PYTEST_HEAD = "=================================== FAILURES ===================================\n";
const PYTEST_INFO = "=========================== short test summary info ============================\n";

function pytestBlock(title, file, line, message) {
  return (
    title + "\n\n    def case():\n>       " + message + "\nE       " + message + "\n\n" +
    file + ":" + line + ": AssertionError\n"
  );
}

function cargoResult(failed) {
  return "test result: FAILED. 0 passed; " + failed + " failed; 0 ignored; 0 measured; 0 filtered out\n";
}

const EVERY = "[Req 10, no failure left out | spec-test-report | FR-425] ";

T(EVERY + "the same test name in two pytest files", () => {
  const title = "___________________________________ test_add ___________________________________";
  const r = failingRun(
    ["tests/test_a.py", "tests/test_b.py"],
    PYTEST_HEAD +
      pytestBlock(title, "tests/test_a.py", 5, "assert 1 == 2") +
      pytestBlock(title, "tests/test_b.py", 9, "assert 3 == 4") +
      PYTEST_INFO +
      "FAILED tests/test_a.py::test_add - assert 1 == 2\n" +
      "FAILED tests/test_b.py::test_add - assert 3 == 4\n" +
      "============================== 2 failed in 0.05s ===============================\n"
  );
  expectFailures(r, [
    { name: "test_add", at: /^tests\/test_a\.py:5$/, message: "assert 1 == 2" },
    { name: "test_add", at: /^tests\/test_b\.py:9$/, message: "assert 3 == 4" },
  ]);
});

T(EVERY + "the same test name in two go packages", () => {
  const pkg = (dir, file, line, message) =>
    "=== RUN   TestAdd\n    " + file + ":" + line + ": " + message + "\n--- FAIL: TestAdd (0.00s)\nFAIL\n" +
    "FAIL\texample.com/demo/" + dir + "\t0.01s\n";
  const r = failingRun(
    ["a/a_test.go", "b/b_test.go"],
    pkg("a", "a_test.go", 12, "boom-pkg-a") + pkg("b", "b_test.go", 20, "boom-pkg-b") + "FAIL\n"
  );
  expectFailures(r, [
    { name: "TestAdd", message: "boom-pkg-a" },
    { name: "TestAdd", message: "boom-pkg-b" },
  ]);
});

T(EVERY + "two Jest rows with the same title and error", () => {
  const row = jestFailure("tests/a.test.js", "sum \u203a row", 6, "boom-row");
  const r = failingRun(["tests/a.test.js"], row + row + jestSummary("2 failed, 2 total"));
  const expected = { name: "sum \u203a row", at: /^tests\/a\.test\.js:6$/, message: "boom-row" };
  expectFailures(r, [expected, expected]);
});

T(EVERY + "a Vitest run where all files fail to load", () => {
  const load = (file, message) => " FAIL  " + file + " [ " + file + " ]\nError: " + message + "\n \u276f " + file + ":1:1\n\n";
  const r = failingRun(
    ["tests/a.test.ts", "tests/b.test.ts"],
    load("tests/a.test.ts", "boom-load-a") +
      load("tests/b.test.ts", "boom-load-b") +
      " Test Files  2 failed (2)\n      Tests  no tests\n"
  );
  expectFailures(r, [
    { name: "tests/a.test.ts", message: "boom-load-a" },
    { name: "tests/b.test.ts", message: "boom-load-b" },
  ]);
});

T(EVERY + "a pytest parameter id with a space", () => {
  const r = failingRun(
    ["tests/test_g.py"],
    PYTEST_HEAD +
      pytestBlock("_________________________ test_greet[hello world] __________________________", "tests/test_g.py", 4, "assert False") +
      PYTEST_INFO +
      "FAILED tests/test_g.py::test_greet[hello world] - assert False\n" +
      "============================== 1 failed in 0.03s ===============================\n"
  );
  expectFailures(r, [{ name: "test_greet[hello world]", at: /^tests\/test_g\.py:4$/, message: "assert False" }]);
});

T(EVERY + "a pytest title too long for three underscores", () => {
  const long = "test_" + "long_name_".repeat(8) + "end";
  const short = "___________________________________ test_add ___________________________________";
  const r = failingRun(
    ["tests/test_long.py"],
    PYTEST_HEAD +
      pytestBlock(short, "tests/test_long.py", 3, "assert 1 == 2") +
      pytestBlock("_ " + long + " _", "tests/test_long.py", 7, "assert 5 == 6") +
      PYTEST_INFO +
      "FAILED tests/test_long.py::test_add - assert 1 == 2\n" +
      "FAILED tests/test_long.py::" + long + " - assert 5 == 6\n" +
      "============================== 2 failed in 0.03s ===============================\n"
  );
  expectFailures(r, [
    { name: "test_add", at: /^tests\/test_long\.py:3$/, message: "assert 1 == 2" },
    { name: long, at: /^tests\/test_long\.py:7$/, message: "assert 5 == 6" },
  ]);
});

T(EVERY + "a cargo doc test name with spaces", () => {
  const name = "src/lib.rs - add (line 5)";
  const r = failingRun(
    ["src/lib.rs"],
    "running 1 test\ntest " + name + " ... FAILED\n\nfailures:\n\n---- " + name + " stdout ----\n" +
      "Test executable failed (exit status: 101).\n\nstderr:\nthread 'main' panicked at src/lib.rs:3:1:\nboom-doc\n\n" +
      "failures:\n    " + name + "\n\n" + cargoResult(1)
  );
  expectFailures(r, [{ name: name, message: "boom-doc" }]);
});

T(EVERY + "a cargo should_panic failure whose only text is the note", () => {
  const r = failingRun(
    ["tests/p.rs"],
    "running 1 test\ntest must_boom - should panic ... FAILED\n\nfailures:\n\n---- must_boom stdout ----\n" +
      "note: test did not panic as expected\n\nfailures:\n    must_boom\n\n" + cargoResult(1)
  );
  expectFailures(r, [{ name: "must_boom", message: "test did not panic as expected" }]);
});

T(EVERY + "a Jest path with a space", () => {
  const r = failingRun(
    ["tests/my dir/a.test.js"],
    jestFailure("tests/my dir/a.test.js", "a \u203a spaced", 6, "boom-space") + jestSummary("1 failed, 1 total")
  );
  expectFailures(r, [{ name: "spaced", at: /^tests\/my dir\/a\.test\.js:6$/, message: "boom-space" }]);
});

T(EVERY + "a go failure in a subpackage that prints only the bare file name reads At: unknown", () => {
  const r = failingRun(
    ["pkg/calc_test.go"],
    "=== RUN   TestSub\n    calc_test.go:7: boom-sub\n--- FAIL: TestSub (0.00s)\nFAIL\nFAIL\texample.com/demo/pkg\t0.01s\nFAIL\n"
  );
  expectFailures(r, [{ name: "TestSub", at: /^unknown\b/, message: "boom-sub" }]);
});

T(EVERY + "a TAP error block whose message holds lines that look like TAP", () => {
  const r = failingRun(
    ["tests/a.test.js"],
    "TAP version 13\nnot ok 1 - tricky-case\n  ---\n  duration_ms: 1\n  location: '<ROOT>/tests/a.test.js:4:1'\n" +
      "  failureType: 'testCodeFailure'\n  error: |-\n    first-line-marker\n    not ok 3 - x\n    # x\n    ...\n" +
      "    last-line-marker\n  code: 'ERR_ASSERTION'\n  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n"
  );
  expectFailures(r, [{ name: "tricky-case", at: /^tests\/a\.test\.js:4$/, message: "first-line-marker" }]);
  const message = failures(r.out)[0].message;
  ["not ok 3 - x", "# x", "...", "last-line-marker"].forEach((part) => {
    assert.ok(message.indexOf(part) !== -1, part + " is missing from\n" + r.out);
  });
});

// ---------------------------------------------------------------------------
// Escape sequences and masking
// ---------------------------------------------------------------------------

function assertAbsent(r, needles) {
  const texts = { printed: r.out, log: read(r.p, "4-1.log"), saved: read(r.p, "4-1.md") };
  Object.keys(texts).forEach((name) => {
    needles.forEach((needle) => {
      assert.ok(texts[name].indexOf(needle) === -1, name + " holds " + JSON.stringify(needle));
    });
  });
  return texts;
}

T("[Req 9, Scenario Colored output | spec-test-report | FR-423 NFR-057] no key and no escape sequence in log, saved, or printed report, and the counts remain", () => {
  const r = reportOf({
    stderr:
      jestFailure("tests/a.test.js", "a \u203a keys", 3, "got \u001b[31m" + AWS_KEY + "\u001b[39m") +
      "\u001b]0;title\u0007Test Suites: 1 failed, 1 total\n" +
      "\u001b[1mTests:       \u001b[31m1 failed\u001b[39m, 1 total\u001b[22m\n",
    stdout: "token \u001b[33m" + GH_TOKEN + "\u001b[0m\n",
    exit: 1,
  });
  const texts = assertAbsent(r, [AWS_KEY, GH_TOKEN, "\u001b"]);
  assert.ok(texts.log.indexOf("[masked:") !== -1, texts.log);
  assert.strictEqual(counts(r.out), "Counts: total=1 passed=0 failed=1 skipped=0");
});

T("[Req 9, control sequences | spec-test-report | FR-423] a percent-encoded escape in a file:// location reaches no output as a control character", () => {
  const r = failingRun(
    [],
    "TAP version 13\nnot ok 1 - enc-case\n  ---\n  duration_ms: 1\n" +
      "  location: 'file://<ROOT>/tests/a%1B%5B31m%C2%9B2J.test.js:4:1'\n" +
      "  failureType: 'testCodeFailure'\n  error: 'boom-enc'\n  code: 'ERR_ASSERTION'\n  ...\n1..1\n" +
      "# tests 1\n# pass 0\n# fail 1\n# skipped 0\n" +
      jestFailure("file://<ROOT>/tests/b%1Bc.test.js", "b \u203a enc", 6, "boom-enc-jest") +
      jestSummary("1 failed, 1 total")
  );
  assert.ok(failures(r.out).length >= 1, r.out);
  assertAbsent(r, ["\u001b", "\u009b"]);
});

T("[Req 9, control sequences | spec-test-report | FR-423] the 8-bit CSI U+009B reaches no output", () => {
  const r = reportOf({
    stderr:
      jestFailure("tests/a.test.js", "a \u203a csi \u009b31mname", 3, "got \u009b31mred\u009b0m") +
      jestSummary("1 failed, 1 total"),
    stdout: "plain \u009b2J line\n",
    exit: 1,
  });
  assert.strictEqual(failures(r.out).length, 1, r.out);
  assertAbsent(r, ["\u009b"]);
});

["7", "8", "c"].forEach((final) => {
  T("[Req 9, control sequences | spec-test-report | FR-423 NFR-057] ESC " + final + " directly before a key: the key is masked and no escape remains", () => {
    const seq = "\u001b" + final;
    const r = reportOf({
      stderr:
        jestFailure("tests/a.test.js", "a \u203a esc", 3, "got " + seq + AWS_KEY) + jestSummary("1 failed, 1 total"),
      stdout: "token " + seq + GH_TOKEN + "\n",
      exit: 1,
    });
    const texts = assertAbsent(r, [AWS_KEY, GH_TOKEN, "\u001b"]);
    Object.keys(texts).forEach((name) => assert.ok(texts[name].indexOf("[masked:") !== -1, name));
  });
});

T("[Req 3, Scenario Key in a failure message | spec-run-context | NFR-057] log, saved report, and printed report hold the mask and not the key", () => {
  const r = reportOf({
    stderr: jestFailure("tests/a.test.js", "a \u203a key", 3, "leaked " + AWS_KEY) + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  const texts = assertAbsent(r, [AWS_KEY]);
  Object.keys(texts).forEach((name) => assert.ok(texts[name].indexOf("[masked:") !== -1, name));
});

T("[Req 3, key in a test name | spec-run-context | NFR-057] a key in a test name is masked in the report", () => {
  const r = reportOf({
    stderr: jestFailure("tests/a.test.js", "a \u203a uses " + GH_TOKEN, 3, "no") + jestSummary("1 failed, 1 total"),
    exit: 1,
  });
  assertAbsent(r, [GH_TOKEN]);
});

T("[Req 3, password line and following characters | spec-run-context | NFR-057] a quoted password and the characters that follow a key are masked", () => {
  const r = reportOf({
    stdout: 'password = "' + PASSWORD_VALUE + '"\n' + AWS_KEY + "TAILtail_-99 end\n",
  });
  const texts = assertAbsent(r, [PASSWORD_VALUE, AWS_KEY, "TAILtail"]);
  assert.ok(texts.log.indexOf(" end") !== -1, texts.log);
});

T("[Req 3, Scenario Key without a footer | spec-run-context | NFR-057] a header with no footer masks to the end of the text", () => {
  const r = reportOf({ stdout: "before\n" + KEY_HEADER + "\n" + KEY_BODY.join("\n") + "\n" });
  const texts = assertAbsent(r, KEY_BODY);
  assert.ok(texts.log.indexOf("[masked:private-key-block]") !== -1, texts.log);
});

T("[Req 3, private key with footer | spec-run-context | NFR-057] the block is masked, later lines stay, and line numbers do not move", () => {
  const footer = KEY_HEADER.replace("BEGIN", "END");
  const r = reportOf({ stdout: ["L1", KEY_HEADER].concat(KEY_BODY, [footer, "L6-after"]).join("\n") + "\n" });
  const texts = assertAbsent(r, KEY_BODY);
  const lines = texts.log.split("\n");
  assert.strictEqual(lines.indexOf("L6-after") - lines.indexOf("L1"), 5, texts.log);
});

T("[Req 3, no quoting in errors | spec-run-context | NFR-057] a refused call with a key in a word prints no key", () => {
  const p = project({});
  const res = raw(p, argvFor(p, ["echo", AWS_KEY]));
  assert.strictEqual(parse(res).status, "refused");
  assert.ok((res.stdout + res.stderr).indexOf(AWS_KEY) === -1, res.stdout + res.stderr);
});
