#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-382] Renders requirements-<slug>.json from the BRD, URD, and FR-NFR Markdown of one project slug, in the schema of
// skills/gather-requirements/references/json-output-format.md. The Markdown is the source and is only read; the JSON is
// written to a temporary file in the same folder and renamed, so an error leaves no partial JSON. The same parser serves
// check-requirements-consistency.js. Only the main-session /do runs it.
//
// Source of the top-level lists: `traceability` is one row per FR and NFR (its "Traces to" IDs plus the BRs of those
// URs; verified_by its scenario titles, else its metric cell); `out_of_scope` is the "Excluded item" table under an
// "Out of scope" heading; `open_questions` is the list under an "Open questions" heading. For the last two the first
// document that has one wins, in the order FR-NFR, URD, BRD.
//
// Usage:
//   node scripts/render-requirements.js PATH [--slug SLUG]
// PATH is a requirements folder or one of its set files. In a folder with several slugs and no --slug, the one slug that
// already has a JSON projection is rendered.
//
// Exit codes: 0 written, 2 operational error (nothing written).
// No dependencies; ES2015 syntax only.
"use strict";

if (require.main === module) {
  process.on("uncaughtException", function (err) {
    process.stderr.write(JSON.stringify({ level: "error", event: "render-failed", message: String(err.message) }) + "\n");
    process.exit(2);
  });
}

const fs = require("fs");
const path = require("path");
const md = require("./lib/requirements-markdown.js");

const USAGE = "Usage: node scripts/render-requirements.js PATH [--slug SLUG]";
const DEFAULT_VERIFIED_BY = "requirements document section";

function parseArgs(argv) {
  const opts = { target: null, slug: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--slug") {
      opts.slug = argv[++i];
      if (!opts.slug) throw new Error("--slug needs a value");
    } else if (argv[i].charAt(0) === "-" || opts.target !== null) {
      throw new Error("unexpected argument");
    } else {
      opts.target = argv[i];
    }
  }
  if (opts.target === null) throw new Error("no path given");
  return opts;
}

// The folder and slug to render. Throws when the path does not settle on one set.
function locate(target, wanted) {
  const resolved = path.resolve(target);
  const isDir = fs.statSync(resolved).isDirectory();
  const dir = isDir ? resolved : path.dirname(resolved);
  const files = md.listMarkdown(dir);
  let slug = wanted || (isDir ? null : md.slugOf(path.basename(resolved)));
  if (slug === null) {
    const slugs = md.unique(files.map(function (file) { return md.slugOf(path.basename(file)); }).filter(Boolean));
    const rendered = slugs.filter(function (s) { return fs.existsSync(path.join(dir, "requirements-" + s + ".json")); });
    const choices = rendered.length === 1 ? rendered : slugs;
    if (choices.length !== 1) throw new Error("name one project with --slug");
    slug = choices[0];
  }
  const members = files.filter(function (file) { return md.slugOf(path.basename(file)) === slug; });
  if (members.length === 0) throw new Error("no BRD, URD, or FR-NFR file for that project");
  return { dir: dir, slug: slug, members: members };
}

// The projection of a parsed set; docs are in BRD, URD, FR-NFR order. Pure.
function render(docs) {
  const primary = docs.slice().reverse();
  function firstNonEmpty(key) {
    const found = primary.filter(function (doc) { return doc[key].length > 0; })[0];
    return found ? found[key] : [];
  }
  function headerField(key) {
    const found = primary.filter(function (doc) { return doc.header[key]; })[0];
    return found ? found.header[key] : "";
  }
  const requirements = [];
  const metrics = new Map();
  docs.forEach(function (doc) {
    doc.items.forEach(function (item) {
      requirements.push(md.projectItem(item, doc.header));
      metrics.set(item.id, md.normalize(item.metric));
    });
  });
  if (requirements.length === 0) throw new Error("no requirement found in the set");
  const ids = requirements.map(function (entry) { return entry.id; });
  if (md.unique(ids).length !== ids.length) throw new Error("a requirement ID is defined twice");

  const byId = new Map(requirements.map(function (entry) { return [entry.id, entry]; }));
  const traceability = requirements
    .filter(function (entry) { return entry.type === "functional" || entry.type === "nonfunctional"; })
    .map(function (entry) {
      let traces = entry.traces_to.slice();
      entry.traces_to.forEach(function (id) {
        const user = byId.get(id);
        if (user && user.type === "user") traces = traces.concat(user.traces_to);
      });
      const names = entry.scenarios.map(function (s) { return s.name; }).join("; ");
      return { requirement_id: entry.id, traces_to: md.unique(traces), verified_by: names || metrics.get(entry.id) || DEFAULT_VERIFIED_BY };
    });

  const word = headerField("status").split(/[\s(]/)[0].toLowerCase();
  const hasDraft = requirements.some(function (entry) { return entry.status === "draft"; });
  return {
    project_name: headerField("title"),
    version: headerField("version"),
    date: headerField("date"),
    status: hasDraft ? "review" : word === "approved" ? "approved" : "draft",
    requirements: requirements,
    traceability: traceability,
    out_of_scope: firstNonEmpty("outOfScope"),
    open_questions: firstNonEmpty("openQuestions"),
  };
}

// Writes beside the target, then renames, so a reader never sees a partial file.
function writeAtomic(file, content) {
  const temporary = file + "." + process.pid + ".tmp";
  try {
    fs.writeFileSync(temporary, content, { encoding: "utf8", flag: "wx" });
    fs.renameSync(temporary, file);
  } catch (err) {
    try {
      if (err.code !== "EEXIST") fs.unlinkSync(temporary);
    } catch (cleanupError) {
      // the temporary file was never created
    }
    throw err;
  }
}

function main(argv) {
  try {
    const opts = parseArgs(argv);
    const set = locate(opts.target, opts.slug);
    // Every input is read and rendered before anything is written.
    const docs = set.members.map(function (file) { return md.readDocument(file, false); });
    const json = JSON.stringify(render(docs), null, 2) + "\n";
    const output = path.join(set.dir, "requirements-" + set.slug + ".json");
    writeAtomic(output, json);
    process.stdout.write("rendered " + output + "\n");
    return 0;
  } catch (err) {
    process.stderr.write(JSON.stringify({ level: "error", event: "render-failed", message: String(err.code || err.message) }) + "\n");
    process.stderr.write(USAGE + "\n");
    return 2;
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { render: render, main: main };
