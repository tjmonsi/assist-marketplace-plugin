// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the read-only search form of the two Bash guards on the planning-chain editors.
//
// Sources: specs/spec-hooks-bash-guards.md (Requirement: Read-only search form, rules 1 to 8; Requirement: Judged
// command length; Requirement: Mermaid guard deny reason; Requirement: Consistency-check command allowlist, rule 6); FR-384, FR-385, NFR-052;
// docs/task-plans/done/task-plan-editor-search-and-spec-check-20261231-1800.md, Steps 1, 7, 8, and 11:
// hooks/lib/search-command.js exports isReadOnlySearch(command, cwd, options) and returns a boolean; the options
// findGitRoot, isRegularFile, readDenyRuleApplies, and managedDir replace the disk and settings access; guard cases
// call evaluate(input, options) of hooks/impl/ in process. The modules are required inside each test, so a missing
// module fails each case on its own.
//
// No case reads real settings: readDenyRuleApplies is stubbed, and HOME, USERPROFILE, and CLAUDE_CONFIG_DIR point
// at temporary folders. The child-process cases run only find and unrelated commands, which read no settings.
// The settings lookup itself is tested in read-only-search-deny-rules.test.js.
//
// Traceability format: [AC-N | spec Requirement | FR/NFR ids]. AC-N is the position of the Scenario inside its
// Requirement. The spec carries no SPEC-NNN id.
//
// Run: node --test tests/hooks/read-only-search.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const PREDICATE = path.join(PLUGIN, "hooks", "lib", "search-command.js");
const CHECK_HOOK = path.join(PLUGIN, "hooks", "consistency-check-only.js");
const MERMAID_HOOK = path.join(PLUGIN, "hooks", "sa-mermaid-only.js");
const CHECK_IMPL = path.join(PLUGIN, "hooks", "impl", "consistency-check-only.js");
const MERMAID_IMPL = path.join(PLUGIN, "hooks", "impl", "sa-mermaid-only.js");
const CHECK_FORM = "node " + PLUGIN + "/scripts/check-requirements-consistency.js docs/requirements";
const EDITORS = ["requirements-gatherer", "solutions-architect", "task-planner", "planner"];
const REQ = "spec-hooks-bash-guards.md Requirement: Read-only search form";

function tag(ac, extra) {
  return "[" + ac + " | " + REQ + (extra ? " " + extra : "") + " | FR-384 FR-385 NFR-052]";
}

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "rosearch-")));
const ROOT = path.join(tmp, "r");
const NOGIT = path.join(tmp, "nogit");
const DATA = path.join(tmp, "data");
const HOME = path.join(tmp, "home");
const CONFIG = path.join(tmp, "config");
const MANAGED = path.join(tmp, "managed");
[ROOT, path.join(ROOT, ".git"), NOGIT, DATA, HOME, CONFIG, MANAGED].forEach((d) => fs.mkdirSync(d));

// Each test file runs in its own process, so these settings stay inside this file.
process.env.HOME = HOME;
process.env.USERPROFILE = HOME;
process.env.CLAUDE_CONFIG_DIR = CONFIG;
process.env.CLAUDE_PLUGIN_ROOT = PLUGIN;
process.env.CLAUDE_PLUGIN_DATA = DATA;
delete process.env.CLAUDE_PROJECT_DIR;

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function stubs(extra) {
  return Object.assign(
    {
      findGitRoot: () => "/r",
      isRegularFile: () => true,
      readDenyRuleApplies: () => false,
      managedDir: MANAGED,
    },
    extra || {}
  );
}

// The spec writes the project root as /r.
const PERMITTED = [
  "grep -rn 'FR-385' specs docs/requirements | head -n 20",
  "grep -rnE 'SHALL|MUST$' specs",
  "grep -rn --include='*.md' -e 'FR-384' -e '-exec' specs | sort -u | wc -l",
  "grep -n -A3 'Known limitations' \"specs/my dir/a.md\"",
  "grep -c 'x' /r/specs/a.md",
  "find specs -maxdepth 1 -type f -name 'spec-*.md' | sort | head -5",
  "find . '(' -name '*.md' -o -name '*.json' ')' -not -path './node_modules/*'",
];

const BOUNDARY_PERMITTED = [
  ["leading and trailing space, tab, and line breaks are trimmed", "\n \tgrep -rn 'x' specs \t\n"],
  ["six-digit context number", "grep -m 123456 -C2 'x' specs"],
  ["a number with leading zeros that is not zero", "grep -n -m 000001 -A10 -B 01 'x' specs/a.md"],
  ["a zero depth for find", "find specs -maxdepth 0"],
  ["--color=never", "grep --color=never -rn 'x' specs"],
  ["exclude globs", "grep -r --exclude='*.png' --exclude-dir='node_modules' 'x' specs"],
  ["pattern flags of find", "find specs -iname '*.MD' -a -ipath '*a*' -prune -o -print"],
  ["sort key, separator, head attached", "grep -rn 'x' specs | sort -t : -k 1.2nr,3 | head -n5"],
  ["sort key attached, wc flags", "find specs -mindepth 1 -type d | sort -k2 | wc -lwcm"],
  ["the root itself as an operand", "grep -rn 'x' /r"],
  ["adjacent quoted pieces make one pattern", "grep -rn 'x''y' specs"],
  ["quoted negation", "find specs '!' -name '*.md'"],
];

// Each case breaks one rule. The commands the spec lists are kept as written; where one of them breaks a second rule,
// a case that breaks only the named rule follows it.
const DENIED = [
  ["unquoted tilde", "grep -rn 'x' ~/specs"],
  ["unquoted brace", "grep -rn 'x' {specs,docs}"],
  ["unquoted glob", "grep -n 'x' specs/*.md"],
  ["unquoted backslash", "grep -rn 'x' spec\\s"],
  ["unquoted variable", "grep -rn 'x' $HOME"],
  ["variable in double quotes", "grep -rn 'x' \"$HOME\""],
  ["substitution in double quotes", "grep -rn 'x' \"$(pwd)\""],
  ["pattern not in single quotes", "grep -rn \"x\" specs"],
  ["unclosed quote", "grep -rn 'x specs"],
  ["unclosed quote on the path only", "grep -rn 'x' 'specs"],
  ["quoted flag", "find specs '-delete'"],
  ["flag split by quotes", "find specs -del'ete'"],
  ["flag that runs a program", "find specs -exec cat '{}' '+'"],
  ["ugrep flag that runs a program", "grep -rn --filter='*:cat' 'x' specs"],
  ["flag that follows symlinks", "grep -Rn 'x' specs"],
  ["patterns from a file", "grep -rn -f p.txt specs"],
  ["start points from a file", "find -files0-from list.txt"],
  ["start points from a file, with a start point", "find specs -files0-from specs/list.txt"],
  ["path as a flag value", "find specs -newer /etc/hostname"],
  ["unlisted flag with a value inside the project", "find specs -newer specs/a.md"],
  ["path as an attached flag value", "grep -rn --exclude-from=/etc/hostname 'x' specs"],
  ["unlisted attached flag with a value inside the project", "grep -rn --exclude-from=specs/a.txt 'x' specs"],
  ["-e makes the operand a path", "grep -rn -e 'x' /etc/hostname"],
  ["-e after an operand", "grep -rn specs -e 'x'"],
  ["-e after a quoted operand", "grep -rn 'y' -e 'x' specs"],
  ["climbing path", "grep -rn 'x' specs/../../other"],
  ["absolute path outside the project", "grep -rn 'x' /etc"],
  ["sibling that shares the root's prefix", "grep -rn 'x' /r-other/specs"],
  ["root in another case", "grep -rn 'x' /R/specs"],
  ["no path for grep", "grep -rn 'x'"],
  ["no path for find", "find -type f"],
  ["program given by path", "/usr/bin/grep -rn 'x' specs"],
  ["filter with a file operand", "grep -rn 'x' specs | head -n 5 README.md"],
  ["sort -o with a file", "grep -rn 'x' specs | sort -o out.txt"],
  ["sort -o alone", "grep -rn 'x' specs | sort -o"],
  ["sort writes a file through a long flag", "grep -rn 'x' specs | sort --output=out.txt"],
  ["sort runs a program", "grep -rn 'x' specs | sort --compress-program=sh"],
  ["wc reads names from a file", "find specs -type f | wc --files0-from=list.txt"],
  ["sort reads names from a file", "find specs -type f | sort --files0-from=list.txt"],
  ["xargs stage", "find specs -type f | xargs cat"],
  ["or chain", "grep -rn 'x' specs || ls"],
  ["and chain", "grep -rn 'x' specs && ls"],
  ["redirection", "grep -rn 'x' specs > out.txt"],
  ["newline inside the command", "grep -rn 'x' specs\nls"],
  ["carriage return inside the command", "grep -rn 'x' specs\rls"],
  ["NUL inside the command", "grep -rn 'x' specs\u0000"],
  ["semicolon", "grep -rn 'x' specs; ls"],
  ["background", "grep -rn 'x' specs &"],
  ["input redirection", "grep -rn 'x' specs < p.txt"],
  ["backtick", "grep -rn 'x' `pwd`"],
  ["backtick in double quotes", "grep -rn 'x' \"`pwd`\""],
  ["history character", "grep -rn 'x' !specs"],
  ["comment character", "grep -rn 'x' specs #c"],
  ["word that starts with =", "grep -rn 'x' =specs"],
  ["empty last stage", "grep -rn 'x' specs |"],
  ["empty first stage", "| head -n 1"],
  ["double dash", "grep -rn -- 'x' specs"],
  ["lone dash", "grep -rn 'x' specs -"],
  ["empty pattern", "grep -rn '' specs"],
  ["pattern only partly quoted", "grep -rn 'a'b specs"],
  ["unquoted include glob value", "grep -rn --include=a.md 'x' specs"],
  ["find pattern not quoted", "find specs -name a.md"],
  ["seven-digit number", "grep -m 1234567 'x' specs"],
  ["zero -A attached", "grep -n -A0 'x' specs/a.md"],
  ["zero -m as the next word", "grep -n -m 00 'x' specs/a.md"],
  ["zero -m attached", "grep -n -m0 'x' specs/a.md"],
  ["zero -B as the next word", "grep -n -B 0 'x' specs/a.md"],
  ["zero -C of six digits", "grep -n -C000000 'x' specs/a.md"],
  ["unlisted -type value", "find specs -type x"],
  ["sort key out of form", "grep -rn 'x' specs | sort -k a"],
  ["two-character sort separator", "grep -rn 'x' specs | sort -t ab"],
  ["grep as a later stage", "find specs -type f | grep 'x' specs"],
  ["filter as the first stage", "head -n 5"],
  ["drive letter that is not absolute", "grep -rn 'x' C:specs"],
  ["empty path", "grep -rn 'x' ''"],
];

function predicate(command, cwd, options) {
  return require(PREDICATE).isReadOnlySearch(command, cwd, options);
}

PERMITTED.forEach((command) => {
  test(tag("AC-1 Permitted searches, valid") + " predicate accepts " + JSON.stringify(command), () => {
    assert.strictEqual(predicate(command, "/r", stubs()), true);
  });
});

BOUNDARY_PERMITTED.forEach(([label, command]) => {
  test(tag("AC-1 Permitted searches, boundary", "rules 1 to 6") + " predicate accepts " + label, () => {
    assert.strictEqual(predicate(command, "/r", stubs()), true, command);
  });
});

DENIED.forEach(([label, command]) => {
  test(tag("AC-2 Denied searches and AC-3 Newline, invalid and injection", "rules 1 to 6") + " predicate refuses: " + label, () => {
    assert.strictEqual(predicate(command, "/r", stubs()), false, command);
  });
});

test(tag("AC-4 Search with no git root", "rule 7") + " a walk that finds nothing, or a missing or relative cwd, refuses the search", () => {
  const command = "grep -rn 'x' specs";
  assert.strictEqual(predicate(command, "/r", stubs()), true);
  assert.strictEqual(predicate(command, "/r", stubs({ findGitRoot: () => null })), false);
  assert.strictEqual(predicate(command, undefined, stubs()), false);
  assert.strictEqual(predicate(command, "r/sub", stubs()), false);
});

test(tag("AC-4 Search with no git root", "rule 7") + " the git root is looked up once, and only after rules 1 to 5 pass", () => {
  let calls = 0;
  const options = stubs({ findGitRoot: () => { calls += 1; return "/r"; } });
  assert.strictEqual(predicate("grep -rn 'x' /r/a /r/b specs", "/r", options), true);
  assert.strictEqual(calls, 1);
  calls = 0;
  ["grep -rn 'x' $HOME", "grep -rn \"x\" specs", "grep -rn 'x'", "find specs -delete"].forEach((command) => {
    assert.strictEqual(predicate(command, "/r", options), false, command);
  });
  assert.strictEqual(calls, 0);
});

test(tag("AC-1 Permitted searches and AC-2 Denied searches, path case", "rule 6; Mermaid guard paths rule 4") + " case counts for a POSIX root", () => {
  assert.strictEqual(predicate("grep -n 'x' /r/specs/a.md", "/r", stubs()), true);
  assert.strictEqual(predicate("grep -n 'x' /R/specs/a.md", "/r", stubs()), false);
  const mixed = stubs({ findGitRoot: () => "/Work/Proj" });
  assert.strictEqual(predicate("grep -n 'x' /Work/Proj/a.md", "/Work/Proj", mixed), true);
  assert.strictEqual(predicate("grep -n 'x' /work/proj/a.md", "/Work/Proj", mixed), false);
});

[
  ["forward slashes", "C:/Proj"],
  ["backslashes from the walk", "C:\\Proj"],
].forEach(([label, root]) => {
  test(tag("AC-1 Permitted searches, path case", "rule 6; Mermaid guard paths rule 4") + " case is ignored for a drive-letter root, " + label, () => {
    const options = stubs({ findGitRoot: () => root });
    assert.strictEqual(predicate("grep -n 'x' c:/PROJ/specs/a.md", "C:/Proj", options), true);
    assert.strictEqual(predicate("grep -n 'x' C:/Proj/specs/a.md", "C:/Proj", options), true);
    assert.strictEqual(predicate("grep -n 'x' D:/Proj/specs/a.md", "C:/Proj", options), false);
    assert.strictEqual(predicate("grep -n 'x' c:/Proj-other/a.md", "C:/Proj", options), false);
  });
});

// ---------------------------------------------------------------------------
// Both guards, in process
// ---------------------------------------------------------------------------

const GUARD_NAME = new Map([[CHECK_IMPL, "consistency-check-only"], [MERMAID_IMPL, "sa-mermaid-only"]]);

function guardsFor(agent) {
  return agent === "solutions-architect" ? [CHECK_IMPL, MERMAID_IMPL] : [CHECK_IMPL];
}

function evaluate(impl, agent, command, options, cwd) {
  const result = require(impl).evaluate(
    {
      hook_event_name: "PreToolUse",
      session_id: "s-search",
      cwd: cwd === undefined ? "/r" : cwd,
      agent_type: agent,
      tool_name: "Bash",
      tool_input: { command: command },
    },
    options || stubs()
  );
  return { denied: !!result && result.deny === true, reason: result && result.reason, result };
}

function expectGuards(agent, command, denied, options, cwd) {
  guardsFor(agent).forEach((impl) => {
    assert.strictEqual(
      evaluate(impl, agent, command, options, cwd).denied,
      denied,
      GUARD_NAME.get(impl) + " " + agent + ": " + JSON.stringify(command.slice(0, 120))
    );
  });
}

EDITORS.forEach((agent) => {
  test(tag("AC-1 Permitted searches") + " no guard denies a listed search by " + agent, () => {
    PERMITTED.concat(BOUNDARY_PERMITTED.map((c) => c[1])).forEach((command) => {
      expectGuards(agent, command, false);
      expectGuards("assist-plugin:" + agent, command, false);
    });
  });

  test(tag("AC-2 Denied searches and AC-3 Newline") + " each guard denies every listed search of " + agent, () => {
    DENIED.forEach(([, command]) => {
      assert.strictEqual(predicate(command, "/r", stubs()), false, command);
      // A command that starts with another program is not a search; the guards deny it by their other rules.
      expectGuards(agent, command, true);
    });
  });
});

test(tag("AC-4 Search with no git root") + " both guards deny a search when the walk finds nothing, and allow it otherwise", () => {
  const command = "grep -rn 'x' specs";
  expectGuards("solutions-architect", command, false);
  expectGuards("solutions-architect", command, true, stubs({ findGitRoot: () => null }));
});

// ---------------------------------------------------------------------------
// Judged command length
// ---------------------------------------------------------------------------

const LIMIT = 8192;
const LEN = "spec-hooks-bash-guards.md Requirement: Judged command length";

function pad(command, length) {
  return command + " ".repeat(length - command.length);
}

EDITORS.forEach((agent) => {
  test("[AC-1 Command at the limit, AC-2 Command over the limit, boundary | " + LEN + " | FR-385 NFR-052] " + agent + ": 8192 characters pass, 8193 are denied", () => {
    const search = "grep -n 'x' specs/a.md";
    expectGuards(agent, pad(search, LIMIT), false);
    expectGuards(agent, pad(search, LIMIT + 1), true);
    expectGuards(agent, " ".repeat(LIMIT + 1 - search.length) + search, true);
    expectGuards(agent, pad(CHECK_FORM, LIMIT), false);
    expectGuards(agent, pad(CHECK_FORM, LIMIT + 1), true);
  });
});

test("[AC-2 Command over the limit, mermaid form | " + LEN + " | FR-385 NFR-052] the limit applies to the mermaid form too", () => {
  const mmdc = "mmdc -i specs/a.mmd -o specs/a.png";
  expectGuards("solutions-architect", pad(mmdc, LIMIT), false);
  expectGuards("solutions-architect", pad(mmdc, LIMIT + 1), true);
  expectGuards("solutions-architect", pad("grep -n 'x' specs/a.md", LIMIT), false);
});

test("[AC-2 Command over the limit, before any form is parsed | " + LEN + " | FR-385 NFR-052] no git-root walk, file test, or settings lookup runs for an over-long search", () => {
  let calls = 0;
  const count = (value) => () => { calls += 1; return value; };
  const options = stubs({ findGitRoot: count("/r"), isRegularFile: count(false), readDenyRuleApplies: count(false) });
  expectGuards("solutions-architect", pad("grep -rn 'x' specs", LIMIT + 1), true, options);
  assert.strictEqual(calls, 0);
  expectGuards("solutions-architect", pad("grep -rn 'x' specs", LIMIT), false, options);
});

test("[AC-2 Command over the limit, unit of length | " + LEN + " | FR-385] the length is counted in UTF-16 code units", () => {
  const head = "grep -n '";
  const tail = "' specs/a.md";
  const count = Math.ceil((LIMIT + 1 - head.length - tail.length) / 2);
  const command = head + "\u{1D11E}".repeat(count) + tail;
  assert.ok(command.length > LIMIT && Array.from(command).length < LIMIT);
  expectGuards("solutions-architect", head + "\u{1D11E}" + tail, false);
  expectGuards("solutions-architect", command, true);
});

test("[AC-2 Command over the limit, unjudged agent | " + LEN + " | FR-385] an agent the guards do not judge is unaffected", () => {
  const command = pad("grep -n 'x' specs/a.md", LIMIT + 1);
  expectGuards("solutions-architect", command, true);
  assert.strictEqual(evaluate(CHECK_IMPL, "assist-plugin:developer", command).denied, false);
  assert.strictEqual(evaluate(MERMAID_IMPL, "assist-plugin:developer", command).denied, false);
});

// ---------------------------------------------------------------------------
// Deny reasons
// ---------------------------------------------------------------------------

const INSTALL = "npm install -g @mermaid-js/mermaid-cli";

// The search example of a reason: a backtick span with a program and at least two arguments, or else a piped find.
function examples(reason) {
  const spans = (reason.match(/`[^`]+`/g) || [])
    .map((s) => s.slice(1, -1))
    .filter((s) => /^(grep|find)\s+\S+\s+\S/.test(s));
  if (spans.length) return spans;
  const m = reason.match(/\bfind [^`\n]*?\|\s*(?:head(?: -n)? -?\d+|sort|wc -l)/);
  return m ? [m[0]] : [];
}

[
  [CHECK_IMPL, "planner", "[rule 6 | spec-hooks-bash-guards.md Requirement: Consistency-check command allowlist | FR-385]"],
  [MERMAID_IMPL, "solutions-architect", "[AC-1 Reason names the install command | spec-hooks-bash-guards.md Requirement: Mermaid guard deny reason | FR-092 FR-385]"],
].forEach(([impl, agent, trace]) => {
  const name = GUARD_NAME.get(impl);

  test(trace + " " + name + " names a search example and the limit under a Read deny rule", () => {
    const r = evaluate(impl, agent, "rm -rf build");
    assert.strictEqual(r.denied, true);
    assert.ok(!("updatedInput" in r.result));
    assert.match(r.reason, /search/i);
    assert.match(r.reason, /Read deny rule/i);
    assert.match(r.reason, /regular file/i);
    assert.match(r.reason, /(^|[^A-Za-z])-r\b/);
    assert.match(r.reason, /\bfind\b/);
    const found = examples(r.reason);
    assert.ok(found.length >= 1, "no search example in: " + r.reason);
    assert.ok(r.reason.indexOf(found[0]) < r.reason.search(/Read deny rule/i), "the limit follows the example: " + r.reason);
  });

  test(trace + " the example in the " + name + " reason passes the predicate, also with a Read deny rule in force", () => {
    const found = examples(evaluate(impl, agent, "rm -rf build").reason || "");
    assert.ok(found.length >= 1, "no search example");
    found.forEach((example) => {
      [false, true].forEach((rule) => {
        const options = stubs({ readDenyRuleApplies: () => rule, isRegularFile: () => false });
        // Without a rule any form passes; with one, a named operand that is a folder may not be grep's.
        assert.strictEqual(predicate(example, "/r", options), true, example + " rule=" + rule);
      });
    });
  });
});

test("[AC-1 Reason names the install command | spec-hooks-bash-guards.md Requirement: Mermaid guard deny reason | FR-092 FR-385] the install command stays last, after the search and limit sentences", () => {
  const r = evaluate(MERMAID_IMPL, "solutions-architect", "rm -rf build");
  assert.strictEqual(r.denied, true);
  assert.ok(r.reason.trim().replace(/[`.]+$/, "").endsWith(INSTALL), r.reason);
  const limit = r.reason.search(/Read deny rule/i);
  assert.ok(limit >= 0 && limit < r.reason.indexOf(INSTALL), r.reason);
});

// ---------------------------------------------------------------------------
// The registered hooks as processes: find reads no settings file
// ---------------------------------------------------------------------------

function hook(entry, agent, command, cwd) {
  const r = childProcess.spawnSync(process.execPath, [entry], {
    cwd: cwd,
    env: Object.assign({}, process.env),
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      session_id: "s-search",
      cwd: cwd,
      agent_type: agent,
      tool_name: "Bash",
      tool_input: { command: command },
    }),
    encoding: "utf8",
    timeout: 30000,
  });
  assert.strictEqual(r.status, 0, r.stderr);
  const out = r.stdout.trim() === "" ? null : JSON.parse(r.stdout);
  const h = out && out.hookSpecificOutput;
  return !!h && h.permissionDecision === "deny";
}

test(tag("AC-1 Permitted searches and AC-4 Search with no git root") + " both registered hooks allow a find inside the project and deny it with no git root", () => {
  [CHECK_HOOK, MERMAID_HOOK].forEach((entry) => {
    assert.strictEqual(hook(entry, "solutions-architect", "find specs -type f", ROOT), false, entry);
    assert.strictEqual(hook(entry, "solutions-architect", "find specs -type f", NOGIT), true, entry);
    assert.strictEqual(hook(entry, "solutions-architect", "find specs -delete", ROOT), true, entry);
  });
});
