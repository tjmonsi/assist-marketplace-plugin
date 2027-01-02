// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-428] Name validation, the symlink guard, the ignore file, and the bounded input reader of a run folder, shared by scripts/run-context.js and the test
// report script. Source: specs/spec-run-context.md, Shared contract and Requirements 1 and 2.
"use strict";

const fs = require("fs");
const path = require("path");

const IGNORE = ".gitignore";
const INPUT = "input.json";
const MAX_INPUT_BYTES = 65536;
const PLAIN_NAME = /^(?!\.)(?!.*\.\.)[A-Za-z0-9._-]{1,128}$/;

// A run name or step id: ASCII letters, digits, ".", "_", "-", with no ".." and no leading dot.
function isPlainName(value) {
  return typeof value === "string" && PLAIN_NAME.test(value);
}

function runFolder(root, run) {
  return path.join(root, ".agent", "context", run);
}

// lstat that reports an absent path as null and passes every other error on.
function lstatOrNull(target) {
  try {
    return fs.lstatSync(target);
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

// True when root is absolute, run is a plain name, and the plan file is a regular file (not a symlink).
function isValidRun(root, run) {
  if (typeof root !== "string" || !path.isAbsolute(root) || !isPlainName(run)) return false;
  try {
    return fs.lstatSync(path.join(root, ".agent", "main-plan", run + ".md")).isFile();
  } catch (_err) {
    // A plan file that cannot be inspected does not exist for this call.
    return false;
  }
}

// True when .agent, .agent/context, the run folder, or one of the named targets in it is a symlink.
// Throws when a part cannot be inspected, so the caller never treats an unchecked path as safe.
function hasSymlink(root, run, targets) {
  const folder = runFolder(root, run);
  const parts = [path.join(root, ".agent"), path.join(root, ".agent", "context"), folder].concat(
    targets.map((name) => path.join(folder, name))
  );
  return parts.some((part) => {
    const stat = lstatOrNull(part);
    return stat !== null && stat.isSymbolicLink();
  });
}

// Creates the run folder's .gitignore, holding "*", unless it exists. The folder must exist.
function createIgnoreFile(folder) {
  const file = path.join(folder, IGNORE);
  try {
    fs.writeFileSync(file, "*\n", { flag: "wx", mode: 0o600 });
  } catch (err) {
    if (err.code === "EEXIST") return;
    // A partly written file would pass for a present one on the next call.
    fs.rmSync(file, { force: true });
    throw err;
  }
}

// The input file's bytes, or null when it is not a regular file (a symlink included). Reads at most one byte past
// MAX_INPUT_BYTES, so the caller sees a file over the limit.
function readInputFile(file) {
  if (!fs.lstatSync(file).isFile()) return null;
  const buffer = Buffer.alloc(MAX_INPUT_BYTES + 1);
  const fd = fs.openSync(file, "r");
  try {
    let length = 0;
    let read = 0;
    do {
      read = fs.readSync(fd, buffer, length, buffer.length - length, null);
      length += read;
    } while (read > 0 && length < buffer.length);
    return buffer.subarray(0, length);
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = {
  IGNORE,
  INPUT,
  MAX_INPUT_BYTES,
  isPlainName,
  runFolder,
  isValidRun,
  hasSymlink,
  createIgnoreFile,
  readInputFile
};
