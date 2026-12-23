// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the agent catalog (lane-reviewers, FR-367), Code Review Gate fix pass 3, finding TI-F10. The existing
// tests/skills/lane-reviewer-agents.test.js checks the four agents by name and count; this file adds the registry-to-frontmatter
// comparison and the per-file frontmatter completeness check.
//
// Sources: specs/spec-orchestration-agents.md lines 951-955 (Scenario "Registry rows [FR-367]": GIVEN skills/do/references/
// agent-registry.md after the change, WHEN a test compares its rows with the agents/ directory, THEN each of the four new agents
// SHALL have a row whose Tools column matches its frontmatter) and lines 969-973 (Scenario "Catalog complete [FR-367]": GIVEN the
// agents/ directory, WHEN a test counts the .md files, THEN the count SHALL be 20 and each file SHALL declare model, effort, and
// tools). The registry table (Agent | Responsibilities | Default Model | Tools | Primary Intent Match) and the agent frontmatter are
// read as data; no agent body is judged.
//
// Traceability format: [TI-F10 | spec-orchestration-agents.md:lines | FR-367 | FR-065].
//
// Run: node --test tests/skills/agent-catalog-integrity.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const AGENTS_DIR = path.join(PLUGIN, "agents");
const REGISTRY = fs.readFileSync(path.join(PLUGIN, "skills", "do", "references", "agent-registry.md"), "utf8");

const NEW_AGENTS = ["review-defect-depth", "review-test-integrity", "review-architecture-safety", "document-reviewer"];

function frontmatter(file) {
  const text = fs.readFileSync(file, "utf8");
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  assert.ok(m, file + " has no frontmatter");
  const out = {};
  m[1].split(/\r?\n/).forEach((line) => {
    const kv = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    if (kv) out[kv[1]] = kv[2].trim();
  });
  return out;
}

// The tools list of a frontmatter value such as "[Read, Grep, Glob, LSP]", spaces and brackets removed.
function toolsOfFrontmatter(value) {
  return String(value).replace(/\s+/g, "").replace(/^\[/, "").replace(/\]$/, "");
}

// The Tools cell of the registry row of an agent, spaces removed. The columns are Agent, Responsibilities, Default Model, Tools,
// Primary Intent Match.
function registryTools(registry, name) {
  const row = registry.split(/\r?\n/).find((l) => l.indexOf("| **" + name + "** |") === 0);
  assert.ok(row, "the registry has no row for " + name);
  const cells = row.split("|").map((c) => c.trim());
  // cells[0] is the empty text before the leading pipe, cells[1] the Agent cell.
  assert.ok(cells.length >= 6, "the row of " + name + " has too few cells: " + row);
  return cells[4].replace(/\s+/g, "");
}

function agentFiles() {
  return fs.readdirSync(AGENTS_DIR).filter((f) => f.endsWith(".md")).sort();
}

const TAG_ROWS = "[TI-F10 | spec-orchestration-agents.md:951-955 | FR-367]";
const TAG_CATALOG = "[TI-F10 | spec-orchestration-agents.md:969-973 | FR-367]";

test(TAG_ROWS + " the registry header names the Tools column in the fourth position the parser reads", () => {
  const header = REGISTRY.split(/\r?\n/).find((l) => /^\| Agent \| Responsibilities \| Default Model \| Tools \|/.test(l));
  assert.ok(header, "no registry header with Agent, Responsibilities, Default Model, Tools");
});

NEW_AGENTS.forEach((name) => {
  test(TAG_ROWS + " " + name + ": the Tools cell of its registry row equals the tools of its frontmatter", () => {
    const fromFile = toolsOfFrontmatter(frontmatter(path.join(AGENTS_DIR, name + ".md")).tools);
    assert.ok(fromFile.length > 0, name + " declares no tools");
    assert.strictEqual(registryTools(REGISTRY, name), fromFile);
  });

  test(TAG_ROWS + " " + name + ": the Default Model cell of its registry row names the frontmatter model", () => {
    const fm = frontmatter(path.join(AGENTS_DIR, name + ".md"));
    const row = REGISTRY.split(/\r?\n/).find((l) => l.indexOf("| **" + name + "** |") === 0);
    assert.ok(row, "no registry row for " + name);
    const cells = row.split("|").map((c) => c.trim());
    assert.strictEqual(cells[3].toLowerCase(), fm.model.toLowerCase());
  });
});

// Control: the comparison fails for a row with an extra tool, a missing tool, or another order.
test(TAG_ROWS + " control: a registry row with an extra tool does not match the frontmatter", () => {
  const name = "review-defect-depth";
  const fromFile = toolsOfFrontmatter(frontmatter(path.join(AGENTS_DIR, name + ".md")).tools);
  const mutated = REGISTRY.replace("| Opus | Read, Grep, Glob, LSP | \"defect-depth lane\"", "| Opus | Read, Grep, Glob, LSP, Bash | \"defect-depth lane\"");
  assert.notStrictEqual(mutated, REGISTRY, "the mutation took effect");
  assert.notStrictEqual(registryTools(mutated, name), fromFile);
});

test(TAG_ROWS + " control: a registry row that drops a tool does not match the frontmatter", () => {
  const name = "review-test-integrity";
  const fromFile = toolsOfFrontmatter(frontmatter(path.join(AGENTS_DIR, name + ".md")).tools);
  const mutated = REGISTRY.replace("| Opus | Read, Grep, Glob, LSP | \"test-integrity lane\"", "| Opus | Read, Grep, Glob | \"test-integrity lane\"");
  assert.notStrictEqual(mutated, REGISTRY, "the mutation took effect");
  assert.notStrictEqual(registryTools(mutated, name), fromFile);
});

test(TAG_ROWS + " control: a name with no registry row is reported", () => {
  assert.throws(() => registryTools(REGISTRY, "no-such-agent"), /no row for no-such-agent/);
});

test(TAG_ROWS + " none of the four new agents lists a write or shell tool in its frontmatter or its registry row", () => {
  NEW_AGENTS.forEach((name) => {
    const tools = toolsOfFrontmatter(frontmatter(path.join(AGENTS_DIR, name + ".md")).tools).split(",");
    const inRegistry = registryTools(REGISTRY, name).split(",");
    ["Write", "Edit", "MultiEdit", "NotebookEdit", "Bash", "PowerShell"].forEach((t) => {
      assert.ok(tools.indexOf(t) === -1, name + " frontmatter lists " + t);
      assert.ok(inRegistry.indexOf(t) === -1, name + " registry row lists " + t);
    });
  });
});

// ---------------------------------------------------------------------------
// Catalog complete
// ---------------------------------------------------------------------------

test(TAG_CATALOG + " the agents directory holds 20 .md files", () => {
  assert.strictEqual(agentFiles().length, 20);
});

agentFiles().forEach((file) => {
  test(TAG_CATALOG + " " + file + " declares a non-empty model, effort, and tools", () => {
    const fm = frontmatter(path.join(AGENTS_DIR, file));
    ["model", "effort", "tools"].forEach((key) => {
      assert.ok(typeof fm[key] === "string" && fm[key].length > 0, file + " declares no " + key);
    });
    assert.ok(toolsOfFrontmatter(fm.tools).length > 0, file + " has an empty tools list");
  });
});

test(TAG_CATALOG + " control: a frontmatter that lacks a key is caught by the same check", () => {
  const fm = { model: "opus", effort: "", tools: "[Read]" };
  const missing = ["model", "effort", "tools"].filter((key) => !(typeof fm[key] === "string" && fm[key].length > 0));
  assert.deepStrictEqual(missing, ["effort"]);
});
