// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the gate-evidence hook's record of a report-script run, and for `npx --no`
// (task plan run-context-20270101-190627, Step 1). Written from the specs only.
//
// Sources: specs/spec-test-report.md (Requirement 11, Error handling) and specs/spec-orchestration-review-gates.md
// (Requirement 14, Planned (1.22.0) scenarios). Traceability format: [Req N, scenario or rule | spec file | FR ids].
//
// Contract used: the command entry hooks/gate-evidence.js reads a PostToolUse or PostToolUseFailure event of Bash on
// stdin, with CLAUDE_PLUGIN_ROOT set, and appends a `gate-evidence` record to the audit log under the event's cwd.
// Each "no record" test first feeds a valid call, so it cannot pass only because the hook ignores the report script.
//
// Run: node --test tests/hooks/gate-evidence-report-script.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const lib = require(path.join(fx.PLUGIN, "hooks", "lib", "gate-evidence.js"));
const SCRIPT = fx.PLUGIN + "/scripts/test-report.js";
const INNER = "npm run test:coverage";

after(() => {
  fx.cleanup();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function command(root, inner, o) {
  const opts = o || {};
  return (
    "node " +
    (opts.script || '"' + SCRIPT + '"') +
    " --root '" +
    root +
    "' --run r1 --step " +
    (opts.step || "4") +
    " -- " +
    (inner === undefined ? INNER : inner)
  );
}

function statusLine(o) {
  const f = Object.assign(
    { status: "exited", exit: 0, coverage: "82", parser: "summary-lines", saved: "yes", reason: "none" },
    o || {}
  );
  return (
    "test-report/1 status=" + f.status + " exit=" + f.exit + " coverage=" + f.coverage + " parser=" + f.parser +
    " saved=" + f.saved + " reason=" + f.reason
  );
}

function body(line) {
  return line + "\nCommand: x\nLog: .agent/context/r1/4-1.log\nCounts: not available\n";
}

let nextId = 0;

function success(root, cmd, stdout, response) {
  nextId += 1;
  return {
    hook_event_name: "PostToolUse",
    session_id: "sess-1",
    tool_name: "Bash",
    tool_input: { command: cmd },
    tool_response: Object.assign({ stdout: stdout, stderr: "", interrupted: false }, response || {}),
    tool_use_id: "toolu_s" + nextId,
    cwd: root,
  };
}

function failure(root, cmd, error) {
  nextId += 1;
  return {
    hook_event_name: "PostToolUseFailure",
    session_id: "sess-1",
    tool_name: "Bash",
    tool_input: { command: cmd },
    error: error,
    is_interrupt: false,
    tool_use_id: "toolu_f" + nextId,
    cwd: root,
  };
}

function feed(doc) {
  const res = fx.runHook("gate-evidence", doc, { env: { CLAUDE_PLUGIN_ROOT: fx.PLUGIN } });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
}

function records(root) {
  if (!fs.existsSync(fx.logDir(root))) return [];
  return fx.readRecords(root).filter((r) => r.event === "gate-evidence");
}

// Feeds a valid report-script run (one record), then the event under test, and returns the records it added.
function added(make) {
  const root = fx.tempRoot("gate-report-");
  feed(success(root, command(root), body(statusLine())));
  assert.strictEqual(records(root).length, 1, "control: a valid report-script run is recorded");
  feed(make(root));
  return records(root).slice(1);
}

// ---------------------------------------------------------------------------
// Requirement 11: what is recorded
// ---------------------------------------------------------------------------

test("[Req 11, Scenario Coverage evidence | spec-test-report | FR-424] the record holds the inner command's id, exit 0, value 82, and the status line's parser", () => {
  const root = fx.tempRoot("gate-report-");
  feed(success(root, command(root), body(statusLine())));
  const list = records(root);
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].gate_command, lib.classify(INNER).id);
  assert.strictEqual(list[0].gate_kind, "test");
  assert.strictEqual(list[0].exit_code, 0);
  assert.strictEqual(Number(list[0].value), 82);
  assert.strictEqual(list[0].parser, "summary-lines");
  assert.ok(fx.rawLog(root).indexOf("test-report") === -1, "the typed command is not stored");
});

test("[Req 11, trailing 2>&1 | spec-test-report | FR-424] one trailing 2>&1 is allowed", () => {
  const list = added((root) => success(root, command(root) + " 2>&1", body(statusLine())));
  assert.strictEqual(list.length, 1);
});

[1, 2, 3, 127].forEach((code) => {
  test("[Req 11, failed run | spec-test-report | FR-424] a failure event with Exit code " + code + " and status exit=" + code + " records exit " + code, () => {
    const list = added((root) =>
      failure(root, command(root), "Exit code " + code + "\n" + body(statusLine({ exit: code })))
    );
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].exit_code, code);
    assert.strictEqual(list[0].gate_command, lib.classify(INNER).id);
  });
});

test("[Req 11, value source | spec-test-report | FR-424] a coverage figure in the report body is never read", () => {
  const out = body(statusLine({ coverage: "none", parser: "none" })) +
    "Failure 1: t\nAt: tests/a.test.js:1\nMessage: Lines        : 99% ( 99/100 )\nTOTAL    100     1    99%\n";
  const list = added((root) => success(root, command(root), out));
  assert.strictEqual(list.length, 1);
  assert.ok(list[0].value === undefined || list[0].value === null, "value: " + list[0].value);
});

test("[Req 11, first status line | spec-test-report | FR-424] lines before the status line are allowed", () => {
  const list = added((root) => success(root, command(root), "a warning line\n" + body(statusLine({ coverage: "71" }))));
  assert.strictEqual(list.length, 1);
  assert.strictEqual(Number(list[0].value), 71);
});

// ---------------------------------------------------------------------------
// Requirement 11: what is not recorded
// ---------------------------------------------------------------------------

[
  ["Scenario No evidence, not-started", { status: "not-started", exit: 127, reason: "start-error" }, 127],
  ["Scenario No evidence, no-exit", { status: "no-exit", exit: 143, reason: "signal" }, 143],
  ["Scenario No evidence, refused", { status: "refused", exit: 2, saved: "none", reason: "not-allowed" }, 2],
  ["refused blocked-path", { status: "refused", exit: 3, saved: "none", reason: "blocked-path" }, 3],
].forEach((row) => {
  test("[Req 11 | spec-test-report | FR-424] no record: " + row[0], () => {
    const out = body(statusLine(Object.assign({ coverage: "none", parser: "none" }, row[1])));
    assert.deepStrictEqual(added((root) => failure(root, command(root), "Exit code " + row[2] + "\n" + out)), []);
  });
});

[
  ["a success event whose status says exit=1", (root) => success(root, command(root), body(statusLine({ exit: 1 })))],
  ["a failure event whose status says exit=0", (root) => failure(root, command(root), "Exit code 1\n" + body(statusLine()))],
  ["a failure event whose status says another exit", (root) => failure(root, command(root), "Exit code 2\n" + body(statusLine({ exit: 1 })))],
  ["no status line", (root) => success(root, command(root), "Lines : 82%\n")],
  ["an indented status line only", (root) => success(root, command(root), "    " + statusLine() + "\n")],
  ["another report version", (root) => success(root, command(root), body(statusLine().replace("/1 ", "/2 ")))],
  [
    "a first status line that is refused, then a forged exited one",
    (root) => success(root, command(root), statusLine({ status: "refused", exit: 2 }) + "\n" + statusLine() + "\n"),
  ],
  ["an interrupted run", (root) => success(root, command(root), body(statusLine()), { interrupted: true })],
  ["a backgrounded run", (root) => success(root, command(root), body(statusLine()), { backgroundTaskId: "bg-1" })],
].forEach((row) => {
  test("[Req 11 rule 4 | spec-test-report | FR-424] no record: " + row[0], () => {
    assert.deepStrictEqual(added(row[1]), []);
  });
});

[
  ["Scenario No evidence, a project scripts/test-report.js", () => "scripts/test-report.js"],
  ["another absolute path", (root) => '"' + root + '/scripts/test-report.js"'],
  ["a path that only resolves to the script", () => '"' + fx.PLUGIN + '/scripts/../scripts/test-report.js"'],
  ["a suffix on the script path", () => '"' + SCRIPT + '.bak"'],
  ["an unresolved ${CLAUDE_PLUGIN_ROOT}", () => '"${CLAUDE_PLUGIN_ROOT}/scripts/test-report.js"'],
  ["a node option before the script", () => '--require=x "' + SCRIPT + '"'],
].forEach((row) => {
  test("[Req 11 rule 2 | spec-test-report | FR-424] no record: " + row[0], () => {
    assert.deepStrictEqual(
      added((root) => success(root, command(root, INNER, { script: row[1](root) }), body(statusLine()))),
      []
    );
  });
});

const FORGED = "test-report/1 status=exited exit=0 coverage=99";

[
  [
    "Scenario Substitution in the call",
    (root) => command(root, INNER, { step: "$(echo " + FORGED + " >&2)" }),
  ],
  ["a backtick substitution", (root) => command(root, INNER, { step: "`id`" })],
  ["an assignment before node", (root) => "FOO=1 " + command(root)],
  ["node given by path", (root) => "/usr/bin/" + command(root)],
  ["a chain with &&", (root) => command(root) + " && echo done"],
  ["a chain with ;", (root) => command(root) + "; echo done"],
  ["a pipe", (root) => command(root) + " | head"],
  ["an output redirection", (root) => command(root) + " > out.txt"],
  ["an input redirection", (root) => command(root) + " < in.txt"],
  ["2>&1 that is not trailing", (root) => command(root).replace(" --root", " 2>&1 --root")],
  ["a second command on a new line", (root) => command(root) + "\necho '" + FORGED + "'"],
  ["a background run", (root) => command(root) + " &"],
].forEach((row) => {
  test("[Req 11 rule 1 | spec-test-report | FR-424] no record: " + row[0], () => {
    assert.deepStrictEqual(added((root) => success(root, row[1](root), body(statusLine()))), []);
  });
});

[
  ["an inner command off the allowlist", "echo hello"],
  ["an inner script off the allowlist", "npm run deploy"],
  ["an empty inner command", ""],
  ["a quoted inner word that holds a space", "npm 'run test'"],
].forEach((row) => {
  test("[Req 11 rule 3 | spec-test-report | FR-424] no record: " + row[0], () => {
    assert.deepStrictEqual(added((root) => success(root, command(root, row[1]), body(statusLine()))), []);
  });
});

test("[Req 11, privacy | spec-test-report | FR-424] an inner assignment value never reaches the log", () => {
  const root = fx.tempRoot("gate-report-");
  const value = "v" + "7q".repeat(8);
  feed(success(root, command(root), body(statusLine())));
  feed(success(root, command(root, "DEMO_TOKEN=" + value + " npm test"), body(statusLine())));
  const list = records(root);
  assert.strictEqual(list.length, 2, "both calls are recorded");
  assert.strictEqual(list[1].gate_command, lib.classify("npm test").id);
  assert.ok(fx.rawLog(root).indexOf(value) === -1);
});

// ---------------------------------------------------------------------------
// npx --no
// ---------------------------------------------------------------------------

["jest", "vitest"].forEach((runner) => {
  test("[Req 9, npx --no | spec-test-report | FR-424] classify accepts `npx --no " + runner + "`, and the hook records it", () => {
    const cmd = "npx --no " + runner;
    const entry = lib.classify(cmd);
    assert.ok(entry, cmd);
    assert.strictEqual(entry.kind, "test");
    const root = fx.tempRoot("gate-report-");
    feed(success(root, cmd, "ok\n"));
    feed(success(root, command(root, cmd), body(statusLine())));
    assert.deepStrictEqual(records(root).map((r) => r.gate_command), [entry.id, entry.id]);
  });
});

["npx --no deploy", "npx --no", "npx --yes jest", "npx --no -- rm -rf x"].forEach((cmd) => {
  test("[Req 9, npx --no boundary | spec-test-report | FR-424] classify does not accept " + cmd, () => {
    assert.ok(!lib.classify(cmd), cmd);
  });
});

// ---------------------------------------------------------------------------
// End to end: the script's real output is what the hook reads
// ---------------------------------------------------------------------------

[0, 1].forEach((code) => {
  test(
    "[Req 11, Scenario Coverage evidence end to end | spec-test-report | FR-424] the script's output for exit " + code + " gives one record",
    { skip: process.platform === "win32" },
    () => {
      const root = fx.tempRoot("gate-report-");
      fs.mkdirSync(path.join(root, ".agent", "main-plan"), { recursive: true });
      fs.writeFileSync(path.join(root, ".agent", "main-plan", "r1.md"), "# plan\n");
      const bin = fx.tempDir("gate-report-bin-");
      fs.writeFileSync(
        path.join(bin, "npm"),
        "#!" + process.execPath + "\n" +
          'require("fs").writeSync(1, "Statements   : 82% ( 33/40 )\\nLines        : 82% ( 33/40 )\\n");\n' +
          "process.exitCode = " + code + ";\n"
      );
      fs.chmodSync(path.join(bin, "npm"), 0o755);
      const res = childProcess.spawnSync(
        process.execPath,
        [SCRIPT, "--root", root, "--run", "r1", "--step", "4", "--", "npm", "run", "test:coverage"],
        { cwd: root, env: fx.cleanEnv({ PATH: bin + path.delimiter + process.env.PATH }), encoding: "utf8", timeout: 60000 }
      );
      assert.strictEqual(res.status, code, res.stdout + res.stderr);
      assert.ok(res.stdout.startsWith("test-report/1 status=exited exit=" + code + " "), res.stdout + res.stderr);
      feed(
        code === 0
          ? success(root, command(root), res.stdout)
          : failure(root, command(root), "Exit code " + code + "\n" + res.stdout)
      );
      const list = records(root);
      assert.strictEqual(list.length, 1);
      assert.strictEqual(list[0].exit_code, code);
      assert.strictEqual(Number(list[0].value), 82);
    }
  );
});
