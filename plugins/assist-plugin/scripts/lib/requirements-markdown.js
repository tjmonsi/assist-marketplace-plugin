// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-375|FR-382] Parser for requirements Markdown (BRD, URD, FR-NFR), shared by check-requirements-consistency.js and
// render-requirements.js, so a fresh render and the check read the same facts. The input is data: nothing in it is run
// [NFR-053]. The only I/O is the read of a requirements set; nothing is written.
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");

const SET_FILE = /^(BRD|URD|FR-NFR)-(.+)\.md$/;
const SET_ORDER = ["BRD", "URD", "FR-NFR"];
const ID_SOURCE = "(?:BR|UR|FR|NFR)-\\d{3,}";
const ID_ONLY = new RegExp("^" + ID_SOURCE + "$");
const ITEM_HEADING = /^#{2,4}\s+(?:\d+(?:\.\d+)*\s+)?((?:BR|UR|FR|NFR)-\d{3,}):/;
const SCENARIO_HEADING = /^#{3,6}\s+Scenario:\s*(.*)$/;
const SCENARIO_OWNER = new RegExp("\\s*\\((" + ID_SOURCE + ")\\)\\s*$");
const HEADING = /^(#{1,6})\s+(.*)$/;
// A field label may carry a qualifier: "**Statement (wiring):**".
const FIELD = /^\*\*([A-Z][A-Za-z ]*?)(?: \(.*\))?:\*\*\s*(.*)$/;
const CLAUSE = /^\s*-\s+\*\*(GIVEN|WHEN|THEN|AND|BUT)\*\*\s*(.*)$/;
const TABLE_SEPARATOR = /^\s*\|?[\s:|-]*-[\s:|-]*$/;
const TYPES = { BR: "business", UR: "user", FR: "functional", NFR: "nonfunctional" };
const MAX_RANGE = 1000;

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

// Every ID a text cites, in order, with "X-001 to X-005" expanded (ranges over MAX_RANGE keep their two ends).
function expandIds(text) {
  const pattern = /\b(BR|UR|FR|NFR)-(\d{3,})(?:\s+(?:to|through)\s+(?:\1-)?(\d{3,})\b)?/g;
  const ids = [];
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const first = Number(match[2]);
    const last = match[3] === undefined ? first : Number(match[3]);
    if (last > first && last - first < MAX_RANGE) {
      for (let n = first; n <= last; n++) ids.push(match[1] + "-" + padNumber(n, match[2].length));
    } else {
      ids.push(match[1] + "-" + match[2]);
      if (match[3] !== undefined) ids.push(match[1] + "-" + match[3]);
    }
  }
  return ids;
}

function unique(list) {
  return list.filter(function (value, index) {
    return list.indexOf(value) === index;
  });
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

// The category of a non-functional requirement: its section title first, else words of the row itself.
function categoryOf(section, text) {
  const title = /(performance|security|reliability|usability|scalability|compliance|retention)/i.exec(section);
  if (title) return title[1].toLowerCase() === "retention" ? "compliance" : title[1].toLowerCase();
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
    const field = FIELD.exec(lines[i]);
    if (!field) continue;
    if (field[1] === "Version" && !header.version) header.version = normalize(field[2]);
    if (field[1] === "Date" && !header.date) header.date = normalize(field[2]);
    if (field[1] === "Status" && !header.status) header.status = field[2];
  }
  header.status.split(/;|\.\s+/).forEach(function (clause) {
    const target = /\bDraft\b/i.test(clause) ? header.draft : /\bare Deferred\b/i.test(clause) ? header.deferred : null;
    if (target) expandIds(clause).forEach(function (id) { target.add(id); });
  });
  return header;
}

function newItem(id, line, section, draft) {
  return {
    id: id,
    line: line,
    section: section,
    groupDraft: draft,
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
  let section = "";
  let groupDraft = false;
  let item = null;
  let scenario = null;
  let clause = null;
  let inStatement = false;
  let table = null;
  let lastRow = null;
  let fence = null;

  function add(entry) {
    doc.items.push(entry);
    byId.set(entry.id, entry);
  }

  function tableRow(cells, number) {
    if (historyFile || /revision history/i.test(section)) {
      doc.revisionRows.push({ line: number, text: cells.join(" | ") });
      return;
    }
    const columns = table.columns;
    function column(name) {
      const at = columns.indexOf(name);
      return at === -1 || cells[at] === undefined ? "" : cells[at];
    }
    if (columns[0] === "excluded item" && /out of scope/i.test(section)) {
      doc.outOfScope.push({ item: normalize(cells[0]), reason: normalize(column("reason")), deferred_to: normalize(column("deferred to")).toLowerCase() });
      return;
    }
    const id = normalize(cells[0] || "");
    if (columns[0] !== "id" || columns[1] !== "requirement" || !ID_ONLY.test(id)) return;
    const entry = newItem(id, number, section, groupDraft);
    entry.statement = [column("requirement")];
    entry.traces = column("traces to");
    entry.priority = column("priority");
    entry.source = column("source");
    entry.stakeholder = column("stakeholder") || null;
    entry.metric = column("metric") || column("metric or standard") || column("standard/compliance") || column("regulation/standard");
    if (columns.indexOf("status") !== -1) entry.statusCell = { text: column("status"), line: number };
    entry.fromTable = true;
    lastRow = entry;
    add(entry);
  }

  lines.forEach(function (line, index) {
    const number = index + 1;
    const fenceMark = /^\s*(```|~~~)/.exec(line);
    if (fence !== null) {
      if (fenceMark && fenceMark[1] === fence) fence = null;
      return;
    }
    if (fenceMark) {
      fence = fenceMark[1];
      return;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      table = null;
      inStatement = false;
      clause = null;
      scenario = null;
      const itemHeading = ITEM_HEADING.exec(line);
      const scenarioHeading = SCENARIO_HEADING.exec(line);
      if (itemHeading) {
        item = newItem(itemHeading[1], number, section, groupDraft);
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
        section = normalize(heading[2]);
        groupDraft = /\bDraft\b/.test(section);
      }
    }
    doc.lines.push({ line: number, text: line, id: item ? item.id : null, section: section });
    if (heading) return;

    if (line.trim().charAt(0) === "|") {
      inStatement = false;
      clause = null;
      if (table === null) {
        const next = lines[index + 1] || "";
        if (next.indexOf("-") !== -1 && TABLE_SEPARATOR.test(next)) {
          table = { columns: splitCells(line).map(function (cell) { return normalize(cell).toLowerCase(); }) };
        } else if (historyFile) {
          table = { columns: [] };
          tableRow(splitCells(line), number);
        }
      } else if (!TABLE_SEPARATOR.test(line)) {
        const cells = splitCells(line);
        const rowId = normalize(cells[0] || "");
        doc.lines[doc.lines.length - 1].id = ID_ONLY.test(rowId) ? rowId : null;
        tableRow(cells, number);
      }
      return;
    }
    table = null;

    if (/open questions/i.test(section) && /^- /.test(line)) doc.openQuestions.push(normalize(line.slice(2)));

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
    const field = FIELD.exec(line);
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
  entry.category = type === "nonfunctional" ? categoryOf(item.section, text + " " + item.metric) : null;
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
};
