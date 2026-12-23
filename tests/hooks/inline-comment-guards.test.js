// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the guard extension that covers inline PR comments (lane-reviewers, FR-373): the shared
// post-payload reader postPayloads() of plugins/assist-plugin/hooks/lib/pr-verdict.js, and the command entries
// plugins/assist-plugin/hooks/phi-outbound-guard.js and plugins/assist-plugin/hooks/ferpa-disclosure-guard.js, run as
// PreToolUse hooks with one JSON document on stdin the way tests/hooks/phi-outbound-guard.test.js and
// tests/hooks/ferpa-disclosure-guard.test.js run them. No guard or parser body is read.
//
// Sources: decisions/20261223-01-lane-reviewers-disclosure-guards-cover-inline-comments.md (the user's decision to extend
// both guards through the shared reader), decisions/20261223-02-known-limitation-lane-reviewers-cwe-693.md (known limitation:
// the guards judge the form /do writes, and a payload file the hook cannot resolve or read is not judged), docs/requirements/
// FR-NFR-harness-governance.md FR-373 and FR-233 and FR-246, NFR-028 (fail closed for the covered class),
// plugins/assist-plugin/rules/assist-plugin-rule.md "Outbound data guards" (Known limits: both guards judge an inline-comment
// post, `gh api ... pulls/<N>/comments --method POST` or `bkt api .../comments --method POST`; the `--input` file or request
// file is scanned like a `gh pr review --body-file` payload), and the postPayloads() header of pr-verdict.js (verb
// `inline-comment`; an unreadable source sets `expanded`).
//
// Traceability format: [AC-N | FR-373 | spec-skills-pr-review | decision 20261223-01 | related ids]. AC-N groups: AC-1 payload
// reader, AC-2 not an inline-comment post, AC-3 PHI guard, AC-4 FERPA guard, AC-5 oversize file denied and missing file
// (known limitation) not judged.
//
// Assumption: the size cap of a payload file is not stated in a spec. The too-large test writes a 5 MiB file, which exceeds
// every file cap named for the governance files (1 MiB).
//
// Run: node --test tests/hooks/inline-comment-guards.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");
const prVerdict = require(path.join(fx.PLUGIN, "hooks", "lib", "pr-verdict.js"));

after(() => {
  fx.cleanup();
});

const MRN = "MRN-1234567";
const STUDENT_ID = "S12345678";
const PROFILE = {
  phi_patterns: [{ name: "mrn", pattern: "MRN[-: ]?\\d{6,10}" }],
  student_record_patterns: [{ name: "sid", pattern: "\\bS\\d{8}\\b" }],
  ferpa_receiving_parties: ["district-registrar"],
  ferpa_exceptions: [],
  data_classes: { PHI: ["data/patients*.csv"], "student-record": ["records/**"] },
};

function makeRoot() {
  const root = fx.tempRoot("inline-guards-");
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
  return { hook_event_name: "PreToolUse", session_id: "s-inline-1", tool_name: "Bash", tool_input: { command: command }, cwd: root };
}

function ghApi(file) {
  return "gh api --hostname github.com --method POST repos/o/r/pulls/7/comments --input " + file;
}

function bktApi(file) {
  return "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method POST --input " + file;
}

const FORMS = [["gh api", ghApi], ["bkt api", bktApi]];

function isDeny(res) {
  const out = res.stdout.trim();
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

function inlineOf(command) {
  return prVerdict.postPayloads(command, false).filter((p) => p.verb === "inline-comment");
}

// ---------------------------------------------------------------------------
// AC-1: the reader returns an inline-comment payload with the file source
// ---------------------------------------------------------------------------

test("[AC-1 | FR-373 | decision 20261223-01] postPayloads returns verb inline-comment with the --input file for a gh api pulls comments POST", () => {
  const found = inlineOf("gh api --hostname github.com --method POST repos/o/r/pulls/7/comments --input f.json");
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].family, "gh");
  assert.ok(JSON.stringify(found[0]).indexOf("f.json") !== -1, "the file source is not in the payload: " + JSON.stringify(found[0]));
  assert.ok(!found[0].expanded);
});

test("[AC-1 | FR-373 | decision 20261223-01] postPayloads returns verb inline-comment with the request file for a bkt api comments POST", () => {
  const found = inlineOf("bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method POST --input req.json");
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].family, "bkt");
  assert.ok(JSON.stringify(found[0]).indexOf("req.json") !== -1);
  assert.ok(!found[0].expanded);
});

test("[AC-1 | FR-373 | decision 20261223-01] the method may be given as -X POST", () => {
  assert.strictEqual(inlineOf("gh api -X POST repos/o/r/pulls/7/comments --input f.json").length, 1);
});

// ---------------------------------------------------------------------------
// AC-2: calls that are not an inline-comment post give no inline-comment payload
// ---------------------------------------------------------------------------

[
  ["a GET call (explicit method)", "gh api --hostname github.com --method GET repos/o/r/pulls/7/comments"],
  ["a gh api call with no --method", "gh api --hostname github.com repos/o/r/pulls/7/comments --input f.json"],
  ["a non-comments endpoint (gh)", "gh api --hostname github.com --method POST repos/o/r/issues/7/labels --input f.json"],
  ["a non-comments endpoint (bkt)", "bkt api '/repositories/ws/slug/pullrequests/7/approve' --context ctx --method POST --input r.json"],
  ["a bkt GET call", "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --method GET"],
  ["a bkt api call with no --method", "bkt api '/repositories/ws/slug/pullrequests/7/comments' --context ctx --input r.json"],
  ["an unrelated command", "ls -la"],
  ["an empty command", ""],
].forEach((row) => {
  test("[AC-2 | FR-373 | decision 20261223-01] " + row[0] + " gives no inline-comment payload", () => {
    assert.strictEqual(inlineOf(row[1]).length, 0);
  });
});

test("[AC-2 | FR-373 | decision 20261223-01] an expanded method or endpoint sets expanded", () => {
  const method = inlineOf('gh api --hostname github.com --method "$M" repos/o/r/pulls/7/comments --input f.json');
  assert.ok(method.length === 1 && method[0].expanded === true, JSON.stringify(method));
  const endpoint = inlineOf('gh api --hostname github.com --method POST "$EP" --input f.json');
  assert.ok(endpoint.length === 1 && endpoint[0].expanded === true, JSON.stringify(endpoint));
});

test("[AC-2 | FR-373 | decision 20261223-01] postPayloads never throws on odd input", () => {
  [null, undefined, "gh api", "bkt api", "gh api --method", "'unterminated"].forEach((c) => {
    assert.doesNotThrow(() => prVerdict.postPayloads(c, false));
  });
});

// ---------------------------------------------------------------------------
// AC-3 and AC-4: both guards deny a covered file, and allow a clean one
// ---------------------------------------------------------------------------

FORMS.forEach((form) => {
  test("[AC-3 | FR-373 | FR-233 | decision 20261223-01] PHI guard, " + form[0] + ": a comment file that holds a configured PHI pattern is denied and the denial holds no value", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", JSON.stringify({ body: "patient " + MRN, path: "a.js", line: 3 }));
    const res = fx.runHook("phi-outbound-guard", preToolUse(root, form[1](file)));
    assertDenied(res);
    assert.ok((res.stdout + fx.rawLog(root)).indexOf(MRN) === -1, "the PHI value leaked");
  });

  test("[AC-3 | FR-373 | FR-233 | decision 20261223-01] PHI guard, " + form[0] + ": a clean comment file is allowed", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", JSON.stringify({ body: "Rename this variable", path: "a.js", line: 3 }));
    assertAllowed(fx.runHook("phi-outbound-guard", preToolUse(root, form[1](file))));
  });

  test("[AC-4 | FR-373 | FR-246 | decision 20261223-01] FERPA guard, " + form[0] + ": a comment file that holds education-record data is denied", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", JSON.stringify({ body: "grades for " + STUDENT_ID, path: "a.js", line: 3 }));
    assertDenied(fx.runHook("ferpa-disclosure-guard", preToolUse(root, form[1](file))));
  });

  test("[AC-4 | FR-373 | FR-246 | decision 20261223-01] FERPA guard, " + form[0] + ": a clean comment file is allowed", () => {
    const root = makeRoot();
    const file = writeFile(root, "outbox/c.json", JSON.stringify({ body: "Rename this variable", path: "a.js", line: 3 }));
    assertAllowed(fx.runHook("ferpa-disclosure-guard", preToolUse(root, form[1](file))));
  });
});

test("[AC-3 | FR-373 | decision 20261223-01] PHI guard: a GET call to the same endpoint is not judged", () => {
  const root = makeRoot();
  assertAllowed(fx.runHook("phi-outbound-guard", preToolUse(root, "gh api --hostname github.com --method GET repos/o/r/pulls/7/comments")));
});

// ---------------------------------------------------------------------------
// AC-5: an oversize file is denied; a missing file is a recorded known limitation
// ---------------------------------------------------------------------------

FORMS.forEach((form) => {
  ["phi-outbound-guard", "ferpa-disclosure-guard"].forEach((guard) => {
    test("[AC-5 | FR-373 | decision 20261223-02 (known limitation, CWE-693; a payload file the hook cannot resolve or read is not judged)] " + guard + ", " + form[0] + ": a missing comment file does not crash the guard and is not denied", () => {
      const root = makeRoot();
      const res = fx.runHook(guard, preToolUse(root, form[1](path.join(root, "outbox", "missing.json"))));
      assertAllowed(res);
    });

    test("[AC-5 | FR-373 | NFR-028 | decision 20261223-01] " + guard + ", " + form[0] + ": a comment file that is too large is denied", () => {
      const root = makeRoot();
      const file = writeFile(root, "outbox/big.json", JSON.stringify({ body: "x".repeat(5 * 1024 * 1024) }));
      assertDenied(fx.runHook(guard, preToolUse(root, form[1](file))));
    });
  });
});
