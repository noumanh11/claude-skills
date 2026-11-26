---
name: ship
description: End-of-feature workflow for a repository hosted on Gitea or Forgejo (including Codeberg). Reviews the change, runs the project's real checks, integrates with the base branch, commits only relevant files, pushes the feature branch and opens (or updates) one pull request through the API with GITEA_TOKEN or FORGEJO_TOKEN, then verifies it. Never merges, deploys or force-pushes. Use only when the user runs /gitea:ship.
disable-model-invocation: true
argument-hint: "[target-branch] [note for the PR]"
---

# Ship a feature to Gitea or Forgejo

Take the current feature work from the working tree to a verified, open pull request. Stop at
the pull request: review and merge belong to the project's maintainers.

`$ARGUMENTS` may name a target branch and/or carry a note for the PR description. Nothing else
in this file names a branch, host, repository or command: discover them every run.

Forgejo (and Codeberg, which runs it) serves the same `/api/v1` as Gitea, so every API call
below works on both. **The token:** this file writes `$GITEA_TOKEN`. If only `FORGEJO_TOKEN` is
set, use that variable everywhere this file says `GITEA_TOKEN`, under the same rules.

**Project settings.** This skill has no config file of its own. A project tunes it through its
instruction files (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING*`): the checks to run, branch and
commit conventions, PR title rules, and anything to record after the PR opens. Those files win
over the defaults here.

## Hard rules (apply to every step)

- **Never** merge a PR, deploy, `git push --force` or `--force-with-lease`, `git reset --hard`,
  `git checkout -- <path>`, `git clean`, `git stash drop`, rebase a branch that is already on the
  remote, or bypass branch protection or hooks (`--no-verify`).
- **Never print `GITEA_TOKEN`.** Reference it only as `$GITEA_TOKEN` inside a command. No
  `curl -v`, no `set -x`, no `env`/`printenv` dumps, never write it to a file, a remote URL, git
  config or the PR body. Check presence with `[ -n "$GITEA_TOKEN" ]`.
- **Report only what a command proved.** A check passed only if its command exited 0. A push or PR
  exists only once read back from the remote or the API. "Not run" and "could not run" are
  reported as such, never as passes.
- **Never discard or overwrite work you did not make in this session.** If something in the tree
  is unexplained, leave it unstaged and mention it.
- **Stop and report** (status: blocked) when credentials are missing, the remote or target
  branch is ambiguous, a conflict cannot be resolved with confidence, or any step would need a
  destructive action. Say exactly what blocked and what the user must decide.
- Follow the project's own instruction files (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING*`,
  `docs/conventions*`, app-level `CLAUDE.md`). Where they forbid a command (for example running a
  toolchain on the host) or require a rule (commit separation, branch names, tracker updates),
  they win over the defaults here.

## 1. Inspect

Run read-only commands and note the results:

- `git rev-parse --show-toplevel`, `git status --porcelain=v1 -uall`, `git branch --show-current`,
  `git log --oneline -10`, `git stash list`.
- `git remote -v`; the current branch's upstream: `git rev-parse --abbrev-ref @{upstream}`
  (may not exist).
- Git version (`git --version`); `git merge-tree --write-tree` needs 2.38 or later.
- Tools available: `command -v curl jq tea node`. A shell started before a tool was installed has
  a stale PATH; on Windows also look in `$LOCALAPPDATA/Microsoft/WinGet/Packages/*/` for `jq.exe`
  and `tea.exe` and call them by full path. Use `jq` for JSON, or `node` if `jq` is absent. Use
  `tea` only if it already has a login for this host (`tea login list`); never create one here
  (it stores the token in a file). Otherwise call the API with `curl`. `gh` is GitHub's CLI and
  does not work against Gitea.
- If a rebase, merge or cherry-pick is in progress (`.git/rebase-merge`, `MERGE_HEAD`,
  `CHERRY_PICK_HEAD`), stop: do not continue someone else's operation.
- Temporary files go in a directory both the shell and `node` resolve (the session's scratchpad
  if it has one). On Windows, `/tmp` in Git Bash is not the `/tmp` Windows `node` sees. Delete
  them afterwards.

**Pick the remote.** Use the branch's upstream remote if it has one. Otherwise, if exactly one
remote exists, use it. Otherwise use the remote whose host answers the Gitea API (below); if more
than one does, or none does, stop: the remote is ambiguous.

**Derive the Gitea API from the remote URL**, never from memory:
- `https://HOST[:PORT]/OWNER/REPO(.git)` gives `https://HOST[:PORT]/api/v1` and `OWNER/REPO`.
- `git@HOST:OWNER/REPO(.git)` or `ssh://git@HOST[:PORT]/OWNER/REPO(.git)` gives
  `https://HOST/api/v1` (the SSH port is not the web port; if the API does not answer, stop and
  ask for the web URL).

**Check credentials** without printing them:
1. `[ -n "$GITEA_TOKEN" ]` or stop ("GITEA_TOKEN is not set").
2. `curl -s -o <tmp> -w '%{http_code}' -H "Authorization: token $GITEA_TOKEN" "$API/repos/$OWNER/$REPO"`
   must be 200. **On some servers authentication fails on the first attempt and succeeds on the
   second** (a proxy or credential refresh): on a 401, 403, 5xx or a connection error, wait about
   3 seconds and repeat the same
   call once. Only if the second attempt also fails is it a real failure (401 or 404: the token
   is wrong or cannot see the repo; stop). Apply the same single retry to every API call in this
   skill. Read
   `default_branch`, `has_pull_requests` and `permissions.push` from the body; if `push` is false,
   stop.
3. Tokens are often scoped. `/user` or `/branch_protections` returning 403 is normal and is not a
   failure; do not depend on those endpoints.

**Git authentication for fetch and push.** With some credential helpers the first git network
command fails to authenticate and the second succeeds (the helper refreshes on the first try).
So, for every `ls-remote`, `fetch` and `push`:
1. Run it with prompts disabled: `GIT_TERMINAL_PROMPT=0 git <command>`.
2. If it fails with an authentication error (`Authentication failed`, `401`, `403`,
   `could not read Username`), wait about 3 seconds and run **the same command once more**. A
   failed push changes nothing on the remote, so repeating it is safe.
3. If the retry also fails and the remote is HTTPS on the API's host, run it with the token for
   that one command only:
   `GIT_TERMINAL_PROMPT=0 git -c http.extraHeader="Authorization: token $GITEA_TOKEN" <command>`.
4. If that fails too, stop: credentials are unavailable.
Decide which form works once, at step 1's `ls-remote`, and use it for the later fetch and push
(still retrying once on an auth error). Never retry more than once per form, never put the token
in the remote URL or store it in git config. For SSH remotes use plain git with the same single
retry.

## 2. Identify the feature changes

- Uncommitted: `git status --porcelain=v1 -uall` (tracked and untracked).
- Committed but not on the target: `git log --oneline <remote>/<target>..HEAD` and
  `git diff --stat <remote>/<target>...HEAD` (after step 7's fetch; use the provisional target from
  step 4 until then).
- Classify every path: **feature** (belongs to this work), **unrelated** (another task, someone
  else's edit, editor or OS files), **must never commit** (`.env*` other than committed examples,
  keys, keystores, credentials, `*.log`, build output, caches, anything matched by `.gitignore`,
  large binaries, generated files the project says are not tracked).
- Unrelated and must-never-commit paths stay unstaged and untouched. List them in the report.
- If the branch carries commits from another unmerged feature branch (a stacked branch), say so
  and confirm with the user which base the PR should target before continuing.

## 3. Review the change

Read the full diff of the feature paths, not just the stat. Check:

- **Correctness:** logic errors, edge cases, error handling, state transitions, concurrency,
  off-by-one, null and empty inputs, time zones and money where relevant.
- **Security:** secrets or tokens in code or config, authorisation on every new endpoint, input
  validation, injection (SQL, shell, path), unsafe deserialisation, data exposure in responses
  and logs, dependency additions.
- **Regressions:** changed contracts and their callers, generated artefacts that must be
  regenerated together (API specs and clients, derived docs, lockfiles), migrations.
- **Tests:** new behaviour without tests, tests that cannot fail, removed assertions. Add the
  missing tests when they are small and clearly in scope; otherwise list them as a limitation.
- **Project rules:** anything the instruction files make binding (design tokens, scope boundary,
  contract order, house style).

Fix clear defects in the feature. Anything you decide not to fix goes in the PR's limitations.
If the diff is large, the `code-review` skill can be used for a second pass.

## 4. Determine the target branch

Collect candidates, in this order of authority:
1. The base of an **open PR that already exists** for this head branch (step 10 lookup).
2. A branch named in `$ARGUMENTS`.
3. A rule in the project's conventions or instruction files (for example "PRs target `develop`",
   or a stacked-PR rule).
4. The Gitea repository's `default_branch` from the API.
5. `git symbolic-ref refs/remotes/<remote>/HEAD`.

Use the highest-authority candidate. If two candidates disagree and neither is clearly
authoritative, stop and ask. Confirm the chosen branch exists on the remote
(`git ls-remote --heads <remote> <target>`). Do not assume `main`, `master` or `develop`.

## 5. Make sure the work is on a feature branch

The current branch is **shared or protected** if it is the target, the repository's default
branch, or matches `main`, `master`, `develop`, `dev`, `trunk`, `release*`, `hotfix*`,
`staging`, `production`.

- If so, create a feature branch **in place**: `git switch -c <name>`. This keeps every
  uncommitted and committed change. Never reset the shared branch; if it has local commits that
  are not on the remote, say so (they now also live on the feature branch) and leave the shared
  branch as it is.
- **Name** it by the project's convention (read `docs/conventions*`, `CONTRIBUTING*`,
  `CLAUDE.md`; for example `<ticket>/<slug>` for a tracked item, or `<area>/<type>/<slug>` in a
  monorepo). Without a convention use `<type>/<short-kebab-slug>` (`feat/`, `fix/`, `docs/`,
  `chore/`).
- If the branch name clearly no longer describes the work and the branch has **not** been pushed,
  rename it with `git branch -m`. If it has been pushed, keep it and mention the mismatch.

## 6. Run the project's real checks

**Detect, don't assume.**
- Package manager: the `packageManager` field in the root `package.json`, then lockfiles
  (`pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`, `bun.lockb`). Other ecosystems by their
  manifests (`pyproject.toml`, `go.mod`, `Cargo.toml`, `pom.xml`, `Makefile`).
- Commands: the root scripts (`test`, `lint`, `typecheck`, `build`, `check:*`, aggregate scripts
  such as `verify` or `ci`), the task runner config (`turbo.json`, `nx.json`), and **what CI runs**
  (`.gitea/workflows/*`, `.github/workflows/*`, `.woodpecker*`, `.drone*`). CI's steps are the
  best statement of what must pass. Also read the instruction files for required gates, the order
  suites must run in, and commands that must never be run locally.

**Scale the checks to the change. Do not run everything CI runs by default**: CI runs the full
set on the PR anyway, and a slow local run of checks the change cannot affect is wasted time.
Classify the diff against the target first (`git diff --name-only` and `git diff -U0`):

| Tier | The diff contains | Run locally | Leave to CI (report "not run: <reason>") |
|---|---|---|---|
| **Docs** | Only documentation, config text, ignore files | Doc generation and link or format gates (for example `docs:build`, `lint:md`) | Everything else |
| **Comments** | Code files, but every changed line is a comment or doc string (check `git diff -U0` lines) | Docs tier, plus typecheck and lint, plus contract/drift checks if a doc string feeds a generated spec | Test suites, build, end-to-end |
| **Code** | Any executable change | Comments tier, plus the tests of **affected packages only** (for Turborepo: `--filter=...[<remote>/<target>]`), plus build or end-to-end only if their inputs changed (UI routes, build config, dependencies) | Unaffected packages' suites; container or device builds |
| **Risky** | Dependencies, lockfile, build or CI config, migrations, shared contracts, auth or payment code | The full CI set | Only what cannot run locally |

Speed rules:
- Run independent static gates **in one task-runner call** (for example
  `pnpm turbo run typecheck lint`, or `make -j lint typecheck`) so they run in parallel and use
  its cache, not one after another.
- **Never run a suite that is a subset of one already run** in this pass (for example an
  `*auth*` or `*race*` pattern script when the full `test` of that package already passed). CI
  runs them separately; locally they only repeat work.
- Start long suites in the background and write the PR description while they run.
- Run a suite once. If it fails for an environment reason, fix the environment and re-run only
  that suite.
- Parallel static gates are fine; test suites that share a database or other state run one after
  another when the project says parallel runs interfere.

**Environment variables and task runners.** Turborepo 2 runs in strict env mode: a variable not
declared in `turbo.json` (`env`, `passThroughEnv`, `globalPassThroughEnv`) never reaches the task.
Before running a suite that needs one (such as a test database URL through Turborepo), check
`turbo.json`; if it is not declared, run that package's script directly (`pnpm --filter <pkg>
<script>`) with the variable set, rather than through the root script.

**Services.** If a suite needs a database or other service, check it is reachable first and read
how the suite finds it (the harness or env file names the variable and default port). If it is
not reachable and starting it is routine and non-destructive (for example starting an existing
stopped container), start it; otherwise mark the suite "not run: <service> unavailable".

**Results.** Record, for every check: the exact command, exit code, and a one-line outcome
(counts where the tool prints them). On failure:
1. Read the output and fix the cause when it is in the feature and the fix is safe; rerun that
   check and anything it affects.
2. If the failure also happens on the target branch without this change (run the same command in
   a temporary `git worktree add` of `<remote>/<target>`, then `git worktree remove` it), it is
   **pre-existing**: non-blocking, reported.
3. Environment-only failures (service down, missing credentials for an external provider) are
   non-blocking, reported as "could not run".
4. Anything else is **blocking**: do not present the feature as ready. Stop before pushing, unless
   the user explicitly asked to open a work-in-progress PR, in which case prefix the title with
   `WIP: ` (Gitea's draft marker).

## 7. Integrate with the target

- `git fetch <remote> --prune` (with the token header if step 1 needed it).
- Behind count: `git rev-list --count HEAD..<remote>/<target>`.
- If behind, test the merge without touching the tree:
  `git merge-tree --write-tree --name-only HEAD <remote>/<target>` (exit 0 = clean, 1 = conflicts,
  conflicting paths listed). On git older than 2.38, merge in a throwaway worktree instead.
- **Clean:** merge the target into the feature branch (`git merge --no-edit <remote>/<target>`).
  Prefer a merge over a rebase: it rewrites nothing. A rebase is acceptable only if the branch has
  never been pushed and the project's conventions prefer it.
- **Conflicted:** resolve only conflicts that are mechanical and certain: lockfiles (take the
  target's, then reinstall with the detected package manager), files generated or derived from
  sources (regenerate them with the project's command), purely additive list or table rows where
  both sides are kept. For anything else, `git merge --abort` and stop, listing each conflicting
  path and the two sides' intent.
- After a merge, rerun the checks the merged-in changes could affect.

## 8. Commit

- Re-read `git status` and `git diff` for the feature paths. Stage **explicit paths only**:
  `git add -- <path> ...`. Never `git add -A` or `git add .`: another tool or person may be writing
  in the tree right now. Then confirm with `git diff --cached --name-status` that nothing
  unrelated or forbidden is staged, and scan the staged diff for secrets (tokens, keys,
  passwords, private URLs with credentials). If you find one, unstage it and stop.
- Honour the project's commit rules: conventional type and scope (`feat(api): ...`), required
  trailers (for example `Refs: <item>`), separation rules (for example docs and app source in
  separate commits), and any attribution trailer the session requires.
- Message: a subject of 72 characters or fewer in the imperative, then a body saying what changed
  and why, and anything a reviewer must know. Pass multi-line messages with a heredoc or `-F`.
- Do not amend or squash commits that are already on the remote.
- If hooks fail, fix the cause and commit again; never skip them.

## 9. Push

- `git push -u <remote> <branch>`, with the auth form step 1 settled on, and the same single
  retry on an authentication error (the first push often fails to authenticate; the second
  works). A non-fast-forward rejection is not an auth error: someone else pushed, so fetch,
  integrate as in step 7, and push again. Never force.
- Verify: `git ls-remote --heads <remote> <branch>` must show the local `HEAD` sha.

## 10. Open or update the pull request

**Find an existing PR** for this head branch: list
`GET $API/repos/$OWNER/$REPO/pulls?state=open&limit=50&page=N` (paginate until a short page) and
match `head.ref == <branch>` from the same repository. Also check closed ones; if one was merged
or closed, a new PR is fine, but mention the old one.

**Title.** Conventional and specific, under about 70 characters, matching the project's PR
conventions (for example naming the backlog item or milestone).

**Body.** Concise, in this order; drop a section only if it is genuinely empty:
- **What** changed, as a short list.
- **Why**: the motivation, the issue or backlog item it serves.
- **How**: the important implementation details and decisions a reviewer needs.
- **Checks**: each command run, pass/fail, and anything not run with the reason.
- **Integration**: up to date with the target, or what was merged in and how conflicts were
  resolved.
- **Limitations and follow-ups**: known gaps, missing tests, risks, manual steps.
- Anything the project's PR conventions require (acceptance criteria, authorisation tests), the
  note from `$ARGUMENTS` if one was given, and any PR footer the session requires.
If a non-blocking check failed or could not run, start the body with a line
`> Not fully verified: <which checks and why>.`

**Build the JSON with `jq`** (or `node` if `jq` is absent), never by hand-escaping in the shell:
write the body to a temp file, then
`jq -n --arg title "<title>" --arg head "<branch>" --arg base "<target>" --rawfile body <bodyfile> '{title:$title,head:$head,base:$base,body:$body}' > <payload>`
or
`node -e "process.stdout.write(JSON.stringify({title:process.argv[1],head:process.argv[2],base:process.argv[3],body:require('fs').readFileSync(process.argv[4],'utf8')}))" "<title>" "<branch>" "<target>" <bodyfile> > <payload>`.
Read API responses the same way (`jq -r '.html_url'`), not with `grep`.

**Create** when none is open:
`curl -s -o <resp> -w '%{http_code}' -X POST -H "Authorization: token $GITEA_TOKEN" -H "Content-Type: application/json" --data-binary @<payload> "$API/repos/$OWNER/$REPO/pulls"`.
201 is success. 409 or 422 usually means a PR already exists or the branches have no
difference: look it up again rather than retrying.

**Update** an existing open PR only when this run added commits or its description is now wrong
(stale check results, missing sections): `PATCH $API/repos/$OWNER/$REPO/pulls/<index>` with
`title` and/or `body`. Preserve text a human added: append or replace only the sections this
workflow writes. Never change its base branch without asking. Never create a second PR.

## 11. Verify on Gitea

`GET $API/repos/$OWNER/$REPO/pulls/<index>` and confirm: `state` is `open`, `head.ref` is the
branch, `head.sha` equals the pushed `HEAD`, `base.ref` is the target, and read `html_url` and
`mergeable`. Report the `html_url` from this response, not one you built. If CI statuses are
available (`GET $API/repos/$OWNER/$REPO/commits/<sha>/status`), report them as they are, including
"pending".

If the project's instruction files ask for the PR number to be recorded somewhere (a tracker
file, a changelog entry, a status table, followed by any command they name to regenerate or
check it), make that edit as a follow-up commit, push it, and re-verify that `head.sha` moved.

**Do not merge.** Leave review and merge to the maintainers.

## 12. Final response

Reply with exactly these, short:

- **Status:** PR created / existing PR updated / blocked (and why).
- **PR:** the title, and the full clickable `html_url` from step 11.
- **Branches:** source to target.
- **Commit:** the pushed `HEAD` sha (short), plus any other commits this run created.
- **Checks:** a table of command and pass / fail / not run (with reason). Say which failures are
  pre-existing or environmental.
- **Integration:** up to date / merged N commits from the target cleanly / conflicts resolved
  (which, how) / blocked by conflicts (paths).
- **Summary:** what the change does, in two to four lines.
- **Action required:** what the user or reviewer still has to do (review, decisions, manual
  tests, unrelated files left in the tree, follow-ups).
