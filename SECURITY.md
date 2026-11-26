# Security

Skills here run commands on people's machines and some handle access tokens, so security reports
are taken seriously.

## Report a problem privately

Do not open a public issue. Use GitHub's private reporting instead:
**Security → Report a vulnerability** on this repository.

Report anything that could make a skill:

- print, store or send a secret (a token, key or password),
- run a destructive command the person did not ask for,
- run commands or code from an untrusted source,
- be steered by text it reads (a file, an issue, a web page) into doing something else.

Say which plugin and skill, the version, and how to reproduce it.

## If you find a leaked credential

If a real token or key ever appears in this repository or its history, report it privately as
above. It will be removed, and its owner told to revoke it.
