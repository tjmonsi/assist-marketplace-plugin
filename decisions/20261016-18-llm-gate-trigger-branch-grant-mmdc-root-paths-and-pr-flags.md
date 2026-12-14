# LLM gate trigger, branch grant, mmdc root paths, and PR flags

Source: DECISIONS.md:158-161

## 2026-10-16: LLM gate trigger, branch grant, mmdc root paths, and PR flags

Decision: the named OWASP for LLM gate keeps `.claude/settings*.json` in its trigger. The branch skill's `Bash(git:*)` grant is an accepted NFR-013 exception. sa-mermaid-only accepts absolute paths only under `<git root>/specs/`, walking up from the hook input's cwd, and denies absolute paths when no `.git` is found. In a /do PR review the main conversation fetches the PR and passes it to the reviewer as untrusted data; on confirmation, `approved` maps to `--approve`, `returned` to `--changes-requested`, and the user may choose `--comment` instead. In "answer N, block M" citations each answered question is its own answer N.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
