#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-408|NFR-055] Advisory lost-content check of a merge (specs/spec-current-state-checks.md, Requirement: Loss check
// script): lists each identifier of the earlier version that the merged version may have lost. It blocks nothing.
//
// Output on stdout:
//   missing <kind> <file>:<line> <identifier>       <kind>: requirement, scenario, limitation, rule, or ref
//   to-history <kind> <file>:<line> <identifier>    absent, and named under "## Removed text" of the history file
//   title-differs requirement <file>:<line> <identifier>
//   checked <n> identifiers: <m> missing, <h> to-history, <t> title-differs
//
// [NFR-056] File content is data: nothing in it is run, only the argument files are opened, and nothing is written.
//
// Usage:
//   node scripts/check-merge-loss.js --before <file> --after <file> [--before-design <file> --spec <file name>]
//     [--history <file>]
//
// Exit codes: 0 the check ran, 2 it did not (bad arguments; a file that is missing, unreadable, not a regular file, or
// over 5,242,880 bytes; a design reference with no section for the spec; or more identifiers than the caps allow). No
// other code is used.
// No dependencies; ES2015 syntax only.
"use strict";

const USAGE =
  "Usage: node scripts/check-merge-loss.js --before <file> --after <file> " +
  "[--before-design <file> --spec <file name>] [--history <file>]";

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
try {
  fs = require("fs");
  path = require("path");
  md = require("./lib/requirements-markdown.js");
} catch (err) {
  if (require.main !== module) throw err;
  failHard(err);
}

const MAX_BYTES = 5242880;
const PART_MAX = 60;
// [NFR-056] Caps for one run: a small file can repeat a long requirement name into every scenario key under it.
const MAX_ITEMS = 200000;
const MAX_KEY_CHARS = 20000000;
const FLAGS = ["--before", "--after", "--before-design", "--spec", "--history"];

const HEADING = /^ {0,3}(#{1,6})\s+(?!\s)(.*)$/;
// A heading or id cell that starts with an id takes that id, whatever text follows it.
const NUMBERED_REQUIREMENT = /^(?:\d+(?:\.\d+)*\.?\s+)?Requirement\s+(\d+[a-z]?)(?![\w-]|\.\d)(.*)$/;
const ITEM_REQUIREMENT = new RegExp("^(?:\\d+(?:\\.\\d+)*\\.?\\s+)?(" + md.ID_SOURCE + ")(?![\\w-])(.*)$");
const TITLED_REQUIREMENT = /^(?:\d+(?:\.\d+)*\.?\s+)?Requirement\s*:(.*)$/;
const UNNUMBERED_REQUIREMENT = /^(?:\d+(?:\.\d+)*\.?\s+)?Requirement\s/;
const SCENARIO = /^Scenario:(.*)$/;
// A row of a requirements document's scenario table: "FR-404: name", or "FR-401, FR-403: name".
const SCENARIO_CELL = new RegExp(
  "^(" + md.ID_SOURCE + "(?:, ?" + md.ID_SOURCE + ")*)(?: ?\\([^()]*\\))?:(.*)$"
);
// Ids of a refs field that expandIds does not read, such as KL-43 or UC-006.
const OTHER_REF = /\b(?!(?:BR|UR|FR|NFR)-)[A-Z]{1,10}-\d+[a-z]?\b/g;
const REQUIREMENT_ID = new RegExp("^" + md.ID_SOURCE + "(?![\\w-])");
const SCENARIO_OWNER = new RegExp("\\((" + md.ID_SOURCE + ")\\)$");
const REFS_FIELD = /^\s*(?:-\s+)?\*\*Requirement refs?:?\*\*:?/;
const RULE_ID = /^RULE-[\w-]+/;
const LIMITATION_ID = /^[A-Z]{1,10}-\d+[a-z]?(?![\w-])/;
// A label word followed by the end, a version, a comma, or "(": "(draft PR)" is part of a name.
const STATUS_LABEL = /^(?:Built|Planned|Draft|Deferred)(?=\s*(?:$|[,\d(]))/i;
const TRACE_TAG = /(?:BR|UR|FR|NFR|SPEC|KL)-\d/;

// The index of the bracket that opens the group closing at the end of `text`, else -1.
function groupStart(text, open, close) {
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text.charAt(i);
    if (c === close) depth++;
    else if (c === open && --depth === 0) return i;
  }
  return -1;
}

// [FR-403] A name without its trailing status labels "(Built 1.11.1)" and trace tags "[FR-359]". It takes normalized
// text: md.normalize is not idempotent, so each heading and cell goes through it exactly once, on every side.
function stripLabels(normalized) {
  let name = normalized.trim();
  for (;;) {
    const last = name.charAt(name.length - 1);
    if (last !== ")" && last !== "]") return name;
    const start = last === ")" ? groupStart(name, "(", ")") : groupStart(name, "[", "]");
    const label = last === ")" ? STATUS_LABEL : TRACE_TAG;
    if (start === -1 || !label.test(name.slice(start + 1, -1))) return name;
    name = name.slice(0, start).trim();
  }
}

// What follows the first ":" of the text after a heading's id, else "".
function titleAfter(rest) {
  const colon = rest.indexOf(":");
  return colon === -1 ? "" : stripLabels(rest.slice(colon + 1));
}

// The requirement a normalized heading title names: { name, title }, else null.
function requirementOf(text) {
  const byId = ITEM_REQUIREMENT.exec(text);
  if (byId) return { name: byId[1], title: titleAfter(byId[2]) };
  const name = stripLabels(text);
  const numbered = NUMBERED_REQUIREMENT.exec(name);
  if (numbered) return { name: "Requirement " + numbered[1], title: titleAfter(numbered[2]) };
  const titled = TITLED_REQUIREMENT.exec(name);
  if (titled) {
    const title = stripLabels(titled[1]);
    return title ? { name: title, title: "" } : null;
  }
  return UNNUMBERED_REQUIREMENT.test(name) ? { name: name, title: "" } : null;
}

// Whether a design reference heading names the spec file, bounded so that one name does not match inside another.
function namesSpec(title, spec) {
  for (let at = title.indexOf(spec); at !== -1; at = title.indexOf(spec, at + 1)) {
    if (!/[\w-]/.test(title.charAt(at - 1)) && !/[\w-]/.test(title.charAt(at + spec.length))) return true;
  }
  return false;
}

// [FR-408] Every identifier occurrence of one document. A block is the body, one Change Log entry, or (with `spec`, for a
// design reference) one section that names the spec; nothing else of a design reference is read. `budget` is shared by
// the documents of a run and is spent by each occurrence.
function gather(text, file, budget, spec) {
  const items = [];
  const fenced = md.fenceSkipper();
  const lines = String(text).split("\n").map(function (line) { return line.replace(/\r$/, ""); });
  let blocks = 0;
  let block = file + ":0";
  let active = spec === undefined;
  let owner = null;
  let limitationsSection = false;
  let table = null;
  let specSections = 0;

  function add(kind, parts, line, extra) {
    budget.items--;
    parts.forEach(function (part) { budget.chars -= part.length; });
    if (budget.items < 0 || budget.chars < 0) {
      throw new Error("over " + MAX_ITEMS + " identifiers or " + MAX_KEY_CHARS + " identifier characters: " + file);
    }
    items.push(Object.assign({ kind: kind, parts: parts, file: file, line: line, block: block }, extra));
  }

  function addRefs(value, line) {
    md.expandIds(value).forEach(function (id) { add("ref", [id], line); });
    OTHER_REF.lastIndex = 0;
    let match;
    while ((match = OTHER_REF.exec(value)) !== null) add("ref", [match[0]], line);
  }

  // One heading: moves between blocks, tracks the requirement that owns later scenarios, and gathers both.
  function readHeading(level, raw, line) {
    const title = md.normalize(raw);
    if (level <= 2) {
      if (spec !== undefined) {
        active = level === 2 && namesSpec(title, spec);
        block = file + ":" + ++blocks;
        if (active) specSections++;
      } else {
        block = file + ":" + (md.isChangeLogTitle(title) ? ++blocks : 0);
      }
      owner = null;
    }
    if (!active) return;
    limitationsSection = /known limitations/i.test(title);
    const scenario = SCENARIO.exec(title);
    if (scenario && level >= 3) {
      let name = stripLabels(scenario[1]);
      const suffix = SCENARIO_OWNER.exec(name);
      if (suffix) name = stripLabels(name.slice(0, suffix.index));
      const requirement = suffix ? suffix[1] : owner ? owner.name : "";
      add("scenario", requirement ? [requirement, name] : [name], line);
      return;
    }
    const requirement = level >= 2 ? requirementOf(title) : null;
    if (requirement) {
      owner = { name: requirement.name, level: level };
      add("requirement", [requirement.name], line, { title: requirement.title });
    } else if (owner && level <= owner.level) {
      owner = null;
    }
  }

  function readRow(cells, line) {
    const first = stripLabels(md.normalize(cells[0] || ""));
    const rule = RULE_ID.exec(first);
    const limitation = table.limitations || limitationsSection ? LIMITATION_ID.exec(first) : null;
    const requirement = table.requirements ? REQUIREMENT_ID.exec(first) : null;
    const scenario = table.scenarios ? SCENARIO_CELL.exec(first) : null;
    if (scenario) {
      add("scenario", [scenario[1], stripLabels(scenario[2])], line);
    } else if (first === "Requirement refs" || first === "Requirement ref") {
      addRefs(cells[1] || "", line);
    } else if (rule) {
      add("rule", [rule[0]], line);
    } else if (limitation) {
      add("limitation", [limitation[0]], line);
    } else if (requirement) {
      add("requirement", [requirement[0]], line, { fromTable: true });
    }
  }

  lines.forEach(function (raw, index) {
    if (fenced(raw)) {
      table = null;
      return;
    }
    const line = index + 1;
    const heading = HEADING.exec(raw);
    if (heading) {
      table = null;
      readHeading(heading[1].length, heading[2].trim(), line);
      return;
    }
    if (!active) return;
    if (raw.trim().charAt(0) === "|") {
      if (table === null) {
        const header = md.isTableSeparator(lines[index + 1] || "");
        const columns = header
          ? md.splitCells(raw).map(function (cell) { return md.normalize(cell).toLowerCase(); })
          : [];
        table = {
          limitations: columns.indexOf("known limitation") !== -1,
          requirements: columns[0] === "id" && columns[1] === "requirement",
          scenarios: columns[0] === "fr: scenario",
        };
        if (header) return;
      }
      if (!md.isTableSeparator(raw)) readRow(md.splitCells(raw), line);
      return;
    }
    table = null;
    const refs = REFS_FIELD.exec(raw);
    if (refs) addRefs(raw.slice(refs[0].length).split("|")[0], line);
  });
  if (spec !== undefined && specSections === 0) {
    throw new Error('no "## " heading of ' + file + " names " + spec);
  }
  return items;
}

function keyOf(item) {
  return JSON.stringify([item.kind].concat(item.parts));
}

// Map of identifier key to Map of block to its occurrences. A summary table row is not a second definition of a
// requirement that the same block defines by a heading.
function byIdentifier(items) {
  const found = new Map();
  items.forEach(function (item) {
    const key = keyOf(item);
    if (!found.has(key)) found.set(key, new Map());
    const blocks = found.get(key);
    if (!blocks.has(item.block)) blocks.set(item.block, []);
    blocks.get(item.block).push(item);
  });
  found.forEach(function (blocks) {
    blocks.forEach(function (list, block) {
      const headed = list.filter(function (item) { return !item.fromTable; });
      if (headed.length) blocks.set(block, headed);
    });
  });
  return found;
}

function location(item) {
  const parts = item.parts.map(function (part) { return part.slice(0, PART_MAX); });
  return md.printable(item.file) + ":" + item.line + " " + md.printable(parts.join(" :: "));
}

// [FR-408] The report lines for the earlier version's items against the merged version's.
function compare(before, after, removed) {
  const merged = byIdentifier(after);
  const counts = { missing: 0, "to-history": 0, "title-differs": 0 };
  const out = [];
  function report(label, kind, item) {
    counts[label]++;
    out.push(label + " " + kind + " " + location(item));
  }

  const earlier = byIdentifier(before);
  earlier.forEach(function (blocks, key) {
    let largest = [];
    blocks.forEach(function (list) {
      if (list.length > largest.length) largest = list;
    });
    let have = 0;
    (merged.get(key) || new Map()).forEach(function (list) { have += list.length; });
    if (have >= largest.length) return;
    const item = largest[have];
    const moved =
      have === 0 &&
      (removed.has(item.parts.join(" :: ")) ||
        (item.kind === "scenario" && item.parts.length === 2 && removed.has(item.parts[0])));
    report(moved ? "to-history" : "missing", item.kind, item);
  });

  const titles = new Map();
  const differing = new Set();
  before.forEach(function (item) {
    if (item.kind !== "requirement" || !item.title) return;
    const name = item.parts[0];
    if (!titles.has(name)) titles.set(name, item.title);
    else if (titles.get(name) !== item.title && !differing.has(name)) {
      differing.add(name);
      report("title-differs", "requirement", item);
    }
  });

  out.push(
    "checked " + earlier.size + " identifiers: " + counts.missing + " missing, " + counts["to-history"] +
      " to-history, " + counts["title-differs"] + " title-differs"
  );
  return out;
}

// The flag values, or null for bad arguments.
function parseArgs(argv) {
  const options = new Map();
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (FLAGS.indexOf(flag) === -1 || options.has(flag) || !value || value.startsWith("--")) return null;
    options.set(flag, value);
  }
  if (!options.has("--before") || !options.has("--after")) return null;
  if (options.has("--before-design") !== options.has("--spec")) return null;
  // An empty base name would match at every position of a heading and name no file.
  if (options.has("--spec") && !path.basename(options.get("--spec"))) return null;
  return options;
}

// The text of a regular file within the size cap. A device or pipe is refused before it can block the read.
function readText(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile()) throw new Error("not a regular file: " + file);
  if (stat.size > MAX_BYTES) throw new Error("over " + MAX_BYTES + " bytes: " + file);
  return fs.readFileSync(file, "utf8");
}

function main(argv) {
  const options = parseArgs(argv);
  if (options === null) {
    reportError("bad-arguments", USAGE);
    return 2;
  }
  let texts;
  try {
    texts = new Map(
      ["--before", "--after", "--before-design", "--history"]
        .filter(function (flag) { return options.has(flag); })
        .map(function (flag) { return [flag, readText(options.get(flag))]; })
    );
  } catch (err) {
    reportError("unreadable-input", md.printable(err.message));
    return 2;
  }

  const budget = { items: MAX_ITEMS, chars: MAX_KEY_CHARS };
  let before;
  let after;
  try {
    before = gather(texts.get("--before"), options.get("--before"), budget);
    if (options.has("--before-design")) {
      const spec = path.basename(options.get("--spec"));
      before = before.concat(gather(texts.get("--before-design"), options.get("--before-design"), budget, spec));
    }
    after = gather(texts.get("--after"), options.get("--after"), budget);
  } catch (err) {
    reportError("check-not-run", md.printable(err.message));
    return 2;
  }
  const removed = new Set(
    md.removedHeadings(texts.get("--history") || "").map(function (heading) {
      return md.normalize(heading).split(" :: ").map(stripLabels).join(" :: ");
    })
  );
  const out = compare(before, after, removed);
  process.stdout.write(out.join("\n") + "\n");
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
