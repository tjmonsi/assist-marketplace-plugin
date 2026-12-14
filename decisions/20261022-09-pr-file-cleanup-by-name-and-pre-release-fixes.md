# PR file cleanup by name, and pre-release fixes

Source: DECISIONS.md:263-266

## 2026-10-22: PR file cleanup by name, and pre-release fixes

Decision: the PR file cleanup uses no glob patterns. /do removes the five PR files of PR `<N>` by exact name with `rm -f --`, after the symlink guard; /pr-review first checks that the run folder path starts with the `mktemp` template prefix, removes its known files by name, then removes the folder with `rmdir`. Both forms work in bash and zsh, and an executed test runs them under zsh when zsh is installed. On Bitbucket, the body-hash check runs as its own command before `bkt pr approve`, so a changed body file stops the post before the approval. CLAUDE.md, Claude.md, and ARCHITECTURE.md say "whether an installed mod can approve", and both link-check notes say `--jq` prints strings JSON-quoted. Corrections recorded with this entry: the `/bump` R6 check is `test -d` with no `--` (bash's `test` rejects `--`); "exactly one" for the context lookup in the 2026-10-22 research entry means exactly one element that meets the Match rule, not an array of length 1, since the filter lists every configured context.
Plan: .agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md
