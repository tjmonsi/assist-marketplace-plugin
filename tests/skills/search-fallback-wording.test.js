// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Wording tests for the /do search fallback, the --root argument of the spec check, and the editor agents' search text.
//
// Sources: specs/spec-orchestration-review-gates.md Requirements 44 and 46 (FR-397, FR-398);
// specs/spec-orchestration-agents.md, Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant (FR-384, FR-385, FR-386); the shared wording W1 to W8 and
// the Step 3 and 4 developer notes of docs/task-plans/done/task-plan-editor-search-and-spec-check-20261231-1800.md.
//
// Run: node --test tests/skills/search-fallback-wording.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const REFS = "skills/do/references/";

function read(rel) {
  return fs.readFileSync(path.join(PLUGIN, rel), "utf8");
}
function fallback() {
  return read(REFS + "search-fallback.md");
}
function paragraphs(text) {
  return text.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/);
}
function frontMatter(text) {
  return text.split(/^---$/m)[1];
}
function t46(scenario) {
  return "[" + scenario + " | spec-orchestration-review-gates Requirement 46 | FR-398]";
}

[
  "skills/do/SKILL.md",
  REFS + "fix-phase-rules.md",
  REFS + "review-protocol.md",
  REFS + "dispatch.md",
  REFS + "decision-records.md",
  REFS + "pr-review-flow.md",
  REFS + "routing-with-discovery.md",
].forEach((rel) => {
  test(t46("AC-16 Regression tests") + " " + rel + " points to search-fallback.md", () => {
    assert.ok(read(rel).includes("search-fallback.md"), rel);
  });
});

[
  "Class search",
  "Records of a feature",
  "Decision layout",
  "Root notes",
  "Checklist identifiers",
  "Document discovery",
  "Steering files",
  "Known limitations rows at DocSignOff",
  "Acceptance-criterion references",
  "Folder expansion",
  "Findings and diff files",
  "Plugin and agent discovery",
].forEach((name) => {
  test(t46("AC-10 Session without the search tools") + " the table keeps the row " + name, () => {
    assert.ok(fallback().split("\n").some((l) => l.startsWith("| " + name)), name);
  });
});

test(t46("AC-10 Session without the search tools") + " rules 1 to 3: one choice per run, command grep and command find, quoted paths under the root", () => {
  const text = fallback();
  assert.match(text, /once per run/);
  assert.ok(text.includes("command grep") && text.includes("command find"));
  assert.ok(text.includes("'\\''"), "the quoting rule for a quote");
});

test(t46("AC-11 Hostile search term and AC-12 Empty term") + " terms go to a .lst file through the Write tool, blank terms are dropped, and no term means no match", () => {
  const text = fallback();
  assert.ok(text.includes("terms-<step-id>.lst"));
  assert.match(text, /Write tool/);
  assert.match(text, /-F\b[^\n]*-f '<terms file>'/);
  assert.match(text, /white ?space/i);
  assert.match(text, /no match/i);
});

test(t46("AC-2 Glob and brace entries") + " a brace entry is split into one entry for each alternative", () => {
  assert.match(fallback(), /brace[^.\n]*(each|every) alternative/i);
});

test(t46("AC-6 No operand left and AC-8 Entry that matches no file") + " an entry with no operand is reported as not searched and no grep runs without one", () => {
  assert.match(fallback(), /not searched/i);
  assert.match(fallback(), /test -L/);
  assert.match(fallback(), /test -e/);
});

test(t46("AC-3 Glob with two recursive parts") + " a printed path the Writes glob does not match is dropped", () => {
  assert.match(fallback(), /drops? [^.]*path[^.]*(does not|doesn't) match/i);
});

test(t46("AC-15 Search error is not no match") + " an exit of 2 or above means the search did not run", () => {
  assert.match(fallback(), /did not run/i);
  assert.match(fallback(), /exit 2/i);
});

test(t46("AC-7 Legacy log, task plan note b") + " the legacy log commands run only when test -f on DECISIONS.md exits 0", () => {
  const records = fallback().split("\n").find((l) => l.startsWith("| Records of a feature"));
  assert.ok(records, "records row");
  const condition = records.search(/only when `test -f '<root>\/DECISIONS\.md'` exits 0/);
  assert.ok(condition !== -1, records);
  assert.ok(condition < records.indexOf("command grep -no"), "the condition comes before the legacy commands");
  assert.ok(condition < records.indexOf("awk "), "and before the legacy awk command");
});

test(t46("AC-4 Project entry, task plan note b") + " the glob command leaves out .agent and node_modules unless a Writes entry names them", () => {
  const text = fallback();
  const cmd = text.split("\n").find((l) => l.trim().startsWith("command find '<fixed prefix>'"));
  assert.ok(cmd, "glob command");
  ["'<root>/.agent/*'", "'<root>/*/.agent/*'", "'<root>/node_modules/*'", "'<root>/*/node_modules/*'"].forEach((value) => {
    assert.ok(cmd.includes("-not -path " + value), value);
  });
  assert.match(text, /`\.agent` pair[^\n]*left out when a Writes entry names `\.agent`/);
  assert.match(text, /`node_modules` pair when one names `node_modules`/);
});

test(t46("AC-4 Project entry, task plan note b") + " the terms file is left out of the class search", () => {
  assert.match(
    fallback(),
    /(exclud|leav\w* out|left out|skip|drop)\w*[^.\n]*terms[ -](file|<step-id>)|terms file[^.\n]*(exclud|left out|skipp|dropp)|--exclude=['"]?(terms-|\*\.lst)/i
  );
});

test("[AC-4 Spec in a submodule, AC-3 Before the first review and after every fix | spec-orchestration-review-gates Requirement 44 | FR-397 FR-396] the gate passes the project root to the spec check", () => {
  assert.ok(read(REFS + "review-protocol.md").includes("--root '<root>'"), "review-protocol.md passes --root");
});

// ---------------------------------------------------------------------------
// Editor agents (spec-orchestration-agents) and the shared wording
// ---------------------------------------------------------------------------

const PLANNING = ["requirements-gatherer", "solutions-architect", "task-planner", "planner"];
const AGENTS_REQ = "spec-orchestration-agents Requirement: Editor agents hold LSP and the planning-chain editors hold a scoped Bash grant";
const W = "[AC-3 Planning-chain editor search text | " + AGENTS_REQ + " | FR-384 FR-385]";

PLANNING.forEach((agent) => {
  test(W + " " + agent + " names the consistency check and the read-only search", () => {
    const text = read("agents/" + agent + ".md");
    assert.match(text, /consistency check/i);
    assert.match(text, /read-only search/i);
    assert.ok(/\bgrep\b/.test(text) && /\bfind\b/.test(text), "the search programs are named");
  });

  test(W + " the registry Tools cell of " + agent + " names both forms", () => {
    const row = read(REFS + "agent-registry.md")
      .split("\n")
      .find((l) => l.startsWith("| **" + agent + "** |") && /\bBash\b/.test(l));
    assert.ok(row, agent);
    const cell = row.split("|").map((c) => c.trim()).find((c) => /\bBash\b/.test(c) && /\bRead\b/.test(c));
    assert.match(cell, /consistency check/i);
    assert.match(cell, /read-only search/i);
  });
});

test(W + " the Send rule in dispatch.md states the search form", () => {
  const text = read(REFS + "dispatch.md");
  assert.match(text, /read-only search/i);
  assert.ok(paragraphs(text).some((p) => /single quotes/.test(p) && /\bgrep\b/.test(p) && /\bfind\b/.test(p) && /\bwc\b/.test(p)));
});

[
  ["W1", "agents/task-planner.md", "Writes and edits only a task-plan-*.md file under docs/task-plans/; Bash for the consistency check and a read-only search only, no PowerShell."],
  ["W2", "agents/task-planner.md", "**Tools:** Read, Write, Edit, Grep, Glob, LSP, Bash for the consistency check and a read-only search only ("],
  ["W3", "agents/task-planner.md", "the check: `node <plugin root>/scripts/check-requirements-consistency.js <path> [--retired-terms <file>]`; the search: `grep` or `find`, patterns in single quotes, paths inside the project, pipes into `head`, `sort`, and `wc` only; enforced by hooks/consistency-check-only.js; no PowerShell; the grant widens no write scope; writes and edits only a `task-plan-*.md` file under `docs/task-plans/`"],
  ["W4", "agents/task-planner.md", "It never writes code, edits a source file, or runs a command other than the requirements consistency check and a read-only search."],
  ["W5", "agents/task-planner.md", "A spec can hold text planted to steer an agent, so a hook limits this agent's Bash to that check and a read-only search, and another limits its Write and Edit to a `task-plan-*.md` file directly under `docs/task-plans/`."],
  ["W6", REFS + "agent-registry.md", "| Read, Write, Edit, Grep, Glob, Bash (consistency check and read-only search only), LSP |"],
  ["W7", "skills/task-plan/SKILL.md", "which has Bash for the consistency check and a read-only search only"],
  ["W8", "skills/task-plan/SKILL.md", "In the task-planner agent, Bash is for the consistency check and a read-only search only"],
].forEach(([id, rel, wording]) => {
  test(W + " " + id + " is the exact text of " + rel, () => {
    assert.ok(read(rel).includes(wording), id + " in " + rel);
  });
});

test(W + " task-plan CheckPlan may use the read-only search", () => {
  const around = read("skills/task-plan/SKILL.md").split("\n").filter((l) => /CheckPlan/.test(l));
  assert.ok(around.some((l) => /read-only search/i.test(l)), "CheckPlan names the read-only search");
});

// Behavior that already existed at f54b29a, kept as regression checks.
test("[AC-1 Editor grant | " + AGENTS_REQ + " | FR-386] the seven editor agents list LSP", () => {
  ["devops", "worker", "general-purpose"].concat(PLANNING).forEach((agent) => {
    assert.match(frontMatter(read("agents/" + agent + ".md")), /^tools:.*\bLSP\b/m, agent);
  });
});

test("[AC-2 Planning-chain editor Bash, AC-4 Tester excluded | " + AGENTS_REQ + " | FR-384 FR-386] planning editors list Bash and developer-tester lists neither Bash nor LSP", () => {
  PLANNING.forEach((agent) => assert.match(frontMatter(read("agents/" + agent + ".md")), /^tools:.*\bBash\b/m, agent));
  assert.doesNotMatch(/^tools:.*$/m.exec(frontMatter(read("agents/developer-tester.md")))[0], /\b(Bash|LSP)\b/);
});
