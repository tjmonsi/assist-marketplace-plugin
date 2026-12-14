# PR posting safeguards and Bitbucket in the PR review flows

Source: DECISIONS.md:223-226

## 2026-10-22: PR posting safeguards and Bitbucket in the PR review flows

Decision: a PreToolUse ask hook covers every session and asks before PR posting commands: gh pr review, merge, comment, and close; bkt pr approve, comment, decline, close, and merge; and bkt api with a POST, PUT, PATCH, or DELETE method. /do removes its `pr-<N>*` files under `.agent/pr-review` right after a post or a "do not post" answer and sweeps leftovers at Cleanup, never through a symlinked folder. Every `.agent` write /do makes (plan file, snapshots, PR files) gets a symlink check. Bitbucket host pinning refuses when BKT_TOKEN, BKT_HOST, or BKT_CONFIG_DIR is set, requires the chosen bkt context's base URL to match the origin host, passes `--context` and the repository flags on every call, and on Cloud compares the PR link with the expected URL. Request changes on Bitbucket Cloud uses the raw `bkt api` request-changes call with a relative path; on Data Center it posts a comment and leaves the PR open. `/bump --path` accepts only a relative path (or an absolute path inside the git root) matching `^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$`, with no `..` or leading-dash segment, naming an existing directory inside the repository; any other value stops before any change.
Plan: .agent/main-plan/plan-post-1-12-0-followups-20261017-0406.md
