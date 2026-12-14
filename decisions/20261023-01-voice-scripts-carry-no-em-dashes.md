# Voice scripts carry no em dashes

Source: DECISIONS.md:273-276

## 2026-10-23: Voice scripts carry no em dashes

Decision: /voice-script writes no em dash (U+2014) in script text, so its files pass other tools' prose gates (the AtticAI kit's banned-phrase-gate included) without a change to those tools. Pause marks follow each model file: a spaced hyphen where the file says the model handles a dash, else ASCII `...`, commas, or line breaks. An em dash in a user's draft is replaced with the allowed pause mark and the header notes count the swaps; curly quotes in a draft are straightened with a header note. prose-gate and prose-advisor drop the `docs/tts/` skip, so voice scripts are gated like any prose file; this supersedes the 2026-10-12 entry on prose hooks skipping `docs/tts/` and the 2026-10-16 refinement of its roots. `docs/tts/` stays the save folder.
Plan: .agent/main-plan/plan-voice-script-no-em-dash-20261023-0554.md
