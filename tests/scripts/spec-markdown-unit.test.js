// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Tests for plugins/assist-plugin/scripts/lib/spec-markdown.js through its public surface.
//
// Sources: specs/spec-spec-consistency-check.md (FR-396, NFR-053, KL-23), spec-consistency.config.json ("markerSyntax"),
// and the doc comments of the exported functions. Function bodies are not read.
//
// Two groups:
//   1. In-process calls to factsFromJson and idsFromMarkdown.
//   2. The shipped check-spec-consistency.js run in place (not a temp copy), so child-process coverage is attributed to
//      the real library file. --root names this repository. Expected results come from the marker syntax; repository
//      ids are picked at run time.
//
// Run: node --test tests/scripts/spec-markdown-unit.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const SCRIPTS = path.join(REPO, "plugins", "assist-plugin", "scripts");
const md = require("../../plugins/assist-plugin/scripts/lib/spec-markdown.js");
const CHECK = path.join(SCRIPTS, "check-spec-consistency.js");
const CONFIG = JSON.parse(fs.readFileSync(path.join(SCRIPTS, "spec-consistency.config.json"), "utf8"));
const REQUIREMENTS = JSON.parse(
  fs.readFileSync(path.join(REPO, "docs", "requirements", "requirements-harness-governance.json"), "utf8")
);

// Serializes a result whatever container types it uses.
function dump(value) {
  return JSON.stringify(value, (key, v) => (v instanceof Set || v instanceof Map ? Array.from(v) : v));
}

// ---------------------------------------------------------------------------
// In-process
// ---------------------------------------------------------------------------

test("[spec-spec-consistency-check | FR-396] factsFromJson returns the ids and the question entries of a projection", () => {
  const facts = md.factsFromJson(
    JSON.stringify({
      requirements: [{ id: "FR-001", status: "Decided" }, { id: "NFR-002", status: "draft" }],
      open_questions: ["OQ-1: Resolved (by the user).", "OQ-2: Which limit applies?"],
    }),
    CONFIG.closedQuestionWords
  );
  const text = dump(facts);
  assert.match(text, /FR-001/);
  assert.match(text, /NFR-002/);
  assert.match(text, /OQ-1/);
});

test("[spec-spec-consistency-check | FR-396, NFR-053] factsFromJson throws on text that is not a projection", () => {
  ["{not json", "", "null", "\"text\""].forEach((text) => {
    assert.throws(() => md.factsFromJson(text, CONFIG.closedQuestionWords), Error, JSON.stringify(text));
  });
});

test("[spec-spec-consistency-check | FR-396] idsFromMarkdown takes ids from headings and table rows, not from prose", () => {
  const ids = Array.from(
    md.idsFromMarkdown(
      [
        "#### 2.1 FR-050: Title",
        "",
        "| ID | Requirement |",
        "|---|---|",
        "| BR-007 | The service exists. |",
        "",
        "A sentence that only cites FR-051.",
      ].join("\n")
    )
  );
  assert.ok(ids.includes("FR-050"), dump(ids));
  assert.ok(ids.includes("BR-007"), dump(ids));
  assert.ok(!ids.includes("FR-051"), dump(ids));
});

test("[spec-spec-consistency-check | FR-396] idsFromMarkdown of an empty document defines no id", () => {
  assert.deepStrictEqual(Array.from(md.idsFromMarkdown("")), []);
});

// ---------------------------------------------------------------------------
// The shipped script in place
// ---------------------------------------------------------------------------

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "specmd-")));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

let n = 0;
function run(lines) {
  n += 1;
  const name = "d" + n + ".md";
  fs.writeFileSync(path.join(tmp, name), lines.join("\n") + "\n");
  const r = childProcess.spawnSync(process.execPath, [CHECK, "--root", REPO, path.join(tmp, name)], {
    cwd: tmp,
    encoding: "utf8",
    timeout: 30000,
  });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const out = String(r.stdout).split(/\r?\n/).filter((l) => l.trim() !== "");
  return { name, out, mismatches: out.filter((l) => !/^skipped/.test(l)) };
}

function expectMismatches(result, expected) {
  assert.strictEqual(result.mismatches.length, expected.length, result.out.join("\n"));
  expected.forEach(([check, line]) => {
    assert.ok(
      result.mismatches.some((l) => l.includes(check) && l.includes(result.name + ":" + line)),
      check + " at line " + line + ": " + result.out.join("\n")
    );
  });
}

test("[spec-spec-consistency-check | FR-396] in place: an unknown id, a non-Decided status mark, and a closed question are reported", () => {
  const open = REQUIREMENTS.requirements.find((r) => r.status && !/^Decided\b/.test(r.status));
  assert.ok(open, "the repository projection holds a requirement that is not Decided");
  const closedWords = CONFIG.closedQuestionWords.join("|");
  const closed = (REQUIREMENTS.open_questions || [])
    .map((q) => new RegExp("^(OQ-\\d+):\\s*(?:" + closedWords + ")\\b").exec(String(q)))
    .find(Boolean);
  assert.ok(closed, "the repository projection holds a closed question");
  const lines = ["Cites FR-999.", "<!-- spec-check:open-question " + closed[1] + " -->", open.id + " [Decided]"];
  expectMismatches(run(lines), [["unknown-id", 1], ["closed-question", 2], ["status-mark", 3]]);
});

test("[spec-spec-consistency-check | FR-396] in place: numeric limits, matching and not, with inline and preceding-line uses", () => {
  expectMismatches(
    run([
      "<!-- spec-check:limit cap = 10 -->",
      "<!-- spec-check:limit cap = 10 -->",
      "The cap is **10**. <!-- spec-check:uses-limit cap -->",
      "<!-- spec-check:uses-limit cap -->",
      "The cap is `10`.",
      "The cap is 15. <!-- spec-check:uses-limit cap -->",
      "The floor is 1. <!-- spec-check:uses-limit floor -->",
      "<!-- spec-check:limit cap = 11 -->",
    ]),
    [["numeric-limit", 6], ["numeric-limit", 7], ["numeric-limit", 8]]
  );
});

test("[spec-spec-consistency-check | FR-396] in place: enumerations over inline spans, a list, and a table", () => {
  const r = run([
    "<!-- spec-check:enum v = a, b -->",
    "Values: `b`, `a` <!-- spec-check:uses-enum v -->",
    "",
    "<!-- spec-check:uses-enum v -->",
    "- `a`: one",
    "- `b`: two",
    "",
    "<!-- spec-check:uses-enum v -->",
    "| `a` | one |",
    "| `b` | two |",
    "# Heading ends the block",
    "Values: `a` <!-- spec-check:uses-enum v -->",
    "Values: `a` <!-- spec-check:uses-enum other -->",
  ]);
  expectMismatches(r, [["enumeration", 12], ["enumeration", 13]]);
});

test("[spec-spec-consistency-check | FR-396, KL-23, NFR-053] in place: markers in fences and code spans are ignored", () => {
  const r = run([
    "```",
    "<!-- spec-check:limit cap = 10 -->",
    "```",
    "Write `<!-- spec-check:enum v = a -->` here.",
    "<!-- spec-check:bogus x -->",
  ]);
  assert.deepStrictEqual(r.mismatches, [], r.out.join("\n"));
  assert.strictEqual(r.out.filter((l) => /^skipped check \S+ no-marker/.test(l)).length, 4, r.out.join("\n"));
});
