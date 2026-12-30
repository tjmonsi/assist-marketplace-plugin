// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// PreToolUse guard for Bash: the planning-chain editors (requirements-gatherer, solutions-architect, task-planner,
// planner) may run only the requirements consistency check; solutions-architect may also run the mermaid-cli forms.
// Every other agent and the main session are allowed with no output [FR-384|FR-385|FR-386].
// One fixed deny reason, no updatedInput. evaluate() does no I/O beyond reading CLAUDE_PLUGIN_ROOT and the git-root walk
// of an absolute mermaid path.
// [NFR-052] Security-critical guard: main() passes the classifier guardedClass to guard() in ../lib/health.js, so an
// evaluate error, an uncaught exception, or a timeout after the input was parsed denies a judged editor's call, and the
// failure is logged. An unresolved CLAUDE_PLUGIN_ROOT denies the check command. Not covered, by the shared runtime: an
// input that cannot be read or parsed, a disabled guard (hooks-disabled.json), and a failure of the launcher before
// this module runs (an unsupported Node or a module that does not load); each lets the command proceed with a
// systemMessage. Known limits of the plugin's Bash hooks also apply: a command string run by another program,
// unresolved symlinks, and PowerShell, which this guard does not judge.
"use strict";

const health = require("../lib/health.js");
const mermaid = require("../lib/mermaid-command.js");
const consistency = require("../lib/consistency-command.js");

const NAME = "consistency-check-only";
const AGENT_PATTERN = /(^|:)(requirements-gatherer|solutions-architect|task-planner|planner)$/;
const MERMAID_AGENT_PATTERN = /(^|:)solutions-architect$/;
const DENY_REASON =
  "assist-plugin consistency-check-only: this Bash grant runs the requirements consistency check only. The permitted form " +
  "is: node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>], with the plugin root " +
  "written out as an absolute path, one path, and no other command, pipe, redirect, or substitution.";
const ALLOW = { deny: false, reason: "" };

// True for a Bash call of a judged editor. Also the fail-closed classifier [NFR-052], so it never throws.
function guardedClass(input) {
  try {
    return !!input && input.tool_name === "Bash" && typeof input.agent_type === "string" && AGENT_PATTERN.test(input.agent_type);
  } catch (err) {
    return false;
  }
}

// options (tests and the self-test): {pluginRoot, findGitRoot}.
function evaluate(input, options) {
  if (!guardedClass(input)) return ALLOW;
  const command = input.tool_input && input.tool_input.command;
  if (consistency.isConsistencyCheck(command, options)) return ALLOW;
  if (MERMAID_AGENT_PATTERN.test(input.agent_type) && mermaid.isAllowedMermaid(command, input.cwd, options)) return ALLOW;
  return { deny: true, reason: DENY_REASON };
}

function main() {
  health.guard(NAME, (input) => evaluate(input), { failClosedFor: guardedClass });
}

module.exports = { NAME, evaluate, guardedClass, main };

if (require.main === module) main();
