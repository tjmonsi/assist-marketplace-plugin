#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-417|FR-419|FR-420|FR-421] Run context store. Source: specs/spec-run-context.md, Requirements 1 to 4 and 7.
//
//   node run-context.js record --root <root> --run <run> [--input input.json]   (else the JSON comes on stdin)
//   node run-context.js pull --root <root> --run <run> --recipient <recipient> (--step <id> | --ids C1,C2)
//
// The first output line is the status line. No message quotes entry text (NFR-057).
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { maskSecrets } = require("../hooks/lib/secret-rules.js");
const {
  IGNORE, INPUT, MAX_INPUT_BYTES, isPlainName, runFolder, isValidRun, hasSymlink, createIgnoreFile, readInputFile
} = require("./lib/run-folder.js");
const { maskOutput } = require("./lib/mask-output.js");

const STORE = "entries.jsonl";
const MAX_TEXT_CHARACTERS = 8000;
// The whole store file, masked text included.
const MAX_STORE_BYTES = 5242880;

const EXIT = Object.freeze({
  ok: 0,
  refused: 2,
  "blocked-path": 3,
  "missing-store": 4,
  "missing-id": 5,
  "bad-store": 6,
  "write-error": 7
});

const KINDS = ["requirement", "spec", "task", "decision", "result", "finding"];
const FIELDS = ["id", "kind", "steps", "source", "text", "status", "error_class"];
const RESULT_STATUSES = ["done", "needs-input", "failed"];
const ERROR_CLASSES = [
  "missing-input",
  "precondition-failed",
  "policy-rejection",
  "budget-exhausted",
  "tool-missing",
  "tool-failed",
  "out-of-scope",
  "no-terminal-block"
];
const ENTRY_ID = /^C[1-9][0-9]{0,14}$/;

// The kinds each recipient may get.
const RECIPIENT_KINDS = new Map([
  ["fresh-reviewer", KINDS.filter((kind) => kind !== "result" && kind !== "finding")],
  ["developer-tester", ["requirement", "spec"]],
  ["other", KINDS]
]);

// A failure that ends the call with one of the status values above.
class Stop extends Error {
  constructor(status) {
    super(status);
    this.status = status;
  }
}

// Runs a file operation and reports any failure of it as the given status.
function orStop(status, operation) {
  try {
    return operation();
  } catch (err) {
    if (err instanceof Stop) throw err;
    throw new Stop(status);
  }
}

// The options must stand in the order of the command form; anything else is refused.
function parseArgs(argv) {
  const [mode, ...rest] = argv;
  const names = rest.filter((_, i) => i % 2 === 0);
  const values = rest.filter((_, i) => i % 2 === 1);
  const form = names.join(" ");
  const forms = {
    record: ["--root --run", "--root --run --input"],
    pull: ["--root --run --recipient --step", "--root --run --recipient --ids"]
  };
  if (!Object.prototype.hasOwnProperty.call(forms, mode)) return null;
  if (rest.length % 2 !== 0 || forms[mode].indexOf(form) === -1) return null;
  const options = { mode };
  names.forEach((name, i) => {
    options[name.slice(2)] = values[i];
  });
  return options;
}

// ---------------------------------------------------------------------------
// Entries and store
// ---------------------------------------------------------------------------

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOnly(value, fields) {
  return Object.keys(value).every((key) => fields.indexOf(key) !== -1);
}

function isStepList(value) {
  return Array.isArray(value) && value.every(isPlainName);
}

// The field rules of an entry, the id aside. A stored text has no upper length, because a mask can be longer.
function isEntry(value) {
  if (!isObject(value) || !hasOnly(value, FIELDS)) return false;
  if (KINDS.indexOf(value.kind) === -1 || !isStepList(value.steps)) return false;
  if (typeof value.source !== "string" || value.source === "") return false;
  if (typeof value.text !== "string" || value.text === "") return false;
  if (value.kind === "result") {
    if (RESULT_STATUSES.indexOf(value.status) === -1) return false;
  } else if (value.status !== undefined) {
    return false;
  }
  if (value.error_class === undefined) return true;
  return value.status === "failed" && ERROR_CLASSES.indexOf(value.error_class) !== -1;
}

// Step ids are never rewritten, so one that looks like a secret is refused instead of masked.
function isCleanStepList(steps) {
  return isStepList(steps) && steps.every((step) => maskSecrets(step) === step);
}

// [NFR-057] Control bytes are removed with the mask, so a color code before or inside a key cannot hide it.
function maskEntry(entry) {
  const masked = {};
  Object.keys(entry).forEach((key) => {
    masked[key] = key === "steps" ? entry[key] : maskOutput(entry[key]);
  });
  return masked;
}

// Returns null when the store does not exist; throws bad-store when it cannot be read or a line is malformed. A store
// over the size limit is not read and throws `tooLarge`.
function readStore(file, tooLarge) {
  const text = orStop("bad-store", () => {
    let stat;
    try {
      stat = fs.lstatSync(file);
    } catch (err) {
      if (err.code === "ENOENT") return null;
      throw err;
    }
    if (!stat.isFile()) throw new Stop("bad-store");
    if (stat.size > MAX_STORE_BYTES) throw new Stop(tooLarge || "bad-store");
    return fs.readFileSync(file, "utf8");
  });
  if (text === null) return null;

  const seen = new Set();
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const entry = orStop("bad-store", () => JSON.parse(line));
      if (!isEntry(entry) || !ENTRY_ID.test(entry.id) || seen.has(entry.id)) throw new Stop("bad-store");
      seen.add(entry.id);
      return entry;
    });
}

// Writes a temporary file and renames it over the store, so a failure leaves the store as it was.
function writeStore(folder, entries) {
  const content = entries.map((entry) => JSON.stringify(maskEntry(entry)) + "\n").join("");
  if (Buffer.byteLength(content) > MAX_STORE_BYTES) throw new Stop("refused");
  const temporary = path.join(folder, ".entries-" + crypto.randomBytes(8).toString("hex") + ".tmp");
  orStop("write-error", () => {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    createIgnoreFile(folder);
    try {
      fs.writeFileSync(temporary, content, { flag: "wx", mode: 0o600 });
      fs.renameSync(temporary, path.join(folder, STORE));
    } catch (err) {
      fs.rmSync(temporary, { force: true });
      throw err;
    }
  });
}

// ---------------------------------------------------------------------------
// record
// ---------------------------------------------------------------------------

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
    size += chunk.length;
    if (size > MAX_INPUT_BYTES) break;
  }
  return Buffer.concat(chunks);
}

function parseInput(bytes) {
  if (bytes === null || bytes.length > MAX_INPUT_BYTES) throw new Stop("refused");
  return orStop("refused", () => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
}

// Returns { addition } or { entry } for a well-formed input; anything else is refused.
function classifyInput(value) {
  if (isObject(value) && value.add_steps !== undefined) {
    const valid =
      hasOnly(value, ["id", "add_steps"]) &&
      typeof value.id === "string" &&
      ENTRY_ID.test(value.id) &&
      isCleanStepList(value.add_steps) &&
      value.add_steps.length > 0;
    if (!valid) throw new Stop("refused");
    return { addition: value };
  }
  const valid =
    isEntry(value) &&
    value.id === undefined &&
    isEntry(maskEntry(value)) &&
    isCleanStepList(value.steps) &&
    Array.from(value.text).length <= MAX_TEXT_CHARACTERS;
  if (!valid) throw new Stop("refused");
  return { entry: value };
}

// Stores the input and returns the id of the entry it created or changed.
function store(folder, input) {
  const entries = readStore(path.join(folder, STORE), "refused");

  if (input.addition) {
    if (entries === null) throw new Stop("missing-store");
    const target = entries.find((entry) => entry.id === input.addition.id);
    if (!target) throw new Stop("missing-id");
    target.steps = Array.from(new Set(target.steps.concat(input.addition.add_steps)));
    writeStore(folder, entries);
    return target.id;
  }

  const existing = entries || [];
  const highest = existing.reduce((max, entry) => Math.max(max, Number(entry.id.slice(1))), 0);
  const id = "C" + (highest + 1);
  writeStore(folder, existing.concat(Object.assign({ id }, input.entry)));
  return id;
}

function removeInput(file) {
  try {
    fs.rmSync(file, { force: true });
    return "removed";
  } catch (_err) {
    // Reported to the caller as input=kept, which makes /do remove the file itself.
    return "kept";
  }
}

// [FR-428] A call refused for its run, or stopped at a guarded path, changes no file and keeps the input file.
async function record(options) {
  const { root, run } = options;
  const fromFile = options.input !== undefined;
  let input = fromFile ? "kept" : "none";
  let status = "ok";
  let id = "none";
  try {
    // Only the run folder's own input file is read and removed.
    if (!isValidRun(root, run) || (fromFile && options.input !== INPUT)) throw new Stop("refused");
    const folder = runFolder(root, run);
    const blocked = orStop("write-error", () => hasSymlink(root, run, [STORE, INPUT, IGNORE]));
    if (blocked) throw new Stop("blocked-path");

    const inputFile = path.join(folder, INPUT);
    try {
      const bytes = fromFile ? orStop("refused", () => readInputFile(inputFile)) : await readStdin();
      id = store(folder, classifyInput(parseInput(bytes)));
    } finally {
      if (fromFile) input = removeInput(inputFile);
    }
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
    status = err.status;
  }
  return { status, lines: ["run-context/1 status=" + status + " id=" + id + " input=" + input] };
}

// ---------------------------------------------------------------------------
// pull
// ---------------------------------------------------------------------------

function list(ids) {
  return ids.length > 0 ? ids.join(",") : "none";
}

// [FR-422] ids follows the order of the entry lines, so a caller knows each id also when the output is cut.
function pullLine(status, ids, withheld, missing) {
  return (
    "run-context/1 status=" + status + " returned=" + ids.length + " ids=" + list(ids) +
    " withheld=" + list(withheld) + " missing=" + list(missing)
  );
}

// [FR-420|FR-421] Selects by step or by id, then filters by the recipient's kinds.
function pull(options) {
  const { root, run, recipient, step } = options;
  const ids = options.ids === undefined ? null : Array.from(new Set(options.ids.split(",")));
  let missing = [];
  try {
    const kinds = RECIPIENT_KINDS.get(recipient);
    const validSelector = ids === null ? isPlainName(step) : ids.every((id) => ENTRY_ID.test(id));
    if (!kinds || !validSelector || !isValidRun(root, run)) throw new Stop("refused");
    if (orStop("bad-store", () => hasSymlink(root, run, [STORE]))) throw new Stop("bad-store");

    const entries = readStore(path.join(runFolder(root, run), STORE));
    if (entries === null) throw new Stop("missing-store");

    let selected;
    if (ids === null) {
      selected = entries.filter((entry) => entry.steps.indexOf(step) !== -1);
    } else {
      const byId = new Map(entries.map((entry) => [entry.id, entry]));
      missing = ids.filter((id) => !byId.has(id));
      if (missing.length > 0) throw new Stop("missing-id");
      selected = ids.map((id) => byId.get(id));
    }

    const returned = selected.filter((entry) => kinds.indexOf(entry.kind) !== -1);
    const withheld = selected.filter((entry) => kinds.indexOf(entry.kind) === -1).map((entry) => entry.id);
    return {
      status: "ok",
      lines: [pullLine("ok", returned.map((entry) => entry.id), withheld, [])].concat(
        // Entry text is pasted into a tagged block, so no line holds a raw "<".
        returned.map((entry) => JSON.stringify(maskEntry(entry)).replace(/</g, "&lt;"))
      )
    };
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
    return { status: err.status, lines: [pullLine(err.status, [], [], missing)] };
  }
}

// A command of no known form is refused; it keeps an --input file, because it changes no file.
function refuseForm(argv) {
  const line =
    argv[0] === "pull"
      ? pullLine("refused", [], [], [])
      : "run-context/1 status=refused id=none input=" + (argv.indexOf("--input") === -1 ? "none" : "kept");
  return { status: "refused", lines: [line] };
}

async function main(argv) {
  const options = parseArgs(argv);
  let result;
  if (options === null) result = refuseForm(argv);
  else result = options.mode === "record" ? await record(options) : pull(options);
  process.stdout.write(result.lines.join("\n") + "\n");
  process.exitCode = EXIT[result.status];
}

// Runs only as the program, so loading this file (for example with node -r) does nothing.
if (require.main === module) {
  main(process.argv.slice(2)).catch((err) => {
    // Only the error code: a message could quote entry text.
    process.stderr.write("run-context: unexpected failure (" + (err.code || err.name) + ")\n");
    process.exitCode = 1;
  });
}
