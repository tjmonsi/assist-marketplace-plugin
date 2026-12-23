// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the inline-comment coverage of the PHI outbound guard and the FERPA disclosure guard (lane-reviewers,
// FR-373), Code Review Gate fix pass 1, findings TI-F1 (fail-closed for the inline-comment forms) and TI-F7 (the -f text
// payload source). tests/hooks/inline-comment-guards.test.js holds the file-source tests; this file adds what it lacks.
//
// Sources: decisions/20261223-01-lane-reviewers-disclosure-guards-cover-inline-comments.md, decisions/20261223-02-known-limitation-
// lane-reviewers-cwe-693.md, docs/requirements/FR-NFR-harness-governance.md FR-373, FR-233, FR-246, NFR-028 (fail closed for the
// guarded class), plugins/assist-plugin/rules/assist-plugin-rule.md line 454 (the fail-closed class is a WebFetch call, a `gh pr` or
// `bkt pr` post command, or an inline-comment API call, `gh` or `bkt api` to a pull request's comments path, with no method
// condition, so a GET of that path is in the class, the safe direction) and "Outbound data guards", the header of
// plugins/assist-plugin/hooks/lib/pr-verdict.js (postPayloads(command, powershell): verb `inline-comment`; the -f/-F/--field/
// --raw-field values of `gh api` and the -b/--body/-d/--data/-f/--field values of `bkt api` are the text payload), and the
// documented exports of both guards: guardedClass(input) -> true for a call in the fail-closed class. The fault harness is the
// one of tests/hooks/phi-outbound-guard.test.js (profile read fault) and tests/hooks/ferpa-disclosure-guard.test.js (settings
// reader fault). No guard body is read.
//
// Traceability format: [TI-Fn | FR-373 | NFR-028 | related ids].
//
// Run: node --test tests/hooks/inline-comment-fail-closed.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");
const prVerdict = require(path.join(fx.PLUGIN, "hooks", "lib", "pr-verdict.js"));
const phiGuard = require(path.join(fx.PLUGIN, "hooks", "impl", "phi-outbound-guard.js"));
const ferpaGuard = require(path.join(fx.PLUGIN, "hooks", "impl", "ferpa-disclosure-guard.js"));

after(() => {
  fx.cleanup();
});

const MRN = "MRN-1234567";
const STUDENT_ID = "S12345678";
const MARKER = "PAYLOAD-TEXT-91";
const PROFILE = {
  phi_patterns: [{ name: "mrn", pattern: "MRN[-: ]?\\d{6,10}" }],
  student_record_patterns: [{ name: "sid", pattern: "\\bS\\d{8}\\b" }],
  ferpa_receiving_parties: ["district-registrar"],
  ferpa_exceptions: [],
  data_classes: { PHI: ["data/patients*.csv"], "student-record": ["records/**"] },
};

function makeRoot() {
  const root = fx.tempRoot("inline-failclosed-");
  const file = path.join(root, ".agent/governance/profile.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(PROFILE));
  return root;
}

function writeFile(root, relative, text) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function preToolUse(root, command) {
  return { hook_event_name: "PreToolUse", session_id: "s-inline-fc-1", tool_name: "Bash", tool_input: { command: command }, cwd: root };
}

function ghApi(file) {
  return "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments --input " + file;
}

function bktApi(file) {
  return "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method POST --input " + file;
}

const FORMS = [["gh api", ghApi], ["bkt api", bktApi]];

function isDeny(res) {
  const out = (res.stdout || "").trim();
  if (out === "") return false;
  try {
    const parsed = JSON.parse(out);
    return !!(parsed.hookSpecificOutput && parsed.hookSpecificOutput.permissionDecision === "deny");
  } catch (err) {
    return false;
  }
}

function assertDenied(res, label) {
  assert.strictEqual(res.error, undefined, "spawn error");
  assert.strictEqual(res.status, 0, "exit status 0; stderr: " + res.stderr);
  assert.ok(isDeny(res), (label || "expected the deny JSON") + "; got stdout: " + res.stdout);
}

function assertAllowed(res, label) {
  assert.strictEqual(res.error, undefined, "spawn error");
  assert.strictEqual(res.status, 0, "exit status 0; stderr: " + res.stderr);
  assert.ok(!isDeny(res), (label || "expected no deny") + "; got stdout: " + res.stdout);
}

// ---------------------------------------------------------------------------
// TI-F1: the guarded class (fail closed) holds the inline-comment API calls and nothing wider
// ---------------------------------------------------------------------------

function bashInput(command) {
  return { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: command }, cwd: "/nonexistent-project" };
}

const CLASS_ROWS = [
  [true, "a gh api inline-comment POST", ghApi("f.json")],
  [true, "a gh api inline-comment POST with -X POST", "gh api -X POST repos/o/r/pulls/7/comments --input f.json"],
  [true, "a bkt api inline-comment POST (Cloud path)", bktApi("f.json")],
  [true, "a bkt api inline-comment POST (Data Center path)", "bkt api '/rest/api/1.0/projects/KEY/repos/slug/pull-requests/7/comments' --context ctx --method POST --input f.json"],
  [true, "a gh pr comment post (existing member of the class)", "gh pr comment 42 --body 'x'"],
  [true, "a gh api GET of the comments endpoint (assist-plugin-rule.md:454: no method condition, the safe direction)", "gh api --hostname github.com --method GET repos/o/r/pulls/7/comments"],
  [true, "a bkt api GET of the comments endpoint (assist-plugin-rule.md:454: no method condition, the safe direction)", "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method GET"],
  [false, "a gh api call to a non-comments endpoint", "gh api --hostname github.com --method POST repos/o/r/issues/7/labels --input f.json"],
  [false, "a bkt api call to a non-comments endpoint", "bkt api '/repositories/ws/slug/pullrequests/7/approve' --context ctx --method POST --input f.json"],
  [false, "gh pr view", "gh pr view 42"],
  [false, "an unrelated command", "ls"],
];

[["phi-outbound-guard", phiGuard], ["ferpa-disclosure-guard", ferpaGuard]].forEach((g) => {
  CLASS_ROWS.forEach((row) => {
    test("[TI-F1 | FR-373 | NFR-028 | assist-plugin-rule.md:454 | decision 20261223-01] " + g[0] + " guardedClass is " + row[0] + " for " + row[1], () => {
      assert.strictEqual(typeof g[1].guardedClass, "function");
      assert.strictEqual(g[1].guardedClass(bashInput(row[2])), row[0]);
    });
  });
});

test("[TI-F1 | FR-373 | NFR-028] guardedClass is false for a Read call and never throws on odd input", () => {
  [phiGuard, ferpaGuard].forEach((g) => {
    assert.strictEqual(g.guardedClass({ tool_name: "Read", tool_input: { file_path: "README.md" } }), false);
    [null, undefined, {}, { tool_name: "Bash" }, { tool_name: "Bash", tool_input: {} }, { tool_name: "Bash", tool_input: { command: 5 } }].forEach((odd) => {
      assert.doesNotThrow(() => g.guardedClass(odd), JSON.stringify(odd));
    });
  });
});

// ---------------------------------------------------------------------------
// TI-F1: an evaluation error denies the inline-comment forms (fault injection through a preload script)
// ---------------------------------------------------------------------------

const PHI_PRELOAD_SOURCE = [
  '"use strict";',
  'const fs = require("fs");',
  "const failing = function (file) { return typeof file === 'string' && /profile\\.json$/.test(file) && process.env.PHI_FAULT_MODE === 'profile-read'; };",
  "const readFileSync = fs.readFileSync;",
  "fs.readFileSync = function (file) { if (failing(file)) { const err = new Error('fault: read failed'); err.code = 'EIO'; throw err; } return readFileSync.apply(this, arguments); };",
  "const openSync = fs.openSync;",
  "fs.openSync = function (file) { if (failing(file)) { const err = new Error('fault: open failed'); err.code = 'EIO'; throw err; } return openSync.apply(this, arguments); };",
  "",
].join("\n");

const FERPA_PRELOAD_SOURCE = [
  '"use strict";',
  'const Module = require("module");',
  "const originalLoad = Module._load;",
  "Module._load = function (request) {",
  "  const loaded = originalLoad.apply(this, arguments);",
  "  const mode = process.env.FERPA_FAULT_MODE;",
  '  if (mode === "settings" && /data-class(\\.js)?$/.test(String(request)) && loaded && typeof loaded.ferpaSettings === "function" && !loaded.__ferpaBroken) {',
  '    loaded.ferpaSettings = function () { throw new Error("fault: ferpa settings reader failed"); };',
  "    loaded.__ferpaBroken = true;",
  "  }",
  "  return loaded;",
  "};",
  "",
].join("\n");

const preloads = {};

function preloadFile(name, source) {
  if (!preloads[name]) {
    preloads[name] = path.join(fx.tempDir("inline-failclosed-preload-"), name + ".js");
    fs.writeFileSync(preloads[name], source);
  }
  return preloads[name];
}

function runWithFault(entryName, doc, mode) {
  const phi = entryName === "phi-outbound-guard";
  return childProcess.spawnSync(
    process.execPath,
    ["--require", phi ? preloadFile("phi-fault", PHI_PRELOAD_SOURCE) : preloadFile("ferpa-fault", FERPA_PRELOAD_SOURCE), path.join(fx.PLUGIN, "hooks", entryName + ".js")],
    {
      cwd: fx.tempDir("inline-failclosed-cwd-"),
      env: fx.cleanEnv(
        Object.assign(
          { CLAUDE_PLUGIN_DATA: fx.tempDir("inline-failclosed-data-"), CLAUDE_CONFIG_DIR: fx.tempDir("inline-failclosed-claude-") },
          phi ? { PHI_FAULT_MODE: mode } : { FERPA_FAULT_MODE: mode }
        )
      ),
      input: JSON.stringify(doc),
      encoding: "utf8",
      timeout: 60000,
    }
  );
}

// A comment file the FERPA guard would allow: education-record data with a complete declaration. Not valid JSON on purpose:
// the guard scans the file text like a --body-file, and the declaration must sit on lines of its own.
const FERPA_FILE_TEXT = "grade report for " + STUDENT_ID + "\nReceiving-Party: district-registrar\nLegitimate-Interest: accreditation-review\n";
const CLEAN_FILE_TEXT = JSON.stringify({ body: "Rename this variable", path: "a.js", line: 3 });

FORMS.forEach((form) => {
  test("[TI-F1 | FR-373 | NFR-028 | decision 20261223-01] phi-outbound-guard, " + form[0] + ": baseline, the preload script alone changes nothing (a clean comment file is allowed)", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", CLEAN_FILE_TEXT);
    assertAllowed(runWithFault("phi-outbound-guard", preToolUse(root, form[1](file)), "none"));
  });

  test("[TI-F1 | FR-373 | NFR-028 | decision 20261223-01] phi-outbound-guard, " + form[0] + ": an I/O error while reading the configuration denies the inline-comment post and the hook exits 0", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", CLEAN_FILE_TEXT);
    const res = runWithFault("phi-outbound-guard", preToolUse(root, form[1](file)), "profile-read");
    assertDenied(res, "expected a fail-closed deny");
  });

  test("[TI-F1 | FR-373 | NFR-028 | decision 20261223-01] ferpa-disclosure-guard, " + form[0] + ": baseline, a complete declaration for education-record data is allowed without the fault", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", FERPA_FILE_TEXT);
    assertAllowed(runWithFault("ferpa-disclosure-guard", preToolUse(root, form[1](file)), "none"));
  });

  test("[TI-F1 | FR-373 | NFR-028 | decision 20261223-01] ferpa-disclosure-guard, " + form[0] + ": an evaluation error denies the inline-comment post and the hook exits 0", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", FERPA_FILE_TEXT);
    const res = runWithFault("ferpa-disclosure-guard", preToolUse(root, form[1](file)), "settings");
    assertDenied(res, "expected a fail-closed deny");
  });
});

// The GET rows left this list: a GET of a comments path is in the fail-closed class (assist-plugin-rule.md:454).
[["phi-outbound-guard", "profile-read"], ["ferpa-disclosure-guard", "settings"]].forEach((g) => {
  [["a gh api call to a non-comments endpoint", "gh api --hostname github.com --method POST repos/o/r/issues/7/labels --input f.json"]].forEach((row) => {
    test("[TI-F1 | FR-373 | NFR-028 | assist-plugin-rule.md:454] " + g[0] + ": after an evaluation error, " + row[0] + " (outside the guarded class) is still allowed", () => {
      const root = makeRoot();
      assertAllowed(runWithFault(g[0], preToolUse(root, row[1]), g[1]));
    });
  });
});

// ---------------------------------------------------------------------------
// TI-F7: the -f / --body text sources of an inline-comment post
// ---------------------------------------------------------------------------

function inlineOf(command) {
  return prVerdict.postPayloads(command, false).filter((p) => p.verb === "inline-comment");
}

test("[TI-F7 | FR-373 | decision 20261223-01] postPayloads reads the -f body value of a gh api comments POST as the text payload", () => {
  const found = inlineOf("gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body=" + MARKER);
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].family, "gh");
  assert.ok(JSON.stringify(found[0]).indexOf(MARKER) !== -1, "the text is not in the payload: " + JSON.stringify(found[0]));
  assert.ok(!found[0].expanded, "a literal -f value is readable");
});

["-F", "--field", "--raw-field"].forEach((flag) => {
  test("[TI-F7 | FR-373 | decision 20261223-01] postPayloads reads the " + flag + " value of a gh api comments POST as the text payload", () => {
    const found = inlineOf("gh api --hostname github.com --method POST repos/o/r/pulls/7/comments " + flag + " body=" + MARKER);
    assert.strictEqual(found.length, 1);
    assert.ok(JSON.stringify(found[0]).indexOf(MARKER) !== -1, JSON.stringify(found[0]));
  });
});

test("[TI-F7 | FR-373 | decision 20261223-01] postPayloads reads the --body value of a bkt api comments POST as the text payload", () => {
  const found = inlineOf("bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method POST --body " + MARKER);
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].family, "bkt");
  assert.ok(JSON.stringify(found[0]).indexOf(MARKER) !== -1, JSON.stringify(found[0]));
});

test("[TI-F7 | FR-373 | decision 20261223-01] a -f value on a call that is not an inline-comment post gives no inline-comment payload", () => {
  assert.strictEqual(inlineOf("gh api --hostname github.com --method POST repos/o/r/issues/7/labels -f body=" + MARKER).length, 0);
  assert.strictEqual(inlineOf("gh api --hostname github.com --method GET repos/o/r/pulls/7/comments -f body=" + MARKER).length, 0);
});

test("[TI-F7 | FR-373 | decision 20261223-01] a -f value read from the shell sets expanded", () => {
  const found = inlineOf('gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body="$TEXT"');
  assert.ok(found.length === 1 && found[0].expanded === true, JSON.stringify(found));
});

test("[TI-F7 | FR-373 | FR-233 | decision 20261223-01] PHI guard: a gh api comments POST with -f body holding a PHI pattern is denied and the denial holds no value", () => {
  const root = makeRoot();
  const res = fx.runHook("phi-outbound-guard", preToolUse(root, "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body=" + MRN));
  assertDenied(res);
  assert.ok((res.stdout + fx.rawLog(root)).indexOf(MRN) === -1, "the PHI value leaked");
});

test("[TI-F7 | FR-373 | FR-233 | decision 20261223-01] PHI guard: a gh api comments POST with a clean -f body is allowed", () => {
  const root = makeRoot();
  assertAllowed(fx.runHook("phi-outbound-guard", preToolUse(root, "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body=Rename-this-variable")));
});

test("[TI-F7 | FR-373 | FR-233 | decision 20261223-01] PHI guard: a bkt api comments POST with --body holding a PHI pattern is denied", () => {
  const root = makeRoot();
  const res = fx.runHook("phi-outbound-guard", preToolUse(root, "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method POST --body " + MRN));
  assertDenied(res);
});

test("[TI-F7 | FR-373 | FR-246 | decision 20261223-01] FERPA guard: a gh api comments POST with -f body holding education-record data and no declaration is denied", () => {
  const root = makeRoot();
  assertDenied(fx.runHook("ferpa-disclosure-guard", preToolUse(root, "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body=grades-for-" + STUDENT_ID)));
});

test("[TI-F7 | FR-373 | FR-246 | decision 20261223-01] FERPA guard: a gh api comments POST with a clean -f body is allowed", () => {
  const root = makeRoot();
  assertAllowed(fx.runHook("ferpa-disclosure-guard", preToolUse(root, "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments -f body=Rename-this-variable")));
});
