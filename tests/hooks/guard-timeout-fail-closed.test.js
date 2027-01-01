// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests: a fail-closed check that does not return in time denies (NFR-028), and every other call
// is unchanged. The hook implementations are not read. All data is synthetic.
//
// Every child is killed after KILL_MS. For a fail-closed call the kill is a test failure. For an endless loop outside
// the class (or while advisory) the kill is the expected result: it shows the loop was reached and no limit applied,
// together with empty stdout and no timeout record.
//
// Sources: docs/task-plans/task-plan-guard-timeout-and-eval-20270101.md (Acceptance Criteria rows 3-5, Step 2, Step 4);
// decisions/20270101-07; specs/spec-hooks-platform.md, "Requirement: Failure path" and "Requirement: Watchdog";
// specs/spec-hooks-bash-guards.md (NFR-052); plugins/assist-plugin/rules/assist-plugin-rule.md, "Hook Fail-Open Rule",
// "Outbound data guards", "Shell Write Path"; the documented signatures of guard() and transform() in hooks/lib/health.js.
//
// Run: node --test tests/hooks/guard-timeout-fail-closed.test.js

"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");
const HEALTH_LIB = path.join(fx.PLUGIN, "hooks", "lib", "health.js");
const codeRules = require(path.join(fx.PLUGIN, "hooks", "lib", "code-rules.js"));
const store = require(path.join(fx.PLUGIN, "hooks", "lib", "confirmation-store.js"));

const KILL_MS = 8000;
const MIN_LIMIT_MS = 2900;
const LIMIT_MS = 5000;
// Delay before stdin is sent in the late-input cases: the 3000 ms budget is nearly spent when the input arrives.
const LATE_MS = 2900;
const GUARDED = "gh pr review 1 --approve";

// STUB_RUNNER: guard | transform. STUB_MODE: loop | swallow | regex | busy:<ms> | busydeny:<ms>.
// STUB_CLOCK_SHIFT: ms. The classifier moves Date.now by this much from the real time.
const STUB_SOURCE = [
  '"use strict";',
  "const health = require(process.env.HEALTH_PATH);",
  "const mode = process.env.STUB_MODE;",
  "const realNow = Date.now;",
  "function busy(ms) { const end = Date.now() + ms; while (Date.now() < end) {} }",
  "function evaluate() {",
  '  if (mode === "loop") { for (;;) {} }',
  '  if (mode === "swallow") { try { for (;;) {} } catch (err) {} return { deny: false }; }',
  '  if (mode === "regex") { /(a+)+$/.test("a".repeat(40) + "!"); return { deny: false }; }',
  '  const parts = mode.split(":");',
  "  busy(Number(parts[1]));",
  '  return parts[0] === "busydeny" ? { deny: true, reason: "stub denial" } : { deny: false };',
  "}",
  "function classifier(input) {",
  "  const shift = Number(process.env.STUB_CLOCK_SHIFT || 0);",
  "  if (shift) { Date.now = function () { return realNow() + shift; }; }",
  '  if (process.env.STUB_CLASSIFIER === "throw") { throw new Error("classifier fault"); }',
  "  const c = input && input.tool_input && input.tool_input.command;",
  '  return typeof c === "string" && /\\bgh pr review\\b/.test(c);',
  "}",
  'const options = process.env.STUB_CLASSIFIER === "none" ? {} : { failClosedFor: classifier };',
  'if (process.env.STUB_RUNNER === "transform") {',
  "  if (options.failClosedFor) {",
  "    options.closedOutput = function (hook, kind) { return { stubClosed: { hook: hook, kind: kind } }; };",
  "  }",
  '  health.transform("stub-filter", function () { evaluate(); return null; }, options);',
  "} else {",
  '  health.guard("stub-critical", evaluate, options);',
  "}",
  "",
].join("\n");

// Preload (node --require): replaces the named exports of one hook library with endless loops.
const HANG_PRELOAD = [
  '"use strict";',
  'const Module = require("module");',
  'const path = require("path");',
  "const originalLoad = Module._load;",
  "Module._load = function (request) {",
  "  const loaded = originalLoad.apply(this, arguments);",
  '  if (path.basename(String(request), ".js") === process.env.HANG_MODULE && loaded && !loaded.__hung) {',
  '    process.env.HANG_NAMES.split(",").forEach(function (name) {',
  '      if (typeof loaded[name] === "function") { loaded[name] = function () { for (;;) {} }; }',
  "    });",
  "    loaded.__hung = true;",
  "  }",
  "  return loaded;",
  "};",
  "",
].join("\n");

let stubFile = null;
let preloadFile = null;

before(() => {
  const dir = fx.tempDir("guard-timeout-stub-");
  stubFile = path.join(dir, "stub.js");
  preloadFile = path.join(dir, "hang.js");
  fs.writeFileSync(stubFile, STUB_SOURCE);
  fs.writeFileSync(preloadFile, HANG_PRELOAD);
});

after(() => {
  fx.cleanup();
});

// env values of undefined are left unset.
function childSetup(env) {
  const base = { CLAUDE_CONFIG_DIR: fx.tempDir("guard-timeout-claude-"), CLAUDE_PLUGIN_DATA: fx.tempDir("guard-timeout-data-") };
  const merged = Object.assign(base, env || {});
  if (merged.CLAUDE_PLUGIN_DATA === undefined) delete merged.CLAUDE_PLUGIN_DATA;
  return { cwd: fx.tempDir("guard-timeout-cwd-"), env: fx.cleanEnv(merged), dataDir: merged.CLAUDE_PLUGIN_DATA };
}

// Runs node with `args` and the hook input on stdin.
function spawn(args, doc, env) {
  const setup = childSetup(env);
  const started = Date.now();
  const res = childProcess.spawnSync(process.execPath, [].concat(args), {
    cwd: setup.cwd,
    env: setup.env,
    input: JSON.stringify(doc),
    encoding: "utf8",
    timeout: KILL_MS,
    killSignal: "SIGKILL",
  });
  res.elapsed = Date.now() - started;
  res.dataDir = setup.dataDir;
  return res;
}

// As spawn, but the input is written to stdin only after LATE_MS.
function spawnLate(args, doc, env) {
  const setup = childSetup(env);
  return new Promise((resolve) => {
    const started = Date.now();
    const res = { stdout: "", stderr: "", status: null, error: undefined, dataDir: setup.dataDir };
    const child = childProcess.spawn(process.execPath, [].concat(args), { cwd: setup.cwd, env: setup.env });
    const send = setTimeout(() => child.stdin.end(JSON.stringify(doc)), LATE_MS);
    const kill = setTimeout(() => {
      res.error = new Error("killed after " + KILL_MS + " ms");
      child.kill("SIGKILL");
    }, KILL_MS);
    child.stdin.on("error", () => {});
    child.stdout.on("data", (chunk) => (res.stdout += chunk));
    child.stderr.on("data", (chunk) => (res.stderr += chunk));
    child.on("close", (status) => {
      clearTimeout(send);
      clearTimeout(kill);
      res.status = status;
      res.elapsed = Date.now() - started;
      resolve(res);
    });
  });
}

function bash(command, tool) {
  return { hook_event_name: "PreToolUse", session_id: "sess-timeout-1", tool_name: tool || "Bash", tool_input: { command: command } };
}

function stub(command, env, tool) {
  return spawn(stubFile, bash(command, tool), Object.assign({ HEALTH_PATH: HEALTH_LIB }, env));
}

function parse(res) {
  try {
    return JSON.parse(res.stdout.trim());
  } catch (err) {
    return null;
  }
}

function isDeny(res) {
  const doc = parse(res);
  return !!(doc && doc.hookSpecificOutput && doc.hookSpecificOutput.permissionDecision === "deny");
}

function timeoutRecords(res) {
  return fx.readHealthLog(res.dataDir).filter((r) => r.kind === "timeout");
}

function assertFinishedInTime(res) {
  assert.strictEqual(res.error, undefined, "the hook did not finish: " + (res.error && res.error.message));
  assert.strictEqual(res.status, 0, "exit status 0; stderr: " + res.stderr);
  assert.ok(res.elapsed < LIMIT_MS, "finished in " + res.elapsed + " ms");
}

function assertTimeoutDeny(res) {
  assertFinishedInTime(res);
  assert.ok(isDeny(res), "expected the deny JSON; got: " + res.stdout);
  assert.strictEqual(timeoutRecords(res).length, 1, "one timeout record: " + JSON.stringify(fx.readHealthLog(res.dataDir)));
}

function assertStubDenial(res) {
  assertFinishedInTime(res);
  assert.ok(isDeny(res), res.stdout);
  assert.strictEqual(parse(res).hookSpecificOutput.permissionDecisionReason, "stub denial");
  assert.strictEqual(timeoutRecords(res).length, 0);
}

function assertAllowed(res) {
  assertFinishedInTime(res);
  assert.strictEqual(res.stdout.trim(), "", "expected an allow with no output");
  assert.strictEqual(timeoutRecords(res).length, 0);
}

// The loop was reached and nothing limited it: only the test's own kill ended the child.
function assertUnlimitedHang(res) {
  assert.strictEqual(res.error && res.error.code, "ETIMEDOUT", "expected the child to run until killed; stdout: " + res.stdout);
  assert.strictEqual(res.stdout, "");
  assert.strictEqual(timeoutRecords(res).length, 0);
}

// ---------------------------------------------------------------------------
// Stub guard through health.guard
// ---------------------------------------------------------------------------

[
  ["an endless loop", "loop"],
  ["an endless loop inside the guard's own try/catch", "swallow"],
  ["a backtracking regular expression", "regex"],
  ["a finite run longer than the 3000 ms limit", "busy:3600"],
].forEach((row) => {
  test("[AC-3 | Failure path: Fail-closed for the guarded class | spec-hooks-platform | NFR-028 | NFR-007] " + row[0] + " on a covered call denies with one timeout record, no earlier than the limit", () => {
    const res = stub(GUARDED, { STUB_MODE: row[1] });
    assertTimeoutDeny(res);
    assert.ok(res.elapsed >= MIN_LIMIT_MS, "denied too early: " + res.elapsed + " ms");
  });
});

test("[AC-3 | Failure path | spec-hooks-platform | NFR-028] a covered PowerShell call that hangs is denied", () => {
  assertTimeoutDeny(stub(GUARDED, { STUB_MODE: "loop" }, "PowerShell"));
});

test("[AC-3 | Failure path | spec-hooks-platform | NFR-028] a covered call that hangs with CLAUDE_PLUGIN_DATA unset is still denied", () => {
  const res = stub(GUARDED, { STUB_MODE: "loop", CLAUDE_PLUGIN_DATA: undefined });
  assertFinishedInTime(res);
  assert.ok(isDeny(res), res.stdout);
});

test("[AC-3 | Failure path | spec-hooks-platform | NFR-028 | NFR-031] the timeout denial and health record hold no command text", () => {
  const res = stub(GUARDED + " --body SYNTHETIC-BODY-MARKER", { STUB_MODE: "loop" });
  assertTimeoutDeny(res);
  const seen = res.stdout + JSON.stringify(fx.readHealthLog(res.dataDir));
  assert.ok(seen.indexOf("SYNTHETIC-BODY-MARKER") === -1, seen);
});

test("[AC-3 | Watchdog | spec-hooks-platform | NFR-028] a covered call that runs 2400 ms, under the limit, keeps the guard's own allow", () => {
  assertAllowed(stub(GUARDED + " --body SYNTHETIC-BODY-MARKER", { STUB_MODE: "busy:2400" }));
});

test("[AC-3 | Watchdog | spec-hooks-platform | NFR-028] a covered call that runs 2400 ms, under the limit, keeps the guard's own deny", () => {
  assertStubDenial(stub(GUARDED, { STUB_MODE: "busydeny:2400" }));
});

// ---------------------------------------------------------------------------
// The bounds of the limit: a 100 ms floor and a 3000 ms cap
// The stub's classifier shifts Date.now just before the runner computes the limit, so the time already spent reads as
// 2990 ms (10 ms left, under the floor) or as a negative number (more than 3000 ms left, over the cap).
// ---------------------------------------------------------------------------

test("[AC-3 | Watchdog | task plan Step 2 | NFR-028] floor: with 2990 ms already spent, a 40 ms check still gives its own result", () => {
  assertStubDenial(stub(GUARDED, { STUB_MODE: "busydeny:40", STUB_CLOCK_SHIFT: "2990" }));
});

test("[AC-3 | Watchdog | task plan Step 2 | NFR-028] floor: with 2990 ms already spent, a 600 ms check is over the limit and denies as a timeout", () => {
  // Control for the case above: it shows the shifted clock reaches the limit.
  assertTimeoutDeny(stub(GUARDED, { STUB_MODE: "busydeny:600", STUB_CLOCK_SHIFT: "2990" }));
});

test("[AC-3 | Watchdog | task plan Step 2 | NFR-028 | NFR-007] cap: with the clock 5000 ms behind, an endless loop is still limited to 3000 ms", () => {
  assertTimeoutDeny(stub(GUARDED, { STUB_MODE: "loop", STUB_CLOCK_SHIFT: "-5000" }));
});

// ---------------------------------------------------------------------------
// Input that arrives late in the 3000 ms budget
// ---------------------------------------------------------------------------

test("[AC-3 | Watchdog | task plan Step 2 | NFR-028] input sent late: a covered endless loop still denies as a timeout", async () => {
  const res = await spawnLate(stubFile, bash(GUARDED), { HEALTH_PATH: HEALTH_LIB, STUB_MODE: "loop" });
  assertTimeoutDeny(res);
});

test("[AC-3 | Watchdog | task plan Step 2 | NFR-028] input sent late: a covered check of 40 ms still gets time to give its own result", async () => {
  assertStubDenial(await spawnLate(stubFile, bash(GUARDED), { HEALTH_PATH: HEALTH_LIB, STUB_MODE: "busydeny:40" }));
});

[
  ["a call outside the class", "ls SYNTHETIC-MARKER", {}],
  ["a guard with no classifier", GUARDED, { STUB_CLASSIFIER: "none" }],
  ["a classifier that throws", GUARDED, { STUB_CLASSIFIER: "throw" }],
].forEach((row) => {
  test("[AC-4 | Call outside the class still proceeds | spec-hooks-platform | NFR-028 | NFR-009] " + row[0] + ": an endless loop runs unlimited and gets no deny", () => {
    assertUnlimitedHang(stub(row[1], Object.assign({ STUB_MODE: "loop" }, row[2])));
  });

  test("[AC-4 | Call outside the class still proceeds | spec-hooks-platform | NFR-028] " + row[0] + ": a slow evaluate past 3000 ms runs to its end and allows", () => {
    const res = stub(row[1], Object.assign({ STUB_MODE: "busy:3600" }, row[2]));
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout.trim(), "");
    assert.strictEqual(timeoutRecords(res).length, 0, "no limit applies outside the class");
  });
});

// ---------------------------------------------------------------------------
// Stub filter through health.transform
// ---------------------------------------------------------------------------

test("[AC-3 | Failure path | spec-hooks-platform | NFR-028] transform: a covered call that hangs prints the closedOutput with kind timeout", () => {
  const res = stub(GUARDED, { STUB_RUNNER: "transform", STUB_MODE: "loop" });
  assertFinishedInTime(res);
  assert.deepStrictEqual(parse(res), { stubClosed: { hook: "stub-filter", kind: "timeout" } });
  assert.strictEqual(timeoutRecords(res).length, 1);
});

[
  ["a call outside the class", "ls SYNTHETIC-MARKER", {}],
  ["a filter with no classifier", GUARDED, { STUB_CLASSIFIER: "none" }],
].forEach((row) => {
  test("[AC-4 | Call outside the class still proceeds | spec-hooks-platform | NFR-028] transform: " + row[0] + " that hangs runs unlimited and prints nothing", () => {
    assertUnlimitedHang(stub(row[1], Object.assign({ STUB_RUNNER: "transform", STUB_MODE: "loop" }, row[2])));
  });
});

// ---------------------------------------------------------------------------
// Real guards with a hung library function
// ---------------------------------------------------------------------------

// Runs hooks/<name>.js with the named exports of lib/<module>.js replaced by endless loops.
function hungGuard(name, moduleName, exportNames, doc, env) {
  return spawn(
    ["--require", preloadFile, path.join(fx.PLUGIN, "hooks", name + ".js")],
    doc,
    Object.assign({ HANG_MODULE: moduleName, HANG_NAMES: exportNames, CLAUDE_PLUGIN_ROOT: fx.PLUGIN }, env || {})
  );
}

test("[AC-3 | Failure path | spec-hooks-platform | FR-214 | NFR-028] pr-verdict-guard: a confirmation read that hangs denies a post it would have allowed", () => {
  const root = fx.tempRoot("guard-timeout-verdict-");
  store.recordConfirmation({ pr: 1, verdict: "approve", userMessageRef: "sess:1" }, { root: root });
  const doc = Object.assign(bash(GUARDED), { cwd: root });
  assertAllowed(spawn(path.join(fx.PLUGIN, "hooks", "pr-verdict-guard.js"), doc));
  assertTimeoutDeny(hungGuard("pr-verdict-guard", "confirmation-store", "findConfirmation", doc));
});

test("[AC-3 | Failure path | spec-hooks-bash-guards | FR-385 | NFR-052] consistency-check-only: a judged editor's call whose check hangs is denied", () => {
  const root = fx.tempRoot("guard-timeout-consistency-");
  const command = "node " + path.join(fx.PLUGIN, "scripts", "check-requirements-consistency.js") + " docs";
  const doc = Object.assign(bash(command), { cwd: root, agent_type: "planner" });
  assertAllowed(spawn(path.join(fx.PLUGIN, "hooks", "consistency-check-only.js"), doc, { CLAUDE_PLUGIN_ROOT: fx.PLUGIN }));
  assertTimeoutDeny(hungGuard("consistency-check-only", "consistency-command", "isConsistencyCheck", doc));
});

test("[AC-3 | Failure path | Shell Write Path | FR-223 | NFR-028] fsa-write-bar Bash route: a subagent command naming a protected path is denied when the parse hangs", () => {
  const root = fx.tempRoot("guard-timeout-writebar-");
  const doc = Object.assign(bash("cat DECISIONS.md"), { cwd: root, agent_id: "agent-synthetic-1", agent_type: "assist-plugin:developer" });
  assertAllowed(spawn(path.join(fx.PLUGIN, "hooks", "fsa-write-bar.js"), doc));
  assertTimeoutDeny(hungGuard("fsa-write-bar", "shell-writes", "writeTargets", doc));
});

// ---------------------------------------------------------------------------
// Real hang: a catastrophic user pattern in the PHI and FERPA guards
// ---------------------------------------------------------------------------

const SLOW_TEXT = "a".repeat(40) + "!";

[
  ["phi-outbound-guard", "phi_patterns", "FR-233", "PHI outbound guard"],
  ["ferpa-disclosure-guard", "student_record_patterns", "FR-246", "FERPA disclosure recordation"],
].forEach((row) => {
  function runReal(command) {
    const root = fx.tempRoot("guard-timeout-real-");
    const dir = path.join(root, ".agent", "governance");
    fs.mkdirSync(dir, { recursive: true });
    const profile = { ferpa_receiving_parties: ["district-registrar"] };
    profile[row[1]] = [{ name: "slow", pattern: "(a+)+$" }];
    fs.writeFileSync(path.join(dir, "profile.json"), JSON.stringify(profile));
    const doc = Object.assign(bash(command), { cwd: root });
    return spawn(path.join(fx.PLUGIN, "hooks", row[0] + ".js"), doc);
  }
  const tag = "[AC-3 | " + row[3] + " | spec-hooks-compliance | " + row[2] + " | NFR-028] " + row[0];

  test(tag + ": a pattern that backtracks without end denies in under 5 s with one timeout record", () => {
    const res = runReal("gh pr comment 1 --body '" + SLOW_TEXT + "'");
    assertTimeoutDeny(res);
    assert.ok((res.stdout + JSON.stringify(fx.readHealthLog(res.dataDir))).indexOf("aaaaaaaaaa") === -1, "payload echoed");
  });

  test(tag + ": the same hang inside a quoted eval denies", () => {
    assertTimeoutDeny(runReal("eval \"gh pr comment 1 --body '" + SLOW_TEXT + "'\""));
  });

  test("[AC-4 | Call outside the class still proceeds | spec-hooks-platform | NFR-028] " + row[0] + ": `ls` with the same profile proceeds with no timeout record", () => {
    assertAllowed(runReal("ls " + SLOW_TEXT.slice(0, -1)));
  });
});

// ---------------------------------------------------------------------------
// code-scan and goal-guard: fail closed only while blocking
// ---------------------------------------------------------------------------

// Replaces the rule functions with an endless loop, then runs the hook's main(). No repository file is edited.
function hangingHook(lib, names, impl, doc, root, modes) {
  if (modes) {
    const dir = path.join(root, ".agent", "governance");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "rule-modes.json"), JSON.stringify(modes));
  }
  const source = ['"use strict";', 'const path = require("path");', "const plugin = process.env.FX_PLUGIN;"]
    .concat(['const rules = require(path.join(plugin, "hooks", "lib", "' + lib + '"));'])
    .concat(names.map((n) => "rules." + n + " = function () { for (;;) {} };"))
    .concat(['require(path.join(plugin, "hooks", "impl", "' + impl + '")).main();', ""])
    .join("\n");
  const file = path.join(fx.tempDir("guard-timeout-wrapper-"), "wrapper.js");
  fs.writeFileSync(file, source);
  return spawn(file, Object.assign(doc, { cwd: root }), { FX_PLUGIN: fx.PLUGIN });
}

function codeScan(modes) {
  const root = fx.tempRoot("guard-timeout-scan-");
  const doc = {
    hook_event_name: "PreToolUse",
    session_id: "sess-timeout-1",
    tool_name: "Write",
    tool_input: { file_path: path.join(root, "src", "a.js"), content: "const a = 1; // SYNTHETIC-MARKER\n" },
  };
  return hangingHook("code-rules.js", ["scan"], "code-scan.js", doc, root, modes);
}

function goalGuard(modes) {
  const doc = {
    hook_event_name: "PostToolUse",
    session_id: "sess-timeout-1",
    tool_name: "WebFetch",
    tool_input: { url: "https://example.test/page", prompt: "summarize" },
    tool_response: { bytes: 10, code: 200, codeText: "OK", result: "SYNTHETIC-RESULT-MARKER", durationMs: 1, url: "https://example.test/page" },
  };
  return hangingHook("hijack-rules.js", ["analyze", "matchForm"], "goal-guard.js", doc, fx.tempRoot("guard-timeout-goal-"), modes);
}

test("[AC-5 | Fail-closed class is dormant while advisory | spec-hooks-code-scan | FR-220 | NFR-028] blocking code-scan: a scan that hangs denies the write", () => {
  const modes = {};
  modes[codeRules.RULES[0].id] = "blocking";
  assertTimeoutDeny(codeScan(modes));
});

test("[AC-5 | Fail-closed class is dormant while advisory | spec-hooks-code-scan | FR-220 | NFR-028] advisory code-scan: a scan that hangs runs unlimited and gets no deny", () => {
  assertUnlimitedHang(codeScan(null));
});

test("[AC-5 | Fail-closed class is dormant while advisory | spec-hooks-goal-guard | FR-219 | NFR-028] blocking goal-guard: a check that hangs withholds the result", () => {
  const res = goalGuard({ "goal-guard": "blocking" });
  assertFinishedInTime(res);
  const doc = parse(res);
  assert.ok(doc && doc.hookSpecificOutput && doc.hookSpecificOutput.updatedToolOutput, "an updatedToolOutput: " + res.stdout);
  assert.ok(res.stdout.indexOf("SYNTHETIC-RESULT-MARKER") === -1, "the result was not withheld");
  assert.strictEqual(timeoutRecords(res).length, 1);
});

test("[AC-5 | Fail-closed class is dormant while advisory | spec-hooks-goal-guard | FR-219 | NFR-028] advisory goal-guard: a check that hangs runs unlimited and replaces nothing", () => {
  assertUnlimitedHang(goalGuard(null));
});
