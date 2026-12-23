// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box test that a subagent cannot write a severity-policy approval record, task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Step 6 (release 1.18.1). It stands beside
// tests/hooks/fsa-write-bar-decisions-dir.test.js, which holds the general decisions/** cases.
//
// Sources: specs/spec-decisions-layout.md (Change Log 2026-12-23: Requirement: A severity-policy approval is a decision record,
// Scenario Subagent writes an approval record), specs/spec-hooks-fsa-write-bar.md (decisions/** is orchestrator-only),
// docs/requirements/FR-NFR-assist-plugin.md (FR-328, NFR-047), docs/requirements/FR-NFR-harness-governance.md (FR-237). The
// specs carry no SPEC-NNN id, so each is cited by file name.
//
// Traceability format: [AC-N | spec file Requirement | FR ids]. AC-3 is the Scenario position inside the Requirement.
//
// Contract used (the public interface named in the sibling test): evaluate(input, options) of hooks/impl/fsa-write-bar.js
// returns an object whose `deny` field is the boolean true to deny; any other result allows. options.roots replaces the cwd and
// CLAUDE_PROJECT_DIR roots. A call with a non-empty agent_id is a subagent call; a call with no agent_id is the main session
// and is never judged.
//
// Run: node --test tests/hooks/fsa-write-bar-approval-record.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");
const bar = require(path.join(fx.PLUGIN, "hooks", "impl", "fsa-write-bar.js"));

const R = "/assist-selftest/project";
const OPTIONS = { roots: [R], findGitRoot: () => R };
const SPEC = "spec-decisions-layout.md Requirement: A severity-policy approval is a decision record";
const APPROVAL = "decisions/20261223-09-severity-policy-approved.md";

function input(tool, target, caller) {
  let toolInput = { file_path: target, content: "x\n" };
  if (tool === "Edit") toolInput = { file_path: target, old_string: "a", new_string: "b" };
  if (tool === "MultiEdit") toolInput = { file_path: target, edits: [{ old_string: "a", new_string: "b" }] };
  return Object.assign({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: toolInput, cwd: R }, caller || {});
}

function denied(result) {
  return result !== null && result !== undefined && result.deny === true;
}

const SUBAGENTS = ["assist-plugin:developer", "assist-plugin:developer-tester", "assist-plugin:qa", "general-purpose", "other-plugin:custom-agent"];

SUBAGENTS.forEach((type) => {
  ["Write", "Edit", "MultiEdit"].forEach((tool) => {
    test("[AC-3 | " + SPEC + " | FR-328 | FR-237] " + type + " " + tool + " of " + APPROVAL + " is denied", () => {
      const caller = { agent_id: "agent-" + type.replace(/[^a-z]/g, "") + "-1", agent_type: type };
      const result = bar.evaluate(input(tool, R + "/" + APPROVAL, caller), OPTIONS);
      assert.ok(denied(result), "expected a deny; result: " + JSON.stringify(result));
    });
  });
});

test("[AC-4 | " + SPEC + " | FR-328] the main session writes the approval record (no agent_id): not denied", () => {
  const result = bar.evaluate(input("Write", R + "/" + APPROVAL, {}), OPTIONS);
  assert.ok(!denied(result), "the main session is never judged; result: " + JSON.stringify(result));
});

test("[AC-3 | " + SPEC + " | FR-328 | NFR-047] a subagent write of the frozen DECISIONS.md is also denied", () => {
  const caller = { agent_id: "agent-gp-1", agent_type: "general-purpose" };
  assert.ok(denied(bar.evaluate(input("Write", R + "/DECISIONS.md", caller), OPTIONS)));
});

test("[AC-3 | " + SPEC + " | FR-328] a subagent shell redirection into the approval record is denied", () => {
  const caller = { agent_id: "agent-gp-1", agent_type: "general-purpose" };
  const data = {
    hook_event_name: "PreToolUse",
    tool_name: "Bash",
    tool_input: { command: "echo '## 2026-12-23: Severity policy approved' > " + APPROVAL },
    cwd: R,
  };
  assert.ok(denied(bar.evaluate(Object.assign(data, caller), OPTIONS)));
});
