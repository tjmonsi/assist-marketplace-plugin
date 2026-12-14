# Voice script pause marks and draft tells

Source: DECISIONS.md:278-281

## 2026-10-23: Voice script pause marks and draft tells

Decision: refines the 2026-10-23 entry on voice scripts without em dashes, after it was found that both assist-plugin's prose hooks and the AtticAI kit's banned-phrase-gate skip fenced blocks, so the kit denies an em dash only in a voice script's header or notes. Full scope kept: no U+2014 anywhere in a saved voice script. The skill enforces it in the fenced script blocks, which stay exempt from the prose hooks under FR-105; prose-gate enforces it in the header and notes. User text the skill copies into the header (title, delivery direction) is normalized the same way as a draft. Pause marks are only those the chosen model file lists: listed pause tags stay allowed (FR-162); Gemini 3.8 TTS uses the double hyphen its file lists; a model whose file lists no dash, Chatterbox-Turbo included, falls back to marks its file permits (no line breaks on Chatterbox-Turbo); a model outside the catalog gets commas and periods only. In a draft, only em dashes (and U+2015) and curly quotes are swapped; other block-tier tells are kept, because the fenced text is exempt, and flagged in the header notes.
Plan: .agent/main-plan/plan-voice-script-no-em-dash-20261023-0554.md
