# Documents and code state only what is current

Source: decisions/20261231-17-documents-and-code-state-only-what-is-current.md (new)

Decision: The user chose that requirements, specs, docs and code state only what is true now. A change rewrites the old text in place. This is release 1, with a one-time cleanup of existing files. History lives in git and in the revision-history files, which are kept and never loaded into reviews. decisions/, the frozen DECISIONS.md and changelogs stay as records. Finished task plans move to a separate folder. The scratchpad and test report, the small pieces, and the round rules move to releases 2, 3 and 4.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
