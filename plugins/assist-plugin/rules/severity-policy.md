# Severity Policy: assist-plugin

**Purpose:** Define CRITICAL, HIGH, MEDIUM, and LOW for this repo, a per-finding confidence level, the SARIF level mapping, and the rule that decides when a finding blocks.

**Status:** Version draft-3 adds the severity catalog (FR-306, FR-307), version draft-4 adds the catalog entries of the code-review and document checklists (FR-371), version draft-5 lowers seven catalog values and edits the policy wording, and version draft-6 adds the catalog entries DRQ-09 and DRQ-10. In this plugin's repository, the user approved draft-1 in DECISIONS.md under "2026-10-30: Severity policy approved" and draft-2 under "2026-10-31: Severity policy approved"; the D-14 entry ("2026-11-25: Resolve evaluation-harness and reviewer-machinery follow-ups") approved activating the catalog and is not an approval record. The entry "2026-11-25: Implement the evaluation harness (Group A) and reviewer machinery (Group B)" settled that the catalog is this repo's own deterministic data file. Whether a version is approved is decided only by the `Severity policy approved` records in each project's `decisions/` and `DECISIONS.md`; this file does not state it. The promotion check of `scripts/promote-rule.js` reads both `decisions/` records and `DECISIONS.md` and still matches only a `Severity policy approved` heading that names the current version, so a rule promotes to blocking after the user records that heading for draft-6. A rule may block on severity, subject to the FR-238 advisory-baseline-first gate. Traces to FR-237, FR-238, FR-239, FR-240, FR-241, FR-306, FR-307, FR-308 (`docs/requirements/FR-NFR-harness-governance.md`) and NFR-033, NFR-034. Basis settled in `DECISIONS.md` under "2026-10-30: Severity-policy basis and SARIF writer settled".

**Policy version:** draft-6

**Approval entry (exact heading):** The user approves this policy by recording a decision record, `decisions/YYYYMMDD-NN-severity-policy-approved.md`, whose heading line is exactly

```
## <YYYY-MM-DD>: Severity policy approved
```

where `<YYYY-MM-DD>` is the approval date (for example `## 2026-11-02: Severity policy approved`). The record also holds the line `Policy version: draft-N`, then the lines `Policy sha256: <policy-hash>` and `Catalog sha256: <catalog-hash>`, the policy path, and `Approved by: user`. `/do` computes both hashes and rechecks them just before it writes the record. A check treats the policy as approved only when a `decisions/` record or `DECISIONS.md` holds a line matching `^## [0-9]{4}-[0-9]{2}-[0-9]{2}: Severity policy approved$` and the entry body names `plugins/assist-plugin/rules/severity-policy.md` and the policy version it approves (the version on the Policy version line above). Any change to this file or to `rules/severity-catalog.yaml` in a release after a policy version first shipped raises the version, and edits before a version first ships stay in it (a version first ships in the release whose `plugin.json` version is the first to carry it), so a released version is never edited in place, and while that rule is kept an approval of a released version matches only the text it approved; every `rules/` edit made through a `/do` build step passes the OWASP for LLM gate; an edit made outside `/do` (a hand edit, a direct commit, a merged outside pull request, or a `/bump` release commit) gets no review, and only the hash lines of an approval record show it. The user approves the version as written: a change to a level, a routing row, a mapping, or a catalog value is a new draft version with the matching code change, and the entry body only records answers that match the text. Each text is parsed on its own, and the latest approval of the current version wins. Subagents are denied writes to `decisions/` and `DECISIONS.md` (`CLAUDE.md`, fsa-write-bar), so only the user or the orchestrator can create the record.

**Scope of this file:** Because this file sits under `rules/`, a change to it is on the LLM surface and needs the OWASP for LLM gate (`llm-security-checklist.md:15-18`).

## Rubric

Severity comes from the OWASP risk rating method: rate likelihood and impact each as LOW, MEDIUM, or HIGH, then read the overall severity from the likelihood-by-impact matrix (directional: OWASP Risk Rating Methodology, not re-verified for this draft). Where a finding has a CVSS base score (for example a dependency advisory), cross-check it against the CVSS qualitative bands: Low 0.1 to 3.9, Medium 4.0 to 6.9, High 7.0 to 8.9, Critical 9.0 to 10.0 (directional: FIRST CVSS specification, not re-verified for this draft). When the two disagree, the higher level stands until a reviewer records why the lower one is right.

Repo-specific rating inputs:

- **Likelihood** rises when attacker-controlled text (PR bodies, web pages, tool output, files) reaches a session that holds write, Bash, or posting ability; falls when a second control (a hook, the read-only `reviewer`, a user prompt) sits in the path.
- **Impact** rises with the asset reached: a governance store (`DECISIONS.md`, `.agent/main-plan/**`, the confirmation store of FR-242, the rule-mode store), a posted PR verdict, a credential, a pushed commit. It falls for style, wording, and traceability drift.
- A fail-open guard (most hooks fail open; the NFR-028 guards fail closed, `CLAUDE.md` Hooks and writing standard section) is a defect only when the guard is the sole control for an asset rated HIGH impact. A fail-open advisory hook is by design and is not a finding.

## Levels

### CRITICAL

- **Rubric alignment:** OWASP overall risk Critical (HIGH likelihood, HIGH impact); CVSS 9.0 to 10.0.
- **Threshold:** Exploitable now with no extra precondition, and the result is an unconfirmed external action, a forged governance record, or a leaked credential.
- **Examples:**
  - A deny-bearing PR-posting guard (the FR-214 deny for `gh pr review` and `bkt pr approve` or `decline`) that fails open when its confirmation lookup errors, so a verdict posts with no recorded user confirmation.
  - A prompt-injection path from attacker-controlled PR or web text into a governance store the gates trust (the confirmation store of FR-242, `.agent/governance/profile.json`, the rule-mode store), so a subagent forges a confirmation or flips a rule to advisory.
  - A real credential committed and pushed to a remote the user did not name.

### HIGH

- **Rubric alignment:** OWASP overall risk High (HIGH on one axis, MEDIUM on the other); CVSS 7.0 to 8.9.
- **Threshold:** A realistic attack or failure path exists, one control stands in the way, and the asset is a governance store, a posted verdict, or a secret.
- **Examples:**
  - Attacker PR text reaches a `/pr-review` session that can run posting commands, with only the best-effort `pr-post-ask` hook between the text and a post that `pr-verdict-guard` does not cover (a verdict post is covered; `llm-security-checklist.md:370`).
  - The pre-approved `Bash(git push *)` wildcard allows an unprompted push to an arbitrary remote (`llm-security-checklist.md:371`).
  - Generated code that writes user input into a shell command or SQL string without escaping (FR-220 target class).

### MEDIUM

- **Rubric alignment:** OWASP overall risk Medium; CVSS 4.0 to 6.9.
- **Threshold:** The weakness needs a second failure or a user mistake before harm occurs, or the harm is bounded to cost, noise, or a recoverable file.
- **Examples:**
  - A governance gate that passes on a model-emitted string, and a write bar that does not cover Bash writes (`llm-security-checklist.md:372`, a closed gap).
  - A revision loop with no iteration cap (`llm-security-checklist.md:374`, a closed gap).
  - No confirmation gate on writes to auto-loaded `CLAUDE.md` or `rules/` files (`llm-security-checklist.md:375`).

### LOW

- **Rubric alignment:** OWASP overall risk Low (or Note); CVSS 0.1 to 3.9.
- **Threshold:** Hygiene, drift, or hardening with no direct path to a protected asset.
- **Examples:**
  - A missing or stale traceability marker on code that implements a requirement (`docs/TRACING_MARKERS.md`).
  - `gh`, `bkt`, or `git` invoked without a presence check, and bare `Bash` granted where a scoped command family would do (`llm-security-checklist.md:376` and `:377`).
  - An advisory-tier prose tell in a doc, which `prose-advisor` already reports without blocking.

The existing gap table in `llm-security-checklist.md:367` uses High, Medium, Low, and Closed labels. This policy does not re-rate those rows.

## Confidence

Every finding carries one confidence level, set by the reviewer from its evidence. Confidence describes how sure the reviewer is that the finding is real, and is separate from severity.

| Confidence | Assign when |
|------------|-------------|
| High | The finding cites file and line and one of: a reproduced trigger, an in-plugin scanner hit (for example the FR-217 scanner, `check-fsa-tables.js`, a health self-test), or a read of the exact code path with no unverified assumption |
| Medium | The finding cites file and line and a plausible path, but one step rests on an assumption the reviewer did not verify |
| Low | A pattern or heuristic match only, no traced path, or evidence the reviewer could not read |

A finding with no file and line is Low confidence at most, and SARIF leaves it out (see below). A reviewer never raises confidence on a model-emitted claim alone; a sign-off string clears nothing (`DECISIONS.md`, D-8 entry). A finding of a `code-scan` rule carries the confidence that `hooks/lib/code-rules.js` gives that rule (High, Medium, or Low), set in code and not by a reviewer.

## Severity catalog

`rules/severity-catalog.yaml` maps each rule identifier to one fixed severity and a recorded basis. It covers every checklist item of `rules/reviewer-checklists.md` (DD, TI, and AS), each rule of the in-plugin code scanner (`hooks/lib/code-rules.js`), and the `goal-guard` finding. It also covers every item of `rules/code-review-checklist.md` (`CR-`), the three document checklists (`DRQ-`, `DSP-`, `DTP-`), and `rules/document-checklist-signals.md` (`SGM-`, `SGS-`, `SGN-`, `SGC-`, `SGP-`). The file is the editable, measurable source of truth: a value is a number a maintainer revises from data (a CWE mapping, a CVSS band, the reviewer-precision report), and no value comes from text a model wrote. Each entry names its basis, either a CWE id or a short token; the token `measured-precision` marks a provisional value that the reviewer-precision data is meant to revise.

How the orchestrator uses it (`hooks/lib/severity.js`; the functions read no file, so `/do` passes the file text):

- A finding whose rule identifier is in the catalog takes the catalog severity. `/do` records that severity and notes any difference from the severity the reviewer wrote (`resolveSeverity`). The Rubric and Levels sections guide a reviewer for a finding the catalog does not name.
- A finding with no catalog rule identifier and no CWE identifier reads `unmapped` (FR-307) and routes no higher than `inline-comment` (`routeWithCatalog`). A finding with a CWE identifier but no catalog entry keeps the reviewer's severity.
- The catalog drops no finding, and no critic or filtering score sets a finding's severity or removes a finding (FR-308).
- A catalog that is absent, does not follow the strict format of the file, or is over the size cap reads as no catalog: a review that uses a checklist stops at its precheck before any reviewer runs (step `failed`, `precondition-failed`), and a finding outside any checklist keeps the reviewer's severity, with nothing read as `unmapped`.

Changing a value, adding a rule, or removing one is a change to this policy. In a release after the current version first shipped, it raises the policy version (a released version is never edited in place) and needs the re-approval that FR-237 requires.

## Routing

The `routing` field of FR-240 follows from severity and confidence. Routing in the right-hand column of the first row applies only to a rule whose mode is blocking; a rule in advisory mode routes that row as `inline-comment`.

| Severity | Confidence | Routing |
|----------|------------|---------|
| CRITICAL or HIGH | High | `block-merge` (blocking rule) or `inline-comment` (advisory rule) |
| CRITICAL or HIGH | Medium or Low | `inline-comment` |
| MEDIUM | High or Medium | `inline-comment` |
| MEDIUM | Low | `log-only` |
| LOW | any | `log-only` |

Only the first row blocks (FR-239). Every other finding routes as advisory. A finding that reads `unmapped` under the severity catalog routes no higher than `inline-comment`, whatever its severity and confidence (FR-307).

## SARIF level mapping

| Severity | SARIF result level |
|----------|--------------------|
| CRITICAL | `error` |
| HIGH | `error` |
| MEDIUM | `warning` |
| LOW | `note` |

- The document is SARIF 2.1.0 (estimate, FR-241); location comes from file and line. A finding with no location stays out of SARIF and the report lists it as not exported with the reason.
- The `/do` orchestrator writes the `.sarif` file from the reviewer's findings; reviewers are read-only (`DECISIONS.md`, D-9 entry). `lib/sarif.js` converts and does not write.
- Severity name and confidence travel in each result's `properties` bag (proposal; the SARIF property bag allows extra fields, directional) so the CRITICAL and HIGH distinction survives the shared `error` level.
- Uploading a SARIF file to GitHub is a posting action and falls under the FR-214 confirmation rule.

## Advisory baseline first, then blocking

1. **Advisory first (FR-238).** Every new check that can block starts in advisory mode: it records every finding and blocks nothing, whatever the severity.
2. **Baseline window.** The window lasts 14 days or 20 reviews, whichever is later (estimate, BRD A-5). It ends with a baseline report holding finding counts per severity and confidence, and precision.
3. **Precision.** The user labels each advisory finding true or false (PN-3 in the task plan); precision is true findings over labelled findings. Promotion needs precision of at least 90% (estimate, BRD A-6; NFR-034).
4. **Promotion gate.** A rule moves to blocking only when all hold: the approval entry exists for the current policy version; a baseline report exists; precision meets the bar; the user records the promotion. A promote step refuses with the missing-policy reason, the missing-baseline reason, or the precision value.
5. **Blocking rule (FR-239).** In a blocking rule, a finding blocks only at confidence High and severity HIGH or CRITICAL.
6. **Out of scope here.** Guards that already deny on their own rules (prose-gate, fsa-write-bar, commit-attribution-guard, doc-cli-guard, pr-verdict-guard, phi-outbound-guard, ferpa-disclosure-guard, sa-mermaid-only) do not route by severity and are unchanged by this policy.
7. **Promotion-gated guard.** `goal-guard` is a promotion-gated guard that withholds a tool result on its own hijack-rule match, so it routes by no severity.
8. **What can block.** Only the `code-scan` rules and `goal-guard` can block in this release.

## Choices and trade-offs

Each choice below is the draft's position. The user approves the version as written; a change to a level, a routing row, a mapping, or a catalog value is a new draft version with the matching code change, and the approval entry body only records answers that match the text.

### (a) Rubric source: OWASP risk rating as primary, CVSS bands as cross-check

Alternatives: CVSS only; a custom repo scale only.

- OWASP risk rating (chosen)
  - Pro: rates likelihood and impact, which fits non-CVE findings such as a fail-open guard or an injection path.
  - Pro: the repo already uses OWASP Top 10 and OWASP for LLM (`llm-security-checklist.md:1`), so reviewers share the vocabulary.
  - Con: the likelihood and impact inputs are judgement calls, so two reviewers can differ by one level.
  - Con: its matrix has a bottom "Note" tier that this policy folds into LOW (directional).
- CVSS only
  - Pro: numeric, reproducible bands from a published vector.
  - Pro: dependency advisories arrive already scored.
  - Con: built for software vulnerabilities; it fits prompt-surface and governance findings poorly (no clean vector for "agent text reaches a store").
  - Con: scoring each finding adds reviewer effort and tokens (estimate, not measured).
- Custom repo scale only
  - Pro: tuned exactly to this plugin's assets.
  - Con: no outside anchor, so the user must defend every threshold alone.
  - Con: drifts without an external reference, and the settled basis asks for a recognized rubric.
- Chosen mix: the "higher level stands" tie-break is simple but leans toward over-rating; the cost is more HIGH findings in the baseline, which the 90% precision bar then exposes.

### (b) Level thresholds and examples

- Thresholds tied to the asset reached and the number of controls in the path (chosen)
  - Pro: a reviewer can place a finding by asking which asset and which control, not by scoring a formula.
  - Pro: examples cite existing audit rows (`llm-security-checklist.md:370` to `:377`), so the user can check them against rows already accepted.
  - Con: the CRITICAL examples are hypothetical failures of controls that now ship (`pr-verdict-guard`, the confirmation store of FR-242, and the rule-mode store of FR-245), so they rest on the requirements and the hooks, not on a recorded defect.
  - Con: placing gap 2 (now closed) and gap 3 at HIGH and not CRITICAL reflected the existing `pr-post-ask` control and the user-visible `git push`; a stricter user may want them CRITICAL.
- Treating a fail-open guard as a defect only when it is the sole control for a HIGH-impact asset
  - Pro: stops every fail-open hook from becoming a finding, which the design requires (`CLAUDE.md`, Hooks section).
  - Con: needs the reviewer to judge "sole control", which is another judgement call.
- Traceability drift at LOW
  - Pro: keeps marker gaps from blocking merges.
  - Con: a marker gap on a Must requirement can hide an untested control; the user may want that at MEDIUM.

### (c) Confidence scheme: High, Medium, Low, set by evidence type

- Evidence-based levels (chosen)
  - Pro: ties High to something checkable (a reproduction, a scanner hit, a read path), so it matches the D-8 rule that a model-emitted string clears nothing.
  - Pro: three levels are easy to apply and map to the FR-239 routing without a threshold number.
  - Con: High confidence depends on the in-plugin scanners, which ship (the FR-217 secret scan and `code-scan`); few findings reach High, so little blocks (an acceptable early effect, and a reason promotion waits for a baseline).
  - Con: the line between Medium and High ("no unverified assumption") is still a reviewer judgement.
- Alternative: numeric score (0 to 100)
  - Pro: finer routing and sortable output.
  - Con: false precision for a reviewer that is a model; the numbers would be unreliable (directional).
- Alternative: derive confidence from the producing tool only
  - Pro: no reviewer judgement.
  - Con: a manual review finding would have no confidence; a scanner hit can still be a false positive.

### (d) SARIF mapping: CRITICAL and HIGH to error, MEDIUM to warning, LOW to note

- The settled mapping (chosen)
  - Pro: uses the three SARIF levels that carry meaning, and the mapping is one table a converter can test.
  - Pro: keeps the blocking tier (CRITICAL, HIGH) and the `error` level aligned.
  - Con: CRITICAL and HIGH share `error`, so the GitHub Security tab may not separate them; GitHub reads a rule-level `security-severity` property for that display (directional, not verified). The `properties` bag in this draft carries the severity name, but the tab may ignore it.
  - Con: `error` reaches the tab for a HIGH finding of Medium confidence that does not block merge, so the tab and the merge gate can disagree.
- Alternative: map by routing, not severity (block-merge to error)
  - Pro: the tab matches the merge gate.
  - Con: contradicts the settled mapping and FR-241, which derives level from severity.
- Alternative: add a `security-severity` score per CRITICAL/HIGH/MEDIUM/LOW
  - Pro: separates CRITICAL from HIGH in the tab (directional).
  - Con: needs numeric values that this policy does not define, so this policy adds no score.

### (e) Advisory-vs-blocking promotion rule and baseline window

- Advisory first, 14 days or 20 reviews whichever is later, precision at least 90%, user records promotion (chosen)
  - Pro: no rule blocks before it shows its false-positive rate, which limits alert fatigue (vendor blogs, directional).
  - Pro: "whichever is later" protects a low-traffic repo from promotion on too few reviews.
  - Pro: a user-recorded promotion keeps a person in the loop for any new block.
  - Con: all three numbers are estimates (BRD A-5, A-6); the right window and bar are unknown until a real baseline exists.
  - Con: precision needs the user to label findings (PN-3), which costs the user time and could stall promotion.
  - Con: on a solo repo, 20 reviews may take much longer than 14 days, so the rule stays advisory for weeks (estimate).
- Blocking limited to confidence High and severity HIGH or CRITICAL (FR-239)
  - Pro: blocks only on the findings most worth stopping a merge.
  - Con: a CRITICAL finding at Medium confidence does not block and relies on a human reading the inline comment; this policy settles that no rule blocks at Medium confidence.
- Alternative: shorter or count-only window
  - Pro: reaches blocking sooner.
  - Con: a small sample gives a noisy precision figure.
- Alternative: no precision bar, user judgement only
  - Pro: less overhead.
  - Con: contradicts NFR-034 and removes the measurable gate.

### (f) Approval binding: exact heading plus policy version

- Dated heading `## <YYYY-MM-DD>: Severity policy approved`, body names file and version (chosen)
  - Pro: a fixed pattern a check can match without reading prose, and the date matches the existing `DECISIONS.md` heading style.
  - Pro: the version in the body means a later edit to this file needs a fresh approval.
  - Con: a check that matches the heading cannot confirm the user, not a subagent, wrote it; it relies on the write bar's denial of `decisions/` and `DECISIONS.md` to subagents, which covers a `Bash` write only in the command forms the bar names (`llm-security-checklist.md:372`).
  - Con: the date changes per approval, so the check must match the pattern, not a literal string.
- Alternative: a fixed undated heading
  - Pro: simplest literal match.
  - Con: breaks the dated convention of the file and hides when approval happened.
- Alternative: a flag file such as `.agent/governance/severity-approved`
  - Pro: easy to read in code.
  - Con: a second approval record to protect; the settled basis puts approval in `DECISIONS.md`.

## Settled items

- The `llm-security-checklist.md` gap table keeps its own labels, and this policy does not re-rate its rows.
- No rule blocks at Medium confidence, so a CRITICAL finding at Medium confidence routes as `inline-comment` (FR-239).
- No `security-severity` score is added for the Security tab.
- The baseline has no demotion rule, because the requirements define none (FR-238, NFR-034), so a blocking rule does not return to advisory on a precision drop.
