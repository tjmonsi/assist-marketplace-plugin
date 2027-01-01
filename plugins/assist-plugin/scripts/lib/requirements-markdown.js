// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-375|FR-382] Parser for requirements Markdown (BRD, URD, FR-NFR), shared by check-requirements-consistency.js and
// render-requirements.js, so a fresh render and the check read the same facts. check-merge-loss.js and
// check-change-markers.js share its fence, table, heading, and printing helpers. The input is data: nothing in it is run
// [NFR-053]. The only I/O is the read of a requirements set; nothing is written.
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");

const SET_FILE = /^(BRD|URD|FR-NFR)-([\s\S]+)\.md$/;
const SET_ORDER = ["BRD", "URD", "FR-NFR"];
const ID_SOURCE = "(?:BR|UR|FR|NFR)-\\d{3,}";
const ID_ONLY = new RegExp("^" + ID_SOURCE + "$");
const ITEM_HEADING = /^#{2,4}\s+(?:\d+(?:\.\d+)*\s+)?((?:BR|UR|FR|NFR)-\d{3,}):/;
// Lines are hostile input [NFR-053]: (?!\s) keeps a long space run from being retried at every shorter length.
const SCENARIO_HEADING = /^#{3,6}\s+Scenario:\s*(?!\s)(.*)$/;
// No leading \s*, which would rescan a space run from each of its positions; normalize() trims what is left.
const SCENARIO_OWNER = new RegExp("\\((" + ID_SOURCE + ")\\)\\s*$");
const HEADING = /^(#{1,6})\s+(?!\s)(.*)$/;
// The start of a field line: "**" and the label with any space before a qualifier. fieldOf reads the rest.
const FIELD_LABEL = /^\*\*([A-Z][A-Za-z ]*)/;
const LINE_TERMINATOR = /[\r\n\u2028\u2029]/;
const CLAUSE = /^\s*-\s+\*\*(GIVEN|WHEN|THEN|AND|BUT)\*\*\s*(?!\s)(.*)$/;
const SEPARATOR_CHARS = /^[\s:|-]*$/;
const TYPES = { BR: "business", UR: "user", FR: "functional", NFR: "nonfunctional" };
const MAX_RANGE = 1000;
const MAX_IDS = 10000;
const MAX_RANGE_DIGITS = 9;
// An opening fence may follow a list marker; a closing one stands alone on its line.
const FENCE_OPEN = /^\s*(?:(?:[-*+]|\d{1,9}[.)])\s+)?(`{3,}|~{3,})/;
const FENCE_CLOSE = /^\s*(`{3,}|~{3,})/;
const REMOVED_HEADING = /\(removed \d{4}-\d{2}-\d{2}\)$/;
// A spec file name starts at a boundary and its stem holds no ".", so a long hostile title is scanned once [NFR-056].
const SPEC_FILE_NAME = /(?:^|[^\w-])spec-[\w-]+\.md\b/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;

// [FR-408] A stateful test of one document's lines: true for a fence line and for every line inside the block. A block
// ends only at a fence of the same character at least as long as the one that opened it, with only space after it and
// indented at most 3 deeper than the opening one (list marker included). A backtick run with another backtick later on its line is inline code, not a fence.
function fenceSkipper() {
  let fence = null;
  let indent = 0;
  return function (line) {
    const mark = (fence === null ? FENCE_OPEN : FENCE_CLOSE).exec(line);
    const rest = mark ? line.slice(mark[0].length) : "";
    const column = mark ? mark[0].length - mark[1].length : 0;
    if (fence !== null) {
      const closes = mark && mark[1].charAt(0) === fence.charAt(0) && mark[1].length >= fence.length;
      if (closes && column <= indent + 3 && rest.trim() === "") fence = null;
      return true;
    }
    if (!mark || (mark[1].charAt(0) === "`" && rest.indexOf("`") !== -1)) return false;
    fence = mark[1];
    indent = column;
    return true;
  };
}

// [FR-411] True for the title of a heading that opens a Change Log.
function isChangeLogTitle(title) {
  return title.startsWith("Change Log") || (title.indexOf("Change Log") !== -1 && SPEC_FILE_NAME.test(title));
}

// [FR-408] The identifiers named by the "### <identifier> (removed YYYY-MM-DD)" headings under "## Removed text" of a
// history file, as written.
function removedHeadings(text) {
  const fenced = fenceSkipper();
  const identifiers = [];
  let removed = false;
  String(text).split("\n").forEach(function (line) {
    if (fenced(line)) return;
    const heading = HEADING.exec(line.replace(/\r$/, "").replace(/^ {1,3}/, ""));
    if (!heading) return;
    const level = heading[1].length;
    const title = heading[2].trim();
    if (level <= 2) removed = level === 2 && normalize(title) === "Removed text";
    else if (removed && level === 3 && REMOVED_HEADING.test(title)) {
      identifiers.push(title.replace(REMOVED_HEADING, "").trim());
    }
  });
  return identifiers;
}

// [NFR-056] A path or identifier as a script prints it: control characters become "?".
function printable(text) {
  return String(text).replace(CONTROL_CHARS, "?");
}

// A table delimiter row: separator characters only, with at least one "-". Two passes, so linear.
function isTableSeparator(line) {
  return line.indexOf("-") !== -1 && SEPARATOR_CHARS.test(line);
}

// The [line, label, value] of a "**Label:** value" line, else null. A label may carry a qualifier:
// "**Statement (wiring):**"; the last "):**" closes it. String searches, not one pattern, keep this linear on a hostile
// line [NFR-053].
function fieldOf(line) {
  const start = FIELD_LABEL.exec(line);
  if (!start) return null;
  let label = start[1];
  let end = start[0].length;
  if (line.startsWith(":**", end)) {
    end += 3;
  } else {
    if (label.length < 2 || label.charAt(label.length - 1) !== " " || line.charAt(end) !== "(") return null;
    label = label.slice(0, -1);
    // The qualifier stays on one line, so its ")" comes before the first terminator.
    const stop = line.slice(end).search(LINE_TERMINATOR);
    const close = line.lastIndexOf("):**", stop === -1 ? line.length : end + stop - 1);
    if (close <= end) return null;
    end = close + 4;
  }
  const value = line.slice(end).replace(/^\s+/, "");
  return LINE_TERMINATOR.test(value) ? null : [line, label, value];
}

// Markdown inline markup removed and whitespace collapsed: the form that both sides of a comparison use.
function normalize(text) {
  return String(text)
    .replace(/\[([^\[\]]*)\]\([^()\s]*\)/g, "$1")
    .replace(/`|\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function typeOf(id) {
  return TYPES[id.slice(0, id.indexOf("-"))];
}

function padNumber(number, width) {
  let digits = String(number);
  while (digits.length < width) digits = "0" + digits;
  return digits;
}

// Every ID a text cites, in order, with "X-001 to X-005" expanded (ranges over MAX_RANGE, or with a number over
// MAX_RANGE_DIGITS digits, keep their two ends).
// At most `limit` IDs (MAX_IDS unless a smaller budget is given), so repeated ranges cannot grow without bound.
function expandIds(text, limit) {
  const max = limit === undefined ? MAX_IDS : limit;
  const pattern = /\b(BR|UR|FR|NFR)-(\d{3,})(?:\s+(?:to|through)\s+(?:\1-)?(\d{3,})\b)?/g;
  const ids = [];
  let match;
  while (ids.length < max && (match = pattern.exec(text)) !== null) {
    const first = Number(match[2]);
    const last = match[3] === undefined ? first : Number(match[3]);
    // MAX_RANGE bounds the count of IDs, not their width: padding very long numbers is costly.
    const narrow = match[2].length <= MAX_RANGE_DIGITS && (match[3] === undefined || match[3].length <= MAX_RANGE_DIGITS);
    if (narrow && last > first && last - first < MAX_RANGE) {
      for (let n = first; n <= last; n++) ids.push(match[1] + "-" + padNumber(n, match[2].length));
    } else {
      ids.push(match[1] + "-" + match[2]);
      if (match[3] !== undefined) ids.push(match[1] + "-" + match[3]);
    }
  }
  if (ids.length > max) ids.length = max;
  return ids;
}

function unique(list) {
  return Array.from(new Set(list));
}

// Cells of one table row. A "|" that is escaped or inside a code span does not split.
function splitCells(line) {
  const cells = [];
  let cell = "";
  let inCode = false;
  const text = line.trim();
  for (let i = text.charAt(0) === "|" ? 1 : 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === "\\" && text.charAt(i + 1) === "|") {
      cell += "|";
      i++;
    } else if (c === "`") {
      inCode = !inCode;
      cell += c;
    } else if (c === "|" && !inCode) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell.trim() !== "") cells.push(cell.trim());
  return cells;
}

function priorityOf(field, text) {
  const word = String(field).trim().split(/[\s,.(]/)[0].toLowerCase();
  if (word === "must" || word === "should" || word === "may") return word;
  if (/\b(SHALL|MUST)\b/.test(text)) return "must";
  if (/\bSHOULD\b/.test(text)) return "should";
  if (/\bMAY\b/.test(text)) return "may";
  return "must";
}

// What a section title says. Read once per heading: a long title must not be scanned again for every row under it.
function sectionFacts(name) {
  const title = /(performance|security|reliability|usability|scalability|compliance|retention)/i.exec(name);
  const category = title ? title[1].toLowerCase() : null;
  return {
    name: name,
    draft: /\bDraft\b/.test(name),
    history: /revision history/i.test(name),
    outOfScope: /out of scope/i.test(name),
    openQuestions: /open questions/i.test(name),
    category: category === "retention" ? "compliance" : category,
  };
}

// The category of a non-functional requirement: its section title first, else words of the row itself.
function categoryOf(titled, text) {
  if (titled !== null) return titled;
  if (/OWASP|secret|untrusted|hostile|deny|write or shell|tools?\b/i.test(text)) return "security";
  if (/identical|repeat|self-test|verif/i.test(text)) return "reliability";
  if (/\bms\b|median|seconds?\b|\bcost\b|elapsed|dispatch|rounds?\b/i.test(text)) return "performance";
  if (/HIPAA|FERPA|SOC 2|regulation/i.test(text)) return "compliance";
  return "security";
}

// The document header facts: title, version, date, status line, and the IDs the status line calls Draft or Deferred.
function parseHeader(lines) {
  const header = { title: "", version: "", date: "", status: "", draft: new Set(), deferred: new Set() };
  for (let i = 0; i < lines.length && i < 40; i++) {
    const heading = HEADING.exec(lines[i]);
    if (heading && !header.title) header.title = normalize(heading[2].split(":")[0]);
    const field = fieldOf(lines[i]);
    if (!field) continue;
    if (field[1] === "Version" && !header.version) header.version = normalize(field[2]);
    if (field[1] === "Date" && !header.date) header.date = normalize(field[2]);
    if (field[1] === "Status" && !header.status) header.status = field[2];
  }
  let budget = MAX_IDS;
  header.status.split(/;|\.\s+/).forEach(function (clause) {
    const target = /\bDraft\b/i.test(clause) ? header.draft : /\bare Deferred\b/i.test(clause) ? header.deferred : null;
    if (!target || budget <= 0) return;
    const ids = expandIds(clause, budget);
    budget -= ids.length;
    ids.forEach(function (id) { target.add(id); });
  });
  return header;
}

function newItem(id, line, section) {
  return {
    id: id,
    line: line,
    section: section.name,
    category: section.category,
    groupDraft: section.draft,
    statement: [],
    traces: "",
    priority: "",
    source: "",
    stakeholder: null,
    metric: "",
    statusCell: null,
    scenarios: [],
  };
}

// Parses one requirements document. Returns { header, items, statusCells, outOfScope, openQuestions, revisionRows, lines }.
// `historyFile` marks a revision-history file, whose every table row is a revision row.
function parseDocument(text, historyFile) {
  const lines = String(text).split("\n").map(function (line) { return line.replace(/\r$/, ""); });
  const doc = { header: parseHeader(lines), items: [], outOfScope: [], openQuestions: [], revisionRows: [], statusCells: [], lines: [] };
  const byId = new Map();
  let section = sectionFacts("");
  let item = null;
  let scenario = null;
  let clause = null;
  let inStatement = false;
  let table = null;
  let lastRow = null;
  const fenced = fenceSkipper();

  function add(entry) {
    doc.items.push(entry);
    byId.set(entry.id, entry);
  }

  function tableRow(cells, number) {
    if (historyFile || section.history) {
      doc.revisionRows.push({ line: number, text: cells.join(" | ") });
      return;
    }
    const columns = table.columns;
    function column(name) {
      const at = table.positions.get(name);
      return at === undefined || cells[at] === undefined ? "" : cells[at];
    }
    if (columns[0] === "excluded item" && section.outOfScope) {
      doc.outOfScope.push({ item: normalize(cells[0]), reason: normalize(column("reason")), deferred_to: normalize(column("deferred to")).toLowerCase() });
      return;
    }
    const id = normalize(cells[0] || "");
    if (columns[0] !== "id" || columns[1] !== "requirement" || !ID_ONLY.test(id)) return;
    const entry = newItem(id, number, section);
    entry.statement = [column("requirement")];
    entry.traces = column("traces to");
    entry.priority = column("priority");
    entry.source = column("source");
    entry.stakeholder = column("stakeholder") || null;
    entry.metric = column("metric") || column("metric or standard") || column("standard/compliance") || column("regulation/standard");
    if (table.positions.has("status")) entry.statusCell = { text: column("status"), line: number };
    entry.fromTable = true;
    lastRow = entry;
    add(entry);
  }

  // A header can hold very many columns, so each name's first position is read once, not searched for every row.
  function tableOf(columns) {
    const positions = new Map();
    columns.forEach(function (name, at) {
      if (!positions.has(name)) positions.set(name, at);
    });
    return { columns: columns, positions: positions };
  }

  lines.forEach(function (line, index) {
    const number = index + 1;
    if (fenced(line)) return;
    const heading = HEADING.exec(line);
    if (heading) {
      table = null;
      inStatement = false;
      clause = null;
      scenario = null;
      const itemHeading = ITEM_HEADING.exec(line);
      const scenarioHeading = SCENARIO_HEADING.exec(line);
      if (itemHeading) {
        item = newItem(itemHeading[1], number, section);
        add(item);
      } else if (scenarioHeading) {
        const owner = SCENARIO_OWNER.exec(scenarioHeading[1]);
        // With no "(NFR-001)" suffix and no requirement heading above, a scenario belongs to the section's last table row.
        const target = owner ? byId.get(owner[1]) : item || lastRow;
        if (target) {
          scenario = { name: normalize(scenarioHeading[1].replace(SCENARIO_OWNER, "")), line: number, given: "", when: "", then: "" };
          target.scenarios.push(scenario);
        }
      } else {
        item = null;
        lastRow = null;
        section = sectionFacts(normalize(heading[2]));
      }
    }
    doc.lines.push({ line: number, text: line, id: item ? item.id : null, section: section.name });
    if (heading) return;

    if (line.trim().charAt(0) === "|") {
      inStatement = false;
      clause = null;
      if (table === null) {
        const next = lines[index + 1] || "";
        if (isTableSeparator(next)) {
          table = tableOf(splitCells(line).map(function (cell) { return normalize(cell).toLowerCase(); }));
        } else if (historyFile) {
          table = tableOf([]);
          tableRow(splitCells(line), number);
        }
      } else if (!isTableSeparator(line)) {
        const cells = splitCells(line);
        const rowId = normalize(cells[0] || "");
        doc.lines[doc.lines.length - 1].id = ID_ONLY.test(rowId) ? rowId : null;
        tableRow(cells, number);
      }
      return;
    }
    table = null;

    if (section.openQuestions && /^- /.test(line)) doc.openQuestions.push(normalize(line.slice(2)));

    const clauseMatch = scenario ? CLAUSE.exec(line) : null;
    if (clauseMatch) {
      const word = clauseMatch[1];
      if (word === "AND" || word === "BUT") {
        if (clause) scenario[clause] += " " + word + " " + normalize(clauseMatch[2]);
      } else {
        clause = word.toLowerCase();
        scenario[clause] = normalize(clauseMatch[2]);
      }
      return;
    }
    if (clause && scenario && /^\s+\S/.test(line)) {
      scenario[clause] += " " + normalize(line.replace(/^\s*-\s+/, ""));
      return;
    }
    if (!item) return;
    const field = fieldOf(line);
    if (field) {
      inStatement = field[1] === "Statement";
      if (inStatement) item.statement.push(field[2]);
      else if (field[1] === "Traces to") item.traces = field[2];
      else if (field[1] === "Priority") item.priority = field[2];
      else if (field[1] === "Origin" || field[1] === "Source") item.source = field[2];
      else if (field[1] === "Status") item.statusCell = { text: field[2], line: number };
    } else if (inStatement) {
      item.statement.push(line.replace(/^\s*-\s+/, ""));
    }
  });
  // A table that summarizes requirements also defined by their own heading is not a second definition.
  // Every status cell is kept for the grammar check, and a summary row's status carries over to the headed item.
  doc.statusCells = doc.items
    .filter(function (each) { return each.statusCell; })
    .map(function (each) { return { id: each.id, text: each.statusCell.text, line: each.statusCell.line }; });
  const headed = new Map(doc.items.filter(function (each) { return !each.fromTable; }).map(function (each) { return [each.id, each]; }));
  doc.items.forEach(function (each) {
    const owner = each.fromTable ? headed.get(each.id) : undefined;
    if (owner && !owner.statusCell) owner.statusCell = each.statusCell;
  });
  doc.items = doc.items.filter(function (each) { return !each.fromTable || !headed.has(each.id); });
  return doc;
}

// The status words of one requirement: its own status cell, else Deferred or Draft from the header or section.
function statusOf(item, header) {
  if (item.statusCell) return normalize(item.statusCell.text);
  if (/^Deferred\b/i.test(item.priority) || header.deferred.has(item.id)) return "deferred";
  if (item.groupDraft || header.draft.has(item.id)) return "draft";
  return null;
}

// [FR-382] One requirement in the shape of the JSON projection (references/json-output-format.md).
function projectItem(item, header) {
  const type = typeOf(item.id);
  const text = normalize(item.statement.join(" "));
  const entry = { id: item.id };
  const status = statusOf(item, header);
  if (status !== null) entry.status = status;
  entry.type = type;
  entry.text = text;
  entry.priority = priorityOf(normalize(item.priority), text);
  entry.category = type === "nonfunctional" ? categoryOf(item.category, text + " " + item.metric) : null;
  entry.stakeholder = type === "user" && item.stakeholder ? normalize(item.stakeholder) : null;
  entry.traces_to = type === "business" ? [] : unique(expandIds(item.traces));
  entry.scenarios = item.scenarios.map(function (s) {
    return { name: s.name, given: s.given, when: s.when, then: s.then };
  });
  return entry;
}

// The project slug of a requirements set file name (BRD-, URD-, or FR-NFR-<slug>.md), or null.
function slugOf(name) {
  const match = SET_FILE.exec(name);
  return match ? match[2] : null;
}

// The *.md files of one folder (README skipped), BRD then URD then FR-NFR first, each as a full path.
function listMarkdown(dir) {
  function rank(name) {
    const match = SET_FILE.exec(name);
    return match ? SET_ORDER.indexOf(match[1]) : SET_ORDER.length;
  }
  return fs.readdirSync(dir)
    .filter(function (name) {
      return /\.md$/i.test(name) && !/^readme\.md$/i.test(name) && fs.statSync(path.join(dir, name)).isFile();
    })
    .sort(function (a, b) {
      return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
    })
    .map(function (name) { return path.join(dir, name); });
}

function readDocument(file, historyFile) {
  return Object.assign(parseDocument(fs.readFileSync(file, "utf8"), historyFile), { file: file });
}

module.exports = {
  slugOf: slugOf,
  listMarkdown: listMarkdown,
  readDocument: readDocument,
  ID_SOURCE: ID_SOURCE,
  normalize: normalize,
  expandIds: expandIds,
  unique: unique,
  parseDocument: parseDocument,
  projectItem: projectItem,
  fenceSkipper: fenceSkipper,
  isChangeLogTitle: isChangeLogTitle,
  isTableSeparator: isTableSeparator,
  splitCells: splitCells,
  removedHeadings: removedHeadings,
  printable: printable,
};
