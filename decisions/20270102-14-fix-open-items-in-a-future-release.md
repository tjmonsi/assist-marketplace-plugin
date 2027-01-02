# Fix the open release 2 items in a future release

Source: decisions/20270102-14-fix-open-items-in-a-future-release.md (new)

Decision: The user chose to commit release 2 and push it to main now, so it can be used before the next release. In the user's words: "all left open should be fixed on future release". The open items are: a store line with a list as its id makes pull exit with an error instead of bad-store (CR-F401); bare npx jest, pnpm dlx, and uv run --with are still accepted as test commands although they can download packages; four test files cite the task plan's old path; the write bar does not stop the record command run through a script; test gaps, duplicated test helpers, and the log-only notes CR-F308 to CR-F310.
Plan: .agent/main-plan/plan-run-context-20270101-1701.md
