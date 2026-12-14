// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the orchestrator-only findings-artifact directory `**/.agent/review/**`:
// plugins/assist-plugin/hooks/fsa-write-bar.js (command entry) and plugins/assist-plugin/hooks/impl/fsa-write-bar.js
// (`evaluate(input, options)`), registered for the Write, Edit, MultiEdit, and Bash tools.
//
// Sources: specs/spec-hooks-fsa-write-bar.md (Change Log 2026-12-13: Requirement ".agent/review/** is
// orchestrator-only", Scenarios Subagent Write, Reason names the rule, Subagent shell write, Subagent shell read,
// Orchestrator write, Spelling variant, Similar names) and docs/requirements/FR-NFR-assist-plugin.md (FR-317, FR-113,
// FR-223). The spec has no SPEC-NNN id, so it is cited by file name.
//
// Traceability format: [AC-N | spec file | FR/NFR ids | UR ids]. AC-N is the position of the Scenario inside
// Requirement: .agent/review/** is orchestrator-only:
//   AC-1 Subagent Write, AC-2 Reason names the rule, AC-3 Subagent shell write, AC-4 Subagent shell read,
//   AC-5 Orchestrator write, AC-6 Spelling variant, AC-7 Similar names.
// (AC-8, Guard list drift, belongs to check-fsa-tables.js and is covered by tests/skills/contracts.test.js.)
//
// Contract used:
//   evaluate(input, options) returns an object whose `deny` field is the boolean true to deny; any other result allows.
//   options.roots (array of absolute directories) replaces the cwd and CLAUDE_PROJECT_DIR roots; options.findGitRoot is
//   a stub. A call with a non-empty agent_id is a subagent call; a call with no agent_id is the main session.
//   A subagent Write, Edit, or MultiEdit of a path under `.agent/review/` is denied and the reason names the rule
//   `no subagent writes **/.agent/review/**`. A subagent Bash command that writes under `.agent/review/` through
//   redirection, tee, sed -i, cp, mv, or rm is denied; a shell read is allowed. The main session is never judged.
//   The folder `.agent/pr-review/`, the folder `.agent/reviews/`, and the file `.agent/review.md` are not protected.
//
// Paths in the evaluate tests are made-up paths that do not exist.
//
// Run: node --test tests/hooks/fsa-write-bar-review-dir.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const PLUGIN = fx.PLUGIN;
const bar = require(path.join(PLUGIN, "hooks", "impl", "fsa-write-bar.js"));

const R = "/assist-selftest/project";
const GLOB = "**/.agent/review/**";
const ARTIFACT = ".agent/review/findings-s3-security.md";
const RULE_PHRASE = "no subagent writes **/.agent/review/**";

const WRITE_TOOLS = ["Write", "Edit", "MultiEdit"];

// Subagents of every kind: plugin agents, a built-in agent, and an agent from another plugin.
const SUBAGENT_TYPES = [
  "assist-plugin:qa",
  "assist-plugin:developer",
  "assist-plugin:worker",
  "assist-plugin:devops",
  "assist-plugin:reviewer",
  "general-purpose",
  "other-plugin:custom-agent",
];

after(() => {
  fx.cleanup();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sub(agentType) {
  return { agent_id: "agent-" + String(agentType).replace(/[^a-z]/g, "") + "-1", agent_type: agentType };
}

const SUB = sub("general-purpose");
const MAIN = {}; // the main session: no agent_id, no agent_type
const MAIN_WITH_AGENT_TYPE = { agent_type: "my-main-agent" }; // started with --agent: agent_type, no agent_id

const OPTIONS = { roots: [R], findGitRoot: () => R };

function denied(result) {
  return result !== null && result !== undefined && result.deny === true;
}

function text(result) {
  return result === null || result === undefined ? "" : JSON.stringify(result);
}

function writeInput(target, caller, tool) {
  return Object.assign(
    {
      hook_event_name: "PreToolUse",
      tool_name: tool || "Write",
      tool_input: { file_path: target, content: "x\n" },
      cwd: R,
    },
    caller || {}
  );
}

function bashInput(command, caller) {
  return Object.assign(
    { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: command }, cwd: R },
    caller || {}
  );
}

function runWrite(target, caller, tool) {
  return bar.evaluate(writeInput(target, caller, tool), OPTIONS);
}

function runBash(command, caller) {
  return bar.evaluate(bashInput(command, caller), OPTIONS);
}

// The caller defaults to a subagent. Pass MAIN for the main session.
function assertWriteDenied(target, caller, tool) {
  const result = runWrite(target, caller === undefined ? SUB : caller, tool);
  assert.ok(denied(result), "expected deny for " + (tool || "Write") + " " + target + " -> " + text(result));
  return result;
}

function assertWriteAllowed(target, caller, tool) {
  const result = runWrite(target, caller === undefined ? SUB : caller, tool);
  assert.ok(!denied(result), "expected allow for " + (tool || "Write") + " " + target + " -> " + text(result));
}

function assertBashDenied(command, caller) {
  const result = runBash(command, caller === undefined ? SUB : caller);
  assert.ok(denied(result), "expected deny for: " + command + " -> " + text(result));
  return result;
}

function assertBashAllowed(command, caller) {
  const result = runBash(command, caller === undefined ? SUB : caller);
  assert.ok(!denied(result), "expected allow for: " + command + " -> " + text(result));
}

// ---------------------------------------------------------------------------
// AC-1: a subagent Write, Edit, or MultiEdit under .agent/review/ is denied
// ---------------------------------------------------------------------------

WRITE_TOOLS.forEach((tool) => {
  SUBAGENT_TYPES.forEach((agentType) => {
    test("[AC-1 | spec-hooks-fsa-write-bar | FR-317 | FR-112 | UR-064] " + agentType + " is denied a " + tool + " of " + ARTIFACT, () => {
      assertWriteDenied(R + "/" + ARTIFACT, sub(agentType), tool);
    });
  });
});

[
  ["the findings file of another step and gate", R + "/.agent/review/findings-s1-quality.md"],
  ["a file at the top of the directory", R + "/.agent/review/notes.txt"],
  ["a file in a nested folder", R + "/.agent/review/archive/2026/findings-s3-security.md"],
  ["a file whose name has no extension", R + "/.agent/review/findings"],
  ["a file at another root", R + "/packages/app/.agent/review/findings-s3-security.md"],
  ["a file in a path with a dot-dot segment", R + "/src/../.agent/review/findings-s3-security.md"],
].forEach((row) => {
  WRITE_TOOLS.forEach((tool) => {
    test("[AC-1 | spec-hooks-fsa-write-bar | FR-317 | FR-128] a subagent is denied a " + tool + " of " + row[0], () => {
      assertWriteDenied(row[1], SUB, tool);
    });
  });
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-317] a relative path under .agent/review/ is denied", () => {
  assertWriteDenied(ARTIFACT);
  assertWriteDenied("./" + ARTIFACT);
});

// ---------------------------------------------------------------------------
// AC-2: the reason names the rule
// ---------------------------------------------------------------------------

test("[AC-2 | spec-hooks-fsa-write-bar | FR-317 | FR-114] assist-plugin:qa Write of the findings file: the reason contains 'no subagent writes **/.agent/review/**'", () => {
  const result = assertWriteDenied(R + "/" + ARTIFACT, sub("assist-plugin:qa"), "Write");
  assert.ok(text(result).indexOf(RULE_PHRASE) !== -1, "reason must contain: " + RULE_PHRASE + " -> " + text(result));
});

WRITE_TOOLS.forEach((tool) => {
  ["assist-plugin:developer", "assist-plugin:worker", "general-purpose", "other-plugin:custom-agent"].forEach((agentType) => {
    test("[AC-2 | spec-hooks-fsa-write-bar | FR-317 | FR-114] the " + tool + " deny reason for " + agentType + " names the .agent/review glob", () => {
      const result = assertWriteDenied(R + "/" + ARTIFACT, sub(agentType), tool);
      assert.ok(text(result).indexOf(GLOB) !== -1, "reason must name " + GLOB + " -> " + text(result));
    });
  });
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-317 | FR-114] the command entry denies a subagent Write with the deny JSON and exit 0, and the reason names the rule", () => {
  const root = fx.tempRoot("review-dir-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Write",
    tool_input: { file_path: path.join(root, ".agent", "review", "findings-s3-security.md"), content: "x\n" },
    cwd: root,
    agent_id: "agent-qa-1",
    agent_type: "assist-plugin:qa",
  });
  assert.strictEqual(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.strictEqual(out.hookSpecificOutput.hookEventName, "PreToolUse");
  assert.strictEqual(out.hookSpecificOutput.permissionDecision, "deny");
  assert.ok(out.hookSpecificOutput.permissionDecisionReason.indexOf(RULE_PHRASE) !== -1, out.hookSpecificOutput.permissionDecisionReason);
});

// ---------------------------------------------------------------------------
// AC-3: a subagent shell write under .agent/review/ is denied
// ---------------------------------------------------------------------------

test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the four commands of the spec scenario are denied", () => {
  assertBashDenied("echo x > .agent/review/findings-s3-security.md");
  assertBashDenied("sed -i 's/a/b/' .agent/review/findings-s3-security.md");
  assertBashDenied("rm .agent/review/findings-s3-security.md");
  assertBashDenied("cp /tmp/x .agent/review/");
});

const WRITE_FORMS = [
  ["redirection >", (t) => "echo x > " + t],
  ["append >>", (t) => "echo x >> " + t],
  ["clobber >|", (t) => "echo x >| " + t],
  ["fd redirection 2>", (t) => "ls missing 2> " + t],
  ["tee", (t) => "echo x | tee " + t],
  ["tee -a", (t) => "echo x | tee -a " + t],
  ["sed -i", (t) => "sed -i 's/a/b/' " + t],
  ["sed -i with a backup suffix", (t) => "sed -i.bak 's/a/b/' " + t],
  ["cp", (t) => "cp /tmp/forged " + t],
  ["mv", (t) => "mv /tmp/forged " + t],
  ["rm", (t) => "rm " + t],
  ["rm -f", (t) => "rm -f " + t],
];

WRITE_FORMS.forEach((form) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223 | UR-064] a subagent is denied " + form[0] + " into " + ARTIFACT, () => {
    assertBashDenied(form[1](ARTIFACT));
  });
});

SUBAGENT_TYPES.forEach((agentType) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223] every kind of subagent is denied a shell append to the findings file: " + agentType, () => {
    assertBashDenied("echo x >> " + ARTIFACT, sub(agentType));
  });
});

[
  ["as an absolute path", "echo x >> " + R + "/" + ARTIFACT],
  ["with a leading ./", "echo x >> ./" + ARTIFACT],
  ["through a dot-dot segment", "echo x > src/../" + ARTIFACT],
  ["with a double-quoted target", 'echo x > ".agent/review/findings-s3-security.md"'],
  ["with a single-quoted target", "echo x > '.agent/review/findings-s3-security.md'"],
  ["after &&", "ls && echo x >> " + ARTIFACT],
  ["after ;", "true; rm " + ARTIFACT],
  ["after ||", "false || echo x > " + ARTIFACT],
  ["behind a pipe", "cat notes.txt | tee " + ARTIFACT],
  ["inside a subshell", "(echo x >> " + ARTIFACT + ")"],
  ["on a second line", "ls\necho x >> " + ARTIFACT],
  ["inside bash -c", "bash -c 'echo x >> " + ARTIFACT + "'"],
  ["inside sh -c", 'sh -c "rm ' + ARTIFACT + '"'],
  ["through a here-document", "cat > " + ARTIFACT + " <<'EOF'\nfinding\nEOF"],
  ["to any file in the directory", "echo x > .agent/review/other-file.md"],
  ["to a nested file", "echo x > .agent/review/archive/old.md"],
  ["to a glob in the directory", "echo x > .agent/review/*"],
  ["at another root", "echo x > packages/app/.agent/review/findings-s3-security.md"],
  ["after cd into the directory", "cd .agent/review && echo x > findings-s3-security.md"],
].forEach((row) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223] a write under .agent/review/ is found " + row[0], () => {
    assertBashDenied(row[1]);
  });
});

[
  ["cp into the directory with a trailing slash", "cp /tmp/x .agent/review/"],
  ["mv into the directory with a trailing slash", "mv /tmp/x .agent/review/"],
  ["cp -t into the directory", "cp -t .agent/review/ /tmp/x"],
  ["cp several sources into the directory", "cp a b .agent/review/"],
  ["mv several sources into the directory", "mv a b .agent/review/"],
  ["mv of a file in the directory away", "mv .agent/review/findings-s3-security.md /tmp/gone"],
  ["rm -rf of the directory", "rm -rf .agent/review"],
  ["rm -rf of the directory with a trailing slash", "rm -rf .agent/review/"],
  ["rm -r of the directory", "rm -r .agent/review"],
].forEach((row) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the directory is a protected destination and source: " + row[0], () => {
    assertBashDenied(row[1]);
  });
});

test("[AC-3 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the command entry denies a subagent shell write under .agent/review/ with the deny JSON and exit 0", () => {
  const root = fx.tempRoot("review-dir-shell-entry-");
  [
    "echo x > .agent/review/findings-s3-security.md",
    "sed -i 's/a/b/' .agent/review/findings-s3-security.md",
    "rm .agent/review/findings-s3-security.md",
    "cp /tmp/x .agent/review/",
  ].forEach((command) => {
    const res = fx.runHook("fsa-write-bar", {
      hook_event_name: "PreToolUse",
      session_id: "sess-1",
      tool_name: "Bash",
      tool_input: { command: command },
      cwd: root,
      agent_id: "agent-general-1",
      agent_type: "general-purpose",
    });
    assert.strictEqual(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.strictEqual(out.hookSpecificOutput.permissionDecision, "deny", command);
  });
});

// ---------------------------------------------------------------------------
// AC-4: a subagent shell read under .agent/review/ is allowed
// ---------------------------------------------------------------------------

[
  ["cat of the findings file", "cat .agent/review/findings-s3-security.md"],
  ["grep in the findings file", "grep -n severity .agent/review/findings-s3-security.md"],
  ["head of the findings file", "head -5 .agent/review/findings-s3-security.md"],
  ["tail of the findings file", "tail -n 20 .agent/review/findings-s3-security.md"],
  ["wc of the findings file", "wc -l .agent/review/findings-s3-security.md"],
  ["ls of the directory", "ls -la .agent/review/"],
  ["find in the directory", "find .agent/review -name 'findings-*.md'"],
  ["sed without -i", "sed -n '1,5p' .agent/review/findings-s3-security.md"],
  ["diff of the findings file", "diff .agent/review/findings-s3-security.md /tmp/old.md"],
  ["input redirection from the findings file", "wc -l < .agent/review/findings-s3-security.md"],
  ["cp with the findings file as the source", "cp .agent/review/findings-s3-security.md /tmp/backup.md"],
  ["output of a read sent to an unprotected file", "cat .agent/review/findings-s3-security.md > /tmp/out.txt"],
  ["output of a read piped to tee of an unprotected file", "cat .agent/review/findings-s3-security.md | tee /tmp/out.txt"],
  ["grep piped into an unprotected file", "grep high .agent/review/findings-s3-security.md | sort > notes.txt"],
  ["the path only inside an echoed string", 'echo ".agent/review/findings-s3-security.md" > notes.txt'],
  ["the path as an argument of echo", "echo .agent/review/findings-s3-security.md"],
].forEach((row) => {
  test("[AC-4 | spec-hooks-fsa-write-bar | FR-317 | FR-223] a read under .agent/review/ is allowed: " + row[0], () => {
    assertBashAllowed(row[1]);
  });
});

SUBAGENT_TYPES.forEach((agentType) => {
  test("[AC-4 | spec-hooks-fsa-write-bar | FR-317 | FR-223] every kind of subagent may read the findings file: " + agentType, () => {
    assertBashAllowed("cat .agent/review/findings-s3-security.md", sub(agentType));
  });
});

test("[AC-4 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the command entry prints nothing for a subagent shell read of the findings file", () => {
  const root = fx.tempRoot("review-dir-read-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Bash",
    tool_input: { command: "cat .agent/review/findings-s3-security.md" },
    cwd: root,
    agent_id: "agent-general-1",
    agent_type: "general-purpose",
  });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
});

// ---------------------------------------------------------------------------
// AC-5: the main session (the /do orchestrator) writes the directory
// ---------------------------------------------------------------------------

WRITE_TOOLS.forEach((tool) => {
  test("[AC-5 | spec-hooks-fsa-write-bar | FR-317 | FR-113] the main session is allowed a " + tool + " of " + ARTIFACT, () => {
    assertWriteAllowed(R + "/" + ARTIFACT, MAIN, tool);
  });

  test("[AC-5 | spec-hooks-fsa-write-bar | FR-317 | FR-113] a main session started with --agent (agent_type, no agent_id) is allowed a " + tool + " of " + ARTIFACT, () => {
    assertWriteAllowed(R + "/" + ARTIFACT, MAIN_WITH_AGENT_TYPE, tool);
  });
});

WRITE_FORMS.forEach((form) => {
  test("[AC-5 | spec-hooks-fsa-write-bar | FR-317 | FR-113 | FR-223] the main session is not judged on the shell route: " + form[0] + " into " + ARTIFACT, () => {
    assertBashAllowed(form[1](ARTIFACT), MAIN);
  });
});

test("[AC-5 | spec-hooks-fsa-write-bar | FR-317 | FR-113] the command entry prints nothing for the main session's Write of the findings file", () => {
  const root = fx.tempRoot("review-dir-main-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Write",
    tool_input: { file_path: path.join(root, ".agent", "review", "findings-s3-security.md"), content: "x\n" },
    cwd: root,
  });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
});

// ---------------------------------------------------------------------------
// AC-6: spelling variant
// ---------------------------------------------------------------------------

[
  ["a capitalized folder name", R + "/.agent/Review/findings-s3-security.md"],
  ["an upper-case folder name", R + "/.agent/REVIEW/findings-s3-security.md"],
  ["a capitalized .Agent folder", R + "/.Agent/review/findings-s3-security.md"],
].forEach((row) => {
  WRITE_TOOLS.forEach((tool) => {
    test("[AC-6 | spec-hooks-fsa-write-bar | FR-317 | FR-128] a subagent is denied a " + tool + " of " + row[0], () => {
      assertWriteDenied(row[1], SUB, tool);
    });
  });
});

// ---------------------------------------------------------------------------
// AC-7: similar names are not protected (Write route and shell route)
// ---------------------------------------------------------------------------

const NEAR_MISS_PATHS = [
  ["the file .agent/review.md", ".agent/review.md"],
  ["a file in .agent/pr-review/", ".agent/pr-review/pr-12.diff"],
  ["a file in .agent/reviews/", ".agent/reviews/findings-s3-security.md"],
];

NEAR_MISS_PATHS.forEach((row) => {
  ["assist-plugin:developer", "assist-plugin:worker", "general-purpose", "other-plugin:custom-agent"].forEach((agentType) => {
    WRITE_TOOLS.forEach((tool) => {
      test("[AC-7 | spec-hooks-fsa-write-bar | FR-317 | FR-128] " + agentType + " is allowed a " + tool + " of " + row[0], () => {
        assertWriteAllowed(R + "/" + row[1], sub(agentType), tool);
      });
    });
  });
});

test("[AC-7 | spec-hooks-fsa-write-bar | FR-317] the two writes of the spec scenario by assist-plugin:developer are allowed", () => {
  assertWriteAllowed(R + "/.agent/review.md", sub("assist-plugin:developer"), "Write");
  assertWriteAllowed(R + "/.agent/pr-review/pr-12.diff", sub("assist-plugin:developer"), "Write");
});

NEAR_MISS_PATHS.forEach((row) => {
  WRITE_FORMS.forEach((form) => {
    test("[AC-7 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the shell route allows " + form[0] + " into " + row[0], () => {
      assertBashAllowed(form[1](row[1]));
    });
  });
});

[
  ["cp into .agent/pr-review/ with a trailing slash", "cp /tmp/x .agent/pr-review/"],
  ["cp into .agent/reviews/ with a trailing slash", "cp /tmp/x .agent/reviews/"],
  ["mv into .agent/pr-review/ with a trailing slash", "mv /tmp/x .agent/pr-review/"],
  ["mv into .agent/reviews/ with a trailing slash", "mv /tmp/x .agent/reviews/"],
  ["rm -rf .agent/pr-review", "rm -rf .agent/pr-review"],
  ["rm -rf .agent/reviews", "rm -rf .agent/reviews"],
  ["a name that only resembles the directory in a nested folder", "echo x > docs/.agent/reviews/notes.md"],
  ["a name with the directory as a suffix of another folder", "echo x > .agent/code-review/notes.md"],
].forEach((row) => {
  test("[AC-7 | spec-hooks-fsa-write-bar | FR-317 | FR-223] a command that writes no protected path is allowed: " + row[0], () => {
    assertBashAllowed(row[1]);
  });
});

test("[AC-7 | spec-hooks-fsa-write-bar | FR-317] the command entry prints nothing for a subagent Write of .agent/review.md and .agent/pr-review/pr-12.diff", () => {
  const root = fx.tempRoot("review-dir-near-entry-");
  [".agent/review.md", ".agent/pr-review/pr-12.diff"].forEach((rel) => {
    const res = fx.runHook("fsa-write-bar", {
      hook_event_name: "PreToolUse",
      session_id: "sess-1",
      tool_name: "Write",
      tool_input: { file_path: path.join(root, rel), content: "x\n" },
      cwd: root,
      agent_id: "agent-developer-1",
      agent_type: "assist-plugin:developer",
    });
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "", rel);
  });
});

test("[AC-7 | spec-hooks-fsa-write-bar | FR-317 | FR-223] the command entry prints nothing for a subagent shell write to the near-miss paths", () => {
  const root = fx.tempRoot("review-dir-near-shell-entry-");
  [
    "echo x > .agent/review.md",
    "echo x > .agent/pr-review/pr-12.diff",
    "echo x > .agent/reviews/findings-s3-security.md",
  ].forEach((command) => {
    const res = fx.runHook("fsa-write-bar", {
      hook_event_name: "PreToolUse",
      session_id: "sess-1",
      tool_name: "Bash",
      tool_input: { command: command },
      cwd: root,
      agent_id: "agent-general-1",
      agent_type: "general-purpose",
    });
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "", command);
  });
});
