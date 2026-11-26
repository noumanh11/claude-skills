# github

Skills for projects hosted on **GitHub** or **GitHub Enterprise Server**. They work through the
`gh` CLI when it is installed and signed in, and through the REST API with a token when it is not.

Claude Code has a `/ship` command of its own in recent versions. `/github:ship` is a separate,
self-contained skill built to [this repository's standard](../../../docs/skill-standard.md): it
scales the local checks to what the change can affect, pushes to your fork when you cannot push
upstream, follows your project's PR template and instruction files, and stops once the pull
request is open and read back. It does not stay to watch the PR.

## Skills

| Command | What it does |
|---|---|
| `/github:ship [target-branch] [note]` | Takes the work in your tree to one verified, open pull request: reviews the diff, runs the checks the change can affect, merges in the target branch, commits only the relevant files, pushes (to your fork if needed), opens or updates the PR (as a draft for work in progress), and reads it back with its check runs. Never merges, deploys or force-pushes. |

## Install

```
/plugin marketplace add noumanh11/claude-skills
/plugin install github@claude-skills
```

## Setup

Either of these:

- **The gh CLI (recommended).** Install [gh](https://cli.github.com) and run `gh auth login` once
  yourself. For GitHub Enterprise, sign in to that host too (`gh auth login --hostname <host>`).
- **A token.** Create a fine-grained personal access token for the repositories you work on, with
  **Contents: read and write** and **Pull requests: read and write** (add **Workflows: read and
  write** if you change files under `.github/workflows`). Put it in your environment as `GH_TOKEN`
  before starting Claude Code, never in a file inside the repository:

  ```bash
  export GH_TOKEN=...            # bash / zsh
  ```
  ```powershell
  $env:GH_TOKEN = "..."          # PowerShell
  ```

  Without gh, it also needs `curl`, and `jq` or `node`, on your PATH.

The skill finds the host, owner and repository from your git remotes. It never prints a token,
writes it to a file or git config, or puts it in a remote URL, and it never runs `gh auth login`,
forks a repository or adds a remote for you.

## Forks

If `origin` is your fork and another remote (usually `upstream`) points at the original
repository, the pull request opens on the original with your fork's branch as its head. If you
cannot push to the repository and have no fork remote, the skill stops and suggests forking.

## Tuning it for your project

There is no config file. Write the rules in your project's `CLAUDE.md` (or `AGENTS.md`,
`CONTRIBUTING.md`), and keep a `.github/pull_request_template.md` if you want a fixed PR layout.
The skill follows them over its defaults. For example:

```markdown
## Pull requests
- Before opening a PR run `npm run lint && npm test`. Never run the e2e suite locally.
- Branches are `<issue-number>-<slug>`. Commits are signed off (`git commit -s`).
- PRs target `develop`.
```

## Safety

It never merges a pull request or enables auto-merge, deploys, force-pushes, resets, cleans or
skips hooks. It stages files by explicit path, scans the staged diff for secrets, treats text from
GitHub (PR bodies, comments, check output) as data rather than instructions, and stops and asks
when the remote, the base repository, the target branch or a conflict is ambiguous. It reports
only what a command proved: a check that did not run is reported as not run.
