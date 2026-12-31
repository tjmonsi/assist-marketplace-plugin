// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-396] Parser and checks for check-spec-consistency.js: cited requirement ids, and the four marker-gated checks
// (Decided mark, open question, numeric limit, enumeration). The marker syntax is described in
// ../spec-consistency.config.json under "markerSyntax".
// Pure functions over text: no file, process, or network access. The text is data and nothing in it is run [NFR-053].
// No dependencies; ES2015 syntax only.
"use strict";

const md = require("./requirements-markdown.js");

const NAME = /^[A-Za-z0-9_.-]{1,40}$/;
const QUESTION = /^[A-Za-z]{1,5}-\d{1,6}[a-z]?$/;
const CODE_SPAN = /`([^`]*)`/g;
const FENCE = /^\s*(`{3,}|~{3,})/;
// Caps on a declaration, which bound the work each of its use markers can ask for on a hostile document [NFR-053].
const MAX_VALUE_LENGTH = 100;
const MAX_MEMBERS = 500;

// [FR-396] Ids and JSON-only facts of a requirements JSON projection. Throws when the text is not such a projection;
// the error carries notProjection when the text parses but lacks the shape (a "requirements" array with a string id).
function factsFromJson(text, closedWords) {
  const data = JSON.parse(text);
  const shaped = data && Array.isArray(data.requirements) &&
    data.requirements.some(function (entry) { return entry && typeof entry.id === "string"; });
  if (!shaped) throw Object.assign(new SyntaxError("not a requirements projection"), { notProjection: true });
  const facts = { ids: [], statuses: new Map(), questions: new Map() };
  data.requirements.forEach(function (entry) {
    if (!entry || typeof entry.id !== "string") return;
    facts.ids.push(entry.id);
    if (typeof entry.status === "string") facts.statuses.set(entry.id, md.normalize(entry.status));
  });
  const closed = closedWords.map(function (word) { return word.toLowerCase(); });
  (Array.isArray(data.open_questions) ? data.open_questions : []).forEach(function (entry) {
    const found = /^\s*([A-Za-z]{1,5}-\d+[a-z]?)\s*:\s*([A-Za-z]+)/.exec(typeof entry === "string" ? entry : "");
    if (found) facts.questions.set(found[1], closed.indexOf(found[2].toLowerCase()) !== -1);
  });
  return facts;
}

// The first word of a status, lower case: the part two records of one id are compared by.
function statusWord(status) {
  return /^[A-Za-z]{0,20}/.exec(status)[0].toLowerCase();
}

// The ids a Markdown-only requirements document defines by heading or table row.
function idsFromMarkdown(text) {
  return md.parseDocument(text, false).items.map(function (item) { return item.id; });
}

// The line with each code span blanked, same length, so a quoted marker is not read as a marker.
function maskSpans(line) {
  return line.replace(CODE_SPAN, function (span) { return " ".repeat(span.length); });
}

// The markers of one line. Positions come from the masked line, bodies from the original.
function markersOf(line, namespace) {
  // The body excludes "<" and ">", which keeps the scan linear on hostile input.
  const pattern = new RegExp("<!--\\s{0,8}" + namespace + ":([a-z-]{1,40})([^<>]*)>", "g");
  const masked = maskSpans(line);
  const found = [];
  let match;
  while ((match = pattern.exec(masked)) !== null) {
    if (match[2].slice(-2) !== "--") continue;
    const end = match.index + match[0].length;
    const bodyStart = end - 1 - match[2].length;
    found.push({ kind: match[1], body: line.slice(bodyStart, end - 3).trim(), start: match.index, end: end });
  }
  return found;
}

function withoutMarkers(line, markers) {
  let out = "";
  let from = 0;
  markers.forEach(function (marker) {
    out += line.slice(from, marker.start) + " ";
    from = marker.end;
  });
  return out + line.slice(from);
}

function codeSpans(text) {
  const spans = [];
  let match;
  CODE_SPAN.lastIndex = 0;
  while ((match = CODE_SPAN.exec(text)) !== null) spans.push(match[1].trim());
  return spans.filter(function (span) { return span !== ""; });
}

// Splits a document into lines, each with its markers and its text without them. Fenced lines keep no markers.
function readLines(text, namespace) {
  let fence = null;
  return String(text).split("\n").map(function (raw, index) {
    const line = raw.replace(/\r$/, "");
    const mark = FENCE.exec(line);
    let fenced = fence !== null;
    if (fence !== null) {
      if (mark && mark[1].charAt(0) === fence.charAt(0) && mark[1].length >= fence.length && line.trim() === mark[1]) fence = null;
    } else if (mark) {
      fence = mark[1];
      fenced = true;
    }
    // Most lines hold no comment opener, so they skip the marker scan.
    const markers = fenced || line.indexOf("<!--") === -1 ? [] : markersOf(line, namespace);
    return { number: index + 1, raw: line, fenced: fenced, markers: markers, text: withoutMarkers(line, markers) };
  });
}

// The non-blank, unfenced lines of the block that follows a marker standing alone on its line.
function nextBlock(lines, index) {
  const block = [];
  for (let i = index + 1; i < lines.length; i++) {
    const line = lines[i];
    const blank = line.raw.trim() === "";
    if (blank && block.length === 0) continue;
    const markerOnly = line.markers.length > 0 && line.text.trim() === "";
    if (blank || markerOnly || line.fenced || /^#{1,6}\s/.test(line.raw)) break;
    block.push(line);
  }
  return block;
}

// Computes a value once per line index: many markers on one line share it.
function perIndex(compute) {
  const cache = new Map();
  return function (index) {
    if (!cache.has(index)) cache.set(index, compute(index));
    return cache.get(index);
  };
}

// A limit statement in the form both sides of the comparison use.
function plain(text) {
  return md.normalize(text).toLowerCase();
}

// The values that stand in the text as a whole token: "5" is not found in "15", "5.5", or "FR-005". One pass over the
// text for all values together, through a character tree no deeper than MAX_VALUE_LENGTH.
function statedValues(text, values) {
  const root = new Map();
  let wanted = 0;
  values.forEach(function (value) {
    if (value.length > text.length) return;
    let node = root;
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i);
      if (!node.has(c)) node.set(c, new Map());
      node = node.get(c);
    }
    // No character code is negative, so this key marks the end of a value.
    node.set(-1, value);
    wanted++;
  });
  const found = new Set();
  for (let start = 0; start < text.length && found.size < wanted; start++) {
    // A value that begins with a word character starts only where no word or number runs into it.
    if (/\w/.test(text.charAt(start)) && start > 0 && /[\w.,-]/.test(text.charAt(start - 1))) continue;
    let node = root.get(text.charCodeAt(start));
    for (let end = start + 1; node !== undefined; end++) {
      const value = node.get(-1);
      if (value !== undefined && !found.has(value) && endsToken(text, end)) found.add(value);
      node = end < text.length ? node.get(text.charCodeAt(end)) : undefined;
    }
  }
  return found;
}

// False when a value ending before `end` with a word character runs on into a word or a decimal or grouped number.
function endsToken(text, end) {
  if (!/\w/.test(text.charAt(end - 1))) return true;
  return !/^(?:\w|[.,]\d)/.test(text.slice(end, end + 2));
}

function memberSet(list) {
  // A Set keeps a long hostile list linear.
  return Array.from(new Set(list.map(function (member) { return member.replace(/`/g, "").trim(); })
    .filter(function (member) { return member !== ""; }))).sort();
}

// Two declared values: strings, or sorted member lists. Lengths come first, so a long first declaration is not read
// again for every later one.
function sameValue(a, b) {
  if (a.length !== b.length) return false;
  if (typeof a === "string") return a === b;
  return a.every(function (member, i) { return member === b[i]; });
}

// The "NAME = value" declarations of one kind. A second, different declaration of a name is a mismatch.
function declarations(lines, kind, parse, check, report) {
  const declared = new Map();
  lines.forEach(function (line) {
    line.markers.forEach(function (marker) {
      if (marker.kind !== kind) return;
      const at = marker.body.indexOf("=");
      const name = at === -1 ? "" : marker.body.slice(0, at).trim();
      const value = at === -1 ? "" : parse(marker.body.slice(at + 1));
      if (!NAME.test(name) || value.length === 0) {
        report(null, check, line.number, "malformed-marker");
      } else if (!declared.has(name)) {
        declared.set(name, value);
      } else if (!sameValue(declared.get(name), value)) {
        report(null, check, line.number, name + " declared-twice");
      }
    });
  });
  return declared;
}

// Calls visit(line, index, name, alone) for each use marker of a declared name; reports the others.
function eachUse(lines, kind, declared, check, report, visit) {
  lines.forEach(function (line, index) {
    const visited = new Set();
    // Read once per line: trim() rescans a blank line's whole width, and one line can hold very many markers.
    const alone = line.markers.length > 0 && line.text.trim() === "";
    line.markers.forEach(function (marker) {
      if (marker.kind !== kind || visited.has(marker.body)) return;
      visited.add(marker.body);
      if (!NAME.test(marker.body)) report(null, check, line.number, "malformed-marker");
      else if (!declared.has(marker.body)) report(null, check, line.number, marker.body + " undeclared");
      else visit(line, index, marker.body, alone);
    });
  });
}

function checkIds(lines, known, config, report, uncertain) {
  const cited = new RegExp("\\b(?:" + config.idPrefixes.join("|") + ")-\\d{3,}\\b", "g");
  lines.forEach(function (line) {
    (line.raw.match(cited) || []).forEach(function (id) {
      if (known.ids.has(id)) return;
      if (known.skippedSets > 0) uncertain.add(id);
      else report(id, "unknown-id", line.number);
    });
  });
}

// [FR-396] A Decided mark against the status the requirements JSON records for each id on the line. An id whose status
// the sets disagree on is not compared; it is added to `conflicting`.
function checkStatusMarks(lines, known, config, report, conflicting) {
  const cited = new RegExp("\\b(?:" + config.idPrefixes.join("|") + ")-\\d{3,}\\b", "g");
  let present = false;
  lines.forEach(function (line) {
    if (line.fenced) return;
    const masked = maskSpans(line.text);
    if (!config.decidedMarks.some(function (mark) { return masked.indexOf(mark) !== -1; })) return;
    present = true;
    (line.text.match(cited) || []).forEach(function (id) {
      const status = known.statuses.get(id);
      if (status === undefined) return;
      if (known.conflicting && known.conflicting.has(id)) {
        conflicting.add(id);
        return;
      }
      const word = statusWord(status);
      if (word !== "decided") report(id, "status-mark", line.number, "json=" + (word || "other"));
    });
  });
  return present;
}

function checkOpenQuestions(lines, known, config, report) {
  let present = false;
  lines.forEach(function (line) {
    line.markers.forEach(function (marker) {
      if (marker.kind !== config.markers.openQuestion) return;
      present = true;
      if (!QUESTION.test(marker.body)) report(null, "closed-question", line.number, "malformed-marker");
      else if (known.questions.get(marker.body) === true) report(null, "closed-question", line.number, marker.body);
    });
  });
  return present;
}

function checkLimits(lines, config, report) {
  const parse = function (value) {
    const text = plain(value);
    return text.length > MAX_VALUE_LENGTH ? "" : text;
  };
  const declared = declarations(lines, config.markers.limit, parse, "numeric-limit", report);
  if (declared.size === 0) return false;
  const blockAfter = perIndex(function (index) { return nextBlock(lines, index); });
  function targetOf(line, index, alone) {
    return alone ? blockAfter(index)[0] : line;
  }
  function uses(onReport, visit) {
    eachUse(lines, config.markers.usesLimit, declared, "numeric-limit", onReport, visit);
  }
  // One line can carry many use markers, so every value wanted of a target line is gathered first and the line is
  // then read once for all of them.
  const wanted = new Map();
  uses(function () {}, function (line, index, name, alone) {
    const target = targetOf(line, index, alone);
    if (!target) return;
    if (!wanted.has(target)) wanted.set(target, new Set());
    wanted.get(target).add(declared.get(name));
  });
  const stated = new Map();
  function valuesStated(target) {
    // A requirement id holds digits that are not a limit.
    if (!stated.has(target)) {
      const text = plain(target.text).replace(/\b(?:br|ur|fr|nfr|kl)-\d+\b/g, " ");
      stated.set(target, statedValues(text, wanted.get(target)));
    }
    return stated.get(target);
  }
  uses(report, function (line, index, name, alone) {
    const target = targetOf(line, index, alone);
    if (!target || !valuesStated(target).has(declared.get(name))) {
      report(null, "numeric-limit", (target || line).number, name);
    }
  });
  return true;
}

function checkEnumerations(lines, config, report) {
  const members = function (value) {
    const set = memberSet(value.split(","));
    return set.length > MAX_MEMBERS ? [] : set;
  };
  const declared = declarations(lines, config.markers.enumeration, members, "enumeration", report);
  if (declared.size === 0) return false;
  // A line is either alone or not, so its index is enough to key what it lists.
  const listedAt = perIndex(function (index) {
    return new Set(memberSet(lines[index].text.trim() === ""
      ? nextBlock(lines, index).map(function (each) { return codeSpans(each.text)[0] || ""; })
      : codeSpans(lines[index].text)));
  });
  eachUse(lines, config.markers.usesEnumeration, declared, "enumeration", report, function (line, index, name) {
    const listed = listedAt(index);
    const expected = declared.get(name);
    // Only the declared members, at most MAX_MEMBERS, are walked: the listed set can be far larger.
    const shared = expected.filter(function (member) { return listed.has(member); }).length;
    const missing = expected.length - shared;
    const extra = listed.size - shared;
    if (missing + extra > 0) report(null, "enumeration", line.number, name + " missing=" + missing + " extra=" + extra);
  });
  return true;
}

// [FR-396|KL-23] Runs the five checks. `known` is { ids, statuses, conflicting, questions, jsonSets, skippedSets }. A
// marker-gated check with no marker, or with no requirements JSON to compare against, is listed as skipped and never as
// passed; so are the marked ids whose status the sets disagree on.
function checkDocument(text, known, config) {
  const lines = readLines(text, config.markers.namespace);
  const mismatches = [];
  const skipped = [];
  const uncertain = new Set();
  function report(id, check, line, token) {
    mismatches.push({ id: id, check: check, line: line, token: token });
  }
  function gated(check, present, needsJson) {
    if (!present) skipped.push({ check: check, reason: "no-marker" });
    else if (needsJson && known.jsonSets === 0) skipped.push({ check: check, reason: "no-requirements-json" });
  }
  checkIds(lines, known, config, report, uncertain);
  const conflicting = new Set();
  gated("status-mark", checkStatusMarks(lines, known, config, report, conflicting), true);
  if (conflicting.size > 0) {
    const ids = Array.from(conflicting, function (id) { return id.slice(0, 60); }).join(",");
    skipped.push({ check: "status-mark", reason: "conflicting-status ids=" + ids });
  }
  gated("closed-question", checkOpenQuestions(lines, known, config, report), true);
  gated("numeric-limit", checkLimits(lines, config, report), false);
  gated("enumeration", checkEnumerations(lines, config, report), false);
  mismatches.sort(function (a, b) { return a.line - b.line; });
  return { mismatches: mismatches, skipped: skipped, uncertain: Array.from(uncertain) };
}

module.exports = { statusWord: statusWord, factsFromJson: factsFromJson, idsFromMarkdown: idsFromMarkdown, checkDocument: checkDocument };
