# Amend FR-347: searched in-scope sites become identified fix items

Source: decisions/20261230-04-amend-fr-347-searched-sites-become-identified-fix-items.md (new)

Feature: review-gate-consistency

Decision: The user approved amending FR-347 so a fix pass can close every instance of a finding's class, not only the instances the reviewer listed by hand. Before the fix pass `/do` searches the step's Writes for the finding's class terms, and each site that lies inside the Writes and the feature scope is added to the required-sites list with a file:line citation; the reviewer confirms the added sites. A searched site outside the Writes or the feature scope is reported, never fixed. This closes the under-editing gap in which a hand-compiled instances list left siblings of the same fact unchanged, while the hunk check and the feature-scope rules still bound what a fix may touch. The exact wording of the FR-347 amendment is settled in the requirements and spec steps and reviewed at their planning gates.

Plan: .agent/main-plan/plan-review-gate-consistency-20261230-0626.md
