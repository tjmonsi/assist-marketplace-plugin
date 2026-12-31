# Editor recursive searches are denied when Read deny rules exist

Source: decisions/20261231-12-recursive-search-denied-under-read-deny-rules.md (new)

Decision: The user chose that the editor guard denies an editor's recursive search when the Claude settings that apply to the project hold any Read deny rule, failing closed, while a search that names a file stays allowed. A recursive search can read a file such a rule hides. Keeping the search as built and only documenting the gap was declined. This amends the reason given for accepting SKL-41.
Plan: .agent/main-plan/plan-editor-search-and-spec-check-20261231-1610.md
