# bkt api repository flags and unknown options

Source: DECISIONS.md:238-241

## 2026-10-22: bkt api repository flags and unknown options

Decision: a `bkt api` call names the repository through its relative path; repository flags are added only if a build-time read of the bkt source shows `bkt api` accepts them (reading of FR-203). The PR posting ask hook also asks on any `bkt api` option it does not recognize, beyond the FR-206 list; asking adds prompts only and never blocks.
Plan: .agent/main-plan/plan-post-1-12-0-followups-20261017-0406.md
