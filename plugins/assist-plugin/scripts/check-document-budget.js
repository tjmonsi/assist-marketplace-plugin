#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-321|NFR-043|NFR-045] Advisory document-budget check for chain documents. It measures one document against the
// line budget, token budget, and per-line character budget of its kind (spec, design, or task-plan) in
// rules/document-budgets.json, and prints the flags as JSON. The algorithm is in specs/design-document-budget-check.md.
//
// Advisory: the check never blocks. Only the token flag sets `splitRequired`; the line flag and the per-line-char flags
// are informational [FR-321]. The token figure is an estimate (characters divided by 4).
//
// The default config path is resolved from this script's own location (the plugin root), never from the working
// directory, so an installed plugin reads the budgets under its own install directory.
//
// Usage (from any directory):
//   node scripts/check-document-budget.js --kind spec|design|task-plan [--config FILE] FILE
// `--config` names a budgets file to use in place of the plugin's rules/document-budgets.json.
//
// Exit codes [NFR-035]: 0 the check ran (flags or a config-unreadable note included), 2 operational error (a usage
// error or an unreadable document). The check never exits 1.
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");

const PLUGIN_ROOT = path.resolve(__dirname, "..");
const DEFAULT_CONFIG = path.join(PLUGIN_ROOT, "rules", "document-budgets.json");
const KINDS = ["spec", "design", "task-plan"];
const BUDGET_FIELDS = ["lineBudget", "tokenBudget", "perLineCharBudget"];
const USAGE = "Usage: node scripts/check-document-budget.js --kind spec|design|task-plan [--config FILE] FILE";
const CHARS_PER_TOKEN = 4;

// Character count that counts a surrogate pair once.
function charCount(text) {
  return Array.from(text).length;
}

// [FR-321] Token estimate: characters divided by 4, rounded up. Counts the whole text, fenced blocks included.
function estimateTokens(text) {
  return Math.ceil(charCount(text) / CHARS_PER_TOKEN);
}

// Split on "\n"; a trailing empty segment from a final newline is dropped.
function splitLines(text) {
  const lines = text.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

// A Markdown table row: first non-space character is "|" and the line holds at least one more "|" [NFR-045].
function isTableRow(line) {
  const trimmed = line.replace(/^\s+/, "");
  return trimmed.charAt(0) === "|" && trimmed.indexOf("|", 1) !== -1;
}

// Flags for one document against one budget set. Pure: no I/O.
function checkDocument(text, budgets) {
  const lines = splitLines(text);
  const tokens = estimateTokens(text);
  const flags = [];

  if (lines.length > budgets.lineBudget) {
    flags.push({ kind: "line", value: lines.length, budget: budgets.lineBudget });
  }
  lines.forEach(function (line, index) {
    if (isTableRow(line)) return;
    // A CRLF file keeps its "\r" on the segment; it is not part of the line's visible length.
    const length = charCount(line.replace(/\r$/, ""));
    if (length > budgets.perLineCharBudget) {
      flags.push({ kind: "per-line-char", value: length, budget: budgets.perLineCharBudget, line: index + 1 });
    }
  });
  const tokenFlag = tokens > budgets.tokenBudget
    ? { kind: "token", value: tokens, budget: budgets.tokenBudget, estimate: true }
    : null;
  if (tokenFlag) flags.push(tokenFlag);

  return { lineCount: lines.length, estimatedTokens: tokens, flags: flags, splitRequired: tokenFlag !== null };
}

// Reads and validates the budgets for one kind. Returns { budgets } or { note: "config-unreadable", reason }.
function readBudgets(configPath, kind) {
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (err) {
    return { note: "config-unreadable", reason: err.code || err.name };
  }
  const entry = config && config.documents && config.documents[kind];
  if (!entry || typeof entry !== "object") {
    return { note: "config-unreadable", reason: "no budgets for kind " + kind };
  }
  const bad = BUDGET_FIELDS.filter(function (field) {
    return !Number.isInteger(entry[field]);
  });
  if (bad.length > 0) {
    return { note: "config-unreadable", reason: "missing or non-integer " + bad.join(", ") };
  }
  return { budgets: entry };
}

// Runs the check for a document text; a config problem yields the note, no flags, and no split.
function runCheck(text, kind, configPath) {
  const read = readBudgets(configPath || DEFAULT_CONFIG, kind);
  if (read.note) {
    return { kind: kind, note: read.note, reason: read.reason, flags: [], splitRequired: false };
  }
  const result = checkDocument(text, read.budgets);
  return Object.assign({ kind: kind }, result);
}

function parseArgs(argv) {
  const opts = { kind: null, config: null, file: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--kind" || arg === "--config") {
      if (i + 1 >= argv.length) throw new Error(arg + " needs a value");
      opts[arg.slice(2)] = argv[++i];
    } else if (arg.charAt(0) === "-") {
      throw new Error("unknown flag " + arg);
    } else if (opts.file === null) {
      opts.file = arg;
    } else {
      throw new Error("more than one file given");
    }
  }
  if (KINDS.indexOf(opts.kind) === -1) throw new Error("--kind must be one of " + KINDS.join(", "));
  if (opts.file === null) throw new Error("no file given");
  return opts;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(JSON.stringify({ level: "error", event: "usage", message: err.message }));
    console.error(USAGE);
    return 2;
  }
  let text;
  try {
    text = fs.readFileSync(opts.file, "utf8");
  } catch (err) {
    console.error(JSON.stringify({ level: "error", event: "document-unreadable", code: err.code, file: opts.file }));
    return 2;
  }
  process.stdout.write(JSON.stringify(Object.assign({ file: opts.file }, runCheck(text, opts.kind, opts.config)), null, 2) + "\n");
  return 0;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  DEFAULT_CONFIG: DEFAULT_CONFIG,
  charCount: charCount,
  estimateTokens: estimateTokens,
  splitLines: splitLines,
  isTableRow: isTableRow,
  checkDocument: checkDocument,
  readBudgets: readBudgets,
  runCheck: runCheck,
};
