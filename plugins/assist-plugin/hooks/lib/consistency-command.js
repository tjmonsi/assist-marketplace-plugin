// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-385|NFR-052] The one permitted consistency-check command:
//   node ${CLAUDE_PLUGIN_ROOT}/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]
// Security-critical: the script path is compared as a whole string with the path under CLAUDE_PLUGIN_ROOT, so no other
// file can stand in for the script (CWE-426). No directory is walked and no file is read. With the plugin root unset or
// not absolute nothing matches.
"use strict";

const mermaid = require("./mermaid-command.js");

const SCRIPT = "scripts/check-requirements-consistency.js";
const FLAG = "--retired-terms";

// Words as the shell splits them: only space and tab separate, and a quoted word must be the whole word. Text glued to
// a closing quote ("<script>"/../x) is one word to the shell, so it is rejected here. Returns null on such a word.
function words(command) {
  const out = [];
  const pattern = /"([^"]*)"(?=[ \t]|$)|'([^']*)'(?=[ \t]|$)|([^ \t]+)/g;
  let match;
  while ((match = pattern.exec(command)) !== null) {
    if (match[3] !== undefined && /["']/.test(match[3])) return null;
    out.push(match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3]);
  }
  return out;
}

// The pinned script path, or null when the plugin root cannot be resolved. options.pluginRoot replaces the
// environment value in tests and in the health check.
function scriptPath(options) {
  const given = options && options.pluginRoot !== undefined ? options.pluginRoot : process.env.CLAUDE_PLUGIN_ROOT;
  if (typeof given !== "string") return null;
  const root = given.replace(/\\/g, "/");
  return mermaid.isAbsolute(root) ? root.replace(/\/+$/, "") + "/" + SCRIPT : null;
}

// A drive-letter path compares without case, as the mermaid rule does.
function samePath(value, pinned) {
  return /^[A-Za-z]:/.test(pinned) ? value.toLowerCase() === pinned.toLowerCase() : value === pinned;
}

function isPathValue(value) {
  return value !== undefined && value !== "" && value.charAt(0) !== "-";
}

// Exactly one positional path and at most one --retired-terms flag.
function areAllowedArguments(args) {
  let positionals = 0;
  let flags = 0;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === FLAG) {
      flags += 1;
      if (!isPathValue(args[++i])) return false;
    } else if (args[i].indexOf(FLAG + "=") === 0) {
      flags += 1;
      if (!isPathValue(args[i].slice(FLAG.length + 1))) return false;
    } else if (isPathValue(args[i])) {
      positionals += 1;
    } else {
      return false;
    }
  }
  return positionals === 1 && flags <= 1;
}

function isConsistencyCheck(command, options) {
  if (typeof command !== "string") return false;
  // Trim only what the shell also ignores; a wider trim() would drop characters the shell keeps in a word.
  const cmd = command.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, "");
  if (mermaid.UNSAFE_CHARACTERS.test(cmd)) return false;
  const tokens = words(cmd);
  const pinned = scriptPath(options);
  if (tokens === null || pinned === null || tokens[0] !== "node" || tokens[1] === undefined) return false;
  return samePath(tokens[1], pinned) && areAllowedArguments(tokens.slice(2));
}

module.exports = { SCRIPT, isConsistencyCheck };
