# Scoped review: no silent security withdrawal, known-limitation rows shown at sign-off

Source: decisions/20261217-03-scoped-review-security-withdrawal-and-signoff-rows.md (new)

Decision: After the step 4a OWASP for LLM review, the user chose a requirements and spec delta for two changes. First, a re-review never withdraws a prior security finding as outside the feature's scope: the finding stays open, carries the out-of-scope fields, and goes to the user's question round, and the report check rejects such a withdrawal. Second, DocSignOff lists every Known limitations entry of the documents it shows (document, id, class, anchor or no anchor, file:line, citations only), and Approve documents is not marked Recommended while any entry is new or changed since the last approval. The question round keeps marking known limitation Recommended when the reviewer's cost or likelihood fields say the fix is overengineered or the case is rare, as the original request asked.

Known limitations accepted: the Recommended mark on known limitation is chosen from reviewer-written cost and likelihood text, which text the reviewer read could steer; the user still makes the choice and sees both options.
Plan: .agent/main-plan/plan-scoped-review-20261215-2256.md
