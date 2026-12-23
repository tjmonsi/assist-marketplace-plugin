// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text contract tests for three parts of the lane-reviewers feature that no other test pins, Sign-off fix finding SO-F2:
//   (1) the PR size check and the split path, FR-364 to FR-366;
//   (2) the lane question and the parallel lane dispatch, FR-355;
//   (3) the planning-gate reviewer pair and the checklist and signal selection, FR-360, FR-362, FR-363.
// The style is that of tests/skills/contracts-do-1-12-0.test.js: each test reads a documented file as text and asserts a short
// binding phrase. Each phrase is pinned once.
//
// Sources: specs/spec-orchestration-dispatch.md (Scenarios "Count from file stats" [FR-364], "Over the limit" and "Stats unreadable"
// [FR-365], "Confirmed split on GitHub", "Split not posted", "Change asked on a split", "Split on Bitbucket" [FR-366], lines
// 2565-2628), specs/spec-skills-pr-review.md (Scenarios "Direct run over the limit" [FR-365], line 1799, and "Direct split on Bitbucket
// Cloud" [FR-366], line 1805), specs/spec-orchestration-review-gates.md (Scenarios "Default pick", "No lane selected", "Second Code
// Review gate of one plan" [FR-355], lines 1027-1040; "Requirements document" and "Other gate" [FR-360], lines 1215-1222),
// specs/spec-reviewer-machinery.md (Scenarios "Type chooses the checklist", "New type added" [FR-362], lines 916-929; "Solutions-
// architecture spec", "Algorithmic design", "No content signal" [FR-363], lines 935-948), and the files named in each test. The
// documents are read as data.
//
// Traceability format: [SO-F2 | spec scenario | FR-nnn].
//
// Run: node --test tests/skills/contracts-lane-reviewers-request.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");

function read(rel) {
  return fs.readFileSync(path.join(PLUGIN, rel), "utf8");
}

// The text with code ticks and bold markers removed and white space collapsed, so a phrase matches across a wrapped line.
function plain(text) {
  return text.replace(/`/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ");
}

function has(label, text, phrase) {
  assert.ok(plain(text).indexOf(plain(phrase)) !== -1, label + " must state: " + phrase);
}

function linesOf(text) {
  return text.split(/\r?\n/);
}

// The table row of a file that starts with `| <cell> `.
function rowStarting(text, start) {
  const row = linesOf(text).find((l) => l.indexOf(start) === 0);
  assert.ok(row, "no row that starts with " + start);
  return row;
}

const FLOW = read("skills/do/references/pr-review-flow.md");
const PR_SKILL = read("skills/pr-review/SKILL.md");
const PROTOCOL = read("skills/do/references/review-protocol.md");
const DISPATCH = read("skills/do/references/dispatch.md");
const DOC_REVIEWER = read("agents/document-reviewer.md");
const SIGNALS = read("rules/document-checklist-signals.md");

// ---------------------------------------------------------------------------
// (1) The PR size check and the split path, FR-364 to FR-366
// ---------------------------------------------------------------------------

test("[SO-F2 | spec-orchestration-dispatch.md:2565 Count from file stats | FR-364] pr-review-flow.md: P4 counts changed lines from file stats, at most 6,000 goes on to P6", () => {
  const row = rowStarting(FLOW, "| P4 Size check");
  has("the P4 row", row, "Changed lines from file stats");
  has("the P4 row", row, "At most 6,000: P6");
  has("the P4 row", row, "over, missing, or unreadable: P5");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2565 Count from file stats | FR-364] pr-review-flow.md: the size check runs before any diff is fetched and states the limit of 6,000 changed lines", () => {
  has("pr-review-flow.md", FLOW, "A count of at most 6,000 changed lines goes to P6.");
  assert.ok(/6,000/.test(rowStarting(FLOW, "| P4 Size check")), "the number 6,000 is not in the P4 row");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2571 Over the limit | FR-365] pr-review-flow.md: a count over 6,000 asks one question with the options continue and recommend a split, neither Recommended", () => {
  has("pr-review-flow.md", FLOW, "P5 asks one AskUserQuestion with the options \"Continue the review\" and \"Recommend a split\", marks neither Recommended");
  has("pr-review-flow.md", FLOW, "names the count or \"not readable\" and the limit of 6,000");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2577 Stats unreadable | FR-365] pr-review-flow.md: a non-zero exit or an unreadable output goes to the size question too, and a re-review runs the check again", () => {
  has("pr-review-flow.md", FLOW, "A count over 6,000, a non-zero exit, or an unreadable output goes to P5.");
  has("pr-review-flow.md", FLOW, "A re-review is a new run and runs P4 on the current file stats.");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2571 Over the limit | FR-365] pr-review-flow.md: P5 sends continue to P6 and split to P13 with the split draft", () => {
  const row = rowStarting(FLOW, "| P5 Size question");
  has("the P5 row", row, "Continue: P6");
  has("the P5 row", row, "split: P13 with the split draft (P6 to P12 skipped)");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2597 Confirmed split on GitHub | FR-366] pr-review-flow.md Split: the split skips the fetch, the reviewers, and the drafting dispatch, so its dispatch count stays 0", () => {
  has("pr-review-flow.md", FLOW, "skips P6 to P12: no fetch of diff text, no tamper check, no scope step, no lane question, no precheck, no reviewer, and no drafting dispatch");
  has("pr-review-flow.md", FLOW, "so its dispatch count stays 0");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2597 Confirmed split on GitHub | FR-366] pr-review-flow.md Split: the fixed split draft holds the PR number, the count, the limit of 6,000, and a request to split, and no PR text", () => {
  has("pr-review-flow.md", FLOW, "a fixed text that holds the PR number, the changed-line count (or \"not readable\"), the limit of 6,000, and a request to split the PR, and no PR text");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2603 Split head read fails | FR-366] pr-review-flow.md Split: on GitHub the head is read first at the start of P13, and Bitbucket runs no head read", () => {
  has("pr-review-flow.md", FLOW, "At the start of P13 on GitHub");
  has("pr-review-flow.md", FLOW, "Bitbucket runs no head read");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2597 Confirmed split on GitHub | FR-366] pr-review-flow.md Split: the pending verdict is request-changes on GitHub and comment on Bitbucket", () => {
  has("pr-review-flow.md", FLOW, "The pending record's verdict is request-changes on GitHub and comment on Bitbucket Cloud and Data Center, with the review hash.");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2615 Split not posted; :2621 Change asked on a split | FR-366] pr-review-flow.md Split: only No record and Do not post apply, and the split text is never changed", () => {
  has("pr-review-flow.md", FLOW, "Only two outcomes of Confirm apply, \"No record\" and \"Do not post\"");
  has("pr-review-flow.md", FLOW, "offers no \"Leave out a comment\" and no \"Change the draft\"");
});

test("[SO-F2 | spec-orchestration-dispatch.md:2628 Split on Bitbucket | FR-366] pr-review-flow.md Split: GitHub posts request-changes after the set check, Bitbucket posts a comment with no request-changes call, and the run ends completed", () => {
  has("pr-review-flow.md", FLOW, "Bitbucket posts the comment command with the set check and makes no request-changes call");
  has("pr-review-flow.md", FLOW, "ends the run completed, with \"split recommended\" and the post result in the Done field");
});

test("[SO-F2 | spec-skills-pr-review.md:1799 Direct run over the limit | FR-365] pr-review SKILL.md: a direct run over 6,000 changed lines asks continue or recommend a split before any diff text is fetched", () => {
  const line = linesOf(PR_SKILL).find((l) => l.indexOf("**Size check.**") !== -1);
  assert.ok(line, "no Size check paragraph");
  has("the Size check paragraph", line, "A count of at most 6,000 continues.");
  has("the Size check paragraph", line, "asks one question with the options \"Continue the review\" and \"Recommend a split\", neither marked Recommended");
  assert.ok(/6,000/.test(line), "the number 6,000 is not in the size check paragraph");
});

test("[SO-F2 | spec-skills-pr-review.md:1805 Direct split on Bitbucket Cloud | FR-366] pr-review SKILL.md: a split fetches no diff text, runs no reviewer, and goes to the confirmation with a fixed draft", () => {
  has("pr-review SKILL.md", PR_SKILL, "\"Recommend a split\" fetches no diff text, runs no reviewer, and goes to the confirmation with a fixed draft");
});

test("[SO-F2 | spec-skills-pr-review.md:1799 | FR-365] pr-review SKILL.md names the 6,000-line limit among its rules", () => {
  has("pr-review SKILL.md", PR_SKILL, "A review over 6,000 changed lines, or one whose size cannot be read, asks the user to continue or recommend a split before any diff is fetched");
});

// ---------------------------------------------------------------------------
// (2) The lane question and the parallel lane dispatch, FR-355
// ---------------------------------------------------------------------------

test("[SO-F2 | spec-orchestration-review-gates.md:1027 Default pick | FR-355] review-protocol.md: the lane question is one multi-select with all three lanes marked Recommended and code-reviewer not listed", () => {
  has("review-protocol.md", PROTOCOL, "asks one multi-select AskUserQuestion (FR-355)");
  has("review-protocol.md", PROTOCOL, "options defect-depth, test-integrity, and architecture-safety, each marked Recommended, with code-reviewer not listed");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1034 No lane selected | FR-355] review-protocol.md: an answer with no lane selected dispatches nothing and asks again", () => {
  has("review-protocol.md", PROTOCOL, "An answer with no lane selected dispatches nothing and asks again.");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1040 Second Code Review gate of one plan | FR-355] review-protocol.md: the answer is one User Decisions bullet that every later Code Review Gate of the plan reads and asks nothing", () => {
  has("review-protocol.md", PROTOCOL, "\"Lanes: <lanes>, plan <slug>, YYYY-MM-DD HH:mm\"");
  has("review-protocol.md", PROTOCOL, "each later Code Review Gate of the plan reads that bullet and asks nothing");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1040 | FR-355] review-protocol.md: the Code Review Gate asks the lane question once per plan, and code-reviewer is always in the set", () => {
  has("review-protocol.md", PROTOCOL, "and code-reviewer is always in the set");
  has("review-protocol.md", PROTOCOL, "The Code Review Gate asks the lane question once per plan");
});

test("[SO-F2 | spec-orchestration-dispatch.md | FR-355] dispatch.md: the lane question is asked at the first Code Review Gate when the plan holds no lane answer, and later gates ask nothing", () => {
  has("dispatch.md", DISPATCH, "At the first Code Review Gate of a plan, when the plan holds no lane answer");
  has("dispatch.md", DISPATCH, "every later Code Review Gate reads that bullet and asks nothing");
});

test("[SO-F2 | spec-orchestration-dispatch.md | FR-355] dispatch.md: dispatches go out in parallel, start dispatches in one message, and the rest are held until one ends", () => {
  has("dispatch.md", DISPATCH, "starts start dispatches in one message, holds the rest until one ends, and adds record to the dispatch count");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1027 | FR-355] pr-review-flow.md: the PR run asks the lane question once per run, and an answer with no lane is asked again", () => {
  const row = rowStarting(FLOW, "| P8 Lane question");
  has("the P8 row", row, "The lane question of review-protocol.md, once per run");
  has("the P8 row", row, "An answer with no lane: ask again");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1027 | FR-355] pr-review-flow.md: the PR run dispatches reviewer, code-reviewer, and the selected lane agents, at most 5 at once", () => {
  const row = rowStarting(FLOW, "| P9 Dispatch");
  has("the P9 row", row, "and the selected lane agents, at most 5 at once");
});

// ---------------------------------------------------------------------------
// (3) The planning-gate pair and the checklist and signal selection, FR-360, FR-362, FR-363
// ---------------------------------------------------------------------------

test("[SO-F2 | spec-orchestration-review-gates.md:1215 Requirements document | FR-360] review-protocol.md: the Planning Document Review Gate dispatches reviewer and document-reviewer together, and the merged verdict needs both approved", () => {
  const row = rowStarting(PROTOCOL, "| Planning documents");
  has("the gate table row", row, "Planning Document Review Gate");
  has("the gate table row", row, "`reviewer` and `document-reviewer`");
  has("review-protocol.md", PROTOCOL, "dispatched together (at most 3 at once; two dispatches), each with its own finding-id prefix (RV-F and DR-F)");
  has("review-protocol.md", PROTOCOL, "The merged verdict is approved only when both return approved");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1222 Other gate | FR-360] review-protocol.md: the other gates dispatch no lane agent and no document-reviewer", () => {
  has("review-protocol.md", PROTOCOL, "The Pre-Test, Security, Testing, and OWASP for LLM gates dispatch no lane agent and no document-reviewer.");
});

test("[SO-F2 | spec-orchestration-review-gates.md:1215 | FR-360] review-protocol.md: reviewer keeps its planning-document rules and applies no document-type checklist", () => {
  has("review-protocol.md", PROTOCOL, "keeps its planning-document rules (the Process below) and applies no document-type checklist");
});

test("[SO-F2 | spec-reviewer-machinery.md:916 Type chooses the checklist | FR-362] review-protocol.md: /do picks the document type from its path with no model judgment, and the type table names each checklist file", () => {
  has("review-protocol.md", PROTOCOL, "picks the type of each planning document from its path and names the type and the checklist path in the document-reviewer prompt, with no model judgment");
  has("review-protocol.md", PROTOCOL, "rules/document-checklist-requirements.md");
  has("review-protocol.md", PROTOCOL, "rules/document-checklist-spec.md");
  has("review-protocol.md", PROTOCOL, "rules/document-checklist-task-plan.md");
});

test("[SO-F2 | spec-reviewer-machinery.md:929 New type added | FR-362] review-protocol.md and document-reviewer.md: a new type adds a row and a checklist file with no edit to the agent file", () => {
  has("review-protocol.md", PROTOCOL, "A new type adds a row here and a checklist file, with no edit to agents/document-reviewer.md (FR-362)");
  has("document-reviewer.md", DOC_REVIEWER, "A new document type adds a checklist file and a row of the document-type table in review-protocol.md, with no edit to this agent file (FR-362)");
});

test("[SO-F2 | spec-reviewer-machinery.md:922 Unknown type without a checklist | FR-362] document-reviewer.md: a missing type checklist is reported, no other type's checklist stands in, and TI-05, TI-06, and AS-04 still apply", () => {
  has("document-reviewer.md", DOC_REVIEWER, "report that no checklist exists for the type, apply no other type's checklist as if it were the document's own, and still apply TI-05, TI-06, and AS-04");
});

test("[SO-F2 | spec-reviewer-machinery.md:942 Algorithmic design | FR-363] document-reviewer.md: an algorithmic or technical design takes the measurable-soundness group SGM-", () => {
  has("document-reviewer.md", DOC_REVIEWER, "For an algorithmic or technical design, apply the measurable-soundness group (SGM-)");
});

test("[SO-F2 | spec-reviewer-machinery.md:935 Solutions-architecture spec | FR-363] document-reviewer.md: a solutions-architecture spec takes the security, networking, component-soundness, and compliance groups", () => {
  has("document-reviewer.md", DOC_REVIEWER, "For a solutions-architecture spec, apply the security (SGS-), networking (SGN-), component-soundness (SGC-), and compliance (SGP-) groups");
});

test("[SO-F2 | spec-reviewer-machinery.md:948 No content signal | FR-363] document-reviewer.md: a document with no signal gets the type checklist alone, and the report names the choice", () => {
  has("document-reviewer.md", DOC_REVIEWER, "A document with no signal gets the type checklist alone.");
  has("document-reviewer.md", DOC_REVIEWER, "A wrong type or signal choice shows in the report, so name your choice.");
});

test("[SO-F2 | spec-reviewer-machinery.md:935-942 | FR-363] document-reviewer.md: the agent judges the signals from the document itself", () => {
  has("document-reviewer.md", DOC_REVIEWER, "Judge the signals from the document itself (KL-17).");
});

test("[SO-F2 | spec-reviewer-machinery.md:935-942 | FR-363] document-checklist-signals.md: measurable soundness for an algorithmic design, and four groups for a solutions-architecture spec", () => {
  has("document-checklist-signals.md", SIGNALS, "An algorithmic or technical design takes the group measurable soundness (SGM-).");
  has("document-checklist-signals.md", SIGNALS, "A solutions-architecture spec takes the groups security (SGS-), networking (SGN-), component soundness (SGC-), and compliance (SGP-).");
});

test("[SO-F2 | spec-reviewer-machinery.md:935-942 | FR-363] document-checklist-signals.md: the register holds the five groups, each with its own item prefix", () => {
  const groups = { SGM: "measurable soundness", SGS: "security", SGN: "networking", SGC: "component soundness", SGP: "compliance" };
  Object.keys(groups).forEach((prefix) => {
    const rows = linesOf(SIGNALS).filter((l) => new RegExp("^\\| " + prefix + "-\\d{2} \\|").test(l));
    assert.ok(rows.length > 0, "no " + prefix + "- item");
    rows.forEach((r) => assert.ok(r.split("|")[2].trim() === groups[prefix], prefix + " row names another group: " + r));
  });
});
