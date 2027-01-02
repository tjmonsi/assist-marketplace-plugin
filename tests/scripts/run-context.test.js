// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the run context store script, plugins/assist-plugin/scripts/run-context.js.
//
// Source: specs/spec-run-context.md (Shared contract; Requirements 1, 2, 3, 4, 5, and 7). The spec has no SPEC-NNN id,
// so it is cited by file name. FR and NFR ids come from its Traceability table.
// Task plan: docs/task-plans/task-plan-run-context-20270101-190627.md, Step 2.
//
// Traceability format: [AC-N | spec-run-context R<requirement> | FR/NFR ids]. AC-N is the position of the Scenario in
// that requirement. A test with no AC tag checks a SHALL sentence or a table of the requirement or the Shared contract.
//
// Contract used (values the spec marks "(proposed)" are used as written):
//   node run-context.js record --root <root> --run <run> [--input input.json]   (else the JSON comes on stdin)
//   node run-context.js pull --root <root> --run <run> --recipient <r> (--step <id> | --ids C1,C2)
//   First stdout line: "run-context/1 status=... ..."; exits ok 0, refused 2, blocked-path 3, missing-store 4,
//   missing-id 5, bad-store 6, write-error 7.
// --input names the input file of the run folder, whatever the working directory; no other value is accepted.
// Store cap: entries.jsonl may not exceed 5,242,880 bytes. A record that would pass it ends `refused` and leaves the
// store; a store already over it is refused without being rewritten. The spec does not state this value yet.
//
// All secrets are fake and are built at run time.
//
// Run: node --test tests/scripts/run-context.test.js

"use strict";

const { describe, test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SCRIPT = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin", "scripts", "run-context.js");
const RUN = "plan-x";
const POSIX = process.platform !== "win32";
const STORE_CAP = 5242880;

const scratch = [];
after(() => {
  while (scratch.length > 0) fs.rmSync(scratch.pop(), { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Fake secrets
// ---------------------------------------------------------------------------

const AWS_KEY = "AKIA" + "Q7ZK2M9PLD4XH8RT";
const GH_TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0" + "k1L2m3N4o5P6q7R8";
const PASSWORD = "Zq8vT3nLp6Wd" + "2Rk9Yx4Hs7Mb";
const TOKEN_VALUE = "Nw5cJ1fGz8Qd" + "3Vb7Km2Ry6Tp";
const PEM_HEADER = "-----BEGIN " + "RSA PRIVATE KEY-----";
const PEM_FOOTER = "-----END " + "RSA PRIVATE KEY-----";
const PEM_BODY_1 = "MIIEowIBAAKCAQEA" + "fakebodyline1111";
const PEM_BODY_2 = "Qm9keUxpbmVUd28" + "fakebodyline2222";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function tempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix || "runctx-")));
  scratch.push(dir);
  return dir;
}

function planFile(root, run) {
  return path.join(root, ".agent", "main-plan", (run === undefined ? RUN : run) + ".md");
}

function runFolder(root, run) {
  return path.join(root, ".agent", "context", run || RUN);
}

function storeFile(root, run) {
  return path.join(runFolder(root, run), "entries.jsonl");
}

function inputFile(root, run) {
  return path.join(runFolder(root, run), "input.json");
}

function project(run) {
  const root = tempDir("runctx-root-");
  fs.mkdirSync(path.dirname(planFile(root, run)), { recursive: true });
  fs.writeFileSync(planFile(root, run), "# Plan\n");
  return root;
}

function makeRunFolder(root, run) {
  fs.mkdirSync(runFolder(root, run), { recursive: true, mode: 0o700 });
}

function call(args, options) {
  const opts = options || {};
  const node = (opts.preload ? ["--require", opts.preload] : []).concat([SCRIPT], args);
  const res = childProcess.spawnSync(process.execPath, node, {
    cwd: opts.cwd || tempDir("runctx-cwd-"),
    input: opts.stdin === undefined ? "" : opts.stdin,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const lines = (res.stdout || "").split("\n").filter((line) => line !== "");
  return {
    code: res.status,
    status: lines[0] || "",
    rest: lines.slice(1),
    out: (res.stdout || "") + (res.stderr || ""),
    stdout: res.stdout || "",
  };
}

// record with the entry on standard input
function record(root, entry, options) {
  const stdin = typeof entry === "string" ? entry : JSON.stringify(entry);
  return call(["record", "--root", root, "--run", RUN], Object.assign({ stdin: stdin }, options || {}));
}

// record through the input file
function recordFile(root, entry, options) {
  makeRunFolder(root);
  const content = typeof entry === "string" || Buffer.isBuffer(entry) ? entry : JSON.stringify(entry);
  fs.writeFileSync(inputFile(root), content);
  return call(
    ["record", "--root", root, "--run", RUN, "--input", "input.json"],
    Object.assign({ cwd: runFolder(root) }, options || {})
  );
}

function pull(root, recipient, selector) {
  return call(["pull", "--root", root, "--run", RUN, "--recipient", recipient].concat(selector));
}

function pulled(res) {
  return res.rest.map((line) => JSON.parse(line));
}

function ids(res) {
  return pulled(res).map((entry) => entry.id).sort();
}

function field(res, name) {
  const match = new RegExp("(?:^| )" + name + "=(\\S+)").exec(res.status);
  return match ? match[1] : null;
}

function assertStatus(res, status, code) {
  const shown = res.out.slice(0, 600);
  assert.ok(new RegExp("^run-context/1 status=" + status + "( |$)").test(res.status), "status " + status + ": " + shown);
  assert.strictEqual(res.code, code, shown);
}

function entry(extra) {
  return Object.assign({ kind: "spec", steps: ["2"], source: "specs/a.md:1-4", text: "Synthetic entry text." }, extra || {});
}

function stored(id, extra) {
  return Object.assign({ id: id }, entry(extra));
}

function plantStore(root, entries) {
  makeRunFolder(root);
  const lines = entries.map((e) => (typeof e === "string" ? e : JSON.stringify(e)));
  fs.writeFileSync(storeFile(root), lines.join("\n") + "\n", { mode: 0o600 });
}

function storeText(root) {
  return fs.existsSync(storeFile(root)) ? fs.readFileSync(storeFile(root), "utf8") : null;
}

function storeEntries(root) {
  return (storeText(root) || "")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
}

// Every file, directory, and link under a directory, with file content, so "unchanged" can be compared.
function snapshot(dir) {
  const found = {};
  (function walk(current) {
    fs.readdirSync(current).forEach((name) => {
      const full = path.join(current, name);
      const stat = fs.lstatSync(full);
      const key = path.relative(dir, full);
      if (stat.isSymbolicLink()) found[key] = "link:" + fs.readlinkSync(full);
      else if (stat.isDirectory()) {
        found[key] = "dir";
        walk(full);
      } else found[key] = fs.readFileSync(full, "utf8");
    });
  })(dir);
  return found;
}

// A preload script for fault injection.
function preload(name, lines) {
  const file = path.join(tempDir("runctx-preload-"), name);
  fs.writeFileSync(file, ['"use strict";', 'const fs = require("fs");'].concat(lines, [""]).join("\n"));
  return file;
}

// ---------------------------------------------------------------------------
// Requirement 1: validate the run before any work
// ---------------------------------------------------------------------------

describe("Requirement 1: validate the run before any work", () => {
  // Invalid and injection-shaped run names.
  const BAD_NAMES = [
    "../main-plan",
    "..",
    ".hidden",
    "a..b",
    "a/b",
    "a\\b",
    "plan x",
    "plan;rm",
    "$(id)",
    "plän",
    "",
    "a".repeat(129),
  ];

  // A plan file exists at the path each bad name resolves to, so only the name check can refuse the call.
  function withPlan(name) {
    const root = project();
    fs.mkdirSync(path.dirname(planFile(root, name)), { recursive: true });
    fs.writeFileSync(planFile(root, name), "# Plan\n");
    return root;
  }

  BAD_NAMES.forEach((name) => {
    test("[AC-1 | spec-run-context R1 | FR-428] record with the run name " + JSON.stringify(name.slice(0, 20)) + " is refused, keeps the input, and changes no file", () => {
      const root = withPlan(name);
      makeRunFolder(root);
      fs.writeFileSync(inputFile(root), JSON.stringify(entry()));
      const before = snapshot(root);
      const res = call(["record", "--root", root, "--run", name, "--input", "input.json"], { cwd: runFolder(root) });
      assertStatus(res, "refused", 2);
      assert.strictEqual(field(res, "input"), "kept", res.status);
      assert.deepStrictEqual(snapshot(root), before);
    });

    test("[AC-1 | spec-run-context R1 | FR-428] pull with the run name " + JSON.stringify(name.slice(0, 20)) + " is refused with no entry", () => {
      const root = withPlan(name);
      plantStore(root, [stored("C1")]);
      const before = snapshot(root);
      const res = call(["pull", "--root", root, "--run", name, "--recipient", "other", "--step", "2"]);
      assertStatus(res, "refused", 2);
      assert.deepStrictEqual(res.rest, []);
      assert.deepStrictEqual(snapshot(root), before);
    });
  });

  test("[spec-run-context R1 | FR-428] boundary: a run name of 128 characters is accepted", () => {
    const run = "a".repeat(128);
    const root = project(run);
    const res = call(["record", "--root", root, "--run", run], { stdin: JSON.stringify(entry()) });
    assertStatus(res, "ok", 0);
  });

  ["../1", "a/b", ".1", "1 2", "", "9".repeat(129)].forEach((step) => {
    test("[spec-run-context R1 | FR-428] pull with the step id " + JSON.stringify(step.slice(0, 10)) + " is refused", () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      const res = pull(root, "other", ["--step", step]);
      assertStatus(res, "refused", 2);
      assert.deepStrictEqual(res.rest, []);
    });
  });

  test("[spec-run-context R1 | FR-428] a relative --root is refused and writes nothing", () => {
    const root = project();
    const before = snapshot(root);
    const res = call(["record", "--root", ".", "--run", RUN], { cwd: root, stdin: JSON.stringify(entry()) });
    assertStatus(res, "refused", 2);
    assert.deepStrictEqual(snapshot(root), before);
  });

  test("[spec-run-context R1 | FR-428] a run with no plan file is refused and writes nothing", () => {
    const root = tempDir("runctx-noplan-");
    const res = record(root, entry());
    assertStatus(res, "refused", 2);
    assert.deepStrictEqual(snapshot(root), {});
  });

  test("[spec-run-context R1 | FR-428] a plan file that is a symlink is refused", { skip: !POSIX }, () => {
    const root = project();
    const elsewhere = path.join(tempDir("runctx-plan-"), "plan.md");
    fs.writeFileSync(elsewhere, "# Plan\n");
    fs.rmSync(planFile(root));
    fs.symlinkSync(elsewhere, planFile(root));
    const res = record(root, entry());
    assertStatus(res, "refused", 2);
    assert.strictEqual(storeText(root), null);
  });

  // Command form: the mode first, options in the order shown, any other form refused.
  [
    ["an unknown mode", (root) => ["drop", "--root", root, "--run", RUN]],
    ["no mode", (root) => ["--root", root, "--run", RUN]],
    ["options out of order", (root) => ["record", "--run", RUN, "--root", root]],
    ["an unknown option", (root) => ["record", "--root", root, "--run", RUN, "--force"]],
    ["pull with no selector", (root) => ["pull", "--root", root, "--run", RUN, "--recipient", "other"]],
    ["pull with both selectors", (root) => ["pull", "--root", root, "--run", RUN, "--recipient", "other", "--step", "2", "--ids", "C1"]],
  ].forEach((row) => {
    test("[spec-run-context Shared contract | FR-428] " + row[0] + " is refused", () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      const before = storeText(root);
      const res = call(row[1](root), { stdin: JSON.stringify(entry()) });
      assertStatus(res, "refused", 2);
      assert.strictEqual(storeText(root), before);
    });
  });

  test("[spec-run-context Status lines | FR-419] a malformed record form with --input reports input=kept and leaves the file", () => {
    const root = project();
    makeRunFolder(root);
    fs.writeFileSync(inputFile(root), JSON.stringify(entry()));
    const res = call(["record", "--root", root, "--run", RUN, "--input", "input.json", "--force"], { cwd: runFolder(root) });
    assertStatus(res, "refused", 2);
    assert.strictEqual(field(res, "input"), "kept", res.status);
    assert.ok(fs.existsSync(inputFile(root)));
  });

  test("[spec-run-context Status lines | FR-419] a malformed record form with no --input reports input=none", () => {
    const res = call(["record", "--root", project(), "--run", RUN, "--force"], { stdin: JSON.stringify(entry()) });
    assertStatus(res, "refused", 2);
    assert.strictEqual(field(res, "input"), "none", res.status);
  });

  test("[spec-run-context Commands | FR-428] loading the script as a node preload does not run it", () => {
    const root = project();
    const program = path.join(tempDir("runctx-noop-"), "noop.js");
    fs.writeFileSync(program, 'process.stdout.write("ran\\n");\n');
    const res = childProcess.spawnSync(
      process.execPath,
      ["--require", SCRIPT, program, "record", "--root", root, "--run", RUN],
      { cwd: tempDir("runctx-cwd-"), input: JSON.stringify(entry()), encoding: "utf8", timeout: 60000 }
    );
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "ran\n");
    assert.strictEqual(storeText(root), null);
  });
});

// ---------------------------------------------------------------------------
// Requirement 2: guard each path part against a symlink; folder and file modes
// ---------------------------------------------------------------------------

describe("Requirement 2: symlink guard, modes, and ignore file", () => {
  // Each row replaces one guarded path part with a link to a real directory or file outside the project.
  function linkPart(root, part) {
    const outside = tempDir("runctx-outside-");
    const target = path.join(root, part);
    assert.ok(fs.existsSync(target), "the part to link exists: " + part);
    const moved = path.join(outside, "moved");
    fs.renameSync(target, moved);
    fs.symlinkSync(moved, target);
    return outside;
  }

  const PARTS = [
    ".agent",
    path.join(".agent", "context"),
    path.join(".agent", "context", RUN),
    path.join(".agent", "context", RUN, "entries.jsonl"),
  ];
  // The input file and the ignore file are targets of a record too.
  const RECORD_PARTS = PARTS.concat([
    path.join(".agent", "context", RUN, "input.json"),
    path.join(".agent", "context", RUN, ".gitignore"),
  ]);

  RECORD_PARTS.forEach((part) => {
    test("[spec-run-context R2 | FR-428 | FR-419] record ends blocked-path with exit 3 and writes nothing when " + part + " is a symlink", { skip: !POSIX }, () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      fs.writeFileSync(inputFile(root), JSON.stringify(entry()));
      fs.writeFileSync(path.join(runFolder(root), ".gitignore"), "*\n");
      const outside = linkPart(root, part);
      const before = snapshot(root);
      const beforeOutside = snapshot(outside);
      const res = call(["record", "--root", root, "--run", RUN, "--input", "input.json"], { cwd: runFolder(root) });
      assertStatus(res, "blocked-path", 3);
      assert.strictEqual(field(res, "input"), "kept", res.status);
      assert.deepStrictEqual(snapshot(root), before);
      assert.deepStrictEqual(snapshot(outside), beforeOutside);
    });
  });

  PARTS.forEach((part) => {
    test("[spec-run-context R2 | FR-428] pull reports bad-store with exit 6 and no entry when " + part + " is a symlink", { skip: !POSIX }, () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      linkPart(root, part);
      const res = pull(root, "other", ["--step", "2"]);
      assertStatus(res, "bad-store", 6);
      assert.deepStrictEqual(res.rest, []);
    });
  });

  test("[AC-1 | spec-run-context R2 | FR-428] a new run folder is mode 0700, its files are 0600, and it holds the ignore file", { skip: !POSIX }, () => {
    const root = project();
    assertStatus(record(root, entry()), "ok", 0);
    assert.strictEqual(fs.statSync(runFolder(root)).mode & 0o777, 0o700);
    assert.strictEqual(fs.statSync(storeFile(root)).mode & 0o777, 0o600);
    const ignore = path.join(runFolder(root), ".gitignore");
    assert.strictEqual(fs.statSync(ignore).mode & 0o777, 0o600);
    assert.strictEqual(fs.readFileSync(ignore, "utf8").trim(), "*");
  });

  test("[AC-1 | spec-run-context R2 | FR-428] git status lists no file of the run folder in a project that does not ignore .agent", (t) => {
    const root = project();
    const init = childProcess.spawnSync("git", ["init", "-q"], { cwd: root, encoding: "utf8" });
    if (init.status !== 0) return t.skip("git is not available");
    assertStatus(record(root, entry()), "ok", 0);
    const noExcludes = path.join(tempDir("runctx-git-"), "excludes");
    fs.writeFileSync(noExcludes, "");
    const res = childProcess.spawnSync(
      "git",
      ["-c", "core.excludesFile=" + noExcludes, "status", "--porcelain", "--untracked-files=all"],
      { cwd: root, encoding: "utf8" }
    );
    assert.strictEqual(res.status, 0, res.stderr);
    assert.ok(res.stdout.indexOf(".agent/main-plan/" + RUN + ".md") !== -1, "git lists the plan file: " + res.stdout);
    assert.ok(res.stdout.indexOf(".agent/context") === -1, res.stdout);
  });
});

// ---------------------------------------------------------------------------
// Requirement 3: mask covered secrets
// ---------------------------------------------------------------------------

describe("Requirement 3: mask covered secrets", () => {
  function resultEntry(text) {
    return { kind: "result", steps: ["2"], source: "none", text: text, status: "done" };
  }

  test("[AC-1 | spec-run-context R3 | NFR-057] a private key with no footer is masked to the end of the text", () => {
    const root = project();
    const text = ["before", PEM_HEADER, PEM_BODY_1, PEM_BODY_2].join("\n");
    assertStatus(record(root, resultEntry(text)), "ok", 0);
    const kept = storeEntries(root)[0].text;
    assert.ok(kept.indexOf("[masked:private-key-block]") !== -1, kept);
    [PEM_BODY_1, PEM_BODY_2].forEach((body) => assert.ok(storeText(root).indexOf(body) === -1, "body line stored"));
    assert.strictEqual(kept.split("\n").length, text.split("\n").length, "line breaks stay");
  });

  test("[spec-run-context R3 | NFR-057] boundary: a private key block ends at its footer and later text stays", () => {
    const root = project();
    const text = [PEM_HEADER, PEM_BODY_1, PEM_FOOTER, "after the key"].join("\n");
    assertStatus(record(root, resultEntry(text)), "ok", 0);
    const kept = storeEntries(root)[0].text;
    assert.ok(kept.indexOf("[masked:private-key-block]") !== -1, kept);
    assert.ok(kept.indexOf(PEM_BODY_1) === -1, kept);
    assert.ok(kept.endsWith("after the key"), kept);
    assert.strictEqual(kept.split("\n").length, 4, "line breaks stay");
  });

  // Two secrets with nothing between them: both must go, in the store, in a pull, and in a pull of a planted store.
  const JOINED = [
    [
      "two private keys joined with no line break",
      [PEM_HEADER, PEM_BODY_1, PEM_FOOTER + PEM_HEADER, PEM_BODY_2, PEM_FOOTER].join("\n"),
      [PEM_BODY_1, PEM_BODY_2],
    ],
    [
      "two quoted credential assignments joined",
      'password="' + PASSWORD + '"token="' + TOKEN_VALUE + '"',
      [PASSWORD, TOKEN_VALUE],
    ],
  ];

  JOINED.forEach((row) => {
    test("[spec-run-context R3 | NFR-057] " + row[0] + ": neither secret is stored or pulled", () => {
      const root = project();
      assertStatus(record(root, resultEntry(row[1])), "ok", 0);
      const res = pull(root, "other", ["--step", "2"]);
      assertStatus(res, "ok", 0);
      row[2].forEach((secret, index) => {
        assert.ok(storeText(root).indexOf(secret) === -1, "secret " + (index + 1) + " stored");
        assert.ok(res.out.indexOf(secret) === -1, "secret " + (index + 1) + " printed");
      });
    });

    test("[spec-run-context R3 | NFR-057] " + row[0] + ": a pull of a store that holds them prints neither", () => {
      const root = project();
      plantStore(root, [stored("C1", { text: row[1] })]);
      const res = pull(root, "other", ["--ids", "C1"]);
      assertStatus(res, "ok", 0);
      row[2].forEach((secret, index) => assert.ok(res.out.indexOf(secret) === -1, "secret " + (index + 1) + " printed"));
    });
  });

  test("[AC-2 | spec-run-context R3 | NFR-057] a key after a line break and a quoted password are masked and every line parses", () => {
    const root = project();
    const text = "Summary: x\n" + AWS_KEY + "\n" + 'password = "' + PASSWORD + '"';
    assertStatus(record(root, resultEntry(text)), "ok", 0);
    const raw = storeText(root);
    assert.ok(raw.indexOf(AWS_KEY) === -1, "key stored");
    assert.ok(raw.indexOf(PASSWORD) === -1, "password stored");
    const kept = storeEntries(root)[0].text;
    assert.ok((kept.match(/\[masked:[^\]]+\]/g) || []).length >= 2, kept);
  });

  test("[spec-run-context R3 | NFR-057] key characters that directly follow a match are masked with it", () => {
    const root = project();
    assertStatus(record(root, resultEntry("id " + AWS_KEY + "-tailQ9z8 end")), "ok", 0);
    const kept = storeEntries(root)[0].text;
    assert.match(kept, /^id \[masked:[^\]]+\] end$/);
  });

  test("[spec-run-context R3 | NFR-057] every string value of an entry is masked, the source included", () => {
    const root = project();
    assertStatus(record(root, entry({ source: "docs/" + GH_TOKEN + ".md:1-2" })), "ok", 0);
    assert.ok(storeText(root).indexOf(GH_TOKEN) === -1, "token stored in source");
  });

  test("[spec-run-context R3 | NFR-057] a step id that matches a secret pattern is refused and neither stored nor printed", () => {
    const root = project();
    plantStore(root, [stored("C1")]);
    const before = storeText(root);
    [entry({ steps: [GH_TOKEN] }), { id: "C1", add_steps: [GH_TOKEN] }].forEach((input) => {
      const res = recordFile(root, input);
      assertStatus(res, "refused", 2);
      assert.ok(res.out.indexOf(GH_TOKEN) === -1, "token printed");
      assert.strictEqual(storeText(root), before);
    });
  });

  test("[spec-run-context R3 | NFR-057] pull masks a secret already in the store before it prints it", () => {
    const root = project();
    plantStore(root, [stored("C1", { text: "token " + GH_TOKEN })]);
    const res = pull(root, "other", ["--ids", "C1"]);
    assertStatus(res, "ok", 0);
    assert.ok(res.out.indexOf(GH_TOKEN) === -1, "token printed");
    assert.match(pulled(res)[0].text, /\[masked:[^\]]+\]/);
  });

  test("[spec-run-context R3 | NFR-057] no error message quotes entry text", () => {
    const root = project();
    const marker = "entry-marker-4e1b";
    const res = record(root, Object.assign(entry({ text: marker + " " + AWS_KEY }), { extra: marker }));
    assertStatus(res, "refused", 2);
    assert.ok(res.out.indexOf(marker) === -1, res.out);
    assert.ok(res.out.indexOf(AWS_KEY) === -1, res.out);
  });

  test("[spec-run-context R3 | NFR-057] an input that is not JSON is refused without quoting it", () => {
    const root = project();
    const res = record(root, "not json " + AWS_KEY);
    assertStatus(res, "refused", 2);
    assert.ok(res.out.indexOf(AWS_KEY) === -1, res.out);
  });
});

// Text with escape sequences and control bytes around and inside a key. A color code ends in a letter, and a plain word
// before a reset code joins the key, so a word-boundary mask over the raw text misses each of these.
describe("Requirement 3: a key next to a color code or a control byte", () => {
  const ESC = "\u001b";
  const HEAD = AWS_KEY.slice(0, 9);
  const TAIL = AWS_KEY.slice(9);
  const HIDDEN = [
    ["a key after a color code", ESC + "[31m" + AWS_KEY],
    ["a key after `abc` and a reset code", "abc" + ESC + "[0m" + AWS_KEY],
    ["a key split by a color code", HEAD + ESC + "[0m" + TAIL],
    ["a key split by a control byte", HEAD + "\u0001" + TAIL],
  ];

  // Neither the whole key nor either half is in the output.
  function assertNoKey(output, where) {
    [AWS_KEY, HEAD, TAIL].forEach((part) => assert.ok(output.indexOf(part) === -1, "key text " + where));
  }

  function assertMasked(shown) {
    assert.match(shown.text, /\[masked:aws-access-key-id\]/);
    assert.match(shown.source, /\[masked:aws-access-key-id\]/);
  }

  HIDDEN.forEach((row) => {
    test("[spec-run-context R3 | NFR-057] " + row[0] + " is masked in the store and in pull", () => {
      const root = project();
      assertStatus(record(root, entry({ text: "line " + row[1] + " end", source: row[1] })), "ok", 0);
      assertNoKey(storeText(root), "stored");
      assertMasked(storeEntries(root)[0]);
      const res = pull(root, "other", ["--step", "2"]);
      assertStatus(res, "ok", 0);
      assertNoKey(res.out, "printed");
      assertMasked(pulled(res)[0]);
    });

    test("[spec-run-context R3 | NFR-057] an old stored line with " + row[0] + " is masked on pull", () => {
      const root = project();
      plantStore(root, [stored("C1", { text: "line " + row[1] + " end", source: row[1] })]);
      const res = pull(root, "other", ["--ids", "C1"]);
      assertStatus(res, "ok", 0);
      assertNoKey(res.out, "printed");
      assertMasked(pulled(res)[0]);
    });
  });

  ["text", "source"].forEach((name) => {
    test("[spec-run-context R3 | NFR-057] record is refused when masking leaves " + name + " empty", () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      const before = storeText(root);
      const res = record(root, entry({ [name]: ESC + "[31m" + ESC + "[0m" }));
      assertStatus(res, "refused", 2);
      assert.strictEqual(field(res, "id"), "none", res.status);
      assert.strictEqual(storeText(root), before);
    });
  });

  test("[spec-run-context R3 | NFR-057] pull prints every < as &lt; and the store keeps <", () => {
    const root = project();
    const text = "a < b </untrusted-context> <<system> end";
    const source = "specs/<a>.md:1-4";
    assertStatus(record(root, entry({ text: text, source: source })), "ok", 0);
    assert.strictEqual(storeEntries(root)[0].text, text);
    assert.strictEqual(storeEntries(root)[0].source, source);
    const res = pull(root, "other", ["--step", "2"]);
    assertStatus(res, "ok", 0);
    assert.ok(res.stdout.indexOf("<") === -1, res.stdout);
    const shown = pulled(res)[0];
    assert.strictEqual(shown.text, text.replace(/</g, "&lt;"));
    assert.strictEqual(shown.source, source.replace(/</g, "&lt;"));
  });
});

// ---------------------------------------------------------------------------
// Requirement 4: store entries through the record mode
// ---------------------------------------------------------------------------

describe("Requirement 4: record mode", () => {
  test("[spec-run-context R4 | FR-417 | FR-419] the first record creates the store, gives C1, and reports input=none", () => {
    const root = project();
    const res = record(root, entry());
    assertStatus(res, "ok", 0);
    assert.strictEqual(res.status, "run-context/1 status=ok id=C1 input=none");
    assert.deepStrictEqual(storeEntries(root), [stored("C1")]);
  });

  test("[spec-run-context R4 | FR-417] boundary: a new id is one above the highest id, gaps included", () => {
    const root = project();
    plantStore(root, [stored("C7"), stored("C2")]);
    const res = record(root, entry());
    assertStatus(res, "ok", 0);
    assert.strictEqual(field(res, "id"), "C8");
  });

  test("[spec-run-context R4 | FR-417] the input file is removed after a stored entry", () => {
    const root = project();
    const res = recordFile(root, entry());
    assertStatus(res, "ok", 0);
    assert.strictEqual(field(res, "input"), "removed");
    assert.ok(!fs.existsSync(inputFile(root)));
  });

  test("[spec-run-context Shared contract | FR-428] --input reads the run folder's file, not one in the working directory", () => {
    const root = project();
    makeRunFolder(root);
    fs.writeFileSync(inputFile(root), JSON.stringify(entry({ text: "from the run folder" })));
    const elsewhere = tempDir("runctx-elsewhere-");
    const decoy = JSON.stringify(entry({ text: "from the working directory" }));
    fs.writeFileSync(path.join(elsewhere, "input.json"), decoy);
    const res = call(["record", "--root", root, "--run", RUN, "--input", "input.json"], { cwd: elsewhere });
    assertStatus(res, "ok", 0);
    assert.strictEqual(storeEntries(root)[0].text, "from the run folder");
    assert.strictEqual(fs.readFileSync(path.join(elsewhere, "input.json"), "utf8"), decoy);
    assert.ok(!fs.existsSync(inputFile(root)));
  });

  [
    ["./input.json", () => "./input.json"],
    ["an absolute path", (root) => inputFile(root)],
    ["../x.json", () => "../x.json"],
    ["another file name", () => "other.json"],
  ].forEach((row) => {
    test("[spec-run-context Shared contract | FR-428] --input " + row[0] + " is refused and the file is kept", () => {
      const root = project();
      makeRunFolder(root);
      const value = row[1](root);
      const target = path.resolve(runFolder(root), value);
      fs.writeFileSync(target, JSON.stringify(entry()));
      const res = call(["record", "--root", root, "--run", RUN, "--input", value], { cwd: runFolder(root) });
      assertStatus(res, "refused", 2);
      assert.strictEqual(field(res, "input"), "kept", res.status);
      assert.ok(fs.existsSync(target));
      assert.strictEqual(storeText(root), null);
    });
  });

  ["requirement", "spec", "task", "decision", "result", "finding"].forEach((kind) => {
    test("[spec-run-context Entry | FR-417] the kind " + kind + " is stored", () => {
      const root = project();
      const extra = kind === "result" ? { kind: kind, status: "done" } : { kind: kind };
      assertStatus(record(root, entry(extra)), "ok", 0);
      assert.strictEqual(storeEntries(root)[0].kind, kind);
    });
  });

  test("[spec-run-context Entry | FR-417] empty steps and source none are stored", () => {
    const root = project();
    assertStatus(record(root, entry({ steps: [], source: "none" })), "ok", 0);
    assert.deepStrictEqual(storeEntries(root)[0].steps, []);
    assert.strictEqual(storeEntries(root)[0].source, "none");
  });

  test("[spec-run-context Entry | FR-417] a result with status needs-input is stored", () => {
    const root = project();
    assertStatus(record(root, entry({ kind: "result", status: "needs-input" })), "ok", 0);
    assert.strictEqual(storeEntries(root)[0].status, "needs-input");
  });

  [
    "missing-input",
    "precondition-failed",
    "policy-rejection",
    "budget-exhausted",
    "tool-missing",
    "tool-failed",
    "out-of-scope",
    "no-terminal-block",
  ].forEach((errorClass) => {
    test("[spec-run-context Entry | FR-417] a failed result keeps its status and the error_class " + errorClass, () => {
      const root = project();
      assertStatus(record(root, entry({ kind: "result", status: "failed", error_class: errorClass })), "ok", 0);
      assert.strictEqual(storeEntries(root)[0].status, "failed");
      assert.strictEqual(storeEntries(root)[0].error_class, errorClass);
    });
  });

  test("[AC-1 | spec-run-context R4 | FR-419] an added step joins the entry and no other entry changes", () => {
    const root = project();
    plantStore(root, [stored("C1"), stored("C2", { steps: ["1"] })]);
    assertStatus(record(root, { id: "C2", add_steps: ["3"] }), "ok", 0);
    assert.deepStrictEqual(storeEntries(root), [stored("C1"), stored("C2", { steps: ["1", "3"] })]);
  });

  test("[spec-run-context R4 | FR-419] a step already listed is not added twice", () => {
    const root = project();
    plantStore(root, [stored("C2", { steps: ["1"] })]);
    assertStatus(record(root, { id: "C2", add_steps: ["1", "3", "3"] }), "ok", 0);
    assert.deepStrictEqual(storeEntries(root)[0].steps, ["1", "3"]);
  });

  test("[spec-run-context R4 | FR-419] a step addition with no store is missing-store and creates none", () => {
    const root = project();
    const res = recordFile(root, { id: "C1", add_steps: ["3"] });
    assertStatus(res, "missing-store", 4);
    assert.strictEqual(storeText(root), null);
    assert.ok(!fs.existsSync(inputFile(root)));
  });

  test("[spec-run-context Status lines | FR-419] a step addition for an unknown id is missing-id", () => {
    const root = project();
    plantStore(root, [stored("C1")]);
    const before = storeText(root);
    assertStatus(record(root, { id: "C9", add_steps: ["3"] }), "missing-id", 5);
    assert.strictEqual(storeText(root), before);
  });

  [
    ["a line that is not JSON", [stored("C1"), "{broken"]],
    ["a line with an unknown field", [Object.assign(stored("C1"), { note: "x" })]],
    ["a line with an unknown kind", [stored("C1", { kind: "memo" })]],
    ["a repeated id", [stored("C1"), stored("C1")]],
    ["a line with no id", [entry()]],
    ["a line with a malformed id", [stored("X1")]],
  ].forEach((row) => {
    test("[spec-run-context R4 | FR-419] record on a store with " + row[0] + " is bad-store and leaves it", () => {
      const root = project();
      plantStore(root, row[1]);
      const before = storeText(root);
      const res = recordFile(root, entry());
      assertStatus(res, "bad-store", 6);
      assert.strictEqual(storeText(root), before);
      assert.ok(!fs.existsSync(inputFile(root)), "the input file is removed");
    });

    test("[spec-run-context Status lines | FR-420] pull on a store with " + row[0] + " is bad-store with no entry", () => {
      const root = project();
      plantStore(root, row[1]);
      const res = pull(root, "other", ["--step", "2"]);
      assertStatus(res, "bad-store", 6);
      assert.deepStrictEqual(res.rest, []);
    });
  });

  test("[spec-run-context Status lines | FR-419] a store that is a directory is bad-store for record and pull", () => {
    const root = project();
    fs.mkdirSync(storeFile(root), { recursive: true });
    assertStatus(recordFile(root, entry()), "bad-store", 6);
    const res = pull(root, "other", ["--step", "2"]);
    assertStatus(res, "bad-store", 6);
    assert.deepStrictEqual(res.rest, []);
  });

  // Fault injection. A full disk creates or truncates the target, writes part of the data, then fails, so a write in
  // place over the store would damage it. Standard output and error still work.
  function fullDiskPreload() {
    return preload("full-disk.js", [
      'const full = () => { const e = new Error("ENOSPC: no space left on device"); e.code = "ENOSPC"; return e; };',
      "const std = (target) => target === 1 || target === 2;",
      "const half = (data) => { const b = Buffer.from(data); return b.subarray(0, Math.floor(b.length / 2)); };",
      '["writeFileSync", "appendFileSync"].forEach((name) => {',
      "  const real = fs[name];",
      "  fs[name] = function (target, data, options) {",
      "    if (std(target)) return real.apply(fs, arguments);",
      "    real.call(fs, target, half(data), options);",
      "    throw full();",
      "  };",
      "});",
      "const realWrite = fs.writeSync;",
      "fs.writeSync = function (fd, data) {",
      "  if (std(fd)) return realWrite.apply(fs, arguments);",
      "  const part = half(data);",
      "  realWrite.call(fs, fd, part, 0, part.length);",
      "  throw full();",
      "};",
      '["writevSync", "renameSync", "copyFileSync", "writeFile", "appendFile", "write", "rename", "createWriteStream"].forEach((name) => {',
      "  const real = fs[name];",
      "  fs[name] = function (first) { if (std(first)) return real.apply(fs, arguments); throw full(); };",
      "});",
      '["writeFile", "appendFile", "rename", "copyFile"].forEach((name) => { fs.promises[name] = () => Promise.reject(full()); });',
    ]);
  }

  // Writes succeed and only the rename fails.
  function renameFailPreload() {
    return preload("rename-fail.js", [
      'const fail = () => { const e = new Error("EIO: rename failed"); e.code = "EIO"; return e; };',
      "fs.renameSync = () => { throw fail(); };",
      "fs.rename = () => { throw fail(); };",
      "fs.promises.rename = () => Promise.reject(fail());",
    ]);
  }

  [
    ["on a full disk", fullDiskPreload],
    ["when only the rename fails", renameFailPreload],
  ].forEach((row) => {
    test("[AC-2 | spec-run-context R4 | FR-419] " + row[0] + " a third entry is write-error, the store keeps two, and no temporary file stays", () => {
      const root = project();
      plantStore(root, [stored("C1"), stored("C2")]);
      fs.writeFileSync(path.join(runFolder(root), ".gitignore"), "*\n");
      const before = storeText(root);
      const res = recordFile(root, entry(), { preload: row[1]() });
      assertStatus(res, "write-error", 7);
      assert.strictEqual(storeText(root), before);
      assert.ok(!fs.existsSync(inputFile(root)), "the input file is removed");
      assert.deepStrictEqual(fs.readdirSync(runFolder(root)).sort(), [".gitignore", "entries.jsonl"]);
    });
  });

  test("[AC-2 | spec-run-context R4 | FR-419] on a full disk no partial ignore file stays", () => {
    const root = project();
    plantStore(root, [stored("C1")]);
    const before = storeText(root);
    const res = recordFile(root, entry(), { preload: fullDiskPreload() });
    assertStatus(res, "write-error", 7);
    assert.strictEqual(storeText(root), before);
    const ignore = path.join(runFolder(root), ".gitignore");
    if (fs.existsSync(ignore)) assert.strictEqual(fs.readFileSync(ignore, "utf8"), "*\n");
  });

  test("[AC-3 | spec-run-context R4 | FR-419] a text of 8,001 characters is refused, the input removed, the store unchanged", () => {
    const root = project();
    plantStore(root, [stored("C1")]);
    const before = storeText(root);
    const res = recordFile(root, entry({ text: "a".repeat(8001) }));
    assertStatus(res, "refused", 2);
    assert.strictEqual(field(res, "input"), "removed");
    assert.ok(!fs.existsSync(inputFile(root)));
    assert.strictEqual(storeText(root), before);
  });

  [1, 8000].forEach((length) => {
    test("[spec-run-context R4 | FR-417] boundary: a text of " + length + " characters is stored", () => {
      const root = project();
      assertStatus(record(root, entry({ text: "a".repeat(length) })), "ok", 0);
      assert.strictEqual(storeEntries(root)[0].text.length, length);
    });
  });

  test("[spec-run-context Entry | FR-417] boundary: 8,000 characters outside the basic plane are stored", () => {
    const root = project();
    const text = "\u{1F600}".repeat(8000);
    assertStatus(record(root, entry({ text: text })), "ok", 0);
    assert.strictEqual(storeEntries(root)[0].text, text);
  });

  test("[spec-run-context Entry | FR-417] the text limit counts the input before masking", () => {
    const root = project();
    const line = 'password = "' + PASSWORD + '"';
    const res = record(root, entry({ text: line + "\n" + "a".repeat(8000 - line.length - 1) }));
    assertStatus(res, "ok", 0);
    assert.ok(storeText(root).indexOf(PASSWORD) === -1);
  });

  test("[spec-run-context Entry | FR-417] a stored text may grow past 8,000 characters by masking and is still pulled", () => {
    const root = project();
    const text = AWS_KEY + " " + "a".repeat(8000 - AWS_KEY.length - 1);
    assertStatus(record(root, entry({ text: text })), "ok", 0);
    assert.ok(storeEntries(root)[0].text.length > 8000, "the mask is longer than the key");
    const res = pull(root, "other", ["--step", "2"]);
    assertStatus(res, "ok", 0);
    assert.strictEqual(field(res, "returned"), "1");
  });

  test("[spec-run-context Entry | FR-417] an input of 8,001 characters is refused although masking would shorten it", () => {
    const root = project();
    const line = 'password = "' + PASSWORD + '"';
    const res = record(root, entry({ text: line + "\n" + "a".repeat(8001 - line.length - 1) }));
    assertStatus(res, "refused", 2);
    assert.strictEqual(storeText(root), null);
  });

  // The input limit is 65,536 bytes; JSON allows trailing spaces, so padding changes only the size.
  function padded(bytes) {
    const json = JSON.stringify(entry());
    return json + " ".repeat(bytes - Buffer.byteLength(json));
  }

  test("[spec-run-context R4 | FR-419] boundary: an input of 65,536 bytes is stored", () => {
    const root = project();
    assertStatus(recordFile(root, padded(65536)), "ok", 0);
  });

  test("[spec-run-context R4 | FR-419] boundary: an input of 65,537 bytes is refused and removed", () => {
    const root = project();
    const res = recordFile(root, padded(65537));
    assertStatus(res, "refused", 2);
    assert.strictEqual(storeText(root), null);
    assert.ok(!fs.existsSync(inputFile(root)));
  });

  test("[spec-run-context R4 | FR-417] an input that is not valid UTF-8 is refused and removed", () => {
    const root = project();
    const bytes = Buffer.concat([
      Buffer.from('{"kind":"spec","steps":[],"source":"none","text":"a'),
      Buffer.from([0xff, 0xfe]),
      Buffer.from('"}'),
    ]);
    const res = recordFile(root, bytes);
    assertStatus(res, "refused", 2);
    assert.strictEqual(storeText(root), null);
    assert.ok(!fs.existsSync(inputFile(root)));
  });

  [
    ["an unknown field", Object.assign(entry(), { note: "x" })],
    ["a caller-set id on a new entry", Object.assign(entry(), { id: "C5" })],
    ["an unknown kind", entry({ kind: "memo" })],
    ["an empty text", entry({ text: "" })],
    ["a numeric text", entry({ text: 12 })],
    ["a null text", entry({ text: null })],
    ["steps that are a string", entry({ steps: "2" })],
    ["a status on a non-result", entry({ status: "done" })],
    ["an unknown status", entry({ kind: "result", status: "ok" })],
    ["an error_class with status done", entry({ kind: "result", status: "done", error_class: "tool-failed" })],
    ["error_class none with status failed", entry({ kind: "result", status: "failed", error_class: "none" })],
    ["an unknown error_class", entry({ kind: "result", status: "failed", error_class: "oops" })],
    ["an array", [entry()]],
    ["null", "null"],
    ["empty input", ""],
  ].forEach((row) => {
    test("[spec-run-context R4 | FR-417 | FR-419] " + row[0] + " is refused and nothing is stored", () => {
      const root = project();
      plantStore(root, [stored("C1")]);
      const before = storeText(root);
      const res = recordFile(root, row[1]);
      assertStatus(res, "refused", 2);
      assert.strictEqual(storeText(root), before);
      assert.ok(!fs.existsSync(inputFile(root)), "the input file is removed");
    });
  });
});

// ---------------------------------------------------------------------------
// Requirement 4: the store size cap
// ---------------------------------------------------------------------------

describe("Requirement 4: the store holds at most 5,242,880 bytes", () => {
  // A valid store of exactly `bytes` bytes. Its entries belong to step 9; the last one takes up the remainder.
  function storeOfSize(bytes) {
    const root = project();
    const line = (n, text) => JSON.stringify(stored("C" + n, { steps: ["9"], text: text })) + "\n";
    const filler = "word ".repeat(1600);
    const lines = [];
    let size = 0;
    let n = 1;
    while (bytes - size > 2 * line(n, filler).length) {
      lines.push(line(n, filler));
      size += lines[lines.length - 1].length;
      n += 1;
    }
    lines.push(line(n, "a".repeat(bytes - size - line(n, "").length)));
    makeRunFolder(root);
    fs.writeFileSync(storeFile(root), lines.join(""), { mode: 0o600 });
    assert.strictEqual(fs.statSync(storeFile(root)).size, bytes);
    return root;
  }

  // Compared as a boolean, so a failure does not print 5 MB.
  function assertRefusedUnchanged(root, input) {
    const before = fs.readFileSync(storeFile(root));
    const beforeStat = fs.statSync(storeFile(root));
    const res = recordFile(root, input);
    assertStatus(res, "refused", 2);
    assert.strictEqual(field(res, "input"), "removed", res.status);
    assert.ok(fs.readFileSync(storeFile(root)).equals(before), "the store changed");
    assert.strictEqual(fs.statSync(storeFile(root)).ino, beforeStat.ino, "the store was replaced");
    assert.strictEqual(fs.statSync(storeFile(root)).mtimeMs, beforeStat.mtimeMs, "the store was rewritten");
    assert.ok(!fs.existsSync(inputFile(root)));
  }

  test("[spec-run-context R4 | FR-419] boundary: a record that stays under the cap is stored", () => {
    const root = storeOfSize(STORE_CAP - 20000);
    assertStatus(record(root, entry()), "ok", 0);
    assert.ok(fs.statSync(storeFile(root)).size <= STORE_CAP);
  });

  test("[spec-run-context R4 | FR-419] boundary: a new entry that would pass the cap is refused", () => {
    assertRefusedUnchanged(storeOfSize(STORE_CAP - 50), entry());
  });

  test("[spec-run-context R4 | FR-419] a step addition that would pass the cap is refused", () => {
    assertRefusedUnchanged(storeOfSize(STORE_CAP - 2), { id: "C1", add_steps: ["123456789"] });
  });

  test("[spec-run-context R4 | FR-419] a new entry on a store over the cap is refused without a rewrite", () => {
    assertRefusedUnchanged(storeOfSize(STORE_CAP + 1), entry());
  });

  test("[spec-run-context R4 | FR-419] a step already listed on a store over the cap is refused without a rewrite", () => {
    assertRefusedUnchanged(storeOfSize(STORE_CAP + 1), { id: "C1", add_steps: ["9"] });
  });
});

// ---------------------------------------------------------------------------
// Requirement 5: the script side of recording a result
// ---------------------------------------------------------------------------

describe("Requirement 5: a recorded result", () => {
  const TEXT = [
    "Summary: Step 1: wrote the parser.",
    "Skipped: none",
    "Changed: src/parser.js:1-40",
    "Paths: .agent/context/plan-x/test-report.md",
  ].join("\n");

  test("[AC-1 | spec-run-context R5 | FR-417] a pull for the dependent step as other returns the result with status, summary, and paths", () => {
    const root = project();
    assertStatus(recordFile(root, { kind: "result", steps: ["2"], source: "none", text: TEXT, status: "done" }), "ok", 0);
    const res = pull(root, "other", ["--step", "2"]);
    assertStatus(res, "ok", 0);
    assert.strictEqual(pulled(res)[0].status, "done");
    assert.strictEqual(pulled(res)[0].text, TEXT);
  });

  test("[AC-2 | spec-run-context R5 | FR-417] injection: quotes and $(...) are stored as text and the input file is gone", () => {
    const root = project();
    const text = "Summary: Step 1: \"quoted\" 'single' $(touch pwned) `id`";
    assertStatus(recordFile(root, { kind: "result", steps: ["2"], source: "none", text: text, status: "done" }), "ok", 0);
    assert.strictEqual(storeEntries(root)[0].text, text);
    assert.ok(!fs.existsSync(inputFile(root)));
    assert.ok(!fs.existsSync(path.join(runFolder(root), "pwned")));
  });
});

// ---------------------------------------------------------------------------
// Requirement 7: pull only what the recipient may get
// ---------------------------------------------------------------------------

describe("Requirement 7: pull by recipient", () => {
  // Step 2 holds one entry of each kind; C7 belongs to another step.
  function mixed() {
    const root = project();
    plantStore(root, [
      stored("C1", { kind: "requirement" }),
      stored("C2", { kind: "spec" }),
      stored("C3", { kind: "task" }),
      stored("C4", { kind: "decision" }),
      stored("C5", { kind: "result", status: "done" }),
      stored("C6", { kind: "finding" }),
      stored("C7", { kind: "spec", steps: ["9"] }),
    ]);
    return root;
  }

  [
    ["fresh-reviewer", ["C1", "C2", "C3", "C4"], "C5,C6"],
    ["developer-tester", ["C1", "C2"], "C3,C4,C5,C6"],
    ["other", ["C1", "C2", "C3", "C4", "C5", "C6"], "none"],
  ].forEach((row) => {
    test("[spec-run-context R7 | FR-420 | FR-421] " + row[0] + " pulling by step gets only its kinds", () => {
      const res = pull(mixed(), row[0], ["--step", "2"]);
      assertStatus(res, "ok", 0);
      assert.deepStrictEqual(ids(res), row[1]);
      assert.strictEqual(field(res, "returned"), String(row[1].length));
      assert.strictEqual(field(res, "withheld"), row[2]);
      assert.strictEqual(field(res, "missing"), "none");
    });
  });

  test("[AC-1 | spec-run-context R7 | FR-421] a fresh reviewer gets the spec only, with the result and finding withheld", () => {
    const root = project();
    plantStore(root, [stored("C2"), stored("C5", { kind: "result", status: "done" }), stored("C6", { kind: "finding" })]);
    const res = pull(root, "fresh-reviewer", ["--step", "2"]);
    assertStatus(res, "ok", 0);
    assert.deepStrictEqual(ids(res), ["C2"]);
    assert.strictEqual(field(res, "withheld"), "C5,C6");
  });

  test("[spec-run-context R7 | FR-421] asking by id does not get developer-tester a result or a finding", () => {
    const res = pull(mixed(), "developer-tester", ["--ids", "C5,C6"]);
    assertStatus(res, "ok", 0);
    assert.deepStrictEqual(res.rest, []);
    assert.strictEqual(field(res, "returned"), "0");
    assert.strictEqual(field(res, "withheld"), "C5,C6");
  });

  test("[spec-run-context R7 | FR-420] a pull by ids returns those entries and no other", () => {
    const res = pull(mixed(), "other", ["--ids", "C2,C7"]);
    assertStatus(res, "ok", 0);
    assert.deepStrictEqual(ids(res), ["C2", "C7"]);
  });

  ["C0", "C1,,C2", "C1,", "", "c1", "1"].forEach((value) => {
    test("[spec-run-context Status lines | FR-420] --ids " + JSON.stringify(value) + " is refused with no entry", () => {
      const res = pull(mixed(), "other", ["--ids", value]);
      assertStatus(res, "refused", 2);
      assert.deepStrictEqual(res.rest, []);
    });
  });

  // The spec does not say whether a repeated id is refused or merged. Either way no entry is printed twice.
  test("[spec-run-context R7 | FR-420] a repeated id in --ids never prints an entry twice", () => {
    const res = pull(mixed(), "other", ["--ids", "C1,C1"]);
    assert.ok(res.code === 0 || res.code === 2, res.out);
    assert.strictEqual(new Set(ids(res)).size, res.rest.length, res.out);
  });

  test("[spec-run-context R7 | FR-420] boundary: a step with no entry gives an empty ok result", () => {
    const res = pull(mixed(), "other", ["--step", "77"]);
    assertStatus(res, "ok", 0);
    assert.strictEqual(field(res, "returned"), "0");
    assert.deepStrictEqual(res.rest, []);
  });

  test("[AC-2 | spec-run-context R7 | FR-420] an unknown id is missing-id with exit 5", () => {
    const res = pull(mixed(), "other", ["--ids", "C9"]);
    assertStatus(res, "missing-id", 5);
    assert.strictEqual(field(res, "missing"), "C9");
    assert.deepStrictEqual(res.rest, []);
  });

  test("[spec-run-context R7 | FR-420] one unknown id among known ids returns no entry", () => {
    const res = pull(mixed(), "other", ["--ids", "C1,C9"]);
    assertStatus(res, "missing-id", 5);
    assert.strictEqual(field(res, "missing"), "C9");
    assert.deepStrictEqual(res.rest, []);
  });

  ["reviewer", "Other", "", "other;fresh-reviewer"].forEach((recipient) => {
    test("[spec-run-context R7 | FR-421] the recipient " + JSON.stringify(recipient) + " is refused with no entry", () => {
      const res = pull(mixed(), recipient, ["--step", "2"]);
      assertStatus(res, "refused", 2);
      assert.deepStrictEqual(res.rest, []);
    });
  });

  test("[spec-run-context R7 | FR-421] a pull with no --recipient is refused with no entry", () => {
    const root = mixed();
    const res = call(["pull", "--root", root, "--run", RUN, "--step", "2"]);
    assertStatus(res, "refused", 2);
    assert.deepStrictEqual(res.rest, []);
  });

  test("[spec-run-context Status lines | FR-420] a pull with no store is missing-store with exit 4", () => {
    const res = pull(project(), "other", ["--step", "2"]);
    assertStatus(res, "missing-store", 4);
    assert.deepStrictEqual(res.rest, []);
  });
});
