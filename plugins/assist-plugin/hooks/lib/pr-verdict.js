// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-214] Parser for the PR-verdict guard (impl/pr-verdict-guard.js). It reads a Bash or PowerShell command and returns
// one target {family, pr, verdict, repo} for each PR verdict the command posts:
//   - gh pr review <n> with --approve (-a), --request-changes (-r), or --comment (-c): verdict approve,
//     request-changes, or comment
//   - bkt pr approve <n> and bkt pr decline <n>: verdict approve or decline
// Nothing else is a target: gh pr merge, close, and comment, bkt pr comment, merge, and close, any bkt api call, and a
// SARIF upload. pr-post-ask asks for those gh pr and bkt pr commands and for a bkt api call that may write; the gh api
// SARIF upload is outside it and rests on the confirmation flow of /do. This is the narrow walk of pr-post-ask without its "may post"
// families: a command it cannot read as a verdict post is not a target. The command is split into parts with the
// quote-aware lexer of shell-lex.js, so "gh pr review 1 --approve" inside a quoted string or a heredoc body makes no
// part, and the program is found with shell-program.js (VAR=value words, wrappers, package runners, PowerShell call
// operator). Bash names keep their case; PowerShell names are compared without regard to case.
// In Bash, the arguments of eval (also behind sudo, env, or command) are joined and read again as a command, two levels
// deep, so a quoted eval string is read. At the depth limit and in PowerShell, eval is skipped as a wrapper instead. A
// string left unread at the limit that loosely names a verdict post gives a target with no PR and no verdict. A leading
// >, >>, or < redirection is skipped, and builtin is a wrapper.
// Known limits of the Bash reading, not closed. Forms it does not read include:
//   - a redirection holding & or | before or among the words (">&2 gh", "gh 2>&1 pr ..."), and a --body-file or -F file
//     named after one ("gh pr comment 1 2>&1 --body-file f"), which is not opened
//   - a redirection joined to a word ("gh>/dev/null"), "<> f", and "{fd}>f"
//   - "&>/dev/null" before the body, and a redirection between an option and its value ('--body >log "x"')
//   - a redirection whose target holds a space, between eval or -c and its string
//   - a $"..." string and the hex, octal, and unicode forms of $'...'
//   - forms such as "bash -euo pipefail -c", "bash -ce", "bash -c --", and "bash --rcfile f -c"
//   - coproc and setsid
// parse(), and so the PR verdict guard, reads no "bash -c" string at all. At the nesting cap, literal quotes or
// backslashes in an unquoted eval can hide the real PR number.
// A target field is null when the command names the field in a form this parser cannot read (a word expanded at run
// time, no PR argument, no verdict flag): the guard denies such a target, because no confirmation can match it.
// `pr` is the PR argument as written (leading zeros and a leading # removed; a PR URL reduced to its number), so a
// branch name stays a branch name and matches no confirmation. `repo` comes from -R/--repo, a PR URL, or
// --workspace/--project with --repo; it is informational: the confirmation store keys on PR and verdict alone.
// Known limits, not closed here (of these, pr-post-ask asks on a bkt api call that may write, an unlisted bkt option
// before the subcommand when a word that is not an option follows it, a word expanded at run time after a literal gh or
// bkt, up to and including the verb, and a command substitution in or before the program word that itself runs a command
// it asks on or nests deeper than 3 levels): a command string run by another program (bash -c, xargs), an eval string
// taken from a variable, an option
// ahead of the verb that takes a separate value this parser does not list, a program word taken from a variable, a
// command substitution ($( ) or backticks, which the lexer keeps inside one word), shell aliases, and a REST call.
// A program word taken from a variable gets no ask. Pure: no I/O.
//
// postPayloads() is a second, wider walk for the PHI outbound guard (FR-233) and the FERPA disclosure guard: it returns, for
// every gh pr and bkt pr command, the verb and the text it sends (--body, -b, --body-file, -F, and the bkt text options),
// not only a verdict. It reads no file; the caller reads a file source. The sh -c string of a part is walked too (two
// levels), and so is the eval string, as for parse(); "eval \"$X\"" is not read. It also returns the payload of an inline-comment post, verb `inline-comment`: `gh api` with an endpoint
// that ends `pulls/<N>/comments` and `--method POST`, whose --input file (or -f/-F/--field/--raw-field value) is the payload, and
// `bkt api` with a path that ends `/comments` and `--method POST`, whose request file or body is the payload. A source the parser cannot read (a word expanded at run time, stdin from a pipe) sets
// `expanded`, and the caller then judges the whole command text.
"use strict";

const shellProgram = require("./shell-program.js");
const { lex } = require("./shell-lex.js");

const GH_VALUE_OPTIONS = new Set(["-b", "--body", "-F", "--body-file", "-R", "--repo"]);
const GH_VERDICT_FLAGS = new Map([
  ["--approve", "approve"], ["-a", "approve"],
  ["--request-changes", "request-changes"], ["-r", "request-changes"],
  ["--comment", "comment"], ["-c", "comment"],
]);

// bkt: the global options and the repository options that take the next word as their value.
const BKT_VALUE_OPTIONS = new Set(["-c", "--context", "--format", "--jq", "--template", "--workspace", "--project", "--repo"]);
const BKT_VERBS = new Set(["approve", "decline"]);

// A word that starts with >, >>, or < (after an optional descriptor number). Forms it does not read include a redirection
// holding & or | (the lexer splits there), one joined to the end of a word, "<> f", and "{fd}>f"; the header lists the rest.
const REDIRECTION = /^\d*(>>?|<)(.*)$/;
const PR_URL = /^https?:\/\/[^/\s]+\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)(?:[/?#].*)?$/;
const PR_NUMBER = /^#?(\d+)$/;

// How many levels of command strings (eval, and sh -c for payloads) are read.
const MAX_NESTING = 2;
// The extra wrappers of both walks: those of shell-program.js and the builtin keyword ("builtin eval ...").
const WRAPPERS_WITH_EVAL = new Map(Array.from(shellProgram.EXTRA_WRAPPERS).concat([["builtin", new Set()]]));
// With these wrappers eval is found as the program, so its string can be read.
const WRAPPERS_WITHOUT_EVAL = new Map(Array.from(WRAPPERS_WITH_EVAL).filter((entry) => entry[0] !== "eval"));

// The words that loosely name a post, for a command string that is left unread at MAX_NESTING.
const VERDICT_WORDS = ["review", "approve", "decline"];
const POST_WORDS = ["create", "edit", "comment", "review", "merge", "close", "approve", "decline", "update", "reply"];

// A word the shell expands at run time, so the parser cannot read it.
function isExpanded(word) {
  return word.indexOf("$") !== -1 || word.indexOf("`") !== -1;
}

// Words a redirection takes: 0 when the word is no redirection, 1 when the operator carries its target, 2 when the next
// word is the target.
function redirectionLength(word) {
  const match = REDIRECTION.exec(word);
  if (match === null) return 0;
  return match[2] === "" ? 2 : 1;
}

// Reads the option and positional words of args. Returns {positionals, flags, values, expandedOption}:
//   positionals     the words that are no option, no option value, and no redirection ("--" ends the options)
//   flags           the options that take no value, by name; a short cluster such as -ar is split into -a and -r
//   values          the value of each valueOptions option, by name as written; null when the value is expanded at run time
//   occurrences     every valueOptions option in order as {name, value} with the value as written (an expanded value
//                   included); an option with no value word is left out
//   expandedOption  true when an option word that is no value holds $ or a backtick (it can supply a flag)
// An option in valueOptions takes the next word unless its word holds "="; in a short cluster the first value letter
// takes the rest of the word, or the next word.
function readWords(args, valueOptions) {
  const out = { positionals: [], flags: [], values: {}, occurrences: [], expandedOption: false };
  const setValue = (name, value) => {
    if (value !== undefined) out.occurrences.push({ name, value });
    out.values[name] = value === undefined || isExpanded(value) ? null : value;
  };
  let i = 0;
  let optionsEnded = false;
  while (i < args.length) {
    const word = args[i];
    const redirection = optionsEnded ? 0 : redirectionLength(word);
    if (redirection > 0) {
      i += redirection;
    } else if (!optionsEnded && word === "--") {
      optionsEnded = true;
      i += 1;
    } else if (optionsEnded || word.charAt(0) !== "-" || word === "-") {
      out.positionals.push(word);
      i += 1;
    } else if (word.indexOf("--") === 0) {
      const at = word.indexOf("=");
      const name = at === -1 ? word : word.slice(0, at);
      out.expandedOption = out.expandedOption || isExpanded(name);
      if (valueOptions.has(name)) {
        setValue(name, at === -1 ? args[i + 1] : word.slice(at + 1));
        i += at === -1 ? 2 : 1;
      } else {
        out.flags.push(name);
        i += 1;
      }
    } else {
      out.expandedOption = out.expandedOption || isExpanded(word);
      let consumed = 1;
      for (let c = 1; c < word.length; c++) {
        const letter = "-" + word.charAt(c);
        if (valueOptions.has(letter)) {
          const rest = word.slice(c + 1).replace(/^=/, "");
          if (rest.length > 0) {
            setValue(letter, rest);
          } else {
            setValue(letter, args[i + 1]);
            consumed = 2;
          }
          break;
        }
        out.flags.push(letter);
      }
      i += consumed;
    }
  }
  return out;
}

// The words an eval or a shell re-reads have lost their quotes, so a word that holds whitespace can be a whole command
// (">/dev/null gh pr ...") and is never read as a redirection. Returns the words to skip at args[i]: 0, 1, or 2.
function reReadRedirectionLength(args, i) {
  if (/\s/.test(args[i])) return 0;
  const length = redirectionLength(args[i]);
  return length === 2 && i + 1 < args.length && /\s/.test(args[i + 1]) ? 1 : length;
}

// The program of one part and the words after it, or null when it has none. A redirection found where the program is
// expected (first, or after an assignment, a wrapper, or a keyword) is dropped with its target and the search repeats.
function programOf(words, options) {
  let rest = words;
  for (;;) {
    const at = shellProgram.findProgram(rest, options).index;
    if (at === -1) return null;
    if (redirectionLength(rest[at]) === 0) {
      return { name: shellProgram.programName(rest[at], { powershell: options.powershell }), args: rest.slice(at + 1) };
    }
    // The whole run of redirections goes at once.
    let end = at;
    while (end < rest.length && redirectionLength(rest[end]) > 0) end += redirectionLength(rest[end]);
    rest = rest.slice(0, at).concat(rest.slice(end));
  }
}

// The arguments of a shell without the redirections ahead of its script, for nestedScript.
function shellArguments(args) {
  const out = [];
  let i = 0;
  while (i < args.length) {
    const skipped = reReadRedirectionLength(args, i);
    if (skipped > 0) {
      i += skipped;
      continue;
    }
    out.push(args[i]);
    if (args[i].charAt(0) !== "-") return out.concat(args.slice(i + 1));
    i += 1;
  }
  return out;
}

// {family, verb} when the text holds the words gh or bkt, then pr, then one of verbs, in that order, else null.
function loosePost(text, verbs) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/);
  const at = (list, from) => words.findIndex((word, i) => i >= from && list.indexOf(word) !== -1);
  const tool = at(["gh", "bkt"], 0);
  const pr = tool === -1 ? -1 : at(["pr"], tool + 1);
  const verb = pr === -1 ? -1 : at(verbs, pr + 1);
  return verb === -1 ? null : { family: words[tool], verb: words[verb] };
}

// {family, verb: "inline-comment"} when the text loosely names an api call on a pull request's comments, else null.
function looseInlineComment(text) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/);
  const at = (list, from) => words.findIndex((word, i) => i >= from && list.indexOf(word) !== -1);
  const tool = at(["gh", "bkt"], 0);
  const api = tool === -1 ? -1 : at(["api"], tool + 1);
  const pull = api === -1 ? -1 : at(["pulls", "pullrequests", "pull"], api + 1);
  return pull === -1 || at(["comments"], pull + 1) === -1 ? null : { family: words[tool], verb: "inline-comment" };
}

// {pr, repo} from the PR argument. A URL gives the number and the repository, a number may carry a leading # and zeros;
// any other word (a branch name) is kept as written; a missing or expanded word is null.
function readPr(word) {
  if (typeof word !== "string" || isExpanded(word)) return { pr: null, repo: null };
  const url = PR_URL.exec(word);
  if (url) return { pr: url[2].replace(/^0+(?=\d)/, ""), repo: url[1] };
  const number = PR_NUMBER.exec(word);
  return { pr: number ? number[1].replace(/^0+(?=\d)/, "") : word, repo: null };
}

function textOrNull(value) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

// The targets of one gh command. args are the words after the gh program word.
function ghTargets(args) {
  const read = readWords(args, GH_VALUE_OPTIONS);
  if (read.positionals[0] !== "pr" || read.positionals[1] !== "review") return [];
  const { pr, repo } = readPr(read.positionals[2]);
  const verdicts = [];
  read.flags.forEach((flag) => {
    const verdict = GH_VERDICT_FLAGS.get(flag);
    if (verdict !== undefined && verdicts.indexOf(verdict) === -1) verdicts.push(verdict);
  });
  // A word expanded at run time past the PR argument can supply a verdict flag.
  if (verdicts.length === 0 || read.expandedOption || read.positionals.slice(3).some(isExpanded)) verdicts.push(null);
  const given = textOrNull(read.values["--repo"]) || textOrNull(read.values["-R"]);
  return verdicts.map((verdict) => ({ family: "gh", pr, verdict, repo: given || repo }));
}

// The targets of one bkt command. args are the words after the bkt program word.
function bktTargets(args) {
  const read = readWords(args, BKT_VALUE_OPTIONS);
  if (read.positionals[0] !== "pr" || !BKT_VERBS.has(read.positionals[1])) return [];
  const { pr } = readPr(read.positionals[2]);
  const slug = textOrNull(read.values["--repo"]);
  const owner = textOrNull(read.values["--workspace"]) || textOrNull(read.values["--project"]);
  const repo = slug === null ? null : owner === null ? slug : owner + "/" + slug;
  return [{ family: "bkt", pr, verdict: read.positionals[1], repo }];
}

// The parts of a command as word lists. For PowerShell each part is lexed again after its leading assignment is
// removed, as pr-post-ask does, so a hidden name such as $r = gh is resolved.
function wordLists(command, powershell) {
  return lex(command, powershell, true).map((segment) => {
    if (!powershell) return segment.words;
    let resolved = [];
    lex(shellProgram.stripAssignment(segment.raw), true).forEach((again) => {
      resolved = resolved.concat(again.words);
    });
    return resolved;
  });
}

// The findProgram options of one level: eval is the program where its string is read, and a wrapper otherwise.
function programOptions(powershell, readEval) {
  const wrappers = readEval ? WRAPPERS_WITHOUT_EVAL : WRAPPERS_WITH_EVAL;
  return { runners: true, powershell, keywords: shellProgram.KEYWORDS, wrappers };
}

function withoutDashes(args) {
  return args[0] === "--" ? args.slice(1) : args;
}

// The arguments of eval: the words after its leading redirections and "--".
function evalArguments(args) {
  let i = 0;
  while (i < args.length) {
    const skipped = reReadRedirectionLength(args, i);
    if (skipped === 0) break;
    i += skipped;
  }
  return withoutDashes(args.slice(i));
}

// The commands eval can run: its arguments joined with spaces. When a leading word was skipped as a redirection, the join
// of all arguments is read too, because the skipped word may have been part of the string. Empty when there is none.
function evalScripts(args) {
  const all = withoutDashes(args);
  const kept = evalArguments(args);
  const readings = kept.length === all.length ? [kept] : [kept, all];
  return readings.map((words) => nestedScript("eval", words)).filter((script) => script !== null);
}

// Adds to `into` the items of a second reading that it does not hold yet.
function addMissing(into, items) {
  const held = new Set(into.map((item) => JSON.stringify(item)));
  items.forEach((item) => {
    if (!held.has(JSON.stringify(item))) into.push(item);
  });
}

// [FR-214] At MAX_NESTING an eval string is not read. The target returned here has no PR and no verdict, so the guard
// denies it. It is returned when the text loosely names a verdict post and the words of the part do not show the whole
// command: nothing was read from them, or one of them is itself a command string.
function unreadVerdicts(words, powershell, readTargets) {
  const found = programOf(words, programOptions(powershell, true));
  if (found === null || found.name !== "eval") return [];
  if (readTargets > 0 && !found.args.some((word) => /[\s;&|]/.test(word))) return [];
  const post = loosePost(found.args.join(" "), VERDICT_WORDS);
  return post === null ? [] : [{ family: post.family, pr: null, verdict: null, repo: null }];
}

function collectTargets(command, powershell, depth) {
  const readEval = !powershell && depth < MAX_NESTING;
  const options = programOptions(powershell, readEval);
  let targets = [];
  wordLists(command, powershell).forEach((words) => {
    const found = programOf(words, options);
    const name = found === null ? null : found.name;
    if (readEval && name === "eval") {
      const read = [];
      evalScripts(found.args).forEach((script) => addMissing(read, collectTargets(script, false, depth + 1)));
      targets = targets.concat(read);
      return;
    }
    const own = name === "gh" ? ghTargets(found.args) : name === "bkt" ? bktTargets(found.args) : [];
    targets = targets.concat(own);
    // Checked for a part with no program too: a quoted string can look like an assignment or a redirection.
    if (depth >= MAX_NESTING) targets = targets.concat(unreadVerdicts(words, powershell, own.length));
  });
  return targets;
}

// [FR-214] Every PR verdict the command posts, in order. Returns [] for a command that posts none.
function parse(command, powershell) {
  return collectTargets(String(command), Boolean(powershell), 0);
}

// ---- Outbound payloads (FR-233) -------------------------------------------------------------------------------------

const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh"]);
// The title is part of what a PR post sends: -t/--title on gh pr create and edit, -t/--subject on gh pr merge (confirmed in the
// gh help). They are read for the payload only; GH_VALUE_OPTIONS leaves them out, so parse() does not treat them as value options. No gh pr verb
// that uses -t for a flag exists, so every verb reads them as text options.
const GH_PAYLOAD_VALUE_OPTIONS = new Set(Array.from(GH_VALUE_OPTIONS).concat(["-t", "--title", "--subject"]));
const GH_CLOSE_VALUE_OPTIONS = new Set(Array.from(GH_PAYLOAD_VALUE_OPTIONS).concat(["-c", "--comment"]));
const GH_TEXT_OPTIONS = new Set(["-b", "--body", "-t", "--title", "--subject", "-c", "--comment"]);
const GH_FILE_OPTIONS = new Set(["-F", "--body-file"]);
const BKT_TEXT_OPTIONS = new Set(["-b", "--body", "--text", "--description", "--title"]);
const BKT_FILE_OPTIONS = new Set(["-F", "--body-file", "--text-file", "--file"]);
// Inline-comment posts: `gh api` and `bkt api` with a comments endpoint and the POST method (verb `inline-comment`).
const GH_API_VALUE_OPTIONS = new Set(["--hostname", "--method", "-X", "--input", "-H", "--header", "-f", "--raw-field", "-F", "--field", "--jq", "-q", "--template", "-t", "--cache"]);
const GH_API_TEXT_OPTIONS = new Set(["-f", "--raw-field", "-F", "--field"]);
const GH_API_FILE_OPTIONS = new Set(["--input"]);
const BKT_API_VALUE_OPTIONS = new Set(["-c", "--context", "--format", "--jq", "--template", "--workspace", "--project", "--repo", "--method", "-X", "--input", "-H", "--header", "-b", "--body", "-F", "--body-file", "--data", "-d", "--file", "-f", "--field"]);
const BKT_API_TEXT_OPTIONS = new Set(["-b", "--body", "-d", "--data", "-f", "--field"]);
const BKT_API_FILE_OPTIONS = new Set(["--input", "-F", "--body-file", "--file"]);
const GH_COMMENTS_ENDPOINT = /(^|\/)pulls\/[^/]+\/comments\/?$/;
const BKT_COMMENTS_ENDPOINT = /\/comments\/?$/;
const BKT_PAYLOAD_VALUE_OPTIONS = new Set(Array.from(BKT_VALUE_OPTIONS).concat(Array.from(BKT_TEXT_OPTIONS), Array.from(BKT_FILE_OPTIONS)));

// The parts of a command as {words, heredocs}; PowerShell parts are lexed again after the leading assignment is removed.
function segmentsOf(command, powershell) {
  return lex(command, powershell, true).map((segment) => {
    if (!powershell) return { words: segment.words, heredocs: segment.heredocs };
    let words = [];
    lex(shellProgram.stripAssignment(segment.raw), true).forEach((again) => {
      words = words.concat(again.words);
    });
    return { words, heredocs: segment.heredocs };
  });
}

// The script a command runs: the joined arguments of eval, or the string after -c in "bash -c '...'" (also -lc, -ec),
// else null.
function nestedScript(program, args) {
  if (program === "eval") return args.length > 0 ? args.join(" ") : null;
  if (!SHELLS.has(program)) return null;
  for (let i = 0; i < args.length; i++) {
    if (/^-[a-z]*c$/.test(args[i])) return args[i + 1] === undefined ? null : args[i + 1];
    if (args[i].charAt(0) !== "-") return null;
  }
  return null;
}

// [FR-233] A file word may have a redirection joined to it ("f.txt>log"), and the lexer has removed the quotes that would
// make ">" part of the name, so both are read: first the word cut before its first > or < (the file a disclosure record
// names), then the word as written.
function fileReadings(value) {
  const at = value.search(/[<>]/);
  return at > 0 ? [value.slice(0, at), value] : [value];
}

// True when the part was cut inside a redirection ("2>&1") and words after it went to the next part: it ends in a
// redirection with no target, and the next part holds more than the descriptor that completes it.
function cutByRedirection(words, next) {
  if (redirectionLength(words[words.length - 1]) !== 2 || next === undefined) return false;
  return next.words.length !== 1 || !/^(\d+|-)$/.test(next.words[0]);
}

// {sources, expanded} of one parsed option list. Each source is {kind: "text", value} (the text as written, a command
// substitution included), {kind: "file", path} (a path as written), or {kind: "stdin", value} (the heredoc text fed to a
// "-" file). `expanded` is true when a payload cannot be read from the command text: a value or option word expanded at run
// time, or stdin from a pipe.
function readSources(read, textOptions, fileOptions, heredocs) {
  const sources = [];
  let expanded = read.expandedOption || read.positionals.some(isExpanded);
  read.occurrences.forEach((occurrence) => {
    const isText = textOptions.has(occurrence.name);
    if (!isText && !fileOptions.has(occurrence.name)) return;
    if (isExpanded(occurrence.value)) expanded = true;
    if (isText) {
      sources.push({ kind: "text", value: occurrence.value });
      return;
    }
    fileReadings(occurrence.value).forEach((value) => {
      if (value === "-") {
        if (heredocs.length === 0) expanded = true;
        sources.push({ kind: "stdin", value: heredocs.join("\n") });
      } else {
        sources.push({ kind: "file", path: value });
      }
    });
  });
  return { sources, expanded };
}

// The payload of one gh command, or null when it is no gh pr command. args are the words after the gh program word.
function ghPayload(args, heredocs) {
  let read = readWords(args, GH_PAYLOAD_VALUE_OPTIONS);
  if (read.positionals[0] !== "pr") return null;
  const verb = typeof read.positionals[1] === "string" ? read.positionals[1] : null;
  // gh pr close takes its comment in -c/--comment; in gh pr review those are the verdict flag, so only close reads them as text.
  if (verb === "close") read = readWords(args, GH_CLOSE_VALUE_OPTIONS);
  return Object.assign({ family: "gh", verb }, readSources(read, GH_TEXT_OPTIONS, GH_FILE_OPTIONS, heredocs));
}

// The payload of one bkt command, or null when it is no bkt pr command. args are the words after the bkt program word.
function bktPayload(args, heredocs) {
  const read = readWords(args, BKT_PAYLOAD_VALUE_OPTIONS);
  if (read.positionals[0] !== "pr") return null;
  const verb = typeof read.positionals[1] === "string" ? read.positionals[1] : null;
  return Object.assign({ family: "bkt", verb }, readSources(read, BKT_TEXT_OPTIONS, BKT_FILE_OPTIONS, heredocs));
}

// The method of an api call as written (upper-cased), or null when none is named or it is expanded at run time.
function apiMethod(read) {
  const value = read.values["--method"] !== undefined ? read.values["--method"] : read.values["-X"];
  return typeof value === "string" ? value.toUpperCase() : null;
}

// The inline-comment payload of one `gh api` or `bkt api` command, or null when it is no inline-comment POST. A method or endpoint
// that is expanded at run time is read as covered (expanded: true), so the guard judges the whole command text.
function apiPayload(family, args, heredocs) {
  const gh = family === "gh";
  const read = readWords(args, gh ? GH_API_VALUE_OPTIONS : BKT_API_VALUE_OPTIONS);
  if (read.positionals[0] !== "api") return null;
  const endpoint = typeof read.positionals[1] === "string" ? read.positionals[1] : "";
  const unreadable = isExpanded(endpoint) || (read.values["--method"] === null || read.values["-X"] === null);
  const method = apiMethod(read);
  if (!unreadable && (method !== "POST" || !(gh ? GH_COMMENTS_ENDPOINT : BKT_COMMENTS_ENDPOINT).test(endpoint.split("?")[0]))) return null;
  const sources = readSources(read, gh ? GH_API_TEXT_OPTIONS : BKT_API_TEXT_OPTIONS, gh ? GH_API_FILE_OPTIONS : BKT_API_FILE_OPTIONS, heredocs);
  return Object.assign({ family, verb: "inline-comment" }, sources, { expanded: sources.expanded || unreadable });
}

// The number of words that are no redirection and no redirection target.
function argumentCount(args) {
  let count = 0;
  let i = 0;
  while (i < args.length) {
    const redirection = reReadRedirectionLength(args, i);
    if (redirection === 0) count += 1;
    i += redirection || 1;
  }
  return count;
}

// [FR-233] The payloads inside an eval part. Its heredocs feed the command eval runs. Joining more than one argument
// drops their inner quoting, so those payloads are marked expanded and the caller also judges the whole command.
function collectEvalPayloads(args, heredocs, depth, found) {
  const read = [];
  evalScripts(args).forEach((script) => {
    const payloads = [];
    collectPayloads(script, false, depth + 1, payloads, heredocs);
    addMissing(read, payloads);
  });
  const joined = argumentCount(evalArguments(args)) > 1;
  read.forEach((payload) => {
    if (joined) payload.expanded = true;
    found.push(payload);
  });
}

// [FR-233] At MAX_NESTING a command string (eval, or sh -c) is not read. When it loosely names a post, a payload with no
// source and `expanded` set stands for it, so the caller judges the whole command.
function unreadPayload(words, powershell) {
  const found = programOf(words, programOptions(powershell, true));
  if (found === null) return null;
  const script = found.name === "eval" ? nestedScript("eval", found.args) : nestedScript(found.name, shellArguments(found.args));
  if (script === null) return null;
  const post = loosePost(script, POST_WORDS) || looseInlineComment(script);
  return post === null ? null : { family: post.family, verb: post.verb, sources: [], expanded: true };
}

// `inherited` is the heredoc text of the eval part the command came from.
function collectPayloads(command, powershell, depth, found, inherited) {
  const readEval = !powershell && depth < MAX_NESTING;
  const options = programOptions(powershell, readEval);
  segmentsOf(command, powershell).forEach((segment, index, segments) => {
    const program = programOf(segment.words, options);
    const name = program === null ? null : program.name;
    const args = program === null ? [] : program.args;
    const inheritedUsed = segment.heredocs.length === 0 && Boolean(inherited) && inherited.length > 0;
    const heredocs = inheritedUsed ? inherited : segment.heredocs;
    if (readEval && name === "eval") {
      collectEvalPayloads(args, heredocs, depth, found);
      return;
    }
    let payload = null;
    if (name === "gh") payload = ghPayload(args, heredocs) || apiPayload("gh", args, heredocs);
    else if (name === "bkt") payload = bktPayload(args, heredocs) || apiPayload("bkt", args, heredocs);
    // The heredoc of an outer eval may not be what "-" reads (a pipe or "< file" inside the string), so the caller also
    // judges the whole command.
    if (payload !== null && inheritedUsed && payload.sources.some((source) => source.kind === "stdin")) payload.expanded = true;
    if (depth >= MAX_NESTING) {
      // The words of an eval part do not show how the joined string reads, so what was read from them is expanded. A
      // part with no program is checked too: a quoted string can look like an assignment or a redirection.
      const unread = unreadPayload(segment.words, powershell);
      if (payload !== null && unread !== null) payload.expanded = true;
      else if (payload === null) payload = unread;
    } else if (payload === null && program !== null) {
      const script = nestedScript(name, shellArguments(args));
      if (script !== null) collectPayloads(script, false, depth + 1, found);
    }
    if (payload === null) return;
    // [FR-233] Words of this post were cut off into the next part, so the caller judges the whole command.
    if (cutByRedirection(segment.words, segments[index + 1])) payload.expanded = true;
    found.push(payload);
  });
}

// [FR-233] Every gh pr and bkt pr command in `command`, in order, as {family, verb, sources, expanded}. `verb` is the word
// after pr (null when none); a command with no body has no sources. Returns [] for a command that holds no gh pr or bkt pr.
// Nothing is read from disk and nothing throws for an unreadable command.
function postPayloads(command, powershell) {
  const found = [];
  collectPayloads(String(command), Boolean(powershell), 0, found);
  return found;
}

module.exports = { parse, postPayloads };
