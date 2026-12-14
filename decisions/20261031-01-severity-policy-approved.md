# Severity policy approved

Source: DECISIONS.md:447-450

## 2026-10-31: Severity policy approved

Decision: The user re-approves `plugins/assist-plugin/rules/severity-policy.md` at policy version draft-2. The policy was first approved at draft-1 (`DECISIONS.md`, 2026-10-30, "Severity policy approved"); reconciling the file's stale Status line, which still read DRAFT although the draft-1 approval already existed, raised the version to draft-2 under the file's own rule that any edit raises the version, so the draft-1 approval no longer covers the file and this entry re-approves it at draft-2. Only three lines changed: the Status line (now "Approved at version draft-2", blocking allowed subject to the FR-238 advisory-baseline-first gate), the policy-version line (draft-1 to draft-2), and the approval-entry paragraph's version reference (draft-1 to draft-2). No rubric, level, threshold, example, or SARIF-mapping text changed, so the draft-2 approval resolves the same open items as the draft-1 approval (gaps 2 and 3 rated HIGH; a finding blocks only at confidence High and severity HIGH or CRITICAL, a CRITICAL at Medium confidence routing to an inline comment; no `security-severity` score; no demotion rule; the `llm-security-checklist.md` gap table not re-rated), and a blocking rule still follows the FR-238 advisory-baseline-first gate. Editing the file again raises the version and needs a fresh approval entry.
Plan: .agent/main-plan/plan-sync-notes-severity-20261030-2002.md
