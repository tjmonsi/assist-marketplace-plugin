#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// Rewrites each synced block from its one source file, so the plugin carries one copy of the text:
//   - every "## Report Writing Standard" block in agents/*.md and skills/**/*.md, from rules/writing-standard-compact.md
//   - "## Finding Format" in the three reviewer agents and the four lane and document review agents, from rules/reviewer-finding-format.md
//   - "### Feature-scoped review" in the same seven agents, from rules/feature-scoped-review.md
//   - "## Known limitations" in the six spec templates, from rules/known-limitations-section.md
//   - "#### Known limitations" in the FR-NFR template, from rules/known-limitations-requirements.md
// A source or a target that is a symlink is reported as missing (exit 1) and is never read or written.
// The ENTRIES table below holds each heading, source, target files, and block-end rule.
//
// Usage (from any directory):
//   node scripts/sync-writing-standard.js           rewrite drifted blocks, print a summary
//   node scripts/sync-writing-standard.js --check   change nothing; exit 1 if any block differs or a listed target lacks its heading
//
// A block is the heading line plus everything up to the next heading that ends it (the entry's end rule) outside a code
// fence, or the end of the file. The heading line itself is kept as written. A trailing horizontal rule before the next
// heading is kept. A listed target with no such heading cannot be synced: it is reported and the exit code is 1 with or without
// --check. Exit codes: 0 in sync (or synced), 1 drift found by --check or a missing heading, 2 operational error.
// No dependencies; ES2015 syntax only.
"use strict";

const fs = require("fs");
const path = require("path");

const PLUGIN_ROOT = path.resolve(__dirname, "..");
const COMPACT_FILE = path.join(PLUGIN_ROOT, "rules", "writing-standard-compact.md");
const HEADING = /^## Report Writing Standard\b/;
const BLOCK_END = /^#{1,2} /;
const REVIEWERS = ["agents/reviewer.md", "agents/code-reviewer.md", "agents/qa.md"];
// [spec-reviewer-machinery Req 33 -> FR-351] The three lane agents and the document reviewer carry the same two synced blocks.
const LANE_REVIEWERS = ["agents/review-defect-depth.md", "agents/review-test-integrity.md", "agents/review-architecture-safety.md", "agents/document-reviewer.md"];
const BLOCK_REVIEWERS = REVIEWERS.concat(LANE_REVIEWERS);
const SPEC_TEMPLATES = ["architecture", "api-endpoint", "frontend-action", "functionality", "general", "ui-ux-design"]
  .map((name) => "skills/spec-from-requirements/references/templates/" + name + ".md");
const FENCE = /^[ \t]{0,3}(`{3,40}|~{3,40})/;
const FENCE_CLOSE = /^[ \t]{0,3}[`~]{3,40}[ \t]{0,40}$/;
const RULE_LINE = /^[ \t]{0,3}(?:-{3,40}|\*{3,40}|_{3,40})[ \t]{0,40}$/;
const MAX_COMPACT_CHARS = 1400;

function relative(file) {
  return path.relative(PLUGIN_ROOT, file).split(path.sep).join("/");
}

// The compact file is used verbatim elsewhere, so it must be bullets only and stay under the size cap.
function loadCompact() {
  const text = fs.readFileSync(COMPACT_FILE, "utf8").replace(/\r\n/g, "\n").replace(/\s+$/, "");
  const lines = text.split("\n");
  const stray = lines.filter((line) => line.indexOf("- ") !== 0);
  if (lines.length === 0 || stray.length > 0) {
    throw new Error(relative(COMPACT_FILE) + " must contain only \"- \" bullet lines; found: " + JSON.stringify(stray[0] || ""));
  }
  if (text.length > MAX_COMPACT_CHARS) {
    throw new Error(relative(COMPACT_FILE) + " is " + text.length + " characters; the limit is " + MAX_COMPACT_CHARS);
  }
  return lines;
}

// A source file used as a block body: non-empty, and no heading line outside a code fence that would end or split the block.
function loadBody(file) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/\s+$/, "");
  if (text.length === 0) throw new Error(relative(file) + " is empty");
  let fence = null;
  text.split("\n").forEach((line) => {
    const marker = FENCE.exec(line);
    if (fence) {
      if (marker && marker[1].charAt(0) === fence.charAt(0) && marker[1].length >= fence.length && FENCE_CLOSE.test(line)) fence = null;
    } else if (marker) {
      fence = marker[1];
    } else if (/^#{1,6} /.test(line)) {
      throw new Error(relative(file) + " holds a heading line; the heading stays in each target: " + JSON.stringify(line));
    }
  });
  return text.split("\n");
}

function listMarkdown(dir, recursive) {
  let found = [];
  fs.readdirSync(dir).sort().forEach((name) => {
    const full = path.join(dir, name);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) return;
    if (stat.isDirectory()) {
      if (recursive) found = found.concat(listMarkdown(full, true));
    } else if (stat.isFile() && /\.md$/i.test(name)) {
      found.push(full);
    }
  });
  return found;
}

function targetFiles() {
  return listMarkdown(path.join(PLUGIN_ROOT, "agents"), false)
    .concat(listMarkdown(path.join(PLUGIN_ROOT, "skills"), true));
}

function everyAgentAndSkill() {
  return targetFiles();
}

// [CWE-59] A symlink is never read or written, as a source or as a target: it is reported as missing.
function isSymlink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch (error) {
    return false;
  }
}

function listed(files) {
  return () => files.map((rel) => path.join(PLUGIN_ROOT, rel));
}

// One entry per synced block: the heading that opens it, the rule for the heading that ends it, the source file and its
// loader, the files that must carry it, and whether each of them must (listed targets) or may (writing standard) hold it.
// A spec template holds its whole body inside one outer code fence, so that entry reads headings with fences ignored.
const ENTRIES = [
  { name: "writing standard", heading: HEADING, end: BLOCK_END, source: COMPACT_FILE, load: loadCompact, targets: everyAgentAndSkill, mustHave: false },
  { name: "finding format", heading: /^## Finding Format\s*$/, end: /^#{1,2} /, source: path.join(PLUGIN_ROOT, "rules", "reviewer-finding-format.md"), load: loadBody, targets: listed(BLOCK_REVIEWERS), mustHave: true },
  { name: "feature-scoped review", heading: /^### Feature-scoped review\s*$/, end: /^#{1,3} /, source: path.join(PLUGIN_ROOT, "rules", "feature-scoped-review.md"), load: loadBody, targets: listed(BLOCK_REVIEWERS), mustHave: true },
  { name: "known limitations (spec)", heading: /^## Known limitations\s*$/, end: /^#{1,2} /, source: path.join(PLUGIN_ROOT, "rules", "known-limitations-section.md"), load: loadBody, targets: listed(SPEC_TEMPLATES), mustHave: true, ignoreFences: true },
  { name: "known limitations (requirements)", heading: /^#### Known limitations\s*$/, end: /^#{1,4} /, source: path.join(PLUGIN_ROOT, "rules", "known-limitations-requirements.md"), load: loadBody, targets: listed(["skills/gather-requirements/references/fr-nfr-template.md"]), mustHave: true },
];

// Returns [{ start, end }] line ranges: start is the heading line, end is one past the block's last line.
function findBlocks(lines, entry) {
  const headingRule = entry ? entry.heading : HEADING;
  const endRule = entry ? entry.end : BLOCK_END;
  const ignoreFences = Boolean(entry && entry.ignoreFences);
  const blocks = [];
  let fence = null;
  let open = null;
  lines.forEach((line, index) => {
    const marker = ignoreFences ? null : FENCE.exec(line);
    if (fence) {
      if (marker && marker[1].charAt(0) === fence.charAt(0) && marker[1].length >= fence.length && FENCE_CLOSE.test(line)) {
        fence = null;
      }
      return;
    }
    if (marker) {
      fence = marker[1];
      return;
    }
    if (open !== null && endRule.test(line)) {
      blocks.push({ start: open, end: index });
      open = null;
    }
    if (headingRule.test(line)) open = index;
  });
  if (open !== null) blocks.push({ start: open, end: lines.length });
  return blocks;
}

function renderBlock(heading, oldBody, compact, atEnd) {
  const trimmed = oldBody.slice();
  while (trimmed.length && trimmed[trimmed.length - 1].trim() === "") trimmed.pop();
  const ruleLine = trimmed.length && RULE_LINE.test(trimmed[trimmed.length - 1]) ? trimmed[trimmed.length - 1] : null;
  let out = [heading, ""].concat(compact);
  if (!atEnd) {
    out.push("");
    if (ruleLine) out = out.concat([ruleLine, ""]);
  }
  return out;
}

// Returns { text, blocks, changed } for one file's contents.
function syncText(text, compact, entry) {
  const eol = text.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const hadFinalNewline = lines.length > 1 && lines[lines.length - 1] === "";
  if (hadFinalNewline) lines.pop();
  const blocks = findBlocks(lines, entry);
  // Rewrite from the last block back so earlier line indexes stay valid.
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i];
    const atEnd = block.end === lines.length;
    const replacement = renderBlock(lines[block.start], lines.slice(block.start + 1, block.end), compact, atEnd);
    Array.prototype.splice.apply(lines, [block.start, block.end - block.start].concat(replacement));
  }
  const result = lines.join(eol) + (hadFinalNewline ? eol : "");
  return { text: result, blocks: blocks.length, changed: result !== text };
}

function run(argv) {
  const check = argv.indexOf("--check") !== -1;
  const drifted = [];
  const missing = [];
  const summary = [];
  ENTRIES.forEach((entry) => {
    if (isSymlink(entry.source)) {
      missing.push(entry.name + ": source " + relative(entry.source) + " is a symlink");
      return;
    }
    const body = entry.load(entry.source);
    let blockCount = 0;
    let fileCount = 0;
    let driftCount = 0;
    entry.targets().forEach((file) => {
      if (isSymlink(file)) {
        missing.push(entry.name + ": " + relative(file) + " is a symlink");
        return;
      }
      const original = fs.readFileSync(file, "utf8");
      const synced = syncText(original, body, entry);
      if (synced.blocks === 0) {
        if (entry.mustHave) missing.push(entry.name + ": " + relative(file) + " has no heading for it");
        return;
      }
      fileCount += 1;
      blockCount += synced.blocks;
      if (!synced.changed) return;
      driftCount += 1;
      drifted.push(entry.name + ": " + relative(file));
      if (!check) fs.writeFileSync(file, synced.text, "utf8");
    });
    if (blockCount === 0 && !entry.mustHave) {
      throw new Error("no \"## Report Writing Standard\" blocks found under agents/ or skills/");
    }
    const verb = check ? "differ from" : "rewritten from";
    summary.push(entry.name + ": " + blockCount + " block(s) in " + fileCount + " file(s); " + driftCount + " " + verb + " " + relative(entry.source) + ".");
  });
  summary.forEach((line) => console.log(line));
  drifted.forEach((line) => console.log("  " + line));
  missing.forEach((line) => console.log("  MISSING " + line));
  return (check && drifted.length > 0) || missing.length > 0 ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    console.error("sync-writing-standard: " + (error && error.message ? error.message : String(error)));
    process.exitCode = 2;
  }
}

module.exports = { findBlocks, syncText, loadCompact, loadBody, ENTRIES, run };
