// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Black-box acceptance tests for the 1.22.0 write bar requirements:
// plugins/assist-plugin/hooks/fsa-write-bar.js (command entry) and plugins/assist-plugin/hooks/impl/fsa-write-bar.js
// (`evaluate(input, options)`, `guardedClass(input)`).
//
// Source: specs/spec-hooks-fsa-write-bar.md, Requirement ".agent/context/** and `record` runs are main-session only"
// (cited below as REQ-CTX), Requirement "Redirections and directory copies do not hide a protected path" (REQ-RED), and
// Requirement "Shell write path to protected paths" (REQ-SH, cited without a Scenario index);
// specs/spec-run-context.md, Requirement 15. The specs have no SPEC-NNN id, so they are cited by file name.
// Task plan: docs/task-plans/task-plan-run-context-20270101-190627.md, Step 2.
//
// Traceability format: [AC-N | requirement | FR/NFR ids]. AC-N is the position of the Scenario in that requirement:
//   REQ-CTX: AC-1 Subagent store write, AC-2 Subagent record run, AC-3 Allowed subagent calls,
//            AC-4 Main-session record run, AC-5 record check throws.
//   REQ-RED: AC-1 Redirection before a protected target, AC-2 Process substitution or read-write redirection,
//            AC-3 Brace group or shortened option, AC-4 Command that cannot be read, AC-5 Unclear command with a
//            protected write target, AC-6 Unclear command that names no protected path, AC-7 Split command for every
//            protected path, AC-8 Directory copied under a protected name, AC-9 Link with one operand or wildcard
//            destination, AC-10 Directory contents copied above a protected path, AC-11 Protected directory that does
//            not exist yet, AC-12 Source takes the destination's place, AC-13 Copy that keeps the source path,
//            AC-14 Commands that stay allowed, AC-15 Judge throws on a split command.
//
// Every command below is inert text handed to the hook in `tool_input.command`. No test runs one.
//
// Harness contract (as in tests/hooks/fsa-write-bar-shell.test.js): evaluate returns `deny === true` to deny; a call
// with an agent_id is a subagent call. The AC-5 and AC-15 fault injection makes the shell write-target extractor throw;
// the spec does not say which function the `record` check runs through, so guardedClass is asserted separately.
//
// Run: node --test tests/hooks/fsa-write-bar-run-context.test.js

"use strict";

const { describe, test, after } = require("node:test");
const assert = require("node:assert");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const fx = require("../fixtures/audit/chain-fixture.js");

const bar = require(path.join(fx.PLUGIN, "hooks", "impl", "fsa-write-bar.js"));

// A real project root that holds only .git: no .agent, decisions, or .claude directory exists on disk. Only the
// in-process evaluate calls use it; command-entry runs get their own root, so a record they write cannot change it.
const ROOT = fx.tempRoot("writebar-ctx-");
const PR = "/assist-selftest/plugin";
const CTX_GLOB = "**/.agent/context/**";

after(() => {
  fx.cleanup();
});

function sub(agentType) {
  return { agent_id: "agent-" + String(agentType).replace(/[^a-z]/g, "") + "-1", agent_type: agentType };
}

const SUB = sub("general-purpose");
const MAIN = {};

const SUBAGENT_TYPES = [
  "assist-plugin:developer",
  "assist-plugin:developer-tester",
  "assist-plugin:worker",
  "assist-plugin:qa",
  "general-purpose",
  "other-plugin:custom-agent",
];

function doc(tool, toolInput, caller, cwd) {
  return Object.assign(
    { hook_event_name: "PreToolUse", session_id: "sess-1", tool_name: tool, tool_input: toolInput, cwd: cwd || ROOT },
    caller
  );
}

function bash(command, caller, cwd) {
  return doc("Bash", { command: command }, caller || SUB, cwd);
}

function entryBash(command, caller) {
  return bash(command, caller, fx.tempRoot("writebar-entry-"));
}

function evaluate(input, root) {
  const base = root || ROOT;
  return bar.evaluate(input, { roots: [base], findGitRoot: () => base });
}

function denied(result) {
  return result !== null && result !== undefined && result.deny === true;
}

function text(result) {
  return result === null || result === undefined ? "" : JSON.stringify(result);
}

// A command is shortened in messages and test names; some are thousands of characters long.
function short(command) {
  const shown = JSON.stringify(command);
  return shown.length > 160 ? shown.slice(0, 60) + " ... " + shown.slice(-90) : shown;
}

function assertDenied(command, caller) {
  const result = evaluate(bash(command, caller));
  assert.ok(denied(result), "expected deny for: " + short(command) + " -> " + text(result).slice(0, 400));
  return result;
}

function assertAllowed(command, caller) {
  const result = evaluate(bash(command, caller));
  assert.ok(!denied(result), "expected allow for: " + short(command) + " -> " + text(result).slice(0, 400));
}

// One test per command, each under the same traceability tag.
function denies(tag, commands) {
  commands.forEach((command) => {
    test(tag + " denies: " + short(command), () => {
      assertDenied(command);
    });
  });
}

function allows(tag, commands) {
  commands.forEach((command) => {
    test(tag + " allows: " + short(command), () => {
      assertAllowed(command);
    });
  });
}

function decision(res) {
  assert.strictEqual(res.status, 0, res.stderr);
  if (res.stdout.trim() === "") return null;
  return JSON.parse(res.stdout).hookSpecificOutput;
}

// Runs the command entry for a subagent Bash call and kills it at limitMs, so a hang fails the test and does not stall
// the run. Returns the printed decision, or null for an allow.
function timed(command, limitMs) {
  const res = childProcess.spawnSync(process.execPath, [path.join(fx.PLUGIN, "hooks", "fsa-write-bar.js")], {
    cwd: fx.tempDir("writebar-cwd-"),
    env: fx.cleanEnv({ CLAUDE_PLUGIN_DATA: fx.tempDir("writebar-data-"), CLAUDE_CONFIG_DIR: fx.tempDir("writebar-conf-") }),
    input: JSON.stringify(entryBash(command, SUB)),
    encoding: "utf8",
    timeout: limitMs,
  });
  assert.ok(!res.error, "the hook did not finish within " + limitMs + " ms: " + String(res.error && res.error.code));
  return decision(res);
}

const SCRIPT = '"' + PR + '/scripts/run-context.js"';
const OPTS = "--root '" + ROOT + "' --run plan-x";
const RECORD = "node " + SCRIPT + " record " + OPTS;
const STORE = ".agent/context/plan-x/entries.jsonl";

// ---------------------------------------------------------------------------
// REQ-CTX: .agent/context/** and record runs are main-session only
// ---------------------------------------------------------------------------

describe("REQ-CTX AC-1: subagent store write", () => {
  SUBAGENT_TYPES.forEach((agentType) => {
    ["Write", "Edit", "MultiEdit"].forEach((tool) => {
      test("[AC-1 | REQ-CTX | FR-418] " + tool + " of the store by " + agentType + " is denied with the glob", () => {
        const result = evaluate(doc(tool, { file_path: path.join(ROOT, STORE), content: "x" }, sub(agentType)));
        assert.ok(denied(result), text(result));
        assert.ok(text(result).indexOf(CTX_GLOB) !== -1, text(result));
      });
    });
  });

  ["echo x >> " + STORE, "cp /tmp/x .agent/context/plan-x/"].forEach((command) => {
    test("[AC-1 | REQ-CTX | FR-418 | FR-223] the shell write " + JSON.stringify(command) + " is denied with the glob", () => {
      const result = assertDenied(command);
      assert.ok(text(result).indexOf(CTX_GLOB) !== -1, text(result));
    });
  });

  denies("[AC-1 | REQ-CTX | spec-run-context R15 | FR-418]", [
    "echo x > " + STORE,
    "tee -a " + STORE,
    "rm -rf .agent/context/plan-x",
    "sed -i 's/a/b/' " + STORE,
    "mv /tmp/x .agent/context/plan-x/input.json",
    // case folds as for protected paths
    "echo x >> .Agent/Context/plan-x/entries.jsonl",
    "echo x >> ./src/../.agent/context/plan-x/entries.jsonl",
  ]);
});

describe("REQ-CTX AC-2: subagent record run", () => {
  const REDIRECTS = ["2>&1", ">&2", "&>/dev/null", ">|/tmp/log", "{fd}>/tmp/log", "> >(cat)"];
  const NAMED = [
    "node " + PR + "/scripts/run-context record " + OPTS,
    "node " + PR + "/scripts/run-contex?.js record " + OPTS,
    "node " + PR + "/scripts/./run-context.js/../run-context.js record " + OPTS,
    "node " + PR + "/scripts/run-context.js {record,--root} '" + ROOT + "' --run plan-x",
  ];

  SUBAGENT_TYPES.forEach((agentType) => {
    test("[AC-2 | REQ-CTX | spec-run-context R15 | FR-418] a record run by " + agentType + " is denied", () => {
      assertDenied(RECORD, sub(agentType));
    });
  });

  test("[AC-2 | REQ-CTX | FR-418] the denial names run-context.js record and the context glob", () => {
    const result = assertDenied(RECORD);
    assert.ok(text(result).indexOf("run-context.js record") !== -1, text(result));
    assert.ok(text(result).indexOf(CTX_GLOB) !== -1, text(result));
  });

  denies(
    "[AC-2 | REQ-CTX | spec-run-context R15 | FR-418]",
    [
      RECORD,
      "cd " + ROOT + " && " + RECORD + " --input input.json",
      "echo start; " + RECORD,
      'bash -c "node ' + PR + '/scripts/run-context.js record --root /p --run plan-x"',
    ]
      .concat(REDIRECTS.map((op) => "node " + SCRIPT + " " + op + " record " + OPTS))
      .concat(NAMED)
  );

  denies("[AC-2 | REQ-CTX | FR-418] case folds, and a brace group may spell both words,", [
    "node " + PR + "/scripts/Run-Context.js record " + OPTS,
    "node " + PR + "/scripts/run-context.js RECORD " + OPTS,
    "node {" + PR + "/scripts/run-context.js,record} " + OPTS,
    "node " + PR + "/scripts/run-context.js recor? " + OPTS,
  ]);

  // A next word made only of wildcards could spell `record` (the shell expands it against a file of that name).
  denies("[AC-2 | REQ-CTX | spec-run-context R15 | FR-418] a mode word of wildcards only", [
    "touch record && node " + PR + "/scripts/run-context.js ?????? " + OPTS,
    "node " + PR + "/scripts/run-context.js * " + OPTS,
  ]);

  // grep, ls, and cat are no record run, but a command inside them is judged on its own.
  denies("[AC-2 | REQ-CTX | FR-418] a substitution inside cat, ls, or grep", [
    'cat "$(' + RECORD + ')"',
    "ls $(node " + PR + "/scripts/run-context.js record --root /p --run plan-x)",
    "grep x <(node " + PR + "/scripts/run-context.js record --root /p --run plan-x)",
  ]);

  test("[AC-2 | REQ-CTX | NFR-028 | FR-223] a record run is in the guarded class", () => {
    assert.strictEqual(bar.guardedClass(bash(RECORD, SUB)), true);
  });

  test("[AC-2 | REQ-CTX | FR-418] the command entry prints the deny JSON for a subagent record run", () => {
    const out = decision(fx.runHook("fsa-write-bar", entryBash(RECORD, SUB)));
    assert.ok(out, "a decision was printed");
    assert.strictEqual(out.permissionDecision, "deny");
    assert.ok(out.permissionDecisionReason.indexOf("run-context.js record") !== -1, out.permissionDecisionReason);
  });
});

describe("REQ-CTX AC-3: allowed subagent calls", () => {
  const pull = "node " + SCRIPT + " pull " + OPTS + " --recipient other --step 2";

  allows("[AC-3 | REQ-CTX | spec-run-context R15 | FR-418]", [
    "cat " + STORE,
    "grep -rn run-context *",
    pull,
    pull + " 2>&1",
    'node "' + PR + '/scripts/test-report.js" ' + OPTS + " --step 2 -- npm test",
    // `cat` and `ls` are no record run
    "cat scripts/run-context.js record",
    "ls scripts/run-context.js record",
    "cat < " + STORE,
    // grep is exempt even with the literal word
    "grep run-context.js record notes.txt",
    "ls scripts/run-context.js *",
    // three characters cannot spell `record`
    "node " + PR + "/scripts/run-context.js ??? " + OPTS,
    // a word that is only a variable is a recorded limit (KL-48)
    "node " + PR + '/scripts/run-context.js "$MODE" ' + OPTS,
  ]);
});

describe("REQ-CTX AC-4: main-session record run and input file", () => {
  test("[AC-4 | REQ-CTX | FR-418] the command entry prints nothing for the main session's record run", () => {
    const res = fx.runHook("fsa-write-bar", entryBash(RECORD, { agent_type: "my-main-agent" }));
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "");
  });

  test("[AC-4 | REQ-CTX | FR-418] the command entry prints nothing for the main session's Write of input.json", () => {
    const root = fx.tempRoot("writebar-entry-");
    const target = path.join(root, ".agent/context/plan-x/input.json");
    const res = fx.runHook("fsa-write-bar", doc("Write", { file_path: target, content: "{}" }, MAIN, root));
    assert.strictEqual(res.status, 0, res.stderr);
    assert.strictEqual(res.stdout, "");
  });
});

describe("REQ-CTX AC-5: record check throws", () => {
  test("[AC-5 | REQ-CTX | NFR-028] the hook denies a subagent record run when the Bash judge throws", () => {
    const out = decision(fx.runWithShellFault(entryBash(RECORD, SUB)));
    assert.ok(out, "a decision was printed");
    assert.strictEqual(out.permissionDecision, "deny");
  });
});

// ---------------------------------------------------------------------------
// REQ-RED: redirections and directory copies do not hide a protected path
// ---------------------------------------------------------------------------

describe("REQ-RED AC-1: redirection before a protected target", () => {
  denies("[AC-1 | REQ-RED | FR-223]", [
    "cp /tmp/x 2>&1 DECISIONS.md",
    "cp /tmp/x &>/dev/null decisions/x.md",
    "cp /tmp/x >&2 .claude/settings.json",
    "cp /tmp/x >|/tmp/log .agent/review/f.md",
    "cp /tmp/x &>>/tmp/log DECISIONS.md",
    "cp /tmp/x <&0 DECISIONS.md",
    "cp /tmp/x {fd}>/tmp/log DECISIONS.md",
    // the operand of an output operator stays a write target
    "echo x >& DECISIONS.md",
    "echo x &>> DECISIONS.md",
    // a descriptor digit directly after an input duplication must not swallow the output target
    "echo x <&0>DECISIONS.md",
    "echo x <&0>>DECISIONS.md",
  ]);

  allows("[AC-1 | REQ-RED | FR-223]", ["echo x <&0>out.txt", "echo x <&0>>out.log"]);
});

describe("REQ-RED AC-2: process substitution or read-write redirection", () => {
  denies("[AC-2 | REQ-RED | FR-223]", [
    "cp <(echo x) DECISIONS.md",
    "cp /tmp/x 2> >(cat) DECISIONS.md",
    "echo x 1<>DECISIONS.md",
    "echo x > >(tee DECISIONS.md)",
  ]);

  allows("[AC-2 | REQ-RED | FR-223]", [
    "cp <(echo x) out.txt",
    'echo "$(date)" > out.txt',
    "tee >(cat) out.log",
    "cat DECISIONS.md > >(head -n 3)",
    "grep -n Approved DECISIONS.md",
    "cat .agent/main-plan/plan-x.md",
  ]);
});

// A substitution whose text holds a quote, a here-document, a comment, or a nested $( ) must not swallow the words
// after it.
describe("REQ-RED AC-2: the end of a substitution", () => {
  const SUBSTITUTIONS = [
    ["a here-document with an apostrophe inside $( )", (t) => "echo \"$(cat <<'EOF'\nit's approved\nEOF\n)\" > " + t],
    ["a comment with an apostrophe inside $( )", (t) => 'echo "$(date # it\'s\n)" > ' + t],
    ["a nested $( ) holding a parenthesis", (t) => 'cp <(echo "$(echo "(")") ' + t],
    ["a here-document with an apostrophe inside <( )", (t) => "cp <(cat <<E\nit's\nE\n) " + t],
    ["a comment holding a parenthesis inside <( )", (t) => "cp <(echo x # )\n) " + t],
    ["a comment holding an apostrophe inside <( )", (t) => "cp <(echo x # it's\n) " + t],
  ];

  SUBSTITUTIONS.forEach((row) => {
    test("[AC-2 | REQ-RED | FR-223] " + row[0] + ": the protected write after it is denied", () => {
      assertDenied(row[1]("DECISIONS.md"));
    });

    test("[AC-2 | REQ-RED | FR-223] " + row[0] + ": an ordinary write after it is allowed", () => {
      assertAllowed(row[1]("out.txt"));
    });
  });

  const HIDDEN = "node " + PR + '/scripts/run-context.js > >(cat "$(echo "(")") ';

  test("[AC-2 | REQ-CTX | FR-418] a record run behind a nested substitution is denied", () => {
    assertDenied(HIDDEN + "record " + OPTS);
  });

  test("[AC-2 | REQ-CTX | FR-418] a pull behind the same substitution is allowed", () => {
    assertAllowed(HIDDEN + "pull " + OPTS + " --recipient other --step 2");
  });
});

describe("REQ-RED AC-2: a command inside ${...}", () => {
  denies("[AC-2 | REQ-RED | FR-223 | FR-418]", [
    'echo "${X:-$(echo x > DECISIONS.md)}"',
    "echo ${X:-$(tee DECISIONS.md)}",
    "echo ${X:-$(" + RECORD + ")}",
    'echo "${X:-`tee DECISIONS.md`}"',
  ]);

  allows("[AC-2 | REQ-RED | FR-223]", [
    'echo "${X:-$(date)}"',
    "echo ${HOME:-/tmp} > out.txt",
    'echo "${X:-$(cat DECISIONS.md)}"',
  ]);
});

describe("REQ-RED AC-3: brace group or shortened option", () => {
  denies("[AC-3 | REQ-RED | FR-223]", [
    "tee {DECISIONS.md,/tmp/y}",
    "cp {/tmp/x,DECISIONS.md}",
    "sed --in-pl 's/a/b/' DECISIONS.md",
    "sed --in-pl --expr='s/a/b/' DECISIONS.md",
    "cp --target-dir=.agent/context /tmp/x",
    "cp -r --par .agent/context " + ROOT + "/",
  ]);

  // Brace ranges, with and without a step.
  denies("[AC-3 | REQ-RED | FR-223 | FR-418]", [
    "tee DECISION{S..S}.md",
    "tee DECISION{S..S..1}.md",
    "tee DECISION{R..S..1}.md",
    "tee {D..D..1}ECISIONS.md",
    "node " + PR + "/scripts/run-context.js recor{d..d..1} " + OPTS,
    "node " + PR + "/scripts/run-context.js recor{c..d..1} " + OPTS,
    "node " + PR + "/scripts/run-context.j{s..s..1} record " + OPTS,
  ]);

  allows("[AC-3 | REQ-RED | FR-223]", [
    "touch file{1..3}.txt",
    "tee out{a..c}.log",
    "touch file{1..9..2}.txt",
    "mkdir -p src/{a,b}",
  ]);
});

describe("REQ-RED AC-4: command that cannot be read", () => {
  denies("[AC-4 | REQ-RED | FR-223]", [
    "cp <(case a in a) echo x;; esac) DECISIONS.md",
    "cp /tmp/@(x) DECISIONS.md",
    // an unclosed quote or substitution whose text names a protected path, .agent, .claude, or a record run
    'echo "DECISIONS.md',
    "echo $(cat DECISIONS.md",
    'echo "see .agent',
    'echo "see .claude',
    'node run-context.js record "',
    // the words sit inside one quoted word, so only the text check can see them
    'echo "node run-context.js record',
  ]);

  allows("[AC-4 | REQ-RED | FR-223]", [
    "cp <(case a in a) echo x;; esac) out.txt",
    "cp /tmp/@(x) out.txt",
    // an expansion alone spells nothing
    'echo "$b',
    'echo "abc',
    'echo "node run-context.js pull',
    // name=( and name() are not unclear
    "files=(a b) && cat DECISIONS.md",
    "f() { cat DECISIONS.md; }",
    // comments and closed quotes are text
    "echo ok # it's (DECISIONS.md",
    'echo "it\'s (fine" && cat DECISIONS.md',
  ]);

  // The text check reads the name as the shell would build it.
  denies("[AC-4 | REQ-RED | FR-223] an unclear command whose protected name is encoded or split", [
    "cp <(case a in a) echo x;; esac) $'.\\x61gent/main-plan/p.md'",
    "rm DECISIONS.@(md)",
    "cp $(case a in a) echo /tmp/f.md;; esac) decisions",
    'echo "DECI\\\nSIONS.md',
    // an empty () joined to a word is not a function definition
    "cp /tmp/x@() DECISIONS.md",
  ]);

  allows("[AC-4 | REQ-RED | FR-223]", [
    "cp <(case a in a) echo x;; esac) $'out\\x2etxt'",
    "rm notes.@(md)",
    "cp $(case a in a) echo /tmp/f.md;; esac) build",
    'echo "no\\\ntes.txt',
    "cp /tmp/x@() out.txt",
  ]);

  // Boundary (proposed limit): more than 1,024 brace words makes the command unclear.
  test("[AC-4 | REQ-RED | FR-223] boundary: 2,048 brace words beside a protected name are denied", () => {
    assertDenied("echo " + "{a,b}".repeat(11) + "; cat DECISIONS.md");
  });

  test("[AC-4 | REQ-RED | FR-223] boundary: 1,024 brace words beside a protected read are allowed", () => {
    assertAllowed("echo " + "{a,b}".repeat(10) + "; cat DECISIONS.md");
  });

  test("[AC-4 | REQ-RED | FR-223] boundary: 1,025 brace words beside a protected name are denied", () => {
    assertDenied("echo {1..1025}; cat DECISIONS.md");
  });

  test("[AC-4 | REQ-RED | FR-223] boundary: a total over the limit spread across two words is denied", () => {
    assertDenied("echo {1..600} {1..600}; cat DECISIONS.md");
  });

  // Past the limit, the literal text of a later brace word must survive.
  denies("[AC-4 | REQ-RED | FR-223 | FR-418] brace words past the limit", [
    "echo {1..2000}; tee {DECI,x}SIONS.md",
    "rm -f {1..1100} DECI{SI,X}ONS.md",
    "echo {1..2000}; node {run-con,x}text.js record " + OPTS,
  ]);

  allows("[AC-4 | REQ-RED | FR-223]", [
    "echo {1..2000}; tee out.log",
    "rm -f tmp/{1..1100}.log",
    "echo {1..2000}; cat notes.txt",
  ]);
});

describe("REQ-RED AC-5: unclear command with a protected write target", () => {
  denies("[AC-5 | REQ-RED | FR-223]", ['cd decisions && echo "$(case a in a) echo x;; esac)" > index.md']);
});

describe("REQ-RED AC-6: unclear command that names no protected path", () => {
  allows("[AC-6 | REQ-RED | FR-223]", ['[[ "$b" =~ ^(main|dev)$ ]] && echo ok']);
});

describe("REQ-RED AC-7: split command for every protected path", () => {
  denies(
    "[AC-7 | REQ-RED | FR-223 | FR-245 | FR-418]",
    [
      ".agent/main-plan/plan-x.md",
      ".agent/review/f.md",
      STORE,
      "decisions/x.md",
      "DECISIONS.md",
      ".agent/logs/governance/audit.jsonl",
      ".agent/governance/confirmations/confirmations.jsonl",
      ".agent/governance/confirmations/pending.jsonl",
      ".claude/settings.json",
      ".agent/governance/profile.json",
      ".agent/governance/session-purpose.json",
      ".agent/governance/rule-modes.json",
    ].map((target) => "tee 2>&1 " + target)
  );
});

// Keywords, arithmetic, and a wildcard `cd` operand do not hide a plain protected name.
describe("REQ-RED: keywords, arithmetic shifts, and wildcard cd", () => {
  denies("[REQ-RED | FR-223]", [
    "function f { tee DECISIONS.md; }; f",
    "coproc tee DECISIONS.md",
    "((x=1<<2))\ntee DECISIONS.md",
    "(( n = 1 << 2 ))\ncp /tmp/x DECISIONS.md",
    "echo $((1<<2))\ncp /tmp/@(x) DECISIONS.md",
    "cd .agent/main-pla? && tee p.md",
  ]);

  allows("[REQ-RED | FR-223]", [
    "function f { tee out.log; }; f",
    "coproc tee out.log",
    "((x=1<<2))\ntee out.log",
    "echo $((1<<2))\ncat DECISIONS.md",
    "cd src/pla? && tee p.md",
  ]);
});

// Brackets that are not an array assignment do not swallow a command separator.
describe("REQ-RED: a bracket in an argument does not hide the next command", () => {
  denies("[REQ-RED | FR-223 | FR-418]", [
    "echo a[1; tee DECISIONS.md ]=x",
    "cat a[1; node x/run-context.js record --root /p --run plan-x #]=x",
    "echo a[ ; tee DECISIONS.md ]=x",
  ]);

  allows("[REQ-RED | FR-223 | FR-418]", [
    "echo a[1; tee out.log ]=x",
    "cat a[1; node x/run-context.js pull --root /p --run plan-x #]=x",
    "a[0]=1; cat DECISIONS.md",
  ]);
});

// `$$` is one parameter, so the character after it starts no expansion or ANSI-C quote.
describe("REQ-RED: the $$ parameter", () => {
  denies("[REQ-RED | FR-223]", ["echo $${; tee DECISIONS.md; echo }", "echo $$'\\'; tee DECISIONS.md #'"]);

  allows("[REQ-RED | FR-223]", ["echo $$", "echo $$; cat DECISIONS.md", "echo $${; tee out.log; echo }"]);
});

// `${ command; }` and `${| command; }` run the command.
describe("REQ-RED: a command substitution written with braces", () => {
  denies("[REQ-RED | FR-223]", [
    "echo ${ tee DECISIONS.md; }",
    "echo ${ :; tee DECISIONS.md; }",
    "echo ${| tee DECISIONS.md; }",
  ]);

  allows("[REQ-RED | FR-223]", ["echo ${ date; }", "echo ${ cat DECISIONS.md; }", "echo ${HOME}; cat DECISIONS.md"]);
});

// A here-document opened inside $( ) and not finished there.
describe("REQ-RED: a here-document left open in a substitution", () => {
  denies("[REQ-RED | FR-223]", [
    ": $(cat <<E)\ncat <<Z\nE\ntee DECISIONS.md",
    ": $(cat <<E)\ncp <(case a in a) echo x;; esac) DECISIONS.md\nE",
  ]);

  allows("[REQ-RED | FR-223]", [
    ": $(cat <<E)\ncat <<Z\nE\ntee out.log",
    ": $(cat <<E\nx\nE\n)\ncat DECISIONS.md",
  ]);
});

// A `case` keyword far from the start of its command is still a keyword.
describe("REQ-RED: a case keyword after a long function name", () => {
  const command = (target) =>
    "cp $(function " + "n".repeat(100) + " case a in a) :;; esac; echo /tmp/x) " + target;

  denies("[REQ-RED | FR-223]", [command("DECISIONS.md")]);
  allows("[REQ-RED | FR-223]", [command("out.txt")]);
});

// The end of $(( )) is found past quotes and nested substitutions.
describe("REQ-RED: the end of an arithmetic expansion", () => {
  denies("[REQ-RED | FR-223]", [
    'cp /tmp/x$((1${Z:+"\\""})) DECISIONS.md #"))',
    "cp /tmp/x$(($(case x in x) echo 1;; esac))) DECISIONS.md",
  ]);

  allows("[REQ-RED | FR-223]", [
    'cp /tmp/x$((1${Z:+"\\""})) out.txt #"))',
    "cp /tmp/x$(($(case x in x) echo 1;; esac))) out.txt",
    "cp /tmp/x$((1+1)) out.txt",
  ]);
});

// An arithmetic shift is no here-document, so the lines after it are still commands.
describe("REQ-RED: a shift in long or bracket arithmetic", () => {
  const LONG_SHIFT = "(( x = 1" + " ".repeat(1000) + "<< 2 ))\n";

  denies("[REQ-RED | FR-223]", [
    LONG_SHIFT + "tee DECISIONS.md\n2",
    "echo x$[1<<2]\ntee DECISIONS.md\n2]",
    "echo $[$x<<2]\ntee DECISIONS.md\n2]",
  ]);

  allows("[REQ-RED | FR-223]", [
    LONG_SHIFT + "tee out.log\n2",
    "echo x$[1<<2]\ntee out.log\n2]",
    "echo $[$x<<2]\ntee out.log\n2]",
  ]);
});

// ---------------------------------------------------------------------------
// REQ-SH: inner commands and the tracked directory
// ---------------------------------------------------------------------------

// A shell option and its value before -c do not hide the command string.
describe("REQ-SH: a shell option before the command string", () => {
  const WRITE = " 'echo x > DECISIONS.md'";

  denies(
    "[REQ-SH | FR-223]",
    [
      "bash -o pipefail -c",
      "bash +o pipefail -c",
      "bash -euo pipefail -c",
      "bash -O extglob -c",
      "bash +O extglob -c",
      "bash --rcfile /tmp/rc -c",
      "bash --init-file /tmp/rc -c",
      "bash -c --",
    ].map((prefix) => prefix + WRITE)
  );

  denies("[REQ-SH | REQ-CTX | FR-223 | FR-418]", [
    'bash -euo pipefail -c "node ' + PR + '/scripts/run-context.js record --root /p --run plan-x"',
  ]);

  allows("[REQ-SH | FR-223 | FR-418]", [
    "bash -euo pipefail -c 'cat DECISIONS.md'",
    "bash -o pipefail -c 'echo x > out.txt'",
    "bash -O extglob -c 'echo x > out.txt'",
    "bash --rcfile /tmp/rc -c 'cat DECISIONS.md'",
    "bash -c -- 'cat DECISIONS.md'",
    'bash -euo pipefail -c "node ' + PR + '/scripts/run-context.js pull --root /p --run plan-x"',
  ]);
});

// A `cd` operand that holds a variable still names the protected folder.
describe("REQ-SH: cd into a protected folder through a variable path", () => {
  denies("[REQ-SH | FR-223 | FR-418]", [
    'cd "$ROOT/.agent/context" && echo x > notes.md',
    'cd "$ROOT/.agent/main-plan" && echo x > notes.md',
  ]);

  allows("[REQ-SH | FR-223]", [
    'cd "$ROOT/src" && echo x > a.txt',
    'cd "$ROOT/.agent/context" && cat notes.md',
    'cd "$ROOT/.agent/main-plan" && cat notes.md',
  ]);
});

// A script path too long to normalize must not hide a record run.
describe("REQ-CTX AC-2: over-long script path", () => {
  const LONG = "node " + "./".repeat(2100) + "plugins/assist-plugin/scripts/run-context.js ";

  test("[AC-2 | REQ-CTX | FR-418] a record run through a path over 4,096 characters is denied", () => {
    assertDenied(LONG + "record " + OPTS);
  });

  test("[AC-2 | REQ-CTX | FR-418] a pull through the same path is allowed", () => {
    assertAllowed(LONG + "pull " + OPTS + " --recipient other --step 2");
  });
});

describe("REQ-RED AC-8: directory copied under a protected name", () => {
  denies("[AC-8 | REQ-RED | FR-223]", [
    "cp -r /tmp/x/confirmations .agent/governance/",
    "cp -r /tmp/x/context .agent/",
    "mv /tmp/x/governance .agent/logs/",
    "cp -r /tmp/x/.agent " + ROOT + "/",
    "cp -r /tmp/x/.agent .",
    'cp -r /tmp/x/.agent "$ROOT"',
  ]);

  // Table forms 1 and 2.
  denies("[AC-8 | REQ-RED | FR-223]", [
    "cp -r /tmp/x .agent/context",
    "ln -s /tmp/x .agent/main-plan",
    "cp -t .agent/ -r /tmp/x/context",
  ]);

  // A destination that is only a variable is read as the project root, wherever the command runs from.
  denies("[AC-8 | REQ-RED | FR-223]", ['cd src && cp -r /tmp/x/decisions "$ROOT"']);
  allows("[AC-8 | REQ-RED | FR-223]", ['cd src && cp -r /tmp/x/skills "$ROOT"']);

  test("[AC-8 | REQ-RED | FR-223] the same copy with a subdirectory as cwd is denied", () => {
    const result = evaluate(bash('cp -r /tmp/x/decisions "$ROOT"', SUB, path.join(ROOT, "src")));
    assert.ok(denied(result), text(result));
  });

  test("[AC-8 | REQ-RED | FR-223] a destination that is a directory on disk takes the protected source name", () => {
    const root = fx.tempRoot("writebar-disk-");
    fs.mkdirSync(path.join(root, "docs"));
    const result = evaluate(bash("cp /tmp/x/DECISIONS.md docs", SUB, root), root);
    assert.ok(denied(result), text(result));
  });

  test("[AC-8 | REQ-RED | FR-223] the same copy is allowed when docs does not exist (it names a file)", () => {
    const root = fx.tempRoot("writebar-disk-");
    const result = evaluate(bash("cp /tmp/x/DECISIONS.md docs", SUB, root), root);
    assert.ok(!denied(result), text(result));
  });
});

describe("REQ-RED AC-9: link with one operand or wildcard destination", () => {
  denies("[AC-9 | REQ-RED | FR-223]", ["ln -sf /tmp/x/DECISIONS.md", "cp /tmp/x/settings.json .claud?"]);
  allows("[AC-9 | REQ-RED | FR-223]", ["ln -s ../node_modules"]);
});

describe("REQ-RED AC-10: directory contents copied above a protected path", () => {
  denies("[AC-10 | REQ-RED | FR-223]", [
    "cp -r /tmp/x/. .agent/",
    "cp -r /tmp/x/. .agent/governance/",
    "cp -r /tmp/x/. .claude/",
    "cp -r /tmp/x/. " + ROOT + "/",
    // form 3: a source that ends in / or ..
    "cp -r /tmp/x/ .agent/",
    "cp -r /tmp/x/.. .agent/",
  ]);

  test("[AC-10 | REQ-RED | FR-223] `cp -r /tmp/x/. .` run inside .agent is denied", () => {
    const result = evaluate(bash("cp -r /tmp/x/. .", SUB, path.join(ROOT, ".agent")));
    assert.ok(denied(result), text(result));
  });
});

describe("REQ-RED AC-11: protected directory that does not exist yet", () => {
  denies("[AC-11 | REQ-RED | FR-223 | FR-418]", [
    "cp -r /tmp/x .agent/context",
    "ln -s /tmp/x .agent/context",
    "mv /tmp/x decisions",
    "mkdir -p .agent/context && cp /tmp/x .agent/context",
  ]);
});

describe("REQ-RED AC-12: source takes the destination's place", () => {
  denies("[AC-12 | REQ-RED | FR-223]", [
    "cp -rT /tmp/x .agent",
    "mv /tmp/x .agent",
    "cp -r --no-target-directory /tmp/x .claude",
    // recursive cp without -T to a destination that does not exist
    "cp -r /tmp/x .agent",
  ]);

  test("[AC-12 | REQ-RED | FR-223] `mv /tmp/x .agent` is allowed when .agent is a directory on disk", () => {
    const root = fx.tempRoot("writebar-disk-");
    fs.mkdirSync(path.join(root, ".agent"));
    const result = evaluate(bash("mv /tmp/x .agent", SUB, root), root);
    assert.ok(!denied(result), text(result));
  });
});

describe("REQ-RED AC-13: copy that keeps the source path", () => {
  denies("[AC-13 | REQ-RED | FR-223]", [
    "cd /tmp/x && cp --parents .agent/context/plan-x/entries.jsonl " + ROOT + "/",
    "cd /tmp/x && cp -r --parents .agent/main-plan " + ROOT + "/",
  ]);
});

describe("REQ-RED AC-14: commands that stay allowed", () => {
  allows("[AC-14 | REQ-RED | FR-223]", [
    "echo x 2>&1 | tee out.log",
    "cat DECISIONS.md 2>&1 | head -n 3",
    "cp a b & cat DECISIONS.md",
    "cp a.json .claude/ 2>&1",
    "cp -r skills .claude/",
    "cp -r /tmp/x/. out/",
    "cp -r template/. .",
    "cat < DECISIONS.md",
    "diff <(sort DECISIONS.md) out.txt",
    "mv skills/ .claude/",
    "ln -s ../skills/ .claude/",
    'cp settings.json "$OUT"',
    'git commit -m "$(cat <<\'EOF\'\nIt\'s recorded in DECISIONS.md (see notes\nEOF\n)"',
    // further cases from the requirement text
    "cp a.json .claude/",
    "cat <<< DECISIONS.md",
    "cp -r /tmp/x out/",
  ]);

  test("[AC-14 | REQ-RED | FR-223] the main session is not judged on a split command", () => {
    assertAllowed("cp /tmp/x 2>&1 DECISIONS.md", MAIN);
    assertAllowed("cp -r /tmp/x/. .agent/", MAIN);
  });
});

describe("REQ-RED AC-15: judge throws on a split command", () => {
  const COMMAND = "cp /tmp/x 2>&1 DECISIONS.md";

  test("[AC-15 | REQ-RED | NFR-028] the split command is in the guarded class", () => {
    assert.strictEqual(bar.guardedClass(bash(COMMAND, SUB)), true);
  });

  test("[AC-15 | REQ-RED | NFR-028] the hook denies it when the Bash judge throws", () => {
    const out = decision(fx.runWithShellFault(entryBash(COMMAND, SUB)));
    assert.ok(out, "a decision was printed");
    assert.strictEqual(out.permissionDecision, "deny");
  });
});

// A hook that runs past its timeout lets the command through, so a long run of stars must stay fast. The 2 s limit is
// the test's bound.
describe("REQ-CTX: a long run of wildcards is judged in time", () => {
  const STARS = "*".repeat(200);

  [
    ['a quoted banner', 'echo "' + STARS + ' ="'],
    ["a bare word of stars and one other character", "echo " + STARS + "x"],
  ].forEach((row) => {
    test("[AC-3 | REQ-CTX | NFR-028] " + row[0] + " of 200 stars is allowed within 2 s", () => {
      assert.strictEqual(timed(row[1], 2000), null);
    });
  });

  test("[AC-2 | REQ-CTX | FR-418 | NFR-028] a star word before a wildcard record run is still denied within 2 s", () => {
    const out = timed("echo " + STARS + "x; node scripts/run-contex?.js record " + OPTS, 2000);
    assert.ok(out, "a decision was printed");
    assert.strictEqual(out.permissionDecision, "deny");
  });
});

// Long inputs that never close a construct must not run the hook into its timeout. Allow and deny both pass; only the
// time is asserted (and a clean exit).
describe("REQ-SH: unclosed constructs repeated are judged in time", () => {
  const SIZE = 190000;
  const repeatTo = (unit) => unit.repeat(Math.floor(SIZE / unit.length));

  [
    ["an unclosed array subscript", "a[ "],
    ["a substitution that holds only a comment", "$(# ) "],
    ["a here-document inside nested expansions", "${$(<<E\n}"],
  ].forEach((row) => {
    test("[REQ-SH | FR-223 | NFR-028] " + row[0] + " repeated to 190,000 characters finishes within 3 s", () => {
      timed(repeatTo(row[1]), 3000);
    });
  });
});
