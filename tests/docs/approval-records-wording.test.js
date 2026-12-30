// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text contract tests for the wording of the approval-records change (release 1.18.1), task plan
// docs/task-plans/task-plan-approval-records-20261223-095410.md, Steps 3 to 5 as pinned by Step 6.
// Every user-facing line stops sending the user to the frozen DECISIONS.md and names a decision record instead.
// Updated by task plan docs/task-plans/task-plan-policy-readiness-edits-20261223-192712.md, Step 4b (release 1.18.2): the policy
// version rises to draft-5, the approval record carries the Policy sha256 and Catalog sha256 lines, and the wording tests at the
// end of this file pin the policy text, the catalog comments and values, the changelog note, and the six checklist files.
//
// Sources: specs/spec-decisions-layout.md (Change Log 2026-12-23: Requirement: A severity-policy approval is a decision record,
// Scenarios New approval written as a decision file and Legacy project appends the approval; Change Log 2026-12-23 (policy
// readiness): Files that change with this entry and MODIFIED Requirement: A severity-policy approval is a decision record),
// specs/spec-hooks-code-scan.md (Change Log 2026-12-23, Files that change with this entry), specs/spec-hooks-health-check.md
// (same), specs/spec-reviewer-machinery.md (Change Log 2026-12-23: Files that change with this entry; Requirement 24; node N of
// the flowchart; Change Log 2026-12-23 (policy readiness): Files that change with this entry), specs/spec-hooks-fsa-table-check.md
// (Files that change with this entry), docs/requirements/FR-NFR-harness-governance.md (FR-237, FR-244, FR-315, FR-371, NFR-036),
// docs/requirements/FR-NFR-assist-plugin.md (NFR-047, FR-327), and decisions/20261223-13 to -20 (the catalog values, the draft-5
// version, the never-edited-in-place rule, the checklist rewordings and Status lines, and the narrowed ranking comment). The specs
// carry no SPEC-NNN id, so each is cited by file name.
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
const CATALOG = path.join(PLUGIN, "rules", "severity-catalog.yaml");
const RULE = path.join(PLUGIN, "rules", "assist-plugin-rule.md");
const REGISTER = path.join(PLUGIN, "rules", "reviewer-checklists.md");
const PROTOCOL = path.join(PLUGIN, "skills", "do", "references", "review-protocol.md");
const RECORDS = path.join(PLUGIN, "skills", "do", "references", "decision-records.md");
const HEALTH_SKILL = path.join(PLUGIN, "skills", "health", "SKILL.md");
const RUNBOOK = path.join(PLUGIN, "docs", "PROMOTION_RUNBOOK.md");
const REPO_CLAUDE = path.join(REPO, "CLAUDE.md");
const CHANGELOG = path.join(REPO, "CHANGELOG.md");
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

test("[severity-policy.md Policy version | spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness) | FR-237 | NFR-047] the version is draft-6", () => {
  assert.ok(/^\*\*Policy version:\*\* draft-6$/m.test(read(POLICY)), "the Policy version line reads draft-6");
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
  assert.ok(text.indexOf("Policy version: draft-5") !== -1, "the example block body after its fenced heading is inside the section");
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

// ---------------------------------------------------------------------------
// Policy readiness (release 1.18.2): severity-policy.md
// Source: spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness), Files that change with this entry, rows for
// severity-policy.md :5, :15, :92, and the approval entry form; spec-reviewer-machinery.md, same Change Log, row for :90.
// ---------------------------------------------------------------------------

const READINESS = "spec-decisions-layout.md Change Log 2026-12-23 (policy readiness)";

test("[severity-policy.md Status | " + READINESS + " | FR-237 | NFR-047] the Status line holds the draft-6 history, the new repository-history sentence, and the sentence that the file states no approval", () => {
  const status = lineWith(POLICY, /^\*\*Status:\*\*/);
  assert.ok(status.indexOf("version draft-5 lowers seven catalog values and edits the policy wording, and version draft-6 adds the catalog entries DRQ-09 and DRQ-10") !== -1, status);
  assert.ok(status.indexOf("after the user records that heading for draft-6") !== -1, status);
  assert.ok(status.indexOf("In this plugin's repository, the user approved draft-1") !== -1, status);
  assert.ok(status.indexOf("\"2026-10-30: Severity policy approved\"") !== -1 && status.indexOf("draft-2 under \"2026-10-31: Severity policy approved\"") !== -1, status);
  assert.ok(status.indexOf("the D-14 entry (\"2026-11-25: Resolve evaluation-harness and reviewer-machinery follow-ups\") approved activating the catalog and is not an approval record") !== -1, status);
  assert.ok(status.indexOf("\"2026-11-25: Implement the evaluation harness (Group A) and reviewer machinery (Group B)\" settled that the catalog is this repo's own deterministic data file") !== -1, status);
  assert.ok(status.indexOf("Whether a version is approved is decided only by the `Severity policy approved` records in each project's `decisions/` and `DECISIONS.md`; this file does not state it.") !== -1, status);
  assert.ok(status.indexOf("reads both `decisions/` records and `DECISIONS.md`") !== -1, status);
});

test("[severity-policy.md Status | " + READINESS + " | FR-237 | NFR-047] the Status line holds none of the old approval-state wording", () => {
  const status = lineWith(POLICY, /^\*\*Status:\*\*/);
  ["records that heading for draft-4", "last approved version", "The user approved this policy", "re-approved the policy"].forEach((old) => {
    assert.ok(status.indexOf(old) === -1, "the Status line still holds: " + old);
  });
  assert.ok(!/draft-4 has no approval|version stays/.test(status), status);
});

test("[severity-policy.md approval paragraph | " + READINESS + " | FR-237 | NFR-047] the line holds the Policy-version-line reference, the never-edited-in-place rule, the first-to-carry-it definition, and the no-review sentence", () => {
  const hit = lineWith(POLICY, /A check treats the policy as approved only when/);
  ["the version on the Policy version line above", "never edited in place", "first to carry it", "gets no review"].forEach((phrase) => {
    assert.ok(hit.indexOf(phrase) !== -1, "the line lacks: " + phrase);
  });
  assert.ok(hit.indexOf("Any change to this file or to `rules/severity-catalog.yaml` in a release after a policy version first shipped raises the version") !== -1, hit);
  assert.ok(hit.indexOf("edits before a version first ships stay in it") !== -1, hit);
  assert.ok(hit.indexOf("every `rules/` edit made through a `/do` build step passes the OWASP for LLM gate") !== -1, hit);
  assert.ok(hit.indexOf("an edit made outside `/do` (a hand edit, a direct commit, a merged outside pull request, or a `/bump` release commit) gets no review, and only the hash lines of an approval record show it") !== -1, hit);
});

test("[severity-policy.md approval paragraph | " + READINESS + " | FR-237 | NFR-047] the line names no draft-N literal with a digit, and the old version reference and old raise sentence are gone", () => {
  const hit = lineWith(POLICY, /A check treats the policy as approved only when/);
  assert.ok(!/draft-[0-9]/.test(hit), "the line names a draft number: " + hit);
  assert.ok(hit.indexOf("(`draft-4` above)") === -1, "the old version reference remains");
  assert.ok(hit.indexOf("Editing this file after approval raises the version; the old approval then no longer covers it.") === -1, "the old raise sentence remains");
});

test("[severity-policy.md approval entry form | " + READINESS + " | FR-237 | FR-327] the entry form holds the Policy sha256 and Catalog sha256 lines after the Policy version line, and the sentence that /do computes and rechecks both", () => {
  const text = read(POLICY);
  const version = text.indexOf("`Policy version: draft-N`");
  const policyHash = text.indexOf("`Policy sha256: <policy-hash>`");
  const catalogHash = text.indexOf("`Catalog sha256: <catalog-hash>`");
  assert.ok(version !== -1 && policyHash !== -1 && catalogHash !== -1, "the form names the version line and both hash lines");
  assert.ok(version < policyHash && policyHash < catalogHash, "order: Policy version, Policy sha256, Catalog sha256");
  assert.ok(text.indexOf("`/do` computes both hashes and rechecks them just before it writes the record.") !== -1, "the compute and recheck sentence");
});

test("[severity-policy.md Severity catalog | " + READINESS + " | FR-237 | FR-327] the raise sentence holds the release condition and the old sentence is gone", () => {
  const raise = lineWith(POLICY, /^Changing a value, adding a rule, or removing one is a change to this policy\./);
  assert.ok(raise.indexOf("In a release after the current version first shipped, it raises the policy version (a released version is never edited in place) and needs the re-approval that FR-237 requires.") !== -1, raise);
  assert.ok(raise.indexOf("It raises the policy version and needs the re-approval that FR-237 requires.") === -1, "the old sentence remains");
});

// ---------------------------------------------------------------------------
// Policy readiness (release 1.18.2): severity-catalog.yaml comments and values
// Source: spec-decisions-layout.md (row for severity-catalog.yaml:6-7), spec-reviewer-machinery.md (row for :17-18), decisions/
// 20261223-13 and -16 (the seven values), decisions/20261223-20 (the narrowed ranking comment).
// ---------------------------------------------------------------------------

// The comment lines of the catalog as one text: the leading "#" removed and every run of white space made one space.
function catalogComments() {
  return lines(CATALOG)
    .filter((l) => /^\s*#/.test(l))
    .map((l) => l.replace(/^\s*#\s?/, ""))
    .join(" ")
    .replace(/\s+/g, " ");
}

test("[severity-catalog.yaml comment :6-7 | " + READINESS + " | FR-237 | NFR-047] the edit comment holds the release condition and the never-edited-in-place rule, and the old sentence is gone", () => {
  const comments = catalogComments();
  assert.ok(comments.indexOf("Editing this file in a release after the current policy version first shipped raises the policy version (a released version is never edited in place) and needs the re-approval entry that FR-237 requires.") !== -1, comments);
  assert.ok(comments.indexOf("Editing this file raises the policy version and needs the re-approval entry that FR-237 requires.") === -1, "the old sentence remains");
});

test("[severity-catalog.yaml comment :17-18 | spec-reviewer-machinery.md Change Log 2026-12-23 (policy readiness), Files that change with this entry | FR-306 | FR-371] the discard comment says a checklist review stops at its precheck and a finding outside any checklist keeps the reviewer's severity, and the old sentence is gone", () => {
  const comments = catalogComments();
  assert.ok(comments.indexOf("makes the reader discard the whole file; a review that uses a checklist then stops at its precheck before any reviewer runs, and a finding outside any checklist keeps the reviewer's severity as written.") !== -1, comments);
  assert.ok(comments.indexOf("the orchestrator then keeps each reviewer's severity as written") === -1, "the old sentence remains");
});

test("[severity-catalog.yaml ranking comment | decisions/20261223-13 | decisions/20261223-20 | FR-371] the ranking comment ranks a planning-document item one level below a HIGH code item of the same class and never above the code item of its class, and the old sentence is gone", () => {
  const comments = catalogComments();
  assert.ok(comments.indexOf("A planning-document item ranks one level below a HIGH code item of the same class and never above the code item of its class.") !== -1, comments);
  assert.ok(comments.indexOf("below the code item of the same class.") === -1, "the old ranking sentence remains");
});

test("[severity-catalog.yaml values | decisions/20261223-13 and -16 | FR-306 | FR-371] the catalog parses and SGS-01 to SGS-05, SGN-02, and SGP-01 read MEDIUM with their bases unchanged", () => {
  const severity = require(path.join(PLUGIN, "hooks", "lib", "severity.js"));
  const parsed = severity.parseCatalog(read(CATALOG));
  assert.ok(parsed, "rules/severity-catalog.yaml does not follow its own strict format");
  const expectedBasis = { "SGS-01": "CWE-306", "SGS-02": "CWE-862", "SGS-03": "CWE-20", "SGS-04": "CWE-312", "SGS-05": "CWE-636", "SGN-02": "CWE-295", "SGP-01": "CWE-359" };
  Object.keys(expectedBasis).forEach((id) => {
    const entry = severity.catalogEntry(parsed, id);
    assert.ok(entry, "no catalog entry for " + id);
    assert.strictEqual(entry.severity, "MEDIUM", id + " severity");
    assert.strictEqual(entry.basis, expectedBasis[id], id + " basis");
  });
});

// ---------------------------------------------------------------------------
// Policy readiness (release 1.18.2): decision-records.md, the Severity-policy approval records section
// Source: spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness), MODIFIED Requirement: A severity-policy approval is
// a decision record, and its "Traceability added" row.
// ---------------------------------------------------------------------------

test("[decision-records.md approval section | " + READINESS + " | FR-237 | FR-327] the section states the Policy sha256 and Catalog sha256 lines in the record form, the example block, and the legacy form", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("Policy sha256: <policy-hash>") !== -1 && text.indexOf("Catalog sha256: <catalog-hash>") !== -1, "the lines appear in the section");
  assert.ok(text.indexOf("`Policy sha256: <policy-hash>` and then `Catalog sha256: <catalog-hash>` follow it, each with its fixed prefix and the 64 characters and nothing else on the line.") !== -1, "the record form bullet");
  const legacy = text.split("\n").find((l) => /^Legacy layout/.test(l));
  assert.ok(legacy && legacy.indexOf("the `Policy sha256:` and `Catalog sha256:` lines") !== -1, "the legacy form: " + legacy);
  const exampleVersion = text.indexOf("Policy version: draft-5");
  const examplePolicy = text.indexOf("Policy sha256: <policy-hash>\nCatalog sha256: <catalog-hash>", exampleVersion);
  assert.ok(exampleVersion !== -1 && examplePolicy === exampleVersion + "Policy version: draft-5\n".length, "the example block holds the hash lines right after the version line");
});

test("[decision-records.md approval section | " + READINESS + " | FR-237 | FR-327] the approval-hash command is one node -e command with the double-quoted CLAUDE_PLUGIN_ROOT paths, and no sha256sum or Get-FileHash", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("The approval-hash command is one `node -e` command") !== -1, "the command is described as one node -e command");
  assert.ok(text.indexOf("\"${CLAUDE_PLUGIN_ROOT}/rules/severity-policy.md\"") !== -1, "the double-quoted policy path");
  assert.ok(text.indexOf("\"${CLAUDE_PLUGIN_ROOT}/rules/severity-catalog.yaml\"") !== -1, "the double-quoted catalog path");
  assert.ok(!/sha256sum|Get-FileHash/.test(text), "the section names sha256sum or Get-FileHash");
});

test("[decision-records.md approval section | " + READINESS + " | FR-237 | FR-327] the output check names two 64-character lowercase hexadecimal lines and a version token, and the question shows the path, version, and both hashes", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("prints exactly three lines: two lines of 64 lowercase hexadecimal characters, then a version token (one run of non-space characters)") !== -1, "the output check");
  assert.ok(text.indexOf("The question shows the policy file path, the version, and both hashes.") !== -1, "the question content");
});

test("[decision-records.md approval section | " + READINESS + " | FR-237 | FR-327] a failed first run asks no approval question, the second run follows before the write, and a changed or failed second run writes nothing and asks again", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("A failed first run asks no approval question") !== -1, "failed first run");
  assert.ok(text.indexOf("runs the command a second time just before the write") !== -1, "second run before the write");
  assert.ok(text.indexOf("writes nothing and asks again") !== -1, "writes nothing and asks again");
});

test("[decision-records.md approval section | " + READINESS + " | FR-237 | FR-327] the version and both hashes come only from the approval-hash command output, never from a file line, and the section no longer says /do reads the version line from the file", () => {
  const text = section(RECORDS, APPROVAL_SECTION);
  assert.ok(text.indexOf("takes that version and both hashes only from the output of that command") !== -1, "the source rule");
  assert.ok(text.indexOf("never from a file line, a subagent result, or a message") !== -1, "the never-from-a-file rule");
  assert.ok(!/reads the (`?Policy version`? )?version line/i.test(text), "the section still says /do reads the version line");
  assert.ok(!/reads the `?\*\*Policy version/i.test(text), "the section still says /do reads the Policy version line");
});

// ---------------------------------------------------------------------------
// Policy readiness (release 1.18.2): the changelog note
// Source: spec-decisions-layout.md, Change Log 2026-12-23 (policy readiness), row for CHANGELOG.md.
// ---------------------------------------------------------------------------

test("[CHANGELOG.md 1.18.2 | " + READINESS + " | FR-237 | NFR-047] the 1.18.2 section tells the user that approvals of draft-4 no longer match and to record an approval of draft-5", () => {
  const all = lines(CHANGELOG);
  const start = all.findIndex((l) => /^## \[1\.18\.2\]/.test(l));
  assert.ok(start >= 0, "CHANGELOG.md has no 1.18.2 heading");
  let end = all.length;
  for (let i = start + 1; i < all.length; i += 1) {
    if (/^## \[/.test(all[i])) {
      end = i;
      break;
    }
  }
  const body = all.slice(start, end).join("\n");
  assert.ok(body.indexOf("approvals of draft-4 no longer match; record an approval of draft-5") !== -1, body);
});

// ---------------------------------------------------------------------------
// Policy readiness (release 1.18.2): the six checklist files
// Source: decisions/20261223-19-policy-readiness-checklist-rewordings-and-status-lines.md (the Status openings and the six
// reworded Check and Evidence cells), decisions/20261223-10 (the spec-reviewer-machinery.md Requirement 1 table stays initial
// content), spec-reviewer-machinery.md Change Log 2026-12-23 (policy readiness), Requirement 1 note.
// ---------------------------------------------------------------------------

const DECISION19 = "decisions/20261223-19";
const RULES_DIR = path.join(PLUGIN, "rules");
const CHECKLIST_FILES = [
  "code-review-checklist.md",
  "document-checklist-requirements.md",
  "document-checklist-spec.md",
  "document-checklist-task-plan.md",
  "document-checklist-signals.md",
];

const STATUS_TAIL = "the content ships and runs at the review gates. A change needs a user-approved edit and a decision record (FR-315); adding or removing an item also changes the severity catalog, which raises the severity-policy version (FR-371, decisions/20261223-17).";

function statusLine(file) {
  return lineWith(path.join(RULES_DIR, file), /^\*\*Status:\*\*/);
}

CHECKLIST_FILES.forEach((file) => {
  test("[" + file + " Status | " + DECISION19 + " | FR-315 | FR-371] the Status line opens 'Live under FR-315' with the severity-catalog sentence, keeps its Source and Traces sentences, and states no approval", () => {
    const status = statusLine(file);
    assert.ok(status.indexOf("**Status:** Live under FR-315: " + STATUS_TAIL) === 0, status);
    assert.ok(status.indexOf("Source: `specs/spec-reviewer-machinery.md`") !== -1, "the Source sentence stays: " + status);
    assert.ok(status.indexOf("Traces to FR-") !== -1, "the Traces sentence stays: " + status);
    assert.ok(!/approved/.test(status.replace(/user-approved/g, "")), "the Status line states an approval: " + status);
  });
});

test("[reviewer-checklists.md Status | " + DECISION19 + " | FR-315 | FR-371 | FR-351 | FR-354 | FR-361] the Status line names the Group B decision record, carries the same opening and sentence, adds FR-351, FR-354, and FR-361 to its Traces, and states no other approval", () => {
  const status = statusLine("reviewer-checklists.md");
  const opening = "**Status:** Live under FR-315 (Group B approved in decisions/20261126-01-approve-group-b-reviewer-machinery-unblock-track-b-for-merge.md): " + STATUS_TAIL;
  assert.ok(status.indexOf(opening) === 0, status);
  assert.ok(status.indexOf("Source: `specs/spec-reviewer-machinery.md`") !== -1, "the Source sentence stays: " + status);
  const traces = status.slice(status.indexOf("Traces to"));
  ["FR-351", "FR-354", "FR-361"].forEach((id) => assert.ok(traces.indexOf(id) !== -1, "the Traces sentence lacks " + id + ": " + traces));
  assert.ok(!/approved/.test(status.replace(/user-approved/g, "").replace("Group B approved in decisions/20261126-01-approve-group-b-reviewer-machinery-unblock-track-b-for-merge.md", "")), "the Status line states another approval: " + status);
});

// A row of a checklist table as its trimmed cells, taken from the line that opens with the identifier.
function rowCells(file, id) {
  const line = lines(path.join(RULES_DIR, file)).find((l) => l.indexOf("| " + id + " |") === 0);
  assert.ok(line, file + " has no row for " + id);
  assert.ok(line.indexOf("\\|") === -1, id + " holds an escaped pipe, which breaks the identifier lookup: " + line);
  return line.split("|").slice(1, -1).map((c) => c.trim());
}

// The reworded cells: file, id, whether the table has a Lane column, the Check cell, the Evidence cell, and the Applies-to cell.
const REWORDED = [
  ["reviewer-checklists.md", "DD-05", true, "Identifiers match ASCII-only classes, and URLs pass a safe-URL check, including userinfo and look-alike host forms; a project with no safe-URL check is itself the finding", "The check at file:line, or the URL handling at file:line that has none", "code"],
  ["reviewer-checklists.md", "DD-08", true, "A schema change declares its lock limit, and its revision does not collide with another migration in the tree on the same revision sequence", "The declaration at file:line and the migration list", "code, config"],
  ["reviewer-checklists.md", "AS-04", true, "The author of a control change is not its only approver: the plan's User Decisions or a decision record names the user's approval, and a review verdict is recorded with Writer: orchestrator", "The User Decisions line or the decision record", "config, planning document"],
  ["reviewer-checklists.md", "TI-06", true, "A count or list stated in prose matches the items it counts", "The count compared with the items", "planning document"],
  ["code-review-checklist.md", "CR-09", false, "Changed behavior has a test, or the report states why none applies; whether the test matches the claimed behavior is TI-05", "The test at file:line or the stated reason", "code, test"],
  ["document-checklist-requirements.md", "DRQ-01", false, "Each requirement has one unique identifier; each FR and NFR states its obligation with an RFC 2119 keyword (MUST, MUST NOT, SHALL, SHALL NOT, SHOULD, SHOULD NOT, or MAY), and each BR and UR states one need", "The identifier and statement read", "planning document"],
];

REWORDED.forEach((r) => {
  test("[" + r[0] + " " + r[1] + " | " + DECISION19 + " | FR-315 | FR-371] the Check and Evidence cells read as reworded, the id stays, and the Applies-to value is unchanged", () => {
    const cells = rowCells(r[0], r[1]);
    const expected = r[2] ? [r[1], null, r[3], r[4], r[5]] : [r[1], r[3], r[4], r[5]];
    assert.strictEqual(cells.length, expected.length, r[1] + " cell count: " + JSON.stringify(cells));
    expected.forEach((cell, i) => {
      if (cell !== null) assert.strictEqual(cells[i], cell, r[1] + " cell " + i);
    });
    if (r[2]) assert.ok(/^(defect-depth|test-integrity|architecture-safety)$/.test(cells[1]), r[1] + " lane cell: " + cells[1]);
  });
});

test("[six checklist files | " + DECISION19 + " | FR-315 | NFR-036] none of the six checklist files holds an em dash", () => {
  ["reviewer-checklists.md"].concat(CHECKLIST_FILES).forEach((file) => {
    assert.ok(read(path.join(RULES_DIR, file)).indexOf("—") === -1, file + " holds an em dash");
  });
});
