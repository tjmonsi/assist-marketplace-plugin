// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the four lane-reviewers agents and the agent counts, task plan
// docs/task-plans/done/task-plan-lane-reviewers-20261222-045239.md, Step 15 (part 2).
//
// Sources: specs/spec-orchestration-agents.md and specs/design-lane-reviewers.md (the four agents review-defect-depth,
// review-test-integrity, review-architecture-safety, and document-reviewer; read-only tools; Opus; finding-id prefixes DD-F, TI-F,
// AS-F, DR-F), docs/requirements/FR-NFR-harness-governance.md FR-367 (model Opus, effort high, agent count 20 in every place that
// CLAUDE.md lists under "Keeping counts in sync"), and the public frontmatter of each agent file. Only the frontmatter, the
// registry table, and the count statements are read; no agent body is judged.
//
// Traceability format: [AC-N | spec-orchestration-agents | FR-nnn].
//
// Run: node --test tests/skills/lane-reviewer-agents.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const AGENTS_DIR = path.join(PLUGIN, "agents");

const SPEC = "spec-orchestration-agents";
function tag(ac, fr) {
  return "[AC-" + ac + " | " + SPEC + " | " + fr + "]";
}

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

function agentFiles() {
  return fs.readdirSync(AGENTS_DIR).filter((f) => f.endsWith(".md")).sort();
}

const LANES = [
  ["review-defect-depth", "DD-"],
  ["review-test-integrity", "TI-"],
  ["review-architecture-safety", "AS-"],
  ["document-reviewer", "DR-"],
];

LANES.forEach((lane) => {
  const name = lane[0];
  const file = path.join(AGENTS_DIR, name + ".md");

  test(tag(1, "FR-367") + " " + name + " exists and its frontmatter name matches its file name", () => {
    assert.ok(fs.existsSync(file), file + " is missing");
    assert.strictEqual(frontmatter(file).name, name);
  });

  test(tag(2, "FR-367") + " " + name + " runs on Opus at high effort", () => {
    const fm = frontmatter(file);
    assert.strictEqual(fm.model, "opus");
    assert.strictEqual(fm.effort, "high");
  });

  test(tag(3, "FR-367") + " " + name + " is read-only: its tools are exactly Read, Grep, Glob, LSP", () => {
    assert.strictEqual(frontmatter(file).tools.replace(/\s+/g, ""), "[Read,Grep,Glob,LSP]");
  });

  test(tag(4, "FR-367") + " " + name + " has a description that says it is read-only", () => {
    const fm = frontmatter(file);
    assert.ok(fm.description && fm.description.length > 20, "description is missing or short");
    assert.ok(/read-only/i.test(fm.description), "description does not say read-only");
  });
});

test(tag(5, "FR-367") + " the agents folder holds 20 agent files", () => {
  assert.strictEqual(agentFiles().length, 20);
});

test(tag(6, "FR-367") + " exactly 8 agents run on Opus", () => {
  const opus = agentFiles().filter((f) => frontmatter(path.join(AGENTS_DIR, f)).model === "opus");
  assert.strictEqual(opus.length, 8, opus.join(", "));
});

test(tag(7, "FR-367") + " every agent file name matches its frontmatter name", () => {
  agentFiles().forEach((f) => {
    assert.strictEqual(frontmatter(path.join(AGENTS_DIR, f)).name, f.replace(/\.md$/, ""), f);
  });
});

test(tag(8, "FR-367") + " the six reviewer agents hold the same read-only tool list", () => {
  ["reviewer", "code-reviewer"].concat(LANES.map((l) => l[0])).forEach((name) => {
    const tools = frontmatter(path.join(AGENTS_DIR, name + ".md")).tools.replace(/\s+/g, "");
    assert.strictEqual(tools, "[Read,Grep,Glob,LSP]", name);
  });
});

test(tag(9, "FR-367") + " the /do agent registry names every agent file and states 20", () => {
  const registry = fs.readFileSync(path.join(PLUGIN, "skills", "do", "references", "agent-registry.md"), "utf8");
  agentFiles().map((f) => f.replace(/\.md$/, "")).forEach((name) => {
    assert.ok(registry.indexOf("**" + name + "**") !== -1 || registry.indexOf("`" + name + "`") !== -1, "the registry does not name " + name);
  });
  assert.ok(/Agents \(20\)/.test(registry), "the registry does not state Agents (20)");
  assert.ok(!/Agents \(16\)/.test(registry), "the registry still states Agents (16)");
});

test(tag(10, "FR-367") + " the counts-in-sync documents state 20 agents and none states 16", () => {
  const files = [
    "CLAUDE.md",
    "README.md",
    "MARKETPLACE.md",
    path.join("plugins", "assist-plugin", "Claude.md"),
    path.join("plugins", "assist-plugin", "docs", "SPECIFICATION.md"),
    path.join("plugins", "assist-plugin", ".claude-plugin", "plugin.json"),
    path.join(".claude-plugin", "marketplace.json"),
  ];
  files.forEach((rel) => {
    const text = fs.readFileSync(path.join(REPO, rel), "utf8");
    assert.ok(/\b20 (?:specialized |expert )?agents\b|Agents \(20\)/i.test(text), rel + " does not state 20 agents");
    assert.ok(!/\b16 (?:specialized |expert )?agents\b|Agents \(16\)/i.test(text), rel + " still states 16 agents");
  });
});

test(tag(11, "FR-367") + " the agent table of CLAUDE.md lists the four new agents", () => {
  const text = fs.readFileSync(path.join(REPO, "CLAUDE.md"), "utf8");
  LANES.forEach((l) => assert.ok(text.indexOf("**" + l[0] + "**") !== -1, "CLAUDE.md does not list " + l[0]));
});
