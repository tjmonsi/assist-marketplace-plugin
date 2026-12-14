# Voice script typed values and tag-model pause marks

Source: DECISIONS.md:288-291

## 2026-10-23: Voice script typed values and tag-model pause marks

Decision: refines the 2026-10-23 voice-script entries. A voice id, clip path, or model id the user types is recorded as typed and is refused and asked again when it holds U+2014, U+2015, or a curly quote. Model files that pair pause tags with punctuation guidance (xAI Grok, Fish Audio S2, MiniMax Speech 2.8, Gemini 3.1 TTS Preview) keep their listed tags, and their punctuation pause marks are limited to commas and periods; MiniMax also keeps its listed newline.
Plan: .agent/main-plan/plan-voice-script-no-em-dash-20261023-0554.md
