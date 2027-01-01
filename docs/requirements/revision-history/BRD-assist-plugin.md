| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-10-14 | Toni-Jan Keith Monserrat | Initial draft for assist-plugin 1.11.0 plus three PLANNED 1.11.1 changes |
| 1.1 | 2026-10-16 | Toni-Jan Keith Monserrat | Baseline moved to 1.11.1. BR-014 and BR-017 and the 1.11.1 parts of other BRs set to Built. Scope notes the 1.12.0 changes from the 40 deferred points |
| 1.3 | 2026-10-17 | Toni-Jan Keith Monserrat | Scope notes the follow-up after 1.12.0 (Bitbucket PR review, PR review hardening, `/bump --path` validation). No business requirement changes. Glossary: a guard may deny or ask (the FR-206 ask hook, PLANNED). Documents stay DRAFT until the user signs off |
| 1.4 | 2026-10-22 | Toni-Jan Keith Monserrat | Status after the follow-up build (`DECISIONS.md:243-271`), no new elicitation: scope and glossary mark the Bitbucket PR review, the PR flow hardening, `/bump --path` validation, the checklist wording, and the posting ask hook as Built (1.13.0); the hook count reads 11 scripts and 16 commands. No business requirement changes. Documents stay DRAFT until the user signs off |
| 1.5 | 2026-10-23 | Toni-Jan Keith Monserrat | Release 1.13.1, voice scripts without em dashes (`DECISIONS.md:273-276`), PLANNED (1.13.1). Scope: the `docs/tts/` exemption is retired and a voice-script line is added. Status note for BR-008 updated. Fix pass 1 and 2: whole-file scope, fenced blocks exempt under FR-105 with the skill as the script-text control, `DECISIONS.md:278-281`, `:283-286`, and `:288-291` cited (fix pass 3: typed values refused, tag-model pause marks), and the BR-008 note says the writing standard is narrowed for script text (FR-213). No business requirement changes. Documents stay DRAFT until the user signs off |
| 1.5 (note) | 2027-01-01 | [Author] | Current-state cleanup for 1.21.0, no version bump: status and shipped labels read Built; agent count, hook and script counts, fail-closed exceptions, and decision records state current behavior; release narrative and the retired `docs/tts/` line moved to Removed text; this table moved here. Review fixes: SC-004 target, the decision-record note in scope, the Tranche 4 hook, and `code-scan` in the Guard row |

## Removed text

### Introduction, status, and scope narrative (removed 2027-01-01)

```text
Baseline: assist-plugin 1.11.1 (released, commit 41034c1). The 1.12.0 changes (the 40 deferred points answered on 2026-10-16) change no business requirement; they appear as PLANNED (1.12.0) in the user and functional requirements that serve these. Version 1.3 (aligned with the URD and FR-NFR version numbers; there is no BRD 1.2) also changes no business requirement; the follow-up after 1.12.0 (Bitbucket PR review, PR review hardening, `/bump --path` validation) serves BR-005, BR-006, BR-010, and BR-016 through UR-054 to UR-057. Version 1.4 (2026-10-22) changes no business requirement either; it records the follow-up as built for release 1.13.0 (`DECISIONS.md:243-271`), confirmed by reading the built files, and the version files still read 1.12.0 until the hand release. Version 1.5 (2026-10-23) records release 1.13.1, "voice scripts without em dashes" (`DECISIONS.md:273-276`, refined by `:278-281`, `:283-286` ("Voice script curly quotes, header dashes, and save retry"), and `:288-291` ("Voice script typed values and tag-model pause marks")), as PLANNED (1.13.1). It changes no business requirement: BR-008 (one writing standard) and BR-010 (lifecycle skills) are served through UR-058 and FR-211 to FR-213, and the `docs/tts/` exemption that served BR-008 in 1.11.1 is retired.

The parts that were PLANNED (1.11.1) are built, checked on 2026-10-16 by reading the sources: BR-004 and BR-010 (requirements in `docs/requirements/`, task plans in `docs/task-plans/`, per `DECISIONS.md` 2026-10-16, with SpecGate searching the new folders), BR-006 (untrusted-input rules for the requirements agent and two skills, and the write bar and grants for the new folders), BR-008 (the `docs/tts/` exemption under the project root and the session directory, retired in 1.13.1 by `DECISIONS.md:273-276`; the prose hooks then judge a voice script's header and notes like other prose, fenced script blocks stay exempt under FR-105, and the skill alone controls the script text; FR-213 narrows the writing standard for script text), BR-014 (the specs and the task plan exist and are committed), BR-015 (drift checks for the verdict, task-plan, protected-path, and auto-loaded-file tables), and BR-017 (a pointer-only plugin changelog). Parts of BR-001 to BR-013 and BR-016 are PLANNED (1.12.0) in the functional requirements.

- Retired (1.13.1): the `docs/tts/` exemption under the project root and the session's working directory (when inside the project) in `prose-gate` and `prose-advisor` (built in 1.11.1, as `DECISIONS.md` 2026-10-12 and 2026-10-16 said). The entry of 2026-10-23 (`DECISIONS.md:273-276`) supersedes both.
```

### SC-004, scope, and glossary text (removed 2027-01-01)

```text
SC-004 target: 0 denials from a failure path; exit status 0
Scope: never taking a path from `DECISIONS.md`, which gets only a plain note that an older project keeps its files at the root (`DECISIONS.md`, 2026-10-16).
Scope hook count: ... four scripts and four commands; FR-086 holds the count
Glossary, Guard: `sa-mermaid-only`, `doc-cli-guard`, `commit-attribution-guard`, `prose-gate`, `fsa-write-bar`; Built, 1.13.0: the posting ask hook of FR-206, which asks and never denies
```
