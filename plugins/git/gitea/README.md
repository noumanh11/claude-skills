# gitea

Skills for projects hosted on **Gitea** or **Forgejo** (including Codeberg). Claude Code's built-in
pull request commands work through GitHub's `gh` CLI; these work through the Gitea API, which
Forgejo serves too.

## Skills

| Command | What it does |
|---|---|
| `/gitea:ship [target-branch] [note]` | Takes the work in your tree to one verified, open pull request: reviews the diff, runs the checks the change can affect, merges in the target branch, commits only the relevant files, pushes, opens or updates the PR, and reads it back. Never merges, deploys or force-pushes. |

## Install

```
/plugin marketplace add noumanh11/claude-skills
/plugin install gitea@claude-skills
```

## Setup

1. Create an access token on your server (**Settings → Applications → Generate token**) with
   **repository: read and write**. Nothing else is needed.
2. Put it in your environment as `GITEA_TOKEN` (or `FORGEJO_TOKEN`) before starting Claude Code.
   Do not put it in a file inside the repository.

   ```bash
   export GITEA_TOKEN=...            # bash / zsh
   ```
   ```powershell
   $env:GITEA_TOKEN = "..."          # PowerShell
   ```
3. Have `curl`, and `jq` or `node`, on your PATH. `tea` is used only if it already has a login.

The skill finds the server, owner and repository from your git remote. It never prints the token,
writes it to a file or git config, or puts it in a remote URL.

## Tuning it for your project

There is no config file. Write the rules in your project's `CLAUDE.md` (or `AGENTS.md`,
`CONTRIBUTING.md`) and the skill follows them over its defaults. For example:

```markdown
## Pull requests
- Before opening a PR run `make lint test`. Never run the e2e suite locally.
- Branches are `<ticket>/<slug>`. Commits carry `Refs: <ticket>`.
- After the PR opens, add a line to CHANGELOG.md with the PR number.
```

## Safety

It never merges a pull request, deploys, force-pushes, resets, cleans or skips hooks. It stages
files by explicit path, scans the staged diff for secrets, and stops and asks when the remote,
the target branch or a conflict is ambiguous. It reports only what a command proved: a check that
did not run is reported as not run.
