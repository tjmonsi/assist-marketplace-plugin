# Policy readiness: an approval binds a content hash of the policy

Source: decisions/20261223-14-policy-readiness-approval-binds-a-content-hash.md (new)

Feature: policy-readiness-edits

Supersedes: decisions/20261223-12-policy-readiness-optional-policy-commit-line.md

Decision: The spec review found that a commit line cannot work in a project that installs the plugin, because the policy file sits in the plugin cache outside any git checkout, and that a commit made between the question and the answer could name text the user never saw. A severity-policy approval record written by /do therefore carries a sha256 content hash of the same policy file the version is read from (the copy promote-rule.js reads), computed by /do itself, shown in the approval question beside the file and the version, and computed again before the record is written; if the file changed, /do writes nothing and asks again. The commit-first rule is dropped. The line is optional for the parser, which ignores it, so records already written and records the user writes by hand still parse. The line records the text at approval time; no script compares it with the current file.

Plan: .agent/main-plan/plan-policy-readiness-edits-20261223-1404.md
