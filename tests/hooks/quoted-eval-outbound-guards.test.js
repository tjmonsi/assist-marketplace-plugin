// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests: the PHI outbound guard, the FERPA disclosure guard, and the PR verdict guard read the
// command inside a quoted `eval`. The guard implementations are never read. Each guard runs as a PreToolUse hook with
// one JSON document on stdin, with one exception: the test titled "[NFR-028 | FR-214 | decision 20270101-10] a quoted
// eval verdict post is in the fail-closed class" loads hooks/impl/pr-verdict-guard.js and calls its exported classifier
// guardedClass(input) in this process. All data is synthetic.
//
// An allow is asserted as empty stdout, so a failure warning does not pass as an allow. In the PHI and FERPA cases, a
// command that is not a post carries the value the guard would match, so reading too much of it would deny.
//
// Sources: docs/task-plans/task-plan-guard-timeout-and-eval-20270101.md (Acceptance Criteria rows 1 and 2, Steps 3-5);
// decisions/20270101-06 (PHI, FERPA), 20270101-10 (PR verdict guard) and 20270101-11 (redirections beside the body
// options); specs/spec-hooks-compliance.md, "Requirement: PHI outbound guard" and "Requirement: FERPA disclosure
// recordation"; specs/spec-skills-pr-review.md, "Scenario: Approve inside a quoted eval is denied" and the two-level
// rule below it; plugins/assist-plugin/rules/assist-plugin-rule.md, "Outbound data guards", "Hook Fail-Open Rule".
//
// Run: node --test tests/hooks/quoted-eval-outbound-guards.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");
const store = require(path.join(fx.PLUGIN, "hooks", "lib", "confirmation-store.js"));
const verdictGuard = require(path.join(fx.PLUGIN, "hooks", "impl", "pr-verdict-guard.js"));

after(() => {
  fx.cleanup();
});

const MRN = "MRN-1234567";
const SID = "S12345678";
const MARKER = "SYNTHETIC-MARKER-5b1e";

const PHI_PROFILE = {
  phi_patterns: [{ name: "mrn", pattern: "MRN[-: ]?\\d{6,10}" }],
  data_classes: { PHI: ["data/patients*.csv"] },
};
const FERPA_PROFILE = {
  student_record_patterns: [{ name: "sid", pattern: "\\bS\\d{8}\\b" }],
  ferpa_receiving_parties: ["district-registrar"],
  data_classes: { "student-record": ["records/**"] },
};

function writeFile(root, relative, text) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function makeRoot(profile) {
  const root = fx.tempRoot("quoted-eval-");
  if (profile) writeFile(root, ".agent/governance/profile.json", JSON.stringify(profile));
  return root;
}

function runHook(name, root, command, tool) {
  const res = fx.runHook(name, {
    hook_event_name: "PreToolUse",
    session_id: "sess-quoted-eval-1",
    tool_name: tool || "Bash",
    tool_input: { command: command },
    cwd: root,
  });
  assert.strictEqual(res.error, undefined, "spawn error: " + (res.error && res.error.message));
  assert.strictEqual(res.status, 0, "exit status 0; stderr: " + res.stderr);
  return res;
}

function isDeny(res) {
  const out = res.stdout.trim();
  if (out === "") return false;
  try {
    const doc = JSON.parse(out);
    return !!(doc.hookSpecificOutput && doc.hookSpecificOutput.permissionDecision === "deny");
  } catch (err) {
    return false;
  }
}

function assertAllowed(res) {
  assert.strictEqual(res.stdout.trim(), "", "expected an allow with no output");
}

// A deny, recorded once in the audit log under the given rule id.
function assertDeniedBy(res, root, ruleId) {
  assert.ok(isDeny(res), "expected a deny; got: " + res.stdout);
  const rules = fx.readRecords(root).filter((r) => r.decision === "deny").map((r) => r.rule_id);
  assert.deepStrictEqual(rules, [ruleId]);
}

// A double-quoted shell word holding `text`.
function doubleQuoted(text) {
  return "\"" + text.replace(/[\\"$`]/g, "\\$&") + "\"";
}

function evalOf(command) {
  return "eval " + doubleQuoted(command);
}

// Wrappers of one posting command. `body` builds the command around a quoted body text that holds no quote characters.
const WRAPPERS = [
  ["double-quoted eval", (t) => "eval \"gh pr comment 1 --body '" + t + "'\""],
  ["single-quoted eval", (t) => "eval 'gh pr comment 1 --body \"" + t + "\"'"],
  ["sudo eval", (t) => "sudo eval \"gh pr comment 1 --body '" + t + "'\""],
  ["env eval", (t) => "env eval \"gh pr comment 1 --body '" + t + "'\""],
  ["command eval", (t) => "command eval \"gh pr comment 1 --body '" + t + "'\""],
  ["builtin eval", (t) => "builtin eval \"gh pr comment 1 --body '" + t + "'\""],
  ["eval --", (t) => "eval -- \"gh pr comment 1 --body '" + t + "'\""],
  ["eval with a redirection before the string", (t) => "eval >/dev/null \"gh pr comment 1 --body '" + t + "'\""],
  ["a redirection before the program", (t) => ">/dev/null gh pr comment 1 --body '" + t + "'"],
  ["bash -c around eval", (t) => "bash -c \"eval \\\"gh pr comment 1 --body '" + t + "'\\\"\""],
  ["eval after &&", (t) => "echo ok && eval \"gh pr comment 1 --body '" + t + "'\""],
  ["unquoted eval with a quoted multi-word body", (t) => "eval gh pr comment 1 --body \"" + t + "\""],
  ["eval of bkt pr comment", (t) => "eval \"bkt pr comment 1 --text '" + t + "'\""],
];

// ---------------------------------------------------------------------------
// PHI
// ---------------------------------------------------------------------------

WRAPPERS.forEach((row) => {
  test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233 | NFR-031] " + row[0] + ": a body matching the PHI pattern is denied, logged, and not echoed", () => {
    const root = makeRoot(PHI_PROFILE);
    const res = runHook("phi-outbound-guard", root, row[1]("Patient " + MRN + " was admitted"));
    assertDeniedBy(res, root, "phi-outbound.pattern.mrn");
    assert.ok((res.stdout + fx.rawLog(root)).indexOf("1234567") === -1, "the PHI value appears in the denial or the log");
  });

  test("[Clean payload | PHI outbound guard | spec-hooks-compliance | FR-233] " + row[0] + ": a clean body is allowed", () => {
    assertAllowed(runHook("phi-outbound-guard", makeRoot(PHI_PROFILE), row[1]("Routine change " + MARKER)));
  });
});

test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] --body-file inside a quoted eval: a file holding a PHI value is denied", () => {
  const root = makeRoot(PHI_PROFILE);
  const file = writeFile(root, "outbox/post.txt", "Patient " + MRN);
  const res = runHook("phi-outbound-guard", root, "eval \"gh pr comment 1 --body-file " + file + "\"");
  assertDeniedBy(res, root, "phi-outbound.pattern.mrn");
});

test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] --body-file inside a quoted eval: a PHI-tagged path is denied even when its text matches no pattern", () => {
  const root = makeRoot(PHI_PROFILE);
  const file = writeFile(root, "data/patients-synthetic.csv", "column_a,column_b\n");
  const res = runHook("phi-outbound-guard", root, "eval 'gh pr comment 1 --body-file " + file + "'");
  assertDeniedBy(res, root, "phi-outbound.path");
});

test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] PowerShell: an unquoted eval still has its words read", () => {
  const root = makeRoot(PHI_PROFILE);
  const res = runHook("phi-outbound-guard", root, "eval gh pr comment 1 --body '" + MRN + "'", "PowerShell");
  assertDeniedBy(res, root, "phi-outbound.pattern.mrn");
});

test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] a heredoc on eval whose inner command reads it through a pipe with -F - is denied", () => {
  const root = makeRoot(PHI_PROFILE);
  const command = "eval \"cat | gh pr comment 1 -F -\" <<'EOF'\nPatient " + MRN + "\nEOF";
  assertDeniedBy(runHook("phi-outbound-guard", root, command), root, "phi-outbound.pattern.mrn");
});

test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] a heredoc on eval whose inner command reads `< PHI-tagged path` with -F - is denied", () => {
  const root = makeRoot(PHI_PROFILE);
  const file = writeFile(root, "data/patients-synthetic.csv", "column_a,column_b\n");
  const command = "eval \"gh pr comment 1 -F - < " + file + "\" <<'EOF'\n" + MARKER + "\nEOF";
  assertDeniedBy(runHook("phi-outbound-guard", root, command), root, "phi-outbound.path");
});

[
  ["a redirection between bash and -c", "bash >/dev/null -c \"gh pr comment 1 --body " + MRN + "\""],
  ["a quoted eval word that holds a redirection and the program name", "eval '>/tmp/a;gh' pr comment 1 --body " + MRN],
].forEach((row) => {
  test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] " + row[0] + ": a post with a PHI body is denied", () => {
    const root = makeRoot(PHI_PROFILE);
    assertDeniedBy(runHook("phi-outbound-guard", root, row[1]), root, "phi-outbound.pattern.mrn");
  });
});

const POST = "gh pr comment 1 --body '" + MRN + "'";
const INLINE_POST = "gh api repos/o/r/pulls/1/comments --method POST -f body='" + MRN + "'";

[
  ["eval inside eval", evalOf(evalOf(POST))],
  ["a third level of quoted eval", evalOf(evalOf(evalOf(POST)))],
  ["an unquoted eval at the third level", evalOf(evalOf("eval " + POST))],
  ["bash -c at the third level", evalOf(evalOf("bash -c " + doubleQuoted(POST)))],
  ["an inline-comment gh api post at the third level of quoted eval", evalOf(evalOf(evalOf(INLINE_POST)))],
].forEach((row) => {
  test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] nesting: " + row[0] + " that names a post with a PHI payload is denied", () => {
    const root = makeRoot(PHI_PROFILE);
    assertDeniedBy(runHook("phi-outbound-guard", root, row[1]), root, "phi-outbound.pattern.mrn");
  });
});

[
  "eval \"echo gh " + MRN + "\"",
  "eval \"gh pr view 1 --json " + MRN + "\"",
  "echo " + MRN + " && eval \"$X\"",
  "echo " + MRN + " && eval \"\"",
  "echo " + MRN + " && eval",
  evalOf(evalOf(evalOf("echo " + MRN))),
].forEach((command) => {
  test("[Clean payload | PHI outbound guard | spec-hooks-compliance | FR-233] `" + command + "` is not a PR post and is allowed", () => {
    assertAllowed(runHook("phi-outbound-guard", makeRoot(PHI_PROFILE), command));
  });
});

// ---------------------------------------------------------------------------
// FERPA
// ---------------------------------------------------------------------------

const PAYLOAD = "grade report for " + SID;
const COMPLETE = PAYLOAD + "\nReceiving-Party: district-registrar\nLegitimate-Interest: accreditation-review";
const NO_INTEREST = PAYLOAD + "\nReceiving-Party: district-registrar";
const NO_PARTY = PAYLOAD + "\nLegitimate-Interest: accreditation-review";
const OFF_LIST = PAYLOAD + "\nReceiving-Party: unlisted-vendor\nLegitimate-Interest: accreditation-review";

function disclosures(root) {
  return fx.readRecords(root).filter((r) => r.event === "ferpa-disclosure");
}

[
  ["Missing party or interest", "no legitimate interest", NO_INTEREST, "ferpa-disclosure.missing-interest"],
  ["Missing party or interest", "no receiving party", NO_PARTY, "ferpa-disclosure.missing-party"],
  ["Missing party or interest", "no declaration at all", PAYLOAD, "ferpa-disclosure.missing-party"],
  ["Party not on the allowlist", "a party not on the allowlist", OFF_LIST, "ferpa-disclosure.party-not-allowed"],
].forEach((missing) => {
  WRAPPERS.forEach((row) => {
    test("[" + missing[0] + " | FERPA disclosure recordation | spec-hooks-compliance | FR-246] " + row[0] + " with " + missing[1] + " is denied and no disclosure is recorded", () => {
      const root = makeRoot(FERPA_PROFILE);
      assertDeniedBy(runHook("ferpa-disclosure-guard", root, row[1](missing[2])), root, missing[3]);
      assert.strictEqual(disclosures(root).length, 0);
      assert.ok(fx.rawLog(root).indexOf("unstated") === -1, "the log holds `unstated`");
    });
  });
});

WRAPPERS.forEach((row) => {
  test("[Disclosure recorded | FERPA disclosure recordation | spec-hooks-compliance | FR-246] " + row[0] + " with a complete allowlisted declaration is allowed and recorded once", () => {
    const root = makeRoot(FERPA_PROFILE);
    assertAllowed(runHook("ferpa-disclosure-guard", root, row[1](COMPLETE)));
    assert.strictEqual(disclosures(root).length, 1, JSON.stringify(fx.readRecords(root)));
    assert.strictEqual(disclosures(root)[0].receiving_party, "district-registrar");
    assert.ok(fx.rawLog(root).indexOf(SID) === -1, "the log holds education-record content");
  });
});

test("[Missing party or interest | FERPA disclosure recordation | spec-hooks-compliance | FR-246] --body-file of a student-record path inside a quoted eval with no declaration is denied", () => {
  const root = makeRoot(FERPA_PROFILE);
  const file = writeFile(root, "records/synthetic.txt", "synthetic roster\n");
  const res = runHook("ferpa-disclosure-guard", root, "eval \"gh pr comment 1 --body-file " + file + "\"");
  assertDeniedBy(res, root, "ferpa-disclosure.missing-party");
});

test("[Missing party or interest | FERPA disclosure recordation | spec-hooks-compliance | FR-246] a heredoc on eval whose inner command reads it through a pipe with -F - is denied", () => {
  const root = makeRoot(FERPA_PROFILE);
  const command = "eval \"cat | gh pr comment 1 -F -\" <<'EOF'\n" + PAYLOAD + "\nEOF";
  assertDeniedBy(runHook("ferpa-disclosure-guard", root, command), root, "ferpa-disclosure.missing-party");
  assert.strictEqual(disclosures(root).length, 0);
});

test("[Missing party or interest | FERPA disclosure recordation | spec-hooks-compliance | FR-246] a heredoc on eval whose inner command reads `< student-record path` with -F - is denied", () => {
  const root = makeRoot(FERPA_PROFILE);
  const file = writeFile(root, "records/synthetic.txt", "synthetic roster\n");
  const command = "eval \"gh pr comment 1 -F - < " + file + "\" <<'EOF'\n" + MARKER + "\nEOF";
  assertDeniedBy(runHook("ferpa-disclosure-guard", root, command), root, "ferpa-disclosure.missing-party");
  assert.strictEqual(disclosures(root).length, 0);
});

["eval \"echo gh " + SID + "\"", "eval \"gh pr comment 1 --body 'Routine change " + MARKER + "'\""].forEach((command) => {
  test("[FR-246 | FERPA disclosure recordation | spec-hooks-compliance] `" + command + "` posts no education-record data and is allowed with no entry", () => {
    const root = makeRoot(FERPA_PROFILE);
    assertAllowed(runHook("ferpa-disclosure-guard", root, command));
    assert.strictEqual(disclosures(root).length, 0);
  });
});

// ---------------------------------------------------------------------------
// PR verdict guard (decision 20270101-10)
// ---------------------------------------------------------------------------

const VERDICT_POSTS = [
  ["eval \"gh pr review 1 --approve\"", "approve"],
  ["eval 'gh pr review 1 --approve'", "approve"],
  ["eval \"gh pr review 1 --request-changes\"", "request-changes"],
  ["eval \"gh pr review 1 --comment --body " + MARKER + "\"", "comment"],
  ["eval \"bkt pr approve 1\"", "approve"],
  ["eval \"bkt pr decline 1\"", "decline"],
  ["sudo eval \"gh pr review 1 --approve\"", "approve"],
  ["env eval \"gh pr review 1 --approve\"", "approve"],
  ["command eval \"gh pr review 1 --approve\"", "approve"],
  ["builtin eval \"gh pr review 1 --approve\"", "approve"],
  ["eval >/dev/null \"gh pr review 1 --approve\"", "approve"],
  [">/dev/null gh pr review 1 --approve", "approve"],
  [evalOf(evalOf("gh pr review 1 --approve")), "approve"],
  ["eval -- \"gh pr review 1 --approve\"", "approve"],
  ["echo ok && eval \"gh pr review 1 --approve\"", "approve"],
  ["eval gh pr review 1 --approve", "approve"],
];

function assertVerdictDenied(res) {
  assert.ok(isDeny(res), "expected a deny; got: " + res.stdout);
  assert.ok(/confirm/i.test(JSON.parse(res.stdout).hookSpecificOutput.permissionDecisionReason), res.stdout);
}

// A project root that holds a recorded confirmation for PR 1.
function confirmedRoot(verdict) {
  const root = makeRoot();
  store.recordConfirmation({ pr: 1, verdict: verdict, userMessageRef: "sess:1" }, { root: root });
  return root;
}

VERDICT_POSTS.forEach((row) => {
  test("[FR-214 | NFR-028 | decision 20270101-10] with no recorded confirmation, `" + row[0] + "` is denied", () => {
    assertVerdictDenied(runHook("pr-verdict-guard", makeRoot(), row[0]));
  });

  test("[FR-214 | decision 20270101-10] with a matching confirmation, `" + row[0] + "` is allowed", () => {
    assertAllowed(runHook("pr-verdict-guard", confirmedRoot(row[1]), row[0]));
  });
});

test("[FR-214 | NFR-028 | decision 20270101-10] a verdict post at a third level of quoted eval is denied with no confirmation", () => {
  const res = runHook("pr-verdict-guard", makeRoot(), evalOf(evalOf(evalOf("gh pr review 1 --approve"))));
  assert.ok(isDeny(res), "expected a deny; got: " + res.stdout);
});

test("[FR-214 | NFR-028 | spec-skills-pr-review | Approve inside a quoted eval is denied] a verdict post at a third level of quoted eval is denied as unreadable even with a matching confirmation", () => {
  const res = runHook("pr-verdict-guard", confirmedRoot("approve"), evalOf(evalOf(evalOf("gh pr review 1 --approve"))));
  assert.ok(isDeny(res), "expected a deny; got: " + res.stdout);
});

test("[FR-214 | decision 20270101-10] a confirmation for another PR or another verdict does not allow a quoted eval post", () => {
  const otherPr = makeRoot();
  store.recordConfirmation({ pr: 2, verdict: "approve", userMessageRef: "sess:1" }, { root: otherPr });
  assert.ok(isDeny(runHook("pr-verdict-guard", otherPr, "eval \"gh pr review 1 --approve\"")));
  assert.ok(isDeny(runHook("pr-verdict-guard", confirmedRoot("comment"), "eval \"gh pr review 1 --approve\"")));
});

[
  "eval \"echo gh pr review 1 --approve\"",
  "eval \"gh pr view 1 --json " + MARKER + "\"",
  "echo " + MARKER + " && eval \"$X\"",
  "echo " + MARKER + " && eval",
  evalOf(evalOf(evalOf("echo " + MARKER))),
].forEach((command) => {
  test("[FR-214 | decision 20270101-10] `" + command + "` is not a verdict post and is allowed", () => {
    assertAllowed(runHook("pr-verdict-guard", makeRoot(), command));
  });
});

test("[FR-214 | NFR-028 | decision 20270101-10] a quoted eval word that holds a redirection and the program name, followed by `pr review 1 --approve`, is denied", () => {
  assertVerdictDenied(runHook("pr-verdict-guard", makeRoot(), "eval '>/tmp/a;gh' pr review 1 --approve"));
});

test("[NFR-028 | FR-214 | decision 20270101-10] a quoted eval verdict post is in the fail-closed class", () => {
  assert.strictEqual(verdictGuard.guardedClass({ tool_name: "Bash", tool_input: { command: "eval \"gh pr review 1 --approve\"" } }), true);
});

// ---------------------------------------------------------------------------
// Redirections and assignments in front of the command, for all three guards
// ---------------------------------------------------------------------------

// Each form wraps one command that holds double quotes at most. The third value marks a form past the nesting limit,
// where no confirmation allows the post.
const PREFIXED_FORMS = [
  ["a redirection inside the quoted string", (c) => "eval '>/dev/null " + c + "'", false],
  ["a stderr redirection inside the quoted string", (c) => "eval '2>/dev/null " + c + "'", false],
  ["an input redirection inside the quoted string", (c) => "eval '< f " + c + "'", false],
  ["a redirection inside the string at the third level", (c) => evalOf(evalOf(evalOf(">/dev/null " + c))), true],
  ["an assignment then a redirection", (c) => "GH_TOKEN=x >/dev/null " + c, false],
  ["command then a redirection", (c) => "command >/dev/null " + c, false],
  ["builtin, a redirection, then eval", (c) => "builtin >/dev/null " + evalOf(c), false],
  ["a third-level quoted string that starts with an assignment", (c) => evalOf(evalOf(evalOf("GH_TOKEN=x " + c))), true],
];

PREFIXED_FORMS.forEach((form) => {
  test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233] " + form[0] + ": a post with a PHI body is denied", () => {
    const root = makeRoot(PHI_PROFILE);
    const command = form[1]("gh pr comment 1 --body \"" + MRN + "\"");
    assertDeniedBy(runHook("phi-outbound-guard", root, command), root, "phi-outbound.pattern.mrn");
  });

  test("[Missing party or interest | FERPA disclosure recordation | spec-hooks-compliance | FR-246] " + form[0] + ": a post with education-record data and no declaration is denied", () => {
    const root = makeRoot(FERPA_PROFILE);
    const command = form[1]("gh pr comment 1 --body \"" + PAYLOAD + "\"");
    assertDeniedBy(runHook("ferpa-disclosure-guard", root, command), root, "ferpa-disclosure.missing-party");
    assert.strictEqual(disclosures(root).length, 0);
  });

  test("[FR-214 | NFR-028 | decision 20270101-10] " + form[0] + ": a verdict post with no confirmation is denied", () => {
    assertVerdictDenied(runHook("pr-verdict-guard", makeRoot(), form[1]("gh pr review 1 --approve")));
  });

  if (!form[2]) {
    test("[FR-214 | decision 20270101-10] " + form[0] + ": a verdict post with a matching confirmation is allowed", () => {
      assertAllowed(runHook("pr-verdict-guard", confirmedRoot("approve"), form[1]("gh pr review 1 --approve")));
    });
  }

  test("[Clean payload | PHI outbound guard | FR-233 | FR-246 | FR-214] " + form[0] + ": a command that is not a post is allowed by all three guards", () => {
    assertAllowed(runHook("phi-outbound-guard", makeRoot(PHI_PROFILE), form[1]("echo " + MRN)));
    const root = makeRoot(FERPA_PROFILE);
    assertAllowed(runHook("ferpa-disclosure-guard", root, form[1]("echo " + SID)));
    assert.strictEqual(disclosures(root).length, 0);
    assertAllowed(runHook("pr-verdict-guard", makeRoot(), form[1]("echo " + MARKER)));
  });
});

// ---------------------------------------------------------------------------
// A redirection beside the body options (decision 20270101-11), PHI and FERPA
// ---------------------------------------------------------------------------

// `build(root, text)` returns a post of `text`. Body files are written under outbox/, which no data class tags.
function bodyFile(root, name, text) {
  return writeFile(root, "outbox/" + name, text);
}

const REDIRECTED_POSTS = [
  ["2>&1 before --body", (root, t) => "gh pr comment 1 2>&1 --body \"" + t + "\""],
  ["bkt: 2>&1 before --text", (root, t) => "bkt pr comment 1 2>&1 --text \"" + t + "\""],
  ["--body-file with >log attached", (root, t) => "gh pr comment 1 --body-file " + bodyFile(root, "f.txt", t) + ">log"],
  ["-F with >log attached", (root, t) => "gh pr comment 1 -F " + bodyFile(root, "f.txt", t) + ">log"],
  [
    "gh api inline comment: --input with >log attached",
    (root, t) => "gh api repos/o/r/pulls/1/comments --method POST --input " + bodyFile(root, "req.json", JSON.stringify({ body: t })) + ">log",
  ],
];

const REDIRECTED_FORMS = REDIRECTED_POSTS.concat(
  REDIRECTED_POSTS.map((row) => [row[0] + ", inside eval", (root, t) => evalOf(row[1](root, t))])
).concat([
  ["--body-file with a quoted filename that holds >", (root, t) => "gh pr comment 1 --body-file \"" + bodyFile(root, "a>b.txt", t) + "\""],
  // Not repeated inside eval: the heredoc belongs outside any quoted string.
  ["-F - with >log attached and a heredoc", (root, t) => "gh pr comment 1 -F ->log <<'EOF'\n" + t + "\nEOF"],
]);

REDIRECTED_FORMS.forEach((form) => {
  test("[AC-1 | PHI outbound guard | spec-hooks-compliance | FR-233 | decision 20270101-11] " + form[0] + ": a PHI payload is denied", () => {
    const root = makeRoot(PHI_PROFILE);
    const command = form[1](root, "Patient " + MRN);
    assertDeniedBy(runHook("phi-outbound-guard", root, command), root, "phi-outbound.pattern.mrn");
  });

  test("[Clean payload | PHI outbound guard | spec-hooks-compliance | FR-233 | decision 20270101-11] " + form[0] + ": clean text is allowed", () => {
    const root = makeRoot(PHI_PROFILE);
    assertAllowed(runHook("phi-outbound-guard", root, form[1](root, "Routine change " + MARKER)));
  });

  test("[Missing party or interest | FERPA disclosure recordation | spec-hooks-compliance | FR-246 | decision 20270101-11] " + form[0] + ": education-record data with no declaration is denied", () => {
    const root = makeRoot(FERPA_PROFILE);
    const command = form[1](root, PAYLOAD);
    assertDeniedBy(runHook("ferpa-disclosure-guard", root, command), root, "ferpa-disclosure.missing-party");
    assert.strictEqual(disclosures(root).length, 0);
  });

  test("[FR-246 | FERPA disclosure recordation | spec-hooks-compliance | decision 20270101-11] " + form[0] + ": clean text is allowed with no entry", () => {
    const root = makeRoot(FERPA_PROFILE);
    assertAllowed(runHook("ferpa-disclosure-guard", root, form[1](root, "Routine change " + MARKER)));
    assert.strictEqual(disclosures(root).length, 0);
  });
});
