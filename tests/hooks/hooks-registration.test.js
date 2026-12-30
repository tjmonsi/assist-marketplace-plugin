// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the hook registration file, release 1.12.0 plus the pr-post-ask follow-up, the
// harness-governance Tranche 1, Tranche 2, Tranche 3, and Tranche 4 hooks, and the 1.19.0 consistency-check-only hook
// (plugins/assist-plugin/hooks/hooks.json).
//
// Sources: specs/spec-hooks-platform.md (Requirement: Hook registration, registration table
// and Scenarios "Registration count" and "Timeouts"; Change Log 2026-10-16, Requirement: Hook
// registration, Scenarios "Documentation guard matcher" and "Count unchanged"; Change Log 2026-10-22,
// Requirement: Hook registration, Scenarios "Registration count after the ask hook" and "Timeouts with the ask
// hook") and docs/requirements/FR-NFR-assist-plugin.md (FR-086, FR-094,
// FR-206, NFR-007). Task plan steps 29 (1.12.0) and 22 (pr-post-ask follow-up).
// Harness governance Tranche 1: docs/requirements/FR-NFR-harness-governance.md (FR-214 PR verdict guard,
// FR-242 confirmation-recording hook, NFR-035 timeout and ES5 entry); docs/task-plans/task-plan-harness-governance-20261028-0759.md,
// Steps 3 and 4.
// Harness governance Tranche 2: spec-hooks-platform.md (Change Log 2026-11-06); FR-223 (fsa-write-bar on Bash),
// FR-224 (audit-log), FR-221 (gate-evidence on PostToolUse and PostToolUseFailure), FR-219 (goal-guard); task plan
// Steps 12, 15, 17, and 19.
// Harness governance Tranche 3: spec-hooks-platform.md (Change Log 2026-11-06 (Tranche 3), rows 24 to 27 of the
// registration table); FR-230 (data-access-log), FR-233 (phi-outbound-guard), FR-246 (ferpa-disclosure-guard),
// FR-247 (purpose-capture), FR-086 (the count: 27 commands from 20 scripts).
// Harness governance Tranche 4: spec-hooks-platform.md (Change Log 2026-11-13 (Tranche 4), Requirement: Hook registration,
// row 28 and the Scenarios "Registration count after Tranche 4" and "Timeouts with the Tranche 4 hook"); FR-220
// (code-scan), FR-086 (the count: 28 commands from 21 scripts), NFR-029 (the timeout for the per-write budget), NFR-035;
// task plan Step 35.
// Release 1.19.0: specs/spec-hooks-bash-guards.md (Change Log 2026-12-30), FR-384, FR-385, NFR-052
// (consistency-check-only, PreToolUse Bash, timeout 5: 29 commands from 22 scripts);
// docs/task-plans/task-plan-review-gate-consistency-20261230-0626.md, Steps 4 and 5.
//
// Traceability format: [Scenario title | spec section | FR/NFR ids]. The specs use named
// requirement blocks and carry no SPEC-NNN id, so none is cited.
//
// The registration table after 1.19.0 (29 command entries from 22 scripts; row 29 is new):
//   event        matcher                                   script                    timeout
//   PreToolUse   Bash                                      sa-mermaid-only           5
//   PreToolUse   Bash                                      consistency-check-only    5   (row 29)
//   PreToolUse   Bash|PowerShell                           doc-cli-guard             5
//   PreToolUse   Bash|PowerShell                           commit-attribution-guard  5
//   PreToolUse   Bash|PowerShell                           pr-post-ask               5   (row 16, after doc-cli-guard)
//   PreToolUse   Bash|PowerShell                           pr-verdict-guard          5   (row 17, after pr-post-ask)
//   PreToolUse   Agent                                     injection-filter          5
//   PreToolUse   Write|Edit|MultiEdit|NotebookEdit         prose-gate                5
//   PreToolUse   Write|Edit|MultiEdit|NotebookEdit         fsa-write-bar             5
//   PreToolUse   Write|Edit|MultiEdit                      code-scan                 5   (row 28)
//   PreToolUse   Bash                                      fsa-write-bar             5   (row 19, the shell write path)
//   PreToolUse   Read|Grep|Glob|Write|Edit|MultiEdit|NotebookEdit  data-access-log   5   (row 24)
//   PreToolUse   WebFetch|Bash|PowerShell                  phi-outbound-guard        5   (row 25)
//   PreToolUse   WebFetch|Bash|PowerShell                  ferpa-disclosure-guard    5   (row 26, after phi-outbound-guard)
//   PostToolUse  .*                                        injection-filter          5
//   PostToolUse  .*                                        audit-log                 5   (row 20)
//   PostToolUse  Bash                                      gate-evidence             5   (row 21)
//   PostToolUse  WebFetch|WebSearch|mcp__.*                goal-guard                5   (row 22)
//   PostToolUse  Write|Edit|MultiEdit|NotebookEdit         prose-advisor             5
//   PostToolUse  Agent                                     fsa-log                   5
//   PostToolUse  SubagentHandback                          fsa-log                   5
//   PostToolUseFailure  Bash                               gate-evidence             5   (row 23)
//   UserPromptSubmit  (none)                               injection-filter          5
//   UserPromptSubmit  (none)                               confirmation-record       5   (row 18)
//   UserPromptSubmit  (none)                               purpose-capture           5   (row 27)
//   SessionStart startup|resume                            health-check --session-start  10
//   SessionStart startup|resume|clear|compact              writing-context           5
//   SubagentStart .*                                       writing-context           5
//   SubagentStop .*                                        fsa-log                   5
//
// The Scenario "Count holds until the hook is built" (15 entries from 10 scripts), the 16-entry
// count of the pr-post-ask follow-up, the 18-entry count of Tranche 1, the 23-entry count of
// Tranche 2, the 27-entry count of Tranche 3, and the 28-entry count of Tranche 4 no longer apply and have no test.
//
// Run: node --test tests/hooks/hooks-registration.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const HOOKS_JSON = path.join(REPO, "plugins", "assist-plugin", "hooks", "hooks.json");

const config = JSON.parse(fs.readFileSync(HOOKS_JSON, "utf8"));

// Flatten to one record per command entry: {event, matcher, script, args, timeout, type, command}.
function entries() {
  const out = [];
  Object.keys(config.hooks).forEach((event) => {
    config.hooks[event].forEach((group) => {
      (group.hooks || []).forEach((h) => {
        const m = /\/hooks\/([a-z-]+)\.js"(?:\s+(.*))?$/.exec(String(h.command));
        out.push({
          event: event,
          matcher: group.matcher === undefined ? null : group.matcher,
          script: m ? m[1] : null,
          args: m && m[2] ? m[2] : null,
          timeout: h.timeout,
          type: h.type,
          command: h.command,
        });
      });
    });
  });
  return out;
}

const ALL = entries();
const COMMANDS = ALL.filter((e) => e.type === "command");

const WRITE_TOOLS = "Write|Edit|MultiEdit|NotebookEdit";
const ACCESS_TOOLS = "Read|Grep|Glob|Write|Edit|MultiEdit|NotebookEdit";
const OUTBOUND_TOOLS = "WebFetch|Bash|PowerShell";
const SCAN_TOOLS = "Write|Edit|MultiEdit";

const EXPECTED = [
  ["PreToolUse", "Bash", "sa-mermaid-only", null, 5],
  ["PreToolUse", "Bash", "consistency-check-only", null, 5],
  ["PreToolUse", "Bash|PowerShell", "doc-cli-guard", null, 5],
  ["PreToolUse", "Bash|PowerShell", "commit-attribution-guard", null, 5],
  ["PreToolUse", "Bash|PowerShell", "pr-post-ask", null, 5],
  ["PreToolUse", "Bash|PowerShell", "pr-verdict-guard", null, 5],
  ["PreToolUse", "Agent", "injection-filter", null, 5],
  ["PreToolUse", WRITE_TOOLS, "prose-gate", null, 5],
  ["PreToolUse", WRITE_TOOLS, "fsa-write-bar", null, 5],
  ["PreToolUse", SCAN_TOOLS, "code-scan", null, 5],
  ["PreToolUse", "Bash", "fsa-write-bar", null, 5],
  ["PreToolUse", ACCESS_TOOLS, "data-access-log", null, 5],
  ["PreToolUse", OUTBOUND_TOOLS, "phi-outbound-guard", null, 5],
  ["PreToolUse", OUTBOUND_TOOLS, "ferpa-disclosure-guard", null, 5],
  ["PostToolUse", ".*", "injection-filter", null, 5],
  ["PostToolUse", ".*", "audit-log", null, 5],
  ["PostToolUse", "Bash", "gate-evidence", null, 5],
  ["PostToolUse", "WebFetch|WebSearch|mcp__.*", "goal-guard", null, 5],
  ["PostToolUse", WRITE_TOOLS, "prose-advisor", null, 5],
  ["PostToolUse", "Agent", "fsa-log", null, 5],
  ["PostToolUse", "SubagentHandback", "fsa-log", null, 5],
  ["PostToolUseFailure", "Bash", "gate-evidence", null, 5],
  ["UserPromptSubmit", null, "injection-filter", null, 5],
  ["UserPromptSubmit", null, "confirmation-record", null, 5],
  ["UserPromptSubmit", null, "purpose-capture", null, 5],
  ["SessionStart", "startup|resume", "health-check", "--session-start", 10],
  ["SessionStart", "startup|resume|clear|compact", "writing-context", null, 5],
  ["SubagentStart", ".*", "writing-context", null, 5],
  ["SubagentStop", ".*", "fsa-log", null, 5],
];

function key(row) {
  return row.join("\u0001");
}

// The PreToolUse group (matcher and hooks array) that holds the command of a script.
function preToolUseGroupOf(script) {
  return config.hooks.PreToolUse.find((group) =>
    (group.hooks || []).some((h) => new RegExp("/hooks/" + script + "\\.js\"").test(String(h.command)))
  );
}

function scriptsOfGroup(group) {
  return (group.hooks || []).map((h) => {
    const m = /\/hooks\/([a-z-]+)\.js"/.exec(String(h.command));
    return m ? m[1] : null;
  });
}

// ---------------------------------------------------------------------------
// Documentation guard matcher
// ---------------------------------------------------------------------------

test("the PreToolUse entry that runs doc-cli-guard.js sits in a group with matcher Bash|PowerShell", () => {
  // [Scenario: Documentation guard matcher | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-16) | FR-094 | FR-086]
  const pre = ALL.filter((e) => e.event === "PreToolUse" && e.script === "doc-cli-guard");
  assert.strictEqual(pre.length, 1, "exactly one PreToolUse entry runs doc-cli-guard.js");
  assert.strictEqual(pre[0].matcher, "Bash|PowerShell");
});

test("doc-cli-guard.js is registered once in the whole file and in no Bash-only group", () => {
  // Negative: the old Bash-only registration is gone. [Scenario: Documentation guard matcher | same requirement | FR-094]
  const all = ALL.filter((e) => e.script === "doc-cli-guard");
  assert.strictEqual(all.length, 1);
  assert.notStrictEqual(all[0].matcher, "Bash");
});

test("the entry that runs sa-mermaid-only.js sits in a group whose matcher is Bash", () => {
  // solutions-architect declares no PowerShell tool. [Scenario: Documentation guard matcher (AND clause) | spec-hooks-platform.md "Hook registration" | FR-094 | FR-093]
  const sa = ALL.filter((e) => e.script === "sa-mermaid-only");
  assert.strictEqual(sa.length, 1);
  assert.strictEqual(sa[0].event, "PreToolUse");
  assert.strictEqual(sa[0].matcher, "Bash");
});

test("the PostToolUse matcher .* still delivers PowerShell results to injection-filter", () => {
  // No registration change is needed for the filter. [Requirement: Hook registration | spec-hooks-platform.md (Change Log 2026-10-16) | FR-099 | FR-094]
  const post = ALL.filter((e) => e.event === "PostToolUse" && e.script === "injection-filter");
  assert.strictEqual(post.length, 1);
  assert.strictEqual(post[0].matcher, ".*");
});

// ---------------------------------------------------------------------------
// The consistency-check-only hook (FR-384, FR-385, NFR-052)
// ---------------------------------------------------------------------------

test("[Requirement: Consistency-check command allowlist | spec-hooks-bash-guards.md (Change Log 2026-12-30) | FR-385 | NFR-052] consistency-check-only.js is registered once, under PreToolUse, for Bash, with timeout 5", () => {
  const all = ALL.filter((e) => e.script === "consistency-check-only");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "PreToolUse");
  assert.strictEqual(all[0].matcher, "Bash");
  assert.strictEqual(all[0].args, null, "no extra argument");
  assert.strictEqual(all[0].type, "command");
  assert.strictEqual(all[0].timeout, 5);
  assert.strictEqual(
    all[0].command,
    'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/consistency-check-only.js"'
  );
});

// ---------------------------------------------------------------------------
// The pr-post-ask hook
// ---------------------------------------------------------------------------

test("the PreToolUse entry that runs pr-post-ask.js sits in a group whose matcher is Bash|PowerShell", () => {
  // [Scenario: Registration count after the ask hook (AND clause) | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206 | NFR-007]
  const pre = ALL.filter((e) => e.event === "PreToolUse" && e.script === "pr-post-ask");
  assert.strictEqual(pre.length, 1, "exactly one PreToolUse entry runs pr-post-ask.js");
  assert.strictEqual(pre[0].matcher, "Bash|PowerShell");
});

test("pr-post-ask.js is registered once in the whole file, under PreToolUse only, in no Bash-only group", () => {
  // Negative: one registration, no other event, and not the sa-mermaid-only Bash group. [Scenario: Registration count after the ask hook | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206]
  const all = ALL.filter((e) => e.script === "pr-post-ask");
  assert.strictEqual(all.length, 1);
  assert.strictEqual(all[0].event, "PreToolUse");
  assert.notStrictEqual(all[0].matcher, "Bash");
  assert.strictEqual(all[0].args, null, "no extra argument");
});

test("pr-post-ask.js joins the Bash|PowerShell group of doc-cli-guard and commit-attribution-guard, after doc-cli-guard", () => {
  // [Requirement: Hook registration, row 16 placement | spec-hooks-platform.md (Change Log 2026-10-22) | FR-086 FR-206]
  const group = preToolUseGroupOf("pr-post-ask");
  assert.ok(group, "a PreToolUse group holds pr-post-ask.js");
  assert.strictEqual(group.matcher, "Bash|PowerShell");
  const scripts = scriptsOfGroup(group);
  assert.ok(scripts.indexOf("doc-cli-guard") !== -1, "the group holds doc-cli-guard");
  assert.ok(scripts.indexOf("commit-attribution-guard") !== -1, "the group holds commit-attribution-guard");
  assert.ok(scripts.indexOf("pr-post-ask") > scripts.indexOf("doc-cli-guard"), "pr-post-ask follows doc-cli-guard");
  assert.strictEqual(scripts.filter((s) => s === "pr-post-ask").length, 1);
  assert.strictEqual(group, preToolUseGroupOf("doc-cli-guard"), "one group for both");
});

test("every entry that runs pr-post-ask.js has the standard command form and timeout 5", () => {
  // [Scenario: Timeouts with the ask hook | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 NFR-007]
  const e = COMMANDS.filter((x) => x.script === "pr-post-ask");
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].type, "command");
  assert.strictEqual(e[0].timeout, 5);
  assert.strictEqual(
    e[0].command,
    'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/pr-post-ask.js"'
  );
});

// ---------------------------------------------------------------------------
// The pr-verdict-guard hook (FR-214)
// ---------------------------------------------------------------------------

test("[FR-214 | NFR-035] pr-verdict-guard.js is registered once, under PreToolUse, in a group whose matcher is Bash|PowerShell", () => {
  const all = ALL.filter((e) => e.script === "pr-verdict-guard");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "PreToolUse");
  assert.strictEqual(all[0].matcher, "Bash|PowerShell");
  assert.strictEqual(all[0].args, null, "no extra argument");
});

test("[FR-214 | PN-5] pr-verdict-guard.js joins the Bash|PowerShell group after pr-post-ask, and pr-post-ask stays registered", () => {
  // The guard is additive: pr-post-ask keeps its entry and its place. A deny from the guard wins over the ask.
  const group = preToolUseGroupOf("pr-verdict-guard");
  assert.ok(group, "a PreToolUse group holds pr-verdict-guard.js");
  assert.strictEqual(group.matcher, "Bash|PowerShell");
  const scripts = scriptsOfGroup(group);
  assert.ok(scripts.indexOf("pr-post-ask") !== -1, "pr-post-ask is still in the group");
  assert.ok(scripts.indexOf("pr-verdict-guard") > scripts.indexOf("pr-post-ask"), "pr-verdict-guard follows pr-post-ask");
  assert.strictEqual(scripts.filter((s) => s === "pr-verdict-guard").length, 1);
  assert.strictEqual(group, preToolUseGroupOf("pr-post-ask"), "one group for both");
});

test("[FR-214 | NFR-035] every entry that runs pr-verdict-guard.js has the standard command form and timeout 5", () => {
  const e = COMMANDS.filter((x) => x.script === "pr-verdict-guard");
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].type, "command");
  assert.strictEqual(e[0].timeout, 5);
  assert.strictEqual(
    e[0].command,
    'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/pr-verdict-guard.js"'
  );
});

// ---------------------------------------------------------------------------
// The confirmation-record hook (FR-242)
// ---------------------------------------------------------------------------

test("[FR-242 | NFR-035] confirmation-record.js is registered once, under UserPromptSubmit, with no matcher", () => {
  const all = ALL.filter((e) => e.script === "confirmation-record");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "UserPromptSubmit");
  assert.strictEqual(all[0].matcher, null, "UserPromptSubmit takes no matcher");
  assert.strictEqual(all[0].args, null, "no extra argument");
});

test("[FR-242 | NFR-035] every entry that runs confirmation-record.js has the standard command form and an explicit timeout of 5", () => {
  const e = COMMANDS.filter((x) => x.script === "confirmation-record");
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].type, "command");
  assert.strictEqual(e[0].timeout, 5);
  assert.strictEqual(
    e[0].command,
    'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/confirmation-record.js"'
  );
});

test("[FR-242 | FR-247] UserPromptSubmit holds injection-filter, confirmation-record, and purpose-capture, and nothing else", () => {
  const scripts = ALL.filter((e) => e.event === "UserPromptSubmit").map((e) => e.script).sort();
  assert.deepStrictEqual(scripts, ["confirmation-record", "injection-filter", "purpose-capture"]);
});

test("[FR-242 | FR-245] no hook is registered for the confirmation store under a tool matcher (the store is written by fs from the UserPromptSubmit hook only)", () => {
  const recorders = ALL.filter((e) => e.script === "confirmation-record");
  recorders.forEach((e) => assert.strictEqual(e.event, "UserPromptSubmit"));
});

// ---------------------------------------------------------------------------
// The Tranche 3 hooks (FR-230, FR-233, FR-246, FR-247)
// ---------------------------------------------------------------------------

test("[FR-230 | NFR-035] data-access-log.js is registered once, under PreToolUse, with the read and write tool matcher and no argument", () => {
  const all = ALL.filter((e) => e.script === "data-access-log");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "PreToolUse");
  assert.strictEqual(all[0].matcher, ACCESS_TOOLS);
  assert.strictEqual(all[0].args, null, "no extra argument");
});

test("[FR-233 | FR-246 | NFR-035] phi-outbound-guard.js and ferpa-disclosure-guard.js are each registered once, under PreToolUse, for WebFetch|Bash|PowerShell", () => {
  ["phi-outbound-guard", "ferpa-disclosure-guard"].forEach((script) => {
    const all = ALL.filter((e) => e.script === script);
    assert.strictEqual(all.length, 1, script + ": exactly one registration");
    assert.strictEqual(all[0].event, "PreToolUse", script);
    assert.strictEqual(all[0].matcher, OUTBOUND_TOOLS, script);
    assert.strictEqual(all[0].args, null, script + ": no extra argument");
  });
});

test("[FR-233 | FR-246] ferpa-disclosure-guard.js shares one group with phi-outbound-guard and follows it", () => {
  const group = preToolUseGroupOf("ferpa-disclosure-guard");
  assert.ok(group, "a PreToolUse group holds ferpa-disclosure-guard.js");
  assert.strictEqual(group, preToolUseGroupOf("phi-outbound-guard"), "one group for both");
  const scripts = scriptsOfGroup(group);
  assert.ok(scripts.indexOf("phi-outbound-guard") !== -1, "the group holds phi-outbound-guard");
  assert.ok(scripts.indexOf("ferpa-disclosure-guard") > scripts.indexOf("phi-outbound-guard"), "ferpa-disclosure-guard follows phi-outbound-guard");
});

test("[FR-247 | NFR-035] purpose-capture.js is registered once, under UserPromptSubmit, with no matcher and no argument", () => {
  const all = ALL.filter((e) => e.script === "purpose-capture");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "UserPromptSubmit");
  assert.strictEqual(all[0].matcher, null, "UserPromptSubmit takes no matcher");
  assert.strictEqual(all[0].args, null, "no extra argument");
});

["data-access-log", "phi-outbound-guard", "ferpa-disclosure-guard", "purpose-capture"].forEach((script) => {
  test("[FR-086 | NFR-035] the entry that runs " + script + ".js has the standard command form and timeout 5", () => {
    const e = COMMANDS.filter((x) => x.script === script);
    assert.strictEqual(e.length, 1);
    assert.strictEqual(e[0].type, "command");
    assert.strictEqual(e[0].timeout, 5);
    assert.strictEqual(
      e[0].command,
      'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/' + script + '.js"'
    );
  });
});

// ---------------------------------------------------------------------------
// The Tranche 4 hook (FR-220)
// ---------------------------------------------------------------------------

test("[Scenario: Registration count after Tranche 4 | spec-hooks-platform.md Change Log 2026-11-13 (Tranche 4), Requirement: Hook registration | FR-220 | FR-086 | NFR-035] code-scan.js is registered once, under PreToolUse, with the matcher Write|Edit|MultiEdit and no argument", () => {
  const all = ALL.filter((e) => e.script === "code-scan");
  assert.strictEqual(all.length, 1, "exactly one registration");
  assert.strictEqual(all[0].event, "PreToolUse");
  assert.strictEqual(all[0].matcher, SCAN_TOOLS);
  assert.strictEqual(all[0].args, null, "no extra argument");
});

test("[Scenario: Registration count after Tranche 4 | spec-hooks-platform.md Change Log 2026-11-13 (Tranche 4) | FR-220 | NFR-029] code-scan.js does not register for NotebookEdit or for any non-write tool (a notebook cell is not a code file write)", () => {
  const entry = ALL.filter((e) => e.script === "code-scan")[0];
  const tools = entry.matcher.split("|");
  assert.deepStrictEqual(tools, ["Write", "Edit", "MultiEdit"]);
  assert.ok(tools.indexOf("NotebookEdit") === -1);
});

test("[Scenario: Timeouts with the Tranche 4 hook | spec-hooks-platform.md Change Log 2026-11-13 (Tranche 4) | FR-086 | NFR-029 | NFR-035] the entry that runs code-scan.js has the standard command form and an explicit timeout of 5", () => {
  const e = COMMANDS.filter((x) => x.script === "code-scan");
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].type, "command");
  assert.strictEqual(e[0].timeout, 5);
  assert.strictEqual(
    e[0].command,
    'cd "${CLAUDE_PLUGIN_ROOT}" 2>/dev/null || true; node "${CLAUDE_PLUGIN_ROOT}/hooks/code-scan.js"'
  );
});

// ---------------------------------------------------------------------------
// Count, scripts, timeouts
// ---------------------------------------------------------------------------

test("hooks.json parses and holds exactly 29 entries whose type is command", () => {
  // [Scenario: Registration count after the ask hook | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206 | NFR-007; two entries added by harness-governance Tranche 1 | FR-214 FR-242; five entries added by Tranche 2 | FR-219 FR-221 FR-223 FR-224; four entries added by Tranche 3 | FR-230 FR-233 FR-246 FR-247; one entry added by Tranche 4 | FR-220; one entry added by 1.19.0 | FR-385]
  assert.strictEqual(COMMANDS.length, 29);
  assert.strictEqual(ALL.length, 29, "no entry of another type");
});

test("the 29 entries are built from 22 scripts", () => {
  // [Scenario: Registration count after the ask hook | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206 | NFR-007; Tranche 1 | FR-214 FR-242; Tranche 2 | FR-219 FR-221 FR-224; Tranche 3 | FR-230 FR-233 FR-246 FR-247; Scenario: Registration count after Tranche 4 | spec-hooks-platform.md Change Log 2026-11-13 (Tranche 4) | FR-220 FR-086; 1.19.0 | spec-hooks-bash-guards.md Change Log 2026-12-30 | FR-385]
  const names = Array.from(new Set(COMMANDS.map((e) => e.script))).sort();
  assert.strictEqual(names.length, 22);
  assert.deepStrictEqual(names, [
    "audit-log",
    "code-scan",
    "commit-attribution-guard",
    "confirmation-record",
    "consistency-check-only",
    "data-access-log",
    "doc-cli-guard",
    "ferpa-disclosure-guard",
    "fsa-log",
    "fsa-write-bar",
    "gate-evidence",
    "goal-guard",
    "health-check",
    "injection-filter",
    "phi-outbound-guard",
    "pr-post-ask",
    "pr-verdict-guard",
    "prose-advisor",
    "prose-gate",
    "purpose-capture",
    "sa-mermaid-only",
    "writing-context",
  ]);
});

test("every command has the form cd CLAUDE_PLUGIN_ROOT || true; node CLAUDE_PLUGIN_ROOT/hooks/<script>.js", () => {
  // [Requirement: Hook registration, command form | spec-hooks-platform.md | FR-086]
  COMMANDS.forEach((e) => {
    const pattern = /^cd "\$\{CLAUDE_PLUGIN_ROOT\}" 2>\/dev\/null \|\| true; node "\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/[a-z-]+\.js"( --session-start)?$/;
    assert.ok(pattern.test(e.command), "unexpected command form: " + e.command);
  });
});

test("every registered script has an ES5 entry file in hooks/ and an implementation in hooks/impl/", () => {
  // [Requirement: Hook registration, entry files | spec-hooks-platform.md | FR-086 | NFR-035]
  const hooksDir = path.join(REPO, "plugins", "assist-plugin", "hooks");
  Array.from(new Set(COMMANDS.map((e) => e.script))).forEach((name) => {
    assert.ok(fs.existsSync(path.join(hooksDir, name + ".js")), "entry file missing: hooks/" + name + ".js");
    assert.ok(fs.existsSync(path.join(hooksDir, "impl", name + ".js")), "implementation missing: hooks/impl/" + name + ".js");
  });
});

test("every timeout is 5, pr-post-ask, pr-verdict-guard, confirmation-record, code-scan, and consistency-check-only included, except the SessionStart health-check.js entry, which is 10", () => {
  // [Scenario: Timeouts with the ask hook | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206 NFR-007; Tranche 1 | NFR-035; Scenario: Timeouts with the Tranche 4 hook | spec-hooks-platform.md Change Log 2026-11-13 (Tranche 4) | NFR-029; 1.19.0 | FR-385]
  COMMANDS.forEach((e) => {
    const expected = e.script === "health-check" ? 10 : 5;
    assert.strictEqual(e.timeout, expected, e.event + " " + e.script + " timeout");
  });
  const health = COMMANDS.filter((e) => e.script === "health-check");
  assert.strictEqual(health.length, 1);
  assert.strictEqual(health[0].event, "SessionStart");
  assert.strictEqual(health[0].args, "--session-start");
});

test("the file matches the 29-row registration table (event, matcher, script, argument, timeout)", () => {
  // [Scenario: Registration count after the ask hook (every row as in the registration table) | spec-hooks-platform.md "Hook registration" (Change Log 2026-10-22) | FR-086 FR-206 | NFR-007; Tranche 1 rows 17 and 18 | FR-214 FR-242; Tranche 2 rows 19 to 23 | FR-219 FR-221 FR-223 FR-224; Tranche 3 rows 24 to 27 | FR-230 FR-233 FR-246 FR-247; Tranche 4 row 28 | FR-220; 1.19.0 row 29 | FR-385 NFR-052]
  const actual = COMMANDS.map((e) => key([e.event, e.matcher, e.script, e.args, e.timeout])).sort();
  const expected = EXPECTED.map(key).sort();
  assert.strictEqual(EXPECTED.length, 29);
  assert.deepStrictEqual(actual, expected);
});
