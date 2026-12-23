// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text contract tests for the wording of the approval-records change (release 1.18.1), task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Steps 3 to 5 as pinned by Step 6.
// Every user-facing line stops sending the user to the frozen DECISIONS.md and names a decision record instead.
//
// Sources: specs/spec-decisions-layout.md (Change Log 2026-12-23: Requirement: A severity-policy approval is a decision record,
// Scenarios New approval written as a decision file and Legacy project appends the approval), specs/spec-hooks-code-scan.md
// (Change Log 2026-12-23, Files that change with this entry), specs/spec-hooks-health-check.md (same), specs/spec-reviewer-machinery.md
// (Change Log 2026-12-23: Files that change with this entry; Requirement 24; node N of the flowchart),
// specs/spec-hooks-fsa-table-check.md (Files that change with this entry), docs/requirements/FR-NFR-harness-governance.md
// (FR-237, FR-244, FR-315, NFR-036), docs/requirements/FR-NFR-assist-plugin.md (NFR-047, FR-327). The specs carry no SPEC-NNN
// id, so each is cited by file name.
//
// Traceability format: [Scenario or line | spec file | FR/NFR ids].
//
// The files are prompt and policy text, so the tests read them as text and assert the binding strings. Lines are found by their
// text and never by line number, so an unrelated edit above them does not break a test. The behavior these lines describe is
// tested in tests/scripts/promote-rule-approval-records.test.js and tests/hooks/health-check-approval-records.test.js.
//
// Run: node --test tests/docs/approval-records-wording.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");

const POLICY = path.join(PLUGIN, "rules", "severity-policy.md");
const RULE = path.join(PLUGIN, "rules", "assist-plugin-rule.md");
const REGISTER = path.join(PLUGIN, "rules", "reviewer-checklists.md");
const PROTOCOL = path.join(PLUGIN, "skills", "do", "references", "review-protocol.md");
const RECORDS = path.join(PLUGIN, "skills", "do", "references", "decision-records.md");
const HEALTH_SKILL = path.join(PLUGIN, "skills", "health", "SKILL.md");
const RUNBOOK = path.join(PLUGIN, "docs", "PROMOTION_RUNBOOK.md");
const REPO_CLAUDE = path.join(REPO, "CLAUDE.md");
const FLOWCHART = path.join(REPO, "specs", "spec-reviewer-feedback-loop.mmd");

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function lines(file) {
  return read(file).split("\n");
}

function expectText(label, file, needle) {
  assert.ok(read(file).indexOf(needle) !== -1, label + " must contain: " + needle);
}

function lineWith(file, pattern) {
  const hit = lines(file).find((l) => pattern.test(l));
  assert.ok(hit, "no line of " + path.basename(file) + " matches " + pattern);
  return hit;
}

// The text of the level-2 section that starts at the heading line, up to the next level-2 heading outside a fenced block.
function section(file, heading) {
  const all = lines(file);
  const start = all.findIndex((l) => l.trim() === heading);
  assert.ok(start >= 0, path.basename(file) + " has no heading " + heading);
  let end = all.length;
  let fence = false;
  for (let i = start + 1; i < all.length; i += 1) {
    if (/^\s*```/.test(all[i])) {
      fence = !fence;
      continue;
    }
    if (!fence && /^## /.test(all[i])) {
      end = i;
      break;
    }
  }
  return all.slice(start, end).join("\n");
}

// ---------------------------------------------------------------------------
// rules/severity-policy.md (spec-reviewer-machinery.md Files that change; spec-decisions-layout.md)
// ---------------------------------------------------------------------------

test("[severity-policy.md Policy version | spec-reviewer-machinery.md Files that change with this entry | FR-237 | NFR-047] the version stays draft-4", () => {
  assert.ok(/^\*\*Policy version:\*\* draft-4$/m.test(read(POLICY)), "the Policy version line reads draft-4");
});

test("[severity-policy.md approval entry | spec-decisions-layout.md Requirement: A severity-policy approval is a decision record | FR-237 | FR-327] the approval is a decisions/ record with the file name, version line, and Approved by line", () => {
  const text = read(POLICY);
  assert.ok(text.indexOf("decisions/YYYYMMDD-NN-severity-policy-approved.md") !== -1, "the file name form");
  assert.ok(text.indexOf("Policy version: draft-N") !== -1, "the version line");
  assert.ok(text.indexOf("Approved by: user") !== -1, "the Approved by line");
  assert.ok(text.indexOf("plugins/assist-plugin/rules/severity-policy.md") !== -1, "the policy path");
});

test("[severity-policy.md exact heading | spec-reviewer-machinery.md Files that change with this entry | FR-237] the exact heading form and its regex stay", () => {
  const text = read(POLICY);
  assert.ok(/^## <YYYY-MM-DD>: Severity policy approved$/m.test(text), "the heading form in the fenced block");
  assert.ok(text.indexOf("^## [0-9]{4}-[0-9]{2}-[0-9]{2}: Severity policy approved$") !== -1, "the heading regex");
});

test("[severity-policy.md sentence on what a check treats as approved | spec-reviewer-machinery.md Files that change with this entry | FR-237 | NFR-036] it names both sources and per-record parsing", () => {
  const hit = lineWith(POLICY, /A check treats the policy as approved only when/);
  assert.ok(/decisions\//.test(hit) && /DECISIONS\.md/.test(hit), hit);
  assert.ok(/parsed on its own/.test(hit), "each text is parsed on its own: " + hit);
});

test("[severity-policy.md status paragraph | spec-reviewer-machinery.md Files that change with this entry | FR-237] the promotion check reads both sources and the user records the heading", () => {
  const hit = lineWith(POLICY, /^\*\*Status:\*\*/);
  assert.ok(/reads both `decisions\/` records and `DECISIONS\.md`/.test(hit), hit);
});

// ---------------------------------------------------------------------------
// rules/assist-plugin-rule.md
// ---------------------------------------------------------------------------

test("[assist-plugin-rule.md FR-315 rule | spec-reviewer-machinery.md Files that change with this entry | FR-315 | NFR-036] an unapproved checklist diff needs a decision record, written only by the user or the orchestrator", () => {
  expectText("the rules file", RULE, "is reported as unapproved unless the user approved it and a decision record holds the approval");
  expectText("the rules file", RULE, "No agent applies a checklist-change report on its own");
  expectText("the rules file", RULE, "The decision record is written only by the user or the orchestrator.");
  assert.ok(read(RULE).indexOf("and DECISIONS.md holds the entry") === -1, "the old wording is gone");
  assert.ok(read(RULE).indexOf("The DECISIONS.md entry is written only by the user.") === -1, "the old wording is gone");
});

test("[assist-plugin-rule.md reviewer-checklists checklist item | spec-reviewer-machinery.md Files that change with this entry | FR-315] it names a decision record in either source", () => {
  const hit = lineWith(RULE, /Reviewer checklists: a diff to `rules\/reviewer-checklists\.md`/);
  assert.ok(/decision record in either source/.test(hit), hit);
});

test("[assist-plugin-rule.md merge-blocked item | spec-reviewer-machinery.md Files that change with this entry | FR-315] it names both decisions/ and DECISIONS.md", () => {
  const hit = lineWith(RULE, /has no user approval or no decision record/);
  assert.ok(/`decisions\/`/.test(hit) && /`DECISIONS\.md`/.test(hit), hit);
});

test("[assist-plugin-rule.md write guard narrowing | spec-hooks-fsa-table-check.md Files that change with this entry | NFR-036 | FR-128] it needs a user decision recorded in a decision record, a decisions/ file or a DECISIONS.md entry", () => {
  expectText("the rules file", RULE, "needs a user decision recorded in a decision record (a `decisions/` file or a `DECISIONS.md` entry) before the JavaScript follows this section");
});

test("[assist-plugin-rule.md Governance profiles opt-out | spec-hooks-health-check.md Files that change with this entry | FR-244 | NFR-036] the opt-out is a decisions/ record whose heading names the profile, and the check reads both sources", () => {
  const hit = lineWith(RULE, /\*\*Opting out:\*\*/);
  assert.ok(/then records the decision as a `decisions\/` record/.test(hit), hit);
  assert.ok(/opt-out, disable, or off/.test(hit), hit);
  assert.ok(/reads both `decisions\/` and `DECISIONS\.md`/.test(hit), hit);
  assert.ok(!/add a `?DECISIONS\.md/i.test(hit), "the line no longer tells the user to add a DECISIONS.md entry: " + hit);
});

test("[assist-plugin-rule.md severity routing | spec-hooks-code-scan.md Body text this entry supersedes | FR-237] the policy is approved in a decision record", () => {
  const hit = lineWith(RULE, /A finding routes by severity and confidence under/);
  assert.ok(/approved in a decision record/.test(hit), hit);
});

test("[assist-plugin-rule.md promotion | spec-hooks-code-scan.md Files that change with this entry | FR-237 | NFR-047] the latest approval is read from decisions/ records and DECISIONS.md, each parsed on its own", () => {
  const hit = lineWith(RULE, /\*\*Promotion:\*\* only the user runs/);
  assert.ok(/decisions\/` records and `DECISIONS\.md`/.test(hit), hit);
  assert.ok(/each parsed on its own/.test(hit), hit);
});

// ---------------------------------------------------------------------------
// reviewer-checklists.md and review-protocol.md (exact strings)
// ---------------------------------------------------------------------------

const RECORD_PHRASE = "a decision record (a `decisions/` file once the layout is in effect, else a `DECISIONS.md` entry)";

test("[review-protocol.md | spec-reviewer-machinery.md Files that change with this entry | FR-315 | NFR-036] a register change needs the user's approval and a decision record, a decisions/ file once the layout is in effect, else a DECISIONS.md entry", () => {
  expectText("review-protocol.md", PROTOCOL, "A change to the register needs the user's approval and " + RECORD_PHRASE + "; no agent applies a checklist-change report.");
});

test("[reviewer-checklists.md | spec-reviewer-machinery.md Files that change with this entry | FR-315 | NFR-036] a register change is a user-approved edit and a decision record, a decisions/ file once the layout is in effect, else a DECISIONS.md entry", () => {
  expectText("reviewer-checklists.md", REGISTER, "a user-approved edit and " + RECORD_PHRASE + " (FR-315)");
});

// ---------------------------------------------------------------------------
// skills/health/SKILL.md and PROMOTION_RUNBOOK.md
// ---------------------------------------------------------------------------

test("[health SKILL.md governance paragraph | spec-hooks-health-check.md Files that change with this entry | FR-244] the undecided-profile finding names a decision record in decisions/ or DECISIONS.md", () => {
  const hit = lineWith(HEALTH_SKILL, /The governance-profile section is read-only/);
  assert.ok(/no decision record in `decisions\/` or `DECISIONS\.md`/.test(hit), hit);
});

test("[health SKILL.md findings table | spec-hooks-health-check.md Files that change with this entry | FR-244 | NFR-036] both profile rows tell the user to record a decisions/ record", () => {
  const off = lineWith(HEALTH_SKILL, /Governance profiles: a profile is off with no decision record/);
  assert.ok(/no decision record in either source/.test(off), off);
  assert.ok(/add a `decisions\/` record/.test(off), off);
  const local = lineWith(HEALTH_SKILL, /Governance profiles: `\.claude\/settings\.local\.json` turns off a profile/);
  assert.ok(/record the decision as a `decisions\/` record/.test(local), local);
  assert.ok(!/add a `?DECISIONS\.md/i.test(off + local), "no row tells the user to add a DECISIONS.md entry");
});

test("[PROMOTION_RUNBOOK.md | spec-hooks-code-scan.md Files that change with this entry | FR-237] check 1 names both sources and a fresh approval is a decisions/ record first", () => {
  const check = lineWith(RUNBOOK, /The severity policy is approved at its current version/);
  assert.ok(/`decisions\/` or `DECISIONS\.md`/.test(check), check);
  expectText("the runbook", RUNBOOK, "Record a fresh approval as a `decisions/` record first.");
});

// ---------------------------------------------------------------------------
// decision-records.md: the Severity-policy approval records section
// ---------------------------------------------------------------------------

const APPROVAL_SECTION = "## Severity-policy approval records";

test("[decision-records.md approval section | spec-decisions-layout.md Scenario: New approval written as a decision file | FR-237 | FR-327] the section names the file name, heading, version line, policy path, and Approved by line", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("decisions/YYYYMMDD-NN-severity-policy-approved.md") !== -1, "file name");
  assert.ok(text.indexOf("## YYYY-MM-DD: Severity policy approved") !== -1, "heading");
  assert.ok(text.indexOf("Policy version: draft-N") !== -1, "version line");
  assert.ok(text.indexOf("plugins/assist-plugin/rules/severity-policy.md") !== -1, "policy path");
  assert.ok(text.indexOf("Approved by: user") !== -1, "Approved by line");
});

test("[decision-records.md approval section | spec-decisions-layout.md Requirement: A severity-policy approval is a decision record | FR-237] /do writes the record only on the user's explicit approval", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(/explicitly approves/.test(text), "explicit approval");
  assert.ok(/writes none without that approval/i.test(text), "no record without approval");
});

test("[decision-records.md approval section | spec-decisions-layout.md Scenario: Legacy project appends the approval | FR-237 | NFR-047] the legacy case appends the same heading and body lines to DECISIONS.md with no Source line", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(/Legacy layout/.test(text), "a legacy-layout paragraph");
  const legacy = text.split("\n").find((l) => /^Legacy layout/.test(l));
  assert.ok(legacy, "the legacy paragraph is one line");
  assert.ok(/append/.test(legacy) && /`DECISIONS\.md`/.test(legacy), legacy);
  assert.ok(legacy.indexOf("## YYYY-MM-DD: Severity policy approved") !== -1, legacy);
  assert.ok(/Policy version: draft-N/.test(legacy) && /Approved by: user/.test(legacy), legacy);
  assert.ok(/no `Source:` line/.test(legacy), legacy);
});

test("[decision-records.md approval section | spec-decisions-layout.md Scenario: New approval written as a decision file | FR-237 | FR-327] the section holds the per-decision example block, with its fenced heading lines inside the section", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("# Severity policy approved") !== -1, "the example block heading is inside the section");
  assert.ok(text.indexOf("Source: decisions/") !== -1, "the example block Source line is inside the section");
  // This line follows the fenced "## " heading of the example block, so the section must run past that heading to hold it.
  assert.ok(text.indexOf("Policy version: draft-4") !== -1, "the example block body after its fenced heading is inside the section");
});

test("[decision-records.md structure | spec-decisions-layout.md | FR-327] the new section sits before the Root notes section and the Known-limitation records section stays whole", () => {
  const all = lines(RECORDS);
  const approval = all.findIndex((l) => l.trim() === APPROVAL_SECTION);
  const root = all.findIndex((l) => /^## Root notes/.test(l));
  const known = all.findIndex((l) => l.trim() === "## Known-limitation records");
  assert.ok(known >= 0 && approval > known && root > approval, "order: Known-limitation records, approval records, Root notes");
});

// ---------------------------------------------------------------------------
// Repository CLAUDE.md and the flowchart
// ---------------------------------------------------------------------------

test("[CLAUDE.md Keeping counts in sync | spec-hooks-fsa-table-check.md Files that change with this entry | NFR-036 | FR-128] the check-fsa-tables item needs a user decision recorded in a decision record, a decisions/ file or a DECISIONS.md entry", () => {
  const hit = lineWith(REPO_CLAUDE, /check-fsa-tables\.js --check` after editing a `## States` table/);
  assert.ok(/needs a user decision recorded in a decision record \(a `decisions\/` file or a `DECISIONS\.md` entry\) first/.test(hit), hit);
});

test("[spec-reviewer-feedback-loop.mmd node N | spec-reviewer-machinery.md Change Log 2026-12-23, Body text this entry supersedes | FR-315] node N names a decision record in either source", () => {
  const node = lineWith(FLOWCHART, /\bN\{/);
  assert.ok(/decision record/.test(node), node);
  assert.ok(/decisions\/ file/.test(node) && /DECISIONS\.md entry/.test(node), node);
});

// ---------------------------------------------------------------------------
// Writing standard: no em dash in the edited lines
// ---------------------------------------------------------------------------

test("[writing standard | rules/writing-standard.md | NFR-036] the edited markdown files hold no em dash", () => {
  [POLICY, REGISTER, PROTOCOL, RECORDS, HEALTH_SKILL, RUNBOOK].forEach((file) => {
    assert.ok(read(file).indexOf("—") === -1, path.basename(file) + " holds an em dash");
  });
});
