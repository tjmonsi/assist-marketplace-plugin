// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Design pins for the PR review set check and the single file list (lane reviewers, FR-373; decision 20261223-04). Four contracts:
//
//   1. The fixed PR file names are stated once, in the Paths section of skills/do/references/pr-review-flow.md.
//      The test parses that list; it keeps no copy of the names. Every write target under .agent/pr-review/ that
//      pr-review-flow.md and dispatch.md name is in the list, and the removal command of Comment files names exactly
//      the twenty comment files and removes only them (run under bash).
//   2. The read-back command prints the review hash `<set-hash>` as its last line. The `<set check>` carrying that value
//      exits 0 for the same files and exits non-zero after a one-byte change to any file, a missing file, a changed
//      order, or another set (run under bash for a body-only set, body + comment-01, and body + comment-01 + comment-03).
//   3. Every fenced command line in pr-review-flow.md, skills/pr-review/SKILL.md, and references/review-workflow.md that
//      holds gh pr review, bkt pr approve, bkt pr comment, or the Cloud request-changes call (bkt api ... --method POST)
//      starts with `<set check> &&`. The inline-comment forms are inline text and exempt, as the flow file says.
//   4. The direct run's copies in skills/pr-review/SKILL.md and references/review-workflow.md equal the /do forms after the
//      stated substitution (pr-<N>-review.body to body.txt, the .agent/pr-review paths to <run folder>); the two
//      run-folder cleanup copies are byte-identical and name the comment, call, and body files.
//
// The cleanup of the whole PR file list is tested in tests/skills/contracts-do-followup.test.js (the command is taken from the
// document there and run under bash and zsh).
//
// Traceability format: [Scenario | document section | FR/NFR ids]. The documents carry no SPEC-NNN id, so none is cited.
// The design decision is recorded as decision 20261223-04 (decisions/20261223-04-lane-reviewers-pr-review-commands-stated-once.md).
//
// The executed tests need bash and sha256sum on PATH. Without them they are skipped with a reported reason.
//
// Run: node --test tests/skills/contracts-pr-review-set-check.test.js

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const childProcess = require("node:child_process");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");

// ---------------------------------------------------------------------------
// Readers and markdown helpers
// ---------------------------------------------------------------------------

function read(rel) {
  return fs.readFileSync(path.join(PLUGIN, rel), "utf8");
}

function linesOf(text) {
  return text.split(/\r?\n/);
}

function headingLevel(line) {
  const m = /^(#{1,6})\s/.exec(line);
  return m ? m[1].length : 0;
}

// Lines under `heading` up to the next heading of the same or a higher level; headings inside code fences do not count.
function sectionText(text, heading) {
  const lines = linesOf(text);
  const level = headingLevel(heading + " ");
  const out = [];
  let inFence = false;
  let on = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      if (on) out.push(line);
      continue;
    }
    if (!inFence) {
      if (!on) {
        if (line.trim() === heading) on = true;
        continue;
      }
      const lv = headingLevel(line);
      if (lv > 0 && lv <= level) break;
    }
    if (on) out.push(line);
  }
  assert.ok(out.length > 0, "section not found or empty: " + heading);
  return out.join("\n");
}

// Lines inside fenced code blocks, trimmed and non-empty, with their 1-based line numbers.
function fencedLines(text) {
  const out = [];
  let fence = null;
  linesOf(text).forEach((raw, i) => {
    const open = /^\s*(`{3,}|~{3,})/.exec(raw);
    if (fence) {
      if (open && open[1].charAt(0) === fence.charAt(0) && open[1].length >= fence.length && raw.trim() === open[1]) fence = null;
      else if (raw.trim() !== "") out.push({ n: i + 1, text: raw.trim() });
      return;
    }
    if (open) fence = open[1];
  });
  return out;
}

// A fenced line that is a shell command: not a comment line and not an arrow line of a flow sketch.
function isCommandLine(l) {
  return l.text.charAt(0) !== "#" && l.text.charAt(0) !== "→";
}

function has(text, needle, label) {
  assert.ok(text.indexOf(needle) !== -1, (label || "text does not hold") + ": " + needle);
}

const FLOW_REL = "skills/do/references/pr-review-flow.md";
const DISPATCH_REL = "skills/do/references/dispatch.md";
const SKILL_REL = "skills/pr-review/SKILL.md";
const WORKFLOW_REL = "skills/pr-review/references/review-workflow.md";

const FLOW = read(FLOW_REL);
const DISPATCH = read(DISPATCH_REL);
const SKILL = read(SKILL_REL);
const WORKFLOW = read(WORKFLOW_REL);

const SET = "<set check> && ";

// The fixed PR file names, parsed from the Paths section of the flow file. Each name keeps the `<N>` placeholder.
function pathsList() {
  const names = [];
  linesOf(sectionText(FLOW, "## Paths")).forEach((l) => {
    if (!/^- The (?:files|comment files|call files) of PR `<N>`/.test(l)) return;
    (l.match(/`pr-<N>[^`]*`/g) || []).forEach((m) => names.push(m.slice(1, -1)));
  });
  return names;
}

const PR_FILES = pathsList();

// ---------------------------------------------------------------------------
// Shell helpers
// ---------------------------------------------------------------------------

function findOnPath(name) {
  if (process.platform === "win32") return null;
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  for (let i = 0; i < dirs.length; i++) {
    const p = path.join(dirs[i], name);
    try {
      fs.accessSync(p, fs.constants.X_OK);
      if (fs.statSync(p).isFile()) return p;
    } catch (e) {
      // not in this directory
    }
  }
  return null;
}

const BASH = findOnPath("bash");
const SHA256SUM = findOnPath("sha256sum");
const SKIP_BASH = BASH ? false : "bash is not on PATH (or the platform is win32): the executed tests were not run";
const SKIP_SET = !BASH ? SKIP_BASH : SHA256SUM ? false : "sha256sum is not on PATH: the executed set-check round trip was not run";

function runBash(cmd, cwd) {
  return childProcess.spawnSync(BASH, ["-c", cmd], { cwd: cwd, encoding: "utf8", timeout: 30000 });
}

// ---------------------------------------------------------------------------
// 1. The one list of file names
// ---------------------------------------------------------------------------

test("Paths is the one list: five PR files, three call files, twenty comment files, each once, and it says so", () => {
  // [Scenario: The file list is stated once | pr-review-flow.md Paths | FR-373 (decision 20261223-04)]
  const p = sectionText(FLOW, "## Paths");
  has(p, "This section is the only list of fixed file names; every other section links here and restates no name or count.");
  assert.strictEqual(new Set(PR_FILES).size, PR_FILES.length, "a name is listed twice in Paths");
  assert.strictEqual(PR_FILES.length, 28, "expected 5 + 3 + 20 names in Paths, found " + PR_FILES.length + ": " + PR_FILES.join(", "));
  assert.strictEqual(PR_FILES.filter((f) => /^pr-<N>-comment-[0-9]{2}\.json$/.test(f)).length, 20);
  assert.strictEqual(PR_FILES.filter((f) => /^pr-<N>-call-[1-3]\.json$/.test(f)).length, 3);
  ["pr-<N>.diff", "pr-<N>.view.full", "pr-<N>.diff.full", "pr-<N>.comments.full", "pr-<N>-review.body"].forEach((f) => assert.ok(PR_FILES.indexOf(f) !== -1, "Paths lacks " + f));
});

function nameTokens(text) {
  const out = [];
  const re = /pr-<N>[.-][A-Za-z0-9.<>-]*/g;
  let m;
  while ((m = re.exec(text)) !== null) out.push(m[0].replace(/[^A-Za-z0-9]+$/, ""));
  return out;
}

function inList(token) {
  if (token.indexOf("<k>") === -1) return PR_FILES.indexOf(token) !== -1;
  const re = new RegExp("^" + token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/<k>/g, "[0-9]+") + "$");
  return PR_FILES.some((f) => re.test(f));
}

test("every file name that pr-review-flow.md and dispatch.md write under .agent/pr-review/ is in the Paths list", () => {
  // [Scenario: Write targets are in the one list | pr-review-flow.md; dispatch.md Library calls | FR-373]
  const bad = [];
  [[FLOW_REL, FLOW], [DISPATCH_REL, DISPATCH]].forEach((pair) => {
    nameTokens(pair[1]).forEach((tok) => {
      if (!inList(tok)) bad.push(pair[0] + ": " + tok);
    });
  });
  assert.deepStrictEqual(bad, [], "a file name outside the Paths list:\n" + bad.join("\n"));
  // The scan is not vacuous: the flow names the scratch file, the body file, and the comment files; dispatch.md names the scratch file and the call files.
  const flowTokens = nameTokens(FLOW);
  ["pr-<N>.diff", "pr-<N>-review.body", "pr-<N>-comment-<k>.json"].forEach((t) => assert.ok(flowTokens.indexOf(t) !== -1, "the flow file no longer names " + t));
  const dispatchTokens = nameTokens(DISPATCH);
  assert.ok(dispatchTokens.indexOf("pr-<N>.diff") !== -1, "dispatch.md no longer names the scratch file");
  assert.ok(dispatchTokens.indexOf("pr-<N>-call-<k>.json") !== -1, "dispatch.md no longer names the call files");
});

test("the name scan reports a name that is not in the list", () => {
  // [Scenario: A name added outside Paths is caught | the scan above | FR-373]
  assert.ok(inList("pr-<N>.diff"));
  assert.ok(inList("pr-<N>-comment-<k>.json"));
  assert.ok(inList("pr-<N>-call-<k>.json"));
  assert.ok(!inList("pr-<N>-extra.json"));
  assert.ok(!inList("pr-<N>-comment-21.json"));
  assert.deepStrictEqual(nameTokens("see `pr-<N>-extra.json`, then `pr-<N>.diff`."), ["pr-<N>-extra.json", "pr-<N>.diff"]);
});

function removalCommand() {
  const sec = sectionText(FLOW, "## Comment files");
  const lines = fencedLines(sec).filter((l) => l.text.indexOf("( test ! -L '<root>/.agent'") === 0);
  assert.strictEqual(lines.length, 1, "expected one removal command in Comment files, found " + lines.length);
  return lines[0].text;
}

test("the Comment files removal command names exactly the twenty comment files of the Paths list, by exact single-quoted name", () => {
  // [Scenario: Re-draft removes every comment file of the earlier draft | pr-review-flow.md Comment files | FR-373]
  const cmd = removalCommand();
  const prefix = "( test ! -L '<root>/.agent' && test ! -L '<root>/.agent/pr-review' || exit 3; rm -f -- ";
  assert.strictEqual(cmd.indexOf(prefix), 0, "the removal command does not start with the symlink guard and rm -f --");
  assert.ok(/ \)$/.test(cmd));
  const rest = cmd.slice(prefix.length, cmd.length - 2);
  const names = [];
  const re = /'<root>\/\.agent\/pr-review\/([^']+)'/g;
  let m;
  while ((m = re.exec(rest)) !== null) names.push(m[1]);
  assert.strictEqual(rest, names.map((n) => "'<root>/.agent/pr-review/" + n + "'").join(" "), "the operands are not single-quoted paths separated by one space");
  const comments = PR_FILES.filter((f) => /^pr-<N>-comment-[0-9]{2}\.json$/.test(f));
  assert.deepStrictEqual(names.slice().sort(), comments.slice().sort(), "the removal command does not name exactly the comment files of Paths");
  assert.ok(cmd.indexOf("*") === -1 && cmd.indexOf("?") === -1, "the removal command holds a glob");
  has(sectionText(FLOW, "## Comment files"), "Its exit codes read as the Cleanup command's do.");
});

test("executed Comment files removal under bash: removes the twenty comment files of one PR and nothing else, a symlinked pr-review folder exits 3", { skip: SKIP_BASH }, (t) => {
  // [Scenario: Re-draft removes every comment file of the earlier draft; Symlinked folder | pr-review-flow.md Comment files | FR-373]
  const cmd = removalCommand();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "prr-comment-removal-"));
  try {
    const fill = (root, n) => cmd.split("<root>").join(root.replace(/'/g, "'\\''")).split("<N>").join(String(n));
    const names = (n) => PR_FILES.map((f) => f.split("<N>").join(String(n)));
    const root = path.join(base, "root with space");
    const dir = path.join(root, ".agent", "pr-review");
    fs.mkdirSync(dir, { recursive: true });
    const decoys = ["pr-12-comment-21.json", "pr-12x.diff", "notes.txt"];
    const all = [].concat(names(12), names(123), decoys);
    all.forEach((f) => fs.writeFileSync(path.join(dir, f), f));
    const r = runBash(fill(root, 12), base);
    assert.strictEqual(r.status, 0, "exit " + r.status + " " + r.stderr);
    const gone = names(12).filter((f) => /-comment-[0-9]{2}\.json$/.test(f));
    assert.strictEqual(gone.length, 20);
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), all.filter((f) => gone.indexOf(f) === -1).sort(), "the removal changed more or fewer files than the twenty comment files of PR 12");
    assert.strictEqual(runBash(fill(root, 12), base).status, 0, "a second run must exit 0");

    const linkRoot = path.join(base, "link");
    const elsewhere = path.join(base, "elsewhere");
    fs.mkdirSync(path.join(linkRoot, ".agent"), { recursive: true });
    fs.mkdirSync(elsewhere);
    names(12).forEach((f) => fs.writeFileSync(path.join(elsewhere, f), f));
    try {
      fs.symlinkSync(elsewhere, path.join(linkRoot, ".agent", "pr-review"), "dir");
    } catch (e) {
      t.skip("symlinks cannot be created here: " + e.message);
      return;
    }
    const before = fs.readdirSync(elsewhere).sort();
    assert.strictEqual(runBash(fill(linkRoot, 12), base).status, 3, "a symlinked pr-review folder must exit 3");
    assert.deepStrictEqual(fs.readdirSync(elsewhere).sort(), before, "a file was removed through the link");
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 2. The read-back and the set check, round trip under bash
// ---------------------------------------------------------------------------

function readBackCommand() {
  const lines = fencedLines(sectionText(FLOW, "## Read the result")).filter((l) => /^sha256sum -- <set files>( |$)/.test(l.text));
  assert.strictEqual(lines.length, 1, "expected one read-back command in Read the result, found " + lines.length);
  return lines[0].text;
}

function setCheckCommand() {
  const lines = fencedLines(sectionText(FLOW, "## Post")).filter((l) => l.text.indexOf('[ "$(sha256sum -- <set files>') === 0);
  assert.strictEqual(lines.length, 1, "expected one set check command in Post, found " + lines.length);
  return lines[0].text;
}

test("the read-back and the set check use the same pipeline, and the set check compares it with the kept <set-hash>", () => {
  // [Scenario: The set check recomputes the review hash from the same call | pr-review-flow.md Read the result; Post | FR-373]
  const rb = readBackCommand();
  const sc = setCheckCommand();
  const pipeline = "sha256sum -- <set files> | sha256sum | cut -d ' ' -f 1";
  assert.ok(rb.endsWith(" && " + pipeline), "the read-back does not end with the set hash pipeline: " + rb);
  assert.strictEqual(sc, '[ "$(' + pipeline + ')" = \'<set-hash>\' ]');
  has(sectionText(FLOW, "## Post"), "`<set check>` stands for that command in this file. Each command block of this section that posts starts with `<set check> &&`.");
  has(sectionText(FLOW, "## Read the result"), "Its last output line is `<set-hash>`; the earlier `sha256sum` lines are the item hashes `<hash>` (the body file) and `<hash-k>` (each comment file).");
});

test("round trip under bash: the read-back's last line is a 64-hex hash that the set check accepts, and a one-byte change to any file, a missing file, a changed order, or another set fails it", { skip: SKIP_SET }, () => {
  // [Scenario: Body-only review; Review with one inline comment; Review with two inline comments; Changed file after the confirmation
  //  | pr-review-flow.md Read the result; Post | FR-373 (decision 20261223-04)]
  const rb = readBackCommand();
  const sc = setCheckCommand();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "prr-setcheck-"));
  try {
    const dir = path.join(base, "run");
    fs.mkdirSync(dir);
    const nameOf = (f) => f.split("<N>").join("12");
    const body = nameOf("pr-<N>-review.body");
    const c01 = nameOf("pr-<N>-comment-01.json");
    const c03 = nameOf("pr-<N>-comment-03.json");
    assert.ok(PR_FILES.indexOf("pr-<N>-review.body") !== -1 && PR_FILES.indexOf("pr-<N>-comment-01.json") !== -1 && PR_FILES.indexOf("pr-<N>-comment-03.json") !== -1, "Paths lacks a file this test uses");
    const originals = {};
    originals[body] = "Review body: one finding, RV-F1 at a.js:3.\n";
    originals[c01] = '{"body":"RV-F1 text","path":"a.js","line":3,"side":"RIGHT","commit_id":"' + "a".repeat(40) + '"}';
    originals[c03] = '{"body":"CR-F2 text","path":"b.js","line":9,"side":"RIGHT","commit_id":"' + "a".repeat(40) + '"}';
    const write = () => Object.keys(originals).forEach((f) => fs.writeFileSync(path.join(dir, f), originals[f]));
    const quoted = (names) => names.map((f) => "'" + path.join(dir, f) + "'").join(" ");
    const withFiles = (cmd, names) => cmd.split("<set files>").join(quoted(names));
    const expectedHash = (names) => {
      const lines = names.map((f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex") + "  " + path.join(dir, f) + "\n");
      return crypto.createHash("sha256").update(lines.join("")).digest("hex");
    };
    const readBack = (names) => {
      const r = runBash(withFiles(rb, names), base);
      assert.strictEqual(r.status, 0, "the read-back exits " + r.status + ": " + r.stderr);
      const out = r.stdout.split("\n").filter((l) => l !== "");
      return out[out.length - 1];
    };
    const check = (names, hash) => runBash(withFiles(sc, names).split("<set-hash>").join(hash), base).status;

    const sets = [
      ["body only", [body]],
      ["body + comment-01", [body, c01]],
      ["body + comment-01 + comment-03", [body, c01, c03]],
    ];
    const hashes = {};
    sets.forEach((s) => {
      write();
      const names = s[1];
      const h = readBack(names);
      assert.ok(/^[0-9a-f]{64}$/.test(h), s[0] + ": the last line is not a 64-hex hash: " + h);
      assert.strictEqual(h, expectedHash(names), s[0] + ": the set hash is not the SHA-256 of the item hash lines");
      hashes[s[0]] = h;
      assert.strictEqual(check(names, h), 0, s[0] + ": the set check must accept the hash of the read-back");
      // The read-back shows the text the user confirms: it prints the file contents.
      const shown = runBash(withFiles(rb, names), base).stdout;
      names.forEach((f) => assert.ok(shown.indexOf(originals[f]) !== -1, s[0] + ": the read-back does not show the text of " + f));
      // A one-byte change to any file fails the check.
      names.forEach((f) => {
        const full = path.join(dir, f);
        fs.writeFileSync(full, originals[f].slice(0, -1) + (originals[f].slice(-1) === "x" ? "y" : "x"));
        assert.notStrictEqual(check(names, h), 0, s[0] + ": a one-byte change to " + f + " must fail the set check");
        fs.writeFileSync(full, originals[f]);
        assert.strictEqual(check(names, h), 0, s[0] + ": restoring " + f + " must pass the set check again");
      });
      // A byte appended to any file fails the check.
      names.forEach((f) => {
        fs.appendFileSync(path.join(dir, f), "\n");
        assert.notStrictEqual(check(names, h), 0, s[0] + ": an appended newline in " + f + " must fail the set check");
        fs.writeFileSync(path.join(dir, f), originals[f]);
      });
      // A missing file fails the check.
      const gone = names[names.length - 1];
      fs.renameSync(path.join(dir, gone), path.join(dir, gone + ".moved"));
      assert.notStrictEqual(check(names, h), 0, s[0] + ": a missing " + gone + " must fail the set check");
      fs.renameSync(path.join(dir, gone + ".moved"), path.join(dir, gone));
    });
    // A hash of another set never passes: the three sets have three different hashes.
    assert.strictEqual(new Set(Object.keys(hashes).map((k) => hashes[k])).size, 3, "the three sets must hash differently");
    write();
    assert.notStrictEqual(check([body, c01], hashes["body only"]), 0, "the body-only hash must not pass for body + comment-01");
    assert.notStrictEqual(check([body], hashes["body + comment-01"]), 0, "the hash of body + comment-01 must not pass for the body alone");
    assert.notStrictEqual(check([body, c01, c03], hashes["body + comment-01"]), 0, "a comment added after the confirmation must fail the set check");
    // The order of the files is part of the set.
    assert.notStrictEqual(check([body, c03, c01], hashes["body + comment-01 + comment-03"]), 0, "a changed order must fail the set check");
    // An empty or malformed kept hash never passes.
    ["", "abc", hashes["body only"].toUpperCase()].forEach((bad) => assert.notStrictEqual(check([body], bad), 0, "the kept hash '" + bad + "' must not pass"));
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 3. Every post command starts with the set check
// ---------------------------------------------------------------------------

const POST_RE = /\bgh pr review\b|\bbkt pr approve\b|\bbkt pr comment\b|\bbkt api\b.*--method POST/;

function postLines(text) {
  return fencedLines(text).filter((l) => isCommandLine(l) && POST_RE.test(l.text) && l.text.indexOf("--input") === -1);
}

test("every fenced gh pr review, bkt pr approve, bkt pr comment, and request-changes line in the three files starts with the set check", () => {
  // [Scenario: Every post command starts with the set check; Inline-comment forms are inline text | pr-review-flow.md Post; pr-review SKILL.md; review-workflow.md | FR-373]
  const minimum = {};
  minimum[FLOW_REL] = 4;
  minimum[SKILL_REL] = 6;
  minimum[WORKFLOW_REL] = 5;
  [[FLOW_REL, FLOW], [SKILL_REL, SKILL], [WORKFLOW_REL, WORKFLOW]].forEach((pair) => {
    const lines = postLines(pair[1]);
    assert.ok(lines.length >= minimum[pair[0]], pair[0] + ": expected at least " + minimum[pair[0]] + " post command lines, found " + lines.length);
    const bad = lines.filter((l) => l.text.indexOf(SET) !== 0).map((l) => pair[0] + ":" + l.n + ": " + l.text);
    assert.deepStrictEqual(bad, [], "a post command that does not start with the set check:\n" + bad.join("\n"));
    // Nothing joins a second posting command to the line.
    lines.forEach((l) => assert.ok((l.text.match(/\bgh pr review\b|\bbkt pr approve\b|\bbkt pr comment\b|\bbkt api\b/g) || []).length === 1, pair[0] + ":" + l.n + ": a line joins two posting commands: " + l.text));
  });
});

test("the inline-comment post forms are inline text, not fenced command lines, in all three files", () => {
  // [Scenario: Inline-comment forms are exempt from the prefix rule | pr-review-flow.md Post | FR-373]
  [[FLOW_REL, FLOW], [SKILL_REL, SKILL], [WORKFLOW_REL, WORKFLOW]].forEach((pair) => {
    const fenced = fencedLines(pair[1]).filter((l) => /--method POST/.test(l.text) && /--input/.test(l.text));
    assert.deepStrictEqual(fenced, [], pair[0] + ": an inline-comment post form is a fenced command line; the exemption holds only for inline text");
    has(pair[1], "--method POST", pair[0] + " names no POST form");
  });
});

test("the set check rule is stated where each file defines a post: the flow file Post section, the pr-review SKILL.md read-back paragraph, and the Injection-Safe Posting step", () => {
  // [Scenario: The direct run states the same rule | pr-review SKILL.md; review-workflow.md | FR-373]
  has(SKILL, "Every post command below, the `gh pr review` and `bkt` commands and each inline comment, is written and run as one Bash command that starts with `<set check> &&`. A mismatch posts nothing.");
  has(SKILL, "`<set check>` is `" + setCheckCommand() + "`.");
  has(WORKFLOW, "each post command starting with the set check joined by `&&` (see \"Read-back and set check\" in `SKILL.md`; a mismatch posts nothing)");
  has(WORKFLOW, "each post command starts with the set check");
});

// ---------------------------------------------------------------------------
// 4. The direct run's copies equal the /do forms after the stated substitution
// ---------------------------------------------------------------------------

// The stated substitution: the body file becomes body.txt, the other PR files and call and comment files lose the pr-<N>- prefix and
// the .agent/pr-review paths become <run folder>; the host pin of a direct run is <host>.
function toDirect(s) {
  return s
    .split("<root>/.agent/pr-review/pr-<N>-review.body")
    .join("<run folder>/body.txt")
    .split("<root>/.agent/pr-review/pr-<N>-")
    .join("<run folder>/")
    .split("<root>/.agent/pr-review")
    .join("<run folder>")
    .split("--repo 'github.com/<owner>/<repo>'")
    .join("--repo '<host>/<owner>/<repo>'");
}

test("the substitution turns the /do body, comment, and call paths into the direct run's run-folder paths", () => {
  // [Scenario: Substitution of paths | pr-review SKILL.md Read-back and set check | FR-373]
  assert.strictEqual(toDirect("'<root>/.agent/pr-review/pr-<N>-review.body'"), "'<run folder>/body.txt'");
  assert.strictEqual(toDirect("'<root>/.agent/pr-review/pr-<N>-comment-<k>.json'"), "'<run folder>/comment-<k>.json'");
  assert.strictEqual(toDirect("'<root>/.agent/pr-review/pr-<N>-call-2.json'"), "'<run folder>/call-2.json'");
  assert.strictEqual(toDirect("--repo 'github.com/<owner>/<repo>'"), "--repo '<host>/<owner>/<repo>'");
});

test("the direct run's read-back, set check, body check, and Bitbucket post commands equal the /do forms after the stated substitution", () => {
  // [Scenario: The direct run uses the /do forms | pr-review SKILL.md Read-back and set check; review-workflow.md Bitbucket-Specific Workflow | FR-373 | FR-143]
  const skillLines = fencedLines(SKILL).map((l) => l.text);
  const workflowLines = fencedLines(WORKFLOW).map((l) => l.text);
  has(SKILL, "A direct run uses the `/do` forms of `skills/do/references/pr-review-flow.md` (Read the result, Comment files, and Post) with these substitutions: `<set files>` is `'<run folder>/body.txt'`, then each existing `'<run folder>/comment-<k>.json'` in `<k>` order, and `<comment files>` is those comment files alone.");
  // The read-back is identical in the /do flow and in the skill (no path appears in it: <set files> stands for them).
  assert.ok(skillLines.indexOf(readBackCommand()) !== -1, "the pr-review SKILL.md read-back differs from the /do read-back");
  assert.ok(skillLines.indexOf(toDirect(readBackCommand())) !== -1);
  // The Bitbucket post commands and the separate body check, taken from the flow's Post section.
  const flowPost = fencedLines(sectionText(FLOW, "## Post")).map((l) => l.text);
  const bitbucket = flowPost.filter((t) => /\bbkt pr approve\b|\bbkt pr comment\b|\bbkt api\b.*--method POST/.test(t));
  assert.strictEqual(bitbucket.length, 3, "expected the approve, comment, and request-changes commands in the flow's Post section, found " + bitbucket.length);
  const bodyCheck = flowPost.filter((t) => /^printf\b/.test(t) && /sha256sum -c --strict -$/.test(t));
  assert.strictEqual(bodyCheck.length, 1, "expected the one separate body check in the flow's Post section");
  bitbucket.concat(bodyCheck).forEach((cmd) => {
    const direct = toDirect(cmd);
    assert.ok(skillLines.indexOf(direct) !== -1, "pr-review SKILL.md lacks the /do form after the substitution: " + direct);
    assert.ok(workflowLines.indexOf(direct) !== -1, "review-workflow.md lacks the /do form after the substitution: " + direct);
  });
  // The GitHub post: the /do command adds the body check ahead of gh pr review; the gh pr review part is identical after the substitution.
  const ghFlow = flowPost.filter((t) => /\bgh pr review\b/.test(t) && t.indexOf(SET) === 0);
  assert.strictEqual(ghFlow.length, 1, "expected the one GitHub approve command in the flow's Post section");
  const tail = toDirect(ghFlow[0].slice(ghFlow[0].lastIndexOf(" && ") + " && ".length));
  assert.ok(skillLines.indexOf(SET + tail) !== -1, "pr-review SKILL.md lacks the GitHub approve command: " + SET + tail);
  assert.ok(workflowLines.indexOf(SET + tail) !== -1, "review-workflow.md lacks the GitHub approve command: " + SET + tail);
  // The set check definition in the skill is the flow's.
  has(SKILL, "`<set check>` is `" + setCheckCommand() + "`.");
});

function caseCommands(text) {
  return fencedLines(text).filter((l) => l.text.indexOf("case '<run folder>' in ") === 0);
}

test("the two run-folder cleanup copies are byte-identical and name the body, call, and comment files of the Paths list", () => {
  // [Scenario: The run folder cleanup removes every file the run wrote | pr-review SKILL.md; review-workflow.md Injection-Safe Posting | FR-373 | FR-144]
  const a = caseCommands(SKILL);
  const b = caseCommands(WORKFLOW);
  assert.strictEqual(a.length, 1, "SKILL.md must hold the cleanup case command once");
  assert.strictEqual(b.length, 1, "review-workflow.md must hold the cleanup case command once");
  assert.strictEqual(a[0].text, b[0].text, "the two cleanup copies differ");
  const cmd = a[0].text;
  const rmPart = cmd.slice(cmd.indexOf("rm -f --"), cmd.indexOf("&& rmdir"));
  const named = [];
  const re = /'<run folder>\/([^']+)'/g;
  let m;
  while ((m = re.exec(rmPart)) !== null) named.push(m[1]);
  assert.strictEqual(new Set(named).size, named.length, "the cleanup names a file twice");
  const expected = PR_FILES.filter((f) => /^pr-<N>-(?:review\.body|comment-[0-9]{2}\.json|call-[1-3]\.json)$/.test(f)).map((f) => toDirect("<root>/.agent/pr-review/" + f).replace("<run folder>/", ""));
  assert.strictEqual(expected.length, 1 + 20 + 3, "expected body.txt, 20 comment files, and 3 call files");
  expected.forEach((f) => assert.ok(named.indexOf(f) !== -1, "the run-folder cleanup does not name " + f));
  // The rest of the names are the direct run's fetch files.
  ["view.json", "view.json.cap", "diff", "diff.cap", "stat", "stat.cap", "comments.json", "comments.json.cap"].forEach((f) => assert.ok(named.indexOf(f) !== -1, "the run-folder cleanup does not name " + f));
  assert.strictEqual(named.length, expected.length + 8, "the run-folder cleanup names a file that no section lists: " + named.join(", "));
  assert.ok(rmPart.indexOf("*") === -1 && rmPart.indexOf("?") === -1, "the rm part holds a glob");
  has(cmd, "&& rmdir -- '<run folder>'");
});
