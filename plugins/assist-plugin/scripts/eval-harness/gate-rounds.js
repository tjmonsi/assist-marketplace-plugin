// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [spec-evaluation-harness Req: Review rounds per covered gate -> NFR-048] Gate-case reader: the number of review rounds of each
// covered gate, per step and gate, counted from the `Round:` rows in the Review field of a recorded plan file (a fixture, or the
// plan file of a real `/do` run the user names). It runs no live `/do`, sets no target, and raises no regression finding, so it
// never exits 1. A covered gate with no `Round:` row in any step reads "no round data", never 0.
//
// The row form is defined once in skills/do/references/plan-format.md ("Reviewer gate record"):
//   - Round: step 4a; gate Code Review; round 2; new 1; fixed 2; open 0; withdrawn 0; fix-induced 0; withheld 3; marked F-2 fix, F-5
// The reader counts a row by its `Round:` prefix and its `step` and `gate` fields only, so a row with `no status data` or with a
// `marked` list counts as one round and no other field value can make the parse fail. It returns counts and ids, never plan text.
//
// Usage: node scripts/eval-harness/gate-rounds.js (--plan <file> | --case <id>) [--store]
//   --case <id> reads evals/gate/<id>/plan.md under the plugin root. --store writes the counts to
//   evals/results/gate-<timestamp>.json (never the benchmark run result, never overwriting a file).
// Exit 0 on a read; exit 2 on a bad flag or an unreadable file.
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");

const EXIT_OK = 0;
const EXIT_ERROR = 2;

const PLUGIN_ROOT = path.join(__dirname, "..", "..");
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const STEP_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;
const ROUND_PATTERN = /^[1-9][0-9]{0,8}$/;
const ROW_PATTERN = /^[ \t]*- Round:(.*)$/;
const USAGE = "Usage: node scripts/eval-harness/gate-rounds.js (--plan FILE | --case ID) [--store]";

// The six covered gates. The Report Quality Gate is not covered and has no entry.
const COVERED_GATES = ["Pre-Test", "Security", "OWASP for LLM", "Testing", "Code Review", "Planning Document Review"];
const NO_ROUND_DATA = "no round data";

// Fixed reasons. Never raw parser output and never a value taken from an input.
const REASON_NOT_TEXT = "plan text is not a string";
const REASON_TOO_LARGE = "plan file is too large";
const REASON_NOT_REGULAR = "plan path is not a regular file";
const REASON_UNREADABLE = "plan file could not be read";
const REASON_NOT_WRITTEN = "gate result could not be written";

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = "UsageError";
  }
}

// The text of the field named `name` in one row, for example "step" in "step 4a". Null when the row holds no such field.
function fieldValue(fields, name) {
  const prefix = name + " ";
  for (let i = 0; i < fields.length; i += 1) {
    if (fields[i].indexOf(prefix) === 0) {
      return fields[i].slice(prefix.length).trim();
    }
  }
  return null;
}

// One `Round:` row to { step, gate, round }, or null when it names no step or no covered gate. The round is the number the row
// states, or null when the row states none; it never decides whether the row counts.
function parseRow(rest) {
  const fields = rest.split(";").map((field) => field.trim());
  const step = fieldValue(fields, "step");
  const gate = fieldValue(fields, "gate");
  if (step === null || !STEP_PATTERN.test(step) || gate === null || COVERED_GATES.indexOf(gate) === -1) {
    return null;
  }
  const round = fieldValue(fields, "round");
  return { step, gate, round: round !== null && ROUND_PATTERN.test(round) ? Number(round) : null };
}

// [NFR-048] parseReviewField(planText): pure, no I/O. Reads only a line that is a `- ` list item whose text starts with `Round:`
// (a `Round:` inside a table cell or after other text on a line is not read) and no other line, so the earlier per-round
// statuses row, which has no `Round:` prefix, is ignored. A row with a gate name other than the six covered gates (a Report
// Quality Gate row, for one) is ignored. Returns { ok: true, rows: [{ step, gate, round }] } or { ok: false, reason }.
function parseReviewField(planText) {
  if (typeof planText !== "string") {
    return { ok: false, reason: REASON_NOT_TEXT };
  }
  if (Buffer.byteLength(planText, "utf8") > MAX_FILE_BYTES) {
    return { ok: false, reason: REASON_TOO_LARGE };
  }
  const rows = [];
  planText.split(/\r?\n/).forEach((line) => {
    const match = ROW_PATTERN.exec(line);
    const row = match === null ? null : parseRow(match[1]);
    if (row !== null) {
      rows.push(row);
    }
  });
  return { ok: true, rows };
}

// [NFR-048] gateRoundCounts(parsed): the parseReviewField output to [{ step, gate, rounds }], one entry per step and gate that has
// `Round:` rows (steps in the order they first appear, gates in the covered-gate order), then one { gate, rounds: "no round
// data" } entry for each covered gate with no row in any step, never 0. A parse that did not succeed gives an empty list.
function gateRoundCounts(parsed) {
  if (parsed === null || typeof parsed !== "object" || parsed.ok !== true || !Array.isArray(parsed.rows)) {
    return [];
  }
  const steps = [];
  const counts = Object.create(null);
  parsed.rows.forEach((row) => {
    if (steps.indexOf(row.step) === -1) {
      steps.push(row.step);
    }
    const key = row.step + "\n" + row.gate;
    counts[key] = (counts[key] || 0) + 1;
  });
  const entries = [];
  const seenGates = Object.create(null);
  steps.forEach((step) => {
    COVERED_GATES.forEach((gate) => {
      const rounds = counts[step + "\n" + gate];
      if (rounds > 0) {
        entries.push({ step, gate, rounds });
        seenGates[gate] = true;
      }
    });
  });
  COVERED_GATES.forEach((gate) => {
    if (seenGates[gate] !== true) {
      entries.push({ gate, rounds: NO_ROUND_DATA });
    }
  });
  return entries;
}

// [NFR-048] readGateCase(planPath): reads one regular file of at most 4 MiB. Returns { ok: true, text } or { ok: false, reason }
// with a fixed reason; the path is never echoed.
function readGateCase(planPath) {
  if (typeof planPath !== "string" || planPath === "") {
    return { ok: false, reason: REASON_NOT_REGULAR };
  }
  try {
    const stat = fs.lstatSync(planPath);
    if (!stat.isFile()) {
      return { ok: false, reason: REASON_NOT_REGULAR };
    }
    if (stat.size > MAX_FILE_BYTES) {
      return { ok: false, reason: REASON_TOO_LARGE };
    }
    return { ok: true, text: fs.readFileSync(planPath, "utf8") };
  } catch (error) {
    return { ok: false, reason: REASON_UNREADABLE };
  }
}

// Writes the counts to <resultsDir>/gate-<timestamp>.json with the no-overwrite flag. The file holds counts and ids only.
function storeGateResult(counts, options) {
  const settings = options || {};
  const dir = typeof settings.resultsDir === "string" ? settings.resultsDir : path.join(PLUGIN_ROOT, "evals", "results");
  const stamp = (settings.now instanceof Date ? settings.now : new Date()).toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, "gate-" + stamp + ".json");
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ schemaVersion: 1, kind: "gate-rounds", counts }, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
  } catch (error) {
    return { ok: false, reason: REASON_NOT_WRITTEN };
  }
  return { ok: true, path: file };
}

function parseArgs(argv) {
  const options = { planPath: undefined, caseId: undefined, store: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--store") {
      options.store = true;
    } else if (arg === "--plan" || arg === "--case") {
      i += 1;
      if (i >= argv.length || argv[i] === "") {
        throw new UsageError(arg + " needs a value");
      }
      if (arg === "--plan") {
        options.planPath = path.resolve(argv[i]);
      } else if (IDENTIFIER_PATTERN.test(argv[i])) {
        options.caseId = argv[i];
      } else {
        throw new UsageError("--case must be a case id");
      }
    } else {
      throw new UsageError("unknown argument");
    }
  }
  if ((options.planPath === undefined) === (options.caseId === undefined)) {
    throw new UsageError("give exactly one of --plan and --case");
  }
  return options;
}

// Runs one gate case. Returns { exitCode, output } where output is the counts JSON text, or null when nothing was read.
function runGateCase(options) {
  const planPath = options.planPath !== undefined ? options.planPath : path.join(PLUGIN_ROOT, "evals", "gate", options.caseId, "plan.md");
  const read = readGateCase(planPath);
  if (!read.ok) {
    return { exitCode: EXIT_ERROR, output: null, reason: read.reason };
  }
  const parsed = parseReviewField(read.text);
  if (!parsed.ok) {
    return { exitCode: EXIT_ERROR, output: null, reason: parsed.reason };
  }
  const counts = gateRoundCounts(parsed);
  if (options.store) {
    const stored = storeGateResult(counts);
    if (!stored.ok) {
      return { exitCode: EXIT_ERROR, output: null, reason: stored.reason };
    }
  }
  return { exitCode: EXIT_OK, output: JSON.stringify(counts, null, 2) + "\n", reason: null };
}

function fail(error) {
  const reason = error instanceof UsageError ? error.message : "script error (" + (error && error.name ? error.name : "Error") + ")";
  console.error("gate-rounds: " + reason);
  if (error instanceof UsageError) {
    console.error(USAGE);
  }
  process.exitCode = EXIT_ERROR;
}

function main(argv) {
  try {
    const result = runGateCase(parseArgs(argv));
    if (result.output === null) {
      console.error("gate-rounds: " + result.reason);
    } else {
      process.stdout.write(result.output);
    }
    process.exitCode = result.exitCode;
  } catch (error) {
    fail(error);
  }
}

if (require.main === module) {
  process.on("uncaughtException", (error) => {
    fail(error);
    process.exit(EXIT_ERROR);
  });
  main(process.argv.slice(2));
}

module.exports = { COVERED_GATES, NO_ROUND_DATA, parseReviewField, gateRoundCounts, readGateCase, storeGateResult, runGateCase };
