# assist-plugin-marketplace

Token-optimized Claude marketplace for development plugins.

## Plugins

### assist-plugin v1.22.0

Token-optimized software development plugin with 22 skills (18 user-invocable, 4 internal), 20 expert agents, and governance gates.

**Features:**
- 18 user-invocable skills: do, ask, debug, bump, pr-review, commit, branch, map-project, technical-writing, review-md, gather-requirements, spec-from-requirements, task-plan, create-test, health, deslop, voice-script, clarify
- 4 internal skills (loaded by agents): code, pentest, integrated-test, run-test
- 20 agents: ask, code-reviewer, developer, developer-tester, devops, document-reviewer, explore, general-purpose, intake-reviewer, planner, qa, requirements-gatherer, researcher, review-architecture-safety, review-defect-depth, review-test-integrity, reviewer, solutions-architect, task-planner, worker
- Spec-first `/do`: a build request gets requirements, a spec, and a task plan, approved by the user, before any step that writes code, config, pipelines, infrastructure, or tests
- Writing standard: `rules/writing-standard.md`, applied by the fail-open `prose-gate`, `prose-advisor`, and `writing-context` hooks; opt-in `assist-plugin:terse` output style
- Current documents and code hold only what is true now: changes rewrite in place, history goes to records (`decisions/`, `revision-history/`, `docs/task-plans/done/`, `docs/records/`), and `check-merge-loss.js` and `check-change-markers.js` advise
- Run context: `/do` keeps one store per run and pulls each step's entries (`run-context.js`); `test-report.js` runs tests and cuts a masked report part of at most 20,000 characters
- Governance: OWASP security, >=70% test coverage, code review gates
- Auto-detection: GitHub/Bitbucket platform detection
- Full documentation: SPECIFICATION, ARCHITECTURE, TOKEN_OPTIMIZATION, DOCUMENTATION_STANDARD, TRACING_MARKERS

**Location:** `plugins/assist-plugin/`

**Quick start:**
```bash
/do implement a feature
/pr-review 123 --approve
/bump minor
/debug analyze
```

## Marketplace Structure

```
assist-marketplace-plugin/
├── .claude-plugin/marketplace.json (marketplace metadata)
├── LICENSE (AGPL-3.0-or-later)
├── NOTICE (attribution)
├── CHANGELOG.md (release history)
├── CLAUDE.md (repo quick reference)
├── MARKETPLACE.md (this file)
├── README.md (marketplace overview)
└── plugins/
    └── assist-plugin/
        ├── .claude-plugin/plugin.json (plugin metadata)
        ├── agents/ (20 agent definitions)
        ├── skills/ (22 skills: 18 user-invocable, 4 internal)
        ├── hooks/ (guards, injection filter, prose hooks, audit and access logging, advisory code-scan, and health check; all fail open except the security-critical guards, which fail closed for their guarded class: pr-verdict-guard, phi-outbound-guard, and ferpa-disclosure-guard under NFR-028, and consistency-check-only under NFR-052)
        ├── output-styles/ (terse.md)
        ├── rules/ (governance, writing-standard.md, writing-standard-compact.md)
        ├── scripts/ (sync-writing-standard.js, check-fsa-tables.js, check-control-register.js, scan-staged-secrets.js, verify-audit-chain.js, export-control-evidence.js, baseline-report.js, promote-rule.js, label-findings.js, release-check.js, check-reviewer-checklists.js, reviewer-precision-report.js, check-document-budget.js, migrate-decisions.js, check-requirements-consistency.js, render-requirements.js, check-spec-consistency.js, check-merge-loss.js, check-change-markers.js, run-context.js, test-report.js)
        ├── docs/ (comprehensive documentation)
        ├── Claude.md (quick reference)
        ├── NOTICE (attribution)
        └── LICENSE (AGPL-3.0-or-later)
```

## Installation

### Method 1: From Claude Code

```bash
/plugin marketplace add tjmonsi/assist-marketplace-plugin
/plugin install assist-plugin@assist-plugin-marketplace
/plugin enable assist-plugin
```

### Method 2: Manual Git Clone

```bash
git clone https://github.com/tjmonsi/assist-marketplace-plugin.git ~/.claude/plugins/marketplaces/assist-plugin-marketplace
/plugin reload
```

## Versioning

Each plugin follows semantic versioning. Version 1.22.0 is available in `plugins/assist-plugin/`.

Future versions will follow the same pattern: a single `plugins/assist-plugin/` directory with versioning managed through git tags (e.g., `v1.1.0`, `v2.0.0`).

## License

All plugins in this marketplace are licensed under the GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later). See [LICENSE](LICENSE) and each plugin's LICENSE and NOTICE files. Releases up to and including v1.6.1 were published under the MIT License.

## Support

For issues, feature requests, or contributions, visit the repository or check the plugin's documentation.
