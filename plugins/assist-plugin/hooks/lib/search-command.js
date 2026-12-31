// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-384|FR-385|NFR-052] The read-only search form of the planning-chain editors, shared by
// impl/consistency-check-only.js and impl/sa-mermaid-only.js so both guards give the same answer
// (specs/spec-hooks-bash-guards.md, Requirement: Read-only search form).
//
// Security-critical: everything that is not listed here is denied. The first stage is `grep` or `find`, later stages
// are `head`, `sort`, or `wc`, each flag comes from a fixed list, patterns come from single quotes, and every path
// stays under the git root of the hook input's cwd. No listed flag takes a path, reads a file, writes a file, runs a
// program, or follows symlinks. The file system is read only for a command that passed the word, flag, and operand
// rules: one walk up to the git root (git-root.js), then, for a `grep`, an lstat of its paths and, when it is broad,
// the settings lookup of read-deny-rules.js. options.findGitRoot, options.isRegularFile, and
// options.readDenyRuleApplies replace them in tests and in the health check. Symlinks are not resolved (KL-24).
"use strict";

const fs = require("fs");
const denyRules = require("./read-deny-rules.js");
const mermaid = require("./mermaid-command.js");

const UNQUOTED = /^[A-Za-z0-9_./\-=:,+@%]$/;
const DOUBLE_QUOTE_DENIED = /[$`\\!]/;

// Splits the command into stages of words in one left-to-right pass. A word is {text, quoted}: `text` is what the
// program receives, `quoted[i]` is true when text[i] came from single quotes. Returns null on anything not accepted.
function split(command) {
  const stages = [[]];
  let word = null;
  const extend = (chars, single) => {
    if (word === null) word = { text: "", quoted: [] };
    word.text += chars;
    for (let n = 0; n < chars.length; n++) word.quoted.push(single);
  };
  const end = () => {
    if (word !== null) stages[stages.length - 1].push(word);
    word = null;
  };
  for (let i = 0; i < command.length; i++) {
    const char = command[i];
    if (char === " " || char === "\t") {
      end();
    } else if (char === "|") {
      end();
      stages.push([]);
    } else if (char === "'" || char === '"') {
      const close = command.indexOf(char, i + 1);
      if (close === -1) return null;
      const inner = command.slice(i + 1, close);
      if (char === '"' && DOUBLE_QUOTE_DENIED.test(inner)) return null;
      extend(inner, char === "'");
      i = close;
    } else {
      // An unquoted `=` at the start of a word is a command lookup in zsh.
      if (!UNQUOTED.test(char) || (word === null && char === "=")) return null;
      extend(char, false);
    }
  }
  end();
  return stages;
}

// True when every character of `word` from `from` on came from single quotes and there is at least one.
function isPattern(word, from) {
  return word.text.length > from && word.quoted.slice(from).every(Boolean);
}

const DIGITS = /^[0-9]{1,6}$/;
// The value 0 is left out: the native `grep` reads -m0 as no limit and omits the "--" separators of -A0, -B0, -C0.
const NONZERO = /^(?=[0-9]{1,6}$)0*[1-9]/;
const SORT_KEY = /^[0-9]{1,3}(\.[0-9]{1,3})?[bdfginr]*(,[0-9]{1,3}(\.[0-9]{1,3})?[bdfginr]*)?$/;

const matches = (pattern) => (word) => pattern.test(word.text);

// Flag rows per program. `full` matches a flag that needs no further word (a value, if any, is attached).
// `next` maps a flag that takes the following word to the test of that word.
const PROGRAMS = {
  grep: {
    full: [/^-[rinlLcwxohHvsqFEGI]+$/, /^--color=never$/, /^-[ABCm](?=[0-9]{1,6}$)0*[1-9][0-9]*$/],
    next: new Map([
      ["-A", matches(NONZERO)], ["-B", matches(NONZERO)], ["-C", matches(NONZERO)], ["-m", matches(NONZERO)],
      ["-e", (word) => isPattern(word, 0)],
    ]),
    glob: /^--(include|exclude|exclude-dir)=/,
  },
  find: {
    full: [/^-(not|a|o|prune|print)$/],
    next: new Map([
      ["-name", (word) => isPattern(word, 0)], ["-iname", (word) => isPattern(word, 0)],
      ["-path", (word) => isPattern(word, 0)], ["-ipath", (word) => isPattern(word, 0)],
      ["-type", matches(/^[fdl]$/)], ["-maxdepth", matches(DIGITS)], ["-mindepth", matches(DIGITS)],
    ]),
  },
  head: {
    full: [/^-n[0-9]{1,6}$/, /^-[0-9]{1,6}$/],
    next: new Map([["-n", matches(DIGITS)]]),
  },
  sort: {
    full: [/^-[bdfghinrsuV]+$/, { test: (text) => text.startsWith("-k") && SORT_KEY.test(text.slice(2)) }],
    next: new Map([["-k", matches(SORT_KEY)], ["-t", (word) => Array.from(word.text).length === 1]]),
  },
  wc: {
    full: [/^-[lwcm]+$/],
    next: new Map(),
  },
};

const FIRST_PROGRAMS = new Set(["grep", "find"]);
const FILTER_PROGRAMS = new Set(["head", "sort", "wc"]);
const FIND_GROUPING = new Set(["(", ")", "!"]);

// A grep short flag word that asks for recursion.
const RECURSIVE = /^-[rinlLcwxohHvsqFEGI]*r[rinlLcwxohHvsqFEGI]*$/;

// Judges the flags of one stage. Returns {operands, patternFlag, recursive}, or null when a flag or a flag value is not listed.
function readArguments(program, words) {
  const rules = PROGRAMS[program];
  const operands = [];
  let patternFlag = false;
  let recursive = false;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const text = word.text;
    if (!text.startsWith("-")) {
      operands.push(word);
    } else if (rules.next.has(text)) {
      // `-e` after an operand: a grep that stops reading flags at the first operand takes that operand as pattern.
      if (text === "-e") {
        if (operands.length > 0) return null;
        patternFlag = true;
      }
      const value = words[++i];
      if (value === undefined || !rules.next.get(text)(value)) return null;
    } else if (rules.glob !== undefined && rules.glob.test(text)) {
      if (!isPattern(word, text.indexOf("=") + 1)) return null;
    } else if (!rules.full.some((row) => row.test(text))) {
      return null;
    } else if (RECURSIVE.test(text)) {
      recursive = true;
    }
  }
  return { operands, patternFlag, recursive };
}

// A path argument before the git root is known: not empty, no backslash, no ".." segment, and no drive-relative form.
function isPlainPath(value) {
  if (value === "" || value.includes("\\") || value.split("/").includes("..")) return false;
  return mermaid.isAbsolute(value) || !/^[A-Za-z]:/.test(value);
}

// The paths of the first stage, or null when its operands break the operand rule.
function searchPaths(program, parsed) {
  let paths = parsed.operands;
  if (program === "grep" && !parsed.patternFlag) {
    if (paths.length === 0 || !isPattern(paths[0], 0)) return null;
    paths = paths.slice(1);
  } else if (program === "find") {
    paths = paths.filter((word) => !FIND_GROUPING.has(word.text));
  }
  const values = paths.map((word) => word.text);
  return values.length > 0 && values.every(isPlainPath) ? values : null;
}

// Word, stage, flag, and operand rules. Returns the first stage as {program, paths, recursive}, or null when a rule is
// broken.
function parseSearch(command) {
  const cmd = mermaid.trimShell(command);
  if (/[\n\r\0]/.test(cmd)) return null;
  const stages = split(cmd);
  if (stages === null || stages.some((stage) => stage.length === 0)) return null;
  let search = null;
  for (let i = 0; i < stages.length; i++) {
    const program = stages[i][0].text;
    if (!(i === 0 ? FIRST_PROGRAMS : FILTER_PROGRAMS).has(program)) return null;
    const parsed = readArguments(program, stages[i].slice(1));
    if (parsed === null) return null;
    if (i === 0) {
      const paths = searchPaths(program, parsed);
      if (paths === null) return null;
      search = { program, paths, recursive: parsed.recursive };
    } else if (parsed.operands.length > 0) {
      return null; // a filter reads standard input only
    }
  }
  return search;
}

// True only for an existing regular file; lstat, so a symlink is not one. A relative path is joined to `cwd` as
// written, with no normalization that could drop a trailing slash.
function isRegularFile(file) {
  try {
    return fs.lstatSync(file).isFile();
  } catch (err) {
    return false; // a missing or unreadable path makes the grep broad
  }
}

// [FR-385|NFR-052] A broad grep (recursive, or a path that is no regular file) is denied under a Read deny rule.
function isDeniedBroadGrep(search, cwd, root, options) {
  if (search.program !== "grep") return false;
  const isFile = (options && options.isRegularFile) || isRegularFile;
  const resolve = (value) => (mermaid.isAbsolute(value) ? value : `${cwd}/${value}`);
  if (!search.recursive && search.paths.every((value) => isFile(resolve(value)))) return false;
  const applies = (options && options.readDenyRuleApplies) || denyRules.readDenyRuleApplies;
  return applies(cwd, root, options);
}

// True when absolute `value` is the git root or lies below it. The comparison keeps case, except for a drive letter.
function isInRoot(value, root) {
  const base = root.replace(/\\/g, "/").replace(/\/+$/, "");
  const fold = /^[A-Za-z]:/.test(base) ? (text) => text.toLowerCase() : (text) => text;
  return fold(value) === fold(base) || fold(value).startsWith(fold(base + "/"));
}

// True when `command` is a read-only search whose every path stays in the project and which no Read deny rule bars.
// options: {findGitRoot(cwd), isRegularFile(path), readDenyRuleApplies(cwd, root, options), managedDir}.
function isReadOnlySearch(command, cwd, options) {
  if (typeof command !== "string" || command.length > mermaid.MAX_COMMAND_LENGTH) return false;
  const search = parseSearch(command);
  if (search === null) return false;
  const root = mermaid.findRoot(cwd, options);
  if (root === null || !search.paths.every((value) => !mermaid.isAbsolute(value) || isInRoot(value, root))) return false;
  return !isDeniedBroadGrep(search, cwd, root, options);
}

module.exports = { isReadOnlySearch };
