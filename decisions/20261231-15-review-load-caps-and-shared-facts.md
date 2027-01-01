# Review load caps and shared facts

Source: decisions/20261231-15-review-load-caps-and-shared-facts.md (new)

Decision: A review loads at most 1500 lines of documents or 800 lines of code, configurable, counting project file content with lookups capped at 300 lines, measured by a script with no new hook. Reviewer input is file and line ranges, not copied requirement text. Shared facts sit in one table per feature and a script compares literal text only. An editor changes at most two files plus the shared one.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
