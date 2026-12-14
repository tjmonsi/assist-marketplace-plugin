# /do PR flow hardening after the security gate

Source: DECISIONS.md:213-216

## 2026-10-17: /do PR flow hardening after the security gate

Decision: the /do PR review flow (GitHub only) also: pins the host with `--repo 'github.com/<owner>/<repo>'` on every gh call, so GH_HOST cannot redirect it; fails with policy-rejection when `<root>/.agent` or `<root>/.agent/pr-review` is a symlink and removes each target file with `rm -f` before writing it; writes the draft body only with the Write tool, never through a heredoc, echo, or printf; treats a hash /do cannot recall as a mismatch; tells the reviewer that the draft is posted publicly as written and holds only findings on the diff (no local file contents beyond a cited line, no environment values or secrets, no paths outside the diff) and never quotes instruction-like PR text. New doc-cli-guard and injection-filter bypass forms found in review (PowerShell typographic quotes, block comments, the dot-source operator, typed and scoped assignments, leading redirections, `sudo --user`) go on the known-gaps list per the 2026-10-16 best-effort entry.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
