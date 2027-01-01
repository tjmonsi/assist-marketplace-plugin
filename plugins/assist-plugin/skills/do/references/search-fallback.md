# Search without the Grep and Glob tools

<!-- [FR-398] One statement of the fallback rules and the command table; each /do search points here. -->

When the session holds no Grep or no Glob tool, `/do` runs each search that needs the missing tool through this fallback, in a `/do` run and in a PR review run.
`/do` never puts a search term taken from reviewer or document text on a command line.

## Rules

1. **Choice.** `/do` checks its tool list once per run and keeps the choice, so two revision digests of one gate expand a folder the same way.
2. **Programs.** Every `grep` and `find` runs as `command grep` and `command find`; the `test` and `awk` rows run as written.
   `command` skips the shell functions of the native build, whose `grep` skips git-ignored files, so a search reads `.agent/` and every other ignored path.
   A bare `grep` or `find` is never used.
3. **Paths.** Each path operand is absolute, under `<root>` (the plugin's own checklist files and plugin folders excepted), and quoted by the Quoting rule of the `do` skill ([SKILL.md](../SKILL.md): single quotes, each `'` written as `'\''`).
   In a `grep` command `--` comes before the paths.
4. **Terms.** The main session writes the terms with the Write tool to one scratch file, one term per line.
   - A term with a line break is split at the break, and a term that is empty or only white space is dropped.
   - With no term left, no search runs and the result is "no match".
   - The search reads the file with `-F -f '<terms file>'`.
   - The file is in the session scratchpad. With no scratchpad it is in `<root>/.agent/review/`, written behind the findings artifact's symlink guard ([dispatch.md](dispatch.md#findings-artifact)) with the terms file as the last operand.
   - Its name is `terms-<step-id>.lst` in both places, because `prose-gate` judges a `.txt` file as prose and could deny a term.
     A search outside a step takes the fixed token `run` (`terms-run.lst`); `/do` never builds the name from reviewer or document text.
   - `/do` removes it by exact name after the search.
   - For the two `Feature:` searches, which match whole lines (`-x`), the file the search reads holds each term twice, once plain and once with a trailing carriage return, so a CRLF file matches.
     `/do` writes the plain term with the Write tool as above, then makes the doubled file with this fixed command, so no carriage return is typed and no term reaches the command line:

     ```bash
     rm -f -- '<crlf terms file>' && awk '{print; print $0 "\r"}' '<terms file>' > '<crlf terms file>'
     ```

     `<crlf terms file>` is `terms-<step-id>-crlf.lst` (`terms-run-crlf.lst` outside a step) in the same folder, behind the same guard, and `/do` removes both files by exact name.

   The Grep tool takes the same terms as a tool argument and needs no file.
5. **Fixed text.** A pattern on a command line is one the skill files state, is a Writes glob of the approved plan (quoted as rule 3 says), or is built from a date, a step id, or a requirement id that passed its form check, or from a line number that `grep -n` printed.
6. **Outcome.** `grep` exit 1 means no match.
   Exit 2 or above, a `find` error on a folder that exists, or a truncated Bash result means the search did not run: `/do` says so and never reads it as "no match".
   A folder that does not exist holds no file, and `/do` leaves it out of the command (`test -d`).
7. **Writes entries of the class search.** `/do` turns each entry, without a trailing `/`, into `grep` operands by the first line that fits:
   - `project`: `<root>`. The command then also takes `--exclude-dir=.agent` and `--exclude-dir=node_modules`, each left out when a Writes entry names that folder.
     Such an entry also searches git-ignored build folders.
   - An entry that has a `..` segment, is outside `<root>`, or is a symlink (`test -L`, on the entry or on the folder before its final `/**`): no operand.
   - An entry that exists as written (`test -e`), even one that holds glob characters: that path.
     `grep -r` reads a folder at every depth.
   - An entry that ends in `/**`, when the folder before it exists as written: that folder.
   - A brace form: one entry for each alternative, each read by these lines again.
   - Any other glob: the files that this command prints, with no depth limit and with each `**/` of the glob replaced by `*`:

     ```bash
     command find '<fixed prefix>' -type f -path '<root>/<glob>' -not -path '*/.git/*' -not -path '<root>/.agent/*' -not -path '<root>/*/.agent/*' -not -path '<root>/node_modules/*' -not -path '<root>/*/node_modules/*'
     ```

     The fixed prefix is the folder before the first segment that holds a glob character.
     A glob character in `<root>` takes a backslash inside each `-path` value.
     The `.agent` pair of `-not -path` values is left out when a Writes entry names `.agent`, and the `node_modules` pair when one names `node_modules`.
     `find` lets `*` match no character or cross a folder, so the one pattern covers each `**/` with or without a folder in its place, and `/do` drops a printed path that the Writes glob does not match.

   An entry that gives no operand is reported in the step's Review field as not searched, never as "no match".
   When no operand is left, no `grep` runs, because `grep -r` without one reads the current folder.

## Searches

In the table `\|` stands for one vertical bar and `\\|` for a backslash and a vertical bar, because a bare bar ends a Markdown cell.
A search with no row takes the `find` form for names and the `grep` form for content, under rules 1 to 6.

| Search | Fallback command | Output, as with the tool |
|---|---|---|
| Class search (FR-379) | `command grep -rnoHIF --exclude-dir=.git --exclude='terms-<step-id>.lst' -f '<terms file>' -- '<operand>' '<operand>'`, with the operands and the added `--exclude-dir` flags of rule 7 | Path, line, and matched term |
| Unmerged test | `command grep -lE '^## Change Log' -- '<document>' '<document>'`. For each named design reference also `command grep -lE -e '^#+ .*spec-[A-Za-z0-9_-]+.*Change Log' -e '^#+ .*Change Log.*spec-[A-Za-z0-9_-]+' -- '<design reference>'` | File names; exit 1 means none is unmerged |
| Unmerged test, PR scratch file | `command grep -cE '^\+## Change Log' -- '<scratch file>'`, run for a named spec that the PR adds or edits | A count, with no PR text |
| Records of a feature | `command grep -rlxF -f '<crlf terms file>' -- '<root>/decisions'` with the term `Feature: <feature-slug>` (rule 4, doubled file), then `command grep -nE '^(Feature\|Class\|Anchor\|Supersedes):' -- '<file>'`. Legacy log, only when `test -f '<root>/DECISIONS.md'` exits 0: `command grep -noxF -f '<crlf terms file>' -- '<root>/DECISIONS.md'` for the matched lines; on a match, `command grep -noE '^## [0-9]{4}-[0-9]{2}-[0-9]{2}: ' -- '<root>/DECISIONS.md'` for the line where each entry starts; then, for each entry that holds a matched line, `awk 'NR==<A> \|\| (NR><A> && NR<=<B> && /^(Feature\|Class\|Anchor\|Supersedes):/)' '<root>/DECISIONS.md'`, where `<A>` is the entry's heading line and `<B>` the line before the next heading (for the last entry, without `NR<=<B> &&`) | File names, then the field lines. Legacy log: line numbers with the term or the heading date, then the heading and the field lines of the matched entries only |
| Decision layout and next number | `test -f '<root>/decisions/index.md'`; `command find '<root>/decisions' -maxdepth 1 -name '<YYYYMMDD>-*.md'` | File names |
| Root notes | Only when `test -f '<file>'` exits 0: `command grep -cE '<title pattern>' -- '<file>'`, with `[[:space:]]*$` for the `\r?$` of the tool pattern | A count; an absent file counts as 0 |
| Checklist identifiers | `command grep -oE '^\\|[[:space:]]*[A-Z]{2,4}-[0-9]{2}[[:space:]]*\\|' -- '<checklist>'` | The identifier cells |
| Document discovery | One command for each document type, so one `ls -td` call orders all its paths. Requirements: `command find '<root>/docs/requirements' '<root>' -maxdepth 1 -type f '(' -name 'BRD-*.md' -o -name 'URD-*.md' -o -name 'FR-NFR-*.md' -o -name 'requirements-*.json' ')' -exec ls -td -- '{}' +`. Task plans: the same with `'<root>/docs/task-plans' '<root>'` and `-name 'task-plan-*.md'`. Specs: `command find '<root>' -mindepth 2 -maxdepth 3 -type f -name 'spec-*.md' -path '*/specs/spec-*.md' -exec ls -td -- '{}' +`. `test -f` for `DECISIONS.md` | Paths of the type, newest first across its folders, then the cap of 20 |
| Steering files of the change check | `command find '<root>/.claude' -maxdepth 1 -name 'settings*.json'`, and `test -f` for each fixed name | File names |
| Known limitations rows at DocSignOff | The `awk` program under [Known limitations rows](#known-limitations-rows), over the file | Those cells only, never the Known limitation or Why accepted text |
| Acceptance-criterion references | `command grep -nE '^#{3,6} Scenario\|^\*\*Requirement refs:\*\*' -- '<spec>'` | Line numbers and headings; the prompt carries `path:line` only |
| Folder expansion for the revision digest | `command find '<folder>' -name .git -prune -o -type f -print` | Paths |
| Findings and diff files before removal | `command find '<root>/.agent/review' -maxdepth 1 '(' -name 'findings-<step-id>-*.md' -o -name 'diff-<step-id>-*.diff' ')'` | File names; the symlink guard and removal by exact name follow |
| Plugin and agent discovery | `command find '<plugins folder>' -type f` with `-path '*/skills/*/SKILL.md'` or `-path '*/agents/*.md'` | Paths |

In a CRLF file a printed line ends in a carriage return; `/do` drops it before it compares or checks a field value.

## Known limitations rows

In each table whose first two header cells are ID and Class, the program prints one line per row: the line number, the ID and Class cells, and the third cell only when its header is Anchor.
A row with fewer cells than its header prints `?` for the Anchor cell, which fails the anchor form.
Run it as written; only `<file>` changes.

```bash
awk '
function t(s){gsub(/^[ \t]+|[ \t\r]+$/,"",s);return s}
!/^[ \t]*[|]/{n=0;next}
{l=$0;gsub(/\\[|]/,"?",l);k=split(l,c,"|")}
!n{n=(t(c[2])=="ID"&&t(c[3])=="Class")?k:-1;a=(t(c[4])=="Anchor");next}
n<0||t(c[2])~/^:?-+:?$/{next}
{print NR": "t(c[2])" | "t(c[3])(a?" | "(k>=n?t(c[4]):"?"):"")}
' '<file>'
```
