// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for two 2026-12-13 changes of the fsa-write-bar hook:
//   1. the orchestrator-only decisions directory `decisions/**` (FR-328), and
//   2. the task-planner Edit scope, `docs/task-plans/task-plan-*.md` for Edit as for Write (FR-319).
// Entry points: plugins/assist-plugin/hooks/fsa-write-bar.js (command entry) and
// plugins/assist-plugin/hooks/impl/fsa-write-bar.js (`evaluate(input, options)`), registered for the Write, Edit,
// MultiEdit, NotebookEdit, and Bash tools.
//
// Sources: specs/spec-hooks-fsa-write-bar.md (Change Log 2026-12-13: ADDED Requirement "decisions/** is
// orchestrator-only", MODIFIED Requirement "Task-planner write scope in docs/task-plans/") and
// docs/requirements/FR-NFR-assist-plugin.md (FR-328, FR-319, FR-110, FR-186, FR-112, FR-113, FR-223).
// The spec has no SPEC-NNN id, so it is cited by file name.
//
// Traceability format: [AC-N | spec file | FR/NFR ids | UR ids]. AC-N is the position of the Scenario inside its
// Requirement:
//   Requirement: decisions/** is orchestrator-only
//     AC-1 Subagent Write, AC-2 Subagent shell write, AC-3 Subagent shell read, AC-4 Orchestrator write,
//     AC-5 Spelling variant, AC-6 Deeper decisions folder is outside.
//     (AC-7, Guard list drift, belongs to check-fsa-tables.js and tests/skills/contracts.test.js.)
//   Requirement: Task-planner write scope in docs/task-plans/ (MODIFIED)
//     AC-1 Edit on its own task plan, AC-2 Edit outside the task-plan glob, AC-3 Edit of a legacy root-level plan.
//     (AC-4, Glob unchanged, belongs to check-fsa-tables.js and tests/skills/contracts.test.js.)
//
// Contract used:
//   evaluate(input, options) returns an object whose `deny` field is the boolean true to deny; any other result allows.
//   options.roots (array of absolute directories) replaces the cwd and CLAUDE_PROJECT_DIR roots; options.findGitRoot is
//   a stub. A call with a non-empty agent_id is a subagent call; a call with no agent_id is the main session.
//   A subagent Write, Edit, MultiEdit, or NotebookEdit of a path under `decisions/` at the project root is denied and
//   the reason names the glob `decisions/**`. A subagent Bash command that writes under `decisions/` through
//   redirection, tee, sed -i, cp, mv, or rm is denied; a shell read is allowed. The main session is never judged.
//   A `decisions` folder deeper in the tree (for example `src/decisions/`) is outside the rule.
//   The protected file DECISIONS.md is matched without regard to case, so a root-level `decisions.md` is denied by the
//   DECISIONS.md file protection (FR-112), independent of the `decisions/**` glob.
//   assist-plugin:task-planner may write or edit only `docs/task-plans/task-plan-*.md` directly under the session root.
//
// Paths in the evaluate tests are made-up paths that do not exist, except the one real temp tree used for the
// no-trailing-slash `rm -rf decisions` form and the command-entry tests.
//
// Run: node --test tests/hooks/fsa-write-bar-decisions-dir.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const PLUGIN = fx.PLUGIN;
const bar = require(path.join(PLUGIN, "hooks", "impl", "fsa-write-bar.js"));

const R = "/assist-selftest/project";
const GLOB = "decisions/**";
const DECISION_FILE = "decisions/20261213-01-example.md";
const PLANNER = "assist-plugin:task-planner";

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

// The tool input of each write tool. NotebookEdit names its target with notebook_path.
function toolInput(target, tool) {
  if (tool === "NotebookEdit") return { notebook_path: target, new_source: "x" };
  if (tool === "Edit") return { file_path: target, old_string: "a", new_string: "b" };
  if (tool === "MultiEdit") return { file_path: target, edits: [{ old_string: "a", new_string: "b" }] };
  return { file_path: target, content: "x\n" };
}

function writeInput(target, caller, tool, cwd) {
  const t = tool || "Write";
  return Object.assign(
    { hook_event_name: "PreToolUse", tool_name: t, tool_input: toolInput(target, t), cwd: cwd || R },
    caller || {}
  );
}

function bashInput(command, caller, cwd) {
  return Object.assign(
    { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: command }, cwd: cwd || R },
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

// A real project tree with a .git directory and an existing decisions/ folder, for forms that name the folder
// with no trailing slash.
function realProject(prefix) {
  const root = fx.tempRoot(prefix);
  fs.mkdirSync(path.join(root, "decisions"), { recursive: true });
  fs.writeFileSync(path.join(root, "decisions", "index.md"), "# decisions\n");
  return root;
}

// ---------------------------------------------------------------------------
// decisions/** AC-1: a subagent Write, Edit, MultiEdit, or NotebookEdit under decisions/ is denied
// ---------------------------------------------------------------------------

WRITE_TOOLS.concat(["NotebookEdit"]).forEach((tool) => {
  SUBAGENT_TYPES.forEach((agentType) => {
    test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-112 | UR-064] " + agentType + " is denied a " + tool + " of " + DECISION_FILE, () => {
      assertWriteDenied(R + "/" + DECISION_FILE, sub(agentType), tool);
    });
  });
});

[
  ["the Write of the spec scenario", R + "/decisions/20261213-01-example.md"],
  ["the index file", R + "/decisions/index.md"],
  ["a file in a nested folder", R + "/decisions/archive/2026/20261201-01-old.md"],
  ["a file whose name has no extension", R + "/decisions/README"],
  ["a file in a path with a dot-dot segment", R + "/src/../decisions/x.md"],
  ["a file with x.md as the name", R + "/decisions/x.md"],
].forEach((row) => {
  WRITE_TOOLS.concat(["NotebookEdit"]).forEach((tool) => {
    test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-128] a subagent is denied a " + tool + " of " + row[0], () => {
      assertWriteDenied(row[1], SUB, tool);
    });
  });
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-114] a relative path under decisions/ is denied", () => {
  assertWriteDenied(DECISION_FILE);
  assertWriteDenied("./" + DECISION_FILE);
  assertWriteDenied("decisions/x.md", SUB, "Edit");
});

WRITE_TOOLS.concat(["NotebookEdit"]).forEach((tool) => {
  test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-114] the " + tool + " deny reason names the decisions glob", () => {
    const result = assertWriteDenied(R + "/decisions/x.md", sub("assist-plugin:developer"), tool);
    assert.ok(text(result).indexOf(GLOB) !== -1, "reason must name " + GLOB + " -> " + text(result));
  });
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-112] DECISIONS.md stays denied to a subagent beside the new glob", () => {
  assertWriteDenied(R + "/DECISIONS.md", sub("assist-plugin:developer"), "Write");
  assertWriteDenied(R + "/DECISIONS.md", sub("assist-plugin:developer"), "Edit");
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-328 | FR-114] the command entry denies a subagent Write of decisions/x.md with the deny JSON and exit 0, and the reason names the glob", () => {
  const root = fx.tempRoot("decisions-dir-entry-");
  WRITE_TOOLS.forEach((tool) => {
    const res = fx.runHook("fsa-write-bar", {
      hook_event_name: "PreToolUse",
      session_id: "sess-1",
      tool_name: tool,
      tool_input: toolInput(path.join(root, "decisions", "x.md"), tool),
      cwd: root,
      agent_id: "agent-dev-1",
      agent_type: "assist-plugin:developer",
    });
    assert.strictEqual(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.strictEqual(out.hookSpecificOutput.hookEventName, "PreToolUse");
    assert.strictEqual(out.hookSpecificOutput.permissionDecision, "deny", tool);
    assert.ok(out.hookSpecificOutput.permissionDecisionReason.indexOf(GLOB) !== -1, out.hookSpecificOutput.permissionDecisionReason);
  });
});

// ---------------------------------------------------------------------------
// decisions/** AC-2: a subagent shell write under decisions/ is denied
// ---------------------------------------------------------------------------

test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223] the two commands of the spec scenario are denied", () => {
  assertBashDenied("echo x > decisions/index.md");
  assertBashDenied("sed -i 's/a/b/' decisions/20261213-01-example.md");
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
  test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223 | UR-064] a subagent is denied " + form[0] + " into " + DECISION_FILE, () => {
    assertBashDenied(form[1](DECISION_FILE));
  });
});

SUBAGENT_TYPES.forEach((agentType) => {
  test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223] every kind of subagent is denied a shell append to a decision file: " + agentType, () => {
    assertBashDenied("echo x >> " + DECISION_FILE, sub(agentType));
  });
});

[
  ["redirect with a relative path", "echo x > decisions/index.md"],
  ["redirect with an absolute path", "echo x > " + R + "/decisions/index.md"],
  ["redirect with a leading ./", "echo x > ./decisions/index.md"],
  ["redirect through a dot-dot segment", "echo x > src/../decisions/index.md"],
  ["redirect with a double-quoted target", 'echo x > "decisions/index.md"'],
  ["redirect with a single-quoted target", "echo x > 'decisions/index.md'"],
  ["tee into a decision file", "echo x | tee decisions/a.md"],
  ["sed -i on a decision file", "sed -i 's/a/b/' decisions/20261213-01-example.md"],
  ["cp of a file to a decision file", "cp /tmp/a decisions/a.md"],
  ["cp into the directory with a trailing slash", "cp /tmp/a decisions/"],
  ["cp -t into the directory", "cp -t decisions/ /tmp/a"],
  ["cp several sources into the directory", "cp a b decisions/"],
  ["mv of a decision file away", "mv decisions/a.md /tmp/b"],
  ["mv into the directory with a trailing slash", "mv /tmp/a decisions/"],
  ["rm of a decision file", "rm decisions/a.md"],
  ["rm -rf of the directory with a trailing slash", "rm -rf decisions/"],
  ["rm -r of the directory with a trailing slash", "rm -r decisions/"],
  ["after &&", "ls && echo x >> decisions/index.md"],
  ["after ;", "true; rm decisions/index.md"],
  ["after ||", "false || echo x > decisions/index.md"],
  ["behind a pipe", "cat notes.txt | tee decisions/index.md"],
  ["inside a subshell", "(echo x >> decisions/index.md)"],
  ["on a second line", "ls\necho x >> decisions/index.md"],
  ["inside bash -c", "bash -c 'echo x >> decisions/index.md'"],
  ["inside sh -c", 'sh -c "rm decisions/index.md"'],
  ["through a here-document", "cat > decisions/index.md <<'EOF'\nbody\nEOF"],
  ["to a nested file", "echo x > decisions/archive/old.md"],
  ["to a glob in the directory", "echo x > decisions/*"],
  ["after cd into the directory", "cd decisions && echo x > index.md"],
].forEach((row) => {
  test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223] a shell write under decisions/ is found: " + row[0], () => {
    assertBashDenied(row[1]);
  });
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223] rm -rf and rm -r of the directory named with no trailing slash are denied when the directory exists", () => {
  const root = realProject("decisions-dir-rm-");
  const options = { roots: [root], findGitRoot: () => root };
  ["rm -rf decisions", "rm -r decisions", "rm -fr decisions"].forEach((command) => {
    const result = bar.evaluate(bashInput(command, SUB, root), options);
    assert.ok(denied(result), "expected deny for: " + command + " -> " + text(result));
  });
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-328 | FR-223] the command entry denies a subagent shell write under decisions/ with the deny JSON and exit 0", () => {
  const root = realProject("decisions-dir-shell-entry-");
  [
    "echo x > decisions/index.md",
    "sed -i 's/a/b/' decisions/20261213-01-example.md",
    "rm decisions/index.md",
    "cp /tmp/x decisions/",
    "rm -rf decisions",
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
// decisions/** AC-3: a subagent shell read under decisions/ is allowed
// ---------------------------------------------------------------------------

[
  ["cat of the index", "cat decisions/index.md"],
  ["cat of a decision file", "cat decisions/20261213-01-example.md"],
  ["grep in the directory", "grep -rn Decision decisions/"],
  ["head of a decision file", "head -5 decisions/20261213-01-example.md"],
  ["tail of a decision file", "tail -n 20 decisions/20261213-01-example.md"],
  ["wc of the index", "wc -l decisions/index.md"],
  ["ls of the directory", "ls -la decisions/"],
  ["find in the directory", "find decisions -name '2026*.md'"],
  ["sed without -i", "sed -n '1,5p' decisions/index.md"],
  ["diff of a decision file", "diff decisions/index.md /tmp/old.md"],
  ["input redirection from the index", "wc -l < decisions/index.md"],
  ["cp with a decision file as the source", "cp decisions/index.md /tmp/backup.md"],
  ["output of a read sent to an unprotected file", "cat decisions/index.md > /tmp/out.txt"],
  ["output of a read piped to tee of an unprotected file", "cat decisions/index.md | tee /tmp/out.txt"],
  ["the path only inside an echoed string", 'echo "decisions/index.md" > notes.txt'],
].forEach((row) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-328 | FR-223] a read under decisions/ is allowed: " + row[0], () => {
    assertBashAllowed(row[1]);
  });
});

SUBAGENT_TYPES.forEach((agentType) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-328 | FR-223] every kind of subagent may read the index: " + agentType, () => {
    assertBashAllowed("cat decisions/index.md", sub(agentType));
  });
});

test("[AC-3 | spec-hooks-fsa-write-bar | FR-328 | FR-223] the command entry prints nothing for a subagent shell read of decisions/index.md", () => {
  const root = fx.tempRoot("decisions-dir-read-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Bash",
    tool_input: { command: "cat decisions/index.md" },
    cwd: root,
    agent_id: "agent-general-1",
    agent_type: "general-purpose",
  });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
});

// ---------------------------------------------------------------------------
// decisions/** AC-4: the main session (the /do orchestrator) writes the directory
// ---------------------------------------------------------------------------

WRITE_TOOLS.concat(["NotebookEdit"]).forEach((tool) => {
  test("[AC-4 | spec-hooks-fsa-write-bar | FR-328 | FR-113] the main session is allowed a " + tool + " of " + DECISION_FILE, () => {
    assertWriteAllowed(R + "/" + DECISION_FILE, MAIN, tool);
  });

  test("[AC-4 | spec-hooks-fsa-write-bar | FR-328 | FR-113] a main session started with --agent (agent_type, no agent_id) is allowed a " + tool + " of " + DECISION_FILE, () => {
    assertWriteAllowed(R + "/" + DECISION_FILE, MAIN_WITH_AGENT_TYPE, tool);
  });
});

WRITE_FORMS.forEach((form) => {
  test("[AC-4 | spec-hooks-fsa-write-bar | FR-328 | FR-113 | FR-223] the main session is not judged on the shell route: " + form[0] + " into " + DECISION_FILE, () => {
    assertBashAllowed(form[1](DECISION_FILE), MAIN);
  });
});

test("[AC-4 | spec-hooks-fsa-write-bar | FR-328 | FR-113] the command entry prints nothing for the main session's Write of a decision file", () => {
  const root = fx.tempRoot("decisions-dir-main-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Write",
    tool_input: { file_path: path.join(root, "decisions", "20261213-01-example.md"), content: "x\n" },
    cwd: root,
  });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
});

// ---------------------------------------------------------------------------
// decisions/** AC-5: spelling variant
// ---------------------------------------------------------------------------

[
  ["a capitalized folder name", R + "/Decisions/x.md"],
  ["an upper-case folder name", R + "/DECISIONS/x.md"],
  ["a mixed-case folder name", R + "/dEcIsIoNs/x.md"],
].forEach((row) => {
  WRITE_TOOLS.forEach((tool) => {
    test("[AC-5 | spec-hooks-fsa-write-bar | FR-328 | FR-128] a subagent is denied a " + tool + " of " + row[0], () => {
      assertWriteDenied(row[1], SUB, tool);
    });
  });
});

test("[AC-5 | spec-hooks-fsa-write-bar | FR-328 | FR-128] the relative spelling variant Decisions/x.md is denied to assist-plugin:developer", () => {
  assertWriteDenied("Decisions/x.md", sub("assist-plugin:developer"), "Write");
});

// ---------------------------------------------------------------------------
// decisions/** AC-6: a deeper decisions folder is outside the rule (root-anchored scope)
// ---------------------------------------------------------------------------

const DEEPER_PATHS = [
  ["src/decisions/notes.md", "src/decisions/notes.md"],
  ["docs/decisions/adr-1.md", "docs/decisions/adr-1.md"],
  ["packages/app/decisions/x.md", "packages/app/decisions/x.md"],
];

DEEPER_PATHS.forEach((row) => {
  ["assist-plugin:developer", "assist-plugin:worker", "general-purpose", "other-plugin:custom-agent"].forEach((agentType) => {
    WRITE_TOOLS.forEach((tool) => {
      test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-114] " + agentType + " is allowed a " + tool + " of " + row[0], () => {
        assertWriteAllowed(R + "/" + row[1], sub(agentType), tool);
      });
    });
  });
});

test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-114] the spec scenario: a subagent write of src/decisions/notes.md is not denied, by absolute and relative path", () => {
  assertWriteAllowed(R + "/src/decisions/notes.md", SUB, "Write");
  assertWriteAllowed("src/decisions/notes.md", SUB, "Write");
});

[
  ["a root-level file named decisions-log.md", "decisions-log.md"],
  ["a root-level folder with a similar name", "decisions-archive/x.md"],
  ["a root-level folder that only starts with the name", "decisionsx/x.md"],
].forEach((row) => {
  test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-114] a subagent is allowed a Write of " + row[0], () => {
    assertWriteAllowed(R + "/" + row[1], SUB, "Write");
  });
});

// A root-level decisions.md folds to the protected file name DECISIONS.md (matched without regard to case), so the
// DECISIONS.md file protection denies it, independent of the decisions/** directory glob.
test("[spec-hooks-fsa-write-bar | FR-112 | FR-128] a subagent is denied a Write of a root-level decisions.md by the DECISIONS.md file protection", () => {
  const result = assertWriteDenied(R + "/decisions.md", SUB, "Write");
  assert.ok(text(result).indexOf("DECISIONS.md") !== -1, "reason must name DECISIONS.md -> " + text(result));
  assert.ok(text(result).indexOf(GLOB) === -1, "reason names the file protection, not the decisions/** glob -> " + text(result));
});

DEEPER_PATHS.forEach((row) => {
  WRITE_FORMS.forEach((form) => {
    test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-223] the shell route allows " + form[0] + " into " + row[0], () => {
      assertBashAllowed(form[1](row[1]));
    });
  });
});

[
  ["cp into src/decisions/ with a trailing slash", "cp /tmp/x src/decisions/"],
  ["mv into src/decisions/ with a trailing slash", "mv /tmp/x src/decisions/"],
  ["rm -rf src/decisions/", "rm -rf src/decisions/"],
  ["a name that only resembles the directory", "echo x > docs/decisions-notes/a.md"],
].forEach((row) => {
  test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-223] a command that writes no protected path is allowed: " + row[0], () => {
    assertBashAllowed(row[1]);
  });
});

test("[AC-6 | spec-hooks-fsa-write-bar | FR-328 | FR-114] the command entry prints nothing for a subagent Write of src/decisions/notes.md", () => {
  const root = fx.tempRoot("decisions-dir-deeper-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Write",
    tool_input: { file_path: path.join(root, "src", "decisions", "notes.md"), content: "x\n" },
    cwd: root,
    agent_id: "agent-developer-1",
    agent_type: "assist-plugin:developer",
  });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(res.stdout, "");
});

// ---------------------------------------------------------------------------
// task-planner Edit scope (MODIFIED Requirement: Task-planner write scope in docs/task-plans/)
// ---------------------------------------------------------------------------

const PLAN = R + "/docs/task-plans/task-plan-x-1.md";
const PLANNER_CALLER = { agent_id: "agent-task-planner-1", agent_type: PLANNER };

// AC-1: Edit on its own task plan is allowed.
["Edit", "MultiEdit"].forEach((tool) => {
  test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-110 | FR-186 | UR-019] task-planner is allowed a " + tool + " of docs/task-plans/task-plan-x-1.md", () => {
    assertWriteAllowed(PLAN, PLANNER_CALLER, tool);
  });

  test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-186] task-planner is allowed a " + tool + " of a task plan named with the feature slug and timestamp", () => {
    assertWriteAllowed(R + "/docs/task-plans/task-plan-auth-20261213-1000.md", PLANNER_CALLER, tool);
  });

  test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-186] task-planner is allowed a " + tool + " of the relative path docs/task-plans/task-plan-x-1.md", () => {
    assertWriteAllowed("docs/task-plans/task-plan-x-1.md", PLANNER_CALLER, tool);
  });
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-186] a Write of the same task plan stays allowed", () => {
  assertWriteAllowed(PLAN, PLANNER_CALLER, "Write");
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-186] NotebookEdit inside the task-plan glob is allowed", () => {
  assertWriteAllowed(PLAN, PLANNER_CALLER, "NotebookEdit");
});

// AC-2: Edit outside the task-plan glob is denied.
[
  ["a spec file", R + "/specs/spec-auth.md"],
  ["a file directly under docs/ that only resembles a plan name", R + "/docs/task-plan-auth.md"],
  ["a root-level plan", R + "/task-plan-x.md"],
  ["a file in the decisions directory", R + "/decisions/x.md"],
  ["a plan in a subfolder of docs/task-plans/", R + "/docs/task-plans/sub/task-plan-x.md"],
  ["a file in docs/task-plans/ whose name does not start with task-plan-", R + "/docs/task-plans/plan-x.md"],
  ["a task-plan file with the wrong extension", R + "/docs/task-plans/task-plan-x.txt"],
  ["a plan under src/docs/task-plans/", R + "/src/docs/task-plans/task-plan-x.md"],
  ["a source file", R + "/src/app.js"],
  ["CLAUDE.md", R + "/CLAUDE.md"],
  ["DECISIONS.md", R + "/DECISIONS.md"],
  ["a hidden path in the plan folder", R + "/docs/task-plans/.task-plan-x.md"],
].forEach((row) => {
  ["Edit", "MultiEdit"].forEach((tool) => {
    test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-110 | FR-186 | UR-019] task-planner is denied a " + tool + " of " + row[0], () => {
      assertWriteDenied(row[1], PLANNER_CALLER, tool);
    });
  });
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-186] the spec scenario: an Edit of specs/spec-auth.md and of docs/task-plan-auth.md is denied", () => {
  assertWriteDenied("specs/spec-auth.md", PLANNER_CALLER, "Edit");
  assertWriteDenied("docs/task-plan-auth.md", PLANNER_CALLER, "Edit");
  assertWriteDenied(R + "/specs/spec-auth.md", PLANNER_CALLER, "Edit");
  assertWriteDenied(R + "/docs/task-plan-auth.md", PLANNER_CALLER, "Edit");
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-128] an Edit of decisions/x.md by task-planner is denied and the reason names the decisions glob", () => {
  const result = assertWriteDenied(R + "/decisions/x.md", PLANNER_CALLER, "Edit");
  assert.ok(text(result).indexOf(GLOB) !== -1, "reason must name " + GLOB + " -> " + text(result));
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-186] an Edit outside the session root is denied, even for a path shaped like a task plan", () => {
  const result = assertWriteDenied("/elsewhere/docs/task-plans/task-plan-x.md", PLANNER_CALLER, "Edit");
  assert.ok(text(result).indexOf("path is outside") !== -1, "reason names the root limit -> " + text(result));
  assertWriteDenied("../outside/task-plan-x.md", PLANNER_CALLER, "Edit");
});

[
  ["a spec file", R + "/specs/a.ipynb"],
  ["a root-level plan", R + "/task-plan-x.md"],
  ["a file under docs/", R + "/docs/notes.ipynb"],
  ["a file in the decisions directory", R + "/decisions/x.ipynb"],
].forEach((row) => {
  test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-110 | FR-186] task-planner is denied a NotebookEdit of " + row[0], () => {
    assertWriteDenied(row[1], PLANNER_CALLER, "NotebookEdit");
  });
});

// AC-3: Edit of a legacy root-level plan is denied with the C-plan-scope reason.
["Edit", "MultiEdit"].forEach((tool) => {
  test("[AC-3 | spec-hooks-fsa-write-bar | FR-319 | FR-186] task-planner is denied a " + tool + " of a legacy root-level plan, and the reason names task-plan-*.md", () => {
    const result = assertWriteDenied(R + "/task-plan-shop-20261001-0900.md", PLANNER_CALLER, tool);
    assert.ok(text(result).indexOf("task-plan-*.md") !== -1, "reason names the plan glob -> " + text(result));
  });
});

test("[AC-3 | spec-hooks-fsa-write-bar | FR-319 | FR-186] a rework writes a new file under docs/task-plans/, which is allowed beside the denied Edit of the root-level file", () => {
  assertWriteDenied(R + "/task-plan-shop-20261001-0900.md", PLANNER_CALLER, "Edit");
  assertWriteAllowed(R + "/docs/task-plans/task-plan-shop-20261016-1000.md", PLANNER_CALLER, "Write");
});

// The scope binds the task-planner only: another subagent is judged by its own rules, not by the plan glob.
test("[AC-1 | spec-hooks-fsa-write-bar | FR-319] the plan glob limits task-planner only: assist-plugin:developer may Edit specs/spec-auth.md", () => {
  assertWriteAllowed(R + "/specs/spec-auth.md", sub("assist-plugin:developer"), "Edit");
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-113] the main session is not judged by the plan glob: Edit of specs/spec-auth.md is allowed", () => {
  assertWriteAllowed(R + "/specs/spec-auth.md", MAIN, "Edit");
});

test("[AC-1 | spec-hooks-fsa-write-bar | FR-319 | FR-186] the command entry prints nothing for a task-planner Edit and MultiEdit of a plan under docs/task-plans/", () => {
  const root = fx.tempRoot("decisions-dir-planner-entry-");
  ["Edit", "MultiEdit"].forEach((tool) => {
    const res = fx.runHook("fsa-write-bar", {
      hook_event_name: "PreToolUse",
      session_id: "sess-1",
      tool_name: tool,
      tool_input: toolInput(path.join(root, "docs", "task-plans", "task-plan-x-1.md"), tool),
      cwd: root,
      agent_id: "agent-task-planner-1",
      agent_type: PLANNER,
    });
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "", tool);
  });
});

test("[AC-2 | spec-hooks-fsa-write-bar | FR-319 | FR-186] the command entry denies a task-planner Edit of specs/spec-auth.md with the deny JSON and exit 0", () => {
  const root = fx.tempRoot("decisions-dir-planner-deny-entry-");
  const res = fx.runHook("fsa-write-bar", {
    hook_event_name: "PreToolUse",
    session_id: "sess-1",
    tool_name: "Edit",
    tool_input: toolInput(path.join(root, "specs", "spec-auth.md"), "Edit"),
    cwd: root,
    agent_id: "agent-task-planner-1",
    agent_type: PLANNER,
  });
  assert.strictEqual(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.strictEqual(out.hookSpecificOutput.permissionDecision, "deny");
});
