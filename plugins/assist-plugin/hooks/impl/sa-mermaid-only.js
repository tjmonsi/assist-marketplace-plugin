// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// PreToolUse guard: restrict the solutions-architect agent's Bash tool to mermaid-cli (mmdc), the consistency-check
// command, and a read-only search.
// Other agents and the main session are untouched (allowed, no output).
// Fail-open: this module exports evaluate(input, options) -> {deny, reason}, a decision function whose only I/O
// is file reads that a test can replace; the command is blocked only when evaluate positively returns deny. Any
// failure (exception, malformed input, unsupported Node, disable flag) lets the command run and shows a
// systemMessage warning (see ../lib/health.js). It is a guardrail, not a security boundary.
//
// [FR-385] Three command families are allowed: the mermaid-cli forms (../lib/mermaid-command.js), the one
// consistency-check command (../lib/consistency-command.js), and a read-only search (../lib/search-command.js).
"use strict";

const mermaid = require("../lib/mermaid-command.js");
const consistency = require("../lib/consistency-command.js");
const search = require("../lib/search-command.js");

const AGENT_PATTERN = /(^|:)solutions-architect$/;

const NAME = "sa-mermaid-only";
const DENY_REASON =
  "solutions-architect may only run mermaid-cli (mmdc) with -i/-o/-t/-b/-w/-H/-s, a .mmd input, and a .svg, .png, or .pdf output, " +
  "each under specs/ or <dir>/specs/, as a relative path or as an absolute path under the git root, " +
  "with no empty, . or .. segment and no segment starting with a dot. Also permitted is the " +
  "consistency check: node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]. " +
  "So is a read-only search: grep or find with patterns in single quotes and paths inside the project, " +
  "piped only into head, sort, or wc, for example: find specs -type f -name '*.md' | head -n 20. " +
  "Under a Read deny rule, grep takes only named regular files and no -r; find lists them. " +
  "If mmdc is missing, show the user: npm install -g @mermaid-js/mermaid-cli";
const ALLOW = { deny: false, reason: "" };

// Decision function. Its file access is the git-root walk for a search or an absolute mermaid path and, for a grep, an
// lstat of the named paths and, when the grep is recursive or names a path that is not a regular file, a read of the
// settings files to find a Read deny rule (../lib/read-deny-rules.js). options (tests and the self-test): {findGitRoot}
// replaces the walk, {isRegularFile} the lstat, {readDenyRuleApplies} the settings lookup, {managedDir} the managed
// settings folder, and {pluginRoot} CLAUDE_PLUGIN_ROOT.
function evaluate(input, options) {
  const agentType = input && input.agent_type !== undefined && input.agent_type !== null ? input.agent_type : "";
  if (!input || input.tool_name !== "Bash" || !AGENT_PATTERN.test(String(agentType))) return ALLOW;
  const command = input.tool_input && input.tool_input.command;
  // [NFR-052] Before any predicate: see MAX_COMMAND_LENGTH.
  if (typeof command === "string" && command.length > mermaid.MAX_COMMAND_LENGTH) return { deny: true, reason: DENY_REASON };
  if (mermaid.isAllowedMermaid(command, input.cwd, options) || consistency.isConsistencyCheck(command, options)) return ALLOW;
  if (search.isReadOnlySearch(command, input.cwd, options)) return ALLOW;
  return { deny: true, reason: DENY_REASON };
}

function main() {
  require("../lib/health.js").guard(NAME, evaluate);
}

module.exports = { NAME, evaluate, main };

if (require.main === module) main();
