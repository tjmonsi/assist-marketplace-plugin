# Revision history: spec-orchestration-agents

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-17 (PR flow hardening), 2026-12-13, 2026-12-14, 2026-12-14 (edit over rewrite and minimal output), 2026-12-21, 2026-12-30, and 2026-12-31 into the body; renamed "Requirement: Ship 16 agent files with model, effort, and tools" to "Requirement: Ship 20 agent files with model, effort, and tools"; removed the scenario "Fix pass" of "Task-planner writes only its task-plan file", replaced by "Fix pass edits hunks"; renamed the Known limitations row AKL-1 to SKL-45; changed "Reviewer drafts a PR review and ends Done" (`code-reviewer` writes the posted draft; Bitbucket remotes), the scenario "Planning document" of "Reviewers mark the static scan as skipped", and the hook rows under Dependencies |
| 1.1 delta (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "Developer edits only planned non-test files and reports its self-check"; added "Agents run test commands through the report script in a plan run" with its four scenarios and "QA runs its preloaded skills and lists every unrun check :: Report built on the script's report", Planned (1.22.0) (FR-077, FR-081, FR-423, FR-427, FR-NFR-run-context.md v1.0) |
| 1.1 delta, fix pass 1 (Review) | 2027-01-01 | Toni-Jan Keith Monserrat | Changed "Agents run test commands through the report script in a plan run": `no-exit` counts as a failed check, the agent passes on each run's status line and report path, and `/do` fails the step on either `blocked-path` form; changed its scenario "Script run with no exit status" to cover `no-exit` only; added its scenarios "Test command not started" and "Report blocked by a symlink"; added FR-428 to the refs and Traceability; re-pointed the report script citations to spec-test-report.md (FR-077, FR-423, FR-427, FR-428, FR-NFR-run-context.md v1.0; `decisions/20270101-35-the-test-report-script-gets-its-own-spec.md`) |
| 1.2 built (Review) | 2027-01-02 | solutions-architect | Changed "Developer edits only planned non-test files and reports its self-check", "QA runs its preloaded skills and lists every unrun check :: Report built on the script's report", "Agents run test commands through the report script in a plan run", and Traceability: the report script behavior is stated as built (FR-423, FR-427, FR-428, FR-NFR-run-context.md v1.0). No identifier added or removed |

## Removed text

### Task-planner writes only its task-plan file :: Fix pass (4803a0d, replaced in 1.11.1) (removed 2027-01-01)

```markdown
#### Scenario: Fix pass (4803a0d, replaced in 1.11.1)

- **GIVEN** a planning-gate finding on `task-plan-auth-20261012-101500.md` and a fix prompt that names that file
- **WHEN** the agent runs WritePlan
- **THEN** it SHALL overwrite that file and create no second task-plan file
```
