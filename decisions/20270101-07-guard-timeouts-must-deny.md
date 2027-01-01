# Security-critical guards deny on timeout

Source: decisions/20270101-07-guard-timeouts-must-deny.md (new)

Decision: Release 1.21.0 changes the code so a timeout in a security-critical guard, or in a blocking-mode check, denies as NFR-028 states.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
