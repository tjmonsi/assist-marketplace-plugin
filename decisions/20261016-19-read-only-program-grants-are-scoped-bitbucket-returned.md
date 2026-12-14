# Read-only program grants are scoped; Bitbucket returned reviews comment

Source: DECISIONS.md:163-166

## 2026-10-16: Read-only program grants are scoped; Bitbucket returned reviews comment

Decision: under NFR-013, a Bash grant for a fixed program that only reads (such as `df`, `realpath`, `govulncheck`) counts as scoped with no subcommand. On Bitbucket, a `returned` PR review verdict posts a comment with the findings and leaves the PR open; `/pr-review` no longer maps `--changes-requested` to `bkt pr decline`, and declining stays a manual choice.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
