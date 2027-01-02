// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-425] Reads the output of a test run: the counts and the failures of each recognized runner. Source:
// specs/spec-test-report.md, Requirement 10. Pure: no I/O. The output is untrusted text, so no pattern here runs an
// unbounded backtracking match over a long line.
//
// parseRunners(clean, masked) takes the same output as lines before and after masking, which keeps line numbers:
// counts are read from `clean`, and names, paths, and messages from `masked`.
"use strict";

// A location is searched only on lines up to this length.
const MAX_LOCATION_LINE = 1000;
// Bounds on lookups that crafted output could otherwise repeat for every failure, and on the failures added for a
// count that the names do not reach.
const MAX_CANDIDATES = 1000;
const MAX_COMPARES = 100;
const MAX_UNNAMED = 1000;
// What masking leaves in a line: a mask, or the line that stands for a private-key footer.
const MASK_MARKER = /\[masked:[a-z0-9-]+\]|^-----END PRIVATE KEY-----$/;

// ---- Shared helpers ----------------------------------------------------------------------------------------------

function toNumber(value) {
  return value === undefined ? 0 : Number(value);
}

function add(totals, part) {
  Object.keys(totals).forEach((key) => {
    totals[key] += part[key];
  });
}

function zero() {
  return { total: 0, passed: 0, failed: 0, skipped: 0 };
}

// The "N label" pairs of a summary line, as {label: N}.
function labelled(text) {
  const found = {};
  // A match starts only at the start of a digit run, so a long run is not rescanned from each digit.
  const pattern = /(?<!\d)(\d{1,15}) ([a-z]+)/g;
  let match;
  while ((match = pattern.exec(text)) !== null) found[match[2]] = Number(match[1]);
  return found;
}

// Splits `lines` into blocks: each starts at a line `header` accepts and runs until the next header or `end` line.
function blocks(lines, header, end) {
  const out = [];
  let current = null;
  lines.forEach((line) => {
    const head = header(line);
    if (head !== null) {
      current = { head, body: [] };
      out.push(current);
    } else if (current !== null && end(line)) {
      current = null;
    } else if (current !== null) {
      current.body.push(line);
    }
  });
  return out;
}

function trimBlank(lines) {
  let start = 0;
  let stop = lines.length;
  while (start < stop && lines[start].trim() === "") start++;
  while (stop > start && lines[stop - 1].trim() === "") stop--;
  return lines.slice(start, stop);
}

function message(lines) {
  return trimBlank(lines).join("\n");
}

// Every `file:line` of the lines, in order.
function locations(lines) {
  const out = [];
  lines.forEach((line) => {
    if (line.length > MAX_LOCATION_LINE) return;
    const pattern = /((?:file:\/\/)?(?:[A-Za-z]:)?[^\s():'"]+):(\d+)/g;
    let match;
    while ((match = pattern.exec(line)) !== null) out.push({ file: match[1], line: Number(match[2]) });
  });
  return out;
}

// True when two spellings can name one file: equal, or one is a trailing part of the other.
function sameFile(a, b) {
  const clean = (value) => value.replace(/^file:\/\//, "").replace(/\\/g, "/").replace(/^\.\//, "");
  const left = clean(a);
  const right = clean(b);
  return left === right || left.endsWith("/" + right) || right.endsWith("/" + left);
}

// The line after `file:` for a file name the location pattern cannot read whole (spaces, parentheses, quotes).
function literalLine(lines, file) {
  const wanted = file.replace(/\\/g, "/") + ":";
  for (const raw of lines) {
    if (raw.length > MAX_LOCATION_LINE) continue;
    const line = raw.replace(/\\/g, "/");
    for (let at = line.indexOf(wanted); at !== -1; at = line.indexOf(wanted, at + 1)) {
      const digits = /^\d+/.exec(line.slice(at + wanted.length));
      if (digits && (at === 0 || /[\s/("']/.test(line[at - 1]))) return Number(digits[0]);
    }
  }
  return null;
}

function baseName(file) {
  return file.slice(Math.max(file.lastIndexOf("/"), file.lastIndexOf("\\")) + 1);
}

// Reads the locations once and returns file -> {file, line}: the first location in the test's own file, else the file
// with an unknown line. Several failures can share one body.
function locator(lines) {
  const byName = new Map();
  locations(lines).forEach((entry) => {
    const key = baseName(entry.file);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(entry);
  });
  const find = (file) => {
    const literal = /[\s()'"]/.test(file) ? literalLine(lines, file) : null;
    if (literal !== null) return { file, line: literal };
    const found = (byName.get(baseName(file)) || []).find((entry) => sameFile(entry.file, file));
    return { file, line: found ? found.line : null };
  };
  const known = new Map();
  return (file) => {
    if (!known.has(file) && known.size >= MAX_CANDIDATES) return { file, line: null };
    if (!known.has(file)) known.set(file, find(file));
    return known.get(file);
  };
}

function isStackLine(line) {
  return line.length <= MAX_LOCATION_LINE && /^\s+at .*:\d+:\d+\)?$/.test(line.trimEnd());
}

function before(lines, isEnd) {
  const index = lines.findIndex(isEnd);
  return index === -1 ? lines : lines.slice(0, index);
}

// ---- node test ---------------------------------------------------------------------------------------------------

function nodeCounts(lines) {
  const keys = { tests: "total", pass: "passed", fail: "failed", skipped: "skipped" };
  const totals = zero();
  let recognized = false;
  lines.forEach((line) => {
    const match = /^(?:#|\u2139) (tests|pass|fail|skipped) (\d+)\s*$/.exec(line);
    if (!match) return;
    if (match[1] === "tests") recognized = true;
    totals[keys[match[1]]] += Number(match[2]);
  });
  return recognized ? totals : null;
}

// A field of a TAP diagnostic block: a quoted or plain value, or an indented block after "|-". Only lines at the
// indentation of the opening "---" are fields, so text inside a block value is not read as one.
function yamlField(body, name) {
  if (body.length === 0) return null;
  const pad = body[0].slice(0, body[0].length - body[0].trimStart().length);
  const index = body.findIndex((line) => line.startsWith(pad + name + ":"));
  if (index === -1) return null;
  const value = body[index].slice(pad.length + name.length + 1).trim();
  if (!/^[|>]-?$/.test(value)) return value.replace(/^'([\s\S]*)'$/, "$1").replace(/''/g, "'");
  const rest = body.slice(index + 1);
  const block = before(rest, (next) => next.trim() !== "" && next.length - next.trimStart().length <= pad.length);
  return message(block.map((next) => next.slice(pad.length + 2)));
}

const TAP_RESULT = /^\s*(not )?ok \d+(?: - (.*))?$/;

// Indentation -> the numbers of the "..." lines that stand at it, in order.
function tapClosings(lines) {
  const closings = new Map();
  lines.forEach((line, i) => {
    const match = /^(\s*)\.\.\.$/.exec(line.trimEnd());
    if (!match) return;
    if (!closings.has(match[1])) closings.set(match[1], { at: [], next: 0 });
    closings.get(match[1]).at.push(i);
  });
  return closings;
}

// The result lines of a TAP stream, each with the diagnostic block that follows it. A block is read to its "..." at
// the same indentation, so message text, which is indented deeper, is never read as a result. A result line indented
// less than the block shows that the block never closed. With no "..." left, as when a mask runs to the end of the
// output, the block ends at the next result line.
function tapResults(lines) {
  const results = [];
  const closings = tapClosings(lines);
  for (let i = 0; i < lines.length; i++) {
    const result = TAP_RESULT.exec(lines[i]);
    const opening = result && /^(\s*)---\s*$/.exec(lines[i + 1] || "");
    if (!opening) continue;
    const queue = closings.get(opening[1]) || { at: [], next: 0 };
    // The blocks are read in order, so a passed "..." line is never looked at again.
    while (queue.next < queue.at.length && queue.at[queue.next] < i + 2) queue.next++;
    const closing = queue.next < queue.at.length ? queue.at[queue.next] : lines.length;
    const indent = closing < lines.length ? opening[1].length : Infinity;
    let end = i + 2;
    const shallower = (line) => line.length - line.trimStart().length < indent && TAP_RESULT.test(line);
    while (end < closing && !shallower(lines[end])) end++;
    const closed = end === closing && closing < lines.length;
    if (result[1]) results.push({ head: result[2] || "unknown", body: lines.slice(i + 1, end) });
    i = closed ? end : end - 1;
  }
  return results;
}

// Node names a file that fails to load by its path; such a name is written like any other path.
function nodeFailure(name, file, line, text) {
  const nameIsPath = file !== null && sameFile(name, file);
  return { name: nameIsPath ? file : name, nameIsPath, file, line, message: text };
}

// A "not ok" line that reports only the failures under it.
function isSubtestsOnly(block) {
  return /subtestsFailed/.test(yamlField(block.body, "failureType") || "");
}

function isMarked(block) {
  return / # (?:TODO|SKIP)\b/i.test(block.head);
}

// Node writes a diagnostic block for every result, so a "not ok" line without one is not a result.
function tapFailures(lines) {
  return tapResults(lines)
    .filter((block) => !isMarked(block) && !isSubtestsOnly(block))
    .map((block) => {
      const location = /^(.+?):(\d+)(?::\d+)?$/.exec(yamlField(block.body, "location") || "");
      const failure = nodeFailure(
        // TAP writes "#" and "\\" in a name with a "\\" before them.
        block.head.replace(/\\([\\#])/g, "$1"),
        location ? location[1] : null,
        location ? Number(location[2]) : null,
        yamlField(block.body, "error") || ""
      );
      // Node counts no suite, and counts a cancelled test apart from the failed ones.
      failure.uncounted =
        yamlField(block.body, "type") === "suite" ||
        /cancelledByParent|testTimeoutFailure|testAborted/.test(yamlField(block.body, "failureType") || "");
      return failure;
    });
}

function specFailures(lines) {
  const header = (line) => {
    const match = /^test at (.+):(\d+):\d+$/.exec(line);
    return match ? { file: match[1], line: Number(match[2]) } : null;
  };
  return blocks(lines, header, (line) => /^\u2139 /.test(line)).map((block) => {
    const title = (block.body[0] || "").replace(/^\s*\u2716 /, "");
    const name = title.replace(/ \([\d.]+ms\)(?: # .*)?$/, "");
    const text = message(before(block.body.slice(1), isStackLine));
    const failure = nodeFailure(name, block.head.file, block.head.line, text);
    // A failing todo is no failure; a cancelled test is listed, and node counts it apart from the failed ones.
    failure.skip = /^\u26a0|\) # (?:TODO|SKIP)\b/.test(title);
    failure.uncounted = /^\s*'(?:test timed out after |test did not finish before)/.test(text);
    return failure;
  }).filter((failure) => !failure.skip);
}

function nodeFailures(lines) {
  return tapFailures(lines).concat(specFailures(lines));
}

// The parent tests of a spec tree that the failing list leaves out. A parent closes a "\u25b6" line at its own
// indentation. A suite looks the same and is not counted, so as many parents as there are suites are set aside.
function specParents(lines) {
  const listed = new Map();
  specFailures(lines).forEach((failure) => listed.set(failure.name, (listed.get(failure.name) || 0) + 1));
  const open = new Set();
  let failingList = false;
  let parents = 0;
  let suites = 0;
  lines.forEach((line) => {
    const total = /^\u2139 suites (\d+)/.exec(line);
    if (total) suites += Number(total[1]);
    if (/^\u2716 failing tests:/.test(line)) failingList = true;
    else if (/^\u2139 tests /.test(line)) failingList = false;
    if (failingList || line.length > MAX_LOCATION_LINE) return;
    const start = /^(\s*)\u25b6 (.*)$/.exec(line);
    const stop = /^(\s*)([\u2716\u25b6\u2714]) (.*) \([\d.]+ms\)/.exec(line);
    if (stop && open.delete(stop[1] + "|" + stop[3])) {
      if (stop[2] === "\u2714") return;
      if (listed.get(stop[3]) > 0) listed.set(stop[3], listed.get(stop[3]) - 1);
      else parents += 1;
    } else if (start) open.add(start[1] + "|" + start[2]);
  });
  return Math.max(0, parents - suites);
}

// Failed tests that node counts and, by design, names only through their subtests.
function nodeParents(lines) {
  const tap = tapResults(lines).filter(
    (block) => !isMarked(block) && isSubtestsOnly(block) && yamlField(block.body, "type") !== "suite"
  );
  return tap.length + specParents(lines);
}

// ---- Jest --------------------------------------------------------------------------------------------------------

function jestCounts(lines) {
  if (!lines.some((line) => /^\s*Test Suites:/.test(line))) return null;
  const totals = zero();
  let recognized = false;
  lines.forEach((line) => {
    const match = /^\s*Tests:\s+(\S.*)$/.exec(line);
    if (!match) return;
    const found = labelled(match[1]);
    if (found.total === undefined) return;
    recognized = true;
    add(totals, {
      total: found.total,
      passed: toNumber(found.passed),
      failed: toNumber(found.failed),
      skipped: toNumber(found.skipped)
    });
  });
  return recognized ? totals : null;
}

// Jest can repeat every failure between "Summary of all failing tests" and the next "Test Suites:" line.
function withoutRepeatedSummary(lines) {
  let repeated = false;
  return lines.filter((line) => {
    if (/^Summary of all failing tests/.test(line)) repeated = true;
    else if (/^\s*Test Suites:/.test(line)) repeated = false;
    return !repeated;
  });
}

// A suite line may carry a duration, a heap size, and a project name around the path. Colored output sets the project
// name off with two spaces.
function suiteText(text) {
  return text.replace(/ \([\d.]+ ?(?:m?s|MB heap size)(?:, \d+ MB heap size)?\)$/, "").split(/ {2,}/).pop();
}

// The path of a suite line that the block's own stack names, with up to five leading words taken as a project name.
function namedSuite(text, body, projects) {
  if (text.length > MAX_LOCATION_LINE) return null;
  const words = text.split(" ");
  for (let i = 0; i < Math.min(words.length, 6); i++) {
    const path = words.slice(i).join(" ");
    if (literalLine(body, path) === null) continue;
    if (i > 0) projects.add(words.slice(0, i).join(" "));
    return path;
  }
  return null;
}

function jestFailures(lines) {
  let suite = null;
  const header = (line) => {
    const file = /^ ?(?:FAIL|PASS)\s+(\S.*)$/.exec(line.trimEnd());
    if (file) suite = suiteText(file[1]);
    // A line masked whole may have named another suite.
    else if (/^(?:-----END PRIVATE KEY----- )?\[masked:[a-z0-9-]+\]$/.test(line)) suite = null;
    const match = /^ {2}\u25cf (.*)$/.exec(line);
    return match && match[1] !== "Console" ? { name: match[1].trim(), suite } : null;
  };
  const end = (line) => /^(?: ?(?:FAIL|PASS) |Test Suites:|Summary of all failing tests| {2}\u25cf )/.test(line);
  const found = blocks(withoutRepeatedSummary(lines), header, end);

  // A project name learned from one stack also applies to a suite whose own output names no file.
  const projects = new Set();
  const paths = new Map();
  found.forEach((block) => {
    const text = block.head.suite;
    if (text === null || paths.has(text)) return;
    const path = namedSuite(text, block.body, projects);
    if (path !== null) paths.set(text, path);
  });
  const pathOf = (text) => {
    if (paths.has(text)) return paths.get(text);
    // A learned project name has at most five words.
    let at = -1;
    let found = text;
    for (let i = 0; i < 5; i++) {
      at = text.indexOf(" ", at + 1);
      if (at === -1 || at > MAX_LOCATION_LINE) break;
      if (projects.has(text.slice(0, at))) {
        found = text.slice(at + 1);
        break;
      }
    }
    paths.set(text, found);
    return found;
  };

  return found.map((block) => {
    const file = block.head.suite === null ? null : pathOf(block.head.suite);
    const loadFailure = block.head.name === "Test suite failed to run" && file !== null;
    const location = file === null ? { file: null, line: null } : locator(block.body)(file);
    return {
      name: loadFailure ? file : block.head.name,
      nameIsPath: loadFailure,
      file: location.file,
      line: location.line,
      projectPrefix: true,
      // Jest's test count leaves out a suite that did not run.
      uncounted: block.head.name === "Test suite failed to run",
      message: message(before(block.body, isStackLine).map((line) => line.replace(/^ {1,4}/, "")))
    };
  });
}

// ---- Vitest ------------------------------------------------------------------------------------------------------

function vitestCounts(lines) {
  if (!lines.some((line) => /^\s*Test Files\s+\d/.test(line))) return null;
  const totals = zero();
  let recognized = false;
  lines.forEach((line) => {
    // Every test file failed to load.
    if (/^\s*Tests\s+no tests\s*$/.test(line)) recognized = true;
    const match = /^\s*Tests\s+(\d.*)\((\d+)\)\s*$/.exec(line);
    if (!match) return;
    const found = labelled(match[1]);
    recognized = true;
    add(totals, {
      total: Number(match[2]),
      passed: toNumber(found.passed),
      failed: toNumber(found.failed),
      skipped: toNumber(found.skipped)
    });
  });
  return recognized ? totals : null;
}

// " FAIL  path > case", or " FAIL  path [ path ]" for a file that fails to load.
function vitestHeader(line) {
  // Vitest indents its own header by one space; deeper lines belong to a message.
  const match = /^ ?FAIL\s+(\S.*)$/.exec(line.trimEnd());
  if (!match) return null;
  const text = match[1].replace(/^\|[^|]*\|\s+/, "");
  const split = text.indexOf(" > ");
  // A colored project name is set off from the path with two spaces.
  const path = (value) => value.split(/ {2,}/).pop();
  if (split !== -1) return { file: path(text.slice(0, split)), name: text.slice(split + 3), nameIsPath: false };
  const bracket = text.indexOf(" [ ");
  if (bracket === -1) return null;
  const file = path(text.slice(0, bracket));
  return { file, name: file, nameIsPath: true };
}

function vitestFailures(lines) {
  const found = blocks(lines, vitestHeader, (line) => /^(?:\s*\u23af| ?Test Files )/.test(line));
  const read = (body) => ({
    locate: locator(body),
    message: message(before(body, (line) => /^\s*\u276f /.test(line) || isStackLine(line)))
  });
  const out = [];
  let shared = read([]);
  // Several headers in a row share the error that follows the last one.
  for (let i = found.length - 1; i >= 0; i--) {
    if (trimBlank(found[i].body).length > 0) shared = read(found[i].body);
    const head = found[i].head;
    const location = shared.locate(head.file);
    out.push({
      name: head.name,
      nameIsPath: head.nameIsPath,
      // Vitest's test count leaves out a file that did not load.
      uncounted: head.nameIsPath,
      file: location.file,
      line: location.line,
      message: shared.message
    });
  }
  return out.reverse();
}

// ---- pytest ------------------------------------------------------------------------------------------------------

// The counts part of a summary line: "1 failed, 2 passed in 0.50s", with or without "=" signs around it.
function pytestSummary(line) {
  let start = 0;
  let stop = line.length;
  while (start < stop && (line[start] === "=" || line[start] === " ")) start++;
  while (stop > start && (line[stop - 1] === "=" || line[stop - 1] === " ")) stop--;
  const match = /^(\d+ [a-z]+(?:, \d+ [a-z]+)*) in \d+(?:\.\d+)?s(?: \([^)]*\))?$/.exec(line.slice(start, stop));
  if (!match) return null;
  const found = labelled(match[1]);
  const known = ["passed", "failed", "error", "errors", "skipped", "xfailed", "xpassed", "deselected", "warning", "warnings"];
  return known.some((label) => found[label] !== undefined) ? found : null;
}

function pytestCounts(lines) {
  const totals = zero();
  let recognized = false;
  lines.forEach((line) => {
    const found = pytestSummary(line);
    if (found === null) return;
    recognized = true;
    const failed = toNumber(found.failed) + toNumber(found.error) + toNumber(found.errors);
    const passed = toNumber(found.passed);
    const skipped = toNumber(found.skipped);
    const total = passed + failed + skipped + toNumber(found.xfailed) + toNumber(found.xpassed);
    add(totals, { total, passed, failed, skipped });
  });
  return recognized ? totals : null;
}

// "___ title ___": pytest fills both sides alike, with one more "_" on the right for an odd width, and with only one
// per side for a long title. The "_ _ _" traceback separator is not a header.
function pytestHeader(line) {
  let lead = 0;
  while (line[lead] === "_") lead++;
  let trail = 0;
  while (line[line.length - 1 - trail] === "_") trail++;
  if (lead === 0 || (trail !== lead && trail !== lead + 1)) return null;
  if (line[lead] !== " " || line[line.length - 1 - trail] !== " ") return null;
  const title = line.slice(lead + 1, line.length - trail - 1);
  if (title === "" || /^[_ ]+$/.test(title)) return null;
  const error = /^ERROR (?:at (?:setup|teardown) of|collecting) /.exec(title);
  return error ? { kind: "ERROR", name: title.slice(error[0].length) } : { kind: "FAILED", name: title };
}

// A short summary line, as {kind, file, id, short}. A parameter in "[...]" may hold spaces and " - ".
function pytestSummaryEntry(line) {
  const match = /^(FAILED|ERROR) (\S.*)$/.exec(line.trimEnd());
  if (!match) return null;
  const rest = match[2];
  const scope = rest.indexOf("::");
  const dash = rest.indexOf(" - ");
  const open = scope === -1 ? -1 : rest.indexOf("[", scope);
  let stop = dash;
  if (open !== -1 && (dash === -1 || open < dash)) {
    const close = rest.indexOf("] - ", open);
    if (close !== -1) stop = close + 1;
    else if (rest.endsWith("]")) stop = -1;
  }
  const target = stop === -1 ? rest : rest.slice(0, stop);
  const split = target.indexOf("::");
  const file = split === -1 ? target : target.slice(0, split);
  const id = split === -1 ? "" : target.slice(split + 2);
  return { kind: match[1], file, id, short: stop === -1 ? "" : rest.slice(stop + 3) };
}

// The section title of a test id: "Class::test[a::b]" is titled "Class.test[a::b]".
function pytestTitle(entry) {
  if (entry.id === "") return entry.file;
  const open = entry.id.indexOf("[");
  const scope = open === -1 ? entry.id : entry.id.slice(0, open);
  return scope.split("::").join(".") + entry.id.slice(scope.length);
}

function cleanPath(file) {
  return file.replace(/\\/g, "/").replace(/^\.\//, "");
}

// The first unused section of a queue that `accepts`. Used sections at the front are skipped once.
function nextSection(queue, accepts) {
  if (queue === undefined) return undefined;
  while (queue.start < queue.items.length && queue.items[queue.start].used) queue.start++;
  const stop = Math.min(queue.items.length, queue.start + MAX_CANDIDATES);
  for (let i = queue.start; i < stop; i++) {
    if (!queue.items[i].used && accepts(queue.items[i])) return queue.items[i];
  }
  return undefined;
}

// Pairs each summary entry with its own section. Tests of several files can share a title, so a section is chosen by
// the file it names. Without such a name it is taken only when title and entry are both unique.
function pytestBodies(sections, entries) {
  const queues = new Map();
  const enqueue = (key, section) => {
    if (!queues.has(key)) queues.set(key, { items: [], start: 0 });
    queues.get(key).items.push(section);
  };
  sections.forEach((section) => {
    const title = section.head.kind + "|" + section.head.name;
    enqueue(title, section);
    section.files = new Set(
      locations(section.body)
        .map((entry) => cleanPath(entry.file))
        .filter((file) => /\.py$/.test(file))
    );
    const names = new Set();
    section.files.forEach((file) => {
      enqueue(title + "|" + file, section);
      names.add(baseName(file));
    });
    names.forEach((name) => enqueue(title + "|/" + name, section));
  });

  const wanted = new Map();
  const titleOf = (entry) => entry.kind + "|" + pytestTitle(entry);
  entries.forEach((entry) => wanted.set(titleOf(entry), (wanted.get(titleOf(entry)) || 0) + 1));

  return entries.map((entry) => {
    const title = titleOf(entry);
    const file = cleanPath(entry.file);
    // The paths one entry may be compared with, over all its candidate sections.
    let budget = MAX_COMPARES;
    const namesFile = (item) => {
      for (const other of item.files) {
        if (budget-- <= 0) return false;
        if (sameFile(other, file)) return true;
      }
      return false;
    };
    let section =
      nextSection(queues.get(title + "|" + file), () => true) ||
      nextSection(queues.get(title + "|/" + baseName(file)), namesFile);
    const all = queues.get(title);
    if (!section && wanted.get(title) === 1 && all && all.items.length === 1) section = nextSection(all, () => true);
    if (!section) return [];
    section.used = true;
    return section.body;
  });
}

// The file of a section when no summary line names it.
function sectionFile(body) {
  for (const line of body) {
    const match = line.length > MAX_LOCATION_LINE ? null : /^(\S.*?\.py):\d+: /.exec(line);
    if (match) return match[1];
  }
  const found = locations(body).find((entry) => /\.py$/.test(entry.file));
  return found ? found.file : null;
}

function pytestFailure(name, nameIsPath, file, body, short) {
  const errors = body.filter((line) => /^E(?: |$)/.test(line)).map((line) => line.slice(4));
  const location = file === null ? { file: null, line: null } : locator(body)(file);
  return {
    name,
    nameIsPath,
    file: location.file,
    line: location.line,
    message: errors.length > 0 ? message(errors) : short
  };
}

// The lines of each "short test summary info" section. A test can print lines that look like its entries anywhere else.
function pytestSummaryLines(lines) {
  const header = (line) => (/^=+ short test summary info =+$/.test(line) ? line : null);
  const end = (line) => /^={3,} .* ={3,}$/.test(line) || pytestSummary(line) !== null;
  const out = [];
  blocks(lines, header, end).forEach((section) => section.body.forEach((line) => out.push(line)));
  return out;
}

function pytestFailures(lines) {
  const sections = blocks(lines, pytestHeader, (line) => /^={3,}/.test(line));
  const entries = pytestSummaryLines(lines).map(pytestSummaryEntry).filter((entry) => entry !== null);
  // Without a short summary, the sections are the only list of failures.
  if (entries.length === 0) {
    return sections.map((section) =>
      pytestFailure(section.head.name, false, sectionFile(section.body), section.body, "")
    );
  }
  const bodies = pytestBodies(sections, entries);
  return entries.map((entry, i) =>
    pytestFailure(entry.id || entry.file, entry.id === "", entry.file, bodies[i], entry.short)
  );
}

// ---- go test -----------------------------------------------------------------------------------------------------

function goCounts(lines) {
  const found = { PASS: 0, FAIL: 0, SKIP: 0 };
  let recognized = false;
  lines.forEach((line) => {
    const match = /^\s*--- (PASS|FAIL|SKIP): /.exec(line);
    if (match) found[match[1]] += 1;
    if ((match && match[1] !== "SKIP") || /^ok *\t\S+\t|^FAIL\t\S/.test(line)) recognized = true;
  });
  if (!recognized) return null;
  // Without -v, go prints no line for a passed test.
  if (found.PASS === 0) return { total: "unknown", passed: "unknown", failed: found.FAIL, skipped: "unknown" };
  return { total: found.PASS + found.FAIL + found.SKIP, passed: found.PASS, failed: found.FAIL, skipped: found.SKIP };
}

// A line that ends the output of a package; other output may start with the same words.
const GO_PACKAGE_RESULT = /^(?:PASS|FAIL)$|^(?:ok|FAIL) *\t/;

// Each "--- FAIL:" line gets its own output. With -v a test's output stands before its result line, without -v after
// it. A package result line ends both.
function goResults(lines) {
  const pending = new Map();
  const failed = [];
  let current = null;
  const outputOf = (name) => {
    if (!pending.has(name)) pending.set(name, []);
    return pending.get(name);
  };
  lines.forEach((line) => {
    const run = /^\s*=== (?:RUN|CONT|NAME)\s+(\S+)/.exec(line);
    const result = /^\s*--- (PASS|FAIL|SKIP): (\S+)/.exec(line);
    if (/^\s*=== PAUSE\s/.test(line)) return;
    if (run) current = outputOf(run[1]);
    else if (result) {
      current = null;
      if (result[1] === "FAIL") {
        current = outputOf(result[2]);
        failed.push({ name: result[2], body: current });
      }
      pending.delete(result[2]);
    } else if (GO_PACKAGE_RESULT.test(line)) {
      current = null;
      pending.clear();
    } else if (current !== null) current.push(line);
  });
  return failed;
}

function goFailures(lines) {
  const failures = goResults(lines).map((result) => {
    const location = locations(result.body).find((entry) => /_test\.go$/.test(entry.file));
    const file = location ? location.file : null;
    return {
      name: result.name,
      file,
      // go prints only the base name, which may not be a file of the working directory.
      bareName: file !== null && !/[\\/]/.test(file),
      line: location ? location.line : null,
      message: message(result.body.map((line) => line.trim()))
    };
  });
  if (!lines.some((line) => /^FAIL\t.*\[(?:build|setup) failed\]/.test(line))) return failures;
  lines.forEach((line) => {
    const match = /^((?:[A-Za-z]:)?[^\s:][^:]*\.go):(\d+):\d+: (.*)$/.exec(line);
    if (!match) return;
    // A compile error is no "--- FAIL:" result, so the count leaves it out.
    const failure = { name: match[1], nameIsPath: true, file: match[1], line: Number(match[2]), message: match[3] };
    failure.uncounted = true;
    failures.push(failure);
  });
  return failures;
}

// ---- cargo test --------------------------------------------------------------------------------------------------

// Ignored tests count as skipped; measured and ignored tests are part of the total.
function cargoCounts(lines) {
  const totals = zero();
  let recognized = false;
  lines.forEach((line) => {
    if (!/^\s*test result: /.test(line)) return;
    const found = labelled(line);
    recognized = true;
    const passed = toNumber(found.passed);
    const failed = toNumber(found.failed);
    const skipped = toNumber(found.ignored);
    add(totals, { total: passed + failed + skipped + toNumber(found.measured), passed, failed, skipped });
  });
  return recognized ? totals : null;
}

function cargoFailures(lines) {
  const header = (line) => {
    const match = /^---- (.+) stdout ----$/.exec(line);
    return match ? match[1] : null;
  };
  const sections = blocks(lines, header, (line) => /^(?:failures:|test result: )/.test(line));
  return sections.map((block) => {
    const panic = block.body.find((line) => line.indexOf(" panicked at ") !== -1);
    // The path may hold spaces; older output puts a quoted message before it. Only the text after the first
    // " panicked at " is matched, from its start, so a long line is scanned once.
    const marker = " panicked at ";
    const at = panic === undefined ? null : /^(?!')(.+?):(\d+):\d+:?$/.exec(panic.slice(panic.indexOf(marker) + marker.length));
    let location;
    if (at) location = { file: at[1], line: Number(at[2]) };
    else if (panic !== undefined) location = locations([panic])[0];
    return {
      name: block.head,
      file: location ? location.file : null,
      line: location ? location.line : null,
      // Only the backtrace hint: a "should panic" failure has a "note:" line as its whole text.
      message: message(block.body.filter((line) => !/^note: [Rr]un with /.test(line)))
    };
  });
}

// ---- Runners -----------------------------------------------------------------------------------------------------

const RUNNERS = [
  { name: "node test", counts: nodeCounts, failures: nodeFailures, unnamed: nodeParents, maskedOnly: true },
  { name: "jest", counts: jestCounts, failures: jestFailures },
  { name: "vitest", counts: vitestCounts, failures: vitestFailures },
  { name: "pytest", counts: pytestCounts, failures: pytestFailures },
  { name: "go test", counts: goCounts, failures: goFailures },
  { name: "cargo test", counts: cargoCounts, failures: cargoFailures }
];

// No counted failure drops out of the list (node: only in masked output, the one way it loses a name): when the names do not reach the count, as when a mask takes a line that
// named one, each of the rest is listed with an unknown name and place.
function complete(failures, failed, parents) {
  const missing = failed - parents - failures.filter((failure) => !failure.uncounted).length;
  for (let i = 0; i < Math.min(missing, MAX_UNNAMED); i++) {
    failures.push({ name: "unknown", file: null, line: null, message: "" });
  }
  if (missing > MAX_UNNAMED) failures[failures.length - 1].message = missing - MAX_UNNAMED + " more are not listed";
  return failures;
}

// [{name, counts, failures}] for each recognized runner. A failure is {name, nameIsPath?, file, bareName?,
// projectPrefix?, uncounted?, line, message}; projectPrefix says the file or the name may start with a project name.
function parseRunners(clean, masked) {
  return RUNNERS.reduce((found, runner) => {
    const counts = runner.counts(clean);
    if (counts === null) return found;
    const failures = runner.failures(masked);
    if (!runner.maskedOnly || masked.some((line) => MASK_MARKER.test(line))) {
      complete(failures, counts.failed, runner.unnamed ? runner.unnamed(masked) : 0);
    }
    found.push({ name: runner.name, counts, failures });
    return found;
  }, []);
}

module.exports = { parseRunners };
