# docs/tts exemption covers the project root and the session directory

Source: DECISIONS.md:73-76

## 2026-10-16: docs/tts exemption covers the project root and the session directory

Decision: refines the 2026-10-12 entry. prose-gate and prose-advisor exempt `docs/tts/` under the project root (`CLAUDE_PROJECT_DIR`, else the git root found by walking up for `.git`, else the hook cwd) and also under the session's working directory when that directory is inside the project, so worktree and subdirectory sessions keep working and `/voice-script` keeps saving under the session directory.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
