# Contributing

Thank you for helping. This repository is meant to last, so every skill meets
[the skill standard](docs/skill-standard.md). Read it before you write one: it is short.

## What is welcome

- **A new skill** that does a real job well, in any category. If Claude Code already does the job
  on its own, say in the pull request what the skill does better.
- **A fix** to a skill that did the wrong thing. Include what you ran, what it did, and what it
  should have done.
- **A new category**, when a skill fits none of the existing ones.

Open an issue first for a large skill or a new plugin, so the name and scope can be agreed before
you spend the time.

## Set up

You need Node 18 or later and Claude Code.

```bash
git clone https://github.com/noumanh11/claude-skills.git
cd claude-skills
npm run check
```

There are no dependencies to install.

## Add a plugin or a skill

```bash
# A new plugin, with its first skill, in an existing category
npm run new -- plugin frontend react-review review

# Another skill in an existing plugin
npm run new -- skill gitea review
```

`plugin` creates `plugins/<category>/<plugin>/` from `templates/plugin/` and lists it in
`.claude-plugin/marketplace.json`. Then:

1. Replace every `TODO` in the new files.
2. Fill in the plugin README: what it is for, setup, skills, tuning, safety.
3. `npm run catalog` to add it to the README table.
4. `npm run check` and `claude plugin validate .`
5. Try it for real: `claude --plugin-dir plugins/<category>/<plugin>`, then run the command on a
   real project.

**A new category** is a folder under `plugins/` with a `README.md` whose first line is
`# <Title>` and whose second paragraph says what belongs there.

## Change an existing skill

- Bump the plugin's version in **both** `plugin.json` and the marketplace entry (patch for a fix,
  minor for something new, major for a change in behaviour people rely on).
- Add a line under the plugin in `CHANGELOG.md`.
- Run `npm run catalog` if the skills or the description changed.

## Pull requests

- One plugin per pull request where you can.
- Commit messages: `feat(gitea): ...`, `fix(gitea): ...`, `docs: ...`, `chore: ...`.
- Fill in the pull request template, including what you ran the skill on.
- Never include a real token, key or password, in a skill, an example or a screenshot.

## Code of conduct

Be kind and specific. Criticise the skill, not the person. Maintainers may close issues or pull
requests that are abusive or off-topic.
