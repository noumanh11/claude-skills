# Changelog

Each plugin is versioned on its own ([semantic versioning](https://semver.org)). Newest first.

## gitea

### Unreleased

- A plugin icon (`.claude-plugin/icon.png`, 512 by 512), for listing in plugin directories.

### 0.1.0

- `/gitea:ship`: review the change, run the checks it can affect, integrate with the target
  branch, commit by explicit path, push, and open or update one pull request through the Gitea
  API, then read it back. Works with Forgejo and Codeberg. Never merges or force-pushes.
