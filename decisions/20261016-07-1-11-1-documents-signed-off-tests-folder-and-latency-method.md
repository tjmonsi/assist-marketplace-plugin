# 1.11.1 documents signed off; tests folder and latency method

Source: DECISIONS.md:103-106

## 2026-10-16: 1.11.1 documents signed off; tests folder and latency method

Decision: the requirements in `docs/requirements/`, the specs in `specs/`, and the task plan `docs/task-plans/task-plan-followups-1-11-1-20261016-070112.md` are approved for the 1.11.1 build. The repo gains a root-level `tests/` folder of plain `node` tests written by developer-tester and run by qa. NFR-008 is measured as the median of 20 runs of each per-write hook on the named 2 KB inputs, against a 110 ms limit. The 31 open points about 4803a0d behavior (OPEN-1 to OPEN-7, OP-1 and OP-3 to OP-14, OP-B1 to OP-B5 and OP-B7 to OP-B12) are deferred as follow-up requests.
Plan: .agent/main-plan/plan-commit-and-followups-20261014-1204.md
