# Documentation CLI guard and injection filter cover PowerShell and launchers

Source: DECISIONS.md:138-141

## 2026-10-16: Documentation CLI guard and injection filter cover PowerShell and launchers

Decision: doc-cli-guard and the injection filter judge PowerShell commands as well as Bash (the filter includes `Invoke-WebRequest` and `Invoke-RestMethod`), recognize Windows program names (either path separator, `.exe` suffix), and treat package runners (`npx`, `bunx`, `pnpm dlx`, `node <path>`) as wrappers, stripping `@version`.
Plan: .agent/main-plan/plan-apply-deferred-decisions-20261016-1130.md
