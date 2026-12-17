# Scoped review: synced reviewer rules and one anchor rule

Source: decisions/20261217-01-scoped-review-synced-reviewer-rules-and-one-anchor-rule.md (new)

Decision: The feature-scoped reviewer rules and the reviewer Finding Format live once each in canonical files under plugins/assist-plugin/rules/, and scripts/sync-writing-standard.js is extended from one synced block to a table of blocks, so its --check keeps the copies in agents/reviewer.md, agents/code-reviewer.md, and agents/qa.md identical; the spec templates' Known limitations guidance is synced the same way. The finding anchor has one definition: a path relative to the project root with forward slashes plus an optional identifier token; /do passes the project root in the gate prompt, normalizes the anchor, drops only a bad identifier, and sends back a report whose anchor path is not in that form, so no record carries an empty anchor. Chosen after the step 4a Pre-Test design pass found these two causes behind repeated fix-induced findings.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
