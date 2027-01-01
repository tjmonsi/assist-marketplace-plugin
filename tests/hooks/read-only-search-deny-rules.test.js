// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for rule 8 of the read-only search form: a broad grep is denied while a Read deny rule
// applies.
//
// Sources: specs/spec-hooks-bash-guards.md (Requirement: Read-only search form, rule 8 and its Scenarios); FR-384,
// FR-385, NFR-052; docs/task-plans/done/task-plan-editor-search-and-spec-check-20261231-1800.md, Steps 7, 11, 16, and 17.
// Public interface: isReadOnlySearch(command, cwd, options) of hooks/lib/search-command.js, and evaluate(input,
// options) of hooks/impl/consistency-check-only.js and hooks/impl/sa-mermaid-only.js; options isRegularFile,
// readDenyRuleApplies, managedDir, findGitRoot.
//
// No case reads real settings: every case points HOME, USERPROFILE, CLAUDE_CONFIG_DIR, and CLAUDE_PROJECT_DIR at
// temporary folders (or unsets or empties them), and points managedDir at a temporary folder or stubs
// readDenyRuleApplies. The one case that omits managedDir mocks the file system so no settings path is read.
//
// Traceability format: [AC-N | spec Requirement | FR/NFR ids]. AC-N is the position of the Scenario inside its
// Requirement. The spec carries no SPEC-NNN id.
//
// Run: node --test tests/hooks/read-only-search-deny-rules.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PLUGIN = path.resolve(__dirname, "..", "..", "plugins", "assist-plugin");
const PREDICATE = path.join(PLUGIN, "hooks", "lib", "search-command.js");
const CHECK_IMPL = path.join(PLUGIN, "hooks", "impl", "consistency-check-only.js");
const MERMAID_IMPL = path.join(PLUGIN, "hooks", "impl", "sa-mermaid-only.js");
const CHECK_FORM = "node " + PLUGIN + "/scripts/check-requirements-consistency.js docs/requirements";
const EDITORS = ["requirements-gatherer", "solutions-architect", "task-planner", "planner"];
const REQ = "spec-hooks-bash-guards.md Requirement: Read-only search form rule 8";
const RULE = { permissions: { deny: ["Read(./secrets/**)"] } };
const BROAD = "grep -rn 'x' specs";
const NAMED = "grep -n 'x' specs/a.md";
const IS_ROOT = typeof process.getuid === "function" && process.getuid() === 0;

function tag(ac) {
  return "[" + ac + " | " + REQ + " | FR-384 FR-385 NFR-052]";
}

const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "rodeny-")));
const locked = [];
after(() => {
  locked.forEach((p) => { try { fs.chmodSync(p, 0o700); } catch (e) { /* already removed */ } });
  fs.rmSync(base, { recursive: true, force: true });
});

process.env.HOME = path.join(base, "no-home");
process.env.USERPROFILE = process.env.HOME;
process.env.CLAUDE_CONFIG_DIR = path.join(base, "no-config");
process.env.CLAUDE_PLUGIN_ROOT = PLUGIN;
process.env.CLAUDE_PLUGIN_DATA = path.join(base, "data");
delete process.env.CLAUDE_PROJECT_DIR;

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return file;
}

// A fresh set of temporary folders: a repository with specs/a.md, a symlink to it, and empty settings places.
function world() {
  const top = fs.mkdtempSync(path.join(base, "w-"));
  const w = {
    top,
    root: path.join(top, "repo"),
    project: path.join(top, "project"),
    home: path.join(top, "home"),
    config: path.join(top, "config"),
    managed: path.join(top, "managed"),
  };
  [path.join(w.root, ".git"), w.project, w.home, w.config, w.managed].forEach((d) => fs.mkdirSync(d, { recursive: true }));
  write(path.join(w.root, "specs", "a.md"), "x\n");
  fs.symlinkSync("a.md", path.join(w.root, "specs", "link.md"));
  w.env = {
    HOME: w.home,
    USERPROFILE: w.home,
    CLAUDE_CONFIG_DIR: w.config,
    CLAUDE_PROJECT_DIR: w.root,
  };
  return w;
}

// env values of undefined unset the variable.
function withEnv(env, fn) {
  const saved = {};
  Object.keys(env).forEach((k) => {
    saved[k] = process.env[k];
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  });
  try {
    return fn();
  } finally {
    Object.keys(saved).forEach((k) => {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    });
  }
}

function predicate(w, command, cwd, options) {
  return withEnv(w.env, () =>
    require(PREDICATE).isReadOnlySearch(command, cwd || w.root, Object.assign({ managedDir: w.managed }, options))
  );
}

function denies(w, impl, agent, command, cwd) {
  return withEnv(w.env, () => {
    const result = require(impl).evaluate(
      {
        hook_event_name: "PreToolUse",
        session_id: "s-deny",
        cwd: cwd || w.root,
        agent_type: agent,
        tool_name: "Bash",
        tool_input: { command: command },
      },
      { managedDir: w.managed }
    );
    return !!result && result.deny === true;
  });
}

// The predicate, consistency-check-only for every editor, and sa-mermaid-only for solutions-architect agree.
function expect(w, command, permitted, cwd) {
  assert.strictEqual(predicate(w, command, cwd), permitted, "predicate: " + command);
  EDITORS.forEach((agent) => {
    assert.strictEqual(denies(w, CHECK_IMPL, agent, command, cwd), !permitted, "consistency-check-only " + agent + ": " + command);
  });
  assert.strictEqual(denies(w, MERMAID_IMPL, "solutions-architect", command, cwd), !permitted, "sa-mermaid-only: " + command);
}

// ---------------------------------------------------------------------------
// Broad grep under a Read deny rule
// ---------------------------------------------------------------------------

[
  ["recursive flag on a folder", "grep -rn 'x' specs"],
  ["recursive flag on a regular file", "grep -rn 'x' specs/a.md"],
  ["folder, no recursive flag", "grep -n 'x' specs"],
  ["symlink", "grep -n 'x' specs/link.md"],
  ["missing file beside a regular one", "grep -n 'x' specs/a.md specs/none.md"],
  ["folder after -e", "grep -n -e 'x' specs/a.md specs"],
  ["lstat error below a regular file", "grep -n 'x' specs/a.md/none"],
  ["recursive flag in its own word", "grep -r 'x' specs/a.md"],
  ["recursive flag last in a cluster", "grep -lr 'x' specs/a.md"],
].forEach(([label, command]) => {
  test(tag("AC-5 Broad grep under a Read deny rule") + " denied: " + label, () => {
    const w = world();
    expect(w, NAMED, true);
    write(path.join(w.root, ".claude", "settings.json"), RULE);
    expect(w, command, false);
  });
});

test(tag("AC-6 Other forms under a Read deny rule") + " a named regular file, a piped one, find, and the check form pass", () => {
  const w = world();
  write(path.join(w.root, ".claude", "settings.json"), RULE);
  expect(w, BROAD, false);
  expect(w, NAMED, true);
  expect(w, "grep -n 'x' specs/a.md | head -n 5", true);
  expect(w, "grep --color=never -n 'x' specs/a.md", true);
  expect(w, "grep -n -e 'x' specs/a.md", true);
  expect(w, "find specs -type f", true);
  EDITORS.forEach((agent) => assert.strictEqual(denies(w, CHECK_IMPL, agent, CHECK_FORM), false, agent));
  assert.strictEqual(denies(w, MERMAID_IMPL, "solutions-architect", CHECK_FORM), false);
  assert.strictEqual(denies(w, MERMAID_IMPL, "solutions-architect", "mmdc -i specs/a.mmd -o specs/a.png"), false);
});

test(tag("AC-6 Other forms under a Read deny rule, path resolution") + " a relative grep path is resolved against cwd", () => {
  const w = world();
  write(path.join(w.root, ".claude", "settings.json"), RULE);
  const sub = path.join(w.root, "specs");
  assert.strictEqual(predicate(w, "grep -n 'x' a.md", sub), true);
  assert.strictEqual(predicate(w, "grep -n 'x' specs/a.md", sub), false);
  assert.strictEqual(predicate(w, "grep -n 'x' " + path.join(sub, "a.md"), sub), true);
});

test(tag("AC-6 Other forms under a Read deny rule, stubs") + " the settings lookup runs for a broad grep only", () => {
  const w = world();
  let calls = 0;
  const options = (regular) => ({
    findGitRoot: () => w.root,
    isRegularFile: () => regular,
    readDenyRuleApplies: () => { calls += 1; return true; },
  });
  assert.strictEqual(predicate(w, NAMED, w.root, options(true)), true);
  assert.strictEqual(predicate(w, "find specs -type f", w.root, options(false)), true);
  assert.strictEqual(calls, 0);
  assert.strictEqual(predicate(w, NAMED, w.root, options(false)), false);
  assert.strictEqual(predicate(w, "grep -rn 'x' specs/a.md", w.root, options(true)), false);
  assert.ok(calls >= 2, "lookups: " + calls);
});

test(tag("AC-6 Other forms under a Read deny rule, stubs") + " a broad grep passes while no rule applies", () => {
  const w = world();
  const options = { findGitRoot: () => w.root, isRegularFile: () => false, readDenyRuleApplies: () => false };
  assert.strictEqual(predicate(w, BROAD, w.root, options), true);
});

// ---------------------------------------------------------------------------
// Deny entries that are no Read rule
// ---------------------------------------------------------------------------

[
  ["other tools' deny entries", { permissions: { deny: ["Edit(./secrets/**)", "Bash(rm *)", "ReadMcpResourceTool"] } }],
  ["an empty object", {}],
  ["permissions with an allow list only", { permissions: { allow: [] } }],
  ["permissions with no keys", { permissions: {} }],
  ["an empty deny list", { permissions: { deny: [] } }],
  ["Read in another case", { permissions: { deny: ["read(./secrets/**)", "READ"] } }],
  ["a Read entry in the allow list", { permissions: { allow: ["Read"] } }],
].forEach(([label, content]) => {
  test(tag("AC-7 Deny entries that are no Read rule") + " a recursive grep passes with " + label, () => {
    const w = world();
    write(path.join(w.root, ".claude", "settings.json"), content);
    expect(w, BROAD, true);
  });
});

test(tag("AC-7 Deny entries that are no Read rule, empty") + " a recursive grep passes with no settings file and no managed folder", () => {
  const w = world();
  w.managed = path.join(w.top, "absent");
  expect(w, BROAD, true);
});

// An empty value counts as unset (spec input table), so by itself it denies nothing.
["CLAUDE_PROJECT_DIR", "CLAUDE_CONFIG_DIR"].forEach((name) => {
  test(tag("AC-7 Deny entries that are no Read rule, empty variable") + " a recursive grep passes with " + name + " empty and no rule", () => {
    const w = world();
    w.env[name] = "";
    expect(w, BROAD, true);
  });
});

// ---------------------------------------------------------------------------
// Each settings file counts
// ---------------------------------------------------------------------------

const ENTRY = { permissions: { deny: ["Read"] } };

function settings(dir, name) {
  return path.join(dir, ".claude", name || "settings.json");
}

function cwdInSpecs(w, projectDir) {
  w.env.CLAUDE_PROJECT_DIR = projectDir;
  return path.join(w.root, "specs");
}

function otherProject(w) {
  w.env.CLAUDE_PROJECT_DIR = w.project;
}

// Each place is [label, prepare, add]. prepare sets the environment and may return the cwd of the call; add writes the
// one Read entry. The broad grep must pass between the two, so the deny is caused by the entry alone.
const PLACES = [
  ["settings.json at CLAUDE_PROJECT_DIR", otherProject, (w) => write(settings(w.project), ENTRY)],
  ["settings.local.json at CLAUDE_PROJECT_DIR", otherProject, (w) => write(settings(w.project, "settings.local.json"), ENTRY)],
  ["settings.json at the git root", otherProject, (w) => write(settings(w.root), ENTRY)],
  ["settings.local.json at the git root", otherProject, (w) => write(settings(w.root, "settings.local.json"), ENTRY)],
  ["settings.json at cwd with CLAUDE_PROJECT_DIR unset", (w) => cwdInSpecs(w, undefined), (w, cwd) => write(settings(cwd), ENTRY)],
  ["settings.local.json at cwd with CLAUDE_PROJECT_DIR unset", (w) => cwdInSpecs(w, undefined), (w, cwd) => write(settings(cwd, "settings.local.json"), ENTRY)],
  ["settings.local.json at cwd with CLAUDE_PROJECT_DIR empty, read as unset", (w) => cwdInSpecs(w, ""), (w, cwd) => write(settings(cwd, "settings.local.json"), ENTRY)],
  ["settings.json in CLAUDE_CONFIG_DIR", () => {}, (w) => write(path.join(w.config, "settings.json"), ENTRY)],
  ["settings.json in ~/.claude with CLAUDE_CONFIG_DIR unset", (w) => { w.env.CLAUDE_CONFIG_DIR = undefined; }, (w) => write(settings(w.home), ENTRY)],
  ["settings.json in ~/.claude with CLAUDE_CONFIG_DIR empty, read as unset", (w) => { w.env.CLAUDE_CONFIG_DIR = ""; }, (w) => write(settings(w.home), ENTRY)],
  ["managed-settings.json", () => {}, (w) => write(path.join(w.managed, "managed-settings.json"), ENTRY)],
  ["managed-settings.json as a symlink to a regular file", () => {}, (w) => {
    const target = write(path.join(w.top, "elsewhere.json"), ENTRY);
    fs.symlinkSync(target, path.join(w.managed, "managed-settings.json"));
  }],
  ["a file in managed-settings.d", () => {}, (w) => write(path.join(w.managed, "managed-settings.d", "10-read.json"), ENTRY)],
];

PLACES.forEach(([label, prepare, add]) => {
  test(tag("AC-8 Each settings file counts") + " " + label, () => {
    const w = world();
    const cwd = prepare(w) || w.root;
    const broad = "grep -rn 'x' " + (cwd === w.root ? "specs" : ".");
    expect(w, broad, true, cwd);
    add(w, cwd);
    expect(w, broad, false, cwd);
    expect(w, cwd === w.root ? NAMED : "grep -n 'x' a.md", true, cwd);
  });
});

// The managed folder of the current OS, from the table in rule 8.
const MANAGED_DIR = {
  darwin: "/Library/Application Support/ClaudeCode/",
  win32: "C:\\Program Files\\ClaudeCode\\",
}[process.platform] || "/etc/claude-code/";

test(tag("AC-8 Each settings file counts, managed folder") + " without managedDir the lookup asks in the folder of this OS", (t) => {
  const w = world();
  const asked = [];
  const read = [];
  const absent = (p) => Object.assign(new Error("ENOENT: " + p), { code: "ENOENT", errno: -2, path: String(p) });
  t.mock.method(fs, "lstatSync", (p, opts) => {
    asked.push(path.resolve(String(p)));
    if (opts && opts.throwIfNoEntry === false) return undefined;
    throw absent(p);
  });
  // Any other route to a settings file is refused and recorded; module loading passes through.
  ["statSync", "readFileSync", "readdirSync", "openSync"].forEach((name) => {
    const real = fs[name];
    t.mock.method(fs, name, function (p, ...rest) {
      if (/managed-settings|[\\/]settings(\.local)?\.json$/.test(String(p))) {
        read.push(name + " " + p);
        throw absent(p);
      }
      return real.call(this, p, ...rest);
    });
  });
  // Load after mocking, so a module that binds an fs function at load time gets the mock.
  delete require.cache[require.resolve(PREDICATE)];
  t.after(() => { delete require.cache[require.resolve(PREDICATE)]; });

  const permitted = withEnv(w.env, () =>
    require(PREDICATE).isReadOnlySearch(BROAD, w.root, { findGitRoot: () => w.root, isRegularFile: () => false })
  );

  ["managed-settings.json", "managed-settings.d"].forEach((name) => {
    const expected = path.resolve(path.join(MANAGED_DIR, name));
    assert.ok(asked.includes(expected), "not asked: " + expected + "; asked: " + asked.join(", "));
  });
  assert.deepStrictEqual(read, [], "settings read past the absent lstat");
  assert.strictEqual(permitted, true);
});

// ---------------------------------------------------------------------------
// Rule in the enclosing project of a submodule
// ---------------------------------------------------------------------------

test(tag("AC-9 Rule in the enclosing project of a submodule") + " the rule of CLAUDE_PROJECT_DIR applies inside a submodule", () => {
  const w = world();
  const sub = path.join(w.root, "vendor", "sub");
  write(path.join(sub, ".git"), "gitdir: ../../.git/modules/sub\n");
  write(path.join(sub, "specs", "a.md"), "x\n");
  expect(w, BROAD, true, sub);
  write(settings(w.root), RULE);
  expect(w, BROAD, false, sub);
  expect(w, NAMED, true, sub);
});

// ---------------------------------------------------------------------------
// Unreadable settings file
// ---------------------------------------------------------------------------

function projectFile(w) {
  const file = settings(w.root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

const UNREADABLE = [
  ["invalid JSON", (w) => write(projectFile(w), "{ \"permissions\": ")],
  ["an empty file", (w) => write(projectFile(w), "")],
  ["a folder", (w) => fs.mkdirSync(projectFile(w))],
  ["a dangling symlink", (w) => fs.symlinkSync(path.join(w.top, "nowhere.json"), projectFile(w))],
  ["deny as a string", (w) => write(projectFile(w), { permissions: { deny: "Read" } })],
  ["deny as an object", (w) => write(projectFile(w), { permissions: { deny: {} } })],
  ["deny as null", (w) => write(projectFile(w), { permissions: { deny: null } })],
  ["permissions as an array", (w) => write(projectFile(w), { permissions: [] })],
  ["permissions as null", (w) => write(projectFile(w), { permissions: null })],
  ["permissions as a string", (w) => write(projectFile(w), { permissions: "Read" })],
  ["a top level array", (w) => write(projectFile(w), "[]")],
  ["a top level string", (w) => write(projectFile(w), "\"Read\"")],
  ["a top level null", (w) => write(projectFile(w), "null")],
  ["invalid JSON in the user file", (w) => write(path.join(w.config, "settings.json"), "{")],
  ["invalid JSON in managed-settings.json", (w) => write(path.join(w.managed, "managed-settings.json"), "{")],
  ["a non-JSON file in managed-settings.d", (w) => write(path.join(w.managed, "managed-settings.d", "notes.txt"), "not JSON")],
  ["a relative CLAUDE_PROJECT_DIR", (w) => { w.env.CLAUDE_PROJECT_DIR = "relative/project"; }],
  ["a relative CLAUDE_CONFIG_DIR", (w) => { w.env.CLAUDE_CONFIG_DIR = "relative/config"; }],
];

UNREADABLE.forEach(([label, setup]) => {
  test(tag("AC-10 Unreadable settings file") + " a recursive grep is denied and a named file passes with " + label, () => {
    const w = world();
    setup(w);
    expect(w, BROAD, false);
    expect(w, NAMED, true);
  });
});

[
  ["a settings file with no read permission", (w) => write(projectFile(w), {})],
  ["a managed-settings.d folder that cannot be listed", (w) => {
    const dir = path.join(w.managed, "managed-settings.d");
    fs.mkdirSync(dir);
    return dir;
  }],
].forEach(([label, setup]) => {
  test(tag("AC-10 Unreadable settings file") + " a recursive grep is denied and a named file passes with " + label,
    { skip: IS_ROOT || process.platform === "win32" ? "file permissions are not enforced here" : false },
    () => {
      const w = world();
      const target = setup(w);
      fs.chmodSync(target, 0o000);
      locked.push(target);
      expect(w, BROAD, false);
      expect(w, NAMED, true);
    });
});

// ---------------------------------------------------------------------------
// Oversized settings file
// ---------------------------------------------------------------------------

const LIMIT = 1048576;

// Writes head padded with trailing spaces to exactly size bytes. head is ASCII, so length equals bytes.
function padded(file, size, head) {
  const text = head || "{}";
  write(file, text + " ".repeat(size - text.length));
  assert.strictEqual(fs.statSync(file).size, size, "fixture size");
  return file;
}

// Boundary: the limit itself and one byte over it, on the predicate and both guards.
[
  [LIMIT + 1, false],
  [LIMIT, true],
].forEach(([size, permitted]) => {
  test(tag("AC-11 Oversized settings file") + " a settings file of " + size + " bytes: recursive grep " + (permitted ? "passes" : "is denied"), () => {
    const w = world();
    padded(settings(w.root), size);
    expect(w, BROAD, permitted);
    expect(w, NAMED, true);
  });
});

test(tag("AC-11 Oversized settings file, content at the limit") + " a file of exactly the limit is judged by its content", () => {
  const w = world();
  padded(settings(w.root), LIMIT, JSON.stringify(RULE));
  expect(w, BROAD, false);
  expect(w, NAMED, true);
});

// The size is that of the link target, not of the link.
[
  [LIMIT + 1, false],
  [LIMIT, true],
].forEach(([size, permitted]) => {
  test(tag("AC-11 Oversized settings file, through a link") + " a symlink to a file of " + size + " bytes: recursive grep " + (permitted ? "passes" : "is denied"), () => {
    const w = world();
    const target = padded(path.join(w.top, "big.json"), size);
    fs.symlinkSync(target, projectFile(w));
    expect(w, BROAD, permitted);
  });
});

[
  ["the user file", (w) => path.join(w.config, "settings.json")],
  ["managed-settings.json", (w) => path.join(w.managed, "managed-settings.json")],
  ["a file in managed-settings.d", (w) => path.join(w.managed, "managed-settings.d", "10-big.json")],
].forEach(([label, place]) => {
  test(tag("AC-11 Oversized settings file, other scopes") + " a recursive grep is denied by an oversized " + label, () => {
    const w = world();
    expect(w, BROAD, true);
    padded(place(w), LIMIT + 1);
    expect(w, BROAD, false);
    expect(w, NAMED, true);
  });
});
