// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-426|NFR-058] The part of a saved test report that one receiver gets, ready to paste. Pure functions: the caller
// reads the files. Source: specs/spec-test-report.md, Requirements 12 and 17.
"use strict";

const path = require("path");
const { matchGlob, testGlobFor } = require("../../hooks/lib/fsa-paths.js");

// UTF-16 code units of the pasted text, its line breaks and its last line included.
const MAX_PART_CHARACTERS = 20000;
const MAX_SUFFIX_SEGMENTS = 64;
// Glob comparisons per call. Past it no failure counts as matched, so the receiver gets the whole report.
const MAX_GLOB_COMPARISONS = 200000;
// A name or At: value in a part over the cap.
const MAX_VALUE_CHARACTERS = 300;
const STATUS_LINE =
  /^test-report\/1 status=(exited|not-started|no-exit) exit=(\d{1,3}) coverage=\S+ parser=\S+ saved=yes reason=(none|start-error|signal|output-limit)$/;
const PATH_DELIMITERS = /[\s:()[\]{}<>"'`]+/;
const WILDCARD = /\*/;

function escape(text) {
  return text.replace(/</g, "&lt;");
}

// The saved report's fields, or null when its first line is not that of a saved report. Only the lines the script
// writes are taken: message lines after the first are indented, so test text cannot pose as one.
function parseReport(text) {
  const lines = text.split("\n");
  const head = STATUS_LINE.exec(lines[0]);
  if (head === null) return null;

  const failures = [];
  let current = null;
  lines.slice(1).forEach((line) => {
    const start = /^Failure (\d+): (.*)$/.exec(line);
    if (start) {
      current = { number: start[1], name: start[2], at: "unknown", message: null };
      failures.push(current);
    } else if (current === null) {
      return;
    } else if (line.startsWith("At: ") && current.message === null) {
      current.at = line.slice(4);
    } else if (line.startsWith("Message: ") && current.message === null) {
      current.message = [line];
    } else if (line.startsWith("    ") && current.message !== null) {
      current.message.push(line);
    } else {
      current = null;
    }
  });
  return {
    status: head[1],
    exit: head[2],
    reason: head[3],
    counts: lines.filter((line) => line.startsWith("Counts: ")),
    failures
  };
}

// The file of an At: value, or null when it reads unknown.
function atFile(at) {
  return at === "unknown" ? null : at.replace(/:(?:\d+|unknown)$/, "");
}

// A word without the punctuation that ends a sentence. A loop: a pattern anchored at the end is quadratic.
function trimEnd(word) {
  let end = word.length;
  while (end > 0 && ".,;".includes(word[end - 1])) end -= 1;
  return word.slice(0, end);
}

// A test of whether a failure's At: or a path in its message names one of the receiver's files. An entry is a file, a
// directory, or a pattern whose wildcards are `*` and `**`. An entry that ends in `/` is a directory: it matches only a
// path with a segment after it, so the bare directory word in a message does not match. exceeded() is true once the comparison limit is passed.
function matcher(entries) {
  const clean = Array.from(new Set(entries.map((entry) => entry.replace(/^(?:\.\/)+/, ""))));
  const globs = clean.filter((entry) => WILDCARD.test(entry)).map((glob) => (glob.endsWith("/") ? glob + "**" : glob));
  const plain = clean.filter((entry) => !WILDCARD.test(entry));
  // Without a slash an entry may be a file, such as Makefile.
  const literals = plain.filter((entry) => entry !== "" && !entry.endsWith("/"));
  const directories = plain.map((entry) => (entry.endsWith("/") ? entry.replace(/\/+$/, "") : "")).filter(Boolean);
  const seen = new Map();
  let comparisons = 0;
  const matchesGlob = (file) => {
    const segments = file.split("/").slice(-MAX_SUFFIX_SEGMENTS);
    return segments.some((_, i) => {
      const suffix = segments.slice(i).join("/");
      return globs.some((glob) => {
        comparisons += 1;
        return comparisons <= MAX_GLOB_COMPARISONS && matchGlob(glob, suffix);
      });
    });
  };
  const names = (raw) => {
    if (!seen.has(raw)) {
      const file = path.posix.normalize(raw.replace(/\\/g, "/"));
      const bounded = "/" + file + "/";
      const inside = "/" + file.replace(/\/+$/, "");
      seen.set(
        raw,
        literals.some((entry) => bounded.includes("/" + entry + "/")) ||
          directories.some((entry) => inside.includes("/" + entry + "/")) ||
          matchesGlob(file)
      );
    }
    return seen.get(raw);
  };
  const matches = (failure) => {
    const file = atFile(failure.at);
    // An At: path can have a shorter base than the entry.
    if (file !== null && (names(file) || literals.some((entry) => entry.endsWith("/" + file)))) {
      return true;
    }
    const message = failure.message === null ? "" : failure.message.join("\n").slice("Message: ".length);
    return message.split(PATH_DELIMITERS).some((run) => {
      const word = trimEnd(run);
      return word !== "" && names(word);
    });
  };
  return { matches, exceeded: () => comparisons > MAX_GLOB_COMPARISONS };
}

// developer-tester gets no source path: in a name, each part with a dot before a letter is replaced, and At: stays only
// for a test file.
function forTester(failure) {
  const file = atFile(failure.at);
  return {
    number: failure.number,
    name: failure.name
      .split(/(\s+|:)/)
      .map((part) => (/\.\p{L}/u.test(part) ? "unknown" : part))
      .join(""),
    at: file !== null && testGlobFor(file) !== null ? failure.at : "unknown",
    message: null
  };
}

function clip(value) {
  return value.length > MAX_VALUE_CHARACTERS ? value.slice(0, MAX_VALUE_CHARACTERS) + "[cut]" : value;
}

function titleLines(failure, value) {
  return ["Failure " + failure.number + ": " + value(failure.name), "At: " + value(failure.at)].map(escape);
}

function size(lines) {
  return lines.reduce((total, line) => total + line.length + 1, 0);
}

function render(lines) {
  return lines.map((line) => line + "\n").join("");
}

// The text over the cap. Names with At: lines go in first, then messages, matched failures before the others; the
// first item that does not fit whole is left out with everything after it.
function cut(head, blocks, withMessages) {
  const names = blocks.map((block) => ({ block, lines: block.title }));
  const messages = blocks.filter((block) => block.message.length > 0).map((block) => ({ block, lines: block.message }));
  const items = names.concat(messages);
  const lastLine = (kept) => {
    const failures = names.length - Math.min(kept, names.length);
    const dropped = messages.length - Math.max(kept - names.length, 0);
    return "Left out: " + (withMessages ? "messages=" + dropped + " " : "") + "failures=" + failures;
  };

  let used = size(head);
  let kept = 0;
  while (kept < items.length) {
    const next = used + size(items[kept].lines);
    if (next + size([lastLine(kept + 1)]) > MAX_PART_CHARACTERS) break;
    used = next;
    kept += 1;
  }
  const included = new Set(items.slice(0, kept).map((item) => item.lines));
  const body = blocks.flatMap((block) =>
    included.has(block.title) ? block.title.concat(included.has(block.message) ? block.message : []) : []
  );
  return render(head.concat(body, lastLine(kept)));
}

// [FR-426] Returns the part of `text` for `recipient` ("developer-tester" or "other") whose files are `entries`, or
// null when `text` is not a saved report.
function reportPart(text, recipient, entries) {
  const report = parseReport(text);
  if (report === null) return null;

  const tester = recipient === "developer-tester";
  const { matches, exceeded } = matcher(entries);
  const found = report.failures.filter(matches).map((failure) => failure.number);
  const matched = new Set(exceeded() ? [] : found);
  const whole = !tester && (matched.size === 0 || report.failures.some((failure) => failure.at === "unknown"));
  const given = whole || tester ? report.failures : report.failures.filter((failure) => matched.has(failure.number));

  const note = report.status === "exited"
    ? ""
    : " (" + report.status + (report.reason === "none" ? "" : ", " + report.reason) + ")";
  const exit = escape("Exit: " + report.exit + note);

  const blocks = given.map((failure) => {
    const shown = tester ? forTester(failure) : failure;
    return {
      matched: matched.has(failure.number),
      shown,
      title: titleLines(shown, (value) => value),
      message: (shown.message || []).map(escape)
    };
  });

  const full = whole ? escape(text) : render([exit].concat(blocks.flatMap((block) => block.title.concat(block.message))));
  if (full.length <= MAX_PART_CHARACTERS) return full;

  const head = [exit].concat(whole ? report.counts.map(escape) : []);
  const ordered = blocks
    .filter((block) => block.matched)
    .concat(blocks.filter((block) => !block.matched))
    .map((block) => ({ ...block, title: titleLines(block.shown, clip) }));
  return cut(head, ordered, !tester);
}

module.exports = { reportPart };
