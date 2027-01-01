# Revision history: spec-skills-pr-review

| Version | Date | Author | Change |
|---|---|---|---|
| 1.21.0 cleanup | 2027-01-01 | developer | Merged the Change Log entries of 2026-10-16, 2026-10-17, 2026-10-22, 2026-10-22 (fold), 2026-11-05, and 2026-12-21 into the body and removed the Change Log. Relabelled the planned items as built, stated the hook-enforced verdict confirmation in Requirement: LLM checklist states the direct-run PR gap and Requirement: Verdict confirmation gate, removed the settled Open questions 1, 2, 4, and 9, rewrote `spec-skills-pr-review.mmd`, and turned line citations into names. Renamed Scenario "Bitbucket Cloud remote" of Requirement: PR identification and fetch to "Bitbucket Cloud fetch". Requirement: Reviewer set, scope, and drafting in a direct run gained the unmerged test (FR-413). The merge also brought in the GitHub head check and read-back, the `--repo` pins, and the `bkt` forms. |
| 1.21.0 | 2027-01-01 | developer | The PR-verdict guard reads a quoted eval string (decisions/20270101-10). Added one scenario. |

## Removed text

### Skill text matches the /do PR review flow :: Workflow Integration describes the /do flow (removed 2027-01-01)

````markdown
##### Scenario: Workflow Integration describes the /do flow

- **GIVEN** `skills/pr-review/SKILL.md` after the change
- **WHEN** a test reads its Workflow Integration section (`:156-171` at 1.11.1)
- **THEN** the section SHALL name `/do` as the step that fetches the PR and posts the confirmed draft with `gh` or `bkt`, SHALL say the `reviewer` only drafts, and SHALL hold none of the 1.11.1 lines in which the `reviewer` invokes `/pr-review` or submits (`:163-168`)
````

### Skill text matches the /do PR review flow :: Agent-Assisted Review describes the /do flow (removed 2027-01-01)

````markdown
##### Scenario: Agent-Assisted Review describes the /do flow

- **GIVEN** `skills/pr-review/references/review-workflow.md` after the change
- **WHEN** a test reads its Agent-Assisted Review section (`:226-236` at 1.11.1)
- **THEN** the section SHALL describe the same flow and SHALL hold none of the 1.11.1 lines in which the `reviewer` fetches through `/pr-review`, asks the user, or submits (`:231-235`)
````

### Skill text matches the /do PR review flow :: Workflow Integration describes the GitHub-only /do flow (removed 2027-01-01)

````markdown
##### Scenario: Workflow Integration describes the GitHub-only /do flow

- **GIVEN** `skills/pr-review/SKILL.md` after the change
- **WHEN** a test reads its Workflow Integration section (`:156-171` at 1.11.1)
- **THEN** the section SHALL name `/do` as the step that fetches the PR with `gh` and posts the confirmed draft with `gh pr review` for a `github.com` remote, SHALL say the `reviewer` only drafts, SHALL tell a user with any other remote to run `/pr-review` directly, and SHALL name no `bkt` command for the `/do` flow
````

### Skill text matches the /do PR review flow :: Agent-Assisted Review and Step 4 describe the GitHub-only /do flow (removed 2027-01-01)

````markdown
##### Scenario: Agent-Assisted Review and Step 4 describe the GitHub-only /do flow

- **GIVEN** `skills/pr-review/references/review-workflow.md` after the change
- **WHEN** a test reads its Agent-Assisted Review section (`:226-236` at 1.11.1) and Step 4 (`:91-106`)
- **THEN** both SHALL describe the same flow and the same direct-run pointer for other hosts, and SHALL hold none of the 1.11.1 lines in which the `reviewer` fetches through `/pr-review`, asks the user, or submits (`:231-235`, `:93`)
````

### Skill text matches the /do PR review flow :: /do bkt claim in the skill text (removed 2027-01-01)

````markdown
##### Scenario: /do bkt claim in the skill text

- **GIVEN** a file under `skills/pr-review/` that says `/do` posts or fetches with `bkt`, for example "`/do` runs `bkt pr approve` and then `bkt pr comment`"
- **WHEN** a test searches every file of the skill for such a claim
- **THEN** the test SHALL fail and name the file and line
````

### Skill text matches the /do PR review flow :: Bitbucket PR reviewed by a direct run (removed 2027-01-01)

````markdown
##### Scenario: Bitbucket PR reviewed by a direct run

- **GIVEN** a Bitbucket remote and the user runs `/pr-review 123 --changes-requested` directly and answers yes
- **WHEN** the skill submits
- **THEN** the skill SHALL post a comment and leave the PR open, as FR-143 maps it (Change Log 2026-10-16), because `DECISIONS.md:208-211` leaves the direct flow's mapping in place
````

### Verdict confirmation gate :: Changes requested on Bitbucket (removed 2027-01-01)

````markdown
##### Scenario: Changes requested on Bitbucket

- **GIVEN** a Bitbucket remote and the user runs `/pr-review 123 --changes-requested` and answers yes to the confirmation
- **WHEN** the skill submits
- **THEN** the skill SHALL post a comment with the findings through `--message-file`, leave the PR open, and run no `bkt pr decline`
````

### Open question 1 (removed 2027-01-01)

````markdown
1. **Settled.** The `bkt --version` pattern `^bkt version v?[0-9]+\.[0-9]+\.[0-9]+` holds for bitbucket-cli v0.34.0 and does not match dimo414/bkt (item V5).
````

### Open question 2 (removed 2027-01-01)

````markdown
2. **Settled.** `bkt api` sends GET with no method and no body option and POST with a body option (items V1, V2); `--method` is the method option, with the short spelling `-X` (item V3); `bkt api` takes no repository flags (item V4). The skill always passes `--method POST` for the request-changes call, with `--context` only.
````

### Open question 4 (removed 2027-01-01)

````markdown
4. **Settled.** bkt's `--jq` prints a string result JSON-quoted (item V8; `DECISIONS.md:263-266`); the link check keeps both comparisons.
````

### Open question 9 (removed 2027-01-01)

````markdown
9. **Closed.** The end-of-run cleanup `rm -f -- '<run folder>'/* && rmdir -- '<run folder>'` was not bound to the `mktemp` template and used a glob that fails under zsh, or bash with `failglob`, in an empty folder. The user settled it on 2026-10-22: the command checks that the path starts with the template prefix and holds no `..`, removes the known files by exact name, then runs `rmdir` (`DECISIONS.md:263-266`); Requirement: Review text posted through a file states the built `case` command (`SKILL.md:142-146`).
````
