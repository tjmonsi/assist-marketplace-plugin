# Voice script curly quotes, header dashes, and save retry

Source: DECISIONS.md:283-286

## 2026-10-23: Voice script curly quotes, header dashes, and save retry

Decision: refines the two 2026-10-23 voice-script entries. A saved voice script holds no U+2014, U+2015, or curly quote anywhere, whatever the source of the text (topic, draft, or header). In header prose (title, delivery direction) an em dash becomes a comma or period, never a line break or double hyphen; a voice id or clip path the user types that holds U+2014 is refused and asked again. A model file that names only ordinary punctuation permits commas and periods only, as for a model outside the catalog; ElevenLabs v2 uses a spaced hyphen, its listed hyphen used as a dash. Kept draft tells are flagged in the header notes by tell family and draft line, without repeating their text. When prose-gate denies the save because of header text, the skill fixes the flagged text and retries once on the same path; a second deny prints the script in chat as before.
Plan: .agent/main-plan/plan-voice-script-no-em-dash-20261023-0554.md
