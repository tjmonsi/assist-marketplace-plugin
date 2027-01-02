// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box regression tests for the write bar: plugins/assist-plugin/hooks/impl/fsa-write-bar.js
// (`evaluate(input, options)`).
//
// Source: specs/spec-hooks-fsa-write-bar.md, Requirement "Shell write path to protected paths" (REQ-SH, cited without a
// Scenario index). The spec has no SPEC-NNN id, so it is cited by file name. The option spellings and the arithmetic
// commands below are regression cases for the last fix of code gate 5b.
// Task plan: docs/task-plans/task-plan-run-context-20270101-190627.md.
//
// Every command below is inert text handed to the hook in `tool_input.command`. No test runs one.
//
// Run: node --test tests/hooks/fsa-write-bar-shell-option.test.js

"use strict";

const { describe, test, after } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const bar = require(path.join(fx.PLUGIN, "hooks", "impl", "fsa-write-bar.js"));

// A real project root that holds only .git.
const ROOT = fx.tempRoot("writebar-opt-");

after(() => {
  fx.cleanup();
});

const SUB = { agent_id: "agent-generalpurpose-1", agent_type: "general-purpose" };

function bash(command) {
  return Object.assign(
    { hook_event_name: "PreToolUse", session_id: "sess-1", tool_name: "Bash", tool_input: { command: command }, cwd: ROOT },
    SUB
  );
}

function evaluate(input) {
  return bar.evaluate(input, { roots: [ROOT], findGitRoot: () => ROOT });
}

function denied(result) {
  return result !== null && result !== undefined && result.deny === true;
}

function text(result) {
  return result === null || result === undefined ? "" : JSON.stringify(result);
}

// One test per command, each under the same traceability tag.
function denies(tag, commands) {
  commands.forEach((command) => {
    test(tag + " denies: " + JSON.stringify(command), () => {
      const result = evaluate(bash(command));
      assert.ok(denied(result), "expected deny for: " + JSON.stringify(command) + " -> " + text(result).slice(0, 400));
    });
  });
}

function allows(tag, commands) {
  commands.forEach((command) => {
    test(tag + " allows: " + JSON.stringify(command), () => {
      const result = evaluate(bash(command));
      assert.ok(!denied(result), "expected allow for: " + JSON.stringify(command) + " -> " + text(result).slice(0, 400));
    });
  });
}

// Single-dash long options, attached option values, and `-o name` before the command string.
describe("REQ-SH: a shell option spelled with one dash before the command string", () => {
  const WRITE = " 'echo x > DECISIONS.md'";

  denies(
    "[REQ-SH | FR-223]",
    [
      "bash -login -c",
      "bash -noprofile -c",
      "bash -verbose -c",
      "bash -posix -c",
      "bash -rcfile /tmp/rc -c",
      "zsh -oextendedglob -c",
      "bash -o pipefail -c",
    ].map((prefix) => prefix + WRITE)
  );

  allows("[REQ-SH | FR-223]", ["bash -login -c 'cat DECISIONS.md'"]);
});

// A line count inside $(( )) is a read; only a redirection onto the protected name writes it.
describe("REQ-SH: a read inside an arithmetic expansion", () => {
  const COUNT = "echo $(( $(wc -l < DECISIONS.md) + 1 ))";

  allows("[REQ-SH | FR-223]", ['for f in docs/*.md; do total=$((total + $(wc -l < "$f"))); done; echo $total', COUNT]);

  denies("[REQ-SH | FR-223]", [COUNT + " > DECISIONS.md"]);
});
