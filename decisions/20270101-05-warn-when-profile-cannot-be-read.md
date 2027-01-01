# Warn before copying a document when profile.json cannot be read

Source: decisions/20270101-05-warn-when-profile-cannot-be-read.md (new)

Decision: when .agent/governance/profile.json exists but cannot be read or is malformed, /do gives the tagged-copy warning for each document it is about to copy into run files, and says the tags could not be read. An absent profile.json gives no warning.
Plan: .agent/main-plan/plan-small-pieces-20261231-2112.md
