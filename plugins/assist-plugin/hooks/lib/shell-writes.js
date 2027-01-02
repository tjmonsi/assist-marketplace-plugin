// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-223] Shell write targets for fsa-write-bar. writeTargets(command) reads a Bash command and returns the paths
// it would write, so the bar can judge each one against the protected paths (lib/fsa-paths.js). Pure: no I/O.
//
// Forms read as writes: output redirection (`>`, `>>`, `>|`, `N>`, `>&FILE`, a here-document or here-string that feeds a
// redirected command), `tee`, `sed -i` and `perl -i`, `cp`, `mv` (its sources too, because it removes them), `rm`, and
// a few siblings that write or remove a named file the same way: `unlink`, `rmdir`, `shred`, `truncate`, `touch`, `dd of=`,
// `install`, `ln`, `curl -o`, and `wget -O`. Pure reads (`cat`, `grep`, `<` input redirection) yield no target. A target
// that is a directory the command removes or moves is marked `removes`, so the bar can also catch `rm -rf .agent`.
//
// A redirection operator and its operand are not arguments, a process substitution is one word whose text is judged as a
// command, a brace group is read as the words it expands to, and a long option counts in every shortened form. Past the
// brace limits a group that cannot be expanded becomes ANY and the text around it stays.
// writeTargets also returns each cp, mv, install, or ln (`copies`, which the bar judges for directory copies), the word
// list of each command (`commands`, for the `record` check), and each command it cannot read (`unclear`: what scanShell of
// lib/shell-lex.js cannot delimit, such as an unclosed quote or substitution, a heredoc with no delimiter line, a `case`
// inside a substitution, or a `(` joined to a word; or too many brace words).
//
// Built on lib/shell-lex.js (segments at `;`, `&`, `|`, parentheses, and line breaks, redirection-aware) and lib/shell-program.js (the
// program word after VAR=value words, keywords, and wrappers). Each segment is judged on its own, as the other Bash guards
// do. The lexer resolves quotes and so hides which `>` was quoted; each segment's raw text is therefore tokenized again
// here. Variables and command substitutions in a target are replaced with ANY (lib/fsa-paths.js); glob
// characters stay. `cd DIR`, with a literal or wildcard DIR, moves the directory that later relative targets are read against.
// The text of a `$( )` substitution or a backtick pair is judged as a command of its own, and so is the string given to
// `eval` and to `sh -c`, `bash -c`, and the like, and the body of a here-document that feeds a shell.
//
// Fail-closed choices: a glob or a variable inside a target is kept as a pattern and judged by whether it
// could name a protected path; a `>` that sits in the middle of a word is a redirection; `>&FILE` is a redirection to FILE.
// A command that is too long, nests substitutions or shells too deeply, takes too long to read, or expands to too much is reported as
// `unjudgeable`, and the bar denies it.
//
// Known limits, recorded and not closed (FR-NFR-harness-governance.md section 4):
//   - a command built at run time: a program word or a target taken from a variable (`$CMD x`, `> "$OUT"`, where nothing
//     literal remains), `eval "$X"`, `bash -c "$X"`, and a script file the command runs;
//   - a command string passed to any other program (`python -c`, `node -e`, `awk`, `find -exec`, `xargs` fed from a
//     pipe, `git checkout -- FILE`, `rsync`, and every other program that writes a file), and a script piped into a
//     shell (`echo "..." | bash`);
//   - symlinks and other aliases of a protected path are not resolved;
//   - the main session: the shell route judges a subagent call only (FR-223, FR-245);
//   - a directory above a protected path that the command names only as `.` or a variable (`rm -rf .`), and a target made
//     only of wildcards (`rm -rf *`);
//   - PowerShell write verbs (`Set-Content`, `Out-File`, `Move-Item`): the bar is registered for Bash only.
"use strict";

const lexer = require("./shell-lex.js");
const program = require("./shell-program.js");

const ANY = "\u0001";
const MAX_COMMAND_CHARS = 200000;
const MAX_DEPTH = 4;
const SHELLS = ["sh", "bash", "zsh", "dash", "ksh", "ash"];
// Wrappers on top of the defaults of shell-program.js: sudo and exec (as the Bash guards define them) and xargs. `eval`
// is left out on purpose: it is read below as a command string.
const WRAPPERS = new Map([
  ["sudo", program.EXTRA_WRAPPERS.get("sudo")],
  ["exec", program.EXTRA_WRAPPERS.get("exec")],
  ["xargs", new Set(["-I", "-n", "-d", "-P", "-L", "-s", "-E", "-a", "-J"])],
]);
const COPY_OPTIONS = ["-t", "--target-directory", "-S", "--suffix", "-m", "--mode", "-o", "--owner", "-g", "--group"];
const REMOVE_VERBS = { rm: [], unlink: [], rmdir: [], shred: ["-n", "--iterations", "-s", "--size", "--random-source"] };
const FILE_VERBS = { truncate: ["-s", "--size", "-r", "--reference"], touch: ["-d", "--date", "-t", "-r", "--reference"] };
const COPY_VERBS = { cp: true, mv: true, install: true, ln: true };
const RECORD_EXEMPT = ["grep", "ls", "cat"];
const MAX_BRACE_WORDS = 1024;
const MAX_BRACE_GROUPS = 64;
const MAX_BRACE_CHARS = 8192;
// Characters read and written by brace expansion in one command, and targets plus copy source and destination pairs.
const MAX_BRACE_WORK = 2000000;
const MAX_JUDGED = 4096;
// Reading time of one command, well inside the 5 second hook timeout.
const MAX_READ_MS = 1500;
// A variable path into one of these directories moves the tracked directory.
const GUARDED_SEGMENT = /(^|\/)(\.agent|\.claude|decisions)(\/|$)/i;
// Stand-ins for an unquoted `{`, `,`, and `}` until the word is expanded.
const BRACE_MARKS = { "{": "\u0002", ",": "\u0003", "}": "\u0004" };
const FD_NAME = /^\u0002[A-Za-z_][A-Za-z0-9_]*\u0004$/;
const PROCESS_PATH = "/dev/fd/63";

// ---------------------------------------------------------------------------------------------
// Tokenizer for the raw text of one segment

// Decodes the body of an ANSI-C quote ($'...'), so $'\x44ECISIONS.md' reads as DECISIONS.md. Returns {text, next}.
function ansiC(raw, start) {
  let text = "";
  let i = start;
  const simple = { n: "\n", t: "\t", r: "\r", a: "\u0007", b: "\b", e: "\u001b", E: "\u001b", f: "\f", v: "\v" };
  while (i < raw.length && raw.charAt(i) !== "'") {
    const ch = raw.charAt(i);
    if (ch !== "\\" || i + 1 >= raw.length) {
      text += ch;
      i++;
      continue;
    }
    const next = raw.charAt(i + 1);
    let match;
    if (Object.prototype.hasOwnProperty.call(simple, next)) {
      text += simple[next];
      i += 2;
    } else if ((match = /^x([0-9A-Fa-f]{1,2})/.exec(raw.slice(i + 1, i + 4)))) {
      text += String.fromCharCode(parseInt(match[1], 16));
      i += 1 + match[0].length;
    } else if ((match = /^u([0-9A-Fa-f]{1,4})/.exec(raw.slice(i + 1, i + 6))) || (match = /^U([0-9A-Fa-f]{1,8})/.exec(raw.slice(i + 1, i + 10)))) {
      const code = parseInt(match[1], 16);
      text += code <= 0x10ffff ? String.fromCodePoint(code) : "";
      i += 1 + match[0].length;
    } else if ((match = /^([0-7]{1,3})/.exec(raw.slice(i + 1, i + 4)))) {
      text += String.fromCharCode(parseInt(match[1], 8));
      i += 1 + match[0].length;
    } else {
      text += next;
      i += 2;
    }
  }
  return { text, next: Math.min(i + 1, raw.length) };
}

function unmarked(text) {
  return text.replace(/\u0002/g, "{").replace(/\u0003/g, ",").replace(/\u0004/g, "}");
}

// The alternatives of a brace body: split at top-level commas, or a range such as 1..3 or a..c. Null when it is neither.
function alternatives(body) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body.charAt(i);
    if (ch === "\u0002") depth++;
    else if (ch === "\u0004") depth--;
    else if (ch === "\u0003" && depth === 0) {
      parts.push(body.slice(from, i));
      from = i + 1;
    }
  }
  if (parts.length > 0) {
    parts.push(body.slice(from));
    return parts;
  }
  const range = /^(-?\d{1,9}|[A-Za-z])\.\.(-?\d{1,9}|[A-Za-z])(?:\.\.(-?\d{1,9}))?$/.exec(body);
  // Any other group that holds `..` is a range this code does not read, never a literal. A nested group is read first.
  if (!range || /\d/.test(range[1]) !== /\d/.test(range[2])) return body.indexOf("..") !== -1 && body.indexOf("\u0002") === -1 ? [ANY] : null;
  const numeric = /\d/.test(range[1]);
  const first = numeric ? Number(range[1]) : range[1].charCodeAt(0);
  const last = numeric ? Number(range[2]) : range[2].charCodeAt(0);
  // Bash takes the direction from the ends and only the size from the step; 0 steps by 1.
  const size = Math.abs(Number(range[3] || 1)) || 1;
  const step = first <= last ? size : -size;
  // One past the limit is enough to show that the range is too large.
  const count = Math.min(Math.floor(Math.abs(last - first) / size), MAX_BRACE_WORDS) + 1;
  const out = [];
  for (let k = 0; k < count; k++) out.push(numeric ? String(first + k * step) : String.fromCharCode(first + k * step));
  return out;
}

// Adds to `out` the words that a marked word expands to. False when there are more than MAX_BRACE_WORDS, or when the
// command's expansion work runs out, which also marks it unjudgeable.
function expand(word, out, found) {
  for (let open = word.indexOf("\u0002"); open !== -1; open = word.indexOf("\u0002", open + 1)) {
    found.braces.work += word.length;
    if (found.braces.work > MAX_BRACE_WORK) {
      found.unjudgeable = true;
      return false;
    }
    let depth = 0;
    let close = open;
    for (; close < word.length; close++) {
      if (word.charAt(close) === "\u0002") depth++;
      else if (word.charAt(close) === "\u0004" && --depth === 0) break;
    }
    const parts = close < word.length ? alternatives(word.slice(open + 1, close)) : null;
    if (parts === null) continue;
    return parts.every((part) => expand(word.slice(0, open) + part + word.slice(close + 1), out, found));
  }
  found.braces.work += word.length;
  out.push(unmarked(word));
  return out.length <= MAX_BRACE_WORDS;
}

// A marked word with each brace group (a list or a range) replaced with ANY and the text around it kept. One pass.
function collapseGroups(word) {
  const out = [];
  const open = [];
  for (let i = 0; i < word.length; i++) {
    const ch = word.charAt(i);
    const top = open[open.length - 1];
    if (ch === "\u0002") {
      open.push({ at: out.length, group: false });
    } else if (top && (ch === "\u0003" || (ch === "." && word.charAt(i - 1) === "."))) {
      top.group = true;
    } else if (top && ch === "\u0004") {
      open.pop();
      if (top.group) {
        out.length = top.at;
        out.push(ANY);
        continue;
      }
    }
    out.push(ch);
  }
  return unmarked(out.join(""));
}

// The words of one shell word after brace expansion. A word too large to expand keeps its literal text, with ANY for
// each group, and raises `words` past the limit.
function braceWords(word, found) {
  if (word.indexOf("\u0002") === -1) return [unmarked(word)];
  const out = [];
  const small = word.length <= MAX_BRACE_CHARS && word.split("\u0002").length - 1 <= MAX_BRACE_GROUPS;
  if (!small || found.unjudgeable || !expand(word, out, found)) {
    found.braces.words = MAX_BRACE_WORDS + 1;
    return [collapseGroups(word)];
  }
  if (out.length > 1) found.braces.words += out.length;
  return out.filter((entry) => entry !== "");
}

// Reads the raw text of one segment into tokens: {word} for a word with quotes resolved, and {redirect, target} for an
// output redirection (or `<>`) and its target word. Input redirections and their operands are dropped. A brace group
// gives one token per word, and `folded` gets each argument word once, with ANY for each brace group. Substitution and process substitution bodies are pushed on `subs`.
function tokenize(raw, subs, found, folded) {
  const tokens = [];
  let word = null;
  let plain = true; // the word so far holds no quote or expansion
  let skipOperand = false; // the next word is the operand of an input redirection
  let pending = null; // the output operator waiting for its target word
  let i = 0;

  function append(text, quoted) {
    word = (word === null ? "" : word) + text;
    if (quoted) plain = false;
  }
  function flush() {
    if (word === null) return;
    const texts = braceWords(word, found);
    const collapsed = collapseGroups(word);
    word = null;
    plain = true;
    if (skipOperand) {
      skipOperand = false;
    } else if (pending !== null) {
      const operator = pending;
      pending = null;
      texts.forEach((text) => {
        // `>&2` and `>&-` duplicate or close a descriptor; they name no file.
        if (!(operator === ">&" && /^(\d+-?|-)$/.test(text))) tokens.push({ redirect: operator, target: text });
      });
    } else {
      texts.forEach((text) => tokens.push({ word: text }));
      folded.push(collapsed);
    }
  }
  // An unquoted run of digits or a {name} right before an operator names a file descriptor, not an argument.
  function beforeOperator() {
    if (word !== null && plain && (/^\d+$/.test(word) || FD_NAME.test(word))) {
      word = null;
      // A descriptor right after `<&` or `<` was that operator's operand, so the next word is not one.
      skipOperand = false;
    } else {
      flush();
    }
  }
  // The body and the end of the $( ), <( ), or >( ) at `at`.
  function enclosed(at) {
    const end = lexer.enclosureEnd(raw, at);
    subs.push(raw.slice(at + 2, raw.charAt(end - 1) === ")" ? end - 1 : end));
    return end;
  }
  function readDollar(at, inDouble) {
    const next = raw.charAt(at + 1);
    if (next === "(") {
      append(ANY, true);
      return enclosed(at);
    }
    if (next === "{") {
      const end = lexer.braceEnd(raw, at, inDouble);
      const body = raw.slice(at + 2, raw.charAt(end - 1) === "}" ? end - 1 : end);
      // Bash runs `${ command; }` and `${| command; }`, so such a body is a command itself.
      if (/^[\s|]/.test(body)) subs.push(body.slice(1));
      else substitutionsIn(body, false, inDouble).forEach((inner) => subs.push(inner));
      append(ANY, true);
      return end;
    }
    if (next === "'" && !inDouble) {
      const decoded = ansiC(raw, at + 2);
      append(decoded.text, true);
      return decoded.next;
    }
    if (next === "\"" && !inDouble) return at + 1;
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(raw.slice(at + 1, at + 200));
    if (name) {
      append(ANY, true);
      return at + 1 + name[0].length;
    }
    if (next !== "" && "0123456789@*#?$!-".indexOf(next) !== -1) {
      append(ANY, true);
      return at + 2;
    }
    append("$", false);
    return at + 1;
  }
  function readBacktick(at) {
    let j = at + 1;
    while (j < raw.length && raw.charAt(j) !== "`") j += raw.charAt(j) === "\\" ? 2 : 1;
    subs.push(raw.slice(at + 1, j));
    append(ANY, true);
    return Math.min(j + 1, raw.length);
  }
  function readDouble(at) {
    append("", true);
    let j = at + 1;
    while (j < raw.length && raw.charAt(j) !== "\"") {
      const ch = raw.charAt(j);
      if (ch === "\\" && j + 1 < raw.length) {
        const next = raw.charAt(j + 1);
        if (next !== "\n") append("\"\\$`".indexOf(next) !== -1 ? next : ch + next, true);
        j += 2;
      } else if (ch === "$") {
        j = readDollar(j, true);
      } else if (ch === "`") {
        j = readBacktick(j);
      } else {
        append(ch, true);
        j++;
      }
    }
    return Math.min(j + 1, raw.length);
  }
  while (i < raw.length) {
    lexer.tick();
    const c = raw.charAt(i);
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      flush();
      i++;
    } else if (c === "\\") {
      if (i + 1 >= raw.length) {
        i++;
      } else {
        if (raw.charAt(i + 1) !== "\n") append(raw.charAt(i + 1), true);
        i += 2;
      }
    } else if (c === "#" && word === null) {
      break;
    } else if (c === "'") {
      const close = raw.indexOf("'", i + 1);
      append(raw.slice(i + 1, close === -1 ? raw.length : close), true);
      i = close === -1 ? raw.length : close + 1;
    } else if (c === "\"") {
      i = readDouble(i);
    } else if (c === "$") {
      i = readDollar(i, false);
    } else if (c === "`") {
      i = readBacktick(i);
    } else if (c === "{" || c === "," || c === "}") {
      append(BRACE_MARKS[c], false);
      i++;
    } else if ((c === "<" || c === ">") && raw.charAt(i + 1) === "(") {
      append(PROCESS_PATH, true);
      i = enclosed(i);
    } else if (c === "&" && raw.charAt(i + 1) === ">") {
      flush();
      i++;
    } else if (c === ">") {
      beforeOperator();
      let operator = ">";
      i++;
      const after = raw.charAt(i);
      if (after === ">" || after === "|" || after === "&") {
        operator += after;
        i++;
      }
      pending = operator;
    } else if (c === "<") {
      beforeOperator();
      const operator = /^<(<<|<-|<|&-|&|>)?/.exec(raw.substr(i, 3));
      i += operator[0].length;
      // `<>` opens the file for writing too; `<&-` closes a descriptor and takes no operand.
      if (operator[1] === ">") pending = "<>";
      else if (operator[1] !== "&-") skipOperand = true;
    } else {
      append(c, false);
      i++;
    }
  }
  flush();
  return tokens;
}

// ---------------------------------------------------------------------------------------------
// Argument helpers

// True when `name`, as typed, is `option` or a shortened form of that long option.
function shortens(name, option) {
  return name.length > 2 && name.indexOf("--") === 0 && option.indexOf(name) === 0;
}

// Splits a verb's arguments into operands, the values of the options named in `valueOptions`, and the other options as
// `flags`. "--" ends the options. Long options take `=value` or the next word and count in every shortened form; a short
// option takes the rest of its cluster or the next word.
function parseArgs(args, valueOptions) {
  const operands = [];
  const values = [];
  const flags = [];
  let past = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (past || arg.length < 2 || arg.charAt(0) !== "-") {
      operands.push(arg);
    } else if (arg === "--") {
      past = true;
    } else if (arg.charAt(1) === "-") {
      const eq = arg.indexOf("=");
      const name = eq === -1 ? arg : arg.slice(0, eq);
      const option = valueOptions.find((entry) => entry === name || shortens(name, entry));
      if (option === undefined) flags.push(name);
      else if (eq !== -1) values.push({ option, value: arg.slice(eq + 1) });
      else if (i + 1 < args.length) values.push({ option, value: args[++i] });
    } else {
      for (let k = 1; k < arg.length; k++) {
        const name = "-" + arg.charAt(k);
        if (valueOptions.indexOf(name) === -1) {
          flags.push(name);
          continue;
        }
        if (k + 1 < arg.length) values.push({ option: name, value: arg.slice(k + 1) });
        else if (i + 1 < args.length) values.push({ option: name, value: args[++i] });
        break;
      }
    }
  }
  return { operands, values, flags };
}

// The file operands of `sed -i` or `perl -i`, or [] when the command does not edit in place. The first operand is the
// script unless -e or -f gave one. Over-reading a script as a file only adds a target that is not a protected path.
function inPlaceFiles(args) {
  let inPlace = false;
  let explicitScript = false;
  let past = false;
  const operands = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (past || arg.length < 2 || arg.charAt(0) !== "-") {
      operands.push(arg);
    } else if (arg === "--") {
      past = true;
    } else if (arg.charAt(1) === "-") {
      const name = arg.split("=")[0];
      if (shortens(name, "--in-place")) inPlace = true;
      else if (shortens(name, "--expression") || shortens(name, "--file")) {
        explicitScript = true;
        if (arg.indexOf("=") === -1) i++;
      }
    } else {
      for (let k = 1; k < arg.length; k++) {
        const ch = arg.charAt(k);
        if (ch === "i") {
          inPlace = true;
          break;
        }
        if (ch === "e" || ch === "f") {
          explicitScript = true;
          if (k === arg.length - 1) i++;
          break;
        }
      }
    }
  }
  if (!inPlace) return [];
  return explicitScript ? operands : operands.slice(1);
}

// The command string of a shell command line (`bash -c STRING`, `sh -lc -- STRING`), or null when it has none. It is the
// first operand after an option cluster with `c`; `-o`, `-O`, `--rcfile`, and `--init-file` take a value of their own.
function commandString(args) {
  let command = false;
  let past = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!past && (arg === "--" || arg === "-")) {
      past = true;
    } else if (!past && (/^--?(rcfile|init-file)$/.test(arg))) {
      i++;
    } else if (!past && (arg.charAt(0) === "-" || arg.charAt(0) === "+")) {
      if (arg.charAt(1) === "-") continue;
      if (arg.charAt(0) === "-" && arg.indexOf("c") !== -1) command = true;
      // An option name never starts with - or +, so the o in -login or -noprofile does not take -c.
      if (/[oO]/.test(arg) && !/^[-+]/.test(args[i + 1] || "")) i++;
    } else {
      return command ? arg : null;
    }
  }
  return null;
}

// The bodies of the command and process substitutions in text that is not itself a command: a ${ } body (`inDouble`
// when it sits in double quotes) or a here-document body (`heredoc`: quotes are plain text there).
function substitutionsIn(text, heredoc, inDouble) {
  const bodies = [];
  let double = inDouble === true;
  let i = 0;
  while (i < text.length) {
    lexer.tick();
    const ch = text.charAt(i);
    const next = text.charAt(i + 1);
    const bare = !heredoc && !double;
    if (ch === "\\" || (ch === "$" && next === "$")) {
      i += 2;
    } else if (!heredoc && ch === "\"") {
      double = !double;
      i++;
    } else if (bare && ch === "'") {
      const close = text.indexOf("'", i + 1);
      i = close === -1 ? text.length : close + 1;
    } else if (bare && ch === "$" && next === "'") {
      i = ansiC(text, i + 2).next;
    } else if (next === "(" && (ch === "$" || (bare && (ch === "<" || ch === ">")))) {
      const end = lexer.enclosureEnd(text, i);
      bodies.push(text.slice(i + 2, text.charAt(end - 1) === ")" ? end - 1 : end));
      i = end;
    } else if (ch === "`") {
      const close = text.indexOf("`", i + 1);
      bodies.push(text.slice(i + 1, close === -1 ? text.length : close));
      i = close === -1 ? text.length : close + 1;
    } else {
      i++;
    }
  }
  return bodies;
}

// ---------------------------------------------------------------------------------------------
// Analysis

// `dir` without trailing slashes. A loop: /\/+$/ takes quadratic time on a long run of slashes inside the text.
function withoutTrailingSlashes(dir) {
  let end = dir.length;
  while (end > 0 && dir.charAt(end - 1) === "/") end--;
  return dir.slice(0, end);
}

// Joins a relative target to the directory a preceding `cd` moved to. Absolute, home, and ANY-led targets stand alone.
function inDirectory(dir, file) {
  if (dir === "" || file === "" || file.charAt(0) === "/" || file.charAt(0) === "~" || file.charAt(0) === ANY || /^[A-Za-z]:[\\/]/.test(file)) return file;
  return withoutTrailingSlashes(dir) + "/" + file;
}

// `whole` marks a command as written (the call's own, or a string given to a shell), which is checked for readability. A
// substitution body is part of such a command and was checked with it.
function analyze(command, depth, startDir, found, whole) {
  if (depth > MAX_DEPTH) {
    found.unjudgeable = true;
    return;
  }
  if (whole && lexer.scanShell(command, 0, "") === -1) found.unclear.push(command);
  let dir = startDir;
  const add = (file, via, removes) => {
    if (typeof file !== "string" || file.length === 0 || file === "-") return;
    found.targets.push({ path: inDirectory(dir, file), via, removes: removes === true });
  };
  const recurse = (text) => analyze(text, depth + 1, dir, found, false);
  const recurseWhole = (text) => analyze(text, depth + 1, dir, found, true);

  // One `copies` entry per destination of cp, mv, install, or ln. `sources` stay as typed (`--parents` keeps that path).
  function copy(name, args) {
    const parsed = parseArgs(args, COPY_OPTIONS);
    const dirs = parsed.values.filter((entry) => entry.option === "-t" || entry.option === "--target-directory").map((entry) => entry.value);
    const byOption = dirs.length > 0;
    let sources = parsed.operands;
    if (!byOption && sources.length >= 2) {
      dirs.push(sources[sources.length - 1]);
      sources = sources.slice(0, -1);
    } else if (!byOption && name === "ln" && sources.length === 1) {
      dirs.push(".");
    }
    const has = (short, long) => parsed.flags.some((flag) => short.indexOf(flag) !== -1 || long.some((option) => shortens(flag, option)));
    found.pairs += dirs.length * sources.length;
    if (found.pairs > MAX_JUDGED) {
      found.unjudgeable = true;
      return;
    }
    dirs.forEach((destination) => {
      add(destination, name, false);
      const noTarget = has(["-T"], ["--no-target-directory"]);
      found.copies.push({
        via: name,
        dest: inDirectory(dir, destination),
        here: inDirectory(dir, "."),
        wildOnly: /^[\u0001*?]+$/.test(destination),
        dotOnly: /^(\.\/*)+$/.test(destination),
        sources,
        // Certainly a directory: after -t, with a trailing slash, or as `.` or `..`.
        certain: !noTarget && (byOption || destination.endsWith("/") || /(^|\/)\.{0,2}$/.test(destination)),
        noTarget,
        recursive: has(["-r", "-R", "-a"], ["--recursive", "--archive"]),
        parents: has([], ["--parents"]),
      });
    });
    if (name === "mv") sources.forEach((source) => add(source, "mv", true));
  }

  // Drops the words Bash allows before a command and findProgram does not know: `function NAME` and `coproc [NAME]`.
  function commandWords(words) {
    let k = 0;
    while (k < words.length) {
      if (words[k] === "function") k += 2;
      else if (words[k] === "coproc") k += words[k + 2] !== undefined && ["{", "while", "until", "if"].indexOf(words[k + 2]) !== -1 ? 2 : 1;
      else if (program.KEYWORDS.indexOf(words[k]) !== -1 || program.ENV_ASSIGNMENT.test(words[k])) k++;
      else break;
    }
    return words.slice(k);
  }

  // `folded` is the words with ANY for each brace group: a range or list can also be `record` or the script that way.
  function dispatch(all, folded, heredocs) {
    const words = commandWords(all);
    const index = program.findProgram(words, { wrappers: WRAPPERS, keywords: program.KEYWORDS }).index;
    const name = index === -1 ? "" : program.programName(words[index]);
    if (RECORD_EXEMPT.indexOf(name) === -1) {
      found.commands.push(all);
      if (folded.join("\n") !== all.join("\n")) found.commands.push(folded);
    }
    if (index === -1) return;
    const args = words.slice(index + 1);
    if (name === "cd" || name === "pushd") {
      const operand = parseArgs(args, []).operands[0];
      if (operand === undefined) dir = "~";
      // A wildcard operand stays a pattern, so a later relative target is judged against what it could match.
      // With a variable in it, only a path into a guarded directory is followed.
      else if (operand !== "-" && (operand.indexOf(ANY) === -1 || GUARDED_SEGMENT.test(operand))) dir = inDirectory(dir, operand);
    } else if (name === "tee") {
      parseArgs(args, []).operands.forEach((file) => add(file, "tee", false));
    } else if (Object.prototype.hasOwnProperty.call(REMOVE_VERBS, name)) {
      parseArgs(args, REMOVE_VERBS[name]).operands.forEach((file) => add(file, name, true));
    } else if (Object.prototype.hasOwnProperty.call(FILE_VERBS, name)) {
      parseArgs(args, FILE_VERBS[name]).operands.forEach((file) => add(file, name, false));
    } else if (name === "sed" || name === "perl") {
      inPlaceFiles(args).forEach((file) => add(file, name + " -i", false));
    } else if (Object.prototype.hasOwnProperty.call(COPY_VERBS, name)) {
      copy(name, args);
    } else if (name === "dd") {
      args.forEach((arg) => {
        if (arg.indexOf("of=") === 0) add(arg.slice(3), "dd", false);
      });
    } else if (name === "curl" || name === "wget") {
      const options = name === "curl" ? ["-o", "--output"] : ["-O", "--output-document"];
      parseArgs(args, options).values.forEach((entry) => add(entry.value, name, false));
    } else if (name === "eval") {
      recurseWhole(args.join(" "));
    } else if (SHELLS.indexOf(name) !== -1) {
      const text = commandString(args);
      if (text !== null) recurseWhole(text);
      else (heredocs || []).forEach(recurseWhole);
    }
  }

  const segments = lexer.lex(command, false, true, true);
  segments.forEach((segment) => {
    const subs = [];
    const folded = [];
    const tokens = tokenize(typeof segment.raw === "string" ? segment.raw : segment.words.join(" "), subs, found, folded);
    const words = tokens.filter((token) => token.word !== undefined).map((token) => token.word);
    tokens.forEach((token) => {
      if (token.redirect !== undefined) add(token.target, "redirection", false);
    });
    dispatch(words, folded, segment.heredocs);
    subs.forEach(recurse);
    (segment.heredocs || []).forEach((body) => substitutionsIn(body, true).forEach(recurse));
  });
}

// [FR-223] The write targets of a Bash command: {targets, copies, commands, unclear, unjudgeable}. A target is {path,
// via, removes}: `path` is as written, with ANY for each variable or substitution and a relative path joined to the literal
// `cd` directory before it; `via` names the construct; `removes` marks a path the command removes or moves away. A copy is
// {via, dest, here, wildOnly, dotOnly, sources, certain, noTarget, recursive, parents}. `commands` holds the words of each command
// whose program is not grep, ls, or cat. `unclear` holds the command texts that cannot be read. `unjudgeable` is true for a
// command that is too long, too deeply nested, or too much work (reading time, brace expansion, targets, copy pairs). Throws a TypeError for a command that is not a string.
function writeTargets(command) {
  if (typeof command !== "string") throw new TypeError("shell command must be a string");
  const found = { targets: [], copies: [], commands: [], unclear: [], braces: { words: 0, work: 0 }, pairs: 0, unjudgeable: false };
  if (command.length > MAX_COMMAND_CHARS) {
    found.unjudgeable = true;
    return found;
  }
  try {
    lexer.setTimeLimit(MAX_READ_MS);
    analyze(command, 0, "", found, true);
  } catch (err) {
    // The scanners recurse once per nested quote or substitution; a command nested past the stack, or one that takes too
    // long to read, is denied.
    if (!(err instanceof RangeError) && err !== lexer.OUT_OF_TIME) throw err;
    found.unjudgeable = true;
    return found;
  } finally {
    lexer.setTimeLimit(Infinity);
  }
  if (found.braces.words > MAX_BRACE_WORDS) found.unclear.push(command);
  const seen = new Set();
  found.targets = found.targets.filter((target) => {
    const key = target.path + "\u0000" + target.via + "\u0000" + target.removes;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (found.targets.length + found.pairs > MAX_JUDGED) found.unjudgeable = true;
  return found;
}

module.exports = { ANY, MAX_COMMAND_CHARS, MAX_DEPTH, writeTargets };
