# The skill standard

Every skill in this repository meets this standard. It exists so that any skill you install from
here behaves the same way: it says what it will do, finds out instead of guessing, never does
damage you did not ask for, and tells you the truth about what happened.

`npm run check` enforces the parts a script can check (marked **checked**). Review enforces the
rest.

Skills are written in the open [Agent Skills](https://agentskills.io) format (a folder with a
`SKILL.md`), packaged as Claude Code plugins.

---

## 1. Shape

```
plugins/<category>/<plugin>/
├── .claude-plugin/plugin.json      name, version, description, author, license
├── README.md                       install, setup, skills, tuning, safety
└── skills/<skill>/
    ├── SKILL.md                    the instructions
    └── reference.md, scripts/ …    optional supporting files
```

- **A plugin is one topic or tool** (`gitea`, `react`, `postgres`, `design-review`), holding one or
  more skills. People install plugins, so group what they would want together, and no more.
- **A skill is one job** with a clear end (`ship`, `review`, `migrate`).
- **Categories** are the folders under `plugins/`. A new category is a folder with a `README.md`
  whose first line is its title.
- Every plugin is listed in `.claude-plugin/marketplace.json` with the same name, version and
  description as its `plugin.json`. **checked**

## 2. Names

- Lowercase letters, digits and single hyphens, 64 characters at most. **checked**
- The folder name equals the `name` field, for plugins and for skills. **checked**
- Claude Code calls a plugin's skill as `/<plugin>:<skill>`, for example `/gitea:ship`. The plugin
  name keeps a skill clear of Claude Code's own commands and of other plugins, so a skill name can
  be short and plain.
- Name a plugin after its tool or domain, never after a project, company or person.

## 3. Front matter

```yaml
---
name: ship
description: What it does, in one sentence. Then when to use it.
disable-model-invocation: true      # if it changes anything outside the conversation
argument-hint: "[target-branch] [note]"
---
```

- `name` and `description` are required. **checked**
- The **description** is how Claude decides whether a skill applies. Say what it does, then when
  to use it, naming the requests and words that should trigger it. 40 to 1024 characters.
  **checked**
- **`disable-model-invocation: true`** for any skill that pushes, deploys, sends, publishes,
  deletes or spends money. Those run only when a person types the command.
- `argument-hint` when the skill takes arguments.

## 4. Body

Write for a capable engineer who has never seen the project. In this order:

1. **Purpose.** One or two sentences: the outcome, and where the skill stops.
2. **Hard rules.** What it never does. These apply to every step.
3. **Numbered steps.** Each says what to do, how to tell it worked, and what to do when it did not.
4. **Final response.** The exact shape of the reply, so every run reports the same way.

Keep `SKILL.md` under about 500 lines. Move long reference material (API tables, examples,
checklists) into files beside it and link them. **checked as a warning**

## 5. Behaviour

These are what make a skill trustworthy. Review rejects a skill that breaks one.

- **Discover, don't assume.** Read branch names, hosts, package managers, commands and conventions
  from the project every run. A skill names no project, path, host or branch of its own.
- **The project's rules win.** Follow the project's `CLAUDE.md`, `AGENTS.md` and `CONTRIBUTING*`
  over the skill's defaults. That is how a project tunes a skill, instead of a config file.
- **Report only what was proved.** A check passed only if its command exited 0. Something exists
  only once it has been read back. "Not run" and "could not run" are said plainly, never as a pass.
- **Stop and ask** when the next step is ambiguous, needs credentials that are missing, or would
  need a destructive action. Say exactly what blocked and what the person must decide.
- **Never destroy work** the skill did not create: no force-push, hard reset, clean, or overwrite
  of files it did not write, unless the person asked for exactly that.
- **Scale the work to the change.** Run what the change can affect, not everything, and say what
  was left out and why.

## 6. Secrets

- A credential comes from an environment variable, named in the plugin README. Never from a file
  in the repository, never typed into the conversation.
- **Never print a secret**: no `curl -v`, no `set -x`, no environment dumps. Check presence with
  `[ -n "$VAR" ]`. Never write it to a file, a URL, git config, a commit or a pull request.
- No real credential anywhere in this repository, examples included. Use `...` or `<token>`.
  **checked** (common token formats)

## 7. Portability

- Works on macOS, Linux and Windows. Where shells differ (Git Bash, PowerShell, WSL), say so in
  the step that is affected.
- Check a tool is on the PATH before using it, and name a fallback (`jq`, else `node`).
- Prefer tools that come with the platform over extra installs.

## 8. Versions and changes

- Each plugin has its own [semantic version](https://semver.org): a fix is a patch, a new skill or
  option is a minor, anything that changes what an existing command does or needs is a major.
- Bump `plugin.json` and the marketplace entry together. **checked**
- Add a line to `CHANGELOG.md` under the plugin's name.

## 9. Testing

Before a pull request:

1. `npm run check` passes.
2. `claude plugin validate .` passes.
3. You ran the skill for real: `claude --plugin-dir plugins/<category>/<plugin>`, then the command,
   on a real repository or project. Say in the pull request what you ran it on and what happened,
   including what went wrong.
