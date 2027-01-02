// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [NFR-057] Masking of text that can hold escape sequences and control characters, shared by scripts/test-report.js
// and scripts/run-context.js. Pure: no I/O.
"use strict";

const { RULES, maskSecrets } = require("../../hooks/lib/secret-rules.js");

// CSI and OSC in their 7-bit and 8-bit forms, then the other escape sequences; an ESC that starts none of them is
// removed alone. An OSC never crosses a line break.
const ESCAPE_SEQUENCE =
  /(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]|(?:\x1b\]|\x9d)[^\x07\x1b\x9c\x9d\r\n]*(?:\x07|\x9c|\x1b\\)|\x1b(?: [F-N]|[!-/]*[0-~])?/g;
// The C0 and C1 controls other than tab and the line breaks.
const CONTROL_CHARACTER = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g;
// Color codes, and the openings of a CSI or OSC sequence, without and with CSI parameters.
const COLOR_CODE = /(?:\x1b\[|\x9b)[0-9;]*m/g;
const INTRODUCERS = [/\x1b[[\]]|[\x9b\x9d]/g, /(?:\x1b\[|\x9b)[0-9;]*|\x1b\]|\x9d/g];
// The secret rules without their word boundaries: a removed byte can join a secret to the word before it.
const LOOSE_RULES = RULES.map(({ name, pattern }) => ({
  name,
  pattern: new RegExp(pattern.source.replace(/\\b/g, ""), pattern.flags)
}));
const KEY_RULE = "private-key-block";
const KEY_HEADER = LOOSE_RULES.find((rule) => rule.name === KEY_RULE).pattern;
const KEY_FOOTER = /-----END (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/;
// What stands for a header or footer line that was masked whole, so maskSecrets() still finds where the block runs.
// Built from parts: a staged-secret scan must not read this file as holding a key.
const HEADER_LINE = "-----BEGIN " + "PRIVATE KEY-----";
const FOOTER_LINE = "-----END " + "PRIVATE KEY-----";

// Removes escape sequences and turns other controls into spaces. Line breaks stay.
function stripControls(text) {
  return text.replace(ESCAPE_SEQUENCE, "").replace(CONTROL_CHARACTER, " ");
}

// The ways a line with control bytes may have been meant. Each is one or more single passes over the line.
function readings(line) {
  const uncolored = line.replace(COLOR_CODE, "");
  return [
    line,
    line.replace(ESCAPE_SEQUENCE, "").replace(CONTROL_CHARACTER, ""),
    line.replace(ESCAPE_SEQUENCE, " ").replace(CONTROL_CHARACTER, " "),
    line.replace(CONTROL_CHARACTER, ""),
    line.replace(CONTROL_CHARACTER, " "),
    // A stray opening of a sequence would take the next characters of a secret with it, or form a color code with them.
    line.replace(INTRODUCERS[0], "").replace(CONTROL_CHARACTER, ""),
    ...INTRODUCERS.map((introducer) => uncolored.replace(introducer, "").replace(CONTROL_CHARACTER, ""))
  ];
}

// True when a private-key header stands in the text with no footer after it.
function opensKeyBlock(text) {
  const parts = text.split(KEY_HEADER);
  return parts.length > 1 && !KEY_FOOTER.test(parts[parts.length - 1]);
}

// [NFR-057] A line with control bytes is never masked in part: if a rule matches any reading, the whole line goes.
// Over-masking is accepted.
function maskControlLine(line) {
  const views = readings(line);
  const found = LOOSE_RULES.find(({ pattern }) => views.some((view) => pattern.test(view)));
  const closes = views.some((view) => KEY_FOOTER.test(view));
  const closing = closes ? FOOTER_LINE + " " : "";
  if (views.some(opensKeyBlock)) return closing + HEADER_LINE;
  if (found === undefined) return closes ? FOOTER_LINE : stripControls(line);
  const mask = "[masked:" + found.name + "]";
  return found.name === KEY_RULE ? mask : closing + mask;
}

// [NFR-057] Lines with control bytes are settled first; the mask over the whole text then covers the other lines and
// what spans lines, such as a private key. The result holds no control byte.
function maskOutput(text) {
  const lines = text.split(/(\r\n|\r|\n)/);
  const settled = lines.map((line) => (line.search(CONTROL_CHARACTER) === -1 ? line : maskControlLine(line)));
  return maskSecrets(settled.join(""));
}

module.exports = { maskOutput, stripControls };
