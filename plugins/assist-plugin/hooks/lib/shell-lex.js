// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-094] Shell lexer shared by commit-attribution-guard and doc-cli-guard. Splits a Bash or PowerShell command
// into segments (at ; & | ( ) and line breaks) of words with quotes resolved. Quoted text is kept verbatim,
// including $( ... ) substitutions, which are only scanned to find their end. Heredoc (<<, <<-), here-string
// (<<<, PowerShell @' '@ and @" "@) bodies attach to their segment as stdin text and are never words.
// Not a full shell: it exists to find message arguments and program words, and anything it cannot read is
// skipped. Pure: no I/O, no dependencies.
//
// With redirects true (Bash only; the write bar alone passes it), the `&` or `|` of a redirection operator (>&, <&,
// &>, >|) and a process substitution, <( ) or >( ), do not end a segment. Substitutions, ${ }, and backticks are then
// delimited by scanShell below, and `<<` or `#` inside (( )) or an array subscript starts no heredoc or comment.
// scanShell is also what lib/shell-writes.js delimits substitutions and judges readability with. Without redirects
// true the other guards get the older, simpler skipSubstitution, unchanged.
//
// lex(command, powershell, raw, redirects) -> [{words, heredocs}]. With raw off (the default) a segment holds only words and
// heredocs. With raw true, each segment also carries raw, the part's text as written, trimmed of
// surrounding blanks: it starts where the lexer reads the segment's first character (after the separator and
// after any heredoc bodies consumed there) and ends at the next separator. A heredoc body is never part of any
// raw; the heredoc operator stays in the raw of the part that opened it. A comment stays in raw. With raw true,
// PowerShell segments also end at { and } outside quotes, so a script block body is a part of its own.
"use strict";

const WORD_BREAK = /[\s;&|()<>]/;

const MAX_NESTING = 50;
// A longer (( )) is not read; this bounds the cost of a long run of open parentheses.
const MAX_ARITHMETIC_CHARS = 1000;
// arithmeticEnd results below zero: nested subshells, or an end that cannot be told.
const NOT_ARITHMETIC = -1;
const UNSURE = -2;
// Text that can move the end of (( )): a quote, a backslash, a substitution, or a ${ } that is more than a plain name.
const ARITHMETIC_UNREAD = /^(['"`\\]|\$\(|\$\{(?![^{}()'"`\\$]*\}))/;
const FUNCTION_NAME = /[A-Za-z_][\w.:-]*$/;
const AFTER_KEYWORD = /(^|[\s;&|()`])(do|then|else|elif|if|while|until|coproc|function|!|\{|time([ \t]+-p)?|(function|coproc)[ \t]+[^\s;&|()]+)$/;
// Neither form reads past a command separator or 200 characters.
const SUBSCRIPT = /(\$\[[^\]\n'"`$();&|>]{0,200}\]|[A-Za-z_]\w*\[[^\]\n'"`$();&|>]{0,200}\](?=\+?=))/y;

// The clock of one bounded read. Only lib/shell-writes.js starts it, so the other guards are never cut off.
const OUT_OF_TIME = new Error("shell command takes too long to read");
let deadline = Infinity;
function setTimeLimit(milliseconds) {
  deadline = Date.now() + milliseconds;
}
function tick() {
  if (Date.now() > deadline) throw OUT_OF_TIME;
}

// Reads one heredoc body from index start (the first character after the newline). Returns {body, next, closed};
// closed is false when the delimiter line was never found.
function readHeredoc(cmd, start, delim, strip) {
  const lines = [];
  let i = start;
  while (i < cmd.length) {
    tick();
    let end = cmd.indexOf("\n", i);
    if (end === -1) end = cmd.length;
    let line = cmd.slice(i, end);
    if (line.charAt(line.length - 1) === "\r") line = line.slice(0, -1);
    i = Math.min(end + 1, cmd.length);
    if ((strip ? line.replace(/^\t+/, "") : line) === delim) return { body: lines.join("\n"), next: i, closed: true };
    lines.push(line);
  }
  return { body: lines.join("\n"), next: cmd.length, closed: false };
}

// Parses a heredoc operator at index i ("<<", "<<-", then the delimiter). Returns {delim, strip, next} or null.
function parseHeredocStart(cmd, i) {
  if (cmd.substr(i, 2) !== "<<" || cmd.charAt(i + 2) === "<") return null;
  let j = i + 2;
  const strip = cmd.charAt(j) === "-";
  if (strip) j++;
  while (cmd.charAt(j) === " " || cmd.charAt(j) === "\t") j++;
  let delim = "";
  while (j < cmd.length) {
    const ch = cmd.charAt(j);
    if (ch === "'" || ch === "\"") {
      const close = cmd.indexOf(ch, j + 1);
      if (close === -1) return null;
      delim += cmd.slice(j + 1, close);
      j = close + 1;
    } else if (ch === "\\" && j + 1 < cmd.length) {
      delim += cmd.charAt(j + 1);
      j += 2;
    } else if (WORD_BREAK.test(ch)) {
      break;
    } else {
      delim += ch;
      j++;
    }
  }
  return delim ? { delim, strip, next: j } : null;
}

// Index just past a double-quoted string that starts at i (the opening quote), honoring $( ) inside it.
function skipDouble(cmd, i) {
  let j = i + 1;
  while (j < cmd.length) {
    const ch = cmd.charAt(j);
    if (ch === "\\") j += 2;
    else if (ch === "\"") return j + 1;
    else if (ch === "$" && cmd.charAt(j + 1) === "(") j = skipSubstitution(cmd, j);
    else j++;
  }
  return cmd.length;
}

// Index just past a $( ... ) substitution that starts at i (the dollar sign). Quotes, nested substitutions, and
// heredoc bodies inside it are skipped, so an apostrophe in a heredoc does not end the scan early.
function skipSubstitution(cmd, i) {
  let j = i + 2;
  let depth = 1;
  const pending = [];
  while (j < cmd.length) {
    tick();
    const ch = cmd.charAt(j);
    if (ch === "\\") {
      j += 2;
    } else if (ch === "'") {
      const close = cmd.indexOf("'", j + 1);
      j = close === -1 ? cmd.length : close + 1;
    } else if (ch === "\"") {
      j = skipDouble(cmd, j);
    } else if (ch === "`") {
      const close = cmd.indexOf("`", j + 1);
      j = close === -1 ? cmd.length : close + 1;
    } else if (ch === "(") {
      depth++;
      j++;
    } else if (ch === ")") {
      depth--;
      j++;
      if (depth === 0) return j;
    } else if (ch === "<" && cmd.charAt(j + 1) === "<") {
      const start = parseHeredocStart(cmd, j);
      if (start) {
        pending.push(start);
        j = start.next;
      } else {
        j += cmd.charAt(j + 2) === "<" ? 3 : 2;
      }
    } else if (ch === "\n") {
      j++;
      while (pending.length > 0) {
        const doc = pending.shift();
        j = readHeredoc(cmd, j, doc.delim, doc.strip).next;
      }
    } else {
      j++;
    }
  }
  return cmd.length;
}

// Constructs in (( )) whose ends are being read, across scanShell calls, which each count their own nesting from zero.
let arithmeticNesting = 0;

// Index past the quote or expansion at j inside (( )), or -1. A `'` or a backslash is not stepped over.
function arithmeticSkip(cmd, j) {
  const ch = cmd.charAt(j);
  if (ch === "'" || ch === "\\" || arithmeticNesting >= MAX_NESTING) return -1;
  arithmeticNesting++;
  try {
    return ch === "\"" ? scanShell(cmd, j + 1, "\"") : scanShell(cmd, j, "$");
  } finally {
    arithmeticNesting--;
  }
}

// Index past the `))` that closes the `((` at i. NOT_ARITHMETIC when the two closing parentheses are not adjacent (Bash
// then reads nested subshells). UNSURE when the end lies too far away or behind text this count does not read.
function arithmeticEnd(cmd, i) {
  tick();
  let depth = 0;
  const limit = Math.min(cmd.length, i + MAX_ARITHMETIC_CHARS);
  for (let j = i + 2; j < limit; j++) {
    const ch = cmd.charAt(j);
    if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      if (depth === 0) return cmd.charAt(j + 1) === ")" ? j + 2 : NOT_ARITHMETIC;
      depth--;
    } else if ("'\"`\\$".indexOf(ch) !== -1 && ARITHMETIC_UNREAD.test(cmd.slice(j, j + MAX_ARITHMETIC_CHARS))) {
      const end = arithmeticSkip(cmd, j);
      if (end === -1) return UNSURE;
      j = end - 1;
    }
  }
  return UNSURE;
}

// Index past an array subscript or $[ ] arithmetic that starts at i, or -1.
function subscriptEnd(cmd, i) {
  SUBSCRIPT.lastIndex = i;
  const match = SUBSCRIPT.exec(cmd);
  return match ? i + match[0].length : -1;
}

// True when index i is where Bash reads a command word: at the start, after an operator, or after a keyword.
function atCommand(cmd, i) {
  let j = i;
  for (;;) {
    if (j > 0 && (cmd.charAt(j - 1) === " " || cmd.charAt(j - 1) === "\t")) j--;
    else if (j > 1 && cmd.charAt(j - 2) === "\\" && cmd.charAt(j - 1) === "\n") j -= 2;
    else break;
  }
  const before = cmd.slice(Math.max(0, j - 80), j);
  return j === 0 || /[;&|()\n`]$/.test(before) || AFTER_KEYWORD.test(before);
}

// The one scanner for nested shell text, Bash only. Returns the index past `closer`, or -1 when the end cannot be told
// reliably: an unclosed quote, substitution, or brace; a heredoc whose delimiter never comes; a `case` inside a
// substitution (its patterns end in an unpaired parenthesis); a (( )) or $[ ] whose
// end cannot be told; a heredoc still waiting when a substitution opens a line or closes; a `(` joined to a word other than as `$(`, `<(`, `>(`,
// `name()` at a command, or `name=(`; or nesting past the limit. `closer` is ")" for a substitution that starts at
// `start`, "}" for a ${ } body (`inDouble` when it sits in double quotes), "\"" for a double-quoted body, and "" for a
// whole command, which returns a non-negative number when it can be read. Comments, quotes, and heredoc bodies are text.
// The closer "$" reads the one expansion that starts at `start`.
function scanShell(cmd, start, closer, inDouble) {
  let level = 0;
  const heredocs = [];

  function quoted(i) {
    while (i >= 0 && i < cmd.length) {
      tick();
      const c = cmd.charAt(i);
      if (c === "\\") i += 2;
      else if (c === "\"") return i + 1;
      else if (c === "$" || c === "`") i = expansion(i, true);
      else i++;
    }
    return -1;
  }

  // The index past the expansion that starts at the `$` or backtick at i.
  function expansion(i, dq) {
    const next = cmd.charAt(i + 1);
    if (cmd.charAt(i) === "`") {
      // Bash ends a backquote at the first unescaped backquote, whatever quotes lie between.
      let j = i + 1;
      while (j < cmd.length && cmd.charAt(j) !== "`") j += cmd.charAt(j) === "\\" ? 2 : 1;
      if (j >= cmd.length || ++level > MAX_NESTING) return -1;
      const readable = scanShell(cmd.slice(i + 1, j), 0, "") !== -1;
      level--;
      return readable ? j + 1 : -1;
    }
    if (next === "(") {
      const end = cmd.charAt(i + 2) === "(" ? arithmeticEnd(cmd, i + 1) : NOT_ARITHMETIC;
      if (end === UNSURE) return -1;
      return end !== NOT_ARITHMETIC ? end : scan(i + 2, ")", false);
    }
    if (next === "[") return subscriptEnd(cmd, i);
    if (next === "{") return scan(i + 2, "}", dq);
    if (next === "'" && !dq) {
      let j = i + 2;
      while (j < cmd.length && cmd.charAt(j) !== "'") j += cmd.charAt(j) === "\\" ? 2 : 1;
      return j < cmd.length ? j + 1 : -1;
    }
    return next === "$" ? i + 2 : i + 1;
  }

  function scan(i, close, dq) {
    if (++level > MAX_NESTING) return -1;
    const command = close !== "}";
    const outer = heredocs.length; // heredocs that an enclosing level still waits for
    let depth = 0;
    let fresh = true; // the next character starts a word
    while (i >= 0 && i < cmd.length) {
      tick();
      const c = cmd.charAt(i);
      const next = cmd.charAt(i + 1);
      let end;
      if (c === "\\") {
        if (next !== "\n") fresh = false;
        i += 2;
        continue;
      }
      if (c === close && depth === 0) {
        level--;
        return heredocs.length > outer ? -1 : i + 1;
      }
      if (c === "'" && !(dq && !command)) {
        const quote = cmd.indexOf("'", i + 1);
        i = quote === -1 ? -1 : quote + 1;
      } else if (c === "\"") {
        i = quoted(i + 1);
      } else if (c === "$" || c === "`") {
        i = expansion(i, dq && !command);
      } else if ((c === "<" || c === ">") && next === "(" && !dq) {
        i = scan(i + 2, ")", false);
      } else if (!command) {
        i++;
      } else if (c === "#" && fresh) {
        while (i < cmd.length && cmd.charAt(i) !== "\n") i++;
        continue;
      } else if (c === "<" && next === "<") {
        const doc = parseHeredocStart(cmd, i);
        if (doc) heredocs.push(doc);
        i = doc ? doc.next : i + (cmd.charAt(i + 2) === "<" ? 3 : 2);
        fresh = true;
        continue;
      } else if (c === "\n") {
        if (outer > 0) return -1;
        i++;
        while (heredocs.length > 0) {
          const doc = heredocs.shift();
          const read = readHeredoc(cmd, i, doc.delim, doc.strip);
          if (!read.closed) return -1;
          i = read.next;
        }
        fresh = true;
        continue;
      } else if (c === "(" && next === "(" && fresh && (end = arithmeticEnd(cmd, i)) !== NOT_ARITHMETIC) {
        if (end === UNSURE) return -1;
        i = end;
      } else if (fresh && (end = subscriptEnd(cmd, i)) !== -1) {
        // Away from a command position Bash reads `<<` here as a heredoc.
        if (!atCommand(cmd, i) && cmd.slice(i, end).indexOf("<<") !== -1) return -1;
        i = end;
      } else if (close === ")" && fresh && c === "c" && /^case(?=\s|\\\n)/.test(cmd.substr(i, 6)) && (atCommand(cmd, i) || unbroken(i))) {
        return -1;
      } else if (c === "(") {
        if (!fresh && !joinedParen(i, next)) return -1;
        depth++;
        i++;
        fresh = true;
        continue;
      } else {
        if (c === ")") depth--;
        i++;
        fresh = c === ")" || /[\s;&|<>]/.test(c);
        continue;
      }
      fresh = false;
    }
    level--;
    return close === "" && i >= 0 ? i : -1;
  }

  // True when the 80 characters before i hold no separator, so atCommand cannot see what opened the command.
  function unbroken(i) {
    return i > 80 && !/[;&|()\n`]/.test(cmd.slice(i - 80, i));
  }

  // True when a `(` that follows a word is an assignment `name=(` or a function definition `name()`.
  function joinedParen(i, next) {
    const prefix = cmd.slice(Math.max(0, i - 200), i);
    if (/(^|[\s;&|(])[A-Za-z_]\w*(\[[^\]\s]*\])?\+?=$/.test(prefix)) return true;
    const name = next === ")" ? FUNCTION_NAME.exec(prefix) : null;
    return name !== null && atCommand(cmd, i - name[0].length);
  }

  if (closer === "\"") return quoted(start);
  if (closer === "$") return expansion(start, false);
  return scan(start, closer, inDouble === true);
}

// Index past the $( ), <( ), >( ), or $(( )) that starts at i. Bash only. When scanShell cannot tell the end, the simpler
// scan's end is used, so the text after it is still judged; the command is unreadable to scanShell either way.
function enclosureEnd(cmd, i) {
  tick();
  if (cmd.charAt(i) === "$" && cmd.charAt(i + 2) === "(") {
    const end = arithmeticEnd(cmd, i + 1);
    if (end >= 0) return end;
  }
  const end = scanShell(cmd, i + 2, ")");
  return end === -1 ? skipSubstitution(cmd, i) : end;
}

// Index past the ${ } that starts at i, with the same fallback.
function braceEnd(cmd, i, inDouble) {
  const end = scanShell(cmd, i + 2, "}", inDouble);
  if (end !== -1) return end;
  const close = cmd.indexOf("}", i + 2);
  return close === -1 ? cmd.length : close + 1;
}

const ANSI_ESCAPES = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", "\"": "\"" };

function lex(cmd, powershell, raw, redirects) {
  const segments = [];
  const pending = [];
  const withRaw = raw === true;
  let seg = { words: [], heredocs: [] };
  let word = null;
  let hereString = null; // the segment whose here-string (<<<) word is still to come
  let segBegin = 0; // index where the current segment's text starts (used when raw is on)
  let i = 0;

  function endWord() {
    if (word !== null) {
      // The word after <<< is the command's stdin text, not an argument.
      if (hereString !== null) hereString.heredocs.push(word);
      else seg.words.push(word);
      hereString = null;
    }
    word = null;
  }
  // end is the index just past the segment's text (the separator's index).
  function endSegment(end) {
    endWord();
    hereString = null;
    if (seg.words.length > 0) {
      if (withRaw) seg.raw = cmd.slice(segBegin, end).trim();
      segments.push(seg);
    }
    seg = { words: [], heredocs: [] };
  }
  function append(text) {
    word = (word === null ? "" : word) + text;
  }
  // [FR-223] With redirects, substitutions, quotes, and ${ } are delimited by scanShell.
  const full = redirects === true && !powershell;
  const substitutionEnd = (at) => (full ? enclosureEnd(cmd, at) : skipSubstitution(cmd, at));
  const doubleEnd = (at) => {
    const end = full ? scanShell(cmd, at + 1, "\"") : -1;
    return end === -1 ? skipDouble(cmd, at) : end;
  };
  let arithmeticUntil = 0; // inside (( )), `<<` and `#` are operators

  while (i < cmd.length) {
    tick();
    const c = cmd.charAt(i);
    if (full && word === null && i >= arithmeticUntil && c === "(" && cmd.charAt(i + 1) === "(") {
      arithmeticUntil = Math.max(arithmeticUntil, arithmeticEnd(cmd, i));
    }
    // $[ ] stands anywhere; `name[...]=` only where Bash reads a command word.
    const subscript = full && (c === "$" || word === null) ? subscriptEnd(cmd, i) : -1;
    if (subscript !== -1 && (c === "$" || atCommand(cmd, i))) {
      append(cmd.slice(i, subscript));
      i = subscript;
      continue;
    }
    const heredoc = !powershell && c === "<" && i >= arithmeticUntil ? parseHeredocStart(cmd, i) : null;
    if (full && c === "$" && cmd.charAt(i + 1) === "$") {
      // `$$` is one parameter; its second `$` opens nothing.
      append("$$");
      i += 2;
    } else if (full && c === "$" && cmd.charAt(i + 1) === "{") {
      const end = braceEnd(cmd, i, false);
      append(cmd.slice(i, end));
      i = end;
    } else if (c === " " || c === "\t") {
      endWord();
      i++;
    } else if (c === "\r" && cmd.charAt(i + 1) === "\n") {
      i++;
    } else if (c === "\n" || c === "\r") {
      endSegment(i);
      i++;
      while (pending.length > 0) {
        tick();
        const doc = pending.shift();
        const read = readHeredoc(cmd, i, doc.delim, doc.strip);
        doc.owner.heredocs.push(read.body);
        i = read.next;
      }
      segBegin = i;
    } else if (c === "#" && word === null && i >= arithmeticUntil) {
      while (i < cmd.length && cmd.charAt(i) !== "\n") i++;
    } else if (redirects === true && (c === "<" || c === ">") && cmd.charAt(i + 1) === "(") {
      const end = substitutionEnd(i);
      append(cmd.slice(i, end));
      i = end;
    } else if (redirects === true && (((c === "<" || c === ">") && cmd.charAt(i + 1) === "&") || (c === ">" && cmd.charAt(i + 1) === "|") || (c === "&" && cmd.charAt(i + 1) === ">"))) {
      append(cmd.substr(i, 2));
      i += 2;
    } else if (c === ";" || c === "|" || c === "&" || c === "(" || c === ")" || (withRaw && powershell && (c === "{" || c === "}"))) {
      endSegment(i);
      i++;
      segBegin = i;
    } else if (!powershell && c === "<" && cmd.substr(i, 3) === "<<<") {
      endWord();
      hereString = seg;
      i += 3;
    } else if (heredoc) {
      endWord();
      pending.push({ delim: heredoc.delim, strip: heredoc.strip, owner: seg });
      i = heredoc.next;
    } else if ((powershell ? c === "`" : c === "\\") && i + 1 < cmd.length) {
      const next = cmd.charAt(i + 1);
      if (next === "\n") {
        i += 2;
      } else if (powershell) {
        append(next === "n" ? "\n" : next === "t" ? "\t" : next === "r" ? "\r" : next);
        i += 2;
      } else {
        append(next);
        i += 2;
      }
    } else if (c === "'") {
      let j = i + 1;
      let text = "";
      while (j < cmd.length) {
        if (cmd.charAt(j) === "'") {
          if (powershell && cmd.charAt(j + 1) === "'") {
            text += "'";
            j += 2;
            continue;
          }
          break;
        }
        text += cmd.charAt(j);
        j++;
      }
      append(text);
      i = j + 1;
    } else if (c === "\"") {
      const end = powershell ? skipPowershellDouble(cmd, i) : doubleEnd(i);
      const closed = end - 1 > i && cmd.charAt(end - 1) === "\"";
      const body = cmd.slice(i + 1, closed ? end - 1 : end);
      append(powershell ? unescapePowershell(body) : unescapeDouble(body, full));
      i = end;
    } else if (!powershell && c === "$" && cmd.charAt(i + 1) === "'") {
      let j = i + 2;
      let text = "";
      while (j < cmd.length && cmd.charAt(j) !== "'") {
        if (cmd.charAt(j) === "\\" && j + 1 < cmd.length) {
          const next = cmd.charAt(j + 1);
          text += Object.prototype.hasOwnProperty.call(ANSI_ESCAPES, next) ? ANSI_ESCAPES[next] : "\\" + next;
          j += 2;
        } else {
          text += cmd.charAt(j);
          j++;
        }
      }
      append(text);
      i = j + 1;
    } else if (c === "$" && cmd.charAt(i + 1) === "(") {
      const end = substitutionEnd(i);
      append(cmd.slice(i, end));
      i = end;
    } else if (!powershell && c === "`") {
      let close = cmd.indexOf("`", i + 1);
      if (full) {
        close = i + 1;
        while (close < cmd.length && cmd.charAt(close) !== "`") close += cmd.charAt(close) === "\\" ? 2 : 1;
        if (close >= cmd.length) close = -1;
      }
      const end = close === -1 ? cmd.length : close + 1;
      append(cmd.slice(i, end));
      i = end;
    } else if (powershell && c === "@" && word === null && (cmd.charAt(i + 1) === "'" || cmd.charAt(i + 1) === "\"") && /^[ \t]*\r?\n/.test(cmd.substr(i + 2, 64))) {
      const quote = cmd.charAt(i + 1);
      const bodyStart = cmd.indexOf("\n", i + 2) + 1;
      const close = cmd.indexOf("\n" + quote + "@", bodyStart - 1);
      const end = close === -1 ? cmd.length : close;
      append(cmd.slice(bodyStart, Math.max(bodyStart, end)).replace(/\r$/, ""));
      i = close === -1 ? cmd.length : close + 3;
    } else {
      append(c);
      i++;
    }
  }
  endSegment(cmd.length);
  return segments;
}

// PowerShell double quotes: a backtick escapes the next character and "" is a quote.
function skipPowershellDouble(cmd, i) {
  let j = i + 1;
  while (j < cmd.length) {
    const ch = cmd.charAt(j);
    if (ch === "`") j += 2;
    else if (ch === "\"" && cmd.charAt(j + 1) === "\"") j += 2;
    else if (ch === "\"") return j + 1;
    else j++;
  }
  return cmd.length;
}

function unescapePowershell(text) {
  return text.replace(/`(.)|""/g, function (match, ch) {
    if (match === "\"\"") return "\"";
    return ch === "n" ? "\n" : ch === "t" ? "\t" : ch === "r" ? "\r" : ch;
  });
}

// Inside bash double quotes a backslash only escapes " \ $ ` and a newline; $( ) text stays as written.
function unescapeDouble(text, full) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === "$" && text.charAt(i + 1) === "(") {
      const end = full ? enclosureEnd(text, i) : skipSubstitution(text, i);
      out += text.slice(i, end);
      i = end;
    } else if (ch === "\\" && i + 1 < text.length) {
      const next = text.charAt(i + 1);
      if (next === "\n") out += "";
      else out += "\"\\$`".indexOf(next) !== -1 ? next : ch + next;
      i += 2;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

module.exports = { OUT_OF_TIME, braceEnd, enclosureEnd, lex, parseHeredocStart, readHeredoc, scanShell, setTimeLimit, tick };
