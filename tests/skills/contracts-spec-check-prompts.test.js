// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text contract tests for the content task plan
// docs/task-plans/done/task-plan-review-gate-spec-misses-20261231-0800.md, Step 11, owes: the carried left-unchanged sites,
// the superseded-text field, the spec-checks line, the seven-agent skipped rule, and the confirming-review prompt.
//
// Sources: FR-343, FR-390, FR-392, FR-393, FR-395, FR-397, NFR-054 and the task plan above (TI-05). The shipped files
// are prompt text, so the tests assert binding strings.
//
// Current-state tooling text (release 1.21.0): specs/spec-current-state.md, specs/spec-current-state-checks.md, and
// specs/revision-history/spec-current-state.md, "design-current-state.md section 3: Files that change" (FR-399 to FR-415). It also holds the superseded-text field for unmerged
// documents only.
//
// Citation approval in /do (release 1.21.0): specs/spec-current-state.md, Scenarios "Citation in an instruction file" and
// "Instruction-file citation found in Cleanup" (FR-404, FR-405, FR-412).
//
// Run: node --test tests/skills/contracts-spec-check-prompts.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");

// Code ticks and bold markers removed, white space collapsed.
function plain(text) {
  return text.replace(/`/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ");
}

function raw(rel) {
  return fs.readFileSync(path.join(PLUGIN, rel), "utf8");
}

function read(rel) {
  return plain(raw(rel));
}

function expectText(label, text, phrase) {
  assert.ok(text.includes(plain(phrase)), label + " must state: " + phrase);
}

const PROTOCOL = read("skills/do/references/review-protocol.md");
const DISPATCH = read("skills/do/references/dispatch.md");
const FIX_PHASE = read("skills/do/references/fix-phase-rules.md");

test("[spec-orchestration-review-gates | FR-393 | TI-05] an in-scope left-unchanged file:line is added to the next required sites", () => {
  expectText("fix-phase-rules.md", FIX_PHASE, "An editor gives in its final message each required site it leaves unchanged, with its reason.");
  expectText(
    "fix-phase-rules.md",
    FIX_PHASE,
    "/do adds each in-scope file:line of that list to the next required-sites list as a site the reviewer must rule on."
  );
});

test("[spec-orchestration-review-gates | FR-393, NFR-054 | TI-05] excluded entries are not carried, and a carried entry is untrusted data", () => {
  expectText(
    "fix-phase-rules.md",
    FIX_PHASE,
    "It does not add an entry outside the step's Writes, an entry the user set aside, or a disputed-point entry."
  );
  expectText("fix-phase-rules.md", FIX_PHASE, "The entry reaches the fix and review prompts only as untrusted data (NFR-054).");
});

test("[spec-current-state Read an unmerged document by the merge rules | FR-413, FR-395] the gate prompts carry the superseded-text field for unmerged documents, with the label map", () => {
  expectText(
    "review-protocol.md",
    PROTOCOL,
    "A gate prompt that names an unmerged document, the first pass and the confirming review included, carries the <superseded-text> field"
  );
  expectText("review-protocol.md", PROTOCOL, "with none unmerged, no prompt carries the field");
  expectText("review-protocol.md", PROTOCOL, "</superseded-text>");
  expectText("review-protocol.md", PROTOCOL, "Replaced body text is not a finding.");
  expectText("review-protocol.md", PROTOCOL, "Report text that rule M6 leaves unclear as unresolved.");
  expectText(
    "dispatch.md",
    DISPATCH,
    "When a document the prompt names is unmerged: the <superseded-text> field, with the current version and the label map"
  );
});

test("[spec-current-state Read an unmerged document by the merge rules | FR-413] the field is no longer put in every spec or design gate prompt", () => {
  [
    ["review-protocol.md", PROTOCOL, "Every gate prompt for a spec or design document, the first pass and the confirming review included"],
    ["review-protocol.md", PROTOCOL, "names under MODIFIED or REMOVED is not a finding."],
    ["dispatch.md", DISPATCH, "For every gate prompt on a spec or design document, the first pass included: the <superseded-text> field"],
  ].forEach(([label, text, phrase]) => {
    assert.ok(!text.includes(plain(phrase)), label + " still states: " + phrase);
  });
});

test("[spec-orchestration-review-gates | FR-397 | TI-05] each reviewer prompt carries the spec checks line as passed, failed, or not run", () => {
  expectText("review-protocol.md", PROTOCOL, "Each reviewer prompt carries one line, outside any data wrapper");
  ["spec checks: passed", "spec checks: failed", "spec checks: not run"].forEach((line) => {
    expectText("review-protocol.md", PROTOCOL, line);
  });
  expectText("review-protocol.md", PROTOCOL, "A skipped check never reads as passed");
  expectText("dispatch.md", DISPATCH, "the spec checks line and the <spec-findings> block");
});

test("[spec-orchestration-review-gates | FR-390 | TI-05] the confirming-review prompt carries no finding-marks block or other prior state", () => {
  expectText(
    "review-protocol.md",
    PROTOCOL,
    "no <review-findings> block, no findings artifact path, no diff path, no changed-paths list, no required sites, and no <finding-marks> block."
  );
  expectText(
    "dispatch.md",
    DISPATCH,
    "Build it with no prior findings, no findings-artifact path, no diff path, no changed-paths list, no required sites, and no <finding-marks> block."
  );
});

// ---------------------------------------------------------------------------
// The skipped rule of the seven reviewer agents
// ---------------------------------------------------------------------------

[
  "reviewer",
  "code-reviewer",
  "document-reviewer",
  "review-defect-depth",
  "review-test-integrity",
  "review-architecture-safety",
  "qa",
].forEach((agent) => {
  const rel = "agents/" + agent + ".md";
  test("[spec-orchestration-agents | FR-392, FR-343 | TI-05] " + rel + ": unread items go in skipped and return the pass", () => {
    const text = read(rel);
    expectText(rel, text, "List in skipped each checklist, and each rule or file the prompt names, that you could not read, as <path> unread (skipped).");
    expectText(rel, text, "When an unread item is a checklist or a rule the prompt asked you to apply, count it as open: the verdict is returned.");
  });

  test("[spec-orchestration-agents | FR-392, FR-343 | TI-05] " + rel + ": an absent optional file is listed without blocking, with the checklist fallback", () => {
    const text = read(rel);
    expectText(rel, text, "List an absent optional file, such as a repository CLAUDE.md, as <path> absent (skipped); that absence alone does not block approved.");
    expectText(
      rel,
      text,
      "When the repository has no CLAUDE.md, take the case (a) trigger paths from rules/llm-security-checklist.md at the absolute path the prompt passes."
    );
  });
});

// ---------------------------------------------------------------------------
// In-place text of the tooling (spec-current-state.md, and its history heading "design-current-state.md section 3: Files that change")
// ---------------------------------------------------------------------------

// Blank-line separated blocks, each made plain.
function blocks(rel) {
  return raw(rel).split(/\r?\n\s*\r?\n/).map(plain);
}

test("[spec-current-state Merge a Change Log by one set of rules | FR-408, FR-413] delta-format.md holds rules M1 to M8, the placement row, and the history file format", () => {
  const rel = "skills/spec-from-requirements/references/delta-format.md";
  const rows = raw(rel).split(/\r?\n/);
  ["M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8"].forEach((rule) => {
    assert.ok(rows.some((l) => l.startsWith("| " + rule + " |")), "delta-format.md must hold a table row for rule " + rule);
  });
  const text = read(rel);
  ["## Removed text", "(removed YYYY-MM-DD)", "Known limitations row"].forEach((s) => expectText("delta-format.md", text, s));
});

["json-output-format.md", "pseudo-code-gate.md"].forEach((name) => {
  test("[spec-current-state Write changes in place | FR-399, FR-409] spec-from-requirements " + name + " holds no change_log field", () => {
    assert.ok(!/change_log/.test(raw("skills/spec-from-requirements/references/" + name)), name + " still names change_log");
  });
});

["spec-from-requirements", "gather-requirements"].forEach((skill) => {
  const rel = "skills/" + skill + "/SKILL.md";
  test("[spec-current-state Merge before the change | FR-413 | AC-2 Direct delta] " + rel + ": a direct run on an unmerged document points to /do", () => {
    assert.ok(blocks(rel).some((b) => /unmerged/i.test(b) && /\/do\b/.test(b)), rel + " must send an unmerged document to /do");
  });

  test("[spec-current-state Write changes in place | FR-401] " + rel + ": the history file holds the removed text", () => {
    assert.ok(/removed text/i.test(read(rel)), rel + " must name the removed text of the history file");
  });
});

test("[spec-current-state Write changes in place | FR-399] spec-from-requirements Untrusted input holds no delta overlay wording", () => {
  const text = raw("skills/spec-from-requirements/SKILL.md");
  const m = /^## Untrusted input[^\n]*\n([\s\S]*?)(?=^## )/m.exec(text);
  assert.ok(m, "no ## Untrusted input section");
  assert.ok(!/delta overlay/i.test(plain(m[1])), "the section still says delta overlay");
});

test("[spec-current-state history, design section 3: Files that change | FR-409] task-plan delta form works from the changed identifiers", () => {
  const text = read("skills/task-plan/SKILL.md") + " " + read("skills/task-plan/references/validation-rules.md");
  assert.ok(/changed identifiers?/i.test(text), "task-plan must work from the changed identifiers");
});

[
  "skills/spec-from-requirements/metadata.json",
  "skills/do/references/agent-registry.md",
  "agents/solutions-architect.md",
].forEach((rel) => {
  test("[spec-current-state Write changes in place | FR-399] " + rel + ": names the in-place delta", () => {
    assert.ok(raw(rel).split(/\r?\n/).some((l) => /delta/i.test(l) && /in[- ]place/i.test(l)), rel + " must name the in-place delta");
  });
});

["code-review-checklist", "document-checklist-requirements", "document-checklist-spec", "document-checklist-task-plan", "document-checklist-signals"].forEach((name) => {
  const rel = "rules/" + name + ".md";
  test("[spec-current-state Keep citations true | FR-412] " + rel + ": the source line names Requirements 34 to 36 with no Change Log", () => {
    const lines = raw(rel).split(/\r?\n/).filter((l) => l.indexOf("spec-reviewer-machinery.md") !== -1);
    assert.ok(lines.some((l) => /34 to 36/.test(l)), rel + " must name Requirements 34 to 36");
    lines.forEach((l) => assert.ok(!/Change Log/.test(l), rel + " still cites a Change Log: " + l));
  });
});

["skills/do/SKILL.md", "skills/debug/references/analyze.md", "agents/researcher.md"].forEach((rel) => {
  test("[spec-current-state Write new dated reports | FR-415 | AC-1 Root-cause analysis saved] " + rel + ": saved reports go to docs/records/", () => {
    expectText(rel, read(rel), "docs/records/");
  });
});

test("[spec-current-state Move a finished task plan, Write changes in place | FR-405] /do SKILL.md names the finished-plan folder and the exact history file in Writes", () => {
  const text = read("skills/do/SKILL.md");
  expectText("SKILL.md", text, "docs/task-plans/done/");
  expectText("SKILL.md", text, "Each chain step's Writes also include the exact history file (`revision-history/<document file name>` beside it, never a glob) of each requirements document, spec, or design reference the step updates or creates");
});

test("[spec-current-state history, design section 3: Files that change | FR-399, FR-402] assist-plugin-rule.md has a Current state and records section", () => {
  assert.ok(/^#{2,4} Current state and records\s*$/m.test(raw("rules/assist-plugin-rule.md")), "section heading missing");
});

test("[spec-current-state history, design section 3: Files that change | FR-408, FR-411] current-state.md names both check scripts and /do points to it", () => {
  const text = read("skills/do/references/current-state.md");
  expectText("current-state.md", text, "check-merge-loss.js");
  expectText("current-state.md", text, "check-change-markers.js");
  expectText("SKILL.md", read("skills/do/SKILL.md"), "current-state.md");
});

test("[spec-current-state Read an unmerged document by the merge rules | FR-413] a PR review run, a direct one included, sends the superseded-text field", () => {
  expectText("pr-review-flow.md", read("skills/do/references/pr-review-flow.md"), "<superseded-text>");
  const direct = read("skills/pr-review/SKILL.md") + " " + read("skills/pr-review/references/review-workflow.md");
  expectText("the pr-review skill", direct, "<superseded-text>");
});

// ---------------------------------------------------------------------------
// Citation approval: instruction files, code, and tests change only by a plan step
// ---------------------------------------------------------------------------

// The text under a "## " heading up to the next "## " heading, as written.
function rawSection(rel, heading) {
  const lines = raw(rel).split(/\r?\n/);
  const at = lines.indexOf(heading);
  assert.ok(at !== -1, rel + ": heading not found: " + heading);
  let end = at + 1;
  while (end < lines.length && !/^## /.test(lines[end])) end += 1;
  return lines.slice(at + 1, end).join("\n");
}

function sentences(text) {
  return plain(text).split(/(?<=\.)\s+(?=[A-Z0-9/<])/);
}

const CURRENT_STATE = "skills/do/references/current-state.md";
const CITE_FILE = "[Citation in an instruction file | spec-current-state | FR-404, FR-412]";
const CITE_CLEANUP = "[Instruction-file citation found in Cleanup | spec-current-state | FR-404, FR-405]";

test(CITE_FILE + " current-state.md Citations: /do never edits a citation in an instruction file, code, or a test", () => {
  const text = plain(rawSection(CURRENT_STATE, "## Citations"));
  expectText("current-state.md Citations", text, "never edits a citation in an instruction file, code, or a test");
});

test(CITE_FILE + " current-state.md defines an instruction file as CLAUDE.md, CLAUDE.local.md, AGENTS.md, rules, agent, or skill file", () => {
  const hits = blocks(CURRENT_STATE)
    .join("\n")
    .split("\n")
    .filter((b) => /instruction file/i.test(b) && /CLAUDE\.local\.md/.test(b));
  assert.ok(hits.length >= 1, "no definition of an instruction file");
  ["CLAUDE.md", "AGENTS.md", "rules", "agent", "skill"].forEach((word) => {
    assert.ok(hits.some((b) => b.indexOf(word) !== -1), "the instruction file definition must name: " + word);
  });
});

test(CITE_FILE + " current-state.md Citations: developer takes instruction files and code by a plan step with its approval and gates", () => {
  const text = plain(rawSection(CURRENT_STATE, "## Citations"));
  assert.ok(/\bdeveloper(?!-)[^.;]{0,80}instruction files?|instruction files?[^.;]{0,80}\bdeveloper(?!-)/i.test(text), "developer must be given the instruction files");
  assert.ok(/\bstep\b/i.test(text) && /approv/i.test(text) && /\bgates?\b/i.test(text), "the change is a plan step with approval and review gates");
});

test(CITE_FILE + " current-state.md Citations: /do re-points citations in other documents itself and shows each one", () => {
  const text = plain(rawSection(CURRENT_STATE, "## Citations"));
  assert.ok(/other documents/i.test(text), "the other documents are not named");
  assert.ok(/\bshows?\b/i.test(text), "/do must show each citation it changed");
});

test(CITE_FILE + " dispatch.md: the developer prompt carries the instruction-file citations to re-point", () => {
  const hits = raw("skills/do/references/dispatch.md")
    .split(/\r?\n/)
    .map(plain)
    .filter((l) => /citations? to re-point/i.test(l));
  assert.ok(hits.some((l) => /\bdeveloper\b/.test(l) && /instruction[- ]file/i.test(l)), "dispatch.md must give developer the instruction-file citations");
});

test(CITE_FILE + " assist-plugin-rule.md Removed or moved text: instruction files, code, and tests change by a plan step", () => {
  const line = raw("rules/assist-plugin-rule.md")
    .split(/\r?\n/)
    .find((l) => l.indexOf("- **Removed or moved text.**") === 0);
  assert.ok(line, "no Removed or moved text bullet");
  assert.ok(/instruction files?/i.test(plain(line)), "the bullet must name instruction files");
  assert.ok(/\bstep\b/i.test(plain(line)), "the bullet must name the plan step");
});

test(CITE_FILE + " SKILL.md Constraints: the citation write exception of /do leaves out instruction files", () => {
  const text = plain(rawSection("skills/do/SKILL.md", "## Constraints"));
  assert.ok(/instruction files?/i.test(text), "the write exceptions must bound the citation replacements by instruction files");
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] a citation no approved step covers stays and is a follow-up request, in Display or the Cleanup report, with no change of terminal state", () => {
  const text = plain(rawSection(CURRENT_STATE, "## Citations"));
  assert.ok(/follow-up request/i.test(text), "the follow-up request is not named");
  assert.ok(/\bDisplay\b/.test(text), "the Display reply is not named");
  assert.ok(/cleanup report/i.test(text), "the Cleanup report is not named");
  assert.ok(/no terminal/i.test(text), "the follow-up must change no terminal state");
});

test("[Citation in an instruction file | spec-current-state | FR-404, FR-412] SKILL.md Display lists an uncovered instruction-file citation with the requests", () => {
  const text = plain(rawSection("skills/do/SKILL.md", "## Display"));
  assert.ok(/instruction files?/i.test(text), "Display must name the instruction-file citations");
  assert.ok(/\bstep\b[^.;]{0,40}\bcover|\bcover[^.;]{0,40}\bstep\b/i.test(text), "Display must name the citations no step covers");
});

test(CITE_CLEANUP + " SKILL.md Cleanup leaves an instruction-file citation and lists it as a follow-up request", () => {
  const text = rawSection("skills/do/SKILL.md", "## Cleanup");
  const hits = sentences(text).filter((s) => /instruction files?/i.test(s));
  assert.ok(hits.some((s) => /\b(stays?|unchanged|never|not|follow-up)\b/i.test(s)), "Cleanup must leave the instruction-file citation");
  assert.ok(/follow-up request/i.test(plain(text)), "Cleanup must list the follow-up request");
});

test(CITE_CLEANUP + " current-state.md Finished task plans: the move follows the citation rule", () => {
  const text = rawSection(CURRENT_STATE, "## Finished task plans");
  assert.ok(/instruction files?|\]\(#citations\)/i.test(plain(text)), "the move must follow the citation rule");
});

test(CITE_CLEANUP + " SKILL.md Cleanup prints the report also for a plan move, a changed citation, a follow-up request, or a plan that stayed", () => {
  const conditions = sentences(rawSection("skills/do/SKILL.md", "## Cleanup")).filter(
    (s) => /print(s|ed)? (the |its )?(cleanup )?report/i.test(s) && /\b(when|if)\b/i.test(s) && /worktree/i.test(s)
  );
  assert.ok(conditions.length >= 1, "no print condition for the cleanup report");
  const triggers = [/PR file/i, /plan (was )?mov|move[^,;]{0,30}plan/i, /citation/i, /follow-up/i, /stay/i];
  assert.ok(
    conditions.some((s) => triggers.every((re) => re.test(s))),
    "the print condition must name a PR file, a plan move, a changed citation, a follow-up request, and a plan that stayed: " + conditions.join(" / ")
  );
});

test(CITE_CLEANUP + " SKILL.md Cleanup moves the finished plan at the start of step 4, before the report is printed, and has no step 7", () => {
  const lines = rawSection("skills/do/SKILL.md", "## Cleanup").split(/\r?\n/);
  const step4 = lines.find((l) => l.indexOf("4. ") === 0);
  assert.ok(step4, "no Cleanup step 4");
  const move = step4.indexOf("docs/task-plans/done/");
  const print = step4.indexOf("Print the cleanup report (");
  assert.ok(move !== -1, "step 4 must move the finished task plan: " + step4);
  assert.ok(print !== -1, "step 4 must print the cleanup report: " + step4);
  assert.ok(move < print, "the plan move must come before the report is printed");
  assert.ok(/citation/i.test(step4.slice(0, print)), "the move's citation changes must come before the report is printed");
  assert.ok(/whatever terminal/i.test(step4.slice(0, print)), "the move happens whatever terminal the run takes");
  assert.ok(!lines.some((l) => l.indexOf("7. ") === 0), "Cleanup step 7 must be removed");
});
