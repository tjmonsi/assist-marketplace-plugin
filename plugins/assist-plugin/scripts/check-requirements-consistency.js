#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-375|FR-376] Advisory consistency check for a requirements set: each requirement's Markdown row against its JSON
// projection, and the Markdown against itself (revision counts, cross-references, status-cell grammar, retired terms).
// It prints one line per mismatch: "<ID or -> <check> <file>:<line> [short token]". Such a line holds no document
// prose, and a reader treats it as data [NFR-054].
//
// Arguments and input files are hostile data: nothing in them is run, no process is started, and no file is written
// [NFR-053]. The configuration and the default retired-terms list are read beside this script, never from the working
// directory [FR-376].
//
// Usage (from any directory):
//   node scripts/check-requirements-consistency.js PATH [JSON] [--retired-terms FILE]
// PATH is a requirements folder or one Markdown file. The JSON projection (requirements-<slug>.json) is found beside the
// Markdown; JSON names it instead for a set of one slug. A set with no projection gets the Markdown-only checks.
//
// Exit codes [FR-376]: 0 the check ran (with or without mismatches), 2 operational error (usage, unreadable input, JSON
// that does not parse, missing configuration). The check never exits 1.
// No dependencies; ES2015 syntax only.
"use strict";

const USAGE = "Usage: node scripts/check-requirements-consistency.js PATH [JSON] [--retired-terms FILE]";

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
let md;
try {
  fs = require("fs");
  path = require("path");
  md = require("./lib/requirements-markdown.js");
} catch (err) {
  if (require.main !== module) throw err;
  failHard(err);
}

const CONFIG_FILE = path.join(__dirname, "requirements-consistency.config.json");
const TOKEN_MAX = 60;

function loadConfig() {
  const config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  const lists = ["statusWords", "sourceKeyStatuses", "sourceKeyPatterns"];
  if (!config || lists.some(function (key) { return !Array.isArray(config[key]); }) || typeof config.retiredTermsFile !== "string") {
    throw new Error("configuration is incomplete");
  }
  config.sourceKeys = config.sourceKeyPatterns.map(function (pattern) { return new RegExp(pattern); });
  return config;
}

function readTerms(file) {
  return fs.readFileSync(file, "utf8")
    .split("\n")
    .map(function (line) { return line.trim(); })
    .filter(function (line) { return line !== "" && line.charAt(0) !== "#"; });
}

// A value that reaches the output stays on one line and stays short.
function clean(value) {
  return String(value).replace(/[\x00-\x1f\x7f\u2028\u2029]/g, "?");
}

function shortPath(file) {
  const relative = path.relative(process.cwd(), file);
  return clean(relative && relative.indexOf("..") !== 0 && !path.isAbsolute(relative) ? relative : file);
}

function mismatch(out, id, check, file, line, token) {
  let text = (id || "-") + " " + check + " " + shortPath(file) + ":" + line;
  if (token !== undefined) text += " " + clean(token).slice(0, TOKEN_MAX);
  if (out.indexOf(text) === -1) out.push(text);
}

// Line of the first "id": "<id>" in the JSON text, for a mismatch that only the JSON side can locate.
function jsonLine(text, id) {
  const at = text.search(new RegExp("\"id\"\\s*:\\s*\"" + id + "\""));
  return at === -1 ? 1 : text.slice(0, at).split("\n").length;
}

function sameIds(a, b) {
  return md.unique(a).sort().join() === md.unique(b).sort().join();
}

// [FR-375] One Markdown requirement against its JSON entry: statement, source, status words, scenarios.
function compareEntry(out, found, actual) {
  const expected = md.projectItem(found.item, found.doc.header);
  function report(check, token, line) {
    mismatch(out, expected.id, check, found.doc.file, line || found.item.line, token);
  }
  if (md.normalize(actual.text || "") !== expected.text) report("statement");
  const traces = Array.isArray(actual.traces_to) ? actual.traces_to.map(String) : [];
  const sourceDiffers = typeof actual.source === "string" && md.normalize(actual.source) !== md.normalize(found.item.source);
  if (!sameIds(traces, expected.traces_to) || sourceDiffers) report("source");
  if (md.normalize(actual.status || "") !== (expected.status || "")) report("status-words", "md=" + (expected.status ? "set" : "none") + " json=" + (actual.status ? "set" : "none"));
  const scenarios = Array.isArray(actual.scenarios) ? actual.scenarios : [];
  if (scenarios.length !== expected.scenarios.length) report("scenario-count", "md=" + expected.scenarios.length + " json=" + scenarios.length);
  for (let i = 0; i < Math.min(scenarios.length, expected.scenarios.length); i++) {
    if (md.normalize((scenarios[i] && scenarios[i].name) || "") !== expected.scenarios[i].name) {
      report("scenario-title", "#" + (i + 1), found.item.scenarios[i].line);
    }
  }
}

function compareJson(out, jsonFile, docs) {
  const text = fs.readFileSync(jsonFile, "utf8");
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.requirements)) throw new Error("JSON projection has no requirements array");
  const expected = new Map();
  docs.forEach(function (doc) {
    doc.items.forEach(function (item) { expected.set(item.id, { doc: doc, item: item }); });
  });
  const seen = new Set();
  data.requirements.forEach(function (actual) {
    const id = actual && typeof actual.id === "string" && new RegExp("^" + md.ID_SOURCE + "$").test(actual.id) ? actual.id : null;
    if (id === null) {
      mismatch(out, null, "id-invalid", jsonFile, 1);
    } else if (seen.has(id)) {
      mismatch(out, id, "id-duplicate-in-json", jsonFile, jsonLine(text, id));
    } else if (!expected.has(id)) {
      mismatch(out, id, "id-missing-in-markdown", jsonFile, jsonLine(text, id));
    } else {
      compareEntry(out, expected.get(id), actual);
    }
    if (id !== null) seen.add(id);
  });
  expected.forEach(function (found, id) {
    if (!seen.has(id)) mismatch(out, id, "id-missing-in-json", found.doc.file, found.item.line);
  });
}

// [FR-375] A count a revision row states ("15 FRs added") against the list of IDs that follows it in the same sentence.
function checkRevisionCounts(out, doc) {
  const stated = /\b(\d+)\s+(?:new\s+|Draft\s+)?(FR|NFR|UR|BR|requirement)s?\b/g;
  const list = new RegExp("^[^;0-9]{0,30}?(" + md.ID_SOURCE + "(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+|\\s+to\\s+|\\s+through\\s+)" + md.ID_SOURCE + ")*)");
  doc.revisionRows.forEach(function (row) {
    row.text.split(/;|\.\s+/).forEach(function (sentence) {
      const plain = md.normalize(sentence);
      let match;
      stated.lastIndex = 0;
      while ((match = stated.exec(plain)) !== null) {
        const listed = list.exec(plain.slice(match.index + match[0].length));
        if (!listed) continue;
        const kind = match[2];
        const ids = md.unique(md.expandIds(listed[1])).filter(function (id) {
          return kind === "requirement" || id.indexOf(kind + "-") === 0;
        });
        if (ids.length > 0 && ids.length !== Number(match[1])) {
          mismatch(out, null, "revision-count", doc.file, row.line, "stated=" + match[1] + " listed=" + ids.length);
        }
      }
    });
  });
}

function checkCrossReferences(out, doc, defined) {
  const cited = new RegExp("\\b" + md.ID_SOURCE + "\\b", "g");
  doc.lines.forEach(function (entry) {
    (entry.text.match(cited) || []).forEach(function (id) {
      if (!defined.has(id)) mismatch(out, entry.id, "cross-reference", doc.file, entry.line, id);
    });
  });
}

// [FR-375] Each ";" part of a status cell names a status; a Proposed or Open part cites a source key.
function checkStatusGrammar(out, doc, config) {
  doc.statusCells.forEach(function (cell) {
    md.normalize(cell.text).split(";").forEach(function (raw, index) {
      const part = raw.trim();
      if (part === "") return;
      const word = /^[A-Za-z]*/.exec(part)[0];
      let problem = null;
      if (config.statusWords.indexOf(word) === -1) {
        problem = "unknown-status";
      } else if (config.sourceKeyStatuses.indexOf(word) !== -1 && !config.sourceKeys.some(function (key) { return key.test(part); })) {
        problem = "no-source-key";
      }
      if (problem) mismatch(out, cell.id, "status-grammar", doc.file, cell.line, "part=" + (index + 1) + " " + problem);
    });
  });
}

function checkRetiredTerms(out, doc, terms) {
  doc.lines.forEach(function (entry) {
    if (/revision history/i.test(entry.section)) return;
    const lower = entry.text.toLowerCase();
    terms.forEach(function (term) {
      if (lower.indexOf(term.toLowerCase()) !== -1) mismatch(out, entry.id, "retired-term", doc.file, entry.line, term);
    });
  });
}

function historyOf(file) {
  const history = path.join(path.dirname(file), "revision-history", path.basename(file));
  return fs.existsSync(history) ? md.readDocument(history, true) : null;
}

// The projection beside a set: requirements-<slug>.json, or for a file outside the naming, <name>.json.
function projectionFor(dir, key, slug) {
  const names = slug === null ? [key + ".json", "requirements-" + key + ".json"] : ["requirements-" + slug + ".json"];
  const found = names.map(function (name) { return path.join(dir, name); }).filter(function (file) { return fs.existsSync(file); });
  return found.length > 0 ? found[0] : null;
}

// Runs every check and returns the mismatch lines. Throws on an operational error.
function runCheck(target, options) {
  const opts = options || {};
  const config = loadConfig();
  const terms = readTerms(opts.retiredTerms || path.resolve(__dirname, config.retiredTermsFile));
  const resolved = path.resolve(target);
  const isDir = fs.statSync(resolved).isDirectory();
  const dir = isDir ? resolved : path.dirname(resolved);
  const siblings = md.listMarkdown(dir);
  const parsed = new Map();
  function read(file) {
    if (!parsed.has(file)) parsed.set(file, md.readDocument(file, false));
    return parsed.get(file);
  }

  const targets = isDir ? siblings : [resolved];
  if (targets.length === 0) throw new Error("no Markdown file in the folder");
  const groups = new Map();
  targets.forEach(function (file) {
    const slug = md.slugOf(path.basename(file));
    const key = slug === null ? path.basename(file).replace(/\.[^.]*$/, "") : slug;
    if (!groups.has(key)) {
      // A single named set file still compares the whole set of its slug against the one projection.
      const members = slug === null
        ? [file]
        : siblings.filter(function (other) { return md.slugOf(path.basename(other)) === slug; });
      if (members.indexOf(file) === -1) members.push(file);
      groups.set(key, { slug: slug, members: members });
    }
  });

  // Cross-references resolve across every requirements document in the folder.
  const defined = new Set();
  md.unique(siblings.concat(targets)).forEach(function (file) {
    read(file).items.forEach(function (item) { defined.add(item.id); });
  });

  const out = [];
  if (opts.json && groups.size !== 1) throw new Error("a JSON path needs a set of one project");
  groups.forEach(function (group, key) {
    const docs = group.members.map(read);
    const jsonFile = opts.json ? path.resolve(opts.json) : projectionFor(dir, key, group.slug);
    if (jsonFile !== null) compareJson(out, jsonFile, docs);
  });
  targets.forEach(function (file) {
    const doc = read(file);
    const history = historyOf(file);
    [doc].concat(history ? [history] : []).forEach(function (each) {
      checkRevisionCounts(out, each);
      checkCrossReferences(out, each, defined);
    });
    checkStatusGrammar(out, doc, config);
    checkRetiredTerms(out, doc, terms);
  });
  return out;
}

function parseArgs(argv) {
  const opts = { target: null, json: null, retiredTerms: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--retired-terms" || arg.indexOf("--retired-terms=") === 0) {
      const value = arg === "--retired-terms" ? argv[++i] : arg.slice("--retired-terms=".length);
      if (!value || opts.retiredTerms !== null) throw new Error("--retired-terms takes one value, once");
      opts.retiredTerms = value;
    } else if (arg.charAt(0) === "-") {
      throw new Error("unknown flag");
    } else if (opts.target === null) {
      opts.target = arg;
    } else if (opts.json === null) {
      opts.json = arg;
    } else {
      throw new Error("too many paths");
    }
  }
  if (opts.target === null) throw new Error("no path given");
  return opts;
}

function main(argv) {
  try {
    let opts;
    try {
      opts = parseArgs(argv);
    } catch (err) {
      reportError("usage", err.message);
      process.stderr.write(USAGE + "\n");
      return 2;
    }
    const lines = runCheck(opts.target, opts);
    if (lines.length > 0) process.stdout.write(lines.join("\n") + "\n");
    return 0;
  } catch (err) {
    // A parse error message can quote the input, so only the error code or name is printed.
    reportError("check-not-run", err.code || (err.name === "SyntaxError" ? "json-unparseable" : err.message));
    return 2;
  }
}

if (require.main === module) {
  process.stdout.on("error", function () { process.exit(2); });
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { runCheck: runCheck, main: main };
