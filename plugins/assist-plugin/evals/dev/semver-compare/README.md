# semver-compare

A coding task: write `semver-compare.js`, a pure Node.js module that compares two Semantic Versioning 2.0.0 version strings by precedence.

## What the candidate implements

The file `semver-compare.js` exports one function with `module.exports = { compare }`.

```
compare(a, b) -> -1 | 0 | 1
```

- `-1` when `a` has lower precedence than `b`
- `0` when the two have equal precedence
- `1` when `a` has higher precedence than `b`

## Input contract

`a` and `b` are valid Semantic Versioning 2.0.0 strings: `MAJOR.MINOR.PATCH`, with an optional `-prerelease` part and an optional `+build` part, and no leading `v`. The implementation may assume every input is valid.

## Precedence rules

1. Compare major, then minor, then patch, each as a number.
2. With equal major, minor, and patch, a pre-release version has lower precedence than the normal version.
3. Two pre-release versions with the same major, minor, and patch compare their dot-separated identifiers from left to right until one differs. Digit-only identifiers compare as numbers. Identifiers with a letter or hyphen compare as text in ASCII order. A numeric identifier ranks below a non-numeric one. If all earlier identifiers match, the larger set of identifiers ranks higher.
4. The build part (after `+`) is ignored.

## Constraints

The function is pure: no file or network access, no clock, no randomness. No third-party packages. Plain Node.js, any current version.
