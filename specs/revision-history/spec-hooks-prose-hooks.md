# Revision history: spec-hooks-prose-hooks

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 cleanup merge (1.21.0) | 2027-01-01 | Toni-Jan Keith Monserrat | Merged the Change Log entries of 2026-10-16 and 2026-10-23 into the body. |

## Removed text

### Voice-script exemption under the project root and the session directory (removed 2027-01-01)

````
### Requirement: Voice-script exemption under the project root and the session directory

Both hooks SHALL exempt a target inside `docs/tts/` under each exempt root: the project root (`CLAUDE_PROJECT_DIR`, else the git root of the hook input's `cwd`, else that `cwd`), and the hook input's `cwd` when that directory is the project root or lies inside it.

**Requirement refs:** FR-181, FR-104, UR-016, BR-008
**Status:** Built (1.11.1)
**Source:** `DECISIONS.md:73-75` (2026-10-16, docs/tts exemption covers the project root and the session directory, refining the 2026-10-12 entry at `DECISIONS.md:3-5`); `docs/requirements/FR-NFR-assist-plugin.md:2718-2752` (FR-181 in v1.1, statement at `:2720`); built at `hooks/lib/prose-diff.js:98-137`, `hooks/lib/git-root.js:18-36`; `tests/hooks/prose-docs-tts.test.js`

Exempt roots, computed on every call:
1. **Project root.** (a) If the hook process's `CLAUDE_PROJECT_DIR` is a non-empty absolute path, the project root is that path, normalized. (b) Otherwise, if the hook input's `cwd` is a non-empty absolute path, the hook checks that directory and then each parent, up to the file-system root, for an entry named `.git` (a directory, or a file as in a linked worktree or a submodule); the first directory that holds one is the project root. (c) Otherwise, if the input `cwd` is a non-empty absolute path, the project root is that `cwd`. (d) Otherwise there is no project root.
2. **Session root.** The input `cwd`, when it is a non-empty absolute path and, after normalization, equals the project root or sits inside it (compared at a path-separator boundary, without regard to case on Windows). When the project root came from 1(b) or 1(c), the `cwd` is always inside it. A `cwd` outside the project root gives no session root.
3. A target is exempt when, after normalization, it sits inside `<project root>/docs/tts/` or `<session root>/docs/tts/`, compared as in Requirement: Path exemptions as built.

Further rules:
- "The hook's cwd" means the hook input's `cwd` field. The hook process's own working directory is the plugin root (`hooks/hooks.json:9`), which may sit inside the plugin's own git clone, so it is never used.
- Target resolution: an absolute target is used as given; a relative target is resolved against the input `cwd` only when that `cwd` is a usable root, a non-empty absolute path. A relative target with a missing, empty, or relative `cwd` is never exempt as a voice script, even when `CLAUDE_PROJECT_DIR` is set, because it cannot be placed in the project. (Built in 1.11.1: `targetPath` keeps such a target as written (`hooks/lib/prose-diff.js:152-159`), and `isVoiceScript` rejects a target that is not absolute (`:134-137`), so the process directory is never a root. At 4803a0d a relative `cwd` resolved the target against the process directory, the plugin root.)
- A `docs/tts/` directory under neither root is not exempt: with the session at `<project>`, `<project>/src/docs/tts/` is gated.
- The `.git` walk never throws: an error while checking one directory counts as "no `.git` here", and the walk continues upward. It does not run `git` (Business rules RULE-006).
- `/voice-script` is unchanged: it keeps saving under the session's working directory (`skills/voice-script/SKILL.md:162`), which the session root covers.
- One change in `lib/prose-diff.js` covers both hooks, because both call `changes()`.

Test option keys, accepted by `changes()` and forwarded by both hooks:

| Key | Value | When the key is absent |
|---|---|---|
| `projectDir` | A string, used as the value of `CLAUDE_PROJECT_DIR` under the same non-empty absolute rule, or `null` for "unset" | Read `process.env.CLAUDE_PROJECT_DIR` |
| `findGitRoot` | A function from an absolute directory to the directory that holds `.git`, or to `null` when there is none | Walk the file system as in step 1(b) |

A key is absent when the options object lacks it or holds `undefined` for it. The forwarding built at `prose-gate.js:58-66` and `prose-advisor.js:47-55` takes both keys from `options || {}` unconditionally, as it does for `readFile`, `allowlist`, and `tmpdir`, so a hook called with no options passes `undefined` for both, and `changes()` must then read the environment and walk the file system as in production. Only `null` for `projectDir` means "unset", and a `findGitRoot` value that is not a function counts as absent.

Code lines that build this requirement in 1.11.1 (the planned list of this spec, as built; read 2026-10-16):

| File and lines | Built behavior |
|---|---|
| `hooks/lib/prose-diff.js:98-137` (`usableDir`, `projectRoot`, `voiceRoots`, `isVoiceScript`), `:139-150` (`isExempt`), `:152-159` (`targetPath`), `:280-301` (`changes`, with `opts.cwd` at `:290`) | Both exempt roots; `projectDir` and `findGitRoot` read from the options |
| `hooks/lib/git-root.js:1-38` | Step 1(b), shared with `fsa-write-bar` for FR-186 (spec-hooks-fsa-write-bar.md, Requirement: Task-planner write scope in docs/task-plans/) |
| `hooks/impl/prose-gate.js:54-66` | Forwards `readFile`, `allowlist`, `tmpdir`, `projectDir`, and `findGitRoot` to `diff.changes()` |
| `hooks/impl/prose-advisor.js:39-55` | The same forwarding |
| `hooks/impl/health-check.js:157-218` (`NO_GIT_ROOT`, `withRoot`, `diskReader`, `gitRootAt`, `projectAt`) | Each case passes its `projectDir` and `findGitRoot`; see Requirement: Self-test isolation for the project root |
| Comments: `hooks/impl/prose-gate.js:8-11`, `hooks/impl/prose-advisor.js:7-9`, `:39-44`, `hooks/lib/prose-diff.js:18-20`, `:103-107`, `:122-123`, `:130-133`, `:139-142`, `:280-283`, `hooks/impl/health-check.js:32-36` | Describe the two exempt roots |

Documents that described the 4803a0d rule were in the 1.11.1 build scope. `CLAUDE.md` (prose-gate and prose-advisor bullets) and `skills/health/SKILL.md:17` state the two roots (read 2026-10-16); `plugins/assist-plugin/Claude.md`, `README.md`, `skills/voice-script/SKILL.md:162`, and `docs/SPECIFICATION.md` were not re-checked here. Area C tracks its files as OP-2 in `specs/spec-skills.md`.

#### Scenario: Subdirectory session, voice script at the project root

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the session `cwd` is `<project>/src`
- **WHEN** either hook evaluates a write to `<project>/docs/tts/voice-intro-20261012-0900.md` with em dashes
- **THEN** the hook SHALL treat the file as exempt and emit nothing

#### Scenario: Subdirectory session, voice script in the session directory

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the session `cwd` is `<project>/src`
- **WHEN** either hook evaluates a write to `<project>/src/docs/tts/voice-intro-20261016-0900.md`, where `/voice-script` saves, with em dashes
- **THEN** the hook SHALL treat the file as exempt and emit nothing

#### Scenario: Worktree session

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the session `cwd` is `<project>/.claude/worktrees/w`
- **WHEN** either hook evaluates a write to `<project>/.claude/worktrees/w/docs/tts/a.md` with em dashes
- **THEN** the hook SHALL treat the file as exempt and emit nothing

#### Scenario: No project directory variable

- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and the input `cwd` is `<repo>/src`, inside a git repository whose root `<repo>` holds `.git`
- **WHEN** either hook evaluates a write under `<repo>/docs/tts/`
- **THEN** the hook SHALL take `<repo>` as the project root and emit nothing

#### Scenario: Linked worktree without the variable

- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and the input `cwd` is `<worktree>/lib`, where `<worktree>` holds a `.git` file
- **WHEN** either hook evaluates a write to `<worktree>/docs/tts/a.md`
- **THEN** the hook SHALL take `<worktree>` as the project root and emit nothing

#### Scenario: Neither available

- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and the input `cwd` is not inside a git repository
- **WHEN** either hook evaluates a write to `docs/tts/voice-x.md` relative to the `cwd`
- **THEN** the hook SHALL take the `cwd` as the project root and emit nothing

#### Scenario: Session directory outside the project

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the session `cwd` is `/work/other`, outside `<project>`
- **WHEN** `prose-gate` evaluates a write to `/work/other/docs/tts/a.md` with an em dash
- **THEN** the hook SHALL deny the write, because a `cwd` outside the project gives no second exempt root

#### Scenario: Other docs path stays gated

- **GIVEN** the subdirectory session of the first scenario
- **WHEN** `prose-gate` evaluates a write to `<project>/docs/guide.md` with an em dash
- **THEN** the hook SHALL deny the write

#### Scenario: docs/tts under neither root

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the session `cwd` is `<project>`
- **WHEN** `prose-gate` evaluates a write to `<project>/src/docs/tts/a.md` with an em dash
- **THEN** the hook SHALL deny the write

#### Scenario: Relative target without a usable cwd

- **GIVEN** `CLAUDE_PROJECT_DIR` is `<project>` and the hook input has no `cwd`
- **WHEN** `prose-gate` evaluates a write to the relative target `docs/tts/a.md` with an em dash
- **THEN** the hook SHALL deny the write, because a relative target without an absolute `cwd` is never exempt

#### Scenario: Relative project variable

- **GIVEN** `CLAUDE_PROJECT_DIR` is `app` (not absolute) and the input `cwd` is absolute and outside any git repository
- **WHEN** either hook evaluates a write to `<cwd>/docs/tts/a.md`
- **THEN** the hook SHALL ignore the variable, take the `cwd` as the project root, and emit nothing

#### Scenario: Hook called with no options honours CLAUDE_PROJECT_DIR

- **GIVEN** a unit test that sets `process.env.CLAUDE_PROJECT_DIR` to `/p`, and a Write input with `cwd` `/p/src` that adds an em dash to `/p/docs/tts/a.md`
- **WHEN** the test calls `prose-gate`'s `evaluate(input)` with no `options` argument, and `prose-advisor`'s `evaluate(input2)` with no `options` argument, where `input2` is a PostToolUse Write of the same target from the same `cwd` (`tool_response.type` `create`) whose added text holds an advisory tell
- **THEN** `prose-gate` SHALL return no deny and `prose-advisor` SHALL return `null`, because the forwarded `undefined` keys count as absent and `/p` becomes the project root

#### Scenario: Null project directory overrides the environment

- **GIVEN** the same environment and input
- **WHEN** the test calls `prose-gate`'s `evaluate(input, {projectDir: null, findGitRoot: () => null})`
- **THEN** `prose-gate` SHALL deny the write, because the project root falls back to `/p/src` and `/p/docs/tts/` sits under neither root

#### Scenario: Unreadable parent directory

- **GIVEN** `CLAUDE_PROJECT_DIR` is unset and checking one parent of the `cwd` raises a permission error
- **WHEN** either hook evaluates a write
- **THEN** the walk SHALL continue to the next parent, and the hook SHALL NOT take the failure path
````

### Path exemptions as built :: Voice script from a session started in a subdirectory, as built (removed 2027-01-01)

````
#### Scenario: Voice script from a session started in a subdirectory, as built

- **GIVEN** a session started in `<project>/src` and a Write to `<project>/docs/tts/voice-intro-20261012-0900.md` with an em dash
- **WHEN** `prose-gate` evaluates it at commit 4803a0d
- **THEN** the hook SHALL deny it, because the 4803a0d rule resolves `docs/tts/` against `<project>/src` only (replaced in 1.11.1 by FR-181; the change log gives the scenario that applies now)
````

### Self-test isolation for the project root :: Every prose case carries both keys (removed 2027-01-01)

````
#### Scenario: Every prose case carries both keys

- **GIVEN** the exported corpora `PROSE_GATE_ALLOW`, `PROSE_GATE_DENY`, `PROSE_ADVISOR_CLEAN`, and `PROSE_ADVISOR_FLAGGED` (`impl/health-check.js:1237`)
- **WHEN** a unit test iterates every case
- **THEN** every case SHALL have an own `projectDir` property whose value is a string or null, and an own `findGitRoot` property that is a function
````

### Self-test isolation for the project root :: Case built without the keys (removed 2027-01-01)

````
#### Scenario: Case built without the keys

- **GIVEN** a prose case added without `findGitRoot`
- **WHEN** the self-test runs it
- **THEN** `diskReader` SHALL throw for that case, the report SHALL list it under "case threw", and the hook's self-test SHALL be FAIL
````

### RULE-006 (removed 2027-01-01)

````
| RULE-006 | The git root is found by looking for a `.git` entry from the input `cwd` upward, without starting a `git` process (as `DECISIONS.md:75` states; built in 1.11.1, `hooks/lib/git-root.js:18-36`) | FR-181, NFR-008 | Requirement: Voice-script exemption under the project root and the session directory | A process start costs more of the 110 ms budget than a few `stat` calls (estimate) and fails where `git` is not installed |
````

### FR-181 (removed 2027-01-01)

````
| FR-181 | Requirement: Voice-script exemption under the project root and the session directory; Requirement: Self-test isolation for the project root | Self-test cases 1 to 13 (`impl/health-check.js:249-253`, `:263-267`, `:329-330`, `:335`); subdirectory, worktree, and outside-session scenarios; the every-case key test; `tests/hooks/prose-docs-tts.test.js` |
````
