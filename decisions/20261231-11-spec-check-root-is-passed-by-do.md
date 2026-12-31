# /do passes its project root to the spec check

Source: decisions/20261231-11-spec-check-root-is-passed-by-do.md (new)

Decision: The user chose that the spec consistency check takes the project root as an argument from /do and uses the nearest git root above the checked document only when no root is given, so a submodule spec is checked against the enclosing repository that holds its requirements. This narrows decisions/20261231-10. Reading only the submodule sets was declined.
Plan: .agent/main-plan/plan-editor-search-and-spec-check-20261231-1610.md
