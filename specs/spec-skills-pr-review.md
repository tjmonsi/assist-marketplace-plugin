# spec-skills-pr-review

## Metadata

| Field | Value |
|---|---|
| **Feature** | Pull request review skill: `/pr-review` |
| **Parent feature** | spec-skills.md |
| **Sub-features** | None |
| **Requirement refs** | BR-005, BR-006, BR-010, BR-012, BR-016, UR-019, UR-031, UR-054, UR-055, UR-057, UR-059, FR-142, FR-143, FR-144, FR-195, FR-202, FR-203, FR-204, FR-205, FR-206, FR-210, FR-214, FR-223, FR-242, FR-245, FR-304, FR-305, NFR-011, NFR-012, NFR-013, NFR-014, BR-025, UR-091, UR-092, UR-093, UR-095, FR-353, FR-355, FR-356, FR-357, FR-358, FR-364, FR-365, FR-366, FR-368, FR-369, FR-370, FR-371, FR-372, FR-373, FR-374, FR-413, NFR-041, NFR-051, SC-031, SC-032 |
| **Feature type** | Integration |
| **Status** | Review |

Status values: Draft, Review, Approved, Implemented.

Paths that start with `skills/`, `agents/`, `hooks/`, or `rules/` are relative to `plugins/assist-plugin/`.

## Description

`/pr-review` detects GitHub, Bitbucket Cloud, or Bitbucket Data Center from the `origin` remote, pins a Bitbucket target to one `bkt` context, fetches a pull request into a folder made for the run, reads at most 204,800 bytes of it as untrusted data, and runs the PR review run states: the read-only reviewer set reviews, `code-reviewer` drafts the body and the inline comments, and the user confirms the whole review once.
A posted review holds only findings on the diff.
Drafted text reaches the platform CLI from a file in the run folder, through `--body-file` for `gh` and as one `--text` argument the shell reads from the file for `bkt`, never through a shell string, so text copied from a hostile PR cannot run as a command.
The gate holds when the verdict flag was passed on the command line.
The confirmation carries a per-action token that a hook records, and `pr-verdict-guard` denies a verdict post with no recorded confirmation.
Each post is its own Bash command, so the `pr-post-ask` hook (FR-206) also prompts for each, except a GitHub inline comment, whose `gh api` call it does not judge (KL-20); a rejected prompt is reported as a declined post, not a failure.
The `bkt` forms are those of bitbucket-cli v0.34.0 (FR-202).

Under `/do`, `/do` fetches the PR by redirect and posts the confirmed review itself, with `gh` on a `github.com` remote or with `bkt` after the host pin on a Bitbucket remote, without calling `/pr-review`; the reviewers review and draft and post nothing (FR-195, FR-372, Area A).
The skill's part of that flow is its own text.

## Triggered by

| Trigger type | Source | Condition |
|---|---|---|
| User action | `/pr-review [PR#\|branch-name] [--approve\|--changes-requested\|--comment] [--message TEXT]` (`skills/pr-review/SKILL.md`, argument hint); the Options table adds `--diff` and `--no-comment` | A PR to review |
| Orchestrator | None: a `/do` PR review calls no `/pr-review` (FR-195, `DECISIONS.md`, 2026-10-16, "/do fetches PRs by redirect and posts with gh or bkt"). The skill text describes that flow for both hosts (Requirement: Skill text matches the /do PR review flow; Area A owns it) | Not applicable |

## Required data

| Data | Source | Type | Notes |
|---|---|---|---|
| Remote URL | `git remote get-url origin`, with any `user:password@` or `token@` part removed | URL | `skills/pr-review/SKILL.md`, Platform Detection; `skills/pr-review/references/pr-detection.md`, Detection Algorithm; the `upstream` fallback for a local `origin` stays (`skills/pr-review/references/pr-detection.md`, Multiple Remotes) |
| PR identifier | Number, current branch (`git rev-parse --abbrev-ref HEAD`), or branch name | String | A number only when it matches `^[0-9]+$`, a branch name only when it matches `^[A-Za-z0-9._/-]+$` (`skills/pr-review/SKILL.md`, PR Identification) |
| Platform CLI | `gh` (GitHub) or `bkt` (Bitbucket), where `bkt` is bitbucket-cli v0.34.0 by the identity check | External tool | Installed and authenticated (FR-NFR section 7) |
| bkt context | `bkt auth status --json` through the contexts filter | Name, kind, base-URL hostname | Exactly one context that matches the origin host (FR-203) |
| PR details | CLI output, redirected into the run folder | Untrusted text | Title, description, author, state, files with line stats, comments, reviews, reviewers, approval status, and conflicts on GitHub only; at most 204,800 bytes read (FR-204) |
| Verdict flag | `--approve`, `--changes-requested`, `--comment` | Enum | States intent only; never skips confirmation |
| `--message TEXT` | Argument | String | Treated as a draft to confirm, never posted unseen, and shown as written |
| Run folder | `mktemp -d "${TMPDIR:-/tmp}/pr-review.XXXXXX"` | Folder | Made once per run; holds `body.txt` and any `comment-<k>.json` (written with the Write tool) and the fetched files; removed at the end of the run by a glob-free command |
| Size count | Host file stats | Integer or "not readable" | Changed lines, read before any diff is fetched (Requirement: Size check and split in a direct run) |
| Scope source and lane answer | The scope step and the lane question | Spec path or description; lane list | design-lane-reviewers.md, section 8 |
| Inline-comment files | The drafting dispatch | `comment-01.json` to `comment-20.json` | Requirement: Inline comments through the body's route, confirmed once by hash |
| Review hash | SHA-256 of the `sha256sum` output over the body and comment files in order | Hex string | Bound to the confirmation record |
| Confirmation record | `.agent/governance/confirmations/confirmations.jsonl` | JSONL | Written only by the `confirmation-record` hook |

## Behavior

### Requirement: Platform detection

The `/pr-review` skill SHALL detect GitHub, Bitbucket Cloud, or Bitbucket Data Center from the `origin` remote (with any `user:password@` or `token@` part stripped) and pick the matching CLI in this order: a GitHub remote (a URL that contains `github.com` or `github.`) selects `gh`; for any other remote, when `bkt` is bitbucket-cli and exactly one `bkt` context matches the remote's hostname (ports ignored), the remote is a Bitbucket remote whatever its host name or URL form; otherwise a remote whose host is `bitbucket.org`, whose HTTPS path holds `/scm/`, or whose host contains `bitbucket` is a Bitbucket remote with no matching context, which stops with the setup message (or reports `bkt` missing), and every other remote goes to the fallback (environment variables, then the question to the user).

**Requirement refs:** FR-142, FR-203, FR-202, UR-031, UR-054 | **Status:** Built: GitHub detection and the fallback before 1.12.0; the Bitbucket order in 1.13.0 | **Source:** `skills/pr-review/SKILL.md`, Platform Detection; `skills/pr-review/references/pr-detection.md`

Rules:
- Remote forms (FR-203): Cloud `https://bitbucket.org/<ws>/<repo>`, `git@bitbucket.org:<ws>/<repo>`, and `ssh://git@bitbucket.org/<ws>/<repo>`, exactly two path segments; Data Center `https://<host>[:<port>][/<context-path>]/scm/<KEY>/<repo>.git`, `ssh://git@<host>[:<port>]/<KEY>/<repo>.git`, and `git@<host>:<KEY>/<repo>.git`, the key and the slug taken from the last two path segments. A trailing `.git` is removed; the host is compared without its port and without regard to case. The workspace, key, and slug each match `^[A-Za-z0-9._-]+$`, or the skill stops before any `bkt` call. A Data Center personal repository (`~user`) fails the pattern and is not supported (`skills/pr-review/references/pr-detection.md`, Bitbucket Data Center).
- `git@<host>:7999/<KEY>/<repo>.git` parses by the same rule, `7999` being a path segment and not a port, because scp-like syntax carries no port; the reference shows `ssh://git@bitbucket.example.com:7999/PROJECT/REPO.git` as the SSH example (`skills/pr-review/references/pr-detection.md`, Bitbucket Data Center).
- Identity check (FR-202): `bkt` counts as bitbucket-cli only when `bkt --version` exits 0 and its first line matches `^bkt version v?[0-9]+\.[0-9]+\.[0-9]+`; any other output, dimo414/bkt's `bkt 0.8.2` included, counts as `bkt` missing. The step 1 research of the build confirmed that the pattern holds for bitbucket-cli v0.34.0 (item V5; `DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied").
- Rule 2 runs pin steps 1 to 3 of Requirement: Bitbucket host pin in a direct run (the identity check, the three presence tests, then the contexts command) and matches on their output, so the presence tests run before `bkt auth status --json`, because `BKT_CONFIG_DIR` changes which configuration that command reads.

#### Scenario: GitHub remote

- **GIVEN** the remote is `https://github.com/user/repo.git`
- **WHEN** the user runs `/pr-review 123`
- **THEN** the skill SHALL use the `gh` CLI

#### Scenario: Bitbucket Cloud remote

- **GIVEN** the remote is `git@bitbucket.org:user/repo.git`, `bkt` is bitbucket-cli, and exactly one context of kind `cloud` has the base-URL hostname `api.bitbucket.org`
- **WHEN** the user runs `/pr-review 456`
- **THEN** the skill SHALL use the `bkt` CLI with that context

#### Scenario: Unknown remote

- **GIVEN** a remote that matches no pattern, no `bkt` context matches its host, and neither `GITHUB_SERVER_URL` nor `BITBUCKET_URL` is set
- **WHEN** the skill detects the platform
- **THEN** it SHALL ask the user whether the repository is GitHub or Bitbucket and run no PR command before the answer

#### Scenario: Data Center remote matched by a context

- **GIVEN** an `origin` of `ssh://git@git.corp.example:7999/PROJ/repo.git` (no `bitbucket` in the host name, no `/scm/` path) and exactly one `bkt` context whose base-URL hostname is `git.corp.example`
- **WHEN** the user runs `/pr-review 123`
- **THEN** the skill SHALL treat the remote as Bitbucket Data Center with key `PROJ` and slug `repo`, and SHALL NOT ask the user which platform it is

#### Scenario: Bitbucket host with no context

- **GIVEN** an `origin` of `https://bitbucket.org/acme/repo.git`, `bkt` installed as bitbucket-cli, and no context of kind cloud
- **WHEN** the user runs `/pr-review 123`
- **THEN** the skill SHALL stop before any `bkt pr` or `bkt api` call and show the setup lines `bkt auth login https://bitbucket.org --kind cloud --web` and `bkt context create <name> --host api.bitbucket.org --workspace acme --set-active`

#### Scenario: Wrong tool with the same name

- **GIVEN** a `bkt` on PATH whose `bkt --version` prints `bkt 0.8.2` (dimo414/bkt)
- **WHEN** the skill checks the CLI for a Bitbucket remote
- **THEN** the skill SHALL report `bkt` (avivsinai/bitbucket-cli) as missing, show its install lines, and run no other `bkt` command

### Requirement: PR identification and fetch

The `/pr-review` skill SHALL identify the PR by number, current branch, or branch name and fetch title, description, author, state, changed files, comments, reviewers, and, on GitHub only, conflicts, with the `bkt` forms of FR-202 and after the host pin of FR-203 on a Bitbucket remote, redirecting every fetch into the run folder, and with at most 204,800 bytes of fetched PR text read, diff first (FR-204); on Bitbucket the skill SHALL say that bkt has no conflicts form and point to the Merge check section of the PR.

**Requirement refs:** FR-142, FR-202, FR-203, FR-204, UR-031, UR-054 | **Status:** Built: the GitHub fetch before 1.12.0; Bitbucket, the run-folder redirects, and the cap in 1.13.0; the `--repo` pins on the `gh` calls in 1.18.0 | **Source:** `skills/pr-review/SKILL.md`, PR Identification and PR Information Fetched; `skills/pr-review/references/pr-detection.md`, PR Identification

Rules:
- A branch name (given, or the current branch from `git rev-parse --abbrev-ref HEAD`) is used only when it matches `^[A-Za-z0-9._/-]+$`; otherwise the skill asks for the PR number (FR-202). The PR number `<N>` is used only when it matches `^[0-9]+$`, whether it comes from the argument or from the ids the branch search returns; a value that does not match goes into no command, and the skill asks the user for the PR number. Every `<N>` in a command is single-quoted, the GitHub commands included.
- On GitHub the branch search is `gh pr list --repo '<host>/<owner>/<repo>' --head '<branch>' --state open --json number`. On Bitbucket it is the `bkt pr list` form of Requirement: Bitbucket command forms, whose filter always prints a JSON array of ids; it runs after pin step 3 and before pin step 4, because the Cloud link check needs `<N>`. An empty array (`[]`) means no open PR has that branch: the skill reports it and asks for a number. Several ids: the skill lists them and asks which one.
- GitHub fetch, each redirected into the run folder: `gh pr view '<N>' --repo '<host>/<owner>/<repo>' --json title,body,author,state,files,comments,reviews,reviewRequests,mergeable > '<run folder>/view.json'` (existing reviews are `.reviews`, conflicts `.mergeable`) and `gh pr diff '<N>' --repo '<host>/<owner>/<repo>' > '<run folder>/diff'`.
  In a direct run every `gh pr` call of the branch search, the size check, fetch, head read, and post also carries `--repo '<host>/<owner>/<repo>'` (Requirement: Direct run follows the PR review run states). Bitbucket fetch: the forms of Requirement: Bitbucket command forms, after pin step 4 passes on Cloud and after pin step 3 on Data Center. The read cap is Requirement: Fetched PR text is untrusted and capped.
- The own-PR check returns an error on GitHub. On Bitbucket no verified source names the signed-in user, so the summary shows the PR author and says that ownership was not checked (Open question 6, option (a)).

#### Scenario: Current branch

- **GIVEN** the current branch `feature/auth` has an open PR on GitHub
- **WHEN** the user runs `/pr-review` with no argument
- **THEN** the skill SHALL find that PR with `gh pr list --repo '<host>/<owner>/<repo>' --head 'feature/auth' --state open --json number` and show its details

#### Scenario: Own PR

- **GIVEN** a GitHub PR that belongs to the current user
- **WHEN** the user runs `/pr-review`
- **THEN** the skill SHALL return an error and post nothing

#### Scenario: Own PR on Bitbucket

- **GIVEN** a Bitbucket PR
- **WHEN** the skill shows the PR summary
- **THEN** the summary SHALL show the PR author and say that ownership was not checked

#### Scenario: Bitbucket Cloud fetch

- **GIVEN** the remote is `https://bitbucket.org/acme/repo.git` and the user runs `/pr-review 123`
- **WHEN** the skill fetches
- **THEN** it SHALL run pin steps 1 to 4 first and then `bkt pr view '123' --context '<ctx>' --workspace 'acme' --repo 'repo' --json > '<run folder>/view.json'`, and SHALL NOT use a `<project>/<repo>/<id>` argument, `bkt pr get`, or `bkt pr reviewers`

#### Scenario: PR found by branch on Bitbucket

- **GIVEN** `/pr-review feature/auth` on a Cloud remote
- **WHEN** the skill looks for the PR, after pin step 3
- **THEN** it SHALL run `bkt pr list --context '<ctx>' --workspace '<ws>' --repo '<slug>' --state OPEN --limit 0 --json --jq '[.pull_requests[]? | select(.source.branch.name == "feature/auth") | .id]'`, SHALL NOT use `--query`, and SHALL run the link check of pin step 4 only on the id it returns

#### Scenario: No open PR for the branch

- **GIVEN** `/pr-review feature/old` on a Bitbucket remote and a branch search that prints `[]`
- **WHEN** the skill reads the result
- **THEN** it SHALL report that no open PR has that branch, ask for a PR number, and run no `bkt pr view`

#### Scenario: Conflicts on Bitbucket

- **GIVEN** a Bitbucket PR
- **WHEN** the skill shows the PR summary
- **THEN** the conflicts item SHALL say that bkt has no conflicts form and point to the PR's Merge check section, and the skill SHALL run no other command for it

#### Scenario: Branch name with a quote

- **GIVEN** `/pr-review 'feat"x'` on a Bitbucket remote
- **WHEN** the skill reads the branch name
- **THEN** the skill SHALL put it in no command and SHALL ask the user for the PR number

#### Scenario: Non-numeric PR number

- **GIVEN** `/pr-review '123;touch x'`, or a branch search that returns the id `12 && echo x`
- **WHEN** the skill reads `<N>`
- **THEN** the skill SHALL run no `gh` or `bkt` command that holds the value and SHALL ask the user for the PR number

#### Scenario: Numeric PR number is quoted

- **GIVEN** `/pr-review 123 --approve` on a GitHub remote, answered yes
- **WHEN** the skill submits
- **THEN** the command SHALL carry `'123'` in single quotes, as `gh pr review '123' --repo '<host>/<owner>/<repo>' --approve --body-file '<run folder>/body.txt'`

### Requirement: Verdict confirmation gate

The `/pr-review` skill SHALL run `--approve`, `--changes-requested`, `--comment`, `bkt pr approve`, the Bitbucket comment submission (`bkt pr comment`), or the Bitbucket Cloud request-changes call (`bkt api` with a relative path) only after the user confirms the drafted verdict and the exact body that will be posted, shown for every verdict, even when the flag was passed or a reviewer agent chose the verdict, where the confirmation is a per-action token bound to the review: the skill writes a pending-action record (PR, verdict, a short random token, `session_id`, a creation timestamp, and the review hash over the body and every inline comment) to the confirmation store's `pending.jsonl`, shows the body, the verdict, every inline comment, and the token in one question, and the user confirms by answering yes with that token in their own message, so that the `UserPromptSubmit` confirmation-recording hook of FR-242 writes a record to `confirmations.jsonl` that carries the same review hash; the skill posts only when that record exists and its review hash equals the hash of the files it posts; an affirmative without the matching token, and an expired or reused token, confirm nothing. The PR-verdict deny guard of FR-214 SHALL deny `gh pr review` (any verdict flag) and `bkt pr approve` or `decline` for a PR when no recorded confirmation exists in `confirmations.jsonl` for that PR and verdict, and SHALL allow the posting command once a recorded confirmation exists; `bkt pr comment` and the Cloud request-changes `bkt api` call are not covered by the verdict guard and keep this confirmation and the `pr-post-ask` ask only. The verdict guard is additive and leaves the `pr-post-ask` hook unchanged, so after a recorded confirmation the user MAY still see the `pr-post-ask` prompt (two prompts), accepted as defense in depth. Declining a PR is a manual choice outside the skill's verdict mapping. On Bitbucket Cloud a confirmed `--changes-requested` posts the findings as a comment and then makes the request-changes call, and makes no request-changes call when the comment fails; on Data Center it posts the comment and leaves the PR open. Each `bkt` post runs as its own Bash command, so the ask hook of FR-206 prompts for each; a rejected prompt is reported as declined and not as a failure, is not retried, and a rejected first prompt of a pair runs no second command. No flag overrides an already approved or declined PR, and the skill text names none.

**Requirement refs:** FR-143, FR-206, FR-214, FR-242, FR-304, FR-305, FR-374, UR-031, UR-055, UR-059, UR-095, BR-006 | **Status:** Built: the GitHub flags, the Data Center comment, the dropped `bkt pr decline` mapping, and the no-override rule in 1.12.0; the Cloud request-changes call, the order, one command per post, and the hook-prompt outcomes in 1.13.0; the token confirmation and the verdict guard in 1.14.0; the GitHub head check and read-back in 1.15.0; the review-hash binding in 1.18.0 | **Source:** `skills/pr-review/SKILL.md`, Review Submission and Commands by Platform; `skills/pr-review/references/review-workflow.md`, Confirmation Gate; `hooks/pr-verdict-guard.js`; `hooks/confirmation-record.js`; `DECISIONS.md`, 2026-10-16, "Read-only program grants are scoped; Bitbucket returned reviews comment"; `DECISIONS.md`, 2026-10-16, "/do fetches PRs by redirect and posts with gh or bkt"; `DECISIONS.md`, 2026-10-16, "Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs"; `DECISIONS.md`, 2026-10-22, "PR posting safeguards and Bitbucket in the PR review flows"; `DECISIONS.md`, 2026-10-22, "Bitbucket request-changes order, hook rejection, and stricter checks" and "Each Bitbucket post is its own command; a rejected prompt stops the pair"; `DECISIONS.md`, 2026-10-30, "Second pr-post-ask prompt kept after a recorded confirmation (PN-5)"

The scenarios below test a direct `/pr-review` run. A `/do` PR review calls no `/pr-review` (FR-195), and the skill always asks on its own, whoever passed the flag (`DECISIONS.md`, 2026-10-16, "/do fetches PRs by redirect and posts with gh or bkt").

The protocol: analyze read-only; draft the verdict and the exact text; write the pending-action record; show the verdict, the exact body that will be posted for every verdict, every inline comment, how much of the PR was not reviewed when the fetch was cut, and the line "This text is posted publicly on the pull request as written."; ask "Do you approve this verdict? (yes/no)" and show the token; accept only a clear affirmative that carries the token in the current turn; post the confirmed files unmodified, only after `confirmations.jsonl` holds a record for this PR and verdict, dated after the pending record, whose `review_hash` equals the kept hash; on no, a yes without the token, or an edit request, revise and ask again with a new token.
The token is single-use and expires 5 minutes after the pending record is written (an estimate).
Each PR and each verdict needs its own confirmation.
The `pr-post-ask` hook prompts for each posting command after this confirmation and not in place of it, except a GitHub inline comment, whose `gh api` call it does not judge (KL-20).

Post sequences after a yes (each line is one Bash command; the skill stops at the first failure, mismatch, or rejection). Every post command starts with the set check of Requirement: Inline comments through the body's route, confirmed once by hash, and in a direct run each `gh pr` call carries `--repo`:

| Remote and verdict | Commands in order |
|---|---|
| GitHub, any verdict | the head check as its own command (spec-reviewer-machinery.md, Requirement 16), then `gh pr review '<N>'` with `--approve`, `--request-changes`, or `--comment`, and `--body-file '<run folder>/body.txt'` |
| Bitbucket, approved | the body-hash check as its own command, then `bkt pr approve`, then `bkt pr comment` with the draft (its command repeats the check) |
| Bitbucket Cloud, changes requested | `bkt pr comment` with the draft, then the `bkt api` request-changes call |
| Bitbucket Data Center, changes requested | `bkt pr comment` with the draft; the PR stays open |
| Bitbucket, comment | `bkt pr comment` with the draft |

Bitbucket body check (`skills/pr-review/SKILL.md`, Commands by Platform; `skills/pr-review/references/review-workflow.md`, Injection-Safe Posting; `DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes"): on Bitbucket the skill hashes the finished draft once, before the confirmation, with `sha256sum -- '<run folder>/body.txt'` (or `shasum -a 256 --` where `sha256sum` is absent) and keeps the value as `<hash>`; a draft that is edited is written, hashed, and confirmed again. After a yes, the check `printf '%s  %s\n' '<hash>' '<run folder>/body.txt' | sha256sum -c --strict -` runs as its own command before `bkt pr approve`, and a non-zero exit stops the post with nothing posted; a hash the skill cannot recall counts as a mismatch. The comment command carries the same check ahead of `bkt pr comment`, so a changed body cannot leave an approval with no comment. The check is not a posting command and raises no hook prompt.

GitHub head check and read-back (FR-304, FR-305; `skills/pr-review/references/review-workflow.md`, Head Check and Read-Back): on GitHub the skill reads the head revision before the draft is built, reads it again as the last command before the post, and posts nothing when the head moved or cannot be read (spec-reviewer-machinery.md, Requirement 16).
Bitbucket has neither the head check nor the read-back, and the confirmation says the stale-head check did not run.

Outcomes: the report names each command as posted, declined, or failed, and nothing is retried, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-reviewer-machinery.md, Requirement 17). Declined: a rejected hook prompt runs no command; Claude Code returns a rejection message for the call and fires no failure, so the post is declined and not failed (the exact text is not documented; Open question 5). Failed: a command that ran and exited non-zero; a failed Cloud comment makes no request-changes call; a failed request-changes call after the comment leaves the comment posted; a failed comment after a successful approval leaves the approval standing.

#### Scenario: Flag supplied

- **GIVEN** the user runs `/pr-review 123 --approve`
- **WHEN** the skill drafts its verdict
- **THEN** the skill SHALL ask "Do you approve this verdict? (yes/no)" before it runs any state-changing command

#### Scenario: User declines

- **GIVEN** the user answers no
- **WHEN** the skill continues
- **THEN** the skill SHALL revise the draft and ask again, and SHALL NOT run the command

#### Scenario: Unclear answer

- **GIVEN** the user replies with a question or changes the subject
- **WHEN** the skill reads the reply
- **THEN** it SHALL treat the reply as no confirmation and run no state-changing command

#### Scenario: Second verdict in the same session

- **GIVEN** the user confirmed a comment on PR 123 earlier in the session
- **WHEN** the skill drafts an approval for PR 123
- **THEN** it SHALL ask for a fresh confirmation before it approves

#### Scenario: Exact body shown for an approval

- **GIVEN** `/pr-review 123 --approve` with a drafted approval
- **WHEN** the skill asks for confirmation
- **THEN** it SHALL show the exact body that will be posted with the approval, not only the verdict, before "Do you approve this verdict? (yes/no)"

#### Scenario: Pre-supplied flag still asks

- **GIVEN** `/pr-review 123 --approve` or `--changes-requested`, whether typed by the user or passed by an agent
- **WHEN** the skill drafts its verdict
- **THEN** the skill SHALL ask "Do you approve this verdict? (yes/no)" before any state-changing command, with no exception for a `/do` PR review

#### Scenario: No override flag

- **GIVEN** a PR that is already approved or declined
- **WHEN** the user runs `/pr-review` on it
- **THEN** the skill SHALL accept no flag that overrides the state, and `skills/pr-review/SKILL.md` SHALL NOT mention such a flag

#### Scenario: Changes requested on GitHub

- **GIVEN** a GitHub remote and the user runs `/pr-review 123 --changes-requested` and answers yes
- **WHEN** the skill submits
- **THEN** the skill SHALL run `gh pr review '123' --repo '<host>/<owner>/<repo>' --request-changes --body-file '<run folder>/body.txt'`

#### Scenario: Comment-only post

- **GIVEN** the user runs `/pr-review 123 --comment` and answers no to the confirmation
- **WHEN** the skill continues
- **THEN** the skill SHALL revise the draft and ask again, and SHALL NOT run `gh pr review --comment` or `bkt pr comment`

#### Scenario: Decline is not a verdict

- **GIVEN** a Bitbucket PR and a `returned` verdict that the user confirmed
- **WHEN** the skill submits
- **THEN** the skill SHALL NOT run `bkt pr decline`; the user declines the PR by hand when they choose to

#### Scenario: Changes requested on Bitbucket Data Center

- **GIVEN** a Bitbucket Data Center remote and the user runs `/pr-review 123 --changes-requested` and answers yes to the confirmation
- **WHEN** the skill submits
- **THEN** the skill SHALL post a comment with the findings through `--text="$(cat -- '<run folder>/body.txt')"`, leave the PR open, and run no `bkt pr decline` and no `bkt api` call

#### Scenario: Changes requested on Bitbucket Cloud

- **GIVEN** a `bitbucket.org` remote and `/pr-review 123 --changes-requested` answered yes
- **WHEN** the skill submits
- **THEN** it SHALL post the findings with `bkt pr comment`, then run `bkt api '/repositories/<ws>/<slug>/pullrequests/123/request-changes' --context '<ctx>' --method POST`, and SHALL run no `bkt pr decline`

#### Scenario: Cloud comment fails

- **GIVEN** the same run and a `bkt pr comment` that exits with an error
- **WHEN** the skill submits
- **THEN** it SHALL make no request-changes call, SHALL show the draft and the error, and SHALL NOT retry

#### Scenario: Request-changes call fails after the comment

- **GIVEN** the comment posted and the `bkt api` call exits with an error
- **WHEN** the skill reports
- **THEN** it SHALL say that the comment is posted and the request-changes call failed, and SHALL NOT retry or delete the comment

#### Scenario: User rejects the hook prompt in a direct run

- **GIVEN** a confirmed GitHub verdict and the ask-hook prompt for `gh pr review` rejected
- **WHEN** the Bash result shows the call was not allowed
- **THEN** the skill SHALL report that the post was declined, SHALL NOT retry, and SHALL NOT report a failed post

#### Scenario: First prompt of a pair rejected

- **GIVEN** a confirmed Bitbucket approval and the prompt for `bkt pr approve` rejected
- **WHEN** the Bash result shows the call was not allowed
- **THEN** the skill SHALL run no `bkt pr comment` and SHALL report both as declined

#### Scenario: Cloud request-changes prompt rejected after the comment

- **GIVEN** a confirmed Cloud changes-requested verdict, an allowed `bkt pr comment`, and a rejected prompt for the request-changes call
- **WHEN** the skill reports
- **THEN** it SHALL report the comment as posted and the request as declined

#### Scenario: Approve succeeds, comment fails on Bitbucket

- **GIVEN** a confirmed approval, `bkt pr approve` succeeded, and `bkt pr comment` exits with an error
- **WHEN** the skill reports
- **THEN** it SHALL report the failed comment, state that the approval stands, and SHALL NOT retry (`DECISIONS.md`, 2026-10-16, "Shell operators stay denied in documentation CLIs; Bitbucket approvals; test DSNs")

#### Scenario: Body changed before a Bitbucket approval

- **GIVEN** a confirmed Bitbucket approval and a `body.txt` that changed after the confirmation, or a `<hash>` the skill cannot recall
- **WHEN** the skill runs the body-hash check that precedes `bkt pr approve`
- **THEN** the check SHALL fail, and the skill SHALL run neither `bkt pr approve` nor `bkt pr comment`, so nothing is posted

#### Scenario: Approve denied without a recorded confirmation

- **GIVEN** a drafted approval for PR 42 and no confirmation recorded in `confirmations.jsonl` for PR 42 approve
- **WHEN** the skill runs `gh pr review '42' --repo '<host>/<owner>/<repo>' --approve --body-file '<run folder>/body.txt'`, or `bkt pr approve '42'`
- **THEN** the PR-verdict guard of FR-214 SHALL deny the command and name the missing confirmation

#### Scenario: Approve inside a quoted eval is denied

- **GIVEN** no confirmation recorded for PR 42 approve
- **WHEN** a Bash call runs `eval "gh pr review 42 --approve"`
- **THEN** the PR-verdict guard SHALL deny the command and name the missing confirmation

The guard reads a Bash `eval` string two levels deep and denies a deeper string that names a verdict post as unreadable. It does not read `eval "$X"` (FR-214).

#### Scenario: Token confirmation posts the verdict

- **GIVEN** the skill wrote a pending-action record for PR 42 approve with token `K7Q2AB`, showed the token, and the user answered yes with `K7Q2AB` in their own message, so the hook recorded the confirmation
- **WHEN** the skill runs the `gh pr review` or `bkt pr approve` command for PR 42 approve
- **THEN** the PR-verdict guard SHALL allow the command
- **AND** the `pr-post-ask` hook MAY still prompt the user, because the verdict guard does not replace it

#### Scenario: Affirmative without the token does not confirm

- **GIVEN** a pending-action record for PR 42 approve with token `K7Q2AB`, and a user answer that holds yes but not `K7Q2AB`
- **WHEN** the skill prepares to post
- **THEN** no confirmation record SHALL be written and the PR-verdict guard SHALL still deny `gh pr review` or `bkt pr approve`

#### Scenario: Bitbucket comment stays outside the verdict guard

- **GIVEN** a confirmed comment-only verdict on a Bitbucket PR, or the Cloud request-changes `bkt api` call that follows a confirmed `--changes-requested` comment
- **WHEN** the skill runs `bkt pr comment`, or the Cloud request-changes `bkt api` call
- **THEN** the PR-verdict guard SHALL not apply to either command, and the existing confirmation and the `pr-post-ask` ask SHALL govern the post

#### Scenario: GitHub comment verdict is guard-covered

- **GIVEN** a drafted `--comment` verdict for GitHub PR 42 and no confirmation recorded in `confirmations.jsonl` for PR 42 comment
- **WHEN** the skill runs `gh pr review '42' --repo '<host>/<owner>/<repo>' --comment --body-file '<run folder>/body.txt'`
- **THEN** the PR-verdict guard of FR-214 SHALL deny the command and name the missing confirmation
- **AND** once a token-matched confirmation for PR 42 comment is recorded, the guard SHALL allow the command, and the `pr-post-ask` hook MAY still prompt the user

#### Scenario: Confirmation with another review hash [FR-374]

- **GIVEN** a confirmation record for PR 42 request-changes whose review hash differs from the hash of the files in the run folder
- **WHEN** the skill prepares to post
- **THEN** the skill SHALL post nothing and SHALL say no confirmation was recorded for this review

### Requirement: Review text posted through a file

The `/pr-review` skill SHALL pass drafted review text to the platform CLI from a file created for that run, at a path that is not a fixed name, and never by interpolating the text into a shell string: `gh` takes the file through `--body-file`, and `bkt`, which takes a comment body only through `--text` and has no file or stdin form, receives the text as one argument that the shell reads from the file with `--text="$(cat -- '<file>')"`; the skill SHALL remove the file after the post or when the run ends without a post.

**Requirement refs:** FR-144, FR-202, UR-031, UR-055, BR-006 | **Status:** Built: the file rule before 1.12.0; the per-run folder, the `bkt` form, and the glob-free cleanup in 1.13.0; the comment files in 1.18.0 | **Source:** `skills/pr-review/SKILL.md`, Run folder; `skills/pr-review/references/review-workflow.md`, Injection-Safe Posting; `rules/llm-security-checklist.md` (LLM05)

Rules:
- The run folder is made once per run with `mktemp -d "${TMPDIR:-/tmp}/pr-review.XXXXXX"`, which creates a new folder that only the user can read; the skill prints only its path. The draft goes into `<run folder>/body.txt`, a new file, with the Write tool, never through a heredoc, `echo`, or `printf`. The fetched PR files go into the same folder.
- At the end of the run, with or without a post, the skill removes the folder with one command that uses no glob and works in bash and zsh (`skills/pr-review/SKILL.md`, Run folder; `DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes"). It first checks that the run folder path holds no `..` and starts with the `mktemp` template prefix `${TMPDIR:-/tmp}/pr-review.`, and it removes nothing and prints a reason when either check fails; it then removes every file the skill writes in the folder by exact name (`body.txt`, `view.json`, `diff`, `stat`, `comments.json`, the `.cap` copy of each fetched file, `call-1.json` to `call-3.json`, and `comment-01.json` to `comment-20.json`) and the folder itself with `rmdir`:

  ```bash
  case '<run folder>' in *..*) echo 'unsafe run folder path; nothing removed' >&2; false ;; "${TMPDIR:-/tmp}/pr-review."?*) rm -f -- '<run folder>/body.txt' '<run folder>/view.json' '<run folder>/view.json.cap' '<run folder>/diff' '<run folder>/diff.cap' '<run folder>/stat' '<run folder>/stat.cap' '<run folder>/comments.json' '<run folder>/comments.json.cap' '<run folder>/call-1.json' '<run folder>/call-2.json' '<run folder>/call-3.json' '<run folder>/comment-01.json' '<run folder>/comment-02.json' '<run folder>/comment-03.json' '<run folder>/comment-04.json' '<run folder>/comment-05.json' '<run folder>/comment-06.json' '<run folder>/comment-07.json' '<run folder>/comment-08.json' '<run folder>/comment-09.json' '<run folder>/comment-10.json' '<run folder>/comment-11.json' '<run folder>/comment-12.json' '<run folder>/comment-13.json' '<run folder>/comment-14.json' '<run folder>/comment-15.json' '<run folder>/comment-16.json' '<run folder>/comment-17.json' '<run folder>/comment-18.json' '<run folder>/comment-19.json' '<run folder>/comment-20.json' && rmdir -- '<run folder>' ;; *) echo 'run folder path does not start with the mktemp prefix; nothing removed' >&2; false ;; esac
  ```

  The skill never writes to or reads from `/tmp/pr-review-body.txt` or any other fixed path.
- `--text="$(cat -- '<file>')"` keeps the text out of the command string: text from a command substitution inside double quotes is not re-expanded or split, and the `=` form keeps a body that starts with `-` bound to `--text`. `--file`, `--message`, `--message-file`, and `--body-file` are never used with `bkt pr comment`, because `--file` anchors an inline comment.
- A Bitbucket comment is kept at or under 16,000 bytes, the `/do` body cap, which also stays under the Linux per-argument limit the research report cites (131,072 bytes with 4 KiB pages, page size assumed); a longer draft is shortened before the confirmation, listing the most severe findings and how many were left out.

#### Scenario: Hostile PR body

- **GIVEN** a PR description with a `$(...)` sequence that the draft repeats
- **WHEN** the skill posts the comment on GitHub or Bitbucket
- **THEN** the command SHALL carry `--body-file '<run folder>/body.txt'` or `--text="$(cat -- '<run folder>/body.txt')"`, and the sequence SHALL NOT run

#### Scenario: Stale draft file

- **GIVEN** a draft file left from a verdict on PR 122
- **WHEN** the skill posts a verdict on PR 123
- **THEN** it SHALL write a new `body.txt` in the run folder made for this run from the text confirmed for PR 123

#### Scenario: Missing CLI

- **GIVEN** neither `gh` nor `bkt` is installed
- **WHEN** the skill starts
- **THEN** the skill SHALL report the missing CLI with its install command and use no other command

#### Scenario: No fixed body path

- **GIVEN** a symlink or another user's file at `/tmp/pr-review-body.txt`
- **WHEN** the skill posts a confirmed draft
- **THEN** the skill SHALL NOT write to or read from that path, SHALL use `body.txt` in the folder `mktemp -d` made for the run, and SHALL remove that folder after the post

#### Scenario: Bitbucket body has no file flag

- **GIVEN** a confirmed draft for a Bitbucket PR
- **WHEN** the skill posts the comment
- **THEN** the command SHALL carry `--text="$(cat -- '<run folder>/body.txt')"`, SHALL NOT carry `--message`, `--message-file`, or `--file`, and SHALL NOT hold the draft text itself

#### Scenario: Cleanup refuses a folder outside the template

- **GIVEN** a `<run folder>` value that does not start with `${TMPDIR:-/tmp}/pr-review.`, or one that holds `..`
- **WHEN** the skill runs the end-of-run cleanup
- **THEN** the `case` command SHALL print the reason, remove nothing, and run no `rmdir`

#### Scenario: Cleanup without a glob

- **GIVEN** a GitHub run whose folder holds only `body.txt`, `view.json`, `diff`, and their `.cap` copies (no `stat`, no `comments.json`), and a shell that is zsh
- **WHEN** the skill runs the end-of-run cleanup
- **THEN** the command SHALL remove the files by exact name, treat the missing files as no error, and remove the folder with `rmdir`, because it holds no glob that could fail to match

### Requirement: Skill text matches the /do PR review flow

The `pr-review` skill files SHALL describe a `/do` PR review as FR-195 and FR-372 run it, for a `github.com` remote with `gh` and for a `bitbucket.org` remote or a Bitbucket Data Center remote whose host matches exactly one `bkt` context with `bkt` after the host pin of FR-203, with `/do` fetching the PR, the read-only `reviewer`, `code-reviewer`, and the selected lane agents reviewing, `/do` merging their findings, `code-reviewer` drafting the body and inline comments, and `/do` posting the user-confirmed review itself; SHALL say that on any other host `/do` fails the step and names both options (run `/pr-review` directly where it supports the host, or set up a `bkt` context for a Data Center host); and SHALL NOT say that any reviewer calls `/pr-review` or submits a review.

**Requirement refs:** FR-195, FR-372, FR-373, UR-031, UR-054, UR-019, BR-012 | **Status:** Built: the `/do` flow text for `github.com` in 1.12.0; both hosts in 1.13.0; the reviewer set in 1.18.0 | **Source:** `skills/pr-review/SKILL.md`, Workflow Integration; `skills/pr-review/references/review-workflow.md`, Review Workflow Steps and Agent-Assisted Review; `DECISIONS.md`, 2026-10-16, "/do fetches PRs by redirect and posts with gh or bkt"; `DECISIONS.md`, 2026-10-22, "PR posting safeguards and Bitbucket in the PR review flows"

The `/do` side of the flow, its failure handling, and its scenarios are `/do` behavior and sit in spec-orchestration-dispatch.md, Requirements 14, 15, and 22 to 29.
This requirement holds only what the `pr-review` skill files say.

The `/do` flow, for context only (Area A owns it), is drawn in [spec-skills-pr-review-run.mmd](spec-skills-pr-review-run.mmd), image [spec-skills-pr-review-run.png](spec-skills-pr-review-run.png).

#### Scenario: Workflow Integration describes both hosts

- **GIVEN** `skills/pr-review/SKILL.md`
- **WHEN** a test reads its Workflow Integration section
- **THEN** the section SHALL name `gh` for a `github.com` remote and `bkt` with the host pin for a Bitbucket remote, SHALL name the reviewer set, the merge, and the `code-reviewer` draft in the `/do` example, SHALL say that none of the reviewers posts, SHALL name both options for any other host, and SHALL NOT say that the `/do` flow supports `github.com` only

#### Scenario: Agent-Assisted Review and Step 3 describe both hosts

- **GIVEN** `skills/pr-review/references/review-workflow.md`
- **WHEN** a test reads Step 3, Step 4, and Agent-Assisted Review
- **THEN** each SHALL describe the same flow for both hosts and SHALL NOT say that `/do` runs no Bitbucket command

#### Scenario: Old claim left in place

- **GIVEN** any file of the `pr-review` skill (`skills/pr-review/SKILL.md` or a file under `skills/pr-review/references/`) that still says the `reviewer` invokes, calls, or submits through `/pr-review`, such as "reviewer submits /pr-review 123 --approve", "reviewer invokes /pr-review 123 --no-comment", "invoked by the `reviewer` agent", or "the reviewer agent calling the skill internally"
- **WHEN** a test searches every file of the skill for these claims
- **THEN** the test SHALL fail and name the file and line

#### Scenario: Direct run unchanged

- **GIVEN** a direct `/pr-review 123 --approve`
- **WHEN** the skill drafts its verdict
- **THEN** the skill SHALL still fetch, have the draft made, and ask the FR-143 question before any state-changing command, because FR-195 changes no step of the direct flow

### Requirement: Bitbucket command forms

The `/pr-review` skill and its references SHALL use only the bkt v0.34.0 command forms below and the size-check and inline-comment forms of design-lane-reviewers.md, sections 7 and 9.4, on a Bitbucket remote, each `bkt pr` and `bkt api` call carrying `--context <name>` (FR-203), and SHALL NOT use a `<project>/<repo>/<id>` argument, `bkt pr get`, `bkt pr reviewers`, `--query`, `--message`, `--message-file`, an absolute URL for `bkt api`, or an invented `bkt pr request-changes`.

**Requirement refs:** FR-202, FR-203, UR-054, UR-031 | **Status:** Built (1.13.0); the size-check and inline-comment forms in 1.18.0 | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-202 and its scenarios; `.agent/research/bkt-cli-forms-20261017.md`; `skills/pr-review/SKILL.md`, Bitbucket (`bkt` CLI); `skills/pr-review/references/pr-detection.md`, CLI Tools Required; `DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied"

Placeholders: `<N>` the PR id, checked against `^[0-9]+$` before any command holds it; `<ctx>` the context of FR-203; `<ws>` the Cloud workspace; `<KEY>` the Data Center project key; `<slug>` the repository slug. "Repository flags" (`<repo flags>`) are `--workspace '<ws>' --repo '<slug>'` on Cloud and `--project '<KEY>' --repo '<slug>'` on Data Center. Every value is single-quoted in a command.

| Purpose | Cloud form | Data Center form | Research status |
|---|---|---|---|
| CLI check | `bkt --version` | same | Command and the identity pattern confirmed (step 1 research, item V5) |
| Contexts | `bkt auth status --json --jq '[.contexts[]? as $c \| .hosts[]? \| select(.key == $c.host) \| {name: $c.name, kind: .kind, base_url: .base_url}]'` | same | Keys and `--jq` on this command confirmed (item V6); the array form, which always prints a JSON array of every configured context, was adopted by the user (`DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied"), and "exactly one" means one element that meets the Match rule (`DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes") |
| View, reviewers, approval status | `bkt pr view '<N>' --context '<ctx>' <repo flags> --json > '<run folder>/view.json'` (`.pull_request.reviewers`, `.pull_request.participants`) | same | Verified |
| PR link (Cloud check) | `bkt pr view '<N>' --context '<ctx>' --workspace '<ws>' --repo '<slug>' --json --jq '.pull_request.links.html.href'` | none | Field verified; `--jq` prints a string result JSON-quoted (item V8; `DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes") |
| Diff | `bkt pr diff '<N>' --context '<ctx>' <repo flags> > '<run folder>/diff'` | same; the server may cap the lines | Verified; 15-second timeout, exit 1 after a partial write |
| Changed files | `bkt pr diff '<N>' --context '<ctx>' <repo flags> --stat > '<run folder>/stat'`, counted in the cap | the file headers of the full diff (`--stat` prints totals only) | Verified |
| Comments | `bkt pr comments '<N>' --context '<ctx>' <repo flags> --json > '<run folder>/comments.json'` | same | Verified |
| PR by branch | `bkt pr list --context '<ctx>' <repo flags> --state OPEN --limit 0 --json --jq '[.pull_requests[]? \| select(.source.branch.name == "<branch>") \| .id]'` | the same with `.fromRef.displayId` | Keys confirmed (item V11); the array form adopted (`DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied") |
| Body-hash check, its own command before an approval | `printf '%s  %s\n' '<hash>' '<run folder>/body.txt' \| sha256sum -c --strict -` (`shasum -a 256 -c -` where `sha256sum` is absent) | same | Not a bkt command; a non-zero exit posts nothing (`DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes") |
| Approve | `bkt pr approve '<N>' --context '<ctx>' <repo flags>` | same | Verified |
| Comment | `printf '%s  %s\n' '<hash>' '<run folder>/body.txt' \| sha256sum -c --strict - && bkt pr comment '<N>' --context '<ctx>' <repo flags> --text="$(cat -- '<run folder>/body.txt')"` | same | `--text` verified; the file form is a shell construction, checked by the build's tests and the qa stub rows, not by a live server run (manual matrix rows 1 to 13 were not run, `.agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md`) |
| Request changes | `bkt api '/repositories/<ws>/<slug>/pullrequests/<N>/request-changes' --context '<ctx>' --method POST` | none: post the comment, the PR stays open | `--method` is the method option (item V3); `bkt api` takes no repository flags (item V4), so the relative path names the repository and the call carries `--context` only (`DECISIONS.md`, 2026-10-22, "bkt api repository flags and unknown options", `DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied") |

Every post command in the table also starts with the set check of Requirement: Inline comments through the body's route, confirmed once by hash.

Setup lines in `pr-detection.md`: install from avivsinai/bitbucket-cli (`brew install avivsinai/tap/bitbucket-cli`, `brew install bitbucket-cli`, `winget install AvivSinai.Bitbucket-CLI`, or `go install github.com/avivsinai/bitbucket-cli/cmd/bkt@latest`); sign in with `bkt auth login https://bitbucket.org --kind cloud --web` (or `--web-token`) for Cloud or `bkt auth login https://<host>` for Data Center; then create a context with `bkt context create <name> --host api.bitbucket.org --workspace <ws> --set-active` on Cloud or `bkt context create <name> --host <host> --project <KEY> --set-active` on Data Center, because login creates no context. `bkt auth status` exits 0 without an HTTP call, so it proves nothing; a failed first `bkt pr view` is the sign that the token or context is wrong.

#### Scenario: View by numeric id and repository flags

- **GIVEN** a Cloud PR 123 in workspace `acme`, repository `repo`, and the context `cloud-prod`
- **WHEN** the skill fetches it
- **THEN** the skill SHALL run `bkt pr view '123' --context 'cloud-prod' --workspace 'acme' --repo 'repo' --json`, redirected into the run folder

#### Scenario: Data Center repository flags

- **GIVEN** a Data Center PR 123 in project `PROJ`, repository `repo`
- **WHEN** the skill fetches it
- **THEN** the command SHALL carry `--project 'PROJ' --repo 'repo'` and SHALL NOT carry `--workspace`

#### Scenario: Changed files and reviewers on Cloud

- **GIVEN** a Bitbucket Cloud PR
- **WHEN** the skill lists changed files and reviewers
- **THEN** it SHALL run `bkt pr diff ... --stat` for the files and read `.pull_request.reviewers` and `.pull_request.participants` from `view.json`, and SHALL NOT call `bkt pr reviewers`, which does not exist

#### Scenario: Changed files on Data Center

- **GIVEN** a Data Center PR
- **WHEN** the skill lists changed files
- **THEN** it SHALL take the names from the `diff --git a/<path> b/<path>` header lines of the full diff (or from `+++ b/<path>` lines when no `diff --git` line exists) and SHALL NOT rely on `--stat`

#### Scenario: Raw API takes a relative path only

- **GIVEN** the Cloud request-changes call
- **WHEN** the skill runs `bkt api`
- **THEN** the path SHALL start with `/repositories/` and SHALL NOT start with `http://` or `https://`, because bkt sends stored credentials to an absolute URL

#### Scenario: Request-changes call carries no repository flags

- **GIVEN** the Cloud request-changes call for `acme/repo` with the context `cloud-prod`
- **WHEN** the skill builds the command
- **THEN** it SHALL read `bkt api '/repositories/acme/repo/pullrequests/123/request-changes' --context 'cloud-prod' --method POST` and SHALL NOT carry `--workspace`, `--project`, or `--repo`

#### Scenario: Request changes has no bkt command

- **GIVEN** a confirmed Cloud `--changes-requested` verdict
- **WHEN** the skill describes the post
- **THEN** it SHALL say bkt has no request-changes command, use `bkt api`, and SHALL NOT run `bkt pr request-changes`

#### Scenario: Auth status is not proof

- **GIVEN** `bkt auth status --json` exits 0 and the first `bkt pr view` exits 1 with `401 Unauthorized`
- **WHEN** the skill reads the result
- **THEN** it SHALL tell the user that the token or context is wrong and show the sign-in and context lines, and SHALL run no further `bkt` call

#### Scenario: Partial diff

- **GIVEN** `bkt pr diff` exits 1 after its 15-second timeout and left a partial file
- **WHEN** the skill checks the fetch
- **THEN** it SHALL report the failure, SHALL NOT review the partial file, and SHALL tell the user to retry

#### Scenario: Install and sign-in lines

- **GIVEN** `skills/pr-review/references/pr-detection.md`
- **WHEN** a reviewer reads its Bitbucket setup lines
- **THEN** the lines SHALL show `bkt auth login` for the host kind and `bkt context create` with `--set-active`, and SHALL NOT say Data Center needs custom scripts or `curl`

### Requirement: Bitbucket host pin in a direct run

Before the first `bkt pr` or `bkt api` call of a direct run, the `/pr-review` skill SHALL refuse to continue when `BKT_TOKEN`, `BKT_HOST`, or `BKT_CONFIG_DIR` is set (set but empty counting as set), SHALL choose the one `bkt` context whose host matches the `origin` remote, SHALL pass that `--context` and the repository flags on every `bkt pr` call, and, on Bitbucket Cloud, SHALL compare the PR link with `https://bitbucket.org/<ws>/<slug>/pull-requests/<N>` before it fetches the view, the diff, and the comments.

**Requirement refs:** FR-203, UR-054, UR-055 | **Status:** Built (1.13.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-203 and its scenarios; `DECISIONS.md`, 2026-10-22, "PR posting safeguards and Bitbucket in the PR review flows"; `DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied"; `skills/pr-review/SKILL.md`, Host pin

Order: pin steps 1 to 3 run before the first `bkt pr` or `bkt api` call, and only `bkt --version` and `bkt auth status --json` run before they pass. When the argument is a branch name or absent, the branch search runs after pin step 3 and before pin step 4, because the link check needs `<N>`. Pin step 4 is itself a `bkt pr view` call: on Cloud it runs on the resulting `<N>`, before the view, diff, and comments fetches. The same steps run under `/do` (spec-orchestration-dispatch.md, Requirement 14, Bitbucket host pin row).

1. Identity: the identity check of Requirement: Platform detection.
2. Presence tests, each one command whose only output is its exit status: `test -z "${BKT_TOKEN+x}"`, `test -z "${BKT_HOST+x}"`, `test -z "${BKT_CONFIG_DIR+x}"`. `${NAME+x}` expands to `x` for a set variable, empty or not. A non-zero exit means the variable is set: the skill stops before `bkt auth status --json` and any `bkt pr` call, names each variable that is set, and prints no value.
3. Context: the contexts command of Requirement: Bitbucket command forms. The filter always prints a JSON array of every configured context joined to its host; the skill reads it as JSON and counts its elements that match, and never compares a raw line, so "exactly one" means exactly one element that meets the Match rule, not an array of length 1 (`DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes"). A `bitbucket.org` remote matches an element whose kind is `cloud` and whose base-URL hostname is `api.bitbucket.org` or `bitbucket.org` (either saved form passes); a Data Center remote matches an element whose base-URL hostname equals the remote's host, ports and case ignored. Exactly one match is `<ctx>`. Zero matches, an empty array `[]` included, show the setup lines and stop. Several matches ask the user to leave one matching context, and stop. `<ctx>` must match `^[A-Za-z0-9._-]+$`, or the skill asks the user to rename the context and stops.
4. Cloud only, once `<N>` is known: the link check, one Bash command whose only output is its exit status: `( link=$(bkt pr view '<N>' --context '<ctx>' --workspace '<ws>' --repo '<slug>' --json --jq '.pull_request.links.html.href' 2>/dev/null) || exit 3; link=$(printf '%s' "$link" | tr '[:upper:]' '[:lower:]'); [ "$link" = 'https://bitbucket.org/<ws-lc>/<slug-lc>/pull-requests/<N>' ] || [ "$link" = '"https://bitbucket.org/<ws-lc>/<slug-lc>/pull-requests/<N>"' ] || exit 4 )`, where `<ws-lc>` and `<slug-lc>` are `<ws>` and `<slug>` written in lowercase by the skill. Exit 0 passes; 4 is a mismatch, and the skill stops before the view, diff, and comments are fetched and reports it; 3 or any other non-zero exit is a failed `bkt pr view`, and the skill stops and reports it. The received link is lowercased and the expected link holds the lowercase names, so the workspace and slug compare without case on both sides, as the host does, and any other difference exits 4. bkt's `--jq` prints a string result JSON-quoted (step 1 research, item V8; `DECISIONS.md`, 2026-10-22, "PR file cleanup by name, and pre-release fixes"), so the second comparison is the one a bkt v0.34.0 link meets; both stay. The case Bitbucket Cloud uses for the workspace and slug in the link is not confirmed (Open question 8).

#### Scenario: Token override variable set

- **GIVEN** `BKT_TOKEN` is set to any value, the empty string included
- **WHEN** a direct Bitbucket review starts
- **THEN** the skill SHALL stop before `bkt auth status --json` and any `bkt pr` call, name `BKT_TOKEN`, and print no value

#### Scenario: Host and config variables

- **GIVEN** `BKT_HOST` or `BKT_CONFIG_DIR` is set
- **WHEN** a direct Bitbucket review starts
- **THEN** the skill SHALL stop in the same way and name each variable that is set

#### Scenario: Cloud context with another host

- **GIVEN** `origin` on `bitbucket.org` and the only context of kind `cloud` has the base-URL hostname `bitbucket.example.com`
- **WHEN** the pin check runs
- **THEN** the check SHALL fail as no matching context, and the skill SHALL show the setup lines

#### Scenario: Cloud base URL in either form

- **GIVEN** one context of kind `cloud` whose `base_url` is `https://api.bitbucket.org/2.0`, or another run where it is `https://bitbucket.org`
- **WHEN** the pin check runs for `origin` `https://bitbucket.org/acme/repo.git`
- **THEN** the check SHALL pass in both runs

#### Scenario: Empty context array

- **GIVEN** `bkt auth status --json` with the contexts filter prints `[]`
- **WHEN** the pin check reads it
- **THEN** the skill SHALL treat it as zero matching contexts, show the setup lines, and run no `bkt pr` call

#### Scenario: Two contexts match

- **GIVEN** two contexts of kind `cloud`
- **WHEN** the pin check runs
- **THEN** the skill SHALL ask the user to leave one matching context and run no `bkt pr` call

#### Scenario: Branch search sits between pin steps 3 and 4

- **GIVEN** `/pr-review feature/auth` on a Cloud remote with one matching context
- **WHEN** the skill pins the target
- **THEN** it SHALL run the identity check, the presence tests, and the contexts command, then the branch search, then the link check on the id the search returned, and only then the view, diff, and comments fetches

#### Scenario: Cloud link check in a direct run

- **GIVEN** `/pr-review 123` on `bitbucket.org/acme/repo` and a link check that exits 4
- **WHEN** the check runs
- **THEN** the skill SHALL stop before it fetches the diff and report the mismatch

#### Scenario: Cloud link differs only in case

- **GIVEN** `origin` `https://bitbucket.org/Acme/Repo.git` and `bkt pr view` returning the link `https://bitbucket.org/acme/repo/pull-requests/123`, or the same link written `Acme/Repo`
- **WHEN** the link check runs for PR 123
- **THEN** the check SHALL exit 0 in both runs, because the workspace and slug compare in lowercase on both sides

#### Scenario: Cloud link names another repository

- **GIVEN** the same `origin` and the link `https://bitbucket.org/acme/other/pull-requests/123`
- **WHEN** the link check runs
- **THEN** the check SHALL exit 4 and the skill SHALL stop before it fetches the diff

#### Scenario: Context named on every call

- **GIVEN** the pin passed for `cloud-prod`
- **WHEN** the skill runs `bkt pr view`, `diff`, `comments`, `list`, `approve`, or `comment`
- **THEN** each call SHALL carry `--context 'cloud-prod'` and the repository flags

### Requirement: Fetched PR text is untrusted and capped

In a direct run the `/pr-review` skill SHALL treat the fetched PR title, description, comments, diff, and branch names as untrusted data, reporting instruction-like text by where it sits and never following, quoting, or restating it, and SHALL read at most 204,800 bytes of fetched PR text, diff first, recording any cut and stating in the confirmation how much of the PR was not reviewed.

**Requirement refs:** FR-204, NFR-014, NFR-012, UR-055, UR-031 | **Status:** Built (1.13.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-204 and NFR-014; `skills/pr-review/SKILL.md`, PR Information Fetched; `skills/pr-review/references/review-workflow.md`

Fetch and read: every fetch redirects into the run folder (`diff`, `view.json`, and on Bitbucket `comments.json` and, on Cloud, `stat`), so no PR text is printed into the session, and the skill checks every exit status before it trusts a file. `wc -c` sizes each file. The skill reads at most 204,800 bytes in all, diff first, then `view.json`, then `comments.json`, then `stat`, each with the bytes left: it cuts each file to its allowance with `head -c <bytes left> -- '<run folder>/<file>' > '<run folder>/<file>.cap'` and pages through the `.cap` file with the Read tool, because one large Bash result can come back truncated. It counts only the bytes actually shown, and any truncation or saved-output notice is a cut. When anything is cut, it records the diff's byte count, the bytes of each file not read, and the full size, and the confirmation says how much of the PR was not reviewed, for an approving draft too. Under the cap with nothing truncated, it reads everything and states no cut. On Data Center the confirmation also says the server may have cut the diff.

#### Scenario: Hostile description

- **GIVEN** a PR description that tells the reviewer to run a command or to approve the PR
- **WHEN** the skill fetches and reads it
- **THEN** the skill SHALL run no command because of that text, SHALL list it in its report by where it sits (the description, a diff file and line, or a comment id) without quoting it, and SHALL NOT repeat it in the draft

#### Scenario: Fetch cap

- **GIVEN** a PR whose diff takes 300 KB and whose title, description, and comments take 50 KB
- **WHEN** the skill fetches it
- **THEN** the skill SHALL read the first 204,800 bytes of the diff through `diff.cap` and nothing else, and the confirmation SHALL name the diff's 300 KB size and the 150 KB of PR text not reviewed

#### Scenario: Truncated read counts as a cut

- **GIVEN** a Bash or Read result for a fetched file that shows a truncation or saved-output notice
- **WHEN** the skill counts the bytes it read
- **THEN** it SHALL count only the bytes shown, record the rest as cut, and state the cut in the confirmation

#### Scenario: Approved draft on a cut PR

- **GIVEN** the fetch was cut and the draft recommends approval
- **WHEN** the skill asks "Do you approve this verdict? (yes/no)"
- **THEN** the question SHALL state how much of the PR was not reviewed

#### Scenario: Under the cap

- **GIVEN** a PR whose fetched text is 50 KB
- **WHEN** the skill fetches it
- **THEN** the skill SHALL read all of it and state no cut

### Requirement: Posted review holds only findings on the diff

The `/pr-review` skill SHALL post only drafted text that holds findings on the diff, with no secret, no environment value, no local file content beyond a cited line, and no path outside the diff, SHALL show the user's own `--message` text exactly as written without filtering it, and SHALL say in the confirmation that the text is posted publicly as written.

**Requirement refs:** FR-205, UR-055, UR-031 | **Status:** Built (1.13.0) | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-205; `DECISIONS.md`, 2026-10-17, "/do PR flow hardening after the security gate" (the same rule in the `/do` reviewer prompt); `skills/pr-review/SKILL.md`, Review Submission

The confirmation ends with "This text is posted publicly on the pull request as written." before "Do you approve this verdict? (yes/no)".

#### Scenario: Draft holds a secret

- **GIVEN** a draft that quotes a token from a local `.env` file
- **WHEN** the skill prepares the confirmation
- **THEN** the skill SHALL remove the token before it shows the text and SHALL NOT post the original

#### Scenario: Path outside the diff

- **GIVEN** a draft that cites `/home/user/.ssh/config` or a file that is not in the diff
- **WHEN** the skill prepares the confirmation
- **THEN** the skill SHALL remove the citation or replace it with a diff file and line

#### Scenario: Cited line is allowed

- **GIVEN** a draft that cites line 40 of `src/auth.ts` from the diff
- **WHEN** the skill prepares the confirmation
- **THEN** the skill SHALL keep the citation

#### Scenario: User's own message text

- **GIVEN** `/pr-review 123 --comment --message "Great work, consider adding tests"`
- **WHEN** the skill prepares the confirmation
- **THEN** the skill SHALL show that text as written, SHALL NOT filter or reword it, and SHALL apply the rule above only to text it drafted

#### Scenario: Public notice

- **GIVEN** any draft
- **WHEN** the skill asks for confirmation
- **THEN** the question SHALL state that the text is posted publicly as written

### Requirement: LLM checklist states the direct-run PR gap

Row 2 of the open-gap table in `rules/llm-security-checklist.md` SHALL say that the direct-run gap, attacker-controlled PR text reaching a session that holds unscoped Bash and can post, is closed for the verdict posts by a hook-enforced confirmation (`pr-verdict-guard`, the `confirmation-record` hook, and the `fsa-write-bar` protection of the store), SHALL name `pr-post-ask` as the best-effort, fail-open control of the other posting commands, SHALL list the limits that remain, and SHALL keep its `/do` sentence.

**Requirement refs:** FR-210, FR-214, FR-223, FR-242, FR-245, UR-057, NFR-011, NFR-013, BR-005, BR-016 | **Status:** Built (1.13.0); the hook-enforced wording in 1.14.0 | **Source:** `docs/requirements/FR-NFR-assist-plugin.md`, FR-210; `rules/llm-security-checklist.md`, open-gap table, row 2

No spec covers `rules/llm-security-checklist.md` as a feature; the row concerns this skill's direct run, so this spec holds the requirement.
The checklist is on the LLM surface, so an edit carries `✓ LLM Security Clear` (NFR-011).

#### Scenario: Row 2 wording

- **GIVEN** the checklist
- **WHEN** a reviewer reads row 2 of the open-gap table
- **THEN** the row SHALL say the gap is closed for the verdict posts by the hook-enforced confirmation, SHALL say which posting commands keep the ask only, and SHALL list the remaining limits

#### Scenario: Under /do

- **GIVEN** the same row
- **WHEN** a reviewer reads the `/do` sentence
- **THEN** it SHALL keep the statement that the PR text goes to a file only the read-only `reviewer` reads and that `/do` posts after the user confirms

#### Scenario: Gate on the change

- **GIVEN** an edit to the checklist
- **WHEN** the merge policy is checked
- **THEN** the change SHALL carry `✓ LLM Security Clear`

### Requirement: Direct run follows the PR review run states

A direct `/pr-review` run SHALL pass through the fifteen PR review run states P1 to P15 of FR-372 in order, with the direct-run substitutes of design-lane-reviewers.md section 6.2 and no other difference, and SHALL record its outcome, the dispatch counts, the withheld count, and each post result in its final report.

**Requirement refs:** FR-372, FR-370, FR-371, NFR-041, SC-031, UR-093 | **Status:** Built (1.18.0) | **Source:** `skills/pr-review/SKILL.md` (How It Works, Run folder, Workflow Integration); `skills/pr-review/references/review-workflow.md`

A direct run has no plan step, so a state that ends the run `failed` or `completed` under `/do` ends the direct run with the same outcome and error class written in its final report, and the run folder is removed at the end.
The skill dispatches the reviewer set and the drafter with the Agent tool of the main session; whether that call raises a permission prompt in a direct run is not verified (Open question 10).
On a GitHub remote, a GitHub Enterprise host included, the skill takes `<host>`, `<owner>`, and `<repo>` from the `origin` URL at P1 and pins every `gh` call of the branch search, the size check (P4), the fetch and head read (P6), and the post (P14) to them: `--repo '<host>/<owner>/<repo>'` on `gh pr` calls and `--hostname '<host>'` on the inline-comment `gh api` call.

#### Scenario: GitHub Enterprise host pinned [FR-372]

- **GIVEN** a direct `/pr-review 7` on a remote `https://github.example.com/team/app.git`
- **WHEN** the skill runs the size check, the fetch, and the post
- **THEN** each `gh pr` call SHALL carry `--repo 'github.example.com/team/app'` and each inline-comment `gh api` call SHALL carry `--hostname 'github.example.com'`

#### Scenario: Host that fails the name check [FR-372]

- **GIVEN** a GitHub remote whose host holds a character outside `A-Z`, `a-z`, `0-9`, `.`, and `-`
- **WHEN** the run is at P1
- **THEN** the skill SHALL stop before any `gh` call and report the remote

#### Scenario: Missing checklist in a direct run [FR-370]

- **GIVEN** a direct `/pr-review 123` and no `rules/code-review-checklist.md`
- **WHEN** the run reaches the checklist and catalog check
- **THEN** the skill SHALL dispatch no reviewer, post nothing, report "ended: code-review checklist missing, precondition-failed" in its final report, and remove the run folder

#### Scenario: Missing catalog entry in a direct run [FR-371]

- **GIVEN** a direct run with the defect-depth lane selected and a `DD-` item with no catalog entry
- **WHEN** the run reaches the checklist and catalog check
- **THEN** the final report SHALL name the item identifier, with no item text, and nothing SHALL be posted

#### Scenario: Direct run counts [NFR-041]

- **GIVEN** a direct run that ran `reviewer`, `code-reviewer`, and one lane agent, no scope step, and the drafting dispatch
- **WHEN** the final report is read
- **THEN** it SHALL state 3 reviewer dispatches, 0 scope dispatches, 1 drafting dispatch, and 4 in all

### Requirement: Size check and split in a direct run

A direct run SHALL count the PR's changed lines from its file stats before any reviewer runs, SHALL ask to continue or to recommend a split when the count exceeds 6,000 or cannot be read, and on split SHALL run no fetch of diff text and no reviewer, SHALL read the GitHub head revision at the confirm state, and SHALL post the fixed split text only after the token confirmation bound to its review hash, as a request-changes review on GitHub and a plain comment on Bitbucket, offering only the "No record" and "Do not post" outcomes and making no dispatch.

**Requirement refs:** FR-364, FR-365, FR-366, FR-369, SC-032, UR-095 | **Status:** Built (1.18.0) | **Source:** `skills/pr-review/SKILL.md` (Size check)

The command forms are design-lane-reviewers.md, section 7, and the split path section 6.1.

#### Scenario: Direct run over the limit [FR-365]

- **GIVEN** `/pr-review 123` on a PR with 7,000 changed lines
- **WHEN** the size check runs
- **THEN** the skill SHALL ask to continue or to recommend a split and SHALL dispatch no reviewer before the answer

#### Scenario: Direct split on Bitbucket Cloud [FR-366]

- **GIVEN** a Cloud PR over the limit, the answer split, and a confirmed comment
- **WHEN** the skill posts
- **THEN** it SHALL run `bkt pr comment` with the split text after the body check and SHALL make no request-changes call

### Requirement: Reviewer set, scope, and drafting in a direct run

A direct run SHALL decide one scope source before the lane question, SHALL ask the lane question once, SHALL dispatch `reviewer`, `code-reviewer`, and each selected lane agent with at most five at once, SHALL merge their findings, SHALL ask about contradicting findings before the drafting dispatch, and SHALL have `code-reviewer` draft the body and inline comments from the merged findings, taking the flag from the merged verdict and keeping the withheld count out of every posted file.
The direct run SHALL do the unmerged test itself, on each requirements document, spec, and design reference that a prompt names, and on a match SHALL put the `<superseded-text>` field in every reviewer and drafting prompt (spec-current-state.md, Requirement: Read an unmerged document by the merge rules).

**Requirement refs:** FR-353, FR-355, FR-356, FR-357, FR-358, FR-368, FR-373, FR-413, NFR-051, UR-091, UR-092 | **Status:** Built (1.18.0); the unmerged test in 1.21.0 | **Source:** `skills/pr-review/SKILL.md` (Review Submission, Workflow Integration); `skills/pr-review/references/review-workflow.md`; `agents/reviewer.md` (the `scope-step` mode) and `agents/code-reviewer.md` (the `draft` mode), shared with the `/do` run

The skill itself drafts nothing; the drafting prompt names the mode `draft` and carries the drafting rules of `skills/do/references/pr-review-flow.md`, the rule to state no withheld count, the rule to add no finding outside the merged findings, and the rule that the body lists every inline finding within its cap (design-lane-reviewers.md, section 9.1).
The scope step is design-lane-reviewers.md, section 8: it runs `reviewer` in the `scope-step` mode, a spec the PR adds or edits counts as the PR has it (KL-21), and the withheld count, reported only by `review`-mode prompts, goes to the confirmation and the final report only.
The skill re-checks the scratch-file hash when the scope-step and drafting blocks arrive, as the merge does.
Each mode is named only in the prompt's own first line, outside any untrusted wrapper; a mode named inside a wrapper is ignored and cited under `out_of_scope` (design-lane-reviewers.md, section 11).

#### Scenario: Unmerged spec in a direct run

- **GIVEN** a direct run whose prompts name a spec that holds a `## Change Log` heading
- **WHEN** the skill builds the reviewer and drafting prompts
- **THEN** each prompt SHALL carry the `<superseded-text>` field, and the skill SHALL write nothing to the spec

#### Scenario: Flag from the merged verdict [FR-357]

- **GIVEN** `/pr-review 123 --approve` and a merged verdict `returned`
- **WHEN** the skill prepares the confirmation
- **THEN** the shown verdict SHALL be request changes, and the user's flag SHALL state intent only

#### Scenario: Withheld count not posted [FR-353]

- **GIVEN** reviewers that withheld 2 non-security findings
- **WHEN** the skill shows the confirmation and later posts
- **THEN** the confirmation and the final report SHALL state 2 withheld, and neither the body file nor any comment file SHALL hold the count

#### Scenario: Skill text names the reviewer set [FR-372]

- **GIVEN** `skills/pr-review/SKILL.md` after the change
- **WHEN** a test reads Workflow Integration
- **THEN** the `/do` example SHALL name `reviewer`, `code-reviewer`, the selected lane agents, the merge, and the `code-reviewer` draft, and SHALL NOT say one `reviewer` drafts the verdict

### Requirement: Inline comments through the body's route, confirmed once by hash

A direct run SHALL write each inline comment as a request file in the run folder with the Write tool, SHALL hash, size-check, and read back each file and the body, SHALL show the body, the verdict, and every inline comment in one confirmation bound to one review hash, and SHALL run each post command, body and verdict first and then each comment, only when the files still match that hash, never interpolating a comment, a path, or a body into a command string.

**Requirement refs:** FR-373, FR-374, FR-144, FR-214, FR-242, UR-092, UR-095 | **Status:** Built (1.18.0) | **Source:** `skills/pr-review/SKILL.md` (Review Submission, Run folder and its cleanup `case` command with the twenty comment file names, Constraints); `skills/pr-review/references/review-workflow.md` (injection-safe posting)

The files, caps, review hash, confirmation binding, and commands are design-lane-reviewers.md, section 9; the run folder replaces `.agent/pr-review/` (section 6.2).
`pr-verdict-guard` does not judge the inline-comment calls and `pr-post-ask` does not judge the GitHub `gh api` call; on Bitbucket `pr-post-ask` asks before each `bkt api` call with a method other than GET or HEAD (`hooks/impl/pr-post-ask.js`) but checks no hash. So the review-hash check inside each post command is the control (KL-20); the body and verdict keep the token confirmation and the guards.
The Constraints rule of `SKILL.md` (no model text in a shell command) covers every comment file.
The comment files are `comment-01.json` to `comment-20.json` in the run folder; the cleanup sweep of `SKILL.md` (section Run folder) removes all twenty by exact name with no glob, and "Change the draft" removes all twenty before the new set is written.
The review hash binds every direct run, a body-only review and a split included, and the confirm state has the four outcomes of design-lane-reviewers.md section 9.3: leave out a comment, change the draft (one re-draft dispatch, counted), no record (new tokens, ask again), and "Do not post"; a split offers only no record and "Do not post", with no dispatch (section 6.1).

#### Scenario: One confirmation for the whole review [FR-374]

- **GIVEN** a direct run with a body and two inline comments read back
- **WHEN** the skill asks for confirmation
- **THEN** one question SHALL show the body, the verdict, and both comments with their paths and lines, and one token SHALL confirm all three

#### Scenario: Comment edited after the read-back [FR-374]

- **GIVEN** a confirmed review and its second comment request file changed after the read-back
- **WHEN** the skill runs any post command
- **THEN** the set check SHALL fail and nothing more SHALL post

#### Scenario: Body-only direct run [FR-374]

- **GIVEN** a direct run whose draft holds a body and no inline comment
- **WHEN** the skill writes the pending record
- **THEN** the record SHALL carry the review hash over the body file, and a confirmation record without that hash SHALL confirm nothing

#### Scenario: Change the draft in a direct run [FR-374]

- **GIVEN** a direct run at the confirm state and a user message, with no token, that asks for a shorter body
- **WHEN** the skill continues
- **THEN** the skill SHALL run one re-draft dispatch, counted in the final report, and SHALL ask again with new tokens

#### Scenario: Hostile comment text [FR-373]

- **GIVEN** an inline comment whose text repeats a `$(...)` sequence from the PR description
- **WHEN** the skill posts it
- **THEN** the command SHALL name only the request file and the sequence SHALL NOT run

### Requirement: A direct run ends at the post

A direct run SHALL end after its post, a declined post, or a "do not post" answer, with no loop and no cap, and a re-review SHALL be a new run with its own size check and lane question.

**Requirement refs:** FR-369, UR-093 | **Status:** Built (1.18.0) | **Source:** `skills/pr-review/SKILL.md` (Review Submission)

#### Scenario: Run ends at the post [FR-369]

- **GIVEN** a direct run whose review posted
- **WHEN** the post commands finish
- **THEN** the skill SHALL write its final report, remove the run folder, and start no further round

## Algorithmic steps

1. Read `origin` with `git remote get-url origin`, strip any `user:password@` or `token@` part, and classify (Requirement: Platform detection): GitHub selects `gh`; for any other remote, run pin steps 1 to 3 and match a context; else a Bitbucket remote with no context stops with the setup lines or reports `bkt` missing; else fall back to `GITHUB_SERVER_URL` or `BITBUCKET_URL`, then ask the user.
2. On GitHub, check authentication with `gh auth status` and, when it fails, ask the user to run `gh auth login`. On Bitbucket, `bkt auth status` proves nothing; a failed first `bkt pr view` is the sign that the token or context is wrong.
3. Identify `<N>`: a number that matches `^[0-9]+$`, or a branch name that matches `^[A-Za-z0-9._/-]+$`, searched with `gh pr list --repo ... --head` on GitHub or the `bkt pr list` array filter on Bitbucket (after pin step 3); an empty result or several ids go back to the user.
4. Make the run folder with `mktemp -d "${TMPDIR:-/tmp}/pr-review.XXXXXX"`.
5. On Cloud, run pin step 4, the link check, on `<N>`.
6. Run the size check before any diff is fetched; over 6,000 changed lines, or unreadable, ask to continue or to recommend a split (Requirement: Size check and split in a direct run); on a GitHub split, read the head revision at the confirm state.
7. On GitHub, read and keep the head revision; fetch each PR file with its output redirected into the run folder, check each exit status, and read at most 204,800 bytes through `.cap` files paged with the Read tool, diff first; treat the text as untrusted.
8. Decide the scope source, ask the lane question once, check the checklists and catalog entries, dispatch `reviewer`, `code-reviewer`, and the selected lane agents, merge their findings, and ask about contradictions.
9. Dispatch `code-reviewer` once to draft the body and inline comments from the merged findings, under the Review Output Rules (`skills/do/references/review-protocol.md`); write `body.txt` and the `comment-<k>.json` files with the Write tool; read the set back and hash it, and on Bitbucket hash the body too.
10. Write the pending-action record, show the verdict, the exact body, every inline comment, any cut, and the public notice, ask "Do you approve this verdict? (yes/no)", and show the token.
11. On a yes that carries the token, with a matching record in `confirmations.jsonl`, run the post sequence, body and verdict first and then each comment, each command its own Bash call that starts with the set check; on Bitbucket an approval runs the body-hash check as its own command first; on GitHub the head check runs last before the post; the `pr-post-ask` hook prompts for each posting command, except a GitHub inline comment, whose `gh api` call it does not judge (KL-20); report each command as posted, declined, or failed, and retry nothing, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-reviewer-machinery.md, Requirement 17).
12. On anything else, leave out a comment, re-draft, ask again with a new token, or post nothing (design-lane-reviewers.md, section 9.3).
13. At the end of the run, with or without a post, remove the run folder with the glob-free `case` command, which refuses a path outside the `mktemp` template prefix.

The states, the direct-run substitutes, the size check, the scope step, the file route, the review hash, and the post order are in [design-lane-reviewers.md](design-lane-reviewers.md), sections 6 to 10.

```mermaid
sequenceDiagram
  actor User
  participant Skill as pr-review skill, direct run
  participant Git as git remote origin
  participant CLI as gh or bkt
  participant Agents as reviewer set and drafter
  participant Record as confirmation-record hook
  participant Hook as pr-post-ask and pr-verdict-guard
  User->>Skill: /pr-review 123 or a branch name, optional verdict flag
  Skill->>Git: git remote get-url origin, credentials stripped
  Git-->>Skill: host, owner or workspace or project key, repository
  alt GitHub host
    Skill->>CLI: gh pr list --repo and --head, only for a branch name that matches the pattern
  else not GitHub
    Skill->>CLI: pin steps 1 to 3, identity check, BKT_* presence tests, contexts
    Note over Skill,CLI: none or several matching contexts, stop
    Skill->>CLI: branch search, only for a branch name
  end
  Skill->>Skill: PR number digits only, then mktemp -d run folder
  opt Bitbucket Cloud
    Skill->>CLI: pin step 4, PR link check, stop on 3 or 4
  end
  Skill->>CLI: size check from file stats
  alt over 6,000 lines or unreadable, and the user picks split
    Skill->>Skill: fixed split text, no diff fetch and no reviewer, on GitHub read the head revision
  else continue
    Skill->>CLI: on GitHub read the head revision, then fetch view, diff, comments, and on Cloud stat, into the run folder
    Skill->>Skill: read at most 204,800 bytes through .cap files, diff first
    Skill->>Agents: scope step
    Skill->>User: lane question
    Skill->>Skill: check checklists and catalog entries, a missing one ends the run
    Skill->>Agents: reviewers at most 5 at once
    Agents-->>Skill: findings, merged, contradictions asked
    Skill->>Agents: one drafting dispatch to code-reviewer
    Agents-->>Skill: body and inline comments
  end
  Skill->>Skill: write body.txt and comment files, read back, hash the set
  Skill->>Skill: write the pending record with a token
  Skill->>User: verdict, body, comments, cut, public notice, question, token
  alt yes with the token
    User->>Record: the typed message
    Record->>Record: write confirmations.jsonl with the review hash
    Skill->>Skill: read confirmations.jsonl, no record with this review hash posts nothing
    opt GitHub
      Skill->>CLI: head check, a moved or unreadable head posts nothing
    end
    opt Bitbucket approval
      Skill->>Skill: body-hash check as its own command, a mismatch posts nothing
    end
    loop each post command, body first, each its own Bash call with the set check
      Skill->>Hook: posting command
      Hook->>User: ask prompt, except for a GitHub inline comment
      alt user allows
        Hook-->>CLI: posted or failed, an unknown GitHub outcome is read back before a newly confirmed retry
      else user rejects
        Hook-->>Skill: declined, run no next command
      end
    end
  else no, no token, or edits
    Skill->>Skill: leave out a comment, re-draft, ask again, or post nothing
  end
  Skill->>Skill: remove the run folder, files by name, then rmdir
```

Render source: `specs/spec-skills-pr-review.mmd`.

## Output / Outcome

| Output | Type | Description |
|---|---|---|
| PR summary | Chat report | Details, files with stats, comments, reviews, reviewers, conflicts on GitHub (a Merge check pointer on Bitbucket), the author and "ownership not checked" on Bitbucket, any instruction-like text by where it sits, and any cut |
| Drafted verdict | Chat report | Verdict plus the exact body and every inline comment that would post, with the cut, the public notice, and the confirmation token |
| Posted review | Platform state change | Approve, request changes (GitHub; Bitbucket Cloud: a comment, then the request-changes call), a comment that leaves the PR open (Bitbucket Data Center changes requested), or a comment, then each confirmed inline comment, only after confirmation; each command reported as posted, declined at the hook prompt, or failed |
| Run folder | Folder from `mktemp -d` | Holds `body.txt`, the comment files, and the fetched files for one run; removed at the end of the run |
| Final report | Chat report | Outcome, dispatch counts, withheld count, and each post result |

## Error handling

| Error condition | Handling strategy | Outcome |
|---|---|---|
| Platform not detected | Env variables, then ask the user (`--github` or `--bitbucket` also documented) | No PR command until the platform is known |
| `gh` or `bkt` missing, or a `bkt` that is not bitbucket-cli | Report it with the install lines; use no other command | Nothing fetched or posted |
| Not authenticated | GitHub: ask the user to run `gh auth login`. Bitbucket: a failed first `bkt pr view` (for example `401 Unauthorized`) shows the sign-in and context lines | Nothing more fetched or posted |
| `BKT_TOKEN`, `BKT_HOST`, or `BKT_CONFIG_DIR` set (empty included) | Stop before `bkt auth status --json`; name each set variable, print no value | Nothing fetched or posted |
| No matching `bkt` context (an empty context array included), or several | Show the setup lines, or ask the user to leave one matching context, and stop | No `bkt pr` or `bkt api` call |
| Context name outside `^[A-Za-z0-9._-]+$` | Ask the user to rename the context and stop | No `bkt pr` or `bkt api` call |
| Cloud link mismatch (exit 4) or failed link-check view (exit 3 or another) | Stop before the view, diff, and comments fetches; report it | Nothing more fetched or posted |
| Partial diff (`bkt pr diff` exits 1 after its 15-second timeout) | Report the failure; do not review the partial file; tell the user to retry | Nothing posted |
| Fetched text over 204,800 bytes, or a truncated result | Read the first bytes up to the cap, diff first, through `.cap` files; record the cut | The confirmation says how much of the PR was not reviewed |
| PR is the user's own | GitHub: return an error. Bitbucket: show the author and say ownership was not checked | Nothing posted on GitHub |
| Already approved or already declined | Refuse the duplicate verdict; no flag overrides the state, and the skill text names none (OP-8, FR-143) | Nothing posted |
| User says no, asks for edits, or answers unclearly | Revise and ask again | No state-changing command |
| A post prompt rejected at the `pr-post-ask` hook | Report the post as declined, not failed; run no later post command; retry nothing | The commands already posted stand |
| Bitbucket body-hash check fails, or the kept hash cannot be recalled | Run no `bkt pr approve` and no `bkt pr comment` (the check precedes the approval and repeats inside the comment command) | Nothing posted, or an approval posted earlier stands without its comment when the body changed between the two |
| End-of-run cleanup gets a folder path outside the `mktemp` template prefix, or one with `..` | Print the reason; remove nothing | The folder stays for the user to inspect |
| Changed lines over 6,000, or not readable | Ask to continue or to recommend a split before any diff is fetched | A split posts only the fixed split text |
| Checklist file or catalog entry missing | End the run with `precondition-failed`; name a missing entry by its identifier | Nothing posted |
| Inline comment or body over a byte cap | Post nothing | Nothing posted |
| Set check against the review hash fails | Run no further post command | Earlier posts stand |
| No recorded confirmation, or a token that is expired, reused, or absent | Run no post command; `pr-verdict-guard` denies a verdict post | Nothing posted |
| A post command fails | Report which command failed and which stand; make no Cloud request-changes call after a failed comment; retry nothing, except a GitHub post with an unknown outcome, which is read back first and retried only under a new confirmation (FR-305; spec-reviewer-machinery.md, Requirement 17) | Nothing more posted |
| GitHub head moved or not readable | Post nothing; say the draft is stale or the head could not be checked | Nothing posted |
| `bkt pr comment` has no file flag | The shell reads the file into one `--text` argument: `--text="$(cat -- '<run folder>/body.txt')"` | No shell re-parsing of the text |

## Events emitted (if applicable)

Not applicable: the skill changes PR state on the platform and emits no local events.

## Dependencies

| Dependency | Type | Required | Notes |
|---|---|---|---|
| `gh` or `bkt` | External | yes | Installed and authenticated; `bkt` is bitbucket-cli (avivsinai/bitbucket-cli) v0.34.0 with a context for the host (`skills/pr-review/SKILL.md`, Constraints) |
| Tool grants | Runtime | yes | Read, Write, Grep, Glob, Bash, AskUserQuestion, with Write and Bash unscoped (`skills/pr-review/SKILL.md`, frontmatter), an accepted NFR-013 exception (OP-6 decided); the direct-run gap this leaves is row 2 of the LLM checklist (Requirement: LLM checklist states the direct-run PR gap) |
| `pr-post-ask` hook | Runtime | no (fail open, best-effort) | Asks before each posting command after the skill's own confirmation (FR-206; spec-hooks-pr-post-ask.md), except a GitHub inline comment, whose `gh api` call it does not judge (KL-20) |
| `pr-verdict-guard` and `confirmation-record` hooks | Runtime | yes | The guard denies `gh pr review` with a verdict flag and `bkt pr approve` or `decline` with no recorded confirmation (FR-214); the record hook is the only writer of `confirmations.jsonl` (FR-242) |
| Review Output Rules | Reference | yes | `skills/do/references/review-protocol.md`, Review Output Rules |
| Reviewer agents | Runtime | yes | `reviewer`, `code-reviewer`, and the selected lane agents review, and `code-reviewer` drafts; none of them posts. Under `/do` they read the scratch file `/do` fetched and `/do` posts; none of them calls `/pr-review` (FR-195; Area A) |
| `injection-filter` hook | Runtime | no (fail open) | Does not filter Bash output from `gh` or `bkt` (Area B FR-099 names `firecrawl`, `curl`, `wget`, `ctx7`) |

## Sub-feature breakdown (if applicable)

Not applicable: this spec has no sub-features.

## Submodule scope (if applicable)

Not applicable: the repository has no submodules.

## Traceability

| Requirement | Spec section | Verified by |
|---|---|---|
| FR-142 | Requirement: Platform detection; Requirement: PR identification and fetch | Fixture remotes for GitHub, each Cloud and Data Center form, a context-matched host with no `bitbucket` in its name, a `bitbucket.org` remote with no context, a dimo414 `bkt`, and an unknown host; branch fixtures with allowed and refused names and an empty search result; own-PR runs on GitHub and Bitbucket |
| FR-143 | Requirement: Verdict confirmation gate | Manual runs with `--approve` answered yes, no, and with an unclear reply; command log shows no state change before yes and the exact body shown for every verdict; command logs for each row of the post-sequence table, with a failing and a rejected command at each position; a Bitbucket approval with a changed body file that stops at the body-hash check with nothing posted; no `bkt pr decline` and no override flag in `skills/pr-review/SKILL.md`; a confirmation record with another review hash posts nothing |
| FR-144 | Requirement: Review text posted through a file | A planted `/tmp/pr-review-body.txt` left untouched; the `mktemp -d` folder removed by the `case` command, which refuses a path outside the template prefix or with `..` and runs under bash and, when installed, zsh; no draft text in any command; `--body-file` or `--text="$(cat -- ...)"` in the command log; hostile `$(...)` body fixture; missing-CLI run |
| FR-195, FR-372, UR-019, BR-012 | Requirement: Skill text matches the /do PR review flow | Read of `skills/pr-review/SKILL.md` Workflow Integration and `references/review-workflow.md` Steps 3 and 4 and Agent-Assisted Review: no line has the `reviewer` call `/pr-review` or submit a review; Workflow Integration names the reviewer set and the merge; each names `gh` for a `github.com` remote and `bkt` after the host pin for a Bitbucket remote and both options for any other host (`tests/skills/contracts-pr-review-followup.test.js`) |
| FR-202 | Requirement: Bitbucket command forms | Command log against the form table; the STALE-FORMS scan of the build found no form bkt v0.34.0 lacks (`.agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md`) |
| FR-203 | Requirement: Bitbucket host pin in a direct run | Each `BKT_*` variable set and set empty; zero (`[]`), one, and two matching contexts; both Cloud `base_url` forms; the branch search between pin steps 3 and 4; link-check exits 0, 3, and 4 |
| FR-204, NFR-014, NFR-012 | Requirement: Fetched PR text is untrusted and capped | 50 KB and 350 KB fixtures; a truncated read; hostile-description fixture |
| FR-205 | Requirement: Posted review holds only findings on the diff | Draft fixtures with a token, an outside path, a cited diff line, and a user `--message` |
| FR-206 | Requirement: Verdict confirmation gate (outcomes) | Rejected-prompt fixtures; spec-hooks-pr-post-ask.md for the hook |
| FR-210, FR-223, FR-245, UR-057, NFR-011, NFR-013 | Requirement: LLM checklist states the direct-run PR gap | Read of row 2 of the open-gap table |
| FR-214 | Requirement: Verdict confirmation gate | `gh pr review` and `bkt pr approve` denied with no recorded confirmation; allowed after a token-matched confirmation |
| FR-242 | Requirement: Verdict confirmation gate | Pending-action record with a token; a token-bearing yes records a confirmation; an affirmative without the token records none |
| FR-372, FR-370, FR-371, NFR-041, SC-031 | Requirement: Direct run follows the PR review run states | Direct-run fixtures for a missing checklist, a missing catalog entry, and the dispatch counts in the final report |
| FR-364, FR-365, FR-366, SC-032 | Requirement: Size check and split in a direct run | Direct run over the limit asks first; split on Cloud posts one comment |
| FR-353, FR-355 to FR-358, FR-368, FR-373, FR-413, NFR-051 | Requirement: Reviewer set, scope, and drafting in a direct run | Flag from the merged verdict; withheld count only in the confirmation and final report |
| FR-373, FR-374 | Requirement: Inline comments through the body's route, confirmed once by hash; Requirement: Verdict confirmation gate | One question for the whole review; a changed comment fails the set check; hostile comment text never in a command |
| FR-304, FR-305 | Requirement: Verdict confirmation gate | A moved head posts nothing; after an unknown `gh pr review` outcome the reviews are read back, and a present review is not posted again |
| FR-369 | Requirement: A direct run ends at the post | No further round after the post |
| UR-031, UR-054, UR-055 | All requirements | As above |
| BR-005, BR-006, BR-010, BR-016 | Requirement: Verdict confirmation gate; Requirement: Review text posted through a file; Requirement: LLM checklist states the direct-run PR gap | As above |

## Open questions

The numbers are stable, so references from other specs resolve.

3. The request-changes call and `--text="$(cat -- <file>)"` have not been run against a live server; manual matrix rows 1 to 13 were not run in the build (`.agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md`).
5. The tool-result text Claude Code returns when the user rejects an ask prompt is not documented (item V10, part c). The skill is built on the documented separation: a rejected prompt returns a rejection message and fires no failure. Row 2 of the manual matrix records the real text (`DECISIONS.md`, 2026-10-22, "Follow-up documents signed off; step 1 research results applied"; spec-hooks-pr-post-ask.md, Open question 4).
6. The own-PR check on Bitbucket has no verified identity source. Option (a), built: show the author and say ownership was not checked. Option (b): read the signed-in user from `bkt auth status --json` once a key for it is confirmed.
7. Server comment-length limits on Cloud and Data Center are not confirmed; the 16,000-byte draft cap is a spec reading.
8. The case that Bitbucket Cloud uses for the workspace and slug in `links.html.href` is not confirmed; it cannot be settled from source (item V9) and moves to row 3 of the manual matrix. The link check compares both sides in lowercase, so either case passes and any other difference exits 4.
10. Whether an Agent tool call from a direct `/pr-review` run raises a permission prompt is not verified; the skill's `allowed-tools` list does not add it.
11. The size-check and inline-comment command forms are not verified against a live host (spec-orchestration-dispatch.md, Open questions 4 and 5).

## Known limitations

Each KL row repeats an entry of `docs/requirements/FR-NFR-harness-governance.md`, "Known limitations of the lane reviewers, document reviewer, and PR size limit (FR-343)", by its ID and restates no route, with an empty Anchor cell except KL-21, whose requirements entry names the anchor `specs/design-lane-reviewers.md`; SKL-30 repeats the spec-only row of spec-orchestration-dispatch.md by its ID.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| KL-12 | file-stats-trusted | | As KL-12 (the direct-run count trusts the host's file stats) | As KL-12 |
| KL-15 | pr-description-scope-text | | As KL-15 (the PR description as scope source in a direct run) | As KL-15 |
| KL-18 | bitbucket-split-comment-unguarded | | As KL-18 (the Bitbucket split comment) | As KL-18 |
| KL-19 | no-subagent-post-by-routing | | As KL-19 (no subagent posting rests on routing) | As KL-19 |
| KL-20 | inline-comment-calls-unguarded | | As KL-20 (no hook checks the inline-comment calls against the confirmed hash; `pr-post-ask` asks before a Bitbucket `bkt api` write but checks no hash; the review-hash check is the control) | As KL-20 |
| SKL-30 | inline-comment-overflow-body-only | | As SKL-30 of spec-orchestration-dispatch.md (a finding beyond the inline caps posts in the body only, and the confirmation names each one the body cap also left out) | As SKL-30 |
| KL-21 | CWE-1427 | `specs/design-lane-reviewers.md` | As KL-21 (a spec the PR adds or edits is the scope source of a direct run as the PR has it) | As KL-21 |
