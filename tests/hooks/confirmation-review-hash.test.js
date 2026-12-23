// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box tests for the review hash that binds a confirmation to one PR review set (lane reviewers, FR-374).
// Testing Gate fix pass 1, finding F-1 (TI-01): no test passed a review hash. Fix pass 2, finding F-7: the last
// store test compared the stored hash with a constant; it now records a second confirmation and compares the two records.
//
// Sources (read as scenarios only):
//   specs/design-lane-reviewers.md:306-310 (section 9.3 Confirm, items 1, 4, 5): /do writes pending records with
//     createPending({pr, verdict, sessionId, reviewHash}); the confirmation-record hook copies review_hash from the matched
//     pending record into the confirmation record; the record holds no message text (NFR-031); a record without the field
//     or with another value confirms nothing.
//   specs/spec-orchestration-dispatch.md:2779 (Scenario: Body-only review bound by the hash: a confirmation record that holds
//     no review_hash) and :2803 (Scenario: Confirmation without the bound hash: a record whose review_hash differs).
//   Public interface (docstrings of hooks/lib/confirmation-store.js): createPending({pr, verdict, sessionId, reviewHash?}, options),
//     recordConfirmation({pr, verdict, userMessageRef, reviewHash?}, options), readConfirmations(options), REVIEW_HASH_PATTERN
//     (a SHA-256 in lower-case hex), and hooks/impl/confirmation-record.js evaluate(input, options).
//
// Traceability format: [F-1 | spec line | FR-374]. The function bodies are never read.
//
// Run: node --test tests/hooks/confirmation-review-hash.test.js

"use strict";

const { test, after } = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const PLUGIN = path.join(REPO, "plugins", "assist-plugin");
const hook = require(path.join(PLUGIN, "hooks", "impl", "confirmation-record.js"));
const store = require(path.join(PLUGIN, "hooks", "lib", "confirmation-store.js"));

const T0 = 1700000000000;
const SESSION = "sess-hash-1";
const HASH = crypto.createHash("sha256").update("review set").digest("hex");
const OTHER_HASH = crypto.createHash("sha256").update("another review set").digest("hex");
const scratch = [];

after(() => {
  scratch.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
});

function tempRoot() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "confirmation-review-hash-")));
  fs.mkdirSync(path.join(dir, ".git"));
  scratch.push(dir);
  return dir;
}

function at(ms) {
  return function () {
    return ms;
  };
}

function file(root, name) {
  return path.join(root, ".agent", "governance", "confirmations", name);
}

function records(root, name) {
  const f = file(root, name);
  if (!fs.existsSync(f)) return [];
  return fs
    .readFileSync(f, "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l));
}

function rawStore(root) {
  return ["pending.jsonl", "confirmations.jsonl"]
    .map((n) => (fs.existsSync(file(root, n)) ? fs.readFileSync(file(root, n), "utf8") : ""))
    .join("\n");
}

function makePending(root, fields) {
  return store.createPending(Object.assign({ pr: 42, verdict: "approve", sessionId: SESSION }, fields || {}), { root: root, now: at(T0) });
}

function submit(root, prompt) {
  return hook.evaluate({ hook_event_name: "UserPromptSubmit", prompt: prompt, cwd: root, session_id: SESSION }, { root: root, now: at(T0 + 1000) });
}

// A value that is not a lower-case 64-hex string. The store may throw or may return no record; either way it must not store it.
const BAD_HASHES = [
  ["63 characters (too short)", HASH.slice(0, 63)],
  ["65 characters (too long)", HASH + "a"],
  ["upper-case hex", HASH.toUpperCase()],
  ["64 characters with a non-hex letter", "g" + HASH.slice(1)],
  ["64 characters with a space", " " + HASH.slice(1)],
  ["a shell-shaped string", "$(touch x)" + HASH.slice(10)],
  ["a number", 12345],
];

function attempt(fn) {
  try {
    return { threw: false, value: fn() };
  } catch (e) {
    return { threw: true, error: e };
  }
}

// ---------------------------------------------------------------------------
// createPending
// ---------------------------------------------------------------------------

test("[F-1 | design-lane-reviewers.md:306 | FR-374] REVIEW_HASH_PATTERN accepts a lower-case SHA-256 and nothing else", () => {
  assert.ok(store.REVIEW_HASH_PATTERN.test(HASH));
  assert.ok(store.REVIEW_HASH_PATTERN.test(OTHER_HASH));
  BAD_HASHES.forEach((b) => assert.ok(!store.REVIEW_HASH_PATTERN.test(b[1]), "pattern accepted " + b[0]));
});

test("[F-1 | design-lane-reviewers.md:306 | FR-374] createPending with a valid reviewHash stores it on the pending record as review_hash", () => {
  const root = tempRoot();
  const rec = makePending(root, { reviewHash: HASH });
  assert.ok(rec && typeof rec.token === "string", "createPending returns the pending record");
  const stored = records(root, "pending.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].review_hash, HASH);
  assert.strictEqual(String(stored[0].pr), "42");
  assert.strictEqual(stored[0].verdict, "approve");
});

test("[F-1 | design-lane-reviewers.md:306 | FR-374] createPending rejects an invalid reviewHash and stores no record that holds it", () => {
  BAD_HASHES.forEach((b) => {
    const root = tempRoot();
    const r = attempt(() => makePending(root, { reviewHash: b[1] }));
    assert.ok(r.threw || !r.value, b[0] + ": createPending returned a record for an invalid hash");
    assert.ok(rawStore(root).indexOf(String(b[1])) === -1, b[0] + ": the invalid hash reached the store");
    assert.ok(records(root, "pending.jsonl").every((p) => p.review_hash === undefined || store.REVIEW_HASH_PATTERN.test(p.review_hash)), b[0] + ": a stored record holds an invalid hash");
  });
});

test("[F-1 | design-lane-reviewers.md:306 | FR-374] createPending without a reviewHash still works and the record holds no review_hash", () => {
  const root = tempRoot();
  const rec = makePending(root);
  assert.ok(rec && typeof rec.token === "string");
  const stored = records(root, "pending.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.ok(stored[0].review_hash === undefined || stored[0].review_hash === null, "a pending record without a hash carries none");
});

// ---------------------------------------------------------------------------
// recordConfirmation
// ---------------------------------------------------------------------------

test("[F-1 | spec-orchestration-dispatch.md:2803 | FR-374] recordConfirmation with a valid reviewHash stores it as review_hash and still holds no message text", () => {
  const root = tempRoot();
  store.recordConfirmation({ pr: 42, verdict: "approve", userMessageRef: "sess-1:1", reviewHash: HASH }, { root: root, now: at(T0) });
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].review_hash, HASH);
  assert.strictEqual(stored[0].writer, "hook");
});

test("[F-1 | spec-orchestration-dispatch.md:2803 | FR-374] recordConfirmation rejects an invalid reviewHash and writes no record that holds it", () => {
  BAD_HASHES.forEach((b) => {
    const root = tempRoot();
    const r = attempt(() => store.recordConfirmation({ pr: 42, verdict: "approve", userMessageRef: "sess-1:1", reviewHash: b[1] }, { root: root, now: at(T0) }));
    assert.ok(r.threw || !r.value || records(root, "confirmations.jsonl").every((c) => c.review_hash === undefined), b[0] + ": an invalid hash was stored as a confirmation");
    assert.ok(rawStore(root).indexOf(String(b[1])) === -1, b[0] + ": the invalid hash reached the store");
  });
});

test("[F-1 | spec-orchestration-dispatch.md:2779 | FR-374] recordConfirmation without a reviewHash writes a record that holds no review_hash (a record that confirms nothing for a bound review)", () => {
  const root = tempRoot();
  store.recordConfirmation({ pr: 42, verdict: "approve", userMessageRef: "sess-1:1" }, { root: root, now: at(T0) });
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.ok(stored[0].review_hash === undefined || stored[0].review_hash === null);
});

test("[F-7 | spec-orchestration-dispatch.md:2803 | FR-374] each stored confirmation keeps the hash it was written with, so two reviews are told apart", () => {
  const root = tempRoot();
  store.recordConfirmation({ pr: 42, verdict: "approve", userMessageRef: "sess-1:1", reviewHash: HASH }, { root: root, now: at(T0) });
  store.recordConfirmation({ pr: 43, verdict: "approve", userMessageRef: "sess-1:2", reviewHash: OTHER_HASH }, { root: root, now: at(T0 + 1000) });
  const first = store.findConfirmation(42, "approve", { root: root });
  const second = store.findConfirmation(43, "approve", { root: root });
  assert.ok(first && second, "a confirmation for each PR");
  assert.strictEqual(first.review_hash, HASH);
  assert.strictEqual(second.review_hash, OTHER_HASH);
  assert.notStrictEqual(first.review_hash, second.review_hash);
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 2);
  assert.notStrictEqual(stored[0].review_hash, stored[1].review_hash);
});

// ---------------------------------------------------------------------------
// The confirmation-record hook
// ---------------------------------------------------------------------------

test("[F-1 | design-lane-reviewers.md:309 | FR-374] the hook copies review_hash from the matched pending record into the confirmation", () => {
  const root = tempRoot();
  const pending = makePending(root, { reviewHash: HASH });
  submit(root, "Yes, post it. " + pending.token);
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].review_hash, HASH);
  assert.strictEqual(String(stored[0].pr), "42");
  assert.strictEqual(stored[0].verdict, "approve");
});

test("[F-1 | design-lane-reviewers.md:309 | FR-374 | NFR-031] the confirmation holds the hash but neither the token nor the message text", () => {
  const root = tempRoot();
  const pending = makePending(root, { reviewHash: HASH });
  submit(root, "Yes please approve it, the comments look right. " + pending.token);
  const raw = fs.readFileSync(file(root, "confirmations.jsonl"), "utf8");
  assert.ok(raw.indexOf(HASH) !== -1, "the review hash is in the confirmation");
  assert.ok(raw.indexOf(pending.token) === -1, "the token is in the confirmation");
  assert.ok(raw.indexOf("comments look right") === -1, "message text is in the confirmation");
});

test("[F-1 | design-lane-reviewers.md:306, :309 | FR-374] each post option's pending record carries its own token and the same hash; the hook copies the hash of the record whose token was typed", () => {
  const root = tempRoot();
  const approve = makePending(root, { verdict: "approve", reviewHash: HASH });
  const comment = makePending(root, { verdict: "comment", reviewHash: HASH });
  assert.notStrictEqual(approve.token, comment.token);
  submit(root, "go " + comment.token);
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].verdict, "comment");
  assert.strictEqual(stored[0].review_hash, HASH);
});

test("[F-1 | design-lane-reviewers.md:309 | FR-374] two pending records for the same PR with different hashes: the confirmation carries the hash of the typed token's record", () => {
  const root = tempRoot();
  const first = makePending(root, { reviewHash: HASH });
  const second = makePending(root, { reviewHash: OTHER_HASH });
  assert.notStrictEqual(first.token, second.token);
  submit(root, "yes " + second.token);
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].review_hash, OTHER_HASH);
});

test("[F-1 | spec-orchestration-dispatch.md:2779 | FR-374] a pending record made without a hash yields a confirmation with no review_hash, never a made-up one", () => {
  const root = tempRoot();
  const pending = makePending(root);
  submit(root, "yes " + pending.token);
  const stored = records(root, "confirmations.jsonl");
  assert.strictEqual(stored.length, 1);
  assert.ok(stored[0].review_hash === undefined || stored[0].review_hash === null, "the confirmation holds a hash the pending record did not");
});

test("[F-1 | design-lane-reviewers.md:310 | FR-374] a prompt with no matching token records nothing, so no review hash is bound", () => {
  const root = tempRoot();
  makePending(root, { reviewHash: HASH });
  submit(root, "yes, post it");
  assert.deepStrictEqual(records(root, "confirmations.jsonl"), []);
});
