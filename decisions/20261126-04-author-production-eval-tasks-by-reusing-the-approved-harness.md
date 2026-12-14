# Author production eval tasks by reusing the approved harness spec and sample template

Source: DECISIONS.md:635-638

## 2026-11-26: Author production eval tasks by reusing the approved harness spec and sample template

Decision: Production evaluation tasks are authored by reusing the already-approved specs/spec-evaluation-harness.md (the task schema and the worked-sample-template requirement) and the reviewed evals/dev/sample-template-slugify template, with no per-task requirements/spec/task-plan chain. Each eval task is self-specified by its own prompt.md, rubric.json, and grader under that approved spec, so spec-first is satisfied by reuse; the code review gate still governs each authored task. The first production dev task is semver-compare: a semantic-version comparator (compare(a, b) returning -1, 0, or 1 per the semver.org v2.0.0 precedence rules), held_out false and template false so it is a real runnable dev case, provenance in-house. Its public case files are committed under plugins/assist-plugin/evals/dev/semver-compare/, and its reference solution and hidden suite stay in the gitignored plugins/assist-plugin/evals/oracle-local/dev/semver-compare/ (never committed, never pushed). Separately, the review-complete benchmark enablement (commit 9e7207f) is fast-forward merged to main and pushed to origin. The semver-compare task is committed on feat/eval-prod-task-semver and is not pushed or merged, left with the user to review and grow the production set.
Plan: .agent/main-plan/plan-prod-task-semver-20261126-1655.md
