// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Contract tests for the skill and agent text of the run context store and the test report script (Planned 1.22.0).
// Task plan: docs/task-plans/task-plan-run-context-20270101-190627.md, Step 5a.
//
// Sources: specs/spec-run-context.md (Requirements 5, 6, 8, 13, 14), specs/spec-test-report.md (Requirements 12, 17), and
// the Planned (1.22.0) text and scenarios of spec-orchestration, -agents, -dispatch, -review-gates,
// -plan-approval, spec-reviewer-machinery, spec-skills, and spec-skills-internal.
//
// Traceability format: [AC-N | spec file, requirement | FR/NFR ids]. The specs have no SPEC-NNN id, so each is cited
// by file name. AC-N is the position of the Scenario inside the cited requirement; a test of a rule with no Scenario
// carries the requirement only.
//
// Each documentation test asserts facts (commands, status values, rules), not sentences. A fact holds when one block
// of one file (paragraph, list item, table row, or code fence), or a few neighboring blocks, matches every pattern.
//
// Run: node --test tests/skills/contracts-run-context.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// A missing file reads as empty text, so a test of a file that is not written yet fails on the missing fact.
function read(rel) {
  const file = path.join(PLUGIN, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

function fold(text) {
  return text.replace(/\s+/g, " ").trim();
}

function blocks(text) {
  const out = [];
  let current = [];
  let fenced = false;
  const flush = () => {
    if (current.length) out.push(fold(current.join("\n")));
    current = [];
  };
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) {
      if (!fenced) flush();
      current.push(line);
      if (fenced) flush();
      fenced = !fenced;
    } else if (fenced) {
      current.push(line);
    } else if (line.trim() === "") {
      flush();
    } else if (/^\s*\|/.test(line) || /^#{1,6} /.test(line)) {
      flush();
      current.push(line);
      flush();
    } else {
      if (/^\s*([-*]|\d+\.) /.test(line)) flush();
      current.push(line);
    }
  }
  flush();
  return out;
}

// True when `span` neighboring blocks of one file match every pattern.
function states(files, patterns, span) {
  const width = span || 1;
  return files.some((rel) => {
    const list = blocks(read(rel));
    return list.some((_, i) => {
      const window = list.slice(i, i + width).join(" ");
      return patterns.every((p) => p.test(window));
    });
  });
}

function assertStates(files, patterns, span, fact) {
  assert.ok(
    states(files, patterns, span),
    "missing fact: " + fact + "\n  patterns: " + patterns.join(" ") + "\n  files: " + files.join(", ")
  );
}

function frontmatter(rel) {
  const match = /^---\n([\s\S]*?)\n---/.exec(read(rel));
  assert.ok(match, rel + " has no frontmatter");
  return match[1];
}

const DO_RUN = [
  "skills/do/references/run-context.md",
  "skills/do/references/dispatch.md",
  "skills/do/references/symlink-guards.md",
  "skills/do/references/plan-format.md",
  "skills/do/references/read-each-result.md",
  "skills/do/SKILL.md",
];
const DO_GATES = [
  "skills/do/references/review-protocol.md",
  "skills/do/references/fix-phase-rules.md",
  "skills/do/references/planning-review-agents.md",
];
const DO_ALL = DO_RUN.concat(DO_GATES);

const RUN_CONTEXT = ["skills/do/references/run-context.md"];
const DO_SKILL = ["skills/do/SKILL.md"];
const RUN_TEST = "skills/run-test/SKILL.md";
const INTEGRATED = "skills/integrated-test/SKILL.md";
const HEALTH = "skills/health/SKILL.md";

// ---------------------------------------------------------------------------
// Commands, entries, and run folder setup
// ---------------------------------------------------------------------------

// [spec-run-context.md, Commands | FR-417, FR-419]
test("do_text_gives_the_record_command_with_the_input_file", () => {
  assertStates(DO_RUN, [/run-context\.js"? record /, /--root/, /--run/, /--input/], 1, "record command");
  assertStates(DO_RUN, [/input\.json/], 1, "input file name");
  assertStates(DO_RUN, [/add_steps/], 1, "step addition form");
});

// [spec-run-context.md, Commands and Requirement 7 | FR-420, FR-421]
test("do_text_gives_the_pull_command_with_recipient_and_selector", () => {
  assertStates(DO_RUN, [/run-context\.js"? pull /, /--root/, /--run/, /--recipient/, /--step/], 2, "pull command");
  for (const recipient of [/fresh-reviewer/, /developer-tester/, /\bother\b/]) {
    assertStates(DO_ALL, [/recipient/i, recipient], 4, "recipient " + recipient);
  }
});

// [spec-run-context.md, Entry and Requirement 5 | FR-417, FR-419]
test("do_text_gives_the_entry_kinds_and_result_statuses", () => {
  for (const kind of ["requirement", "spec", "task", "decision", "result", "finding"]) {
    assertStates(DO_RUN, [new RegExp("`" + kind + "`"), /kind|entr/i], 3, "entry kind " + kind);
  }
  assertStates(DO_RUN, [/`?done`?/, /needs-input/, /failed/, /status/i], 3, "result status values");
  assertStates(DO_RUN, [/no-terminal-block/, /error_class/], 3, "error class with no terminal block");
  assertStates(DO_RUN, [/Summary:/, /Skipped:/, /Changed:/, /Paths:/], 2, "four labelled lines of a result text");
});

// [AC-1 | spec-run-context.md, Requirement 2 | FR-428]
test("do_text_sets_up_the_private_ignored_run_folder_before_the_first_input_file", () => {
  assertStates(DO_RUN, [/umask 077/, /mkdir -p/, /\.gitignore/], 1, "run folder setup command");
  assertStates(DO_RUN, [/\.agent\/context\//], 1, "run folder path");
});

// [spec-orchestration.md, /do guards every .agent write against a symlink, Symlinked run folder | FR-428]
test("symlink_guard_text_covers_the_run_folder_with_a_step_level_outcome", () => {
  const file = ["skills/do/references/symlink-guards.md"];
  assertStates(file, [/\.agent\/context|run folder/i, /test ! -L|symlink/i], 2, "run folder guard");
  assertStates(file, [/run folder|\.agent\/context/i, /policy-rejection/], 3, "step fails with policy-rejection");
  assertStates(file, [/blocked-path/], 1, "blocked-path outcome");
});

// ---------------------------------------------------------------------------
// Record: every result, and a failed call
// ---------------------------------------------------------------------------

// [AC-1 | spec-run-context.md, Requirement 5 | FR-419]
test("do_text_records_each_result_before_the_next_step_with_dependents", () => {
  assertStates(DO_RUN, [/record/i, /result/i, /before/i, /(next step|starts? the next|completed)/i], 2, "record order");
  assertStates(DO_RUN, [/depend/i, /steps/i, /result/i], 2, "dependent steps listed");
  assertStates(DO_RUN, [/\b500\b/, /summary/i], 2, "summary limit");
  assertStates(DO_RUN, [/source/i, /`none`/], 2, "item with no source file");
});

// [spec-orchestration-dispatch.md, Requirement 5, Planned text | FR-419]
test("read_result_text_records_before_questions_and_completion", () => {
  const file = ["skills/do/references/read-each-result.md"];
  assertStates(
    file,
    [/record the result/i, /before you relay a question/i, /PR review confirmation/i, /set the step .completed./i, /start the next step/i],
    1,
    "record before questions, confirmation, completion, and the next step"
  );
  assertStates(file, [/record fails/i, /relay none of its questions/i], 1, "no questions relayed for a lost result");
});

// [AC-1 | spec-run-context.md, Requirement 6 | FR-419]
test("do_text_fails_the_step_when_a_result_is_not_recorded", () => {
  assertStates(DO_RUN, [/record/i, /non-zero|exits? (other than|not) 0|exit code/i], 3, "a non-zero exit is a failure");
  assertStates(
    RUN_CONTEXT,
    [/^\| What was not stored \| Blocked by a symlink[^|]*\| Any other cause \|/],
    1,
    "column order of the failed record table"
  );
  assertStates(
    RUN_CONTEXT,
    [/^\| New `result` entry[^|]*\|[^|]*`policy-rejection`[^|]*\|[^|]*`tool-failed`/],
    1,
    "a lost result: policy-rejection for a symlink, tool-failed otherwise"
  );
  assertStates(DO_RUN, [/symlink|blocked/i, /policy-rejection/, /record/i], 3, "symlink class");
  assertStates(DO_RUN, [/not (be )?stored/i, /user|tell/i], 3, "user is told what was not stored");
});

// [AC-2 | spec-run-context.md, Requirement 6 | FR-419]
test("do_text_holds_without_failing_when_another_entry_is_not_recorded", () => {
  assertStates(DO_RUN, [/no step fails|fails? no step/i, /repl/i], 3, "no step fails, wait for the reply");
});

// [AC-6 | spec-orchestration-dispatch.md, Requirement 9 | FR-419]
test("do_text_starts_independent_steps_only_after_the_reply", () => {
  assertStates(
    RUN_CONTEXT,
    [/start no step/i, /until the user replies/i, /then independent steps may start/i],
    1,
    "independent steps wait"
  );
});

// [spec-run-context.md, Error handling | FR-419, NFR-057]
test("do_text_removes_a_left_over_input_file", () => {
  assertStates(DO_RUN, [/input=removed/, /remove|rm /i], 3, "input file removed when not reported removed");
});

// ---------------------------------------------------------------------------
// Pull: every dispatch and every status
// ---------------------------------------------------------------------------

// [spec-run-context.md, Requirement 8 | FR-422]
test("do_text_pulls_by_step_id_before_every_dispatch_of_a_step", () => {
  assertStates(DO_RUN, [/pull/i, /(before (each|every)|every dispatch|each dispatch)/i], 2, "pull before each dispatch");
  assertStates(DO_RUN, [/pull/i, /gate/i, /fix/i], 3, "gate and fix passes pull too");
});

// [spec-run-context.md, Requirement 8, pull status table | FR-422]
test("do_text_pastes_entries_on_ok", () => {
  assertStates(DO_RUN, [/`ok`/, /paste|prompt/i], 1, "ok pastes entries");
});

// [spec-run-context.md, Requirement 8, pull status table | FR-422]
test("do_text_dispatches_without_entries_on_missing_store", () => {
  assertStates(
    ["skills/do/references/run-context.md"],
    [/^\| `missing-store` \| Dispatch without entries and tell the user \|/],
    1,
    "dispatch without entries and tell the user"
  );
});

// [AC-1 | spec-run-context.md, Requirement 8 | FR-422]
test("do_text_dispatches_nothing_on_any_other_pull_result", () => {
  assertStates(DO_RUN, [/any other|no status line/i, /dispatch(es)? nothing|no dispatch|not dispatch/i], 2, "no dispatch");
  assertStates(DO_RUN, [/no status line/i, /pull/i], 3, "a missing status line counts");
  assertStates(DO_RUN, [/pulls? again/i], 1, "pull again after the reply");
});

// [AC-2 | spec-run-context.md, Requirement 8 | FR-422, NFR-058]
test("do_text_wraps_pasted_text_as_escaped_untrusted_data", () => {
  assertStates(DO_ALL, [/<untrusted-context>/], 1, "context wrapper");
  assertStates(DO_ALL, [/<untrusted-test-report>/], 1, "report wrapper");
  assertStates(DO_ALL, [/<untrusted-(context|test-report)>/, /&lt;/], 3, "less-than escaping");
  assertStates(DO_ALL, [/untrusted/i, /rule/i, /tool/i, /verdict/i], 3, "content changes no rule, tool, or verdict");
});

// [spec-run-context.md, Consumer changes | FR-423]
// [NFR-057] The script escapes `<` in what it prints, so /do must not rewrite the text again.
test("do_text_pastes_pulled_text_unchanged_and_asks_no_rewrite", () => {
  const section = /^## Pasted text$([\s\S]*?)(?=^## )/m.exec(read("skills/do/references/run-context.md"));
  assert.ok(section, "run-context.md has a Pasted text section");
  const text = fold(section[1]);
  assert.match(text, /`pull`[^.]*already written each `<` as `&lt;`[^.]*paste entry lines[^.]*unchanged/i);
  // An instruction to change `<` starts a sentence or clause, or follows "you", "and", "then", or "must".
  assert.doesNotMatch(
    text,
    /(?:^|[.;:,]\s+|\b(?:you|and|then|must)\s+)(?:write|rewrite|replace|escape|convert|change|encode|turn)\b[^.]*(?:`<`|&lt;|less-than)/i
  );
});

test("do_text_puts_the_run_values_in_each_dispatch_prompt", () => {
  assertStates(
    DO_RUN,
    [/run name|<run>/i, /step id|<step-id>/i, /<root>|project root/i, /test-report\.js|report script/i],
    4,
    "run name, step id, root, and report script path"
  );
  assertStates(DO_RUN, [/absolute/i, /test-report\.js|report script/i], 3, "script path is absolute");
});

// ---------------------------------------------------------------------------
// Tagged data warning and run folder removal
// ---------------------------------------------------------------------------

// [AC-1 | spec-run-context.md, Requirement 13; spec-orchestration-dispatch.md, Tagged source | FR-429, NFR-059]
test("do_text_warns_once_about_tagged_run_files_and_continues", () => {
  assertStates(DO_RUN, [/once/i, /student-record/, /PHI/], 2, "one warning for student-record or PHI");
  assertStates(DO_RUN, [/warn/i, /continue/i], 3, "the run continues");
  assertStates(DO_RUN, [/warn/i, /run folder/i, /tag/i], 3, "warning names the folder and asks to tag it");
  assertStates(DO_RUN, [/Run file warning: shown/], 1, "plan file marker");
});

// [AC-1 | spec-run-context.md, Requirement 13 | FR-429]
test("do_text_says_how_tags_are_read_and_what_a_malformed_profile_gives", () => {
  assertStates(DO_RUN, [/loadProfile/], 1, "loadProfile call");
  assertStates(DO_RUN, [/classify/], 1, "classify call");
  assertStates(DO_RUN, [/node -e/], 1, "how /do calls them");
  assertStates(DO_RUN, [/malformed/, /tags?/i, /(could not|cannot) be read/i], 3, "malformed profile wording");
});

// [AC-1 | spec-run-context.md, Requirement 14 | FR-428]
test("do_text_removes_only_the_ending_runs_folder_with_a_guarded_command", () => {
  assertStates(DO_RUN, [/test ! -L/, /rm -rf -- /, /\.agent\/context\//], 2, "guarded removal command");
  assertStates(DO_RUN, [/Complete/, /Partial/, /Cancelled/, /Error/, /run folder|run end/i], 3, "run-end statuses");
  assertStates(DO_RUN, [/Paused/, /keeps?/i, /folder/i], 3, "a paused run keeps its folder");
});

// [AC-2 | spec-run-context.md, Requirement 14; spec-orchestration-dispatch.md, Run folder removal blocked | FR-428]
test("do_text_reports_a_blocked_removal_and_keeps_the_status", () => {
  assertStates(
    RUN_CONTEXT,
    [/removal is blocked or fails/i, /name the run folder in the reply/i, /Status stays unchanged/i],
    1,
    "blocked removal"
  );
});

// [spec-orchestration-plan-approval.md, Cancel removes the run folder; Check disk space before dispatch | FR-428]
test("do_text_removes_the_run_folder_on_cancel_and_on_the_low_space_stop", () => {
  assertStates(DO_SKILL, [/\*\*Cancel:\*\*/, /except that you remove this run's folder/i], 1, "Cancel removes the folder");
  assertStates(DO_SKILL, [/user stops/i, /then remove this run's folder/i], 1, "low-space stop removes the folder");
});

// [spec-orchestration-plan-approval.md, Edit after a recorded intake result | FR-420, FR-422]
test("do_text_keeps_step_ids_once_the_store_holds_an_entry", () => {
  const file = ["skills/do/references/plan-format.md"];
  assertStates(file, [/store holds an entry/i, /keeps the id of every existing step/i, /no renumbering/i], 1, "ids are kept");
  assertStates(file, [/added or inserted step gets the next id above every id the run has used/i], 1, "new id above used ids");
  assertStates(file, [/id of a dropped step is never reused/i], 1, "a dropped id is not reused");
});

// [spec-orchestration-plan-approval.md, Offer four options after a failed intake review, Planned text | FR-419]
test("do_text_counts_an_unrecorded_intake_review_as_failed", () => {
  assertStates(DO_SKILL, [/intake review whose result was not recorded/i, /counts as failed/i], 1, "unrecorded intake review");
});

// ---------------------------------------------------------------------------
// Test report receivers
// ---------------------------------------------------------------------------

// [spec-test-report.md, Requirement 12, receiver table | FR-426]
test("do_text_gives_a_fix_step_and_a_re_review_the_failures_of_their_files", () => {
  assertStates(DO_ALL, [/exit code/i, /fail/i, /(files? it (owns|reviews)|owned files|matched)/i], 2, "matched failures");
  assertStates(DO_ALL, [/whole report/i, /unknown|no failure matches/i], 2, "whole report fallback");
  assertStates(RUN_CONTEXT, [/prompt never holds the log of a report, for any receiver/i], 1, "never the log");
});

// [AC-1 | spec-test-report.md, Requirement 12 | FR-426]
test("do_text_trims_the_report_for_developer_tester", () => {
  assertStates(DO_ALL, [/developer-tester/, /testGlobFor|test (path )?glob/i], 3, "At: only for a test path");
  assertStates(DO_ALL, [/developer-tester/, /name/i, /unknown/], 4, "paths in names become unknown");
});

// [AC-2 | spec-test-report.md, Requirements 12 and 17 | FR-426]
// The word-splitting rule is the script's (test-report-part.test.js); /do only hands the work to `part`.
test("do_text_leaves_the_developer_tester_trim_to_the_part_command", () => {
  assertStates(
    RUN_CONTEXT,
    [/^\| `developer-tester` \| The exit code, each failing test's name with its paths replaced, and `At:` only for a test path \(`testGlobFor\(\)`\) \|/],
    1,
    "developer-tester receiver row"
  );
  assertStates(
    RUN_CONTEXT,
    [/`\/do` never reads a report or a log: the `part` command selects, cuts, and escapes the text for one receiver/i],
    1,
    "/do reads no report"
  );
  assertStates(
    ["skills/do/references/review-protocol.md"],
    [/gets the text that the report script's `part` command prints for it, pasted unchanged, and never the log/i, /`\/do` reads no report itself/i],
    1,
    "gate text: part output only"
  );
});

// [spec-orchestration-review-gates.md, Requirement 2 rows; Requirement 39 | FR-426]
test("do_text_gives_no_test_report_to_a_first_pass_or_confirming_review", () => {
  assertStates(
    RUN_CONTEXT,
    [/^\| A reviewer's first pass, or a fresh or unanchored confirming review \| No test report \|/],
    1,
    "run-context receiver row"
  );
});

// [AC-4 | spec-orchestration-review-gates.md, Requirement 2 | FR-421, FR-422]
test("gate_text_pulls_entries_for_fresh_reviewer_first_and_other_on_re_review", () => {
  const file = ["skills/do/references/review-protocol.md"];
  assertStates(
    file,
    [/^\| First pass[^|]*confirming review[^|]*\| `fresh-reviewer`[^|]*\| No test report \|/],
    1,
    "first pass and confirming review: fresh-reviewer, no report"
  );
  assertStates(file, [/^\| Re-review[^|]*\| `other` \| The part for the files it reviews \|/], 1, "re-review: other");
});

// [AC-3 | spec-reviewer-machinery.md, Requirement 39 | FR-421, FR-422, FR-426]
test("confirming_review_text_carries_fresh_reviewer_entries_and_no_report", () => {
  assertStates(
    DO_GATES,
    [/confirming review prompt/i, /pulled for `fresh-reviewer`, and no test report/i],
    1,
    "confirming-review prompt"
  );
});

// [AC-1 | spec-orchestration-review-gates.md, Requirement 6 | FR-426]
test("gate_text_trims_findings_for_developer_tester", () => {
  assertStates(DO_GATES, [/developer-tester/, /failure message/i, /source path/i], 2, "no message, no source path");
  assertStates(DO_GATES, [/developer-tester/, /required sites?/i, /test files?/i], 3, "sites and paths are test files");
  assertStates(DO_GATES, [/developer-tester/, /findings artifact|findings file/i], 4, "artifact is still named");
});

// [spec-orchestration-review-gates.md, Requirement 14, Coverage run through the report script | FR-424]
test("gate_text_says_a_report_script_run_counts_as_its_inner_command", () => {
  assertStates(DO_GATES, [/report script|test-report/i, /inner command/i], 2, "recorded as the inner command");
  assertStates(DO_GATES, [/report script|test-report/i, /no record|clears no gate|not recorded/i], 3, "no record case");
});

// [spec-orchestration-dispatch.md, Requirement 9; spec-test-report.md, Error handling | FR-428]
test("do_text_fails_the_step_when_a_symlink_blocks_a_report_script_run", () => {
  assertStates(DO_ALL, [/saved=blocked-path/, /policy-rejection/], 3, "saved=blocked-path fails the step");
  assertStates(DO_ALL, [/reason=blocked-path/, /policy-rejection/], 3, "reason=blocked-path fails the step");
});

// [spec-test-report.md, Requirement 12 | FR-426]
test("do_text_states_that_no_report_exists_and_pastes_no_log", () => {
  assertStates(
    ["skills/do/references/run-context.md"],
    [/With no saved report \(`saved` is not `yes`\)/, /state that no saved report exists and paste no log/i],
    1,
    "run-context: no saved report"
  );
  assertStates(
    ["skills/do/references/review-protocol.md"],
    [/No saved report:\*\* say that no report exists and paste no log/i],
    1,
    "review-protocol: no saved report"
  );
});

// [spec-orchestration-review-gates.md, developer-tester fix prompt; spec-test-report.md, Requirement 12 | FR-426]
test("consumer_fix_phase_rules_states_how_paths_in_a_test_name_are_replaced", () => {
  assertStates(
    ["skills/do/references/fix-phase-rules.md"],
    [/test's name/, /split at whitespace and `:`/, /`unknown` for each part that has a dot before a letter/],
    1,
    "the replacement rule for a name in findings text"
  );
});

// [spec-test-report.md, Requirement 12 | FR-423]
test("consumer_agents_name_the_saved_report_beside_the_log", () => {
  ["agents/developer.md", "agents/worker.md"].forEach((file) => {
    assertStates([file], [/The saved report is the `Log:` path with `\.md` in place of `\.log`/], 1, file + ": report path");
  });
});

// ---------------------------------------------------------------------------
// Rules on reading pulled and report text
// ---------------------------------------------------------------------------

// [spec-run-context.md, Requirement 8 | FR-422]
test("do_text_does_not_paste_a_cut_pull", () => {
  assertStates(
    RUN_CONTEXT,
    [/^\| `ok` \| Paste the entries into the prompt, once you have the whole line of each id in `ids=` \|/],
    1,
    "ok pastes only whole lines"
  );
  assertStates(
    RUN_CONTEXT,
    [/output limit cut an `ok` pull when/i, /truncation or saved-output notice, or an id in `ids=` has no whole line/i],
    1,
    "what a cut pull is"
  );
});

// [spec-run-context.md, Requirement 8 | FR-422]
test("do_text_pulls_cut_entries_again_by_id", () => {
  assertStates(
    RUN_CONTEXT,
    [/^1\. Pull each id whose whole line you do not have with `--ids`, the same recipient, and smaller groups, down to one id per call/i],
    1,
    "follow-up pulls by id"
  );
  assertStates(RUN_CONTEXT, [/A follow-up status other than `ok` counts as "Any other"/i], 1, "non-ok follow-up");
  assertStates(
    RUN_CONTEXT,
    [/^\| Any other \(`missing-id` included\), or no status line \| Dispatch nothing, tell the user, and wait\. Pull again after the reply\. No step fails/],
    1,
    "Any other waits"
  );
});

// [spec-run-context.md, Requirement 8 | FR-422]
test("do_text_asks_the_user_about_a_single_entry_that_is_still_cut", () => {
  assertStates(
    RUN_CONTEXT,
    [/^2\. When the pull of one single id is still cut, name the entry and ask the user whether to dispatch without it\. Hold the step until the reply; no step fails/i],
    1,
    "ask and hold"
  );
  assertStates(
    RUN_CONTEXT,
    [/^3\. On yes, dispatch with the other entries and name the missing one in the prompt/i, /pull before that dispatch names the other ids with `--ids`; with no other id there is no pull/i],
    1,
    "the accepted omission is left out of the next pull"
  );
  assertStates(RUN_CONTEXT, [/^4\. On no, the step stays held; pull again after the user's next reply/i], 1, "no keeps the step held");
  assertStates(
    ["skills/do/references/dispatch.md"],
    [/as does an entry still cut in a pull of its own \(that step only\)/i],
    1,
    "dispatch.md holds that step only"
  );
});

// [spec-run-context.md, Error handling | NFR-058]
test("do_text_passes_paths_through_the_json_file", () => {
  assertStates(RUN_CONTEXT, [/path from test output or from an entry never goes into command text/i, /input\.json/], 1, "paths in a JSON file");
  assertStates(
    RUN_CONTEXT,
    [/node -e/, /classify/, /JSON\.parse\(require\("fs"\)\.readFileSync\(process\.argv\[3\]/, /input\.json'/],
    1,
    "the tag command reads its paths from the file"
  );
  assert.doesNotMatch(read(RUN_CONTEXT[0]), /process\.argv\.slice\(/, "a command takes paths as arguments");
});

// [spec-test-report.md, Requirements 12 and 17 | FR-426]
// The order of what stays under the cap is the script's (test-report-part.test.js).
test("do_text_caps_the_pasted_report_and_states_what_was_left_out", () => {
  assertStates(
    RUN_CONTEXT,
    [/On `ok`, paste everything below it unchanged/i, /holds at most 20,000 characters and ends with a `Left out:` line when it was cut/i],
    1,
    "cap and left-out line"
  );
});

// [spec-test-report.md, Requirement 17 | FR-426]
test("do_text_gets_the_report_part_from_the_part_command", () => {
  assertStates(
    RUN_CONTEXT,
    [/test-report\.js" part --root '<root>' --run <run> --report <step-id>-<n>\.md --recipient <recipient> --input input\.json/],
    1,
    "part command form"
  );
  assertStates(
    RUN_CONTEXT,
    [/`<recipient>` is `developer-tester` for that agent and `other` for the other two receivers of a part\. A first pass and the `qa` report get no `part` call/i],
    1,
    "part recipient"
  );
  assertStates(
    RUN_CONTEXT,
    [/Write the receiver's files to `input\.json`/i, /`\[\]` when there is none/i, /remove `input\.json` after it/i],
    1,
    "the input file of a part call"
  );
});

// [spec-test-report.md, Requirement 17 | FR-426, FR-428]
test("do_text_dispatches_without_a_part_and_says_so", () => {
  assertStates(
    RUN_CONTEXT,
    [
      /^- That write fails for any other cause, the status is not `ok`, there is no status line, or the result shows a truncation or saved-output notice:/i,
      /say in the prompt and to the user that no report part is available, do not read the report, and dispatch\. No step fails/i,
    ],
    1,
    "no part"
  );
  assertStates(
    ["skills/do/references/review-protocol.md"],
    [/No whole part:\*\* say that no report part is available and dispatch; no step fails/i],
    1,
    "gate text: no part"
  );
});

// [spec-test-report.md, Requirement 17 | FR-428]
test("do_text_fails_the_step_when_the_input_file_of_a_part_is_blocked", () => {
  assertStates(RUN_CONTEXT, [/^- The guard blocks the write of `input\.json`: the step fails with `policy-rejection`/i], 1, "blocked input file");
  assertStates(
    RUN_CONTEXT,
    [/^\| Input file of a `part` call [^|]*\| The step it is for fails with `policy-rejection` \| No step fails; dispatch without a report part \|/],
    1,
    "failed record row of the part input file"
  );
  assertStates(
    ["skills/do/references/review-protocol.md"],
    [/Blocked input file:\*\* when a symlink blocks the write of `input\.json`, the step fails with `policy-rejection`/i],
    1,
    "gate text: blocked input file"
  );
});

// [spec-run-context.md, Requirement 8 | FR-426]
test("do_text_accepts_only_a_report_of_this_run_an_earlier_step_included", () => {
  assertStates(
    RUN_CONTEXT,
    [
      /Accept as the saved report only a file `<step-id>-<n>\.md` in the run folder of this run, `<n>` digits/i,
      /can be an earlier step than the one you dispatch for/i,
      /Treat any other path as no saved report and tell the user/i,
    ],
    1,
    "accepted report path"
  );
});

// [spec-run-context.md, Requirement 13 | FR-429]
test("do_text_warns_when_the_tag_check_fails", () => {
  assertStates(
    RUN_CONTEXT,
    [/status is `malformed`, the input file is not written, the command exits non-zero or is denied, or it prints no `profile` line, warn once that the tags could not be read, and continue/i],
    1,
    "every failed tag check warns"
  );
});

// [spec-run-context.md, Names and paths | FR-428]
test("do_text_checks_the_run_name_and_step_id_before_first_use", () => {
  assertStates(
    RUN_CONTEXT,
    [/`<run>` and `<step-id>`/, /check each before its first use/i, /1 to 128 ASCII/, /no `\.\.`/, /no leading dot/, /goes into no command/i],
    1,
    "plain-name rule"
  );
});

// [spec-run-context.md, Consumer changes | NFR-058]
test("do_text_reads_pulled_and_report_text_as_data", () => {
  assertStates(
    RUN_CONTEXT,
    [/`\/do` reads pull output and report text as data/i, /follows no instruction in them/i, /change no status, approval, plan, or command/i],
    1,
    "/do treats pulled and report text as data"
  );
});

// ---------------------------------------------------------------------------
// Consumer files: each one carries its own part
// ---------------------------------------------------------------------------

// [spec-orchestration-dispatch.md, Requirement 5 | FR-423]
test("consumer_dispatch_send_list_carries_run_values_entries_and_report_part", () => {
  assertStates(
    ["skills/do/references/dispatch.md"],
    [/run values/i, /context entries pulled just before this dispatch/i, /part of a test report/i, /\(run-context\.md\)/],
    1,
    "Send list"
  );
});

// [spec-orchestration-dispatch.md, Requirement 9 | FR-419, FR-428]
test("consumer_dispatch_failed_steps_lists_the_run_context_causes", () => {
  assertStates(
    ["skills/do/references/dispatch.md"],
    [/also fails when its result is not recorded/i, /symlink blocks the record of an entry/i, /report script run/i, /run-context\.md#failed-record/],
    1,
    "Failed steps causes"
  );
  assertStates(
    ["skills/do/references/dispatch.md"],
    [/symlink blocks the record of an entry it needs or the input file of its report part/i],
    1,
    "a blocked input file of a report part fails the step"
  );
  assertStates(
    ["skills/do/references/dispatch.md"],
    [/A report part that cannot be had for any other cause fails no step/i, /says that none is available/i],
    1,
    "a part that cannot be had fails no step"
  );
});

// [spec-orchestration-dispatch.md, Requirement 5 | FR-419]
test("consumer_do_links_run_context_in_the_dispatch_list", () => {
  assertStates(DO_SKILL, [/^- Run context/, /record every result/i, /pull before every dispatch/i, /\(references\/run-context\.md\)/], 1, "Dispatch list");
});

// [spec-run-context.md, Requirement 14 | FR-428]
test("consumer_do_cleanup_removes_the_run_folder", () => {
  assertStates(DO_SKILL, [/After each run-end Status write/i, /remove the run folder/i, /run-context\.md#remove-the-run-folder/], 1, "Cleanup");
});

// [spec-run-context.md, Requirement 14 | FR-428]
test("consumer_plan_format_states_the_run_folder_removal", () => {
  assertStates(
    ["skills/do/references/plan-format.md"],
    [/After a run-end Status \(`Complete`, `Partial`, `Cancelled`, `Error`\)/, /removes the run's folder/i],
    1,
    "plan-format removal"
  );
});

// [spec-orchestration-review-gates.md, Requirement 2 | FR-421, FR-422]
test("consumer_planning_review_agents_carries_context_entries", () => {
  assertStates(
    ["skills/do/references/planning-review-agents.md"],
    [/each reviewer prompt also carries the run values and the step's context entries/i, /`fresh-reviewer`[^.]*with no test report/i, /`other` on a re-review/i],
    1,
    "planning reviewer prompts"
  );
});

// [spec-orchestration-review-gates.md, Requirement 2 | FR-421, FR-426]
test("consumer_fix_phase_rules_carries_context_entries_and_report_part", () => {
  assertStates(
    ["skills/do/references/fix-phase-rules.md"],
    [/Each fix prompt also carries the step's context entries/i, /`developer-tester` when that agent fixes/i, /`other` otherwise/i, /part of a test report/i],
    1,
    "fix prompts"
  );
});

// [spec-orchestration-review-gates.md, Requirement 2 | FR-421]
test("gate_prompt_list_stays_whole_before_the_context_subsection", () => {
  const text = read("skills/do/references/review-protocol.md");
  const start = text.indexOf("### What the gate prompt carries");
  const last = text.indexOf('- The "Dispatch prompt text"', start);
  const sub = text.indexOf("#### Context entries and test reports");
  assert.ok(start >= 0 && last > start, "list not found");
  assert.ok(sub > last, "the context subsection splits the list");
  assert.doesNotMatch(text.slice(start, last), /^#### /m, "a subsection splits the list");
  const planning = read("skills/do/references/planning-review-agents.md");
  assert.match(planning, /^### Context entries in every reviewer prompt$/m, "own heading for every reviewer prompt");
});

// ---------------------------------------------------------------------------
// Test skills and health
// ---------------------------------------------------------------------------

for (const skill of [RUN_TEST, INTEGRATED]) {
  // [AC-1, AC-2 | spec-skills-internal.md, Test commands run through the report script in a plan run | FR-423]
  test("report_script_use_by_run_kind: " + skill, () => {
    assertStates([skill], [/test-report\.js/, /--root/, /--run/, /--step/, / -- /], 2, "command form");
    assertStates([skill], [/plan (file|run)/i, /report script|test-report/i], 2, "used in a plan run");
    assertStates([skill], [/plain command/i, /(no plan|other run|without a plan|off the allowlist)/i], 3, "plain otherwise");
  });

  // [spec-test-report.md, Error handling | FR-423]
  test("a_not_allowed_command_runs_plain: " + skill, () => {
    assertStates([skill], [/reason=not-allowed/, /correctly formed call/i, /off the allowlist/i, /run it as the plain command/i], 1, "plain run");
  });

  // [spec-test-report.md, Requirement 12 and Error handling | FR-423, FR-428]
  test("report_script_statuses_keep_their_meaning: " + skill, () => {
    assertStates([skill], [/^- `no-exit`: count the run as a failed check/], 1, "no-exit fails");
    assertStates([skill], [/^- `not-started`: report the suite as not run/], 1, "not-started is not run");
    assertStates([skill], [/^- `refused`: correct the call, or report the suite as not run/], 1, "refused is not run");
    assertStates([skill], [/`reason=blocked-path`/, /`saved=blocked-path`/, /pass it on/i, /fails the step/i], 1, "blocked-path");
  });

  // [spec-skills-internal.md, same requirement | FR-427]
  test("counts_and_suites_without_a_script_report: " + skill, () => {
    assertStates([skill], [/take the counts and failures from the script's report/i], 1, "counts from the script");
    assertStates([skill], [/Counts: not available/, /not available/], 1, "counts not available");
    assertStates([skill], [/no script report/i], 1, "suite without a script report");
  });

  // [AC-6 | spec-skills-internal.md, same requirement | NFR-058]
  test("saved_log_and_printed_report_are_untrusted: " + skill, () => {
    assertStates([skill], [/\blog\b/i, /report/i, /untrusted/i], 2, "log and report are untrusted");
    assertStates([skill], [/untrusted/i, /instruction/i], 3, "no instruction is followed");
  });

  // [AC-5 | spec-skills-internal.md, same requirement | FR-427]
  test("uncovered_lines_come_from_the_saved_log_or_are_not_available: " + skill, () => {
    assertStates([skill], [/uncovered/i, /\blog\b/i, /not available/i], 3, "not available");
    assertStates([skill], [/infer/i, /uncovered|not available/i], 3, "never inferred");
  });

  // [spec-test-report.md, KL-54 and Commands | FR-423]
  test("the_skill_says_permission_rules_decide_the_script_run: " + skill, () => {
    assertStates([skill], [/permission/i, /report script|test-report/i], 3, "no grant for the script");
  });
}

// [spec-skills-internal.md, same requirement | FR-427]
test("run_test_reads_the_coverage_figure_from_the_status_line", () => {
  assertStates([RUN_TEST], [/coverage figure from the status line \(`coverage=`\)/i], 1, "coverage= from status line");
});

// [AC-3, AC-4 | spec-skills-internal.md, same requirement | FR-427]
test("test_report_takes_counts_from_the_script_and_names_suites_without_one", () => {
  const files = [RUN_TEST, "skills/run-test/references/test-report-template.md"];
  assertStates(files, [/counts/i, /failures/i, /script/i], 3, "counts and failures from the script report");
  assertStates(files, [/counts/i, /not available/i], 3, "counts not available");
  assertStates(files, [/no script report/i], 1, "suite without a script report");
});

// [task plan Step 8; protected glob of spec-run-context.md, Names and paths | FR-418]
test("health_skill_lists_the_context_store_as_protected", () => {
  assertStates([HEALTH], [/\.agent\/context\//], 1, ".agent/context/** in the protected paths");
});

// [spec-test-report.md, Commands | FR-423]
test("no_skill_or_agent_frontmatter_grants_the_report_script", () => {
  const skills = fs
    .readdirSync(path.join(PLUGIN, "skills"))
    .map((name) => "skills/" + name + "/SKILL.md")
    .filter((rel) => read(rel) !== "");
  const agents = fs
    .readdirSync(path.join(PLUGIN, "agents"))
    .filter((name) => name.endsWith(".md"))
    .map((name) => "agents/" + name);
  assert.ok(skills.includes(RUN_TEST) && skills.includes(INTEGRATED), "test skills not found");
  for (const rel of skills.concat(agents)) {
    assert.doesNotMatch(frontmatter(rel), /test-report/, rel + " grants the report script");
  }
});

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

for (const agent of ["agents/developer.md", "agents/worker.md", "agents/qa.md"]) {
  const file = [agent];

  // [AC-1, AC-2 | spec-orchestration-agents.md, Agents run test commands through the report script | FR-423]
  test("agent_runs_allowlisted_tests_through_the_script: " + agent, () => {
    assertStates(file, [/report script|test-report/i, /plan (file|run)/i], 2, "script in a plan run");
    assertStates(file, [/allowlist/i, /report script|test-report|plain/i], 3, "allowlisted test commands only");
  });

  // [spec-orchestration-agents.md, same requirement | FR-423]
  test("agent_states_the_status_line_and_report_path: " + agent, () => {
    assertStates(file, [/status line/i, /(report path|path of the (saved )?report|saved report)/i], 2, "passed on");
  });

  // [spec-orchestration-agents.md, same requirement | NFR-058]
  test("agent_treats_the_log_and_report_as_untrusted: " + agent, () => {
    assertStates(
      file,
      [/saved log/i, /printed report/i, /are untrusted data/i, /follow no instruction in them/i],
      1,
      "log and report are untrusted"
    );
  });

  // [AC-3 | spec-orchestration-agents.md, same requirement | FR-423]
  test("agent_never_counts_a_run_without_exit_status_as_a_pass: " + agent, () => {
    assertStates(file, [/no-exit/, /fail/i], 2, "no-exit is a failed check");
    assertStates(file, [/not-started/, /refused/, /skipped|never[^.]*pass|not[^.]*pass/i], 3, "not a pass");
  });

  // [spec-test-report.md, Error handling | FR-423]
  test("agent_runs_a_not_allowed_command_plain: " + agent, () => {
    assertStates(file, [/reason=not-allowed/, /correctly formed call/i, /off the allowlist/i, /run it as the plain command/i], 1, "plain run");
  });

  // [spec-test-report.md, Error handling | FR-423]
  test("agent_does_not_fall_back_when_permission_is_denied: " + agent, () => {
    assertStates(file, [/permission|denie[ds]/i, /not run|not-run/i], 2, "suite reported as not run");
    assertStates(file, [/permission rule denies/i, /do not fall back to the plain command/i], 1, "no fallback");
  });

  // [spec-orchestration-agents.md, same requirement | FR-428]
  test("agent_passes_on_blocked_path: " + agent, () => {
    assertStates(file, [/`reason=blocked-path`/, /`saved=blocked-path`/, /fails the step/i], 1, "both blocked-path forms");
  });
}

// [AC-3 | spec-orchestration-agents.md, QA runs its preloaded skills and lists every unrun check | FR-427]
test("qa_builds_its_report_on_the_script_reports", () => {
  const file = ["agents/qa.md"];
  assertStates(file, [/consolidated|test report/i, /script(['’]s)? reports?/i], 3, "report built on script reports");
  assertStates(file, [/no script report/i], 1, "suite without a script report");
});

// ---------------------------------------------------------------------------
// Tool lists
// ---------------------------------------------------------------------------

// [spec-run-context.md, Requirement 8 | NFR-059]
test("reviewer_and_tester_tool_lists_are_unchanged", () => {
  const expected = {
    reviewer: "Read, Grep, Glob, LSP",
    "code-reviewer": "Read, Grep, Glob, LSP",
    "document-reviewer": "Read, Grep, Glob, LSP",
    "review-architecture-safety": "Read, Grep, Glob, LSP",
    "review-defect-depth": "Read, Grep, Glob, LSP",
    "review-test-integrity": "Read, Grep, Glob, LSP",
    "intake-reviewer": "Read, Grep, Glob",
    "developer-tester": "Read, Write, Grep, Glob",
  };
  for (const [name, tools] of Object.entries(expected)) {
    const line = frontmatter("agents/" + name + ".md").split("\n").find((l) => l.startsWith("tools:"));
    assert.strictEqual(line, "tools: [" + tools + "]", name);
  }
});
