// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the two Bash guards on the planning-chain editors: hooks/consistency-check-only.js
// (new) and hooks/sa-mermaid-only.js (amended to admit the check form). Both run as external processes: PreToolUse
// JSON on stdin, deny JSON or nothing on stdout.
//
// Sources: specs/spec-hooks-bash-guards.md, Requirement: Consistency-check command
// allowlist (rules 1 to 6) and Requirement: Mermaid guard command forms); FR-384, FR-385, FR-386, NFR-052.
//
// Traceability format: [AC-N | spec Requirement | FR/NFR ids]. The spec carries no SPEC-NNN id. AC-N is the position
// of the Scenario inside Requirement: Consistency-check command allowlist. In Requirement: Mermaid guard command forms, AC-1
// is Check form allowed for solutions-architect and AC-2 is Command of no permitted form.
//
// Run: node --test tests/hooks/consistency-check-only.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const CHECK_HOOK = path.join(PLUGIN, "hooks", "consistency-check-only.js");
const MERMAID_HOOK = path.join(PLUGIN, "hooks", "sa-mermaid-only.js");

const ALLOW_REQ = "spec-hooks-bash-guards.md Requirement: Consistency-check command allowlist";
const MERMAID_REQ = "spec-hooks-bash-guards.md Requirement: Mermaid guard command forms";

const EDITORS = ["requirements-gatherer", "solutions-architect", "task-planner", "planner"];
const SCRIPT = PLUGIN + "/scripts/check-requirements-consistency.js";
const CHECK = "node " + SCRIPT + " docs/requirements";
const MMDC = "mmdc -i specs/a.mmd -o specs/a.png";

const tmpDirs = [];
function makeTmp() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ccheck-hook-"));
  tmpDirs.push(d);
  return d;
}
after(() => {
  tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});
const PROJECT = makeTmp();
const DATA = makeTmp();

// opts: root (null = CLAUDE_PLUGIN_ROOT unset), tool, doc (replaces the whole payload)
function hook(entry, agent, command, opts) {
  const o = opts || {};
  const env = Object.assign({}, process.env);
  delete env.CLAUDE_PLUGIN_ROOT;
  delete env.CLAUDE_PROJECT_DIR;
  env.CLAUDE_PLUGIN_DATA = DATA;
  if (o.root !== null) env.CLAUDE_PLUGIN_ROOT = o.root || PLUGIN;
  const doc = o.doc || {
    hook_event_name: "PreToolUse",
    session_id: "s-ccheck",
    cwd: PROJECT,
    tool_name: o.tool || "Bash",
    tool_input: { command: command },
  };
  if (!o.doc && agent !== undefined) doc.agent_type = agent;
  const r = childProcess.spawnSync(process.execPath, [entry], {
    cwd: PROJECT,
    env: env,
    input: JSON.stringify(doc),
    encoding: "utf8",
    timeout: 30000,
  });
  assert.strictEqual(r.status, 0, "a hook decides with exit 0; stderr: " + r.stderr);
  const out = r.stdout.trim() === "" ? null : JSON.parse(r.stdout);
  const h = out && out.hookSpecificOutput;
  return { denied: !!h && h.permissionDecision === "deny", out: out, stdout: r.stdout };
}

function allow(entry, agent, command, opts) {
  const r = hook(entry, agent, command, opts);
  assert.ok(!r.denied, "expected allow for " + agent + ": " + command + " -> " + r.stdout);
  return r;
}

function deny(entry, agent, command, opts) {
  const r = hook(entry, agent, command, opts);
  assert.ok(r.denied, "expected deny for " + agent + ": " + command + " -> " + r.stdout);
  return r;
}

// ---------------------------------------------------------------------------
// Permitted forms
// ---------------------------------------------------------------------------

EDITORS.forEach((agent) => {
  test("[AC-1 Permitted check form | " + ALLOW_REQ + " | FR-384 FR-385] " + agent + " runs the check, bare and plugin-qualified", () => {
    allow(CHECK_HOOK, agent, CHECK);
    allow(CHECK_HOOK, "assist-plugin:" + agent, "  " + CHECK + "  ");
  });
});

test("[AC-1 Permitted check form, boundary: whole-word quotes | " + ALLOW_REQ + " rule 3 | FR-385] a quoted positional with a space is allowed", () => {
  allow(CHECK_HOOK, "planner", "node " + SCRIPT + " \"docs/my requirements\"");
  allow(CHECK_HOOK, "planner", "node " + SCRIPT + " 'docs/requirements'");
});

test("[AC-2 Retired-terms flag | " + ALLOW_REQ + " | FR-385] both flag forms are allowed", () => {
  allow(CHECK_HOOK, "planner", CHECK + " --retired-terms rules/retired-terms.txt");
  allow(CHECK_HOOK, "planner", CHECK + " --retired-terms=rules/retired-terms.txt");
});

// ---------------------------------------------------------------------------
// Denials
// ---------------------------------------------------------------------------

test("[AC-3 Chained command | " + ALLOW_REQ + " | FR-385] task-planner chaining rm is denied", () => {
  deny(CHECK_HOOK, "task-planner", CHECK + " && rm -rf x");
});

[";", "&", "|", "`", "<", ">", "$", "{", "\\", "*", "?", "[", "]", "(", ")", "~", "!", "\n", "\r"].forEach((ch) => {
  test("[AC-3 Chained command, injection | " + ALLOW_REQ + " rule 2 | FR-385] metacharacter " + JSON.stringify(ch) + " is denied", () => {
    deny(CHECK_HOOK, "task-planner", CHECK + ch + "x");
  });
});

test("[AC-4 Another program | " + ALLOW_REQ + " | FR-385] the renderer is denied", () => {
  deny(CHECK_HOOK, "requirements-gatherer", "node " + PLUGIN + "/scripts/render-requirements.js docs/requirements");
});

[
  ["a planted path with the same ending", "node /tmp/x/scripts/check-requirements-consistency.js docs"],
  ["a relative script path", "node scripts/check-requirements-consistency.js docs"],
  ["a literal ${CLAUDE_PLUGIN_ROOT}", "node ${CLAUDE_PLUGIN_ROOT}/scripts/check-requirements-consistency.js docs"],
  ["node given by path", "/usr/bin/node " + SCRIPT + " docs"],
  ["another program", "cat " + SCRIPT],
  ["a node option before the script", "node --require=x " + SCRIPT + " docs"],
  ["no positional", "node " + SCRIPT],
  ["a second positional", "node " + SCRIPT + " docs terms.txt"],
  ["a positional that starts with -", "node " + SCRIPT + " --help"],
  ["an unknown flag", "node " + SCRIPT + " docs --fix"],
  ["the flag twice", "node " + SCRIPT + " docs --retired-terms a --retired-terms b"],
  ["the flag with no value", "node " + SCRIPT + " docs --retired-terms"],
  ["a flag value that starts with -", "node " + SCRIPT + " docs --retired-terms -x"],
  ["a quote inside a bare word", "node " + SCRIPT + " do\"cs"],
  ["an unrelated command", "rm -rf build"],
  ["a mermaid command from an agent other than solutions-architect", MMDC],
  ["an empty command", ""],
].forEach((pair) => {
  test("[AC-4 Another program, invalid input | " + ALLOW_REQ + " rules 2 and 3 | FR-385] denies " + pair[0], () => {
    deny(CHECK_HOOK, "requirements-gatherer", pair[1]);
  });
});

test("[Requirement text: deny reason and no rewrite | " + ALLOW_REQ + " rule 6 | FR-385] one fixed reason names the permitted form; no updatedInput", () => {
  const a = deny(CHECK_HOOK, "planner", "rm -rf build").out.hookSpecificOutput;
  const b = deny(CHECK_HOOK, "task-planner", CHECK + " ; ls").out.hookSpecificOutput;
  assert.strictEqual(a.permissionDecisionReason, b.permissionDecisionReason);
  assert.ok(a.permissionDecisionReason.indexOf("check-requirements-consistency.js") !== -1, a.permissionDecisionReason);
  assert.ok(/consistency check/i.test(a.permissionDecisionReason), a.permissionDecisionReason);
  assert.ok(!("updatedInput" in a));
});

// ---------------------------------------------------------------------------
// solutions-architect and both guards
// ---------------------------------------------------------------------------

test("[AC-5 solutions-architect mermaid still passes | " + ALLOW_REQ + " rule 4 | FR-385] neither guard denies the mermaid forms", () => {
  [MMDC, "which mmdc", "mmdc --version"].forEach((command) => {
    allow(CHECK_HOOK, "solutions-architect", command);
    allow(MERMAID_HOOK, "solutions-architect", command);
  });
});

test("[AC-6 solutions-architect check form passes both guards | " + ALLOW_REQ + " | FR-385] neither guard denies the check form", () => {
  [CHECK, CHECK + " --retired-terms=terms.txt"].forEach((command) => {
    allow(CHECK_HOOK, "solutions-architect", command);
    allow(MERMAID_HOOK, "solutions-architect", command);
  });
});

test("[AC-1 Check form allowed for solutions-architect | " + MERMAID_REQ + " | FR-385] the plugin-qualified agent is allowed too", () => {
  allow(MERMAID_HOOK, "assist-plugin:solutions-architect", CHECK);
});

test("[AC-2 Command of no permitted form | " + MERMAID_REQ + " | FR-385] sa-mermaid-only denies other commands and near-check forms", () => {
  [
    "rm -rf build",
    "node " + PLUGIN + "/scripts/render-requirements.js docs",
    "node " + SCRIPT + " docs other",
    CHECK + " && rm -rf x",
  ].forEach((command) => deny(MERMAID_HOOK, "solutions-architect", command));
});

test("[Requirement text: check form needs a resolved plugin root | " + MERMAID_REQ + " | FR-385 NFR-052] with no root, sa-mermaid-only denies the check form and keeps the mermaid form", () => {
  deny(MERMAID_HOOK, "solutions-architect", CHECK, { root: null });
  allow(MERMAID_HOOK, "solutions-architect", MMDC, { root: null });
});

// ---------------------------------------------------------------------------
// Other agents
// ---------------------------------------------------------------------------

["developer", "assist-plugin:developer", "developer-tester", "evil-planner", "planner-x", undefined].forEach((agent) => {
  test("[AC-7 Other agent unaffected | " + ALLOW_REQ + " rule 1 | FR-385 FR-386] " + String(agent) + " is allowed with no output", () => {
    assert.strictEqual(hook(CHECK_HOOK, agent, "node x.js").stdout.trim(), "");
  });
});

test("[AC-7 Other agent unaffected, non-Bash tool | " + ALLOW_REQ + " | FR-385] a Read call by a judged editor is allowed with no output", () => {
  assert.strictEqual(hook(CHECK_HOOK, "planner", "rm -rf x", { tool: "Read" }).stdout.trim(), "");
});

// ---------------------------------------------------------------------------
// Fail closed (NFR-052). These cases use a judged call that cannot be evaluated. The shared guard() paths are
// tested with stub guards: an internal exception in tests/hooks/guard-fail-closed.test.js, a timeout in
// tests/hooks/guard-timeout-fail-closed.test.js.
// ---------------------------------------------------------------------------

test("[AC-8 Evaluation error fails closed | " + ALLOW_REQ + " rule 5 | NFR-052] an unresolved plugin root denies the check form", () => {
  EDITORS.forEach((agent) => deny(CHECK_HOOK, agent, CHECK, { root: null }));
});

[
  ["a numeric command", { command: 42 }],
  ["an array command", { command: [CHECK] }],
  ["a null command", { command: null }],
  ["no command", {}],
  ["a null tool_input", null],
].forEach((pair) => {
  test("[AC-8 Evaluation error fails closed, type mismatch | " + ALLOW_REQ + " rule 5 | NFR-052] " + pair[0] + " is denied", () => {
    deny(CHECK_HOOK, "planner", "", {
      doc: { hook_event_name: "PreToolUse", tool_name: "Bash", agent_type: "planner", cwd: PROJECT, tool_input: pair[1] },
    });
  });
});
