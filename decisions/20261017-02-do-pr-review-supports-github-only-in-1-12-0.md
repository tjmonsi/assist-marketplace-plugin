# /do PR review supports GitHub only in 1.12.0

Source: DECISIONS.md:208-211

## 2026-10-17: /do PR review supports GitHub only in 1.12.0

Decision: refines the 2026-10-16 PR review entries. The bkt command forms in the specs and the pr-review references do not match the bkt CLI (v0.34.0 takes a numeric id with --project and --repo flags, uses `bkt pr view` and `bkt pr comments`, and `bkt pr comment` takes `--text`, not `--message-file`). For 1.12.0 the /do PR review flow supports `github.com` remotes only; any other host, Bitbucket included, fails the step with precondition-failed and the message to run /pr-review directly. Correcting the bkt forms everywhere, including /pr-review's existing references, is a follow-up.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
