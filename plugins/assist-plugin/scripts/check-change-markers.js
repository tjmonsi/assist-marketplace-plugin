#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-411] Advisory leftover-marker check (specs/spec-current-state-checks.md, Requirement: Marker check script): lists
// change markers left in current documents and code. It blocks nothing and finds markers, not stale meaning.
//
// Output on stdout:
//   <marker> <file>:<line>            sorted by file and line
//   skipped <file>: <reason>
//   checked <n> files: <m> markers    last line
//
// [NFR-056] File content is data: nothing in it is run, only files under the root and the root .gitignore are opened,
// symlinks are not followed, and nothing is written.
//
// Usage:
//   node scripts/check-change-markers.js [--root <dir>] [<file>...]
//
// Exit codes: 0 the check ran, 2 it did not (no root, bad arguments, a named file outside the root, more than 10,000
// files, or more than 200,000 markers).
// No dependencies; ES2015 syntax only.
"use strict";

const USAGE = "Usage: node scripts/check-change-markers.js [--root <dir>] [<file>...]";

function reportError(event, detail) {
  try {
    process.stderr.write(JSON.stringify({ level: "error", event: event, message: String(detail) }) + "\n");
  } catch (err) {
    // the exit code still says the check did not run
  }
}

// Node exits 1 on an uncaught error, which this check must never do, so the handlers come before any require.
function failHard(err) {
  reportError("check-failed", err && err.stack ? err.stack : err);
  process.exit(2);
}
if (require.main === module) {
  process.on("uncaughtException", failHard);
  process.on("unhandledRejection", failHard);
}

let fs;
let path;
let md;
let codeRules;
let findGitRoot;
try {
  fs = require("fs");
  path = require("path");
  md = require("./lib/requirements-markdown.js");
  codeRules = require("../hooks/lib/code-rules.js");
  findGitRoot = require("../hooks/lib/git-root.js").findGitRoot;
} catch (err) {
  if (require.main !== module) throw err;
  failHard(err);
}

const MAX_BYTES = 5242880;
const MAX_FILES = 10000;
const MAX_MARKERS = 200000;

const HEADING = /^ {0,3}#{1,6}\s+(?!\s)(.*)$/;
const DELTA_TITLE = /^(?:ADDED|MODIFIED|REMOVED)\s+Requirements\b/;
const SUPERSEDED = /superseded by|this entry supersedes|at the next fold|folded into the main body/i;
const PREVIOUSLY = /\bpreviously\b/i;
const REMOVED_NOTE = /\(removed (\d{4}-\d{2}-\d{2})\)/g;
const CITATION = /Change Log(?:s| entry| entries)?(?: of| dated)?[ \t:,(]{1,3}(\d{4}-\d{2}-\d{2})/g;
// The part of CITATION before the date, at the end of a line: "Log" or the date may wrap to the next one.
const CITATION_END = /Change(?: Log(?:s| entry| entries)?(?: of| dated)?[ \t:,(]{0,3})?$/;
// What a continuation line opens with: indentation and one comment or quote mark.
const LINE_PREFIX = /^\s*(?:\/\/+|\/\*+|\*+|#+|--+|<!--|>+|%+)?\s*/;

// Whether a YYYY-MM-DD names a day that exists. Date.parse rolls 02-30 over to March, so it must read back unchanged.
function isDate(text) {
  const time = Date.parse(text + "T00:00:00Z");
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
}

// Whether a match of `pattern` (global, its first group a YYYY-MM-DD) holds a date that exists.
function holdsDate(line, pattern) {
  pattern.lastIndex = 0;
  let match;
  while ((match = pattern.exec(line)) !== null) {
    if (isDate(match[1])) return true;
  }
  return false;
}

// Whether a citation starts on `line` and ends, with its date, on `next`. Only a match from the start of the joined text
// counts, so a whole citation on `next` is left to that line.
function wrapsCitation(line, next) {
  const end = CITATION_END.exec(line.trim());
  if (end === null) return false;
  const head = end[0];
  const joined = head + (head.endsWith("(") ? "" : " ") + next.replace(LINE_PREFIX, "");
  CITATION.lastIndex = 0;
  const match = CITATION.exec(joined);
  return match !== null && match.index === 0 && isDate(match[1]);
}

// [FR-411] The markers of one line, in the order of the spec's table. `title` is null outside a Markdown heading, and
// `next` is the line a citation may wrap to, "" for none.
function markersOf(line, title, next) {
  const found = [];
  if (title !== null && md.isChangeLogTitle(title)) found.push("change-log-heading");
  if (title !== null && DELTA_TITLE.test(title)) found.push("delta-heading");
  if (line.startsWith("**Was:**") || line.startsWith("**Now:**")) found.push("was-now");
  if (SUPERSEDED.test(line)) found.push("superseded");
  if (PREVIOUSLY.test(line)) found.push("previously");
  if (holdsDate(line, REMOVED_NOTE)) found.push("removed-note");
  if (title === null && (holdsDate(line, CITATION) || wrapsCitation(line, next))) found.push("change-log-citation");
  return found;
}

// [FR-411] One { line, marker } per match. Fences and headings exist in Markdown files only. Stops once the matches pass
// `limit`, so that a file of short marker lines cannot grow the report without bound [NFR-056].
function scan(text, markdown, limit) {
  const fenced = md.fenceSkipper();
  const matches = [];
  const lines = text.split("\n");
  for (let index = 0; index < lines.length && matches.length <= limit; index++) {
    const line = lines[index].replace(/\r$/, "");
    if (markdown && fenced(line)) continue;
    const heading = markdown ? HEADING.exec(line) : null;
    // A Markdown heading starts its own block, so no citation wraps into one.
    let next = (lines[index + 1] || "").replace(/\r$/, "");
    if (markdown && HEADING.test(next)) next = "";
    markersOf(line, heading ? md.normalize(heading[1]) : null, next).forEach(function (marker) {
      matches.push({ line: index + 1, marker: marker });
    });
  }
  return matches;
}

// The plain names and paths of the root .gitignore; a line with a wildcard or "!" is not applied.
function ignoreRules(root) {
  const file = path.join(root, ".gitignore");
  let text = "";
  try {
    const stat = fs.lstatSync(file);
    if (stat.isFile() && stat.size <= MAX_BYTES) text = fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err.code !== "ENOENT") reportError("gitignore-unreadable", md.printable(err.message));
  }
  // Sets, so that a long .gitignore costs nothing per walked entry.
  const rules = { names: new Set(), directoryNames: new Set(), paths: new Set(), directoryPaths: new Set() };
  text.split("\n").forEach(function (raw) {
    const line = raw.trim();
    if (!line || line.charAt(0) === "#" || /[*?[!]/.test(line)) return;
    const parts = line.split("/");
    const directoryOnly = parts[parts.length - 1] === "";
    const segments = parts.filter(Boolean);
    if (!segments.length) return;
    // As in git, a name with no inner or leading "/" matches at any depth.
    const anywhere = segments.length === 1 && line.charAt(0) !== "/";
    const set = anywhere
      ? directoryOnly ? rules.directoryNames : rules.names
      : directoryOnly ? rules.directoryPaths : rules.paths;
    set.add(segments.join("/"));
  });
  return rules;
}

function isIgnored(segments, isDirectory, rules) {
  let prefix = "";
  return segments.some(function (segment, at) {
    prefix = at ? prefix + "/" + segment : segment;
    if (rules.names.has(segment) || rules.paths.has(prefix)) return true;
    const directory = isDirectory || at < segments.length - 1;
    return directory && (rules.directoryNames.has(segment) || rules.directoryPaths.has(prefix));
  });
}

// [FR-411] Why a path (relative to the root, "/" separated) is left out, or null. Records keep their markers.
function exclusion(relative, isDirectory, rules) {
  const segments = relative.split("/");
  const name = segments[segments.length - 1];
  const directories = isDirectory ? segments : segments.slice(0, -1);
  const inside = directories.join("/") + "/";
  if (segments.some(function (segment) { return segment.charAt(0) === "."; })) return "dot name";
  if (segments.indexOf("node_modules") !== -1) return "node_modules";
  if (
    directories[0] === "decisions" ||
    relative === "DECISIONS.md" ||
    name === "CHANGELOG.md" ||
    directories.indexOf("revision-history") !== -1 ||
    inside.startsWith("docs/task-plans/done/") ||
    inside.startsWith("docs/records/")
  ) {
    return "record";
  }
  if (segments.length === 1 && name.startsWith("task-plan-") && name.endsWith(".md")) return "root task plan";
  if (name.endsWith(".review.md")) return "review file";
  if (isIgnored(segments, isDirectory, rules)) return "named by .gitignore";
  return null;
}

function checkedByDefault(name) {
  const extension = codeRules.extensionOf(name);
  return extension === "md" || extension === "mmd" || codeRules.CODE_EXTENSIONS.indexOf(extension) !== -1;
}

// Every file to check under the root, relative to it. Stops once the count passes MAX_FILES.
function walk(root, rules, skipped) {
  const files = [];
  const pending = [""];
  while (pending.length && files.length <= MAX_FILES) {
    const directory = pending.pop();
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, directory), { withFileTypes: true });
    } catch (err) {
      skipped.push({ file: directory || ".", reason: "unreadable" });
      continue;
    }
    entries.forEach(function (entry) {
      const relative = directory ? directory + "/" + entry.name : entry.name;
      if (entry.isSymbolicLink() || exclusion(relative, entry.isDirectory(), rules) !== null) return;
      if (entry.isDirectory()) pending.push(relative);
      else if (checkedByDefault(entry.name)) files.push(relative);
    });
  }
  return files;
}

// Why a named file cannot be checked, or null. Each part of the path is examined, so no symlink is followed.
function namedRefusal(root, relative, rules) {
  let current = root;
  let stat;
  try {
    const segments = relative.split("/");
    for (let i = 0; i < segments.length; i++) {
      current = path.join(current, segments[i]);
      stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) return "symlink";
    }
  } catch (err) {
    return err.code === "ENOENT" ? "not found" : "unreadable";
  }
  return exclusion(relative, stat.isDirectory(), rules);
}

// A named path relative to the root, or null when it lies outside it. The root may be reached through a symlink.
function relativeTo(roots, name) {
  const absolute = path.resolve(name);
  for (let i = 0; i < roots.length; i++) {
    const relative = path.relative(roots[i], absolute);
    if (relative && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)) {
      return relative.split(path.sep).join("/");
    }
  }
  return null;
}

// The text of a regular file within the size cap, or the reason it is skipped.
function readText(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) return { reason: "not a regular file" };
    if (stat.size > MAX_BYTES) return { reason: "over " + MAX_BYTES + " bytes" };
    return { text: fs.readFileSync(file, "utf8") };
  } catch (err) {
    return { reason: "unreadable" };
  }
}

// { root, names } from the arguments, or null for bad ones.
function parseArgs(argv) {
  let root;
  const names = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--root") {
      if (root !== undefined || !argv[i + 1]) return null;
      root = argv[++i];
    } else if (argv[i].charAt(0) === "-") {
      return null;
    } else {
      names.push(argv[i]);
    }
  }
  return { root: root, names: names };
}

function isExistingDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch (err) {
    return false;
  }
}

function fail(event, detail) {
  reportError(event, md.printable(detail));
  return 2;
}

function byName(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function main(argv) {
  const args = parseArgs(argv);
  if (args === null) return fail("bad-arguments", USAGE);
  const given = args.root === undefined ? findGitRoot(process.cwd()) : path.resolve(args.root);
  if (given === null || !isExistingDirectory(given)) return fail("no-root", "no project root; " + USAGE);
  const root = fs.realpathSync(given);
  const rules = ignoreRules(root);
  const skipped = [];

  let files;
  if (args.names.length) {
    files = new Set();
    for (const name of args.names) {
      const relative = relativeTo([root, given], name);
      if (relative === null) return fail("outside-root", "a named file is outside the root: " + name);
      const reason = namedRefusal(root, relative, rules);
      if (reason === null) files.add(relative);
      else skipped.push({ file: relative, reason: reason });
    }
    files = Array.from(files);
  } else {
    files = walk(root, rules, skipped);
  }
  if (files.length > MAX_FILES) return fail("too-many-files", "more than " + MAX_FILES + " files");

  const out = [];
  let checked = 0;
  for (const file of files.sort(byName)) {
    const read = readText(path.join(root, file));
    if (read.text === undefined) {
      skipped.push({ file: file, reason: read.reason });
      continue;
    }
    checked++;
    scan(read.text, codeRules.extensionOf(file) === "md", MAX_MARKERS - out.length).forEach(function (match) {
      out.push(match.marker + " " + md.printable(file) + ":" + match.line);
    });
    if (out.length > MAX_MARKERS) return fail("too-many-markers", "more than " + MAX_MARKERS + " markers");
  }
  const markers = out.length;
  skipped.forEach(function (each) {
    out.push("skipped " + md.printable(each.file) + ": " + each.reason);
  });
  out.push("checked " + checked + " files: " + markers + " markers");
  process.stdout.write(out.join("\n") + "\n");
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
