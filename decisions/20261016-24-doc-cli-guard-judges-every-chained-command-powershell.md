# doc-cli-guard judges every chained command; PowerShell assignment forms

Source: DECISIONS.md:188-191

## 2026-10-16: doc-cli-guard judges every chained command; PowerShell assignment forms

Decision: doc-cli-guard splits a command at `;`, `&&`, `||`, `|`, and newlines and judges each part, as the injection filter does. The injection filter skips a leading `$name =` or `$env:NAME =` assignment and an opening `(` or `$(` before reading the PowerShell program word. When /bump stops on an unclear CHANGELOG, it asks the user to write in place, name another target that passes the same checks, or skip the changelog, and continues the same run with the answer.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
