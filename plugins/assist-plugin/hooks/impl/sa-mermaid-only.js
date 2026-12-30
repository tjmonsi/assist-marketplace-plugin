// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// PreToolUse guard: restrict the solutions-architect agent's Bash tool to mermaid-cli (mmdc).
// Other agents and the main session are untouched (allowed, no output).
// Fail-open: this module exports evaluate(input, options) -> {deny, reason}, a decision function whose only I/O
// is file reads that a test can replace; the command is blocked only when evaluate positively returns deny. Any
// failure (exception, malformed input, unsupported Node, disable flag) lets the command run and shows a
// systemMessage warning (see ../lib/health.js). It is a guardrail, not a security boundary.
//
// [FR-385] Two command families are allowed: the mermaid-cli forms (../lib/mermaid-command.js) and the one
// consistency-check command (../lib/consistency-command.js).
"use strict";

const mermaid = require("../lib/mermaid-command.js");
const consistency = require("../lib/consistency-command.js");

const AGENT_PATTERN = /(^|:)solutions-architect$/;

const NAME = "sa-mermaid-only";
const DENY_REASON =
  "solutions-architect may only run mermaid-cli (mmdc) with -i/-o/-t/-b/-w/-H/-s, a .mmd input, and a .svg, .png, or .pdf output, " +
  "each under specs/ or <dir>/specs/, as a relative path or as an absolute path under the git root, " +
  "with no empty, . or .. segment and no segment starting with a dot. The one other permitted command is the " +
  "consistency check: node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]. " +
  "If mmdc is missing, show the user: npm install -g @mermaid-js/mermaid-cli";
const ALLOW = { deny: false, reason: "" };

// Decision function: its only I/O is the git-root walk for an absolute mermaid path. options: {findGitRoot} replaces
// the walk and {pluginRoot} replaces CLAUDE_PLUGIN_ROOT in tests.
function evaluate(input, options) {
  const agentType = input && input.agent_type !== undefined && input.agent_type !== null ? input.agent_type : "";
  if (!input || input.tool_name !== "Bash" || !AGENT_PATTERN.test(String(agentType))) return ALLOW;
  const command = input.tool_input && input.tool_input.command;
  if (mermaid.isAllowedMermaid(command, input.cwd, options) || consistency.isConsistencyCheck(command, options)) return ALLOW;
  return { deny: true, reason: DENY_REASON };
}

function main() {
  require("../lib/health.js").guard(NAME, evaluate);
}

module.exports = { NAME, evaluate, main };

if (require.main === module) main();
