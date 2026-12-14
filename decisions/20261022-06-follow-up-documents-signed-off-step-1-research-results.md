# Follow-up documents signed off; step 1 research results applied

Source: DECISIONS.md:248-251

## 2026-10-22: Follow-up documents signed off; step 1 research results applied

Decision: the requirements v1.3 (`docs/requirements/`), the 2026-10-22 spec deltas and `specs/spec-hooks-pr-post-ask.md`, and `docs/task-plans/task-plan-post-1-12-0-followups-20261022-143806.md` with its labeled choices S1 to S14 are approved for the build. Step 1 confirmed from the bkt v0.34.0 source that `bkt api` sends GET with no method and no body and POST with a body, that `--method` (short `-X`) is the method option, that `bkt api` takes no repository flags (the spec stands), and that the `bkt --version` pattern holds. The two `--jq` filters (context lookup and PR-by-branch lookup) use the form that always prints a JSON array (`[]?` iteration inside an outer array), and "exactly one" means an array of length 1; the spec fold updates the spec text to match. The /pr-review and /do declined outcome is built on the documented separation of a rejected prompt from a command failure; the real rejection text is recorded by manual row 2. The ask hook's known-gap text also lists bypassPermissions mode, plan mode, and installed mods as unverified.
Plan: .agent/main-plan/plan-build-post-1-12-0-followups-20261022-1612.md
