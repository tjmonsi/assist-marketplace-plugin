# Each Bitbucket post is its own command; a rejected prompt stops the pair

Source: DECISIONS.md:233-236

## 2026-10-22: Each Bitbucket post is its own command; a rejected prompt stops the pair

Decision: each bkt post (approve, comment, the Cloud request-changes call) runs as its own Bash command with its own ask-hook prompt. Rejecting the first prompt of a pair runs no second command and records both as declined. On Cloud, an allowed comment followed by a rejected request-changes prompt records the comment as posted and the request as declined. The step is completed and the PR files are removed, as for a "do not post" answer.
Plan: .agent/main-plan/plan-post-1-12-0-followups-20261017-0406.md
