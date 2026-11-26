# Changelog

Each plugin is versioned on its own ([semantic versioning](https://semver.org)). Newest first.

## github

### 0.1.0

- `/github:ship`: review the change, run the checks it can affect, integrate with the target
  branch, commit by explicit path, push (to a fork when needed), and open or update one pull
  request with gh or the REST API, as a draft for work in progress, then read it back with its
  check runs. Works with GitHub Enterprise Server. Never merges or force-pushes.

## gitea

### Unreleased

- The plugin icon is now the Gitea logo, on a square tile.

### 0.1.0

- `/gitea:ship`: review the change, run the checks it can affect, integrate with the target
  branch, commit by explicit path, push, and open or update one pull request through the Gitea
  API, then read it back. Works with Forgejo and Codeberg. Never merges or force-pushes.
