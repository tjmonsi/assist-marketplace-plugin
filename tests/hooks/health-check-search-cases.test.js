// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the read-only search cases of the two editor-guard self-test corpora.
//
// Sources: specs/spec-hooks-health-check.md, Change Log 2026-12-30 (review-gate-consistency), Requirement:
// Self-tests (rules "Search cases, both guards", "Search case stubs", "Missing stub", and "Existing tests");
// specs/spec-hooks-bash-guards.md, Requirement: Read-only search form; NFR-035, FR-385.
// Public interface: GUARDS and selfTest of hooks/impl/health-check.js, and the hooks/health-check.js command.
//
// Run: node --test tests/hooks/health-check-search-cases.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const hc = require(path.join(PLUGIN, "hooks", "impl", "health-check.js"));
const SPEC = "spec-hooks-health-check.md Change Log 2026-12-30 Requirement: Self-tests";
const GUARD_SPEC = "spec-hooks-bash-guards.md Requirement: Read-only search form";

const NAMES = ["consistency-check-only", "sa-mermaid-only"];
const AGENTS = { "consistency-check-only": "planner", "sa-mermaid-only": "solutions-architect" };
const STUBS = ["findGitRoot", "isRegularFile", "readDenyRuleApplies"];
const ROOT = "/assist-selftest/project";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hc-search-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function guard(name) {
  const g = hc.GUARDS.find((x) => x.name === name);
  assert.ok(g, name);
  return g;
}

function commandOf(c) {
  return String((c.tool_input && c.tool_input.command) || "");
}

// A search case is a case whose command starts with grep or find.
function searches(list) {
  return list.filter((c) => /^\s*(grep|find)\s/.test(commandOf(c)));
}

// The folder case of the spec table: the one search case whose stubs say "not a regular file, rule applies".
function isFolderCase(c) {
  return commandOf(c) === "grep -n 'x' specs" && c.isRegularFile(c.cwd) === false;
}

function stubbedCase(name, command) {
  return {
    tool_name: "Bash",
    agent_type: AGENTS[name],
    cwd: ROOT,
    label: "test search " + command,
    tool_input: { command },
    findGitRoot: () => ROOT,
    isRegularFile: () => true,
    readDenyRuleApplies: () => false,
  };
}

// Runs hooks/health-check.js with every user-level location inside a fresh temporary folder.
function runHealth(args, userSettings) {
  const dir = fs.mkdtempSync(path.join(tmp, "run-"));
  const home = path.join(dir, "home");
  const config = path.join(home, ".claude");
  const data = path.join(dir, "data");
  fs.mkdirSync(config, { recursive: true });
  fs.mkdirSync(data);
  if (userSettings !== undefined) fs.writeFileSync(path.join(config, "settings.json"), userSettings);
  const env = Object.assign({}, process.env, {
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: config,
    CLAUDE_PLUGIN_DATA: data,
  });
  delete env.CLAUDE_PLUGIN_ROOT;
  delete env.CLAUDE_PROJECT_DIR;
  const r = childProcess.spawnSync(process.execPath, [path.join(PLUGIN, "hooks", "health-check.js")].concat(args), {
    cwd: dir,
    env,
    input: "",
    encoding: "utf8",
    timeout: 60000,
  });
  const disabledFile = path.join(data, "hooks-disabled.json");
  const disabled = fs.existsSync(disabledFile) ? JSON.parse(fs.readFileSync(disabledFile, "utf8")) : {};
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, disabled };
}

const PASS_LINES = [
  "  consistency-check-only: PASS (10 allow cases, 19 deny cases)",
  "  sa-mermaid-only: PASS (20 allow cases, 39 deny cases)",
];

NAMES.forEach((name) => {
  test("[AC-2 Search cases in both corpora | " + SPEC + " | NFR-035 FR-385] " + name + " holds permitted and rule-breaking searches, each judged as listed", () => {
    const g = guard(name);
    const allow = searches(g.allow).map(commandOf);
    assert.ok(allow.length >= 3, "permitted searches: " + allow.length);
    assert.ok(allow.some((c) => /^grep\s.*\|\s*(head|sort|wc)\b/.test(c)), "a grep piped into a filter");
    assert.ok(allow.some((c) => /^grep\s.*\s-e\s/.test(c)), "a grep with -e");
    assert.ok(allow.some((c) => /^find\s/.test(c)), "a find");
    const deny = searches(g.deny);
    assert.ok(deny.length >= 11, "rule-breaking searches: " + deny.length);
    assert.ok(deny.some((c) => c.findGitRoot(c.cwd) === null), "a search with no git root");
    const result = hc.selfTest(g);
    assert.strictEqual(result.ok, true, JSON.stringify(result));
  });

  test("[AC-2 Search cases in both corpora (stubs) | " + SPEC + " | NFR-035 FR-385] every search case of " + name + " carries a cwd and the three stubs, and only the folder case reports a Read deny rule", () => {
    const g = guard(name);
    const all = searches(g.allow).concat(searches(g.deny));
    assert.ok(all.length > 0);
    all.forEach((c) => {
      assert.strictEqual(typeof c.cwd, "string", commandOf(c));
      STUBS.forEach((k) => assert.strictEqual(typeof c[k], "function", k + " of " + commandOf(c)));
      if (isFolderCase(c)) return;
      assert.strictEqual(c.isRegularFile(c.cwd), true, "isRegularFile of " + commandOf(c));
      assert.strictEqual(c.readDenyRuleApplies(c.cwd), false, "readDenyRuleApplies of " + commandOf(c));
    });
  });

  test("[AC-2 Search cases in both corpora (folder under a Read deny rule) | " + SPEC + " | FR-385 NFR-035] " + name + " denies grep -n 'x' specs with a non-regular file and a rule in force", () => {
    const hits = guard(name).deny.filter((c) => commandOf(c) === "grep -n 'x' specs" && typeof c.isRegularFile === "function" && c.isRegularFile(c.cwd) === false);
    assert.strictEqual(hits.length >= 1, true, "folder case present");
    assert.strictEqual(hits[0].readDenyRuleApplies(hits[0].cwd), true);
  });

  test("[AC-2 Search cases in both corpora (zero value) | " + SPEC + " | FR-385 NFR-035] " + name + " holds the zero-value deny case", () => {
    const hits = guard(name).deny.filter((c) => commandOf(c) === "grep -n -A0 'x' specs/a.md");
    assert.ok(hits.length >= 1, "zero value case present");
  });

  test("[AC-2 Search cases in both corpora (over-long command) | " + SPEC + " | FR-385 NFR-035] " + name + " holds a deny search of 8193 characters padded with trailing spaces", () => {
    const hits = guard(name).deny.filter((c) => commandOf(c).length === 8193 && commandOf(c).replace(/ +$/, "") === "grep -n 'x' specs/a.md");
    assert.ok(hits.length >= 1, "over-long case present");
  });

  test("[AC-3 Search case with a missing stub (control) | " + SPEC + " | NFR-035] the " + name + " wrapper does not throw for a fully stubbed grep or find", () => {
    const g = guard(name);
    ["grep -n 'x' specs/a.md", "find specs -type f"].forEach((command) => {
      assert.doesNotThrow(() => g.evaluate(stubbedCase(name, command)), command);
    });
  });

  STUBS.forEach((stub) => {
    test("[AC-3 Search case with a missing stub | " + SPEC + " | NFR-035] the " + name + " wrapper throws for a search case without " + stub + ", and the self-test lists the case", () => {
      const g = guard(name);
      ["grep -n 'x' specs/a.md", "find specs -type f"].forEach((command) => {
        const c = stubbedCase(name, command);
        delete c[stub];
        assert.throws(() => g.evaluate(c), Error, command);
        const result = hc.selfTest(Object.assign({}, g, { allow: [c], deny: [] }));
        assert.strictEqual(result.ok, false, command);
        assert.strictEqual(result.errors.length, 1, JSON.stringify(result));
      });
    });
  });
});

test("[AC-3 Search case with a missing stub (mermaid) | " + SPEC + " | NFR-035] a sa-mermaid-only mermaid case with a cwd needs findGitRoot only", () => {
  const c = stubbedCase("sa-mermaid-only", "mmdc -i specs/a.mmd -o specs/a.png");
  delete c.isRegularFile;
  delete c.readDenyRuleApplies;
  assert.doesNotThrow(() => guard("sa-mermaid-only").evaluate(c));
});

test("[AC-1 Consistency-check guard self-test passes | " + SPEC + " | NFR-035] the report shows PASS with the exact corpus sizes of both guards", () => {
  const r = runHealth([]);
  PASS_LINES.forEach((line) => assert.ok(r.stdout.includes(line), r.stdout));
});

[
  ["the deny entry Read", JSON.stringify({ permissions: { deny: ["Read"] } })],
  ["invalid JSON", "{ not json"],
].forEach(([label, settings]) => {
  test("[AC Self-test under a user's Read deny rule | " + GUARD_SPEC + " | FR-385 NFR-035] with user settings holding " + label + ", every case passes in both modes and neither guard is disabled", () => {
    NAMES.forEach((name) => {
      assert.ok(
        searches(guard(name).allow).some((c) => /^grep\s(.*\s)?-[A-Za-z]*r/.test(commandOf(c))),
        name + " has a permitted recursive grep"
      );
    });
    const report = runHealth([], settings);
    assert.strictEqual(report.status, 0, report.stderr);
    PASS_LINES.forEach((line) => assert.ok(report.stdout.includes(line), report.stdout));
    const start = runHealth(["--session-start"], settings);
    assert.strictEqual(start.status, 0, start.stderr);
    [report, start].forEach((r) => {
      NAMES.forEach((name) => assert.ok(!(name in r.disabled), name + " disabled: " + JSON.stringify(r.disabled)));
    });
    NAMES.forEach((name) => assert.ok(!start.stdout.includes(name), start.stdout));
  });
});
