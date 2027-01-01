# Task Plan: guard timeouts deny, and outbound guards read quoted eval

**Target Language:** JavaScript (Node, hooks; `MIN_NODE_MAJOR` is 6 in `hooks/lib/launch.js`)
**Generated:** 2027-01-01

## Specification Summary

- **Spec IDs:** none (the hook specs cite FR and NFR IDs only)
- **Linked Requirements:** FR-233, FR-246, NFR-028, NFR-052, NFR-007, NFR-009, NFR-029
- **Decisions:** `decisions/20270101-06-read-quoted-eval-in-outbound-guards.md`, `decisions/20270101-07-guard-timeouts-must-deny.md`, `decisions/20270101-10-verdict-guard-reads-quoted-eval.md`
- **Specs:** `specs/spec-hooks-platform.md`, `specs/spec-hooks-compliance.md`, `specs/spec-hooks-code-scan.md`, `specs/spec-hooks-goal-guard.md`
- **Design references:** None

The PHI and FERPA guards read the command inside a quoted `eval`, and a fail-closed check that runs too long now denies.

## Acceptance Criteria

| Scenario | GIVEN | WHEN | THEN |
|---|---|---|---|
| PHI pattern in a PR comment (quoted eval) | HIPAA enforced with a matching pattern | `eval "gh pr comment 1 --body '<match>'"` | deny |
| Missing party or interest (quoted eval) | FERPA enforced, education-record payload, no interest | the same post inside a quoted `eval` | deny |
| Fail-closed for the guarded class | a covered call | `evaluate` never returns | deny JSON, exit 0, one `timeout` health record, under 5 s |
| Call outside the class still proceeds | an uncovered call | `evaluate` is slow | behavior unchanged |
| Fail-closed class is dormant while advisory | code-scan or goal-guard advisory | evaluation hangs | behavior unchanged |

## Timeout design

Cause: `guard()` and `transform()` in `hooks/lib/health.js` call `evaluate` synchronously (lines 852 and 965), so the `setTimeout` of `startWatchdog` cannot fire while it runs.

| Option | Verdict |
|---|---|
| `vm.runInThisContext` with `timeout`, around `evaluate`, only for calls the classifier covers | **Chosen.** No new process or thread, the change stays in `health.js`, and guard modules keep their closures. V8 ends the execution, so an inner `catch` cannot swallow it |
| Worker thread running `evaluate` | Rejected. Worker threads are missing on Node 6 and 8, the worker would have to reload each guard by module path, and exiting while a worker is stuck in a regex is uncertain |
| Child process with `spawnSync` and `timeout` | Fallback only. It kills any hang, but starts a second Node process per covered call, which threatens NFR-029 for a blocking code-scan (cost not measured) |
| Raise the `hooks.json` timeout | Rejected. A killed hook still does not deny |

Step 1 result: a 500 ms `vm` limit ended an endless loop, a loop inside `try`/`catch`, and `(a+)+$` (`test` and `exec`) in 500 to 502 ms on Node 6.0.0, 6.17.1, 8.0.0, 8.17.0, 24.21.0, and 26.10.0. The error message starts `Script execution timed out` on all six.

NFR-029 timing on Node 26.10.0, before and after the limit: a covered `phi-outbound-guard` call, median of 20 runs, 59.0 and 56.2 ms before, 57.7 and 57.6 ms after; an advisory `code-scan` code-file write, median of 40 runs, 53.4, 50.1, and 53.6 ms before, 53.8, 51.2, and 51.3 ms after.

### Not covered (state these in the spec)

- A blocking native call, such as a read of a FIFO or a stalled network share: V8 cannot end it.
- A hang before the input is parsed: process start, module load, stdin that never closes (the existing timer still fails open there).
- A slow classifier, because it runs outside the limit; classifiers must stay linear.
- A process that crashes (out of memory) or that Claude Code kills at 5 s because start-up took too long.
- A call the classifier misses (for example a program name split by quotes).
- `ferpa-disclosure-guard` appends its audit record inside `evaluate`. A termination mid-append skips `finally`, so `audit.lock` can stay until `STALE_LOCK_MS` (30 s, `lib/audit-chain.js`), and disclosures in that window are denied as `log-failed`.

## Implementation Steps

### Step 1: Verify the `vm` limit on the supported Node versions

- **Files:** none (scratch script outside the repository)
- **Satisfies:** [NFR-028]
- **Code references:** `languages/javascript.md`
- **Notes:** Run `while(true){}` and `/(a+)+$/.test("a".repeat(40) + "!")` inside `vm.runInThisContext(..., {timeout: 500})`, where the call goes through a function defined outside the context.
- **Notes:** Use Node 6, 8, and the current version (the versions `hooks/lib/launch.js` names for its test matrix).
- **Notes:** Both must throw within about 1 s. If either does not on any version, stop and report to `/do` for a user decision (child-process fallback, or a documented limit for old Node).

### Step 2: Bound `evaluate` for fail-closed calls

- **Files:** `plugins/assist-plugin/hooks/lib/health.js`
- **Satisfies:** [NFR-028], [NFR-052], [NFR-007]
- **Code references:** `languages/javascript.md`
- **Notes:** Add one ES5 helper. It sets a temporary global holding the call, runs `vm.runInThisContext` with `timeout`, and deletes the global in `finally`.
- **Notes:** In `guard()` and `transform()`, use the helper only when `failure.failClosedNow` exists and `inGuardedClass` returns true. Every other call runs directly, so fail-open hooks and uncovered calls are unchanged.
- **Notes:** Limit = `WATCHDOG_MS` minus the time already spent since the runner started, with a floor of 100 ms.
- **Notes:** An error whose message matches `Script execution timed out` takes `failOpen` with kind `timeout` and `no result within 3000 ms`; other errors keep kind `exception`.
- **Notes:** `hooks.json` stays at `timeout` 5. No guard module changes: `pr-verdict-guard`, `phi-outbound-guard`, `ferpa-disclosure-guard`, `consistency-check-only`, the `fsa-write-bar` Bash route, and blocking `code-scan` and `goal-guard` already pass `failClosedFor`.
- **Notes:** Confirm that the `guardedClass` of `fsa-write-bar` stays linear on a long command.
- **Notes:** Measure the added time of a covered call (median of 20 runs) for NFR-029 and report it.

### Step 3: Read the string of a quoted `eval`

- **Files:** `plugins/assist-plugin/hooks/lib/pr-verdict.js`
- **Satisfies:** [FR-233], [FR-246]
- **Code references:** `languages/javascript.md`
- **Notes:** In `collectPayloads`, for Bash and while `depth < MAX_NESTING`, call `findProgram` with `EXTRA_WRAPPERS` minus `eval`, so `eval` is the program, also behind `sudo`, `env`, or `command`.
- **Notes:** Drop a leading `--`, join the arguments with spaces, and walk the result through the existing `nestedScript` `eval` branch.
- **Notes:** When `eval` has more than one argument (redirections not counted), set `expanded: true` on the payloads found inside, so the guards also scan the whole command: joining drops the inner quoting of `eval gh pr comment 1 --body "a b"`.
- **Notes:** At the depth limit and for PowerShell, keep today's skip of `eval`, so unquoted words are still read.
- **Notes:** Leave `shell-program.js` unchanged: `doc-cli-guard`, `injection-filter`, and `pr-post-ask` use `EXTRA_WRAPPERS`.
- **Notes:** Fix the comments that state the old limit (`pr-verdict.js` header and above `nestedScript`).

### Step 4: Black-box tests

- **Files:** `tests/hooks/guard-fail-closed.test.js`, `tests/hooks/phi-outbound-guard.test.js`, `tests/hooks/ferpa-disclosure-guard.test.js`, `tests/hooks/code-scan-failclosed.test.js`, `tests/hooks/goal-guard-blocking.test.js`
- **Owner:** `developer-tester`
- **Satisfies:** [FR-233], [FR-246], [NFR-028], [NFR-052]
- **Code references:** `languages/javascript.md`
- **Notes:** Eval, PHI and FERPA: double-quoted and single-quoted `eval`; `sudo eval`; `bash -c` around `eval`; `eval -- "..."`; unquoted `eval` with a quoted multi-word `--body`; `--body-file` inside the string; a clean quoted `eval` post is allowed; `eval "echo gh"` is allowed.
- **Notes:** Real hang, PHI: a `profile.json` pattern `(a+)+$` with a payload of 40 `a` characters and `!` denies in under 5 s with exit 0 and one `timeout` record; repeat for FERPA with its pattern key from `rules/assist-plugin-rule.md`.
- **Notes:** Stub guard through `health.guard`: an endless loop denies for a covered call, including one wrapped in the stub's own `try/catch`; with no classifier or an uncovered call the loop gets no deny.
- **Notes:** Stub through `health.transform`: covered call prints the `closedOutput`; uncovered call does not.
- **Notes:** Replace the header comment in `guard-fail-closed.test.js` (lines 27-28) that says a timeout cannot be tested.
- **Notes:** The existing stalled-stdin test in `pr-post-ask-runtime.test.js` must still pass.

### Step 5: Update specs, rule text, comments, and changelog

- **Files:** `specs/spec-hooks-platform.md`, `specs/spec-hooks-compliance.md`, `plugins/assist-plugin/rules/assist-plugin-rule.md`, `plugins/assist-plugin/hooks/impl/phi-outbound-guard.js`, `CHANGELOG.md`
- **Satisfies:** [FR-233], [FR-246], [NFR-028], [NFR-007], [NFR-009]
- **Code references:** `languages/javascript.md`
- **Notes:** `spec-hooks-platform.md`, Requirement: Watchdog (line 484) must say: the 3000 ms timer covers the wait for input; for a call in a fail-closed class, `evaluate` also runs under a 3000 ms limit and takes the failure path with kind `timeout`; a fail-open hook has no limit on `evaluate` and ends at Claude Code's 5 s timeout. Add the "Not covered" list and update Source.
- **Notes:** In the same file, check the rows at lines 49, 610, 622, and 638, which describe the 3 s watchdog as covering any stall.
- **Notes:** `spec-hooks-compliance.md`, Requirement: PHI outbound guard: add that the payload walk reads `sh -c` strings and quoted `eval` strings, two levels deep, and that `eval "$X"` is not read; add one `eval` scenario.
- **Notes:** `assist-plugin-rule.md`: line 459 (timer versus evaluation limit) and line 571 (add the `eval` string).
- **Notes:** `phi-outbound-guard.js` header: remove the "quoted eval string is not walked" limit (line 13), and rewrite the limit at line 69: a catastrophic user pattern now denies as `timeout`.
- **Notes:** The timeout sentences in `spec-hooks-code-scan.md` and `spec-hooks-goal-guard.md` and NFR-028 need no change: the code now meets them.

## Ordering Rationale

- Step 1 gates Step 2.
- Step 3 is independent of Steps 1 and 2.
- Step 4 follows the code; Step 5 records the behavior that the tests confirm.

## Notes for Developer

- `pr-verdict-guard` is in scope (`decisions/20270101-10-verdict-guard-reads-quoted-eval.md`): `parse()` reads a Bash `eval` string, as Step 3 does for the payload walk. It still reads no `sh -c` string.
- `commit-attribution-guard` (line 141) and `lib/shell-writes.js` (line 475) already read `eval`.
- Keep `health.js` ES5.
