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

// [FR-396] Ids and JSON-only facts of a requirements JSON projection. Throws when the text is not such a projection.
function factsFromJson(text, closedWords) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.requirements)) throw new SyntaxError("no requirements array");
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
    const markers = fenced ? [] : markersOf(line, namespace);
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

// A limit statement in the form both sides of the comparison use.
function plain(text) {
  return md.normalize(text).toLowerCase();
}

// True when the value stands in the text as a whole token: "5" is not found in "15", "5.5", or "FR-005".
function statesValue(text, value) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const before = /^\w/.test(value) ? "(?:^|[^\\w.,-])" : "";
  const after = /\w$/.test(value) ? "(?![\\w]|[.,]\\d)" : "";
  return new RegExp(before + escaped + after).test(text);
}

function memberSet(list) {
  // A Set keeps a long hostile list linear.
  return Array.from(new Set(list.map(function (member) { return member.replace(/`/g, "").trim(); })
    .filter(function (member) { return member !== ""; }))).sort();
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
      } else if (String(declared.get(name)) !== String(value)) {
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
    line.markers.forEach(function (marker) {
      if (marker.kind !== kind || visited.has(marker.body)) return;
      visited.add(marker.body);
      if (!NAME.test(marker.body)) report(null, check, line.number, "malformed-marker");
      else if (!declared.has(marker.body)) report(null, check, line.number, marker.body + " undeclared");
      else visit(line, index, marker.body, line.text.trim() === "");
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

// [FR-396] A Decided mark against the status the requirements JSON records for each id on the line.
function checkStatusMarks(lines, known, config, report) {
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
      const word = /^[A-Za-z]{0,20}/.exec(status)[0].toLowerCase();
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
  const declared = declarations(lines, config.markers.limit, plain, "numeric-limit", report);
  if (declared.size === 0) return false;
  eachUse(lines, config.markers.usesLimit, declared, "numeric-limit", report, function (line, index, name, alone) {
    const target = alone ? nextBlock(lines, index)[0] : line;
    // A requirement id holds digits that are not a limit.
    const text = target ? plain(target.text).replace(/\b(?:br|ur|fr|nfr|kl)-\d+\b/g, " ") : "";
    if (!statesValue(text, declared.get(name))) report(null, "numeric-limit", (target || line).number, name);
  });
  return true;
}

function checkEnumerations(lines, config, report) {
  const members = function (value) { return memberSet(value.split(",")); };
  const declared = declarations(lines, config.markers.enumeration, members, "enumeration", report);
  if (declared.size === 0) return false;
  eachUse(lines, config.markers.usesEnumeration, declared, "enumeration", report, function (line, index, name, alone) {
    const listed = memberSet(alone
      ? nextBlock(lines, index).map(function (each) { return codeSpans(each.text)[0] || ""; })
      : codeSpans(line.text));
    const expected = declared.get(name);
    const listedSet = new Set(listed);
    const expectedSet = new Set(expected);
    const missing = expected.filter(function (member) { return !listedSet.has(member); }).length;
    const extra = listed.filter(function (member) { return !expectedSet.has(member); }).length;
    if (missing + extra > 0) report(null, "enumeration", line.number, name + " missing=" + missing + " extra=" + extra);
  });
  return true;
}

// [FR-396|KL-23] Runs the five checks. `known` is { ids, statuses, questions, jsonSets, skippedSets }. A marker-gated
// check with no marker, or with no requirements JSON to compare against, is listed as skipped and never as passed.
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
  gated("status-mark", checkStatusMarks(lines, known, config, report), true);
  gated("closed-question", checkOpenQuestions(lines, known, config, report), true);
  gated("numeric-limit", checkLimits(lines, config, report), false);
  gated("enumeration", checkEnumerations(lines, config, report), false);
  mismatches.sort(function (a, b) { return a.line - b.line; });
  return { mismatches: mismatches, skipped: skipped, uncertain: Array.from(uncertain) };
}

module.exports = { factsFromJson: factsFromJson, idsFromMarkdown: idsFromMarkdown, checkDocument: checkDocument };
