#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-396] Advisory consistency check for a spec or design document. Every run checks that each cited requirement id
// (BR, UR, FR, NFR) exists in a requirements set of the checked document's project. Four more checks run when the document holds their marker
// and are reported as skipped otherwise [KL-23]; spec-consistency.config.json describes the syntax ("markerSyntax").
//
// Output on stdout, one line each:
//   <ID or -> <check> <file>:<line> [short token]     a mismatch; check is unknown-id, status-mark, closed-question,
//                                                    numeric-limit, or enumeration. No document prose [NFR-054].
//   skipped check <check> <no-marker|no-requirements-json>
//   skipped check status-mark conflicting-status ids=<ID,ID>
//   skipped set <name> <unreadable|oversized|unparseable> [uncertain=ID,ID]
//
// Arguments and input files are hostile data: nothing in them is run, no process is started, and no file is written
// [NFR-053]. The configuration is read from this script's folder, never from the working directory or the project.
//
// [FR-396] Requirements sets come from the project root: --root, else the nearest git root above the document. They are
// the BRD-, URD-, FR-NFR-<name>.md and requirements-<name>.json files directly in <root>/docs/requirements/ and <root>.
// A JSON file without the projection's shape is ignored, docs/requirements/ wins for one file name, and a set with a
// JSON file is read from it alone. The plugin's own requirements are never a substitute.
//
// Usage (from any directory):
//   node scripts/check-spec-consistency.js [--root <dir>] <document>
//
// Exit codes: 0 the check ran (with or without mismatches), 2 operational error (usage; document unreadable, over the
// size cap, or not UTF-8 text, or holding NUL; missing or incomplete configuration; no project root; no set found or
// readable; more set files or set bytes than the configured caps). The check never exits 1.
// No dependencies; ES2015 syntax only.
"use strict";

const USAGE = "Usage: node scripts/check-spec-consistency.js [--root <dir>] <document>";

function reportError(event, detail) {
  try {
    process.stderr.write(JSON.stringify({ level: "error", event: event, message: String(detail) }) + "\n");
  } catch (err) {
    // the exit code still says the check did not run
  }
}

// Node exits 1 on an uncaught error, which this check must never do, so the handlers come before any require.
function failHard(err) {
  reportError("check-failed", err && err.message ? err.message : err);
  process.exit(2);
}
if (require.main === module) {
  process.on("uncaughtException", failHard);
  process.on("unhandledRejection", failHard);
}

let fs;
let path;
let spec;
let requirements;
let findGitRoot;
try {
  fs = require("fs");
  path = require("path");
  spec = require("./lib/spec-markdown.js");
  requirements = require("./lib/requirements-markdown.js");
  findGitRoot = require("../hooks/lib/git-root.js").findGitRoot;
} catch (err) {
  if (require.main !== module) throw err;
  failHard(err);
}

const CONFIG_FILE = path.join(__dirname, "spec-consistency.config.json");
const TOKEN_MAX = 60;
const JSON_SET_FILE = /^requirements-([\s\S]+)\.json$/;

function failure(reason) {
  return Object.assign(new Error(reason), { reason: reason });
}

// The text of a regular file within the size cap. A device or pipe is refused before it can block the read.
function readText(file, maxBytes) {
  let buffer;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw failure("unreadable");
    if (stat.size > maxBytes) throw failure("oversized");
    buffer = fs.readFileSync(file);
  } catch (err) {
    throw err.reason ? err : failure("unreadable");
  }
  const text = buffer.toString("utf8");
  if (buffer.indexOf(0) !== -1 || !Buffer.from(text, "utf8").equals(buffer)) throw failure("unparseable");
  return text;
}

function loadConfig() {
  const config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  const lists = ["idPrefixes", "closedQuestionWords", "decidedMarks"];
  const markers = ["namespace", "openQuestion", "limit", "usesLimit", "enumeration", "usesEnumeration"];
  const caps = ["maxBytes", "maxSetFiles", "maxTotalBytes"];
  const complete = config &&
    caps.every(function (key) { return typeof config[key] === "number" && config[key] > 0; }) &&
    lists.every(function (key) { return Array.isArray(config[key]) && config[key].length > 0; }) &&
    config.idPrefixes.every(function (prefix) { return /^[A-Z]{1,8}$/.test(prefix); }) &&
    config.markers && markers.every(function (key) { return /^[a-z-]+$/.test(config.markers[key]); });
  if (!complete) throw new Error("configuration is incomplete");
  return config;
}

function projectRoot(rootArg, documentFile) {
  if (rootArg === undefined) {
    const found = findGitRoot(path.dirname(documentFile));
    if (found === null) throw new Error("no project root");
    return found;
  }
  const root = path.resolve(rootArg);
  let stat = null;
  try {
    stat = fs.statSync(root);
  } catch (err) {
    stat = null; // reported below: a missing or unreadable root has no fallback
  }
  if (stat === null || !stat.isDirectory()) throw new Error("root is not a directory");
  return root;
}

// The names of the regular files directly in one folder; none when the folder is absent.
function fileNames(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(function (entry) { return entry.isFile(); })
      .map(function (entry) { return entry.name; })
      .sort();
  } catch (err) {
    if (err.code === "ENOENT" || err.code === "ENOTDIR") return [];
    throw err;
  }
}

// One JSON candidate with its facts or the reason it cannot be read, or null when it is not a projection.
function jsonCandidate(file, config) {
  try {
    return { facts: spec.factsFromJson(readText(file, config.maxBytes), config.closedQuestionWords) };
  } catch (err) {
    return err.notProjection ? null : { error: err.reason || "unparseable" };
  }
}

// The requirements files a project offers, docs/requirements/ first.
function setFiles(root) {
  const files = [];
  [path.join(root, "docs", "requirements"), root].forEach(function (dir) {
    fileNames(dir).forEach(function (fileName) {
      const json = JSON_SET_FILE.exec(fileName);
      const name = json ? json[1] : requirements.slugOf(fileName);
      if (name !== null) files.push({ name: name, fileName: fileName, isJson: json !== null, file: path.join(dir, fileName) });
    });
  });
  return files;
}

// [NFR-053] Bounds the work a project can ask for, before any set file is read. Over a cap the check does not run.
function enforceCaps(files, config) {
  if (files.length > config.maxSetFiles) throw new Error("too many requirements files");
  let total = 0;
  files.forEach(function (found) {
    let size = 0;
    try {
      size = fs.statSync(found.file).size;
    } catch (err) {
      size = 0; // the read reports the file as unreadable
    }
    // A file over the per-file cap is skipped unread.
    if (size <= config.maxBytes) total += size;
  });
  if (total > config.maxTotalBytes) throw new Error("requirements files exceed the total size cap");
}

// [FR-396] The requirements sets of a project, sorted by name, each as { name, json, markdown }.
function findSets(root, config) {
  const files = setFiles(root);
  enforceCaps(files, config);
  const byFileName = new Map();
  // docs/requirements/ comes first, so it wins over a root-level file of the same name.
  files.forEach(function (found) {
    if (byFileName.has(found.fileName)) return;
    if (!found.isJson) {
      byFileName.set(found.fileName, { name: found.name, markdown: found.file });
      return;
    }
    const candidate = jsonCandidate(found.file, config);
    if (candidate) byFileName.set(found.fileName, { name: found.name, json: candidate });
  });
  const sets = new Map();
  byFileName.forEach(function (found) {
    if (!sets.has(found.name)) sets.set(found.name, { name: found.name, json: null, markdown: [] });
    if (found.json) sets.get(found.name).json = found.json;
    else sets.get(found.name).markdown.push(found.markdown);
  });
  return Array.from(sets.keys()).sort().map(function (name) { return sets.get(name); });
}

// The facts of one set: from its JSON projection, else from the headers of all its Markdown files.
function readSet(set, config) {
  if (set.json && set.json.error) throw failure(set.json.error);
  let facts;
  try {
    facts = set.json ? set.json.facts : { ids: [].concat.apply([], set.markdown.map(function (file) {
      return spec.idsFromMarkdown(readText(file, config.maxBytes));
    })) };
  } catch (err) {
    throw err.reason ? err : failure("unparseable");
  }
  if (facts.ids.length === 0) throw failure("unparseable");
  return facts;
}

// [FR-396] The union of every readable set. An unreadable set is listed, and does not end the run.
function loadKnown(sets, config) {
  const known = {
    ids: new Set(), statuses: new Map(), conflicting: new Set(), questions: new Map(),
    jsonSets: 0, skippedSets: 0, skipped: [],
  };
  sets.forEach(function (set) {
    let facts;
    try {
      facts = readSet(set, config);
    } catch (err) {
      known.skipped.push({ name: set.name, reason: err.reason });
      return;
    }
    facts.ids.forEach(function (id) { known.ids.add(id); });
    if (!facts.statuses) return;
    known.jsonSets++;
    facts.statuses.forEach(function (status, id) {
      const earlier = known.statuses.get(id);
      if (earlier !== undefined && spec.statusWord(earlier) !== spec.statusWord(status)) known.conflicting.add(id);
      known.statuses.set(id, status);
    });
    // A question id two sets share is closed only when both record it closed.
    facts.questions.forEach(function (closed, id) {
      known.questions.set(id, closed && known.questions.get(id) !== false);
    });
  });
  known.skippedSets = known.skipped.length;
  if (known.skippedSets === sets.length) throw new Error("no requirements set is found or readable");
  return known;
}

// A value that reaches the output stays on one line and stays short.
function clean(value) {
  return String(value).replace(/[\x00-\x1f\x7f\u2028\u2029]/g, "?");
}

function shortPath(file) {
  const relative = path.relative(process.cwd(), file);
  return clean(relative && relative.indexOf("..") !== 0 && !path.isAbsolute(relative) ? relative : file);
}

// Runs every check and returns the output lines. Throws on an operational error.
function runCheck(target, rootArg) {
  const config = loadConfig();
  const file = path.resolve(target);
  const text = readText(file, config.maxBytes);
  const known = loadKnown(findSets(projectRoot(rootArg, file), config), config);
  const result = spec.checkDocument(text, known, config);
  const lines = new Set();
  result.mismatches.forEach(function (found) {
    let line = (found.id ? clean(found.id).slice(0, TOKEN_MAX) : "-") + " " + found.check + " " + shortPath(file) + ":" + found.line;
    if (found.token !== undefined) line += " " + clean(found.token).slice(0, TOKEN_MAX);
    lines.add(line);
  });
  result.skipped.forEach(function (found) { lines.add("skipped check " + found.check + " " + found.reason); });
  const uncertain = result.uncertain.map(function (id) { return clean(id).slice(0, TOKEN_MAX); }).join(",");
  known.skipped.forEach(function (set) {
    const name = set.name.replace(/[^A-Za-z0-9_.-]/g, "?").slice(0, TOKEN_MAX);
    lines.add("skipped set " + name + " " + set.reason + (uncertain ? " uncertain=" + uncertain : ""));
  });
  return Array.from(lines);
}

// { document, root } for "[--root <dir>] <document>" in either order, else null. No value may start with "-".
function parseArgs(argv) {
  const parsed = { document: undefined, root: undefined };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i] === "--root" ? "root" : "document";
    const value = key === "root" ? argv[++i] : argv[i];
    if (parsed[key] !== undefined || !value || value.charAt(0) === "-") return null;
    parsed[key] = value;
  }
  return parsed.document === undefined ? null : parsed;
}

function main(argv) {
  try {
    const args = parseArgs(argv);
    if (args === null) {
      reportError("usage", "one document path and at most one --root are required");
      process.stderr.write(USAGE + "\n");
      return 2;
    }
    const lines = runCheck(args.document, args.root);
    if (lines.length > 0) process.stdout.write(lines.join("\n") + "\n");
    return 0;
  } catch (err) {
    // A parse error message can quote the input, so only the reason, error code, or name is printed.
    reportError("check-not-run", err.reason ? "document-" + err.reason : err.code || (err.name === "SyntaxError" ? "json-unparseable" : err.message));
    return 2;
  }
}

if (require.main === module) {
  process.stdout.on("error", function () { process.exit(2); });
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { runCheck: runCheck, main: main };
