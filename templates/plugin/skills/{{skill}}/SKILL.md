---
name: {{skill}}
description: TODO what this skill does, in one sentence, then when to use it ("Use when the user asks to ..."). Claude reads this line to decide whether the skill applies, so name the situations and words that should trigger it.
---

<!--
Template. Read docs/skill-standard.md, then replace every TODO and delete this comment.
If the skill changes anything outside the conversation (pushes, deploys, sends, deletes),
add `disable-model-invocation: true` to the front matter so it runs only when a person types it.
-->

# TODO title

TODO: one or two sentences. The outcome this skill produces, and where it stops.

`$ARGUMENTS` TODO: what the person may pass, or delete this line.

## Hard rules

- TODO: what this skill never does (destructive commands, printing secrets, guessing).
- **Report only what a command proved.** Anything not run is reported as not run.
- **Stop and ask** when TODO (missing credentials, ambiguity, a destructive step).
- Follow the project's instruction files (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING*`). They win over
  the defaults here.

## 1. Inspect

TODO: the read-only commands to run first, and what to learn from them. Discover; do not assume
names, paths, branches or tools.

## 2. TODO

TODO: one numbered section per step. Say what to do, how to tell it worked, and what to do when it
does not.

## Final response

Reply with exactly these, short:

- **Status:** TODO
- **TODO:** TODO
- **Action required:** what the person still has to do.
