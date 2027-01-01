# Revision history: spec-requirements-consistency-check

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Requirement: The consistency check compares a requirements set per ID now checks history files and accepts removed ids there (new scenario: Removed id cited; FR-404, FR-409). Requirement: The check prints one line per mismatch states the `-` form for a line with no ID. The four requirement status labels read Built. The flow diagram states the planning-gate pass rule (FR-390) and reruns the renderer and the check only after a fix pass. No identifier left the document. |
