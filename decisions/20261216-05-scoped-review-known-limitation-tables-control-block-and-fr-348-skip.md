# Scoped review: known-limitation tables in spec files, a /do control block, and an FR-348 skip case

Source: decisions/20261216-05-scoped-review-known-limitation-tables-control-block-and-fr-348-skip.md (new)

Decision: After the spec gate's design pass for the scoped-review feature, the user decided three points. Each touched spec keeps its own Known limitations table in its spec-*.md file, while the rest of the feature's spec content stays in the design reference specs/design-scoped-review.md. Every mark /do passes to a reviewer about prior findings (a known-limitation or proposed-request disposition, and an instance recorded outside the step's Writes) goes in one block /do builds from its own records, outside the reviewer-text wrapper. FR-348 gains a third skip case: a class whose finding had an instance /do recorded under Out of scope gets no developer-tester dispatch, and /do records the skip. Two rare cases (two findings of one class at different gates, and a finding whose example lies outside the Writes but lists an instance inside them) are accepted as known limitations.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
