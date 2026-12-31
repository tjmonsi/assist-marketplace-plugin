#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-396] Advisory consistency check for a spec or design document. Every run checks that each cited requirement id
// (BR, UR, FR, NFR) exists in a declared requirements set. Four more checks run when the document holds their marker
// and are reported as skipped otherwise [KL-23]; spec-consistency.config.json describes the syntax ("markerSyntax").
//
// Output on stdout, one line each:
//   <ID or -> <check> <file>:<line> [short token]     a mismatch; check is unknown-id, status-mark, closed-question,
//                                                    numeric-limit, or enumeration. No document prose [NFR-054].
//   skipped check <check> <no-marker|no-requirements-json>
//   skipped set <name> <unreadable|oversized|unparseable> [uncertain=ID,ID]
//
// Arguments and input files are hostile data: nothing in them is run, no process is started, and no file is written
// [NFR-053]. The configuration and the requirements sets are resolved from this script's folder, never from the working
// directory. The sets lie outside the plugin folder (docs/requirements/ of this repository), so a run from an installed
// plugin cache reads no set and exits 2 ("not run").
//
// Usage (from any directory):
//   node scripts/check-spec-consistency.js <document>
//
// Exit codes: 0 the check ran (with or without mismatches), 2 operational error (usage; document unreadable, over the
// size cap, or not UTF-8 text, or holding NUL; missing or incomplete configuration; no readable set). The check never exits 1.
// No dependencies; ES2015 syntax only.
"use strict";

const USAGE = "Usage: node scripts/check-spec-consistency.js <document>";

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
try {
  fs = require("fs");
  path = require("path");
  spec = require("./lib/spec-markdown.js");
} catch (err) {
  if (require.main !== module) throw err;
  failHard(err);
}

const CONFIG_FILE = path.join(__dirname, "spec-consistency.config.json");
const TOKEN_MAX = 60;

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
  const lists = ["idPrefixes", "requirementsSets", "closedQuestionWords", "decidedMarks"];
  const markers = ["namespace", "openQuestion", "limit", "usesLimit", "enumeration", "usesEnumeration"];
  const complete = config && typeof config.maxBytes === "number" && config.maxBytes > 0 &&
    lists.every(function (key) { return Array.isArray(config[key]) && config[key].length > 0; }) &&
    config.idPrefixes.every(function (prefix) { return /^[A-Z]{1,8}$/.test(prefix); }) &&
    config.markers && markers.every(function (key) { return /^[a-z-]+$/.test(config.markers[key]); }) &&
    config.requirementsSets.every(function (set) {
      return set && typeof set.name === "string" &&
        (typeof set.json === "string" || (Array.isArray(set.markdown) && set.markdown.length > 0));
    });
  if (!complete) throw new Error("configuration is incomplete");
  return config;
}

// The facts of one declared set: from its JSON projection, else from the headers of all its Markdown files.
function readSet(set, config) {
  function read(location) { return readText(path.resolve(__dirname, location), config.maxBytes); }
  try {
    const facts = typeof set.json === "string"
      ? spec.factsFromJson(read(set.json), config.closedQuestionWords)
      : { ids: [].concat.apply([], set.markdown.map(function (file) { return spec.idsFromMarkdown(read(file)); })) };
    if (facts.ids.length === 0) throw failure("unparseable");
    return facts;
  } catch (err) {
    throw err.reason ? err : failure("unparseable");
  }
}

// [FR-396] The union of every readable declared set. An unreadable set is listed, and does not end the run.
function loadKnown(config) {
  const known = { ids: new Set(), statuses: new Map(), questions: new Map(), jsonSets: 0, skippedSets: 0, skipped: [] };
  config.requirementsSets.forEach(function (set) {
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
    facts.statuses.forEach(function (status, id) { known.statuses.set(id, status); });
    // A question id two sets share is closed only when both record it closed.
    facts.questions.forEach(function (closed, id) {
      known.questions.set(id, closed && known.questions.get(id) !== false);
    });
  });
  known.skippedSets = known.skipped.length;
  if (known.skippedSets === config.requirementsSets.length) throw new Error("no requirements set is readable");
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
function runCheck(target) {
  const config = loadConfig();
  const file = path.resolve(target);
  const text = readText(file, config.maxBytes);
  const known = loadKnown(config);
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
    lines.add("skipped set " + clean(set.name).slice(0, TOKEN_MAX) + " " + set.reason + (uncertain ? " uncertain=" + uncertain : ""));
  });
  return Array.from(lines);
}

function main(argv) {
  try {
    // A single "-..." argument is a flag, and the check takes none.
    if (argv.length !== 1 || argv[0] === "" || argv[0].charAt(0) === "-") {
      reportError("usage", "one document path is required");
      process.stderr.write(USAGE + "\n");
      return 2;
    }
    const lines = runCheck(argv[0]);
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
