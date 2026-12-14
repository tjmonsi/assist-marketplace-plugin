#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-327|NFR-047] Index-and-extract generator for the per-decision layout. It splits the frozen DECISIONS.md into
// one decisions/<id>.md file per dated entry and writes decisions/index.md. The algorithm is in
// specs/design-decisions-layout.md; the behaviour is in specs/spec-decisions-layout.md.
//
// The generator only reads DECISIONS.md. It never writes, reformats, or appends to it [NFR-047]. It writes a
// per-decision file once and never rewrites an existing one; only decisions/index.md is overwritten.
// `--root` is always required: the generator never infers it from the current directory or from `--source`.
// Per FR-328 every subagent is denied decisions/**; run `extract` and `index` from the main session or a user shell.
//
// Usage (from any directory):
//   node scripts/migrate-decisions.js plan   --root DIR [--source FILE]   print the mapping table; write nothing
//   node scripts/migrate-decisions.js extract --root DIR [--source FILE]  write per-decision files and the index
//   node scripts/migrate-decisions.js index  --root DIR                   regenerate decisions/index.md only
//   node scripts/migrate-decisions.js verify-frozen --root DIR <git-ref>  exit 0 when DECISIONS.md equals <git-ref>
// `--source` names the log to split (default <root>/DECISIONS.md) and never replaces `--root`. Output always goes
// under <root>/decisions/.
//
// Exit codes: 0 ok, 1 verify-frozen found a difference (a breach of NFR-047), 2 usage or operational error
// (verify-frozen on a --root that is not a git repository included).
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");

const COMMANDS = ["plan", "extract", "index", "verify-frozen"];
const LOG_NAME = "DECISIONS.md";
const DECISIONS_DIR = "decisions";
const INDEX_NAME = "index.md";
const MAX_SLUG_CHARS = 60;
const MAX_PER_DATE = 99;
const ENTRY_HEADING = /^## (\d{4})-(\d{2})-(\d{2}): (.*?)\r?$/;
const FENCE_LINE = /^[ \t]{0,3}(`{3,}|~{3,})/;
const DECISION_FILE = /^(\d{8})-(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SOURCE_LINE = /^Source: (DECISIONS\.md:(\d+-\d+)|decisions\/\S+ \(new\))\r?$/;
const GIT_REF = /^[A-Za-z0-9_][A-Za-z0-9_./~^@{}:-]*$/;
const USAGE = [
  "Usage: node scripts/migrate-decisions.js plan|extract --root DIR [--source FILE]",
  "       node scripts/migrate-decisions.js index --root DIR",
  "       node scripts/migrate-decisions.js verify-frozen --root DIR GIT_REF",
].join("\n");

class UsageError extends Error {}

function log(level, event, fields) {
  console.error(JSON.stringify(Object.assign({ level: level, event: event }, fields)));
}

function isValidDate(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

// Lowercase kebab-case of the heading, cut to MAX_SLUG_CHARS on a hyphen boundary.
function slugify(heading) {
  let slug = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (slug.length > MAX_SLUG_CHARS) {
    const cut = slug.slice(0, MAX_SLUG_CHARS + 1);
    const boundary = cut.lastIndexOf("-");
    slug = boundary > 0 ? cut.slice(0, boundary) : cut.slice(0, MAX_SLUG_CHARS);
  }
  slug = slug.replace(/-+$/g, "");
  return slug === "" ? "decision" : slug;
}

// Splits the log into entries. An entry starts at a `## YYYY-MM-DD: <heading>` line outside a code fence and runs
// to the line before the next such heading. The range ends at the entry's last non-blank line, so it matches the
// `DECISIONS.md:A-B` form that citations use. Text before the first entry (the file title) belongs to no entry.
function parseEntries(text) {
  const lines = text.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  const starts = [];
  let fence = null;
  lines.forEach(function (line, index) {
    const mark = FENCE_LINE.exec(line);
    if (mark) {
      const kind = mark[1].charAt(0);
      if (fence === null) fence = { kind: kind, size: mark[1].length };
      else if (fence.kind === kind && mark[1].length >= fence.size) fence = null;
      return;
    }
    if (fence !== null) return;
    const heading = ENTRY_HEADING.exec(line);
    if (!heading) return;
    const year = Number(heading[1]);
    const month = Number(heading[2]);
    const day = Number(heading[3]);
    if (!isValidDate(year, month, day)) {
      throw new Error("invalid date in heading at line " + (index + 1));
    }
    starts.push({ index: index, date: heading[1] + heading[2] + heading[3], heading: heading[4] });
  });

  const perDate = {};
  return starts.map(function (entry, i) {
    const nextIndex = i + 1 < starts.length ? starts[i + 1].index : lines.length;
    let endIndex = nextIndex - 1;
    while (endIndex > entry.index && lines[endIndex].trim() === "") endIndex--;
    perDate[entry.date] = (perDate[entry.date] || 0) + 1;
    if (perDate[entry.date] > MAX_PER_DATE) {
      throw new Error("more than " + MAX_PER_DATE + " entries dated " + entry.date);
    }
    const nn = String(perDate[entry.date]).padStart(2, "0");
    return {
      id: entry.date + "-" + nn + "-" + slugify(entry.heading),
      date: entry.date,
      heading: entry.heading,
      start: entry.index + 1,
      end: endIndex + 1,
      text: lines.slice(entry.index, endIndex + 1).join("\n"),
    };
  });
}

function sourceRange(entry) {
  return LOG_NAME + ":" + entry.start + "-" + entry.end;
}

function renderDecisionFile(entry) {
  return "# " + entry.heading + "\n\nSource: " + sourceRange(entry) + "\n\n" + entry.text + "\n";
}

function formatDate(compact) {
  return compact.slice(0, 4) + "-" + compact.slice(4, 6) + "-" + compact.slice(6, 8);
}

function escapeCell(text) {
  return text.replace(/\|/g, "\\|");
}

// Mapping table of old line range to new file. `statuses` is an optional array parallel to `entries`.
function renderMapping(entries, statuses) {
  const rows = entries.map(function (entry, i) {
    return "| " + sourceRange(entry) + " | decisions/" + entry.id + ".md | " + statuses[i] + " |";
  });
  return ["| Old range | New file | Status |", "|---|---|---|"].concat(rows).join("\n") + "\n";
}

function renderIndex(rows) {
  const header = [
    "# Decisions index",
    "",
    "Generated by `scripts/migrate-decisions.js`; regenerate it, never edit it by hand.",
    "Each decision file is written once and never modified; a correction is a new file that cites the earlier id.",
    "`DECISIONS.md` is the frozen legacy log; the Source column gives the old line range of a migrated entry.",
    "",
    "| Id | Date | Heading | Source |",
    "|---|---|---|---|",
  ];
  const body = rows.map(function (row) {
    return "| [" + row.id + "](" + row.id + ".md) | " + formatDate(row.date) + " | " + escapeCell(row.heading) + " | " +
      row.source + " |";
  });
  return header.concat(body).join("\n") + "\n";
}

// Refuses a symlinked or non-directory decisions/ path. Returns true when the directory exists.
function guardDecisionsDir(dir) {
  let stat;
  try {
    stat = fs.lstatSync(dir);
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
  if (stat.isSymbolicLink()) throw new Error("decisions/ is a symlink; refusing to write through it");
  if (!stat.isDirectory()) throw new Error("decisions/ exists and is not a directory");
  return true;
}

// Reads the heading and source of each decision file. Skips, with a warning, a file that is not a regular file or
// does not match the id format.
function readDecisionRows(dir) {
  const rows = [];
  fs.readdirSync(dir).forEach(function (name) {
    if (name === INDEX_NAME) return;
    const match = DECISION_FILE.exec(name);
    const full = path.join(dir, name);
    if (!match || !fs.lstatSync(full).isFile()) {
      log("warn", "index-skip", { file: name, reason: "not a decision file" });
      return;
    }
    const lines = fs.readFileSync(full, "utf8").split("\n");
    const heading = /^# (.*?)\r?$/.exec(lines[0] || "");
    const source = lines.map(function (line) { return SOURCE_LINE.exec(line); }).find(Boolean);
    if (!heading) log("warn", "index-heading-missing", { file: name });
    if (!source) log("warn", "index-source-missing", { file: name });
    rows.push({
      id: name.slice(0, -3),
      date: match[1],
      heading: heading ? heading[1] : name.slice(0, -3),
      source: source ? (source[2] ? source[1] : "new") : "unknown",
    });
  });
  return rows.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
}

// Overwrites index.md through a temp file and rename, so a symlink at index.md is replaced and never followed.
function writeIndex(dir) {
  const rows = readDecisionRows(dir);
  const target = path.join(dir, INDEX_NAME);
  const temp = path.join(dir, INDEX_NAME + ".tmp-" + process.pid);
  fs.writeFileSync(temp, renderIndex(rows), { flag: "wx" });
  fs.renameSync(temp, target);
  return rows.length;
}

function readLog(opts) {
  const logPath = opts.source || path.join(opts.root, LOG_NAME);
  const dir = path.join(opts.root, DECISIONS_DIR);
  if (path.resolve(logPath).indexOf(path.resolve(dir) + path.sep) === 0) {
    throw new UsageError("--source must not sit inside decisions/");
  }
  return parseEntries(fs.readFileSync(logPath, "utf8"));
}

function entryExists(dir, entry) {
  try {
    fs.lstatSync(path.join(dir, entry.id + ".md"));
    return true;
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
}

function cmdPlan(opts) {
  const entries = readLog(opts);
  const dir = path.join(opts.root, DECISIONS_DIR);
  const dirExists = guardDecisionsDir(dir);
  const statuses = entries.map(function (entry) {
    return dirExists && entryExists(dir, entry) ? "kept" : "to write";
  });
  process.stdout.write(renderMapping(entries, statuses));
  return 0;
}

function cmdExtract(opts) {
  const entries = readLog(opts);
  const dir = path.join(opts.root, DECISIONS_DIR);
  if (!guardDecisionsDir(dir)) fs.mkdirSync(dir, { recursive: true });
  const statuses = entries.map(function (entry) {
    try {
      fs.writeFileSync(path.join(dir, entry.id + ".md"), renderDecisionFile(entry), { flag: "wx" });
      return "written";
    } catch (err) {
      // Write-once: an existing file (or a symlink planted at the name) is left as it is.
      if (err.code === "EEXIST") return "kept";
      throw err;
    }
  });
  const indexed = writeIndex(dir);
  process.stdout.write(renderMapping(entries, statuses));
  log("info", "extract-done", {
    entries: entries.length,
    written: statuses.filter(function (s) { return s === "written"; }).length,
    indexRows: indexed,
  });
  return 0;
}

function cmdIndex(opts) {
  const dir = path.join(opts.root, DECISIONS_DIR);
  if (!guardDecisionsDir(dir)) throw new UsageError("decisions/ does not exist under --root");
  const indexed = writeIndex(dir);
  log("info", "index-done", { indexRows: indexed });
  return 0;
}

// `git diff --exit-code` compares the working tree to <ref>: 0 identical, 1 different, 128 or more git error.
function cmdVerifyFrozen(opts) {
  if (!GIT_REF.test(opts.ref)) throw new UsageError("not a usable git ref: " + opts.ref);
  // Outside a repository `git diff` falls back to a plain file comparison and can exit 1; require a work tree first.
  const probe = childProcess.spawnSync(
    "git", ["-C", opts.root, "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" });
  if (probe.error) throw probe.error;
  if (probe.status !== 0 || probe.stdout.trim() !== "true") {
    throw new Error("--root is not a git repository: " + opts.root);
  }
  const result = childProcess.spawnSync(
    "git", ["-C", opts.root, "diff", "--exit-code", "--quiet", opts.ref, "--", LOG_NAME], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status === 0) return 0;
  if (result.status === 1) {
    log("error", "frozen-log-changed", { ref: opts.ref, breach: "NFR-047" });
    return 1;
  }
  throw new Error("git diff failed with status " + result.status + ": " + String(result.stderr).trim());
}

function parseArgs(argv) {
  const command = argv[0];
  if (COMMANDS.indexOf(command) === -1) throw new UsageError("first argument must be one of " + COMMANDS.join(", "));
  const opts = { command: command, root: null, source: null, ref: null };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--root" || arg === "--source") {
      if (i + 1 >= argv.length) throw new UsageError(arg + " needs a value");
      opts[arg.slice(2)] = argv[++i];
    } else if (arg.charAt(0) === "-") {
      throw new UsageError("unknown flag " + arg);
    } else if (command === "verify-frozen" && opts.ref === null) {
      opts.ref = arg;
    } else {
      throw new UsageError("unexpected argument " + arg);
    }
  }
  if (opts.root === null) throw new UsageError("--root is required");
  if (command === "verify-frozen" && opts.ref === null) throw new UsageError("verify-frozen needs a git ref");
  if (opts.source !== null && (command === "index" || command === "verify-frozen")) {
    throw new UsageError("--source applies to plan and extract only");
  }
  opts.root = path.resolve(opts.root);
  return opts;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    log("error", "usage", { message: err.message });
    console.error(USAGE);
    return 2;
  }
  const handlers = { plan: cmdPlan, extract: cmdExtract, index: cmdIndex, "verify-frozen": cmdVerifyFrozen };
  try {
    return handlers[opts.command](opts);
  } catch (err) {
    log("error", err instanceof UsageError ? "usage" : "operation-failed",
      { command: opts.command, code: err.code, message: err.message });
    return 2;
  }
}

if (require.main === module) {
  // A single bad input must not leave a stack trace and an undefined exit code.
  process.on("uncaughtException", function (err) {
    log("fatal", "uncaught-exception", { message: err.message, stack: err.stack });
    process.exit(2);
  });
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  slugify: slugify,
  parseEntries: parseEntries,
  renderDecisionFile: renderDecisionFile,
  renderIndex: renderIndex,
  renderMapping: renderMapping,
  readDecisionRows: readDecisionRows,
  parseArgs: parseArgs,
  main: main,
};
