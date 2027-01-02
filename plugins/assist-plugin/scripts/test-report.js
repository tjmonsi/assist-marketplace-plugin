#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-423|FR-425|FR-428|NFR-057] Test report script: runs one allowlisted test command, saves its full masked log, and
// prints a short report in its place. Its part mode prints what one receiver may get of a saved report (FR-426).
// Source: specs/spec-test-report.md, Requirements 9, 10, 12, and 17.
//
//   node test-report.js --root <root> --run <run> --step <step-id> -- <test command>
//   node test-report.js part --root <root> --run <run> --report <step-id>-<n>.md --recipient <recipient> --input input.json
//
// The first output line is the status line. A test run exits with the command's status. No message quotes the command
// or its output.
"use strict";

const childProcess = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const url = require("url");
const { classifyWords, splitAssignments, parseCoverage } = require("../hooks/lib/gate-evidence.js");
const {
  IGNORE, INPUT, MAX_INPUT_BYTES, isPlainName, runFolder, isValidRun, hasSymlink, createIgnoreFile, readInputFile
} = require("./lib/run-folder.js");
const { parseRunners } = require("./lib/test-output.js");
const { reportPart } = require("./lib/report-part.js");
const { maskOutput, stripControls } = require("./lib/mask-output.js");

const REPORT_NAME = /^(.+)-\d+\.md$/;
const PART_EXIT = Object.freeze({ ok: 0, refused: 2, "bad-report": 6 });

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const MAX_MESSAGE_CHARACTERS = 2000;
const MAX_REPORTS = 100000;
const LINE_BREAK = /\r\n|\r|\n|\u2028|\u2029/;

// ---------------------------------------------------------------------------
// The call
// ---------------------------------------------------------------------------

// The options must stand in the order of the command form; anything else is refused.
function parseArgs(argv) {
  const ordered = argv[0] === "--root" && argv[2] === "--run" && argv[4] === "--step" && argv[6] === "--";
  if (!ordered || argv.length < 8) return null;
  return { root: argv[1], run: argv[3], step: argv[5], words: argv.slice(7) };
}

// True unless every guarded part of the run folder was inspected and none is a symlink.
function isBlocked(root, run) {
  try {
    return hasSymlink(root, run, [IGNORE]);
  } catch (_err) {
    // An unchecked path is never treated as safe.
    return true;
  }
}

// [FR-423|FR-428] Returns {reason} for a call that is refused, else what is needed to run it.
function validate(argv) {
  const options = parseArgs(argv);
  if (options === null || !path.isAbsolute(options.root)) return { reason: "bad-arguments" };
  const { root, run, step } = options;
  if (!isPlainName(run) || !isPlainName(step)) return { reason: "bad-name" };
  const command = splitAssignments(options.words);
  const entry = classifyWords(options.words);
  if (entry === null || command.words.length === 0) return { reason: "not-allowed" };
  if (!isValidRun(root, run)) return { reason: "no-plan" };
  if (isBlocked(root, run)) return { reason: "blocked-path" };
  return { root, run, step, entry, assignments: command.assignments, words: command.words };
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

function environment(assignments) {
  const env = Object.assign({}, process.env);
  assignments.forEach((word) => {
    const split = word.indexOf("=");
    env[word.slice(0, split)] = word.slice(split + 1);
  });
  return env;
}

// [NFR-057] Output that was cut off can end in part of a key, which no mask pattern matches: drop the unfinished last
// line, or the last word of a text with no line break.
function completeLines(text) {
  let end = Math.max(text.lastIndexOf("\n"), text.lastIndexOf("\r")) + 1;
  if (end === 0) {
    end = text.length;
    while (end > 0 && !/\s/.test(text[end - 1])) end--;
  }
  return text.slice(0, end);
}

// Runs the command without a shell. Resolves {status, exit, reason, output}; it never rejects.
function execute(words, env) {
  return new Promise((resolve) => {
    const chunks = { stdout: [], stderr: [] };
    let size = 0;
    let overLimit = false;
    const done = (status, exit, reason) => {
      const text = (name) => {
        const all = Buffer.concat(chunks[name]).toString("utf8");
        return overLimit ? completeLines(all) : all;
      };
      resolve({ status, exit, reason, output: text("stdout") + "\n" + text("stderr") });
    };
    const notStarted = () => done("not-started", 127, "start-error");

    let child;
    try {
      child = childProcess.spawn(words[0], words.slice(1), { env, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    } catch (_err) {
      notStarted();
      return;
    }
    ["stdout", "stderr"].forEach((name) => {
      if (!child[name]) return;
      child[name].on("data", (chunk) => {
        if (overLimit) return;
        size += chunk.length;
        if (size <= MAX_OUTPUT_BYTES) {
          chunks[name].push(chunk);
          return;
        }
        overLimit = true;
        child.kill("SIGKILL");
        // A grandchild may still hold the pipes open.
        child.stdout.destroy();
        child.stderr.destroy();
      });
    });
    child.on("error", () => {
      if (child.pid === undefined) notStarted();
    });
    child.on("close", (code, signal) => {
      if (child.pid === undefined) return;
      if (overLimit) done("no-exit", 128 + os.constants.signals.SIGKILL, "output-limit");
      else if (signal !== null) done("no-exit", 128 + os.constants.signals[signal], "signal");
      else done("exited", code, "none");
    });
  });
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

// The nearest folder at or above `from` that holds .git, else `from`.
function treeRoot(from) {
  let dir = from;
  while (!fs.existsSync(path.join(dir, ".git"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return from;
    dir = parent;
  }
  return dir;
}

// A path of the output relative to the tree root, or null for a path outside it.
function relativePath(file, tree) {
  let target = file;
  try {
    if (target.startsWith("file://")) target = url.fileURLToPath(target);
  } catch (_err) {
    // A malformed file URL names no file of the tree.
    return null;
  }
  const relative = path.relative(tree, path.resolve(process.cwd(), target));
  const outside = relative === "" || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative);
  return outside ? null : relative.split(path.sep).join("/");
}

function oneLine(text) {
  return String(text).split(LINE_BREAK).join("\\n");
}

// A runner may print a project name before a test file: up to five leading words are dropped to name an existing file.
function withoutProject(file) {
  const words = file.split(" ");
  for (let i = 0; i < Math.min(words.length, 6); i++) {
    const rest = words.slice(i).join(" ");
    if (rest !== "" && fs.existsSync(rest)) return rest;
  }
  return file;
}

// [FR-425] Test text never starts a report line: later message lines are indented.
function failureLines(failure, number, tree) {
  const missing = failure.bareName && !fs.existsSync(failure.file);
  const found = failure.projectPrefix && failure.file !== null ? withoutProject(failure.file) : failure.file;
  const file = found === null || missing ? null : relativePath(found, tree);
  const title = failure.projectPrefix && failure.nameIsPath ? withoutProject(failure.name) : failure.name;
  const name = failure.nameIsPath ? relativePath(title, tree) || "unknown" : title;
  const at = file === null ? "unknown" : file + ":" + (failure.line === null ? "unknown" : failure.line);
  let text = failure.message || "unknown";
  if (text.length > MAX_MESSAGE_CHARACTERS) text = text.slice(0, MAX_MESSAGE_CHARACTERS) + "[cut]";
  return [
    "Failure " + number + ": " + oneLine(name),
    "At: " + oneLine(at),
    "Message: " + text.split(LINE_BREAK).join("\n    ")
  ];
}

function runnerLines(clean, masked) {
  const runners = parseRunners(clean.split(LINE_BREAK), masked.split(LINE_BREAK));
  if (runners.length === 0) return ["Counts: not available"];
  const tree = treeRoot(process.cwd());
  let number = 0;
  return runners.reduce((lines, runner) => {
    const counts = runner.counts;
    lines.push(
      "Runner: " + runner.name,
      "Counts: total=" + counts.total + " passed=" + counts.passed + " failed=" + counts.failed + " skipped=" + counts.skipped
    );
    runner.failures.forEach((failure) => {
      number += 1;
      lines.push(...failureLines(failure, number, tree));
    });
    return lines;
  }, []);
}

// [FR-424|NFR-057] The parts of the report that do not depend on where it is saved. Coverage is read from the raw
// output; everything saved or printed comes from the masked text.
function summarize(result) {
  const coverage = parseCoverage(result.output);
  // Unmasked, and used only to read the counts.
  const clean = stripControls(result.output);
  const log = maskOutput(result.output);
  // Decoding a file URL can produce new control characters, so the report lines are stripped again.
  return { coverage, log, runners: maskOutput(runnerLines(clean, log).join("\n")) };
}

function statusLine(status, exit, coverage, saved, reason) {
  return (
    "test-report/1 status=" + status + " exit=" + exit + " coverage=" + (coverage ? coverage.value : "none") +
    " parser=" + (coverage ? coverage.parser : "none") + " saved=" + saved + " reason=" + reason
  );
}

// `base` is the log and report name without its extension, or null when they are not saved.
function reportText(call, result, summary, saved, base) {
  const log = base === null ? "none" : [".agent", "context", call.run, base + ".log"].join("/");
  return (
    [
      statusLine(result.status, result.exit, summary.coverage, saved, result.reason),
      "Command: " + call.entry.id,
      "Log: " + log,
      summary.runners
    ].join("\n") + "\n"
  );
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

// Creates both files of the lowest free number exclusively, so parallel runs never share one.
function reserve(folder, step) {
  for (let n = 1; n <= MAX_REPORTS; n++) {
    const base = step + "-" + n;
    const log = path.join(folder, base + ".log");
    const report = path.join(folder, base + ".md");
    let logFd;
    try {
      logFd = fs.openSync(log, "wx", 0o600);
    } catch (err) {
      if (err.code === "EEXIST") continue;
      throw err;
    }
    try {
      return { base, log, report, logFd, reportFd: fs.openSync(report, "wx", 0o600) };
    } catch (err) {
      fs.closeSync(logFd);
      fs.rmSync(log, { force: true });
      if (err.code !== "EEXIST") throw err;
    }
  }
  throw new Error("no free report number");
}

// [FR-428] Saves the log and the report, or neither. Returns {saved, text}.
function save(call, result, summary) {
  const unsaved = (cause) => ({ saved: cause, text: reportText(call, result, summary, cause, null) });
  // The command ran in between, so the path is checked again.
  if (isBlocked(call.root, call.run)) return unsaved("blocked-path");

  let files = null;
  try {
    const folder = runFolder(call.root, call.run);
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    createIgnoreFile(folder);
    files = reserve(folder, call.step);
    const text = reportText(call, result, summary, "yes", files.base);
    fs.writeFileSync(files.logFd, summary.log);
    fs.writeFileSync(files.reportFd, text);
    return { saved: "yes", text };
  } catch (err) {
    process.stderr.write("test-report: the run was not saved (" + (err.code || err.name) + ")\n");
    if (files !== null) [files.log, files.report].forEach((file) => fs.rmSync(file, { force: true }));
    return unsaved("write-error");
  } finally {
    if (files !== null) [files.logFd, files.reportFd].forEach((fd) => fs.closeSync(fd));
  }
}

// ---------------------------------------------------------------------------
// The part mode
// ---------------------------------------------------------------------------

function parsePartArgs(argv) {
  const names = ["--root", "--run", "--report", "--recipient", "--input"];
  if (argv.length !== names.length * 2 || names.some((name, i) => argv[i * 2] !== name)) return null;
  return { root: argv[1], run: argv[3], report: argv[5], recipient: argv[7], input: argv[9] };
}

// The receiver's files from the run folder's input file, or null when it is no list of strings within the size limit.
function readEntries(file) {
  try {
    const bytes = readInputFile(file);
    if (bytes === null || bytes.length > MAX_INPUT_BYTES) return null;
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return Array.isArray(value) && value.every((entry) => typeof entry === "string") ? value : null;
  } catch (_err) {
    // Any unreadable or malformed input file is refused by the caller.
    return null;
  }
}

// [FR-426] Runs no command and writes no file. Returns {status, part}.
function partOf(argv) {
  const options = parsePartArgs(argv);
  const refused = { status: "refused", part: "" };
  const badReport = { status: "bad-report", part: "" };
  if (options === null) return refused;
  const { root, run, report, recipient, input } = options;
  const name = REPORT_NAME.exec(report);
  const validArguments =
    name !== null && isPlainName(name[1]) && (recipient === "developer-tester" || recipient === "other") && input === INPUT;
  if (!validArguments || !isValidRun(root, run)) return refused;

  const folder = runFolder(root, run);
  let text;
  try {
    if (hasSymlink(root, run, [report, INPUT])) return badReport;
    const file = path.join(folder, report);
    if (!fs.lstatSync(file).isFile()) return badReport;
    const entries = readEntries(path.join(folder, INPUT));
    if (entries === null) return refused;
    text = reportPart(fs.readFileSync(file, "utf8"), recipient, entries);
  } catch (err) {
    // Only a file operation's error code means the report could not be read; anything else is a fault of the script.
    if (err.code === undefined) throw err;
    return badReport;
  }
  return text === null ? badReport : { status: "ok", part: text };
}

// ---------------------------------------------------------------------------

async function main(argv) {
  if (argv[0] === "part") {
    const { status, part } = partOf(argv.slice(1));
    process.stdout.write("test-report-part/1 status=" + status + "\n" + part);
    process.exitCode = PART_EXIT[status];
    return;
  }
  const call = validate(argv);
  if (call.reason !== undefined) {
    const exit = call.reason === "blocked-path" ? 3 : 2;
    process.stdout.write(statusLine("refused", exit, null, "none", call.reason) + "\n");
    process.exitCode = exit;
    return;
  }
  const result = await execute(call.words, environment(call.assignments));
  process.stdout.write(save(call, result, summarize(result)).text);
  process.exitCode = result.exit;
}

// Runs only as the program, so loading this file (for example with node -r) does nothing.
if (require.main === module) {
  main(process.argv.slice(2)).catch((err) => {
    // Only the error code: a message could quote test output.
    process.stderr.write("test-report: unexpected failure (" + (err.code || err.name) + ")\n");
    process.exitCode = 1;
  });
}
