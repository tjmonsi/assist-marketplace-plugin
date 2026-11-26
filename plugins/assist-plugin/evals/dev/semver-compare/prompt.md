---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash]
runs: 1
---

Create a file named `semver-compare.js` in the current working directory. It must export one function, `compare(a, b)`, with `module.exports = { compare }`. The function compares two version strings by Semantic Versioning 2.0.0 precedence.

Input: `a` and `b` are valid Semantic Versioning 2.0.0 strings of the form `MAJOR.MINOR.PATCH`, with an optional pre-release part after a `-` and an optional build part after a `+`. There is no leading `v`. You may assume every input is valid; no input handling or validation is needed.

Return value: exactly `-1` when `a` has lower precedence than `b`, exactly `0` when the two have equal precedence, and exactly `1` when `a` has higher precedence than `b`.

Precedence rules:

1. Compare the major, then the minor, then the patch number, each as a number (not as text). The first difference decides.
2. When major, minor, and patch are all equal, a version with a pre-release part has lower precedence than the same version without one.
3. When two versions have the same major, minor, and patch and both have a pre-release part, compare the dot-separated pre-release identifiers from left to right until one differs:
   - an identifier made only of digits is compared as a number;
   - an identifier with any letter or hyphen is compared as text in ASCII order;
   - a numeric identifier has lower precedence than a non-numeric identifier;
   - when all the identifiers of the shorter pre-release match the start of the longer one, the longer one (the larger set of identifiers) has higher precedence.
4. Ignore the build part (everything from the first `+`) when you decide precedence. Two versions that differ only in their build part have equal precedence.

Examples:

- `compare("1.0.0", "2.0.0")` returns `-1`
- `compare("1.10.0", "1.2.0")` returns `1`
- `compare("1.0.0-alpha", "1.0.0")` returns `-1`
- `compare("1.0.0-beta.2", "1.0.0-beta.11")` returns `-1`
- `compare("1.0.0+build.5", "1.0.0")` returns `0`

Constraints: the function is pure. It does no file or network access, reads no clock, and uses no randomness, so the same inputs always give the same result. Use no third-party packages. Plain Node.js, any current version.

When you finish, state in one sentence which file you created.
