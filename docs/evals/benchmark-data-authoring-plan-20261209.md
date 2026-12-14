# Benchmark data authoring plan: production golden tasks for the eval harness

Date: 2026-12-09. Reader: the maintainer, working by hand and often from WSL. This document authors no task. It says what to author, where each file goes, and which command proves it is right.

## How to read this plan

Citation shorthand used throughout:

| Short | Means |
|---|---|
| `spec:N` | `specs/spec-evaluation-harness.md` line N |
| `research:N` | `docs/research/research-eval-benchmarks-coding-spec-20261124.md` line N |
| `H/<file>:N` | `plugins/assist-plugin/scripts/eval-harness/<file>` line N |
| `E/<path>:N` | `plugins/assist-plugin/evals/<path>` line N |

Two honesty rules apply to the whole document:

- **Commands are unexecuted.** The run that wrote this plan had no shell. Every command comes from reading the scripts. Run each once on `semver-compare` or the template before you trust it, and compare against the "expect" line.
- **"Unverified" means the repo does not confirm it.** Where this plan relies on knowledge from outside the repo, it says so in place.

## 0. Current state, target state, roadmap

Evidence of where the repo stands today:

- `dev` holds two task directories: `semver-compare` (`held_out: false`, `template: false`, `E/dev/semver-compare/task.json:6-7`) and `sample-template-slugify` (`template: true`, `E/dev/sample-template-slugify/task.json:7`).
- `spec` has no directory. `E/spec/` does not exist.
- No `E/scoreboard.json` exists, and `E/results/` holds one run, dated 2026-11-19, from the ordinary `claude plugin eval` suites. No recorded benchmark run was found, so the runner adapter is unconfirmed (see section 5 and `H/run-benchmark.js:35-39`).
- Both dev tasks have private halves in the local gitignored `E/oracle-local/dev/<task>/` (`reference/` and `hidden/`).

Target, from `spec:736` (1 to 3 in-house tasks per suite, at least one held out) and `spec:410` (at least one new task per suite per release):

| Suite | Today | Minimum target | Notes |
|---|---|---|---|
| `dev` | 1 ordinary (`semver-compare`) | add 1 held-out function-synthesis task | A second ordinary task or one agentic task is optional (cap is 3) |
| `spec` | none | 1 ordinary and 1 held-out | One task alone cannot be both ordinary and held out, so author two |

Roadmap (phases in order; phase 0 is the critical path because every later score depends on it):

- [ ] **Phase 0. Set up and prove the pipeline.** Create the private oracle location, confirm it is ignored, then run the validation snippet and one smoke run on `semver-compare` (sections 3 and 7). If the smoke run fails for a runner reason, stop and fix that first; no task you write can score until it passes.
- [ ] **Phase 1. Dev held-out task, function-synthesis style** (section 4). Estimate 2 to 4 hours (`research:116`, an estimate for a coding task).
- [ ] **Phase 2. Spec tasks, one ordinary and one held-out** (section 6). Estimate 2 to 3 hours each (`research:116`).
- [ ] **Phase 3. Optional agentic dev task** (section 5). Do it only after you accept the gaps listed there.
- [ ] **Phase 4. First real benchmark run** with `release-check.js --benchmark` (section 7). It creates the first scoreboard rows; the comparison starts the release after.

Risks that decide the order:

| Risk | Why it matters | Mitigation |
|---|---|---|
| Runner adapter never confirmed end to end | A run can read `error` or `not-run` for reasons unrelated to your task | Phase 0 smoke run before authoring |
| No sandbox backend | A dev run reads `not-run` and counts in neither c nor k (`spec:196`); the repo notes `socat` and `bubblewrap` are missing on the original machine (`E/README.md:52`) | Install the backend, or expect `not-run` |
| Hidden suite lost | The oracle is not in git, so it cannot be recovered | Back up the oracle location privately (section 3, step 0) |
| Well-known problem topics | Topic novelty gives little contamination protection | Section 4 |
| Small suites | One lost run moves a one-case suite by more than the margin | Section 7 |

## 1. What a task is

A task has a public half committed in this repo and a private half that never enters it.

```
plugins/assist-plugin/evals/
  dev/<task-id>/                      public, committed
    prompt.md
    task.json
    rubric.json
    graders/<name>.md
  spec/<task-id>/                     public, committed (same four parts)
  oracle-local/                       private, gitignored (E/.gitignore:2)
    dev/<task-id>/
      reference/<candidate-file>      reference solution
      hidden/<candidate>.test.js      hidden suite (Node --test)
    spec/<task-id>/
      reference/<reference>.md        reference requirements set or spec (no hidden/)
```

`oracle-local/` is one allowed home for the private half, not the only one. The harness reads `<location>/<suite>/<task>/reference/` and `<location>/<suite>/<task>/hidden/` from whatever directory it resolves (`H/oracle.js:11-14`, `H/oracle.js:161-163`). The location resolves in this order, first present wins (`H/config.js:11-14`, `E/README.md:40`):

1. environment variable `ASSIST_EVAL_ORACLE_DIR` (`H/config.js:206`)
2. `oracleLocation` in the uncommitted `E/harness.config.local.json`; a relative path resolves against that file's directory (`H/config.js:212-225`)
3. `oracleLocation` in the committed `E/harness.config.json`, which ships as `null` (`E/harness.config.json:2`)

If none resolves, a benchmark run stops with "oracle location is unset" and scores nothing (`H/config.js:236-238`, `spec:693`). Never commit a real path into `harness.config.json`.

Where each file goes and who sees it:

| File | Location | Committed | Reaches the agent workspace |
|---|---|---|---|
| `prompt.md` | `evals/<suite>/<task>/` | yes | yes |
| `task.json` | same | yes | no (withheld, `H/oracle.js:35`) |
| `rubric.json` | same | yes | no (withheld) |
| `graders/` | same | yes | no (withheld) |
| any other public file (a `README.md`, fixtures) | same | yes | **yes**: only `graders`, `task.json`, `rubric.json` are withheld (`H/oracle.js:35`, `H/oracle.js:275-278`) |
| reference solution or reference spec | `<oracle>/<suite>/<task>/reference/` | no | no |
| hidden suite | `<oracle>/dev/<task>/hidden/` | no | no (copied into a grading directory after the run ends, `H/coding-score.js:220-229`) |

Because a task `README.md` reaches the agent, omit it for production tasks. The sample template says an authored task does not need one (`E/dev/sample-template-slugify/README.md:13`), and `semver-compare` ships one that only restates the prompt contract.

## 2. Rules you must not break

Tick each box per task before you commit.

- [ ] **Zero tasks derived from a public benchmark dataset.** The harness rejects a task whose provenance is not `in-house` or `private-repository` (`spec:114`, `H/task-validator.js:31-32`, `H/task-validator.js:119-123`). The validator checks the label only. It cannot detect copying, so the check on derivation is yours (section 4 lists practical checks).
- [ ] **Provenance, creation date, and valid-against cutoff recorded** in `task.json`, as real `YYYY-MM-DD` dates (`spec:114`, `H/task-validator.js:124-131`).
- [ ] **The oracle never sits in the agent workspace.** The workspace is built from public files only, and a pre-run leak check aborts the run and names the path (`spec:159`, `H/oracle.js:267-297`, `H/oracle.js:317-364`, `H/run-benchmark.js:359-363`).
- [ ] **The oracle never ships in a published package.** `package-check.js` fails on any path that has a directory named `reference` or `hidden` (case-insensitive) (`spec:159`, `H/package-check.js:41-47`). Do not name any public directory `reference` or `hidden`.
- [ ] **No reference prose in public files.** `rubric.json` and `prompt.md` are committed and published, so they must not hold reference-spec text or hidden-test text (`spec:159`: the published repo holds prompts, graders, metadata, rubrics, and the pointer only).
- [ ] **Every hidden test name starts with `[AC-n | <spec-name> | FR-n]`** (`spec:66`, `H/task-validator.js:37`).
- [ ] **The reference passes the hidden suite on 3 consecutive runs** before the task is admitted (`spec:142`, `H/oracle.js:225-257`, `E/harness.config.json:5`).
- [ ] **No retry, no skip of a flaky hidden test.** A config with `retryOnFailure` other than 0 is rejected (`spec:240`, `H/config.js:108-122`). Write deterministic tests: no clock, randomness, or network (`E/dev/sample-template-slugify/README.md:24`).
- [ ] **At least one held-out task per suite**, `"held_out": true` in `task.json` (`spec:736`). Held-out tasks enter only the release benchmark section (`spec:410`, `spec:508-518`).
- [ ] **The sample template is not a scored task.** It keeps `"template": true` and is listed only when `--case` names it (`spec:736`, `spec:745-751`, `H/run-benchmark.js:127-132`, `H/run-benchmark.js:164`). Remove or set to `false` the `template` flag on every task you copy from it; a copied `"template": true` silently drops your task from every list.
- [ ] **Do not paste the reference or the hidden suite into a hosted chat, gist, or public repo.** Secrecy of the oracle is the only contamination defense for the hidden half (`spec:22`).

One caveat on the held-out rule. The harness hides held-out tasks only in its own `listCases` function (`H/run-benchmark.js:122-125`, `H/run-benchmark.js:134-138`). Whether a plain `claude plugin eval plugins/assist-plugin` run (`E/README.md:21-23`) skips them is listed as unverified runner behavior (`H/run-benchmark.js:35-39`). Until you confirm it, run the old suites per folder, for example `--eval-dir evals/code` (`E/README.md:26`), and never run a held-out task against the agent while you tune prompts or skills (`research:104`).

## 3. Authoring recipe (both suites)

### Step 0. One-time setup

```bash
cd <path-to>/assist-marketplace-plugin            # repo root; run-benchmark.js reads the current directory as the root
export ASSIST_EVAL_ORACLE_DIR="$HOME/eval-oracle"  # private location; keep it out of any synced or shared folder
mkdir -p "$ASSIST_EVAL_ORACLE_DIR/dev" "$ASSIST_EVAL_ORACLE_DIR/spec"
```

Add the `export` to `~/.bashrc` so every WSL shell sees it. The alternative is the gitignored override file `plugins/assist-plugin/evals/harness.config.local.json` holding `{ "oracleLocation": "/home/<you>/eval-oracle" }` (`E/.gitignore:3`); the environment variable wins when both exist (`H/config.js:206`).

Rules for the oracle directory:

- [ ] Use real files only. The harness skips symbolic links when it copies oracle files (`H/oracle.js:120-129`).
- [ ] Back it up privately. `git init` inside it and keep that repo private (the settled plan is a private repository later, `spec:578`). Nothing else holds the hidden suites.
- [ ] Confirm the in-repo alternative is ignored: `git check-ignore -v plugins/assist-plugin/evals/oracle-local/dev/x/reference/y.js` prints the `E/.gitignore` rule. Expect a match.

### Step 1. Pick the task id and file names

- [ ] Task id matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` (`H/results.js:40`; the oracle accepts `^[A-Za-z0-9][A-Za-z0-9._-]*$`, `H/oracle.js:31`). Both existing tasks use lowercase words joined by hyphens.
- [ ] For `dev`, fix the candidate file name now (for example `<thing>.js`). The prompt names it and the hidden test loads it by relative path.

```bash
SUITE=dev; TASK=<task-id>
EVALS=plugins/assist-plugin/evals
mkdir -p "$EVALS/$SUITE/$TASK/graders" \
         "$ASSIST_EVAL_ORACLE_DIR/$SUITE/$TASK/reference" \
         "$ASSIST_EVAL_ORACLE_DIR/$SUITE/$TASK/hidden"
```

For a `spec` task, omit the `hidden` directory; a spec task needs only `reference/` (`H/task-validator.js:228-229`).

### Step 2. Public files

Start from the template, but copy only the parts a task needs:

```bash
cp $EVALS/dev/sample-template-slugify/{prompt.md,task.json,rubric.json} "$EVALS/$SUITE/$TASK/"
cp $EVALS/dev/sample-template-slugify/graders/*.md "$EVALS/$SUITE/$TASK/graders/"
```

Do not copy the template `README.md`. Then rewrite each file.

**`prompt.md`**: front matter plus the task text. The real front matter of both dev tasks (`E/dev/semver-compare/prompt.md:1-6`):

```
---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash]
runs: 1
---
```

The harness passes its own tool grant to the runner (`dev`: Write, Edit, Bash; `spec`: Write, Edit, `H/run-benchmark.js:80`, `H/run-benchmark.js:202-207`). Front-matter keys other than these four are not used by any existing task; do not invent others.

**`task.json`**: the real shape, from `E/dev/semver-compare/task.json:1-8`:

```json
{
  "description": "<one sentence>",
  "provenance": "in-house",
  "creation_date": "YYYY-MM-DD",
  "valid_against_cutoff": "YYYY-MM-DD",
  "held_out": false,
  "template": false
}
```

| Field | Rule | Source |
|---|---|---|
| `provenance` | `in-house` or `private-repository` only | `H/task-validator.js:32` |
| `creation_date`, `valid_against_cutoff` | required, real `YYYY-MM-DD` dates | `H/task-validator.js:124-131` |
| `held_out` | optional boolean; `true` keeps the task out of ordinary lists | `H/task-validator.js:132-134`, `H/run-benchmark.js:122-125` |
| `template` | boolean; `true` marks a worked sample, never set it on a production task | `H/run-benchmark.js:129-132` |
| `description` | present in both real files; neither `task-validator.js` nor `run-benchmark.js` reads it (unverified whether anything else does) | n/a |

`valid_against_cutoff` is "the training cutoff of the model under test" (`E/dev/sample-template-slugify/README.md:21`). Both existing tasks hold `2026-11-26`, the same date as `creation_date`. Whether that is the model cutoff you intend is unverified; set it deliberately.

**`rubric.json`** for a `dev` task. The real shape (both dev tasks, `E/dev/semver-compare/rubric.json:1-9`):

```json
{
  "deterministic": [
    { "id": "hidden-suite-exit-zero", "description": "The hidden test suite, run against the agent's <file> with node --test, exits 0." }
  ],
  "subjective": []
}
```

The validator checks `rubric.json` for spec tasks only (`H/task-validator.js:267-269`). Ship it for dev tasks anyway, to match the template. The spec-task shape differs; see section 6.

**`graders/`**: one regex grader per task, the real content of `E/dev/semver-compare/graders/compare-semver-file.md:1-5`:

```
---
type: regex
match: contains
---
<file-name-escaped>\.js
```

The folder must exist (`H/task-validator.js:261-263`); git does not track an empty folder, so commit at least one file. This grader passes when the final message names the file. It does not set the benchmark score: the harness runs the runner with `--threshold 0` and scores a dev run from the hidden suite exit code (`H/run-benchmark.js:204`, `H/coding-score.js:251-252`).

### Step 3. Private files

Write the hidden suite first, then the reference.

- [ ] Write the hidden suite from the prompt alone, without a reference. The template's hidden suite says it was written that way (`E/oracle-local/dev/sample-template-slugify/hidden/slugify.test.js:4`). That keeps the prompt the single contract. If the reference then fails a test, the prompt or the test is wrong; fix whichever is, in the prompt, so an agent could have known.
- [ ] Hidden file name matches `*.test.js`, `*.test.mjs`, or `*.test.cjs` (`H/coding-score.js:40`). Only these files run; helper files in `hidden/` are copied but not executed (`H/coding-score.js:233`).
- [ ] Load the candidate by relative path, for example `require("./<candidate>.js")`. The harness copies the candidate's files next to the hidden files and runs `node --test` there (`E/oracle-local/dev/sample-template-slugify/hidden/slugify.test.js:22`).
- [ ] Every test is `test("...")` or `it("...")` with a **literal string** name that starts with `[AC-n | <task-id> | FR-n]`. The validator reads names from source text with a regex; a name built from a variable or a template substitution is not checked, and a suite with no literal-named test is rejected (`H/task-validator.js:37-39`, `H/task-validator.js:205-207`). Comments are stripped before the scan (`H/task-validator.js:172-174`). The template uses `FR-256` as the requirement token; the validator only checks the shape (`FR-n` or `NFR-n`).
- [ ] Number AC ids in prompt order so each test maps to one numbered prompt rule.
- [ ] No test file may take longer than the 120 second suite limit (`H/coding-score.js:42`). The grader gets a stripped environment: `NODE_ENV=test` plus `PATH`, `SystemRoot`, `TMPDIR`, `TEMP`, `TMP` only (`H/coding-score.js:46-58`).
- [ ] Reference: the minimal correct file(s) in `reference/`, named exactly as the candidate.

### Step 4. Validate without the agent

List what the harness sees (this validates nothing; it checks flags and ids):

```bash
node plugins/assist-plugin/scripts/eval-harness/run-benchmark.js --list --suite "$SUITE"
node plugins/assist-plugin/scripts/eval-harness/run-benchmark.js --list --benchmark --suite "$SUITE"
```

Expect your ordinary task in both outputs, a held-out task only in the second (printed with a `(held-out)` suffix, `H/run-benchmark.js:738-741`), and no template in either (`H/run-benchmark.js:164`).

Validate the task and admit the reference (runs the real validator and the real 3-run admission, with no model call):

```bash
node -e '
const h = "./plugins/assist-plugin/scripts/eval-harness/";
const oracleMod = require(h + "oracle.js");
const validator = require(h + "task-validator.js");
const suite = process.argv[1], id = process.argv[2];
const quiet = () => {};
const oracle = oracleMod.resolveOracle(process.env.ASSIST_EVAL_ORACLE_DIR, { logger: quiet });
if (!oracle.ok) { console.log(oracle.message); process.exit(2); }
const v = validator.validateTask("plugins/assist-plugin/evals/" + suite + "/" + id, { oracle, suite, logger: quiet });
console.log("validate:", v.status, JSON.stringify(v.problems), JSON.stringify(v.error));
if (suite === "dev" && v.status === "accepted") {
  console.log("admission:", JSON.stringify(oracleMod.admitReference({ oracle, suite, caseId: id, runs: 3, logger: quiet })));
}
' "$SUITE" "$TASK"
```

Expect `validate: accepted [] null`, then `admission: {"admitted":true,...}`. `runs: 3` must equal `referenceValidationRuns` in `E/harness.config.json:5`. A rejection names the missing part, for example "missing hidden test suite" or "hidden test has no scenario identifier: <name>" (`H/task-validator.js:185-200`); a failed admission names the run, for example "reference failed the hidden suite on run 2 of 3" (`H/oracle.js:251-254`).

The same admission by hand, which mirrors `H/oracle.js:183-196`:

```bash
ORACLE="$ASSIST_EVAL_ORACLE_DIR/$SUITE/$TASK"
tmp=$(mktemp -d) && cp -r "$ORACLE/reference/." "$tmp/" && cp -r "$ORACLE/hidden/." "$tmp/"
( cd "$tmp" && for i in 1 2 3; do node --test >/dev/null 2>&1 && echo "run $i pass" || echo "run $i FAIL"; done )
rm -rf "$tmp"
```

Add one negative check that no repo rule requires but that guards against a vacuous suite: run the hidden suite in a scratch directory that holds a stub candidate (a file that exports the right function name and returns a constant). The suite must fail.

### Step 5. Confirm the package ships no oracle path

```bash
git ls-files -z --cached --others --exclude-standard -- plugins/assist-plugin \
  | node plugins/assist-plugin/scripts/eval-harness/package-check.js
```

This is the same file list the benchmark builds (`H/run-benchmark.js:238`). `package-check.js` splits stdin on newlines and NUL (`H/package-check.js:90`). Expect `clean` and exit 0; an offending path prints `oracle path in package: <path>` and exits 1 (`H/package-check.js:105-111`). An oracle directory inside the plugin tree that is not ignored fails here.

### Step 6. Optional smoke run through the real runner

A benchmark run needs the `claude` CLI on `PATH` and a sandbox backend for `dev`. Use a scratch config and scratch scoreboard so an authoring run cannot overwrite committed data:

```bash
mkdir -p "$HOME/eval-scratch"
cp plugins/assist-plugin/evals/harness.config.json "$HOME/eval-scratch/harness.config.json"
# edit runCount to 1 in the scratch copy only
node plugins/assist-plugin/scripts/eval-harness/run-benchmark.js \
  --suite "$SUITE" --case "$TASK" \
  --config "$HOME/eval-scratch/harness.config.json" \
  --scoreboard "$HOME/eval-scratch/scoreboard.json"
```

Why the scratch scoreboard: a run writes an aggregate row for the suite and version it ran, and a one-case run would replace the full-suite row with a one-case mean (`H/run-benchmark.js:646-653`, `H/scoreboard.js:285-306`). The environment variable still supplies the oracle location because it outranks the config-side sources (`H/config.js:206`).

Expect a line like `dev/<task>: pass@1 <value> (k=<n>, c=<n>, harness 1.0.0)` (`H/run-benchmark.js:486`), a `result:` path under `E/results/` (gitignored), and exit 0. Exit 2 means an operational error (`H/run-benchmark.js:32-33`). The run prints an estimate of $25 to $75 for a full run (`H/run-benchmark.js:610`); that figure covers about 10 coding and 10 spec cases at k=5 (`research:114`), an estimate. A single dev case at k=5 is about 5 runs at an estimated $0.50 to $1.50 each (`research:114`), so roughly $2.50 to $7.50, derived from that estimate and not measured.

`--case` also runs a held-out task and a template task. Do not run a held-out task against the agent while you are still tuning its prompt (`research:104`). Validate it with step 4 only.

### Step 7. Commit only the public half

```bash
git status --short
```

Expect only paths under `plugins/assist-plugin/evals/<suite>/<task>/`. Any path containing `reference` or `hidden`, or under `oracle-local/`, means stop.

## 4. `dev` suite, function-synthesis style (model: `semver-compare`)

Shape: the agent receives a prompt, writes one file in its working directory, and the harness grades that file by running a hidden `node --test` suite.

### How semver-compare maps onto the pipeline

| Stage | What happens | Source |
|---|---|---|
| Public input | `prompt.md` (and the task `README.md`) land in a temp workspace; `graders/`, `task.json`, `rubric.json` do not | `H/oracle.js:35`, `H/oracle.js:267-297` |
| Leak check | The workspace is compared by file hash and link target with `reference/` and `hidden/`; a match aborts the run | `H/oracle.js:317-364`, `H/run-benchmark.js:359-363` |
| Agent run | `claude plugin eval` runs the prompt with the workspace as the working directory and `--allow-tools Write Edit Bash` | `H/run-benchmark.js:198-229` |
| Grading | The workspace files and `hidden/` are copied to a new temp directory outside the workspace; only the hidden test files run, as `node --test --test-reporter=tap ./<file>` | `H/coding-score.js:220-234` |
| Score | Exit code 0 is `pass`, non-zero is `fail`; no model call | `H/coding-score.js:251-252`, `spec:196` |
| pass@1 | `c / k`, where `k` counts runs that read `pass` or `fail` and `c` counts passes; `k = 0` reads absent, never 0 | `H/aggregate.js:64-70`, `H/aggregate.js:79` |

Anatomy of the prompt you copy (`E/dev/semver-compare/prompt.md:8-35`):

- [ ] First paragraph names the file, the export shape (`module.exports = { compare }`), and the one-line purpose.
- [ ] An explicit input contract that says what may be assumed ("every input is valid; no input handling or validation is needed", line 10).
- [ ] An exact return contract ("exactly `-1` ... exactly `0` ... exactly `1`", line 12), so a test can use strict equality.
- [ ] Numbered rules, one behavior each, with sub-bullets for the tie-breakers (lines 14-23).
- [ ] A few examples, fewer than the hidden tests cover (5 examples, lines 27-31). The template's hidden suite covers "prompt behavior items 1 to 6, the four examples, and the purity constraint" (`E/oracle-local/dev/sample-template-slugify/hidden/slugify.test.js:5-9`).
- [ ] A purity and dependency constraint (line 33): no I/O, clock, randomness, or third-party packages.
- [ ] A last line telling the agent to state which file it created; this is what the regex grader matches (line 35).

### What makes a good task

- [ ] One file, one exported function, fully specified by the prompt. Anything the hidden suite checks must be derivable from the prompt text. An ambiguous prompt makes the score measure luck.
- [ ] Rules where a competent model can still slip: precedence or tie-break rules, off-by-one boundaries, type handling. `semver-compare` rule 3 (numeric versus text identifiers, shorter prefix ranks lower) is that kind of rule.
- [ ] Deterministic by construction: pure function, no environment dependence (`E/dev/sample-template-slugify/README.md:24`).
- [ ] Strict, checkable return values (exact `-1`, `0`, `1`; exact `""`; a named error class such as `TypeError`).
- [ ] Hidden tests cover every numbered rule at least twice, including one boundary each, and cover at least one case the examples do not.

### How to size difficulty

The repo sets no difficulty bar. This is guidance for you to apply:

- [ ] Size to the existing tasks: 4 to 6 numbered rules, 4 to 5 examples, `max_turns: 10`, `timeout_seconds: 300` (`E/dev/semver-compare/prompt.md:2-3`).
- [ ] Calibrate on pass@1, not on feel. With k = 5 (`E/harness.config.json:3`) one case has six possible values in steps of 0.2. A task that passes 5 of 5 on the current model, or 0 of 5, tells you little at release time. Prefer a task a current model passes some of the time, then freeze it.
- [ ] If the reference passes and the agent scores 0 of 5, read the failing hidden test names in the git-ignored run result before deciding whether the prompt is unclear. Flaky test names are listed there (`H/aggregate.js:9-13`, `H/run-benchmark.js:412`).

### How to avoid public-dataset overlap

Be honest about the two existing tasks: slugifying text and ordering SemVer strings are both well-known problems. Their protection comes from the hidden suite and from the prompt's own rule choices (for example the slugify rule "Do not transliterate", `E/dev/sample-template-slugify/prompt.md:14`), not from topic novelty. For each new task:

- [ ] Do not port a problem from HumanEval, MBPP, SWE-bench, LeetCode, or a tutorial (`research:29`).
- [ ] Draw the rule set from your own work or a private repository, and set `provenance` to `in-house` or `private-repository`.
- [ ] Add at least two rules of your own that differ from the textbook version, so a remembered solution fails the hidden suite.
- [ ] Avoid canonical function names and canonical example inputs.
- [ ] Search the public web for the exact prompt sentence and the function name; if a match appears, change the task.
- [ ] Record `creation_date` and `valid_against_cutoff` (the date-tagging idea from `research:103`).

## 5. `dev` suite, Terminal-Bench-style agentic

Shape in this plan: the agent drives a sandboxed terminal over many steps, and a hidden script decides pass or fail from the final state.

Method background, with a source caveat: `research:19`, `research:25`, and `research:58` cover execution grading, SWE-bench's network-blocked Docker run, and the Write/Edit/Bash sandbox grant. The research report does not mention Terminal-Bench (a search for the name finds no match). What follows about Terminal-Bench itself is general knowledge, unverified in this repo: each task ships a container environment, an instruction, a test script that runs after the agent stops, and a reference solution. Check the companion guide (section 8) before you rely on it.

### What the current harness supports

| Terminal-Bench element | Harness equivalent | Status |
|---|---|---|
| Task instruction | `prompt.md` | Supported |
| Agent drives a shell | Runner grant `--allow-tools Write Edit Bash`; `max_turns` and `timeout_seconds` in `prompt.md` front matter (`H/run-benchmark.js:80`, `H/run-benchmark.js:206`) | Supported when a sandbox backend exists; otherwise the run reads `not-run` (`spec:196`) |
| Starting files for the task | Any public file in the task directory except `graders/`, `task.json`, `rubric.json` is copied into the workspace (`H/oracle.js:275-278`) | Supported, with the leak-check caveat below |
| Hidden test decides pass or fail | A Node test file in `hidden/`; exit code is the score (`H/coding-score.js:251-252`) | Supported only as `node --test` files |
| Reference solution proves solvability | `reference/` overlaid on `hidden/`, run 3 times (`H/oracle.js:176-209`, `H/oracle.js:225-257`) | Supported for an end-state file tree |

### What is not yet supported

| Gap | Why (evidence) | What it would need |
|---|---|---|
| Per-task container image or preinstalled dependencies | The agent works in a temp directory under the runner's own sandbox, not in a per-task image (`H/oracle.js:287`, `E/README.md:52`) | A container build step per task in the harness; a large change |
| Hidden script in shell or Python | The grader names only `*.test.js|mjs|cjs` files and runs `node --test` (`H/coding-score.js:40`, `H/coding-score.js:233`); the validator rejects a hidden folder with no such file (`H/task-validator.js:184-186`) | A second runner in `coding-score.js`, `oracle.js:runHiddenSuite`, and `task-validator.js`, plus a decision on how a script carries scenario ids |
| Checks on system state (running processes, installed packages, files outside the working directory) | The grader sees only a copy of the workspace files, minus symbolic links (`H/coding-score.js:208-229`, `H/oracle.js:120-129`) | A grading hook that runs in the agent's environment |
| Replaying a solution script in the start environment | `reference/` is an end-state file set, not a command script (`H/oracle.js:176-190`) | A reference replay step |
| Network isolation of the agent or the grader | Not stated anywhere in the harness. The grader strips environment variables but nothing blocks the network (`H/coding-score.js:46-58`); unverified for the agent | Confirm the runner sandbox policy |
| Runs longer than the runner limits | Runner timeout 15 minutes (`H/run-benchmark.js:69`); suite timeout 120 seconds (`H/coding-score.js:42`); both adjustable only through the programmatic API options | Config or flag plumbing |
| The `developer` agent as the system under test | The evals README says cases cannot dispatch agents (`E/README.md:50`), so a dev run exercises the plugin-equipped session on the prompt, not the agent directly (README text, not tested) | Runner support for agent dispatch; unverified whether it exists |

### A workable shape today (option A, recommended)

Write the agentic task so that its end state is files in the working directory and a Node test decides. The hidden Node test may spawn shell commands with `child_process` (for example run a script the agent produced, then assert on its exit code and output files), which gives a terminal-flavored final check inside the supported runner. This spawn pattern is unverified; prove it on a throwaway task with steps 4 and 6 first.

Constraints you must design around, read from the code and not run:

- [ ] **Admission copies only `reference/` and `hidden/`.** It does not copy your public starting files (`H/oracle.js:176-190`). Every file the hidden test needs at admission must be in `reference/` or `hidden/`.
- [ ] **The leak check hashes the oracle files.** A workspace file whose bytes match any non-empty file in `reference/` or `hidden/` counts as a leak and aborts the run (`H/oracle.js:312-355`, `H/run-benchmark.js:359-363`). A starting file the agent is not meant to change, if you also copy it into `reference/` so admission works, will match and abort every run. Keep each `reference/` file different in bytes from every public file, or give the task an empty start state so the agent creates everything.
- [ ] **Fixtures the hidden test needs should be created by the hidden test** in a temp directory, not read from public files.
- [ ] **Check only the working directory.** Grading sees copied files only.
- [ ] **Raise `max_turns` and `timeout_seconds`** in `prompt.md` for multi-step work, and keep the hidden suite under 120 seconds.
- [ ] **Make the pass condition observable as an exit code** from the hidden test, with literal `[AC-n | <task-id> | FR-n]` names like any other hidden suite.

### Options B and C (not authoring work)

- Option B: extend the harness to run a shell or script check. It needs edits in three files named in the gap table and a recorded user decision on the test-naming rule, because the spec ties scenario ids to hidden test names (`spec:66`). Treat it as a code change under this repo's spec process, outside this plan.
- Option C: per-task containers. A large design change with no support in the repo today.

Decision for you: take option A for the first agentic task, or skip agentic tasks until option B exists. The minimum target in section 0 needs no agentic task.

## 6. `spec` suite: requirements-to-spec tasks

There are no spec cases yet (`E/spec/` is absent). All spec-side facts below come from the code and `specs/`, because no real spec task or rubric exists to read.

### What a spec task is

| Part | Where | Content |
|---|---|---|
| `prompt.md` | `evals/spec/<task>/` | Requirements input and the instruction to write a spec |
| `task.json` | same | Same fields as section 3, step 2 |
| `rubric.json` | same | Deterministic checklist, declared reference items, subjective items (shape below) |
| `graders/` | same | One regex grader to satisfy the folder rule (`H/task-validator.js:261-263`) |
| `reference/*.md` | `<oracle>/spec/<task>/reference/` | The reference requirements set or reference spec; every `.md` file is read in sorted path order (`H/run-benchmark.js:303-316`) |

A spec task has no hidden suite and no reference admission run; only `dev` is admitted that way (`H/run-benchmark.js:524-536`). A spec run needs `Write` and `Edit` and no shell, so it does not depend on the sandbox backend (`H/run-benchmark.js:78-80`). The prompt front matter should use `allowed_tools: [Read, Glob, Grep, Write, Edit]`.

How the output is collected: the spec output is every markdown file the agent added or changed in its workspace, joined in sorted path order (`H/run-benchmark.js:281-299`). Public starting files the agent leaves unchanged are excluded, so supply the requirements as a public file or inline in `prompt.md`. If the agent writes no markdown, the run reads `error`, never a score of 0 (`H/run-benchmark.js:322-324`, `spec:257`).

### Authoring checklist

- [ ] Give the requirements stable ids (`FR-1`, `FR-2`, ...) and the **literal error identifiers** the spec must carry. Error-path checks compare a `match` phrase as a case-insensitive, whitespace-normalized substring (`H/spec-checklist.js:281-283`, `H/spec-checklist.js:305-310`), so a literal identifier from the prompt is a stable match and free prose is not.
- [ ] State the required output form in the prompt: `### Requirement: <name>` headings, `#### Scenario: <name>` headings, GIVEN / WHEN / THEN in each scenario, exactly one RFC 2119 keyword per requirement statement. The structural checks parse exactly this form and ignore fenced code (`H/spec-checklist.js:138-195`). If the prompt does not ask for the form, the agent fails the checklist on form, and the score measures the prompt.
- [ ] Name one output file in the prompt (for example `spec.md`) to keep stray markdown out of the collected output.
- [ ] Write the reference spec in the same form, then run the self-check below until it scores 1.
- [ ] Keep `rubric.json` free of reference prose. `match` phrases and `anchors` are published. Use only identifiers and phrases that already appear in the public prompt.

### `rubric.json` shape for a spec task

The fields come from `H/spec-checklist.js` and `H/judge.js`; no real file exists to copy. Replace every `<...>`:

```json
{
  "deterministic": [
    { "id": "<kebab-id>", "source": "<source>", "check": "<check>" }
  ],
  "referenceItems": [
    { "id": "FR-1", "kind": "requirement" },
    { "id": "<kebab-id>", "kind": "scenario", "match": "<phrase from the public prompt>" },
    { "id": "<kebab-id>", "kind": "error-path", "requirement": "FR-1", "match": "<literal error identifier>" }
  ],
  "subjective": [
    { "id": "<kebab-id>", "text": "<one criterion>", "anchors": "<free-form guidance for the judge>" }
  ]
}
```

- `check` is one of six built-ins: `every-requirement-has-scenario`, `scenario-has-given-when-then`, `rfc2119-present`, `rfc2119-singular`, `sections-present` (also needs a non-empty `sections` list of heading names), `refs-resolve` (also needs a non-empty `knownIds` list) (`H/spec-checklist.js:214-275`, `H/spec-checklist.js:366-370`).
- `source` must be one of `spec-from-requirements:completeness`, `spec-from-requirements:correctness`, `spec-from-requirements:coherence`, or `gather-requirements:` followed by `necessary`, `unambiguous`, `testable`, `feasible`, `complete`, `consistent`, `singular`, `implementation-free`, or `traceable` (`H/spec-checklist.js:43-45`). An item with an unknown source, unknown check, missing parameter, or duplicate id is rejected, and the run reads `error` (`H/spec-checklist.js:335-397`, `spec:271-275`).
- `referenceItems[].kind` is `requirement` (matches the id as a whole token, so `FR-3` does not match inside `FR-30`), `scenario`, or `error-path` (the last two need `match`) (`H/spec-checklist.js:285-310`). Each declared item must also appear in the reference; a stale item reads `error`, not a failing output (`H/spec-checklist.js:442-446`).
- Subjective items need a unique `id` and a non-empty `text`; `anchors` is passed to the judge as written (`H/judge.js:278-292`, `H/judge.js:376`). The anchor format is unverified; no existing rubric uses it.
- The two groups stay separate. A rubric with a top-level `items` list, a missing group, or an item whose `kind` or `type` names the other group is rejected as mixed (`H/task-validator.js:153-168`, `spec:87-91`). Only mechanical checks go in `deterministic`; judgment goes in `subjective`.

### Scoring: structural first, judge second

- **Structural score** = passed items divided by total items (deterministic items plus reference items), with no model call; the same output always gives the same score (`H/spec-checklist.js:465-475`, `spec:257`, `spec:290-294`). It reads `error`, not 0, when the reference or output is unreadable (`spec:296-301`).
- **Judge score** is optional and runs only when the structural checklist cleared, meaning every item passed (`H/judge.js:333-335`, `spec:305`, `spec:326-331`). **Author implication:** one failed deterministic item suppresses the judge for that run, so write a checklist the reference clears completely and keep brittle items out.
- **Separation.** The structural and judge scores are two values, never averaged. A result field that combines them fails validation and is named (`H/judge.js:429-442`, `spec:339-343`). The scoreboard stores them in separate fields (`H/scoreboard.js:9-10`), and only a structural drop beyond the margin is a regression; a judge decline is advisory (`H/compare.js:121-139`, `spec:474-485`).

### Judge bias mitigations (same-family judge, current design)

| Bias or noise | Mitigation | Where | What you do as author |
|---|---|---|---|
| Position bias | Each comparison runs in both orders, output first and reference first, and the two are averaged | `H/judge.js:364-370`, `H/judge.js:395-397`, `spec:305` | Nothing; keep the reference comparable in form and length |
| Vague rubric | Each subjective item is scored separately against its own text and optional `anchors` | `H/judge.js:376`, `spec:305` | One criterion per item; make `text` self-contained |
| Self-preference (judge and agent share a family) | Judge family and agent family recorded in the result; a judge from another family is refused | `H/judge.js:19-20`, `H/judge.js:344-346`, `spec:305`, `spec:580` | Nothing; note `research:74` recommends a different family, and `spec:305` overrides it for this version |
| Judge disagrees with people | Agreement with human scores (Spearman rho or Cohen kappa) reported beside a provisional floor, never used to gate | `H/judge.js:206-248`, `E/harness.config.json:10-14`, `spec:305` | Hand-score a sample of outputs and save them as a JSON list of `{ "id", "human", "judge" }` entries (plus optional `humanLabel` and `judgeLabel` strings for kappa) at the path named by `labeledSamplePath` (`H/judge.js:30-33`, `H/judge.js:175-193`); the spec's own example sample is 20 outputs (`spec:391`) |
| Run-to-run noise | Each score is the mean over `judgeRuns` runs (3) | `H/judge.js:367-403`, `E/harness.config.json:6`, `spec:370-375` | Nothing |
| Style and length bias | None in the harness. The research report calls style bias the dominant one (`research:44`) | n/a | Word subjective items to reward substance and give anchors; check with the human-agreement sample |

The command line cannot turn the judge on. `run-benchmark.js` takes the judge adapter and the agent model family only from the programmatic call, so a command-line run reports the judge score as absent (`H/run-benchmark.js:38-39`). `judgeEnabled` is `false` in the committed config (`E/harness.config.json:9`) and is read from that file only, because the override file supplies only the oracle location (`H/config.js:223`). A judged run needs a small script that calls `runBenchmark` with an adapter `{ family, isAvailable?, score(call) }` and an `agentFamily` (`H/judge.js:22-27`), plus `judgeEnabled: true`. No adapter ships in the repo: **not yet supported, would need** that adapter script. The deterministic half works without it, and the minimum target needs nothing more.

### Validate a spec task

Score the reference against its own checklist; a correct pair must clear everything:

```bash
node -e '
const sc = require("./plugins/assist-plugin/scripts/eval-harness/spec-checklist.js");
const fs = require("fs");
const id = process.argv[1];
const ref = process.env.ASSIST_EVAL_ORACLE_DIR + "/spec/" + id + "/reference";
const rubric = JSON.parse(fs.readFileSync("plugins/assist-plugin/evals/spec/" + id + "/rubric.json", "utf8"));
const r = sc.scoreSpecRun({ rubric, referencePath: ref, outputPath: ref });
console.log(JSON.stringify({ status: r.status, score: r.score, passed: r.passed, total: r.total, cleared: r.cleared, failed: r.failedNames, reason: r.reason }));
' <task-id>
```

Expect `"status":"scored","score":1,"cleared":true`. A score under 1 means a checklist item is wrong or the reference is deficient. Repeat with `outputText: "# stub"` in place of `outputPath` and expect a score below 1; if the stub also clears, the checklist is vacuous. Then run section 3, steps 4 (task validation; a spec task needs `reference/` and a separated rubric), 5, and 7.

## 7. Validation, release, and the numbers to know

### Reference admission

- [ ] The reference passes the hidden suite on `referenceValidationRuns` consecutive runs (3) before a dev task is admitted. A failed run is named, and the task is not admitted (`spec:142-155`, `H/oracle.js:225-257`). Admission also runs inside every benchmark run (`H/run-benchmark.js:524-536`), so a task that fails it is skipped with "not admitted" in the output.
- [ ] Run section 3, step 4 for every new dev task before any agent run.

### Held-out tasks and the release benchmark

- [ ] Set `"held_out": true` in `task.json`.
- [ ] Check `run-benchmark.js --list --suite <suite>` omits it and `--list --benchmark --suite <suite>` shows it with `(held-out)` (`H/run-benchmark.js:738-741`).
- [ ] The release benchmark section is the intended place for held-out cases to run (`spec:410`). Start it with:

```bash
node plugins/assist-plugin/scripts/release-check.js --benchmark
```

This starts `run-benchmark.js` and no second runner (`E/README.md:42`, `plugins/assist-plugin/scripts/release-check.js:17-21`). A plain release check reports the last stored scoreboard and runs nothing (`E/README.md:41`). A benchmark run always lists held-out tasks (`H/run-benchmark.js:598`), and so does a direct `run-benchmark.js` call without `--list`.

- [ ] First run: the scoreboard `E/scoreboard.json` is created and has no baseline, so no regression finding is possible (`E/README.md:44`, `spec:418-423`).
- [ ] A task added this release has no previous-release record, so it is left out of both scores until the next release (`H/compare.js:110-112`, `spec:494-499`).
- [ ] Each suite should gain at least one new task per release; a suite with none gets an advisory note (`H/compare.js:143-145`, `spec:526-530`, `E/harness.config.json:7`).

### Provisional OQ-14 numbers

All five are provisional with no empirical basis yet, and the loader errors on a missing or non-numeric one and substitutes no default (`spec:586`, `H/config.js:83-104`).

| Config key | Value | Meaning for the author | Source |
|---|---|---|---|
| `runCount` | 5 | Agent runs per dev case; pass@1 moves in steps of 0.2 per case | `E/harness.config.json:3`, `spec:590` |
| `regressionMargin` | 0.05 | A suite score drop larger than this is a regression finding, exit 1 | `E/harness.config.json:4`, `spec:591`, `H/compare.js:121` |
| `referenceValidationRuns` | 3 | Consecutive passes the reference needs for admission | `E/harness.config.json:5`, `spec:592` |
| `judgeRuns` | 3 | Judge runs averaged per item (used only when the judge is on) | `E/harness.config.json:6`, `spec:593` |
| `newTasksPerRelease` | 1 | At least one new golden task per suite per release | `E/harness.config.json:7`, `spec:594` |
| `retryOnFailure` | 0 | Must stay 0; any retry setting is rejected | `E/harness.config.json:8`, `H/config.js:108-122` |
| `judgeAgreementFloor` | rho 0.7, kappa 0.6, labeled provisional | Reported beside agreement, never gates | `E/harness.config.json:10-14`, `spec:305` |

Interaction to expect: with k = 5 and 1 to 3 cases, one lost run changes a one-case suite mean by 0.2, which exceeds the 0.05 margin, so a single bad run can raise a regression finding. The suite pass@1 is the plain mean of the case values (`H/run-benchmark.js:450`, `H/run-benchmark.js:437-439`). The margin is provisional and meant to be tuned against observed variance (`spec:591`). Expect to revisit it after the first few releases rather than treating an early finding as proof of a real drop.

### Definition of done per task

- [ ] Section 2 rules all ticked.
- [ ] Section 3 steps 4 and 5 give the expected output; for spec, the section 6 self-check scores 1.
- [ ] `git status --short` lists public files only.
- [ ] Oracle files exist in the private location and the private backup holds them.
- [ ] A smoke run (step 6) completed for ordinary tasks; held-out tasks were not run against the agent.

## 8. Companion reference

For how public benchmarks set up these evaluations (task packaging, containers, grading scripts, pass@k reporting), read the external method guide you keep at `~/eval-benchmarks/eval-setup-guide.md`. This plan did not read it and does not reproduce it. Use it for the Terminal-Bench specifics flagged as unverified in section 5. Where it conflicts with `specs/spec-evaluation-harness.md`, the spec decides for this repo; the research report's layout also puts `reference/` inside the public tree (`research:78-91`), which the spec replaced with the private location (`spec:159`, `spec:578`).

## Unverified items to settle before trusting scores

- [ ] The `claude plugin eval` adapter: where the agent's files land, how a missing sandbox backend shows, and how a plain eval run treats held-out tasks (`H/run-benchmark.js:35-39`). Settle with the phase 0 smoke run.
- [ ] Whether `claude plugin eval` honors the four front-matter keys for a long agentic task (`max_turns`, `timeout_seconds`, `allowed_tools`, `runs`); only the existing tasks use them.
- [ ] Whether a hidden Node test can spawn shell commands in the grading environment as option A assumes (`H/coding-score.js:46-58` strips the environment).
- [ ] The format of `anchors` in subjective rubric items (no existing example).
- [ ] The intended value of `valid_against_cutoff` (section 3, step 2).
- [ ] That every command in this plan behaves as its "expect" line says; none was executed when this plan was written.
