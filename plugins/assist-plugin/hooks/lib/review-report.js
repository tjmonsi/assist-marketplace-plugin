// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [spec-reviewer-machinery Req 2 -> FR-289] The deterministic checks the /do orchestrator runs on a reviewer report: the
// protocol-error list (validateReport) and the merge of concurrent lane reports (mergeFindings). Both are pure functions:
// no I/O, no state, no model, no network. Neither throws; a value they cannot read is reported as an error or passed through.
// Spec: specs/spec-reviewer-machinery.md. The orchestrator calls them through `node -e`, the way it calls lib/sarif.js.
// Following lib/severity.js: CommonJS, ES2015 syntax, no dependencies beyond lib/severity.js.
//
// Report shape (the orchestrator builds it from the reviewer's text; a reviewer writes no record):
//   items      [{id, status: "evaluated"|"skipped", reason}]     one entry per checklist item the reviewer accounts for
//   findings   [{id, item?, rule_id?, file, line, severity, confidence, status?, prior_id?, class, anchor, instances?,
//                criterion?, scope?, ...}]
//                `item` is the checklist item the finding was raised from; `status` is "new" or "fix-induced";
//                `class` is a checklist id, a `CWE-<n>` id, or 1 to 6 lowercase hyphen-joined words; `anchor` is `<path>` or
//                `<path> <identifier>`, and it must normalize to a non-empty anchor (see normalizeAnchor); `instances` is a list of `file:line` or `file:first-last` citations; a finding with
//                a finding `id` matches severity.ID_PATTERN and each instance is an anchor-form path (see normalizeAnchor) followed by
//                `:<n>` or `:<n>-<m>`; a finding with
//                `scope: "outside"` also holds `why-security`, `pros`, `cons`, `fix-cost`, `likelihood`, and `severity-reason`
//                when no catalog rule id applies
//   withheld   whole number (0 or more)                          the number of findings withheld as outside feature scope
//   statuses   [{id, status: "fixed"|"open"|"withdrawn", reason}]   re-review only: one entry per prior finding
//   revision   string                                            the reviewed revision, a content digest or a commit id
//   verdict    string                                            "approved" or "returned"
//   examined   [path]                                            the dispatch paths the reviewer read
//   skipped    [path]                                            the `skipped:` field of the terminal block
// Context shape: {applicableItems: [id], priorFindings: [id], namedPaths: [path], catalogRuleIds: [id], root, gate,
// priorClasses: {id: class}, priorRuleIds: {id: rule id}}. `root` is
// the absolute project root the gate prompt carries; an anchor under it is read relative to it. `gate` is the gate name token of
// the plan-format.md round row (`Pre-Test`, `Security`, `OWASP for LLM`, `Testing`, `Code Review`, `Planning Document Review`); at `Security` and
// `OWASP for LLM` every finding is a security finding and is never withheld, so a withheld count above 0 there is an error. An
// absent `gate` skips that one check. A non-empty
// `priorFindings` makes the report a re-review. `catalogRuleIds` lists the rule ids of the severity catalog, which this pure
// function cannot read itself; an absent, empty, or non-list value means no rule id is in the catalog.
//
// Every caller is a covered gate (a gate whose prompt carries the `<known-limitations>` wrapper): /do calls validateReport at no
// other step, so the scope checks (withheld count, class, anchor, out-of-scope fields) apply to every report it reads.
//
// `priorClasses` and `priorRuleIds` map a prior finding id to its class and its rule identifier; a value that is not a plain map
// reads as empty, and a prior finding with no entry has no class or rule identifier.
//
// An error is {code, ref}. `ref` is an item id, a finding id, or a path, so the list holds identifiers only: it never
// echoes finding text. The library changes no text of a finding; it holds identifiers and counts only.
"use strict";

const severity = require("./severity.js");

// The protocol-error codes validateReport can return.
const ERRORS = {
  malformed: "report-malformed",
  itemMissing: "item-missing", // [FR-289] an applicable item is not accounted for
  itemStatusInvalid: "item-status-invalid",
  itemSkipNoReason: "item-skip-reason-missing",
  findingMalformed: "finding-malformed",
  findingNoId: "finding-no-id", // [FR-294]
  findingNoRuleId: "finding-no-rule-id", // [FR-290]
  findingRuleIdMismatch: "finding-rule-id-mismatch", // [FR-290] the rule id differs from the item the finding came from
  findingStatusMissing: "finding-status-missing", // [FR-295] a re-review finding that is neither new nor fix-induced
  fixInducedNoPrior: "fix-induced-no-prior", // [FR-299]
  priorStatusMissing: "prior-status-missing", // [FR-295]
  priorStatusDuplicate: "prior-status-duplicate",
  priorStatusInvalid: "prior-status-invalid",
  priorReasonMissing: "prior-reason-missing",
  revisionMissing: "revision-missing", // [FR-296]
  approvedUnexaminedPath: "approved-with-unexamined-path", // [FR-303]
  unexaminedNotSkipped: "unexamined-path-not-in-skipped", // [FR-303]
  withheldMissing: "withheld-missing", // [FR-334] the report states no withheld count
  withheldAtSecurityGate: "withheld-at-security-gate", // [CWE-693] a Security or OWASP for LLM gate withholds nothing
  gateInvalid: "gate-invalid", // [CWE-693] context.gate is present and is not one of the six round-row gate names
  findingIdInvalid: "finding-id-invalid", // [CWE-74] a finding id that does not match the stable id pattern
  instanceInvalid: "instance-invalid", // [CWE-74] an instance that is not an anchor-form path plus `:<n>` or `:<n>-<m>`
  classInvalid: "class-invalid", // [FR-346] a class not in the defined form
  anchorMissing: "anchor-missing", // [FR-346]
  outOfScopeFieldMissing: "out-of-scope-field-missing", // [FR-335] [FR-336]
  securityWithdrawnOutsideScope: "security-withdrawn-outside-scope", // [FR-330] a prior security finding withdrawn as outside feature scope
};

// [spec-reviewer-machinery Req 29 -> FR-346] The defined form of a finding's class: a `CWE-<n>` id, a checklist id (`DD-03`,
// `LLM01`), or a free label of 1 to 6 lowercase words joined by hyphens, at most 60 characters.
const CWE_CLASS = /^CWE-[0-9]{1,6}$/;
const CHECKLIST_CLASS = /^[A-Z]{1,6}-?[0-9]{1,3}$/;
const FREE_LABEL_CLASS = /^[a-z][a-z0-9]*(-[a-z0-9]+){0,5}$/;
const MAX_CLASS_CHARS = 60;

// [spec-reviewer-machinery Req 28 -> FR-335] The fields an out-of-scope security finding carries beside `scope: outside`.
const OUT_OF_SCOPE_FIELDS = ["why-security", "pros", "cons", "fix-cost", "likelihood"];

// [CWE-693] The gates at which every finding is a security finding, so no finding is withheld as outside feature scope.
const SECURITY_GATES = ["Security", "OWASP for LLM"];
// The six round-row gate names (plan-format.md); a present `context.gate` must be one of them.
const GATE_NAMES = ["Pre-Test", "Security", "OWASP for LLM", "Testing", "Code Review", "Planning Document Review"];
// [CWE-74] An instance citation: a path (no colon, no whitespace) and a line or a line range.
const INSTANCE_CITATION = /^([^\s:]+):([0-9]{1,9})(?:-([0-9]{1,9}))?$/;

const ITEM_STATUSES = ["evaluated", "skipped"];
const PRIOR_STATUSES = ["fixed", "open", "withdrawn"];
const RE_REVIEW_FINDING_STATUSES = ["new", "fix-induced"];
const APPROVED = "approved";
const MAX_REF_CHARS = 512;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isFilled(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}

function error(code, ref) {
  return { code, ref };
}

// A reference for an id: the id itself when it has the shape of an id, else its position, so a hostile value is never echoed.
function idRef(value, label, index) {
  return typeof value === "string" && severity.ID_PATTERN.test(value) ? value : label + "[" + index + "]";
}

// A reference for a path: the path when it is a short string with no control character, else its position.
function pathRef(value, index) {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_REF_CHARS && !/[\u0000-\u001f\u007f]/.test(value) ? value : "path[" + index + "]";
}

// [spec-reviewer-machinery Req 2 -> FR-289] Each applicable item is accounted for as evaluated, or as skipped with a reason.
function itemErrors(report, context) {
  const entries = Object.create(null);
  listOf(report.items).forEach((entry) => {
    if (isRecord(entry) && typeof entry.id === "string" && entries[entry.id] === undefined) entries[entry.id] = entry;
  });
  const errors = [];
  listOf(context.applicableItems).forEach((id, index) => {
    if (typeof id !== "string") return;
    const ref = idRef(id, "item", index);
    const entry = entries[id];
    if (entry === undefined) errors.push(error(ERRORS.itemMissing, ref));
    else if (ITEM_STATUSES.indexOf(entry.status) === -1) errors.push(error(ERRORS.itemStatusInvalid, ref));
    else if (entry.status === "skipped" && !isFilled(entry.reason)) errors.push(error(ERRORS.itemSkipNoReason, ref));
  });
  return errors;
}

function isClassForm(value) {
  return typeof value === "string" && value.length <= MAX_CLASS_CHARS && (CWE_CLASS.test(value) || CHECKLIST_CLASS.test(value) || FREE_LABEL_CLASS.test(value));
}

// [spec-reviewer-machinery Req 29 -> FR-346] A location anchor is `<path>` or `<path> <identifier>`. The path is relative to the
// project root: forward slashes, no leading `./` or `/`, no `..` segment, no whitespace, no control or non-ASCII character, at
// most 512 characters. The identifier is one token of `[A-Za-z0-9_$.:-]`, 1 to 100 characters. The rule is stated once, in
// skills/do/references/review-protocol.md (Review Output Rules, "Name the class and the anchor").
// normalizeAnchor(anchor, root) applies it and returns the normalized anchor text: trim; split at the first whitespace; strip
// `<root>/` when the path starts with it (a trailing `/` of root removed first); strip leading `./`; check the length before the
// character class; return "" when the path fails the class, holds a `..` segment or an empty segment (a double slash), or is over
// 512 characters (and for a value that is not text). The project root itself is written `.`: the absolute root (with or without a
// trailing `/`), `./`, and `.` all normalize to `.`; only an empty path reads as "". An identifier that fails the token form is dropped and the path kept, so reviewer prose never reaches a
// record or a wrapper. Pure and idempotent.
const ANCHOR_IDENTIFIER = /^[A-Za-z0-9_$.:-]{1,100}$/;
// A relative ASCII path of letters, digits, and `_ $ . @ + = , ~ - [ ] ( ) { } # % ! &` joined by `/`: no scheme (a colon), no
// leading slash, no quote, backslash, pipe, angle bracket, or backtick, no control or non-ASCII character.
const ANCHOR_PATH = /^[A-Za-z0-9_$.@+=,~[\](){}#%!&-][A-Za-z0-9_$.@+=,~[\](){}#%!&/-]*$/;
function normalizeAnchor(anchor, root) {
  if (typeof anchor !== "string") return "";
  const text = anchor.trim();
  const split = text.search(/\s/);
  let path = split === -1 ? text : text.slice(0, split);
  const base = typeof root === "string" ? root.replace(/\/+$/, "") : "";
  const wasEmpty = path === "";
  if (base.charAt(0) === "/" && path.indexOf(base + "/") === 0) path = path.slice(base.length + 1);
  if (base.charAt(0) === "/" && path === base) path = ".";
  while (path.indexOf("./") === 0) path = path.slice(2);
  if (!wasEmpty && path === "") path = ".";
  if (path.length > MAX_REF_CHARS || !ANCHOR_PATH.test(path) || path.indexOf("//") !== -1 || path.split("/").indexOf("..") !== -1) return "";
  if (split === -1) return path;
  const identifier = text.slice(split).trim();
  return ANCHOR_IDENTIFIER.test(identifier) ? path + " " + identifier : path;
}

// [spec-reviewer-machinery Req 28 -> FR-335] [FR-336] An out-of-scope security finding holds the five reasoning fields, and
// `severity-reason` when no rule id of the catalog applies to it. A CWE identifier without a catalog rule id is not `unmapped`
// (Requirement 18), but the finding still carries its own reasoning for the severity.
function outOfScopeFieldMissing(finding, catalogRuleIds) {
  if (finding.scope !== "outside") return false;
  if (OUT_OF_SCOPE_FIELDS.some((name) => !isFilled(finding[name]))) return true;
  const inCatalog = isFilled(finding.rule_id) && catalogRuleIds.indexOf(finding.rule_id) !== -1;
  return !inCatalog && !isFilled(finding["severity-reason"]);
}

// [CWE-74] `instances` is absent, or a list in which each entry is `<path>:<n>` or `<path>:<n>-<m>` (m not below n) and the path
// normalizes to a non-empty anchor path other than the root, so a reviewer citation never carries free text into a /do record.
function instancesValid(instances, root) {
  if (instances === undefined) return true;
  if (!Array.isArray(instances)) return false;
  return instances.every((citation) => {
    const match = typeof citation === "string" ? INSTANCE_CITATION.exec(citation) : null;
    if (match === null || (match[3] !== undefined && Number(match[3]) < Number(match[2]))) return false;
    const normalized = normalizeAnchor(match[1], root);
    return normalized !== "" && normalized !== ".";
  });
}

// [spec-reviewer-machinery Req 3 -> FR-290] [spec-reviewer-machinery Req 6 -> FR-294] Each finding holds a stable id, and a
// finding raised from a checklist item carries that item's id as its rule id. [spec-reviewer-machinery Req 7 -> FR-295]
// On a re-review a finding that is not a prior one reads new or fix-induced. [spec-reviewer-machinery Req 11 -> FR-299]
// A fix-induced finding names the prior finding.
function findingErrors(report, context, reReview) {
  const priorIds = listOf(context.priorFindings);
  const catalogIds = listOf(context.catalogRuleIds);
  const errors = [];
  listOf(report.findings).forEach((finding, index) => {
    if (!isRecord(finding)) {
      errors.push(error(ERRORS.findingMalformed, "finding[" + index + "]"));
      return;
    }
    const hasId = isFilled(finding.id);
    const ref = hasId ? idRef(finding.id, "finding", index) : "finding[" + index + "]";
    if (!hasId) errors.push(error(ERRORS.findingNoId, ref));
    else if (!severity.ID_PATTERN.test(finding.id)) errors.push(error(ERRORS.findingIdInvalid, ref));
    if (!instancesValid(finding.instances, context.root)) errors.push(error(ERRORS.instanceInvalid, ref));
    if (isFilled(finding.item)) {
      if (!isFilled(finding.rule_id)) errors.push(error(ERRORS.findingNoRuleId, ref));
      else if (finding.rule_id !== finding.item) errors.push(error(ERRORS.findingRuleIdMismatch, ref));
    }
    if (finding.status === "fix-induced" && !isFilled(finding.prior_id)) errors.push(error(ERRORS.fixInducedNoPrior, ref));
    // [spec-reviewer-machinery Req 29 -> FR-346] Each finding names its class in the defined form and carries an anchor.
    if (!isClassForm(finding.class)) errors.push(error(ERRORS.classInvalid, ref));
    if (normalizeAnchor(finding.anchor, context.root) === "") errors.push(error(ERRORS.anchorMissing, ref));
    // [spec-reviewer-machinery Req 28 -> FR-335] [FR-336]
    if (outOfScopeFieldMissing(finding, catalogIds)) errors.push(error(ERRORS.outOfScopeFieldMissing, ref));
    const isPrior = hasId && priorIds.indexOf(finding.id) !== -1;
    if (reReview && !isPrior && RE_REVIEW_FINDING_STATUSES.indexOf(finding.status) === -1) errors.push(error(ERRORS.findingStatusMissing, ref));
  });
  return errors;
}

// [spec-reviewer-machinery MOD Req 7 -> FR-330] The entry of a plain map for a prior finding id, else undefined. A value that is
// not a plain map reads as empty.
function mapEntry(map, id) {
  return isRecord(map) && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : undefined;
}

// [spec-reviewer-machinery MOD Req 7 -> FR-330] A status entry withdraws a prior finding for "outside feature scope" when its
// status is `withdrawn` and its reason, trimmed and compared without regard to case, begins with those words.
function withdrawsOutsideScope(entry) {
  return entry.status === "withdrawn" && typeof entry.reason === "string" && /^outside feature scope(?![A-Za-z0-9_])/i.test(entry.reason.trim());
}

// [spec-reviewer-machinery MOD Req 7 -> FR-330] A prior finding is a security finding at the Security and OWASP for LLM gates,
// and at any other gate when its class is a CWE id.
function isSecurityPrior(context, id) {
  if (SECURITY_GATES.indexOf(context.gate) !== -1) return true;
  const cls = mapEntry(context.priorClasses, id);
  return typeof cls === "string" && CWE_CLASS.test(cls);
}

// [spec-reviewer-machinery MOD Req 7 -> FR-330] [FR-335] [FR-336] A status entry with `scope: outside` holds `severity`, the five
// fields, and `severity-reason` when the prior finding's rule id is absent or not in the catalog.
function statusFieldMissing(entry, context, id, catalogRuleIds) {
  if (entry.scope !== "outside") return false;
  if (!isFilled(entry.severity) || OUT_OF_SCOPE_FIELDS.some((name) => !isFilled(entry[name]))) return true;
  const ruleId = mapEntry(context.priorRuleIds, id);
  const inCatalog = isFilled(ruleId) && catalogRuleIds.indexOf(ruleId) !== -1;
  return !inCatalog && !isFilled(entry["severity-reason"]);
}

// [spec-reviewer-machinery Req 7 -> FR-295] On a re-review each prior finding holds exactly one of fixed, open, or withdrawn,
// with a reason. [spec-reviewer-machinery MOD Req 7 -> FR-330] A prior security finding is never withdrawn as outside feature
// scope, and an `open` status entry that carries `scope: outside` holds its out-of-scope fields.
function priorStatusErrors(report, context) {
  const statuses = listOf(report.statuses).filter(isRecord);
  const catalogIds = listOf(context.catalogRuleIds);
  const errors = [];
  listOf(context.priorFindings).forEach((id, index) => {
    if (typeof id !== "string") return;
    const ref = idRef(id, "prior", index);
    const own = statuses.filter((entry) => entry.id === id);
    if (own.length === 0) errors.push(error(ERRORS.priorStatusMissing, ref));
    else if (own.length > 1) errors.push(error(ERRORS.priorStatusDuplicate, ref));
    else if (PRIOR_STATUSES.indexOf(own[0].status) === -1) errors.push(error(ERRORS.priorStatusInvalid, ref));
    else if (!isFilled(own[0].reason)) errors.push(error(ERRORS.priorReasonMissing, ref));
    if (own.length === 1) {
      if (withdrawsOutsideScope(own[0]) && isSecurityPrior(context, id)) errors.push(error(ERRORS.securityWithdrawnOutsideScope, ref));
      if (statusFieldMissing(own[0], context, id, catalogIds)) errors.push(error(ERRORS.outOfScopeFieldMissing, ref));
    }
  });
  return errors;
}

// [spec-reviewer-machinery Req 15 -> FR-303] [A-5] A path the dispatch names and the reviewer did not examine blocks
// `approved`: the report reads `returned` and lists the path in `skipped:`.
function pathErrors(report, context) {
  const examined = listOf(report.examined);
  const skipped = listOf(report.skipped);
  const approved = typeof report.verdict === "string" && report.verdict.trim().toLowerCase() === APPROVED;
  const errors = [];
  listOf(context.namedPaths).forEach((named, index) => {
    if (typeof named !== "string" || examined.indexOf(named) !== -1) return;
    const ref = pathRef(named, index);
    if (approved) errors.push(error(ERRORS.approvedUnexaminedPath, ref));
    if (skipped.indexOf(named) === -1) errors.push(error(ERRORS.unexaminedNotSkipped, ref));
  });
  return errors;
}

// The protocol errors of a reviewer `report` under `context`, as a list of {code, ref}; an empty list means the report is
// complete. The orchestrator rejects a report with any error, asks for a corrected one, dispatches no fix, and records no gate
// outcome from it [RULE-002]. Never throws.
function validateReport(report, context) {
  try {
    if (!isRecord(report)) return [error(ERRORS.malformed, "report")];
    const ctx = isRecord(context) ? context : {};
    const reReview = listOf(ctx.priorFindings).length > 0;
    let errors = itemErrors(report, ctx).concat(findingErrors(report, ctx, reReview));
    if (reReview) errors = errors.concat(priorStatusErrors(report, ctx));
    // [spec-reviewer-machinery Req 8 -> FR-296] The report names the reviewed revision, a digest or a commit id (U-7: any
    // non-empty string).
    if (!isFilled(report.revision)) errors.push(error(ERRORS.revisionMissing, "report"));
    // [spec-reviewer-machinery Req 27 -> FR-334] The report states the number of findings withheld as outside feature scope
    // (0 when none); a report with no count is incomplete.
    if (!Number.isInteger(report.withheld) || report.withheld < 0) errors.push(error(ERRORS.withheldMissing, "report"));
    // [CWE-693] At the Security and OWASP for LLM gates every finding is a security finding, so nothing is withheld.
    else if (report.withheld > 0 && SECURITY_GATES.indexOf(ctx.gate) !== -1) errors.push(error(ERRORS.withheldAtSecurityGate, "report"));
    // [CWE-693] A gate value that is not a round-row gate name would skip the check above silently, so it is an error.
    if (ctx.gate !== undefined && ctx.gate !== null && GATE_NAMES.indexOf(ctx.gate) === -1) errors.push(error(ERRORS.gateInvalid, "context"));
    return errors.concat(pathErrors(report, ctx));
  } catch (err) {
    return [error(ERRORS.malformed, "report")];
  }
}

// The rank of a severity: a lower number is a higher severity. An unknown severity ranks below LOW.
function rankOf(value) {
  const index = typeof value === "string" ? severity.SEVERITIES.indexOf(value.trim().toUpperCase()) : -1;
  return index === -1 ? severity.SEVERITIES.length : index;
}

// The merge key of a finding: file, line, and rule id. Null when the finding lacks one of them, so it is never merged.
function mergeKey(finding) {
  if (!isRecord(finding) || !isFilled(finding.file) || !Number.isInteger(finding.line) || !isFilled(finding.rule_id)) return null;
  return JSON.stringify([finding.file, finding.line, finding.rule_id]);
}

// [spec-reviewer-machinery Req 5 -> FR-293] [RULE-004] The findings of concurrent lane `reports`, with findings that share a
// file, a line, and a rule id merged into one. The merged finding is the first finding of the highest severity among them, a
// copy with `merged_count` set to the number merged. A finding without a file, a line, or a rule id passes through unmerged.
// [spec-reviewer-machinery Req 19 -> FR-308] [RULE-011] Only `severity` decides which finding wins: a critic or filtering
// score field is never read, so a score never changes a severity and never drops a finding. The input is not changed.
function mergeFindings(reports) {
  try {
    const merged = [];
    const byKey = Object.create(null);
    listOf(reports).forEach((report) => {
      listOf(isRecord(report) ? report.findings : null).forEach((finding) => {
        if (!isRecord(finding)) return;
        const key = mergeKey(finding);
        if (key === null) {
          merged.push(Object.assign({}, finding));
          return;
        }
        const slot = byKey[key];
        if (slot === undefined) {
          byKey[key] = merged.length;
          merged.push(Object.assign({}, finding, { merged_count: 1 }));
          return;
        }
        const count = merged[slot].merged_count + 1;
        if (rankOf(finding.severity) < rankOf(merged[slot].severity)) merged[slot] = Object.assign({}, finding, { merged_count: count });
        else merged[slot].merged_count = count;
      });
    });
    return merged;
  } catch (err) {
    return [];
  }
}

module.exports = { ERRORS, validateReport, mergeFindings, normalizeAnchor };
