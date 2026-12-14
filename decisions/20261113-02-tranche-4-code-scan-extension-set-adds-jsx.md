# Tranche 4 code-scan extension set adds jsx

Source: DECISIONS.md:490-493

## 2026-11-13: Tranche 4 code-scan extension set adds jsx

Decision: At the Tranche 4 document sign-off, the user added `jsx` to the code-scan guarded-class extension set, for parity with `tsx` (a React .jsx file is otherwise unscanned while .tsx is scanned). This refines the 2026-11-13 Tranche 4 approval point 4. The set is now js, mjs, cjs, ts, tsx, jsx, py, sh, bash, sql, go, java, rb, php, pl, ps1, excluding .md, .json, .yaml, .yml, .txt, and `docs/**`, with the list in `code-rules.js`. The build adds `jsx` to `code-rules.js` and the spec reconcile updates the spec extension list; no spec re-plan is needed.
Plan: .agent/main-plan/plan-harness-governance-tranche4-20261113-1331.md
