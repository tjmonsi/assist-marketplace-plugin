Write this section when the feature is on an OWASP for LLM gate trigger path (as the repository `CLAUDE.md` defines them) or the plan or the requirements name any guard, filter, or hook; otherwise it is optional.
List the accepted bypass routes before building.
Class is the CWE id when the route has one (`CWE-79`), else the checklist id (`DD-03`), else 1 to 6 lowercase hyphen-joined words, at most 60 characters; an entry with no Class suppresses nothing.
Anchor is a path relative to the project root with forward slashes, of ASCII letters (A-Z, a-z), digits, and `_ $ . @ + = , ~ - / [ ] ( ) { } # % ! &` only (when the file path holds another character, use the nearest parent directory whose path fits; write the project root as `.`), then an optional identifier of one token of ASCII letters (A-Z, a-z), digits, and `_ $ . : -` (in a document, the heading id, else its section number); it may be empty.
An ID repeats the requirements entry it restates, or is an ID no requirements entry of the feature uses.

| ID | Class | Anchor | Known limitation | Why accepted |
|---|---|---|---|---|
| [KL-N or SKL-N] | [Class] | [path, path identifier, or empty] | [The accepted bypass route] | [Reason it is accepted] |
